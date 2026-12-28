#!/usr/bin/env bun
import { YAML } from "bun";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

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
const homeRoots = new Map([
  ["claude", "~/.claude/skills/"],
  ["codex", "~/.codex/skills/"],
  ["grok", "~/.grok/skills/"],
  ["antigravity", "~/.gemini/antigravity-cli/skills/"],
]);
const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const installed = /^(?:<skills-root>|(?:~|\$HOME)\/[\w./-]+?\/(?:skills|workflows))\//;
const localResource = /^(?:\.\/)?(?:references|assets|scripts)\//;
const literalFile = /^[\w.-]+\/[\w./-]+\.\w+(?:#\S+)?$/;
const bunCommand = /(?:^|\s)bun[ \t]+(?:run[ \t]+)?["']?([^\s"';|&]+)/g;
const peerSkill = /^~\/\.claude\/skills\/[\w-]+\/SKILL\.md$/;
const external = /^https?:\/\//i;
const harnessId = /^[a-z0-9-]+$/;
const unfinished = /\{\{|\{%/;
const version = /^\d+\.\d+\.\d+$/;

interface Identity {
  name: string;
  description: string;
  metadata: { version: string };
}

function hasIdentity(value: unknown): value is Identity {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    && "name" in value && typeof value.name === "string"
    && "description" in value && typeof value.description === "string"
    && "metadata" in value && typeof value.metadata === "object" && value.metadata !== null && !Array.isArray(value.metadata)
    && "version" in value.metadata && typeof value.metadata.version === "string";
}

function hasHarnesses(value: unknown): value is { harnesses: string[] } {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    && "harnesses" in value && Array.isArray(value.harnesses) && value.harnesses.length > 0
    && value.harnesses.every((host: unknown) => typeof host === "string" && harnessId.test(host));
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

function files(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter(rel => statSync(join(dir, rel)).isFile());
}

// A null entry is rendered. Nested neutral files are copied byte-for-byte.
function sourceResources(dir: string): Map<string, Buffer | null> {
  const resources = new Map<string, Buffer | null>([["SKILL.md", null]]);
  for (const rel of files(dir)) {
    if (rel.endsWith(".j2")) resources.set(rel.slice(0, -3), null);
    else if (rel.includes("/")) resources.set(rel, readFileSync(join(dir, rel)));
  }
  return resources;
}

function compareNames(path: string, expected: readonly string[], actual: string[]): void {
  const missing = expected.filter(name => !actual.includes(name));
  const extra = actual.filter(name => !expected.includes(name));
  if (missing.length || extra.length) {
    throw Error(`${path}: missing [${missing.join(", ")}], unexpected [${extra.join(", ")}]. Rebuild a clean catalog from the intended revision.`);
  }
}

function hasHeading(file: string, fragment: string): boolean {
  let found = false;
  Bun.markdown.render(readFileSync(file, "utf8").replace(header, ""), {
    heading: (_, { id }) => {
      if (id === fragment) found = true;
      return "";
    },
  }, { headings: { ids: true } });
  return found;
}

function checkReferences(hostDir: string, skillDir: string, path: string, text: string): void {
  const host = basename(hostDir);
  const caller = relative(hostDir, path);
  const expected = homeRoots.get(host) ?? "<skills-root>/";
  const references: { href: string; base: string }[] = [];

  function collectLink(href: string): void {
    if (!external.test(href)) references.push({ href: decodeURIComponent(href), base: dirname(path) });
  }

  function collectResource(href: string): void {
    if (!literalFile.test(href.replace(installed, ""))) return;
    if (installed.test(href) || href.startsWith(`${basename(skillDir)}/`)) {
      references.push({ href, base: hostDir });
    } else if (localResource.test(href)) {
      references.push({ href, base: skillDir });
    }
  }

  function collectCommands(code: string): string {
    for (const [, script] of code.matchAll(bunCommand)) {
      if (script) collectResource(script);
    }
    return code;
  }

  // In a Markdown destination, literal angle brackets delimit the URL.
  const markdown = text.replace(header, "").replaceAll("](<skills-root>/", "](%3Cskills-root%3E/");
  Bun.markdown.render(markdown, {
    link: (label, { href }) => {
      collectLink(href);
      return label;
    },
    image: (label, { src }) => {
      collectLink(src);
      return label;
    },
    code: collectCommands,
    codespan: code => {
      collectResource(code);
      return collectCommands(code);
    },
  });

  for (const { href, base } of references) {
    const [link = "", fragment] = href.split("#");
    const prefix = installed.exec(link)?.[0];
    // The shared layout uses a placeholder. Only the bridge directs Claude to its own entrypoint.
    const shared = caller === "constitution-tooling/references/layout.md" && prefix === "<skills-root>/";
    const peer = host === "codex" && caller === "constitution-tooling/references/codex-claude-bridge.md" && peerSkill.test(link);
    if (prefix && prefix.replace("$HOME", "~") !== expected && !shared && !peer) {
      throw Error(`${path}: wrong skill root in ${href}. For ${host}, expected ${expected}`);
    }
    const file = link ? resolve(prefix ? hostDir : base, link.replace(installed, "")) : path;
    const stat = relative(hostDir, file).startsWith("..") ? undefined : statSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile() || !stat.size) {
      throw Error(`${path}: missing reference ${href}. Update the caller or ship the target in this harness.`);
    }
    if (fragment && file.endsWith(".md") && !hasHeading(file, fragment)) {
      throw Error(`${path}: missing heading ${href}. Update the link to a heading in the rendered file.`);
    }
  }
}

export function checkCatalog(repo: string, dist: string, expected: readonly string[] = target): void {
  const config: unknown = YAML.parse(readFileSync(join(repo, "skillprism.yaml"), "utf8"));
  if (!hasHarnesses(config)) {
    throw Error("Expected harness IDs in skillprism.yaml");
  }
  const source = join(repo, "skills");
  const names = folders(source);
  compareNames(source, expected, names);
  const entries = names.map(name => ({
    ...readIdentity(join(source, name, "skill.yaml"), name, false),
    resources: sourceResources(join(source, name)),
  }));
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
      const remaining = new Map(entry.resources);
      for (const rel of files(dir)) {
        const path = join(dir, rel);
        if (path.endsWith(".j2")) throw Error(`${path}: template suffix survived rendering`);
        const original = remaining.get(rel);
        if (original === undefined) {
          throw Error(`${path}: unexpected file. Rebuild into an empty output directory to remove obsolete resources.`);
        }
        remaining.delete(rel);
        const bytes = readFileSync(path);
        if (original !== null && !original.equals(bytes)) {
          throw Error(`${path}: differs from source. Rebuild the catalog from the intended revision.`);
        }
        const text = bytes.toString("utf8");
        if (unfinished.test(text)) throw Error(`${path}: unresolved template expression`);
        if (path.endsWith(".md") && !rel.startsWith("assets/fixtures/")) checkReferences(hostDir, dir, path, text);
      }
      for (const [rel, original] of remaining) {
        if (original !== null) throw Error(`${join(dir, rel)}: missing resource. Rebuild the catalog from the intended revision.`);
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
