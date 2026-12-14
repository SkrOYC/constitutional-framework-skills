import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";

const FIX = resolve(import.meta.dir, "../assets/fixtures/valid");
const EPIC = ".constitution/tasks/epics/EPIC-D-toc.yaml";
const THEN = "Then the Page starts with a nested list mirroring the headings";
const DESCRIPTION = "description: Headings in a Note become a nested list at the top of the Page.";

function replaceOnce(text: string, from: string, to: string): string {
  if (!text.includes(from)) throw new Error(`fixture lacks ${JSON.stringify(from)}`);
  return text.replace(from, to);
}

/** Validates a copy of the valid fixture after editing FIX-D001 (and optionally product constraints). */
function errors(edit: (epic: string) => string, constraints?: (c: string) => string): string[] {
  const dir = mkdtempSync(join(tmpdir(), "tsk010-"));
  try {
    cpSync(FIX, dir, { recursive: true });
    writeFileSync(join(dir, EPIC), edit(readFileSync(join(dir, EPIC), "utf8")));
    if (constraints) {
      const p = join(dir, ".constitution/product/constraints.yaml");
      writeFileSync(p, constraints(readFileSync(p, "utf8")));
    }
    return validate(dir).filter((x) => x.severity === "error").map((x) => x.id);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const then = (line: string) => (epic: string) => replaceOnce(epic, THEN, line);

const retentionConstraint = (c: string) => replaceOnce(c, "deferred:", "  - id: NFC-02\n    class: privacy\n    statement: Private drafts are deleted 30 days after creation.\n    scale: Days until deletion\n    meter: Inspect stored drafts\n    goal: 30\n    fail: 45\n    certainty: assumed\n    assumption: Retention is a product rule.\ndeferred:");

describe("TSK-010 product durations versus delivery estimates", () => {
  test("the issue #17 reproduction is accepted", () => {
    expect(errors(then('Then the Page contains the verified retention text "Delete private drafts after 30 days"'))).toEqual([]);
  });

  for (const line of [
    "Then the Page contains `Delete private drafts after 30 days`",
    'Then the Page contains "Your trial ends in 14 days"',
    'Then the Page contains "Payment due date: 30 days after issue"',
    "Then drafts are deleted after the 30 days retention window",
    "Then the draft is deleted 30 days after it was created",
    "Then the retry timeout is 2 hours and the retry is scheduled",
    "Then the session expires after 12 hours",
    "Then the token is valid for 24 hours",
    "Then the cache entry is stale after 7 days",
    "Then the grace period lasts 7 days",
    "Then the payment deadline shown is 14 days",
    "Then the reminder is sent 3 days before the deadline",
    "Then the Page shows the invoice due date 30 days after issue",
  ]) {
    test(`accepts product duration: ${line}`, () => {
      expect(errors(then(line))).toEqual([]);
    });
  }

  test("accepts a product clause that also cites the upstream record stating the duration", () => {
    expect(errors(then("Then the draft is removed 30 days after creation, as NFC-02 requires"), retentionConstraint)).toEqual([]);
  });

  test("accepts a product clause on a ticket whose acceptance.constraints cites the upstream record", () => {
    expect(errors((e) => replaceOnce(then("Then the draft is removed 30 days after creation")(e), "      mode: gherkin\n", "      mode: gherkin\n      constraints: [NFC-02]\n"), retentionConstraint)).toEqual([]);
  });

  for (const line of ["Then the session expires after 12 hrs", "Then the draft is deleted after 30-day retention", "Then drafts are deleted after a 30 day retention period", "Then the trial ends in 2 weeks"]) {
    test(`accepts product duration: ${line}`, () => {
      expect(errors(then(line))).toEqual([]);
    });
  }

  for (const line of [
    "Then implementation takes 30 days",
    "Then the ticket is done within 2 weeks",
    'Then the Page shows "implementation takes 30 days"',
    "Then the Page shows 'implementation takes 30 days'",
    'Then the Page shows "30 days"',
    "Then the estimate is 3 days",
    "Then delivery happens in 1 month",
    "Then the work spans 2 sprints",
    "Then it ships by end of Q1",
    "Then delivery is due date Friday",
    "Then the release is scheduled for 2 weeks",
    "Then delivery is scheduled in 3 days",
    "Then the change is complete in 5 days",
    "Then the fix is merged within 2 days",
    "Then the ticket is finished in 4 days",
    "Then the epic is ready in 1 week",
    "Then the work is due in 3 days",
    "Then the feature is available in 2 weeks",
    "Then the result arrives in 4 hours",
    "Then we commit to 30 days",
    "Then the work lasts 2 weeks",
    'Then the Page shows "Delete drafts after 30 days" and the work is done within 2 weeks',
    "Then the retention window is 30 days and implementation takes 3 days",
  ]) {
    test(`still rejects: ${line}`, () => {
      expect(errors(then(line))).toContain("TSK-010");
    });
  }

  // Bypasses reported by the independent review of PR #23: master rejects each of these.
  const cite = (e: string) => replaceOnce(e, "      mode: gherkin\n", "      mode: gherkin\n      constraints: [NFC-02]\n");
  const bypasses: [string, boolean][] = [
    ["Then retention work takes 30 days", false],
    ["Then deliver timeout config in 2 weeks", false],
    ["Then within 3 days the deletion feature ships", false],
    ["Then retention work needs 30 days", false],
    ["Then retention work requires 30 days", false],
    ["Then the timeout feature is built in 2 weeks", false],
    ["Then the deletion feature will be available in 2 weeks", false],
    ["Then the timeout config lands after 2 weeks", false],
    ["Then the deletion feature is released after 2 weeks", false],
    ["Then the retention feature is done after 2 weeks", false],
    ["Then the deletion feature is due in 3 days", false],
    ["Then the retention work is scheduled for 2 weeks", false],
    ["Then the deletion feature goes live in 2 weeks", false],
    ["Then the retry work is planned for 3 weeks", false],
    ["Then the session feature is completed over 2 weeks", false],
    ["Then the deletion feature is complete after 3 days", false],
    ["Then the deletion feature ships in 2 wks", false],
    ["Then the window for delivery is 2 weeks", false],
    ["Then the session is delivered inside 2 weeks", false],
    ["Then the token work needs a 2 weeks window", false],
    ["Then the deletion work ends in 2 weeks", false],
    ["Then the deletion feature is out in 2 weeks", false],
    ["Then the timeout implementation is done over 2 weeks", false],
    ["Then the deletion work is expected in 2 weeks", false],
    ["Then the deletion work is targeted for 2 weeks", false],
    ["Then the deletion work is slated for 2 weeks", false],
    ["Then the deletion work closes in 2 weeks", false],
    ["Then the deletion work happens in 2 weeks", false],
    ["Then the deletion work is wrapped up in 2 weeks", false],
    ["Then the deletion work is turned around in 2 weeks", false],
    ["Then we allot 2 weeks for the deletion work", false],
    ['Then the Page shows "the work needs 2 weeks"', false],
    ['Then the Page shows "the feature is built in 2 weeks"', false],
    ["Then the Page shows “the work needs 2 weeks”", false],
    ["Then the Page shows “we build it in 2 weeks”", false],
    ["Then the Page shows «delivery in 2 weeks»", false],
    ["Then the Page shows ‘delivery in 2 weeks’", false],
    ['Then the Page shows "delivery in 2 weeks"', false],
    ["Then the Page shows 'the work needs 2 weeks'", false],
    ['Then the Page shows "retention work needs 30 days"', false],
    ["Then drafts are deleted after 30 days, and the work needs 2 weeks", false],
    ["Then drafts are deleted after 30 days and the work requires 3 days", false],
    ["Then drafts are deleted after 30 days; the work needs 2 weeks", false],
    ["Then drafts are deleted after 30 days. The work needs 2 weeks", false],
    ["Then the work needs 2 weeks, and drafts are deleted after 30 days", false],
    ["Then retention of 30 days, work needs 2 weeks", false],
    ["Then the work is finished after 30 days per NFC-02", true],
    ["Then the feature is built in 30 days, as NFC-02 says", true],
    ["Then the feature is built in 30 days as NFC-02 says", true],
    ["Then the feature is built in 30 days", true],
    ["Then the work needs 30 days", true],
    ["Then the team needs 3 working days", false],
    ["Then the work takes 2wk", false],
    ["Then the work takes 2wks", false],
    ["Then the work takes 3 mos", false],
    ["Then implementation takes 2-weeks", false],
  ];
  for (const [line, constraints] of bypasses) {
    test(`review bypass is rejected${constraints ? " (with NFC-02)" : ""}: ${line}`, () => {
      const edit = constraints ? (e: string) => cite(then(line)(e)) : then(line);
      expect(errors(edit, constraints ? retentionConstraint : undefined)).toContain("TSK-010");
    });
  }

  test("still rejects a delivery estimate that cites an upstream duration", () => {
    expect(errors(then("Then implementation takes 30 days per NFC-02"), retentionConstraint)).toContain("TSK-010");
  });

  test("still rejects a duration the cited upstream record does not state", () => {
    expect(errors(then("Then the result is ready 2 weeks later per NFC-02"), retentionConstraint)).toContain("TSK-010");
  });

  test("an upstream citation does not excuse a clause that fails the product test, and does not block one that passes", () => {
    expect(errors(then("Then the result arrives 30 days later, as NFC-09 requires"), retentionConstraint)).toContain("TSK-010");
    expect(errors(then("Then the draft is removed 30 days after creation, as NFC-09 requires"), retentionConstraint)).toEqual([]);
  });

  test("still rejects a time unit in the title, description, or stop conditions, even as product text", () => {
    expect(errors((e) => replaceOnce(e, "title: Render a table of contents from headings", 'title: Show "Delete private drafts after 30 days"'))).toContain("TSK-010");
    expect(errors((e) => replaceOnce(e, DESCRIPTION, 'description: Shows the retention text "Delete private drafts after 30 days".'))).toContain("TSK-010");
    expect(errors((e) => replaceOnce(e, "    flows: [render-note]", "    stop_conditions: [Stop if retention of 30 days cannot be verified]\n    flows: [render-note]"))).toContain("TSK-010");
  });

  test("still rejects an estimate in the description beside an accepted product duration in the evidence", () => {
    expect(errors((e) => replaceOnce(then('Then the Page contains "Delete private drafts after 30 days"')(e), DESCRIPTION, "description: Ships in 2 weeks."))).toContain("TSK-010");
  });
});
