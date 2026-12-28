import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import schema from "../skills/constitution-tooling/assets/schemas/common.schema.json";
import { domainPairs, trials } from "./fixtures";
import { prepare } from "./replay";

const before = "a".repeat(40);
const after = "b".repeat(40);
const oldPlan = "execute-epic-end-to-end/references/epic-plan.md";
const newPlan = "constitution-tooling/references/epic-plan.md";
const overview = "references/framework-overview.md";

function put(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

// Minimal local renders exercise path selection. The packaging check verifies real catalogs separately.
function render(root: string, baseline: boolean): void {
  const audit = baseline ? "audit-improvements" : "constitution-audit";
  const names = [
    "execute-wave",
    "execute-epic-end-to-end",
    "specifying-technical-implementation",
    "constitution-tooling",
    "pr-review-fix-loop",
    "reviewing-milestone-commits",
    "reviewing-pull-requests",
    audit,
  ];
  while (names.length < (baseline ? 14 : 23)) names.push(`unassigned-${names.length}`);
  for (const name of names) {
    put(join(root, name, "SKILL.md"), `---\nname: "${name}"\ndescription: "Use: ${name}"\n---\nBody\n`);
    if (baseline) put(join(root, name, overview), "Old guidance");
  }
  put(join(root, baseline ? oldPlan : newPlan), "Plan");
  put(join(root, ".agents/marketplace.json"), "{}");
}

test("the suite covers every named domain twice and keeps discovery unprompted", () => {
  const groups = Object.groupBy(trials, (trial) => trial.group);
  expect(new Set(trials.map((trial) => trial.id)).size).toBe(39);
  expect(Object.fromEntries(Object.entries(groups).map(([group, cases]) => [group, cases.length]))).toEqual({
    decision: 9,
    domain: 20,
    discovery: 4,
    command: 2,
    review: 2,
    hybrid: 1,
    other: 1,
  });
  expect(domainPairs.map((pair) => pair.domain).sort()).toEqual(
    schema.$defs.archetypeName.enum.filter((domain) => domain !== "Other").sort(),
  );
  for (const pair of domainPairs) expect(pair.first).not.toBe(pair.second);
  for (const trial of groups.discovery ?? []) expect(trial.skills).toEqual([]);
  for (const trial of groups.command ?? [])
    expect(trial.skills).toEqual([`${trial.request.slice(1)}/SKILL.md`]);
  expect(trials.filter((trial) => trial.followUp).map((trial) => trial.id)).toEqual(["command-epic"]);
  expect(groups.review?.[0]?.request).toBe(groups.review?.[1]?.request);
  expect(groups.review?.map((trial) => trial.skills)).toEqual([
    ["reviewing-milestone-commits/SKILL.md"],
    ["reviewing-pull-requests/SKILL.md"],
  ]);
});

test("only assigned paths and the rendered catalog vary between revision inputs", () => {
  const root = mkdtempSync(join(tmpdir(), "replay-"));
  try {
    const baseline = join(root, "before");
    const candidate = join(root, "after");
    render(baseline, true);
    render(candidate, false);
    const left = prepare("baseline", baseline, before);
    const right = prepare("candidate", candidate, after);
    expect(left.map(({ revision, catalog, skills, ...prompt }) => prompt)).toEqual(
      right.map(({ revision, catalog, skills, ...prompt }) => prompt),
    );
    for (const [runs, revision, plan, audit, count] of [
      [left, before, oldPlan, "audit-improvements", 14],
      [right, after, newPlan, "constitution-audit", 23],
    ] as const) {
      expect(runs.every((trial) => trial.revision === revision && trial.catalog.length === count)).toBe(true);
      expect(runs.filter((trial) => trial.skills.includes(plan)).map((trial) => trial.id)).toEqual([
        "coherent-assignment",
        "recurring-fixture-repair",
      ]);
      expect(
        runs.filter((trial) => trial.skills.includes(`${audit}/SKILL.md`)).map((trial) => trial.id),
      ).toEqual(["library-1", "library-2"]);
      expect(runs.some((trial) => trial.skills.some((file) => file.endsWith(overview)))).toBe(false);
    }
    expect(() => prepare("baseline", baseline, "HEAD")).toThrow("full commit SHA");
    rmSync(join(baseline, "execute-wave", overview));
    expect(() => prepare("baseline", baseline, before)).toThrow(overview);
    put(join(candidate, "execute-wave", overview), "Stale file");
    expect(() => prepare("candidate", candidate, after)).toThrow(overview);
    rmSync(join(candidate, "execute-wave", overview));
    rmSync(join(candidate, newPlan));
    put(join(candidate, oldPlan), "Stale plan");
    expect(() => prepare("candidate", candidate, after)).toThrow(newPlan);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
