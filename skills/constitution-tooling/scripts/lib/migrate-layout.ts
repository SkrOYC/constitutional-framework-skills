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
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, posix as paths, relative, resolve, sep } from "node:path";
import { detectStage1Layout } from "./model.ts";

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
    if (isYaml && /-reconciliation\.ya?ml$/.test(name)) return { cls: "reconciliation-prose", policy: { enums: true } };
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

function migrateDestination(rel: string, target: string): string {
  const [path] = target.split(/[?#]/, 1);
  if (!path || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(path)) return target;
  if (path.startsWith("/")) return path.replace(/^\/\.constitution\/prd(?=\/|$)/, "/.constitution/product") + target.slice(path.length);
  const source = rel.replace(/^product\//, "prd/");
  const base = paths.dirname(paths.join(".constitution", source));
  if (!/^\.constitution\/prd(?:\/|$)/.test(paths.join(base, path))) return target;
  // Change only the Stage 1 segment, keeping the prefix, query and fragment.
  const fixed = path.replace(/(^|\/)prd(?=\/|$)/g, (match, slash: string, index: number) =>
    paths.join(base, path.slice(0, index + match.length)) === ".constitution/prd" ? slash + "product" : match);
  return fixed + target.slice(path.length);
}

function migrateInterviewDestination(rel: string, target: string): string {
  if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(target)) return target;
  const pathEnd = target.search(/[?#]/);
  const path = pathEnd < 0 ? target : target.slice(0, pathEnd);
  const source = rel.replace(/^product\//, "prd/");
  const resolved = path.startsWith("/") ? path.slice(1) : paths.join(paths.dirname(paths.join(".constitution", source)), path);
  if (!/^\.constitution\/reports\/[^/]*-interview-prd\.md$/.test(resolved)) return target;
  return path.replace(/-interview-prd\.md$/, "-interview-product.md") + target.slice(path.length);
}

type Counters = { machine: LayoutItem[]; operational: LayoutItem[]; warnings?: string[] };

/** Rewrites one file's text under `policy`. Returns the new text; every change is appended to `out`. */
export function rewriteText(text: string, rel: string, policy: Policy, stems: string[], out: Counters): string {
  if (!policy.enums && !policy.machine && !policy.operational && !policy.filenames && !policy.upstream && !policy.schema) return text;
  let lines = text.split("\n");
  const isMd = rel.endsWith(".md");
  // Markdown carries YAML only in its front matter; the body is prose.
  let fmEnd = -1;
  if (isMd && lines[0]?.trimEnd() === "---") {
    const end = lines.findIndex((l, i) => i > 0 && l.trimEnd() === "---");
    if (end > 0) fmEnd = end;
  }
  const stemAlt = [...new Set(stems)].map(escapeRe).join("|");
  const bare = new RegExp(`(?<![\\w./-])prd\\/(?=(?:${stemAlt})(?![\\w-])|(?![\\w.-]))`, "g");
  const machine = /((?:^\s*-\s+|:\s+|\[\s*|,\s*|["']))((?:\.constitution\/)?prd\/[^\s,\]}"'#]*(?:#[^\s,\]}"']*)?)(?=\s*(?:,|\]|\}|["']|$))/g;
  const note = (kind: "machine" | "operational", i: number, col: number, before: string, after: string, field?: string) => {
    const item: LayoutItem = { path: `.constitution/${rel}`, line: i + 1, before, after };
    if (field) item.field = field;
    out[kind].push(item);
  };
  // Protect complete destinations and titles from the line-based passes. Tokens
  // are per-line so multiline links retain their original reporting line numbers.
  const protectedParts: string[] = [];
  let marker = "\uE000";
  while (text.includes(marker)) marker += "\uE000";
  if (isMd && policy.operational) {
    const bodyStart = fmEnd > 0 ? fmEnd + 1 : 0;
    const body = lines.slice(bodyStart).join("\n");
    const openings = /\]\([ \t\r\n]*|^ {0,3}\[[^\]\n]+\]:[ \t\r\n]*|(?:https?:)?\/\/[^\s<>]+/gim;
    let cursor = 0;
    let masked = "";
    for (const match of body.matchAll(openings)) {
      if (match.index < cursor) continue;
      const opening = match[0];
      let end = match.index + opening.length;
      let replacement = opening;
      if (!/^(?:https?:)?\/\//i.test(opening)) {
        const start = end;
        let destinationEnd = start;
        if (body[start] === "<") {
          const close = body.indexOf(">", start + 1);
          if (close < 0 || /[\r\n<>]/.test(body.slice(start + 1, close))) continue;
          destinationEnd = close + 1;
        } else {
          let depth = 0;
          while (destinationEnd < body.length) {
            const char = body[destinationEnd];
            if (char === undefined) break;
            if (char === "\\" && destinationEnd + 1 < body.length) { destinationEnd += 2; continue; }
            if (/\s/.test(char) || (char === ")" && depth === 0)) break;
            if (char === "(") depth++;
            if (char === ")") depth--;
            destinationEnd++;
          }
          if (depth !== 0) continue;
        }
        if (destinationEnd === start) continue;
        const raw = body.slice(start, destinationEnd);
        const wrapped = raw.startsWith("<");
        const before = wrapped ? raw.slice(1, -1) : raw;
        let after = migrateDestination(rel, before);
        if (policy.filenames) after = migrateInterviewDestination(rel, after);
        const tail = body.slice(destinationEnd);
        const inline = opening.startsWith("](");
        const suffix = inline
          ? /^[ \t\r\n]*(?:(["'])(?:\\.|(?!\1)[^\\])*\1[ \t\r\n]*|\((?:\\.|[^)\\])*\)[ \t\r\n]*)?\)/.exec(tail)?.[0]
          : /^[ \t]*(?:\r?\n[ \t]*)?(?:(["'])(?:\\.|(?!\1)[^\\])*\1|\((?:\\.|[^)\\])*\))/.exec(tail)?.[0] ?? "";
        if (inline && suffix === undefined) continue;
        end = destinationEnd + (suffix?.length ?? 0);
        replacement = opening + (wrapped ? `<${after}>` : after) + (suffix ?? "");
        if (after !== before) {
          const line = bodyStart + body.slice(0, start).split("\n").length - 1;
          note("operational", line, 0, before, after);
        }
      }
      masked += body.slice(cursor, match.index);
      masked += replacement.split("\n").map((part) => {
        const index = protectedParts.push(part) - 1;
        return `${marker}${index}\uE001`;
      }).join("\n");
      cursor = end;
    }
    masked += body.slice(cursor);
    lines = lines.slice(0, bodyStart).concat(masked.split("\n"));
  }
  // The value of a skipped key: every line below it that is blank, indented deeper than the key, or (for an empty inline value) a sequence item at the key column.
  let skipped: { keyColumn: number; sequenceAtKeyColumn: boolean } | null = null;
  let upstreamIndent = -1;
  for (const [i, original] of lines.entries()) {
    let line = original;
    const yamlLine = !isMd || (fmEnd > 0 && i > 0 && i < fmEnd);
    const indent = line.length - line.trimStart().length;
    const content = line.replace(/\r$/, "");
    if (skipped) {
      const sequenceItem = skipped.sequenceAtKeyColumn && indent === skipped.keyColumn && /^-(\s|$)/.test(content.trimStart());
      if (!content.trim() || indent > skipped.keyColumn || sequenceItem) continue;
      skipped = null;
    }
    if (yamlLine && policy.skipKeys) {
      const k = /^(\s*(?:-\s+)?)([A-Za-z_][\w-]*):(?=\s|$)\s*(.*)$/.exec(content);
      if (k && policy.skipKeys.includes(k[2])) {
        const inline = k[3].trim();
        skipped = { keyColumn: k[1].length, sequenceAtKeyColumn: inline === "" || inline.startsWith("#") };
        continue;
      }
    }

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
        note("machine", i, off, token, fixed, fieldOf(lines, i, off + pre.length));
        return pre + fixed;
      });
    }
    // YAML scalar text can also contain Markdown links. Preserve the existing
    // single-line handling without treating unrelated relative targets as prose.
    if (yamlLine && policy.operational) {
      line = line.replace(/(\]\([ \t]*|^ {0,3}\[[^\]]+\]:[ \t]*)(<[^>]+>|[^\s)]+)([ \t]*(?:["'][^"']*["'][ \t]*)?\)?)/g, (_match, prefix: string, raw: string, suffix: string, off: number) => {
        const wrapped = raw.startsWith("<");
        const before = wrapped ? raw.slice(1, -1) : raw;
        let after = migrateDestination(rel, before);
        if (policy.filenames) after = migrateInterviewDestination(rel, after);
        if (before !== after) note("operational", i, off, before, after);
        const index = protectedParts.push(prefix + (wrapped ? `<${after}>` : after) + suffix) - 1;
        return `${marker}${index}\uE001`;
      });
    }
    if (policy.filenames) {
      line = line.replace(/(?:[a-z][\w+.-]*:)?\/\/[^\s]+|-interview-prd\.md/gi, (m: string, off: number) => {
        if (m !== "-interview-prd.md") return m;
        const before = (/[^\s,\]}"'`([]*$/.exec(line.slice(0, off))![0]) + "-interview-prd.md";
        const after = before.replace("-interview-prd.md", "-interview-product.md");
        note(yamlLine ? "machine" : "operational", i, off, before, after, yamlLine ? fieldOf(lines, i, off) : undefined);
        return "-interview-product.md";
      });
    }
    if (policy.operational) {
      const prose = (text: string) => {
        const full = text.replace(/\.constitution\/prd(?![\w-])/g, (m: string, off: number) => {
          const token = tokenAt(text, off);
          note("operational", i, off, token, token.replace(".constitution/prd", ".constitution/product"));
          return ".constitution/product";
        });
        return full.replace(bare, (m: string, off: number) => {
          const token = tokenAt(full, off);
          note("operational", i, off, token, token.replace(/^prd\//, "product/"));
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
    line = line.replace(new RegExp(`${marker}(\\d+)\uE001`, "g"), (match, index: string) => protectedParts[Number(index)] ?? match);
    lines[i] = line;
  }
  return lines.join("\n");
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

/**
 * Plans and, unless `dryRun`, applies the layout migration under `root`. Nothing is touched before every check passes
 * and every new content is computed, so a refusal or an exception in planning leaves the tree as it was.
 */
export function migrateLayout(root: string, opts: { dryRun?: boolean } = {}): LayoutMigration {
  const absRoot = resolve(root);
  const cdir = join(absRoot, ".constitution");
  const layout = detectStage1Layout(cdir);
  if (layout === "ambiguous") throw new LayoutMigrationError("both .constitution/prd/ and .constitution/product/ exist; migrate-layout refuses to guess which holds the live records. Keep the tree that does, move anything still needed from the other, delete the other, and run validate");
  if (layout === "product") throw new LayoutMigrationError(".constitution/product/ already exists and .constitution/prd/ does not; this repository already uses the current layout, so there is nothing to migrate");
  if (layout === "none") throw new LayoutMigrationError(".constitution/prd/ does not exist; there is no legacy Stage 1 layout to migrate");

  const result: LayoutMigration = { dry_run: opts.dryRun === true, root: absRoot, rewritten_machine_references: [], renamed_files: [], rewritten_operational_text: [], preserved_historical_references: [], external_references: [], warnings: [] };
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

  if (!opts.dryRun) {
    // The directory rename is last: until it happens the tree still reads as the legacy layout, so an interrupted run is
    // finished by running the command again.
    for (const e of edits) writeFileSync(join(cdir, e.at), e.text);
    for (const r of renames) {
      const to = join(cdir, r.to);
      mkdirSync(dirname(to), { recursive: true });
      renameSync(join(cdir, r.from), to);
    }
    renameSync(join(cdir, "prd"), join(cdir, "product"));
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
    r.dry_run ? "next: run again without --dry-run, then validate" : "next: run validate, review the diff, and commit .constitution/ on its own",
  ].join("\n");
}
