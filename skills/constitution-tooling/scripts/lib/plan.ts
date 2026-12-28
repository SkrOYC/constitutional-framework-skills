// Checks an epic plan file's front matter against epic-plan.schema.json and the constitution it plans against.
// The plan lives outside .constitution/; its milestone bodies are prose and stay unchecked.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { safeRelativeFilePath } from "./legacy-path.ts";
import { layoutFinding, loadModel, type EpicDoc, type Finding, type Model } from "./model.ts";
import { patchOwnership } from "./patches.ts";
import { planActive } from "./render.ts";
import type { SchemaSet } from "./schema.ts";
import { splitFrontMatter } from "./yaml.ts";

// The schema engine has no if/then, so the per-kind rules for `epic` and `epic_file` live here.
const EPIC_ID = /^EPIC-[A-Z]{1,2}$/;
const LANE_ID = /^(FAST-[a-z0-9]+(-[a-z0-9]+)*|ISSUE-[0-9]+)$/;

// A bundle holds a whole wave's plans in one file, which is convenient where a step-0 session can write only one: each plan
// starts at a marker line immediately followed by its own front matter, and runs to the next marker.
const BUNDLE_MARKER = /^<!--\s*plan:\s*(\S+)\s*-->[ \t]*$/;

type Err = (id: string, message: string, pointer?: string) => void;

export function checkPlan(root: string, planPath: string, schemas: SchemaSet): Finding[] {
  const out: Finding[] = [];
  const file = relative(root, planPath).startsWith("..") ? planPath : relative(root, planPath);
  const errFor = (prefix: string): Err => (id, message, pointer) => out.push({ id, severity: "error", file, message: `${prefix}${message}`, pointer });
  const err = errFor("");
  if (!existsSync(planPath)) { err("PLAN-000", "plan file does not exist"); return out; }
  const text = readFileSync(planPath, "utf8");
  const sections = bundleSections(text);
  if (!sections.length) { checkOnePlan(root, planPath, text, schemas, err); return out; }

  // Each plan is checked alone, its findings prefixed with the plan id; then the plans are checked against each other.
  const plans: { id: string; data: any }[] = [];
  for (const s of sections) {
    const data = checkOnePlan(root, planPath, s.text, schemas, errFor(`${s.id}: `), s.startsWithFrontMatter ? null : `the marker for ${s.id} is not immediately followed by a --- front matter block`);
    if (data) plans.push({ id: s.id, data });
  }
  bundleChecks(sections.map((s) => s.id), plans, err);
  return out;
}

