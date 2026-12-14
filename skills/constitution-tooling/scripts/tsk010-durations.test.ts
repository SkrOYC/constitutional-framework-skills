import { describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";

const FIX = resolve(import.meta.dir, "../assets/fixtures/valid");
const EPIC = ".constitution/tasks/epics/EPIC-D-toc.yaml";
const THEN = "Then the Page starts with a nested list mirroring the headings";
const DESCRIPTION = "description: Headings in a Note become a nested list at the top of the Page.";
const RET = "Delete private drafts after 30 days";

interface Options {
  /** Lines of acceptance placed after `mode: gherkin`. */
  decl?: [string, string][];
  /** Upstream constraint NFC-02 statement added to product/constraints.yaml; null adds none. */
  upstream?: string | null;
  /** Constraint threshold fields of NFC-02. */
  thresholds?: { scale: string; goal: number | string; fail: number | string };
  /** NFC-02 assumption text. */
  assumption?: string;
  /** Raw replacement of the evidence block. */
  evidenceRaw?: string;
  folded?: boolean;
  edit?: (epic: string) => string;
}

function replaceOnce(text: string, from: string, to: string): string {
  if (!text.includes(from)) throw new Error(`fixture lacks ${JSON.stringify(from)}`);
  return text.replace(from, to);
}

const decl = (...entries: [string, string][]) => entries;

function errors(line: string | null, o: Options = {}): string[] {
  const dir = mkdtempSync(join(tmpdir(), "tsk010-"));
  try {
    cpSync(FIX, dir, { recursive: true });
    const upstream = o.upstream === undefined ? "Private drafts are deleted 30 days after creation." : o.upstream;
    if (upstream !== null) {
      const cp = join(dir, ".constitution/product/constraints.yaml");
      writeFileSync(cp, replaceOnce(readFileSync(cp, "utf8"), "deferred:", `  - id: NFC-02\n    class: privacy\n    statement: ${JSON.stringify(upstream)}\n    scale: ${JSON.stringify(o.thresholds?.scale ?? "Days until deletion")}\n    meter: Inspect stored drafts\n    goal: ${typeof o.thresholds?.goal === "string" ? JSON.stringify(o.thresholds.goal) : o.thresholds?.goal ?? 30}\n    fail: ${o.thresholds?.fail ?? 45}\n    certainty: assumed\n    assumption: ${o.assumption ?? "Retention is a product rule."}\ndeferred:`));
    }
    const ep = join(dir, EPIC);
    let y = readFileSync(ep, "utf8");
    if (o.evidenceRaw) {
      y = replaceOnce(y, "      evidence: |\n        Given a Note with three heading levels\n        When the Operator runs fix render\n        " + THEN, o.evidenceRaw);
    } else if (line !== null) {
      if (o.folded) {
        y = replaceOnce(y, "      evidence: |\n        Given a Note with three heading levels\n        When the Operator runs fix render\n        Then the Page starts with a nested list mirroring the headings",
          "      evidence: >\n        Given a Note with three heading levels\n        When the Operator runs fix render\n        " + line.replace(/\n/g, "\n        "));
      } else {
        y = replaceOnce(y, THEN, line.split("\n").join("\n        "));
      }
    }
    if (o.decl) {
      const block = "      product_durations:\n" + o.decl.map(([lit, src]) => `        - literal: ${JSON.stringify(lit)}\n          source: ${src}\n`).join("");
      y = replaceOnce(y, "      mode: gherkin\n", "      mode: gherkin\n" + block);
    }
    if (o.edit) y = o.edit(y);
    writeFileSync(ep, y);
    return validate(dir).filter((x) => x.severity === "error").map((x) => x.id);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const RET_DECL = decl([RET, "NFC-02"]);
const REPRO = `Then the Page contains the verified retention text "${RET}"`;

// Every bypass from the two independent reviews of PR #23, plus the earlier estimate cases.
const BYPASSES: string[] = [
  "Then retention work takes 30 days",
  "Then deliver timeout config in 2 weeks",
  "Then within 3 days the deletion feature ships",
  "Then retention work needs 30 days",
  "Then retention work requires 30 days",
  "Then the timeout feature is built in 2 weeks",
  "Then the deletion feature will be available in 2 weeks",
  "Then the timeout config lands after 2 weeks",
  "Then the deletion feature is released after 2 weeks",
  "Then the retention feature is done after 2 weeks",
  "Then the deletion feature is due in 3 days",
  "Then the retention work is scheduled for 2 weeks",
  "Then the deletion feature goes live in 2 weeks",
  "Then the retry work is planned for 3 weeks",
  "Then the session feature is completed over 2 weeks",
  "Then the deletion feature is complete after 3 days",
  "Then the deletion feature ships in 2 wks",
  "Then the window for delivery is 2 weeks",
  "Then the session is delivered inside 2 weeks",
  "Then the token work needs a 2 weeks window",
  "Then the deletion work ends in 2 weeks",
  "Then the deletion feature is out in 2 weeks",
  "Then the timeout implementation is done over 2 weeks",
  "Then the Page shows \"the work needs 2 weeks\"",
  "Then the Page shows \"the feature is built in 2 weeks\"",
  "Then the Page shows “we build it in 2 weeks”",
  "Then the Page shows «delivery in 2 weeks»",
  "Then the Page shows ‘delivery in 2 weeks’",
  "Then the Page shows \"delivery in 2 weeks\"",
  "Then the Page shows \"retention work needs 30 days\"",
  "Then drafts are deleted after 30 days, and the work needs 2 weeks",
  "Then drafts are deleted after 30 days and the work requires 3 days",
  "Then drafts are deleted after 30 days; the work needs 2 weeks",
  "Then drafts are deleted after 30 days. The work needs 2 weeks",
  "Then the work needs 2 weeks, and drafts are deleted after 30 days",
  "Then the draft is removed 30 days after creation, as NFC-02 requires",
  "Then the work is finished after 30 days per NFC-02",
  "Then the feature is built in 30 days as NFC-02 says",
  "Then drafts are deleted after the 30 days retention window",
  "Then the feature is built in 30 days",
  "Then the work needs 30 days",
  "Then the Page shows 'the work needs 2 weeks'",
  "Then retention of 30 days, work needs 2 weeks",
  "Then the deletion work is expected in 2 weeks",
  "Then the deletion work is targeted for 2 weeks",
  "Then the deletion work happens in 2 weeks",
  "Then the deletion work is wrapped up in 2 weeks",
  "Then the deletion work is turned around in 2 weeks",
  "Then we allot 2 weeks for the deletion work",
  "Then the deletion work is slated for 2 weeks",
  "Then the deletion work closes in 2 weeks",
  "Then the feature is built in 30 days, as NFC-02 says",
  "Then the Page shows “the work needs 2 weeks”",
  "Then the deletion job is deleted after 2 weeks of work",
  "Then the deletion job is deleted after 2 weeks",
  "Then the deletion job ends in 2 weeks",
  "Then the deletion job is closed in 2 weeks",
  "Then the retention job is done in 2 weeks",
  "Then the timeout job is created in 2 weeks",
  "Then the export job is archived in 3 weeks",
  "Then the retention page is shown in 2 weeks",
  "Then the deletion feature is shown in 2 weeks",
  "Then the session is displayed in 2 weeks",
  "Then the retention screen is visible in 2 weeks",
  "Then the retention is rolled out in 2 weeks",
  "Then the retention window is rolled out in 2 weeks",
  "Then the deletion is live after 2 weeks",
  "Then the retention go-live is in 2 weeks",
  "Then retention turnaround is 2 weeks",
  "Then retention lead time is 2 weeks",
  "Then the retention ETA is 2 weeks",
  "Then the deadline for retention is 2 weeks",
  "Then the retention kickoff is in 2 weeks",
  "Then the retention handoff is in 2 weeks",
  "Then the retention sign-off is in 2 weeks",
  "Then retention is deployed in 2 weeks",
  "Then the deletion job is deployed after 2 weeks",
  "Then drafts are deleted after 30 days and the retention is rolled out in 2 weeks",
  "Then Ship retention in 2 weeks",
  "Then Ship the retention window in 2 weeks",
  "Then Delete retention in 2 weeks",
  "Then Show the retention page after 2 weeks",
  "Then Show the deletion feature after 2 weeks",
  "Then Close the retention job in 2 weeks",
  "Then Archive the deletion job in 2 weeks",
  "Then Remove the deletion job after 2 weeks",
  "Then Keep the deletion job for 2 weeks",
  "Then the retention job is closed within 2 weeks by the team",
  "Then the drafts retention job is closed in 2 weeks",
  "Then drafts are deleted after 30 days: rollout in 2 weeks",
  "Then drafts are deleted after 30 days - rollout in 2 weeks",
  "Then drafts are deleted after 30 days — the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days / the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days (the rollout is in 2 weeks)",
  "Then drafts are deleted after 30 days & the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days plus the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days with the rollout in 2 weeks",
  "Then drafts are deleted after 30 days as well as the rollout in 2 weeks",
  "Then drafts are deleted after 30 days along with the rollout in 2 weeks",
  "Then drafts are deleted after 30 days followed by the rollout in 2 weeks",
  "Then drafts are deleted after 30 days → rollout in 2 weeks",
  "Then drafts are deleted after 30 days | rollout in 2 weeks",
  "Then drafts are deleted after 30 days\nrollout in 2 weeks",
  "Then \"drafts are deleted after 30 days\" and the rollout is in 2 weeks",
  "Then the rollout is in 2 weeks \"drafts are deleted after 30 days\"",
  "Then the Page shows \"drafts are deleted after 30 days\" and \"rollout in 2 weeks\"",
  "Then the Page shows \"drafts are deleted after 30 days: rollout in 2 weeks\"",
  "Then the Page shows \"the deletion job ends in 2 weeks\"",
  "Then the Page shows \"retention is rolled out in 2 weeks\"",
  "Then the Page shows \"Show the retention page after 2 weeks\"",
  "Then the Page shows 'retention sign-off in 2 weeks'",
  "Then the Page shows `the deletion job is closed in 2 weeks`",
  "Then the Page shows «deletion job closed in 2 weeks»",
  "Then drafts are deleted after 30 days,\nthe rollout is in 2 weeks",
  "Then drafts are deleted after 30 days\n  and the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days\n  - rollout in 2 weeks\n  - handoff in 3 weeks",
  "Then the deletion job ends in 2 weeks\n",
  "Then drafts are deleted after the 30 days retention window, with the deletion job ending in 2 weeks",
  "Then the session expires after 12 hours of development",
  "Then the deletion job is deleted after 2 weeks of engineering",
  "Then the deletion job is deleted after 2 weeks of coding",
  "Then the retention job is closed after 2 sprints",
  "Then the deletion job is deleted after 2-weeks",
  "Then the deletion job is deleted after 2 wks",
  "Then the deletion job is deleted after 10 business days",
  "Then drafts are deleted after 30 days because the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days once the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days unless the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days if the rollout is in 2 weeks",
  "Then drafts are deleted after 30 days when the rollout is in 2 weeks",
  "Then the session expires after 12 hours"
];

// Legitimate product durations from the reviews, expressed through declarations: the product text is quoted in the
// evidence and declared with the upstream record that states the same duration.
const LEGIT: string[] = [
  "private drafts are deleted after 30 days",
  "the session expires after 12 hours",
  "the token is valid for 24 hours",
  "the trial ends after 14 days",
  "the retention window is 30 days",
  "the retry timeout is 2 hours",
  "the grace period lasts 7 days",
  "the reminder is sent 3 days before the deadline",
  "the cache is stale after 5 hours",
  "the invitation link expires after 7 days",
  "logs are retained for 90 days",
  "backups are kept for 30 days",
  "the cookie expires after 1 day",
  "the subscription is cancelled after 3 days",
  "the message is resent every 2 hours",
  "Retry after 2 hours",
  "the TTL is 1 hour",
  "the draft is removed 30 days after creation",
  "the draft is removed 30-days after creation",
  "sessions expire after 12 hrs",
  "drafts are deleted after 30 days, and the Page shows a notice",
  "inactive accounts are deactivated after 6 months",
  "Your trial ends in 7 days",
  "the upload expires after 24 hours"
];

describe("TSK-010 declared product durations", () => {
  test("the bundled valid fixture stays valid", () => {
    expect(errors(null, { upstream: null })).toEqual([]);
  });

  test("issue #17 reproduction fails without a declaration", () => {
    expect(errors(REPRO)).toContain("TSK-010");
  });

  test("issue #17 reproduction passes once the quoted fixture is declared with its upstream record", () => {
    expect(errors(REPRO, { decl: RET_DECL })).toEqual([]);
    expect(errors(REPRO.replace(`"${RET}"`, "`" + RET + "`"), { decl: RET_DECL })).toEqual([]);
  });

  test("a declared literal may be contained as a whole phrase in a longer quoted literal", () => {
    expect(errors(`Then the Page shows "Notice: ${RET}."`, { decl: RET_DECL })).toEqual([]);
  });

  for (const text of LEGIT) {
    test(`legit product duration via declaration: ${text}`, () => {
      expect(errors(`Then the Page shows "${text}"`, { decl: decl([text, "NFC-02"]), upstream: `The product rule is: ${text}.` })).toEqual([]);
    });
  }

  for (const line of BYPASSES) {
    const folded = line.includes("\n");
    test(`bypass rejected: ${JSON.stringify(line)}`, () => {
      expect(errors(line, { folded })).toContain("TSK-010");
    });
    test(`bypass rejected beside a declared fixture: ${JSON.stringify(line)}`, () => {
      const joined = folded ? `${line}\n"${RET}"` : `${line} "${RET}"`;
      expect(errors(joined, { decl: RET_DECL, folded })).toContain("TSK-010");
    });
  }

  test("a declared fixture does not excuse an estimate inside the same quoted literal", () => {
    expect(errors(`Then the Page shows "${RET}: rollout in 2 weeks"`, { decl: RET_DECL })).toContain("TSK-010");
  });

  test("a declared fixture does not excuse an unquoted copy of itself", () => {
    expect(errors(`Then ${RET}`, { decl: RET_DECL })).toContain("TSK-010");
  });

  test("a declared fixture does not excuse the same text in the title, description, or stop conditions", () => {
    expect(errors(REPRO, { decl: RET_DECL, edit: (e) => replaceOnce(e, DESCRIPTION, `description: Shows "${RET}".`) })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, edit: (e) => replaceOnce(e, "title: Render a table of contents from headings", `title: Show "${RET}"`) })).toContain("TSK-010");
  });

  test("a declaration whose upstream record does not exist is an error", () => {
    expect(errors(REPRO, { decl: decl([RET, "NFC-09"]) })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, upstream: null })).toContain("TSK-010");
  });

  test("a declaration whose upstream record states a different duration is an error", () => {
    const other = { scale: "Days until deletion", goal: 60, fail: 90 };
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are deleted 60 days after creation.", thresholds: other })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are deleted promptly.", thresholds: other })).toContain("TSK-010");
  });

  test("a declaration that is only the duration, or is not quoted in the evidence, is an error", () => {
    expect(errors('Then the Page shows "30 days"', { decl: decl(["30 days", "NFC-02"]) })).toContain("TSK-010");
    expect(errors(null, { decl: RET_DECL })).toContain("TSK-010");
  });

  test("a malformed declaration or a bad source id fails the schema", () => {
    expect(errors(REPRO, { decl: decl([RET, "XYZ-1"]) })).toContain("SCH-001");
    expect(errors(REPRO, { edit: (e) => replaceOnce(e, "      mode: gherkin\n", "      mode: gherkin\n      product_durations:\n        - literal: x\n") })).toContain("SCH-001");
  });

  test("a capability can be the upstream record only when it states the same duration", () => {
    // CAP-002 in the bundled fixture states no duration, so it cannot back the fixture.
    expect(errors(REPRO, { decl: decl([RET, "CAP-002"]) })).toContain("TSK-010");
  });

  // Third review: schedule markers inside a declared literal are never excused.
  for (const lit of ["Ship by end of sprint, delete after 30 days", "Due date passes 30 days after creation", "Calendar week view, delete after 30 days"]) {
    test(`schedule marker inside a declared literal is rejected: ${lit}`, () => {
      expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]) })).toContain("TSK-010");
    });
  }
  for (const text of ["the payment due date is 30 days after issue", "the invoice due date is 30 days after issue"]) {
    test(`a declared product deadline literal passes when its source statement contains "due date": ${text}`, () => {
      expect(errors(`Then the Page shows "${text}"`, { decl: decl([text, "NFC-02"]), upstream: `The product rule is: ${text}.` })).toEqual([]);
    });
    test(`a declared product deadline literal is rejected when its source statement lacks "due date": ${text}`, () => {
      expect(errors(`Then the Page shows "${text}"`, { decl: decl([text, "NFC-02"]), upstream: "Invoices are payable 30 days after issue." })).toContain("TSK-010");
    });
  }

  test("a no-number phrase outside the declared literal, or in an undeclared quote, stays reported", () => {
    expect(errors(`Then "${RET}" and the due date is shown`, { decl: RET_DECL, upstream: "Private drafts are deleted 30 days after creation; the due date is shown." })).toContain("TSK-010");
    expect(errors('Then "Payment due date"', { upstream: "The payment due date is shown." })).toContain("TSK-010");
  });

  // Fourth review B1: thresholds must not invent durations.
  test("a scale that only mentions a window does not back a literal through its goal", () => {
    expect(errors('Then "Rollout complete in 99 days"', { decl: decl(["Rollout complete in 99 days", "NFC-02"]), upstream: "Availability.", thresholds: { scale: "Percent uptime per 30 days", goal: 99, fail: 95 } })).toContain("TSK-010");
  });

  test("a scale listing several units or containing digits does not back a literal through its goal", () => {
    expect(errors('Then "Ship the feature within 30 months"', { decl: decl(["Ship the feature within 30 months", "NFC-02"]), upstream: "Latency budget.", thresholds: { scale: "Milliseconds per request over 30 days, weeks or months", goal: 30, fail: 60 } })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: { scale: "Days until deletion for 1 draft", goal: 30, fail: 45 } })).toContain("TSK-010");
  });

  test("the fail threshold does not back a literal", () => {
    expect(errors('Then "Delete private drafts after 45 days"', { decl: decl(["Delete private drafts after 45 days", "NFC-02"]), upstream: "Private drafts are purged." })).toContain("TSK-010");
  });

  test("a string goal that states a duration backs a literal", () => {
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: { scale: "Retention", goal: "30 days", fail: 45 } })).toEqual([]);
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: { scale: "Retention", goal: "60 days", fail: 45 } })).toContain("TSK-010");
  });

  test("a duration at the start of a line inside a stop condition is reported", () => {
    expect(errors(null, { edit: (e) => replaceOnce(e, "    flows: [render-note]", "    stop_conditions:\n      - |\n        stop when\n        3 days pass\n    flows: [render-note]") })).toContain("TSK-010");
  });

  test("a constraint backs a literal through its threshold shape: scale names the unit, goal gives the number", () => {
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged." })).toEqual([]);
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: { scale: "Hours until deletion", goal: 30, fail: 45 } })).toContain("TSK-010");
  });

  test("durations are not read from assumption or invented across fields", () => {
    const none = { scale: "Count of drafts", goal: 30, fail: 45 };
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: none, assumption: "Retention is 30 days by policy." })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged after 30", thresholds: { scale: "days until deletion", goal: 7, fail: 9 } })).toContain("TSK-010");
  });

  test("a qualifier must match: business days do not match calendar days", () => {
    const none = { scale: "Count of drafts", goal: 1, fail: 2 };
    expect(errors('Then "Delete drafts after 30 business days"', { decl: decl(["Delete drafts after 30 business days", "NFC-02"]), upstream: "Drafts are deleted after 30 calendar days.", thresholds: none })).toContain("TSK-010");
    expect(errors('Then "Delete drafts after 30 business days"', { decl: decl(["Delete drafts after 30 business days", "NFC-02"]), upstream: "Drafts are deleted after 30 business days.", thresholds: none })).toEqual([]);
    expect(errors('Then "Delete drafts after 30 days"', { decl: decl(["Delete drafts after 30 days", "NFC-02"]), upstream: "Drafts are deleted after 30 business days.", thresholds: none })).toContain("TSK-010");
  });

  test("several durations in one literal: each must be stated by the source", () => {
    const lit = "Delete drafts after 30 days and remind 2 weeks before";
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Drafts are deleted after 30 days; a reminder is sent 2 weeks before." })).toEqual([]);
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Drafts are deleted after 30 days.", thresholds: { scale: "Count", goal: 1, fail: 2 } })).toContain("TSK-010");
  });

  test("a duration at the start of a line in a | block is reported (master missed it)", () => {
    expect(errors(null, { evidenceRaw: "      evidence: |\n        Given a Note\n        5 days later Then x" })).toContain("TSK-010");
  });

  test("curly quotes delimit a declared fixture", () => {
    expect(errors(`Then the Page shows “${RET}”`, { decl: RET_DECL })).toEqual([]);
    expect(errors(`Then the Page shows “${RET}” and build takes 3 days`, { decl: RET_DECL })).toContain("TSK-010");
  });

  test("known gap: a deliberately declared estimate-shaped literal citing a record with the same duration passes", () => {
    expect(errors('Then "implementation takes 30 days"', { decl: decl(["implementation takes 30 days", "NFC-02"]) })).toEqual([]);
  });

  test("a hyphenated unit needs no spaces: 3-hours is matched, step 3 - hours is not", () => {
    expect(errors("Then step 3 - hours page renders")).toEqual([]);
    expect(errors("Then build takes 3-hours")).toContain("TSK-010");
  });

  test("a word-number duration such as \"two weeks\" is not matched, as on master", () => {
    expect(errors("Then two weeks")).toEqual([]);
  });
});

