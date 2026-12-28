// Applies closeout deltas after the pull requests merged. Deterministic: it records facts and routes judgment.
import { constants, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { plainScalarDigitCommentFindings, runChecks } from "./checks.ts";
import { CommitRecorder, type ReconcileCommitMapping } from "./commit-recorder.ts";
import { bumpPatch, deriveLayout } from "./derive.ts";
import { globToRegExp, overlaps } from "./glob.ts";
import { commandResolves, commitFiles, commitParents, isAncestorOf, looksLikeFullCommitId, looksLikeObjectPrefix, resolveCommitObject, sameTreeOnPaths } from "./repo.ts";
import { RECONCILIATION_REPORT_RE, RECORD_LIST_KEYS, STAGE_DIRS, certaintyRecord, loadModel, recordPath, recordProblem, repositoryPath, requireCurrentLayout, type EpicDoc, type Finding, type Model, type StageId } from "./model.ts";
import { equivalentPatch, patchCommitProblem, patchOwnership, targetKey, type CloseoutPatch, type PatchGrant } from "./patches.ts";
import { renderCriticalPath } from "./render.ts";
import { SchemaSet } from "./schema.ts";
import { loadFrontMatter, loadYamlFile, parseYaml, prependChangelogEntry, roundTripProblem, toBlockYaml } from "./yaml.ts";

export type FastLaneOutcome = { commit: string; subject: string; status: "applied" | "routed"; settled: string[]; reason?: string; overlap?: string };
export type RefusedSettle = { file: string; epic: string; settles: string; reason: string };
export type { ReconcileCommitMapping } from "./commit-recorder.ts";
export type ReconcileResult = { archived: string[]; applied: string[]; settled: string[]; refusedSettles: RefusedSettle[]; commitMappings: ReconcileCommitMapping[]; proposed: string[]; routed: { stage: string; item: string; from: string }[]; versions: Record<string, string>; staleOwners: string[]; fastLane: FastLaneOutcome[]; commit: string | null; report: string | null };

interface DecisionRecord {
  id: string;
  question: string;
  status: "proposed" | "open" | "closed";
  ruler?: string;
  ruling?: { ref: string; date: string; summary: string; chosen?: string };
  asked?: { date: string; in: string };
  proposed_by?: string;
}

interface ReconcileOptions {
  date?: string;
  commit?: boolean;
  epics?: string[];
  serializeYaml?: (value: unknown) => string;
}

interface ProposalLink {
  original: string;
  proposed: string;
  location: string;
  existed: boolean;
}

interface PublicationLink {
  validated: string;
  published: string;
}

const COPY_OPTIONS = { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE };

function inside(root: string, path: string): boolean {
  const rel = relative(root, path).split("\\").join("/");
  return rel !== ".." && !rel.startsWith("../") && !isAbsolute(rel);
}

function nearestExisting(path: string): string {
  try { lstatSync(path); return path; }
  catch (error: unknown) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT" || dirname(path) === path) throw error;
    return nearestExisting(dirname(path));
  }
}

function writablePath(cdir: string, path: string): void {
  if (!inside(cdir, path) || !inside(realpathSync(cdir), realpathSync(nearestExisting(path)))) throw new Error(`reconciliation cannot write outside .constitution/: ${relative(cdir, path)}`);
}

function writeConstitutionFile(cdir: string, path: string, text: string): void {
  writablePath(cdir, path);
  writeFileSync(path, text);
}

function visitLinks(dir: string, visit: (path: string) => void): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) visit(path);
    else if (entry.isDirectory()) visitLinks(path, visit);
  }
}

function linkIdentity(path: string): string {
  const stat = lstatSync(path, { bigint: true, throwIfNoEntry: true });
  return `${stat.dev}:${stat.ino}`;
}

function isolateLinkTarget(source: string, proposal: string, resolved: string): string {
  let sourceTarget = resolved;
  if (!inside(source, sourceTarget)) {
    try { sourceTarget = realpathSync(sourceTarget); }
    catch { sourceTarget = resolved; }
  }
  return inside(source, sourceTarget) ? join(proposal, relative(source, sourceTarget)) : resolved;
}

function copyProposal(source: string, target: string): Map<string, ProposalLink> {
  const sourceDir = realpathSync(source);
  cpSync(sourceDir, target, COPY_OPTIONS);
  const links = new Map<string, ProposalLink>();
  visitLinks(target, (path) => {
    const rel = relative(target, path);
    const original = readlinkSync(path);
    const resolved = resolve(dirname(join(sourceDir, rel)), original);
    const proposed = isolateLinkTarget(sourceDir, target, resolved);
    const existed = existsSync(join(sourceDir, rel));
    if (proposed !== original) {
      unlinkSync(path);
      symlinkSync(proposed, path);
    }
    const identity = linkIdentity(path);
    if (links.has(identity)) throw new Error("cannot distinguish proposal symlinks on this filesystem; proposal was not applied");
    links.set(identity, { original, proposed, location: rel, existed });
  });
  return links;
}

function preparePublicationLinks(cdir: string, proposal: string, links: Map<string, ProposalLink>): Map<string, PublicationLink> {
  const sourceDir = realpathSync(cdir);
  const publication = new Map<string, PublicationLink>();
  visitLinks(proposal, (path) => {
    const link = links.get(linkIdentity(path));
    if (!link || readlinkSync(path) !== link.proposed) throw new Error("proposal symlink changed unexpectedly; proposal was not applied");
    const rel = relative(proposal, path);
    const originalTarget = resolve(dirname(join(sourceDir, link.location)), link.original);
    const published = isAbsolute(link.original) || rel === link.location ? link.original : relative(dirname(join(sourceDir, rel)), originalTarget);
    const isolated = isolateLinkTarget(sourceDir, proposal, resolve(dirname(join(sourceDir, rel)), published));
    const validated = !isAbsolute(published) && inside(proposal, isolated) ? relative(dirname(path), isolated) : isolated;
    unlinkSync(path);
    symlinkSync(validated, path);
    publication.set(rel, { validated, published });
    if (link.existed && !existsSync(path)) throw new Error(`reconciliation would leave dangling symlink .constitution/${rel}; proposal was not applied`);
  });
  return publication;
}

