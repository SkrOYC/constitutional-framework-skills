import { afterEach, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";
import { nextEpicIds } from "./lib/epic-id.ts";

const CLI = resolve(import.meta.dir, "cli.ts");
const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const scratch = join(homedir(), ".cache", "constitutional-framework-skills");
mkdirSync(scratch, { recursive: true });
const roots: string[] = [];

function fixture(): string {
  const root = mkdtempSync(join(scratch, "epic-id-"));
  roots.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  const from = join(root, ".constitution/tasks/epics/EPIC-C-checking.yaml");
  const to = join(root, ".constitution/tasks/epics/EPIC-BK-checking.yaml");
  const text = readFileSync(from, "utf8").replace(/^id: C$/m, "id: BK").replaceAll("FIX-C", "FIX-BK");
  rmSync(from);
  writeFileSync(to, text);
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function git(root: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(`Fixture git ${args.join(" ")}: ${result.stderr.toString()}`);
  return result.stdout.toString().trim();
}

function gitFixture(): string {
  const root = fixture();
  git(root, "init", "-q", "-b", "master");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "Existing epics");
  return root;
}

function addEpic(root: string, id: string): void {
  const source = readFileSync(join(root, ".constitution/tasks/epics/EPIC-BK-checking.yaml"), "utf8");
  const text = source.replace(/^id: BK$/m, `id: ${id}`).replaceAll("FIX-BK", `FIX-${id}`);
  writeFileSync(join(root, `.constitution/tasks/epics/EPIC-${id}-extra.yaml`), text);
}

const sequenceFindings = (root: string) => validate(root).filter((finding) => finding.id === "TSK-024");
const run = (root: string, ...args: string[]) => Bun.spawnSync([process.execPath, "run", CLI, "next-epic-id", "--root", root, ...args], { stdout: "pipe", stderr: "pipe" });

test("epic ids follow the sequence, skipping reserved OD, with gaps free", () => {
  expect(nextEpicIds(["A", "B", "BK", "D"], 3)).toEqual(["C", "E", "F"]);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const used = [...alphabet];
  outer: for (const first of alphabet) {
    for (const second of alphabet) {
      if (first + second === "OD") break outer;
      used.push(first + second);
    }
  }
  expect(nextEpicIds(used, 2)).toEqual(["OE", "OF"]);
});

test("validate accepts a new epic that takes the next free id", () => {
  const root = gitFixture();
  addEpic(root, "C");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate rejects a new epic out of sequence and names the expected id", () => {
  const root = gitFixture();
  addEpic(root, "E");
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-E-extra.yaml");
  expect(findings[0]?.message).toContain("C");
});

test("validate accepts multiple new epics that take consecutive free ids in sequence order", () => {
  const root = gitFixture();
  addEpic(root, "E");
  addEpic(root, "C");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate skips the sequence check outside a git repository", () => {
  const root = fixture();
  addEpic(root, "E");
  expect(sequenceFindings(root)).toEqual([]);
});

test("next-epic-id prints the next free ids and supports --json", () => {
  const root = gitFixture();
  const plain = run(root, "--count", "3");
  expect(plain.exitCode).toBe(0);
  expect(plain.stdout.toString()).toBe("C\nE\nF\n");
  const json = run(root, "--count", "3", "--json");
  expect(json.exitCode).toBe(0);
  expect(JSON.parse(json.stdout.toString())).toEqual(["C", "E", "F"]);
  const invalid = run(root, "--count", "0");
  expect(invalid.exitCode).toBe(2);
  expect(invalid.stderr.toString()).toContain("--count must be a positive integer");
});
