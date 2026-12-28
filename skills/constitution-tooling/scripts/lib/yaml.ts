// YAML loading via Bun's built-in parser, plus front matter extraction for markdown files.
import { readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

/** Scalar lists stay on one line only while short; longer prose lists get one item per line so diffs stay reviewable. */
const FLOW_MAX_WIDTH = 80;
const SCIENTIFIC_NOTATION = /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)[eE][+-]?[0-9]+$/;

export type Loaded<T = unknown> = { path: string; data: T };

/** Raised before parsing when a mapping repeats a key. Bun.YAML.parse silently keeps the last value. */
export class DuplicateKeyError extends Error {
  constructor(path: string, readonly key: string, readonly line: number, readonly firstLine: number) {
    super(`${path}: duplicate mapping key "${key}" at line ${line} (first at line ${firstLine})`);
  }
}

const KEY_LINE = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s#'"[\]{},&*!|>%@`-](?:[^\s#'"[\]{},&*!|>%@`-]|[ \t]|(?<=\S)#)*?|-[^\s#'"[\]{},&*!|>%@`-](?:[^\s#'"[\]{},&*!|>%@`-]|[ \t]|(?<=\S)#)*?)[ \t]*:(?:[ \t]|$)/;
const SEQ_DASH = /^-(?:[ \t]+|$)/;

/** Index just past the closing quote of a quoted scalar that starts at `from`, or -1 when it stays open. */
function closingQuote(line: string, from: number): number {
  const q = line[from];
  for (let i = from + 1; i < line.length; i++) {
    if (q === '"' && line[i] === "\\") i++;
    else if (line[i] === q) {
      if (q === "'" && line[i + 1] === "'") i++;
      else return i + 1;
    }
  }
  return -1;
}

const NODE_PROPERTIES = /^(?:(?:!<[^>\n]*>|[!&][^\s,[\]{}]*)\s+)+/;
const FLOW_SEPARATOR = /[,[\]{}]|:(?=[\s,[\]{}]|$)|(?<=\s)#/g;
const ALIAS_KEY = /^(?:\?\s+\*\S+|\*\S+\s+:)/;

interface KeyCheck {
  path: string;
  aliasLine?: number;
  ambiguousKeyLine?: number;
}

/** Let Bun decode quotes and escapes consistently with the full document. */
function scalarKey(token: string): string {
  if (!token.startsWith('"') && !token.startsWith("'")) return token;
  try {
    const key = Bun.YAML.parse(token);
    return typeof key === "string" ? key : token;
  } catch {
    return token; // Report malformed syntax when the full document is parsed.
  }
}

/** Scan one flow collection. Only mappings own keys, and each comma starts a new entry in the current collection. */
function scanFlow(text: string, start: number, check?: KeyCheck): { end: number; duplicate?: DuplicateKeyError } {
  const scopes: (Map<string, number> | null)[] = [];
  const line = (offset: number) => text.slice(0, offset).split("\n").length;
  let entry = false;
  let i = start;
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c) || (c === "?" && /\s/.test(text[i + 1]))) { i++; continue; }
    if (c === "#") {
      const end = text.indexOf("\n", i);
      i = end === -1 ? text.length : end + 1;
      continue;
    }
    if (c === "{" || c === "[") {
      if (entry && scopes.at(-1) && check) check.ambiguousKeyLine ??= line(i);
      scopes.push(c === "{" && check ? new Map() : null);
      entry = true;
    } else if (c === "}" || c === "]") {
      scopes.pop();
      if (!scopes.length) return { end: i + 1 };
      entry = false;
    } else if (c === "," || c === ":") {
      entry = c === ",";
    } else {
      if (c === "!" || c === "&") {
        const properties = NODE_PROPERTIES.exec(text.slice(i));
        if (properties) { i += properties[0].length; continue; }
      }
      let end: number;
      if (c === '"' || c === "'") {
        end = closingQuote(text, i);
        if (end === -1) return { end: text.length };
      } else {
        FLOW_SEPARATOR.lastIndex = i;
        end = FLOW_SEPARATOR.exec(text)?.index ?? text.length;
      }
      const keys = scopes.at(-1);
      if (entry && keys && check && text.slice(i, end).includes("\n")) check.ambiguousKeyLine ??= line(i);
      if (entry && keys && check && c === "*") {
        check.aliasLine ??= line(i);
      } else if (entry && keys && check) {
        const key = scalarKey(text.slice(i, end).trimEnd());
        const first = keys.get(key);
        if (first !== undefined) {
          return { end, duplicate: new DuplicateKeyError(check.path, key, line(i), line(first)) };
        }
        keys.set(key, i);
      }
      entry = false;
      i = end;
      continue;
    }
    i++;
  }
  return { end: i };
}

