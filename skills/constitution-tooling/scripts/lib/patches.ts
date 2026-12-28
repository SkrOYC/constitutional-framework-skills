// The same ownership decision drives validation, wave construction, plan checks and reconciliation.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { CommitRecorder } from "./commit-recorder.ts";
import { fastLaneSettlements } from "./fast-lane.ts";
import { overlaps, ownsFile } from "./glob.ts";
import { isStageId, STAGE_LAYOUT, type EpicDoc, type Finding, type Model, type StageId } from "./model.ts";
import { derivedGuidelines, generatedTransition, priorCloseout } from "./partial-closeout.ts";
import { changedSinceHead, lastSharedCommit, preservesEdit, sourceProblems } from "./patch-history.ts";
import { commitFiles, commitParents, gitText, isAncestorOf, resolveCommitObject, sameTreeOnPaths } from "./repo.ts";
import { parseYaml } from "./yaml.ts";

interface PatchTarget {
  stage: StageId;
  path: string;
  field?: "archetype" | "concurrency";
}

export interface PatchGrant extends PatchTarget {
  approved_by: "wave_lead" | "standalone_lead" | "epic_lead";
  decision: string;
  handoff?: { from: string; revision: string };
}

export interface CloseoutPatch extends PatchTarget {
  summary: string;
  commit: string;
}

interface Claim {
  path: string;
  grant?: PatchGrant;
  patch?: CloseoutPatch;
  ambiguous?: boolean;
  released?: boolean;
  reconciledAt?: string;
}

interface PatchConflict {
  path: string;
  grant?: EpicDoc;
}

interface PatchOwnership {
  findings: Finding[];
  grants(doc: EpicDoc): PatchGrant[];
  paths(doc: EpicDoc): string[];
  conflict(a: EpicDoc, b: EpicDoc): PatchConflict | undefined;
}

