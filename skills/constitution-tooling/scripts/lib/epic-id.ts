// Epic ids follow one strict sequence: A-Z, then AA-AZ, BA-BZ, ... ZZ. OD is reserved for decision-owned spikes.
import { basename } from "node:path";
import type { EpicDoc, Finding, Model, Severity } from "./model.ts";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const RESERVED_EPIC_IDS: ReadonlySet<string> = new Set(["OD"]);
const f = (id: string, severity: Severity, file: string, message: string, pointer?: string): Finding => ({ id, severity, file, message, pointer });

function* epicIdSequence(): Generator<string> {
  for (const first of ALPHABET) yield first;
  for (const first of ALPHABET) for (const second of ALPHABET) yield first + second;
}

/** Rank of an epic id in the sequence, or Infinity when it is not in the schema's one-or-two-letter range. */
function epicIdRank(id: string): number {
  if (!/^[A-Z]{1,2}$/.test(id)) return Number.POSITIVE_INFINITY;
  if (id.length === 1) return ALPHABET.indexOf(id);
  return ALPHABET.length + ALPHABET.indexOf(id[0]!) * ALPHABET.length + ALPHABET.indexOf(id[1]!);
}

export function compareEpicIds(a: string, b: string): number {
  return epicIdRank(a) - epicIdRank(b) || a.localeCompare(b);
}

/** The next `count` ids in sequence that are neither reserved nor in `used`; gaps in the sequence are free. */
export function nextEpicIds(used: Iterable<string>, count: number): string[] {
  const taken = new Set(used);
  const out: string[] = [];
  for (const id of epicIdSequence()) {
    if (RESERVED_EPIC_IDS.has(id) || taken.has(id)) continue;
    out.push(id);
    if (out.length === count) return out;
  }
  if (out.length < count) throw new Error(`only ${out.length} free epic id(s) remain in the A-Z and AA-ZZ sequence`);
  return out;
}

/** Every id an active or completed epic uses, including a file's id when the record itself lacks one. */
export function usedEpicIds(epics: readonly EpicDoc[]): Set<string> {
  const used = new Set<string>();
  for (const epic of epics) {
    if (typeof epic.data?.id === "string" && epic.data.id) used.add(epic.data.id);
    if (epic.fileId) used.add(epic.fileId);
  }
  return used;
}

/** The id an epic record declares, or the id its file name carries when the record lacks one. */
export function epicIdOf(epic: EpicDoc): string | null {
  if (typeof epic.data?.id === "string" && epic.data.id) return epic.data.id;
  return epic.fileId;
}

type GitResult = { ok: boolean; out: string };

function git(root: string, args: string[]): GitResult {
  try {
    const result = Bun.spawnSync(["git", "--no-optional-locks", ...args], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_OPTIONAL_LOCKS: "0" },
    });
    return { ok: result.exitCode === 0, out: result.stdout.toString().trim() };
  } catch {
    return { ok: false, out: "" };
  }
}

/**
 * The ref holding the authoritative default branch, or null when git or every candidate ref is unavailable. Candidate
 * names are tried in priority order, and for each name the remote-tracking ref is tried before the local branch so a
 * stale local default branch never hides a fetched one.
 */