/**
 * Finds the first repeated key within one mapping. A line scan rather than a full parse, because Bun.YAML
 * exposes no syntax tree: it follows indentation, sequence items, block scalars, and multi-line quoted or flow values.
 */
function checkKeys(text: string, check: KeyCheck): DuplicateKeyError | null {
  const scopes: { indent: number; keys: Map<string, number> }[] = [];
  let blockIndent = -1;
  let openQuote: string | null = null;
  let flowEnd = 0;
  let nextLine = 0;
  for (const [n, line] of text.split("\n").entries()) {
    const start = nextLine;
    nextLine += line.length + 1;
    if (start < flowEnd) continue;
    const raw = line.replace(/\r$/, "");
    if (openQuote) {
      if (closingQuote(openQuote + raw, 0) !== -1) openQuote = null;
      continue;
    }
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    let indent = raw.length - raw.trimStart().length;
    if (blockIndent >= 0) {
      if (indent > blockIndent) continue;
      blockIndent = -1;
    }
    let rest = raw.slice(indent);
    if (indent === 0 && (trimmed === "..." || /^---(?:\s|$)/.test(trimmed))) {
      scopes.length = 0;
      rest = rest.slice(3).trimStart();
      if (!rest || rest.startsWith("#")) continue;
    }
    let item = false;
    for (let dash = SEQ_DASH.exec(rest); dash; dash = SEQ_DASH.exec(rest)) {
      item = true;
      indent += dash[0].length;
      rest = rest.slice(dash[0].length);
      while (scopes.length && scopes[scopes.length - 1].indent >= indent) scopes.pop();
      scopes.push({ indent, keys: new Map() });
    }
    rest = rest.replace(NODE_PROPERTIES, "");
    if (ALIAS_KEY.test(rest)) check.aliasLine ??= n + 1;
    const hit = KEY_LINE.exec(rest);
    // An explicit block key can appear on its own line, with its value introduced by `:` later.
    // Restrict this to single-line scalar keys; complex keys are not ordinary mapping field names.
    const explicit = /^\?(?:[ \t]+(.*)|$)/.exec(rest);
    let explicitKey: string | undefined;
    if (explicit) {
      const token = (explicit[1] ?? "").replace(NODE_PROPERTIES, "");
      const end = /^["']/.test(token) ? closingQuote(token, 0) : -1;
      const candidate = end >= 0 ? token.slice(0, end) : token.replace(/[ \t]+#.*$/, "").trimEnd();
      const suffix = end >= 0 ? token.slice(end).trim() : "";
      const scalar = KEY_LINE.exec(`${candidate}: `);
      if ((!suffix || suffix.startsWith("#")) && scalar?.[0] === `${candidate}: `) explicitKey = scalar[1];
      if (explicitKey === undefined && !hit && !ALIAS_KEY.test(rest)) {
        check.ambiguousKeyLine ??= n + 1;
        if (/^["']/.test(token) && end === -1) openQuote = token[0];
        else if (/^[|>]/.test(token)) blockIndent = indent;
      }
    }
    const keyToken = hit?.[1] ?? explicitKey;
    const valueIndicator = /^:(?:[ \t]+|$)/.exec(rest);
    let value = rest;
    if (keyToken !== undefined) {
      while (scopes.length && scopes[scopes.length - 1].indent > indent) scopes.pop();
      if (!scopes.length || scopes[scopes.length - 1].indent < indent) scopes.push({ indent, keys: new Map() });
      const key = scalarKey(keyToken);
      const keys = scopes[scopes.length - 1].keys;
      const first = keys.get(key);
      if (first !== undefined) return new DuplicateKeyError(check.path, key, n + 1, first);
      keys.set(key, n + 1);
      value = hit ? rest.slice(hit[0].length).trimStart().replace(NODE_PROPERTIES, "") : "";
    } else if (valueIndicator) {
      value = rest.slice(valueIndicator[0].length).trimStart().replace(NODE_PROPERTIES, "");
    } else if (!item && !/^[[{]/.test(value)) continue;
    if (/^["']/.test(value)) {
      if (closingQuote(value, 0) === -1) openQuote = value[0];
    } else if (/^[[{]/.test(value)) {
      const flow = scanFlow(text, start + raw.length - value.length, check);
      if (flow.duplicate) return flow.duplicate;
      flowEnd = flow.end;
    } else if (value && !/^[#&!]/.test(value)) {
      // Block scalars and indented continuations of plain scalars can contain braces and commas as prose.
      blockIndent = hit || valueIndicator ? indent : indent - 2;
    }
  }
  return null;
}

export function findDuplicateKey(text: string, path: string): DuplicateKeyError | null {
  return checkKeys(text, { path });
}

export type NumericCommentHit = { line: number; value: string; comment: string };
export type NumericCommentLine = NumericCommentHit & { text: string };

/**
 * Finds plain scalar values followed on the same line by a comment whose text starts with a digit, such as
 * `ref: Approved in (PR #166)`. YAML drops that comment, so the parsed value is already truncated. Quoted scalars,
 * flow collections, block scalar content, and full-line comments are skipped.
 */
export function scanPlainScalarDigitComments(text: string, firstLine = 1): NumericCommentLine[] {
  const hits: NumericCommentLine[] = [];
  const lines = text.split("\n");
  let blockIndent = -1;
  let openQuote: string | null = null;
  let flowEnd = 0;
  let nextLine = 0;
  for (let i = 0; i < lines.length; i++) {
    const start = nextLine;
    nextLine += lines[i].length + 1;
    if (start < flowEnd) continue;
    const raw = lines[i].replace(/\r$/, "");
    if (openQuote) {
      if (closingQuote(openQuote + raw, 0) !== -1) openQuote = null;
      continue;
    }
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const rawIndent = raw.length - raw.trimStart().length;
    if (blockIndent >= 0) {
      if (rawIndent > blockIndent) continue;
      blockIndent = -1;
    }
    if (rawIndent === 0 && (trimmed === "---" || trimmed === "...")) continue;
    let indent = rawIndent;
    let rest = raw.slice(rawIndent);
    let item = false;
    for (let dash = SEQ_DASH.exec(rest); dash; dash = SEQ_DASH.exec(rest)) {
      item = true;
      indent += dash[0].length;
      rest = rest.slice(dash[0].length);
    }
    const hit = KEY_LINE.exec(rest);
    const value = hit ? rest.slice(hit[0].length).trimStart() : item ? rest.trimStart() : rest;
    if (!value || value.startsWith("#")) continue;
    if (/^[|>]/.test(value)) {
      blockIndent = hit ? indent : rawIndent;
      continue;
    }
    if (/^["']/.test(value)) {
      if (closingQuote(value, 0) === -1) openQuote = value[0];
      continue;
    }
    if (/^[[{]/.test(value)) {
      flowEnd = scanFlow(text, start + raw.length - value.length).end;
      continue;
    }
    if (/^[*&!%@`]/.test(value)) continue;
    const hash = /[ \t]#/.exec(value);
    if (!hash) continue;
    const comment = value.slice(hash.index + 1).trimEnd();
    if (!/^#\d/.test(comment)) continue;
    hits.push({ line: i + firstLine, value: value.slice(0, hash.index).trimEnd(), comment, text: trimmed });
  }
  return hits;
}

export function findPlainScalarDigitComments(text: string, firstLine = 1): NumericCommentHit[] {
  return scanPlainScalarDigitComments(text, firstLine).map(({ line, value, comment }) => ({ line, value, comment }));
}

export function parseYaml(text: string, path: string): unknown {
  const check: KeyCheck = { path };
  const dup = checkKeys(text, check);
  if (dup) throw dup;
  let data: unknown;
  try {
    data = Bun.YAML.parse(text);
  } catch (err) {
    throw new Error(`${path}: YAML parse error: ${err instanceof Error ? err.message : String(err)}`);
  }
  // Bun can resolve indirect or complex keys to the same approver before exposing the mapping.
  const unsafeKeyLine = check.aliasLine ?? check.ambiguousKeyLine;
  if (unsafeKeyLine && isMapping(data)) {
    const grants = [data.patches, isMapping(data.scope) && data.scope.patches];
    if (grants.some((list) => Array.isArray(list) && list.length)) {
      const kind = check.aliasLine ? "alias" : "ambiguous";
      throw new Error(`${path}: write mapping keys directly in documents with patch grants. Found an ${kind} key at line ${unsafeKeyLine}`);
    }
  }
  return data;
}

export function loadYamlFile(path: string): unknown {
  return parseYaml(readFileSync(path, "utf8"), path);
}

/** Returns the front matter object and the body, or null data when the file has no front matter. */
export function splitFrontMatter(text: string, path: string): { data: unknown | null; body: string } {
  if (!text.startsWith("---\n")) return { data: null, body: text };
  const end = text.indexOf("\n---", 4);
  if (end === -1) return { data: null, body: text };
  const raw = text.slice(4, end);
  const body = text.slice(end + 4).replace(/^\n/, "");
  return { data: parseYaml(raw, path), body };
}

export function loadFrontMatter(path: string): { data: unknown | null; body: string } {
  return splitFrontMatter(readFileSync(path, "utf8"), path);
}

/** Block-style YAML emitter for files humans read. Bun.YAML.stringify emits flow style, which is hard to diff. */
export function toBlockYaml(value: unknown, indent = 0): string {
  const pad = "  ".repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return value
      .map((item) => {
        if (isScalar(item)) return `${pad}- ${scalar(item)}`;
        if (Array.isArray(item)) return `${pad}-\n${toBlockYaml(item, indent + 1)}`;
        const entries = Object.entries(item as Record<string, unknown>);
        if (entries.length === 0) return `${pad}- {}`;
        const [firstKey, firstVal] = entries[0];
        const first = renderEntry(firstKey, firstVal, indent + 1).replace(/^\s*/, "");
        const rest = entries.slice(1).map(([k, v]) => renderEntry(k, v, indent + 1)).join("\n");
        return `${pad}- ${first}${rest ? "\n" + rest : ""}`;
      })
      .join("\n");
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "{}";
    return entries.map(([k, v]) => renderEntry(k, v, indent)).join("\n");
  }
  return pad + scalar(value);
}

function renderEntry(key: string, val: unknown, indent: number): string {
  const pad = "  ".repeat(indent);
  const k = /^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) ? key : JSON.stringify(key);
  if (isScalar(val)) {
    if (typeof val === "string" && val.includes("\n")) {
      const block = blockScalar(val);
      if (block) {
        const lines = block.lines.map((line) => `${pad}  ${line}`).join("\n");
        return `${pad}${k}: ${block.header}\n${lines}`;
      }
    }
    return `${pad}${k}: ${scalar(val)}`;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return `${pad}${k}: []`;
    if (val.every((x) => isScalar(x) && !(typeof x === "string" && x.includes("\n")))) {
      const flow = `${pad}${k}: [${val.map(scalar).join(", ")}]`;
      if (flow.length <= FLOW_MAX_WIDTH) return flow;
    }
    return `${pad}${k}:\n${toBlockYaml(val, indent + 1)}`;
  }
  const entries = Object.entries(val as Record<string, unknown>);
  if (entries.length === 0) return `${pad}${k}: {}`;
  return `${pad}${k}:\n${toBlockYaml(val, indent + 1)}`;
}

function isScalar(v: unknown): boolean {
  return v === null || ["string", "number", "boolean"].includes(typeof v);
}

type BlockScalar = { header: string; lines: string[] };

/**
 * A literal block for a multi-line string, preferring the chomping that matches its trailing newlines and keeping the
 * base emitter's body layout when that already round-tripped. Returns null only when no literal block round-trips.
 */
function blockScalar(s: string): BlockScalar | null {
  const trailing = /\n*$/.exec(s)?.[0].length ?? 0;
  const lines = (trailing ? s.slice(0, -1) : s).split("\n");
  const firstContent = lines.find((line) => line !== "");
  const indicator = firstContent !== undefined && firstContent.startsWith(" ") ? "2" : "";
  const chompings = trailing === 0 ? ["-", "", "+"] : trailing === 1 ? ["", "-", "+"] : ["+", "", "-"];
  for (const chomp of chompings) {
    const header = `|${indicator}${chomp}`;
    const block = `${header}\n${lines.map((line) => `  ${line}`).join("\n")}\n`;
    try {
      if ((Bun.YAML.parse(`k: ${block}`) as { k?: unknown } | null)?.k === s) return { header, lines };
    } catch {
      // Try the next chomping indicator, then fall back to a quoted scalar.
    }
  }
  return null;
}

function numberScalar(v: number): string {
  if (Number.isNaN(v)) return ".nan";
  if (v === Infinity) return ".inf";
  if (v === -Infinity) return "-.inf";
  if (Object.is(v, -0)) return "-0";
  return String(v);
}

function scalar(v: unknown): string {
  if (v === null) return "null";
  if (typeof v === "number") return numberScalar(v);
  if (typeof v === "boolean") return String(v);
  const s = String(v);
  const plainSafe = /^[A-Za-z0-9][A-Za-z0-9 _./#()<>+@\-]*$/.test(s) &&
    !/^(true|false|null|yes|no|on|off|~)$/i.test(s) &&
    !/^[0-9.]+$/.test(s) &&
    !SCIENTIFIC_NOTATION.test(s) &&
    !/^0[xXoObB][0-9a-fA-F]+$/.test(s) &&
    !s.endsWith(" ") && !s.includes(": ") && !s.includes(" #");
  return plainSafe && bunEmitsPlain(s) && bunParsesPlain(s) ? s : JSON.stringify(s);
}

/**
 * True when Bun's emitter leaves the scalar unquoted. Parse is not enough: it accepts
 * `756874e` as a string, while stringify quotes it.
 */
function bunEmitsPlain(s: string): boolean {
  try {
    return Bun.YAML.stringify(s).trim() === s;
  } catch {
    return false;
  }
}

/** True when Bun's parser reads the plain scalar back unchanged, including text with `#` or `: `. */
function bunParsesPlain(s: string): boolean {
  try {
    return (Bun.YAML.parse(`k: ${s}`) as { k?: unknown } | null)?.k === s;
  } catch {
    return false;
  }
}

export type RoundTripMismatch = { pointer: string; expected: unknown; actual: unknown };

function isMapping(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function pointerSegment(key: string): string {
  return key.replace(/~/g, "~0").replace(/\//g, "~1");
}

/** The first location where `actual` differs from `expected` and both sides, or null when they are deeply equal. */
export function firstRoundTripMismatch(expected: unknown, actual: unknown, pointer = ""): RoundTripMismatch | null {
  if (isDeepStrictEqual(expected, actual)) return null;
  if (Array.isArray(expected) && Array.isArray(actual) && expected.length === actual.length) {
    for (let i = 0; i < expected.length; i++) {
      const mismatch = firstRoundTripMismatch(expected[i], actual[i], `${pointer}/${i}`);
      if (mismatch) return mismatch;
    }
  }
  if (isMapping(expected) && isMapping(actual)) {
    for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
      const mismatch = firstRoundTripMismatch(expected[key], actual[key], `${pointer}/${pointerSegment(key)}`);
      if (mismatch) return mismatch;
    }
  }
  return { pointer: pointer || "/", expected, actual };
}

function abbreviate(value: unknown): string {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > 160 ? `${text.slice(0, 160)}…` : text;
}

/** Reads a written YAML file, or Markdown front matter, back and describes where it differs from the intended data. */
export function roundTripProblem(path: string, intended: unknown): string | null {
  let actual: unknown;
  try {
    actual = /\.(md|markdown)$/.test(path) ? loadFrontMatter(path).data : loadYamlFile(path);
  } catch (error: unknown) {
    return `the written file could not be read back: ${error instanceof Error ? error.message : String(error)}`;
  }
  const mismatch = firstRoundTripMismatch(intended, actual);
  return mismatch ? `at ${mismatch.pointer} wrote ${abbreviate(mismatch.expected)}, read back ${abbreviate(mismatch.actual)}` : null;
}

/**
 * Adds one entry at the top of a changelog file without re-emitting the entries below it, so history stays byte-identical.
 * Falls back to a full rewrite when the file does not start with an `entries:` block sequence.
 */
export function prependChangelogEntry(text: string, entry: unknown): string {
  const head = /^entries:[ \t]*\r?\n/.exec(text);
  if (head && /^ +- /.test(text.slice(head[0].length))) {
    const rendered = toBlockYaml({ entries: [entry] });
    const item = rendered.slice(rendered.indexOf("\n") + 1);
    return text.slice(0, head[0].length) + item + "\n" + text.slice(head[0].length);
  }
  const data = parseYaml(text, "changelog") as { entries?: unknown[] } | null;
  return toBlockYaml({ ...(data ?? {}), entries: [entry, ...(data?.entries ?? [])] }) + "\n";
}

export type FormatOutcome = { path: string; status: "formatted" | "unchanged" | "skipped"; reason?: string };

/**
 * Re-emits a YAML data file in the canonical block style. Skips files with comments (the emitter would drop them)
 * and refuses any rewrite whose parsed value differs from the original.
 */
export function formatYamlFile(path: string, write: boolean): FormatOutcome {
  const before = readFileSync(path, "utf8");
  if (/^\s*#/m.test(before)) return { path, status: "skipped", reason: "contains comments that re-emitting would drop" };
  const data = parseYaml(before, path);
  const after = toBlockYaml(data) + "\n";
  if (JSON.stringify(parseYaml(after, path)) !== JSON.stringify(data)) return { path, status: "skipped", reason: "re-emitted value differs from the original" };
  if (after === before) return { path, status: "unchanged" };
  if (write) writeFileSync(path, after);
  return { path, status: "formatted" };
}
