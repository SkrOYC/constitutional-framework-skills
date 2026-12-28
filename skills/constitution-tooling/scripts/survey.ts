#!/usr/bin/env bun
// Read-only survey of one repository's constitution before (and after) the
// upgrade to the product/ layout, code-owned artifacts, live verification, and
// estimate hygiene.
// Usage: bun survey.ts --root <repo> [--json]
// Never writes anything: it runs `validate --json` and `derive --json`, reads
// git and gh state, and hashes files. On a legacy prd/ layout it also runs
// `migrate-layout --dry-run --json`, which edits nothing and validates a
// scratch copy of the would-be migrated tree so content errors surface before
// planning.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import type { DeriveResult } from "./lib/derive.ts";
import { migrationDefaultBranch } from "./lib/migrate.ts";
import { detectStage1Layout, detectStages } from "./lib/model.ts";
import { fastLaneCommits } from "./lib/reconcile.ts";

const CLI = join(import.meta.dir, "cli.ts");
const artifactDirectories = ["contracts", "data-models"].map((dir) => join("tech-spec", dir));
const yamlExtension = /\.ya?ml$/i;
const sidecarExtension = /\.meta\.ya?ml$/i;

type Finding = { id: string; severity?: string; file?: string; pointer?: string; message: string };

const args = process.argv.slice(2);
const rootIndex = args.indexOf("--root");
const rootArg = args[rootIndex + 1];
if (rootIndex < 0 || !rootArg || rootArg.startsWith("--") ||
    args.some((arg, index) => index !== rootIndex && index !== rootIndex + 1 && arg !== "--json")) {
  console.error("usage: bun survey.ts --root <repo> [--json]");
  process.exit(2);
}
const root = resolve(rootArg);
const asJson = args.includes("--json");
const C = join(root, ".constitution");
if (!existsSync(C)) {
  console.error(`no .constitution/ under ${root}`);
  process.exit(2);
}

function run(cmd: string[], cwd = root): { code: number; out: string } {
  try {
    const p = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
    return { code: p.exitCode ?? 1, out: p.stdout.toString() };
  } catch {
    return { code: 1, out: "" };
  }
}

function parseJson<T>(text: string, fallback: T): T {
  try {
    return text.trim() ? (JSON.parse(text) as T) : fallback;
  } catch {
    return fallback;
  }
}

