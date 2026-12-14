// TSK-010: a time unit in a ticket or spike is a delivery estimate or schedule commitment unless, in a ticket's
// acceptance evidence, it is clearly product behavior. The rule is an allowlist and fails closed: a duration in
// acceptance evidence is excused only when its own clause ties it to a product event or a product duration noun,
// and only when that clause names no work, delivery, team, or availability subject or verb.

const UNIT = String.raw`(?:days?|hours?|hrs?|weeks?|wks?|months?|mos?|sprints?)`;
const NUM_UNIT = String.raw`\d+(?:\.\d+)?[\s-]*(?:(?:working|business|calendar)\s+)?${UNIT}`;
export const TIME_RE = new RegExp(String.raw`\b${NUM_UNIT}\b|\b(?:due date|by end of|calendar week)\b`, "i");

// Work, delivery, planning, team, and availability vocabulary. Any of these in the clause keeps the match reported.
const WORK_RE = /\b(?:work|works|working|worked|effort|efforts|task|tasks|ticket|tickets|epic|epics|feature|features|story|stories|implementation|implement\w*|impl|team|teams|we|our|us|dev|devs|developer\w*|engineer\w*|sprint\w*|milestone\w*|deliver\w*|ship|ships|shipped|shipping|release[sd]?|releasing|launch\w*|build|builds|built|building|available|availability|goes live|go live|live in|land|lands|landed|landing|merge[sd]?|merging|done|complete[sd]?|completion|finish\w*|wrap\w*|turn(?:ed|s)? around|need|needs|needed|require[sd]?|estimate[sd]?|estimation|plan|plans|planned|planning|schedule[sd]?|scheduling|deadline for|eta|target\w*|expect\w*|slate[sd]?|allot\w*|allocate[sd]?|budget\w*|take|takes|took|taking|ready|start(?:s|ed)?|begin[sd]?|remain\w*|left|commit\w*|happen[sd]?|turnaround|lead time|cycle time|ETA|by end of|calendar week)\b/i;

// Product entities whose lifecycle a duration can describe.
const ENTITY = String.raw`(?:drafts?|records?|data|files?|sessions?|tokens?|cookies?|cache[sd]?|cached \w+|entr(?:y|ies)|items?|messages?|logs?|events?|links?|notes?|pages?|accounts?|trials?|subscriptions?|invoices?|payments?|reminders?|leases?|locks?|keys?|requests?|jobs?|uploads?|exports?|backups?|snapshots?|archives?|notifications?|emails?|codes?|invitations?|offers?|carts?|orders?|memberships?)`;
// Product lifecycle events.
const EVENT = String.raw`(?:deleted|deletes?|removed?|removes|purged?|purges|expired?|expires|retained|retains?|kept|keeps|timed out|times out|timeout|stale|valid|invalid|renewed|renews?|archived?|archives|revoked?|revokes|locked|locks|unlock\w*|cleared|clears?|rotated?|rotates|refreshed|refresh(?:es)?|retr(?:y|ies|ied)|resent|resends?|sent|sends?|issued|issues?|created|ends?|lapse[sd]?|cancell?ed|cancels?|closed|closes|deactivat\w*|suspend\w*|notif(?:y|ies|ied)|warned|warns?|hidden|hides?|visible|shown|shows?|displayed|displays?|available|ends?|ended|closes?|closed|overdue)`;
// Product duration nouns.
const NOUN = String.raw`(?:retention(?: (?:window|period|time))?|ttl|time[- ]to[- ]live|grace period|timeouts?|retry (?:timeout|interval|delay|window)|backoff|back-off|expir(?:y|ation)(?: (?:time|period|window|date))?|validity(?: period)?|lifetime|lifespan|cool-?down(?: period)?|trials?|trial period|(?:payment |billing )?deadline|due date|notice period|renewal (?:period|window)|lock(?:out)? (?:period|duration)|session (?:timeout|lifetime|duration)|cache (?:ttl|lifetime|duration)|polling interval|interval|delay)`;

