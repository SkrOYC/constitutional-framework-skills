import { afterEach, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { validate } from "./cli.ts";
import { checkAcceptance } from "./lib/acceptance.ts";
import { derive } from "./lib/derive.ts";
import { loadModel } from "./lib/model.ts";

const scratch = join(homedir(), ".cache", "constitutional-framework-skills");
mkdirSync(scratch, { recursive: true });
const copies: string[] = [];

function fixture(): string {
  const root = mkdtempSync(join(scratch, "repository-facts-"));
  copies.push(root);
  cpSync(join(import.meta.dir, "../assets/fixtures/valid"), root, { recursive: true });
  return root;
}

afterEach(() => {
  for (const dir of copies.splice(0)) rmSync(dir, { recursive: true, force: true });
});

test("render --stdout emits exactly the bytes written by render", () => {
  const root = fixture();
  const command = ["bun", join(import.meta.dir, "cli.ts"), "render", "--root", root];
  expect(Bun.spawnSync(command).exitCode).toBe(0);
  const expected = readFileSync(join(root, ".constitution/tasks/critical-path.md"));
  const result = Bun.spawnSync([...command, "--stdout"]);
  expect(result.exitCode).toBe(0);
  expect(result.stdout.equals(expected)).toBe(true);
});

test("TS-004 suggests only unique Bun keys and retains exact version errors", () => {
  const root = fixture();
  const file = join(root, ".constitution/tech-spec/stack.yaml");
  const stack = readFileSync(file, "utf8").replace("name: typescript", "name: TypeScript");
  const findings = () => validate(root).filter((x) => x.id === "TS-004");
  writeFileSync(file, stack);
  expect(findings()[0]?.message).toBe("TypeScript is not in the npm lockfile");
  const bunStack = stack.replace("ecosystem: npm", "ecosystem: bun");
  writeFileSync(file, bunStack);
  const lock = join(root, "bun.lock");
  writeFileSync(lock, '{"packages":{"typescript": ["typescript@5.9.2", "", {}],}}');
  expect(findings()[0]?.severity).toBe("warning");
  expect(findings()[0]?.message).toContain('"typescript"');
  expect(derive(root, { write: true }).findings[0]?.message).toContain('"typescript"');
  expect(readFileSync(file, "utf8")).toBe(bunStack);
  writeFileSync(lock, '{"packages":{"typescript": ["typescript@5.9.3"]}}');
  expect(findings()[0]?.severity).toBe("error");
  expect(findings()[0]?.message).toContain("5.9.3");
  writeFileSync(lock, '{"packages":{"typescript":["typescript@5.9.3"],"TYPESCRIPT":["TYPESCRIPT@5.9.2"]}}');
  expect(findings()[0]?.message).toBe("TypeScript is not in the bun lockfile");
  writeFileSync(file, bunStack.replace("name: TypeScript", "name: typescript"));
  expect(findings()[0]?.severity).toBe("error");
});

test("generated outputs never cause layout drift or execute a generator, missing source still does", () => {
  const root = fixture();
  const file = join(root, ".constitution/tech-spec/guidelines.md");
  const text = readFileSync(file, "utf8").replace("layout:", `layout:
  - { path: generated, purpose: Output, generated_by: touch marker }
  - { path: generated/types.d.ts, purpose: Types, generated_by: touch marker, exists: false }`);
  writeFileSync(file, text);
  const findings = validate(root);
  expect(findings.filter((x) => x.severity !== "info")).toEqual([]);
  expect(findings.filter((x) => x.id === "TS-003").map((x) => x.message)).toEqual([
    "Generate generated with touch marker", "Generate generated/types.d.ts with touch marker",
  ]);
  expect(derive(root).drift).toBe(false);
  expect(derive(root, { write: true }).written).toEqual([]);
  expect(existsSync(join(root, "marker"))).toBe(false);
  mkdirSync(join(root, "generated"));
  writeFileSync(join(root, "generated/types.d.ts"), "");
  expect(validate(root).some((x) => x.id === "TS-003")).toBe(false);
  expect(derive(root, { write: true }).version).toBeNull();
  expect(readFileSync(file, "utf8")).toBe(text);
  rmSync(join(root, "src/cli"), { recursive: true });
  expect(validate(root).some((x) => x.id === "TS-003" && x.severity === "warning")).toBe(true);
  expect(derive(root).findings.some((x) => x.id === "DRV-002" && x.message.includes("src/cli"))).toBe(true);
});

function probeFixture(): string {
  const root = fixture();
  const guidelines = join(root, ".constitution/tech-spec/guidelines.md");
  writeFileSync(guidelines, readFileSync(guidelines, "utf8")
    .replace("    drive: ./scripts/drive-check.sh tests/notes/broken.md", "    drive: bun run probe --recipe cli-check")
    .replace("    surface: cli", "    surface: cli\n    implementation_paths: [scripts/check-generated.sh, tests/probe.ts]")
    .replace('{ kind: log_line, ref: "missing: " }', "{ kind: file, ref: artifacts/probe.json }"));
  return root;
}

const checking = ".constitution/tasks/epics/EPIC-C-checking.yaml";

test("recipe implementations can be shared, supplied by a dependency or already present", () => {
  const root = probeFixture();
  const guidelines = join(root, ".constitution/tech-spec/guidelines.md");
  const text = readFileSync(guidelines, "utf8");
  expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);
  writeFileSync(guidelines, text.replace("tests/probe.ts", "scripts/probe.ts"));
  expect(validate(root).filter((x) => x.id === "TS-013").map((x) => x.message)).toEqual([
    "Recipe cli-check needs missing implementation scripts/probe.ts and has no scope for it in FIX-C001 or its dependencies",
  ]);
  writeFileSync(guidelines, text.replace("owner: FIX-C001", "owner: FIX-C002"));
  expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);
  writeFileSync(guidelines, text.replace("    exists: false", "    exists: true"));
  expect(validate(root).some((x) => x.id === "TS-013")).toBe(true);
});

