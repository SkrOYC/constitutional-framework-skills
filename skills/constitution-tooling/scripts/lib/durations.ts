// TSK-010: any time unit in a ticket's title, description, acceptance evidence, or stop conditions, or in a spike,
// is reported as a delivery estimate or schedule commitment. The only exception is structural: a number+unit match
// inside a quoted span of acceptance.evidence or a spike report body is excused when that span is, or contains as a
// whole phrase, the `literal` of a declared `acceptance.product_durations` entry (or a spike front matter
// `product_durations` entry) whose upstream product record exists and states the same duration (same number, unit,
// and qualifier). In a spike, the raw file is scanned as on master; only a match inside a valid declaration's
// single-line `literal:` scalar or a quoted span of a valid declaration in the body is excused. Nothing about the
// surrounding wording is interpreted.

import { DuplicateKeyError, parseYaml } from "./yaml.ts";
/** Case-insensitive spelling of a word for a regex compiled without the `i` flag. */
const ci = (word: string) => word.replace(/[a-z]/g, (c) => `[${c}${c.toUpperCase()}]`);
// Every unit word, `mo` and `mos` included, matches in any letter case, as on master, so "3 MOS" is reported.
const UNIT_WORDS = ["days?", "hours?", "hrs?", "weeks?", "wks?", "months?", "mos?", "sprints?"];
const UNIT = String.raw`(?:${UNIT_WORDS.map(ci).join("|")})`;
// The leading unit of a constraint's `scale` is stricter: `mo`/`mos` count only in lowercase there, so a scale such as
// "MOS rating" supplies no month unit. This only removes excuses; it never affects what is reported.
const SCALE_UNIT = String.raw`(?:${UNIT_WORDS.filter((w) => w !== "mos?").map(ci).join("|")}|mos?)`;
const QUALIFIER = String.raw`(?:${ci("working")}|${ci("business")}|${ci("calendar")})`;
// Master matched `<number> <unit>`. Abbreviations (wk, wks, mo, mos), a hyphen with no spaces (2-weeks), and a
// working/business/calendar qualifier before the unit are added; each only adds matches.
const NUM_UNIT = String.raw`\d+(?:\.\d+)?(?:\s+(?:${QUALIFIER}\s+)?|-(?:${QUALIFIER}-)?)?${UNIT}`;
export const TIME_RE = new RegExp(String.raw`\b${NUM_UNIT}\b|\b(?:${ci("due date")}|${ci("by end of")}|${ci("calendar week")})\b`);
const NUM_UNIT_RE = new RegExp(String.raw`^${NUM_UNIT}$`);
const NUM_UNIT_G = new RegExp(String.raw`\b${NUM_UNIT}\b`, "g");

/**
 * True when the match at `index` is the tail of a range or a decimal comma, such as "5 days" in "3-5 days",
 * "3–5 days", "2,5 days", or "3/5 days": the text before it ends with a digit and `-`, `–`, `—`, `,`, or `/`.
 * Such a match never states the duration on its own, so it is never excused and a source never states it.
 */
export function rangeTail(text: string, index: number): boolean {
  return /\d\s*[-–—,/]\s*$/.test(text.slice(Math.max(0, index - 8), index));
}

const UNIT_FAMILY: Record<string, string> = { day: "day", hour: "hour", hr: "hour", week: "week", wk: "week", month: "month", mo: "month", sprint: "sprint" };

interface Duration { number: number; family: string; qualifier: string }

/** Number, unit family, and qualifier of a numeric time unit, so "30-day", "30 days", and "30 Days" compare equal. */
function parseDuration(match: string): Duration | null {
  const m = /^(\d+(?:\.\d+)?)(?:[\s-]+(working|business|calendar))?[\s-]*([a-z]+)$/i.exec(match.trim());
  if (!m) return null;
  const word = m[3].toLowerCase();
  const family = UNIT_FAMILY[word] ?? UNIT_FAMILY[word.replace(/s$/, "")];
  return family ? { number: Number(m[1]), family, qualifier: (m[2] ?? "").toLowerCase() } : null;
}

const durationKey = (d: Duration) => `${d.number} ${d.qualifier} ${d.family}`;

function durationsIn(text: string, standalone = false): Duration[] {
  return [...text.matchAll(NUM_UNIT_G)].filter((m) => !standalone || !rangeTail(text, m.index)).map((m) => parseDuration(m[0])).filter((d): d is Duration => d !== null);
}

const QUOTE_RE = /"([^"\n]*)"|“([^”\n]*)”|`([^`\n]*)`/g;

interface Span { start: number; end: number; inner: string; innerStart: number }

function quotedSpans(text: string): Span[] {
  const spans: Span[] = [];
  let m: RegExpExecArray | null;
  while ((m = QUOTE_RE.exec(text))) {
    const inner = m[1] ?? m[2] ?? m[3] ?? "";
    spans.push({ start: m.index, end: m.index + m[0].length, inner, innerStart: m.index + 1 });
  }
  return spans;
}

const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}_]/u.test(c);

/** Ranges of `needle` inside `haystack`, as whole phrases (not inside a longer word). */
function phraseRanges(haystack: string, needle: string): [number, number][] {
  const out: [number, number][] = [];
  if (!needle) return out;
  let i = haystack.indexOf(needle);
  while (i !== -1) {
    if (!isWord(haystack[i - 1]) && !isWord(haystack[i + needle.length])) out.push([i, i + needle.length]);
    i = haystack.indexOf(needle, i + 1);
  }
  return out;
}

