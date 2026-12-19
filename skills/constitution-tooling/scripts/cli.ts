#!/usr/bin/env bun
// constitution-tooling CLI. Run from any repository: bun run <skill>/scripts/cli.ts <command> [--root DIR] [--json]
import { join, resolve } from "node:path";
import { runChecks } from "./lib/checks.ts";
import { LayoutError, layoutFinding, loadModel, requireCurrentLayout, type Finding } from "./lib/model.ts";
import { SchemaSet } from "./lib/schema.ts";
import { initConstitution, initStage, requireInitIdentity } from "./lib/init.ts";
import { isStageId } from "./lib/model.ts";
import { renderCriticalPath } from "./lib/render.ts";
import { migrate, repairEstimates } from "./lib/migrate.ts";
import { LayoutMigrationError, formatLayoutMigration, migrateLayout } from "./lib/migrate-layout.ts";
import { reconcile } from "./lib/reconcile.ts";
import { derive, formatDerive } from "./lib/derive.ts";
import { checkPlan } from "./lib/plan.ts";
import { nextEpicIds, usedEpicIds } from "./lib/epic-id.ts";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { formatYamlFile } from "./lib/yaml.ts";

const SCHEMA_DIR = resolve(import.meta.dir, "../assets/schemas");
const USAGE = `usage: cli.ts <validate|init|render|migrate|migrate-layout|reconcile|derive|format|check-plan|next-epic-id> [--root DIR] [--json] [options]

  --help, -h  print usage without running a command, or a command's usage and flags after that command

  validate   check the constitution under DIR/.constitution against the schemas, the invariants, and the repository; missing later stages are not errors
  init       scaffold Stage 1 files, or add one stage with --stage product|architecture|tech-spec|tasks
  render     regenerate derived files (critical-path.md) from the data files; needs tasks/
  migrate    convert a markdown constitution to the structured layout; --repair-estimates instead marks back-filled estimates on a structured one
  migrate-layout  rename the pre-v0.1.0 .constitution/prd/ to product/ (schema_version 1 -> 2, interview report names, current YAML and prose references); history is preserved and listed, outside references are only reported, and post-move validate findings other than STR-008 are listed separately; --dry-run changes nothing, --json prints the summary; never commits
  reconcile  apply closeout deltas after merge, on the default branch
  derive     compare stack pins and layout flags with the repository; exit 1 on drift, --write to apply
  format     re-emit the four stage changelogs (or --all: every YAML data file) in the canonical block style; --check reports without writing and exits 1 when a file would change
  check-plan <file>  validate an epic plan file's front matter, or every plan in a <!-- plan: EPIC-XX --> bundle, and cross-check it against the constitution
  next-epic-id  print the next free epic ids in sequence; --count N prints N ids (default 1), --json prints them as an array
`;

type FlagKind = "boolean" | "value";

interface CommandSpec {
  usage: string;
  flags: Record<string, FlagKind>;
}

const GLOBAL_FLAGS: Record<string, FlagKind> = { root: "value", json: "boolean" };

const COMMANDS: Record<string, CommandSpec> = {
  validate: {
    usage: "usage: cli.ts validate [--root DIR] [--json]",
    flags: {},
  },
  init: {
    usage: "usage: cli.ts init [--root DIR] [--json] [--stage product|architecture|tech-spec|tasks] [--date YYYY-MM-DD] [--acronym CODE] [--archetype NAME] [--secondary a,b] [--default-branch NAME]",
    flags: { stage: "value", date: "value", acronym: "value", archetype: "value", secondary: "value", "default-branch": "value" },
  },
  render: {
    usage: "usage: cli.ts render [--root DIR] [--json] [--stdout]",
    flags: { stdout: "boolean" },
  },
  migrate: {
    usage: "usage: cli.ts migrate [--root DIR] [--json] [--date YYYY-MM-DD] [--repair-estimates]",
    flags: { date: "value", "repair-estimates": "boolean" },
  },
  "migrate-layout": {
    usage: "usage: cli.ts migrate-layout [--root DIR] [--dry-run] [--json]",
    flags: { "dry-run": "boolean" },
  },
  reconcile: {
    usage: "usage: cli.ts reconcile [--root DIR] [--json] [--epic C,D] [--date YYYY-MM-DD] [--no-commit]",
    flags: { epic: "value", date: "value", "no-commit": "boolean" },
  },
  derive: {
    usage: "usage: cli.ts derive [--root DIR] [--json] [--write] [--date YYYY-MM-DD]",
    flags: { write: "boolean", date: "value" },
  },
  format: {
    usage: "usage: cli.ts format [--root DIR] [--json] [--all] [--check]",
    flags: { all: "boolean", check: "boolean" },
  },
  "check-plan": {
    usage: "usage: cli.ts check-plan <plan file> [--root DIR] [--json]",
    flags: {},
  },
  "next-epic-id": {
    usage: "usage: cli.ts next-epic-id [--root DIR] [--json] [--count N]",
    flags: { count: "value" },
  },
};

