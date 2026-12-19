import { expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CLI = resolve(import.meta.dir, "cli.ts");
const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const EPIC_A = ".constitution/tasks/completed/EPIC-A-tooling.yaml";
const SOURCE = "EPIC-A#follow-up:42d715b6b4a0";

interface Finding { id: string; severity: string; file: string; pointer?: string; message: string }

function git(root: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error("Fixture git " + args.join(" ") + ": " + result.stderr.toString());
  return result.stdout.toString().trim();
}

function validate(root: string): { exitCode: number; findings: Finding[] } {
  const result = Bun.spawnSync([process.execPath, "run", CLI, "validate", "--root", root, "--json"], { stdout: "pipe", stderr: "pipe" });
  return { exitCode: result.exitCode, findings: JSON.parse(result.stdout.toString()) as Finding[] };
}

function recordResolution(root: string, version: string, ref = "previous.txt"): void {
  const path = join(root, EPIC_A);
  let text = readFileSync(path, "utf8") as string;
  text = text.replace("  follow_ups: []", "  follow_ups: [Check the fixture]");
  text = text.replace(/\n  obligation_resolutions:\n(?:    .*\n|      .*\n)*/, "\n");
  text += "  obligation_resolutions:\n    - source: \"" + SOURCE + "\"\n      outcome: delivered\n      evidence: { kind: repository, ref: \"" + ref + "\", date: \"2026-12-01\", version: \"" + version + "\" }\n";
  writeFileSync(path, text);
}

function withRepository(run: (root: string, full: string, short: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), "constitution-short-git-evidence-"));
  try {
    cpSync(FIXTURE, root, { recursive: true });
    writeFileSync(join(root, "previous.txt"), "Delivery proof recorded before the move.\n");
    git(root, "init", "-q", "-b", "main");
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "Record fixture proof");
    const full = git(root, "rev-parse", "HEAD");
    run(root, full, full.slice(0, 8));
  } finally { rmSync(root, { recursive: true, force: true }); }
}

const abbreviated = (findings: Finding[]) => findings.filter((f) => f.id === "TSK-020" && f.message.includes("abbreviated git revision"));

test("validate warns about an abbreviated git revision while the obligation proof is still present", () => withRepository((root, full, short) => {
  recordResolution(root, short);
  const result = validate(root);
  expect(result.exitCode).toBe(0);
  const warnings = abbreviated(result.findings);
  expect(warnings.length).toBe(1);
  expect(warnings[0]?.severity).toBe("warning");
  expect(warnings[0]?.pointer).toBe("/closeout/obligation_resolutions/0");
  expect(warnings[0]?.message).toContain(SOURCE);
  expect(warnings[0]?.message).toContain("record the full 40-character immutable commit id");
  expect(warnings[0]?.message).toContain("uniquely resolves to " + full);
  expect(warnings[0]?.message).toContain("previous.txt exists");

  recordResolution(root, full);
  const fixed = validate(root);
  expect(fixed.exitCode).toBe(0);
  expect(fixed.findings.filter((f) => f.severity === "warning")).toEqual([]);
}));

test("validate keeps abbreviated revisions out of historical proof after the artifact moves", () => withRepository((root, full, short) => {
  recordResolution(root, short);
  renameSync(join(root, "previous.txt"), join(root, "renamed.txt"));
  expect(git(root, "cat-file", "-e", short + ":previous.txt")).toBe("");
  const moved = validate(root);
  expect(moved.exitCode).toBe(0);
  expect(moved.findings.some((f) => f.id === "TSK-020" && f.message.includes("past existence is unverified"))).toBe(true);
  expect(moved.findings.some((f) => f.message.includes("historical artifact is available"))).toBe(false);

  recordResolution(root, full);
  const verified = validate(root);
  expect(verified.exitCode).toBe(0);
  expect(verified.findings.some((f) => f.id === "TSK-020" && f.severity === "warning" && f.message.includes("historical artifact is available at " + full))).toBe(true);
}));

test("validate reports unresolved and non-git versions without treating them as proof", () => withRepository((root) => {
  recordResolution(root, "fffffffffffe");
  const unknown = abbreviated(validate(root).findings);
  expect(unknown.length).toBe(1);
  expect(unknown[0]?.message).toContain("matches no object present locally");

  recordResolution(root, "1.2.3");
  expect(abbreviated(validate(root).findings)).toEqual([]);
}));