const str = (x: unknown) => (x === undefined || x === null ? "" : typeof x === "string" ? x : JSON.stringify(x));

export interface UpstreamRecord {
  /** The record's `statement`, the only free-text field searched for a duration. */
  statement: string;
  /** Durations stated by a constraint's goal: numeric with the unit from a qualifying scale, or a string goal that is only a duration. */
  thresholds: Duration[];
}

/**
 * The unit a constraint's `scale` measures, only when the scale starts with exactly one time unit (optionally
 * qualified), as in "Days until deletion", and contains no digits and no other time-unit word. Otherwise null.
 */
function scaleUnit(scale: string): { family: string; qualifier: string } | null {
  if (/\d/.test(scale)) return null;
  // The leading unit takes `mo`/`mos` only in lowercase (SCALE_UNIT); the check on the rest of the scale stays
  // case-insensitive, so both only ever reject more.
  const start = new RegExp(String.raw`^\s*(?:(${QUALIFIER})\s+)?(${SCALE_UNIT})\b`).exec(scale);
  if (!start) return null;
  const rest = scale.slice(start[0].length);
  if (new RegExp(String.raw`\b(?:${QUALIFIER}|days?|hours?|hrs?|weeks?|wks?|months?|mos?|sprints?)\b`, "i").test(rest)) return null;
  const word = start[2].toLowerCase();
  const family = UNIT_FAMILY[word] ?? UNIT_FAMILY[word.replace(/s$/, "")];
  return family ? { family, qualifier: (start[1] ?? "").toLowerCase() } : null;
}

/**
 * Durations stated by a constraint's goal: a numeric goal takes the unit from a qualifying scale; a string goal states
 * a duration only when it is nothing but one number+unit duration ("30 days"), consistent with the scale rule, so a
 * goal such as "99.9% per 30 days" does not back its measurement window. `stretch` and `fail` are not read: stretch
 * is optional and fail is a failure boundary, not the product's duration.
 */
function thresholdDurations(c: any): Duration[] {
  const goal = c?.goal;
  if (typeof goal === "string") { const d = NUM_UNIT_RE.test(goal.trim()) ? parseDuration(goal) : null; return d ? [d] : []; }
  if (typeof goal !== "number") return [];
  const unit = scaleUnit(typeof c?.scale === "string" ? c.scale : "");
  return unit ? [{ number: goal, family: unit.family, qualifier: unit.qualifier }] : [];
}

/** Upstream product records (constraints, capabilities, jobs), keyed by id. */
export function upstreamRecords(m: { constraints?: { data?: any } | null; capabilities?: { data?: any } | null; jobs?: { data?: any } | null }): Map<string, UpstreamRecord> {
  const map = new Map<string, UpstreamRecord>();
  for (const [doc, key] of [[m.constraints, "constraints"], [m.capabilities, "capabilities"], [m.jobs, "jobs"]] as const) {
    for (const r of doc?.data?.[key] ?? []) {
      if (!r || typeof r.id !== "string") continue;
      map.set(r.id, { statement: typeof r.statement === "string" ? r.statement : "", thresholds: key === "constraints" ? thresholdDurations(r) : [] });
    }
  }
  return map;
}

export interface DurationContext { upstream: Map<string, UpstreamRecord> }

/**
 * True when the record states `d`: same number and unit family, and the same qualifier when either side has one.
 * Sprints are a delivery cadence, not a product duration, so no source states a sprint count; the tail of a range in
 * the statement ("3-5 days") states nothing.
 */
function states(rec: UpstreamRecord, d: Duration): boolean {
  if (d.family === "sprint") return false;
  const all = [...durationsIn(rec.statement, true), ...rec.thresholds];
  return all.some((s) => s.number === d.number && s.family === d.family && (s.qualifier === d.qualifier || (!s.qualifier && !d.qualifier)));
}

type Declared = { literal: string; source: string };
type Ticket = { title?: unknown; description?: unknown; acceptance?: { evidence?: unknown; product_durations?: unknown }; stop_conditions?: unknown };

interface DeclarationCheck {
  /** Literals of valid declarations, with the duration keys each one may excuse. */
  valid: { index: number; literal: string; keys: Set<string>; statement: string }[];
  problems: string[];
}

interface DeclarationOptions {
  /** Report malformed declaration entries as problems; tickets leave their shape to the epic schema. */
  reportShape?: boolean;
  /** Declaration error for the entry's raw `literal:` form, or null when it is a usable plain or quoted single-line scalar. */
  literalProblem?: (index: number) => string | null;
}

