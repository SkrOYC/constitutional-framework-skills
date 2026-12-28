// survey.ts is read-only; these tests cover its Stage 1 layout section against the constitution-tooling fixtures.
import { afterAll, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

const FIX = resolve(import.meta.dir, "../assets/fixtures");
const SURVEY = resolve(import.meta.dir, "survey.ts");
const CLI = resolve(import.meta.dir, "cli.ts");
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
  writeFileSync(join(d, ".git/gh"), '#!/bin/sh\nprintf "%s\\n" "$TEST_PRS"\n', { mode: 0o755 });
  return d;
}

function survey(root: string, env: Record<string, string> = {}) {
  const result = Bun.spawnSync(["bun", SURVEY, "--root", root, "--json"], {
    env: { ...process.env, PATH: `${root}/.git:${process.env.PATH}`, TEST_PRS: "[]", ...env },
  });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
  return JSON.parse(result.stdout.toString());
}

test("a relocated survey uses its own CLI and one repository for all harness plans and layout checks", () => {
  const root = repo("legacy-prd");
  const install = mkdtempSync(join(SCRATCH, "relocated tooling-"));
  dirs.push(install);
  const scripts = join(install, "scripts");
  mkdirSync(scripts);
  for (const name of ["survey.ts", "cli.ts", "lib"]) {
    cpSync(join(import.meta.dir, name), join(scripts, name), { recursive: true });
  }
  cpSync(join(import.meta.dir, "../assets/schemas"), join(install, "assets/schemas"), { recursive: true });
  const hosts = ["claude", "codex", "opencode", "grok", "grok-bot", "agents", "agy-cloud", "devin", "gemini-app"];
  for (const host of hosts) {
    const folder = join(root, `.${host}`, "plans");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${host}.md`), "# Upgrade\n");
  }
  const result = Bun.spawnSync(["bun", join(scripts, "survey.ts"), "--root", basename(root), "--json"], {
    cwd: dirname(root),
    env: { ...process.env, PATH: `${root}/.git:${process.env.PATH}`, TEST_PRS: "[]" },
  });
  expect(result.exitCode).toBe(0);
  const report = JSON.parse(result.stdout.toString());
  expect(report.root).toBe(root);
  expect(report.gates.plan_files.sort()).toEqual(hosts.map((host) => `${host}.md`).sort());
  expect(report.validate.content_checks).toBe("ran on the post-move tree");
  expect(report.layout.validate_findings[0]).toContain(join(scripts, "cli.ts"));
  expect(report.layout.migrate_layout_dry_run_failed).toBe(false);
  expect(readdirSync(join(root, ".constitution"))).toContain("prd");
});

test("the survey rejects a second repository argument", () => {
  const root = repo("valid");
  const result = Bun.spawnSync(["bun", SURVEY, "--root", root, "--root", "elsewhere"]);
  expect(result.exitCode).toBe(2);
  expect(result.stderr.toString()).toContain("--root");
});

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
    expect(s.validate.content_checks).toBe("ran on the post-move tree");
    expect(s.validate.post_move_findings).toEqual(expect.any(Array));
    expect(s.validate.errors).toBe(0);
  });

  test("markdown-only legacy repo is detected without a constitution.yaml", () => {
    const s = survey(repo("legacy-prd-markdown"));
    expect(s.layout.stage1).toBe("legacy");
    expect(s.layout.format).toBe("markdown-only");
    expect(s.layout.schema_version).toBeNull();
    expect(s.validate.content_checks).toBe("skipped: STR-008 legacy layout, markdown-only constitution");
    expect(s.validate.post_move_findings).toBeNull();
    expect(s.validate.errors).toBe(0);
  });

  test("raw YAML contracts and data models survive both Markdown migration steps", () => {
    const root = repo("legacy-prd-markdown");
    const techSpec = join(root, ".constitution/tech-spec");
    mkdirSync(join(techSpec, "contracts"));
    mkdirSync(join(techSpec, "data-models/tables"), { recursive: true });
    writeFileSync(join(techSpec, "contracts/openapi.yaml"), "openapi: 3.1.0\n");
    writeFileSync(join(techSpec, "data-models/tables/orders.yml"), "type: object\n");
    git(root, "add", "-A");
    git(root, "commit", "-qm", "Document raw contracts and schemas");

    for (const command of ["migrate-layout", "migrate"]) {
      const report = survey(root);
      expect(report.layout.format).toBe("markdown-only");
      expect(report.gates.unknown_checks).toEqual([]);
      expect(verdict(root)).toContain("clear to plan");
      expect(Bun.spawnSync(["bun", CLI, command, "--root", root]).exitCode).toBe(0);
      git(root, "add", "-A");
      git(root, "commit", "-qm", command);
    }
    expect(readFileSync(join(techSpec, "contracts/openapi.meta.yaml"), "utf8")).toContain("artifact: openapi.yaml");
    expect(readFileSync(join(techSpec, "data-models/tables/orders.meta.yaml"), "utf8")).toContain("artifact: orders.yml");
  }, 15000);

  test("the Markdown survey and migration prefer origin's default branch over a local main", () => {
    const root = repo("markdown");
    expect(git(root, "update-ref", "refs/remotes/origin/master", "HEAD").exitCode).toBe(0);
    expect(git(root, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/master").exitCode).toBe(0);
    expect(survey(root).gates.default_branch).toBe("master");
    expect(verdict(root)).toContain("BLOCKED");
    expect(git(root, "switch", "-c", "master").exitCode).toBe(0);
    expect(verdict(root)).toContain("clear to plan");
    expect(Bun.spawnSync(["bun", CLI, "migrate", "--root", root]).exitCode).toBe(0);
    expect(readFileSync(join(root, ".constitution/constitution.yaml"), "utf8")).toContain("default_branch: master");
  }, 15000);

  test("the Markdown survey falls back to a local master when no remote is configured", () => {
    const root = repo("legacy-prd-markdown");
    expect(git(root, "branch", "-m", "master").exitCode).toBe(0);
    expect(survey(root).gates.default_branch).toBe("master");
    expect(verdict(root)).toContain("clear to plan");
  });

  test.each([
    ["tech-spec/contracts/http/openapi.meta.yaml", "artifact: openapi.yaml\n"],
    ["tech-spec/data-models/orders.meta.yaml", ""],
    ["tech-spec/contracts/broken.meta.yaml", "artifact: [\n"],
    ["tech-spec/stack.yaml", "bill_of_materials: []\n"],
  ] as const)("a Markdown layout with a structured record at %s requires a manifest", (path, contents) => {
    const root = repo("legacy-prd-markdown");
    const file = join(root, ".constitution", path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, contents);
    git(root, "add", "-A");
    git(root, "commit", "-qm", "Add a partial structured record");
    expect(survey(root).layout.format).toBe("unknown");
    const output = verdict(root);
    expect(output).toContain("Unknown gate: missing constitution.yaml");
    expect(output).toContain("BLOCKED");
  });

  test("after a layout-only move a Markdown constitution can proceed to conversion", () => {
    const root = repo("legacy-prd-markdown");
    expect(Bun.spawnSync(["bun", CLI, "migrate-layout", "--root", root]).exitCode).toBe(0);
    git(root, "add", "-A");
    git(root, "commit", "-qm", "Move the Markdown layout");
    const report = survey(root);
    expect(report.layout.stage1).toBe("product");
    expect(report.layout.format).toBe("markdown-only");
    expect(report.validate.content_checks).toContain("skipped");
    expect(report.validate.errors).toBe(0);
    expect(verdict(root)).toContain("clear to plan");
    expect(verdict(root, '[{"number":1,"headRefName":"feature","title":"Work"}]')).toContain("BLOCKED");
  });

  test("a missing constitution.yaml cannot turn partial structured records into a Markdown conversion", () => {
    const root = repo("valid");
    rmSync(join(root, ".constitution/constitution.yaml"));
    git(root, "commit", "-qam", "Remove the manifest");
    expect(survey(root).validate.errors).toBeGreaterThan(0);
    expect(verdict(root)).toContain("BLOCKED");
    renameSync(join(root, ".constitution/product"), join(root, ".constitution/prd"));
    git(root, "add", "-A");
    git(root, "commit", "-qm", "Restore the legacy directory");
    expect(verdict(root)).toContain("BLOCKED");
  });

  test("current repo: product layout, schema 2, nothing to migrate", () => {
    const s = survey(repo("valid"));
    expect(s.layout.stage1).toBe("product");
    expect(s.layout.schema_version).toBe(2);
    expect(s.layout.legacy_references).toBeNull();
    expect(s.layout.fast_lane_after_watermark.settles_referencing_prd).toEqual([]);
    expect(s.validate.content_checks).toBe("ran");
    expect(s.validate.post_move_findings).toBeNull();
    expect(s.derive).toEqual({ status: "ran", drift: 0, report_only: 0 });
  });

  test("a structured legacy repo blocks planning on content errors only the post-move tree shows", () => {
    const root = heldRepo();
    const spike = join(root, ".constitution/spikes/SPK-FIX-B001.md");
    writeFileSync(spike, readFileSync(spike, "utf8") + "\nThe fix should take 3 days.\n");
    git(root, "commit", "-qam", "Add an estimate");
    const s = survey(root);
    expect(s.validate.content_checks).toBe("ran on the post-move tree");
    expect(s.validate.errors).toBeGreaterThan(0);
    expect(s.validate.post_move_findings).toContainEqual(expect.objectContaining({ id: "TSK-010", severity: "error" }));
    expect(s.validate.counts["error TSK-010"]).toBeGreaterThan(0);
    const output = verdict(root);
    expect(output).toContain("BLOCKED");
    expect(output).toContain("pre-existing");
    expect(output).toContain("## Post-move validation findings");
    expect(output).toContain("ERROR TSK-010");
  });

  test("a structured legacy repo whose migrate-layout dry run refused blocks planning", () => {
    const root = heldRepo();
    writeFileSync(join(root, ".constitution/reports/2026-09-01-interview-product.md"), "# Interview: Product\n");
    git(root, "add", ".constitution/reports/2026-09-01-interview-product.md");
    git(root, "commit", "-qm", "Add conflicting interview report");
    const s = survey(root);
    expect(s.layout.migrate_layout_dry_run_failed).toBe(true);
    expect(s.validate.content_checks).toBe("skipped: migrate-layout --dry-run failed");
    expect(s.validate.post_move_findings).toBeNull();
    const output = verdict(root);
    expect(output).toContain("BLOCKED. migrate-layout --dry-run refused, so content checks could not run; resolve it and re-survey.");
    expect(output).toContain("- validate content checks: skipped: migrate-layout --dry-run failed");
    expect(output).not.toContain("not run (skipped:");
  });

  test("a structured legacy repo surveys as clear to plan when TMPDIR resolves through a symlink", () => {
    const root = heldRepo();
    const base = mkdtempSync(join(SCRATCH, "survey-tmpdir-"));
    dirs.push(base);
    const real = join(base, "realtmp");
    const link = join(base, "linktmp");
    mkdirSync(real);
    symlinkSync(real, link);
    const s = survey(root, { TMPDIR: link });
    expect(s.layout.migrate_layout_dry_run_failed).toBe(false);
    expect(s.validate.content_checks).toBe("ran on the post-move tree");
    expect(readdirSync(real)).toEqual([]);
    expect(verdict(root, "[]", { TMPDIR: link })).toContain("clear to plan");
  });

  test("a fast-lane commit settling prd/ is reported as pending", () => {
    const root = repo("legacy-prd");
    git(root, "commit", "--allow-empty", "-qm", "Settle a capability\n\nConstitution-Lane: fast\nSettles: prd/capabilities.yaml#CAP-001\nEvidence: AGENTS.md");
    const s = survey(root);
    expect(s.layout.fast_lane_after_watermark.settles_referencing_prd.length).toBe(1);
    expect(verdict(root)).toContain("BLOCKED");
  });

  test("an unknown fast-lane watermark cannot clear a layout move", () => {
    const root = repo("legacy-prd");
    const file = join(root, ".constitution/tasks/changelog.yaml");
    const missing = "1234567890abcdef1234567890abcdef12345678";
    writeFileSync(file, readFileSync(file, "utf8").replace("by: reconcile", `by: reconcile\n    fast_lane_through: "${missing}"`));
    git(root, "commit", "-qam", "Reference missing reconciliation history");
    expect(survey(root).layout.fast_lane_after_watermark.watermark_valid).toBe(false);
    expect(verdict(root)).toContain("Unknown gate: fast-lane watermark");
    expect(verdict(root)).toContain("BLOCKED");
  });
});

describe("survey derive check", () => {
  test("a project through Stage 2 skips derive even with an empty tech-spec directory", () => {
    const root = repo("valid");
    for (const stage of ["tech-spec", "tasks"]) rmSync(join(root, ".constitution", stage), { recursive: true });
    mkdirSync(join(root, ".constitution/tech-spec"));
    git(root, "commit", "-qam", "Keep only product and architecture records");
    const report = survey(root);
    expect(report.derive).toEqual({ status: "skipped", drift: null, report_only: null });
    expect(report.gates.unknown_checks).toEqual([]);
    expect(verdict(root)).toContain("clear to plan");
  });

  test("exit 1 with verified drift counts report-only findings separately and permits planning", () => {
    const root = repo("valid");
    const file = join(root, ".constitution/tech-spec/guidelines.md");
    const guidelines = readFileSync(file, "utf8")
      .replace("path: src/core,", "path: src/core, exists: false,")
      .replace("layout:", "  - { name: other, label: pending, command: bun run lint, exists: false, owner: FIX-C002 }\nlayout:");
    writeFileSync(file, guidelines);
    git(root, "commit", "-qam", "Record stale layout and command flags");
    expect(Bun.spawnSync(["bun", CLI, "derive", "--root", root, "--json"]).exitCode).toBe(1);
    const report = survey(root);
    expect(report.derive).toEqual({ status: "ran", drift: 1, report_only: 1 });
    expect(report.gates.unknown_checks).toEqual([]);
    expect(verdict(root)).toContain("clear to plan");
  });

  const clean = JSON.stringify({ findings: [], written: [], version: null, drift: false });
  test.each([
    [2, clean],
    [1, clean],
    [0, "invalid"],
    [0, "{}"],
    [0, clean.replace("[]", "[null]")],
  ] as const)("exit %i with failed or malformed derive output %s blocks planning", (code, output) => {
    const root = repo("valid");
    writeFileSync(join(root, ".git/bun"), `#!/bin/sh
if [ "$3" = "derive" ]; then
  printf '%s\\n' "$DERIVE_OUTPUT"
  exit "$DERIVE_EXIT"
fi
exec "${process.execPath}" "$@"
`, { mode: 0o755 });
    const env = { DERIVE_OUTPUT: output, DERIVE_EXIT: String(code) };
    const report = survey(root, env);
    expect(report.validate.errors).toBe(0);
    expect(report.derive).toEqual({ status: "failed", drift: null, report_only: null });
    expect(report.gates.unknown_checks).toContain("derive failed or returned invalid data");
    const markdown = verdict(root, "[]", env);
    expect(markdown).toContain("BLOCKED");
    expect(markdown).toContain("Unknown gate: derive");
    expect(markdown).not.toContain("0 drift finding(s)");
  });
});

function heldRepo(): string {
  const root = repo("legacy-prd");
  const file = join(root, ".constitution/tasks/epics/EPIC-C-checking.yaml");
  writeFileSync(file, readFileSync(file, "utf8").replace("status: planned", "status: blocked"));
  git(root, "commit", "-qam", "Wait for a prerequisite");
  return root;
}

function verdict(root: string, prs = "[]", env: Record<string, string> = {}): string {
  const result = Bun.spawnSync(["bun", SURVEY, "--root", root], {
    env: { ...process.env, PATH: `${root}/.git:${process.env.PATH}`, TEST_PRS: prs, ...env },
  });
  expect(result.exitCode).toBe(0);
  return result.stdout.toString();
}

test("a hold survives migration without blocking an idle roadmap", () => {
  const root = heldRepo();
  const { gates } = survey(root);
  expect(gates.blocked_tickets).toEqual(["FIX-C001"]);
  expect(gates.tickets_in_progress).toEqual([]);
  expect(verdict(root)).toContain("clear to plan");
  expect(Bun.spawnSync(["bun", CLI, "migrate-layout", "--root", root]).exitCode).toBe(0);
  git(root, "add", "-A");
  git(root, "commit", "-qm", "Move layout");
  expect(survey(root).gates.blocked_tickets).toEqual(["FIX-C001"]);
  expect(verdict(root)).toContain("clear to plan");
});

test("a hold does not mask an open PR or an in-progress sibling", () => {
  const root = heldRepo();
  expect(verdict(root, '[{"number":1,"headRefName":"feature","title":"Work"}]')).toContain("BLOCKED");
  const file = join(root, ".constitution/tasks/epics/EPIC-C-checking.yaml");
  writeFileSync(file, readFileSync(file, "utf8").replace("status: planned", "status: in_progress"));
  git(root, "commit", "-qam", "Start sibling");
  expect(survey(root).gates.tickets_in_progress).toEqual(["FIX-C002 (in_progress)"]);
  expect(verdict(root)).toContain("BLOCKED");
});

test("extra worktrees block while dirty or unmerged", () => {
  const root = heldRepo();
  const tree = root + " extra";
  dirs.push(tree);
  expect(git(root, "worktree", "add", "-b", "lane", tree).exitCode).toBe(0);
  expect(verdict(root)).toContain("clear to plan");
  writeFileSync(join(tree, "change.md"), "New work\n");
  expect(verdict(root)).toContain("BLOCKED");
  git(tree, "add", "change.md");
  git(tree, "commit", "-qm", "Unmerged work");
  expect(verdict(root)).toContain("BLOCKED");
  git(root, "merge", "--ff-only", "lane");
  expect(verdict(root)).toContain("clear to plan");
});

test("untracked files remain visible when Git configuration hides them", () => {
  const root = heldRepo();
  git(root, "config", "status.showUntrackedFiles", "no");
  writeFileSync(join(root, "untracked"), "work");
  expect(verdict(root)).toContain("BLOCKED");
  rmSync(join(root, "untracked"));
  const tree = root + " linked";
  dirs.push(tree);
  expect(git(root, "worktree", "add", "-b", "linked", tree).exitCode).toBe(0);
  writeFileSync(join(tree, "untracked"), "work");
  expect(verdict(root)).toContain("BLOCKED");
  rmSync(join(tree, "untracked"));
  expect(verdict(root)).toContain("clear to plan");
});

test("failed gate probes produce an unknown and block planning", () => {
  const root = heldRepo();
  const realGit = Bun.which("git");
  expect(realGit).toBeTruthy();
  const wrapper = join(root, ".git/git");
  for (const [pattern, expected] of [
    ["status", "current worktree status"],
    ["worktree list", "worktree discovery"],
    ["log --reverse", "fast-lane history"],
  ] as const) {
    writeFileSync(wrapper, `#!/bin/sh\ncase "$*" in *"${pattern}"*) exit 1;; esac\nexec "${realGit}" "$@"\n`, { mode: 0o755 });
    const output = verdict(root);
    expect(output).toContain("BLOCKED");
    expect(output).toContain(expected);
  }
  rmSync(wrapper);
  writeFileSync(join(root, ".git/gh"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  expect(verdict(root)).toContain("Unknown gate: open pull requests");
  expect(verdict(root)).toContain("BLOCKED");
  writeFileSync(join(root, ".git/gh"), "#!/bin/sh\nprintf invalid\n", { mode: 0o755 });
  expect(verdict(root)).toContain("Unknown gate: open pull requests");
});

test("JSON exposes unknown checks when GitHub is unavailable", () => {
  const root = heldRepo();
  writeFileSync(join(root, ".git/gh"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  const result = Bun.spawnSync(["bun", SURVEY, "--root", root, "--json"], {
    env: { ...process.env, PATH: `${root}/.git:${process.env.PATH}` }, stdout: "pipe", stderr: "pipe",
  });
  expect(result.exitCode).toBe(0);
  const report = JSON.parse(result.stdout.toString());
  expect(report.gates.gh_available).toBe(false);
  expect(report.gates.unknown_checks).toContain("open pull requests (gh unavailable, failed, or returned invalid data)");
});
