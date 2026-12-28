import { expect, test } from "bun:test";
import { appendFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";
import { runChecks } from "./lib/checks.ts";
import { areasOverlap, ownsFile } from "./lib/glob.ts";
import { loadModel, type EpicDoc, type Finding, type Model } from "./lib/model.ts";
import type { CloseoutPatch, PatchGrant } from "./lib/patches.ts";
import { checkPlan } from "./lib/plan.ts";
import { planActive, renderCriticalPath } from "./lib/render.ts";
import { SchemaSet } from "./lib/schema.ts";
import { toBlockYaml } from "./lib/yaml.ts";

const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const SCHEMAS = new SchemaSet(resolve(import.meta.dir, "../assets/schemas"));
const VISION: PatchGrant = { stage: "product", path: "product/vision.md", approved_by: "wave_lead", decision: "Use the approved product name." };
const VISION_FILE = `.constitution/${VISION.path}`;

function fixture(root = FIXTURE): { model: Model; c: EpicDoc; d: EpicDoc } {
  const model = loadModel(root);
  const c = model.epics.find((doc) => doc.active && doc.fileId === "C");
  const d = model.epics.find((doc) => doc.active && doc.fileId === "D");
  if (!c || !d) throw new Error("The scheduling fixture requires active epics C and D");
  return { model, c, d };
}

function errors(model: Model, closingEpicIds?: ReadonlySet<string>): Finding[] {
  return runChecks(model, { schemas: SCHEMAS, closingEpicIds }).filter((finding) => finding.severity === "error");
}

function waves(model: Model): string[][] {
  return planActive(model).waves.map((wave) => wave.map((epic) => epic.id));
}

function except(model: Model, rule: string): void {
  if (!model.constitution) throw new Error("Missing constitution");
  model.constitution.data.exceptions = [{ rule, reason: "Existing project exception" }];
}

function outOfBand(doc: EpicDoc): void {
  doc.data.kind = "out_of_band";
  doc.data.source = "github#17";
}

function closeout(doc: EpicDoc, patch: CloseoutPatch): void {
  doc.data.closeout = {
    tickets_completed: [], tickets_deferred: [], points_completed: 0, spec_patches: [],
    patches: [patch], changelog_entries: [], candidate_terms: [], routed_upstream: [], follow_ups: [], settled: [],
  };
}

test("area comparison checks wildcard intersections without assuming file types", () => {
  expect(areasOverlap("src/*.ts", "src/*.rs")).toBe(false);
  expect(areasOverlap("src/*-test.ts", "src/*test.ts")).toBe(true);
  expect(areasOverlap("src/file?.ts", "src/file*.ts")).toBe(true);
  expect(areasOverlap("packages/api-*", "packages/ui-*")).toBe(false);
  expect(areasOverlap("packages/api-*", "packages/*-core")).toBe(true);
  expect(areasOverlap("src/a?c*", "src/ab?d*")).toBe(true);
  expect(areasOverlap("src/a?c*", "src/abdx*.rs")).toBe(false);
  expect(areasOverlap("src/a*", "src/*b/child")).toBe(true);
  expect(areasOverlap("src/**/*.ts", "src/readme.md")).toBe(true);
  expect(areasOverlap("src/**/generated/*.ts", "src/live/other.rs")).toBe(true);
});

test("scheduling keeps disjoint wildcard code areas concurrent and orders intersecting areas", () => {
  const { model, c, d } = fixture();
  c.data.scope.paths = ["packages/api-*"];
  d.data.scope.paths = ["packages/ui-*"];
  expect(errors(model).filter(({ id }) => id === "TSK-009")).toEqual([]);
  expect(waves(model)).toEqual([["C", "D"]]);

  d.data.scope.paths = ["packages/*-core"];
  expect(errors(model).some(({ id }) => id === "TSK-009")).toBe(true);
  expect(waves(model)).toEqual([["C"], ["D"]]);
});

test("known file ownership uses concrete matching for validation and in-band and out-of-band planning", () => {
  const { model, c, d } = fixture();
  for (const [area, conflict] of [
    ["src/**/generated/*.md", false],
    ["src/**/*.md", false],
    ["src/**/*.ts", true],
    ["src/core", true],
    ["src/core/render.ts", true],
    ["src/**/generated/*.ts", false],
  ] as const) {
    for (const reversed of [false, true]) {
      c.data.scope.paths = [reversed ? "src/core/render.ts" : area];
      d.data.scope.paths = [reversed ? area : "src/core/render.ts"];
      expect(errors(model).some(({ id }) => id === "TSK-009")).toBe(conflict);
      expect(waves(model)).toEqual(conflict ? [["C"], ["D"]] : [["C", "D"]]);
      outOfBand(d);
      expect(planActive(model).outOfBand[0]?.conflicts).toEqual(conflict ? ["C"] : []);
      d.data.kind = "product";
    }
  }
  c.data.scope.paths = ["src/**/*.md"];
  d.data.scope.paths = ["src/core/missing.ts"];
  expect(errors(model).some(({ id }) => id === "TSK-009")).toBe(true);
  expect(waves(model)).toEqual([["C"], ["D"]]);
});

test("known files belong to normalized areas and to matching ancestor directories", () => {
  expect(ownsFile("./src/core", "src/core/links.ts")).toBe(true);
  expect(ownsFile("packages/api-*", "packages/api-client/lib/index.ts")).toBe(true);
  expect(ownsFile("packages/api-*", "packages/ui-client/lib/index.ts")).toBe(false);
  expect(ownsFile("src/**/*.ts", "src/core/readme.md")).toBe(false);
  expect(ownsFile("src/**/*.ts", "src/core/links.ts")).toBe(true);
  expect(areasOverlap("./", "src/core")).toBe(true);
});

test("concurrent grants require one writer even with an exception, while a dependency orders the edits", () => {
  const { model, c, d } = fixture();
  c.data.scope.patches = [VISION];
  d.data.scope.patches = [{ ...VISION, stage: "architecture", path: "architecture/strategy.md" }];
  expect(errors(model)).toEqual([]);
  expect(waves(model)).toEqual([["C", "D"]]);

  d.data.scope.patches = [VISION];
  except(model, "TSK-009");
  expect(errors(model)).toMatchObject([{ id: "TSK-009", pointer: "/scope/patches", message: expect.stringContaining(VISION.path) }]);
  expect(waves(model)).toEqual([["C"], ["D"]]);

  d.data.depends_on = ["C"];
  expect(errors(model)).toEqual([]);
  expect(waves(model)).toEqual([["C"], ["D"]]);
});

test("different stage-owned fields still require one writer for constitution.yaml", () => {
  const { model, c, d } = fixture();
  c.data.scope.patches = [{ ...VISION, path: "constitution.yaml", field: "archetype" }];
  d.data.scope.patches = [{ ...VISION, stage: "tasks", path: "constitution.yaml", field: "concurrency", decision: "Correct the branch template." }];
  expect(errors(model)).toMatchObject([{ id: "TSK-009" }]);
  expect(waves(model)).toEqual([["C"], ["D"]]);
  const output = renderCriticalPath(model);
  expect(output).toContain("constitution.yaml#archetype");
  expect(output).toContain("constitution.yaml#concurrency");
});

test("a rejected grant blocks its epic and dependents even with an exception, leaving independent work available", () => {
  const { model, c, d } = fixture();
  except(model, "TSK-025");
  d.data.scope.patches = [{ ...VISION, approved_by: "epic_lead" }];
  expect(errors(model)).toMatchObject([{ id: "TSK-025", file: d.path }]);
  expect(waves(model)).toEqual([["C"]]);
  expect(renderCriticalPath(model)).toContain("TSK-025");
  c.data.depends_on = ["D"];
  expect(waves(model)).toEqual([]);
  expect(planActive(model).blocked.map(({ epic }) => epic.id)).toEqual(["C", "D"]);
});

test("an out-of-band writer conflicts with ordinary and out-of-band peers", () => {
  const { model, c, d } = fixture();
  outOfBand(d);
  c.data.scope.patches = [VISION];
  d.data.scope.patches = [VISION];
  expect(errors(model)).toMatchObject([{ id: "TSK-009" }]);
  expect(waves(model)).toEqual([["C"]]);
  expect(renderCriticalPath(model)).toMatch(/\| EPIC-D [^\n]+\| EPIC-C \|/);
  outOfBand(c);
  expect(renderCriticalPath(model)).toMatch(/\| EPIC-C [^\n]+\| EPIC-D \|/);
});

test("legacy diagnostics resolve safe alternate spellings and reject traversal", () => {
  const { model, c } = fixture();
  const path = "tech-spec/contracts/cli-fix.meta.yaml";
  c.data.closeout = { tickets_completed: [], tickets_deferred: [], points_completed: 0, spec_patches: [], settled: [] };
  for (const spelling of [path, "./.constitution/tech-spec/./contracts//cli-fix.meta.yaml"]) {
    c.data.closeout.spec_patches = [{ path: spelling, summary: "Clarify the contract." }];
    expect(errors(model).filter(({ id }) => id === "TSK-016")).toEqual([]);
  }
  c.data.closeout.spec_patches = [{ path: "tech-spec/../architecture/strategy.md", summary: "Unsafe path" }];
  expect(errors(model).some(({ id }) => id === "TSK-016")).toBe(true);
  model.rawArtifacts.push(".constitution/tech-spec/contracts/orders.md");
  for (const spelling of ["tech-spec/contracts/orders.md", "./.constitution/tech-spec/./contracts//orders.md"]) {
    c.data.scope.tech_spec_patchable = [spelling];
    expect(runChecks(model, { schemas: SCHEMAS }).some(({ id }) => id === "TSK-017")).toBe(true);
  }
});

test("active version 2 directories remain valid and preserve legacy-only exceptions", () => {
  const { model, c, d } = fixture();
  c.data.scope.tech_spec_patchable = [".constitution/tech-spec/contracts"];
  expect(errors(model)).toEqual([]);
  expect(waves(model)).toEqual([["C", "D"]]);

  d.data.scope.tech_spec_patchable = ["tech-spec/contracts/cli-fix.meta.yaml"];
  expect(errors(model)).toMatchObject([{ id: "TSK-009" }]);
  except(model, "TSK-009");
  expect(errors(model)).toEqual([]);
  expect(waves(model)).toEqual([["C"], ["D"]]);
});

test("an explicit grant colliding with a legacy directory or code ownership cannot use a legacy exception", () => {
  const { model, c, d } = fixture();
  except(model, "TSK-009");
  c.data.scope.tech_spec_patchable = [".constitution/tech-spec/contracts"];
  d.data.scope.tech_spec_patchable = ["tech-spec/contracts/check-report.meta.yaml"];
  d.data.scope.patches = [{ ...VISION, stage: "tech-spec", path: "tech-spec/contracts/cli-fix.meta.yaml" }];
  expect(errors(model)).toMatchObject([{ id: "TSK-009", file: d.path }]);
  expect(waves(model)).toEqual([["C"], ["D"]]);

  c.data.scope.paths.push(".constitution/product");
  d.data.scope.patches = [VISION];
  expect(errors(model)).toMatchObject([{ id: "TSK-009", file: d.path }]);
  expect(waves(model)).toEqual([["C"], ["D"]]);
});

test("reconciliation still checks peers being archived together, excluding previously completed work", () => {
  const { model, c, d } = fixture();
  c.active = false;
  d.active = false;
  d.data.scope.paths.push("tests/unit");
  const overlaps = (closing?: ReadonlySet<string>) => errors(model, closing).filter(({ id }) => id === "TSK-009");
  const closing = new Set(["C", "D"]);
  expect(overlaps(closing)).toEqual([]);
  c.data.scope.patches = [VISION];
  d.data.scope.patches = [VISION];
  expect(overlaps(closing)).toHaveLength(2);
  expect(overlaps(new Set(["D"]))).toEqual([]);
  expect(overlaps()).toEqual([]);
  d.active = true;
  expect(overlaps(new Set(["C"]))).toHaveLength(2);
});

function git(root: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
  return result.stdout.toString().trim();
}

function withTransfer(run: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), "constitution-handoff-"));
  try {
    cpSync(FIXTURE, root, { recursive: true });
    git(root, "init", "-q", "-b", "main", "--object-format=sha1");
    git(root, "add", ".");
    git(root, "commit", "-q", "-m", "Prepare the fixture");
    appendFileSync(join(root, VISION_FILE), "\nUse the name Fixture.\n");
    git(root, "commit", "-q", "-m", "FIX-C001 Apply the agreed name", "--", VISION_FILE);
    const revision = git(root, "rev-parse", "HEAD");
    const { c, d } = fixture(root);
    c.data.scope.patches = [VISION];
    closeout(c, { stage: VISION.stage, path: VISION.path, summary: VISION.decision, commit: revision });
    d.data.scope.patches = [{ ...VISION, decision: "Clarify the existing appendix.", handoff: { from: "C", revision } }];
    for (const doc of [c, d]) writeFileSync(join(root, doc.path), toBlockYaml(doc.data));
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("a verified transfer keeps only the successor as writer and accepts a correction preserving the first edit", () => withTransfer((root) => {
  const { model, d } = fixture(root);
  expect(validate(root).filter(({ severity }) => severity === "error")).toEqual([]);
  const report = renderCriticalPath(model);
  expect(report).toMatch(/\| 1 \| EPIC-C /);
  expect(report).toMatch(/\| 1 \| EPIC-D .*product\/vision\.md/);
  expect(report.split(VISION.path)).toHaveLength(2);

  appendFileSync(join(root, VISION_FILE), "\nThe appendix describes local preferences.\n");
  git(root, "commit", "-q", "-m", "FIX-D001 Clarify the appendix", "--", VISION_FILE);
  closeout(d, { stage: VISION.stage, path: VISION.path, summary: "Clarify the existing appendix.", commit: git(root, "rev-parse", "HEAD") });
  expect(errors(model)).toEqual([]);
  expect(waves(model)).toEqual([["C", "D"]]);
}));

test("a verified transfer leaves code ownership exclusive, including out-of-band work", () => withTransfer((root) => {
  const { model, d } = fixture(root);
  d.data.scope.paths.push("tests/unit");
  expect(errors(model)).toMatchObject([{ id: "TSK-009", message: expect.stringContaining("both own") }]);
  expect(waves(model)).toEqual([["C"], ["D"]]);
  except(model, "TSK-009");
  expect(errors(model)).toEqual([]);
  expect(waves(model)).toEqual([["C"], ["D"]]);

  outOfBand(d);
  expect(renderCriticalPath(model)).toMatch(/\| EPIC-D [^\n]+\| EPIC-C \|/);
  d.data.scope.paths = ["src/core/toc.ts"];
  expect(renderCriticalPath(model)).toMatch(/\| EPIC-D [^\n]+\| none \|/);
}));

test("a transfer does not permit overlapping normalized code areas in a wave or plan", () => withTransfer((root) => {
  const { model, c, d } = fixture(root);
  const role = { runtime: "codex", model: "fixture-model" };
  const triggers = ["blocker", "open_decision", "plan_drift", "spec_drift", "test_failure", "review_nonconvergence", "rebase_conflict", "budget_threshold", "stall"];
  const plan = {
    kind: "epic", epic: "EPIC-D", epic_file: d.path, planned_by: "wave_lead",
    invocation: { mode: "orchestrated", caller: "Wave", effective_authority: "Operator request", stop_boundary: "After closeout" },
    wave: 1, merge_position: 2, lanes_in_wave: 2, worktree: root, branch: "feat/fixture", base_branch: "main", planned_at_commit: "fixture",
    siblings: [{ epic: "EPIC-C", lead: "Lead C", branch: "feat/first", merge_position: 1 }], patches: d.data.scope.patches,
    models: { epic_lead: role, worker: role, spec_patch_worker: role, milestone_reviewer: role, fix_worker: role },
    review_panel: [{ ...role, mode: "full" }], pr_review: { fix_worker: role, review_escalate_at: 3, stop: "No findings" },
    autonomy: { policy: triggers.map((trigger) => ({ trigger, action: "amend_plan" })) },
    budget: { usage_ceiling_note: "Fixture", threshold_pct: 70, fallback_models: { worker: role } },
    liveness: { stall_after_minutes: 30, side_effects: ["commit"] }, verbatim_project_rules: [], open_decisions: [],
  };
  const planPath = join(root, "plan.md");
  writeFileSync(planPath, `---\n${toBlockYaml(plan)}\n---\n`);
  expect(checkPlan(root, planPath, SCHEMAS)).toEqual([]);
  for (const area of ["./src/core", "src/core/**", "src/existing/../core", "src/*/toc.ts", "src/core/toc.??"]) {
    c.data.scope.paths = [area];
    d.data.scope.paths = ["src/core/toc.ts"];
    for (const doc of [c, d]) writeFileSync(join(root, doc.path), toBlockYaml(doc.data));
    expect(errors(model).some(({ id }) => id === "TSK-009")).toBe(true);
    expect(waves(model)).toEqual([["C"], ["D"]]);
    expect(checkPlan(root, planPath, SCHEMAS).some(({ id }) => id === "PLAN-009")).toBe(true);
  }
  for (const area of ["src/**/generated/*.md", "src/**/*.md", "src/**/*.ts"]) {
    c.data.scope.paths = [area];
    d.data.scope.paths = ["src/core/render.ts"];
    for (const doc of [c, d]) writeFileSync(join(root, doc.path), toBlockYaml(doc.data));
    const conflict = area.endsWith(".ts");
    expect(errors(model).some(({ id }) => id === "TSK-009")).toBe(conflict);
    expect(waves(model)).toEqual(conflict ? [["C"], ["D"]] : [["C", "D"]]);
    expect(checkPlan(root, planPath, SCHEMAS).some(({ id }) => id === "PLAN-009")).toBe(conflict);
  }
  c.data.scope.paths = ["src/core/**"];
  d.data.scope.paths = ["src/other/toc.ts"];
  for (const doc of [c, d]) writeFileSync(join(root, doc.path), toBlockYaml(doc.data));
  expect(errors(model).filter(({ id }) => id === "TSK-009")).toEqual([]);
  expect(waves(model)).toEqual([["C", "D"]]);
  expect(checkPlan(root, planPath, SCHEMAS)).toEqual([]);
  d.data.scope.paths = ["src/core/toc.ts"];
  d.data.depends_on = ["C"];
  expect(errors(model).filter(({ id }) => id === "TSK-009")).toEqual([]);
  expect(waves(model)).toEqual([["C"], ["D"]]);
}));

test("a changed file makes a handoff stale and keeps its recipient out of the wave", () => withTransfer((root) => {
  appendFileSync(join(root, VISION_FILE), "\nA later edit changes this revision.\n");
  git(root, "commit", "-q", "-m", "Change vision before the handoff", "--", VISION_FILE);
  const { model, d } = fixture(root);
  expect(validate(root).filter(({ severity }) => severity === "error").map(({ id }) => id)).toEqual(["TSK-009", "TSK-025"]);
  const plan = planActive(model);
  expect(plan.waves.map((wave) => wave.map((epic) => epic.id))).toEqual([["C"]]);
  expect(plan.blocked.map(({ epic }) => epic.id)).toEqual(["D"]);
  outOfBand(d);
  expect(renderCriticalPath(model)).toMatch(/\| EPIC-D [^\n]+\| EPIC-C \|/);
}));
