// migrate-layout: the prd -> product layout conversion. It rewrites live machine and operational references,
// renames the interview report, and leaves history byte-for-byte.
import { afterAll, describe, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { validate } from "./cli.ts";
import { classify, type LayoutItem, LayoutMigrationError, migrateLayout, rewriteText } from "./lib/migrate-layout.ts";
import { migrate } from "./lib/migrate.ts";

const FIX = resolve(import.meta.dir, "../assets/fixtures");
const CLI = resolve(import.meta.dir, "cli.ts");
const SCRATCH = join(homedir(), ".cache", "constitutional-framework-skills");
mkdirSync(SCRATCH, { recursive: true });
const dirs: string[] = [];
const copyOf = (fixture: string): string => {
  const d = mkdtempSync(join(SCRATCH, "migrate-layout-"));
  dirs.push(d);
  cpSync(`${FIX}/${fixture}`, d, { recursive: true });
  return d;
};
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

const run = (args: string[], root: string, env?: Record<string, string>) => Bun.spawnSync(["bun", "run", CLI, ...args, "--root", root], { stdout: "pipe", stderr: "pipe", env: env ? { ...process.env, ...env } : undefined });
const read = (root: string, rel: string) => readFileSync(join(root, rel), "utf8");

/** Every file under `dir` as relative path -> bytes, for exact before/after comparison. */
function snapshot(dir: string, base: string = dir): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) out[relative(base, p)] = `link:${readlinkSync(p)}`;
    else if (e.isDirectory()) Object.assign(out, snapshot(p, base));
    else out[relative(base, p)] = readFileSync(p).toString("base64");
  }
  return out;
}

