// migrate-layout: convert the pre-v0.1.0 Stage 1 layout (.constitution/prd/, schema_version 1) to the current one
// (.constitution/product/, schema_version 2). It is the only command that reads a legacy prd tree, structured or
// markdown-only, and it edits files only: the upgrade workflow owns branches, commits, and review.
//
// The rewrite is class-aware, never one global replacement. Every file under .constitution is classified by its
// destination path, and each class gets only the passes that are safe for it:
//   - machine references (schema enums, changelog upstream keys, record/blocks paths) are migrated wherever they are live;
//   - operational prose (exact `.constitution/prd/` and `prd/<file>` paths) is rewritten in current stage files only;
//   - historical records (completed epics' prose, evidence, interview contents, changelog prose, spikes, research) are
//     left byte-for-byte and listed, so the owner can see what still says `prd` and why.
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { runChecks } from "./checks.ts";
import { migrateLinkDestination, protectLinks } from "./migrate-layout-links.ts";
import { detectStage1Layout, isReconciliationReport, loadModel, type Finding } from "./model.ts";
import { SchemaSet } from "./schema.ts";

export class LayoutMigrationError extends Error {}

/** One rewritten or reported occurrence. `path` is repo-relative and uses the post-migration name. */
export type LayoutItem = { path: string; line?: number; field?: string; before?: string; after?: string; class?: string };

export type LayoutMigration = {
  dry_run: boolean;
  root: string;
  rewritten_machine_references: LayoutItem[];
  renamed_files: LayoutItem[];
  rewritten_operational_text: LayoutItem[];
  preserved_historical_references: LayoutItem[];
  external_references: LayoutItem[];
  warnings: string[];
  /** Full validate findings on the migrated tree, other than STR-008; errors here predate the layout change. */
  post_move_validation: Finding[];
};

type Policy = {
  /** `stage: prd` and `directory: prd` schema values. */
  enums?: boolean;
  /** Whole-scalar `prd/...` paths: `record`, `blocks`, `applied_by`, requirement refs. "record" limits it to `record:` fields. */
  machine?: boolean | "record";
  /** Exact path references inside prose and scalar text. */
  operational?: boolean;
  /** `-interview-prd.md` filenames, the target of the interview report rename. */
  filenames?: boolean;
  /** changelog `upstream.prd` keys. */
  upstream?: boolean;
  /** constitution.yaml `schema_version: 1`. */
  schema?: boolean;
  /** Keys whose block is a recorded ruling, left alone even in an otherwise live file. */
  skipKeys?: string[];
};

const NONE: Policy = {};
const FULL: Policy = { enums: true, machine: true, operational: true, filenames: true };

/** Stage 1 names that may follow a bare `prd/` in prose; extended with whatever the legacy tree actually contains. */
const DEFAULT_STEMS = ["actors", "vision", "domain-model", "jobs", "capabilities", "constraints", "glossary", "changelog", "out-of-scope"];

const posix = (p: string): string => p.split(sep).join("/");

