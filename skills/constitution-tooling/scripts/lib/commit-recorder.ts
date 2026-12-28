// Share commit attribution between pre-merge handoff checks and post-merge reconciliation.
import { ancestryPathCommits, commitFiles, commitParents, commitPatchId, commitSubject, commitsSinceMergeBase, isAncestorOf, mergeBaseCommit, refTipsContaining, resolveCommitId, sameTreeOnPaths, type RangeCommit } from "./repo.ts";

export interface ReconcileCommitMapping {
  record: string;
  from: string;
  to: string;
  method: "patch-id" | "subject" | "squash";
}

const SQUASH_SEARCH_LIMIT = 1000;

/**
 * Resolves recorded commits onto the default branch or a handoff recipient's base. An ancestor is normalized to its full id; a
 * commit rewritten by a rebase merge is mapped to the unique counterpart on the default branch, matched first by
 * stable patch id over the complete post-merge-base range and then by exact subject, and the mapping is reported.
 * A commit collapsed by a squash merge maps to the single non-merge default-branch commit that introduced its epic's
 * closeout only when the original is a non-merge commit with changed paths, that commit changes every path the
 * original changed, and a local commit descending from the original has the same tree as the default-branch commit that
 * introduced the epic's closeout on the paths it changed. A commit missing locally or without a unique counterpart
 * refuses reconciliation before anything is written.
 */
export class CommitRecorder {
  private readonly known = new Map<string, { mapped: string; method: "ancestor" | ReconcileCommitMapping["method"] }>();
  private readonly subjects = new Map<string, string>();
  private readonly patchIds = new Map<string, string | null>();
  private readonly ranges = new Map<string, RangeCommit[]>();
  private readonly bases = new Map<string, string | null>();
  private readonly changedPaths = new Map<string, Set<string>>();
  private readonly squashCandidates = new Map<string, string | null>();

  constructor(private readonly root: string, private readonly branch: string, private readonly mappings: ReconcileCommitMapping[] = []) {}

  private subject(sha: string): string {
    let subject = this.subjects.get(sha);
    if (subject === undefined) { subject = commitSubject(this.root, sha); this.subjects.set(sha, subject); }
    return subject;
  }

  private patchId(sha: string): string | null {
    if (!this.patchIds.has(sha)) this.patchIds.set(sha, commitPatchId(this.root, sha));
    return this.patchIds.get(sha) ?? null;
  }

  private range(original: string): RangeCommit[] {
    let range = this.ranges.get(original);
    if (range === undefined) { range = commitsSinceMergeBase(this.root, original, this.branch); this.ranges.set(original, range); }
    return range;
  }

  private base(original: string): string | null {
    let base = this.bases.get(original);
    if (base === undefined) { base = mergeBaseCommit(this.root, original, this.branch); this.bases.set(original, base); }
    return base;
  }

  private files(sha: string): Set<string> {
    let files = this.changedPaths.get(sha);
    if (files === undefined) { files = new Set(commitFiles(this.root, sha)); this.changedPaths.set(sha, files); }
    return files;
  }

  private squashCandidate(original: string, epicFile: string): string | null {
    const base = this.base(original);
    const range = base ? `${base}..${this.branch}` : this.branch;
    const key = `${range}\u0000${epicFile}`;
    let candidate = this.squashCandidates.get(key);
    if (candidate === undefined) {
      const log = Bun.spawnSync(["git", "--no-optional-locks", "log", "--format=%H%x1f%P", "--diff-filter=AM", range, "--", epicFile], {
        cwd: this.root, stdout: "pipe", stderr: "pipe", env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
      });
      if (log.exitCode !== 0) throw new Error(`cannot inspect squash history for ${epicFile}: ${log.stderr.toString().trim()}`);
      const entries = log.stdout.toString().split("\n").filter(Boolean);
      candidate = null;
      if (entries.length === 1) {
        const [sha, parents = ""] = (entries[0] ?? "").split("\x1f");
        if (sha && parents.trim().split(/\s+/).filter(Boolean).length <= 1) candidate = sha;
      }
      this.squashCandidates.set(key, candidate);
    }
    return candidate;
  }

