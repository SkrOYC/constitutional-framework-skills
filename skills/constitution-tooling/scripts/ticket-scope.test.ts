import { afterEach, describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";

const VALID = resolve(import.meta.dir, "../assets/fixtures/valid");
const CLI = resolve(import.meta.dir, "cli.ts");
const temps: string[] = [];

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "constitution-ticket-scope-"));
  temps.push(root);
  cpSync(VALID, root, { recursive: true });
  return root;
}

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

describe("advisory ticket scope (#44)", () => {
  test("a ticket may omit scope or scope.in and still validate cleanly", () => {
    const root = fixture();
    const epicD = join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml");
    const original = readFileSync(epicD, "utf8");

    // Omit ticket scope completely.
    writeFileSync(epicD, original.replace("    scope: { in: [src/core/toc.ts] }\n", ""));
    expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);
    const runOmitted = Bun.spawnSync(["bun", "run", CLI, "validate", "--root", root], { stdout: "pipe", stderr: "pipe" });
    expect(runOmitted.exitCode).toBe(0);

    // Provide only scope.out without scope.in.
    writeFileSync(epicD, original.replace("    scope: { in: [src/core/toc.ts] }\n", "    scope: { out: [src/core/links.ts] }\n"));
    expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);

    // Provide an empty scope object.
    writeFileSync(epicD, original.replace("    scope: { in: [src/core/toc.ts] }\n", "    scope: {}\n"));
    expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);
  });

  test("TSK-004 is advisory info and does not fail CLI validation", () => {
    const root = fixture();
    const epicD = join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml");
    const original = readFileSync(epicD, "utf8");
    writeFileSync(epicD, original.replace("    scope: { in: [src/core/toc.ts] }\n", "    scope: { in: [src/cli/other.ts] }\n"));

    const findings = validate(root);
    const tsk004 = findings.filter((x) => x.id === "TSK-004");
    expect(tsk004).toHaveLength(1);
    expect(tsk004[0]?.severity).toBe("info");
    expect(tsk004[0]?.pointer).toBe("/tickets/0/scope/in");
    expect(findings.filter((x) => x.severity !== "info")).toEqual([]);

    const run = Bun.spawnSync(["bun", "run", CLI, "validate", "--root", root], { stdout: "pipe", stderr: "pipe" });
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toMatch(/INFO\s+TSK-004/);
  });

  test("TSK-004 recognizes normalized and overlapping wildcard ownership hints", () => {
    const root = fixture();
    const epicD = join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml");
    const original = readFileSync(epicD, "utf8");
    const cases = [
      { area: "packages/api-*", hint: "packages/api-client/lib/index.ts", expected: false },
      { area: "./packages/api-client", hint: "packages/api-client/lib/index.ts", expected: false },
      { area: "packages/api-*", hint: "packages/*-client/lib", expected: false },
      { area: "packages/ui-*", hint: "packages/api-client/lib/index.ts", expected: true },
      { area: "packages/api-eight", hint: "packages/api-client/lib/index.ts", expected: true },
      { area: "packages/ui-*", hint: "packages/api-*/lib", expected: true },
    ];

    for (const { area, hint, expected } of cases) {
      writeFileSync(epicD, original
        .replace("  paths: [src/core/toc.ts]", `  paths: [${area}]`)
        .replace("    scope: { in: [src/core/toc.ts] }", `    scope: { in: [${hint}] }`));
      const findings = validate(root).filter((finding) => finding.id === "TSK-004");
      expect(findings.length).toBe(expected ? 1 : 0);
      if (expected) expect(findings[0]?.severity).toBe("info");
    }
  });

  test("TSK-004 matches existing files against recursive ownership patterns", () => {
    const root = fixture();
    const epicD = join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml");
    const original = readFileSync(epicD, "utf8");
    const cases = [
      { area: "src/**/*.md", hint: "src/core/render.ts", notice: true },
      { area: "src/core/render.ts", hint: "src/**/*.md", notice: true },
      { area: "src/core/render.ts", hint: "src/**/*.ts", notice: false },
      { area: "src/**/generated/*.md", hint: "src/core/render.ts", notice: true },
      { area: "src/**/*.ts", hint: "src/core/render.ts", notice: false },
      { area: "src/**/*.md", hint: "src/core", notice: false },
      { area: "src/**/*.md", hint: "src/core/*.ts", notice: false },
      { area: "src/**/*.md", hint: "src/core/missing.ts", notice: false },
    ];

    for (const { area, hint, notice } of cases) {
      writeFileSync(epicD, original
        .replace("  paths: [src/core/toc.ts]", `  paths: [${area}]`)
        .replace("    scope: { in: [src/core/toc.ts] }", `    scope: { in: [${hint}] }`));
      const findings = validate(root).filter((finding) => finding.id === "TSK-004");
      expect(findings).toHaveLength(notice ? 1 : 0);
      if (notice) expect(findings[0]?.severity).toBe("info");
    }
  });

  test("TSK-009 still blocks overlapping coarse areas across concurrent epics until ordered", () => {
    const root = fixture();
    const epicD = join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml");
    const original = readFileSync(epicD, "utf8");
    // Remove ticket scope so overlap comes purely from epic scope.paths.
    const overlapping = original
      .replace("  paths: [src/core/toc.ts]", "  paths: [src/core/toc.ts, tests]")
      .replace("    scope: { in: [src/core/toc.ts] }\n", "");
    writeFileSync(epicD, overlapping);

    const concurrent = validate(root).filter((x) => x.id === "TSK-009");
    expect(concurrent).toHaveLength(1);
    expect(concurrent[0]?.severity).toBe("error");
    const runFail = Bun.spawnSync(["bun", "run", CLI, "validate", "--root", root], { stdout: "pipe", stderr: "pipe" });
    expect(runFail.exitCode).toBe(1);

    // Ordering EPIC-D after EPIC-C resolves the concurrency conflict.
    writeFileSync(epicD, overlapping.replace("depends_on: [B]", "depends_on: [B, C]"));
    expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);
  });

  test("planned artifact creator checks still work when non-creating tickets omit scope", () => {
    const root = fixture();
    const epicC = join(root, ".constitution/tasks/epics/EPIC-C-checking.yaml");
    const original = readFileSync(epicC, "utf8");
    // Omit scope on FIX-C002 while FIX-C001 still claims docs/check-report.schema.json.
    writeFileSync(epicC, original.replace("    scope: { in: [package.json, scripts] }\n", ""));
    expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);
  });

  test("malformed optional ticket scope still produces SCH-001", () => {
    const root = fixture();
    const epicD = join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml");
    const original = readFileSync(epicD, "utf8");
    writeFileSync(epicD, original.replace("    scope: { in: [src/core/toc.ts] }\n", "    scope: { in: 42 }\n"));
    expect(validate(root).some((x) => x.id === "SCH-001" && x.pointer?.includes("/scope/in"))).toBe(true);
  });
});
