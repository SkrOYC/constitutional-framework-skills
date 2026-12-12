#!/usr/bin/env bun
// Copies the root VERSION into every skills/*/skill.yaml as metadata.version,
// the agentskills.io convention, and checks that each SKILL.md template emits it.
// skillprism renders each skill on its own during `add`, so a shared group
// variable cannot carry the version; every skill.yaml holds its own copy.
//
//   bun scripts/sync-skill-versions.ts          rewrite skill.yaml files
//   bun scripts/sync-skill-versions.ts --check  report drift, exit 1 on any
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const skillsDir = join(root, "skills");
const TEMPLATE_LINE = "  version: {{ metadata.version | yaml_str }}";
const check = process.argv.includes("--check");

const version = readFileSync(join(root, "VERSION"), "utf8").trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`VERSION must hold X.Y.Z, found ${JSON.stringify(version)}`);
  process.exit(1);
}

interface MetadataBlock { start: number; end: number; versionLine: number }

function findMetadata(lines: string[]): MetadataBlock | undefined {
  const start = lines.findIndex((l) => /^metadata:\s*$/.test(l));
  if (start === -1) return undefined;
  let end = start + 1;
  let versionLine = -1;
  while (end < lines.length && (/^\s+\S/.test(lines[end]) || lines[end].trim() === "")) {
    if (/^\s+version:/.test(lines[end])) versionLine = end;
    end++;
  }
  while (end > start + 1 && lines[end - 1].trim() === "") end--;
  return { start, end, versionLine };
}

function withVersion(text: string): string {
  const lines = text.split("\n");
  const entry = `  version: '${version}'`;
  const block = findMetadata(lines);
  if (block && block.versionLine !== -1) lines[block.versionLine] = entry;
  else if (block) lines.splice(block.end, 0, entry);
  else {
    const description = lines.findIndex((l) => /^description:/.test(l));
    lines.splice(description === -1 ? lines.length : description + 1, 0, "metadata:", entry);
  }
  return lines.join("\n");
}

function templateFrontmatter(path: string): string[] {
  const lines = readFileSync(path, "utf8").split("\n");
  if (lines[0] !== "---") return [];
  const close = lines.indexOf("---", 1);
  return close === -1 ? [] : lines.slice(1, close);
}

const problems: string[] = [];
let changed = 0;
const skills = readdirSync(skillsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(skillsDir, d.name, "skill.yaml")))
  .map((d) => d.name)
  .sort();

for (const name of skills) {
  const yamlPath = join(skillsDir, name, "skill.yaml");
  const current = readFileSync(yamlPath, "utf8");
  const next = withVersion(current);
  if (next !== current) {
    if (check) problems.push(`${name}/skill.yaml: metadata.version is not '${version}'`);
    else { writeFileSync(yamlPath, next); changed++; }
  }
  const frontmatter = templateFrontmatter(join(skillsDir, name, "SKILL.md"));
  const metadataAt = frontmatter.indexOf("metadata:");
  if (metadataAt === -1 || !frontmatter.slice(metadataAt + 1).includes(TEMPLATE_LINE)) {
    problems.push(`${name}/SKILL.md: frontmatter metadata does not emit \`${TEMPLATE_LINE.trim()}\``);
  }
}

for (const p of problems) console.error(p);
if (problems.length) process.exit(1);
console.log(check
  ? `${skills.length} skills carry metadata.version '${version}'`
  : `metadata.version '${version}': updated ${changed} of ${skills.length} skill.yaml files`);