const PRODUCT_PATTERNS = [
  // "drafts are deleted after 30 days", "the session expires after 12 hours", "the token is valid for 24 hours",
  // "the reminder is sent 3 days before the deadline", "the draft is deleted 30 days after it was created"
  new RegExp(String.raw`\b${ENTITY}\b(?:\s+\w+){0,3}?\s+\b${EVENT}\b(?:\s+[\w'-]+){0,4}?\s+(?:(?:after|for|within|before|every|until|in)\s+)?(?:(?:after|for|within|before|every|until|in)\s+)?(?:the\s+)?${NUM_UNIT}\b`, "i"),
  new RegExp(String.raw`\b${ENTITY}\b(?:\s+\w+){0,3}?\s+\b${EVENT}\b(?:\s+[\w'-]+){0,3}?\s+${NUM_UNIT}\s+(?:after|before|from|since|following)\b`, "i"),
  // imperative product text: "Delete private drafts after 30 days", "Retry after 2 hours"
  new RegExp(String.raw`^(?:\W|\w+\s+){0,2}?\b(?:delete|remove|purge|expire|retain|keep|retry|refresh|renew|archive|revoke|clear|rotate|resend|send|notify|hide|show|display|lock|unlock|cancel|close)\b(?:\s+[\w'-]+){0,4}?\s+(?:after|for|within|before|every|in)\s+${NUM_UNIT}\b`, "i"),
  // "retention of 30 days", "a 30 days retention window", "retry timeout is 2 hours", "grace period lasts 7 days"
  new RegExp(String.raw`\b${NOUN}\b(?:\s+(?:of|is|are|was|lasts?|equals|shown|displayed|set to|defaults? to|is set to))*(?:\s+(?:of|is|at))?\s+(?:the\s+)?${NUM_UNIT}\b`, "i"),
  new RegExp(String.raw`\b${NUM_UNIT}\s+(?:\w+\s+)?${NOUN}\b`, "i"),
  // "payment due date 30 days after issue", "invoice due date is 30 days after issue"
  new RegExp(String.raw`\b(?:due date|deadline)\b(?:[\s:]+\w+){0,3}?[\s:]+${NUM_UNIT}\s+(?:after|before|from)\b`, "i"),
];

const QUOTE_RE = /"([^"\n]*)"|“([^”\n]*)”|`([^`\n]*)`|«([^»\n]*)»|‘([^’\n]*)’|(?<![\w])'([^'\n]*)'(?![\w])/g;

interface Span { start: number; end: number; inner: string; innerStart: number }

function quotedSpans(text: string): Span[] {
  const spans: Span[] = [];
  QUOTE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = QUOTE_RE.exec(text))) {
    const inner = m.slice(1).find((g) => g !== undefined) ?? "";
    spans.push({ start: m.index, end: m.index + m[0].length, inner, innerStart: m.index + 1 });
  }
  return spans;
}

/** Clause boundaries: newlines, sentence punctuation, commas, and coordinating conjunctions, ignoring those inside quotes. */
function clauseOf(text: string, index: number, spans: Span[]): string {
  const masked = text.split("");
  for (const s of spans) for (let i = s.start; i < s.end; i++) if (masked[i] !== "\n") masked[i] = "x";
  const m = masked.join("");
  const sep = /\n|[.;,](?=\s|$)|\s+(?:and|but|or|while|whereas|then|yet|so)\s+/gi;
  let start = 0, end = m.length;
  let b: RegExpExecArray | null;
  while ((b = sep.exec(m))) {
    const bEnd = b.index + b[0].length;
    if (bEnd <= index) start = bEnd;
    else if (b.index >= index) { end = b.index; break; }
    else { return ""; } // the match itself straddles a boundary; treat as unrecognised
  }
  return text.slice(start, end).trim();
}

function isProductClause(clause: string): boolean {
  if (!clause || WORK_RE.test(clause)) return false;
  return PRODUCT_PATTERNS.some((re) => re.test(clause));
}

const str = (x: unknown) => (x === undefined || x === null ? "" : typeof x === "string" ? x : JSON.stringify(x));

/**
 * Returns the first time unit in a ticket that TSK-010 reports, or null.
 * Title, description, and stop conditions are scanned with no exceptions. In acceptance evidence, a match is
 * excused only when the clause holding it (or, inside quotes, the quoted content's own clause) passes the product test.
 */
export function ticketTimeUnit(t: { title?: unknown; description?: unknown; acceptance?: { evidence?: unknown }; stop_conditions?: unknown }): string | null {
  const plain = [t.title, t.description, t.stop_conditions].map(str).join("\n");
  const pm = TIME_RE.exec(plain);
  if (pm) return pm[0];
  const evidence = str(t.acceptance?.evidence);
  const spans = quotedSpans(evidence);
  const re = new RegExp(TIME_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(evidence))) {
    const at = m.index;
    const span = spans.find((s) => at >= s.start && at + m![0].length <= s.end);
    let ok: boolean;
    if (span) {
      // The quoted content must itself pass the product test, clause by clause.
      ok = isProductClause(clauseOf(span.inner, at - span.innerStart, []));
    } else {
      ok = isProductClause(clauseOf(evidence, at, spans));
    }
    if (!ok) return m[0];
  }
  return null;
}
