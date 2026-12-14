// TSK-010: any time unit in a ticket's title, description, acceptance evidence, or stop conditions, or in a spike,
// is reported as a delivery estimate or schedule commitment. The only exception is structural: a number+unit match
// inside a quoted span of acceptance.evidence is excused when that span is, or contains as a whole phrase, the
// `literal` of a declared `acceptance.product_durations` entry whose upstream product record exists and states the
// same duration (same number, unit, and qualifier). Nothing about the surrounding wording is interpreted.

const UNIT = String.raw`(?:days?|hours?|hrs?|weeks?|wks?|months?|mos?|sprints?)`;
const QUALIFIER = String.raw`(?:working|business|calendar)`;
// Master matched `<number> <unit>`. Abbreviations (wk, wks, mo, mos), a hyphen with no spaces (2-weeks), and a
// working/business/calendar qualifier before the unit are added; each only adds matches.
const NUM_UNIT = String.raw`\d+(?:\.\d+)?(?:\s+(?:${QUALIFIER}\s+)?|-(?:${QUALIFIER}-)?)?${UNIT}`;
export const TIME_RE = new RegExp(String.raw`\b${NUM_UNIT}\b|\b(?:due date|by end of|calendar week)\b`, "i");
const NUM_UNIT_RE = new RegExp(String.raw`^${NUM_UNIT}$`, "i");
const NUM_UNIT_G = new RegExp(String.raw`\b${NUM_UNIT}\b`, "gi");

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

function durationsIn(text: string): Duration[] {
  return [...text.matchAll(NUM_UNIT_G)].map((m) => parseDuration(m[0])).filter((d): d is Duration => d !== null);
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
  /** Durations stated by a constraint's threshold shape: a numeric goal, stretch, or fail on a scale that names a time unit. */
  thresholds: Duration[];
}

const SCALE_UNIT_RE = new RegExp(String.raw`\b(?:(${QUALIFIER})\s+)?(days?|hours?|hrs?|weeks?|months?|sprints?)\b`, "gi");

function thresholdDurations(c: any): Duration[] {
  const out: Duration[] = [];
  const scale = typeof c?.scale === "string" ? c.scale : "";
  const units = [...scale.matchAll(SCALE_UNIT_RE)].map((m) => ({ family: UNIT_FAMILY[m[2].toLowerCase()] ?? UNIT_FAMILY[m[2].toLowerCase().replace(/s$/, "")], qualifier: (m[1] ?? "").toLowerCase() }));
  for (const field of ["goal", "stretch", "fail"]) {
    const v = c?.[field];
    if (typeof v === "number") for (const u of units) if (u.family) out.push({ number: v, family: u.family, qualifier: u.qualifier });
    else if (typeof v === "string") out.push(...durationsIn(v));
  }
  return out;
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

/** True when the record states `d`: same number and unit family, and the same qualifier when either side has one. */
function states(rec: UpstreamRecord, d: Duration): boolean {
  const all = [...durationsIn(rec.statement), ...rec.thresholds];
  return all.some((s) => s.number === d.number && s.family === d.family && (s.qualifier === d.qualifier || (!s.qualifier && !d.qualifier)));
}

type Declared = { literal: string; source: string };
type Ticket = { title?: unknown; description?: unknown; acceptance?: { evidence?: unknown; product_durations?: unknown }; stop_conditions?: unknown };

interface DeclarationCheck {
  /** Literals of valid declarations, with the duration keys each one may excuse. */
  valid: { literal: string; keys: Set<string> }[];
  problems: string[];
}

function checkDeclarations(t: Ticket, ctx: DurationContext): DeclarationCheck {
  const valid: DeclarationCheck["valid"] = [];
  const problems: string[] = [];
  const list = t.acceptance?.product_durations;
  if (!Array.isArray(list)) return { valid, problems };
  const spans = quotedSpans(str(t.acceptance?.evidence));
  list.forEach((d: Declared, i: number) => {
    if (!d || typeof d.literal !== "string" || typeof d.source !== "string") return; // schema reports the shape
    const label = `acceptance.product_durations[${i}]`;
    const units = durationsIn(d.literal);
    if (!units.length) { problems.push(`${label} literal "${d.literal}" states no duration`); return; }
    const rest = d.literal.replace(NUM_UNIT_G, " ").replace(/[^\p{L}]+/gu, " ").trim();
    if (rest.split(/\s+/).filter(Boolean).length < 2) { problems.push(`${label} literal "${d.literal}" is not a fixture phrase; declare the product text that carries the duration, not the duration alone`); return; }
    const up = ctx.upstream.get(d.source);
    if (up === undefined) { problems.push(`${label} references ${d.source}, which is not an upstream constraint, capability, or job`); return; }
    const missing = units.filter((u) => !states(up, u));
    if (missing.length) { problems.push(`${label} literal "${d.literal}" states ${missing.map((u) => `"${u.number} ${u.qualifier ? `${u.qualifier} ` : ""}${u.family}${u.number === 1 ? "" : "s"}"`).join(", ")}, which ${d.source} does not state in its statement${d.source.startsWith("NFC-") ? " or thresholds" : ""}`); return; }
    if (!spans.some((s) => s.inner === d.literal || phraseRanges(s.inner, d.literal).length > 0)) { problems.push(`${label} literal "${d.literal}" does not appear quoted in acceptance.evidence`); return; }
    valid.push({ literal: d.literal, keys: new Set(units.map(durationKey)) });
  });
  return { valid, problems };
}

/**
 * Checks one ticket for TSK-010. `match` is the first time unit to report, or null. Title, description, and stop
 * conditions are scanned as on master. In acceptance evidence, a match is excused only when it is a number+unit
 * duration inside a quoted span that equals a valid declared literal, or contains it as a whole phrase, only within
 * that declared phrase, and only when that declaration's source states the same duration. The phrases "due date",
 * "by end of", and "calendar week" are never excused. `problems` lists invalid declarations.
 */
export function checkTicketDurations(t: Ticket, ctx: DurationContext): { match: string | null; problems: string[] } {
  const { valid, problems } = checkDeclarations(t, ctx);
  for (const field of [t.title, t.description]) { const tm = TIME_RE.exec(str(field)); if (tm) return { match: tm[0], problems }; }
  const evidence = str(t.acceptance?.evidence);
  const spans = quotedSpans(evidence);
  const re = new RegExp(TIME_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(evidence))) {
    const at = m.index, end = at + m[0].length;
    const d = NUM_UNIT_RE.test(m[0]) ? parseDuration(m[0]) : null;
    let excused = false;
    if (d) {
      const span = spans.find((s) => at >= s.innerStart && end <= s.innerStart + s.inner.length);
      excused = !!span && valid.some((v) => v.keys.has(durationKey(d)) && phraseRanges(span.inner, v.literal).some(([a, b]) => at - span.innerStart >= a && end - span.innerStart <= b));
    }
    if (!excused) return { match: m[0], problems };
  }
  const ts = TIME_RE.exec(str(t.stop_conditions));
  return { match: ts ? ts[0] : null, problems };
}
