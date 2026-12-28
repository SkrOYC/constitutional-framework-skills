import { expect, test } from "bun:test";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";
import { derive } from "./lib/derive.ts";
import { loadModel, type StageId } from "./lib/model.ts";
import type { CloseoutPatch, PatchGrant } from "./lib/patches.ts";
import { reconcile } from "./lib/reconcile.ts";
import { planActive } from "./lib/render.ts";
import { loadYamlFile, toBlockYaml } from "./lib/yaml.ts";

const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const DATE = "2026-09-03";
const VISION = "product/vision.md";
const GUIDELINES = "tech-spec/guidelines.md";
const CONFIG = "constitution.yaml";

function git(root: string, ...args: string[]): string {
  const result = Bun.spawnSync(["git", "--no-optional-locks", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(`Fixture git ${args.join(" ")}: ${result.stderr.toString()}`);
  return result.stdout.toString().trim();
}

function commit(root: string, message: string): string {
  git(root, "add", ".");
  git(root, "commit", "-qm", message);
  return git(root, "rev-parse", "HEAD");
}

function pathIn(root: string, file: string): string {
  return join(root, ".constitution", file);
}

function read(root: string, file: string): string {
  return readFileSync(pathIn(root, file), "utf8");
}

function replace(root: string, file: string, before: string, after: string): void {
  const original = read(root, file);
  if (!original.includes(before)) throw new Error(`Fixture lacks ${before} in ${file}`);
  writeFileSync(pathIn(root, file), original.replace(before, after));
}

function snapshot(root: string) {
  return {
    history: git(root, "log", "--format=%H"),
    index: readFileSync(join(root, ".git/index")),
    files: git(root, "ls-files").split("\n").map((file) => [file, readFileSync(join(root, file))]),
    status: git(root, "status", "--porcelain", "--untracked-files=all"),
  };
}

function fixture(run: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), "constitution-reconcile-patches-"));
  try {
    cpSync(FIXTURE, root, { recursive: true });
    git(root, "init", "-q", "-b", "main");
    git(root, "config", "user.name", "Fixture");
    git(root, "config", "user.email", "fixture@example.test");
    git(root, "config", "commit.gpgsign", "false");
    git(root, "config", "core.hooksPath", "/dev/null");
    const second = read(root, "tasks/epics/EPIC-D-toc.yaml")
      .replace("id: D", "id: E").replaceAll("FIX-D", "FIX-E").replace("src/core/toc.ts", "src/core/index.ts");
    writeFileSync(pathIn(root, "tasks/epics/EPIC-E-toc.yaml"), second);
    commit(root, "Plan independent epics D and E");
    run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function grant(stage: StageId, path: string, options: Partial<PatchGrant> = {}): PatchGrant {
  return { stage, path, approved_by: "wave_lead", decision: `Approved wording correction in ${path}`, ...options };
}

function patch({ stage, path, field }: PatchGrant, commit: string): CloseoutPatch {
  return { stage, path, ...(field ? { field } : {}), summary: "Correct the description", commit };
}

interface CloseoutOptions {
  legacy?: { path: string; summary: string; commit: string }[];
  techChanges?: string[];
  referrals?: boolean;
  partial?: boolean;
}

function close(root: string, id: "D" | "E", grants: PatchGrant[], patches: CloseoutPatch[], opts: CloseoutOptions = {}): void {
  const path = pathIn(root, `tasks/epics/EPIC-${id}-toc.yaml`);
  const epic = loadYamlFile(path);
  if (!epic || typeof epic !== "object" || !("scope" in epic) || !epic.scope || typeof epic.scope !== "object") {
    throw new Error("Expected a fixture epic with a scope");
  }
  const legacy = opts.legacy ?? [];
  const scope = {
    ...epic.scope,
    tech_spec_patchable: legacy.map((entry) => entry.path),
    ...(grants.length ? { patches: grants } : {}),
  };
  const closeout = {
    tickets_completed: opts.partial ? [] : [`FIX-${id}001`], tickets_deferred: [], points_completed: opts.partial ? 0 : 3,
    spec_patches: legacy, ...(patches.length ? { patches } : {}),
    changelog_entries: opts.referrals ? [{ directory: "architecture", type: "changed", text: "Review module boundaries" }]
      : (opts.techChanges ?? []).map((text) => ({ directory: "tech-spec", type: "changed", text })),
    routed_upstream: opts.referrals ? [{ stage: "product", item: "Consider a new audience" }] : [],
    candidate_terms: [], follow_ups: [], settled: [],
  };
  const text = toBlockYaml({ ...epic, scope, closeout });
  writeFileSync(path, (opts.partial ? text : text.replace(/status: (planned|in_progress)/, "status: done")) + "\n");
  commit(root, `Close EPIC-${id}`);
}

function drift(root: string): void {
  replace(root, GUIDELINES, "path: src/core,", "path: src/core, exists: false,");
  replace(root, GUIDELINES, "live_verification:", "  - { path: future, purpose: Planned library }\nlive_verification:");
}

test("one wave versions each affected stage once, folds layout drift into Stage 3 and keeps referrals separate", () => fixture((root) => {
  const grants = [
    grant("tasks", CONFIG, { field: "concurrency" }),
    grant("tech-spec", GUIDELINES),
    grant("architecture", "architecture/strategy.md"),
    grant("product", VISION),
    grant("product", "product/actors.md"),
  ];
  const history = new Map(grants.map(({ stage }) => [stage, read(root, `${stage}/changelog.yaml`)]));
  replace(root, CONFIG, "merge: rebase", "merge: squash");
  drift(root);
  for (const { path } of grants) {
    if (path !== CONFIG) appendFileSync(pathIn(root, path), "\nClarified terminology.\n");
  }
  const original = commit(root, "Apply the approved corrections");
  close(root, "D", grants, grants.map((entry) => patch(entry, original)), { referrals: true });
  expect(derive(root).findings.filter((item) => item.id === "DRV-002")).toHaveLength(2);
  const result = reconcile(root, { date: DATE });
  const versions = { product: "v0.1.1", architecture: "v0.0.3", "tech-spec": "v0.0.3", tasks: "v0.0.3" };
  expect(result.versions).toEqual(versions);
  expect(result.routed).toEqual([
    { stage: "architecture", item: "Review module boundaries", from: "D" },
    { stage: "product", item: "Consider a new audience", from: "D" },
  ]);
  const model = loadModel(root);
  const upstream: Partial<Record<StageId, string>> = {};
  for (const stage of ["product", "architecture", "tech-spec", "tasks"] as const) {
    const log = model.changelogs[stage]?.data.entries;
    expect(log).toHaveLength(3);
    expect(log[0].by).toBe("reconcile");
    expect(log[0].upstream ?? {}).toEqual(upstream);
    expect(log[0].version).toBe(versions[stage]);
    expect(log[0].changed.join("\n")).toContain(`(${original}, EPIC-D)`);
    expect(log[0].changed.join("\n")).not.toContain("Review module boundaries");
    expect(read(root, `${stage}/changelog.yaml`).endsWith(history.get(stage)?.slice("entries:\n".length) ?? "")).toBe(true);
    upstream[stage] = versions[stage];
  }
  expect(model.changelogs.product?.data.entries[0].changed).toHaveLength(2);
  expect(model.changelogs["tech-spec"]?.data.entries[0].changed).toContain("guidelines.md: layout src/core now exists");
  expect(model.changelogs["tech-spec"]?.data.entries[0].changed).toContain("guidelines.md: layout future marked exists: false");
  expect(read(root, "tasks/changelog.yaml")).toContain("constitution.yaml#concurrency");
  expect(validate(root).filter((item) => item.severity === "error")).toEqual([]);
  const before = snapshot(root);
  expect(derive(root, { write: true, date: DATE }).written).toEqual([]);
  expect(() => reconcile(root, { date: DATE })).toThrow("nothing to reconcile");
  expect(snapshot(root)).toEqual(before);
}));

test("upstream referrals leave earlier stages alone and standalone derive can still bump Stage 3", () => fixture((root) => {
  drift(root);
  close(root, "D", [], [], { referrals: true });
  const result = reconcile(root, { date: DATE });
  expect(result.versions).toEqual({ tasks: "v0.0.3" });
  expect(result.routed).toHaveLength(2);
  const tasks = read(root, "tasks/changelog.yaml");
  expect(loadModel(root).changelogs.tasks?.data.entries[0].upstream).toEqual({ product: "v0.1.0", architecture: "v0.0.2", "tech-spec": "v0.0.2" });
  expect(derive(root, { write: true, date: DATE }).version).toBe("v0.0.3");
  expect(loadModel(root).changelogs["tech-spec"]?.data.entries[0].by).toBe("derive");
  expect(read(root, "tasks/changelog.yaml")).toBe(tasks);
  expect(derive(root, { write: true, date: DATE }).written).toEqual([]);
}));

test("a pending Stage 3 entry cannot hide TS-004 by rewriting the pin before validation", () => fixture((root) => {
  drift(root);
  const correction = grant("tech-spec", GUIDELINES);
  const original = commit(root, "Clarify layout");
  const lockfile = join(root, "package-lock.json");
  writeFileSync(lockfile, readFileSync(lockfile, "utf8").replace("5.9.2", "5.9.3"));
  close(root, "D", [correction], [patch(correction, original)]);
  const before = snapshot(root);
  expect(() => reconcile(root, { date: DATE })).toThrow("TS-004");
  expect(snapshot(root)).toEqual(before);
}));

test("a partial closeout is applied only once and a subsequent closeout can finish the epic", () => fixture((root) => {
  const correction = grant("product", VISION);
  appendFileSync(pathIn(root, VISION), "\nClarify the audience.\n");
  const revision = commit(root, "Clarify the audience");
  close(root, "D", [correction], [patch(correction, revision)], { partial: true });
  expect(reconcile(root, { date: DATE }).archived).toEqual([]);
  writeFileSync(join(root, "unrelated.txt"), "Another commit\n");
  commit(root, "Land unrelated work");
  const before = snapshot(root);
  expect(() => reconcile(root, { date: DATE })).toThrow("nothing to reconcile");
  expect(snapshot(root)).toEqual(before);
  expect(loadModel(root).changelogs.product?.data.entries).toHaveLength(3);
  cpSync(join(FIXTURE, ".constitution/tasks/epics/EPIC-D-toc.yaml"), pathIn(root, "tasks/epics/EPIC-D-toc.yaml"));
  close(root, "D", [], []);
  expect(reconcile(root, { date: DATE }).archived).toEqual(["EPIC-D"]);
  expect(loadModel(root).changelogs.product?.data.entries).toHaveLength(3);
}));

for (const stage of ["product", "tech-spec"] as const) {
  test(`ticket updates preserve a partial ${stage} correction without recording it twice`, () => fixture((root) => {
    const correction = grant(stage, stage === "product" ? VISION : GUIDELINES);
    if (stage === "tech-spec") drift(root);
    appendFileSync(pathIn(root, correction.path), "\nClarify the audience.\n");
    const evidence = patch(correction, commit(root, "Clarify the audience"));
    close(root, "D", [correction], [evidence], { partial: true });
    expect(reconcile(root, { date: DATE }).archived).toEqual([]);
    expect(derive(root, { write: true, date: DATE }).written).toEqual([]);
    const log = read(root, `${stage}/changelog.yaml`);
    const content = read(root, correction.path);
    expect(log).toContain(evidence.commit);
    if (stage === "tech-spec") expect(log).toContain("layout src/core now exists");

    replace(root, "tasks/epics/EPIC-D-toc.yaml", "status: planned", "status: in_progress");
    commit(root, "Start the remaining ticket");
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    const before = snapshot(root);
    expect(() => reconcile(root, { date: DATE })).toThrow("nothing to reconcile");
    expect(snapshot(root)).toEqual(before);

    close(root, "D", [correction], [evidence]);
    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-D"]);
    expect(result.versions).toEqual({ tasks: "v0.0.4" });
    expect(read(root, `${stage}/changelog.yaml`)).toBe(log);
    expect(read(root, correction.path)).toBe(content);
    expect(read(root, "tasks/completed/EPIC-D-toc.yaml")).toContain(evidence.commit);
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
  }));
}

for (const path of [`.constitution/${GUIDELINES}`, GUIDELINES, "./.constitution/tech-spec/./guidelines.md", "tech-spec//./guidelines.md"]) {
  test(`completion retains the legacy correction at ${path} without repeating its Stage 3 entry`, () => fixture((root) => {
    appendFileSync(pathIn(root, GUIDELINES), "\nClarify the operator.\n");
    const revision = commit(root, "Clarify the operator");
    const evidence = { path: `.constitution/${GUIDELINES}`, commit: revision, summary: "Clarify the operator" };
    close(root, "D", [], [], { partial: true, legacy: [evidence] });
    expect(reconcile(root, { date: DATE }).versions).toEqual({ "tech-spec": "v0.0.3", tasks: "v0.0.3" });
    const log = read(root, "tech-spec/changelog.yaml");
    close(root, "D", [], [], { legacy: [{ ...evidence, path }] });
    expect(reconcile(root, { date: DATE }).versions).toEqual({ tasks: "v0.0.4" });
    expect(read(root, "tech-spec/changelog.yaml")).toBe(log);
    expect(read(root, "tasks/completed/EPIC-D-toc.yaml")).toContain(revision);
  }));
}

for (const extra of [false, true]) {
  test(`completion ${extra ? "adds a new Stage 3 entry once" : "leaves the Stage 3 changelog unchanged"} when a prior entry is retained`, () => fixture((root) => {
    const correction = grant("tech-spec", GUIDELINES);
    drift(root);
    appendFileSync(pathIn(root, GUIDELINES), "\nReviewed note.\n");
    const evidence = patch(correction, commit(root, "Correct the guidelines"));
    const previous = "Clarify the command invocation.";
    const next = "Describe the new command.";
    close(root, "D", [correction], [evidence], { partial: true, techChanges: [previous] });
    reconcile(root, { date: DATE });
    close(root, "D", [correction], [evidence], { techChanges: extra ? [previous, next] : [previous] });
    const result = reconcile(root, { date: DATE });
    if (extra) expect(result.versions["tech-spec"]).toBe("v0.0.4");
    else expect(result.versions["tech-spec"]).toBeUndefined();
    const log = loadModel(root).changelogs["tech-spec"]?.data.entries;
    expect(log[extra ? 1 : 0].changed).toContain(previous);
    if (extra) expect(log[0].changed).toEqual([next]);
  }));
}

for (const trigger of ["standalone", "folded"] as const) {
  test(`a later ${trigger} layout derivation preserves an active partial correction`, () => fixture((root) => {
    const correction = grant("tech-spec", GUIDELINES);
    drift(root);
    appendFileSync(pathIn(root, GUIDELINES), "\nReviewed note.\n");
    const evidence = patch(correction, commit(root, "Correct the guidelines"));
    close(root, "D", [correction], [evidence], { partial: true });
    reconcile(root, { date: DATE });
    writeFileSync(join(root, "future"), "The planned library.\n");
    commit(root, "Create the planned file");
    if (trigger === "folded") {
      const stack = grant("tech-spec", "tech-spec/stack.yaml");
      appendFileSync(pathIn(root, stack.path), "\n# Describe the selected tools.\n");
      close(root, "E", [stack], [patch(stack, commit(root, "Clarify the stack"))]);
    } else close(root, "E", [], []);
    reconcile(root, { date: DATE, epics: ["E"] });
    const derived = derive(root, { write: true, date: DATE });
    expect(derived.version).toBe(trigger === "standalone" ? "v0.0.4" : null);
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    if (derived.written.length) commit(root, "Update the layout");
    expect(read(root, GUIDELINES)).toContain("Reviewed note.");
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);

    replace(root, GUIDELINES, "Reviewed note.", "Unapproved replacement.");
    expect(validate(root).some((finding) => finding.id === "TSK-025")).toBe(true);
    replace(root, GUIDELINES, "Unapproved replacement.", "Reviewed note.");
    if (trigger === "standalone") {
      replace(root, GUIDELINES, "Planned library", "Unapproved purpose");
      commit(root, "Overwrite a layout description");
      expect(validate(root).some((finding) => finding.id === "TSK-025")).toBe(true);
      replace(root, GUIDELINES, "Unapproved purpose", "Planned library");
      commit(root, "Restore the approved description");
    } else {
      rmSync(join(root, "future"));
      commit(root, "Remove the planned file after the layout update");
      expect(derive(root).findings.some((finding) => finding.id === "DRV-002")).toBe(true);
      expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    }
    close(root, "D", [correction], [evidence]);
    expect(reconcile(root, { date: DATE }).versions).toEqual({ tasks: "v0.0.5" });
    expect(read(root, "tasks/completed/EPIC-D-toc.yaml")).toContain(evidence.commit);
  }), 60000);
}

