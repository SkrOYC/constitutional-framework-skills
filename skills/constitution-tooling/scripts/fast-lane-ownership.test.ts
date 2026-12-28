import { expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fastLaneCommits, fastLaneSettlements } from "./lib/fast-lane.ts";
import { reconcile } from "./lib/reconcile.ts";

function fixtureGit(root: string) {
  return (...args: string[]) => {
    const result = Bun.spawnSync(["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
    if (result.exitCode !== 0) throw new Error(result.stderr.toString());
    return result.stdout.toString().trim();
  };
}

test("fast-lane ownership includes both rename paths and unquoted Unicode paths", () => {
  const root = mkdtempSync(join(tmpdir(), "fast-ownership-"));
  const git = fixtureGit(root);
  const write = (path: string, text: string) => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  try {
    cpSync(resolve(import.meta.dir, "../assets/fixtures/valid"), root, { recursive: true });
    for (const [epic, area] of [["EPIC-C-checking", "packages/api-*"], ["EPIC-D-toc", "packages/ui-*"]]) {
      const path = join(root, ".constitution/tasks/epics", `${epic}.yaml`);
      const data = Bun.YAML.parse(readFileSync(path, "utf8")) as { scope: { paths: string[] } };
      data.scope.paths.push(area);
      writeFileSync(path, Bun.YAML.stringify(data, null, 2));
    }
    const before = "packages/api-client/src/move.ts";
    const after = "packages/ui-client/src/move.ts";
    write(before, "export const move = 1;\n");
    mkdirSync(join(root, "packages/ui-client/src"), { recursive: true });
    git("init", "-q", "-b", "main");
    git("add", ".");
    git("commit", "-q", "-m", "Plan");
    const baseline = git("rev-parse", "HEAD");
    write("packages/api-client/src/búsqueda.ts", "single\n");
    git("add", ".");
    git("commit", "-q", "-m", "Single owner", "-m", "Constitution-Lane: fast");
    write("packages/api-client/src/búsqueda.ts", "crossing\n");
    write("packages/ui-client/src/página.ts", "crossing\n");
    git("add", ".");
    git("commit", "-q", "-m", "Unicode crossing", "-m", "Constitution-Lane: fast");
    renameSync(join(root, before), join(root, after));
    git("add", ".");
    git("commit", "-q", "-m", "Rename crossing", "-m", "Constitution-Lane: fast");

    const commits = fastLaneCommits(root, baseline);
    expect(commits[1]!.files).toEqual(["packages/api-client/src/búsqueda.ts", "packages/ui-client/src/página.ts"]);
    expect(commits[2]!.files).toEqual([before, after]);
    const nested = fastLaneCommits(join(root, "packages"), baseline);
    expect(nested[2]!.files).toEqual(["api-client/src/move.ts", "ui-client/src/move.ts"]);
    const result = reconcile(root, { date: "2026-09-05" });
    expect(result.fastLane.map(({ subject, status, overlap }) => [subject, status, overlap])).toEqual([
      ["Single owner", "applied", "EPIC-C"],
      ["Unicode crossing", "routed", undefined],
      ["Rename crossing", "routed", undefined],
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("replay binds repeated subjects to the uniquely resolved recorded prefix", () => {
  const root = mkdtempSync(join(tmpdir(), "fast-replay-"));
  const git = fixtureGit(root);
  try {
    git("init", "-q", "-b", "main");
    writeFileSync(join(root, "proof"), "initial\n");
    git("add", ".");
    git("commit", "-qm", "Baseline");
    const baseline = git("rev-parse", "HEAD");
    git("config", "core.abbrev", "4");
    for (const record of ["first", "second"]) {
      writeFileSync(join(root, "proof"), record);
      git("add", ".");
      git("commit", "-qm", "Repeated subject", "-m", `Constitution-Lane: fast\nSettles: ${record}\nEvidence: proof`);
    }
    const commits = fastLaneCommits(root, baseline);
    expect(commits.every((commit) => commit.short.length >= 7)).toBe(true);
    const first = commits[0]!;
    const previous = { entries: [{ fast_lane_through: baseline }] };
    const replay = (line: string) => fastLaneSettlements(root, { date: "2026-09-03", fixed: [line] }, previous, "HEAD");
    const expected = [{ record: "first", evidence: { kind: "repository", ref: "proof", version: first.short, date: "2026-09-03" } }];
    expect(replay(`Repeated subject (${first.short}, fast lane)`)).toEqual(expected);
    expect(replay(`Repeated subject (${first.short.slice(0, 6)}, fast lane)`)).toEqual([]);
    expect(replay(`Different subject (${first.short}, fast lane)`)).toEqual([]);
    expect(replay(`Repeated subject (${git("rev-parse", "--short=7", baseline)}, fast lane)`)).toEqual([]);
    git("branch", first.short);
    expect(replay(`Repeated subject (${first.short}, fast lane)`)).toEqual([]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