  private localSquashStateMatches(original: string, candidate: string, paths: string[]): boolean {
    const checked = new Set<string>();
    for (const tip of refTipsContaining(this.root, original)) {
      for (const sha of [tip, ...ancestryPathCommits(this.root, original, tip, SQUASH_SEARCH_LIMIT)]) {
        if (checked.has(sha)) continue;
        if (checked.size >= SQUASH_SEARCH_LIMIT) return false;
        checked.add(sha);
        if (sameTreeOnPaths(this.root, sha, candidate, paths)) return true;
      }
    }
    return false;
  }

  private squashCounterpart(original: string, epicFile?: string): string | null {
    if (!epicFile || commitParents(this.root, original).length > 1) return null;
    const originalFiles = this.files(original);
    if (!originalFiles.size) return null;
    const candidate = this.squashCandidate(original, epicFile);
    if (!candidate) return null;
    const squashFiles = this.files(candidate);
    for (const path of originalFiles) if (!squashFiles.has(path)) return null;
    return this.localSquashStateMatches(original, candidate, [...squashFiles]) ? candidate : null;
  }

  record(record: string, written: string, epicFile?: string, resolved?: string): string {
    const full = resolved ?? resolveCommitId(this.root, written);
    if (!full) throw new Error(`cannot record ${record}: commit ${written} is not present locally, so reconciliation cannot verify it is an ancestor of ${this.branch}`);
    const cached = this.known.get(full);
    if (cached) {
      if (cached.method !== "ancestor") this.mappings.push({ record, from: full, to: cached.mapped, method: cached.method });
      return cached.mapped;
    }
    if (isAncestorOf(this.root, full, this.branch)) {
      this.known.set(full, { mapped: full, method: "ancestor" });
      return full;
    }
    const originalSubject = this.subject(full);
    const targetPatch = this.patchId(full);
    let patchMatches = 0;
    let patchMatch: string | null = null;
    const subjectMatches: string[] = [];
    for (const candidate of this.range(full)) {
      if (candidate.subject === originalSubject) subjectMatches.push(candidate.sha);
      if (targetPatch && patchMatches < 2 && candidate.patchId === targetPatch) {
        patchMatches++;
        patchMatch = candidate.sha;
      }
    }
    if (patchMatches === 1 && patchMatch) {
      this.known.set(full, { mapped: patchMatch, method: "patch-id" });
      this.mappings.push({ record, from: full, to: patchMatch, method: "patch-id" });
      return patchMatch;
    }
    // A squash can retain the original subject. Its verified lane tree accounts
    // for the code and closeout files that an ordinary subject match cannot.
    const squashMatch = this.squashCounterpart(full, epicFile);
    if (subjectMatches.length === 1 && subjectMatches[0] && subjectMatches[0] !== squashMatch) {
      const mapped = subjectMatches[0];
      this.known.set(full, { mapped, method: "subject" });
      this.mappings.push({ record, from: full, to: mapped, method: "subject" });
      return mapped;
    }
    if (squashMatch) {
      this.known.set(full, { mapped: squashMatch, method: "squash" });
      this.mappings.push({ record, from: full, to: squashMatch, method: "squash" });
      return squashMatch;
    }
    const patchSummary = patchMatches === 0 ? "no stable patch-id match" : patchMatches === 1 ? "1 stable patch-id match" : "multiple stable patch-id matches";
    const subjectSummary = subjectMatches.length === 0 ? "no exact subject match" : subjectMatches.length === 1 ? "1 exact subject match" : "multiple exact subject matches";
    throw new Error(`cannot record ${record}: commit ${written} is not an ancestor of ${this.branch} and has no unique counterpart on ${this.branch} (${patchSummary}, ${subjectSummary}); if the lane was squash-merged, fetch the lane branch or a tag containing it so the squashed lane state can be verified; nothing was committed`);
  }
}
