#!/usr/bin/env bun
// Checks that every skills/*/skill.yaml declares its own semver under
// metadata.version (the agentskills.io convention), that its SKILL.md
// template emits it in the frontmatter, and that every skill changed since
// the last release has a higher version than it had there. Skills version
// independently of each other and of the framework's root VERSION.
//
//   bun scripts/check-skill-versions.ts               compare with the latest v* tag
//   bun scripts/check-skill-versions.ts --since REF   compare with REF instead
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const skillsDir = join(root, "skills");
const TEMPLATE_LINE = "  version: {{ metadata.version | yaml_str }}";
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
// Compare the first release after a move with its previous name. Runtime aliases aren't installed.
const previousNames = new Map([
  ["constitution-interview", "interview"],
  ["constitution-audit", "audit-improvements"],
  ["upgrading-constitution", "upgrading-constitution-repos"],
]);

function git(...args: string[]): { ok: boolean; out: string } {
  const run = Bun.spawnSync(["git", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  return { ok: run.exitCode === 0, out: run.stdout.toString().trim() };
}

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

function isNewer(candidate: string, baseline: string): boolean {
  const a = SEMVER.exec(candidate)!.slice(1).map(Number);
  const b = SEMVER.exec(baseline)?.slice(1).map(Number);
  if (!b) return true;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

function templateEmitsVersion(skillMd: string): boolean {
  const lines = skillMd.split("\n");
  if (lines[0] !== "---") return false;
  const close = lines.indexOf("---", 1);
  const frontmatter = close === -1 ? [] : lines.slice(1, close);
  const metadataAt = frontmatter.indexOf("metadata:");
  return metadataAt !== -1 && frontmatter.slice(metadataAt + 1).includes(TEMPLATE_LINE);
}

function resolveBaseline(): string | undefined {
  const at = process.argv.indexOf("--since");
  if (at !== -1) {
    const ref = process.argv[at + 1];
    if (!ref || !git("rev-parse", "--verify", "--quiet", `${ref}^{commit}`).ok) {
      console.error(`--since needs a commit-ish; got ${JSON.stringify(ref)}`);
      process.exit(2);
    }
    return ref;
  }
  const tag = git("describe", "--tags", "--abbrev=0", "--match", "v*", "HEAD");
  return tag.ok && tag.out ? tag.out : undefined;
}

function changedSince(baseline: string, name: string): boolean {
  const path = `skills/${name}`;
  const tracked = !git("diff", "--quiet", baseline, "--", path).ok;
  const untracked = git("ls-files", "--others", "--exclude-standard", "--", path).out !== "";
  return tracked || untracked;
}

const baseline = resolveBaseline();
const skills = readdirSync(skillsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(skillsDir, d.name, "skill.yaml")))
  .map((d) => d.name)
  .sort();

const problems: string[] = [];
for (const name of skills) {
  const version = metadataVersion(readFileSync(join(skillsDir, name, "skill.yaml"), "utf8"));
  if (!templateEmitsVersion(readFileSync(join(skillsDir, name, "SKILL.md"), "utf8"))) {
    problems.push(`${name}/SKILL.md: frontmatter metadata does not emit \`${TEMPLATE_LINE.trim()}\``);
  }
  if (version === undefined) { problems.push(`${name}/skill.yaml: no metadata.version`); continue; }
  if (!SEMVER.test(version)) { problems.push(`${name}/skill.yaml: metadata.version '${version}' is not X.Y.Z`); continue; }

  let status = "";
  if (baseline) {
    let released = git("show", `${baseline}:skills/${name}/skill.yaml`);
    const prior = previousNames.get(name);
    if (!released.ok && prior) released = git("show", `${baseline}:skills/${prior}/skill.yaml`);
    if (!released.ok) status = `(new since ${baseline})`;
    else if (changedSince(baseline, name)) {
      const before = metadataVersion(released.out) ?? "none";
      if (isNewer(version, before)) status = `(was ${before} at ${baseline})`;
      else problems.push(`${name}: changed since ${baseline} but metadata.version ${version} is not above ${before}; bump it`);
    }
  }
  console.log(`${name} ${version} ${status}`.trimEnd());
}

if (!baseline) console.log("no v* tag reachable from HEAD and no --since; skipped the bump check");
for (const p of problems) console.error(p);
process.exit(problems.length ? 1 : 0);