function checkDeclarations(list: unknown, evidence: string, label: string, where: string, ctx: DurationContext, opts: DeclarationOptions = {}): DeclarationCheck {
  const { reportShape = false, literalProblem } = opts;
  const valid: DeclarationCheck["valid"] = [];
  const problems: string[] = [];
  if (list === undefined) return { valid, problems };
  if (!Array.isArray(list)) {
    if (reportShape) problems.push(`${label} must be a list of { literal, source } entries`);
    return { valid, problems };
  }
  const spans = quotedSpans(evidence);
  list.forEach((entry: unknown, i: number) => {
    const labelAt = `${label}[${i}]`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      if (reportShape) problems.push(`${labelAt} must be an object with string "literal" and "source"`);
      return; // the epic schema reports the shape for tickets
    }
    const record = entry as Record<string, unknown>;
    const unknown = Object.keys(record).filter((k) => k !== "literal" && k !== "source");
    if (reportShape && unknown.length) {
      problems.push(`${labelAt} has unknown ${unknown.length === 1 ? "key" : "keys"} ${unknown.map((k) => `"${k}"`).join(", ")}; entries accept only "literal" and "source"`);
    }
    if (typeof record.literal !== "string" || typeof record.source !== "string") {
      if (reportShape) problems.push(`${labelAt} must be an object with string "literal" and "source"`);
      return; // the epic schema reports the shape for tickets
    }
    const d: Declared = { literal: record.literal, source: record.source };
    const literalError = literalProblem ? literalProblem(i) : null;
    if (literalError) { problems.push(`${labelAt} ${literalError}`); return; }
    const units = durationsIn(d.literal);
    if (!units.length) { problems.push(`${labelAt} literal "${d.literal}" states no duration`); return; }
    const rest = d.literal.replace(NUM_UNIT_G, " ").replace(/[^\p{L}]+/gu, " ").trim();
    if (rest.split(/\s+/).filter(Boolean).length < 2) { problems.push(`${labelAt} literal "${d.literal}" is not a fixture phrase; declare the product text that carries the duration, not the duration alone`); return; }
    const up = ctx.upstream.get(d.source);
    if (up === undefined) { problems.push(`${labelAt} references ${d.source}, which is not an upstream constraint, capability, or job`); return; }
    const sprints = units.filter((u) => u.family === "sprint");
    if (sprints.length) { problems.push(`${labelAt} literal "${d.literal}" states a sprint count, which is a delivery cadence that no upstream record can state as a product duration`); return; }
    const missing = units.filter((u) => !states(up, u));
    if (missing.length) { problems.push(`${labelAt} literal "${d.literal}" states ${missing.map((u) => `"${u.number} ${u.qualifier ? `${u.qualifier} ` : ""}${u.family}${u.number === 1 ? "" : "s"}"`).join(", ")}, which ${d.source} does not state in its statement${d.source.startsWith("NFC-") ? " or thresholds" : ""}`); return; }
    if (!spans.some((s) => s.inner === d.literal || phraseRanges(s.inner, d.literal).length > 0)) { problems.push(`${labelAt} literal "${d.literal}" does not appear quoted in ${where}`); return; }
    valid.push({ index: i, literal: d.literal, keys: new Set(units.map(durationKey)), statement: up.statement });
  });
  return { valid, problems };
}

/** First time unit in `text` not excused by a valid declared product-duration fixture. */
function scanDeclaredDurations(text: string, valid: DeclarationCheck["valid"]): string | null {
  const spans = quotedSpans(text);
  const re = new RegExp(TIME_RE.source, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const at = m.index, end = at + m[0].length;
    const d = NUM_UNIT_RE.test(m[0]) ? parseDuration(m[0]) : null;
    const span = spans.find((s) => at >= s.innerStart && end <= s.innerStart + s.inner.length);
    const within = (v: { literal: string }) => !!span && phraseRanges(span.inner, v.literal).some(([a, b]) => at - span.innerStart >= a && end - span.innerStart <= b);
    let excused = false;
    if (d) {
      excused = !rangeTail(text, at) && valid.some((v) => v.keys.has(durationKey(d)) && within(v));
    } else {
      // A no-number phrase ("due date", "by end of", "calendar week") is excused only inside a valid declared
      // literal whose source statement contains the same phrase.
      const phrase = m[0].toLowerCase().replace(/\s+/g, " ");
      excused = valid.some((v) => within(v) && new RegExp(String.raw`\b${phrase}\b`, "i").test(v.statement));
    }
    if (!excused) return m[0];
  }
  return null;
}

/**
 * Checks one ticket for TSK-010. `match` is the first time unit to report, or null. Title, description, and stop
 * conditions are scanned as on master. In acceptance evidence, a match is excused only when it is a number+unit
 * duration inside a quoted span that equals a valid declared literal, or contains it as a whole phrase, only within
 * that declared phrase, only when that declaration's source states the same duration, and never when the match is the
 * tail of a range or decimal comma ("3-5 days", "2,5 days"). A no-number phrase ("due date", "by end of", "calendar
 * week") is excused only inside a valid declared literal whose source statement contains the same phrase. `problems`
 * lists invalid declarations.
 */
export function checkTicketDurations(t: Ticket, ctx: DurationContext): { match: string | null; problems: string[] } {
  const evidence = str(t.acceptance?.evidence);
  const { valid, problems } = checkDeclarations(t.acceptance?.product_durations, evidence, "acceptance.product_durations", "acceptance.evidence", ctx);
  for (const field of [t.title, t.description]) { const tm = TIME_RE.exec(str(field)); if (tm) return { match: tm[0], problems }; }
  const evidenceMatch = scanDeclaredDurations(evidence, valid);
  if (evidenceMatch) return { match: evidenceMatch, problems };
  // Scan each stop condition as written, so a duration at the start of a line inside an item is not hidden behind
  // the escaped newline that JSON.stringify produces.
  const stops = Array.isArray(t.stop_conditions) ? t.stop_conditions : t.stop_conditions === undefined ? [] : [t.stop_conditions];
  for (const sc of stops) { const ts = TIME_RE.exec(str(sc)); if (ts) return { match: ts[0], problems }; }
  return { match: null, problems };
}

type OffsetSpan = [number, number];

interface SpikeFrontMatter {
  data: Record<string, unknown> | null;
  duplicateDeclarationKey: boolean;
  content: string;
  contentStart: number;
  bodyStart: number;
}