describe("migrate-layout on the structured fixture", () => {
  const root = copyOf("legacy-prd");
  const before = snapshot(root);
  const result = migrateLayout(root);

  test("renames prd/ to product/ and leaves no prd directory", () => {
    expect(existsSync(`${root}/.constitution/prd`)).toBe(false);
    expect(existsSync(`${root}/.constitution/product/capabilities.yaml`)).toBe(true);
  });

  test("moves the stage files byte-for-byte except the two interview references", () => {
    const old = (rel: string) => Buffer.from(before[`.constitution/prd/${rel}`], "base64").toString("utf8");
    for (const rel of Object.keys(before).filter((k) => k.startsWith(".constitution/prd/")).map((k) => k.slice(".constitution/prd/".length))) {
      const now = read(root, `.constitution/product/${rel}`);
      if (rel === "jobs.yaml" || rel === "out-of-scope/remote-sources.md") expect(now).toBe(old(rel).replace("-interview-prd.md", "-interview-product.md"));
      else expect(now).toBe(old(rel));
    }
  });

  test("bumps schema_version 1 to 2 and keeps the rest of constitution.yaml", () => {
    const was = Buffer.from(before[".constitution/constitution.yaml"], "base64").toString("utf8");
    expect(read(root, ".constitution/constitution.yaml")).toBe(was.replace("schema_version: 1", "schema_version: 2"));
  });

  test("rewrites changelog upstream keys and nothing else in the changelogs", () => {
    for (const stage of ["architecture", "tech-spec", "tasks"]) {
      const rel = `.constitution/${stage}/changelog.yaml`;
      const was = Buffer.from(before[rel], "base64").toString("utf8");
      const now = read(root, rel);
      expect(now).toBe(was.replaceAll("upstream: { prd:", "upstream: { product:"));
      expect(now).not.toMatch(/\bprd\b/);
    }
    expect(read(root, ".constitution/product/changelog.yaml")).toBe(Buffer.from(before[".constitution/prd/changelog.yaml"], "base64").toString("utf8"));
  });

  test("rewrites closeout enums and settled record paths, not the closeout prose", () => {
    const now = read(root, ".constitution/tasks/completed/EPIC-B-foundation.yaml");
    expect(now).toContain("- record: product/capabilities.yaml#CAP-001");
    expect(now).toContain("{ directory: product, type: changed,");
    expect(now).toContain("{ stage: product, item:");
    const was = Buffer.from(before[".constitution/tasks/completed/EPIC-B-foundation.yaml"], "base64").toString("utf8");
    const changed = was.split("\n").map((l, i) => [l, now.split("\n")[i]]).filter(([a, b]) => a !== b);
    expect(changed).toHaveLength(3);
    expect(now).toContain("written when Stage 1 was still named prd");
    expect(now).toContain("recorded under .constitution/prd/ at the time");
  });

  test("rewrites open-decision blocks and the interim applied_by paths", () => {
    const now = read(root, ".constitution/reports/open-decisions.yaml");
    expect(now).toContain("blocks: [product/capabilities.yaml#CAP-003, FIX-C001]");
    expect(now).toContain("applied_by: [product/capabilities.yaml#CAP-003]");
    expect(now).not.toMatch(/\bprd\//);
  });

  test("rewrites the reconciliation report's structured stage field", () => {
    expect(read(root, ".constitution/reports/2026-09-02-reconciliation.yaml")).toContain("{ stage: product, item: CAP-001 wording");
  });

  test("rewrites the stage enum in a numbered reconciliation report and preserves its item text", () => {
    const file = ".constitution/reports/2026-09-02-reconciliation-2.yaml";
    const now = read(root, file);
    expect(now).toContain("{ stage: product, item: CAP-002 acceptance evidence still names the old layout, from: B }");
    expect(now).toContain("{ stage: architecture, item: BND-001 boundary note still names the old layout, from: B }");
    expect(now).not.toMatch(/stage: prd/);
    expect(result.preserved_historical_references.filter((i) => i.path === file)).toEqual([]);
  });

  test("rewrites live path references in an active epic", () => {
    expect(read(root, ".constitution/tasks/epics/EPIC-D-toc.yaml")).toContain("serves product/capabilities.yaml#CAP-002.");
  });

  test("renames the Stage 1 interview report and keeps its contents", () => {
    expect(existsSync(`${root}/.constitution/reports/2026-09-01-interview-prd.md`)).toBe(false);
    expect(read(root, ".constitution/reports/2026-09-01-interview-product.md")).toBe(Buffer.from(before[".constitution/reports/2026-09-01-interview-prd.md"], "base64").toString("utf8"));
    expect(read(root, ".constitution/product/jobs.yaml")).toContain("ref: reports/2026-09-01-interview-product.md");
    expect(read(root, ".constitution/product/out-of-scope/remote-sources.md")).toContain("ruling: reports/2026-09-01-interview-product.md");
  });

  test("preserves historical evidence, research, spikes, and other interview reports byte-for-byte", () => {
    const after = snapshot(root);
    const historical = Object.keys(before).filter((k) => /^\.constitution\/(evidence|spikes|research)\//.test(k) || /interview-(techspec|tasks)/.test(k) || k.startsWith(".constitution/architecture/") && !k.endsWith("changelog.yaml") || k.startsWith(".constitution/tech-spec/") && !k.endsWith("changelog.yaml"));
    expect(historical.length).toBeGreaterThan(8);
    for (const k of historical) expect(after[k]).toBe(before[k]);
    expect(after[".constitution/evidence/FIX-C001/manifest.yaml"]).toBe(before[".constitution/evidence/FIX-C001/manifest.yaml"]);
    expect(after[".constitution/tasks/completed/EPIC-A-tooling.yaml"]).toBe(before[".constitution/tasks/completed/EPIC-A-tooling.yaml"]);
  });

  test("never edits files outside .constitution", () => {
    const after = snapshot(root);
    for (const k of Object.keys(before).filter((x) => !x.startsWith(".constitution/"))) expect(after[k]).toBe(before[k]);
    expect(read(root, "AGENTS.md")).toContain(".constitution/prd/capabilities.yaml");
  });

  test("a validate run on the migrated constitution has no errors", () => {
    expect(validate(root).filter((f) => f.severity === "error")).toEqual([]);
  });

  test("the migrated tree is no longer a legacy layout", () => {
    expect(() => migrateLayout(root)).toThrow(LayoutMigrationError);
    expect(validate(root).some((f) => f.id === "STR-008")).toBe(false);
  });

  test("the result separates machine rewrites, renames, operational text, preserved history, and external references", () => {
    expect(result.dry_run).toBe(false);
    expect(result.renamed_files.map((i) => i.after)).toEqual([".constitution/product", ".constitution/reports/2026-09-01-interview-product.md"]);
    const fields = result.rewritten_machine_references.map((i) => i.field);
    expect(fields).toEqual(expect.arrayContaining(["schema_version", "upstream.prd", "record", "blocks", "applied_by", "stage", "directory", "ref", "ruling"]));
    expect(result.rewritten_operational_text.map((i) => i.path)).toEqual([".constitution/tasks/epics/EPIC-D-toc.yaml"]);
    const classes = new Set(result.preserved_historical_references.map((i) => i.class));
    expect(classes).toEqual(new Set(["evidence", "interview-report", "completed-epic"]));
    expect(result.external_references.map((i) => i.path)).toEqual(["AGENTS.md", "AGENTS.md"]);
    expect(result.external_references[0]).toMatchObject({ line: 5 });
    expect(result.warnings).toEqual([]);
  });
});

describe("migrate-layout on the markdown-only fixture", () => {
  test("renames the tree and the interview report, then migrate converts it", () => {
    const root = copyOf("legacy-prd-markdown");
    const result = migrateLayout(root);
    expect(existsSync(`${root}/.constitution/prd`)).toBe(false);
    expect(existsSync(`${root}/.constitution/product/vision.md`)).toBe(true);
    expect(existsSync(`${root}/.constitution/reports/2026-08-29-interview-product.md`)).toBe(true);
    expect(result.renamed_files.map((i) => i.after)).toContain(".constitution/reports/2026-08-29-interview-product.md");
    expect(result.rewritten_machine_references).toEqual([]);
    expect(result.post_move_validation).toEqual([]);
    expect(existsSync(`${root}/.constitution/constitution.yaml`)).toBe(false);
    const r = migrate(root, { date: "2026-09-10" });
    expect(r.written.length).toBeGreaterThan(0);
    expect(existsSync(`${root}/.constitution/constitution.yaml`)).toBe(true);
    expect(existsSync(`${root}/.constitution/product/capabilities.yaml`)).toBe(true);
    expect(existsSync(`${root}/.constitution/prd`)).toBe(false);
  });
});

describe("STR-009 on reconciliation reports", () => {
  const report = (entry: string) => `date: "2026-09-02"\ncommit: "0000000"\nepics: [B]\nrouted:\n  - { ${entry} item: CAP-001 wording, from: B }\nproposed_decisions: []\ncandidate_terms: []\n`;

  for (const [label, entry, pointer] of [
    ["stage: prd", "stage: prd,", "/routed/0/stage"],
    ["directory: prd", "stage: architecture, directory: prd,", "/routed/0/directory"],
  ] as const) {
    test(`rejects ${label} in a numbered reconciliation report under schema version 2`, () => {
      const root = copyOf("valid");
      const file = ".constitution/reports/2026-09-02-reconciliation-2.yaml";
      writeFileSync(join(root, file), report(entry));
      const findings = validate(root).filter((f) => f.id === "STR-009");
      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({ severity: "error", file, pointer, message: expect.stringContaining(label) });
    });
  }

  test("does not fire on a schema version 1 layout, which stops at STR-008", () => {
    const root = copyOf("legacy-prd");
    renameSync(`${root}/.constitution/prd`, `${root}/.constitution/product`);
    expect(validate(root).some((f) => f.id === "STR-009")).toBe(false);
  });
});

test("a reconciliation URL leaves the adjacent stage field available for migration", () => {
  const root = copyOf("legacy-prd");
  const file = ".constitution/reports/2026-09-02-reconciliation.yaml";
  const item = "https://example.org/.constitution/prd/vision.md?copy=2025-interview-prd.md,stage:prd";
  const plain = "https://example.org/.constitution/prd/vision.md";
  const src = read(root, file).replace(/  - \{.*\}/, [
    `  - {item: "${item}",stage: prd, from: B}`,
    `  - {item: '${item}',stage: prd, from: B}`,
    `  - {item: ${plain},stage: prd, from: B}`,
  ].join("\n"));
  writeFileSync(join(root, file), src);

  migrateLayout(root);

  const migrated = read(root, file);
  expect(migrated).toBe(src.replaceAll(",stage: prd", ",stage: product"));
  expect(Bun.YAML.parse(migrated)).toMatchObject({ routed: [item, item, plain].map((url) => ({ item: url, stage: "product", from: "B" })) });
  expect(validate(root).filter((f) => f.severity === "error")).toEqual([]);
});

describe("refusals", () => {
  const productRepo = () => { const d = copyOf("legacy-prd"); migrateLayout(d); return d; };
  const cases: [string, () => string, RegExp][] = [
    ["product/ already exists", productRepo, /already exists/],
    ["neither layout exists", () => { const d = copyOf("legacy-prd"); rmSync(`${d}/.constitution/prd`, { recursive: true }); return d; }, /does not exist/],
    ["there is no .constitution", () => { const d = mkdtempSync(join(SCRATCH, "migrate-layout-")); dirs.push(d); return d; }, /does not exist/],
    ["both layouts exist", () => { const d = copyOf("legacy-prd"); mkdirSync(`${d}/.constitution/product`); return d; }, /both .*exist/],
  ];
  for (const [label, make, message] of cases) {
    test(`refuses when ${label}, exits 2, and changes nothing`, () => {
      const root = make();
      const before = snapshot(root);
      expect(() => migrateLayout(root)).toThrow(message);
      const r = run(["migrate-layout"], root);
      expect(r.exitCode).toBe(2);
      expect(r.stderr.toString()).toMatch(message);
      expect(snapshot(root)).toEqual(before);
    });
  }

  test("refuses when an interview report rename would overwrite an existing one", () => {
    const root = copyOf("legacy-prd");
    writeFileSync(`${root}/.constitution/reports/2026-09-01-interview-product.md`, "# Interview: Product\n");
    const before = snapshot(root);
    expect(() => migrateLayout(root)).toThrow(/overwrite/);
    expect(snapshot(root)).toEqual(before);
  });
});

describe("an interrupted run", () => {
  /** The tree after every content edit and report rename has landed but the final directory rename has not. */
  const interrupted = (fixture: string): string => {
    const root = copyOf(fixture);
    migrateLayout(root);
    renameSync(`${root}/.constitution/product`, `${root}/.constitution/prd`);
    return root;
  };

  for (const fixture of ["legacy-prd", "legacy-prd-markdown"]) {
    test(`${fixture}: a second run finishes the migration and the result equals an uninterrupted run`, () => {
      const root = interrupted(fixture);
      expect(validate(root).some((f) => f.id === "STR-008")).toBe(true);
      const again = migrateLayout(root);
      expect(again.warnings).toEqual([]);
      expect(existsSync(`${root}/.constitution/prd`)).toBe(false);
      const clean = copyOf(fixture);
      migrateLayout(clean);
      expect(snapshot(root)).toEqual(snapshot(clean));
    });
  }

  test("the second run leaves schema_version 2 and the renamed report alone and reports nothing left to rewrite", () => {
    const root = interrupted("legacy-prd");
    const again = migrateLayout(root);
    expect(again.rewritten_machine_references).toEqual([]);
    expect(again.rewritten_operational_text).toEqual([]);
    expect(again.renamed_files.map((r) => r.after)).toEqual([".constitution/product"]);
    expect(read(root, ".constitution/constitution.yaml")).toMatch(/^schema_version: 2$/m);
    expect(existsSync(`${root}/.constitution/reports/2026-09-01-interview-product.md`)).toBe(true);
    expect(validate(root).filter((f) => f.severity === "error")).toEqual([]);
  });
});

describe("--dry-run and --json", () => {
  test("--dry-run changes nothing and reports what a real run does", () => {
    const root = copyOf("legacy-prd");
    const before = snapshot(root);
    const dry = run(["migrate-layout", "--dry-run", "--json"], root);
    expect(dry.exitCode).toBe(0);
    expect(snapshot(root)).toEqual(before);
    const plan = JSON.parse(dry.stdout.toString());
    expect(plan.dry_run).toBe(true);
    const real = run(["migrate-layout", "--json"], root);
    expect(real.exitCode).toBe(0);
    const done = JSON.parse(real.stdout.toString());
    expect(done.dry_run).toBe(false);
    expect({ ...done, dry_run: true }).toEqual(plan);
    expect(existsSync(`${root}/.constitution/prd`)).toBe(false);
  });

  test("--dry-run without --json prints a readable summary and mentions no commit", () => {
    const root = copyOf("legacy-prd");
    const r = run(["migrate-layout", "--dry-run"], root);
    const out = r.stdout.toString();
    expect(r.exitCode).toBe(0);
    expect(out).toContain("dry run");
    for (const heading of ["renamed (", "rewritten machine references (", "rewritten operational text (", "preserved historical references", "external references requiring owner review"]) expect(out).toContain(heading);
    expect(existsSync(`${root}/.constitution/prd`)).toBe(true);
  });

  test("--json prints the five layout arrays and post-move validation findings", () => {
    const root = copyOf("legacy-prd");
    const r = run(["migrate-layout", "--json"], root);
    const summary = JSON.parse(r.stdout.toString());
    for (const key of ["rewritten_machine_references", "renamed_files", "rewritten_operational_text", "preserved_historical_references", "external_references"]) {
      expect(Array.isArray(summary[key])).toBe(true);
      expect(summary[key].length).toBeGreaterThan(0);
      for (const item of summary[key]) expect(typeof item.path).toBe("string");
    }
    expect(summary.rewritten_machine_references[0]).toMatchObject({ line: expect.any(Number), field: expect.any(String), before: expect.any(String), after: expect.any(String) });
    expect(summary.external_references[0]).toMatchObject({ path: "AGENTS.md", line: 5 });
    expect(Array.isArray(summary.post_move_validation)).toBe(true);
    expect(r.stderr.toString()).toBe("");
  });

  test("--dry-run validates the would-be migrated tree, reports its findings separately, and touches nothing", () => {
    const root = copyOf("legacy-prd");
    const spike = ".constitution/spikes/SPK-FIX-B001.md";
    writeFileSync(join(root, spike), read(root, spike) + "\nThe fix should take 3 days.\n");
    const before = snapshot(root);
    const dry = run(["migrate-layout", "--dry-run", "--json"], root);
    expect(dry.exitCode).toBe(0);
    expect(snapshot(root)).toEqual(before);
    const plan = JSON.parse(dry.stdout.toString());
    expect(plan.post_move_validation).toContainEqual(expect.objectContaining({ id: "TSK-010", severity: "error" }));
    const human = run(["migrate-layout", "--dry-run"], root);
    expect(human.exitCode).toBe(0);
    expect(human.stdout.toString()).toContain("post-move validate findings");
    expect(human.stdout.toString()).toContain("TSK-010");
    expect(snapshot(root)).toEqual(before);
  });

  test("--dry-run works when TMPDIR resolves through a symlink and removes the scratch copy", () => {
    const root = copyOf("legacy-prd");
    const spike = ".constitution/spikes/SPK-FIX-B001.md";
    writeFileSync(join(root, spike), read(root, spike) + "\nThe fix should take 3 days.\n");
    const before = snapshot(root);
    const base = mkdtempSync(join(SCRATCH, "migrate-layout-tmpdir-"));
    dirs.push(base);
    const real = join(base, "realtmp");
    const link = join(base, "linktmp");
    mkdirSync(real);
    symlinkSync(real, link);
    const dry = run(["migrate-layout", "--dry-run", "--json"], root, { TMPDIR: link });
    expect(dry.exitCode).toBe(0);
    const plan = JSON.parse(dry.stdout.toString());
    expect(plan.post_move_validation).toContainEqual(expect.objectContaining({ id: "TSK-010", severity: "error" }));
    expect(snapshot(root)).toEqual(before);
    expect(readdirSync(real)).toEqual([]);
  });

  test("--dry-run with .constitution as a symlink migrates only a scratch copy", () => {
    const base = mkdtempSync(join(SCRATCH, "migrate-layout-symlink-"));
    dirs.push(base);
    const root = join(base, "repo");
    const store = join(base, "constitution-store");
    cpSync(`${FIX}/legacy-prd`, root, { recursive: true });
    renameSync(join(root, ".constitution"), store);
    symlinkSync("../constitution-store", join(root, ".constitution"));
    const repoBefore = snapshot(root);
    const storeBefore = snapshot(store);
    const dry = run(["migrate-layout", "--dry-run"], root);
    expect(dry.exitCode).toBe(0);
    expect(dry.stdout.toString()).toContain("dry run");
    expect(dry.stdout.toString()).toContain("post-move validate findings");
    expect(snapshot(root)).toEqual(repoBefore);
    expect(snapshot(store)).toEqual(storeBefore);
    expect(existsSync(join(store, "prd"))).toBe(true);
    expect(existsSync(join(store, "product"))).toBe(false);
  });

  test("--dry-run refuses a nested symlink inside .constitution and writes nothing", () => {
    const root = copyOf("legacy-prd");
    const base = mkdtempSync(join(SCRATCH, "migrate-layout-outside-"));
    dirs.push(base);
    const outside = join(base, "outside");
    mkdirSync(outside);
    writeFileSync(join(outside, "secret.yaml"), "stage: prd\n");
    symlinkSync(outside, join(root, ".constitution/extra"));
    const repoBefore = snapshot(root);
    const outsideBefore = snapshot(outside);
    const dry = run(["migrate-layout", "--dry-run"], root);
    expect(dry.exitCode).toBe(2);
    expect(dry.stderr.toString()).toMatch(/symlink/);
    expect(snapshot(root)).toEqual(repoBefore);
    expect(snapshot(outside)).toEqual(outsideBefore);
  });

  test("never creates a commit", () => {
    const root = copyOf("legacy-prd");
    Bun.spawnSync(["git", "init", "-q", root]);
    run(["migrate-layout"], root);
    const log = Bun.spawnSync(["git", "-C", root, "log", "--oneline"], { stdout: "pipe", stderr: "pipe" });
    expect(log.stdout.toString()).toBe("");
  });
});

describe("external references", () => {
  test("a git repository reports tracked files only", () => {
    const root = copyOf("legacy-prd");
    Bun.spawnSync(["git", "init", "-q", root]);
    writeFileSync(`${root}/untracked.md`, "see .constitution/prd/vision.md\n");
    Bun.spawnSync(["git", "-C", root, "add", "AGENTS.md", "docs", "package.json"]);
    const r = migrateLayout(root, { dryRun: true });
    expect(r.external_references.every((i) => i.path === "AGENTS.md")).toBe(true);
    expect(r.external_references.length).toBeGreaterThan(0);
  });

  test("outside git the walk finds untracked files and skips node_modules", () => {
    const root = copyOf("legacy-prd");
    mkdirSync(`${root}/node_modules/dep`, { recursive: true });
    writeFileSync(`${root}/node_modules/dep/index.js`, "// .constitution/prd/x\n");
    writeFileSync(`${root}/notes.md`, "see .constitution/prd/vision.md\n");
    const paths = new Set(migrateLayout(root, { dryRun: true }).external_references.map((i) => i.path));
    expect(paths).toEqual(new Set(["AGENTS.md", "notes.md"]));
  });
});

describe("rewriteText classes", () => {
  const sink = (): { machine: LayoutItem[]; operational: LayoutItem[] } => ({ machine: [], operational: [] });
  const stems = ["capabilities", "vision"];
  const rw = (text: string, rel: string) => { const out = sink(); const policy = classify(rel).policy; return { text: rewriteText(text, rel, policy, stems, out), out }; };

  test("block-style changelog upstream keys are rewritten, other keys and prose are not", () => {
    const src = "entries:\n  - version: v0.1.0\n    upstream:\n      prd: v0.1.0\n      architecture: v0.0.2\n    changed: [Renamed the prd vocabulary]\n";
    const { text, out } = rw(src, "tasks/changelog.yaml");
    expect(text).toBe(src.replace("      prd: v0.1.0", "      product: v0.1.0"));
    expect(out.machine).toHaveLength(1);
  });

  test("a recorded ruling in the open-decision register keeps its text", () => {
    const src = [
      "decisions:",
      "  - id: OD-01",
      "    question: Does prd/vision.md still hold?",
      "    blocks:",
      "      - prd/capabilities.yaml#CAP-001",
      "    ruling:",
      "      summary: Settled against prd/vision.md at the time",
      "      ref: reports/2026-01-01-interview-prd.md",
      "  - id: OD-02",
      "    ruling: { summary: See .constitution/prd/vision.md, ref: SPK-1 }",
      "",
    ].join("\n");
    const { text } = rw(src, "reports/open-decisions.yaml");
    const lines = text.split("\n");
    expect(lines[2]).toBe("    question: Does product/vision.md still hold?");
    expect(lines[4]).toBe("      - product/capabilities.yaml#CAP-001");
    expect(lines.slice(5, 8)).toEqual(src.split("\n").slice(5, 8));
    expect(lines[9]).toBe(src.split("\n")[9]);
  });

  test("a ruling written as a block scalar keeps its body, whatever the header or list form", () => {
    for (const header of ["|", ">", "|-", ">+", "|2", ">-  # recorded", "|+1"]) {
      const src = [
        "decisions:",
        "  - id: OD-01",
        `    ruling: ${header}`,
        "      Settled against .constitution/prd/vision.md and prd/capabilities.yaml.",
        "",
        "      Second paragraph names prd/jobs.yaml.",
        "    blocks:",
        "      - prd/capabilities.yaml#CAP-001",
        "  - ruling: ${header}",
        "      Listed form names .constitution/prd/vision.md.",
        "    blocks:",
        "      - prd/jobs.yaml#JOB-001",
        "    closure: ruling",
        "",
      ].join("\n").replaceAll("\${header}", header);
      const lines = src.split("\n");
      const out = rw(src, "reports/open-decisions.yaml").text.split("\n");
      expect(out.slice(2, 6), header).toEqual(lines.slice(2, 6));
      expect(out[7], header).toBe("      - product/capabilities.yaml#CAP-001");
      expect(out[9], header).toBe(lines[9]);
      expect(out[11], header).toBe("      - product/jobs.yaml#JOB-001");
    }
  });

  describe("a skipped key keeps its whole YAML value", () => {
    const OD = "reports/open-decisions.yaml";
    const eol = ["\n", "\r\n"];
    const bodies: Record<string, string[]> = {
      "block scalar": ["|", "  Settled against .constitution/prd/vision.md.", "", "  Also prd/jobs.yaml."],
      "tagged block scalar": ["!!str |", "  Settled against prd/vision.md."],
      "anchored block scalar": ["&a >", "  Settled against prd/vision.md."],
      "multi-line plain scalar": ["Settled against", "  prd/vision.md and", "  prd/jobs.yaml"],
      "multi-line double-quoted scalar": ['"Settled against', '  prd/vision.md and', '  prd/jobs.yaml"'],
      "comment inside the body": ["|", "  Settled against prd/vision.md.", "  # prd/jobs.yaml", "  more"],
    };
    const itemForm = (body: string[], nl: string, ind: string) =>
      ["decisions:", "  - id: OD-01", `    question: prd/vision.md?`, `    ruling: ${body[0]}`, ...body.slice(1).map((l) => (l ? ind + l : l)),
        "    blocks:", "      - prd/capabilities.yaml#CAP-001", "  - id: OD-02", "    question: prd/jobs.yaml?", ""].join(nl);

    for (const [name, body] of Object.entries(bodies)) for (const nl of eol) {
      test(`${name}, ${nl === "\n" ? "LF" : "CRLF"}: body untouched, live siblings and next item rewritten`, () => {
        const src = itemForm(body, nl, "    ");
        const { text } = rw(src, OD);
        const want = src.replace("question: prd/vision.md?", "question: product/vision.md?")
          .replace("      - prd/capabilities.yaml#CAP-001", "      - product/capabilities.yaml#CAP-001")
          .replace("question: prd/jobs.yaml?", "question: product/jobs.yaml?");
        expect(text).toBe(want);
      });
    }

    for (const nl of eol) {
      test(`${nl === "\n" ? "LF" : "CRLF"}: an empty value followed by a block sequence at the key column`, () => {
        const src = ["decisions:", "  - id: OD-01", "    ruling:", "    - prd/vision.md", "    - prd/jobs.yaml", "    blocks:", "      - prd/capabilities.yaml#CAP-001", ""].join(nl);
        const { text } = rw(src, OD);
        expect(text).toBe(src.replace("      - prd/capabilities.yaml#CAP-001", "      - product/capabilities.yaml#CAP-001"));
      });

      test(`${nl === "\n" ? "LF" : "CRLF"}: a top-level skipped key with a same-indent sequence ends at the next top-level key`, () => {
        const src = ["ruling:", "- prd/vision.md", "- prd/jobs.yaml", "question: prd/vision.md?", ""].join(nl);
        const { text } = rw(src, OD);
        expect(text).toBe(src.replace("question: prd/vision.md?", "question: product/vision.md?"));
      });

      test(`${nl === "\n" ? "LF" : "CRLF"}: a skipped key at the end of the file`, () => {
        for (const tail of ["", nl]) {
          const src = ["decisions:", "  - id: OD-01", "    ruling: |", "      prd/vision.md"].join(nl) + tail;
          expect(rw(src, OD).text).toBe(src);
        }
      });
    }

    test("a same-indent sequence does not belong to a ruling that has an inline value", () => {
      const src = "decisions:\n  - id: OD-01\n    ruling: done\n    blocks:\n    - prd/capabilities.yaml#CAP-001\n";
      expect(rw(src, OD).text).toBe(src.replace("- prd/capabilities", "- product/capabilities"));
    });

    test("a block scalar under a key that is not skipped is still rewritten", () => {
      const src = "decisions:\n  - id: OD-01\n    question: |\n      Does prd/vision.md hold?\n    ruling: |\n      prd/vision.md\n";
      expect(rw(src, OD).text).toBe(src.replace("Does prd/vision.md", "Does product/vision.md"));
    });
  });

  test("prose rewrites only exact path references, not the word prd", () => {
    const src = "The prd stage and the PRD vocabulary stay.\nRead `.constitution/prd/vision.md` and prd/capabilities.yaml#CAP-001 first.\nSee src/prd/render.ts, prd/unknown.md, and prd/architecture notes.\nThe tree prd/ moved.\n";
    const { text, out } = rw(src, "architecture/strategy.md");
    expect(text).toBe("The prd stage and the PRD vocabulary stay.\nRead `.constitution/product/vision.md` and product/capabilities.yaml#CAP-001 first.\nSee src/prd/render.ts, prd/unknown.md, and prd/architecture notes.\nThe tree product/ moved.\n");
    expect(out.operational).toHaveLength(3);
  });

  test("markdown front matter is YAML, the body is prose", () => {
    const src = "---\nruling: reports/2026-01-01-interview-prd.md\nstage: prd\n---\nBody mentions stage: prd and the interview-prd name.\n";
    const { text } = rw(src, "product/out-of-scope/x.md");
    expect(text).toBe("---\nruling: reports/2026-01-01-interview-product.md\nstage: product\n---\nBody mentions stage: prd and the interview-prd name.\n");
  });

  test("Markdown links in YAML scalars retain relative targets and rename interview reports", () => {
    const src = 'description: "[vision](../prd/vision.md) [local](prd/vision.md) [report](../reports/2025-interview-prd.md?copy=2025-interview-prd.md)"\n';
    const expected = src.replace("../prd/vision.md", "../product/vision.md").replace("../reports/2025-interview-prd.md?", "../reports/2025-interview-product.md?");
    expect(rw(src, "architecture/boundaries.yaml").text).toBe(expected);
  });

  test("YAML protects multiline links before machine fields and prose are rewritten", () => {
    const src = [
      "description: |",
      '    [url](https://example.org/test(name)/.constitution/prd/vision.md "See prd/vision.md")',
      '    [url](https://example.org/docs ".constitution/prd/vision.md")',
      "    [How to read prd/vision.md](",
      '      ../prd/vision.md?lookup=(v)#2025-interview-prd.md "See prd/vision.md")',
      '    [2025-interview-prd.md]: <../reports/2025-interview-prd.md?copy=prd/vision.md> "2025-interview-prd.md"',
      "record: prd/capabilities.yaml#CAP-001",
      "",
    ].join("\r\n");
    const { text, out } = rw(src, "architecture/boundaries.yaml");
    expect(text).toBe(src.replace("../prd/vision.md?", "../product/vision.md?")
      .replace("../reports/2025-interview-prd.md?", "../reports/2025-interview-product.md?")
      .replace("record: prd/", "record: product/"));
    expect(out.machine).toEqual([
      { path: ".constitution/architecture/boundaries.yaml", line: 7, field: "record", before: "prd/capabilities.yaml#CAP-001", after: "product/capabilities.yaml#CAP-001" },
    ]);
    expect(out.operational.map(({ line }) => line)).toEqual([5, 6]);
  });

  test("links in Markdown front matter retain protected text and allow adjacent machine fields", () => {
    const src = [
      "---",
      'metadata: { description: "[record: prd/vision.md](https://example.org/docs \'prd/vision.md\')", record: prd/vision.md }',
      "---",
      '[\uE000prd/vision.md](../prd/vision.md "prd/vision.md")',
    ].join("\n");
    const { text, out } = rw(src, "architecture/strategy.md");
    expect(text).toBe(src.replace("record: prd/vision.md }", "record: product/vision.md }")
      .replace("(../prd/vision.md", "(../product/vision.md"));
    expect(out.machine.map(({ field }) => field)).toEqual(["record"]);
  });

  test("Markdown shortcut links retain their labels and YAML arrays retain their machine paths", () => {
    const src = [
      "---",
      "blocks: [prd/vision.md]",
      "---",
      "See [prd/vision.md] and a separate [prd/capabilities.yaml].",
      "",
      "[prd/vision.md]: ../prd/vision.md",
    ].join("\n");
    const { text, out } = rw(src, "architecture/strategy.md");
    expect(text).toBe(src.replace("blocks: [prd/", "blocks: [product/")
      .replace("[prd/capabilities.yaml]", "[product/capabilities.yaml]")
      .replace(": ../prd/", ": ../product/"));
    expect(out.machine.map(({ field }) => field)).toEqual(["blocks"]);
  });

  test("YAML block scalar shortcut links retain their labels without masking sibling machine fields", () => {
    const src = [
      "- responsibility: &text |2-",
      "    [prd/vision.md]",
      "",
      '    [prd/vision.md]: ../prd/vision.md?copy=prd/vision.md#prd/vision.md "prd/vision.md"',
      "",
      "    stage: prd",
      "  stage: prd",
      "  blocks: [prd/vision.md]",
      "",
    ].join("\n");
    const { text, out } = rw(src, "architecture/boundaries.yaml");
    expect(text).toBe(src.replace("../prd/vision.md?", "../product/vision.md?")
      .replace("\n  stage: prd", "\n  stage: product").replace("blocks: [prd/", "blocks: [product/"));
    const data = Bun.YAML.parse(text);
    expect(data).toMatchObject([{ stage: "product", blocks: ["product/vision.md"] }]);
    if (!Array.isArray(data) || typeof data[0]?.responsibility !== "string") throw new Error("Missing prose scalar");
    expect(Bun.markdown.html(data[0].responsibility)).toContain(
      '<a href="../product/vision.md?copy=prd/vision.md#prd/vision.md" title="prd/vision.md">prd/vision.md</a>',
    );
    expect(out.machine.map(({ field }) => field)).toEqual(["stage", "blocks"]);
  });

  test("links in rulings and historical YAML retain their original destinations and titles", () => {
    const link = '[details](../prd/vision.md ".constitution/prd/vision.md")';
    const decision = ["ruling: |", `  ${link}`, "question: |", `  ${link}`].join("\n");
    expect(rw(decision, "reports/open-decisions.yaml").text).toBe(decision.replace(
      `question: |\n  ${link}`, `question: |\n  ${link.replace("../prd/", "../product/")}`,
    ));
    const completed = ["closeout:", "  description: |", `    ${link}`, "  record: prd/vision.md"].join("\n");
    expect(rw(completed, "tasks/completed/EPIC-A.yaml").text).toBe(completed.replace("  record: prd/", "  record: product/"));
  });

  test("evidence, spikes, research, interview reports, and changelog prose are never touched", () => {
    const src = "stage: prd\nrecord: prd/capabilities.yaml\nsee .constitution/prd/vision.md and 2026-01-01-interview-prd.md\n";
    for (const rel of ["evidence/X/manifest.yaml", "spikes/SPK-1.md", "research/r.md", "reports/2026-01-01-interview-prd.md", "reports/2026-01-01-interview-techspec.md", "reports/2026-02-01-audit-x.md"]) {
      expect(rw(src, rel).text).toBe(src);
    }
    const log = "entries:\n  - version: v0.1.0\n    changed: [Dropped prd/vision.md, stage: prd]\n";
    expect(rw(log, "product/changelog.yaml").text).toBe(log);
  });

  test("completed epics get enums and record paths only", () => {
    const src = "closeout:\n  routed_upstream:\n    - { stage: prd, item: see prd/vision.md }\n  settled:\n    - record: prd/capabilities.yaml#CAP-001\n  follow_ups: [prd/vision.md]\nmilestones:\n  - files: [.constitution/prd/vision.md]\n";
    const { text } = rw(src, "tasks/completed/EPIC-A.yaml");
    expect(text).toBe("closeout:\n  routed_upstream:\n    - { stage: product, item: see prd/vision.md }\n  settled:\n    - record: product/capabilities.yaml#CAP-001\n  follow_ups: [prd/vision.md]\nmilestones:\n  - files: [.constitution/prd/vision.md]\n");
  });

  test("constitution.yaml only moves schema_version 1 to 2, keeping a trailing comment", () => {
    expect(rw("schema_version: 1 # pre-release\nacronym: AB\n", "constitution.yaml").text).toBe("schema_version: 2 # pre-release\nacronym: AB\n");
    expect(rw("schema_version: 3\n", "constitution.yaml").text).toBe("schema_version: 3\n");
  });
});

test("live Markdown destinations resolve from their document and retain anchors and titles", () => {
  const root = copyOf("legacy-prd");
  const arch = ".constitution/architecture/strategy.md";
  const model = ".constitution/tech-spec/data-models/notes.md";
  const history = ".constitution/research/history.md";
  const links = '[vision](../prd/vision.md#appendix) [local](prd/vision.md) [external](https://example.org/.constitution/prd/vision.md) [other](../../prd/vision.md) [archive](https://example.org/2025-interview-prd.md)';
  mkdirSync(join(root, ".constitution/research"), { recursive: true });
  mkdirSync(join(root, ".constitution/tech-spec/data-models"), { recursive: true });
  writeFileSync(join(root, arch), links);
  writeFileSync(join(root, model), '[model](../../prd/domain-model.md "Model")\n[ref]: <../../prd/vision.md?view=full#start>\n');
  writeFileSync(join(root, history), links);
  const preview = migrateLayout(root, { dryRun: true });
  expect(read(root, arch)).toBe(links);
  expect(preview.rewritten_operational_text.filter((x) => x.path === arch || x.path === model).map((x) => x.after)).toEqual([
    "../product/vision.md#appendix", "../../product/domain-model.md", "../../product/vision.md?view=full#start",
  ]);
  expect(migrateLayout(root).rewritten_operational_text).toEqual(preview.rewritten_operational_text);
  expect(read(root, arch)).toBe(links.replace("../prd/", "../product/"));
  expect(read(root, model)).toBe('[model](../../product/domain-model.md "Model")\n[ref]: <../../product/vision.md?view=full#start>\n');
  expect(read(root, history)).toBe(links);
  expect(existsSync(join(root, ".constitution/product/domain-model.md"))).toBe(true);
});

test("multiline links protect destinations, queries, titles, and external URLs", () => {
  const root = copyOf("legacy-prd");
  const file = ".constitution/architecture/strategy.md";
  const src = [
    '[vision](\n../prd/vision.md?file=2025-interview-prd.md#prd/vision.md "See prd/vision.md")',
    '[ref]:\n  <../prd/vision.md?file=2025-interview-prd.md> "See prd/vision.md"',
    '[root](/.constitution/prd/vision.md)',
    '[interview](../reports/2025-interview-prd.md?file=2025-interview-prd.md)',
    '[external](https://example.org/.constitution/prd/test(name)/.constitution/prd/vision.md)',
    '[local](prd/vision.md)',
    '[unresolved](../prd/unknown.md',
  ].join("\n");
  const expected = src.replaceAll("../prd/vision.md?", "../product/vision.md?")
    .replace("/.constitution/prd/vision.md)", "/.constitution/product/vision.md)")
    .replace("../reports/2025-interview-prd.md?", "../reports/2025-interview-product.md?");
  writeFileSync(join(root, file), src);
  const preview = migrateLayout(root, { dryRun: true });
  expect(read(root, file)).toBe(src);
  const applied = migrateLayout(root);
  expect(read(root, file)).toBe(expected);
  expect(applied.rewritten_operational_text).toEqual(preview.rewritten_operational_text);
  expect(applied.warnings.filter((warning) => warning.includes(`${file}:`))).toEqual([`Review possible live legacy reference at ${file}:9`]);
});

test("linked images rewrite their own destinations even within external links", () => {
  const rel = "architecture/strategy.md";
  const src = [
    '[![prd/vision.md](../prd/diagram.svg?copy=prd/vision.md#prd/vision.md "prd/vision.md")](../prd/vision.md "prd/vision.md")',
    '[![diagram](\n  ../prd/diagram.svg)](https://example.org/.constitution/prd/vision.md "prd/vision.md")',
    '[[prd/vision.md]](../prd/vision.md "![example](../prd/diagram.svg)")',
  ].join("\n");
  const out = { machine: [], operational: [] };
  const migrated = rewriteText(src, rel, classify(rel).policy, ["vision"], out);
  expect(migrated).toBe(src.replace("(../prd/diagram.svg?", "(../product/diagram.svg?")
    .replace("\n  ../prd/diagram.svg)", "\n  ../product/diagram.svg)")
    .replaceAll('](../prd/vision.md "', '](../product/vision.md "'));
  const html = Bun.markdown.html(migrated);
  expect(html).toContain('<a href="../product/vision.md" title="prd/vision.md"><img src="../product/diagram.svg?copy=prd/vision.md#prd/vision.md"');
  expect(html).toContain('<a href="https://example.org/.constitution/prd/vision.md" title="prd/vision.md"><img src="../product/diagram.svg"');
  expect(html).toContain('title="![example](../prd/diagram.svg)">[prd/vision.md]</a>');
});

test("encoded links warn only when they resolve to a moved path and need review", () => {
  const root = copyOf("legacy-prd");
  const file = ".constitution/architecture/strategy.md";
  const src = [
    '[encoded](\n  ../%70rd/vision.md?copy=prd/vision.md "prd/vision.md")',
    '[external](https://example.org/.constitution/%70rd/vision.md)',
    '[external](//example.org/.constitution/%70rd/vision.md)',
    '[different directory](../../%70rd/vision.md)',
    '[encoded filename](../prd/vision%20notes.md)',
    '[encoded report](../reports/2025-interview-%70rd.md)',
  ].join("\n");
  writeFileSync(join(root, file), src);
  const preview = migrateLayout(root, { dryRun: true });
  expect(read(root, file)).toBe(src);
  const applied = migrateLayout(root);
  expect(read(root, file)).toBe(src.replace("../prd/vision%20notes.md", "../product/vision%20notes.md"));
  expect(applied.warnings).toEqual(preview.warnings);
  expect(applied.warnings.filter((warning) => warning.includes(`${file}:`))).toEqual([
    `Review encoded live legacy destination "../%70rd/vision.md?copy=prd/vision.md" at ${file}:2. The migrated target is .constitution/product/vision.md relative to the repository root.`,
    `Review encoded live legacy destination "../reports/2025-interview-%70rd.md" at ${file}:7. The migrated target is .constitution/reports/2025-interview-product.md relative to the repository root.`,
  ]);
});