function publishProposal(cdir: string, proposal: string, links: Map<string, PublicationLink>): void {
  const target = realpathSync(cdir);
  const transaction = mkdtempSync(join(dirname(target), ".constitution-reconcile-"));
  const ready = join(transaction, "proposed");
  const backup = join(transaction, "original");
  let retainBackup = false;
  try {
    cpSync(proposal, ready, COPY_OPTIONS);
    visitLinks(ready, (path) => {
      const link = links.get(relative(ready, path));
      if (!link || readlinkSync(path) !== link.validated) throw new Error("validated proposal symlink changed; proposal was not applied");
      unlinkSync(path);
      symlinkSync(link.published, path);
    });
    renameSync(target, backup);
    try { renameSync(ready, target); }
    catch (error: unknown) {
      try { renameSync(backup, target); }
      catch (recoveryError: unknown) {
        retainBackup = true;
        throw new AggregateError([error, recoveryError], `could not publish or restore reconciliation; original constitution preserved at ${backup}`);
      }
      throw error;
    }
  } finally {
    if (!retainBackup) rmSync(transaction, { recursive: true, force: true });
  }
}

function requireValidReconciliation(findings: Finding[], source = "proposed reconciliation"): void {
  const errors = findings.filter((finding) => finding.severity === "error");
  if (errors.length) throw new Error(`${source} is invalid; original files, index, and commits are unchanged:\n${errors.map((finding) => `${finding.id} ${finding.file}${finding.pointer ? `#${finding.pointer}` : ""}: ${finding.message}`).join("\n")}`);
}

