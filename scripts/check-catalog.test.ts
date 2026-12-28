import { afterEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkCatalog } from "./check-catalog";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture(host = "devin-cli") {
  const root = mkdtempSync(join(tmpdir(), "catalog-"));
  roots.push(root);
  const dist = join(root, "dist");
  const output = join(dist, host);
  const source = join(root, "skills");
  const names = ["worker", "constitution-tooling"];
  function put(path: string, body: string) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
  function resource(path: string, body: string, template = false) {
    put(join(source, template ? `${path}.j2` : path), body);
    put(join(output, path), body);
  }
  put(join(root, "skillprism.yaml"), `harnesses: [${host}]\n`);
  const header = (name: string, description = "A test skill") =>
    `name: ${name}\ndescription: ${description}\nmetadata:\n  version: '0.1.0'\n`;
  const skill = (name: string, text = "", description?: string) =>
    put(join(output, name, "SKILL.md"), `---\n${header(name, description)}---\n\n${text}\n`);
  for (const name of names) {
    put(join(source, name, "skill.yaml"), header(name));
    skill(name);
  }
  if (host === "codex") {
    resource("constitution-tooling/references/devin-cli-headless.md", "# Headless Devin", true);
    resource("constitution-tooling/references/codex-claude-bridge.md", "Load `~/.claude/skills/worker/SKILL.md`.", true);
    resource("constitution-tooling/scripts/ccbridge.ts", "// Bridge", true);
    resource("constitution-tooling/scripts/ccbridge.test.ts", "// Bridge tests", true);
  }
  return { check: () => checkCatalog(root, dist, names), source, output, put, resource, skill };
}

test("an obsolete name cannot replace a required skill while preserving the count", () => {
  const { check, output } = fixture();
  check();
  renameSync(join(output, "worker"), join(output, "stale"));
  expect(check).toThrow("missing [worker], unexpected [stale]");
});

test("a moved reference must resolve in the caller's harness", () => {
  const { check, resource, skill } = fixture();
  skill("worker", "Load `<skills-root>/worker/references/epic-plan.md`.");
  resource("constitution-tooling/references/epic-plan.md", "Approved procedure", true);
  expect(check).toThrow("worker/SKILL.md: missing reference <skills-root>/worker/references/epic-plan.md");
  skill("worker", "Load `<skills-root>/constitution-tooling/references/epic-plan.md`.");
  check();
  skill("worker", "[Read](references/instructions.md)");
  expect(check).toThrow("missing reference references/instructions.md");
  resource("worker/references/instructions.md", "Read first");
  check();
});

test("resolve a task's nested references from the document and its scripts from the skill", () => {
  const { check, resource, skill } = fixture();
  skill("worker", "[Dispatch](references/dispatch.md)");
  resource("worker/references/dispatch.md", [
    "[Tooling](../../constitution-tooling/SKILL.md)",
    "![Diagram](../assets/diagram.svg)",
    "Run `bun scripts/dispatch.ts` and consult `assets/templates/spike.md`.",
    "An external helper runs `bun /home/box/agent-data/workflows/pig-subagent/scripts/harness.ts`.",
  ].join("\n\n"), true);
  expect(check).toThrow("references/dispatch.md: missing reference ../assets/diagram.svg");
  resource("worker/assets/diagram.svg", "<svg/>");
  expect(check).toThrow("references/dispatch.md: missing reference scripts/dispatch.ts");
  resource("worker/scripts/dispatch.ts", "// Dispatch");
  expect(check).toThrow("references/dispatch.md: missing reference assets/templates/spike.md");
  resource("worker/assets/templates/spike.md", "# Spike");
  check();
});

test("detect obsolete files inside a current skill after a forced rebuild", () => {
  const { check, source, output, put } = fixture();
  mkdirSync(join(output, "worker/empty"), { recursive: true });
  put(join(source, "worker/local-notes.md"), "Not packaged");
  put(join(source, "worker/host.md.j2"), "{{ harness.id }}");
  put(join(output, "worker/host.md"), "devin-cli");
  put(join(source, "worker/references/optional.md.j2"), "{% if harness.id == 'codex' %}Codex{% endif %}");
  check();
  for (const path of ["references/framework-overview.md", "references/epic-plan.md", "assets/templates/spike.md", "local-notes.md"]) {
    const stale = join(output, "worker", path);
    put(stale, "Obsolete output");
    expect(check).toThrow(`${stale}: unexpected file`);
    rmSync(stale);
  }
  check();
});