test("missing acceptance paths require scope or a scheduled supplier, including across epics", () => {
  const root = probeFixture();
  const file = join(root, checking);
  const text = readFileSync(file, "utf8").replace("      mode: benchmark", `      mode: live_probe
      recipe: cli-check
      prerequisite_paths: [tests/input.json, scripts/check-generated.sh, scripts/setup.ts, src/core/toc.ts]`);
  writeFileSync(file, text);
  const problems = () => validate(root).filter((x) => x.id === "TSK-021");
  expect(problems().length).toBe(1);
  expect(problems()[0]?.message).toContain("src/core/toc.ts");
  const supplied = text.replace("depends_on: [B]", "depends_on: [B, D]");
  writeFileSync(file, supplied);
  expect(validate(root).filter((x) => x.severity !== "info")).toEqual([]);
  writeFileSync(file, supplied.replace("depends_on: [FIX-C001]", "depends_on: []"));
  expect(problems().map((x) => x.pointer)).toEqual(["/tickets/1/acceptance/prerequisite_paths", "/tickets/1/acceptance/recipe"]);
  writeFileSync(file, supplied.replace("status: planned", "status: deferred"));
  expect(problems()).toHaveLength(2);
  writeFileSync(file, supplied.replace(/status: planned/g, "status: deferred"));
  expect(problems()).toEqual([]);
  writeFileSync(file, supplied.replace("tests/input.json", "../outside.json"));
  expect(validate(root).some((x) => x.id === "SCH-001" && x.pointer?.includes("prerequisite_paths"))).toBe(true);
});

test("done consumers require recipe implementations in active and newly closing epics", () => {
  const root = fixture();
  const guidelines = join(root, ".constitution/tech-spec/guidelines.md");
  writeFileSync(guidelines, readFileSync(guidelines, "utf8").replace("    surface: cli", "    surface: cli\n    implementation_paths: [tests/missing.json]"));
  const active = join(root, ".constitution/tasks/epics/EPIC-D-toc.yaml");
  const text = readFileSync(active, "utf8").replace("      mode: gherkin", "      mode: gherkin\n      supplementary: [live_probe]\n      recipe: cli-check");
  const problems = (closingEpicIds?: ReadonlySet<string>) => checkAcceptance(loadModel(root), { closingEpicIds }).filter((x) => x.id === "TSK-021" && x.message.includes("tests/missing.json"));
  writeFileSync(active, text);
  expect(validate(root).filter((x) => x.id === "TS-013")).toEqual([]);
  expect(problems().map((x) => x.pointer)).toEqual(["/tickets/0/acceptance/recipe"]);
  writeFileSync(active, text.replace("status: planned", "status: done"));
  expect(problems().map((x) => x.message)).toEqual(["FIX-D001 is done but needs missing implementation tests/missing.json for cli-check"]);
  const declared = readFileSync(guidelines, "utf8");
  writeFileSync(guidelines, declared.replace("    exists: false", "    exists: true"));
  expect(validate(root).some((x) => x.id === "TS-013" && x.message.includes("tests/missing.json"))).toBe(true);
  expect(problems()).toEqual([]);
  writeFileSync(guidelines, declared);
  const archived = join(root, ".constitution/tasks/completed/EPIC-D-toc.yaml");
  renameSync(active, archived);
  expect(problems()).toEqual([]);
  expect(problems(new Set(["D"]))[0]?.pointer).toBe("/tickets/0/acceptance/recipe");
  writeFileSync(archived, text.replace("status: planned", "status: deferred"));
  expect(problems(new Set(["D"]))).toEqual([]);
  writeFileSync(archived, text.replace("status: planned", "status: done"));
  writeFileSync(join(root, "tests/missing.json"), "{}");
  expect(problems(new Set(["D"]))).toEqual([]);
});

