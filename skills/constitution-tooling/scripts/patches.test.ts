import { expect, test } from "bun:test";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";
import { loadModel, type EpicDoc, type Model } from "./lib/model.ts";
import { patchCommitProblem, patchOwnership, type PatchGrant } from "./lib/patches.ts";
import { checkPlan } from "./lib/plan.ts";
import { reconcile } from "./lib/reconcile.ts";
import { planActive } from "./lib/render.ts";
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

test("legacy path spellings reserve and record the same Stage 3 file without weakening boundaries", () => fixture((m, c, d) => {
  c.data.scope.tech_spec_patchable = ["./.constitution/tech-spec/./contracts//"];
  d.data.scope.tech_spec_patchable = ["tech-spec/./contracts//cli-fix.meta.yaml"];
  d.data.closeout = { spec_patches: [{ path: "./.constitution/tech-spec/contracts/./cli-fix.meta.yaml", summary: "Clarify example", commit: "0000000" }] };
  const checked = patchOwnership(m);
  expect(checked.findings).toEqual([]);
  expect(checked.conflict(c, d)).toBeDefined();
  for (const path of ["/tech-spec/contracts/cli-fix.meta.yaml", "tech-spec/../tech-spec/contracts/cli-fix.meta.yaml", "tech-spec/./changelog.yaml", "./.constitution//tech-spec/./changelog.yaml"]) {
    d.data.scope.tech_spec_patchable = [path];
    d.data.closeout.spec_patches[0].path = path;
    expect(patchOwnership(m).findings.filter((f) => f.file === d.path)).toHaveLength(2);
  }
  d.data.scope.tech_spec_patchable = [SIDECAR];
  for (const path of [SIDECAR + "/", SIDECAR + "/."]) {
    d.data.closeout.spec_patches[0].path = path;
    expect(patchOwnership(m).findings).toContainEqual(expect.objectContaining({ pointer: "/closeout/spec_patches/0" }));
  }
  symlinkSync(join(m.cdir, "tech-spec/contracts"), join(m.cdir, "tech-spec/linked"));
  d.data.scope.tech_spec_patchable = ["tech-spec/./linked/cli-fix.meta.yaml"];
  d.data.closeout.spec_patches[0].path = "tech-spec/linked/./cli-fix.meta.yaml";
  expect(patchOwnership(m).findings.filter((f) => f.file === d.path).length).toBeGreaterThan(0);
  d.data.scope.tech_spec_patchable = ["tech-spec/./contracts/cli-fix.meta.yaml"];
  d.data.scope.patches = [{ ...TECH, path: "tech-spec/./contracts/cli-fix.meta.yaml" }];
  delete d.data.closeout;
  expect(patchOwnership(m).findings.some((f) => f.pointer === "/scope/patches/0")).toBe(true);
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
  c.data.closeout = { spec_patches: [{ path: "./.constitution/tech-spec/./contracts/cli-fix.meta.yaml", summary: "Removed pin", commit: change }] };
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

test("check-plan accepts harmless relative spelling only for the same active epic", () => fixture((m, _c, d) => {
  d.data.scope.patches = [];
  for (const path of ["./" + d.path, d.path.replace("/epics/", "/./epics//")]) {
    expect(check(m, d, { epic_file: path }).filter((finding) => finding.id === "PLAN-002")).toEqual([]);
  }
  for (const path of ["/" + d.path, d.path + "/", d.path + "/.", ".constitution/tasks/../tasks/epics/EPIC-D-toc.yaml", ".constitution/tasks/completed/EPIC-A-tooling.yaml"]) {
    expect(check(m, d, { epic_file: path })).toContainEqual(expect.objectContaining({ id: "PLAN-002" }));
  }
  check(m, d, { epic_file: "./" + d.path });
  const file = join(m.root, d.path);
  const copy = join(m.root, "epic-copy.yaml");
  cpSync(file, copy);
  rmSync(file);
  symlinkSync(copy, file);
  expect(checkPlan(m.root, join(m.root, "plan.md"), schemas)).toContainEqual(expect.objectContaining({ id: "PLAN-002" }));
}));

test("check-plan accepts an active epic under a symlinked constitution root", () => fixture((m, _c, d) => {
  d.data.scope.patches = [];
  const target = join(m.root, "constitution-data");
  renameSync(m.cdir, target);
  symlinkSync(target, m.cdir);
  expect(check(m, d, { epic_file: "./" + d.path }).filter((finding) => finding.id === "PLAN-002")).toEqual([]);
}));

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

function errors(m: Model) {
  return validate(m.root).filter((finding) => finding.severity === "error");
}

for (const restore of [true, false]) {
  test(restore ? "a neighboring rewrite cannot restore a deleted line" : "another correction can insert new text at a deletion", () => fixture((m, c, d) => {
    appendFileSync(join(m.cdir, VISION.path), "\nKeep this.\nObsolete.\nFollow-up.\n");
    initialize(m);
    const revision = correct(m, VISION.path, (s) => s.replace("Obsolete.\n", ""));
    c.data.scope.patches = [VISION];
    c.data.closeout = closeout(VISION, revision);
    d.data.scope.patches = [{ ...VISION, handoff: { from: "C", revision } }];
    const next = correct(m, VISION.path, (s) => s.replace("Follow-up.", restore
      ? "Obsolete.\nUpdated follow-up." : "Independent clarification.\nFollow-up."));
    d.data.closeout = closeout(VISION, next);
    const findings = check(m, d);
    if (restore) {
      expect(findings).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining("preserve") }));
      expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining("preserve") }));
    } else {
      expect(findings).toEqual([]);
      expect(errors(m)).toEqual([]);
    }
  }));
}

