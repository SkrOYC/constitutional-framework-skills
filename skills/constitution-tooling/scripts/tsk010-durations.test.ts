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

describe("TSK-010 declared product durations in spikes", () => {
  const SPIKE = ".constitution/spikes/SPK-FIX-B001.md";
  const WINDOW = "The oldest version released within the 30 months before the Release";
  const LITERAL = "released within the 30 months before the Release";
  const REPORT = `# Spike report: FIX-B001 Rendering library\n\n## Question\n\n- **Decision this spike must produce:** which renderer supports browsers under "${LITERAL}"?\n`;
  const STATEMENTS = { scale: "Count of releases", goal: 1, fail: 2 };

  function spikeFindings(body: string, o: { decl?: [string, string][]; upstream?: string | null; thresholds?: { scale: string; goal: number | string; fail: number | string } } = {}): { id: string; message: string }[] {
    const dir = mkdtempSync(join(tmpdir(), "tsk010-spike-durations-"));
    try {
      cpSync(FIX, dir, { recursive: true });
      const upstream = o.upstream === undefined ? WINDOW : o.upstream;
      if (upstream !== null) {
        const cp = join(dir, ".constitution/product/constraints.yaml");
        const thresholds = o.thresholds ?? STATEMENTS;
        writeFileSync(cp, replaceOnce(readFileSync(cp, "utf8"), "deferred:", `  - id: NFC-02\n    class: privacy\n    statement: ${JSON.stringify(upstream)}\n    scale: ${JSON.stringify(thresholds.scale)}\n    meter: Inspect release notes\n    goal: ${typeof thresholds.goal === "string" ? JSON.stringify(thresholds.goal) : thresholds.goal}\n    fail: ${thresholds.fail}\n    certainty: assumed\n    assumption: Browser support is a product rule.\ndeferred:`));
      }
      const front = o.decl === undefined ? "" : "---\nproduct_durations:\n" + o.decl.map(([literal, source]) => `  - literal: ${JSON.stringify(literal)}\n    source: ${source}\n`).join("") + "---\n\n";
      writeFileSync(join(dir, SPIKE), front + body);
      return validate(dir).filter((x) => x.severity === "error" && x.file === SPIKE).map((x) => ({ id: x.id, message: x.message }));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }

  const spikeErrors = (body: string, o: Parameters<typeof spikeFindings>[1] = {}) => spikeFindings(body, o).map((x) => x.id);

  function rawSpikeFindings(content: string): { id: string; message: string }[] {
    const dir = mkdtempSync(join(tmpdir(), "tsk010-spike-raw-"));
    try {
      cpSync(FIX, dir, { recursive: true });
      const cp = join(dir, ".constitution/product/constraints.yaml");
      writeFileSync(cp, replaceOnce(readFileSync(cp, "utf8"), "deferred:", `  - id: NFC-02\n    class: privacy\n    statement: ${JSON.stringify(WINDOW)}\n    scale: ${JSON.stringify(STATEMENTS.scale)}\n    meter: Inspect release notes\n    goal: ${STATEMENTS.goal}\n    fail: ${STATEMENTS.fail}\n    certainty: assumed\n    assumption: Browser support is a product rule.\ndeferred:`));
      writeFileSync(join(dir, SPIKE), content);
      return validate(dir).filter((x) => x.severity === "error" && x.file === SPIKE).map((x) => ({ id: x.id, message: x.message }));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }

  test("a spike quoting a constraint window passes once the quoted literal is declared", () => {
    expect(spikeErrors(REPORT, { decl: [[LITERAL, "NFC-02"]] })).toEqual([]);
  });

  test("the same spike without the declaration fails", () => {
    expect(spikeErrors(REPORT)).toContain("TSK-010");
  });

  test("a delivery estimate stays an error beside a valid declaration", () => {
    expect(spikeErrors(`${REPORT}\n- **Next step:** the follow-up needs 3 weeks.\n`, { decl: [[LITERAL, "NFC-02"]] })).toContain("TSK-010");
  });

  test("a quoted estimate is not excused by an unrelated declaration", () => {
    expect(spikeErrors(`${REPORT}\n- **Next step:** "the follow-up needs 3 weeks".\n`, { decl: [[LITERAL, "NFC-02"]] })).toContain("TSK-010");
  });

  test("an unquoted copy of a declared window stays an error", () => {
    expect(spikeErrors(`# Spike report: FIX-B001\n\n${WINDOW}\n`, { decl: [[LITERAL, "NFC-02"]] })).toContain("TSK-010");
  });

  test("a declaration whose source does not exist is reported", () => {
    const findings = spikeFindings(REPORT, { decl: [[LITERAL, "NFC-09"]] });
    expect(findings.map((x) => x.id)).toContain("TSK-010");
    expect(findings.some((x) => x.message.includes("product_durations[0]") && x.message.includes("NFC-09"))).toBe(true);
  });

  test("a declaration whose source does not state the duration is reported", () => {
    const findings = spikeFindings(REPORT, { decl: [[LITERAL, "NFC-02"]], upstream: WINDOW.replace("30 months", "18 months") });
    expect(findings.map((x) => x.id)).toContain("TSK-010");
    expect(findings.some((x) => x.message.includes("product_durations[0]") && x.message.includes("does not state"))).toBe(true);
  });

  test("a malformed declaration is reported", () => {
    const dir = mkdtempSync(join(tmpdir(), "tsk010-spike-shape-"));
    try {
      cpSync(FIX, dir, { recursive: true });
      writeFileSync(join(dir, SPIKE), `---\nproduct_durations:\n  - literal: ${JSON.stringify(LITERAL)}\n---\n\n${REPORT}`);
      const found = validate(dir).filter((x) => x.severity === "error" && x.file === SPIKE && x.id === "TSK-010");
      expect(found.some((x) => x.message.includes("product_durations[0]"))).toBe(true);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("a non-declaration front matter value cannot hide a time unit", () => {
    const dir = mkdtempSync(join(tmpdir(), "tsk010-spike-frontmatter-"));
    try {
      cpSync(FIX, dir, { recursive: true });
      writeFileSync(join(dir, SPIKE), `---\nnote: the work needs 3 weeks\n---\n\n${REPORT}`);
      const found = validate(dir).filter((x) => x.severity === "error" && x.file === SPIKE && x.id === "TSK-010");
      expect(found.length).toBeGreaterThan(0);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("a line-broken duration in another front matter value is reported", () => {
    const content = `---\nproduct_durations:\n  - literal: ${JSON.stringify(LITERAL)}\n    source: NFC-02\nnote: |-\n  the follow-up needs 3\n  weeks\n---\n\n${REPORT}`;
    const findings = rawSpikeFindings(content);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("3\n  weeks"))).toBe(true);
  });

  test("a duration in a front matter comment is reported", () => {
    const content = `---\n# the follow-up needs 3 weeks\nproduct_durations:\n  - literal: ${JSON.stringify(LITERAL)}\n    source: NFC-02\n---\n\n${REPORT}`;
    expect(rawSpikeFindings(content).some((x) => x.id === "TSK-010" && x.message.includes("3 weeks"))).toBe(true);
  });

  test("an unknown key on a declaration entry is reported and cannot carry a duration", () => {
    const content = `---\nproduct_durations:\n  - literal: ${JSON.stringify(LITERAL)}\n    source: NFC-02\n    note: the follow-up needs 3 weeks\n---\n\n${REPORT}`;
    const findings = rawSpikeFindings(content);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes('unknown key "note"'))).toBe(true);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("3 weeks"))).toBe(true);
  });

  test("a leading thematic break and a later rule without durations produce no finding", () => {
    const content = "---\n\n# Spike report: FIX-B001\n\nSome text.\n\n---\n\nMore text.\n";
    expect(rawSpikeFindings(content)).toEqual([]);
  });

  test("a CRLF copy of the declared spike passes", () => {
    const content = `---\nproduct_durations:\n  - literal: ${JSON.stringify(LITERAL)}\n    source: NFC-02\n---\n\n${REPORT}`.replace(/\n/g, "\r\n");
    expect(rawSpikeFindings(content)).toEqual([]);
  });

  test("a flow-style declaration passes", () => {
    const content = `---\nproduct_durations: [{ literal: ${JSON.stringify(LITERAL)}, source: NFC-02 }]\n---\n\n${REPORT}`;
    expect(rawSpikeFindings(content)).toEqual([]);
  });

  // Fifth review F4: a spike literal must be a single-line scalar on the literal line, so a block scalar cannot
  // excuse its own content, the indicator line's comment, or the lines that follow it.
  const blockHeader = (indicator: string, trailing: string, content: string, sourceLine: string) =>
    `---\nproduct_durations:\n  - literal: ${indicator}${trailing}\n      ${content}\n    ${sourceLine}\n---\n\n${REPORT}`;
  const BLOCK_BYPASSES: [string, string, string][] = [
    ["indicator-line comment", " # the follow-up needs 3 weeks", "source: NFC-02"],
    ["source-line trailing comment", "", "source: NFC-02 # the follow-up needs 3 weeks"],
    ["indented comment after source", "", "source: NFC-02\n    # the follow-up needs 3 weeks"],
  ];
  for (const indicator of ["|-", ">-"]) {
    for (const [name, trailing, source] of BLOCK_BYPASSES) {
      const at = (content: string) => blockHeader(indicator, trailing, content, source);
      test(`a ${indicator} literal with an ${name} is a declaration error and reports the comment duration`, () => {
        const findings = rawSpikeFindings(at("placeholder text"));
        expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("literal must be a single-line scalar"))).toBe(true);
        expect(findings.some((x) => x.id === "TSK-010" && x.message.includes('"3 weeks"'))).toBe(true);
      });
      test(`a ${indicator} literal carrying the declared phrase excuses nothing beside an ${name}`, () => {
        const findings = rawSpikeFindings(at(LITERAL));
        expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("literal must be a single-line scalar"))).toBe(true);
        expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("carries a time unit"))).toBe(true);
      });
    }
  }

  test("a block-scalar declaration does not excuse the quoted phrase in the body", () => {
    const findings = rawSpikeFindings(blockHeader("|-", "", "placeholder text", "source: NFC-02"));
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes('"30 months"'))).toBe(true);
  });

  test("single-line quoted and plain literals pass", () => {
    const line = (value: string) => `---\nproduct_durations:\n  - literal: ${value}\n    source: NFC-02\n---\n\n${REPORT}`;
    expect(rawSpikeFindings(line(JSON.stringify(LITERAL)))).toEqual([]);
    expect(rawSpikeFindings(line(`'${LITERAL}'`))).toEqual([]);
    expect(rawSpikeFindings(line(LITERAL))).toEqual([]);
  });

  test("single-line quoted and plain flow literals pass", () => {
    const line = (value: string) => `---\nproduct_durations: [{ literal: ${value}, source: NFC-02 }]\n---\n\n${REPORT}`;
    expect(rawSpikeFindings(line(JSON.stringify(LITERAL)))).toEqual([]);
    expect(rawSpikeFindings(line(`'${LITERAL}'`))).toEqual([]);
    expect(rawSpikeFindings(line(LITERAL))).toEqual([]);
  });

  // Sixth review P2: a node property or alias on a literal value is a declaration error and excuses nothing.
  const PROPERTY_VALUES: { label: string; value: string; unit: string }[] = [
    { label: "tag", value: `!3weeks ${LITERAL}`, unit: "3weeks" },
    { label: "anchor", value: `&3weeks ${LITERAL}`, unit: "3weeks" },
    { label: "tag and anchor", value: `!x &3weeks ${LITERAL}`, unit: "3weeks" },
    { label: "standard tag", value: `!!str ${LITERAL}`, unit: "30 months" },
    { label: "tagged quoted scalar", value: `!3weeks ${JSON.stringify(LITERAL)}`, unit: "3weeks" },
  ];
  const LITERAL_FRONTS: [string, (value: string) => string][] = [
    ["block", (value) => `---\nproduct_durations:\n  - literal: ${value}\n    source: NFC-02\n---\n\n${REPORT}`],
    ["flow", (value) => `---\nproduct_durations: [{ literal: ${value}, source: NFC-02 }]\n---\n\n${REPORT}`],
  ];
  for (const [style, front] of LITERAL_FRONTS) {
    for (const { label, value, unit } of PROPERTY_VALUES) {
      test(`a ${style} literal with a ${label} is a declaration error and reports the time unit`, () => {
        const findings = rawSpikeFindings(front(value));
        expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("literal must be a plain or quoted single-line scalar without tags or anchors"))).toBe(true);
        expect(findings.some((x) => x.id === "TSK-010" && x.message.includes(`spike carries a time unit ("${unit}")`))).toBe(true);
      });
    }
  }

  test("a trailing comment after a quoted literal is reported", () => {
    const content = `---\nproduct_durations:\n  - literal: ${JSON.stringify(LITERAL)} # the follow-up needs 3 weeks\n    source: NFC-02\n---\n\n${REPORT}`;
    const findings = rawSpikeFindings(content);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes('"3 weeks"'))).toBe(true);
    expect(findings.some((x) => x.message.includes("single-line scalar"))).toBe(false);
  });

  test("a trailing comment after a plain literal is reported", () => {
    const content = `---\nproduct_durations:\n  - literal: ${LITERAL} # the follow-up needs 3 weeks\n    source: NFC-02\n---\n\n${REPORT}`;
    const findings = rawSpikeFindings(content);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes('"3 weeks"'))).toBe(true);
    expect(findings.some((x) => x.message.includes("single-line scalar"))).toBe(false);
  });

  test("a plain literal folded across lines is a declaration error and excuses nothing", () => {
    const content = `---\nproduct_durations:\n  - literal: released within the 30 months\n      before the Release\n    source: NFC-02\n---\n\n${REPORT}`;
    const findings = rawSpikeFindings(content);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("literal must be a single-line scalar"))).toBe(true);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("carries a time unit"))).toBe(true);
  });

  for (const quote of ['"', "'"]) {
    test(`a ${quote}-quoted literal spanning lines is a declaration error`, () => {
      const content = `---\nproduct_durations:\n  - literal: ${quote}released within the 30 months\n      before the Release${quote}\n    source: NFC-02\n---\n\n${REPORT}`;
      const findings = rawSpikeFindings(content);
      expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("literal must be a single-line scalar"))).toBe(true);
      expect(findings.some((x) => x.id === "TSK-010" && x.message.includes("carries a time unit"))).toBe(true);
    });
  }

  // Seventh review F1: quoted, tagged, anchored, aliased, and explicit keys can override a decoded key that Bun YAML
  // keeps last while the raw scanner sees the first, so front matter declaring product_durations must use plain keys,
  // each once, and any violation excuses nothing.
  const HIDDEN = LITERAL.replace("30 months", "30\\u0020months");
  const KEY_ERROR = "front matter that declares product_durations must use plain keys, each once";
  const expectKeyErrorAndBodyMatch = (content: string) => {
    const findings = rawSpikeFindings(content);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes(KEY_ERROR))).toBe(true);
    expect(findings.some((x) => x.id === "TSK-010" && x.message.includes('spike carries a time unit ("30 months")'))).toBe(true);
  };
  const blockEntry = (indent: string) => `${indent}- literal: "${HIDDEN}"\n${indent}  source: NFC-02\n`;
  const flowEntry = `[{ literal: "${HIDDEN}", source: NFC-02 }]`;

  test("an escaped duplicate literal key is a declaration error and excuses nothing", () => {
    expectKeyErrorAndBodyMatch(`---\nproduct_durations:\n${blockEntry("  ")}    "lit\\u0065ral": "released within the 30 \\\n      months before the Release"\n---\n\n${REPORT}`);
  });

  test("a tagged duplicate literal key is a declaration error and excuses nothing", () => {
    expectKeyErrorAndBodyMatch(`---\nproduct_durations:\n${blockEntry("  ")}    !!str literal: "released within the 30 \\\n      months before the Release"\n---\n\n${REPORT}`);
  });

  test("an anchored duplicate literal key is a declaration error and excuses nothing", () => {
    expectKeyErrorAndBodyMatch(`---\nproduct_durations:\n${blockEntry("  ")}    &k literal: "released within the 30 \\\n      months before the Release"\n---\n\n${REPORT}`);
  });

  const DUPLICATE_PRODUCT_KEYS: [string, string][] = [
    ["tagged", `!!str product_durations:\n${blockEntry("  ")}`],
    ["anchored", `&k product_durations:\n${blockEntry("  ")}`],
    ["escaped quoted", `"product\\u005fdurations":\n${blockEntry("  ")}`],
    ["tagged flow", `!!str product_durations: ${flowEntry}\n`],
    ["anchored flow", `&k product_durations: ${flowEntry}\n`],
    ["escaped quoted flow", `"product\\u005fdurations": ${flowEntry}\n`],
  ];
  for (const [label, second] of DUPLICATE_PRODUCT_KEYS) {
    test(`a duplicate product_durations key through a ${label} spelling is a declaration error and excuses nothing`, () => {
      expectKeyErrorAndBodyMatch(`---\nproduct_durations:\n${blockEntry("  ")}${second}---\n\n${REPORT}`);
    });
  }

  const MULTILINE_FLOW_VALUE = `"released within the 30 \\\n      months before the Release"`;
  const FLOW_KEY_PROBES: [string, string][] = [
    ["escaped duplicate literal key", `product_durations: [{ literal: "${HIDDEN}", source: NFC-02, "lit\\u0065ral": "${HIDDEN}" }]`],
    ["tagged duplicate literal key", `product_durations: [{ literal: "${HIDDEN}", source: NFC-02, !!str literal: "${HIDDEN}" }]`],
    ["multiline quoted duplicate literal key", `product_durations: [{ literal: "${HIDDEN}", source: NFC-02, "lit\\u0065ral": ${MULTILINE_FLOW_VALUE} }]`],
    ["block first, flow quoted override", `product_durations:\n${blockEntry("  ")}"product\\u005fdurations": ${flowEntry}`],
    ["flow first, block quoted override", `product_durations: ${flowEntry}\n"product\\u005fdurations":\n${blockEntry("  ")}`],
    ["block first, flow multiline quoted override", `product_durations:\n${blockEntry("  ")}"product\\u005fdurations": [{ literal: ${MULTILINE_FLOW_VALUE}, source: NFC-02 }]`],
    ["flow escaped key, tagged escaped override", `product_durations: [{ literal: "${HIDDEN}", source: NFC-02, !!str "lit\\u0065ral": ${MULTILINE_FLOW_VALUE} }]`],
  ];
  for (const [label, declaration] of FLOW_KEY_PROBES) {
    test(`flow/block mix with ${label} is a declaration error and excuses nothing`, () => {
      expectKeyErrorAndBodyMatch(`---\n${declaration}\n---\n\n${REPORT}`);
    });
  }

  test("valid declarations with one plain literal and source per entry still pass", () => {
    expect(rawSpikeFindings(`---\nproduct_durations:\n${blockEntry("  ")}${blockEntry("  ")}---\n\n${REPORT}`)).toEqual([]);
    expect(rawSpikeFindings(`---\nproduct_durations: [{ literal: "${LITERAL}", source: NFC-02 }, { literal: "${LITERAL}", source: NFC-02 }]\n---\n\n${REPORT}`)).toEqual([]);
  });
});