// Flags that never take a value, so a positional after them is not swallowed as their value.
const BOOLEAN_FLAGS = new Set<string>([
  "help",
  ...Object.entries(GLOBAL_FLAGS).filter(([, kind]) => kind === "boolean").map(([name]) => name),
  ...Object.values(COMMANDS).flatMap((spec) => Object.entries(spec.flags).filter(([, kind]) => kind === "boolean").map(([name]) => name)),
]);

export function parseArgs(argv: string[]): { command: string; root: string; json: boolean; flags: Record<string, string | boolean>; positionals: string[] } {
  const first = argv[0];
  const globalHelp = first === "--help" || first === "-h";
  const command = globalHelp ? "" : (first ?? "");
  const rest = globalHelp ? argv : argv.slice(1);
  const flags: Record<string, string | boolean> = {};
  const positionals: string[] = [];
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "-h") { flags.help = true; continue; }
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = rest[i + 1];
      if (!BOOLEAN_FLAGS.has(key) && next && !next.startsWith("-")) { flags[key] = next; i++; } else flags[key] = true;
    } else if (a.startsWith("-")) flags[a] = true;
    else positionals.push(a);
  }
  return { command, root: resolve(String(flags.root ?? process.cwd())), json: flags.json === true, flags, positionals };
}

function commandFlagError(command: string, spec: CommandSpec, flags: Record<string, string | boolean>): string | null {
  const accepted = { ...GLOBAL_FLAGS, ...spec.flags };
  for (const [name, value] of Object.entries(flags)) {
    if (name === "help") continue;
    if (name.startsWith("-")) return `${command}: unknown flag ${name}`;
    const kind = accepted[name];
    if (!kind) return `${command}: unknown flag --${name}`;
    if (kind === "value" && value === true) {
      if (command === "reconcile" && name === "epic") return "reconcile: --epic needs a value, such as --epic C,D or --epic EPIC-C";
      return `${command}: --${name} needs a value`;
    }
  }
  return null;
}

export function validate(root: string): Finding[] {
  // A legacy or ambiguous Stage 1 layout is one STR-008 finding; loading it would only cascade missing-file errors.
  const stale = layoutFinding(join(root, ".constitution"), root);
  if (stale) return [stale];
  const schemas = new SchemaSet(SCHEMA_DIR);
  const model = loadModel(root);
  const order = { error: 0, warning: 1, info: 2 };
  return runChecks(model, { schemas }).sort((a, b) => order[a.severity] - order[b.severity] || a.id.localeCompare(b.id) || a.file.localeCompare(b.file));
}

/** Exits 2 with the STR-008 message when the repository has a legacy or ambiguous Stage 1 layout. */
function refuseStaleLayout(root: string, hint?: string): void {
  try { requireCurrentLayout(root, { hint }); } catch (error: unknown) {
    if (!(error instanceof LayoutError)) throw error;
    console.error(error.message);
    process.exit(2);
  }
}

