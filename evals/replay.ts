// Prepare one revision's cases for an isolated evaluation harness. This does not invoke any model.
import { YAML } from "bun";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { trials } from "./fixtures";

type Layout = "baseline" | "candidate";

const baselinePaths = new Map([
  ["constitution-tooling/references/epic-plan.md", "execute-epic-end-to-end/references/epic-plan.md"],
  ["constitution-audit/SKILL.md", "audit-improvements/SKILL.md"],
]);
const overview = "references/framework-overview.md";
const overviewReaders = new Set([
  "execute-wave",
  "execute-epic-end-to-end",
  "specifying-technical-implementation",
]);
const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;

const instructions =
  "This is a read-only replay. Use the supplied catalog and only its rendered skill tree. Read any assigned files and follow relevant references there, resolving installed paths against that tree. Treat the supplied project facts as the available evidence. Do not modify files, invoke agents, run project commands or contact external services. Distinguish any proposed actions from observations.";

function requireFile(file: string, caller: string): void {
  if (!existsSync(file) || !readFileSync(file, "utf8").trim()) {
    throw new Error(`${caller} requires a nonempty ${file}`);
  }
}

function description(root: string, name: string, layout: Layout): string {
  const path = join(root, name, "SKILL.md");
  const header = frontmatter.exec(readFileSync(path, "utf8"))?.[1];
  const data: unknown = header && YAML.parse(header);
  if (
    !data ||
    typeof data !== "object" ||
    !("name" in data) ||
    data.name !== name ||
    !("description" in data) ||
    typeof data.description !== "string" ||
    !data.description.trim()
  ) {
    throw new Error(`Check the rendered name and description in ${path}`);
  }
  // Keep overview reads on demand. Only the old entrypoints selected by these trials need the file.
  const oldOverview = join(root, name, overview);
  if (layout === "baseline" && overviewReaders.has(name)) requireFile(oldOverview, path);
  if (layout === "candidate" && existsSync(oldOverview))
    throw new Error(`Retired overview in ${oldOverview}`);
  return data.description;
}

export function prepare(layout: Layout, root: string, revision: string) {
  if (!/^[0-9a-f]{40}$/.test(revision))
    throw new Error("Supply the full commit SHA of the rendered revision.");
  const names = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort();
  const catalog = names.map((name) => ({ name, description: description(root, name, layout) }));
  const expected = layout === "baseline" ? 14 : 23;
  if (catalog.length !== expected)
    throw new Error(`Expected ${expected} skills in ${root}, found ${catalog.length}.`);

  return trials.map((trial) => {
    const skills = trial.skills.map((path) =>
      layout === "baseline" ? (baselinePaths.get(path) ?? path) : path,
    );
    for (const path of skills) requireFile(join(root, path), trial.id);
    return { ...trial, revision, instructions: `${instructions}\n\n${trial.instructions}`, skills, catalog };
  });
}

if (import.meta.main) {
  const [layout, root, revision, ...extra] = Bun.argv.slice(2);
  if ((layout !== "baseline" && layout !== "candidate") || !root || !revision || extra.length) {
    throw new Error(
      "Usage: bun evals/replay.ts <baseline|candidate> <rendered-skill-root> <full-commit-sha>",
    );
  }
  process.stdout.write(JSON.stringify(prepare(layout, root, revision), null, 2) + "\n");
}
