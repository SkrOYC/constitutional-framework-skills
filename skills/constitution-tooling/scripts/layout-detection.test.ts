// Legacy (prd/) and ambiguous (prd/ plus product/) Stage 1 layouts stop with one STR-008 finding; no command reads them.
import { afterAll, describe, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";
import { detectStage1Layout, layoutFinding } from "./lib/model.ts";
import { derive } from "./lib/derive.ts";
import { initConstitution, initStage } from "./lib/init.ts";
import { migrate, repairEstimates } from "./lib/migrate.ts";
import { reconcile } from "./lib/reconcile.ts";
import { checkPlan } from "./lib/plan.ts";
import { SchemaSet } from "./lib/schema.ts";

const FIX = resolve(import.meta.dir, "../assets/fixtures");
const CLI = resolve(import.meta.dir, "cli.ts");
const SCRATCH = join(homedir(), ".cache", "constitutional-framework-skills");
mkdirSync(SCRATCH, { recursive: true });
const dirs: string[] = [];
const scratch = (): string => { const d = mkdtempSync(join(SCRATCH, "layout-")); dirs.push(d); return d; };
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

/** A copy of the legacy structured fixture with an empty product/ beside prd/. */
function ambiguousRepo(): string {
  const dir = scratch();
  cpSync(`${FIX}/legacy-prd`, dir, { recursive: true });
  mkdirSync(`${dir}/.constitution/product`, { recursive: true });
  return dir;
}

const run = (args: string[], root: string) => Bun.spawnSync(["bun", "run", CLI, ...args, "--root", root], { stdout: "pipe", stderr: "pipe" });

describe("detectStage1Layout", () => {
  test("classifies product, legacy, ambiguous, and none", () => {
    expect(detectStage1Layout(`${FIX}/valid/.constitution`)).toBe("product");
    expect(detectStage1Layout(`${FIX}/legacy-prd/.constitution`)).toBe("legacy");
    expect(detectStage1Layout(`${FIX}/legacy-prd-markdown/.constitution`)).toBe("legacy");
    expect(detectStage1Layout(`${ambiguousRepo()}/.constitution`)).toBe("ambiguous");
    expect(detectStage1Layout(`${scratch()}/.constitution`)).toBe("none");
  });

  test("a current layout has no finding", () => {
    expect(layoutFinding(`${FIX}/valid/.constitution`)).toBeNull();
  });
});

describe("validate on a stale Stage 1 layout", () => {
  for (const name of ["legacy-prd", "legacy-prd-markdown"]) {
    test(`${name} yields exactly one STR-008 error naming migrate-layout`, () => {
      const findings = validate(`${FIX}/${name}`);
      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({ id: "STR-008", severity: "error" });
      expect(findings[0].message).toContain(`bun ${CLI} migrate-layout --root ${FIX}/${name}`);
    });
  }

  test("an ambiguous layout yields exactly one STR-008 error saying both exist", () => {
    const findings = validate(ambiguousRepo());
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ id: "STR-008", severity: "error" });
    expect(findings[0].message).toContain("both .constitution/prd/ and .constitution/product/ exist");
  });

  test("the CLI prints the finding and exits 1", () => {
    const r = run(["validate", "--json"], `${FIX}/legacy-prd`);
    expect(r.exitCode).toBe(1);
    const findings = JSON.parse(r.stdout.toString());
    expect(findings.map((x: { id: string }) => x.id)).toEqual(["STR-008"]);
  });

  test("after the layout is current, validation reports no STR-008", () => {
    expect(validate(`${FIX}/valid`).some((x) => x.id === "STR-008")).toBe(false);
  });
});

describe("other commands refuse a stale Stage 1 layout", () => {
  const cases: [string, string[]][] = [
    ["render", ["render"]],
    ["derive", ["derive"]],
    ["reconcile", ["reconcile"]],
    ["init", ["init", "--acronym", "ABC", "--archetype", "CLI/Tooling"]],
    ["init --stage", ["init", "--stage", "architecture"]],
    ["migrate", ["migrate"]],
    ["migrate --repair-estimates", ["migrate", "--repair-estimates"]],
    ["format", ["format"]],
  ];
  for (const [label, args] of cases) {
    for (const [layout, root] of [["legacy", () => `${FIX}/legacy-prd`], ["ambiguous", ambiguousRepo]] as const) {
      test(`${label} exits 2 with STR-008 on a ${layout} layout and writes nothing`, () => {
        const target = root();
        const before = existsSync(`${target}/.constitution/tasks/critical-path.md`) ? readFileSync(`${target}/.constitution/tasks/critical-path.md`, "utf8") : null;
        const r = run(args, target);
        expect(r.exitCode).toBe(2);
        expect(r.stderr.toString()).toContain("STR-008");
        const after = existsSync(`${target}/.constitution/tasks/critical-path.md`) ? readFileSync(`${target}/.constitution/tasks/critical-path.md`, "utf8") : null;
        expect(after).toBe(before);
      });
    }
  }

  test("migrate on a legacy markdown tree says to run migrate-layout first", () => {
    const r = run(["migrate"], `${FIX}/legacy-prd-markdown`);
    expect(r.exitCode).toBe(2);
    const err = r.stderr.toString();
    expect(err).toContain("migrate-layout");
    expect(err).toContain("After that, run migrate");
    expect(existsSync(`${FIX}/legacy-prd-markdown/.constitution-migration-report.md`)).toBe(false);
  });

  test("the library entry points throw instead of reading the tree", () => {
    const root = `${FIX}/legacy-prd`;
    expect(() => derive(root)).toThrow(/STR-008/);
    expect(() => reconcile(root)).toThrow(/STR-008/);
    expect(() => migrate(`${FIX}/legacy-prd-markdown`)).toThrow(/STR-008/);
    expect(() => repairEstimates(root)).toThrow(/STR-008/);
    expect(() => initStage(root, "architecture")).toThrow(/STR-008/);
    expect(() => initConstitution(root, { acronym: "ABC", archetype: "CLI/Tooling" })).toThrow(/STR-008/);
  });

  test("check-plan reports STR-008 for a plan that needs the constitution", () => {
    const root = `${FIX}/legacy-prd`;
    const plan = join(scratch(), "plan.md");
    writeFileSync(plan, "---\nkind: fast_lane\nepic_file: none\n---\n");
    const findings = checkPlan(root, plan, new SchemaSet(resolve(import.meta.dir, "../assets/schemas")));
    expect(findings.some((x) => x.id === "STR-008")).toBe(true);
  });
});