test("completing a partial closeout records only the newly applied correction", () => fixture((root) => {
  const first = grant("product", VISION);
  appendFileSync(pathIn(root, VISION), "\nClarify the audience.\n");
  const previous = patch(first, commit(root, "Clarify the audience"));
  close(root, "D", [first], [previous], { partial: true });
  reconcile(root, { date: DATE });
  const second = grant("product", "product/actors.md");
  appendFileSync(pathIn(root, second.path), "\nClarify the operator.\n");
  const next = patch(second, commit(root, "Clarify the operator"));
  close(root, "D", [first, second], [previous, next]);
  expect(reconcile(root, { date: DATE }).versions).toEqual({ product: "v0.1.2", tasks: "v0.0.4" });
  const entries = loadModel(root).changelogs.product?.data.entries;
  expect(entries[0].changed).toEqual([expect.stringContaining(next.commit)]);
  expect(entries[1].changed).toEqual([expect.stringContaining(previous.commit)]);
}));

test("the previously derived guidelines still reject an unrelated overwrite before completion", () => fixture((root) => {
  const correction = grant("tech-spec", GUIDELINES);
  drift(root);
  appendFileSync(pathIn(root, GUIDELINES), "\nReviewed note.\n");
  const evidence = patch(correction, commit(root, "Clarify the guidelines"));
  close(root, "D", [correction], [evidence], { partial: true });
  reconcile(root, { date: DATE });
  replace(root, GUIDELINES, "Reviewed note.", "Unreviewed replacement.");
  commit(root, "Overwrite the previous correction");
  close(root, "D", [correction], [evidence]);
  const before = snapshot(root);
  expect(validate(root).some((finding) => finding.id === "TSK-025")).toBe(true);
  expect(() => reconcile(root, { date: DATE })).toThrow("TSK-025");
  expect(snapshot(root)).toEqual(before);
}));