/** Recognizes a leading YAML front matter block only when it closes with a `---` line and parses as a mapping. */
function splitSpikeFrontMatter(text: string, path: string): SpikeFrontMatter | null {
  if (!text.startsWith("---\n")) return null;
  const fence = /^---[ \t]*$/gm;
  fence.lastIndex = 4;
  const close = fence.exec(text);
  if (!close) return null;
  const content = text.slice(4, close.index);
  let bodyStart = close.index + close[0].length;
  if (text[bodyStart] === "\n") bodyStart++;
  let data: Record<string, unknown> | null = null;
  let duplicateDeclarationKey = false;
  try {
    const parsed = parseYaml(content, path);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) data = parsed as Record<string, unknown>;
  } catch (error) {
    // Unreadable front matter excuses nothing. Keep the declaration diagnostic when the YAML loader caught a duplicate.
    duplicateDeclarationKey = error instanceof DuplicateKeyError && productDurationsRegion(content) !== null;
  }
  return { data, content, contentStart: 4, bodyStart, duplicateDeclarationKey };
}

function leadingIndent(line: string): number {
  return line.length - line.trimStart().length;
}

function quoteEnd(text: string, pos: number, limit: number): number {
  const q = text[pos];
  let i = pos + 1;
  while (i < limit) {
    if (q === '"' && text[i] === "\\") i += 2;
    else if (text[i] === q) {
      if (q === "'" && text[i + 1] === "'") i += 2;
      else return i + 1;
    } else i++;
  }
  return limit;
}

function flowCollectionEnd(content: string, start: number, end: number): number {
  let depth = 0;
  let i = start;
  while (i < end) {
    const c = content[i];
    if (c === '"' || c === "'") { i = quoteEnd(content, i, end); continue; }
    if (c === "#" && (i === start || /\s/.test(content[i - 1]))) {
      const nl = content.indexOf("\n", i);
      i = nl === -1 || nl >= end ? end : nl + 1;
      continue;
    }
    if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") { depth--; if (depth <= 0) return i + 1; }
    i++;
  }
  return end;
}

/** A `literal:` value: a plain or quoted single-line scalar, a block or multi-line value, or a node property or alias. */
type LiteralForm =
  | { kind: "scalar"; span: OffsetSpan; value: string }
  | { kind: "multiline" }
  | { kind: "property" };

const NOT_SINGLE_LINE: LiteralForm = { kind: "multiline" };
const NODE_PROPERTY: LiteralForm = { kind: "property" };
const startsWithNodeProperty = (first: string) => first === "!" || first === "&" || first === "*";

/** Offset of the first flow separator after a `literal:` value that carries node properties or an alias. */
function flowPropertyEnd(content: string, start: number, end: number): number {
  let p = start;
  while (p < end) {
    while (p < end && /[ \t]/.test(content[p])) p++;
    if (p >= end) return end;
    const c = content[p];
    if (startsWithNodeProperty(c)) {
      p++;
      while (p < end && !/[\s,[\]{}]/.test(content[p])) p++;
      continue;
    }
    if (c === "#") return p;
    if (c === '"' || c === "'") return quoteEnd(content, p, end);
    let q = p;
    while (q < end) {
      const d = content[q];
      if (d === "," || d === "}" || d === "]" || d === "\n") break;
      if (d === "#" && q > p && /[ \t]/.test(content[q - 1])) break;
      q++;
    }
    return q;
  }
  return end;
}

function flowLiteralForm(content: string, start: number, end: number): { form: LiteralForm; next: number } {
  let p = start;
  while (p < end && /[ \t]/.test(content[p])) p++;
  if (p >= end) return { form: NOT_SINGLE_LINE, next: end };
  const c = content[p];
  if (startsWithNodeProperty(c)) return { form: NODE_PROPERTY, next: flowPropertyEnd(content, p, end) };
  if (c === '"' || c === "'") {
    const close = quoteEnd(content, p, end);
    const raw = content.slice(p, close);
    if (raw.includes("\n")) return { form: NOT_SINGLE_LINE, next: close };
    const value = decodeRawLiteral(raw);
    if (value === null) return { form: NOT_SINGLE_LINE, next: close };
    return { form: { kind: "scalar", span: [p + 1, close - 1], value }, next: close };
  }
  let q = p;
  while (q < end) {
    const d = content[q];
    if (d === "," || d === "}" || d === "]" || d === "\n") break;
    if (d === "#" && q > p && /[ \t]/.test(content[q - 1])) break;
    q++;
  }
  const raw = content.slice(p, q).replace(/[ \t]+$/, "");
  if (!raw) return { form: NOT_SINGLE_LINE, next: q };
  return { form: { kind: "scalar", span: [p, p + raw.length], value: raw }, next: q };
}