describe("TSK-010 follow-ups from the PR #23 reviews", () => {
  const RETRY = "5 days then retry stops";
  const COUNT = { scale: "Count of retries", goal: 1, fail: 2 };

  test("the tail of a range or decimal comma is never excused (repro)", () => {
    const o = { decl: decl([RETRY, "NFC-02"]), upstream: "Retry stops after 5 days", thresholds: COUNT };
    expect(errors(`Then "Implementation takes 3-5 days then retry stops"`, o)).toContain("TSK-010");
    // Control: the same declaration excuses the duration when it is not part of a range.
    expect(errors(`Then "Implementation takes 5 days then retry stops"`, o)).toEqual([]);
  });

  for (const prefix of ["3–5", "3—5", "2,5", "3/5", "3 - 5", "3, 5"]) {
    test(`range or decimal tail is rejected: ${prefix} days`, () => {
      expect(errors(`Then "Retry runs ${prefix} days then retry stops"`, { decl: decl([RETRY, "NFC-02"]), upstream: "Retry stops after 5 days", thresholds: COUNT })).toContain("TSK-010");
    });
  }

  test("a range in the source statement does not state its tail", () => {
    const lit = "Retry stops after 5 days";
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Retry stops after 3-5 days", thresholds: COUNT })).toContain("TSK-010");
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Retry stops after 2,5 days", thresholds: COUNT })).toContain("TSK-010");
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Retry stops after 5 days", thresholds: COUNT })).toEqual([]);
  });

  test("sprints cannot be stated by a source, through the scale or the statement", () => {
    const lit = "Release after 12 sprints of work";
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Release cadence.", thresholds: { scale: "Sprints completed", goal: 12, fail: 20 } })).toContain("TSK-010");
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Release after 12 sprints of work.", thresholds: COUNT })).toContain("TSK-010");
  });

  test("a string goal backs a literal only when it is nothing but a duration", () => {
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: { scale: "Retention", goal: "99.9% per 30 days", fail: 45 } })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: { scale: "Retention", goal: "within 30 days", fail: 45 } })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are purged.", thresholds: { scale: "Retention", goal: "30 days", fail: 45 } })).toEqual([]);
  });

  test("mo and mos match in any letter case, as on master; full unit words stay case-insensitive", () => {
    expect(errors("Then the call quality is 3 MOS")).toContain("TSK-010");
    expect(errors("Then the call quality is 3 Mos")).toContain("TSK-010");
    expect(errors("Then build takes 3 mos")).toContain("TSK-010");
    expect(errors("Then build takes 3 mo")).toContain("TSK-010");
    expect(errors("Then build takes 3 MONTHS")).toContain("TSK-010");
    expect(errors("Then build takes 3 Days")).toContain("TSK-010");
    expect(errors("Then the DUE DATE is shown")).toContain("TSK-010");
  });

  test("an uppercase MOS scale does not supply a month unit to a numeric goal", () => {
    const lit = "Rate the call after 4 mos of use";
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Call quality.", thresholds: { scale: "MOS rating", goal: 4, fail: 3 } })).toContain("TSK-010");
    expect(errors(`Then "${lit}"`, { decl: decl([lit, "NFC-02"]), upstream: "Call quality.", thresholds: { scale: "mos until review", goal: 4, fail: 6 } })).toEqual([]);
  });
});