for (const mixed of [false, true]) {
  test(`a nested project ${mixed ? "rejects a sibling edit" : "accepts its own correction"} when reconciling`, () => fixture((root) => {
    const project = join(root, "nested project");
    cpSync(FIXTURE, project, { recursive: true });
    commit(root, "Create a nested project");
    const correction = grant("product", VISION);
    appendFileSync(pathIn(project, VISION), "\nClarify the audience.\n");
    if (mixed) appendFileSync(pathIn(root, VISION), "\nChange the outer project too.\n");
    const original = commit(root, "Clarify the audience");
    close(project, "D", [correction], [patch(correction, original)], { partial: true });
    const before = snapshot(root);
    if (mixed) {
      expect(() => reconcile(project, { date: DATE })).toThrow("TSK-025");
      expect(snapshot(root)).toEqual(before);
      return;
    }
    expect(reconcile(project, { date: DATE }).versions).toEqual({ product: "v0.1.1", tasks: "v0.0.3" });
    expect(read(project, "product/changelog.yaml")).toContain(original);
    expect(() => reconcile(project, { date: DATE })).toThrow("nothing to reconcile");
    expect(validate(project).filter((finding) => finding.severity === "error")).toEqual([]);
  }));
}

test("the epic's own approved correction survives ticket completion and a squash merge", () => fixture((root) => {
  const path = "tasks/epics/EPIC-D-toc.yaml";
  const correction = grant("tasks", path);
  git(root, "checkout", "-qb", "feat/epic-d");
  replace(root, path, "scope:", "scope:\n" + toBlockYaml({ patches: [correction] }).replace(/^/gm, "  "));
  commit(root, "Authorize the corrected title");
  replace(root, path, "name: Table of contents", "name: Page table of contents");
  const revision = commit(root, "Clarify the epic title");
  close(root, "D", [correction], [patch(correction, revision)]);
  const merged = mergeLane(root, "D", "squash");
  const result = reconcile(root, { date: DATE });
  expect(result.versions).toEqual({ tasks: "v0.0.3" });
  expect(read(root, "tasks/completed/EPIC-D-toc.yaml")).toContain("name: Page table of contents");
  expect(read(root, "tasks/changelog.yaml")).toContain(`(${merged}, EPIC-D)`);
}));