function sha(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function yaml(path: string): any {
  return Bun.YAML.parse(readFileSync(path, "utf8"));
}

function frontMatter(path: string): any {
  const m = readFileSync(path, "utf8").match(/^---\n([\s\S]*?)\n---/);
  return m ? Bun.YAML.parse(m[1]) : {};
}

// Markdown migrations preserve raw YAML artifacts and create their sidecars.
function isStructuredYaml(path: string): boolean {
  if (!yamlExtension.test(path)) return false;
  return sidecarExtension.test(path) || !artifactDirectories.some((dir) => path.startsWith(dir + sep));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isReadOnlyDeriveResult(value: unknown): value is DeriveResult {
  return isRecord(value) && typeof value.drift === "boolean" && value.version === null
    && Array.isArray(value.written) && value.written.length === 0
    && Array.isArray(value.findings) && value.findings.every((item: unknown) =>
      isRecord(item) && (item.id === "DRV-001" || item.id === "DRV-002" || item.id === "DRV-003")
      && typeof item.file === "string" && typeof item.pointer === "string"
      && typeof item.message === "string" && item.applied === false);
}

// Tooling must be new enough to know the checks this upgrade relies on.
const cliSource = readFileSync(CLI, "utf8");
const toolingOk = cliSource.includes("derive") && cliSource.includes("check-plan");

// Gates: the upgrade runs only between waves, on a clean default branch.
const structured = existsSync(join(C, "constitution.yaml"));
const constitution = structured ? yaml(join(C, "constitution.yaml")) : {};
const defaultBranch: string = (structured ? constitution.default_branch : migrationDefaultBranch(root)) ?? "main";
const schemaVersion: number | null = typeof constitution.schema_version === "number" ? constitution.schema_version : null;

const stage1Layout = detectStage1Layout(C);
const layoutCurrent = stage1Layout === "product" || stage1Layout === "none";
// A missing manifest alone can also mean that a structured project lost a file.
const markdownOnly = !structured && (stage1Layout === "legacy" || stage1Layout === "product")
  && existsSync(join(C, stage1Layout === "legacy" ? "prd" : "product", "vision.md"))
  && !readdirSync(C, { recursive: true, encoding: "utf8" }).some(isStructuredYaml);
const branchProbe = run(["git", "branch", "--show-current"]);
const branch = branchProbe.out.trim();
const status = run(["git", "--no-optional-locks", "status", "--porcelain", "--untracked-files=all"]);
const dirty = status.out.split("\n").filter(Boolean);
const currentTreeProbe = run(["git", "rev-parse", "--show-toplevel"]);
const currentTree = currentTreeProbe.out.trimEnd();
const treesProbe = run(["git", "worktree", "list", "--porcelain", "-z"]);
const unknownGates: string[] = [];
if (!structured && !markdownOnly) unknownGates.push("missing constitution.yaml (cannot confirm a Markdown-only constitution)");
if (branchProbe.code !== 0) unknownGates.push("current branch (git branch failed)");
if (status.code !== 0) unknownGates.push("current worktree status (git status failed)");
if (currentTreeProbe.code !== 0 || !currentTree) unknownGates.push("current worktree path (git rev-parse failed)");
if (treesProbe.code !== 0) unknownGates.push("worktree discovery (git worktree list failed)");
const worktreeList: string[] = [];
const busyWorktrees: string[] = [];
for (const record of treesProbe.out.split("\0\0")) {
  const [first = "", ...fields] = record.split("\0");
  if (!first.startsWith("worktree ")) continue;
  const path = first.slice("worktree ".length);
  if (!path || path === currentTree || fields.includes("bare")) continue;
  worktreeList.push(path);
  const head = fields.find((field) => field.startsWith("HEAD "))?.slice(5);
  if (!head || run(["git", "merge-base", "--is-ancestor", head, "HEAD"]).code !== 0) {
    busyWorktrees.push(`${path} (unmerged or unknown HEAD)`);
    continue;
  }
  const treeStatus = run(["git", "--no-optional-locks", "-C", path, "status", "--porcelain", "--untracked-files=all", "-z"]);
  if (treeStatus.code !== 0 || treeStatus.out) busyWorktrees.push(`${path} (dirty or unreadable)`);
}
const prs = run(["gh", "pr", "list", "--state", "open", "--json", "number,headRefName,title"]);
const parsedPrs: unknown = parseJson(prs.out, null);
const ghAvailable = prs.code === 0 && Array.isArray(parsedPrs) && parsedPrs.every((pr) => pr && typeof pr.number === "number" && typeof pr.headRefName === "string" && typeof pr.title === "string");
const openPrs: { number: number; headRefName: string; title: string }[] = ghAvailable ? parsedPrs : [];
if (!ghAvailable) unknownGates.push("open pull requests (gh unavailable, failed, or returned invalid data)");

const epicsDir = join(C, "tasks", "epics");
const activeEpics = existsSync(epicsDir) ? readdirSync(epicsDir).filter((f) => f.endsWith(".yaml")) : [];
const inProgress: string[] = [];
const holds: string[] = [];
const epicData: Record<string, any> = {};
for (const f of activeEpics) {
  let e: any;
  try {
    e = yaml(join(epicsDir, f));
  } catch {
    continue;
  }
  epicData[f] = e;
  for (const t of e.tickets ?? []) {
    if (t.status === "blocked") holds.push(t.id);
    else if (t.status && !["planned", "done", "deferred"].includes(t.status)) inProgress.push(`${t.id} (${t.status})`);
  }
}
const plansDirs = [".claude", ".codex", ".opencode", ".grok", ".grok-bot", ".agents", ".agy-cloud", ".devin", ".gemini-app"].map((h) => join(root, h, "plans"));
const plans = plansDirs.flatMap((dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")) : []));

// Layout migration facts. The dry run is read-only; it classifies every prd reference under .constitution/, lists
// the ones outside it, and validates the would-be migrated tree. On a structured legacy layout that post-move
// validation stands in for the content checks validate cannot run until the move happens.
type LayoutItem = { path: string; line?: number; field?: string; before?: string; after?: string; class?: string };
const dry = stage1Layout === "legacy" ? run(["bun", "run", CLI, "migrate-layout", "--root", root, "--dry-run", "--json"]) : null;
const dryRun: Record<string, any> | null = dry && dry.code === 0 ? parseJson<Record<string, any>>(dry.out, {}) : null;
const machineRefs: Record<string, number> = {};
for (const item of (dryRun?.rewritten_machine_references ?? []) as LayoutItem[]) {
  const field = item.field ?? "";
  const cls =
    field === "schema_version" ? "schema_version"
    : field === "upstream.prd" ? "upstream.prd keys"
    : field === "stage" || field === "directory" ? "stage/directory values"
    : field === "record" ? "settled record paths"
    : field === "blocks" ? "open-decision blocks"
    : item.path.startsWith(".constitution/tasks/epics/") ? "active-epic refs"
    : "other path references";
  machineRefs[cls] = (machineRefs[cls] ?? 0) + 1;
}
const layoutCounts = dryRun
  ? {
      machine_by_class: machineRefs,
      renamed_files: (dryRun.renamed_files ?? []).length,
      operational_text: (dryRun.rewritten_operational_text ?? []).length,
      preserved_historical: (dryRun.preserved_historical_references ?? []).length,
      external: (dryRun.external_references ?? []).length,
      warnings: (dryRun.warnings ?? []) as string[],
    }
  : null;

// Validator and derive findings.
// A legacy or ambiguous layout makes validate report one STR-008 finding and derive refuse. The layout phase owns that
// finding, so it is reported in the layout section rather than counted as a pre-existing validate error. Content
// checks do not run there: on a structured legacy tree the dry run's post-move validation supplies them, while a
// markdown-only constitution has nothing to validate until migrate converts it.
const v = layoutCurrent && markdownOnly ? null : run(["bun", "run", CLI, "validate", "--root", root, "--json"]);
const validation = v ? parseJson<Finding[] | null>(v.out, null) : [];
if (v && (v.code > 1 || !Array.isArray(validation))) unknownGates.push("validation failed or returned invalid data");
const allFindings = Array.isArray(validation) ? validation : [];
const layoutFindings = allFindings.filter((f) => f.id === "STR-008");
const currentFindings = allFindings.filter((f) => f.id !== "STR-008");
const postMoveFindings: Finding[] | null = structured && stage1Layout === "legacy" && Array.isArray(dryRun?.post_move_validation) ? (dryRun!.post_move_validation as Finding[]) : null;
const dryRunRefused = stage1Layout === "legacy" && (!dryRun || (structured && postMoveFindings === null));
const findings = postMoveFindings ?? currentFindings;
const contentChecks =
  layoutCurrent && markdownOnly ? "skipped: markdown-only constitution"
  : layoutCurrent ? "ran"
  : stage1Layout === "ambiguous" ? "skipped: STR-008 ambiguous layout"
  : markdownOnly ? "skipped: STR-008 legacy layout, markdown-only constitution"
  : !structured ? "skipped: missing constitution.yaml"
  : postMoveFindings ? "ran on the post-move tree"
  : "skipped: migrate-layout --dry-run failed";

function surveyDerive() {
  if (!layoutCurrent || !structured || !detectStages(C)["tech-spec"]) {
    return { status: "skipped", drift: null, report_only: null } as const;
  }
  const { code, out } = run(["bun", "run", CLI, "derive", "--root", root, "--json"]);
  const result: unknown = parseJson(out, null);
  if (isReadOnlyDeriveResult(result)) {
    const reportOnly = result.findings.filter((item) => item.id === "DRV-003").length;
    const drift = result.findings.length - reportOnly;
    if (result.drift === (drift > 0) && code === (result.drift ? 1 : 0)) {
      return { status: "ran", drift, report_only: reportOnly } as const;
    }
  }
  unknownGates.push("derive failed or returned invalid data");
  return { status: "failed", drift: null, report_only: null } as const;
}

const derive = surveyDerive();
const byId = (id: string) => findings.filter((f) => f.id === id);
const counts: Record<string, number> = {};
for (const f of findings) if (f.severity !== "info") counts[`${f.severity} ${f.id}`] = (counts[`${f.severity} ${f.id}`] ?? 0) + 1;

// Exact .constitution/prd references outside .constitution/, from tracked files only.
const prdOutside = run(["git", "grep", "-n", "-E", "\\.constitution/prd([^A-Za-z0-9_-]|$)", "--", ".", ":!.constitution"]).out.split("\n").filter(Boolean);
const prdOutsideFiles = [...new Set(prdOutside.map((l) => l.split(":")[0]))];

// Interview report filenames.
const reportsDir = join(C, "reports");
const reportNames = existsSync(reportsDir) ? readdirSync(reportsDir) : [];
const interviewReports = {
  legacy: reportNames.filter((n) => /-interview-prd\.md$/.test(n)),
  current: reportNames.filter((n) => /-interview-product\.md$/.test(n)),
};

// Use the same trailer interpretation as reconciliation. Missing history cannot prove readiness.
const tasksLogPath = join(C, "tasks", "changelog.yaml");
let watermark: string | null = null;
let watermarkValid = true;
let historyKnown = true;
const pendingFastLane: { sha: string; subject: string; settles: string[] }[] = [];
const legacySettlement = /^(\.constitution\/)?prd\//;
try {
  if (existsSync(tasksLogPath)) {
    for (const entry of yaml(tasksLogPath)?.entries ?? []) {
      if (typeof entry?.fast_lane_through === "string") {
        watermark = entry.fast_lane_through;
        break;
      }
    }
  }
  for (const commit of fastLaneCommits(root, watermark).reverse()) {
    const settles = commit.settles.filter((path) => legacySettlement.test(path));
    if (settles.length) pendingFastLane.push({ sha: commit.sha.slice(0, 9), subject: commit.subject, settles });
  }
} catch {
  historyKnown = false;
  watermarkValid = !watermark || run(["git", "cat-file", "-e", `${watermark}^{commit}`]).code === 0;
  unknownGates.push(watermarkValid ? "fast-lane history (cannot read changelog or Git history)" : "fast-lane watermark (commit unavailable)");
}

// Legacy artifacts: find where the code already carries each one.
const tracked = run(["git", "ls-files"]).out.split("\n").filter((p) => p && !p.startsWith(".constitution/"));
const legacy = byId("TS-008").map((f) => {
  const sidecar = f.file!;
  const dir = sidecar.slice(0, sidecar.lastIndexOf("/"));
  const artifact = f.message.split(" is a legacy artifact")[0];
  const rel = `${dir}/${artifact}`;
  const abs = join(root, rel);
  const hash = existsSync(abs) ? sha(abs) : "";
  const sameName = tracked.filter((p) => basename(p) === artifact);
  const identical = sameName.filter((p) => existsSync(join(root, p)) && sha(join(root, p)) === hash);
  const inTechSpec = rel.replace(/^\.constitution\//, "");
  const refs = run(["git", "grep", "-l", "-F", inTechSpec, "--", ".", ":!.constitution"]).out.split("\n").filter(Boolean);
  const kind = identical.length ? "identical-copy-in-code" : sameName.length ? "same-name-differs" : refs.length ? "code-reads-tech-spec" : "only-in-tech-spec";
  return { sidecar, artifact: rel, kind, identical, sameName: sameName.filter((p) => !identical.includes(p)), referencedBy: refs };
});

// Patchable entries that name raw artifacts, per active epic.
const patchable = byId("TSK-017").map((f) => ({ file: f.file, message: f.message }));

// Estimates, recipes, pinned, surfaces.
const backfilled = byId("TSK-015").map((f) => f.file);
const guidelinesPath = join(C, "tech-spec", "guidelines.md");
const guidelines = existsSync(guidelinesPath) ? frontMatter(guidelinesPath) : {};
const recipes: string[] = (guidelines.live_verification ?? []).map((r: any) => r.name);
const sidecars: string[] = [];
for (const dir of artifactDirectories) {
  const base = join(C, dir);
  if (!existsSync(base)) continue;
  for (const f of readdirSync(base, { recursive: true, encoding: "utf8" })) if (f.endsWith(".meta.yaml")) sidecars.push(join(base, f));
}
const sidecarInfo = sidecars.flatMap((p) => {
  const path = p.slice(root.length + 1);
  let metadata: unknown;
  try {
    metadata = yaml(p);
  } catch {
    metadata = null;
  }
  if (!isRecord(metadata)) {
    unknownGates.push(`unreadable sidecar ${path}`);
    return [];
  }
  const surface = typeof metadata.surface === "string" ? metadata.surface : null;
  return [{ path, surface, pinned: !!metadata.pinned, artifact_path: metadata.artifact_path ?? null, certainty: metadata.certainty }];
});
const surfaceGlobs: string[] = constitution.surfaces ?? [];
const staleSurfaces = surfaceGlobs.filter((g) => g.startsWith(".constitution/tech-spec/"));

const report = {
  root,
  tooling_ok: toolingOk,
  layout: {
    stage1: stage1Layout,
    format: structured ? "structured" : markdownOnly ? "markdown-only" : "unknown",
    schema_version: schemaVersion,
    validate_findings: layoutFindings.map((f) => f.message),
    legacy_references: layoutCounts,
    migrate_layout_dry_run_failed: dry !== null && dryRun === null,
    prd_references_outside_constitution: { files: prdOutsideFiles, occurrences: prdOutside.length },
    interview_reports: interviewReports,
    fast_lane_after_watermark: { watermark, watermark_valid: watermarkValid, settles_referencing_prd: pendingFastLane },
    active_epics: activeEpics,
    tickets_in_progress: inProgress,
    blocked_tickets: holds,
    open_prs: openPrs.length,
    extra_worktrees: worktreeList.length,
  },
  gates: {
    default_branch: defaultBranch,
    on_default_branch: branch === defaultBranch,
    current_branch: branch,
    dirty_paths: dirty.length,
    extra_worktrees: worktreeList,
    busy_worktrees: busyWorktrees,
    open_prs: openPrs,
    gh_available: ghAvailable,
    unknown_checks: unknownGates,
    tickets_in_progress: inProgress,
    blocked_tickets: holds,
    plan_files: plans,
  },
  validate: {
    errors: findings.filter((f) => f.severity === "error").length,
    counts,
    content_checks: contentChecks,
    post_move_findings: postMoveFindings,
  },
  derive,
  legacy_artifacts: legacy,
  patchable_raw_entries: patchable,
  backfilled_estimates: backfilled,
  live_verification_recipes: recipes,
  sidecars: sidecarInfo,
  stale_surface_globs: staleSurfaces,
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

const g = report.gates;
const gateBlocked = unknownGates.length > 0 || !toolingOk || pendingFastLane.length > 0 || stage1Layout === "ambiguous" || !g.on_default_branch || g.dirty_paths > 0 || g.busy_worktrees.length > 0 || g.open_prs.length > 0 || g.tickets_in_progress.length > 0;
const verdict = gateBlocked
  ? "BLOCKED. Resolve the gates above first; do not upgrade while a wave or epic is in flight."
  : dryRunRefused
    ? "BLOCKED. migrate-layout --dry-run refused, so content checks could not run; resolve it and re-survey."
    : report.validate.errors > 0
      ? `BLOCKED. validate reports ${report.validate.errors} pre-existing error(s)${stage1Layout === "legacy" ? " on the post-move tree" : ""}; they predate the upgrade and are the owning stage's to fix.`
      : stage1Layout === "legacy" ? "clear to plan the upgrade, which starts with the layout phase (Stage 1 is still under prd/)." : "clear to plan the upgrade.";
const lines: string[] = [];
lines.push(`# Constitution upgrade survey: ${root}`, "");
lines.push("## Gates", "");
lines.push(`- Tooling has derive and check-plan: ${toolingOk ? "yes" : "NO"}`);
lines.push(`- On default branch \`${defaultBranch}\`: ${g.on_default_branch ? "yes" : `NO (on \`${g.current_branch}\`)`}`);
lines.push(`- Uncommitted paths: ${status.code === 0 ? g.dirty_paths : "unknown (git status failed)"}`);
for (const check of g.unknown_checks) lines.push(`- Unknown gate: ${check}`);
for (const tree of g.busy_worktrees) lines.push(`- Worktree blocking the upgrade: ${tree}`);
lines.push(`- Blocked tickets on hold: ${holds.length}${holds.length ? ` (${holds.join(", ")})` : ""}`);
lines.push(`- Extra git worktrees (inspect; one with unmerged work means an epic is in flight): ${g.extra_worktrees.length}${g.extra_worktrees.length ? `\n${g.extra_worktrees.map((w) => `  - ${w.replace(/\s+/g, " ")}`).join("\n")}` : ""}`);
lines.push(`- Open pull requests: ${g.gh_available ? g.open_prs.length : "unknown (gh failed)"}${g.open_prs.length ? ` (${g.open_prs.map((p) => `#${p.number} ${p.headRefName}`).join(", ")})` : ""}`);
lines.push(`- Tickets in progress: ${g.tickets_in_progress.length}${g.tickets_in_progress.length ? ` (${g.tickets_in_progress.slice(0, 10).join(", ")})` : ""}`);
lines.push(`- Plan files under the harness plans directory: ${g.plan_files.length}`);
if (report.validate.content_checks === "ran") lines.push(`- validate errors: ${report.validate.errors}`);
else if (report.validate.content_checks === "ran on the post-move tree") lines.push(`- validate content checks: not run on the legacy layout (STR-008); run on the post-move tree from migrate-layout --dry-run: ${report.validate.errors} error(s)`);
else if (stage1Layout === "ambiguous") lines.push("- validate content checks: not run (STR-008 ambiguous layout); resolve the layout by hand first");
else if (markdownOnly) lines.push("- Structured validation requires a Markdown conversion with `migrate` first.");
else lines.push(`- validate content checks: ${report.validate.content_checks}`);
lines.push("", `**Verdict:** ${verdict}`, "");
lines.push("## Stage 1 layout", "");
lines.push(`- Layout: ${stage1Layout}${stage1Layout === "legacy" ? " (pre-v0.1.0 prd/; the layout phase runs first)" : stage1Layout === "ambiguous" ? " (both prd/ and product/ exist; resolve by hand, migrate-layout refuses)" : stage1Layout === "none" ? " (no Stage 1 directory)" : ""}`);
lines.push(`- Format: ${report.layout.format}; schema_version: ${schemaVersion ?? "none"}`);
if (layoutCounts) {
  const classes = Object.entries(layoutCounts.machine_by_class).sort();
  lines.push(`- Machine-readable legacy references (dry run): ${classes.length ? classes.map(([k, n]) => `${k} ${n}`).join(", ") : "none"}`);
  lines.push(`- The dry run also reports: ${layoutCounts.renamed_files} renamed file(s), ${layoutCounts.operational_text} operational text rewrite(s), ${layoutCounts.preserved_historical} preserved historical reference(s), ${layoutCounts.external} external reference(s)`);
  for (const w of layoutCounts.warnings) lines.push(`  - warning: ${w}`);
} else if (report.layout.migrate_layout_dry_run_failed) lines.push("- migrate-layout --dry-run failed; run it by hand and read its error");
lines.push(`- Exact .constitution/prd references outside .constitution/: ${prdOutside.length} in ${prdOutsideFiles.length} file(s)${prdOutsideFiles.length ? ` (${prdOutsideFiles.slice(0, 10).join(", ")}${prdOutsideFiles.length > 10 ? ", ..." : ""})` : ""}`);
lines.push(`- Interview reports: ${interviewReports.legacy.length} named *-interview-prd.md, ${interviewReports.current.length} named *-interview-product.md`);
lines.push(`- Active epics: ${activeEpics.length}${activeEpics.length ? ` (${activeEpics.join(", ")})` : ""}; tickets in progress: ${inProgress.length}; open PRs: ${g.gh_available ? openPrs.length : "unknown"}; extra worktrees: ${worktreeList.length}`);
lines.push(`- Fast-lane commits after fast_lane_through${watermark ? ` (${watermark.slice(0, 9)})` : " (no watermark)"} whose Settles still name prd/: ${historyKnown ? pendingFastLane.length : "unknown"}${pendingFastLane.length ? `\n${pendingFastLane.map((c) => `  - ${c.sha} ${c.subject}: ${c.settles.join(", ")}`).join("\n")}` : ""}`);
lines.push("");
if (postMoveFindings) {
  const reported = postMoveFindings.filter((f) => f.severity !== "info");
  lines.push(`## Post-move validation findings (${reported.length})`, "");
  if (!reported.length) lines.push("None; validate reports nothing other than STR-008 and info on the migrated tree.");
  else for (const f of reported) lines.push(`- ${(f.severity ?? "error").toUpperCase()} ${f.id} ${f.file ?? ""}${f.pointer && f.pointer !== "/" ? `#${f.pointer}` : ""}: ${f.message}`);
  lines.push("");
}
lines.push("## Warnings the upgrade addresses", "");
for (const [k, n] of Object.entries(counts).sort()) lines.push(`- ${k}: ${n}`);
lines.push("", derive.status === "ran"
  ? `derive: ${derive.drift} drift finding(s), ${derive.report_only} report-only`
  : `derive: ${derive.status}`, "");
lines.push(`## Legacy artifacts in tech-spec (${legacy.length})`, "");
const kinds: Record<string, typeof legacy> = {};
for (const l of legacy) (kinds[l.kind] ??= []).push(l);
for (const [kind, items] of Object.entries(kinds)) {
  lines.push(`### ${kind} (${items.length})`, "");
  for (const l of items) {
    const where = l.identical.length ? ` -> ${l.identical.join(", ")}` : l.sameName.length ? ` ~ ${l.sameName.join(", ")}` : "";
    const refs = l.referencedBy.length ? ` (read by ${l.referencedBy.join(", ")})` : "";
    lines.push(`- \`${l.artifact}\`${where}${refs}`);
  }
  lines.push("");
}
lines.push(`## Patchable entries naming raw artifacts (${patchable.length})`, "");
const perEpic: Record<string, number> = {};
for (const p of patchable) perEpic[p.file ?? "?"] = (perEpic[p.file ?? "?"] ?? 0) + 1;
for (const [f, n] of Object.entries(perEpic)) lines.push(`- ${f}: ${n}`);
lines.push("", `## Back-filled estimates (${backfilled.length})`, "");
for (const b of backfilled) lines.push(`- ${b}`);
lines.push("", "## Live verification", "", recipes.length ? `Recipes declared: ${recipes.join(", ")}` : "No live_verification recipes declared in guidelines.md.", "");
lines.push("## Sidecars", "");
lines.push(`- Total: ${sidecarInfo.length}; pointing into code: ${sidecarInfo.filter((s) => s.artifact_path).length}; pinned: ${sidecarInfo.filter((s) => s.pinned).length}`);
const bySurface: Record<string, number> = {};
for (const s of sidecarInfo) bySurface[s.surface ?? "?"] = (bySurface[s.surface ?? "?"] ?? 0) + 1;
lines.push(`- By surface: ${Object.entries(bySurface).map(([k, n]) => `${k} ${n}`).join(", ")}`);
lines.push("", "## Surface globs still pointing into tech-spec", "", staleSurfaces.length ? staleSurfaces.map((s) => `- \`${s}\``).join("\n") : "None.");
console.log(lines.join("\n"));
