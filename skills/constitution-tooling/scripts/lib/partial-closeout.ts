import { posix } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { deriveLayout } from "./derive.ts";
import { fastLaneSettlements } from "./fast-lane.ts";
import { legacyStage3FilePath } from "./legacy-path.ts";
import { certaintyRecord, RECORD_LIST_KEYS, type EpicDoc, type Model } from "./model.ts";
import type { CloseoutPatch } from "./patches.ts";
import { commitFiles, gitText, looksLikeCommitId } from "./repo.ts";
import { parseYaml, splitFrontMatter } from "./yaml.ts";

type PatchEvidence = Pick<CloseoutPatch, "path" | "commit"> & Partial<Pick<CloseoutPatch, "stage" | "field">>;

interface AppliedCloseout {
  revision: string;
  unchanged: boolean;
  applied(patch: PatchEvidence): boolean;
  recordedChange(entry: unknown): boolean;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const LEGACY_PREFIX = /^\.constitution\//;
const GUIDELINES = ".constitution/tech-spec/guidelines.md";

function pathsAtLayoutUpdate(root: string, layout: unknown[], at?: string): (path: string) => boolean {
  const revision = at ?? gitText(root, "log", "-1", "--format=%H", "--", GUIDELINES).trim();
  const paths = layout.flatMap((row) => record(row) && typeof row.path === "string" ? [row.path] : []);
  // Include tree entries as well as files when layout paths are nested inside each other.
  const names = gitText(root, "--literal-pathspecs", "ls-tree", "-t", "-z", "--name-only", revision, "--", ...paths);
  const present = new Set(names.split("\0"));
  present.add(".");
  return (path) => present.has(posix.normalize(path).replace(/\/$/, ""));
}

/** Replay DRV-002 on a private copy. A committed layout describes the tree at its last update,
 * even if later work has created or removed another planned path. */
export function derivedGuidelines(m: Model, before: string, after: string, source: "HEAD" | "worktree", revision?: string): boolean {
  const previous = splitFrontMatter(before, GUIDELINES);
  const current = splitFrontMatter(after, GUIDELINES);
  if (!record(previous.data) || !Array.isArray(previous.data.layout) || previous.body !== current.body) return false;
  const pathExists = source === "HEAD" ? pathsAtLayoutUpdate(m.root, previous.data.layout, revision) : undefined;
  const replay = deriveLayout({ ...m, guidelines: { path: GUIDELINES, ...previous } }, true, pathExists);
  return replay.changes.length > 0 && isDeepStrictEqual(previous.data, current.data);
}

/** Find the committed partial closeout even if later ticket updates replaced its generated actuals. */
export function priorCloseout(m: Model, doc: EpicDoc): AppliedCloseout | undefined {
  const entries: unknown = m.changelogs.tasks?.data?.entries;
  if (!doc.data?.closeout || !Array.isArray(entries)) return;
  const parents = new Set<string>();
  for (const entry of entries) {
    if (record(entry) && entry.by === "reconcile" && looksLikeCommitId(entry.fast_lane_through)) {
      parents.add(entry.fast_lane_through);
    }
  }
  if (!parents.size) return;

  // A proposed archive still has its history under tasks/epics/ until publication.
  const path = doc.path.replace(/^\.constitution\/tasks\/completed\//, ".constitution/tasks/epics/");
  const history = gitText(m.root, "log", "--no-merges", "--diff-filter=AM", "--format=%H %P", "--", path);
  for (const line of history.split("\n")) {
    const [revision, parent] = line.split(" ");
    if (!revision || !parent || !parents.has(parent)) continue;
    if (!commitFiles(m.root, revision).includes(".constitution/tasks/changelog.yaml")) continue;
    const epic = parseYaml(gitText(m.root, "show", `${revision}:./${path}`), path);
    if (!record(epic) || epic.id !== doc.data.id || !record(epic.closeout)) continue;
    const closeout = epic.closeout;
    const measured = record(closeout.actuals) && closeout.actuals.merged_commit;
    if (!looksLikeCommitId(measured) || !parent.startsWith(measured)) continue;
    return {
      revision,
      unchanged: isDeepStrictEqual(closeout, doc.data.closeout),
      applied(patch) {
        if (patch.stage === undefined) {
          const path = legacyStage3FilePath(patch.path);
          return Array.isArray(closeout.spec_patches) && closeout.spec_patches.some((item) => record(item)
            && typeof item.path === "string" && path !== undefined && legacyStage3FilePath(item.path) === path && item.commit === patch.commit);
        }
        return Array.isArray(closeout.patches) && closeout.patches.some((item) => record(item)
          && item.stage === patch.stage && item.field === patch.field && item.path === patch.path && item.commit === patch.commit);
      },
      recordedChange(entry) {
        return Array.isArray(closeout.changelog_entries) && closeout.changelog_entries.some((prior) => isDeepStrictEqual(prior, entry));
      },
    };
  }
}

interface ReconciliationSnapshot {
  parent: string;
  /** Omitted for a proposal or an uncommitted reconciliation. */
  revision?: string;
  log: unknown;
  previous: unknown;
}

function settlementTarget(data: Record<string, unknown>, path: string, id?: string): unknown {
  const key = RECORD_LIST_KEYS[path];
  if (!key) return path.endsWith(".yaml") ? data : certaintyRecord(data, id);
  const rows = data[key];
  return Array.isArray(rows) ? rows.find((row) => record(row) && (row.id === id || row.name === id)) : undefined;
}

/** Replay a reconciliation from its parent and compare the whole protected record. */
export function generatedReconciliation(m: Model, path: string, before: string, after: string, snapshot: ReconciliationSnapshot): boolean {
  const { parent, revision, log, previous } = snapshot;
  const entry = record(log) && Array.isArray(log.entries) ? log.entries[0] : undefined;
  const oldEntries = record(previous) && Array.isArray(previous.entries) ? previous.entries : [];
  if (!record(entry) || entry.by !== "reconcile" || entry.fast_lane_through !== parent || oldEntries.some((old) => isDeepStrictEqual(entry, old))) return false;
  const applied = m.epics.filter((doc) => {
    const measured = doc.data.closeout?.actuals?.merged_commit;
    return looksLikeCommitId(measured) && parent.startsWith(measured);
  });
  try {
    const markdown = path.endsWith(".md");
    const old = markdown ? splitFrontMatter(before, path) : { data: parseYaml(before, path), body: "" };
    const next = markdown ? splitFrontMatter(after, path) : { data: parseYaml(after, path), body: "" };
    if (!record(old.data) || !record(next.data) || old.body !== next.body) return false;
    if (path === "tech-spec/guidelines.md" && Array.isArray(old.data.layout)) {
      const pathExists = revision ? pathsAtLayoutUpdate(m.root, old.data.layout, revision) : undefined;
      deriveLayout({ ...m, guidelines: { path: GUIDELINES, ...old } }, true, pathExists);
      const archived = new Set(applied.filter((doc) => !doc.active)
        .flatMap((doc) => (doc.data.tickets ?? []).map((ticket: { id: string }) => ticket.id)));
      for (const key of ["verification_commands", "live_verification"]) {
        const rows = old.data[key];
        if (!Array.isArray(rows)) continue;
        for (const [index, row] of rows.entries()) {
          const nextRows = next.data[key];
          const nextRow = Array.isArray(nextRows) ? nextRows[index] : undefined;
          if (record(row) && record(nextRow) && nextRow.exists === true && nextRow.owner === undefined && row.exists === false && typeof row.owner === "string" && archived.has(row.owner)) {
            row.exists = true;
            delete row.owner;
          }
        }
      }
    }
    const settlements = [
      ...fastLaneSettlements(m.root, entry, previous, parent),
      ...applied.flatMap((doc) => doc.data.closeout?.settled ?? []),
    ];
    for (const item of settlements) {
      if (typeof item?.record !== "string" || item.record.replace(LEGACY_PREFIX, "").split("#")[0] !== path) continue;
      const id = item.record.split("#")[1];
      const target = settlementTarget(old.data, path, id);
      const nextTarget = settlementTarget(next.data, path, id);
      if (!record(target) || !record(nextTarget) || nextTarget.certainty !== "settled" || !isDeepStrictEqual(nextTarget.evidence, item.evidence)) continue;
      target.certainty = "settled";
      target.evidence = item.evidence;
      delete target.assumption;
      delete target.decision;
      delete target.settles_when;
    }
    return isDeepStrictEqual(old.data, next.data);
  } catch { return false; }
}
