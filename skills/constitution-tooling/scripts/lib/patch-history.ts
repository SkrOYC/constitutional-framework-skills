// History shared by active patch checks and reconciliation. Source commits are bounded even
// when a later squash combines their corrections with code and closeout records.
import type { EpicDoc } from "./model.ts";
import type { CloseoutPatch } from "./patches.ts";
import { commitFiles, commitParents, gitText, isAncestorOf, resolveCommitObject, sameTreeOnPaths } from "./repo.ts";

interface SourcePatch {
  path: string;
  commit: string;
}

const CROSS_STAGE = /^\.constitution\/(?:constitution\.yaml$|(?:product|architecture|tasks)\/)/;

/** Original corrections may share a commit only with other recorded corrections. Legacy
 * references can also point at code or be unavailable, but cannot authorize another stage. */
export function sourceProblems(root: string, patches: CloseoutPatch[], legacy: SourcePatch[]): Map<string, string> {
  const targets = new Map<string, Set<string>>();
  const typed = new Set(patches.map((patch) => patch.commit));
  const problems = new Map<string, string>();
  for (const { path, commit } of [...patches, ...legacy]) {
    const paths = targets.get(commit) ?? new Set<string>();
    paths.add(".constitution/" + path.replace(/^\.constitution\//, ""));
    targets.set(commit, paths);
  }
  for (const [commit, paths] of targets) {
    const explicit = typed.has(commit);
    const revision = explicit ? commit : resolveCommitObject(root, commit);
    if (!revision) continue;
    const extra = commitFiles(root, revision).find((file) => !paths.has(file) && (explicit || CROSS_STAGE.test(file)));
    if (extra) problems.set(commit, `${commit} also changes ${extra}. Commit the recorded corrections separately`);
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
      if (after.start === after.end) {
        return before.start > after.start || before.end < after.start || !added.some((line) => removed.has(line));
      }
      return before.start === before.end || after.end <= before.start || before.end <= after.start;
    }));
}
