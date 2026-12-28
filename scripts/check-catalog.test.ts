import { afterEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkCatalog } from "./check-catalog";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "catalog-"));
  roots.push(root);
  const host = "devin-cli";
  const dist = join(root, "dist");
  const output = join(dist, host);
  const names = ["worker", "constitution-tooling"];
  function put(path: string, body: string) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
  put(join(root, "skillprism.yaml"), "harnesses: [devin-cli]\n");
  const header = (name: string, description = "A test skill") =>
    `name: ${name}\ndescription: ${description}\nmetadata:\n  version: '0.1.0'\n`;
  const skill = (name: string, text = "", description?: string) =>
    put(join(output, name, "SKILL.md"), `---\n${header(name, description)}---\n\n${text}\n`);
  for (const name of names) {
    put(join(root, "skills", name, "skill.yaml"), header(name));
    skill(name);
  }
  return { check: () => checkCatalog(root, dist, names), output, put, skill };
}

test("an obsolete name cannot replace a required skill while preserving the count", () => {
  const { check, output } = fixture();
  check();
  renameSync(join(output, "worker"), join(output, "stale"));
  expect(check).toThrow("missing [worker], unexpected [stale]");
});

test("a moved reference must resolve in the caller's harness", () => {
  const { check, output, put, skill } = fixture();
  skill("worker", "Load `<skills-root>/worker/references/epic-plan.md`.");
  put(join(output, "constitution-tooling/references/epic-plan.md"), "Approved procedure");
  expect(check).toThrow("worker/SKILL.md: missing reference <skills-root>/worker/references/epic-plan.md");
  skill("worker", "Load `<skills-root>/constitution-tooling/references/epic-plan.md`.");
  check();
  skill("worker", "[Read](references/instructions.md)");
  expect(check).toThrow("missing reference references/instructions.md");
  put(join(output, "worker/references/instructions.md"), "Read first");
  check();
});

test("reject stale frontmatter, template residue and a host-only file on another host", () => {
  const { check, output, put, skill } = fixture();
  skill("worker", "", "é".repeat(251));
  expect(check).toThrow("500 bytes");
  skill("worker", "{{ unresolved }}");
  expect(check).toThrow("unresolved template");
  skill("worker");
  check();
  put(join(output, "constitution-tooling/references/grok-bot.md"), "Wrong host");
  expect(check).toThrow("expected only in grok-bot");
});
