#!/usr/bin/env bun
import { YAML } from "bun";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const target = [
  "commit-push-open-pr", "conducting-spikes", "constitution-audit", "constitution-interview",
  "constitution-tooling", "defining-product-requirements", "designing-solution-architecture",
  "domain-expertise", "engineering-principles", "execute-epic-end-to-end", "execute-wave",
  "exploring-design-alternatives", "fixing-review-findings", "implementing-milestones",
  "operational-principles", "patching-constitution", "planning-engineering-execution",
  "pr-review-fix-loop", "reviewing-milestone-commits", "reviewing-pull-requests",
  "specifying-technical-implementation", "upgrading-constitution", "verification-principles",
];
const hostFiles: Record<string, string[]> = {
  "references/codex-claude-bridge.md": ["codex"],
  "scripts/ccbridge.ts": ["codex"],
  "scripts/ccbridge.test.ts": ["codex"],
  "references/devin-cli-headless.md": ["claude", "codex", "grok"],
  ...Object.fromEntries(["opencode", "agy-cloud", "gemini-app", "grok-bot"].map(host => [`references/${host}.md`, [host]])),
};
const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const reference = /\]\(([^)\s]+)\)|`([^`\s]*(?:references|assets|scripts)\/[\w./-]+\.(?:md|ts|json|sh)|(?:<skills-root>|~\/[^\s`]+)\/[\w-]+\/SKILL\.md)`/g;
const installed = /^(?:<skills-root>|~\/[^\s]+?\/(?:skills|workflows))\//;
const unfinished = /\{\{|\{%/;
const version = /^\d+\.\d+\.\d+$/;

interface Identity {
  name: string;
  description: string;
  metadata: { version: string };
}

function hasIdentity(value: unknown): value is Identity {
  return typeof value === "object" && value !== null
    && "name" in value && typeof value.name === "string"
    && "description" in value && typeof value.description === "string"
    && "metadata" in value && typeof value.metadata === "object" && value.metadata !== null
    && "version" in value.metadata && typeof value.metadata.version === "string";
}

function readIdentity(path: string, name: string, rendered: boolean): Identity {
  const raw = readFileSync(path, "utf8");
  const data: unknown = YAML.parse(rendered ? (header.exec(raw)?.[1] ?? "") : raw);
  if (!hasIdentity(data) || data.name !== name || !version.test(data.metadata.version)) {
    throw Error(`${path}: expected name ${name} and a semantic metadata.version`);
  }
  if (!data.description.trim() || Buffer.byteLength(data.description) > 500) {
    throw Error(`${path}: use a nonempty description within 500 bytes`);
  }
  return data;
}

function folders(dir: string): string[] {
  return readdirSync(dir, {withFileTypes: true})
    .filter(entry => entry.isDirectory() && !entry.name.startsWith("."))
    .map(entry => entry.name).sort();
}

function compareNames(path: string, expected: readonly string[], actual: string[]): void {
  const missing = expected.filter(name => !actual.includes(name));
  const extra = actual.filter(name => !expected.includes(name));
  if (missing.length || extra.length) {
    throw Error(`${path}: missing [${missing.join(", ")}], unexpected [${extra.join(", ")}]. Rebuild a clean catalog from the intended revision.`);
  }
}

function checkReferences(hostDir: string, skillDir: string, path: string, text: string): void {
  for (const match of text.matchAll(reference)) {
    const link = (match[1] ?? match[2]).split("#")[0];
    if (!link || link.startsWith("https://") || link.startsWith("http://")) continue;
    const remote = installed.test(link);
    if (match[2] && !remote && !/^(references|assets|scripts)\//.test(link)) continue;
    const base = remote ? hostDir : match[2] ? skillDir : dirname(path);
    const file = resolve(base, link.replace(installed, ""));
    if (relative(hostDir, file).startsWith("..") || !existsSync(file) || !statSync(file).isFile() || !statSync(file).size) {
      throw Error(`${path}: missing reference ${link}. Update the caller or ship the target in this harness.`);
    }
  }
}

export function checkCatalog(repo: string, dist: string, expected: readonly string[] = target): void {
  const config: unknown = YAML.parse(readFileSync(join(repo, "skillprism.yaml"), "utf8"));
  if (typeof config !== "object" || config === null || !("harnesses" in config)
    || !Array.isArray(config.harnesses) || !config.harnesses.length
    || !config.harnesses.every((h: unknown) => typeof h === "string" && /^[a-z0-9-]+$/.test(h))) {
    throw Error("Expected harness IDs in skillprism.yaml");
  }
  const source = join(repo, "skills");
  const names = folders(source);
  compareNames(source, expected, names);
  const entries = names.map(name => readIdentity(join(source, name, "skill.yaml"), name, false));
  for (const host of config.harnesses) {
    const hostDir = join(dist, host);
    compareNames(hostDir, names, folders(hostDir));
    for (const entry of entries) {
      const dir = join(hostDir, entry.name);
      const file = join(dir, "SKILL.md");
      const rendered = readIdentity(file, entry.name, true);
      if (entry.description !== rendered.description || entry.metadata.version !== rendered.metadata.version) {
        throw Error(`${file}: rebuild after a description or version change`);
      }
      for (const rel of readdirSync(dir, {recursive: true})) {
        const path = join(dir, rel);
        if (!statSync(path).isFile()) continue;
        if (path.endsWith(".j2")) throw Error(`${path}: template suffix survived rendering`);
        const text = readFileSync(path, "utf8");
        if (unfinished.test(text)) throw Error(`${path}: unresolved template expression`);
        if (path.endsWith(".md") && !rel.startsWith("assets/fixtures/")) checkReferences(hostDir, dir, path, text);
      }
    }
    const tooling = join(hostDir, "constitution-tooling");
    for (const [rel, hosts] of Object.entries(hostFiles)) {
      const file = join(tooling, rel);
      const present = existsSync(file);
      if (present !== hosts.includes(host) || (present && (!statSync(file).isFile() || !statSync(file).size))) {
        throw Error(`${file}: expected only in ${hosts.join(", ")}`);
      }
    }
  }
}

if (import.meta.main) {
  const [dir = join(root, "dist"), ...extra] = Bun.argv.slice(2);
  if (extra.length) throw Error("Usage: bun scripts/check-catalog.ts [rendered-root]");
  checkCatalog(root, resolve(dir));
  process.stdout.write(`Verified ${target.length} skills for all configured harnesses.\n`);
}