function flowLiteralForms(content: string, start: number, end: number): LiteralForm[] {
  const forms: LiteralForm[] = [];
  let i = start;
  let expectKey = false;
  while (i < end) {
    const c = content[i];
    if (c === "#" && (i === start || /\s/.test(content[i - 1]))) {
      const nl = content.indexOf("\n", i);
      i = nl === -1 || nl >= end ? end : nl + 1;
      continue;
    }
    if (c === "{") { expectKey = true; i++; continue; }
    if (c === "[" || c === "}" || c === "]") { expectKey = false; i++; continue; }
    if (c === ",") { expectKey = true; i++; continue; }
    if (!expectKey) {
      if (c === '"' || c === "'") { i = quoteEnd(content, i, end); continue; }
      i++;
      continue;
    }
    if (/\s/.test(c)) { i++; continue; }
    let keyEnd: number;
    let key: string;
    if (c === '"' || c === "'") {
      keyEnd = quoteEnd(content, i, end);
      key = content.slice(i + 1, Math.max(i + 1, keyEnd - 1));
    } else {
      let p = i;
      while (p < end && !/[\s:,{}\[\]]/.test(content[p])) p++;
      keyEnd = p;
      key = content.slice(i, p);
    }
    let p = keyEnd;
    while (p < end && /[ \t]/.test(content[p])) p++;
    if (p >= end || content[p] !== ":") {
      i = Math.max(keyEnd, i + 1);
      expectKey = false;
      continue;
    }
    p++;
    while (p < end && /[ \t]/.test(content[p])) p++;
    if (key === "literal") {
      const { form, next } = flowLiteralForm(content, p, end);
      forms.push(form);
      i = next;
    } else i = p;
    expectKey = false;
  }
  return forms;
}

interface FrontMatterRegion { inline: string; inlineStart: number; blockStart: number; end: number }

function productDurationsRegion(content: string): FrontMatterRegion | null {
  const key = /^(?:product_durations|"product_durations"|'product_durations')[ \t]*:/m.exec(content);
  if (!key) return null;
  const keyLineEnd = content.indexOf("\n", key.index);
  const keyEnd = keyLineEnd === -1 ? content.length : keyLineEnd;
  let valueStart = key.index + key[0].length;
  while (valueStart < keyEnd && (content[valueStart] === " " || content[valueStart] === "\t")) valueStart++;
  const inline = content.slice(valueStart, keyEnd);
  let end = content.length;
  let pos = keyLineEnd === -1 ? content.length : keyLineEnd + 1;
  while (pos < content.length) {
    const nl = content.indexOf("\n", pos);
    const lineEnd = nl === -1 ? content.length : nl;
    const line = content.slice(pos, lineEnd);
    if (line.length && !/^\s/.test(line) && !line.startsWith("#") && !/^-(?:\s|$)/.test(line)) { end = pos; break; }
    if (nl === -1) break;
    pos = nl + 1;
  }
  return { inline, inlineStart: valueStart, blockStart: keyLineEnd === -1 ? content.length : keyLineEnd + 1, end };
}

function lineStartAfter(content: string, offset: number, end: number): number {
  const nl = content.indexOf("\n", offset);
  return nl === -1 || nl >= end ? end : nl + 1;
}

/** Offset of the first line after `from` that is neither blank nor indented deeper than `keyIndent`; the body of a
 * block scalar or a plain continuation, which holds no keys. */
function skipIndentedBody(content: string, from: number, end: number, keyIndent: number): number {
  let pos = from;
  while (pos < end) {
    const nl = content.indexOf("\n", pos);
    const lineEnd = nl === -1 || nl >= end ? end : nl;
    const text = content.slice(pos, lineEnd);
    if (text.trim() && leadingIndent(text) <= keyIndent) return pos;
    if (lineEnd === end) return end;
    pos = lineEnd + 1;
  }
  return end;
}

/** True when a plain scalar on the `literal:` line folds onto a following, more-indented line. */
function plainContinues(content: string, from: number, end: number, keyIndent: number): boolean {
  let pos = from;
  while (pos < end) {
    const nl = content.indexOf("\n", pos);
    const lineEnd = nl === -1 || nl >= end ? end : nl;
    const text = content.slice(pos, lineEnd);
    if (text.trim()) return leadingIndent(text) > keyIndent;
    if (lineEnd === end) return false;
    pos = lineEnd + 1;
  }
  return false;
}

function blockLiteralForms(content: string, start: number, end: number): LiteralForm[] {
  const forms: LiteralForm[] = [];
  const KEY_LINE = /^(?:"([^"]*)"|'([^']*)'|([^\s:#][^:]*?))[ \t]*:[ \t]*(.*)$/;
  let pos = start;
  while (pos < end) {
    const lineStart = pos;
    const nl = content.indexOf("\n", pos);
    const lineEnd = nl === -1 || nl >= end ? end : nl;
    const nextLine = lineEnd === end ? end : lineEnd + 1;
    const text = content.slice(lineStart, lineEnd);
    const indent = leadingIndent(text);
    let body = text.slice(indent);
    let bodyStart = lineStart + indent;
    pos = nextLine;
    if (!body.trim() || body.startsWith("#")) continue;
    const dash = /^-(?:\s+|$)/.exec(body);
    if (dash) {
      bodyStart += dash[0].length;
      body = body.slice(dash[0].length);
      if (body.startsWith("{")) {
        const collectionEnd = flowCollectionEnd(content, bodyStart, end);
        forms.push(...flowLiteralForms(content, bodyStart, collectionEnd));
        pos = lineStartAfter(content, collectionEnd, end);
        continue;
      }
    }
    const m = KEY_LINE.exec(body);
    if (!m) continue;
    const key = m[1] ?? m[2] ?? m[3] ?? "";
    if (key !== "literal") continue;
    const value = m[4] ?? "";
    const valueStart = bodyStart + (m[0].length - value.length);
    const keyIndent = bodyStart - lineStart;
    if (startsWithNodeProperty(value[0] ?? "")) {
      forms.push(NODE_PROPERTY);
      if (plainContinues(content, nextLine, end, keyIndent)) pos = skipIndentedBody(content, nextLine, end, keyIndent);
      continue;
    }
    if (/^[|>]/.test(value)) {
      forms.push(NOT_SINGLE_LINE);
      pos = skipIndentedBody(content, nextLine, end, keyIndent);
      continue;
    }
    if (value.startsWith('"') || value.startsWith("'")) {
      const close = quoteEnd(content, valueStart, end);
      if (close > lineEnd) {
        forms.push(NOT_SINGLE_LINE);
        pos = lineStartAfter(content, close, end);
        continue;
      }
      const valueDecoded = decodeRawLiteral(content.slice(valueStart, close));
      forms.push(valueDecoded === null ? NOT_SINGLE_LINE : { kind: "scalar", span: [valueStart + 1, close - 1], value: valueDecoded });
      continue;
    }
    const commentAt = value.search(/[ \t]#/);
    const plain = (commentAt === -1 ? value : value.slice(0, commentAt)).replace(/[ \t]+$/, "");
    if (!plain || plainContinues(content, nextLine, end, keyIndent)) {
      forms.push(NOT_SINGLE_LINE);
      pos = skipIndentedBody(content, nextLine, end, keyIndent);
      continue;
    }
    forms.push({ kind: "scalar", span: [valueStart, valueStart + plain.length], value: plain });
  }
  return forms;
}

