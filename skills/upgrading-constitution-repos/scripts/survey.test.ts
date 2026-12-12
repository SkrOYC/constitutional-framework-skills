// survey.ts is read-only; these tests cover its Stage 1 layout section against the constitution-tooling fixtures.
import { afterAll, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const FIX = resolve(import.meta.dir, "../../constitution-tooling/assets/fixtures");
const SURVEY = resolve(import.meta.dir, "survey.ts");
const SCRATCH = join(homedir(), ".cache", "constitutional-framework-skills");
mkdirSync(SCRATCH, { recursive: true });
const dirs: string[] = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

const git = (root: string, ...a: string[]) => Bun.spawnSync(["git", "-c", "user.email=t@example.com", "-c", "user.name=t", ...a], { cwd: root, stdout: "pipe", stderr: "pipe" });

function repo(fixture: string): string {
  const d = mkdtempSync(join(SCRATCH, "survey-"));
  dirs.push(d);
  cpSync(join(FIX, fixture), d, { recursive: true });
  git(d, "init", "-q", "-b", "main");
  git(d, "add", "-A");
  git(d, "commit", "-qm", "init");
  return d;
}

const survey = (root: string): any => JSON.parse(Bun.spawnSync(["bun", SURVEY, "--root", root, "--json"], { stdout: "pipe", stderr: "pipe" }).stdout.toString());

describe("survey layout section", () => {
  test("structured legacy repo: legacy layout, schema 1, reference classes from the dry run", () => {
    const root = repo("legacy-prd");
    const s = survey(root);
    expect(s.layout.stage1).toBe("legacy");
    expect(s.layout.format).toBe("structured");
    expect(s.layout.schema_version).toBe(1);
    expect(s.layout.legacy_references.machine_by_class["upstream.prd keys"]).toBeGreaterThan(0);
    expect(s.layout.legacy_references.machine_by_class["stage/directory values"]).toBeGreaterThan(0);
    expect(s.layout.interview_reports.legacy.length).toBe(1);
    expect(s.layout.prd_references_outside_constitution.files).toContain("AGENTS.md");
    expect(s.validate.errors).toBe(0);
  });

  test("markdown-only legacy repo is detected without a constitution.yaml", () => {
    const s = survey(repo("legacy-prd-markdown"));
    expect(s.layout.stage1).toBe("legacy");
    expect(s.layout.format).toBe("markdown-only");
    expect(s.layout.schema_version).toBeNull();
  });

  test("current repo: product layout, schema 2, nothing to migrate", () => {
    const s = survey(repo("valid"));
    expect(s.layout.stage1).toBe("product");
    expect(s.layout.schema_version).toBe(2);
    expect(s.layout.legacy_references).toBeNull();
    expect(s.layout.fast_lane_after_watermark.settles_referencing_prd).toEqual([]);
  });

  test("a fast-lane commit settling prd/ is reported as pending", () => {
    const root = repo("legacy-prd");
    git(root, "commit", "--allow-empty", "-qm", "Settle a capability\n\nConstitution-Lane: fast\nSettles: prd/capabilities.yaml#CAP-001\nEvidence: AGENTS.md");
    const s = survey(root);
    expect(s.layout.fast_lane_after_watermark.settles_referencing_prd.length).toBe(1);
  });
});