function isRegularEpic(cdir: string, path: string): boolean {
  try {
    const relativePath = path.replace(/^\.constitution\//, "");
    const file = join(cdir, relativePath);
    return statSync(file).isFile() && realpathSync(file) === join(realpathSync(cdir), relativePath);
  } catch { return false; }
}

/** The plans of a bundle, in file order; empty when the file has no marker, so it is a single plan. */
function bundleSections(text: string): { id: string; text: string; startsWithFrontMatter: boolean }[] {
  const lines = text.split("\n");
  const starts: { id: string; line: number }[] = [];
  for (const [line, text] of lines.entries()) {
    const id = BUNDLE_MARKER.exec(text)?.[1];
    if (id) starts.push({ id, line });
  }
  return starts.map((s, k) => {
    const body = lines.slice(s.line + 1, starts[k + 1]?.line).join("\n");
    return { id: s.id, text: body, startsWithFrontMatter: body.startsWith("---\n") };
  });
}

/** Cross-checks between the plans of one bundle, which together describe one wave. */
function bundleChecks(ids: string[], plans: { id: string; data: any }[], err: Err): void {
  const seen = new Set<string>();
  for (const id of ids) { if (seen.has(id)) err("PLAN-007", `${id}: the bundle has more than one plan marked ${id}`); seen.add(id); }
  const byId = new Map(plans.map((p) => [p.id, p.data]));
  const patchWave = plans.find((p) => Array.isArray(p.data.patches) && p.data.patches.length);
  for (const p of plans) {
    if (typeof p.data.epic === "string" && p.data.epic !== p.id) err("PLAN-007", `${p.id}: the marker says ${p.id} but the front matter's epic is ${p.data.epic}`, "/epic");
    if (patchWave) {
      const lanes = lanePositions(p.id, p.data);
      if (p.data.wave !== patchWave.data.wave || p.data.lanes_in_wave !== ids.length || ids.some((id) => !lanes.has(id))) {
        err("PLAN-009", `${p.id}: list all lanes in this patch wave and use the same wave number`, "/siblings");
      }
    }
    (Array.isArray(p.data.siblings) ? p.data.siblings : []).forEach((s: any, i: number) => {
      if (typeof s?.epic !== "string") return;
      if (s.epic === p.id) err("PLAN-007", `${p.id}: sibling ${s.epic} is this plan itself; siblings are the other lanes`, `/siblings/${i}`);
      else if (!byId.has(s.epic)) err("PLAN-007", `${p.id}: sibling ${s.epic} has no plan in this bundle`, `/siblings/${i}`);
      else if (typeof s.merge_position === "number" && typeof byId.get(s.epic)?.merge_position === "number" && s.merge_position !== byId.get(s.epic).merge_position) err("PLAN-007", `${p.id}: sibling ${s.epic} is listed at merge_position ${s.merge_position}, but its plan says ${byId.get(s.epic).merge_position}`, `/siblings/${i}/merge_position`);
    });
  }
  const byPosition = new Map<number, string[]>();
  for (const p of plans) if (typeof p.data.merge_position === "number") byPosition.set(p.data.merge_position, [...(byPosition.get(p.data.merge_position) ?? []), p.id]);
  for (const [pos, owners] of byPosition) if (owners.length > 1) err("PLAN-007", `${owners.join(", ")} all take merge_position ${pos}; merge positions in a wave are unique`, "/merge_position");
}

/** Checks one plan's front matter and returns it, or null when there is none to check. */
function checkOnePlan(root: string, planPath: string, text: string, schemas: SchemaSet, err: Err, structural: string | null = null): any {
  if (structural) { err("PLAN-000", structural); return null; }
  let data: any;
  try { data = splitFrontMatter(text, planPath).data; }
  catch (e) { err("PLAN-000", (e as Error).message); return null; }
  if (!data || typeof data !== "object") { err("PLAN-000", "plan file has no YAML front matter"); return null; }
  for (const e of schemas.validate("epic-plan.schema.json", data)) err("PLAN-001", e.message, e.pointer || "/");

  // An epic plan executes an epic file; a fast-lane or no-constitution plan executes an issue or a named fix and has none.
  const kind = data.kind === "fast_lane" || data.kind === "no_constitution" ? data.kind : "epic";
  // A value neither pattern accepts is already a schema finding; only the pairing with kind is checked here.
  if (typeof data.epic === "string" && (EPIC_ID.test(data.epic) || LANE_ID.test(data.epic))) {
    if (kind === "epic" && !EPIC_ID.test(data.epic)) err("PLAN-001", `a kind: epic plan names an epic as EPIC-<ID>, not ${data.epic}`, "/epic");
    if (kind !== "epic" && !LANE_ID.test(data.epic)) err("PLAN-001", `a kind: ${kind} plan names its work FAST-<slug> or ISSUE-<number>, not ${data.epic}`, "/epic");
  }
  if (kind !== "epic" && data.epic_file !== undefined && data.epic_file !== "none") err("PLAN-001", `a kind: ${kind} plan has no epic file; set epic_file: none`, "/epic_file");
  if (kind === "epic" && data.epic_file === "none") err("PLAN-001", "a kind: epic plan names its epic file; epic_file: none is for fast_lane and no_constitution plans", "/epic_file");
  if (kind !== "epic" && data.patches !== undefined) err("PLAN-009", "only an epic plan can carry patch grants", "/patches");

  policyCoverage(data, schemas, err);
  if (kind === "no_constitution") { invocationChecks(data, err); return data; }
  if (kind === "fast_lane" && !existsSync(join(root, ".constitution"))) err("PLAN-002", `${root} has no .constitution/; a plan with no constitution to check against is kind: no_constitution`, "/kind");

  const stale = layoutFinding(join(root, ".constitution"), root);
  if (stale) { err(stale.id, stale.message); return data; }
  const m = loadModel(root);
  // The plan executes one epic file; a mismatch means a lead would work from the wrong tickets.
  if (kind === "epic" && typeof data.epic_file === "string" && data.epic_file !== "none") {
    const path = safeRelativeFilePath(data.epic_file);
    const doc = m.epics.find((e) => e.active && e.path === path && isRegularEpic(m.cdir, e.path));
    if (!doc) err("PLAN-002", `epic_file ${data.epic_file} must identify a readable active epic in .constitution/tasks/epics/`, "/epic_file");
    else if (`EPIC-${doc.data?.id}` !== data.epic || doc.fileId !== doc.data?.id) err("PLAN-002", `epic_file ${data.epic_file} has id ${doc.data?.id}, but the plan is for ${data.epic}`, "/epic_file");
    else patchChecks(m, doc, data, err);
  }
  const odIds = new Set((m.openDecisions?.data?.decisions ?? []).map((d: any) => d.id));
  (Array.isArray(data.open_decisions) ? data.open_decisions : []).forEach((o: any, i: number) => { if (o?.id && !odIds.has(o.id)) err("PLAN-003", `open decision ${o.id} is not in reports/open-decisions.yaml`, `/open_decisions/${i}`); });
  const active = new Set(m.epics.filter((e) => e.active).map((e) => `EPIC-${e.data?.id}`));
  (Array.isArray(data.siblings) ? data.siblings : []).forEach((s: any, i: number) => { if (s?.epic && !active.has(s.epic)) err("PLAN-004", `sibling ${s.epic} is not an active epic`, `/siblings/${i}`); });
  invocationChecks(data, err);
  return data;
}

interface PatchPlan extends InvocationPlan {
  patches?: unknown;
  siblings?: unknown;
  wave?: unknown;
  merge_position?: unknown;
}

function lanePositions(epic: string, data: PatchPlan): Map<string, unknown> {
  const positions = new Map<string, unknown>([[epic, data.merge_position]]);
  const siblings: unknown[] = Array.isArray(data.siblings) ? data.siblings : [];
  for (const sibling of siblings) {
    if (sibling && typeof sibling === "object" && "epic" in sibling && typeof sibling.epic === "string" && "merge_position" in sibling) {
      positions.set(sibling.epic, sibling.merge_position);
    }
  }
  return positions;
}

function patchChecks(m: Model, doc: EpicDoc, data: PatchPlan, err: Err): void {
  const ownership = patchOwnership(m);
  const positions = lanePositions(`EPIC-${doc.fileId}`, data);
  const lanes = m.epics.filter((lane) => lane.active && positions.has(`EPIC-${lane.data?.id}`));
  const invalid = ownership.findings.filter((finding) => lanes.some((lane) => lane.path === finding.file));
  for (const finding of invalid) {
    if (finding.file === doc.path) err("PLAN-009", finding.message, "/patches");
    else err("PLAN-009", `${finding.file}: ${finding.message}`, "/siblings");
  }
  if (!isDeepStrictEqual(data.patches ?? [], doc.data.scope?.patches ?? [])) {
    err("PLAN-009", "copy the approved scope.patches into this plan exactly and revalidate any amendment", "/patches");
  }
  if (!lanes.some((lane) => ownership.grants(lane).length)) return;
  const mode = invocationMode(data);
  const siblings: unknown[] = Array.isArray(data.siblings) ? data.siblings : [];
  const standalone = mode === "standalone" && data.planned_by === "self" && data.wave === 0 && data.lanes_in_wave === 1 && !siblings.length;
  const wave = data.planned_by === "wave_lead" && typeof data.wave === "number" && data.wave > 0
    && (mode === "orchestrated" || (mode === "single_epic_wave" && !siblings.length));
  if (!standalone && !wave) err("PLAN-009", "patch grants require an explicit invocation consistent with the approving lead and wave", "/invocation");
  const count = siblings.length + 1;
  if (data.lanes_in_wave !== count || lanes.length !== count || positions.size !== count || new Set(positions.values()).size !== count
    || [...positions.values()].some((n) => typeof n !== "number" || n < 1 || n > count)) {
    err("PLAN-009", "list every lane exactly once with a unique merge position within the wave", "/siblings");
  }
  for (const lane of lanes) {
    const id = `EPIC-${lane.fileId}`;
    for (const [i, { approved_by, handoff }] of ownership.grants(lane).entries()) {
      if ((approved_by === "standalone_lead" && !standalone) || (approved_by === "wave_lead" && !wave)) {
        err("PLAN-009", `${approved_by} cannot approve a patch for ${id} in this invocation`, lane === doc ? `/patches/${i}/approved_by` : "/siblings");
      }
      if (!handoff) continue;
      const from = "EPIC-" + handoff.from;
      const earlier = positions.get(from);
      const later = positions.get(id);
      if (mode !== "orchestrated" || typeof earlier !== "number" || typeof later !== "number" || earlier >= later) {
        err("PLAN-009", `the handoff from ${from} to ${id} requires ${from} to merge first`, lane === doc ? `/patches/${i}/handoff` : "/siblings");
      }
    }
  }
  if (invalid.length || lanes.length < 2) return;
  // An ordered pair can pass validate because it belongs to different waves. A plan
  // listing the pair as siblings is a concurrent assignment, regardless of merge order.
  for (const [i, lane] of lanes.entries()) {
    for (const other of lanes.slice(i + 1)) {
      const conflict = ownership.conflict(lane, other);
      if (!conflict) continue;
      err("PLAN-009", `EPIC-${lane.fileId} and EPIC-${other.fileId} both claim ${conflict.path}. Use separate waves or a verified handoff`, "/siblings");
      return;
    }
  }
  const { waves } = planActive(m, ownership);
  if (!waves.some((group) => lanes.every((lane) => group.some((entry) => entry.doc === lane)))) {
    err("PLAN-009", "assign patch siblings together only when the rendered plan permits them in the same wave", "/siblings");
  }
}

// Every trigger needs exactly one decided action. Read the trigger list from the schema.
function policyCoverage(data: any, schemas: SchemaSet, err: Err): void {
  const policy = data.autonomy?.policy;
  if (!Array.isArray(policy)) return;
  const triggers: string[] = schemas.get("epic-plan.schema.json")?.properties?.autonomy?.properties?.policy?.items?.properties?.trigger?.enum ?? [];
  const counts = new Map<string, number>();
  for (const p of policy) if (typeof p?.trigger === "string") counts.set(p.trigger, (counts.get(p.trigger) ?? 0) + 1);
  const missing = triggers.filter((t) => !counts.has(t));
  const duplicated = triggers.filter((t) => (counts.get(t) ?? 0) > 1);
  if (missing.length) err("PLAN-006", `autonomy policy has no entry for ${missing.join(", ")}; every trigger needs exactly one action`, "/autonomy/policy");
  if (duplicated.length) err("PLAN-006", `autonomy policy has more than one entry for ${duplicated.join(", ")}; every trigger needs exactly one action`, "/autonomy/policy");
}

interface InvocationPlan {
  planned_by?: unknown;
  lanes_in_wave?: unknown;
  invocation?: unknown;
  autonomy?: unknown;
}

function invocationMode(data: InvocationPlan): unknown {
  const invocation = data.invocation;
  return invocation && typeof invocation === "object" && "mode" in invocation ? invocation.mode : undefined;
}

function invocationChecks(data: InvocationPlan, err: Err): void {
  const mode = invocationMode(data);
  if (mode === "standalone" && data.planned_by !== "self") err("PLAN-008", "standalone invocation must be self-planned", "/invocation/mode");
  if ((mode === "orchestrated" || mode === "single_epic_wave") && data.planned_by !== "wave_lead") err("PLAN-008", `${mode} invocation must be wave-planned`, "/invocation/mode");
  if (mode === "single_epic_wave" && data.lanes_in_wave !== 1) err("PLAN-008", "single_epic_wave invocation requires exactly one lane", "/lanes_in_wave");
  if (data.planned_by !== "self" && mode !== "single_epic_wave") return;
  const autonomy = data.autonomy;
  if (!autonomy || typeof autonomy !== "object" || !("policy" in autonomy) || !Array.isArray(autonomy.policy)) return;
  const policy: unknown[] = autonomy.policy;
  for (const [index, entry] of policy.entries()) {
    if (!entry || typeof entry !== "object" || !("action" in entry) || entry.action !== "escalate_wave_lead") continue;
    const trigger = "trigger" in entry ? String(entry.trigger) : "unknown";
    err("PLAN-005", `trigger ${trigger} escalates to a separate wave lead, but this invocation has none; pick an action the lead can take alone`, `/autonomy/policy/${index}`);
  }
}
