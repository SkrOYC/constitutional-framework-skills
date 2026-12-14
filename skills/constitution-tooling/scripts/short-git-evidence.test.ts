import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CLI = resolve(import.meta.dir, "cli.ts");
const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const EPIC_A = ".constitution/tasks/completed/EPIC-A-tooling.yaml";
const SOURCE = "EPIC-A#follow-up:42d715b6b4a0";

interface Finding { id: string; severity: string; file: string; pointer?: string; message: string }

function git(root: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error("Fixture git " + args.join(" ") + ": " + result.stderr.toString());
  return result.stdout.toString().trim();
}

function validate(root: string): { exitCode: number; findings: Finding[] } {
  const result = Bun.spawnSync([process.execPath, "run", CLI, "validate", "--root", root, "--json"], { stdout: "pipe", stderr: "pipe" });
  return { exitCode: result.exitCode, findings: JSON.parse(result.stdout.toString()) as Finding[] };
}

function recordResolution(root: string, version: string): void {
  const path = join(root, EPIC_A);
  let text = readFileSync(path, "utf8") as string;
  text = text.replace("  follow_ups: []", "  follow_ups: [Check the fixture]");
  text = text.replace(/\n  obligation_resolutions:\n(?:    .*\n|      .*\n)*/, "\n");
  text += "  obligation_resolutions:\n    - source: \"" + SOURCE + "\"\n      outcome: delivered\n      evidence: { kind: repository, ref: previous.txt, date: \"2026-12-01\", version: \"" + version + "\" }\n";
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
  expect(unknown[0]?.message).toContain("matches no object in local history");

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