/** Classifies a destination path (relative to .constitution/, posix) into a report class and the passes that apply. */
export function classify(rel: string): { cls: string; policy: Policy } {
  const isYaml = /\.ya?ml$/.test(rel);
  const isMd = rel.endsWith(".md");
  const [top, second] = rel.split("/");
  if (rel === "constitution.yaml") return { cls: "constitution", policy: { schema: true } };
  if (isYaml && /^(product|architecture|tech-spec|tasks)\/changelog\.yaml$/.test(rel)) return { cls: "changelog-prose", policy: { upstream: true } };
  if (top === "tasks" && (second === "completed" || second === "archived")) {
    // Epic narrative is history, but its closeout carries schema-controlled enums and machine record paths.
    return { cls: second === "completed" ? "completed-epic" : "archived-epic", policy: isYaml ? { enums: true, machine: "record" } : NONE };
  }
  if (top === "evidence") return { cls: "evidence", policy: NONE };
  if (top === "spikes") return { cls: "spike", policy: NONE };
  if (top === "research") return { cls: "research", policy: NONE };
  if (top === "reports") {
    const name = rel.slice("reports/".length);
    if (/^[^/]*-interview-[^/]*\.md$/.test(name)) return { cls: "interview-report", policy: NONE };
    if (isReconciliationReport(name)) return { cls: "reconciliation-prose", policy: { enums: true } };
    if (isYaml && /^open-decisions\.ya?ml$/.test(name)) return { cls: "open-decisions", policy: { ...FULL, skipKeys: ["ruling"] } };
    if (isMd && /open-decisions\.md$/.test(name)) return { cls: "open-decisions", policy: { operational: true, filenames: true } };
    return { cls: "report", policy: NONE };
  }
  if (isYaml || isMd) return { cls: "current", policy: isMd ? { operational: true, filenames: true, machine: true, enums: true } : FULL };
  return { cls: "current-other", policy: NONE };
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Walks `dir` and returns file paths relative to it, in a stable order. */
function walk(dir: string, base: string = dir): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, base));
    else if (e.isFile()) out.push(relative(base, p));
  }
  return out;
}

const isBinary = (buf: Buffer): boolean => buf.subarray(0, 8000).includes(0);

/** The YAML key that owns line `i`: the last `key:` before `col` on the line, else the nearest less-indented parent key. */
function fieldOf(lines: string[], i: number, col: number): string | undefined {
  const keys = [...lines[i].slice(0, col).matchAll(/([A-Za-z_][\w-]*):(?=\s|$)/g)];
  if (keys.length) return keys[keys.length - 1][1];
  const indent = lines[i].length - lines[i].trimStart().length;
  for (let j = i - 1; j >= 0; j--) {
    const m = /^(\s*)(?:-\s+)?([A-Za-z_][\w-]*):\s*$/.exec(lines[j]);
    if (m && m[1].length < indent) return m[2];
  }
  return undefined;
}

const tokenAt = (line: string, from: number): string => /^[^\s,\]}"'`)]*/.exec(line.slice(from))![0].replace(/[.;:]+$/, "");