/** Forms of every `literal:` value in the `product_durations` front matter region, in document order. */
function literalForms(content: string): LiteralForm[] {
  const region = productDurationsRegion(content);
  if (!region) return [];
  const trimmed = region.inline.trim();
  if (trimmed && !trimmed.startsWith("#")) {
    const first = trimmed[0];
    return first === "[" || first === "{" ? flowLiteralForms(content, region.inlineStart, region.end) : [];
  }
  return blockLiteralForms(content, region.blockStart, region.end);
}

function decodeRawLiteral(raw: string): string | null {
  try {
    const parsed = parseYaml(`v: ${raw}`, "spike front matter");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const v = (parsed as Record<string, unknown>).v;
      return typeof v === "string" ? v : null;
    }
  } catch {
    // Fall through: a value that cannot be decoded is not excused.
  }
  return null;
}

interface SpikeLiteralSpans {
  /** Content span of declaration entry `index`'s scalar, or null when it cannot excuse a duration. */
  span(index: number): OffsetSpan | null;
  /** Declaration error for entry `index`'s raw `literal:` form, or null when it is a usable single-line scalar. */
  problem(index: number): string | null;
}

/**
 * Pairs each front matter declaration with its raw `literal:` form, so a block scalar, a literal spanning lines, or a
 * value carrying a node property or alias is rejected and only a plain or quoted single-line scalar whose own raw text
 * equals the declared literal can excuse a duration. Forms are paired by position when the counts agree and by scalar
 * value otherwise.
 */
function spikeLiterals(content: string, declarations: unknown[]): SpikeLiteralSpans {
  const forms = literalForms(content);
  const spans: (OffsetSpan | null)[] = declarations.map(() => null);
  const problems: (string | null)[] = declarations.map(() => null);
  const byPosition = forms.length === declarations.length;
  const used = new Set<number>();
  declarations.forEach((entry, i) => {
    const record = entry && typeof entry === "object" && !Array.isArray(entry) ? (entry as Record<string, unknown>) : null;
    const literal = record && typeof record.literal === "string" ? record.literal : null;
    if (literal === null) return;
    const at = byPosition ? i : forms.findIndex((f, j) => !used.has(j) && f.kind === "scalar" && f.value === literal);
    if (at === -1) { problems[i] = "literal must be a single-line scalar"; return; }
    used.add(at);
    const form = forms[at];
    if (form.kind === "property") { problems[i] = "literal must be a plain or quoted single-line scalar without tags or anchors"; return; }
    if (form.kind === "multiline" || form.value !== literal) { problems[i] = "literal must be a single-line scalar"; return; }
    spans[i] = form.span;
  });
  return { problem: (i) => problems[i] ?? null, span: (i) => spans[i] ?? null };
}

interface FrontMatterKeyHit { name: string; plain: boolean; topLevel: boolean; offset: number }

interface BlockKeyHit { name: string; plain: boolean; offset: number; valueStart: number }

const startsPlainKeyIndicator = (c: string) => c === '"' || c === "'" || c === "!" || c === "&" || c === "*" || c === "?";
const blockKeyColon = (content: string, p: number, lineEnd: number) => content[p] === ":" && (p + 1 === lineEnd || content[p + 1] === " " || content[p + 1] === "\t");

