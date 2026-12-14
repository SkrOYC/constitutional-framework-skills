import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CLI = resolve(import.meta.dir, "cli.ts");
const FIXTURE = resolve(import.meta.dir, "../assets/fixtures/valid");
const EPIC_D = ".constitution/tasks/epics/EPIC-D-toc.yaml";
const MARK = "no available entry ticket";

interface Spec { id: string; status: string; depends_on?: string[]; effort?: number }

function ticketYaml(spec: Spec): string {
  return [
    `  - id: ${spec.id}`,
    `    title: Deliver ${spec.id}`,
    "    type: Feature",
    `    effort: ${spec.effort ?? 1}`,
    `    depends_on: [${(spec.depends_on ?? []).join(", ")}]`,
    "    scope: { in: [src/core/toc.ts] }",
    "    verification: { command: bun run test, expected: exit 0 }",
    `    description: Deliver the ${spec.id} behavior.`,
    "    acceptance:",
    "      mode: gherkin",
    "      evidence: |",
    "        Given a Note",
    "        When the Operator runs fix render",
    "        Then the Page shows the expected contents",
    "    flows: [render-note]",
    "    certainty: assumed",
    `    status: ${spec.status}`,
    "",
  ].join("\n");
}

function withEpicD(tickets: Spec[] | null, run: (root: string) => void): void {
  const root = mkdtempSync(join(tmpdir(), "constitution-wave-entry-"));
  try {
    cpSync(FIXTURE, root, { recursive: true });
    const path = join(root, EPIC_D);
    if (tickets === null) { run(root); return; }
    const source = readFileSync(path, "utf8");
    const head = source.slice(0, source.indexOf("tickets:\n") + "tickets:\n".length);
    writeFileSync(path, head + tickets.map(ticketYaml).join(""));
    run(root);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

function cli(root: string, ...args: string[]) {
  return Bun.spawnSync([process.execPath, "run", CLI, ...args, "--root", root], { stdout: "pipe", stderr: "pipe" });
}

function render(root: string): string {
  const result = cli(root, "render", "--stdout");
  expect(result.exitCode).toBe(0);
  return result.stdout.toString();
}

function section(output: string, heading: string): string {
  const start = output.indexOf(`## ${heading}\n`);
  if (start < 0) return "";
  const end = output.indexOf("\n## ", start + 1);
  return output.slice(start, end < 0 ? undefined : end);
}

function waveRow(output: string, epic: string): string {
  return section(output, "Waves").split("\n").find((line) => line.startsWith(`| `) && line.includes(`| EPIC-${epic} `)) ?? "";
}

function expectValid(root: string): void {
  expect(cli(root, "validate").exitCode).toBe(0);
}

describe("wave summary ticket availability (#19)", () => {
  test("unblocked work renders exactly the committed golden file", () => {
    withEpicD(null, (root) => {
      expectValid(root);
      const output = render(root);
      expect(output).toBe(readFileSync(join(FIXTURE, ".constitution/tasks/critical-path.md"), "utf8"));
      expect(output).not.toContain(MARK);
    });
  });

  test("a fully blocked epic stays in its wave but is marked, with forecast, points and chain preserved", () => {
    withEpicD(null, (root) => {
      const before = render(root);
      writeFileSync(join(root, EPIC_D), readFileSync(join(root, EPIC_D), "utf8").replace("status: planned", "status: blocked"));
      expectValid(root);
      const after = render(root);
      expect(waveRow(after, "D")).toContain(`EPIC-D Table of contents — ${MARK} (blocked: FIX-D001)`);
      expect(waveRow(after, "C")).not.toContain(MARK);
      expect(waveRow(after, "D").startsWith("| 1 |")).toBe(true);
      expect(section(after, "Totals")).toBe(section(before, "Totals"));
      expect(section(after, "Longest chain")).toBe(section(before, "Longest chain"));
      expect(section(after, "Ticket order inside each epic")).toContain("- **EPIC-D:** FIX-D001 (blocked)");
    });
  });

  test("an unrelated runnable ticket keeps a partially blocked epic actionable", () => {
    withEpicD([{ id: "FIX-D001", status: "blocked" }, { id: "FIX-D002", status: "planned" }], (root) => {
      expectValid(root);
      const output = render(root);
      expect(waveRow(output, "D")).not.toContain(MARK);
      expect(output).not.toContain(MARK);
    });
  });

  test("a planned ticket that depends on a blocked ticket is not an available entry", () => {
    withEpicD([{ id: "FIX-D001", status: "blocked" }, { id: "FIX-D002", status: "planned", depends_on: ["FIX-D001"] }], (root) => {
      expectValid(root);
      expect(waveRow(render(root), "D")).toContain(`${MARK} (blocked: FIX-D001; waiting on unfinished prerequisites: FIX-D002)`);
    });
  });

  test("a deferred-only epic is awaiting closeout, not held", () => {
    withEpicD([{ id: "FIX-D001", status: "deferred" }], (root) => {
      expectValid(root);
      const output = render(root);
      expect(waveRow(output, "D")).toContain("EPIC-D Table of contents — awaiting closeout (no unfinished tickets)");
      expect(waveRow(output, "D")).not.toContain(MARK);
      expect(section(output, "Waves")).toContain("An epic marked `awaiting closeout`");
      expect(section(output, "Waves")).not.toContain("An epic marked `no available entry ticket`");
    });
  });

  test("an all-done active epic is awaiting closeout, with points and chain preserved", () => {
    withEpicD(null, (root) => {
      const before = render(root);
      writeFileSync(join(root, EPIC_D), readFileSync(join(root, EPIC_D), "utf8").replace("status: planned", "status: done"));
      const after = render(root);
      expect(waveRow(after, "D")).toContain("— awaiting closeout (no unfinished tickets)");
      expect(waveRow(after, "D")).not.toContain(MARK);
      expect(section(after, "Longest chain").length > 0).toBe(section(before, "Longest chain").length > 0);
    });
  });

  test("a blocked ticket whose own dependency is unfinished is listed as blocked, not only as waiting", () => {
    withEpicD([{ id: "FIX-D001", status: "blocked" }, { id: "FIX-D002", status: "blocked", depends_on: ["FIX-D001"] }, { id: "FIX-D003", status: "planned", depends_on: ["FIX-D002"] }], (root) => {
      expectValid(root);
      const row = waveRow(render(root), "D");
      expect(row).toContain(`${MARK} (blocked: FIX-D001, FIX-D002; waiting on unfinished prerequisites: FIX-D003)`);
    });
    withEpicD([{ id: "FIX-D001", status: "deferred" }, { id: "FIX-D002", status: "blocked", depends_on: ["FIX-D001"] }], (root) => {
      expect(waveRow(render(root), "D")).toContain(`${MARK} (blocked: FIX-D002)`);
    });
  });

  test("done prerequisites expose the next ticket, and in-progress entries are available", () => {
    withEpicD([{ id: "FIX-D001", status: "done" }, { id: "FIX-D002", status: "in_progress", depends_on: ["FIX-D001"] }], (root) => {
      expect(waveRow(render(root), "D")).not.toContain(MARK);
    });
    withEpicD([{ id: "FIX-D001", status: "deferred" }, { id: "FIX-D002", status: "planned", depends_on: ["FIX-D001"] }], (root) => {
      expect(waveRow(render(root), "D")).toContain(`${MARK} (waiting on unfinished prerequisites: FIX-D002)`);
    });
  });
});