for (const scenario of ["unapproved", "missing file change", "wrong field", "mixed code", "reverted"] as const) {
  test(`refuses a ${scenario} correction without changing the repository`, () => fixture((root) => {
    const correction = scenario === "wrong field" ? grant("tasks", CONFIG, { field: "concurrency" }) : grant("product", VISION);
    if (scenario === "wrong field") replace(root, CONFIG, "confidence: high", "confidence: medium");
    else appendFileSync(pathIn(root, scenario === "missing file change" ? "product/actors.md" : VISION), "\nNew wording.\n");
    if (scenario === "mixed code") writeFileSync(join(root, "src/core/toc.ts"), "export const toc = [];\n");
    const original = commit(root, "Correct terminology");
    close(root, "D", scenario === "unapproved" ? [] : [correction], [patch(correction, original)]);
    if (scenario === "reverted") git(root, "revert", "--no-edit", original);
    const before = snapshot(root);
    expect(() => reconcile(root, { date: DATE })).toThrow("TSK-025");
    expect(snapshot(root)).toEqual(before);
  }));
}

function mergeLane(root: string, id: "D" | "E", strategy: "rebase" | "squash"): string {
  const branch = `feat/epic-${id.toLowerCase()}`;
  git(root, "checkout", "-q", "main");
  if (strategy === "squash") {
    git(root, "merge", "--squash", "-q", branch);
    return commit(root, `Squash EPIC-${id}`);
  }
  writeFileSync(join(root, `unrelated-${id}.txt`), "Independent change\n");
  commit(root, `Land unrelated work before EPIC-${id}`);
  git(root, "checkout", "-q", branch);
  git(root, "rebase", "-q", "main");
  git(root, "checkout", "-q", "main");
  git(root, "merge", "-q", "--ff-only", branch);
  return git(root, "rev-parse", "HEAD^");
}

