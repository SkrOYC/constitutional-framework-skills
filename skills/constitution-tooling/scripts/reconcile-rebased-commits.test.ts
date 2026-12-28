import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { reconcile } from "./lib/reconcile.ts";
import { loadYamlFile, toBlockYaml } from "./lib/yaml.ts";

const CLI = resolve(import.meta.dir, "cli.ts");
const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const DATE = "2026-09-03";
const FOLLOW_UP = "Check the rebased evidence";
const FOLLOW_UP_SOURCE = `EPIC-C#follow-up:${createHash("sha256").update(FOLLOW_UP, "utf8").digest("hex").slice(0, 12)}`;

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a YAML record");
  return Object.fromEntries(Object.entries(value));
}

function git(root: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", "--no-optional-locks", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "tag.gpgsign=false", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(`Fixture git ${args.join(" ")}: ${result.stderr.toString()}`);
  return result.stdout.toString().trim();
}

function commitAll(root: string, message: string, body?: string): string {
  git(root, "add", ".");
  git(root, "commit", "-q", "-m", message, ...(body ? ["-m", body] : []));
  return git(root, "rev-parse", "HEAD");
}

function prepareFixture(root: string): void {
  cpSync(FIXTURE, root, { recursive: true });
  const packagePath = join(root, "package.json");
  const pkg = record(JSON.parse(readFileSync(packagePath, "utf8")));
  writeFileSync(packagePath, JSON.stringify({ ...pkg, scripts: { ...record(pkg.scripts), build: "bun build ./src/cli/parse.ts", bench: "./scripts/bench.sh" } }, null, 2) + "\n");
  for (const script of ["bench", "doctor", "drive-check", "clean"]) writeFileSync(join(root, `scripts/${script}.sh`), "#!/bin/sh\nexit 0\n");
  writeFileSync(join(root, "docs/check-report.schema.json"), "{}\n");
  const manifestPath = join(root, ".constitution/evidence/FIX-C001/manifest.yaml");
  writeFileSync(manifestPath, toBlockYaml({ ...record(loadYamlFile(manifestPath)), mode: "live_probe", result: "pass" }) + "\n");
}

function emptyCommits(root: string, ref: string, parent: string, count: number): void {
  const lines: string[] = [];
  let from = parent;
  for (let i = 1; i <= count; i++) {
    const message = `Filler ${i}`;
    lines.push(`commit refs/heads/${ref}`, `mark :${i}`, "committer Fixture <fixture@example.test> 1700000000 +0000", `data ${Buffer.byteLength(message)}`, message, `from ${from}`);
    from = `:${i}`;
  }
  const result = Bun.spawnSync(["git", "fast-import", "--quiet"], { cwd: root, stdin: Buffer.from(lines.join("\n") + "\n"), stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(`Fixture git fast-import: ${result.stderr.toString()}`);
}

function recordBenchmark(root: string, commit: string): void {
  const dir = join(root, ".constitution/evidence/FIX-C002");
  mkdirSync(dir, { recursive: true });
  const log = "median 42 ms\n";
  writeFileSync(join(dir, "bench.log"), log);
  writeFileSync(join(dir, "manifest.yaml"), toBlockYaml({
    owner: "FIX-C002", mode: "benchmark", result: "pass",
    produced: { date: DATE, commit, command: "bun run bench" },
    files: [{ path: "bench.log", sha256: new Bun.CryptoHasher("sha256").update(log).digest("hex"), bytes: log.length, role: "measurement" }],
  }) + "\n");
}

function writeCloseout(root: string, commits: { spec?: string; code?: string; settled?: string; resolution?: string }): void {
  const path = join(root, ".constitution/tasks/epics/EPIC-C-checking.yaml");
  const epic = record(loadYamlFile(path));
  if (!Array.isArray(epic.tickets)) throw new Error("Expected fixture tickets");
  epic.tickets = epic.tickets.map((ticket) => ({ ...record(ticket), status: "done" }));
  epic.closeout = {
    tickets_completed: ["FIX-C001", "FIX-C002"],
    tickets_deferred: [],
    points_completed: 5,
    spec_patches: commits.spec ? [{ path: "tech-spec/contracts/cli-fix.meta.yaml", summary: "Recorded contract", commit: commits.spec }] : [],
    changelog_entries: [],
    candidate_terms: [],
    routed_upstream: [],
    follow_ups: [FOLLOW_UP],
    code_decisions: commits.code ? [{ summary: "Links are split on newlines", kind: "pattern", paths: ["src/core/links.ts"], commit: commits.code }] : [],
    settled: commits.settled ? [{ record: "product/capabilities.yaml#CAP-003", evidence: { kind: "repository", ref: "tests/render.test.ts", version: commits.settled, date: DATE } }] : [],
    obligation_resolutions: commits.resolution ? [{ source: FOLLOW_UP_SOURCE, outcome: "delivered", evidence: { kind: "repository", ref: "tests/render.test.ts", version: commits.resolution, date: DATE } }] : [],
  };
  writeFileSync(path, toBlockYaml(epic) + "\n");
}

function snapshot(root: string) {
  const files: Record<string, string> = {};
  const walk = (dir: string, prefix: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === ".git") continue;
      const path = join(dir, entry.name);
      const rel = `${prefix}${entry.name}`;
      if (entry.isDirectory()) walk(path, `${rel}/`);
      else files[rel] = entry.isSymbolicLink() ? `link:${readlinkSync(path)}` : readFileSync(path).toString("base64");
    }
  };
  walk(root, "");
  return { files, index: readFileSync(join(root, git(root, "rev-parse", "--git-path", "index"))).toString("base64"), history: git(root, "log", "--format=%H"), status: git(root, "status", "--porcelain=v1") };
}