const REVISION = /^[0-9a-f]{40}$/;
const EPIC = /^[A-Z]{1,2}$/;
const PREFIX = /^\.constitution\//;
const PROHIBITED = /[\x00-\x1f\\*?{}[\]#:]/;
const EXTRA_FILES: Partial<Record<StageId, RegExp>> = {
  product: /^product\/out-of-scope\/[^/]+\.md$/,
  architecture: /^architecture\/flows\/[^/]+\.md$/,
  "tech-spec": /^tech-spec\/(?:adrs\/[^/]+\.md|(?:contracts|data-models)\/.+\.meta\.yaml)$/,
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function target(value: Record<string, unknown>): value is Record<string, unknown> & PatchTarget {
  return typeof value.stage === "string" && isStageId(value.stage) && typeof value.path === "string"
    && (value.field === undefined || value.field === "archetype" || value.field === "concurrency");
}

function grant(value: unknown): value is PatchGrant {
  if (!record(value) || !target(value) || typeof value.decision !== "string" || !value.decision.trim()) return false;
  if (value.approved_by !== "wave_lead" && value.approved_by !== "standalone_lead" && value.approved_by !== "epic_lead") return false;
  const handoff = value.handoff;
  return handoff === undefined || (record(handoff) && typeof handoff.from === "string" && EPIC.test(handoff.from)
    && typeof handoff.revision === "string" && REVISION.test(handoff.revision));
}

function applied(value: unknown): value is CloseoutPatch {
  return record(value) && target(value) && typeof value.summary === "string" && !!value.summary.trim()
    && typeof value.commit === "string" && REVISION.test(value.commit);
}

function exactPath(path: string): boolean {
  return path.length > 0 && !PROHIBITED.test(path) && path.split("/").every((part) => part && part.trim() === part && part !== "." && part !== "..");
}

export function targetKey({ path, field }: PatchTarget): string {
  return field ? `${path}#${field}` : path;
}

function legacyPath(path: string): boolean {
  return exactPath(path) && path.startsWith("tech-spec/") && path !== "tech-spec/changelog.yaml";
}

function targetProblem({ stage, path, field }: PatchTarget): string | undefined {
  if (path === "constitution.yaml") {
    if ((stage === "product" && field === "archetype") || (stage === "tasks" && field === "concurrency")) return;
    return "constitution.yaml requires product field archetype or tasks field concurrency";
  }
  if (field !== undefined) return "only constitution.yaml takes a field";
  if (!exactPath(path) || !path.startsWith(stage + "/")) return `name one exact ${stage} file relative to .constitution/`;
  const layout = STAGE_LAYOUT[stage];
  if (path !== stage + "/changelog.yaml" && (layout.yaml.includes(path) || layout.prose.includes(path) || layout.fm.includes(path)
    || EXTRA_FILES[stage]?.test(path) || (stage === "tasks" && path.startsWith("tasks/epics/")))) return;
  return `${path} is not a patchable ${stage} record. Leave generated files, changelogs, archives and raw artifacts to their owners`;
}

function fileProblem(m: Model, doc: EpicDoc, path: string, legacyDirectory = false): string | undefined {
  const relative = doc.path.replace(PREFIX, "");
  if (path.startsWith("tasks/epics/") && path !== relative.replace(/^tasks\/completed\//, "tasks/epics/")) {
    return "an epic can patch only its own epic file";
  }
  // Reconcile moves a newly closing epic before validating the proposal.
  const file = path.startsWith("tasks/epics/") ? relative : path;
  try {
    const full = join(m.cdir, file);
    const stat = statSync(full);
    if ((stat.isFile() || (legacyDirectory && stat.isDirectory())) && realpathSync(full) === join(realpathSync(m.cdir), file)) return;
  } catch { /* fall through */ }
  return `name an existing regular file under .constitution/ without symlinks: ${path}`;
}

function gitFile(root: string, revision: string, path: string): string {
  return gitText(root, "show", `${revision}:./.constitution/${path}`);
}

// Ticket status and closeout are ordinary delivery updates. They can follow an approved planning
// correction on the same branch, but neither is a reason to record a Stage 4 patch.
function planningContent(text: string, path: string): unknown {
  const data = parseYaml(text, path);
  if (!record(data) || !Array.isArray(data.tickets)) throw new Error(`invalid epic at ${path}`);
  const { closeout, tickets, ...epic } = data;
  return {
    ...epic,
    tickets: tickets.map((ticket: unknown) => {
      if (!record(ticket)) throw new Error(`invalid ticket at ${path}`);
      const { status, ...content } = ticket;
      return content;
    }),
  };
}

/** Compare the approved content across rewritten history. */
export function equivalentPatch(root: string, patch: CloseoutPatch, mappedCommit: string): boolean {
  const { path, field, commit } = patch;
  const content = (revision: string): unknown => {
    const text = gitFile(root, revision, path);
    if (path.startsWith("tasks/epics/")) return planningContent(text, path);
    if (!field) return text;
    const data = parseYaml(text, path);
    if (!record(data)) throw new Error("invalid record");
    return data[field];
  };
  try {
    return isDeepStrictEqual(content(commit), content(mappedCommit));
  } catch { return false; }
}

function pinned(text: string, path: string): boolean {
  const data = parseYaml(text, path);
  return record(data) && data.pinned === true;
}

function delegatedPin(m: Model, path: string, commit?: string): boolean {
  if (!path.endsWith(".meta.yaml")) return false;
  if (m.metas.some((meta) => meta.path === ".constitution/" + path && meta.data?.pinned === true)) return true;
  // Preserve historical Stage 3 references that predate commit verification. Where local history
  // is available a writer cannot remove the pin in the very commit it cites as a correction.
  const sha = commit ? resolveCommitObject(m.root, commit) : null;
  for (const revision of sha ? [sha, sha + "^"] : ["HEAD"]) {
    try {
      if (pinned(gitFile(m.root, revision, path), path)) return true;
    } catch { /* New files and older projects can lack a repository or a prior version. */ }
  }
  return false;
}

/** Check original commits before attribution and mapped commits on the default branch. A squash may include other files. */
export function patchCommitProblem(root: string, patch: CloseoutPatch, authority?: PatchGrant["approved_by"], mapped: CloseoutPatch[] = []): string | undefined {
  if (!applied(patch)) return "name a committed correction with a full lowercase commit id";
  const problem = targetProblem(patch);
  if (problem) return problem;
  const { path, field, commit } = patch;
  try {
    if (resolveCommitObject(root, commit) !== commit) return `patch commit ${commit} is unavailable or ambiguous`;
    const parents = commitParents(root, commit);
    const [parent] = parents;
    if (!parent || parents.length !== 1) return `use a non-merge correction commit for ${path}`;
    const before = gitFile(root, parent, path);
    const after = gitFile(root, commit, path);
    if (before === after) return `commit ${commit} does not change ${path}`;
    if (path.startsWith("tasks/epics/") && isDeepStrictEqual(planningContent(before, path), planningContent(after, path))) {
      return `record an approved planning correction to ${path}. Routine status and closeout updates are not patches`;
    }
    if (authority === "epic_lead" && path.endsWith(".meta.yaml") && (pinned(before, path) || pinned(after, path))) {
      return `escalate the pinned sidecar ${path} before changing it`;
    }
    if (!field) return;
    const previous = parseYaml(before, path);
    const next = parseYaml(after, path);
    if (!record(previous) || !record(next)) return `cannot verify ${path} field ownership`;
    const allowed = new Set([field]);
    for (const edit of mapped) if (edit.path === path && edit.commit === commit && edit.field) allowed.add(edit.field);
    const changed = new Set([...Object.keys(previous), ...Object.keys(next)].filter((key) => !isDeepStrictEqual(previous[key], next[key])));
    if (changed.size !== allowed.size || [...allowed].some((key) => !changed.has(key))) {
      return `${commit} must change only ${path} field ${[...allowed].join(", ")}`;
    }
  } catch (error) {
    return `cannot verify patch ${commit}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

type Report = (doc: EpicDoc, pointer: string, message: string) => void;

function collectClaims(m: Model, doc: EpicDoc, report: Report, mapped: boolean): Map<string, Claim> {
  const claims = new Map<string, Claim>();
  const { scope, closeout } = doc.data;
  if (scope?.patches !== undefined && !Array.isArray(scope.patches)) report(doc, "/scope/patches", "provide a list of patch grants");
  if (closeout?.patches !== undefined && !Array.isArray(closeout.patches)) report(doc, "/closeout/patches", "provide a list of committed corrections");
  for (const [i, raw] of list(scope?.tech_spec_patchable).entries()) {
    const path = typeof raw === "string" ? raw.replace(PREFIX, "").replace(/\/$/, "") : "";
    const pointer = `/scope/tech_spec_patchable/${i}`;
    if (!legacyPath(path)) { report(doc, pointer, "tech_spec_patchable permits exact Stage 3 paths only. Use scope.patches for other stages"); continue; }
    if (claims.has(path)) report(doc, pointer, `duplicate patch path ${path}`);
    if (existsSync(join(m.cdir, path))) {
      const problem = fileProblem(m, doc, path, true);
      if (problem) report(doc, pointer, problem);
    }
    claims.set(path, { path });
  }
  for (const [i, item] of list(scope?.patches).entries()) {
    const pointer = `/scope/patches/${i}`;
    if (!grant(item)) { report(doc, pointer, "provide an explicit correction decision, authority and valid target or handoff"); continue; }
    const { path, approved_by, handoff } = item;
    const prior = claims.get(targetKey(item));
    const problem = targetProblem(item) ?? fileProblem(m, doc, path);
    if (problem) report(doc, pointer, problem);
    if (prior?.grant) report(doc, pointer, `combine corrections under one grant for ${path}`);
    if (approved_by === "epic_lead" && (item.stage !== "tech-spec" || !prior || (!problem && delegatedPin(m, path)))) {
      report(doc, pointer, "epic_lead requires an unpinned Stage 3 file listed in tech_spec_patchable. Escalate to the responsible lead");
    }
    if (handoff && approved_by !== "wave_lead") report(doc, pointer, "only wave_lead can authorize a handoff");
    claims.set(targetKey(item), { path, grant: item });
  }

  if (!closeout) return claims;
  const patches = list(closeout.patches);
  const explicit = patches.filter(applied);
  const legacy = list(closeout.spec_patches);
  const revisions = new Map<string, string>();
  let prior: ReturnType<typeof priorCloseout>;
  let problems = new Map<string, string>();
  try {
    // Only locally identifiable legacy references carry evidence about the files
    // changed. Normalize abbreviations before grouping them with explicit grants.
    const references = mapped ? [] : legacy.flatMap((item) => {
      if (!record(item) || typeof item.path !== "string" || typeof item.commit !== "string" || !legacyPath(item.path.replace(PREFIX, ""))) return [];
      const revision = resolveCommitObject(m.root, item.commit);
      if (!revision) return [];
      revisions.set(item.commit, revision);
      return [{ path: item.path, commit: revision }];
    });
    if (explicit.length || references.length) prior = priorCloseout(m, doc);
    if (!mapped) {
      const pending = explicit.filter((patch) => !prior?.applied(patch));
      const pendingLegacy = references.filter((patch) => !prior?.applied(patch));
      problems = sourceProblems(m.root, doc, pending, pendingLegacy);
      lastSharedCommit(m.root, doc, pending);
    }
  } catch (error) {
    report(doc, "/closeout", `cannot verify patch history: ${error instanceof Error ? error.message : String(error)}`);
  }
  for (const [i, item] of legacy.entries()) {
    if (!record(item) || typeof item.path !== "string") continue;
    const path = item.path.replace(PREFIX, "");
    const pointer = `/closeout/spec_patches/${i}`;
    if (!legacyPath(path)) { report(doc, pointer, "legacy spec_patches are Stage 3 only. Record approved corrections in closeout.patches"); continue; }
    // The existing TSK-016 diagnostic owns missing legacy references.
    if (!existsSync(join(m.cdir, path)) && !existsSync(join(m.root, item.path))) continue;
    const claim = claims.get(path);
    if (!claim || claim.grant) { report(doc, pointer, `${path} requires a matching tech_spec_patchable entry without an explicit grant`); continue; }
    const problem = fileProblem(m, doc, path);
    if (problem) { report(doc, pointer, problem); continue; }
    if (typeof item.commit === "string" && typeof item.summary === "string") {
      const problem = problems.get(revisions.get(item.commit) ?? item.commit);
      if (problem) report(doc, pointer, problem);
      if (delegatedPin(m, path, item.commit)) report(doc, pointer, `escalate the pinned sidecar ${path} and record approved edits in closeout.patches`);
      if (claim.patch) claim.ambiguous = true;
      claim.patch = { stage: "tech-spec", path, commit: item.commit, summary: item.summary };
    }
  }
  for (const [i, item] of patches.entries()) {
    const pointer = `/closeout/patches/${i}`;
    if (!applied(item)) { report(doc, pointer, "supply stage, exact path, summary and full patch commit"); continue; }
    const claim = claims.get(targetKey(item));
    if (!claim?.grant || claim.grant.stage !== item.stage || claim.grant.field !== item.field) {
      report(doc, pointer, `no matching scope.patches approval for ${item.path}`);
      continue;
    }
    if (claim.patch) report(doc, pointer, `record one correction commit for ${item.path}`);
    claim.patch = item;
    if (prior?.applied(item)) claim.reconciledAt = prior.revision;
    const problem = patchCommitProblem(m.root, item, claim.grant.approved_by, mapped || claim.reconciledAt ? explicit : [])
      ?? problems.get(item.commit);
    if (problem) report(doc, pointer, problem);
  }
  for (const { path, grant, patch } of claims.values()) {
    if (grant && !patch) report(doc, "/closeout/patches", `record the patch commit for ${path} or withdraw the unused grant`);
  }
  return claims;
}

function transferProblem(root: string, prior: EpicDoc, sources: Claim[], recipient: EpicDoc,
  targets: Claim[], revision: string, last: boolean): string | undefined {
  const path = sources[0]?.path;
  const patches = sources.flatMap((source) => source.patch ? [source.patch] : []);
  if (!path || patches.length !== sources.length || sources.some((s) => s.ambiguous) || !patches.some((p) => p.commit === revision)) {
    return `handoff.revision must pin the previous writer's recorded ${path} patch commit`;
  }
  if (sources.some((s) => s.grant?.approved_by === "standalone_lead")) return "a standalone assignment cannot transfer to a sibling";
  try {
    if (!sources[0]?.grant && patches[0]) {
      const problem = patchCommitProblem(root, patches[0]);
      if (problem) return problem;
    }
    const recorder = new CommitRecorder(root, "HEAD");
    const edits = targets.flatMap((t) => t.patch ? [recorder.record("successor", t.patch.commit, recipient.path)] : []);
    const first = edits.find((edit) => edits.every((other) => edit === other || isAncestorOf(root, edit, other)));
    if (edits.length && !first) return `ambiguous successor commits for ${path}`;
    const base = first ? first + "^" : "HEAD";
    const previous = new CommitRecorder(root, base);
    const mapped = patches.map((p) => ({ ...p, commit: previous.record("handoff.revision", p.commit, prior.path) }));
    const predecessor = previous.record("handoff.revision", revision, prior.path);
    for (const [i, original] of patches.entries()) {
      const edit = mapped[i];
      if (!edit || !isAncestorOf(root, original.commit, revision)) return `stale handoff for ${path}. Pin the last correction`;
      if (edit.commit !== original.commit && (patchCommitProblem(root, edit, undefined, mapped) || !equivalentPatch(root, original, edit.commit))) {
        return `cannot verify the rewritten predecessor for ${path}`;
      }
    }
    const files = [`.constitution/${path}`];
    if (!sameTreeOnPaths(root, predecessor, base, files)) {
      return `stale handoff for ${path}. Start from revision ${revision} with the previous edit intact`;
    }
    const dirty = changedSinceHead(root, path);
    if (!first && !dirty) return;
    if (first && last && !edits.some((next) => sameTreeOnPaths(root, next, "HEAD", files))) {
      return `stale handoff for ${path}. HEAD must contain the successor's recorded correction`;
    }
    for (const edit of mapped) {
      if (!preservesEdit(root, edit.commit, path, dirty)) return `the successor's correction to ${path} must preserve the edit at ${revision}`;
    }
  } catch (error) {
    return `cannot verify handoff for ${path}: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function generatedReconciliation(m: Model, path: string, before: string, after: string, source: "HEAD" | "worktree", parent: string, log: unknown, previous: unknown, revision?: string): boolean {
  const entries = record(log) && Array.isArray(log.entries) ? log.entries : [];
  const oldEntries = record(previous) && Array.isArray(previous.entries) ? previous.entries : [];
  const entry = entries[0];
  if (!record(entry) || entry.by !== "reconcile" || entry.fast_lane_through !== parent || oldEntries.some((old) => isDeepStrictEqual(entry, old))) return false;
  const fast = fastLaneSettlements(m.root, entry, previous, parent);
  return generatedTransition(m, path, before, after, source, parent, revision, fast);
}

function generatedWorktree(m: Model, path: string, before: string, after: string): boolean {
  if (path === "tech-spec/guidelines.md" && derivedGuidelines(m, before, after, "worktree")) return true;
  const parent = gitText(m.root, "rev-parse", "HEAD").trim();
  const previous = parseYaml(gitFile(m.root, parent, "tasks/changelog.yaml"), "tasks/changelog.yaml");
  return generatedReconciliation(m, path, before, after, "worktree", parent, m.changelogs.tasks?.data, previous);
}

function generatedHistory(m: Model, revision: string, path: string): boolean {
  const file = ".constitution/" + path;
  const history = gitText(m.root, "log", "--reverse", "--format=%H", revision + "..HEAD", "--", file).trim();
  if (!history) return true;
  for (const commit of history.split("\n")) {
    const parents = commitParents(m.root, commit);
    if (parents.length !== 1) return false;
    const parent = parents[0]!;
    const before = gitFile(m.root, parent, path);
    const after = gitFile(m.root, commit, path);
    if (path === "tech-spec/guidelines.md" && derivedGuidelines(m, before, after, "HEAD", commit)) continue;
    const log = parseYaml(gitFile(m.root, commit, "tasks/changelog.yaml"), "tasks/changelog.yaml");
    const oldLog = parseYaml(gitFile(m.root, parent, "tasks/changelog.yaml"), "tasks/changelog.yaml");
    const epics = commitFiles(m.root, commit).flatMap((name) => {
      if (!/^\.constitution\/tasks\/(?:epics|completed)\/EPIC-[A-Z]{1,2}-[^/]+\.yaml$/.test(name)) return [];
      try {
        const data = parseYaml(gitText(m.root, "show", commit + ":./" + name), name);
        if (!record(data)) return [];
        const doc = m.epics.find((item) => item.data.id === data.id);
        return doc ? [{ ...doc, path: name, active: name.includes("/epics/"), data }] : [];
      } catch { return []; }
    });
    if (!generatedReconciliation({ ...m, epics }, path, before, after, "HEAD", parent, log, oldLog, commit)) return false;
  }
  return true;
}

/** Rewritten commits must still contain the approved change. Compare the last writer
 * with HEAD, allowing ordinary status and closeout edits to the epic itself. */
function retainedProblem(m: Model, doc: EpicDoc, claims: Claim[]): string | undefined {
  const { root } = m;
  const corrections = claims.flatMap(({ grant, patch, reconciledAt }) => grant && patch ? [{ grant, patch, reconciledAt }] : []);
  if (!corrections.length) return;
  try {
    const recorder = new CommitRecorder(root, "HEAD");
    const mapped = corrections.map(({ patch }) => ({
      ...patch, commit: recorder.record("closeout.patches", patch.commit, doc.path),
    }));
    const lastShared = lastSharedCommit(root, doc, mapped);
    for (const [i, { grant, patch, reconciledAt }] of corrections.entries()) {
      const edit = mapped[i];
      if (!edit) return `cannot map the correction to ${patch.path}`;
      if (edit.commit !== patch.commit) {
        const problem = patchCommitProblem(root, edit, grant.approved_by, mapped);
        if (problem) return problem;
        if (!equivalentPatch(root, patch, edit.commit)) return `${edit.commit} lacks the approved ${targetKey(patch)} correction at ${patch.commit}`;
      }
      if (patch.field && edit.commit !== lastShared) continue;
      const revision = reconciledAt ?? edit.commit;
      const epic = patch.path.startsWith("tasks/epics/");
      const priorGuidelines = reconciledAt !== undefined && patch.path === "tech-spec/guidelines.md";
      const retained = epic
        ? equivalentPatch(root, { ...edit, commit: revision }, "HEAD")
        : sameTreeOnPaths(root, revision, "HEAD", [`.constitution/${patch.path}`])
          || (priorGuidelines && derivedGuidelines(m, gitFile(root, revision, patch.path), gitFile(root, "HEAD", patch.path), "HEAD"))
          || (reconciledAt !== undefined && generatedHistory(m, revision, patch.path));
      if (!retained) return `HEAD no longer contains the recorded correction to ${targetKey(patch)} at ${patch.commit}`;
      if (m.cdir !== join(root, ".constitution")) {
        const proposalPath = epic ? doc.path.replace(PREFIX, "") : patch.path;
        const proposed = readFileSync(join(m.cdir, proposalPath), "utf8");
        const head = gitFile(root, "HEAD", patch.path);
        const valid = epic ? isDeepStrictEqual(planningContent(head, patch.path), planningContent(proposed, patch.path))
          : generatedWorktree(m, patch.path, head, proposed);
        if (head !== proposed && !valid) return `the proposal no longer contains the recorded correction to ${targetKey(patch)} at ${patch.commit}`;
      }
      if (changedSinceHead(root, patch.path)) {
        const working = readFileSync(join(root, ".constitution", patch.path), "utf8");
        const preserved = epic
          ? isDeepStrictEqual(planningContent(working, patch.path), planningContent(gitFile(root, revision, patch.path), patch.path))
          : generatedWorktree(m, patch.path, gitFile(root, "HEAD", patch.path), working);
        if (!preserved) return `the worktree no longer contains the recorded correction to ${targetKey(patch)} at ${patch.commit}`;
      }
    }
  } catch (error) {
    return `cannot verify the recorded correction: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function overlapsCode(doc: EpicDoc, path: string): boolean {
  return list(doc.data?.scope?.paths).some((area) => typeof area === "string" && ownsFile(area, `.constitution/${path}`));
}

export function patchOwnership(m: Model, closingEpicIds?: ReadonlySet<string>, options: { mapped?: boolean } = {}): PatchOwnership {
  const findings: Finding[] = [];
  const invalid = new Set<EpicDoc>();
  const report: Report = (doc, pointer, message) => {
    findings.push({ id: "TSK-025", severity: "error", file: doc.path, pointer, message });
    invalid.add(doc);
  };
  const docs = m.epics.filter((doc) => doc.data?.id && (doc.active || closingEpicIds?.has(doc.data.id)));
  // Reconciliation checks original commits before mapping. Its proposed archive and
  // partial closeouts then contain mapped commits that may include a squash.
  const mapped = options.mapped ?? m.cdir !== join(m.root, ".constitution");
  const claims = new Map(docs.map((doc) => [doc, collectClaims(m, doc, report, mapped || closingEpicIds?.has(doc.data.id) === true)]));
  const all = (doc: EpicDoc): Claim[] => [...(claims.get(doc)?.values() ?? [])];
  const transfers = docs.flatMap((doc) => {
    const files = new Map<string, { from: string; revision: string }>();
    for (const { path, grant } of all(doc)) {
      if (!grant?.handoff) continue;
      if (files.has(path) && !isDeepStrictEqual(files.get(path), grant.handoff)) report(doc, "/scope/patches", `conflicting handoffs for ${path}`);
      files.set(path, grant.handoff);
    }
    return [...files].map(([path, handoff]) => ({ doc, path, ...handoff }));
  });
  const verified: Claim[] = [];
  for (const { doc, path, from, revision } of transfers) {
    const [prior, duplicate] = docs.filter((other) => other.data.id === from);
    const sources = prior ? all(prior).filter((claim) => claim.path === path) : [];
    const recipients = transfers.filter((t) => t.from === from && t.path === path);
    if (!prior || duplicate || prior === doc || !sources.length || invalid.has(prior) || recipients.length !== 1) {
      report(doc, "/scope/patches", `handoff for ${path} needs one distinct active predecessor and one recipient`);
      continue;
    }
    const last = !transfers.some((t) => t.from === doc.data.id && t.path === path);
    const targets = all(doc).filter((claim) => claim.path === path);
    const problem = transferProblem(m.root, prior, sources, doc, targets, revision, last);
    if (problem) report(doc, "/scope/patches", problem);
    else verified.push(...sources);
  }
  for (const doc of docs) {
    if (invalid.has(doc)) continue;
    // transferProblem checks each predecessor against the next writer's base and
    // verifies preservation through HEAD. Only the final writer must match exactly.
    const retained = all(doc).filter(({ path }) => !transfers.some((t) => t.from === doc.data.id && t.path === path));
    const problem = retainedProblem(m, doc, retained);
    if (problem) report(doc, "/closeout/patches", problem);
  }
  // A broken link keeps every writer in the affected chain blocked, regardless of epic file order.
  for (const source of verified) {
    if (!transfers.some((t) => t.path === source.path && invalid.has(t.doc))) source.released = true;
  }
  return {
    findings,
    grants: (doc) => all(doc).flatMap((claim) => claim.grant ? [claim.grant] : []),
    paths: (doc) => all(doc).filter((claim) => !claim.released).map(({ path, grant }) => grant?.field ? `${path}#${grant.field}` : path),
    conflict(a, b) {
      let legacy: PatchConflict | undefined;
      for (const [owner, other] of [[a, b], [b, a]] as const) {
        for (const claim of all(owner)) {
          const { path, grant, released } = claim;
          const overlap = all(other).some((candidate) => !candidate.released && overlaps(path, candidate.path));
          if (released || (!overlap && !overlapsCode(other, path))) continue;
          if (grant) return { path, grant: owner };
          legacy = { path };
        }
      }
      return legacy;
    },
  };
}
