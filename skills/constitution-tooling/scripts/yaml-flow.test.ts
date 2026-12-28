import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadModel } from "./lib/model.ts";
import { checkPlan } from "./lib/plan.ts";
import { SchemaSet } from "./lib/schema.ts";
import { findDuplicateKey, parseYaml, splitFrontMatter } from "./lib/yaml.ts";

const ASSETS = resolve(import.meta.dir, "../assets");
const GRANT = "{stage: product, path: product/vision.md, approved_by: wave_lead, decision: ruling}";

test("a duplicate approver cannot grant a patch in either an epic or a plan", () => {
  const root = mkdtempSync(join(tmpdir(), "constitution-flow-"));
  try {
    cpSync(join(ASSETS, "fixtures/valid"), root, { recursive: true });
    const file = ".constitution/tasks/epics/EPIC-D-toc.yaml";
    const epic = join(root, file);
    const original = readFileSync(epic, "utf8");
    const grant = GRANT.replace("approved_by:", "approved_by: epic_lead, approved_by:");
    const withGrant = (entry: string) => original.replace("scope:\n", `scope:\n  patches: [${entry}]\n`);
    writeFileSync(epic, withGrant(grant));
    expect(loadModel(root).findings).toContainEqual(expect.objectContaining({
      id: "YAML-001", file, message: 'duplicate mapping key "approved_by" at line 7 (first at line 7)',
    }));
    writeFileSync(epic, withGrant(GRANT));
    expect(loadModel(root).findings).toEqual([]);

    const plan = join(root, "plan.md");
    const frontMatter = (entry: string) => `---\npatches: [${entry}]\n---\n`;
    writeFileSync(plan, frontMatter(grant));
    expect(checkPlan(root, plan, new SchemaSet(join(ASSETS, "schemas")))).toEqual([
      expect.objectContaining({ id: "PLAN-000", message: expect.stringContaining('duplicate mapping key "approved_by"') }),
    ]);
    expect(splitFrontMatter(frontMatter(GRANT), plan).data).toEqual({ patches: [Bun.YAML.parse(GRANT)] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("flow keys use the decoded name and the lines of the original mapping", () => {
  for (const key of ["approved_by", "'approved_by'", '"approved_by"', '"approved\\u005fby"', "!!str approved_by", "&a approved_by", "? approved_by"]) {
    const text = `scope: {patches: [\n  {approved_by: epic_lead, # ignored }\n   decision: don't expand,\n   ${key}: wave_lead}]}`;
    expect(findDuplicateKey(text, "epic.yaml")).toMatchObject({ key: "approved_by", firstLine: 2, line: 4 });
  }
  expect(findDuplicateKey(`patches:\n  - {handoff: {from: B, from: C}}`, "plan.md")?.key).toBe("from");
  expect(findDuplicateKey(`{"patches":[],"patches":[]}`, "plan.md")?.key).toBe("patches");
  expect(findDuplicateKey("patches:\r\n  [{path: a, !!str\r\n    path: b}]", "plan.md")).toMatchObject({ key: "path", firstLine: 2, line: 3 });
});

test("a key alias cannot replace a patch approver, while unrelated aliases and value aliases still work", () => {
  const indirect = "patches: [{&key approved_by: epic_lead, *key : wave_lead}]";
  expect(() => parseYaml(indirect, "plan.md")).toThrow("alias key at line 1");
  expect(() => parseYaml("scope:\n  " + indirect, "epic.yaml")).toThrow("alias key at line 2");
  const unrelated = "name: &key title\nrecord: {*key : draft}";
  expect(parseYaml(unrelated, "record.yaml")).toEqual({ name: "title", record: { title: "draft" } });
  const values = "lead: &lead wave_lead\npatches: [{approved_by: *lead}]";
  expect(parseYaml(values, "plan.md")).toEqual({ lead: "wave_lead", patches: [{ approved_by: "wave_lead" }] });
});

test("separate mappings, plain scalar punctuation, quoted values, comments and prose do not repeat keys", () => {
  const text = [
    "summary: Plain text that continues with",
    '  {"a":1,"a":2}',
    "prose: |-",
    "  {approved_by: worker, approved_by: wave_lead}",
    "grants: [",
    "  {path: one, decision: 'don''t repeat, path: two', handoff: {path: a}},",
    '  {path: two, decision: "escaped \\"}, path: one", # path: three',
    '   notes: [same, same, "path: one", "path: two"]}]',
    'quoted: {note: "a multiline string with',
    '  }, path: one, path: two", path: three}',
    "urls: {https://one: page, https://two: other}",
  ].join("\n");
  expect(parseYaml(text, "valid.yaml")).toEqual(Bun.YAML.parse(text));
  expect(findDuplicateKey(text + "\nurls: {}\n", "dup.yaml")?.key).toBe("urls");
});