/** Parses one block mapping key line, flagging any quoted, tagged, anchored, aliased, or explicit key as non-plain. */
function parseBlockKey(content: string, start: number, lineEnd: number): BlockKeyHit | null {
  let pos = start;
  let nonPlain = false;
  while (pos < lineEnd) {
    while (pos < lineEnd && /[ \t]/.test(content[pos])) pos++;
    if (pos >= lineEnd) return null;
    const c = content[pos];
    if (c === '"' || c === "'") {
      const close = quoteEnd(content, pos, lineEnd);
      const name = content.slice(pos + 1, Math.max(pos + 1, close - 1));
      let p = close;
      while (p < lineEnd && /[ \t]/.test(content[p])) p++;
      if (!blockKeyColon(content, p, lineEnd)) return null;
      return { name, plain: false, offset: start, valueStart: p + 1 };
    }
    if (c === "!" || c === "&") {
      nonPlain = true;
      let p = pos + 1;
      while (p < lineEnd && !/[ \t:[\]{},]/.test(content[p])) p++;
      pos = p;
      continue;
    }
    if (c === "*") {
      let p = pos + 1;
      const nameStart = p;
      while (p < lineEnd && !/[ \t:[\]{},]/.test(content[p])) p++;
      const name = content.slice(nameStart, p);
      while (p < lineEnd && /[ \t]/.test(content[p])) p++;
      if (!blockKeyColon(content, p, lineEnd)) return null;
      return { name, plain: false, offset: start, valueStart: p + 1 };
    }
    if (c === "?" && (pos + 1 === lineEnd || /\s/.test(content[pos + 1]))) {
      const rest = content.slice(pos + 1, lineEnd).trim();
      const colon = /:[ \t]|:$/.exec(rest);
      return { name: colon ? rest.slice(0, colon.index).trim() : rest, plain: false, offset: start, valueStart: lineEnd };
    }
    let p = pos;
    let colon = -1;
    for (; p < lineEnd; p++) {
      if (blockKeyColon(content, p, lineEnd)) { colon = p; break; }
      if (content[p] === "#" && p > pos && /[ \t]/.test(content[p - 1])) break;
    }
    if (colon === -1) return null;
    const name = content.slice(pos, colon).trimEnd();
    if (!name) return null;
    return { name, plain: !nonPlain && !startsPlainKeyIndicator(name[0] ?? ""), offset: start, valueStart: colon + 1 };
  }
  return null;
}

/** Collects mapping key hits inside a flow collection, flagging quoted, tagged, anchored, aliased, and explicit keys. */
function scanFlowKeys(content: string, start: number, end: number, hits: FrontMatterKeyHit[]): void {
  let i = start;
  let expectKey = false;
  while (i < end) {
    const c = content[i];
    if (c === "#" && (i === start || /\s/.test(content[i - 1]))) {
      const nl = content.indexOf("\n", i);
      i = nl === -1 || nl >= end ? end : nl + 1;
      continue;
    }
    if (c === "{") { expectKey = true; i++; continue; }
    if (c === "[" || c === "}" || c === "]") { expectKey = false; i++; continue; }
    if (c === ",") { expectKey = true; i++; continue; }
    if (!expectKey) {
      if (c === '"' || c === "'") { i = quoteEnd(content, i, end); continue; }
      i++;
      continue;
    }
    if (/\s/.test(c)) { i++; continue; }
    const keyStart = i;
    let p = i;
    let plain = true;
    let name = "";
    while (p < end) {
      const ch = content[p];
      if (ch === "!" || ch === "&") {
        plain = false;
        p++;
        while (p < end && !/[\s,[\]{}:]/.test(content[p])) p++;
        while (p < end && /[ \t\r\n]/.test(content[p])) p++;
        continue;
      }
      if (ch === "?" && (p + 1 >= end || /\s/.test(content[p + 1]))) {
        plain = false;
        p++;
        while (p < end && /[ \t\r\n]/.test(content[p])) p++;
        continue;
      }
      if (ch === "*") {
        plain = false;
        const tokenStart = p;
        p++;
        while (p < end && !/[\s,[\]{}:]/.test(content[p])) p++;
        name = content.slice(tokenStart, p);
        while (p < end && /[ \t\r\n]/.test(content[p])) p++;
        break;
      }
      if (ch === '"' || ch === "'") {
        plain = false;
        const close = quoteEnd(content, p, end);
        name = content.slice(p + 1, Math.max(p + 1, close - 1));
        p = close;
        while (p < end && /[ \t\r\n]/.test(content[p])) p++;
        break;
      }
      const tokenStart = p;
      while (p < end && !/[\s:[\]{},]/.test(content[p])) p++;
      name = content.slice(tokenStart, p);
      if (startsPlainKeyIndicator(name[0] ?? "")) plain = false;
      while (p < end && /[ \t\r\n]/.test(content[p])) p++;
      break;
    }
    if (p < end && content[p] === ":") {
      hits.push({ name, plain, topLevel: false, offset: keyStart });
      i = p + 1;
      expectKey = false;
    } else {
      i = Math.max(keyStart + 1, p);
      expectKey = false;
    }
  }
}

/** All mapping key occurrences in the front matter, distinguishing block top-level keys from nested and flow keys. */
function frontMatterKeys(content: string): FrontMatterKeyHit[] {
  const hits: FrontMatterKeyHit[] = [];
  let pos = 0;
  let rootIndent: number | null = null;
  while (pos < content.length) {
    const lineStart = pos;
    const nl = content.indexOf("\n", pos);
    const lineEnd = nl === -1 ? content.length : nl;
    const nextLine = nl === -1 ? content.length : nl + 1;
    const line = content.slice(lineStart, lineEnd);
    pos = nextLine;
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = leadingIndent(line);
    let bodyStart = lineStart + indent;
    let body = line.slice(indent);
    for (let dash = /^-(?:\s+|$)/.exec(body); dash; dash = /^-(?:\s+|$)/.exec(body)) {
      bodyStart += dash[0].length;
      body = body.slice(dash[0].length);
    }
    if (!body.trim() || body.startsWith("#")) continue;
    if (body[0] === "{" || body[0] === "[") {
      const collectionEnd = flowCollectionEnd(content, bodyStart, content.length);
      scanFlowKeys(content, bodyStart, collectionEnd, hits);
      pos = lineStartAfter(content, collectionEnd, content.length);
      continue;
    }
    const key = parseBlockKey(content, bodyStart, lineEnd);
    if (!key) continue;
    const keyIndent = bodyStart - lineStart;
    if (rootIndent === null) rootIndent = keyIndent;
    hits.push({ name: key.name, plain: key.plain, topLevel: keyIndent === rootIndent, offset: key.offset });
    const valueStart = key.valueStart;
    let p = valueStart;
    while (p < lineEnd && /[ \t]/.test(content[p])) p++;
    const value = content.slice(p, lineEnd);
    if (!value || value.startsWith("#")) continue;
    if (value[0] === "{" || value[0] === "[") {
      const collectionEnd = flowCollectionEnd(content, p, content.length);
      scanFlowKeys(content, p, collectionEnd, hits);
      pos = lineStartAfter(content, collectionEnd, content.length);
      continue;
    }
    if (value[0] === "|" || value[0] === ">") {
      pos = skipIndentedBody(content, nextLine, content.length, keyIndent);
      continue;
    }
    if (value[0] === '"' || value[0] === "'") {
      const close = quoteEnd(content, p, content.length);
      if (close > lineEnd) pos = lineStartAfter(content, close, content.length);
      continue;
    }
    pos = skipIndentedBody(content, nextLine, content.length, keyIndent);
  }
  return hits;
}

