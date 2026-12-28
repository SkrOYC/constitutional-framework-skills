// Repository-facing lookups shared by validate, reconcile, and derive: command resolution and lockfile pins.
import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { exists, readText, type Model } from "./model.ts";

// A compound command resolves only when every segment joined by &&, || or ; resolves, and every script
// path passed as an argument exists; a bare first token is looked up on PATH or in package scripts.
export function commandResolves(m: Model, command: string): boolean {
  // A `bash -c '<script>'` or `sh -c '<script>'` wrapper is one command: its script is shell syntax (`!`, `for`,
  // `done`), not a list of executables, so splitting it on `&&` and `;` would test keywords as binaries. It resolves
  // when the shell exists and every repository file path the script names exists.
  const wrapped = /^(bash|sh)\s+-c\s+'([^']*)'$/s.exec(command.trim());
  if (wrapped) {
    const paths = [...wrapped[2]!.matchAll(/(?:^|[\s='"])((?:\.\/)?\.?[\w@-][\w.@-]*(?:\/[\w.@-]+)+\.(?:md|sh|bash|ts|js|mjs|cjs|py|yaml|yml|json))(?=$|[\s'";])/g)].map((mm) => mm[1]!.replace(/^\.\//, ""));
    return Bun.which(wrapped[1]!) !== null && paths.every((p) => exists(m, p));
  }
  const segments = command.split(/\s*(?:&&|\|\||;)\s*/).map((x) => x.trim()).filter(Boolean);
  return segments.length > 0 && segments.every((seg) => segmentResolves(m, seg));
}
function segmentResolves(m: Model, command: string): boolean {
  // Skip leading assignment words without interpreting or executing their values. Whitespace inside
  // quotes or after a backslash belongs to the assignment, not to the executable name.
  let rest = command.trim();
  while (/^[A-Za-z_][A-Za-z0-9_]*=/.test(rest)) {
    let quote: "'" | '"' | undefined;
    let i = 0;
    for (; i < rest.length; i++) {
      const c = rest[i];
      if (c === "\\" && quote !== "'") {
        if (++i >= rest.length) return false;
      } else if (quote) {
        if (c === quote) quote = undefined;
      } else if (c === "'" || c === '"') {
        quote = c;
      } else if (/\s/.test(c)) {
        break;
      }
    }
    if (quote) return false;
    rest = rest.slice(i).trimStart();
  }
  const tokens = rest.split(/\s+/).filter((t) => !/^[A-Z_][A-Z0-9_]*=/.test(t));
  const [head, second] = tokens;
  if (!head) return false;
  const script = tokens.slice(1).find((t) => !t.startsWith("-") && /^(?:\.\/)?[\w.@-]+(?:\/[\w.@-]+)+\.(?:sh|bash|ts|js|mjs|cjs|py|rb|pl)$/.test(t));
  if (script && !exists(m, script.replace(/^\.\//, ""))) return false;
  if (head.startsWith("./") || head.startsWith("/") || head.includes("/")) return exists(m, head.replace(/^\.\//, ""));
  const pkgPath = join(m.root, "package.json");
  if (["bun", "npm", "pnpm", "yarn", "bunx", "npx"].includes(head)) {
    if (second === "run" || second === "x") {
      if (!existsSync(pkgPath)) return false;
      const scripts = JSON.parse(readFileSync(pkgPath, "utf8")).scripts ?? {};
      return tokens[2] in scripts;
    }
    if (["test", "build", "install", "fmt", "lint"].includes(second ?? "")) return true;
    if (second && existsSync(pkgPath)) { const scripts = JSON.parse(readFileSync(pkgPath, "utf8")).scripts ?? {}; if (second in scripts) return true; }
    return Bun.which(head) !== null;
  }
  return Bun.which(head) !== null;
}
/**
 * Every version the ecosystem's lockfile locks for a package, in lockfile order without repeats: [] when the lockfile
 * exists but the package is absent, undefined when there is no lockfile or the ecosystem is not supported. Cargo can
 * lock several versions of one crate (hashbrown 0.12.3 and 0.16.0 side by side), so a pin is checked against all of
 * them. npm and bun report the top-level install, which is the one a direct dependency's pin describes.
 */
export function lockfileVersions(m: Model, name: string, ecosystem: string): string[] | undefined {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const all = (re: RegExp, text: string) => [...new Set([...text.matchAll(re)].map((mm) => mm[1]))];
  if (ecosystem === "npm" && exists(m, "package-lock.json")) {
    const lock = JSON.parse(readText(m, "package-lock.json"));
    const v = lock.packages?.[`node_modules/${name}`]?.version;
    return typeof v === "string" ? [v] : [];
  }
  if (ecosystem === "bun" && exists(m, "bun.lock")) {
    const mm = new RegExp(`"${esc}":\\s*\\[\\s*"${esc}@([^"]+)"`).exec(readText(m, "bun.lock"));
    return mm ? [mm[1]] : [];
  }
  if (ecosystem === "cargo" && exists(m, "Cargo.lock")) {
    return all(new RegExp(`\\[\\[package\\]\\]\\s*\\nname = "${esc}"\\s*\\nversion = "([^"]+)"`, "g"), readText(m, "Cargo.lock"));
  }
  if (ecosystem === "pub" && exists(m, "pubspec.lock")) {
    return all(new RegExp(`\\n  ${esc}:\\n(?:.*\\n){0,6}?\\s+version: "([^"]+)"`, "g"), readText(m, "pubspec.lock"));
  }
  return undefined;
}

/** Suggest an unambiguous Bun spelling without using it to update a pin. */
export function bunKeyHint(m: Model, name: string, ecosystem: string, pin: string) {
  if (ecosystem !== "bun") return;
  const candidates = new Map<string, string>();
  for (const [, key, version] of readText(m, "bun.lock").matchAll(/"([^"]+)":\s*\[\s*"\1@([^"]+)"/g)) {
    if (key && version && key.toLowerCase() === name.toLowerCase()) candidates.set(key, version);
  }
  const candidate = candidates.entries().next().value;
  if (candidates.size !== 1 || !candidate) return;
  const [key, version] = candidate;
  return { mismatch: version !== pin, message: `Use the exact bun.lock key "${key}" for "${name}". The lockfile has ${version} and the stack pins ${pin}.` };
}

const COMMIT_ID = /^[0-9a-f]{7,64}$/i;
const FULL_COMMIT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i;

/** True when a value has the shape of a commit id (7 to 64 hexadecimal characters), in any letter case. */
export function looksLikeCommitId(value: unknown): value is string {
  return typeof value === "string" && COMMIT_ID.test(value);
}

/** True when a value is a full object id: 40 hexadecimal characters (SHA-1) or 64 (SHA-256). */
export function looksLikeFullCommitId(value: unknown): value is string {
  return typeof value === "string" && FULL_COMMIT_ID.test(value);
}

/** True when a value could be an abbreviated commit object id (7 to 64 hexadecimal characters). */
export function looksLikeObjectPrefix(value: unknown): value is string {
  return looksLikeCommitId(value);
}

interface GitRun {
  status: number;
  stdout: string;
  stderr: string;
}

function gitRun(root: string, args: string[], stdin?: string): GitRun {
  const input = stdin === undefined ? undefined : Buffer.from(stdin, "utf8");
  const result = Bun.spawnSync(["git", "--no-optional-locks", ...args], {
    cwd: root,
    ...(input === undefined ? {} : { stdin: input }),
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_OPTIONAL_LOCKS: "0" },
  });
  return { status: result.exitCode ?? 1, stdout: result.stdout.toString(), stderr: result.stderr.toString() };
}

/** Read local Git output without changing the index or fetching missing objects. */
export function gitText(root: string, ...args: string[]): string {
  const result = gitRun(root, args);
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim()}`);
  return result.stdout;
}

/** Full object id of the commit `sha` names, or null when no such commit exists locally or it is not a commit id. */
export function resolveCommitId(root: string, sha: string): string | null {
  if (!looksLikeCommitId(sha)) return null;
  const result = gitRun(root, ["rev-parse", "--verify", "--quiet", `${sha}^{commit}`]);
  if (result.status !== 0) return null;
  const id = result.stdout.trim();
  // A local branch or tag whose name happens to be hexadecimal is mutable and not the commit id the record names.
  return id && id.startsWith(sha.toLowerCase()) ? id : null;
}

/**
 * Full id of the local commit object `sha` names as an object prefix, or null when no unique commit object matches or
 * the name resolves only through a mutable local branch or tag. Missing objects, including in a shallow or partial
 * clone, are never fetched and return null.
 */
export function resolveCommitObject(root: string, sha: string): string | null {
  if (!looksLikeObjectPrefix(sha)) return null;
  const lower = sha.toLowerCase();
  const names = [...new Set([sha, lower])];
  const refs = gitRun(root, ["for-each-ref", "--format=%(refname)", ...names.flatMap((name) => [`refs/heads/${name}`, `refs/tags/${name}`])]);
  if (refs.status === 0 && refs.stdout.trim()) return null;
  const matches = gitRun(root, ["rev-parse", "--disambiguate=" + lower]);
  if (matches.status !== 0) return null;
  const ids = matches.stdout.trim().split("\n").filter(Boolean);
  if (ids.length !== 1) return null;
  const id = ids[0]!;
  if (!id.startsWith(lower)) return null;
  const type = gitRun(root, ["cat-file", "-t", id]);
  return type.status === 0 && type.stdout.trim() === "commit" ? id : null;
}

/** Whether `sha` is an ancestor of `branch`; throws when git cannot answer. */
export function isAncestorOf(root: string, sha: string, branch: string): boolean {
  const result = gitRun(root, ["merge-base", "--is-ancestor", sha, branch]);
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  throw new Error(`git merge-base --is-ancestor ${sha} ${branch} failed: ${result.stderr.trim()}`);
}

/** Merge base of two revisions, or null when they share no ancestor. */
export function mergeBaseCommit(root: string, a: string, b: string): string | null {
  const result = gitRun(root, ["merge-base", a, b]);
  return result.status === 0 && result.stdout.trim() ? result.stdout.trim() : null;
}

/** Stable patch id of a commit's diff, or null when the commit has no textual diff. */
export function commitPatchId(root: string, sha: string): string | null {
  const diff = gitRun(root, ["show", "--pretty=format:", "--patch", "--no-color", "--no-ext-diff", "--no-renames", "--no-textconv", sha]);
  if (diff.status !== 0) throw new Error(`git show ${sha} failed: ${diff.stderr.trim()}`);
  if (!diff.stdout.trim()) return null;
  const hashed = gitRun(root, ["patch-id", "--stable"], diff.stdout);
  if (hashed.status !== 0) throw new Error(`git patch-id --stable failed: ${hashed.stderr.trim()}`);
  const id = hashed.stdout.trim().split(/\s+/)[0];
  return id && id !== "0000000000000000000000000000000000000000" ? id : null;
}

/** Subject line of a commit. */
export function commitSubject(root: string, sha: string): string {
  const result = gitRun(root, ["show", "-s", "--format=%s", sha]);
  if (result.status !== 0) throw new Error(`git show -s ${sha} failed: ${result.stderr.trim()}`);
  return result.stdout.trim();
}

export interface RangeCommit {
  sha: string;
  subject: string;
  patchId: string | null;
}

const ZERO_PATCH_ID = "0000000000000000000000000000000000000000";

/** Stable patch ids for every non-merge commit in `range`, computed in one batch. Commits without a textual diff are absent. */
function rangePatchIds(root: string, range: string): Map<string, string | null> {
  const log = gitRun(root, ["log", "--no-merges", "-p", "--format=commit %H", "--no-color", "--no-ext-diff", "--no-renames", "--no-textconv", range]);
  if (log.status !== 0) throw new Error(`git log ${range} failed: ${log.stderr.trim()}`);
  if (!log.stdout.trim()) return new Map();
  const hashed = gitRun(root, ["patch-id", "--stable"], log.stdout);
  if (hashed.status !== 0) throw new Error(`git patch-id --stable failed: ${hashed.stderr.trim()}`);
  const patchIds = new Map<string, string | null>();
  for (const line of hashed.stdout.split("\n")) {
    const [id, sha] = line.trim().split(/\s+/);
    if (!id || !sha) continue;
    patchIds.set(sha, id === ZERO_PATCH_ID ? null : id);
  }
  return patchIds;
}

/** Non-merge commits on `branch` after its merge base with `original`, newest first, with their stable patch ids. */
export function commitsSinceMergeBase(root: string, original: string, branch: string): RangeCommit[] {
  const base = mergeBaseCommit(root, original, branch);
  const range = base ? `${base}..${branch}` : branch;
  const result = gitRun(root, ["log", "--no-merges", "--format=%H%x1f%s", range]);
  if (result.status !== 0) throw new Error(`git log ${range} failed: ${result.stderr.trim()}`);
  const patchIds = rangePatchIds(root, range);
  return result.stdout.split("\n").filter(Boolean).flatMap((line) => {
    const at = line.indexOf("\x1f");
    if (at < 0) return [];
    const sha = line.slice(0, at);
    return [{ sha, subject: line.slice(at + 1), patchId: patchIds.get(sha) ?? null }];
  });
}

/** Paths relative to the selected project, including changes outside a nested --root. */
export function commitFiles(root: string, sha: string): string[] {
  const prefix = gitText(root, "rev-parse", "--show-prefix").replace(/\n$/, "");
  const names = gitText(root, "diff-tree", "--no-commit-id", "--name-only", "-r", "--root", "--no-renames", "--no-relative", "-z", sha);
  return names.split("\0").filter(Boolean).map((name) => posix.relative(prefix, name));
}

/** Parent object ids of a commit, empty for a root commit. */
export function commitParents(root: string, sha: string): string[] {
  const result = gitRun(root, ["rev-list", "--parents", "-n", "1", sha]);
  if (result.status !== 0) throw new Error(`git rev-list --parents -n 1 ${sha} failed: ${result.stderr.trim()}`);
  return result.stdout.trim().split(/\s+/).slice(1);
}

/** Local branch, remote-tracking branch, tag, and HEAD commit ids whose history contains `sha`, without repeats. */
export function refTipsContaining(root: string, sha: string): string[] {
  const refs = gitRun(root, ["for-each-ref", "--contains", sha, "--format=%(if)%(*objectname)%(then)%(*objectname)%(else)%(objectname)%(end)", "refs/heads", "refs/remotes", "refs/tags"]);
  if (refs.status !== 0) throw new Error(`git for-each-ref --contains ${sha} failed: ${refs.stderr.trim()}`);
  const tips = refs.stdout.split("\n").map((line) => line.trim()).filter(Boolean);
  const head = gitRun(root, ["rev-parse", "--verify", "--quiet", "HEAD"]);
  if (head.status === 0 && head.stdout.trim()) {
    const headSha = head.stdout.trim();
    if (gitRun(root, ["merge-base", "--is-ancestor", sha, headSha]).status === 0) tips.push(headSha);
  }
  return [...new Set(tips)];
}

const ANCESTRY_PATH_LIMIT = 1000;

/** Commits on an ancestry path from `ancestor` to `tip` excluding `ancestor`, newest first, bounded. */
export function ancestryPathCommits(root: string, ancestor: string, tip: string, limit = ANCESTRY_PATH_LIMIT): string[] {
  const result = gitRun(root, ["rev-list", "--ancestry-path", `--max-count=${limit}`, `${ancestor}..${tip}`]);
  if (result.status !== 0) throw new Error(`git rev-list --ancestry-path ${ancestor}..${tip} failed: ${result.stderr.trim()}`);
  return result.stdout.split("\n").map((line) => line.trim()).filter(Boolean);
}

/** Whether two commits have identical trees on every listed repository-relative path. */
export function sameTreeOnPaths(root: string, a: string, b: string, paths: string[]): boolean {
  if (!paths.length) return true;
  const result = gitRun(root, ["diff", "--quiet", "--no-ext-diff", "--no-textconv", a, b, "--", ...paths]);
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  throw new Error(`git diff --quiet ${a} ${b} failed: ${result.stderr.trim()}`);
}
