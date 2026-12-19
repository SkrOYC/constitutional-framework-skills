import { afterEach, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";
import { nextEpicIds } from "./lib/epic-id.ts";

const CLI = resolve(import.meta.dir, "cli.ts");
const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const scratch = join(homedir(), ".cache", "constitutional-framework-skills");
mkdirSync(scratch, { recursive: true });
const roots: string[] = [];

function copyFixture(): string {
  const root = mkdtempSync(join(scratch, "epic-id-"));
  roots.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  return root;
}

function fixture(): string {
  const root = copyFixture();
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

function commitAll(root: string, message: string): void {
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", message);
}

function gitFixture(): string {
  const root = fixture();
  git(root, "init", "-q", "-b", "master");
  commitAll(root, "Existing epics");
  return root;
}

/** The valid fixture epics A, B (completed) and C, D (active) committed on master. */
function validGitFixture(): string {
  const root = copyFixture();
  git(root, "init", "-q", "-b", "master");
  commitAll(root, "Existing epics");
  return root;
}

/** A fixture whose origin default branch holds every epic, while the local default branch stays behind at a commit without epics/BK. */
function staleLocalFixture(defaultBranch: string, originRemote: string): string {
  const root = fixture();
  const bkPath = join(root, ".constitution/tasks/epics/EPIC-BK-checking.yaml");
  const bkText = readFileSync(bkPath, "utf8");
  rmSync(bkPath);
  git(root, "init", "-q", "-b", defaultBranch);
  commitAll(root, "Earlier epics");
  writeFileSync(bkPath, bkText);
  commitAll(root, "Existing epics");
  git(root, "update-ref", `refs/remotes/origin/${originRemote}`, "HEAD");
  git(root, "symbolic-ref", "refs/remotes/origin/HEAD", `refs/remotes/origin/${originRemote}`);
  git(root, "checkout", "-q", "--detach", "HEAD");
  git(root, "update-ref", `refs/heads/${defaultBranch}`, "HEAD~1");
  return root;
}

/** A fixture with no configured default branch ref, where origin/HEAD's target holds every epic and origin/master is older. */
function originHeadFixture(): string {
  const root = fixture();
  const bkPath = join(root, ".constitution/tasks/epics/EPIC-BK-checking.yaml");
  const bkText = readFileSync(bkPath, "utf8");
  rmSync(bkPath);
  git(root, "init", "-q", "-b", "work");
  commitAll(root, "Earlier epics");
  git(root, "update-ref", "refs/remotes/origin/master", "HEAD");
  writeFileSync(bkPath, bkText);
  commitAll(root, "Existing epics");
  git(root, "update-ref", "refs/remotes/origin/trunk", "HEAD");
  git(root, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/trunk");
  return root;
}

/** A fixture whose origin default branch is its first commit, with the local default branch carrying a later one. */
function originFixture(defaultBranch: string, originRemote: string): string {
  const root = fixture();
  git(root, "init", "-q", "-b", defaultBranch);
  commitAll(root, "Existing epics");
  git(root, "update-ref", `refs/remotes/origin/${originRemote}`, "HEAD");
  git(root, "symbolic-ref", "refs/remotes/origin/HEAD", `refs/remotes/origin/${originRemote}`);
  return root;
}

function addEpic(root: string, id: string, template: { file: string; id: string } = { file: "EPIC-BK-checking.yaml", id: "BK" }): void {
  const source = readFileSync(join(root, ".constitution/tasks/epics", template.file), "utf8");
  const text = source.replace(new RegExp(`^id: ${template.id}$`, "m"), `id: ${id}`).replaceAll(`FIX-${template.id}`, `FIX-${id}`);
  writeFileSync(join(root, `.constitution/tasks/epics/EPIC-${id}-extra.yaml`), text);
}

const CHECKING = { file: "EPIC-C-checking.yaml", id: "C" };

/** A valid fixture whose default branch gained epic E after the lane branched from the shared base. */
function behindLaneFixture(): string {
  const root = validGitFixture();
  git(root, "checkout", "-q", "-b", "lane");
  git(root, "checkout", "-q", "master");
  addEpic(root, "E", CHECKING);
  commitAll(root, "Default branch adds E");
  git(root, "checkout", "-q", "lane");
  return root;
}

/** A depth-1 clone whose default branch and behind lane share no visible ancestor. */
function shallowCloneFixture(): string {
  const source = validGitFixture();
  git(source, "checkout", "-q", "-b", "lane");
  addEpic(source, "F", CHECKING);
  commitAll(source, "Lane adds F");
  git(source, "checkout", "-q", "master");
  addEpic(source, "E", CHECKING);
  commitAll(source, "Default branch adds E");
  const remote = mkdtempSync(join(scratch, "epic-id-remote-"));
  roots.push(remote);
  git(remote, "init", "--bare", "-q", "-b", "master");
  git(source, "push", "-q", remote, "master:refs/heads/master", "lane:refs/heads/lane");
  const clone = mkdtempSync(join(scratch, "epic-id-shallow-"));
  roots.push(clone);
  git(clone, "clone", "-q", "--depth", "1", "-b", "master", `file://${remote}`, ".");
  git(clone, "fetch", "-q", "--depth", "1", "origin", "lane:refs/remotes/origin/lane");
  git(clone, "checkout", "-q", "--detach", "refs/remotes/origin/lane");
  return clone;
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
  expect(nextEpicIds([...alphabet], 2)).toEqual(["AA", "AB"]);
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

test("validate accepts multiple new epics that take the next free ids in any order", () => {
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

test("validate skips the sequence check when no default branch ref resolves", () => {
  const root = fixture();
  git(root, "init", "-q", "-b", "master");
  addEpic(root, "E");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate reads the configured default branch from origin instead of a stale local branch", () => {
  const root = staleLocalFixture("main", "main");
  addEpic(root, "C");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate reads the configured default branch from origin even when the local branch carries later work", () => {
  const root = originFixture("main", "main");
  addEpic(root, "E");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "Add E");
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-E-extra.yaml");
  expect(findings[0]?.message).toContain("out of sequence");
});

test("validate prefers a resolvable local default branch over an origin fallback", () => {
  const root = fixture();
  const bkPath = join(root, ".constitution/tasks/epics/EPIC-BK-checking.yaml");
  const bkText = readFileSync(bkPath, "utf8");
  rmSync(bkPath);
  git(root, "init", "-q", "-b", "main");
  commitAll(root, "Earlier epics");
  git(root, "update-ref", "refs/remotes/origin/master", "HEAD");
  writeFileSync(bkPath, bkText);
  commitAll(root, "Existing epics");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate uses origin/HEAD's target when the configured default branch has no ref", () => {
  const root = originHeadFixture();
  addEpic(root, "C");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate ignores epics the default branch gained after the branch point", () => {
  const root = gitFixture();
  addEpic(root, "E");
  commitAll(root, "Add E");
  git(root, "checkout", "-q", "-b", "feature", "HEAD~1");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate accepts a new epic that takes the next free id after epics the default branch gained", () => {
  const root = behindLaneFixture();
  addEpic(root, "F", CHECKING);
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate rejects a new epic whose id the default branch already uses", () => {
  const root = behindLaneFixture();
  addEpic(root, "E", CHECKING);
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-E-extra.yaml");
  expect(findings[0]?.message).toContain("already used on the default branch");
  expect(findings[0]?.message).toContain("next free id is F");
});

test("validate accepts a new epic inside the next free ids and suggests the id the accepted one does not hold", () => {
  const root = behindLaneFixture();
  addEpic(root, "E", CHECKING);
  addEpic(root, "F", CHECKING);
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-E-extra.yaml");
  expect(findings[0]?.message).toContain("already used on the default branch");
  expect(findings[0]?.message).toContain("next free id is G");
});

test("validate accepts a new epic that skips a free id inside the next free ids", () => {
  const root = behindLaneFixture();
  addEpic(root, "E", CHECKING);
  addEpic(root, "G", CHECKING);
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-E-extra.yaml");
  expect(findings[0]?.message).toContain("already used on the default branch");
  expect(findings[0]?.message).toContain("next free id is F");
});

test("validate accepts every new epic inside the next free ids", () => {
  const root = behindLaneFixture();
  addEpic(root, "E", CHECKING);
  addEpic(root, "G", CHECKING);
  addEpic(root, "H", CHECKING);
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-E-extra.yaml");
  expect(findings[0]?.message).toContain("already used on the default branch");
  expect(findings[0]?.message).toContain("next free id is F");
});

test("validate accepts a new epic inside the next free ids after a gap and suggests the missing one", () => {
  const root = behindLaneFixture();
  addEpic(root, "F", CHECKING);
  addEpic(root, "H", CHECKING);
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-H-extra.yaml");
  expect(findings[0]?.message).toContain("out of sequence");
  expect(findings[0]?.message).toContain("next free id is G");
});

test("validate accepts the second of the next free ids and suggests the first", () => {
  const root = behindLaneFixture();
  addEpic(root, "G", CHECKING);
  addEpic(root, "H", CHECKING);
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-H-extra.yaml");
  expect(findings[0]?.message).toContain("out of sequence");
  expect(findings[0]?.message).toContain("next free id is F");
});

test("next-epic-id skips ids the default branch gained after the branch point", () => {
  const root = behindLaneFixture();
  const plain = run(root, "--count", "2");
  expect(plain.exitCode).toBe(0);
  expect(plain.stdout.toString()).toBe("F\nG\n");
});

test("validate skips git-dependent findings when a shallow clone hides the merge base", () => {
  const root = shallowCloneFixture();
  const mergeBase = Bun.spawnSync(["git", "merge-base", "origin/master", "HEAD"], { cwd: root, stdout: "pipe", stderr: "pipe" });
  expect(mergeBase.exitCode).not.toBe(0);
  expect(sequenceFindings(root)).toEqual([]);
  writeFileSync(join(root, ".constitution/tasks/epics/EPIC-F-zzdupe.yaml"), readFileSync(join(root, ".constitution/tasks/epics/EPIC-F-extra.yaml"), "utf8"));
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-F-zzdupe.yaml");
  expect(findings[0]?.message).toContain("epic id F is used by more than one epic");
});

test("next-epic-id counts the default branch ref tip when a shallow clone hides the merge base", () => {
  const root = shallowCloneFixture();
  const plain = run(root, "--count", "2");
  expect(plain.exitCode).toBe(0);
  expect(plain.stdout.toString()).toBe("G\nH\n");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate skips git-dependent findings when HEAD shares no history with the default branch", () => {
  const root = gitFixture();
  git(root, "checkout", "-q", "--orphan", "feature");
  addEpic(root, "F");
  commitAll(root, "Unrelated feature");
  expect(sequenceFindings(root)).toEqual([]);
});

test("next-epic-id counts the default branch ref tip when HEAD shares no history with it", () => {
  const root = validGitFixture();
  git(root, "checkout", "-q", "--orphan", "feature");
  addEpic(root, "F", CHECKING);
  commitAll(root, "Unrelated feature");
  git(root, "checkout", "-q", "master");
  addEpic(root, "E", CHECKING);
  commitAll(root, "Default branch adds E");
  git(root, "checkout", "-q", "feature");
  const mergeBase = Bun.spawnSync(["git", "merge-base", "master", "HEAD"], { cwd: root, stdout: "pipe", stderr: "pipe" });
  expect(mergeBase.exitCode).not.toBe(0);
  const plain = run(root, "--count", "2");
  expect(plain.exitCode).toBe(0);
  expect(plain.stdout.toString()).toBe("G\nH\n");
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate rejects a new epic file that reuses an existing epic id", () => {
  const root = validGitFixture();
  const epics = join(root, ".constitution/tasks/epics");
  writeFileSync(join(epics, "EPIC-C-dupe.yaml"), readFileSync(join(epics, "EPIC-C-checking.yaml"), "utf8"));
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-C-dupe.yaml");
  expect(findings[0]?.message).toContain("epic id C is used by more than one epic");
});

test("validate reports duplicate epic ids in the working tree without git", () => {
  const root = copyFixture();
  const epics = join(root, ".constitution/tasks/epics");
  writeFileSync(join(epics, "EPIC-C-dupe.yaml"), readFileSync(join(epics, "EPIC-C-checking.yaml"), "utf8"));
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.file).toBe(".constitution/tasks/epics/EPIC-C-dupe.yaml");
  expect(findings[0]?.message).toContain("epic id C is used by more than one epic");
});

test("validate accepts archiving an epic moved from epics/ to completed/", () => {
  const root = gitFixture();
  renameSync(join(root, ".constitution/tasks/epics/EPIC-BK-checking.yaml"), join(root, ".constitution/tasks/completed/EPIC-BK-checking.yaml"));
  expect(sequenceFindings(root)).toEqual([]);
});

test("validate rejects renaming an existing epic id", () => {
  const root = gitFixture();
  const epics = join(root, ".constitution/tasks/epics");
  const text = readFileSync(join(epics, "EPIC-BK-checking.yaml"), "utf8").replace(/^id: BK$/m, "id: C").replaceAll("FIX-BK", "FIX-C");
  rmSync(join(epics, "EPIC-BK-checking.yaml"));
  writeFileSync(join(epics, "EPIC-C-checking.yaml"), text);
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.severity).toBe("error");
  expect(findings[0]?.message).toContain("epic id BK");
  expect(findings[0]?.message).toContain("never renamed or removed");
});

test("validate rejects removing an existing epic", () => {
  const root = gitFixture();
  rmSync(join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml"));
  const findings = sequenceFindings(root);
  expect(findings).toHaveLength(1);
  expect(findings[0]?.message).toContain("epic id D");
  expect(findings[0]?.message).toContain("never renamed or removed");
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