for (const strategy of ["rebase", "squash"] as const) {
  for (const legacy of [false, true]) {
    test(`maps a ${legacy ? "legacy" : "typed"} handoff and both closeouts after ${strategy} merges`, () => fixture((root) => {
      const first = legacy ? grant("tech-spec", GUIDELINES) : grant("product", VISION);
      git(root, "checkout", "-qb", "feat/epic-d");
      appendFileSync(pathIn(root, first.path), "\nClarify who runs the tool.\n");
      const original = commit(root, "Clarify the operator");
      if (legacy) close(root, "D", [], [], { legacy: [{ path: "./.constitution/tech-spec/./guidelines.md", commit: original, summary: "Clarify the operator" }] });
      else close(root, "D", [first], [patch(first, original)]);
      const predecessor = mergeLane(root, "D", strategy);

      git(root, "checkout", "-qb", "feat/epic-e");
      const second = grant(first.stage, first.path, { handoff: { from: "D", revision: original } });
      replace(root, "tasks/epics/EPIC-E-toc.yaml", "scope:", "scope:\n" + toBlockYaml({ patches: [second] }).replace(/^/gm, "  "));
      commit(root, "Approve the second writer from the merged revision");
      expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
      expect(planActive(loadModel(root)).blocked).toEqual([]);
      appendFileSync(pathIn(root, first.path), "\nClarify how it runs.\n");
      const successor = commit(root, "Clarify invocation");
      close(root, "E", [second], [patch(second, successor)]);
      expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
      expect(planActive(loadModel(root)).blocked).toEqual([]);
      const final = mergeLane(root, "E", strategy);

      const before = snapshot(root);
      expect(() => reconcile(root, { date: DATE, epics: ["D"] })).toThrow("--epic D,E");
      expect(snapshot(root)).toEqual(before);
      const result = reconcile(root, { date: DATE });
      expect(result.archived).toEqual(["EPIC-D", "EPIC-E"]);
      expect(result.commitMappings).toHaveLength(3);
      const method = strategy === "squash" ? "squash" : "patch-id";
      expect(result.commitMappings).toContainEqual({
        record: ".constitution/tasks/epics/EPIC-E-toc.yaml scope.patches[0].handoff.revision",
        from: original, to: predecessor, method,
      });
      const closed = read(root, "tasks/completed/EPIC-E-toc.yaml");
      expect(closed).toContain(predecessor);
      expect(closed).toContain(final);
      expect(closed).not.toContain(original);
      expect(closed).not.toContain(successor);
      expect(read(root, "tasks/completed/EPIC-D-toc.yaml")).toContain(predecessor);
      const log = loadModel(root).changelogs[first.stage]?.data.entries;
      expect(log).toHaveLength(3);
      expect(log[0].changed).toHaveLength(2);
      expect(log[0].changed.join("\n")).toContain(`(${predecessor}, EPIC-D)`);
      expect(log[0].changed.join("\n")).toContain(`(${final}, EPIC-E)`);
      expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    }), 60000);
  }
}

test("rejects a different handoff revision even if both revisions squash to the same commit", () => fixture((root) => {
  const first = grant("product", VISION);
  git(root, "checkout", "-qb", "feat/epic-d");
  appendFileSync(pathIn(root, VISION), "\nFirst clarification.\n");
  const original = commit(root, "Clarify operators");
  writeFileSync(join(root, "src/core/toc.ts"), "export const toc = [];\n");
  const wrong = commit(root, "FIX-D001 implement table of contents");
  close(root, "D", [first], [patch(first, original)]);
  mergeLane(root, "D", "squash");
  const next = grant("product", VISION, { handoff: { from: "D", revision: wrong } });
  appendFileSync(pathIn(root, VISION), "\nSecond clarification.\n");
  close(root, "E", [next], [patch(next, commit(root, "Clarify invocation"))]);
  const before = snapshot(root);
  expect(() => reconcile(root, { date: DATE })).toThrow("handoff.revision");
  expect(snapshot(root)).toEqual(before);
}));

for (const mismatch of ["file", "shared field", "file content", "field value"] as const) {
  test(`a matching commit subject cannot attribute a different ${mismatch}`, () => fixture((root) => {
    const field = mismatch === "shared field" || mismatch === "field value";
    const correction = field ? grant("tasks", CONFIG, { field: "concurrency" }) : grant("product", VISION);
    git(root, "checkout", "-qb", "feat/epic-d");
    if (field) replace(root, CONFIG, "merge: rebase", "merge: squash");
    else appendFileSync(pathIn(root, VISION), "\nNew wording.\n");
    const original = commit(root, "Correct the record");
    git(root, "checkout", "-q", "main");
    if (mismatch === "field value") replace(root, CONFIG, "merge: rebase", "merge: merge");
    else if (mismatch === "file content") appendFileSync(pathIn(root, VISION), "\nDifferent wording.\n");
    else if (field) replace(root, CONFIG, "confidence: high", "confidence: medium");
    else appendFileSync(pathIn(root, "product/actors.md"), "\nNew wording.\n");
    commit(root, "Correct the record");
    close(root, "D", [correction], [patch(correction, original)]);
    const before = snapshot(root);
    expect(() => reconcile(root, { date: DATE })).toThrow("TSK-025");
    expect(snapshot(root)).toEqual(before);
  }));
}

