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

test("explicit block keys cannot repeat a patch approver in an epic or plan", () => {
  const root = mkdtempSync(join(tmpdir(), "constitution-explicit-key-"));
  try {
    cpSync(join(ASSETS, "fixtures/valid"), root, { recursive: true });
    const file = ".constitution/tasks/epics/EPIC-D-toc.yaml";
    const epic = join(root, file);
    const grant = "  patches:\n    - stage: product\n      path: product/vision.md\n      approved_by: epic_lead\n      ? approved_by\n      : wave_lead\n      decision: ruling\n";
    writeFileSync(epic, readFileSync(epic, "utf8").replace("scope:\n", `scope:\n${grant}`));
    expect(loadModel(root).findings).toContainEqual(expect.objectContaining({
      id: "YAML-001", file, message: expect.stringContaining('duplicate mapping key "approved_by"'),
    }));
    const plan = join(root, "plan.md");
    writeFileSync(plan, `---\n${grant.replace(/^  /gm, "")}---\n`);
    expect(checkPlan(root, plan, new SchemaSet(join(ASSETS, "schemas")))).toEqual([
      expect.objectContaining({ id: "PLAN-000", message: expect.stringContaining('duplicate mapping key "approved_by"') }),
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("explicit value indicators scan flow grants in epic and plan validation", () => {
  const root = mkdtempSync(join(tmpdir(), "constitution-explicit-value-"));
  try {
    cpSync(join(ASSETS, "fixtures/valid"), root, { recursive: true });
    const file = ".constitution/tasks/epics/EPIC-D-toc.yaml";
    const epic = join(root, file);
    const original = readFileSync(epic, "utf8");
    const duplicate = GRANT.replace("approved_by:", "approved_by: epic_lead, approved_by:");
    const plan = join(root, "plan.md");
    const schemas = new SchemaSet(join(ASSETS, "schemas"));
    for (const tag of ["", "!!seq "]) {
      const grant = (entry: string) => `? patches\n: ${tag}[${entry}]\n`;
      const epicWith = (entry: string) => original.replace("scope:\n", `scope:\n  ${grant(entry).replace(/\n/g, "\n  ").trimEnd()}\n`);
      writeFileSync(epic, epicWith(duplicate));
      expect(loadModel(root).findings).toContainEqual(expect.objectContaining({
        id: "YAML-001", file, message: expect.stringContaining('duplicate mapping key "approved_by"'),
      }));
      writeFileSync(plan, `---\n${grant(duplicate)}---\n`);
      expect(checkPlan(root, plan, schemas)).toEqual([
        expect.objectContaining({ id: "PLAN-000", message: expect.stringContaining('duplicate mapping key "approved_by"') }),
      ]);
      writeFileSync(epic, epicWith(GRANT));
      expect(loadModel(root).findings).toEqual([]);
      writeFileSync(plan, `---\n${grant(GRANT)}---\n`);
      expect(checkPlan(root, plan, schemas).some(({ id }) => id === "PLAN-000")).toBe(false);
      expect(splitFrontMatter(`---\n${grant(GRANT)}---\n`, plan).data).toEqual({ patches: [Bun.YAML.parse(GRANT)] });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("explicit values preserve flow line numbers and legitimate scalar content", () => {
  const duplicate = "{approved_by: epic_lead,\n   approved_by: wave_lead}";
  for (const prefix of ["? patches\n: [", "scope:\n  ? patches\n  : !!seq [", "? scope\n: {patches: ["]) {
    const suffix = prefix.startsWith("? scope") ? "]}" : "]";
    const text = `${prefix}${duplicate}${suffix}`;
    const line = prefix.startsWith("scope:") ? 3 : 2;
    expect(findDuplicateKey(text, "fixture")).toMatchObject({ key: "approved_by", firstLine: line, line: line + 1 });
  }
  const valid = "? text\n: |\n  {a: one, a: two}\n? quoted\n: \"value\"\n? nested\n: !!map {a: one, b: two}\n";
  expect(parseYaml(valid, "valid.yaml")).toEqual(Bun.YAML.parse(valid));
});

test("explicit scalar block keys share their mapping and preserve legitimate content", () => {
  for (const key of ["approved_by", "'approved_by'", '"approved\\u005fby"', "!!str approved_by", "&key approved_by"]) {
    const explicit = `? ${key} # comment\n: wave_lead`;
    expect(findDuplicateKey(`approved_by: epic_lead\n${explicit}`, "f.yaml")).toMatchObject({ key: "approved_by", firstLine: 1, line: 2 });
    expect(findDuplicateKey(`${explicit}\napproved_by: epic_lead`, "f.yaml")).toMatchObject({ key: "approved_by", firstLine: 1, line: 3 });
  }
  const valid = "? approved_by\n: wave_lead\nother:\n  ? approved_by\n  : epic_lead\ntext: |\n  ? approved_by\n  : a value\nquestion: '? approved_by'\n";
  expect(parseYaml(valid, "valid.yaml")).toEqual(Bun.YAML.parse(valid));
  expect(parseYaml("? arbitrary key # comment\n: value\n", "valid.yaml")).toEqual({ "arbitrary key": "value" });
});

test("ambiguous explicit keys cannot silently replace a patch approver", () => {
  const keys = ["?\n      approved_by\n    : wave_lead", "? |-\n      approved_by\n    : wave_lead", '? "approved_\\\n      by"\n    : wave_lead', "? [approved_by]\n    : wave_lead"];
  for (const key of keys) {
    const mapping = `approved_by: epic_lead\n    ${key}`;
    const grant = `patches:\n  - ${mapping}\n`;
    expect((Bun.YAML.parse(grant) as { patches: { approved_by: string }[] }).patches[0].approved_by).toBe("wave_lead");
    expect(() => parseYaml(grant, "plan.md")).toThrow("ambiguous key at line 3");
    expect(() => parseYaml(`scope:\n  ${grant.replace(/\n/g, "\n  ")}`, "epic.yaml")).toThrow("ambiguous key at line 4");
    const unrelated = grant.replace("patches:", "records:");
    expect(parseYaml(unrelated, "record.yaml")).toEqual(Bun.YAML.parse(unrelated));
  }
  for (const key of ["? [approved_by]", "[approved_by]", '? "approved_\\\n  by"']) {
    const grant = `patches: [{approved_by: epic_lead, ${key}: wave_lead}]`;
    expect((Bun.YAML.parse(grant) as { patches: { approved_by: string }[] }).patches[0].approved_by).toBe("wave_lead");
    expect(() => parseYaml(grant, "plan.md")).toThrow(/ambiguous key|duplicate mapping key/);
  }
  expect(parseYaml("patches: [{? approved_by: wave_lead}]", "plan.md")).toEqual({ patches: [{ approved_by: "wave_lead" }] });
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
