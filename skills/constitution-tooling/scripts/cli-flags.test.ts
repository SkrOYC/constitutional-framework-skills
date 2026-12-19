import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const CLI = resolve(import.meta.dir, "cli.ts");
const FIX = resolve(import.meta.dir, "../assets/fixtures");

const spawnCli = (args: string[]) => Bun.spawnSync(["bun", "run", CLI, ...args], { stdout: "pipe", stderr: "pipe" });

/** Every entry under `dir` as relative path -> contents, including directories. */
function snapshot(dir: string, base: string = dir): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    const key = relative(base, path);
    if (entry.isDirectory()) {
      out[`${key}/`] = "dir";
      Object.assign(out, snapshot(path, base));
    } else out[key] = readFileSync(path).toString("base64");
  }
  return out;
}

function withRoot(fixture: string | null, run: (root: string) => void): void {
  const root = mkdtempSync(`${tmpdir()}/constitution-flags-`);
  try {
    if (fixture) cpSync(`${FIX}/${fixture}`, root, { recursive: true });
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

interface WritingCommand {
  command: string;
  fixture: string | null;
  args: (root: string) => string[];
  usage: string;
}

const WRITING_COMMANDS: WritingCommand[] = [
  { command: "migrate-layout", fixture: "legacy-prd", args: (root) => ["migrate-layout", "--root", root], usage: "usage: cli.ts migrate-layout [--root DIR] [--dry-run] [--json]" },
  { command: "migrate", fixture: "markdown", args: (root) => ["migrate", "--root", root], usage: "usage: cli.ts migrate [--root DIR] [--json] [--date YYYY-MM-DD] [--repair-estimates]" },
  { command: "reconcile", fixture: "valid", args: (root) => ["reconcile", "--root", root], usage: "usage: cli.ts reconcile [--root DIR] [--json] [--epic C,D] [--date YYYY-MM-DD] [--no-commit]" },
  { command: "derive --write", fixture: "valid", args: (root) => ["derive", "--write", "--root", root], usage: "usage: cli.ts derive [--root DIR] [--json] [--write] [--date YYYY-MM-DD]" },
  { command: "format", fixture: "valid", args: (root) => ["format", "--all", "--root", root], usage: "usage: cli.ts format [--root DIR] [--json] [--all] [--check]" },
  { command: "render", fixture: "valid", args: (root) => ["render", "--root", root], usage: "usage: cli.ts render [--root DIR] [--json] [--stdout]" },
  { command: "init", fixture: null, args: (root) => ["init", "--acronym", "NEW", "--archetype", "CLI/Tooling", "--root", root], usage: "usage: cli.ts init [--root DIR] [--json] [--stage product|architecture|tech-spec|tasks] [--date YYYY-MM-DD] [--acronym CODE] [--archetype NAME] [--secondary a,b] [--default-branch NAME]" },
];

describe("CLI help and unknown flags", () => {
  for (const flag of ["--help", "-h"]) {
    test(`${flag} globally prints the command list and exits 0`, () => {
      const r = spawnCli([flag]);
      expect(r.exitCode).toBe(0);
      const out = r.stdout.toString();
      expect(out).toContain("usage: cli.ts <validate|init|render|migrate|migrate-layout|reconcile|derive|format|check-plan|next-epic-id>");
      expect(out).toContain("--help, -h");
      expect(out).toContain("  migrate-layout ");
      expect(r.stderr.toString()).toBe("");
    });
  }

  for (const spec of WRITING_COMMANDS) {
    for (const flag of ["--help", "-h"]) {
      test(`${spec.command} ${flag} prints its usage and leaves the tree unchanged`, () => {
        withRoot(spec.fixture, (root) => {
          const before = snapshot(root);
          const r = spawnCli([...spec.args(root), flag]);
          expect(r.exitCode).toBe(0);
          expect(r.stdout.toString()).toBe(`${spec.usage}\n`);
          expect(r.stderr.toString()).toBe("");
          expect(snapshot(root)).toEqual(before);
        });
      });
    }

    test(`${spec.command} rejects an unknown flag and leaves the tree unchanged`, () => {
      withRoot(spec.fixture, (root) => {
        const before = snapshot(root);
        const r = spawnCli([...spec.args(root), "--dryrun"]);
        expect(r.exitCode).toBe(2);
        expect(r.stdout.toString()).toBe("");
        const err = r.stderr.toString();
        expect(err).toContain("unknown flag --dryrun");
        expect(err).toContain(spec.usage);
        expect(snapshot(root)).toEqual(before);
      });
    });
  }

  const SINGLE_DASH_TYPOS: { command: string; fixture: string; args: (root: string) => string[]; flag: string; usage: string }[] = [
    { command: "migrate-layout", fixture: "legacy-prd", args: (root) => ["migrate-layout", "--root", root], flag: "-dryrun", usage: "usage: cli.ts migrate-layout" },
    { command: "format", fixture: "valid", args: (root) => ["format", "--all", "--root", root], flag: "-check", usage: "usage: cli.ts format" },
    { command: "derive --write", fixture: "valid", args: (root) => ["derive", "--write", "--root", root], flag: "-write", usage: "usage: cli.ts derive" },
  ];

  for (const c of SINGLE_DASH_TYPOS) {
    test(`${c.command} rejects the single-dash typo ${c.flag} and leaves the tree unchanged`, () => {
      withRoot(c.fixture, (root) => {
        const before = snapshot(root);
        const r = spawnCli([...c.args(root), c.flag]);
        expect(r.exitCode).toBe(2);
        expect(r.stdout.toString()).toBe("");
        const err = r.stderr.toString();
        expect(err).toContain(`unknown flag ${c.flag}`);
        expect(err).toContain(c.usage);
        expect(snapshot(root)).toEqual(before);
      });
    });
  }

  test("an unknown command exits 2 even with --help", () => {
    for (const args of [["bogus"], ["bogus", "--help"], ["bogus", "-h"]]) {
      const r = spawnCli(args);
      expect(r.exitCode).toBe(2);
      expect(r.stdout.toString()).toBe("");
      const err = r.stderr.toString();
      expect(err).toContain("unknown command bogus");
      expect(err).toContain("usage: cli.ts <validate|init|render|migrate|migrate-layout|reconcile|derive|format|check-plan|next-epic-id>");
    }
  });

  test("a value-taking flag without a value exits 2, names the flag and usage, and leaves the tree unchanged", () => {
    const cases: { args: (root: string) => string[]; message: string; usage: string }[] = [
      { args: (root) => ["derive", "--write", "--root", root, "--date"], message: "derive: --date needs a value", usage: "usage: cli.ts derive" },
      { args: (root) => ["reconcile", "--root", root, "--epic"], message: "reconcile: --epic needs a value", usage: "usage: cli.ts reconcile" },
      { args: (root) => ["migrate", "--root", root, "--date"], message: "migrate: --date needs a value", usage: "usage: cli.ts migrate" },
      { args: (root) => ["init", "--root", root, "--stage"], message: "init: --stage needs a value", usage: "usage: cli.ts init" },
      { args: () => ["render", "--root"], message: "render: --root needs a value", usage: "usage: cli.ts render" },
      { args: (root) => ["derive", "--write", "--root", root, "--date", "-2026-01-01"], message: "derive: --date needs a value", usage: "usage: cli.ts derive" },
    ];
    withRoot("valid", (root) => {
      const before = snapshot(root);
      for (const c of cases) {
        const r = spawnCli(c.args(root));
        expect(r.exitCode).toBe(2);
        expect(r.stdout.toString()).toBe("");
        const err = r.stderr.toString();
        expect(err).toContain(c.message);
        expect(err).toContain(c.usage);
        expect(snapshot(root)).toEqual(before);
      }
    });
  });
});