function defaultBranchRef(root: string, configured: unknown): string | null {
  if (!git(root, ["rev-parse", "--is-inside-work-tree"]).out.startsWith("true")) return null;
  const names: string[] = [];
  const addName = (name: string | undefined): void => {
    const trimmed = name?.trim();
    if (trimmed && !names.includes(trimmed)) names.push(trimmed);
  };
  if (typeof configured === "string") addName(configured);
  const originHead = git(root, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]);
  if (originHead.ok && originHead.out) addName(originHead.out.replace(/^origin\//, ""));
  addName("main");
  addName("master");
  for (const name of names) {
    for (const prefix of ["refs/remotes/origin/", "refs/heads/"]) {
      const ref = `${prefix}${name}`;
      if (git(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).out) return ref;
    }
  }
  return null;
}

type DefaultBranchEpic = { path: string; id: string };

type DefaultBranchEpics = {
  /** Epic files at the default branch's merge base with HEAD, the authority for newness and removal; null when unavailable. */
  baseline: DefaultBranchEpic[] | null;
  /** Ids the default branch ref tip uses, which a new epic must not reuse or skip past. */
  tipIds: Set<string>;
};

const EPIC_FILE_NAME = /^EPIC-([A-Z]{1,2})-[^/]+\.yaml$/;

function epicFilesAt(root: string, revision: string): DefaultBranchEpic[] | null {
  const tree = git(root, ["ls-tree", "-r", "--name-only", revision, "--", ".constitution/tasks/epics", ".constitution/tasks/completed"]);
  if (!tree.ok) return null;
  const out: DefaultBranchEpic[] = [];
  for (const line of tree.out.split("\n")) {
    const path = line.trim();
    if (!path) continue;
    const match = EPIC_FILE_NAME.exec(basename(path));
    if (match?.[1]) out.push({ path, id: match[1] });
  }
  return out;
}

/**
 * The baseline epic files and the default branch ref tip's ids, or null when git or the default branch ref cannot be
 * read. The baseline is the default branch's merge base with HEAD, so epics the default branch gained after the branch
 * point do not read as removed, while the ref tip supplies the ids a new epic must take after. A missing merge base, as
 * in a shallow or grafted clone whose HEAD shares no visible ancestor with the default branch, leaves the baseline null
 * while the ref tip still counts.
 */
function readDefaultBranchEpics(m: Model): DefaultBranchEpics | null {
  const branch = defaultBranchRef(m.root, m.constitution?.data?.default_branch);
  if (!branch) return null;
  const tip = epicFilesAt(m.root, branch);
  if (!tip) return null;
  const tipIds = new Set(tip.map((ref) => ref.id));
  const mergeBase = git(m.root, ["merge-base", branch, "HEAD"]);
  if (!mergeBase.ok || !mergeBase.out) return { baseline: null, tipIds };
  return { baseline: epicFilesAt(m.root, mergeBase.out), tipIds };
}

/**
 * Every epic id a new epic must avoid: the working tree's, the default branch ref tip's, and the baseline's. Without a
 * resolved default branch ref it is the working tree's alone; without a baseline the ref tip still counts.
 */
export function takenEpicIds(m: Model): Set<string> {
  const used = usedEpicIds(m.epics);
  const gitEpics = readDefaultBranchEpics(m);
  if (!gitEpics) return used;
  for (const ref of gitEpics.baseline ?? []) used.add(ref.id);
  for (const id of gitEpics.tipIds) used.add(id);
  return used;
}

/**
 * TSK-024: epic ids form one strict sequence, and existing ids are never renamed or removed. The baseline epic ids
 * are grandfathered while an epic whose id does not appear in the baseline must take the next free id, counted after
 * the ids the default branch ref tip uses. Duplicate ids across active and completed epics are an error, and are the
 * only TSK-024 findings when the baseline is unavailable.
 */
export function checkEpicIds(m: Model): Finding[] {
  if (!m.present.tasks) return [];
  const out: Finding[] = [];
  const byId = new Map<string, EpicDoc[]>();
  for (const epic of m.epics) {
    const id = epicIdOf(epic);
    if (!id) continue;
    const group = byId.get(id);
    if (group) group.push(epic);
    else byId.set(id, [epic]);
  }
  for (const [id, group] of byId) {
    if (group.length < 2) continue;
    const [first, ...rest] = [...group].sort((a, b) => a.path.localeCompare(b.path));
    for (const epic of rest) out.push(f("TSK-024", "error", epic.path, `epic id ${id} is used by more than one epic; ${first!.path} already uses it`, "/id"));
  }
  const gitEpics = readDefaultBranchEpics(m);
  if (!gitEpics?.baseline) return out;
  const baselineIds = new Set(gitEpics.baseline.map((ref) => ref.id));
  const workingIds = usedEpicIds(m.epics);
  const reportedMissing = new Set<string>();
  for (const ref of gitEpics.baseline) {
    if (workingIds.has(ref.id) || reportedMissing.has(ref.id)) continue;
    reportedMissing.add(ref.id);
    out.push(f("TSK-024", "error", ref.path, `epic id ${ref.id} exists at the baseline (the default branch's merge base with HEAD) but no active or completed epic in the working tree uses it; existing epic ids are never renamed or removed`, "/id"));
  }
  const named: { epic: EpicDoc; id: string }[] = [];
  for (const epic of m.epics) {
    const id = epicIdOf(epic);
    if (id === null || baselineIds.has(id)) continue;
    named.push({ epic, id });
  }
  named.sort((a, b) => compareEpicIds(a.id, b.id));
  if (!named.length) return out;
  const newEpics = new Set(named.map(({ epic }) => epic));
  const used = new Set<string>([
    ...usedEpicIds(m.epics.filter((epic) => !newEpics.has(epic))),
    ...baselineIds,
    ...gitEpics.tipIds,
  ]);
  // A new epic keeps its id when the id is free and equals the next free one; a rejected epic consumes no free id, so
  // the epics after it keep the ids they expect and each rejected epic is told the first id still free after them.
  const kept = new Set<string>();
  for (const { id } of named) {
    if (used.has(id)) continue;
    const want = nextEpicIds(new Set([...used, ...kept]), 1)[0]!;
    if (id === want) kept.add(id);
  }
  const reserved = new Set<string>([...used, ...kept]);
  for (const { epic, id } of named) {
    if (kept.has(id)) continue;
    const want = nextEpicIds(reserved, 1)[0]!;
    reserved.add(want);
    if (gitEpics.tipIds.has(id)) out.push(f("TSK-024", "error", epic.path, `new epic id ${id} is already used on the default branch; the next free id is ${want}`, "/id"));
    else if (used.has(id)) out.push(f("TSK-024", "error", epic.path, `new epic id ${id} is already used; the next free id is ${want}`, "/id"));
    else out.push(f("TSK-024", "error", epic.path, `new epic id ${id} is out of sequence; the next free id is ${want}`, "/id"));
  }
  return out;
}