for (const scenario of ["rebase", "squash", "squash with a partial closeout"] as const) {
  test(`one owner can correct both shared fields in separate commits before a ${scenario}`, () => fixture((root) => {
    const partial = scenario === "squash with a partial closeout";
    git(root, "checkout", "-qb", "feat/epic-d");
    const product = grant("product", CONFIG, { field: "archetype" });
    const tasks = grant("tasks", CONFIG, { field: "concurrency" });
    replace(root, CONFIG, "confidence: high", "confidence: medium");
    const first = commit(root, "Correct the archetype rationale");
    replace(root, CONFIG, "merge: rebase", "merge: squash");
    const second = commit(root, "Correct the merge strategy");
    close(root, "D", [product, tasks], [patch(tasks, second), patch(product, first)], { partial });
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    const merged = mergeLane(root, "D", scenario === "rebase" ? "rebase" : "squash");
    const result = reconcile(root, { date: DATE });
    expect(result.versions).toEqual({ product: "v0.1.1", tasks: "v0.0.3" });
    expect(result.commitMappings).toHaveLength(2);
    expect(result.commitMappings.find((change) => change.from === second)?.to).toBe(merged);
    expect(read(root, "product/changelog.yaml")).toContain("constitution.yaml#archetype");
    expect(read(root, "tasks/changelog.yaml")).toContain("constitution.yaml#concurrency");
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    if (partial) {
      expect(result.archived).toEqual([]);
      close(root, "D", [product, tasks], [patch(tasks, merged), patch(product, merged)]);
      const completed = reconcile(root, { date: DATE });
      expect(completed.versions).toEqual({ tasks: "v0.0.4" });
      expect(completed.archived).toEqual(["EPIC-D"]);
      expect(read(root, "tasks/changelog.yaml").match(/constitution\.yaml#concurrency/g)).toHaveLength(1);
      const archived = loadModel(root).epics.find((epic) => !epic.active && epic.data.id === "D");
      expect(archived?.data.closeout.patches).toEqual([patch(tasks, merged), patch(product, merged)]);
      expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    }
  }));
}

for (const order of ["between", "after"] as const) {
  test(`refuses unrelated configuration edits ${order} the authorized field changes`, () => fixture((root) => {
    const product = grant("product", CONFIG, { field: "archetype" });
    const tasks = grant("tasks", CONFIG, { field: "concurrency" });
    const unrelated = () => {
      replace(root, CONFIG, "  - docs/**", "  - docs/**\n  - tests/**");
      commit(root, "Change another field without approval");
    };
    replace(root, CONFIG, "confidence: high", "confidence: medium");
    const first = commit(root, "Correct the archetype rationale");
    if (order === "between") unrelated();
    replace(root, CONFIG, "merge: rebase", "merge: squash");
    const second = commit(root, "Correct the merge strategy");
    if (order === "after") unrelated();
    close(root, "D", [product, tasks], [patch(product, first), patch(tasks, second)]);
    const before = snapshot(root);
    expect(() => reconcile(root, { date: DATE })).toThrow("TSK-025");
    expect(snapshot(root)).toEqual(before);
  }));
}

test("a later command-owner archival must keep a partial guideline correction valid", () => fixture((root) => {
  replace(root, GUIDELINES, "owner: FIX-C002", "owner: FIX-E001");
  commit(root, "Let E own the new bench command");
  const correction = grant("tech-spec", GUIDELINES);
  appendFileSync(pathIn(root, GUIDELINES), "\nClarify the operator.\n");
  const evidence = patch(correction, commit(root, "Correct the guidelines"));
  close(root, "D", [correction], [evidence], { partial: true });
  expect(reconcile(root, { date: DATE }).archived).toEqual([]);
  const file = join(root, "package.json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  data.scripts.bench = "bun bench.ts";
  writeFileSync(file, JSON.stringify(data));
  commit(root, "FIX-E001 add benchmark");
  close(root, "E", [], []);
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
  const result = reconcile(root, { date: DATE, epics: ["E"] });
  expect(result.archived).toEqual(["EPIC-E"]);
  expect(read(root, GUIDELINES)).toContain("Clarify the operator.");
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
}));
test("a later settlement must retain a partial capability correction", () => fixture((root) => {
  const correction = grant("product", "product/capabilities.yaml");
  replace(root, correction.path, "The core job.", "The main job.");
  const evidence = patch(correction, commit(root, "Clarify one capability"));
  close(root, "D", [correction], [evidence], { partial: true });
  expect(reconcile(root, { date: DATE }).archived).toEqual([]);
  close(root, "E", [], []);
  const proof = git(root, "rev-parse", "HEAD");
  replace(root, "tasks/epics/EPIC-E-toc.yaml", "settled: []", `settled: [{record: "product/capabilities.yaml#CAP-002", evidence: {kind: repository, ref: src/core/render.ts, version: "${proof}", date: "2026-09-02"}}]`);
  commit(root, "Record E settlement");
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
  const result = reconcile(root, { date: DATE, epics: ["E"] });
  expect(result.settled).toContain("product/capabilities.yaml#CAP-002");
  expect(result.archived).toEqual(["EPIC-E"]);
  expect(read(root, correction.path)).toContain("The main job.");
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
}));

test("a changed capability cannot be concealed by a later settlement", () => fixture((root) => {
  const correction = grant("product", "product/capabilities.yaml");
  replace(root, correction.path, "The core job.", "The main job.");
  const evidence = patch(correction, commit(root, "Clarify one capability"));
  close(root, "D", [correction], [evidence], { partial: true });
  reconcile(root, { date: DATE });
  replace(root, correction.path, "The main job.", "An unapproved replacement.");
  commit(root, "Overwrite the approved correction");
  close(root, "E", [], []);
  const proof = git(root, "rev-parse", "HEAD");
  replace(root, "tasks/epics/EPIC-E-toc.yaml", "settled: []", `settled: [{record: "product/capabilities.yaml#CAP-002", evidence: {kind: repository, ref: src/core/render.ts, version: "${proof}", date: "2026-09-02"}}]`);
  commit(root, "Record E settlement");
  const before = snapshot(root);
  expect(() => reconcile(root, { date: DATE, epics: ["E"] })).toThrow("TSK-025");
  expect(snapshot(root)).toEqual(before);
}));

test("the first partial closeout preserves a correction while settling another capability", () => fixture((root) => {
  const correction = grant("product", "product/capabilities.yaml");
  replace(root, correction.path, "The core job.", "The main job.");
  const evidence = patch(correction, commit(root, "Clarify one capability"));
  close(root, "D", [correction], [evidence], { partial: true });
  const proof = git(root, "rev-parse", "HEAD");
  replace(root, "tasks/epics/EPIC-D-toc.yaml", "settled: []", `settled: [{record: "product/capabilities.yaml#CAP-002", evidence: {kind: repository, ref: src/core/render.ts, version: "${proof}", date: "2026-09-02"}}]`);
  commit(root, "Record D settlement");
  expect(reconcile(root, { date: DATE }).settled).toContain("product/capabilities.yaml#CAP-002");
  expect(read(root, correction.path)).toContain("The main job.");
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
}));

test("a partial correction survives owner archival, fast-lane settlement and later validation", () => fixture((root) => {
  replace(root, GUIDELINES, "owner: FIX-C002", "owner: FIX-E001");
  commit(root, "Let E own the new bench command");
  const guidelines = grant("tech-spec", GUIDELINES);
  const capabilities = grant("product", "product/capabilities.yaml");
  appendFileSync(pathIn(root, GUIDELINES), "\nClarify the operator.\n");
  replace(root, capabilities.path, "The core job.", "The main job.");
  const revision = commit(root, "Correct the guidelines and capability");
  close(root, "D", [guidelines, capabilities], [patch(guidelines, revision), patch(capabilities, revision)], { partial: true });
  reconcile(root, { date: DATE });
  appendFileSync(join(root, "src/core/render.ts"), "\n// Handle a rendering edge case.\n");
  git(root, "add", ".");
  git(root, "commit", "-qm", "Fix rendering", "-m", "Constitution-Lane: fast\nSettles: product/capabilities.yaml#CAP-002\nEvidence: src/core/render.ts");
  const packageFile = join(root, "package.json");
  const data = JSON.parse(readFileSync(packageFile, "utf8"));
  data.scripts.bench = "bun bench.ts";
  writeFileSync(packageFile, JSON.stringify(data));
  commit(root, "FIX-E001 add benchmark");
  close(root, "E", [], []);
  const result = reconcile(root, { date: DATE, epics: ["E"] });
  expect(result.settled).toContain("product/capabilities.yaml#CAP-002");
  expect(result.fastLane[0]?.status).toBe("applied");
  expect(read(root, GUIDELINES)).toContain("Clarify the operator.");
  expect(read(root, capabilities.path)).toContain("The main job.");
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
}));

test("fast-lane replay preserves the recorded commit prefix across abbreviation changes", () => fixture((root) => {
  git(root, "config", "core.abbrev", "7");
  const correction = grant("product", "product/capabilities.yaml");
  replace(root, correction.path, "The core job.", "The principal job.");
  const revision = commit(root, "Correct the capability");
  close(root, "D", [correction], [patch(correction, revision)], { partial: true });
  reconcile(root, { date: DATE });
  appendFileSync(join(root, "src/core/render.ts"), "\n// Handle an edge case.\n");
  git(root, "add", ".");
  git(root, "commit", "-qm", "Fix rendering", "-m", "Constitution-Lane: fast\nSettles: product/capabilities.yaml#CAP-002\nEvidence: src/core/render.ts");
  const proof = git(root, "rev-parse", "HEAD");
  const short = git(root, "rev-parse", "--short", "HEAD");
  const wrong = git(root, "rev-parse", "--short", "HEAD^");
  expect(reconcile(root, { date: DATE, commit: false }).settled).toEqual(["product/capabilities.yaml#CAP-002"]);
  expect(git(root, "rev-parse", "HEAD")).toBe(proof);
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
  replace(root, "tasks/changelog.yaml", `${short}, fast lane`, `${wrong}, fast lane`);
  expect(validate(root).some((finding) => finding.id === "TSK-025")).toBe(true);
  replace(root, "tasks/changelog.yaml", `${wrong}, fast lane`, `${short}, fast lane`);
  commit(root, "Accept the verified settlement");
  git(root, "config", "core.abbrev", "12");
  expect(git(root, "rev-parse", "--short", proof)).not.toBe(short);
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
  replace(root, correction.path, short, wrong);
  expect(validate(root).some((finding) => finding.id === "TSK-025")).toBe(true);
}));

test("a later live-verification owner archival preserves a partial guideline correction", () => fixture((root) => {
  replace(root, GUIDELINES, "owner: FIX-C001", "owner: FIX-E001");
  replace(root, GUIDELINES, "launch: bun run build", "launch: bun test");
  replace(root, GUIDELINES, "doctor: ./scripts/doctor.sh", "doctor: bun test");
  replace(root, GUIDELINES, "drive: ./scripts/drive-check.sh tests/notes/broken.md", "drive: bun test");
  replace(root, GUIDELINES, "cleanup: ./scripts/clean.sh", "cleanup: bun test");
  commit(root, "Assign E a resolvable verification recipe");
  const correction = grant("tech-spec", GUIDELINES);
  appendFileSync(pathIn(root, GUIDELINES), "\nClarify the operator.\n");
  const evidence = patch(correction, commit(root, "Correct the guidelines"));
  close(root, "D", [correction], [evidence], { partial: true });
  reconcile(root, { date: DATE });
  close(root, "E", [], []);
  expect(reconcile(root, { date: DATE, epics: ["E"] }).archived).toEqual(["EPIC-E"]);
  const guidelines = loadModel(root).guidelines?.data;
  expect(guidelines.live_verification[0].exists).toBe(true);
  expect(guidelines.live_verification[0].owner).toBeUndefined();
  expect(read(root, GUIDELINES)).toContain("Clarify the operator.");
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
}));

test("an uncommitted settlement retains a partial correction only with a fresh reconciliation entry", () => fixture((root) => {
  const correction = grant("product", "product/capabilities.yaml");
  replace(root, correction.path, "The core job.", "The main job.");
  const evidence = patch(correction, commit(root, "Clarify one capability"));
  close(root, "D", [correction], [evidence], { partial: true });
  reconcile(root, { date: DATE });
  close(root, "E", [], []);
  const proof = git(root, "rev-parse", "HEAD");
  replace(root, "tasks/epics/EPIC-E-toc.yaml", "settled: []", `settled: [{record: "product/capabilities.yaml#CAP-002", evidence: {kind: repository, ref: src/core/render.ts, version: "${proof}", date: "2026-09-02"}}]`);
  const parent = commit(root, "Record E settlement");
  const oldLog = read(root, "tasks/changelog.yaml");
  expect(reconcile(root, { date: DATE, epics: ["E"], commit: false }).settled).toContain("product/capabilities.yaml#CAP-002");
  expect(git(root, "rev-parse", "HEAD")).toBe(parent);
  expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);

  replace(root, correction.path, "The main job.", "An unapproved replacement.");
  expect(validate(root).some((finding) => finding.id === "TSK-025")).toBe(true);
  replace(root, correction.path, "An unapproved replacement.", "The main job.");
  writeFileSync(pathIn(root, "tasks/changelog.yaml"), oldLog);
  expect(validate(root).some((finding) => finding.id === "TSK-025")).toBe(true);
}));

type DecisionFixture = Record<string, unknown> & { id: string };
type EpicFixture = Record<string, unknown> & {
  name: string;
  scope: { patches?: PatchGrant[]; paths: string[] };
  tickets: { description: string }[];
  decisions?: Record<string, unknown>[];
};

test("an own-epic correction must be escalated", () => fixture((root) => {
  const path = "tasks/epics/EPIC-D-toc.yaml";
  const file = pathIn(root, path);
  const epic = Bun.YAML.parse(readFileSync(file, "utf8")) as EpicFixture;
  epic.scope.patches = [grant("tasks", path, { approved_by: "epic_lead" })];
  writeFileSync(file, toBlockYaml(epic));
  expect(validate(root)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining("Escalate") }));
}));