function git(root: string, args: string[]): string {
  const r = Bun.spawnSync(["git", "--no-optional-locks", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}

function hasOpenTicket(ticket: { status: string }): boolean {
  return ticket.status !== "done" && ticket.status !== "deferred";
}

/** A partial closeout stays active. Skip it only while its last edit is the recorded reconciliation itself. */
function appliedPartial(m: Model, doc: EpicDoc): boolean {
  const measured = doc.data.closeout?.actuals?.merged_commit;
  if (typeof measured !== "string" || !doc.data.tickets?.some(hasOpenTicket)) return false;
  const [last, parent, other] = git(m.root, ["log", "-1", "--format=%H %P", "--", doc.path]).trim().split(" ");
  if (!last || !parent || other || !parent.startsWith(measured)) return false;
  const entries: { by?: string; fast_lane_through?: string }[] = m.changelogs.tasks?.data?.entries ?? [];
  return entries.some((entry) => entry.by === "reconcile" && entry.fast_lane_through === parent)
    && commitFiles(m.root, last).includes(".constitution/tasks/changelog.yaml");
}

/** A subject or patch id identifies a candidate. It cannot establish what the approved correction actually changed. */
function mapCorrection(root: string, commits: CommitRecorder, doc: EpicDoc, record: string, patch: CloseoutPatch, authority?: PatchGrant["approved_by"]): string {
  const problem = patchCommitProblem(root, patch, authority);
  if (problem) throw new Error(`TSK-025 ${record}: ${problem}`);
  const mapped = commits.record(record, patch.commit, doc.path);
  if (patch.commit !== mapped && !equivalentPatch(root, patch, mapped)) {
    throw new Error(`TSK-025 ${record}: ${mapped} lacks the approved ${targetKey(patch)} correction at ${patch.commit}`);
  }
  return mapped;
}

/** A single epic can change both shared fields in separate commits. The file must pass intact between them. */
function lastSharedCommit(root: string, doc: EpicDoc, patches: CloseoutPatch[]): string | undefined {
  const [first, second] = patches.filter((patch) => patch.field);
  if (!first || !second || first.commit === second.commit) return first?.commit;
  const [earlier, later] = isAncestorOf(root, first.commit, second.commit) ? [first, second] : [second, first];
  const [parent] = commitParents(root, later.commit);
  if (!parent || !isAncestorOf(root, earlier.commit, parent) || !sameTreeOnPaths(root, earlier.commit, parent, [".constitution/constitution.yaml"])) {
    throw new Error(`TSK-025 ${doc.path}: preserve constitution.yaml between the corrections to ${earlier.field} and ${later.field}`);
  }
  return later.commit;
}

/** Check the source records before two distinct revisions could collapse to one squash commit. */
function mapPatchCommits(m: Model, candidates: EpicDoc[], commits: CommitRecorder, schemas: SchemaSet): void {
  const records = m.epics.filter((e) => e.active && (e.data?.scope?.patches !== undefined || e.data?.closeout?.patches !== undefined));
  if (!records.length) return;
  for (const doc of records) {
    const errors = schemas.validate("epic.schema.json", doc.data);
    requireValidReconciliation(errors.map(({ pointer, message }) => ({ id: "SCH-001", severity: "error", file: doc.path, pointer, message })), "patch input");
  }

  const selected = new Map(candidates.map((doc) => [doc.data.id, doc]));
  for (const doc of records) {
    const grants: PatchGrant[] = doc.data.scope.patches ?? [];
    for (const [i, { path, handoff }] of grants.entries()) {
      if (!handoff || (!selected.has(doc.data.id) && !selected.has(handoff.from))) continue;
      const previous = selected.get(handoff.from);
      if (!previous || !selected.has(doc.data.id) || previous.data.tickets.some(hasOpenTicket) || doc.data.tickets.some(hasOpenTicket)) {
        throw new Error(`TSK-025 ${doc.path}: finish both handoff closeouts for ${path} and reconcile them together with --epic ${handoff.from},${doc.data.id}`);
      }
      const patches: CloseoutPatch[] = previous.data.closeout.patches ?? [];
      const legacy: Omit<CloseoutPatch, "stage" | "field">[] = previous.data.closeout.spec_patches ?? [];
      const prior = legacy.find((patch) => patch.path.replace(/^\.constitution\//, "") === path);
      const source = patches.find((patch) => patch.path === path && patch.commit === handoff.revision) ?? prior;
      if (source?.commit !== handoff.revision || (path === "constitution.yaml" && lastSharedCommit(m.root, previous, patches) !== handoff.revision)) {
        throw new Error(`TSK-025 ${doc.path}: handoff.revision must match the original ${path} patch commit from EPIC-${handoff.from}`);
      }
      // Squash detection must find the commit introducing the predecessor's closeout.
      handoff.revision = commits.record(`${doc.path} scope.patches[${i}].handoff.revision`, handoff.revision, previous.path);
      if (prior) {
        const record = `${previous.path} closeout.spec_patches[${legacy.indexOf(prior)}].commit`;
        prior.commit = mapCorrection(m.root, commits, previous, record, { ...prior, stage: "tech-spec", path }, "epic_lead");
      }
    }
  }

  for (const doc of candidates) {
    const patches: CloseoutPatch[] = doc.data.closeout.patches ?? [];
    const grants: PatchGrant[] = doc.data.scope.patches ?? [];
    const authorities = new Map(grants.map((grant) => [targetKey(grant), grant.approved_by]));
    const targets = new Map<string, Set<string>>();
    for (const patch of patches) {
      const paths = targets.get(patch.commit) ?? new Set<string>();
      paths.add(`.constitution/${patch.path}`);
      targets.set(patch.commit, paths);
    }
    const legacy: Pick<CloseoutPatch, "path" | "commit">[] = doc.data.closeout.spec_patches ?? [];
    for (const patch of legacy) targets.get(patch.commit)?.add(`.constitution/${patch.path.replace(/^\.constitution\//, "")}`);
    for (const [i, patch] of patches.entries()) {
      const record = `${doc.path} closeout.patches[${i}].commit`;
      const mapped = mapCorrection(m.root, commits, doc, record, patch, authorities.get(targetKey(patch)));
      const paths = targets.get(patch.commit);
      const extra = commitFiles(m.root, patch.commit).find((file) => !paths?.has(file));
      if (extra) throw new Error(`TSK-025 ${record}: ${patch.commit} also changes ${extra}. Commit the recorded corrections separately`);
      patch.commit = mapped;
    }
  }
  // Recheck the mapped edits, grants, and transfer order on the default branch before any archive moves.
  const ownership = patchOwnership(m, undefined, { mapped: true });
  requireValidReconciliation(ownership.findings, "mapped patch input");
  for (const doc of candidates) {
    const active = new Set(ownership.paths(doc));
    const patches: CloseoutPatch[] = doc.data.closeout.patches ?? [];
    const lastShared = lastSharedCommit(m.root, doc, patches);
    for (const patch of patches) {
      // A successor may have legitimately extended the first edit. The epic file itself gains a closeout.
      const path = `.constitution/${patch.path}`;
      const target = targetKey(patch);
      if (!active.has(target) || (patch.field && patch.commit !== lastShared)) continue;
      const retained = path === doc.path ? equivalentPatch(m.root, patch, "HEAD") : sameTreeOnPaths(m.root, patch.commit, "HEAD", [path]);
      if (!retained) {
        throw new Error(`TSK-025 ${doc.path}: HEAD no longer contains the recorded correction to ${target} at ${patch.commit}`);
      }
    }
  }
}

/**
 * Writes the proposal's YAML files and remembers the data each file should hold. Before the proposal is published or
 * committed, every written file is read back and compared with that data, so a scalar that YAML would truncate or
 * reinterpret stops reconciliation instead of being committed.
 */
class ConstitutionWriter {
  private readonly intended = new Map<string, unknown>();
  private readonly serialize: (value: unknown) => string;

  constructor(private readonly cdir: string, serialize: (value: unknown) => string = toBlockYaml) {
    this.serialize = serialize;
  }

  writeYaml(path: string, data: unknown): void {
    writeConstitutionFile(this.cdir, path, this.serialize(data) + "\n");
    this.intended.set(path, data);
  }

  writeFrontMatter(path: string, data: unknown, body: string): void {
    writeConstitutionFile(this.cdir, path, `---\n${this.serialize(data)}\n---\n${body}`);
    this.intended.set(path, data);
  }

  /** Adds a changelog entry without re-emitting older ones; a missing file is created from the seeded log. */
  prependChangelog(path: string, entry: unknown, seeded: { entries: unknown[] }): void {
    if (!existsSync(path)) { this.writeYaml(path, { ...seeded, entries: [entry, ...seeded.entries] }); return; }
    const before = readFileSync(path, "utf8");
    writeConstitutionFile(this.cdir, path, prependChangelogEntry(before, entry));
    const previous = parseYaml(before, path) as { entries?: unknown[] } | null;
    this.intended.set(path, { ...(previous ?? {}), entries: [entry, ...(previous?.entries ?? [])] });
  }

  /** Follows an archived epic to its file under completed/, so the read-back check finds it. */
  moved(from: string, to: string): void {
    if (!this.intended.has(from)) return;
    const data = this.intended.get(from);
    this.intended.delete(from);
    this.intended.set(to, data);
  }

  verifyRoundTrip(): void {
    for (const [path, data] of this.intended) {
      const problem = roundTripProblem(path, data);
      if (problem) throw new Error(`round-trip mismatch in .constitution/${relative(this.cdir, path)}: ${problem}; reconciliation stopped before applying or committing changes`);
    }
  }
}

type ChangeKind = "added" | "changed" | "deprecated" | "removed" | "fixed" | "security";
type StageChanges = Record<StageId, Partial<Record<ChangeKind, string[]>>>;

/** A later stage records the versions it used, including earlier stages changed by this same wave. */
function writeChangelogs(m: Model, writer: ConstitutionWriter, changes: StageChanges, date: string): Record<string, string> {
  const versions: Record<string, string> = {};
  const upstream: Partial<Record<StageId, string>> = {};
  for (const stage of STAGE_DIRS) {
    const current = m.changelogs[stage]?.data;
    if (stage !== "tasks" && !Object.keys(changes[stage]).length) {
      const version = current?.entries?.[0]?.version;
      if (version) upstream[stage] = version;
      continue;
    }
    const log = current ?? { entries: [{ version: "v0.0.1", date, added: ["Initial"], by: "init" }] };
    const version = bumpPatch(log.entries[0].version);
    const entry = {
      version, date, ...changes[stage],
      ...(stage === "product" ? {} : { upstream: { ...upstream } }),
      ...(stage === "tasks" ? { fast_lane_through: git(m.root, ["rev-parse", "HEAD"]).trim() } : {}),
      by: "reconcile",
    };
    writer.prependChangelog(join(m.cdir, stage, "changelog.yaml"), entry, log);
    versions[stage] = version;
    upstream[stage] = version;
  }
  return versions;
}

function excluded(path: string, globs: string[]): boolean {
  return globs.some((g) => globToRegExp(g).test(path) || basename(path) === g.replace(/^\*\*\//, ""));
}

/** Diff lines and files for the commits whose subject names any of the ticket ids, on the current branch. */
function actualsFor(root: string, ticketIds: string[], exclusions: string[]) {
  const perTicket = new Map(ticketIds.map((id) => [id, { id, diff_lines: 0, review_rounds: 0 }]));
  const shared: { commit: string; tickets: string[]; diff_lines: number; review: boolean }[] = [];
  const allFiles = new Set<string>();
  let diff = 0, milestones = 0, reviews = 0;
  // Git ORs the fixed-string filters and emits each candidate once. Only
  // complete ids in the subject qualify, regardless of body references.
  const filters = ticketIds.map((id) => `--grep=${id}`);
  const log = git(root, ["log", "--format=%H %s", "--fixed-strings", ...filters]);
  for (const entry of log.split("\n")) {
    const space = entry.indexOf(" ");
    const sha = entry.slice(0, space);
    const subject = entry.slice(space + 1);
    const ids = [...new Set(subject.match(/\b[A-Z]{2,6}-[A-Z]{1,2}[0-9]{3}\b/g))].filter((id) => perTicket.has(id));
    if (!ids.length) continue;
    const isReview = /review/i.test(subject);
    if (isReview) reviews++;
    else milestones++;
    let lines = 0;
    for (const line of git(root, ["show", "--numstat", "--format=", sha]).split("\n")) {
      const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
      if (!m?.[3] || excluded(m[3], exclusions)) continue;
      lines += (m[1] === "-" ? 0 : Number(m[1])) + (m[2] === "-" ? 0 : Number(m[2]));
      allFiles.add(m[3]);
    }
    diff += lines;
    const ticket = ids[0] && perTicket.get(ids[0]);
    if (ids.length === 1 && ticket) {
      ticket.diff_lines += lines;
      if (isReview) ticket.review_rounds++;
    } else {
      shared.push({ commit: sha, tickets: ids, diff_lines: lines, review: isReview });
    }
  }
  return { diff_lines: diff, files_touched: allFiles.size, milestones, review_rounds: reviews, per_ticket: [...perTicket.values()], ...(shared.length ? { shared_commits: shared } : {}) };
}

/**
 * Sets certainty: settled with evidence on the record `path#id` or on a front-matter file `path`. Returns null when
 * it settled, or why it did not; a path outside .constitution/ is refused before anything is read or written.
 */
function settle(cdir: string, record: string, evidence: () => any, writer: ConstitutionWriter): string | null {
  const why = recordProblem(cdir, record);
  if (why) return why;
  const target = recordPath(cdir, record);
  if ("problem" in target) return target.problem;
  const { rel, path } = target;
  const id = record.split("#")[1];
  const key = RECORD_LIST_KEYS[rel];
  const resolved = evidence();
  const apply = (r: any) => { r.certainty = "settled"; r.evidence = resolved; delete r.assumption; delete r.decision; delete r.settles_when; };
  if (key) {
    const data: any = loadYamlFile(path);
    const rec = (data?.[key] ?? []).find((r: any) => r.id === id || r.name === id);
    if (!rec) return `${rel} has no record ${id}`;
    apply(rec);
    writer.writeYaml(path, data);
    return null;
  }
  if (path.endsWith(".yaml")) { const data: any = loadYamlFile(path); apply(data); writer.writeYaml(path, data); return null; }
  const { data, body } = loadFrontMatter(path);
  const rec = data && certaintyRecord(data, id);
  if (!rec) return `${rel} has no certainty-bearing record${id ? " " + id : ""}`;
  apply(rec);
  writer.writeFrontMatter(path, data, body);
  return null;
}

// Plain name order puts "-2" before an unsuffixed reconciliation report and "-10" before "-2", so list them by date
// and then by run number within a day.
/** Reconciliation report file names under reports/, oldest first: by date, then by run number within a day. */
export function reconciliationReports(cdir: string): string[] {
  const dir = join(cdir, "reports");
  if (!existsSync(dir)) return [];
  const runs = readdirSync(dir).flatMap((name) => { const r = RECONCILIATION_REPORT_RE.exec(name); return r ? [{ name, date: r[1], run: r[2] ? Number(r[2]) : 1 }] : []; });
  return runs.sort((a, b) => a.date.localeCompare(b.date) || a.run - b.run).map((r) => r.name);
}

/** The newest reconciliation report's file name, or null when there is none. */
export function newestReconciliationReport(cdir: string): string | null {
  return reconciliationReports(cdir).at(-1) ?? null;
}

/** The file name the next reconciliation report of `date` gets, so a second run the same day never overwrites the first. */
export function nextReconciliationReport(cdir: string, date: string): string {
  const runs = reconciliationReports(cdir).filter((n) => n.startsWith(`${date}-`)).map((n) => { const r = RECONCILIATION_REPORT_RE.exec(n)!; return r[2] ? Number(r[2]) : 1; });
  return runs.length ? `${date}-reconciliation-${Math.max(...runs) + 1}.yaml` : `${date}-reconciliation.yaml`;
}

export type FastLaneCommit ={ sha: string; short: string; subject: string; body: string; settles: string[]; evidence: string | null; files: string[] };

/** The newest tasks changelog entry that carries a fast-lane watermark; null means scan all history. */
function fastLaneWatermark(tasksLog: any): string | null {
  for (const e of tasksLog?.entries ?? []) if (typeof e?.fast_lane_through === "string") return e.fast_lane_through;
  return null;
}

/** Commits after the watermark, oldest first, whose Constitution-Lane trailer says fast. */
export function fastLaneCommits(root: string, watermark: string | null): FastLaneCommit[] {
  if (watermark && Bun.spawnSync(["git", "cat-file", "-e", `${watermark}^{commit}`], { cwd: root }).exitCode !== 0) throw new Error(`fast_lane_through ${watermark} in tasks/changelog.yaml is not a commit in this repository; correct the watermark`);
  const fmt = "--format=%H%x1f%h%x1f%s%x1f%b%x1f%(trailers:key=Constitution-Lane,valueonly,separator=%x1d)%x1f%(trailers:key=Settles,valueonly,separator=%x1d)%x1f%(trailers:key=Evidence,valueonly,separator=%x1d)%x1e";
  const out: FastLaneCommit[] = [];
  for (const rec of git(root, ["log", "--reverse", fmt, watermark ? `${watermark}..HEAD` : "HEAD"]).split("\x1e")) {
    const [sha, short, subject, body, lane, settles, evidence] = rec.replace(/^\n/, "").split("\x1f");
    if (!sha || !lane?.split("\x1d").some((v) => v.trim().toLowerCase() === "fast")) continue;
    const files = git(root, ["show", "--name-only", "--format=", sha]).split("\n").map((s) => s.trim()).filter(Boolean);
    // Evidence is explicit: being the first changed file proves nothing about a record.
    const ev = (evidence ?? "").split("\x1d").map((s) => s.trim().replace(/^\.\//, "")).filter(Boolean)[0] ?? null;
    out.push({ sha, short, subject, body: body ?? "", settles: (settles ?? "").split("\x1d").map((s) => s.trim()).filter(Boolean), evidence: ev, files });
  }
  return out;
}

/** Why a fast-lane commit's Settles cannot apply: no Evidence trailer, or an Evidence path absent at that commit. */
function evidenceProblem(root: string, c: FastLaneCommit): string | null {
  if (!c.settles.length) return null;
  if (!c.evidence) return "has Settles without Evidence; name the repository path that proves the record in an Evidence trailer";
  if (Bun.spawnSync(["git", "cat-file", "-e", `${c.sha}:${c.evidence}`], { cwd: root, stdout: "pipe", stderr: "pipe" }).exitCode !== 0) return `names Evidence ${c.evidence}, which does not exist at that commit`;
  return null;
}

function proposeReconciliation(root: string, cdir: string, opts: ReconcileOptions, defaultBranch: string, schemas: SchemaSet): ReconcileResult {
  const date = opts.date ?? new Date().toISOString().slice(0, 10);
  const m: Model = loadModel(root, { constitutionDir: cdir });
  const cfg = m.constitution?.data ?? {};
  const head = git(root, ["rev-parse", "--short", "HEAD"]).trim();
  const exclusions: string[] = cfg.diff_exclusions ?? [];
  const writer = new ConstitutionWriter(cdir, opts.serializeYaml);
  const result: ReconcileResult = { archived: [], applied: [], settled: [], refusedSettles: [], commitMappings: [], proposed: [], routed: [], versions: {}, staleOwners: [], fastLane: [], commit: null, report: null };
  const commits = new CommitRecorder(root, defaultBranch, result.commitMappings);
  const mapEvidence = (label: string, evidence: any, epicFile?: string): any => {
    if (!evidence || typeof evidence !== "object" || Array.isArray(evidence) || evidence.kind !== "repository" || !looksLikeObjectPrefix(evidence.version)) return evidence;
    const full = looksLikeFullCommitId(evidence.version) ? null : resolveCommitObject(root, evidence.version);
    if (!looksLikeFullCommitId(evidence.version) && !full) return evidence;
    const mapped = commits.record(label, evidence.version, epicFile, full ?? undefined);
    return mapped === evidence.version ? evidence : { ...evidence, version: mapped };
  };

  // --epic accepts C and EPIC-C alike.
  const wantedEpics = opts.epics?.map((id) => id.trim().replace(/^EPIC-/, "")).filter(Boolean);
  const pending = m.epics.filter((e) => e.active && e.data?.closeout && !appliedPartial(m, e));
  const candidates = pending.filter((e) => !wantedEpics || wantedEpics.includes(e.data.id));
  const fastCommits = fastLaneCommits(root, fastLaneWatermark(m.changelogs.tasks?.data));
  if (!candidates.length && !fastCommits.length) {
    if (wantedEpics) {
      const ready = pending.map((e) => `EPIC-${e.data.id}`);
      throw new Error(`--epic ${wantedEpics.map((id) => `EPIC-${id}`).join(",")} matches no active epic that carries a closeout (${ready.length ? `ready: ${ready.join(", ")}` : "none is ready"}), and no fast-lane commit landed since the last reconcile; nothing to reconcile`);
    }
    throw new Error("no active epic carries a closeout and no fast-lane commit landed since the last reconcile; nothing to reconcile");
  }

  mapPatchCommits(m, candidates, commits, schemas);

  const register: { decisions: DecisionRecord[] } = m.openDecisions?.data ?? { decisions: [] };
  const usedIds = new Set(register.decisions.map((d) => d.id));
  const nextId = () => { let n = 1; while (usedIds.has(`OD-${String(n).padStart(2, "0")}`)) n++; const id = `OD-${String(n).padStart(2, "0")}`; usedIds.add(id); return id; };
  const changes: StageChanges = { product: {}, architecture: {}, "tech-spec": {}, tasks: {} };
  const add = (stage: StageId, kind: ChangeKind, text: string) => {
    (changes[stage][kind] ??= []).push(text);
  };
  const candidateTerms: string[] = [];

  for (const e of candidates) {
    const d = e.data; const co = d.closeout; const id = d.id;
    const tickets: any[] = d.tickets ?? [];
    // 1. actuals from git
    co.actuals = { ...actualsFor(root, tickets.map((t) => t.id), exclusions), merged_commit: head, measured_at: date };
    result.applied.push(`EPIC-${id}`);
    // 2. settled records; their commit evidence is mapped onto the default branch before it is copied to the record
    for (const [i, s] of (co.settled ?? []).entries()) {
      const why = settle(cdir, s.record, () => {
        const mapped = mapEvidence(`${e.path} closeout.settled[${i}].evidence.version`, s.evidence, e.path);
        s.evidence = mapped;
        return mapped;
      }, writer);
      if (!why) { result.settled.push(s.record); continue; }
      result.routed.push({ stage: "tech-spec", item: `could not settle ${s.record}: ${why}`, from: id });
      result.refusedSettles.push({ file: e.path, epic: `EPIC-${id}`, settles: String(s.record), reason: why });
    }
    co.settled = (co.settled ?? []).filter((s: { record: string }) => !result.refusedSettles.some((refused) => refused.file === e.path && refused.settles === String(s.record)));
    for (const [i, r] of (co.obligation_resolutions ?? []).entries()) {
      if (r && typeof r === "object" && !Array.isArray(r)) r.evidence = mapEvidence(`${e.path} closeout.obligation_resolutions[${i}].evidence.version`, r.evidence, e.path);
    }
    // 3. proposed decisions and rulings already approved during execution
    const decisions: DecisionRecord[] = d.decisions ?? [];
    for (const dec of decisions) {
      const existing = register.decisions.find((entry) => entry.id === dec.id);
      if (existing && dec.ruling && existing.question === dec.question) {
        if (existing.status === "closed") {
          // Several epics can carry the same Step-0 ruling. A conflicting ruling needs judgment, not a new id.
          if (!isDeepStrictEqual(existing.ruling, dec.ruling) || (dec.ruler && existing.ruler !== dec.ruler)) {
            result.routed.push({ stage: "tasks", item: `conflicting ruling for decision ${dec.id}; register kept unchanged; EPIC-${id} carried ${JSON.stringify({ ruling: dec.ruling, ...(dec.ruler ? { ruler: dec.ruler } : {}) })}`, from: id });
          }
          continue;
        }
        existing.status = "closed";
        existing.ruling = dec.ruling;
        if (dec.ruler) existing.ruler = dec.ruler;
        result.routed.push({ stage: "tasks", item: `decision ${dec.id} closed in place with the ruling EPIC-${id} carried`, from: id });
        continue;
      }
      const entry: DecisionRecord = { ...dec, status: dec.ruling ? "closed" : "proposed", proposed_by: `EPIC-${id} @ ${head}`, asked: dec.asked ?? { date, in: `EPIC-${id}` } };
      if (usedIds.has(entry.id)) { const fresh = nextId(); result.routed.push({ stage: "tasks", item: `decision ${entry.id} renumbered to ${fresh}`, from: id }); entry.id = fresh; } else usedIds.add(entry.id);
      register.decisions.push(entry);
      if (entry.status === "closed") result.routed.push({ stage: "tasks", item: `decision ${entry.id} added closed with the ruling EPIC-${id} carried`, from: id });
      else result.proposed.push(entry.id);
    }
    delete d.decisions;
    // 4. changelog entries and routing
    for (const ce of co.changelog_entries ?? []) {
      if (ce.directory === "tech-spec" || ce.directory === "tasks") add(ce.directory, ce.type, ce.text);
      else result.routed.push({ stage: ce.directory, item: ce.text, from: id });
    }
    for (const [i, sp] of (co.spec_patches ?? []).entries()) {
      if (typeof sp?.commit === "string") sp.commit = commits.record(`${e.path} closeout.spec_patches[${i}].commit`, sp.commit, e.path);
      add("tech-spec", "changed", `${sp.path}: ${sp.summary} (${sp.commit}, EPIC-${id})`);
    }
    const patches: CloseoutPatch[] = co.patches ?? [];
    for (const patch of patches) {
      add(patch.stage, "changed", `${targetKey(patch)}: ${patch.summary} (${patch.commit}, EPIC-${id})`);
    }
    for (const r of co.routed_upstream ?? []) result.routed.push({ stage: r.stage, item: r.item, from: id });
    // Code decisions are Stage 3's to rule on: adopt into guidelines or an ADR, or file a defect.
    for (const [i, cd] of (co.code_decisions ?? []).entries()) {
      if (typeof cd?.commit === "string") cd.commit = commits.record(`${e.path} closeout.code_decisions[${i}].commit`, cd.commit, e.path);
      result.routed.push({ stage: "tech-spec", item: `code decision (${cd.kind}): ${cd.summary} [${(cd.paths ?? []).join(", ")}] at ${cd.commit}`, from: id });
    }
    for (const t of co.candidate_terms ?? []) candidateTerms.push(`${t.term} (${t.where}, EPIC-${id})`);
    for (const fu of co.follow_ups ?? []) add("tasks", "added", `Follow-up from EPIC-${id}: ${fu}`);
    for (const df of co.tickets_deferred ?? []) add("tasks", "changed", `${df.id} deferred to ${df.route}: ${df.reason}`);
    // 5. archive when nothing is left open
    const open = tickets.filter(hasOpenTicket);
    const src = repositoryPath(m, e.path);
    writer.writeYaml(src, d);
    if (!open.length) {
      const dst = join(cdir, "tasks/completed", basename(e.path));
      writablePath(cdir, dst);
      mkdirSync(join(cdir, "tasks/completed"), { recursive: true });
      renameSync(src, dst);
      writer.moved(src, dst);
      result.archived.push(`EPIC-${id}`);
      add("tasks", "changed", `EPIC-${id} ${d.name} archived: ${co.tickets_completed.length} tickets, ${co.points_completed} points, ${co.actuals.diff_lines} diff lines, ${co.actuals.review_rounds} review round${co.actuals.review_rounds === 1 ? "" : "s"}`);
    } else {
      add("tasks", "changed", `EPIC-${id} closeout applied with ${open.length} ticket(s) still open; epic stays active`);
    }
  }

  // 6a. fast-lane commits: code-only fixes that skipped the epic flow. Each becomes a fixed line and settles its
  // records with repository evidence. The lane allows a fix inside one active epic's owned paths, so that is applied
  // with a routed note for the epic; a commit that names a ticket, or spans several active epics' paths, is routed.
  const activeEpics = m.epics.filter((e) => e.active && e.data?.id);
  const ticketRe = new RegExp(`\\b${cfg.acronym ?? "[A-Z]{2,6}"}-[A-Z]{1,2}[0-9]{3}\\b`);
  for (const c of fastCommits) {
    const owners = activeEpics.filter((e) => c.files.some((file) => (e.data.scope?.paths ?? []).some((p: string) => overlaps(file, p))));
    const ticket = ticketRe.exec(`${c.subject}\n${c.body}`)?.[0];
    const reason = ticket ? `names ticket ${ticket}; it belongs in that ticket's epic flow` : owners.length > 1 ? `touches paths owned by ${owners.map((e) => `EPIC-${e.data.id}`).join(" and ")}; the fast lane stays inside one active epic's paths` : evidenceProblem(root, c);
    if (reason) {
      result.routed.push({ stage: "tasks", item: `fast-lane commit ${c.short} "${c.subject}" ${reason}, and was not applied`, from: "fast-lane" });
      result.fastLane.push({ commit: c.short, subject: c.subject, status: "routed", settled: [], reason });
      continue;
    }
    const overlap = owners[0] ? `EPIC-${owners[0].data.id}` : undefined;
    if (overlap) result.routed.push({ stage: "tasks", item: `fast-lane commit ${c.short} "${c.subject}" was applied but touches paths ${overlap} owns; ${overlap}'s lead should rebase onto it and check that the epic's plan still holds`, from: "fast-lane" });
    add("tasks", "fixed", `${c.subject} (${c.short}, fast lane)`);
    const settledHere: string[] = [];
    for (const record of c.settles) {
      const why = settle(cdir, record, () => ({ kind: "repository", ref: c.evidence, version: c.short, date }), writer);
      if (!why) { settledHere.push(record); result.settled.push(record); }
      else {
        result.routed.push({ stage: "tech-spec", item: `fast-lane commit ${c.short} could not settle ${record}: ${why}`, from: "fast-lane" });
        result.refusedSettles.push({ file: `commit ${c.short}`, epic: "fast-lane", settles: record, reason: why });
      }
    }
    result.fastLane.push({ commit: c.short, subject: c.subject, status: "applied", settled: settledHere, ...(overlap ? { overlap } : {}) });
  }
  // 7. stale owner cross-check on archived ticket ids, and verification commands those tickets owned
  const archivedIds = new Set<string>();
  for (const e of candidates) if (result.archived.includes(`EPIC-${e.data.id}`)) for (const t of e.data.tickets ?? []) archivedIds.add(t.id);
  const guidelines = m.guidelines;
  if (guidelines) {
    const gd = guidelines.data;
    let changed = false;
    for (const vc of gd?.verification_commands ?? []) {
      if (vc.exists === false && vc.owner && archivedIds.has(vc.owner)) {
        if (commandResolves(m, vc.command)) { const owner = vc.owner; vc.exists = true; delete vc.owner; changed = true; add("tech-spec", "added", `Verification command ${vc.command} now exists (${owner})`); }
      }
    }
    // Live-verification recipes follow the same flag rule; only a command drive is resolved.
    for (const r of gd?.live_verification ?? []) {
      if (r.exists !== false || !r.owner || !archivedIds.has(r.owner)) continue;
      const commands = [r.launch, r.doctor, ...(r.drive_kind === "command" ? [r.drive] : []), ...(r.cleanup ? [r.cleanup] : [])];
      const unresolved = commands.filter((c) => !commandResolves(m, c));
      if (!unresolved.length) { r.exists = true; delete r.owner; changed = true; add("tech-spec", "added", `Live-verification recipe ${r.name} now runs`); }
    }
    // Share a pending Stage 3 entry with DRV-002. Pin mismatches must still fail TS-004 in the proposal.
    if (Object.keys(changes["tech-spec"]).length) {
      const layout = deriveLayout(m, true);
      for (const text of layout.changes) add("tech-spec", "changed", text);
      changed ||= layout.changes.length > 0;
    }
    if (changed) writer.writeFrontMatter(repositoryPath(m, guidelines.path), gd, guidelines.body ?? "");
  }
  const walk = (dir: string) => { for (const n of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, n.name); if (n.isDirectory()) { if (n.name !== "completed") walk(p); } else if (/\.(md|yaml)$/.test(n.name)) { const text = readFileSync(p, "utf8"); for (const id of archivedIds) if (new RegExp(`owner[^\\n]{0,40}\\b${id}\\b`, "i").test(text)) result.staleOwners.push(`.constitution/${relative(cdir, p)}: ${id}`); } } };
  walk(cdir);

  // 8. Changelogs and decisions.
  result.versions = writeChangelogs(m, writer, changes, date);
  writer.writeYaml(join(cdir, "reports/open-decisions.yaml"), register);

  // 9. routing report when anything needs a decision or a commit was mapped
  if (result.routed.length || result.refusedSettles.length || result.proposed.length || candidateTerms.length || result.staleOwners.length || result.commitMappings.length) {
    const reportPath = join(cdir, "reports", nextReconciliationReport(cdir, date));
    writer.writeYaml(reportPath, { date, commit: head, epics: candidates.map((e) => e.data.id), ...(result.commitMappings.length ? { commit_mappings: result.commitMappings } : {}), routed: result.routed, ...(result.refusedSettles.length ? { refused_settles: result.refusedSettles } : {}), proposed_decisions: result.proposed, candidate_terms: candidateTerms, ...(result.staleOwners.length ? { stale_owners: result.staleOwners } : {}), ...(result.fastLane.length ? { fast_lane: result.fastLane } : {}) });
    result.report = `.constitution/reports/${basename(reportPath)}`;
  }

  writer.verifyRoundTrip();
  writeConstitutionFile(cdir, join(cdir, "tasks/critical-path.md"), renderCriticalPath(loadModel(root, { constitutionDir: cdir })));
  return result;
}

export function reconcile(inputRoot: string, opts: ReconcileOptions = {}): ReconcileResult {
  const root = resolve(inputRoot);
  const cdir = join(root, ".constitution");
  requireCurrentLayout(root);
  requireValidReconciliation(plainScalarDigitCommentFindings(cdir), "constitution input");
  const current = loadModel(root);
  const wanted = current.constitution?.data?.default_branch ?? "main";
  const branch = git(root, ["rev-parse", "--abbrev-ref", "HEAD"]).trim();
  if (branch !== wanted) throw new Error(`reconcile runs on ${wanted}; current branch is ${branch}`);
  if (git(root, ["status", "--porcelain"]).trim()) throw new Error("working tree is not clean");
  const head = git(root, ["rev-parse", "HEAD"]).trim();
  const temporary = mkdtempSync(join(tmpdir(), "constitution-reconcile-"));
  let result: ReconcileResult;
  try {
    const proposal = join(temporary, ".constitution");
    const links = copyProposal(cdir, proposal);
    const schemas = new SchemaSet(resolve(import.meta.dir, "../../assets/schemas"));
    result = proposeReconciliation(root, proposal, opts, wanted, schemas);
    const publicationLinks = preparePublicationLinks(cdir, proposal, links);
    requireValidReconciliation(runChecks(loadModel(root, { constitutionDir: proposal }), { schemas, closingEpicIds: new Set(result.archived.map((id) => id.replace(/^EPIC-/, ""))) }));
    if (git(root, ["rev-parse", "HEAD"]).trim() !== head || git(root, ["rev-parse", "--abbrev-ref", "HEAD"]).trim() !== branch || git(root, ["status", "--porcelain"]).trim()) throw new Error("repository changed while preparing reconciliation; proposal was not applied");
    publishProposal(cdir, proposal, publicationLinks);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
  if (opts.commit !== false) {
    git(root, ["add", ".constitution"]);
    const after = [...result.applied, ...(result.fastLane.length ? [`${result.fastLane.length} fast-lane commit(s)`] : [])];
    const subject = `Reconcile constitution after ${after.join(", ")}`;
    const versions = Object.entries(result.versions).map(([stage, version]) => `${stage} ${version}`).join(", ");
    const body = [versions, result.archived.length ? `Archived: ${result.archived.join(", ")}` : "", result.settled.length ? `Settled: ${result.settled.join(", ")}` : "", result.proposed.length ? `Proposed decisions: ${result.proposed.join(", ")}` : "", result.fastLane.length ? `Fast lane: ${result.fastLane.map((c) => `${c.commit} ${c.status}`).join(", ")}` : "", result.routed.length ? `Routed: ${result.routed.map((r) => `${r.stage}: ${r.item}`).join("; ")}` : ""].filter(Boolean).join("\n");
    git(root, ["commit", "-q", "-m", subject, "-m", body]);
    result.commit = git(root, ["rev-parse", "--short", "HEAD"]).trim();
  }
  return result;
}
