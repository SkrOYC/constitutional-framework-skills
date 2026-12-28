import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadModel, type EpicDoc, type Model } from "./lib/model.ts";
import { patchCommitProblem, patchOwnership, type PatchGrant } from "./lib/patches.ts";
import { checkPlan } from "./lib/plan.ts";
import { SchemaSet } from "./lib/schema.ts";
import { toBlockYaml } from "./lib/yaml.ts";

const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const schemas = new SchemaSet(resolve(import.meta.dir, "../assets/schemas"));
const VISION: PatchGrant = { stage: "product", path: "product/vision.md", approved_by: "wave_lead", decision: "Ruling 4 corrects the feature name" };
const SIDECAR = "tech-spec/contracts/cli-fix.meta.yaml";
const TECH: PatchGrant = { stage: "tech-spec", path: SIDECAR, approved_by: "epic_lead", decision: "Correct the sidecar comment" };
const TASKS: PatchGrant = { stage: "tasks", path: "constitution.yaml", field: "concurrency", approved_by: "wave_lead", decision: "Operator confirmed squash merges" };

function document(model: Model, id: string): EpicDoc {
  const doc = model.epics.find((e) => e.fileId === id);
  if (!doc) throw new Error(`Missing fixture epic ${id}`);
  return doc;
}