for (const timing of ["before", "after", "empty"] as const) {
  test(`an approved epic correction survives ${timing} execution decisions and archives them`, () => fixture((root) => {
    const path = "tasks/epics/EPIC-D-toc.yaml";
    const file = pathIn(root, path);
    const epic = Bun.YAML.parse(readFileSync(file, "utf8")) as EpicFixture;
    const register = Bun.YAML.parse(read(root, "reports/open-decisions.yaml")) as { decisions: DecisionFixture[] };
    const decision = { ...register.decisions.find((entry) => entry.id === "OD-02"), id: "OD-04", question: "Choose output ordering?", status: "proposed" };
    const approved = grant("tasks", path);
    epic.scope.patches = [approved];
    if (timing === "before") epic.decisions = [decision];
    if (timing === "empty") epic.decisions = [];
    writeFileSync(file, toBlockYaml(epic));
    commit(root, "Approve the epic correction");
    epic.name = "Document contents";
    writeFileSync(file, toBlockYaml(epic));
    const revision = commit(root, "Correct the epic title");
    if (timing === "after") epic.decisions = [decision];
    writeFileSync(file, toBlockYaml(epic));
    close(root, "D", [approved], [patch(approved, revision)]);
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
    const result = reconcile(root, { date: DATE });
    expect(result.archived).toEqual(["EPIC-D"]);
    expect(result.proposed).toEqual(timing === "empty" ? [] : ["OD-04"]);
    const archived = Bun.YAML.parse(read(root, "tasks/completed/EPIC-D-toc.yaml")) as EpicFixture;
    expect(archived.decisions).toBeUndefined();
    const updated = Bun.YAML.parse(read(root, "reports/open-decisions.yaml")) as { decisions: DecisionFixture[] };
    expect(updated.decisions.some((entry) => entry.id === "OD-04")).toBe(timing !== "empty");
    expect(validate(root).filter((finding) => finding.severity === "error")).toEqual([]);
  }), 30000);
}

