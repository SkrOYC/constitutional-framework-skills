import { describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate } from "./cli.ts";
import { runChecks } from "./lib/checks.ts";
import { loadModel } from "./lib/model.ts";
import { SchemaSet } from "./lib/schema.ts";
import { loadYamlFile, toBlockYaml } from "./lib/yaml.ts";

const FIX = resolve(import.meta.dir, "../assets/fixtures/valid");
const EPIC_D = ".constitution/tasks/epics/EPIC-D-toc.yaml";

type Edit = (epic: any, root: string) => void;

/** Copies the valid fixture, applies edits to EPIC-D (and the root), and returns validate findings. */
function withEpicD(edit: Edit) {
  const root = mkdtempSync(join(tmpdir(), "constitution-closeout-"));
  try {
    cpSync(FIX, root, { recursive: true });
    const path = join(root, EPIC_D);
    const epic: any = loadYamlFile(path);
    edit(epic, root);
    writeFileSync(path, toBlockYaml(epic) + "\n");
    return { root, findings: validate(root) };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const closeout = (over: Record<string, unknown> = {}) => ({
  tickets_completed: ["FIX-D001"], tickets_deferred: [], points_completed: 3, spec_patches: [], changelog_entries: [],
  candidate_terms: [], routed_upstream: [], follow_ups: [], settled: [], ...over,
});

function secondTicket(epic: any, status: string) {
  epic.tickets.push({ ...structuredClone(epic.tickets[0]), id: "FIX-D002", title: "Render the contents on request", depends_on: [], status });
}

function manifest(root: string, dir: string, data: Record<string, unknown>) {
  const evidence = join(root, ".constitution/evidence", dir);
  mkdirSync(evidence, { recursive: true });
  const log = "median 42 ms\n";
  writeFileSync(join(evidence, "run.log"), log);
  writeFileSync(join(evidence, "manifest.yaml"), toBlockYaml({
    produced: { date: "2026-09-03", commit: "0000000", command: "bun run bench" },
    files: [{ path: "run.log", sha256: new Bun.CryptoHasher("sha256").update(log).digest("hex"), bytes: log.length, role: "measurement" }],
    ...data,
  }) + "\n");
}

const ids = (findings: any[], id: string) => findings.filter((x) => x.id === id);
const errors = (findings: any[]) => findings.filter((x) => x.severity === "error");
/** Findings as reconcile sees them while archiving the given epics. */
const whileClosing = (root: string, ids: string[]) => runChecks(loadModel(root), { schemas: new SchemaSet(resolve(import.meta.dir, "../assets/schemas")), closingEpicIds: new Set(ids) });

describe("closeout ticket lists match ticket statuses (#14)", () => {
  test("a consistent closeout is valid", () => {
    const { findings } = withEpicD((e) => { e.tickets[0].status = "done"; e.closeout = closeout(); });
    expect(errors(findings)).toEqual([]);
  });

  test("a done ticket omitted from tickets_completed is TSK-012, and points are checked against the actual done tickets", () => {
    const { findings } = withEpicD((e) => { e.tickets[0].status = "done"; e.closeout = closeout({ tickets_completed: [], points_completed: 0 }); });
    expect(ids(findings, "TSK-012").map((x) => x.message)).toEqual([
      "closeout says 0 points but completed tickets sum to 3",
      "FIX-D001 is done but the closeout does not list it in tickets_completed",
    ]);
  });

  test("a deferred entry naming a ticket that does not exist is TSK-012", () => {
    const { findings } = withEpicD((e) => { e.tickets[0].status = "done"; e.closeout = closeout({ tickets_deferred: [{ id: "FIX-D999", route: "tasks", reason: "Example" }] }); });
    expect(ids(findings, "TSK-012").map((x) => [x.pointer, x.message])).toEqual([
      ["/closeout/tickets_deferred/0", "closeout lists FIX-D999 as deferred, but no ticket FIX-D999 exists in this epic"],
    ]);
  });

  test("a completed entry naming a ticket that does not exist is TSK-012", () => {
    const { findings } = withEpicD((e) => { e.tickets[0].status = "done"; e.closeout = closeout({ tickets_completed: ["FIX-D001", "FIX-D998"] }); });
    // Reported once: master's "status is not done" error, naming the missing ticket, at the entry's index.
    expect(ids(findings, "TSK-012").filter((x) => x.message.includes("FIX-D998")).map((x) => [x.severity, x.pointer, x.message])).toEqual([
      ["error", "/closeout/tickets_completed/1", "closeout lists FIX-D998 as completed but its status is not done: no ticket FIX-D998 exists in this epic"],
    ]);
  });

  test("a deferred entry for a ticket whose status is not deferred is TSK-012", () => {
    const { findings } = withEpicD((e) => { e.tickets[0].status = "done"; e.closeout = closeout({ tickets_deferred: [{ id: "FIX-D001", route: "tasks", reason: "Example" }] }); });
    // A done ticket in both lists is reported once, as both completed and deferred.
    expect(ids(findings, "TSK-012").map((x) => [x.pointer, x.message])).toEqual([["/closeout/tickets_completed/0", "closeout lists FIX-D001 as both completed and deferred"]]);
  });

  test("a duplicated deferred entry is TSK-012", () => {
    const { findings } = withEpicD((e) => {
      e.tickets[0].status = "deferred";
      e.closeout = closeout({ tickets_completed: [], points_completed: 0, tickets_deferred: [{ id: "FIX-D001", route: "tasks", reason: "Later" }, { id: "FIX-D001", route: "tasks", reason: "Later" }] });
    });
    expect(ids(findings, "TSK-012").map((x) => x.message)).toEqual(["closeout lists FIX-D001 as deferred more than once"]);
  });

  test("a deferred ticket omitted from tickets_deferred is TSK-012", () => {
    const { findings } = withEpicD((e) => { e.tickets[0].status = "deferred"; e.closeout = closeout({ tickets_completed: [], points_completed: 0 }); });
    expect(ids(findings, "TSK-012").map((x) => x.message)).toEqual(["FIX-D001 is deferred but the closeout does not list it in tickets_deferred"]);
  });

  test("a partial closeout with other work still planned is valid", () => {
    const { findings } = withEpicD((e) => { e.tickets[0].status = "done"; secondTicket(e, "planned"); e.closeout = closeout(); });
    expect(errors(findings)).toEqual([]);
  });

  test("a partial closeout that lists its deferred ticket is valid", () => {
    const { findings } = withEpicD((e) => {
      e.tickets[0].status = "done"; secondTicket(e, "deferred");
      e.closeout = closeout({ tickets_deferred: [{ id: "FIX-D002", route: "tasks", reason: "Later" }] });
    });
    expect(errors(findings)).toEqual([]);
  });

  const archivedA = (edit: (epic: any) => void, run: (root: string) => void) => {
    const root = mkdtempSync(join(tmpdir(), "constitution-closeout-points-"));
    try {
      cpSync(FIX, root, { recursive: true });
      const path = join(root, ".constitution/tasks/completed/EPIC-A-tooling.yaml");
      const epic: any = loadYamlFile(path);
      edit(epic);
      writeFileSync(path, toBlockYaml(epic) + "\n");
      run(root);
    } finally { rmSync(root, { recursive: true, force: true }); }
  };
  const pointsFindings = (root: string) => ids(validate(root), "TSK-012").filter((x) => x.pointer === "/closeout/points_completed");

  test("an archived epic whose points mismatch the listed completed tickets stays an error", () => {
    archivedA((e) => { e.closeout.points_completed = 7; }, (root) => {
      expect(pointsFindings(root).map((x) => [x.severity, x.message])).toEqual([["error", "closeout says 7 points but completed tickets sum to 2"]]);
    });
  });

  test("an archived epic whose points match the listed tickets but not the actual done tickets only warns", () => {
    archivedA((e) => { e.closeout.tickets_completed = []; e.closeout.points_completed = 0; }, (root) => {
      expect(pointsFindings(root).map((x) => x.severity)).toEqual(["warning"]);
      expect(ids(whileClosing(root, ["A"]), "TSK-012").filter((x) => x.pointer === "/closeout/points_completed").map((x) => x.severity)).toEqual(["error"]);
    });
  });

  test("an archived epic whose points match the actual done tickets but not the listed ones stays an error", () => {
    archivedA((e) => { e.closeout.tickets_completed = []; }, (root) => {
      expect(pointsFindings(root).map((x) => [x.severity, x.message])).toEqual([["error", "closeout says 2 points but completed tickets sum to 0"]]);
      expect(validate(root).some((x) => x.severity === "error")).toBe(true);
    });
  });

  test("an archived epic listing a ticket that is not done keeps the listed-sum points error", () => {
    // FIX-A001 is done (2 points) but listed as planned, and a second planned ticket worth 3 is listed as completed.
    archivedA((e) => {
      e.tickets[0].status = "planned";
      e.tickets.push({ ...structuredClone(e.tickets[0]), id: "FIX-A002", title: "Second tooling ticket", effort: 3 });
      e.closeout.tickets_completed = ["FIX-A001", "FIX-A002"];
      e.closeout.points_completed = 2;
    }, (root) => {
      const found = validate(root);
      expect(pointsFindings(root).map((x) => [x.severity, x.message])).toEqual([["error", "closeout says 2 points but completed tickets sum to 5"]]);
      expect(ids(found, "TSK-012").filter((x) => x.severity === "error" && x.message.includes("as completed but its status is not done")).length).toBe(2);
    });
  });

  test("an archived epic listing a ticket that is not done, with points equal to the listed sum, keeps its master errors", () => {
    archivedA((e) => {
      e.tickets.push({ ...structuredClone(e.tickets[0]), id: "FIX-A002", title: "Second tooling ticket", effort: 3, status: "planned" });
      e.closeout.tickets_completed = ["FIX-A001", "FIX-A002"];
      e.closeout.points_completed = 5;
    }, (root) => {
      const found = validate(root);
      expect(pointsFindings(root).every((x) => x.severity === "warning")).toBe(true);
      expect(ids(found, "TSK-012").some((x) => x.severity === "error" && x.message === "closeout lists FIX-A002 as completed but its status is not done")).toBe(true);
    });
  });

  test("a previously archived epic with inconsistent historical lists only warns", () => {
    const root = mkdtempSync(join(tmpdir(), "constitution-closeout-hist-"));
    try {
      cpSync(FIX, root, { recursive: true });
      const path = join(root, ".constitution/tasks/completed/EPIC-A-tooling.yaml");
      const epic: any = loadYamlFile(path);
      epic.closeout.tickets_completed = [];
      epic.closeout.points_completed = 0;
      writeFileSync(path, toBlockYaml(epic) + "\n");
      const historical = ids(validate(root), "TSK-012");
      expect(historical.length).toBeGreaterThan(0);
      expect(historical).toEqual(historical.filter((x) => x.severity === "warning"));
      const closing = ids(whileClosing(root, ["A"]), "TSK-012");
      expect(closing.some((x) => x.severity === "error" && x.message.includes("FIX-A001 is done but the closeout does not list it"))).toBe(true);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});

describe("closeout evidence for measured modes (#15)", () => {
  const benchmark = (e: any) => { e.tickets[0].status = "done"; e.tickets[0].acceptance = { mode: "benchmark", constraints: ["NFC-01"], evidence: e.tickets[0].acceptance.evidence }; e.closeout = closeout(); };

  test("a done benchmark ticket without a manifest is TSK-023", () => {
    const { findings } = withEpicD(benchmark);
    expect(ids(findings, "TSK-023").map((x) => [x.severity, x.message])).toEqual([
      ["error", "FIX-D001 is done and accepted by benchmark, but owns no benchmark evidence manifest; record its measurement or defer the ticket"],
    ]);
  });

  test("an unrelated manifest of another mode does not satisfy the benchmark", () => {
    const { findings } = withEpicD((e, root) => { benchmark(e); manifest(root, "FIX-D001", { owner: "FIX-D001", mode: "contract_test", result: "pass" }); });
    expect(ids(findings, "TSK-023").map((x) => x.message)).toEqual([
      "FIX-D001 is done and accepted by benchmark, but owns no benchmark evidence manifest (owned manifests record mode contract_test); record its measurement or defer the ticket",
    ]);
  });

  test("a matching manifest without a result is TSK-023", () => {
    const { findings } = withEpicD((e, root) => { benchmark(e); manifest(root, "FIX-D001", { owner: "FIX-D001", mode: "benchmark" }); });
    expect(ids(findings, "TSK-023").map((x) => x.message)).toEqual(["FIX-D001 is done, but its benchmark evidence records no result"]);
  });

  test("a complete measurement is valid", () => {
    const { findings } = withEpicD((e, root) => { benchmark(e); manifest(root, "FIX-D001", { owner: "FIX-D001", mode: "benchmark", result: "pass" }); });
    expect(errors(findings)).toEqual([]);
  });

  test("a shared manifest that covers the ticket satisfies it", () => {
    const { findings } = withEpicD((e, root) => { benchmark(e); manifest(root, "FIX-X999", { owner: "FIX-X999", covers: ["FIX-D001"], mode: "benchmark", result: "pass" }); });
    expect(ids(findings, "TSK-023")).toEqual([]);
  });

  test("an owed result is an explicit result; TSK-018 still requires the follow-up", () => {
    let r = withEpicD((e, root) => { benchmark(e); manifest(root, "FIX-D001", { owner: "FIX-D001", mode: "benchmark", result: "owed" }); });
    expect(ids(r.findings, "TSK-023")).toEqual([]);
    expect(ids(r.findings, "TSK-018").some((x) => x.severity === "error")).toBe(true);
    r = withEpicD((e, root) => { benchmark(e); e.closeout.follow_ups = ["FIX-D001: benchmark rerun owed"]; manifest(root, "FIX-D001", { owner: "FIX-D001", mode: "benchmark", result: "owed" }); });
    expect(errors(r.findings)).toEqual([]);
  });

  test("a benchmark and a supplementary runbook probe each need evidence for the same owner", () => {
    const check = (includeRunbook: boolean) => withEpicD((e, root) => {
      benchmark(e);
      e.tickets[0].acceptance.supplementary = ["runbook_probe"];
      manifest(root, "FIX-D001", { owner: "FIX-D001", mode: "benchmark", result: "pass" });
      if (includeRunbook) {
        manifest(root, "FIX-D001-runbook", {
          owner: "FIX-D001", mode: "runbook_probe", result: "pass",
          produced: { date: "2026-09-03", commit: "0000000", command: "bun run probe" },
        });
      }
    }).findings;
    expect(ids(check(false), "TSK-023").map((finding) => finding.message)).toEqual([
      expect.stringContaining("owns no runbook_probe evidence manifest"),
    ]);
    expect(errors(check(true))).toEqual([]);
  });

  test("a supplementary runbook probe needs its own manifest", () => {
    const runbook = (e: any) => { e.tickets[0].status = "done"; e.tickets[0].acceptance.supplementary = ["runbook_probe"]; e.closeout = closeout(); };
    let { findings } = withEpicD(runbook);
    expect(ids(findings, "TSK-023").map((x) => x.message)).toEqual([
      "FIX-D001 is done and accepted by runbook_probe, but owns no runbook_probe evidence manifest; record its measurement or defer the ticket",
    ]);
    ({ findings } = withEpicD((e, root) => { runbook(e); manifest(root, "FIX-D001", { owner: "FIX-D001", mode: "runbook_probe", result: "pass" }); }));
    expect(ids(findings, "TSK-023")).toEqual([]);
  });

  test("ordinary test modes need no manifest", () => {
    for (const mode of ["gherkin", "contract_test", "invariant"]) {
      const { findings } = withEpicD((e) => { e.tickets[0].status = "done"; e.tickets[0].acceptance.mode = mode; e.closeout = closeout(); });
      expect(ids(findings, "TSK-023")).toEqual([]);
    }
  });

  test("deferred tickets and epics without a closeout are not checked", () => {
    let { findings } = withEpicD((e) => { benchmark(e); e.tickets[0].status = "deferred"; e.closeout = closeout({ tickets_completed: [], tickets_deferred: [{ id: "FIX-D001", route: "tasks", reason: "Later" }], points_completed: 0 }); });
    expect(ids(findings, "TSK-023")).toEqual([]);
    ({ findings } = withEpicD((e) => { benchmark(e); delete e.closeout; }));
    expect(ids(findings, "TSK-023")).toEqual([]);
  });

  test("a previously archived epic is not blocked retroactively, but a newly closing one is", () => {
    const root = mkdtempSync(join(tmpdir(), "constitution-closeout-hist15-"));
    try {
      cpSync(FIX, root, { recursive: true });
      const path = join(root, ".constitution/tasks/completed/EPIC-A-tooling.yaml");
      const epic: any = loadYamlFile(path);
      epic.tickets[0].acceptance = { mode: "benchmark", constraints: ["NFC-01"], evidence: epic.tickets[0].acceptance.evidence };
      writeFileSync(path, toBlockYaml(epic) + "\n");
      expect(ids(validate(root), "TSK-023")).toEqual([]);
      expect(ids(whileClosing(root, ["A"]), "TSK-023").map((x) => x.severity)).toEqual(["error"]);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});

describe("closeout follow-ups from the PR #24 review", () => {
  const archived = (edit: (epic: any) => void, run: (root: string) => void) => {
    const root = mkdtempSync(join(tmpdir(), "constitution-closeout-followup-"));
    try {
      cpSync(FIX, root, { recursive: true });
      const path = join(root, ".constitution/tasks/completed/EPIC-A-tooling.yaml");
      const epic: any = loadYamlFile(path);
      edit(epic);
      writeFileSync(path, toBlockYaml(epic) + "\n");
      run(root);
    } finally { rmSync(root, { recursive: true, force: true }); }
  };

  test("an unknown completed id in an archived epic stays one error, with master's text as its prefix", () => {
    archived((e) => { e.closeout.tickets_completed.push("FIX-A999"); }, (root) => {
      const found = ids(validate(root), "TSK-012").filter((x) => x.message.includes("FIX-A999"));
      expect(found.map((x) => [x.severity, x.pointer])).toEqual([["error", "/closeout/tickets_completed/1"]]);
      expect(found[0]?.message.startsWith("closeout lists FIX-A999 as completed but its status is not done")).toBe(true);
      expect(ids(whileClosing(root, ["A"]), "TSK-012").filter((x) => x.message.includes("FIX-A999")).map((x) => x.severity)).toEqual(["error"]);
    });
  });

  test("a listed ticket that exists but is not done keeps master's exact message, now with the entry index", () => {
    archived((e) => {
      e.tickets.push({ ...structuredClone(e.tickets[0]), id: "FIX-A002", title: "Second tooling ticket", effort: 3, status: "planned" });
      e.closeout.tickets_completed = ["FIX-A001", "FIX-A002"];
      e.closeout.points_completed = 5;
    }, (root) => {
      const found = ids(validate(root), "TSK-012").filter((x) => x.message.includes("FIX-A002"));
      expect(found.map((x) => [x.severity, x.pointer, x.message])).toEqual([["error", "/closeout/tickets_completed/1", "closeout lists FIX-A002 as completed but its status is not done"]]);
    });
  });

  test("a done ticket in both lists of an archived epic is one warning; a deferred one in both keeps master's error", () => {
    archived((e) => { e.closeout.tickets_deferred = [{ id: "FIX-A001", route: "tasks", reason: "Example" }]; }, (root) => {
      expect(ids(validate(root), "TSK-012").map((x) => [x.severity, x.message])).toEqual([["warning", "closeout lists FIX-A001 as both completed and deferred"]]);
    });
    archived((e) => { e.tickets[0].status = "deferred"; e.closeout.tickets_deferred = [{ id: "FIX-A001", route: "tasks", reason: "Example" }]; }, (root) => {
      const found = ids(validate(root), "TSK-012");
      expect(found.some((x) => x.severity === "error" && x.message === "closeout lists FIX-A001 as completed but its status is not done")).toBe(true);
    });
  });
});