test("check-plan rejects concurrent patch claims even when a dependency orders them in the rendered plan", () => fixture((m, c, d) => {
  c.data.scope.patches = [VISION];
  d.data.scope.patches = [VISION];
  d.data.depends_on = ["C"];
  const findings = check(m, d);
  expect(errors(m)).toEqual([]);
  expect(planActive(m).waves.map((wave) => wave.map((epic) => epic.id))).toEqual([["C"], ["D"]]);
  expect(findings).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining(VISION.path) }));
  const path = join(m.root, "plan.md");
  const planD = readFileSync(path, "utf8");
  check(m, c, { merge_position: 1, siblings: [{ epic: "EPIC-D", lead: "Lead D", branch: "feat/second", merge_position: 2 }] });
  const planC = readFileSync(path, "utf8");
  writeFileSync(path, "<!-- plan: EPIC-C -->\n" + planC + "\n<!-- plan: EPIC-D -->\n" + planD);
  expect(checkPlan(m.root, path, schemas).some((f) => f.id === "PLAN-009")).toBe(true);
  expect(check(m, c, { merge_position: 1, lanes_in_wave: 1, siblings: [] })).toEqual([]);
}));

test("patch grants collide with another lane's code paths, including globs and the repository root", () => fixture((m, c, d) => {
  d.data.scope.patches = [VISION];
  for (const path of [".constitution/product/**", ".", ".constitution/."]) {
    c.data.scope.paths = [path];
    expect(check(m, d).some((f) => f.id === "PLAN-009")).toBe(true);
    expect(errors(m).some((f) => f.id === "TSK-009")).toBe(true);
    expect(planActive(m).waves).toHaveLength(2);
  }
}));

for (const extra of [true, false]) {
  test(extra ? "active closeout rejects a mixed patch commit" : "active closeout rejects overwritten patch content", () => fixture((m, _c, d) => {
    initialize(m);
    if (extra) appendFileSync(join(m.cdir, "product/actors.md"), "\nOutside the grant.\n");
    const revision = correct(m, VISION.path, (s) => s + "\nAuthorized edit.\n");
    d.data.scope.patches = [VISION];
    d.data.closeout = closeout(VISION, revision);
    if (!extra) correct(m, VISION.path, (s) => s.replace("Authorized edit.", "Unapproved change."));
    const message = expect.stringContaining(extra ? "actors.md" : "no longer contains");
    expect(check(m, d)).toContainEqual(expect.objectContaining({ id: "PLAN-009", message }));
    expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message }));
    expect(planActive(m).blocked.map((lane) => lane.epic.id)).toEqual(["D"]);
  }));
}

for (const mixed of [false, true]) {
  test(`legacy Stage 3 evidence cannot cover a Product edit ${mixed ? "alongside a correction" : "on its own"}`, () => fixture((m, _c, d) => {
    initialize(m);
    const path = "tech-spec/guidelines.md";
    if (mixed) appendFileSync(join(m.cdir, path), "\nClarify the layout.\n");
    const revision = correct(m, VISION.path, (s) => s + "\nUnapproved product correction.\n");
    d.data.scope.tech_spec_patchable = [path];
    d.data.closeout = { ...closeout(VISION, revision), patches: [], spec_patches: [{ path, summary: "Clarify the layout", commit: revision }] };
    delete d.data.closeout.patches;
    expect(check(m, d, { patches: [] })).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining(VISION.path) }));
    expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining(VISION.path) }));
    commit(m, "Record the legacy reference");
    const head = git(m, "rev-parse", "HEAD");
    expect(() => reconcile(m.root)).toThrow("TSK-025");
    expect(git(m, "rev-parse", "HEAD")).toBe(head);
    expect(git(m, "status", "--porcelain")).toBe("");
  }));
}