export function format(findings: Finding[]): string {
  const lines = findings.map((x) => `${x.severity.toUpperCase().padEnd(7)} ${x.id.padEnd(9)} ${x.file}${x.pointer && x.pointer !== "/" ? `#${x.pointer}` : ""}\n        ${x.message}`);
  const n = (s: string) => findings.filter((x) => x.severity === s).length;
  lines.push(`\n${n("error")} error(s), ${n("warning")} warning(s), ${n("info")} info`);
  return lines.join("\n");
}

if (import.meta.main) {
  const { command, root, json, flags, positionals } = parseArgs(process.argv.slice(2));
  const spec = Object.hasOwn(COMMANDS, command) ? COMMANDS[command] : undefined;
  if (!spec) {
    if (command !== "") {
      console.error(`unknown command ${command}\n${USAGE}`);
      process.exit(2);
    }
    if (flags.help === true) {
      console.log(USAGE);
      process.exit(0);
    }
    console.error(USAGE);
    process.exit(2);
  }
  if (flags.help === true) {
    console.log(spec.usage);
    process.exit(0);
  }
  const flagError = commandFlagError(command, spec, flags);
  if (flagError) {
    console.error(`${flagError}\n${spec.usage}`);
    process.exit(2);
  }
  switch (command) {
    case "validate": {
      const findings = validate(root);
      console.log(json ? JSON.stringify(findings, null, 2) : format(findings));
      process.exit(findings.some((x) => x.severity === "error") ? 1 : 0);
    }
    case "init": {
      try {
        if (flags.stage !== undefined) {
          const stage = String(flags.stage);
          if (!isStageId(stage)) { console.error("init --stage must be product, architecture, tech-spec, or tasks"); process.exit(2); }
          const written = initStage(root, stage, {
            date: flags.date ? String(flags.date) : undefined,
            acronym: flags.acronym ? String(flags.acronym) : undefined,
            archetype: flags.archetype ? String(flags.archetype) : undefined,
            secondary: flags.secondary ? String(flags.secondary).split(",") : undefined,
            defaultBranch: flags["default-branch"] ? String(flags["default-branch"]) : undefined,
          });
          console.log(written.join("\n"));
          process.exit(0);
        }
        const acronym = String(flags.acronym ?? "");
        const archetype = String(flags.archetype ?? "");
        requireInitIdentity(acronym, archetype);
        const written = initConstitution(root, { acronym, archetype, secondary: flags.secondary ? String(flags.secondary).split(",") : [], defaultBranch: flags["default-branch"] ? String(flags["default-branch"]) : undefined });
        console.log(written.join("\n"));
        process.exit(0);
      } catch (error: unknown) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exit(2);
      }
    }
    case "render": {
      refuseStaleLayout(root);
      const model = loadModel(root);
      const out = renderCriticalPath(model);
      if (flags.stdout === true) { await Bun.write(Bun.stdout, out); process.exit(0); }
      if (!model.present.tasks) {
        console.error("render needs .constitution/tasks/; Stage 4 has not been executed");
        process.exit(2);
      }
      const target = resolve(root, ".constitution/tasks/critical-path.md");
      writeFileSync(target, out);
      console.log(`wrote ${target}`);
      process.exit(0);
    }
    case "migrate": {
      refuseStaleLayout(root, flags["repair-estimates"] === true ? undefined : "After that, run migrate only if the constitution is still markdown (it has no constitution.yaml)");
      if (flags["repair-estimates"] === true) {
        // A repair on an already structured constitution; never runs the markdown migration.
        const repaired = repairEstimates(root);
        console.log(json ? JSON.stringify({ repaired }, null, 2) : repaired.length ? `marked estimate_source: backfilled on ${repaired.length} epic(s); review and commit:\n${repaired.join("\n")}` : "no completed epic has a planned estimate equal to its actuals");
        process.exit(0);
      }
      const r = migrate(root, { date: flags.date ? String(flags.date) : undefined });
      const target = resolve(root, ".constitution/tasks/critical-path.md");
      writeFileSync(target, renderCriticalPath(loadModel(root)));
      console.log(`written ${r.written.length}, moved ${r.moved.length}, deleted ${r.deleted.length}, to do ${r.todo.length}`);
      console.log(r.notes.join("\n"));
      process.exit(0);
    }
    case "migrate-layout": {
      try {
        const r = migrateLayout(root, { dryRun: flags["dry-run"] === true });
        console.log(json ? JSON.stringify(r, null, 2) : formatLayoutMigration(r));
        process.exit(0);
      } catch (error: unknown) {
        if (!(error instanceof LayoutMigrationError)) throw error;
        console.error(`migrate-layout: ${error.message}`);
        process.exit(2);
      }
    }
    case "format": {
      refuseStaleLayout(root);
      const cdir = resolve(root, ".constitution");
      const targets: string[] = [];
      if (flags.all === true) {
        const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = resolve(d, e.name); if (e.isDirectory()) { if (!["completed", "archived", "evidence", "reports"].includes(e.name)) walk(p); } else if (e.name.endsWith(".yaml")) targets.push(p); } };
        if (existsSync(cdir)) walk(cdir);
      } else {
        for (const s of ["product", "architecture", "tech-spec", "tasks"]) { const p = resolve(cdir, s, "changelog.yaml"); if (existsSync(p)) targets.push(p); }
      }
      const outcomes = targets.map((t) => formatYamlFile(t, flags.check !== true));
      console.log(json ? JSON.stringify(outcomes, null, 2) : outcomes.filter((o) => o.status !== "unchanged").map((o) => `${o.status.padEnd(9)} ${o.path.slice(root.length + 1)}${o.reason ? ` (${o.reason})` : ""}`).join("\n") || "already canonical");
      process.exit(flags.check === true && outcomes.some((o) => o.status === "formatted") ? 1 : 0);
    }
    case "check-plan": {
      if (positionals.length !== 1) { console.error("usage: cli.ts check-plan <plan file> [--root DIR] [--json]"); process.exit(2); }
      const findings = checkPlan(root, resolve(process.cwd(), positionals[0]), new SchemaSet(SCHEMA_DIR));
      console.log(json ? JSON.stringify(findings, null, 2) : format(findings));
      process.exit(findings.some((x) => x.severity === "error") ? 1 : 0);
    }
    case "next-epic-id": {
      refuseStaleLayout(root);
      try {
        let count = 1;
        if (flags.count !== undefined) {
          const raw = String(flags.count);
          if (!/^[1-9][0-9]*$/.test(raw)) { console.error("next-epic-id: --count must be a positive integer"); process.exit(2); }
          count = Number(raw);
        }
        const ids = nextEpicIds(usedEpicIds(loadModel(root).epics), count);
        console.log(json ? JSON.stringify(ids, null, 2) : ids.join("\n"));
        process.exit(0);
      } catch (error: unknown) {
        console.error(`next-epic-id: ${error instanceof Error ? error.message : String(error)}`);
        process.exit(2);
      }
    }
    case "derive": {
      try {
        const r = derive(root, { write: flags.write === true, date: flags.date ? String(flags.date) : undefined });
        console.log(json ? JSON.stringify(r, null, 2) : formatDerive(r));
        process.exit(r.drift ? 1 : 0);
      } catch (error: unknown) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exit(2);
      }
    }
    case "reconcile": {
      let r: ReturnType<typeof reconcile>;
      try {
        r = reconcile(root, { date: flags.date ? String(flags.date) : undefined, commit: flags["no-commit"] !== true, epics: typeof flags.epic === "string" ? flags.epic.split(",") : undefined });
      } catch (error: unknown) {
        console.error(`reconcile: ${error instanceof Error ? error.message : String(error)}`);
        process.exit(2);
      }
      console.log(json ? JSON.stringify(r, null, 2) : [`applied: ${r.applied.join(", ") || "none"}`, `fast lane: ${r.fastLane.map((c) => `${c.commit} ${c.status}`).join(", ") || "none"}`,`archived: ${r.archived.join(", ") || "none"}`, `settled: ${r.settled.join(", ") || "none"}`, ...(r.refusedSettles.length ? [`refused settles: ${r.refusedSettles.length}`, ...r.refusedSettles.map((x) => `  ${x.epic} ${x.file}: ${x.settles} (${x.reason})`)] : []), ...(r.commitMappings.length ? [`mapped commits: ${r.commitMappings.length}`, ...r.commitMappings.map((m) => `  ${m.from} -> ${m.to} (${m.record}, ${m.method})`)] : []), `proposed decisions: ${r.proposed.join(", ") || "none"}`, `routed: ${r.routed.length}`, `versions: ${Object.entries(r.versions).map(([k, v]) => `${k} ${v}`).join(", ")}`, r.report ? `report: ${r.report}` : "", r.commit ? `commit: ${r.commit}` : "not committed"].filter(Boolean).join("\n"));
      process.exit(0);
    }
    default:
      console.error(USAGE);
      process.exit(2);
  }
}