const BLOCK_SCALAR_HEADER = /^( *(?:- +)*)(?:("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^#:'"|>][^:#]*?):[ \t]+)?(?:[&!]\S+[ \t]+)*[|>]([1-9][+-]?|[+-][1-9]?)?[ \t]*(?:#.*)?\r?$/;

/** Locate block scalar text and its Markdown indentation without changing any YAML whitespace. */
function blockScalarIndents(lines: string[], isYaml: (line: number) => boolean): Map<number, number> {
  const indents = new Map<number, number>();
  let scalar: { column: number; contentIndent?: number } | undefined;
  for (const [i, line] of lines.entries()) {
    if (!isYaml(i)) {
      scalar = undefined;
      continue;
    }
    if (scalar) {
      const trimmed = line.trimStart();
      const indent = line.length - trimmed.length;
      const minimum = scalar.contentIndent ?? scalar.column + 1;
      if (!trimmed || indent >= minimum) {
        if (trimmed) scalar.contentIndent ??= indent;
        indents.set(i, scalar.contentIndent ?? minimum);
        continue;
      }
      scalar = undefined;
    }
    const [, prefix, key, indicator] = BLOCK_SCALAR_HEADER.exec(line) ?? [];
    if (prefix === undefined) continue;
    const dash = prefix.lastIndexOf("-");
    const column = key ? prefix.length : dash;
    const explicit = Number(indicator?.match(/[1-9]/)?.[0] ?? 0);
    scalar = { column, contentIndent: explicit ? Math.max(0, column) + explicit : undefined };
  }
  return indents;
}

/** Keys with preserved values can own indented lines or an indentless sequence. */
function skippedYamlLines(lines: string[], isYaml: (line: number) => boolean, prose: ReadonlyMap<number, number>, keys: string[] = []): Set<number> {
  const excluded = new Set<number>();
  if (!keys.length) return excluded;
  let skipped: { keyColumn: number; sequenceAtKeyColumn: boolean } | undefined;
  for (const [i, line] of lines.entries()) {
    if (!isYaml(i)) {
      skipped = undefined;
      continue;
    }
    const content = line.trimEnd();
    if (skipped) {
      const trimmed = content.trimStart();
      const indent = content.length - trimmed.length;
      const sequence = skipped.sequenceAtKeyColumn && indent === skipped.keyColumn && /^-(\s|$)/.test(trimmed);
      if (!trimmed || indent > skipped.keyColumn || sequence) {
        excluded.add(i);
        continue;
      }
      skipped = undefined;
    }
    if (prose.has(i)) continue;
    const key = /^(\s*(?:-\s+)?)([A-Za-z_][\w-]*):(?=\s|$)\s*(.*)$/.exec(content);
    const [, prefix, name, inline] = key ?? [];
    if (prefix !== undefined && name && keys.includes(name)) {
      skipped = { keyColumn: prefix.length, sequenceAtKeyColumn: !inline || inline.startsWith("#") };
      excluded.add(i);
    }
  }
  return excluded;
}

type Counters = { machine: LayoutItem[]; operational: LayoutItem[]; warnings?: string[] };

/** Rewrites one file's text under `policy`. Returns the new text; every change is appended to `out`. */
export function rewriteText(text: string, rel: string, policy: Policy, stems: string[], out: Counters): string {
  if (!policy.enums && !policy.machine && !policy.operational && !policy.filenames && !policy.upstream && !policy.schema) return text;
  const source = text.split("\n");
  const isMd = rel.endsWith(".md");
  // Markdown carries YAML only in its front matter; the body is prose.
  let fmEnd = -1;
  if (isMd && source[0]?.trimEnd() === "---") {
    const end = source.findIndex((l, i) => i > 0 && l.trimEnd() === "---");
    if (end > 0) fmEnd = end;
  }
  const stemAlt = [...new Set(stems)].map(escapeRe).join("|");
  const bare = new RegExp(`(?<![\\w./-])prd\\/(?=(?:${stemAlt})(?![\\w-])|(?![\\w.-]))`, "g");
  const machine = /((?:^\s*-\s+|:\s+|\[\s*|,\s*|["']))((?:\.constitution\/)?prd\/[^\s,\]}"'#]*(?:#[^\s,\]}"']*)?)(?=\s*(?:,|\]|\}|["']|$))/g;
  const note = (kind: "machine" | "operational", i: number, before: string, after: string, field?: string) => {
    const item: LayoutItem = { path: `.constitution/${rel}`, line: i + 1, before, after };
    if (field) item.field = field;
    out[kind].push(item);
  };
  const isYaml = (i: number) => !isMd || (fmEnd > 0 && i > 0 && i < fmEnd);
  const scalarIndents = blockScalarIndents(source, isYaml);
  const skipped = skippedYamlLines(source, isYaml, scalarIndents, policy.skipKeys);
  const { lines, restore } = protectLinks(source, {
    markdownIndent: (i) => isYaml(i) ? scalarIndents.get(i) : 0,
    excluded: skipped,
    rewrite: (before, i) => {
      if (!policy.operational) return before;
      const { after, review } = migrateLinkDestination(rel, before, policy.filenames === true);
      if (before !== after) note("operational", i, before, after);
      if (review) out.warnings?.push(
        `Review encoded live legacy destination ${JSON.stringify(before)} at .constitution/${rel}:${i + 1}. The migrated target is ${review} relative to the repository root.`,
      );
      return after;
    },
  });
  let upstreamIndent = -1;
  for (const [i, original] of lines.entries()) {
    if (skipped.has(i)) continue;
    let line = original;
    const yamlLine = isYaml(i) && !scalarIndents.has(i);
    const sourceLine = source[i] ?? "";
    const indent = sourceLine.length - sourceLine.trimStart().length;

    if (policy.schema && yamlLine) {
      line = line.replace(/^(schema_version:\s*)1(?=\s*(?:#.*)?\r?$)/, (_m, pre: string) => {
        out.machine.push({ path: `.constitution/${rel}`, line: i + 1, field: "schema_version", before: "1", after: "2" });
        return `${pre}2`;
      });
    }
    if (policy.upstream && yamlLine) {
      if (upstreamIndent >= 0) {
        if (line.trim() && indent <= upstreamIndent) upstreamIndent = -1;
        else line = line.replace(/^(\s+)prd(?=\s*:)/, (_m, pre: string) => {
          out.machine.push({ path: `.constitution/${rel}`, line: i + 1, field: "upstream.prd", before: "prd", after: "product" });
          return `${pre}product`;
        });
      }
      line = line.replace(/(\bupstream:\s*\{)([^}]*)(\})/, (_m, a: string, body: string, c: string) =>
        a + body.replace(/(^|,)(\s*)prd(?=\s*:)/g, (_n, sep: string, ws: string) => {
          out.machine.push({ path: `.constitution/${rel}`, line: i + 1, field: "upstream.prd", before: "prd", after: "product" });
          return `${sep}${ws}product`;
        }) + c);
      if (/^(\s*)(?:-\s+)?upstream:\s*$/.test(line)) upstreamIndent = indent + (/^\s*-\s/.test(line) ? 2 : 0);
    }
    if (policy.enums && yamlLine) {
      line = line.replace(/((?:^\s*(?:-\s+)?|[{,]\s*)(stage|directory):\s*)(["']?)prd\3(?![\w-])/g, (_m, pre: string, key: string, q: string, off: number) => {
        out.machine.push({ path: `.constitution/${rel}`, line: i + 1, field: key, before: "prd", after: "product" });
        return `${pre}${q}product${q}`;
      });
    }
    if (policy.machine && yamlLine) {
      line = line.replace(machine, (m: string, pre: string, token: string, off: number) => {
        if (policy.machine === "record" && fieldOf(lines, i, off + pre.length) !== "record") return m;
        const fixed = token.replace(/^(\.constitution\/)?prd\//, (_x, c?: string) => `${c ?? ""}product/`);
        note("machine", i, restore(token), restore(fixed), fieldOf(lines, i, off + pre.length));
        return pre + fixed;
      });
    }
    if (policy.filenames) {
      line = line.replace(/(?:[a-z][\w+.-]*:)?\/\/[^\s]+|-interview-prd\.md/gi, (m: string, off: number) => {
        if (m !== "-interview-prd.md") return m;
        const before = (/[^\s,\]}"'`([]*$/.exec(line.slice(0, off))![0]) + "-interview-prd.md";
        const after = before.replace("-interview-prd.md", "-interview-product.md");
        note(yamlLine ? "machine" : "operational", i, restore(before), restore(after), yamlLine ? fieldOf(lines, i, off) : undefined);
        return "-interview-product.md";
      });
    }
    if (policy.operational) {
      const prose = (text: string) => {
        const full = text.replace(/\.constitution\/prd(?![\w-])/g, (m: string, off: number) => {
          const token = tokenAt(text, off);
          note("operational", i, restore(token), restore(token.replace(".constitution/prd", ".constitution/product")));
          return ".constitution/product";
        });
        return full.replace(bare, (m: string, off: number) => {
          const token = tokenAt(full, off);
          note("operational", i, restore(token), restore(token.replace(/^prd\//, "product/")));
          return "product/";
        });
      };
      let start = 0;
      let updated = "";
      for (const match of line.matchAll(/(?:[a-z][\w+.-]*:)?\/\/[^\s<>]+/gi)) {
        updated += prose(line.slice(start, match.index)) + match[0];
        start = match.index + match[0].length;
      }
      line = updated + prose(line.slice(start));
    }
    const reviewText = line.replace(/(?:[a-z][\w+.-]*:)?\/\/[^\s<>]+/gi, "");
    if (policy.operational && /(?:\.constitution\/prd(?:\/|\b)|(?:^|[\s(/])(?:\.\.\/)*prd\/|-interview-prd\.md)/i.test(reviewText)) {
      out.warnings?.push(`Review possible live legacy reference at .constitution/${rel}:${i + 1}`);
    }
    lines[i] = line;
  }
  return lines.map(restore).join("\n");
}

function gitTracked(root: string): string[] | null {
  const r = Bun.spawnSync(["git", "-C", root, "ls-files", "-z"], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) return null;
  const files = new TextDecoder().decode(r.stdout).split("\0").filter(Boolean);
  return files.length ? files : null;
}

function walkRepo(root: string, dir: string = root): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walkRepo(root, p));
    else if (e.isFile()) out.push(posix(relative(root, p)));
  }
  return out;
}

const MAX_EXTERNAL_BYTES = 1_000_000;

/** Tracked (or, outside git, walked) files outside .constitution/ that still name `.constitution/prd`. */
function externalReferences(root: string): LayoutItem[] {
  const files = (gitTracked(root) ?? walkRepo(root)).map(posix).filter((f) => !f.startsWith(".constitution/")).sort();
  const out: LayoutItem[] = [];
  for (const f of files) {
    const abs = join(root, f);
    let buf: Buffer;
    try {
      if (!lstatSync(abs).isFile()) continue;
      buf = readFileSync(abs);
    } catch { continue; }
    if (buf.length > MAX_EXTERNAL_BYTES || isBinary(buf)) continue;
    buf.toString("utf8").split("\n").forEach((l, i) => {
      if (/\.constitution\/prd(?![\w-])|-interview-prd\b/.test(l)) out.push({ path: f, line: i + 1, before: l.trim().slice(0, 200) });
    });
  }
  return out;
}

const SCHEMA_DIR = resolve(import.meta.dir, "../../assets/schemas");

/** Runs every validate check against the constellation at `cdir`, reading the rest of the repository from `root`. */
function validateMigratedTree(root: string, cdir: string): Finding[] {
  const order = { error: 0, warning: 1, info: 2 };
  return runChecks(loadModel(root, { constitutionDir: cdir }), { schemas: new SchemaSet(SCHEMA_DIR) })
    .filter((finding) => finding.id !== "STR-008")
    .sort((a, b) => order[a.severity] - order[b.severity] || a.id.localeCompare(b.id) || a.file.localeCompare(b.file));
}

const within = (root: string, path: string): boolean => {
  const rel = relative(root, path);
  return rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
};

function nearestExisting(path: string): string {
  try { lstatSync(path); return path; }
  catch (error: unknown) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT" || dirname(path) === path) throw error;
    return nearestExisting(dirname(path));
  }
}

function firstSymlink(dir: string, base: string = dir): string | null {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) return posix(relative(base, p));
    if (e.isDirectory()) {
      const hit = firstSymlink(p, base);
      if (hit) return hit;
    }
  }
  return null;
}

/** Refuses a scratch edit or rename target outside the scratch copy, including through a symlink in an existing ancestor. */
function assertScratchTarget(scratchRoot: string, path: string): void {
  const label = posix(relative(scratchRoot, path));
  if (!within(scratchRoot, resolve(path))) throw new LayoutMigrationError(`dry run refused: ${label} resolves outside the scratch copy`);
  if (!within(scratchRoot, realpathSync(nearestExisting(path)))) throw new LayoutMigrationError(`dry run refused: ${label} resolves outside the scratch copy`);
}

/** Writes the planned edits, renames the interview reports, then renames `prd/` last so an interruption is resumable. */
function applyMigration(cdir: string, edits: { at: string; text: string }[], renames: { from: string; to: string }[], guard?: (path: string) => void): void {
  const targets = [
    ...edits.map((e) => join(cdir, e.at)),
    ...renames.flatMap((r) => [join(cdir, r.from), join(cdir, r.to)]),
    join(cdir, "prd"),
    join(cdir, "product"),
  ];
  if (guard) for (const target of targets) guard(target);
  for (const e of edits) writeFileSync(join(cdir, e.at), e.text);
  for (const r of renames) {
    const to = join(cdir, r.to);
    mkdirSync(dirname(to), { recursive: true });
    renameSync(join(cdir, r.from), to);
  }
  renameSync(join(cdir, "prd"), join(cdir, "product"));
}

/**
 * Plans and, unless `dryRun`, applies the layout migration under `root`. Nothing is touched before every check passes
 * and every new content is computed, so a refusal or an exception in planning leaves the tree as it was. When a
 * structured constitution is present, both modes validate the migrated tree: a dry run does it on a scratch copy of
 * `.constitution/` under the OS temp directory, reads everything else from the real repository root, and removes the
 * copy even on failure.
 */
export function migrateLayout(root: string, opts: { dryRun?: boolean } = {}): LayoutMigration {
  const absRoot = resolve(root);
  const cdir = join(absRoot, ".constitution");
  const layout = detectStage1Layout(cdir);
  if (layout === "ambiguous") throw new LayoutMigrationError("both .constitution/prd/ and .constitution/product/ exist; migrate-layout refuses to guess which holds the live records. Keep the tree that does, move anything still needed from the other, delete the other, and run validate");
  if (layout === "product") throw new LayoutMigrationError(".constitution/product/ already exists and .constitution/prd/ does not; this repository already uses the current layout, so there is nothing to migrate");
  if (layout === "none") throw new LayoutMigrationError(".constitution/prd/ does not exist; there is no legacy Stage 1 layout to migrate");

  const result: LayoutMigration = { dry_run: opts.dryRun === true, root: absRoot, rewritten_machine_references: [], renamed_files: [], rewritten_operational_text: [], preserved_historical_references: [], external_references: [], warnings: [], post_move_validation: [] };
  const counters: Counters = { machine: result.rewritten_machine_references, operational: result.rewritten_operational_text, warnings: result.warnings };

  const legacyFiles = walk(cdir).map(posix);
  const stems = [...DEFAULT_STEMS, ...readdirSync(join(cdir, "prd")).map((n) => n.replace(/\.[^.]+$/, ""))];
  const dest = (old: string): string => {
    let rel = old.startsWith("prd/") ? `product/${old.slice(4)}` : old;
    if (/^reports\/[^/]*-interview-prd\.md$/.test(rel)) rel = rel.replace(/-interview-prd\.md$/, "-interview-product.md");
    return rel;
  };

  const taken = new Set(legacyFiles.map(dest));
  if (taken.size !== legacyFiles.length) throw new LayoutMigrationError("renaming the interview reports would overwrite an existing *-interview-product.md; resolve the clash by hand first");

  result.renamed_files.push({ path: ".constitution/product", before: ".constitution/prd", after: ".constitution/product" });
  const edits: { at: string; text: string }[] = [];
  const renames: { from: string; to: string }[] = [];
  const scanned: { rel: string; cls: string; text: string }[] = [];

  for (const old of legacyFiles) {
    const rel = dest(old);
    if (rel !== old && !old.startsWith("prd/")) {
      renames.push({ from: old, to: rel });
      result.renamed_files.push({ path: `.constitution/${rel}`, before: `.constitution/${old}`, after: `.constitution/${rel}` });
    }
    const buf = readFileSync(join(cdir, old));
    if (isBinary(buf)) continue;
    const original = buf.toString("utf8");
    const { cls, policy } = classify(rel);
    const next = rewriteText(original, rel, policy, stems, counters);
    if (next !== original) edits.push({ at: old, text: next });
    scanned.push({ rel, cls, text: next });
  }

  const cy = scanned.find((s) => s.rel === "constitution.yaml");
  if (cy) {
    const m = /^schema_version:\s*(\S+)/m.exec(cy.text);
    if (m && m[1] !== "2") result.warnings.push(`constitution.yaml has schema_version ${m[1]}, expected 1 before this migration; left unchanged`);
  }

  for (const s of scanned) {
    s.text.split("\n").forEach((l, i) => {
      if (/\bprd\b/i.test(l)) {
        const cls = s.cls === "current" || s.cls === "current-other" || s.cls === "open-decisions" ? `${s.cls}-unrewritten` : s.cls;
        result.preserved_historical_references.push({ path: `.constitution/${s.rel}`, line: i + 1, class: cls, before: l.trim().slice(0, 200) });
      }
    });
  }
  result.external_references = externalReferences(absRoot);

  // A markdown-only constitution has no structured tree to validate until `migrate` converts it.
  const structured = existsSync(join(cdir, "constitution.yaml"));
  if (!opts.dryRun) {
    applyMigration(cdir, edits, renames);
    if (structured) result.post_move_validation = validateMigratedTree(absRoot, cdir);
  } else if (structured) {
    const source = realpathSync(cdir);
    const link = firstSymlink(source);
    if (link) throw new LayoutMigrationError(`.constitution contains a symlink (${link}); migrate-layout --dry-run refuses to copy or write through symlinks; resolve or remove it and rerun`);
    const scratch = mkdtempSync(join(tmpdir(), "constitution-migrate-layout-"));
    try {
      const scratchRoot = realpathSync(scratch);
      const migrated = join(scratch, ".constitution");
      cpSync(source, migrated, { recursive: true, dereference: false });
      const st = lstatSync(migrated);
      if (st.isSymbolicLink() || !st.isDirectory() || !within(scratchRoot, realpathSync(migrated))) {
        throw new LayoutMigrationError("dry run refused: the scratch .constitution is not a real directory inside the scratch copy");
      }
      applyMigration(migrated, edits, renames, (path) => assertScratchTarget(scratchRoot, path));
      result.post_move_validation = validateMigratedTree(absRoot, migrated);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
  return result;
}

const section = (title: string, items: LayoutItem[], fmt: (i: LayoutItem) => string): string[] =>
  [`${title} (${items.length})`, ...items.map((i) => `  ${fmt(i)}`)];
const where = (i: LayoutItem): string => `${i.path}${i.line ? `:${i.line}` : ""}`;
const change = (i: LayoutItem): string => `${where(i)}${i.field ? ` [${i.field}]` : ""}: ${i.before} -> ${i.after}`;

/** The readable summary printed without --json. */
export function formatLayoutMigration(r: LayoutMigration): string {
  const byClass = new Map<string, number>();
  for (const p of r.preserved_historical_references) byClass.set(p.class ?? "other", (byClass.get(p.class ?? "other") ?? 0) + 1);
  return [
    r.dry_run ? "migrate-layout (dry run: no file was changed)" : "migrate-layout: done; nothing was committed",
    ...section("renamed", r.renamed_files, (i) => `${i.before} -> ${i.after}`),
    ...section("rewritten machine references", r.rewritten_machine_references, change),
    ...section("rewritten operational text", r.rewritten_operational_text, change),
    ...section("preserved historical references (left unchanged on purpose)", r.preserved_historical_references, (i) => `${where(i)} [${i.class}] ${i.before}`),
    ...(byClass.size ? [`  by class: ${[...byClass].map(([c, n]) => `${c} ${n}`).join(", ")}`] : []),
    ...section("external references requiring owner review (not edited; update them in a separate commit)", r.external_references, (i) => `${where(i)}: ${i.before}`),
    ...(r.warnings.length ? ["warnings", ...r.warnings.map((w) => `  ${w}`)] : []),
    ...(r.post_move_validation.length
      ? [`post-move validate findings (${r.post_move_validation.length}; errors here predate the layout change)`, ...r.post_move_validation.map((x) => `  ${x.severity.toUpperCase().padEnd(7)} ${x.id.padEnd(9)} ${x.file}${x.pointer && x.pointer !== "/" ? `#${x.pointer}` : ""}: ${x.message}`)]
      : ["post-move validate findings (0)"]),
    r.dry_run ? "next: run again without --dry-run, then validate" : "next: run validate, review the diff, and commit .constitution/ on its own",
  ].join("\n");
}