function cli(root: string, ...args: string[]) {
  return Bun.spawnSync(["bun", "run", CLI, "reconcile", "--root", root, "--date", DATE, ...args], {
    stdout: "pipe", stderr: "pipe",
    env: { ...process.env, GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fixture@example.test", GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fixture@example.test" },
  });
}

function withRepository(run: (root: string, base: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), "constitution-reconcile-rebased-"));
  try {
    prepareFixture(root);
    git(root, "init", "-q", "-b", "main");
    const base = commitAll(root, "Plan");
    run(root, base);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

function rebaseMerge(root: string, base: string, masterSubject = "Unrelated master change"): { original: string; counterpart: string } {
  git(root, "checkout", "-q", "-b", "lane");
  writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
  const original = commitAll(root, "FIX-C001 add link helpers");
  git(root, "branch", "lane-original", original);
  git(root, "checkout", "-q", "main");
  writeFileSync(join(root, "src/core/notes.ts"), "export const notes = () => [];\n");
  commitAll(root, masterSubject);
  git(root, "checkout", "-q", "lane");
  git(root, "rebase", "-q", "main");
  const counterpart = git(root, "rev-parse", "lane");
  expect(counterpart).not.toBe(original);
  expect(counterpart).not.toBe(base);
  git(root, "checkout", "-q", "main");
  git(root, "merge", "-q", "--ff-only", "lane");
  return { original, counterpart };
}

describe("reconcile rebased commit mapping", () => {
  test("records default-branch counterparts for closeout commits rewritten by a rebase merge and reports the mapping", () => withRepository((root, base) => {
    const { original, counterpart } = rebaseMerge(root, base);
    recordBenchmark(root, counterpart);
    writeCloseout(root, { spec: original, code: original, settled: original, resolution: original });
    commitAll(root, "Closeout EPIC-C");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toHaveLength(4);
    for (const mapping of result.commitMappings) {
      expect(mapping.from).toBe(original);
      expect(mapping.to).toBe(counterpart);
      expect(mapping.method).toBe("patch-id");
      expect(mapping.record).toContain("EPIC-C-checking.yaml");
    }
    expect(result.commitMappings.map((mapping) => mapping.record.replace(/^.*closeout\./, ""))).toEqual([
      "settled[0].evidence.version",
      "obligation_resolutions[0].evidence.version",
      "spec_patches[0].commit",
      "code_decisions[0].commit",
    ]);

    const archivedPath = join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml");
    const archived = readFileSync(archivedPath, "utf8");
    expect(archived).toContain(counterpart);
    expect(archived).not.toContain(original);
    expect(loadYamlFile(archivedPath)).toHaveProperty("closeout.code_decisions.0.commit", counterpart);
    expect(loadYamlFile(archivedPath)).toHaveProperty("closeout.spec_patches.0.commit", counterpart);
    expect(loadYamlFile(archivedPath)).toHaveProperty("closeout.settled.0.evidence.version", counterpart);
    expect(loadYamlFile(archivedPath)).toHaveProperty("closeout.obligation_resolutions.0.evidence.version", counterpart);

    expect(readFileSync(join(root, ".constitution/product/capabilities.yaml"), "utf8")).toContain(counterpart);
    expect(readFileSync(join(root, ".constitution/tech-spec/changelog.yaml"), "utf8")).toContain(`(${counterpart}, EPIC-C)`);
    expect(readFileSync(join(root, ".constitution/tasks/changelog.yaml"), "utf8")).not.toContain(original);
    if (!result.report) throw new Error("Expected a reconciliation report for mapped commits");
    const report = record(loadYamlFile(join(root, result.report)));
    expect(report.commit_mappings).toEqual(result.commitMappings);
    expect(readFileSync(join(root, result.report), "utf8")).toContain(counterpart);
  }));

  test("falls back to a unique exact subject match and reports the mapping in CLI output", () => withRepository((root, base) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const original = commitAll(root, "FIX-C001 add link helpers");
    git(root, "checkout", "-q", "main");
    writeFileSync(join(root, "src/core/notes.ts"), "export const notes = () => [];\n");
    const counterpart = commitAll(root, "FIX-C001 add link helpers");
    recordBenchmark(root, counterpart);
    writeCloseout(root, { code: original });
    commitAll(root, "Closeout EPIC-C");

    const result = cli(root);
    expect(result.exitCode).toBe(0);
    const stdout = result.stdout.toString();
    expect(stdout).toContain("mapped commits: 1");
    expect(stdout).toContain(original);
    expect(stdout).toContain(counterpart);
    expect(stdout).toContain("subject");
    const archived = loadYamlFile(join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml"));
    expect(archived).toHaveProperty("closeout.code_decisions.0.commit", counterpart);
  }));

  test("refuses a commit with no unique default-branch counterpart and leaves the repository unchanged", () => withRepository((root, _base) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const original = commitAll(root, "FIX-C001 add link helpers");
    git(root, "checkout", "-q", "main");
    writeFileSync(join(root, "src/core/notes.ts"), "export const notes = () => [];\n");
    const counterpart = commitAll(root, "Unrelated master change");
    recordBenchmark(root, counterpart);
    writeCloseout(root, { code: original });
    commitAll(root, "Closeout EPIC-C");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(original);
    expect(result.stderr.toString()).toContain("closeout.code_decisions[0].commit");
    expect(result.stderr.toString()).toContain("no unique counterpart");
    expect(snapshot(root)).toEqual(before);
  }));

  test("maps a rebased commit when the default-branch range exceeds 1000 commits", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const original = commitAll(root, "Lane link helpers");
    git(root, "checkout", "-q", "main");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const counterpart = commitAll(root, "Main link helpers");
    emptyCommits(root, "main", counterpart, 1001);
    recordBenchmark(root, counterpart);
    writeCloseout(root, { code: original });
    commitAll(root, "Closeout EPIC-C");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toEqual([{ record: expect.stringContaining("closeout.code_decisions[0].commit"), from: original, to: counterpart, method: "patch-id" }]);
    expect(loadYamlFile(join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml"))).toHaveProperty("closeout.code_decisions.0.commit", counterpart);
  }));

  test("maps every lane commit of a squash merge to the squash commit that introduced the closeout", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const first = commitAll(root, "FIX-C001 add link helpers");
    writeFileSync(join(root, "src/core/check.ts"), "export const check = () => true;\n");
    const second = commitAll(root, "FIX-C001 add checker");
    recordBenchmark(root, second);
    writeCloseout(root, { spec: first, code: second });
    commitAll(root, "Closeout EPIC-C");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    const squash = commitAll(root, "Squash lane");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toHaveLength(2);
    expect(result.commitMappings.map((mapping) => [mapping.from, mapping.to, mapping.method])).toEqual([
      [first, squash, "squash"],
      [second, squash, "squash"],
    ]);
    const archivedPath = join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml");
    expect(loadYamlFile(archivedPath)).toHaveProperty("closeout.spec_patches.0.commit", squash);
    expect(loadYamlFile(archivedPath)).toHaveProperty("closeout.code_decisions.0.commit", squash);
    if (!result.report) throw new Error("Expected a reconciliation report for squash-mapped commits");
    expect(record(loadYamlFile(join(root, result.report))).commit_mappings).toEqual(result.commitMappings);
  }));

  test("maps a squashed lane commit when only a tag keeps the lane tip reachable", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const original = commitAll(root, "FIX-C001 add link helpers");
    recordBenchmark(root, original);
    writeCloseout(root, { code: original });
    commitAll(root, "Closeout EPIC-C");
    git(root, "tag", "lane-tip");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    const squash = commitAll(root, "Squash lane");
    git(root, "branch", "-D", "lane");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toEqual([{ record: expect.stringContaining("closeout.code_decisions[0].commit"), from: original, to: squash, method: "squash" }]);
    expect(loadYamlFile(join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml"))).toHaveProperty("closeout.code_decisions.0.commit", squash);
  }));

  test("refuses a squash mapping when the squash commit does not contain every path the lane commit changed", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const first = commitAll(root, "FIX-C001 add link helpers");
    writeFileSync(join(root, "src/core/extra.ts"), "export const extra = () => 1;\n");
    const second = commitAll(root, "FIX-C001 add extra helper");
    recordBenchmark(root, second);
    writeCloseout(root, { spec: first, code: second });
    commitAll(root, "Closeout EPIC-C");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    git(root, "rm", "-q", "-f", "src/core/extra.ts");
    commitAll(root, "Squash lane without extra");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(second);
    expect(result.stderr.toString()).toContain("closeout.code_decisions[0].commit");
    expect(result.stderr.toString()).toContain("no unique counterpart");
    expect(snapshot(root)).toEqual(before);
  }));

  test("maps a superseded lane commit when the local lane state matches the squash commit", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const superseded = commitAll(root, "FIX-C001 add link helpers");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [1];\n");
    const revised = commitAll(root, "FIX-C001 revise link helpers");
    recordBenchmark(root, revised);
    writeCloseout(root, { code: superseded });
    commitAll(root, "Closeout EPIC-C");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    const squash = commitAll(root, "Squash lane");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toEqual([{ record: expect.stringContaining("closeout.code_decisions[0].commit"), from: superseded, to: squash, method: "squash" }]);
    expect(loadYamlFile(join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml"))).toHaveProperty("closeout.code_decisions.0.commit", squash);
  }));

  test("refuses a squash mapping when the local lane state does not match the squash commit", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const superseded = commitAll(root, "FIX-C001 add link helpers");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [1];\n");
    const revised = commitAll(root, "FIX-C001 revise link helpers");
    recordBenchmark(root, revised);
    writeCloseout(root, { code: superseded });
    commitAll(root, "Closeout EPIC-C");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [2];\n");
    commitAll(root, "Squash lane");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(superseded);
    expect(result.stderr.toString()).toContain("closeout.code_decisions[0].commit");
    expect(result.stderr.toString()).toContain("no unique counterpart");
    expect(snapshot(root)).toEqual(before);
  }));

  test("refuses a squash mapping when the cited commit's lane state is not present locally", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const original = commitAll(root, "FIX-C001 add link helpers");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [1];\n");
    const revised = commitAll(root, "FIX-C001 revise link helpers");
    recordBenchmark(root, revised);
    writeCloseout(root, { code: original });
    commitAll(root, "Closeout EPIC-C");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    commitAll(root, "Squash lane");
    git(root, "branch", "-D", "lane");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(original);
    expect(result.stderr.toString()).toContain("closeout.code_decisions[0].commit");
    expect(result.stderr.toString()).toContain("no unique counterpart");
    expect(result.stderr.toString()).toContain("fetch the lane branch or a tag containing it");
    expect(snapshot(root)).toEqual(before);
  }));

  test("refuses a squash mapping for an empty lane commit", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    git(root, "commit", "-q", "--allow-empty", "-m", "FIX-C001 empty lane commit");
    const empty = git(root, "rev-parse", "HEAD");
    writeCloseout(root, { code: empty });
    commitAll(root, "Closeout EPIC-C");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    commitAll(root, "Squash lane");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(empty);
    expect(result.stderr.toString()).toContain("closeout.code_decisions[0].commit");
    expect(result.stderr.toString()).toContain("no unique counterpart");
    expect(snapshot(root)).toEqual(before);
  }));

  test("refuses a squash mapping for a merge lane commit", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    commitAll(root, "FIX-C001 add link helpers");
    git(root, "checkout", "-q", "-b", "side");
    writeFileSync(join(root, "src/core/notes.ts"), "export const notes = () => [];\n");
    commitAll(root, "FIX-C001 add notes");
    git(root, "checkout", "-q", "lane");
    git(root, "merge", "-q", "--no-ff", "-m", "FIX-C001 merge side", "side");
    const merge = git(root, "rev-parse", "HEAD");
    recordBenchmark(root, merge);
    writeCloseout(root, { code: merge });
    commitAll(root, "Closeout EPIC-C");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--squash", "lane");
    commitAll(root, "Squash lane");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(merge);
    expect(result.stderr.toString()).toContain("closeout.code_decisions[0].commit");
    expect(result.stderr.toString()).toContain("no unique counterpart");
    expect(snapshot(root)).toEqual(before);
  }));

  test("refuses to map a partially matching rebased lane commit to the epic closeout commit", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const original = commitAll(root, "FIX-C001 add link helpers");
    git(root, "branch", "lane-original", original);
    git(root, "checkout", "-q", "main");
    writeFileSync(join(root, "src/core/notes.ts"), "export const notes = () => [];\n");
    commitAll(root, "Unrelated master change");
    git(root, "checkout", "-q", "lane");
    git(root, "rebase", "-q", "main");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [1];\n");
    git(root, "commit", "-q", "-a", "--amend", "-m", "FIX-C001 reworked link helpers");
    const counterpart = git(root, "rev-parse", "HEAD");
    git(root, "checkout", "-q", "main");
    git(root, "merge", "-q", "--ff-only", "lane");
    recordBenchmark(root, counterpart);
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [2];\n");
    writeCloseout(root, { code: original });
    commitAll(root, "Closeout EPIC-C");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(original);
    expect(result.stderr.toString()).toContain("closeout.code_decisions[0].commit");
    expect(result.stderr.toString()).toContain("no unique counterpart");
    expect(snapshot(root)).toEqual(before);
  }));

  test("leaves a hex-looking document revision in repository evidence untouched", () => withRepository((root, base) => {
    recordBenchmark(root, base);
    const path = join(root, ".constitution/tasks/epics/EPIC-C-checking.yaml");
    writeCloseout(root, { settled: "20240101" });
    const epic = record(loadYamlFile(path));
    const closeout = record(epic.closeout);
    const settled = closeout.settled as Array<Record<string, unknown>>;
    expect(record(settled[0]).evidence).toBeDefined();
    commitAll(root, "Closeout EPIC-C");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toEqual([]);
    expect(loadYamlFile(join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml"))).toHaveProperty("closeout.settled.0.evidence.version", "20240101");
  }));

  test("leaves a four-character hex document revision in repository evidence untouched", () => withRepository((root, base) => {
    recordBenchmark(root, base);
    writeCloseout(root, { settled: "2024" });
    commitAll(root, "Closeout EPIC-C");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toEqual([]);
    expect(loadYamlFile(join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml"))).toHaveProperty("closeout.settled.0.evidence.version", "2024");
  }));

  test("maps an abbreviated local commit in repository evidence", () => withRepository((root) => {
    git(root, "checkout", "-q", "-b", "lane");
    writeFileSync(join(root, "src/core/links.ts"), "export const links = () => [];\n");
    const original = commitAll(root, "FIX-C001 add link helpers");
    git(root, "checkout", "-q", "main");
    writeFileSync(join(root, "src/core/notes.ts"), "export const notes = () => [];\n");
    const counterpart = commitAll(root, "FIX-C001 add link helpers");
    recordBenchmark(root, counterpart);
    writeCloseout(root, { settled: original.slice(0, 12) });
    commitAll(root, "Closeout EPIC-C");

    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-C"]);
    expect(result.commitMappings).toEqual([{ record: expect.stringContaining("closeout.settled[0].evidence.version"), from: original, to: counterpart, method: "subject" }]);
    expect(loadYamlFile(join(root, ".constitution/tasks/completed/EPIC-C-checking.yaml"))).toHaveProperty("closeout.settled.0.evidence.version", counterpart);
  }));

  test("refuses a commit unknown locally and leaves the repository unchanged", () => withRepository((root, base) => {
    const missing = "a".repeat(40);
    recordBenchmark(root, base);
    writeCloseout(root, { settled: missing });
    commitAll(root, "Closeout EPIC-C");
    const before = snapshot(root);

    const result = cli(root);
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain(missing);
    expect(result.stderr.toString()).toContain("closeout.settled[0].evidence.version");
    expect(result.stderr.toString()).toContain("not present locally");
    expect(snapshot(root)).toEqual(before);
  }));
});
