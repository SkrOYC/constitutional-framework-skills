// Closeout validation for issues #14 (ticket lists match actual statuses) and #15 (evidence for measurement and runbook modes).
import { basename } from "node:path";
import type { Finding, Model, Severity } from "./model.ts";

const f = (id: string, severity: Severity, file: string, message: string, pointer?: string): Finding => ({ id, severity, file, message, pointer });

/** Acceptance modes whose proof is the run itself, so a done ticket must own a manifest for them once the closeout is written. */
export const MEASURED_MODES = ["benchmark", "stat_threshold", "hitl_sil", "visual_regression", "runbook_probe"];

/**
 * TSK-012, reverse direction: the closeout's completed and deferred lists must name exactly the epic's done and deferred
 * tickets. Unknown, duplicated, omitted, and contradictory entries are reported. Error in active and newly closing epics;
 * warning in previously archived epics, whose historical lists are not rewritten.
 */
export function checkCloseoutTicketLists(m: Model, closingEpicIds?: ReadonlySet<string>): Finding[] {
  const out: Finding[] = [];
  for (const e of m.epics) {
    const d = e.data ?? {}; const co = d.closeout;
    if (!co || typeof co !== "object") continue;
    const tickets: any[] = Array.isArray(d.tickets) ? d.tickets : [];
    const byId = new Map<string, any>(tickets.map((t) => [t.id, t]));
    const sev: Severity = e.active || closingEpicIds?.has(d.id) === true ? "error" : "warning";
    const completed: unknown[] = Array.isArray(co.tickets_completed) ? co.tickets_completed : [];
    const deferred: unknown[] = Array.isArray(co.tickets_deferred) ? co.tickets_deferred : [];
    const listedCompleted = new Set(completed.filter((x) => typeof x === "string"));
    const listedDeferred = new Set(deferred.map((x: any) => x?.id).filter((x) => typeof x === "string"));

    const seenC = new Set<string>();
    completed.forEach((id, i) => {
      if (typeof id !== "string") return;
      const p = `/closeout/tickets_completed/${i}`;
      seenC.add(id);
      // An unknown id is reported once, by the earlier "status is not done" error (an error at every epic age), which names the missing ticket.
      if (listedDeferred.has(id)) out.push(f("TSK-012", sev, e.path, `closeout lists ${id} as both completed and deferred`, p));
    });
    const seenD = new Set<string>();
    deferred.forEach((entry: any, i) => {
      const id = entry?.id;
      if (typeof id !== "string") return;
      const p = `/closeout/tickets_deferred/${i}`;
      if (seenD.has(id)) out.push(f("TSK-012", sev, e.path, `closeout lists ${id} as deferred more than once`, p));
      seenD.add(id);
      const t = byId.get(id);
      if (!t) out.push(f("TSK-012", sev, e.path, `closeout lists ${id} as deferred, but no ticket ${id} exists in this epic`, p));
      // A done ticket listed in both lists is already reported once as "both completed and deferred".
      else if (t.status === "done" && listedCompleted.has(id)) return;
      else if (t.status !== "deferred") out.push(f("TSK-012", sev, e.path, `closeout lists ${id} as deferred but its status is ${t.status}`, p));
    });
    tickets.forEach((t, i) => {
      if (t.status === "done" && !listedCompleted.has(t.id)) out.push(f("TSK-012", sev, e.path, `${t.id} is done but the closeout does not list it in tickets_completed`, `/tickets/${i}/status`));
      if (t.status === "deferred" && !listedDeferred.has(t.id)) out.push(f("TSK-012", sev, e.path, `${t.id} is deferred but the closeout does not list it in tickets_deferred`, `/tickets/${i}/status`));
    });
  }
  return out;
}

/**
 * TSK-023: once the closeout is written, a done ticket accepted by a measured mode (benchmark, stat_threshold, hitl_sil,
 * visual_regression, runbook_probe), as the mode or a supplementary mode, must own a manifest of that mode (owner, covers,
 * or its evidence directory) that records a result. Only active and newly closing epics are checked, so previously
 * archived epics are not blocked retroactively. Result quality (fail, not_met, owed) stays with TSK-018.
 */
export function checkCloseoutMeasuredEvidence(m: Model, closingEpicIds?: ReadonlySet<string>): Finding[] {
  const out: Finding[] = [];
  for (const e of m.epics) {
    const d = e.data ?? {};
    if (!d.closeout || !(e.active || closingEpicIds?.has(d.id) === true)) continue;
    const tickets: any[] = Array.isArray(d.tickets) ? d.tickets : [];
    tickets.forEach((t, i) => {
      if (t.status !== "done") return;
      const modes = [t.acceptance?.mode, ...(Array.isArray(t.acceptance?.supplementary) ? t.acceptance.supplementary : [])];
      const required = [...new Set(modes.filter((x) => MEASURED_MODES.includes(x)))];
      if (!required.length) return;
      const owned = m.evidence.filter((ev) => ev.manifest && (ev.manifest.data?.owner === t.id || (Array.isArray(ev.manifest.data?.covers) && ev.manifest.data.covers.includes(t.id)) || [t.id, `${t.id}-live`].includes(basename(ev.dir))));
      for (const mode of required) {
        const matching = owned.filter((ev) => ev.manifest!.data?.mode === mode);
        const p = `/tickets/${i}/acceptance/mode`;
        if (!matching.length) {
          const others = [...new Set(owned.map((ev) => ev.manifest!.data?.mode).filter(Boolean))];
          out.push(f("TSK-023", "error", e.path, `${t.id} is done and accepted by ${mode}, but owns no ${mode} evidence manifest${others.length ? ` (owned manifests record mode ${others.join(", ")})` : ""}; record its measurement or defer the ticket`, p));
        } else if (matching.every((ev) => ev.manifest!.data?.result === undefined)) {
          out.push(f("TSK-023", "error", e.path, `${t.id} is done, but its ${mode} evidence records no result`, p));
        }
      }
    });
  }
  return out;
}