describe("TSK-010 matches mo and mos in any letter case, as on master (PR #25 review)", () => {
  const CASES = ["3 Mo", "6 Mos", "2 MOS", "3-MO", "2 mOS"];
  const title = (text: string) => (e: string) => replaceOnce(e, "title: Render a table of contents from headings", `title: Ship in ${text}`);
  const stop = (text: string) => (e: string) => replaceOnce(e, "    flows: [render-note]", `    stop_conditions: ["Stop after ${text}"]\n    flows: [render-note]`);
  for (const text of CASES) {
    test(`rejected in a title: ${text}`, () => { expect(errors(null, { upstream: null, edit: title(text) })).toContain("TSK-010"); });
    test(`rejected in stop_conditions: ${text}`, () => { expect(errors(null, { upstream: null, edit: stop(text) })).toContain("TSK-010"); });
    test(`rejected in acceptance evidence: ${text}`, () => { expect(errors(`Then build takes ${text}`, { upstream: null })).toContain("TSK-010"); });
    test(`rejected in a spike: ${text}`, () => {
      const dir = mkdtempSync(join(tmpdir(), "tsk010-spike-"));
      try {
        cpSync(FIX, dir, { recursive: true });
        const spikes = join(dir, ".constitution/spikes");
        mkdirSync(spikes, { recursive: true });
        const existing = readdirSync(spikes).filter((name: string) => name.endsWith(".md"));
        const target = existing.length ? join(spikes, existing[0]) : join(spikes, "SPIKE-99-case.md");
        const base = existing.length ? readFileSync(target, "utf8") : "# Spike\n";
        writeFileSync(target, base + `\nBudget: ${text}.\n`);
        const found = validate(dir).filter((x) => x.id === "TSK-010" && x.severity === "error" && x.file.startsWith(".constitution/spikes/"));
        expect(found.length).toBeGreaterThan(0);
      } finally { rmSync(dir, { recursive: true, force: true }); }
    });
  }
});