test("uncommitted work on the authorized handoff can pass the pre-commit checks", () => fixture((m, c, d) => {
  transfer(m, c, d);
  const file = join(m.cdir, VISION.path);
  appendFileSync(file, "\nIndependent example for the next writer.\n");
  expect(check(m, d)).toEqual([]);
  expect(errors(m)).toEqual([]);
  writeFileSync(file, readFileSync(file, "utf8").replace("First correction.", "Reversed in the worktree."));
  expect(check(m, d)).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining("preserve") }));
  expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining("preserve") }));
}));

test("the first correction remains protected through a chain of transfers", () => fixture((m, c, d) => {
  appendFileSync(join(m.cdir, VISION.path), "\nKeep this.\nObsolete.\nFollow-up.\n");
  initialize(m);
  const revision = correct(m, VISION.path, (s) => s.replace("Obsolete.\n", ""));
  c.data.scope.patches = [VISION];
  c.data.closeout = closeout(VISION, revision);
  d.data.scope.patches = [{ ...VISION, handoff: { from: "C", revision } }];
  const second = correct(m, VISION.path, (s) => s + "\nAnother correction.\n");
  d.data.closeout = closeout(VISION, second);
  const e = structuredClone(d);
  e.fileId = e.data.id = "E";
  e.path = e.path.replace("EPIC-D", "EPIC-E");
  e.data.scope.patches = [{ ...VISION, handoff: { from: "D", revision: second } }];
  e.data.closeout = closeout(VISION, correct(m, VISION.path, (s) => s.replace("Keep this.", "Updated opening.\nObsolete.")));
  m.epics.push(e);
  expect(patchOwnership(m).findings).toContainEqual(expect.objectContaining({ message: expect.stringContaining(`preserve the edit at ${revision}`) }));
}));

test("a closed correction must still be present in the worktree", () => fixture((m, _c, d) => {
  initialize(m);
  const revision = correct(m, VISION.path, (s) => s + "\nApproved wording.\n");
  d.data.scope.patches = [VISION];
  d.data.closeout = closeout(VISION, revision);
  expect(check(m, d)).toEqual([]);
  const file = join(m.cdir, VISION.path);
  writeFileSync(file, readFileSync(file, "utf8").replace("Approved wording.", "Unapproved wording."));
  expect(check(m, d)).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining("worktree") }));
  expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining("worktree") }));
}));

test("a planning patch survives routine status and closeout edits but not an unapproved title change", () => fixture((m, _c, d) => {
  const path = d.path.replace(/^\.constitution\//, "");
  const grant: PatchGrant = { ...VISION, stage: "tasks", path };
  d.data.scope.patches = [grant];
  writeFileSync(join(m.root, d.path), toBlockYaml(d.data));
  initialize(m);
  const revision = correct(m, path, (s) => s.replace("Table of contents", "Document contents"));
  d.data.name = "Document contents";
  d.data.tickets[0].status = "in_progress";
  d.data.closeout = closeout(grant, revision);
  expect(check(m, d)).toEqual([]);
  expect(errors(m)).toEqual([]);
  commit(m, "Record delivery progress");
  d.data.name = "Another title";
  expect(check(m, d)).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining("worktree") }));
}));

test("a valid handoff cannot override dependency order or an inconsistent bundle", () => fixture((m, c, d) => {
  transfer(m, c, d);
  const path = join(m.root, "plan.md");
  const sibling = { epic: "EPIC-D", lead: "Lead D", branch: "feat/second", merge_position: 2 };
  expect(check(m, c, { merge_position: 1, siblings: [sibling] })).toEqual([]);
  const first = readFileSync(path, "utf8");
  expect(check(m, d)).toEqual([]);
  const second = readFileSync(path, "utf8");
  const bundle = "<!-- plan: EPIC-C -->\n" + first + "\n<!-- plan: EPIC-D -->\n" + second;
  writeFileSync(path, bundle);
  expect(checkPlan(m.root, path, schemas)).toEqual([]);
  writeFileSync(path, bundle.replace("wave: 1", "wave: 2"));
  expect(checkPlan(m.root, path, schemas).some((f) => f.message.includes("same wave number"))).toBe(true);
  d.data.depends_on = ["C"];
  expect(check(m, d)).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining("rendered plan") }));
}), 30000);