function fixture(run: (m: Model, c: EpicDoc, d: EpicDoc) => void): void {
  const root = mkdtempSync(join(tmpdir(), "constitution-patches-"));
  try {
    cpSync(FIXTURE, root, { recursive: true });
    const m = loadModel(root);
    run(m, document(m, "C"), document(m, "D"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function git(m: Model, ...args: string[]): string {
  const result = Bun.spawnSync(["git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test",
    "-c", "commit.gpgSign=false", "-c", "core.hooksPath=/dev/null", ...args], { cwd: m.root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
  return result.stdout.toString().trim();
}

function commit(m: Model, message: string): string {
  git(m, "add", ".");
  git(m, "commit", "-q", "-m", message);
  return git(m, "rev-parse", "HEAD");
}

function initialize(m: Model): string {
  git(m, "init", "-q", "-b", "main");
  return commit(m, "Baseline");
}

function correct(m: Model, path: string, edit: (text: string) => string): string {
  const file = join(m.cdir, path);
  writeFileSync(file, edit(readFileSync(file, "utf8")));
  return commit(m, "Correct " + path);
}

function closeout({ stage, path, field }: PatchGrant, commit: string) {
  return { tickets_completed: [], tickets_deferred: [], points_completed: 0, spec_patches: [],
    patches: [{ stage, path, ...(field ? { field } : {}), summary: "Approved correction", commit }],
    changelog_entries: [], candidate_terms: [], routed_upstream: [], follow_ups: [], settled: [] };
}

function transfer(m: Model, c: EpicDoc, d: EpicDoc): string {
  initialize(m);
  const revision = correct(m, VISION.path, (text) => text + "\nFirst correction.\n");
  c.data.scope.patches = [VISION];
  c.data.closeout = closeout(VISION, revision);
  d.data.scope.patches = [{ ...VISION, decision: "Ruling 5 clarifies the example", handoff: { from: "C", revision } }];
  return revision;
}

test("v2 legacy Stage 3 reservations retain prefix overlap, including directories, while closeouts name exact files", () => fixture((m, c, d) => {
  for (const doc of m.epics) expect(schemas.validate("epic.schema.json", doc.data)).toEqual([]);
  c.data.scope.tech_spec_patchable = [".constitution/tech-spec/contracts/"];
  d.data.scope.tech_spec_patchable = [SIDECAR];
  const checked = patchOwnership(m);
  expect(checked.findings).toEqual([]);
  expect(checked.conflict(c, d)).toBeDefined();
  c.data.closeout = { spec_patches: [{ path: "tech-spec/contracts", summary: "Update all contracts", commit: "0000000" }] };
  expect(patchOwnership(m).findings).toContainEqual(expect.objectContaining({ id: "TSK-025" }));
  d.data.closeout = { spec_patches: [{ path: ".constitution/" + SIDECAR, summary: "Clarify example", commit: "0000000" }] };
  expect(patchOwnership(m).findings.some((finding) => finding.file === d.path)).toBe(false);
}));

test("legacy fields never authorize Product edits, including a newly closing epic, and old archives stay historical", () => fixture((m, c) => {
  for (const path of [VISION.path, ".constitution/product/vision.md", "tech-spec/../product/vision.md", "tech-spec/changelog.yaml"]) {
    c.data.scope.tech_spec_patchable = [path];
    c.data.closeout = { spec_patches: [{ path, summary: "Invalid", commit: "0000000" }] };
    expect(patchOwnership(m).findings.map((f) => f.pointer)).toEqual(["/scope/tech_spec_patchable/0", "/closeout/spec_patches/0"]);
  }
  c.active = false;
  expect(patchOwnership(m).findings).toEqual([]);
  expect(patchOwnership(m, new Set(["C"])).findings).toHaveLength(2);
}));

test("explicit grants belong to the stage, exact file and approved writer", () => fixture((m, c) => {
  c.data.scope.patches = [VISION, TECH, TASKS, { ...VISION, stage: "architecture", path: "architecture/boundaries.yaml" }];
  expect(patchOwnership(m).findings).toEqual([]);
  expect(schemas.validate("epic.schema.json", c.data)).toEqual([]);
  for (const invalid of [
    { ...VISION, approved_by: "epic_lead" }, { ...TECH, path: "tech-spec/stack.yaml" }, { ...VISION, approved_by: "worker" },
    { ...VISION, decision: " " }, { ...VISION, stage: "architecture" }, { ...VISION, path: ".constitution/product/vision.md" },
    { ...VISION, path: "product/../architecture/boundaries.yaml" }, { ...VISION, path: "product/*" }, { ...VISION, field: "archetype" },
    { ...TASKS, field: "archetype" }, { ...TASKS, field: "exceptions" }, { ...TASKS, field: undefined },
    { ...VISION, stage: "tasks", path: "tasks/critical-path.md" }, { ...VISION, stage: "tasks", path: "tasks/epics/EPIC-D-toc.yaml" },
    { ...VISION, stage: "tasks", path: "tasks/completed/EPIC-B-foundation.yaml" }, { ...VISION, path: "product/changelog.yaml" },
  ]) {
    c.data.scope.patches = [invalid];
    expect(patchOwnership(m).findings.length).toBeGreaterThan(0);
  }
  c.data.scope.patches = [VISION, { decision: VISION.decision, path: VISION.path, stage: VISION.stage, approved_by: VISION.approved_by }];
  expect(patchOwnership(m).findings[0]?.message).toContain("one grant");
  c.data.scope.patches = [VISION];
  rmSync(join(m.cdir, VISION.path));
  symlinkSync("../architecture/boundaries.yaml", join(m.cdir, VISION.path));
  expect(patchOwnership(m).findings[0]?.message).toContain("without symlinks");
}));

test("closed corrections require exact approval and an actual edit in the recorded commit", () => fixture((m, c) => {
  const base = initialize(m);
  const revision = correct(m, VISION.path, (text) => text + "\nCorrect name.\n");
  c.data.closeout = closeout(VISION, revision);
  expect(patchOwnership(m).findings[0]?.message).toContain("no matching");
  c.data.scope.patches = [VISION];
  expect(patchOwnership(m).findings).toEqual([]);
  expect(schemas.validate("epic.schema.json", c.data)).toEqual([]);
  c.data.closeout.patches = [];
  expect(patchOwnership(m).findings[0]?.message).toContain("withdraw");
  c.data.closeout = closeout(VISION, base.slice(0, 7));
  expect(schemas.validate("epic.schema.json", c.data)[0]?.pointer).toBe("/closeout/patches/0/commit");
  c.data.closeout = closeout(VISION, correct(m, "product/actors.md", (text) => text + "\nCorrection.\n"));
  expect(patchOwnership(m).findings[0]?.message).toContain("does not change");
}));

test("git content verifies that a shared-file patch changes only its assigned field", () => fixture((m, c, d) => {
  initialize(m);
  c.data.scope.patches = [TASKS];
  d.data.scope.patches = [{ ...VISION, path: "constitution.yaml", field: "archetype" }];
  const first = correct(m, TASKS.path, (s) => s.replace("merge: rebase", "merge: squash"));
  c.data.closeout = closeout(TASKS, first);
  expect(patchOwnership(m).findings).toEqual([]);
  expect(patchOwnership(m).conflict(c, d)?.path).toBe(TASKS.path);
  const both = correct(m, TASKS.path, (s) => s.replace("merge: squash", "merge: rebase").replace("confidence: high", "confidence: medium"));
  const patch = { stage: TASKS.stage, field: TASKS.field, path: TASKS.path, summary: "Updated concurrency", commit: both };
  expect(patchCommitProblem(m.root, patch)).toContain("must change only");
}));

test("removing a sidecar pin in the correction still requires escalation for both new and legacy patches", () => fixture((m, c) => {
  const file = join(m.cdir, SIDECAR);
  const original = readFileSync(file, "utf8");
  writeFileSync(file, original + "pinned: true\n");
  initialize(m);
  c.data.scope.patches = [TECH];
  expect(patchOwnership(m).findings[0]?.message).toContain("unpinned");
  const change = correct(m, SIDECAR, () => original);
  c.data.closeout = closeout(TECH, change);
  expect(patchOwnership(m).findings[0]?.message).toContain("pinned");
  c.data.scope.patches = [{ ...TECH, approved_by: "wave_lead" }];
  expect(patchOwnership(m).findings).toEqual([]);
  delete c.data.scope.patches;
  c.data.closeout = { spec_patches: [{ path: SIDECAR, summary: "Removed pin", commit: change }] };
  expect(patchOwnership(m).findings[0]?.message).toContain("pinned");
}));

test("a transferred file has one writer and the successor preserves the approved edit", () => fixture((m, c, d) => {
  transfer(m, c, d);
  const approved = patchOwnership(m);
  expect(approved.findings).toEqual([]);
  expect(approved.conflict(c, d)).toBeUndefined();
  expect(approved.paths(c)).not.toContain(VISION.path);
  expect(approved.paths(d)).toContain(VISION.path);
  d.data.closeout = closeout(VISION, correct(m, VISION.path, (text) => text + "\nSecond correction.\n"));
  expect(patchOwnership(m).findings).toEqual([]);
  c.active = d.active = false;
  expect(patchOwnership(m, new Set(["C", "D"])).findings).toEqual([]);
}));

test("a second correction that undoes the first leaves the transfer blocked", () => fixture((m, c, d) => {
  transfer(m, c, d);
  d.data.closeout = closeout(VISION, correct(m, VISION.path, (text) => text.replace("First correction.", "Only the second correction.")));
  const checked = patchOwnership(m);
  expect(checked.findings[0]?.message).toContain("preserve");
  expect(checked.conflict(c, d)?.path).toBe(VISION.path);
}));

test("an intervening edit invalidates the pinned file state even when the predecessor is an ancestor", () => fixture((m, c, d) => {
  const revision = transfer(m, c, d);
  correct(m, VISION.path, (text) => text + "\nIntervening change.\n");
  expect(patchOwnership(m).findings[0]?.message).toContain("stale");
  const next = correct(m, VISION.path, (text) => text + "\nSecond correction.\n");
  d.data.closeout = closeout(VISION, next);
  expect(patchOwnership(m).findings[0]?.message).toContain("stale");
  d.data.scope.patches[0].handoff.revision = next;
  expect(patchOwnership(m).findings[0]?.message).toContain("previous writer");
  d.data.scope.patches[0].handoff = { from: "D", revision };
  expect(patchOwnership(m).findings[0]?.message).toContain("distinct");
}));

for (const revert of [true, false]) {
  test(`transfers ${revert ? "reject reverting a priority swap" : "allow an independent priority change"} across CAP records`, () => fixture((m, c, d) => {
    const grant = { ...VISION, path: "product/capabilities.yaml" };
    const before = readFileSync(join(m.cdir, grant.path), "utf8");
    const second = (text: string) => text.replace("group: Rendering\n    priority: P0\n    statement: If", "group: Rendering\n    priority: P1\n    statement: If");
    initialize(m);
    const revision = correct(m, grant.path, (text) => (revert ? second(text) : text).replace("priority: P1\n    statement: When", "priority: P0\n    statement: When"));
    c.data.scope.patches = [grant];
    c.data.closeout = closeout(grant, revision);
    d.data.scope.patches = [{ ...grant, handoff: { from: "C", revision } }];
    d.data.closeout = closeout(grant, correct(m, grant.path, (text) => revert ? before : second(text)));
    const checked = patchOwnership(m);
    if (revert) expect(checked.findings[0]?.message).toContain("preserve");
    else expect(checked.findings).toEqual([]);
  }));
}

const ROLE = { runtime: "codex", model: "fixture-model" };
const INVOCATION = { mode: "orchestrated", caller: "Wave", effective_authority: "Operator request", stop_boundary: "After closeout" };
const TRIGGERS = ["blocker", "open_decision", "plan_drift", "spec_drift", "test_failure", "review_nonconvergence", "rebase_conflict", "budget_threshold", "stall"];

function check(m: Model, doc: EpicDoc, overrides: Record<string, unknown> = {}) {
  for (const epic of m.epics.filter((entry) => entry.active)) writeFileSync(join(m.root, epic.path), toBlockYaml(epic.data) + "\n");
  const plan = {
    kind: "epic", epic: "EPIC-" + doc.fileId, epic_file: doc.path, planned_by: "wave_lead", invocation: INVOCATION,
    wave: 1, merge_position: 2, lanes_in_wave: 2, worktree: m.root, branch: "feat/fixture", base_branch: "main", planned_at_commit: "fixture",
    siblings: [{ epic: "EPIC-C", lead: "Lead C", branch: "feat/first", merge_position: 1 }], patches: doc.data.scope.patches,
    models: { epic_lead: ROLE, worker: ROLE, spec_patch_worker: ROLE, milestone_reviewer: ROLE, fix_worker: ROLE },
    review_panel: [{ ...ROLE, mode: "full" }], pr_review: { fix_worker: ROLE, review_escalate_at: 3, stop: "No findings" },
    autonomy: { policy: TRIGGERS.map((trigger) => ({ trigger, action: "amend_plan" })) },
    budget: { usage_ceiling_note: "Fixture", threshold_pct: 70, fallback_models: { worker: ROLE } },
    liveness: { stall_after_minutes: 30, side_effects: ["commit"] }, verbatim_project_rules: [], open_decisions: [], ...overrides,
  };
  const path = join(m.root, "plan.md");
  writeFileSync(path, `---\n${toBlockYaml(plan)}\n---\n`);
  return checkPlan(m.root, path, schemas);
}

test("check-plan binds grants to the actual active epic, approving lead and invocation", () => fixture((m, c, d) => {
  d.data.scope.patches = [VISION];
  expect(check(m, d)).toEqual([]);
  for (const kind of ["fast_lane", "no_constitution"]) {
    expect(check(m, d, { kind, epic_file: "none", epic: "ISSUE-42" }).map((f) => f.id)).toEqual(["PLAN-009"]);
  }
  expect(check(m, d, { patches: [] })[0]?.id).toBe("PLAN-009");
  expect(check(m, d, { patches: [{ ...VISION, decision: "Add a new feature" }] })[0]?.id).toBe("PLAN-009");
  writeFileSync(join(m.root, "copy.yaml"), toBlockYaml(d.data));
  expect(check(m, d, { epic_file: "copy.yaml" })[0]?.id).toBe("PLAN-002");
  const standalone = { invocation: { ...INVOCATION, mode: "standalone" }, planned_by: "self", wave: 0, merge_position: 1, lanes_in_wave: 1, siblings: [] };
  expect(check(m, d, standalone)[0]?.id).toBe("PLAN-009");
  d.data.scope.patches = [{ ...VISION, approved_by: "standalone_lead" }];
  expect(check(m, d, standalone)).toEqual([]);
  expect(check(m, d)[0]?.id).toBe("PLAN-009");
  c.data.scope.patches = [{ ...VISION, approved_by: "epic_lead" }];
  expect(check(m, c, standalone)[0]?.id).toBe("PLAN-009");
}));

test("check-plan requires a positive wave and a unique earlier sibling for every transfer", () => fixture((m, c, d) => {
  transfer(m, c, d);
  expect(check(m, d)).toEqual([]);
  for (const change of [{ wave: 0 }, { lanes_in_wave: 1 }, { merge_position: 1 }, { merge_position: 100 }, { siblings: [] }]) {
    expect(check(m, d, change).some((finding) => finding.id === "PLAN-009")).toBe(true);
  }
  const earlier = { epic: "EPIC-C", lead: "Lead C", branch: "feat/first", merge_position: 2 };
  expect(check(m, d, { merge_position: 1, siblings: [earlier] })[0]?.message).toContain("merge first");
}));
