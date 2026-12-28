// History shared by active patch checks and reconciliation. Source commits are bounded even
// when a later squash combines their corrections with code and closeout records.
import { CommitRecorder, type ReconcileCommitMapping } from "./commit-recorder.ts";
import { isStageId, type EpicDoc } from "./model.ts";
import type { CloseoutPatch } from "./patches.ts";
import { commitFiles, commitParents, gitText, isAncestorOf, sameTreeOnPaths } from "./repo.ts";

interface SourcePatch {
  path: string;
  commit: string;
}

function stageRecord(file: string): boolean {
  if (file === ".constitution/constitution.yaml") return true;
  const [directory, stage] = file.split("/", 2);
  return directory === ".constitution" && stage !== undefined && isStageId(stage);
}

/** A legacy reference may identify a merge. Plain diff-tree omits the changes a
 * merge introduced to its first parent, so compare those trees explicitly. */
function changedFiles(root: string, revision: string): string[] {
  const [first, second] = commitParents(root, revision);
  if (!first || !second) return commitFiles(root, revision);
  return gitText(root, "diff", "--no-renames", "--no-ext-diff", "--no-textconv", "--relative", "--name-only", "-z",
    first, revision, "--", ".constitution").split("\0").filter(Boolean);
}

/** Original corrections may share a commit only with other recorded corrections. Legacy
 * references can also point at code or be unavailable, but cannot authorize another record. */
export function sourceProblems(root: string, doc: EpicDoc, patches: CloseoutPatch[], legacy: SourcePatch[]): Map<string, string> {
  const targets = new Map<string, Set<string>>();
  const typed = new Set(patches.map((patch) => patch.commit));
  const problems = new Map<string, string>();
  const mappings: ReconcileCommitMapping[] = [];
  const recorder = new CommitRecorder(root, "HEAD", mappings);
  const squashes = new Map<string, Set<string>>();
  for (const { path, commit } of [...patches, ...legacy]) {
    const paths = targets.get(commit) ?? new Set<string>();
    paths.add(".constitution/" + path.replace(/^\.constitution\//, ""));
    targets.set(commit, paths);
  }
  for (const [commit, paths] of targets) {
    const unexpected = (file: string) => !paths.has(file) && (typed.has(commit) || stageRecord(file));
    const original = changedFiles(root, commit);
    const extra = original.find(unexpected);
    if (extra) {
      problems.set(commit, `${commit} also changes ${extra}. Commit the recorded corrections separately`);
      continue;
    }
    const counterpart = recorder.record("closeout", commit, doc.path);
    if (counterpart === commit) continue;
    const squashed = mappings.some((mapping) => mapping.from === commit && mapping.method === "squash");
    const changed = changedFiles(root, counterpart);
    if (squashed) {
      const allowed = squashes.get(counterpart) ?? new Set([doc.path]);
      for (const path of paths) allowed.add(path);
      squashes.set(counterpart, allowed);
    } else {
      const extra = changed.find(unexpected);
      if (extra) {
        problems.set(commit, `${counterpart} also changes ${extra}. Verify the counterpart of ${commit}`);
        continue;
      }
    }
    // Legacy references to code carry no assertion about the technical record's
    // contents. When the record was actually edited, verify that edit after mapping.
    for (const file of paths) {
      if (file.startsWith(".constitution/tech-spec/") && original.includes(file)
        && (!changed.includes(file) || !sameTreeOnPaths(root, commit, counterpart, [file]))) {
        problems.set(commit, `${counterpart} lacks the approved correction to ${file} at ${commit}`);
      }
    }
  }
  // A verified squash can include implementation and delivery work. Every stage
  // correction still needs a recorded source commit that maps to this squash.
  for (const [counterpart, allowed] of squashes) {
    const extra = commitFiles(root, counterpart).find((file) => stageRecord(file) && !allowed.has(file));
    if (!extra) continue;
    for (const { from, to } of mappings) {
      if (to === counterpart) problems.set(from, `${counterpart} also changes ${extra}. Record the approved correction before merging`);
    }
  }
  return problems;
}

/** A single epic can change both shared fields in separate commits. The file must pass intact between them. */
export function lastSharedCommit(root: string, doc: EpicDoc, patches: CloseoutPatch[]): string | undefined {
  const [first, second] = patches.filter((patch) => patch.field);
  if (!first || !second || first.commit === second.commit) return first?.commit;
  const [earlier, later] = isAncestorOf(root, first.commit, second.commit) ? [first, second] : [second, first];
  const [parent] = commitParents(root, later.commit);
  if (!parent || !isAncestorOf(root, earlier.commit, parent) || !sameTreeOnPaths(root, earlier.commit, parent, [".constitution/constitution.yaml"])) {
    throw new Error(`TSK-025 ${doc.path}: preserve constitution.yaml between the corrections to ${earlier.field} and ${later.field}`);
  }
  return later.commit;
}

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm;

// A zero-length range names the gap after the given line. All other ranges start at
// a one-based line number. Express both as zero-based, half-open intervals.
function interval(line: string | undefined, count: string | undefined) {
  const length = Number(count ?? 1);
  const start = Number(line) - (length ? 1 : 0);
  return { start, end: start + length };
}

export function changedSinceHead(root: string, path: string): boolean {
  return !!gitText(root, "diff", "--name-only", "--no-ext-diff", "--no-textconv", "HEAD", "--", ".constitution/" + path);
}

function changes(root: string, path: string, a: string, b?: string) {
  const diff = gitText(root, "diff", "--unified=0", "--inter-hunk-context=0", "--no-color", "--no-ext-diff",
    "--no-textconv", "--no-renames", a, ...(b ? [b] : []), "--", ".constitution/" + path);
  const hunks = [...diff.matchAll(HUNK)];
  if (diff && !hunks.length) throw new Error(`cannot compare text changes in ${path}`);
  return hunks.map((header, i) => {
    const lines = diff.slice(header.index, hunks[i + 1]?.index).split("\n");
    const deleted = lines.filter((line) => line.startsWith("-")).map((line) => line.slice(1));
    const content = deleted.filter((line) => line.trim());
    const removed = new Set(content.length ? content : deleted);
    const added = lines.filter((line) => line.startsWith("+")).map((line) => line.slice(1));
    return { before: interval(header[1], header[2]), after: interval(header[3], header[4]), removed, added };
  });
}

/** Compare in the predecessor's coordinates. A replacement of either neighbor can
 * restore a deletion, while an unrelated insertion in the same gap is legitimate. */
export function preservesEdit(root: string, revision: string, path: string, dirty: boolean): boolean {
  const later = changes(root, path, revision, "HEAD");
  if (dirty) later.push(...changes(root, path, revision));
  return changes(root, path, revision + "^", revision).every(({ after, removed }) =>
    later.every(({ before, added }) => {
      if (before.start > after.end || before.end < after.start) return true;
      // A replacement can both insert protected lines and remove obsolete ones.
      if (added.some((line) => removed.has(line))) return false;
      return after.start === after.end || before.start === before.end || after.end <= before.start || before.end <= after.start;
    }));
}