test("a legacy abbreviation and an explicit grant can document two approved files in one commit", () => fixture((m, _c, d) => {
  initialize(m);
  const path = "tech-spec/guidelines.md";
  appendFileSync(join(m.cdir, path), "\nApproved technical clarification.\n");
  const revision = correct(m, VISION.path, (s) => s + "\nApproved name.\n");
  d.data.scope.patches = [VISION];
  d.data.scope.tech_spec_patchable = ["./.constitution/tech-spec/./guidelines.md"];
  d.data.closeout = { ...closeout(VISION, revision), spec_patches: [{ path: "tech-spec/./guidelines.md", summary: "Technical clarification", commit: revision.slice(0, 12) }] };
  expect(check(m, d)).toEqual([]);
  expect(errors(m)).toEqual([]);
}));

for (const restore of [true, false]) {
  test(`a replacement hunk ${restore ? "protects its deleted lines" : "permits unrelated adjacent text"}`, () => fixture((m, c, d) => {
    appendFileSync(join(m.cdir, VISION.path), "\nKeep this.\nObsolete.\nFollow-up.\n");
    initialize(m);
    const revision = correct(m, VISION.path, (s) => s.replace("Obsolete.\nFollow-up.", "Edited follow-up."));
    c.data.scope.patches = [VISION];
    c.data.closeout = closeout(VISION, revision);
    d.data.scope.patches = [{ ...VISION, handoff: { from: "C", revision } }];
    const text = restore ? "Obsolete." : "A new clarification.";
    d.data.closeout = closeout(VISION, correct(m, VISION.path, (s) => s.replace("Edited follow-up.", text + "\nEdited follow-up.")));
    const findings = check(m, d);
    if (restore) {
      expect(findings).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining("preserve") }));
      expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining("preserve") }));
    } else {
      expect(findings).toEqual([]);
      expect(errors(m)).toEqual([]);
    }
  }));
}

for (const kind of ["legacy merge", "legacy subject", "explicit subject"] as const) {
  for (const extra of [true, false]) {
    test(`${kind} ${extra ? "rejects a different stage's edit" : "accepts the approved correction"}`, () => fixture((m, _c, d) => {
      initialize(m);
      const path = kind === "explicit subject" ? VISION.path : "tech-spec/guidelines.md";
      const unrelated = kind === "explicit subject" ? "architecture/strategy.md" : VISION.path;
      const subject = "Clarify the example";
      const file = join(m.cdir, path);
      const approved = readFileSync(file, "utf8") + "\nApproved correction.\n";
      git(m, "checkout", "-qb", "feat/fixture");
      if (kind === "legacy merge" && extra) appendFileSync(join(m.cdir, unrelated), "\nUnexpected change.\n");
      else writeFileSync(file, approved);
      const original = commit(m, subject);
      git(m, "checkout", "-q", "main");
      let revision = original;
      if (kind === "legacy merge") {
        git(m, "merge", "--no-ff", "-m", "Integrate the lane", "feat/fixture");
        revision = git(m, "rev-parse", "HEAD");
      } else {
        // Change the base so even the valid counterpart needs the subject fallback.
        correct(m, path, (s) => s + "\nInterim wording.\n");
        if (kind === "explicit subject" || !extra) writeFileSync(file, approved);
        if (extra) appendFileSync(join(m.cdir, unrelated), "\nUnexpected change.\n");
        commit(m, subject);
      }
      if (kind === "explicit subject") {
        d.data.scope.patches = [VISION];
        d.data.closeout = closeout(VISION, revision);
      } else {
        d.data.scope.tech_spec_patchable = [path];
        d.data.closeout = { ...closeout(VISION, revision), spec_patches: [{ path, summary: subject, commit: revision }] };
        delete d.data.closeout.patches;
      }
      const findings = check(m, d, { patches: d.data.scope.patches ?? [] });
      const head = commit(m, "Record the closeout");
      if (extra) {
        expect(findings).toContainEqual(expect.objectContaining({ id: "PLAN-009", message: expect.stringContaining(unrelated) }));
        expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining(unrelated) }));
        expect(() => reconcile(m.root)).toThrow("TSK-025");
        expect(git(m, "rev-parse", "HEAD")).toBe(head);
        expect(git(m, "status", "--porcelain")).toBe("");
      } else {
        expect(findings).toEqual([]);
        expect(errors(m)).toEqual([]);
        const result = reconcile(m.root);
        expect(result.versions).toHaveProperty(kind === "explicit subject" ? "product" : "tech-spec");
        if (kind !== "legacy merge") expect(result.commitMappings[0]?.method).toBe("subject");
      }
    }), 30000);
  }
}

