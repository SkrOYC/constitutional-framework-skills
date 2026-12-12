#!/usr/bin/env bun
// Checks that every skills/*/skill.yaml declares its own semver under
// metadata.version (the agentskills.io convention) and that its SKILL.md
// template emits it in the frontmatter. Skills version independently of each
// other and of the framework's root VERSION; bump a skill's version when that
// skill changes.
//
//   bun scripts/check-skill-versions.ts   list versions, exit 1 on any problem
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const skillsDir = resolve(import.meta.dir, "..", "skills");
const TEMPLATE_LINE = "  version: {{ metadata.version | yaml_str }}";
const SEMVER = /^\d+\.\d+\.\d+$/;

function metadataVersion(yamlText: string): string | undefined {
  const lines = yamlText.split("\n");
  const start = lines.findIndex((l) => /^metadata:\s*$/.test(l));
  if (start === -1) return undefined;
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const match = /^\s+version:\s*(['"]?)([^'"\s]*)\1\s*$/.exec(line);
    if (match) return match[2];
  }
  return undefined;
}

function templateEmitsVersion(skillMd: string): boolean {
  const lines = skillMd.split("\n");
  if (lines[0] !== "---") return false;
  const close = lines.indexOf("---", 1);
  const frontmatter = close === -1 ? [] : lines.slice(1, close);
  const metadataAt = frontmatter.indexOf("metadata:");
  return metadataAt !== -1 && frontmatter.slice(metadataAt + 1).includes(TEMPLATE_LINE);
}

const skills = readdirSync(skillsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(skillsDir, d.name, "skill.yaml")))
  .map((d) => d.name)
  .sort();

const problems: string[] = [];
for (const name of skills) {
  const version = metadataVersion(readFileSync(join(skillsDir, name, "skill.yaml"), "utf8"));
  if (version === undefined) problems.push(`${name}/skill.yaml: no metadata.version`);
  else if (!SEMVER.test(version)) problems.push(`${name}/skill.yaml: metadata.version '${version}' is not X.Y.Z`);
  else console.log(`${name} ${version}`);
  if (!templateEmitsVersion(readFileSync(join(skillsDir, name, "SKILL.md"), "utf8"))) {
    problems.push(`${name}/SKILL.md: frontmatter metadata does not emit \`${TEMPLATE_LINE.trim()}\``);
  }
}

for (const p of problems) console.error(p);
process.exit(problems.length ? 1 : 0);