test("invalid scope exclusions still produce schema diagnostics", () => {
  const root = probeFixture();
  const file = join(root, checking);
  const text = readFileSync(file, "utf8");
  for (const exclusions of ["42", "[42]"]) {
    writeFileSync(file, text.replace("in: [tests, docs/check-report.schema.json]", `in: [tests, docs/check-report.schema.json], out: ${exclusions}`));
    expect(validate(root).some((x) => x.id === "SCH-001" && x.pointer?.includes("/scope/out"))).toBe(true);
  }
});

test("only unambiguous literal probe commands warn about conflicting names and file paths", () => {
  const root = probeFixture();
  const file = join(root, checking);
  const text = readFileSync(file, "utf8");
  const command = "bun run probe --recipe wrong-name --evidence-path=artifacts/other.json";
  const warnings = (evidence: string, status = "planned") => {
    writeFileSync(file, text.replace(/evidence: One test.*/, () => "evidence: " + JSON.stringify(evidence)).replace("status: planned", "status: " + status));
    return validate(root).filter((x) => x.id === "TSK-022");
  };
  expect(warnings(command).map((x) => x.severity)).toEqual(["warning", "warning"]);
  expect(warnings("bun run seed --recipe fixture-data --evidence-path artifacts/other.json")).toEqual([]);
  expect(warnings("bun run probe --evidence-path artifacts/other.json")).toHaveLength(1);
  expect(warnings("bun run probe -- --evidence-path artifacts/other.json")).toHaveLength(1);
  expect(warnings("bun run probe -- -- --evidence-path artifacts/other.json")).toEqual([]);
  expect(warnings("bun run probe --recipe cli-check -- --evidence-path artifacts/other.json")).toEqual([]);
  expect(warnings("bun run probe --recipe cli-check --recipe other --evidence-path artifacts/other.json")).toEqual([]);
  expect(warnings("bun run probe --recipe=cli-check --evidence ./artifacts/probe.json")).toEqual([]);
  expect(warnings("Use --recipe wrong-name with --evidence artifacts/other.json as a negative example.")).toEqual([]);
  expect(warnings("bun run probe --recipe $RECIPE --evidence artifacts/$TICKET.json")).toEqual([]);
  expect(warnings("bun run probe --recipe cli-check --evidence artifacts/<ticket>.json")).toEqual([]);
  expect(warnings("bun run probe # --recipe old --evidence artifacts/other.json")).toEqual([]);
  expect(warnings('bun run probe --message "ignore --recipe old here"')).toEqual([]);
  expect(warnings("bun run probe --recipe 'wrong-name' --evidence artifacts/probe.json")).toHaveLength(1);
  expect(warnings(command, "done")).toEqual([]);
  expect(warnings(command, "deferred")).toEqual([]);
  const guidelines = join(root, ".constitution/tech-spec/guidelines.md");
  const declared = readFileSync(guidelines, "utf8");
  writeFileSync(guidelines, declared.replace("bun run probe --recipe cli-check", "bun --smol run probe --recipe cli-check"));
  expect(warnings("bun run seed --recipe wrong-name --evidence-path artifacts/other.json")).toEqual([]);
  writeFileSync(guidelines, declared.replace("bun run probe --recipe cli-check", "bun run --silent probe --recipe cli-check"));
  expect(warnings("bun run seed --recipe wrong-name --evidence-path artifacts/other.json")).toEqual([]);
  writeFileSync(guidelines, declared);
  for (const driver of ["bun ./probe.ts"]) {
    writeFileSync(guidelines, declared.replace("bun run probe", driver));
    expect(warnings(`${driver} -- --recipe wrong-name --evidence-path artifacts/other.json`)).toHaveLength(2);
    expect(warnings(`${driver} -- -- --recipe wrong-name`)).toEqual([]);
    expect(warnings(`${driver} --recipe cli-check -- --recipe wrong-name`)).toEqual([]);
  }
  for (const driver of ["npm run probe", "npm run-script probe"]) {
    writeFileSync(guidelines, declared.replace("bun run probe", driver));
    expect(warnings(`${driver} --recipe wrong-name --evidence-path artifacts/other.json`)).toEqual([]);
    expect(warnings(`${driver} -- --recipe wrong-name --evidence-path artifacts/other.json`)).toHaveLength(2);
    expect(warnings(`${driver} --silent -- --recipe wrong-name --evidence-path artifacts/other.json`)).toHaveLength(2);
    expect(warnings(`${driver} --recipe cli-check -- --recipe wrong-name`)).toHaveLength(1);
    expect(warnings(`${driver} -- -- --recipe wrong-name`)).toEqual([]);
  }
  writeFileSync(guidelines, declared);
  writeFileSync(guidelines, declared.replace("bun run probe --recipe cli-check", "./probe --recipe cli-check"));
  expect(warnings("./probe -- --evidence-path artifacts/other.json")).toEqual([]);
  expect(warnings("./probe --evidence-path artifacts/other.json -- --recipe wrong-name")).toHaveLength(1);
  writeFileSync(guidelines, declared);
  writeFileSync(guidelines, readFileSync(guidelines, "utf8").replace("artifacts/probe.json", "artifacts/<ticket>.json"));
  expect(warnings(command)).toHaveLength(1);
});