for (const authorized of [true, false]) {
  test(`a legacy squash ${authorized ? "can carry another approved patch with its original subject" : "cannot conceal an unapproved Product edit"}`, () => fixture((m, _c, d) => {
    initialize(m);
    git(m, "checkout", "-qb", "feat/fixture");
    const path = "tech-spec/guidelines.md";
    const legacy = correct(m, path, (s) => s + "\nClarification.\n");
    const product = correct(m, VISION.path, (s) => s + "\nProduct change.\n");
    d.data.scope.tech_spec_patchable = [path];
    if (authorized) d.data.scope.patches = [VISION];
    d.data.closeout = { ...closeout(VISION, product), spec_patches: [{ path, summary: "Technical clarification", commit: legacy }] };
    if (!authorized) delete d.data.closeout.patches;
    writeFileSync(join(m.root, d.path), toBlockYaml(d.data));
    writeFileSync(join(m.root, "src/core/toc.ts"), "export const toc = [];\n");
    commit(m, "Record the closeout");
    git(m, "checkout", "-q", "main");
    git(m, "merge", "--squash", "-q", "feat/fixture");
    commit(m, authorized ? "Correct " + VISION.path : "Complete the epic");
    if (authorized) {
      expect(errors(m)).toEqual([]);
      expect(reconcile(m.root).versions).toMatchObject({ product: "v0.1.1", "tech-spec": "v0.0.3" });
    } else {
      expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining(VISION.path) }));
      expect(() => reconcile(m.root)).toThrow("TSK-025");
    }
  }), 30000);
}

for (const approved of [false, true]) {
  test(`a Product squash ${approved ? "accepts a recorded" : "rejects an unapproved"} technical correction`, () => fixture((m, _c, d) => {
    initialize(m);
    git(m, "checkout", "-qb", "feat/fixture");
    const technical: PatchGrant = { ...VISION, stage: "tech-spec", path: "tech-spec/guidelines.md", decision: "Clarify the build steps" };
    const product = correct(m, VISION.path, (s) => s + "\nApproved Product update.\n");
    const revision = correct(m, technical.path, (s) => s + "\nAdditional technical update.\n");
    d.data.scope.patches = approved ? [VISION, technical] : [VISION];
    d.data.closeout = closeout(VISION, product);
    if (approved) d.data.closeout.patches.push(...closeout(technical, revision).patches);
    writeFileSync(join(m.root, d.path), toBlockYaml(d.data));
    commit(m, "Record the closeout");
    git(m, "checkout", "-q", "main");
    git(m, "merge", "--squash", "-q", "feat/fixture");
    const head = commit(m, "Complete the epic");
    if (approved) {
      expect(errors(m)).toEqual([]);
      expect(reconcile(m.root).versions).toMatchObject({ product: "v0.1.1", "tech-spec": "v0.0.3" });
    } else {
      expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining(technical.path) }));
      expect(() => reconcile(m.root)).toThrow("TSK-025");
      expect(git(m, "rev-parse", "HEAD")).toBe(head);
      expect(git(m, "status", "--porcelain")).toBe("");
    }
  }), 30000);
}

test("a legacy guidelines correction cannot include another epic's technical sidecar", () => fixture((m, _c, d) => {
  initialize(m);
  const path = "tech-spec/guidelines.md";
  appendFileSync(join(m.cdir, SIDECAR), "\npinned: true\n");
  const revision = correct(m, path, (s) => s + "\nApproved clarification.\n");
  d.data.scope.tech_spec_patchable = [path];
  d.data.closeout = { ...closeout(VISION, revision), spec_patches: [{ path, summary: "Clarify guidance", commit: revision }] };
  delete d.data.closeout.patches;
  writeFileSync(join(m.root, d.path), toBlockYaml(d.data));
  const head = commit(m, "Record the legacy closeout");
  expect(errors(m)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining(SIDECAR) }));
  expect(() => reconcile(m.root)).toThrow("TSK-025");
  expect(git(m, "rev-parse", "HEAD")).toBe(head);
  expect(git(m, "status", "--porcelain")).toBe("");
}));
