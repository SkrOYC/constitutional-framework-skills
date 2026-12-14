// TSK-010: any time unit in a ticket's title, description, acceptance evidence, or stop conditions, or in a spike,
// is reported as a delivery estimate or schedule commitment. The only exception is structural: a time unit inside a
// quoted span of acceptance.evidence is excused when that span is, or contains as a whole phrase, the `literal` of a
// declared `acceptance.product_durations` entry whose upstream product record exists and states the same duration.
// Nothing about the surrounding wording is interpreted.

const UNIT = String.raw`(?:days?|hours?|hrs?|weeks?|wks?|months?|mos?|sprints?)`;
// Master matched `<number> <unit>`. Abbreviations (wk, wks, mo, mos), a hyphen (2-weeks), and working/business/calendar
// before the unit are added; each only adds matches.
const NUM_UNIT = String.raw`\d+(?:\.\d+)?[\s-]*(?:(?:working|business|calendar)\s+)?${UNIT}`;
export const TIME_RE = new RegExp(String.raw`\b${NUM_UNIT}\b|\b(?:due date|by end of|calendar week)\b`, "i");
const NUM_UNIT_G = new RegExp(String.raw`\b${NUM_UNIT}\b`, "gi");

const UNIT_FAMILY: Record<string, string> = { day: "day", hour: "hour", hr: "hour", week: "week", wk: "week", month: "month", mo: "month", sprint: "sprint" };

/** Canonical key of a numeric time unit, so "30-day", "30 days", and "30 Days" compare equal. */
function unitKey(match: string): string | null {
  const m = /^(\d+(?:\.\d+)?)[\s-]*(?:(?:working|business|calendar)\s+)?([a-z]+)$/i.exec(match.trim());
  if (!m) return null;
  const word = m[2].toLowerCase();
  const family = UNIT_FAMILY[word] ?? UNIT_FAMILY[word.replace(/s$/, "")];
  return family ? `${Number(m[1])} ${family}` : null;
}

function unitKeys(text: string): Set<string> {
  const keys = new Set<string>();
  for (const m of text.matchAll(NUM_UNIT_G)) { const k = unitKey(m[0]); if (k) keys.add(k); }
  return keys;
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

/** True when `needle` occurs in `haystack` as a whole phrase (not inside a longer word). */
function containsPhrase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  let i = haystack.indexOf(needle);
  while (i !== -1) {
    if (!isWord(haystack[i - 1]) && !isWord(haystack[i + needle.length])) return true;
    i = haystack.indexOf(needle, i + 1);
  }
  return false;
}

/** Ranges of `needle` inside `haystack`, as whole phrases. */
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

/** Text of each upstream product record (constraints, capabilities, jobs), keyed by id. */
export function upstreamRecords(m: { constraints?: { data?: any } | null; capabilities?: { data?: any } | null; jobs?: { data?: any } | null }): Map<string, string> {
  const map = new Map<string, string>();
  for (const [doc, key] of [[m.constraints, "constraints"], [m.capabilities, "capabilities"], [m.jobs, "jobs"]] as const) {
    for (const r of doc?.data?.[key] ?? []) if (r && typeof r.id === "string") map.set(r.id, Object.values(r).filter((v) => typeof v === "string" || typeof v === "number").join(" "));
  }
  return map;
}

export interface DurationContext { upstream: Map<string, string> }

type Declared = { literal: string; source: string };

/**
 * Checks a ticket's declared product durations. Returns the literals that are valid (usable to excuse evidence)
 * and a problem message for each invalid declaration.
 */
export function checkDeclarations(t: { acceptance?: { product_durations?: unknown; evidence?: unknown } }, ctx: DurationContext): { valid: string[]; problems: string[] } {
  const valid: string[] = [];
  const problems: string[] = [];
  const list = t.acceptance?.product_durations;
  if (!Array.isArray(list)) return { valid, problems };
  const evidence = str(t.acceptance?.evidence);
  const spans = quotedSpans(evidence);
  list.forEach((d: Declared, i: number) => {
    if (!d || typeof d.literal !== "string" || typeof d.source !== "string") return; // schema reports the shape
    const label = `acceptance.product_durations[${i}]`;
    const units = [...d.literal.matchAll(NUM_UNIT_G)].map((m) => m[0]);
    if (!units.length) { problems.push(`${label} literal "${d.literal}" states no duration`); return; }
    const rest = d.literal.replace(NUM_UNIT_G, " ").replace(/[^\p{L}]+/gu, " ").trim();
    if (rest.split(/\s+/).filter(Boolean).length < 2) { problems.push(`${label} literal "${d.literal}" is not a fixture phrase; declare the product text that carries the duration, not the duration alone`); return; }
    const up = ctx.upstream.get(d.source);
    if (up === undefined) { problems.push(`${label} references ${d.source}, which is not an upstream constraint, capability, or job`); return; }
    const stated = unitKeys(up);
    const missing = units.filter((u) => { const k = unitKey(u); return k === null || !stated.has(k); });
    if (missing.length) { problems.push(`${label} literal "${d.literal}" states ${missing.map((u) => `"${u}"`).join(", ")}, which ${d.source} does not state`); return; }
    if (!spans.some((s) => s.inner === d.literal || containsPhrase(s.inner, d.literal))) { problems.push(`${label} literal "${d.literal}" does not appear quoted in acceptance.evidence`); return; }
    valid.push(d.literal);
  });
  return { valid, problems };
}

/**
 * Returns the first time unit in a ticket that TSK-010 reports, or null. Title, description, and stop conditions are
 * scanned as on master. In acceptance evidence, a match is excused only inside a quoted span that equals a valid
 * declared literal or contains it as a whole phrase, and only within that declared phrase.
 */
export function ticketTimeUnit(t: { title?: unknown; description?: unknown; acceptance?: { evidence?: unknown; product_durations?: unknown }; stop_conditions?: unknown }, ctx: DurationContext): string | null {
  for (const field of [t.title, t.description]) { const tm = TIME_RE.exec(str(field)); if (tm) return tm[0]; }
  const evidence = str(t.acceptance?.evidence);
  const { valid } = checkDeclarations(t, ctx);
  const spans = quotedSpans(evidence);
  const re = new RegExp(TIME_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(evidence))) {
    const at = m.index, end = at + m[0].length;
    const span = spans.find((s) => at >= s.innerStart && end <= s.innerStart + s.inner.length);
    const excused = !!span && valid.some((lit) => phraseRanges(span.inner, lit).some(([a, b]) => at - span.innerStart >= a && end - span.innerStart <= b));
    if (!excused) return m[0];
  }
  const ts = TIME_RE.exec(str(t.stop_conditions));
  return ts ? ts[0] : null;
}
