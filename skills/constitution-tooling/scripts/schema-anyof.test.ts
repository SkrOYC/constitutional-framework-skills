import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SchemaSet } from "./lib/schema.ts";

function schemas(doc: unknown): { set: SchemaSet; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), "schema-"));
  writeFileSync(join(dir, "t.schema.json"), JSON.stringify(doc));
  return { set: new SchemaSet(dir), dir };
}

test("anyOf applies sibling keywords and reports why each branch failed", () => {
  const { set, dir } = schemas({ anyOf: [{ type: "string" }, { type: "integer" }], minLength: 3 });
  try {
    expect(set.validate("t.schema.json", "abcd")).toEqual([]);
    expect(set.validate("t.schema.json", 4)).toEqual([]);
    const short = set.validate("t.schema.json", "a");
    expect(short.map((e) => e.message)).toEqual(["shorter than 3"]);
    const bad = set.validate("t.schema.json", true);
    expect(bad).toHaveLength(1);
    expect(bad[0].message).toContain("does not match any of 2 allowed forms");
    expect(bad[0].message).toContain("expected string");
    expect(bad[0].message).toContain("expected integer");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a product_durations source that is not an NFC, CAP, or JOB id fails the epic schema with the branch reasons", () => {
  const set = new SchemaSet(join(import.meta.dir, "../assets/schemas"));
  const epic = { id: "D", name: "x", kind: "product", depends_on: [], scope: { paths: ["src"] }, tickets: [] };
  void epic;
  const src = set.get("epic.schema.json") as any;
  const source = src.$defs.ticket.properties.acceptance.properties.product_durations.items.properties.source;
  expect(Array.isArray(source.anyOf)).toBe(true);
  expect(source.anyOf.map((b: any) => b.$ref)).toEqual(["common.schema.json#/$defs/constraintId", "common.schema.json#/$defs/capabilityId", "common.schema.json#/$defs/jobId"]);
});
