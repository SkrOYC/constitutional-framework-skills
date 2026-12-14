import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
  /** Extra upstream capability statement. */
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
      writeFileSync(cp, replaceOnce(readFileSync(cp, "utf8"), "deferred:", `  - id: NFC-02\n    class: privacy\n    statement: ${JSON.stringify(upstream)}\n    scale: Days until deletion\n    meter: Inspect stored drafts\n    goal: 30\n    fail: 45\n    certainty: assumed\n    assumption: Retention is a product rule.\ndeferred:`));
    }
    const ep = join(dir, EPIC);
    let y = readFileSync(ep, "utf8");
    if (line !== null) {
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
  "the payment due date is 30 days after issue",
  "the invoice due date is 30 days after issue",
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
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are deleted 60 days after creation." })).toContain("TSK-010");
    expect(errors(REPRO, { decl: RET_DECL, upstream: "Private drafts are deleted promptly." })).toContain("TSK-010");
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

  test("a word-number duration such as \"two weeks\" is not matched, as on master", () => {
    expect(errors("Then two weeks")).toEqual([]);
  });
});