/** True only when every front matter key is plain and once, and literal/source occurrences match the parsed entries in order. */
function spikeDeclarationKeysMatch(content: string, declarations: unknown): boolean {
  const hits = frontMatterKeys(content);
  if (hits.some((h) => !h.plain)) return false;
  const productKeys = hits.filter((h) => h.topLevel && h.name === "product_durations");
  if (productKeys.length !== 1) return false;
  const region = productDurationsRegion(content);
  if (!region) return false;
  const productKey = productKeys[0];
  const inside = hits.filter((h) => h.offset > productKey.offset && h.offset < region.end);
  const literals = inside.filter((h) => h.name === "literal");
  const sources = inside.filter((h) => h.name === "source");
  const entries = Array.isArray(declarations) ? declarations.length : 0;
  if (literals.length !== entries || sources.length !== entries) return false;
  const ordered = inside.filter((h) => h.name === "literal" || h.name === "source").sort((a, b) => a.offset - b.offset);
  for (let i = 0; i < entries; i++) {
    const a = ordered[2 * i]?.name;
    const b = ordered[2 * i + 1]?.name;
    if (!((a === "literal" && b === "source") || (a === "source" && b === "literal"))) return false;
  }
  return true;
}

/** First time unit in raw spike text outside the excused spans. */
function scanRawSpikeText(text: string, excused: OffsetSpan[]): string | null {
  const re = new RegExp(TIME_RE.source, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const at = m.index, end = at + m[0].length;
    if (!excused.some(([a, b]) => at >= a && end <= b)) return m[0];
  }
  return null;
}

/**
 * Checks one spike report for TSK-010. The whole raw file is scanned as on master, CRLF normalized to LF. Front matter
 * is recognized only when it opens and closes with `---` and parses as a mapping; a leading thematic break or other
 * untyped front matter declares nothing and reports no shape error. A valid `product_durations` entry uses the ticket
 * declaration rules and accepts only `literal` and `source`, written as a plain or quoted single-line scalar on the
 * `literal:` line with nothing else in the raw value: a block scalar (`|`, `>`), a literal spanning lines, or a value
 * carrying a node property or alias (`!tag`, `&anchor`, `!!str`, `*alias`) is a declaration error and excuses nothing.
 * Front matter that declares `product_durations` must use plain keys, each once: every key in the whole front matter is
 * unquoted, untagged, unanchored, and unaliased, there is exactly one top-level `product_durations` key, and the raw
 * `literal:` and `source:` keys match the parsed entries one per entry in order; any violation excuses nothing.
 * A match is excused only inside a valid declaration's `literal:` scalar in the front matter, when the scalar's own
 * raw text equals the declared literal (escapes decoded only for comparison when quoted), or inside a quoted span of
 * the body that matches a valid declared literal.
 */
export function checkSpikeDurations(raw: string, path: string, ctx: DurationContext): { match: string | null; problems: string[] } {
  const text = raw.replace(/\r\n/g, "\n");
  const fm = splitSpikeFrontMatter(text, path);
  const body = fm ? text.slice(fm.bodyStart) : text;
  const frontMatter = fm?.data ?? null;
  const declaresProductDurations = frontMatter !== null && Object.prototype.hasOwnProperty.call(frontMatter, "product_durations");
  const declarations = declaresProductDurations ? frontMatter.product_durations : undefined;
  const keysMatch = !fm || (!fm.duplicateDeclarationKey && (!declaresProductDurations || spikeDeclarationKeysMatch(fm.content, declarations)));
  const literals = fm && keysMatch && Array.isArray(declarations) ? spikeLiterals(fm.content, declarations) : null;
  const declared = checkDeclarations(declarations, body, "product_durations", "the spike report", ctx, { reportShape: true, literalProblem: (i) => literals?.problem(i) ?? null });
  const problems = [...declared.problems];
  if (!keysMatch) {
    problems.push("front matter that declares product_durations must use plain keys, each once");
    declared.valid.length = 0;
  }
  if (!fm) return { match: scanDeclaredDurations(body, declared.valid), problems };
  const excused: OffsetSpan[] = declared.valid
    .map((v) => literals?.span(v.index) ?? null)
    .filter((s): s is OffsetSpan => s !== null)
    .map(([a, b]) => [a + fm.contentStart, b + fm.contentStart]);
  const prefixMatch = scanRawSpikeText(text.slice(0, fm.bodyStart), excused);
  const match = prefixMatch ?? scanDeclaredDurations(body, declared.valid);
  return { match, problems };
}