test("validate warns about an abbreviated revision when the resolution sits in an active epic", () => withRepository((root, _full, short) => {
  recordResolution(root, short);
  const completed = join(root, EPIC_A);
  const active = join(root, ".constitution/tasks/epics/EPIC-A-tooling.yaml");
  renameSync(completed, active);
  const result = validate(root);
  expect(abbreviated(result.findings).length).toBe(1);
  expect(abbreviated(result.findings)[0]?.file).toBe(".constitution/tasks/epics/EPIC-A-tooling.yaml");
}));

// Follow-ups from the PR #21 review.
function seed(root: string): void {
  cpSync(FIXTURE, root, { recursive: true });
  writeFileSync(join(root, "previous.txt"), "Delivery proof recorded before the move.\n");
}

function scratch(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "constitution-short-git-followup-"));
  try { run(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test("an uppercase abbreviated or full revision is warned about and resolved case-insensitively", () => withRepository((root, full) => {
  // The shortest prefix of at least 8 characters that contains a letter, so uppercasing changes it.
  const letter = full.search(/[a-f]/);
  const short = full.slice(0, Math.max(8, letter + 1));
  recordResolution(root, short.toUpperCase());
  const upper = abbreviated(validate(root).findings);
  expect(upper.length).toBe(1);
  expect(upper[0]?.message).toContain("record the full 40-character immutable commit id in lowercase");
  expect(upper[0]?.message).toContain("uniquely resolves to " + full);

  recordResolution(root, full.toUpperCase());
  const fullUpper = validate(root).findings.filter((f) => f.id === "TSK-020" && f.message.includes("in uppercase"));
  expect(fullUpper.length).toBe(1);
  expect(fullUpper[0]?.severity).toBe("warning");
}));

test("a hex-named local branch or tag is called out as a mutable ref", () => withRepository((root) => {
  git(root, "branch", "deadbeef");
  recordResolution(root, "deadbeef");
  const branch = abbreviated(validate(root).findings);
  expect(branch.length).toBe(1);
  expect(branch[0]?.message).toContain("local branch deadbeef, which is mutable");
  git(root, "tag", "cafe1234");
  recordResolution(root, "cafe1234");
  expect(abbreviated(validate(root).findings)[0]?.message).toContain("local tag cafe1234");
}));

test("a SHA-256 repository asks for the 64-character id", () => scratch((root) => {
  seed(root);
  git(root, "init", "-q", "--object-format=sha256", "-b", "main");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "Record fixture proof");
  const full = git(root, "rev-parse", "HEAD");
  expect(full.length).toBe(64);
  for (const version of [full.slice(0, 8), full.slice(0, 40)]) {
    recordResolution(root, version);
    const warnings = abbreviated(validate(root).findings);
    expect(warnings.length).toBe(1);
    expect(warnings[0]?.message).toContain("record the full 64-character immutable commit id");
    expect(warnings[0]?.message).toContain("uniquely resolves to " + full);
  }
  recordResolution(root, full);
  expect(abbreviated(validate(root).findings)).toEqual([]);
}));

test("outside a Git repository no abbreviated-revision warning is raised", () => scratch((root) => {
  seed(root);
  recordResolution(root, "abcdef12");
  const result = validate(root);
  expect(abbreviated(result.findings)).toEqual([]);
}));

test("an ambiguous prefix is reported as ambiguous", () => withRepository((root) => {
  const seen = new Map<string, string>();
  let pair: [string, string, string] | null = null;
  for (let i = 0; !pair; i++) {
    const content = "ambiguity seed " + i + "\n";
    const id = createHash("sha1").update("blob " + Buffer.byteLength(content) + "\0" + content).digest("hex");
    const prefix = id.slice(0, 4);
    const other = seen.get(prefix);
    if (other !== undefined) pair = [prefix, other, content];
    else seen.set(prefix, content);
  }
  writeFileSync(join(root, "a.seed"), pair[1]);
  writeFileSync(join(root, "b.seed"), pair[2]);
  git(root, "hash-object", "-w", "a.seed", "b.seed");
  rmSync(join(root, "a.seed")); rmSync(join(root, "b.seed"));
  recordResolution(root, pair[0]);
  const warnings = abbreviated(validate(root).findings);
  expect(warnings.length).toBe(1);
  expect(warnings[0]?.message).toContain("the prefix is ambiguous in local history");
}));

test("a prefix of a non-commit object is reported as such", () => withRepository((root) => {
  const blob = git(root, "rev-parse", "HEAD:previous.txt");
  recordResolution(root, blob.slice(0, 12));
  const warnings = abbreviated(validate(root).findings);
  expect(warnings.length).toBe(1);
  expect(warnings[0]?.message).toContain("resolves to a non-commit object");
}));

test("a --root below the repository top level looks the artifact up relative to that root", () => scratch((top) => {
  const root = join(top, "app");
  mkdirSync(root);
  seed(root);
  git(top, "init", "-q", "-b", "main");
  git(top, "add", "-A");
  git(top, "commit", "-q", "-m", "Record fixture proof");
  const full = git(top, "rev-parse", "HEAD");
  recordResolution(root, full.slice(0, 8));
  const warnings = abbreviated(validate(root).findings);
  expect(warnings.length).toBe(1);
  expect(warnings[0]?.message).toContain("uniquely resolves to " + full + ", where previous.txt exists");
}));

/** A source repository with two commits; previous.txt changes in the second, so the first commit's tree differs. */
function twoCommitSource(src: string): { first: string } {
  seed(src);
  git(src, "init", "-q", "-b", "main");
  git(src, "config", "uploadpack.allowFilter", "true");
  git(src, "add", "-A");
  git(src, "commit", "-q", "-m", "Record fixture proof");
  const first = git(src, "rev-parse", "HEAD");
  writeFileSync(join(src, "previous.txt"), "Delivery proof, revised.\n");
  git(src, "commit", "-q", "-am", "Revise proof");
  return { first };
}

test("a shallow clone reports a missing prefix as not present locally", () => scratch((dir) => {
  const src = join(dir, "src"), root = join(dir, "clone");
  const { first } = twoCommitSource(src);
  git(dir, "clone", "-q", "--depth", "1", "file://" + src, root);
  recordResolution(root, first.slice(0, 10));
  const warnings = abbreviated(validate(root).findings);
  expect(warnings.length).toBe(1);
  expect(warnings[0]?.message).toContain("matches no object present locally (history may be shallow or partial)");
}));

test("a partial clone without the commit's tree says the artifact is not present locally, never that it does not exist", () => scratch((dir) => {
  const src = join(dir, "src"), root = join(dir, "clone");
  const { first } = twoCommitSource(src);
  git(dir, "clone", "-q", "--filter=tree:0", "file://" + src, root);
  recordResolution(root, first.slice(0, 10));
  const warnings = abbreviated(validate(root).findings);
  expect(warnings.length).toBe(1);
  expect(warnings[0]?.message).toContain("uniquely resolves to " + first);
  expect(warnings[0]?.message).toContain("previous.txt is not present locally");
  expect(warnings[0]?.message).not.toContain("does not exist");
}));

test("an evidence ref naming the validated root never reads as an existing artifact", () => withRepository((root, full, short) => {
  for (const ref of [".", "./", "././"]) {
    recordResolution(root, short, ref);
    const warnings = abbreviated(validate(root).findings);
    expect(warnings.length).toBe(1);
    expect(warnings[0]?.message).toContain("uniquely resolves to " + full);
    expect(warnings[0]?.message).toContain("names the validated root, not an artifact");
    expect(warnings[0]?.message).not.toContain(" exists (");
  }
}));

test("normalizes a full-commit evidence ref and skips the check when it names the validated root", () => withRepository((root, full) => {
  for (const ref of [".", "./", "src/./core/render.ts", "docs/../src/core/render.ts"]) {
    recordResolution(root, full, ref);
    expect(validate(root).findings.filter((finding) => finding.id === "TSK-020" && finding.severity === "warning")).toEqual([]);
  }
}));

test("warns when a full-commit evidence ref does not exist at the cited commit", () => withRepository((root, full) => {
  writeFileSync(join(root, "added-later.txt"), "Added after the cited commit.\n");
  git(root, "add", ".");
  git(root, "commit", "-q", "-m", "Add the later artifact");
  recordResolution(root, full, "added-later.txt");
  const warnings = validate(root).findings.filter((finding) => finding.id === "TSK-020" && finding.severity === "warning");
  expect(warnings).toHaveLength(1);
  expect(warnings[0]?.message).toContain("added-later.txt");
  expect(warnings[0]?.message).toContain(full);
  expect(warnings[0]?.message).toContain("does not exist");
  recordResolution(root, full, "previous.txt");
  expect(validate(root).findings.filter((finding) => finding.id === "TSK-020")).toEqual([]);
}));
