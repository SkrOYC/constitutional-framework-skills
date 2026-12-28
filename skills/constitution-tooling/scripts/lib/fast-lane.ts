import { commitFiles, gitText, resolveCommitObject } from "./repo.ts";

export type FastLaneCommit = {
  sha: string;
  short: string;
  subject: string;
  body: string;
  settles: string[];
  evidence: string | null;
  files: string[];
};

/** The newest tasks changelog entry that carries a fast-lane watermark; null means scan all history. */
export function fastLaneWatermark(tasksLog: unknown): string | null {
  if (!tasksLog || typeof tasksLog !== "object" || !("entries" in tasksLog) || !Array.isArray(tasksLog.entries)) return null;
  for (const entry of tasksLog.entries) {
    if (entry && typeof entry === "object" && typeof entry.fast_lane_through === "string") return entry.fast_lane_through;
  }
  return null;
}

/** Commits after the watermark, oldest first, whose Constitution-Lane trailer says fast. */
export function fastLaneCommits(root: string, watermark: string | null, head = "HEAD"): FastLaneCommit[] {
  if (watermark && Bun.spawnSync(["git", "cat-file", "-e", `${watermark}^{commit}`], { cwd: root }).exitCode !== 0) throw new Error(`fast_lane_through ${watermark} in tasks/changelog.yaml is not a commit in this repository; correct the watermark`);
  const fmt = "--format=%H%x1f%h%x1f%s%x1f%b%x1f%(trailers:key=Constitution-Lane,valueonly,separator=%x1d)%x1f%(trailers:key=Settles,valueonly,separator=%x1d)%x1f%(trailers:key=Evidence,valueonly,separator=%x1d)%x1e";
  const out: FastLaneCommit[] = [];
  for (const rec of gitText(root, "log", "--reverse", "--abbrev=7", fmt, watermark ? `${watermark}..${head}` : head).split("\x1e")) {
    const [sha, short, subject, body, lane, settles, evidence] = rec.replace(/^\n/, "").split("\x1f");
    if (!sha || !lane?.split("\x1d").some((v) => v.trim().toLowerCase() === "fast")) continue;
    const files = commitFiles(root, sha);
    // Evidence is explicit: being the first changed file proves nothing about a record.
    const ev = (evidence ?? "").split("\x1d").map((s) => s.trim().replace(/^\.\//, "")).filter(Boolean)[0] ?? null;
    out.push({ sha, short, subject, body: body ?? "", settles: (settles ?? "").split("\x1d").map((s) => s.trim()).filter(Boolean), evidence: ev, files });
  }
  return out;
}

/** Why a fast-lane commit's Settles cannot apply: no Evidence trailer, or an Evidence path absent at that commit. */
export function evidenceProblem(root: string, c: FastLaneCommit): string | null {
  if (!c.settles.length) return null;
  if (!c.evidence) return "has Settles without Evidence; name the repository path that proves the record in an Evidence trailer";
  if (Bun.spawnSync(["git", "cat-file", "-e", `${c.sha}:${c.evidence}`], { cwd: root, stdout: "pipe", stderr: "pipe" }).exitCode !== 0) return `names Evidence ${c.evidence}, which does not exist at that commit`;
  return null;
}

/** Reconstruct settlements recorded as applied in this reconciliation entry. */
export function fastLaneSettlements(root: string, entry: unknown, previous: unknown, parent: string): { record: string; evidence: object }[] {
  if (!entry || typeof entry !== "object" || !previous || typeof previous !== "object") return [];
  const log = entry as { fixed?: unknown; date?: unknown };
  if (!Array.isArray(log.fixed) || typeof log.date !== "string") return [];
  const fixed = log.fixed;
  return fastLaneCommits(root, fastLaneWatermark(previous), parent).flatMap((commit) => {
    const start = `${commit.subject} (`;
    const prefixes = new Set(fixed.flatMap((line) => {
      if (typeof line !== "string" || !line.startsWith(start)) return [];
      const match = /^([0-9a-f]{7,64}), fast lane\)$/.exec(line.slice(start.length));
      return match && commit.sha.startsWith(match[1]!) ? [match[1]!] : [];
    }));
    const valid = [...prefixes].filter((prefix) => resolveCommitObject(root, prefix) === commit.sha);
    if (valid.length !== 1 || evidenceProblem(root, commit) || !commit.evidence) return [];
    return commit.settles.map((record) => ({ record, evidence: { kind: "repository", ref: commit.evidence, version: valid[0]!, date: log.date } }));
  });
}
