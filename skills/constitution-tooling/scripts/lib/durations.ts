// TSK-010 separates a delivery estimate or schedule commitment from a duration that belongs to the product.
// The time-unit pattern is unchanged; only the role of each match decides whether it is reported.
export const TIME_RE = /\b\d+(?:\.\d+)?\s*(?:day|days|hour|hours|hr|hrs|week|weeks|month|months|sprint|sprints)\b|\b(?:due date|by end of|calendar week)\b/i;

// Words that frame a duration as effort, delivery, or a schedule. Any of them in the clause keeps the match reported.
const SCHEDULE_RE = /\b(?:implement\w*|implementation|deliver\w*|ship|ships|shipped|shipping|takes?|took|estimat\w*|effort|eta|deadline for (?:delivery|implementation)|complete[sd]? (?:in|within|by)|done (?:in|within|by)|finish\w* (?:in|within|by)|ready (?:in|within|by)|land(?:s|ed)? (?:in|within|by)|merge[sd]? (?:in|within|by)|release[sd]? (?:in|within|by)|sprint|sprints|working days?|business days?|person[- ]days?|man[- ]days?|dev[- ]days?|engineer[- ]days?)\b/i;

// Product vocabulary that marks a duration as behavior of the product: retention, timeouts, retries, expiry, TTLs, product deadlines.
const PRODUCT_RE = /\b(?:retain\w*|retention|kept|keep|keeps|delet\w*|purg\w*|expir\w*|expiry|timeouts?|timed out|retr(?:y|ies|ied)|backoff|back-off|ttl|time[- ]to[- ]live|deadline|grace period|cool-?down|throttl\w*|rate[- ]limit\w*|window|valid for|validity|stale|archiv\w*|cache[sd]?|session|cookie|token|lease|renew\w*|remind\w*|overdue|subscription|trial|billing|invoice|payment)\b/i;

// A schedule stated for the delivery work itself, as opposed to a product event that is scheduled.
const DELIVERY_SCHEDULE_RE = /\b(?:schedul\w* (?:for|to) (?:delivery|release|completion|merge)|delivery schedule|on schedule|behind schedule)\b/i;

const UPSTREAM_ID_RE = /\b(?:NFC-\d{2,}|CAP-\d{3,}|JOB-\d{2,})\b/g;

export interface DurationContext {
  /** Text of each upstream product record (constraints, capabilities, jobs), keyed by id. */
  upstream: Map<string, string>;
}

function clauseAt(text: string, index: number): string {
  const before = text.slice(0, index);
  const start = Math.max(before.lastIndexOf("\n"), before.lastIndexOf(". "), before.lastIndexOf("; ")) + 1;
  const rest = text.slice(index);
  const ends = [rest.indexOf("\n"), rest.search(/[.;](?:\s|$)/)].filter((i) => i >= 0);
  return text.slice(start, index + (ends.length ? Math.min(...ends) : rest.length));
}

function quotedSpans(text: string): { start: number; end: number; inner: string }[] {
  const spans: { start: number; end: number; inner: string }[] = [];
  const re = /"([^"\n]*)"|“([^”\n]*)”|`([^`\n]*)`/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) spans.push({ start: m.index, end: m.index + m[0].length, inner: m[1] ?? m[2] ?? m[3] ?? "" });
  return spans;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ");

/**
 * Returns the first time-unit match in a ticket that reads as a delivery estimate or schedule commitment,
 * or null when every match is a product duration. `evidence` gets the product-duration exemptions;
 * title, description, and stop conditions are scanned without them.
 */
export function ticketTimeUnit(t: { title?: unknown; description?: unknown; acceptance?: { evidence?: unknown; constraints?: unknown }; stop_conditions?: unknown }, ctx: DurationContext): string | null {
  const plain = [t.title, t.description, t.stop_conditions].map((x) => (x === undefined ? "" : typeof x === "string" ? x : JSON.stringify(x))).join("\n");
  const pm = TIME_RE.exec(plain);
  if (pm) return pm[0];
  const evidence = typeof t.acceptance?.evidence === "string" ? t.acceptance.evidence : t.acceptance?.evidence === undefined ? "" : JSON.stringify(t.acceptance.evidence);
  const spans = quotedSpans(evidence);
  const cited = new Set<string>([...(Array.isArray(t.acceptance?.constraints) ? (t.acceptance!.constraints as unknown[]).map(String) : [])]);
  const re = new RegExp(TIME_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(evidence))) {
    const match = m[0];
    const clause = clauseAt(evidence, m.index);
    if (/sprint/i.test(match) || SCHEDULE_RE.test(clause) || DELIVERY_SCHEDULE_RE.test(clause)) return match;
    // Narrowly typed literal fixture: the duration sits inside a quoted literal that carries other words,
    // and the literal itself is product content rather than a quoted estimate.
    const span = spans.find((s) => m!.index >= s.start && m!.index + match.length <= s.end);
    if (span) {
      const rest = norm(span.inner).replace(norm(match), " ").replace(/[^a-z]+/g, " ").trim();
      if (rest) continue;
      return match;
    }
    // Structured reference: the clause cites an upstream product record that states the same duration.
    const ids = new Set<string>([...cited, ...(clause.match(UPSTREAM_ID_RE) ?? [])]);
    const referenced = [...ids].some((id) => { const up = ctx.upstream.get(id); return up !== undefined && norm(up).includes(norm(match)); });
    if (referenced) continue;
    // Unquoted product duration: product vocabulary in the same clause, no schedule wording.
    if (PRODUCT_RE.test(clause)) continue;
    return match;
  }
  return null;
}

export function upstreamRecords(m: { constraints?: { data?: any } | null; capabilities?: { data?: any } | null; jobs?: { data?: any } | null }): Map<string, string> {
  const map = new Map<string, string>();
  for (const [doc, key] of [[m.constraints, "constraints"], [m.capabilities, "capabilities"], [m.jobs, "jobs"]] as const) {
    for (const r of doc?.data?.[key] ?? []) if (r && typeof r.id === "string") map.set(r.id, JSON.stringify(r));
  }
  return map;
}