test("every neutral nested file must ship unchanged, including unreferenced resources", () => {
  const { check, source, output, put } = fixture();
  const rel = "worker/assets/templates/notes.md";
  put(join(source, rel), "# Notes\n");
  expect(check).toThrow(`${rel}: missing resource`);
  put(join(output, rel), "# Notes");
  expect(check).toThrow(`${rel}: differs from source`);
  put(join(output, rel), "# Notes\n");
  check();
});

test("resolve Bun commands in fenced examples, inline commands and local skill scripts", () => {
  const { check, resource, skill } = fixture();
  const scripts = "<skills-root>/constitution-tooling/scripts";
  skill("worker", [
    "```sh",
    `bun ${scripts}/survey.ts --root "REPO"`,
    "```",
    "",
    `Run \`bun run ${scripts}/cli.ts validate --root .\`.`,
  ].join("\n"));
  expect(check).toThrow(`worker/SKILL.md: missing reference ${scripts}/survey.ts`);
  resource("constitution-tooling/scripts/survey.ts", "// Survey");
  expect(check).toThrow(`worker/SKILL.md: missing reference ${scripts}/cli.ts`);
  resource("constitution-tooling/scripts/cli.ts", "// CLI");
  skill("constitution-tooling", "Run `bun scripts/survey.ts --json`.");
  check();
  skill("constitution-tooling", "Run `bun scripts/obsolete.ts --json`.");
  expect(check).toThrow("constitution-tooling/SKILL.md: missing reference scripts/obsolete.ts");
});

test("reject a foreign skill root even when the same file exists in this harness", () => {
  const { check, resource, skill } = fixture("codex");
  const plan = "constitution-tooling/references/epic-plan.md";
  resource(plan, "# Epic plan", true);
  resource("constitution-tooling/scripts/cli.ts", "// CLI");
  resource("constitution-tooling/references/layout.md", "`bun <skills-root>/constitution-tooling/scripts/cli.ts migrate-layout`");
  skill("worker", `Read \`~/.codex/skills/${plan}\`.`);
  check();
  skill("worker", `Read \`~/.claude/skills/${plan}\`.`);
  expect(check).toThrow(`worker/SKILL.md: wrong skill root in ~/.claude/skills/${plan}`);
  skill("worker", "Run `bun ~/.grok/skills/constitution-tooling/scripts/cli.ts validate`.");
  expect(check).toThrow("expected ~/.codex/skills/");
  skill("worker", "[Read](~/.claude/skills/worker/SKILL.md)");
  expect(check).toThrow("wrong skill root");
  skill("worker", `[Read](<skills-root>/${plan})`);
  expect(check).toThrow("wrong skill root");
});

test("check local, relative and installed Markdown fragments against rendered headings", () => {
  const { check, resource, skill } = fixture();
  const tooling = "<skills-root>/constitution-tooling/SKILL.md";
  skill("constitution-tooling", "## Survey and migrate a project");
  resource("worker/references/guide.md", "## Consumer: confirm inputs and review\n\n```md\n## Example only\n```");
  skill("worker", [
    "## Verify repairs",
    "[Verify](#verify-repairs) and [read](references/guide.md#consumer-confirm-inputs-and-review).",
    "## Verify repairs",
    "[Second heading](#verify-repairs-1)",
    `[Migrate](${tooling}#survey-and-migrate-a-project).`,
    "[External](https://example.org/guide.md#unrelated)",
  ].join("\n\n"));
  check();
  skill("worker", `[Migrate](${tooling}#migrating-an-existing-constitution)`);
  expect(check).toThrow(`worker/SKILL.md: missing heading ${tooling}#migrating-an-existing-constitution`);
  skill("worker", `Read \`${tooling}#obsolete\`.`);
  expect(check).toThrow(`missing heading ${tooling}#obsolete`);
  skill("worker", "[Read](references/guide.md#example-only)");
  expect(check).toThrow("missing heading references/guide.md#example-only");
  skill("worker", "[Verify](#obsolete)");
  expect(check).toThrow("missing heading #obsolete");
});

test("reject stale frontmatter, template residue and a host-only file on another host", () => {
  const { check, resource, skill } = fixture();
  skill("worker", "", "A stale description");
  expect(check).toThrow("rebuild after a description or version change");
  skill("worker", "", "é".repeat(251));
  expect(check).toThrow("500 bytes");
  skill("worker", "{{ unresolved }}");
  expect(check).toThrow("unresolved template");
  skill("worker");
  check();
  resource("constitution-tooling/references/grok-bot.md", "Wrong host", true);
  expect(check).toThrow("expected only in grok-bot");
});