test("decision-only corrections and invalid decisions remain rejected", () => fixture((root) => {
  const path = "tasks/epics/EPIC-D-toc.yaml";
  const file = pathIn(root, path);
  const epic = Bun.YAML.parse(readFileSync(file, "utf8")) as EpicFixture;
  const decision = { ...(Bun.YAML.parse(read(root, "reports/open-decisions.yaml")) as { decisions: DecisionFixture[] }).decisions[1], id: "OD-04", status: "proposed" };
  const approved = grant("tasks", path);
  epic.scope.patches = [approved];
  writeFileSync(file, toBlockYaml(epic));
  commit(root, "Approve a planning correction");
  epic.decisions = [decision];
  writeFileSync(file, toBlockYaml(epic));
  const revision = commit(root, "Record an execution decision");
  close(root, "D", [approved], [patch(approved, revision)]);
  expect(validate(root)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining("not patches") }));
  expect(() => reconcile(root, { date: DATE })).toThrow("TSK-025");
  epic.decisions = [{ id: "OD-04" }];
  delete epic.scope.patches;
  writeFileSync(file, toBlockYaml(epic));
  expect(validate(root)).toContainEqual(expect.objectContaining({ id: "SCH-001", file: `.constitution/${path}`, pointer: expect.stringContaining("/decisions/0") }));
}), 30000);

for (const change of ["title", "requirement", "scope", "grant"] as const) {
  test(`decision bookkeeping cannot conceal a later ${change} change`, () => fixture((root) => {
    const path = "tasks/epics/EPIC-D-toc.yaml";
    const file = pathIn(root, path);
    const epic = Bun.YAML.parse(readFileSync(file, "utf8")) as EpicFixture;
    const approved = grant("tasks", path);
    epic.scope.patches = [approved];
    writeFileSync(file, toBlockYaml(epic));
    commit(root, "Approve the epic correction");
    epic.name = "Document contents";
    writeFileSync(file, toBlockYaml(epic));
    const revision = commit(root, "Correct the epic title");
    close(root, "D", [approved], [patch(approved, revision)]);
    const closed = Bun.YAML.parse(readFileSync(file, "utf8")) as EpicFixture;
    closed.decisions = [];
    if (change === "title") closed.name = "Unapproved title";
    if (change === "requirement") closed.tickets[0].description = "Unapproved requirement";
    if (change === "scope") closed.scope.paths = ["src/unapproved/**"];
    if (change === "grant") closed.scope.patches![0].decision = "An unapproved decision";
    writeFileSync(file, toBlockYaml(closed));
    commit(root, "Change planning content");
    expect(validate(root)).toContainEqual(expect.objectContaining({ id: "TSK-025", message: expect.stringContaining("no longer contains") }));
    const before = snapshot(root);
    expect(() => reconcile(root, { date: DATE })).toThrow("TSK-025");
    expect(snapshot(root)).toEqual(before);
  }), 30000);
}
