// Validate opt-in repository paths against the work scheduled before acceptance.
// Never infer ownership from the executable name. Many recipes share a dispatcher.
import { posix } from "node:path";
import { matchesAny } from "./glob.ts";
import { exists, type Finding, type Model } from "./model.ts";

interface Recipe {
  name: string;
  owner?: string;
  exists: boolean;
  implementation_paths?: string[];
  drive_kind: string;
  drive: string;
  evidence: { kind: string; ref: string };
}

interface Ticket {
  id: string;
  status: string;
  depends_on: string[];
  scope?: { in?: string[]; out?: string[] };
  acceptance?: { recipe?: string; prerequisite_paths?: string[]; evidence?: string };
}

interface Provider {
  ticket: Ticket;
  epic: string;
  file: string;
  index: number;
}

function unfinished(ticket: Ticket): boolean {
  return ticket.status !== "done" && ticket.status !== "deferred";
}

function missing(m: Model, paths?: string[]): string[] {
  if (!Array.isArray(paths)) return [];
  return paths.filter((path) => typeof path === "string" && !posix.isAbsolute(path) && !path.split("/").includes("..") && !exists(m, path));
}

// Only compare simple, single-command examples. Ignore prose, shell expressions,
// repeated options, placeholders and non-file evidence such as log patterns.
const LITERAL_PATH = /^[\w./@-]+$/;
const RECIPE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RUNNERS = new Set(["bun", "bunx", "npm", "pnpm", "yarn", "npx", "node", "deno", "python", "python3", "sh", "bash"]);
const RUNNER_ACTIONS = new Set(["run", "run-script", "exec", "x"]);

function literalOption(tokens: string[], options: string[]): string | undefined {
  const values: string[] = [];
  for (const [index, token] of tokens.entries()) {
    const [key = "", inline, extra] = token.split("=");
    if (!options.includes(key)) continue;
    if (extra !== undefined) return;
    const value = inline ?? tokens[index + 1];
    if (!value || value.startsWith("-")) return;
    values.push(value.replace(/^(['"])(.+)\1$/, "$2"));
  }
  return values.length === 1 ? values[0] : undefined;
}

function conflicts(text: string, recipe: Recipe): string[] {
  if (recipe.drive_kind !== "command") return [];
  const warnings = new Set<string>();
  if (typeof recipe.drive !== "string" || /[;&|`<>$\\{}#'"]/.test(recipe.drive)) return [];
  const driveTokens = recipe.drive.trim().split(/\s+/);
  const optionIndex = driveTokens.findIndex((token) => token.startsWith("-"));
  const driver = optionIndex < 0 ? driveTokens : driveTokens.slice(0, optionIndex);
  if (!driver[0]) return [];
  if (RUNNERS.has(driver[0]) && (driver.length < 2 || (RUNNER_ACTIONS.has(driver[1] ?? "") && driver.length < 3))) return [];
  for (const line of text.split(/\r?\n/)) {
    const command = line.trim().replace(/^`([^`]+)`$/, "$1").replace(/^\$\s+/, "");
    if (/[;&|`<>$\\{}#]/.test(command)) continue;
    const tokens = command.split(/\s+/);
    if (!driver.every((token, index) => tokens[index] === token)) continue;
    if (tokens.some((token) => /['"]/.test(token) && !/^(?:--[\w-]+=)?(['"])[^'"]+\1$/.test(token))) continue;
    const args = tokens.slice(driver.length);
    const bunFile = driver.length === 2 && /\.(?:[cm]?[jt]sx?)$/.test(driver[1] ?? "");
    const npmRun = driver[0] === "npm" && (driver[1] === "run" || driver[1] === "run-script") && driver.length === 3;
    if (npmRun) {
      const separator = args.indexOf("--");
      if (separator < 0) continue;
      args.splice(0, separator + 1);
    } else if (driver[0] === "bun" && (bunFile || (driver[1] === "run" && driver.length === 3)) && args[0] === "--") {
      args.shift();
    }
    const end = args.indexOf("--");
    const options = end < 0 ? args : args.slice(0, end);
    const name = literalOption(options, ["--recipe"]);
    if (options.some((token) => token === "--recipe" || token.startsWith("--recipe=")) && (!name || !RECIPE_NAME.test(name))) continue;
    if (name && RECIPE_NAME.test(name) && name !== recipe.name) warnings.add(`uses --recipe ${name} but acceptance.recipe is ${recipe.name}`);
    const path = literalOption(options, ["--evidence", "--evidence-path"]);
    const ref = recipe.evidence?.ref;
    if (path && recipe.evidence?.kind === "file" && typeof ref === "string" && LITERAL_PATH.test(path) && LITERAL_PATH.test(ref) && posix.normalize(path) !== posix.normalize(ref)) {
      warnings.add(`writes evidence to ${path} but recipe ${recipe.name} declares ${ref}`);
    }
  }
  return [...warnings];
}

export function checkAcceptance(m: Model, { closingEpicIds }: { closingEpicIds?: ReadonlySet<string> }): Finding[] {
  const findings: Finding[] = [];
  const providers = new Map<string, Provider>();
  const epicDeps = new Map<string, string[]>();
  for (const epic of m.epics) {
    if (!epic.active) continue;
    const id = epic.data?.id;
    epicDeps.set(id, epic.data?.depends_on ?? []);
    const tickets: Ticket[] = epic.data?.tickets ?? [];
    for (const [index, ticket] of tickets.entries()) {
      providers.set(ticket.id, { ticket, epic: id, file: epic.path, index });
    }
  }

  // Follow ticket dependencies inside an epic and epic dependencies across
  // epics. Sets terminate even when a separate graph check reports a cycle.
  function canSupply(owner: Provider, path: string): boolean {
    const normalized = posix.normalize(path);
    const tickets = new Set([owner.ticket.id]);
    for (const id of tickets) {
      const provider = providers.get(id);
      if (provider?.epic !== owner.epic) continue;
      for (const dep of provider.ticket.depends_on ?? []) tickets.add(dep);
    }
    const epics = new Set(epicDeps.get(owner.epic));
    for (const id of epics) {
      for (const dep of epicDeps.get(id) ?? []) epics.add(dep);
    }
    for (const { ticket, epic } of providers.values()) {
      if (epic === owner.epic ? !tickets.has(ticket.id) : !epics.has(epic)) continue;
      if (!unfinished(ticket)) continue;
      const included = Array.isArray(ticket.scope?.in) ? ticket.scope.in.filter((value) => typeof value === "string") : [];
      const excluded = Array.isArray(ticket.scope?.out) ? ticket.scope.out.filter((value) => typeof value === "string") : [];
      if (matchesAny(normalized, included) && !matchesAny(normalized, excluded)) return true;
    }
    return false;
  }

  const recipes = new Map<string, Recipe>();
  const guidelines = m.guidelines;
  if (guidelines) {
    const declarations: Recipe[] = guidelines.data?.live_verification ?? [];
    for (const [index, recipe] of declarations.entries()) {
      recipes.set(recipe.name, recipe);
      const owner = recipe.owner && providers.get(recipe.owner);
      for (const path of missing(m, recipe.implementation_paths)) {
        if (!recipe.exists && (!owner || canSupply(owner, path))) continue;
        const reason = recipe.exists ? "is marked as existing" : `has no scope for it in ${recipe.owner} or its dependencies`;
        findings.push({ id: "TS-013", severity: "error", file: guidelines.path, pointer: `/live_verification/${index}/implementation_paths`, message: `Recipe ${recipe.name} needs missing implementation ${path} and ${reason}` });
      }
    }
  }
  const closingTickets: Provider[] = [];
  for (const epic of m.epics) {
    if (epic.active || !closingEpicIds?.has(epic.data?.id)) continue;
    for (const [index, ticket] of (epic.data?.tickets ?? []).entries()) {
      closingTickets.push({ ticket, epic: epic.data.id, file: epic.path, index });
    }
  }
  for (const provider of [...providers.values(), ...closingTickets]) {
    const { ticket, file, index } = provider;
    if (ticket.status === "deferred" || !ticket.acceptance) continue;
    const pointer = `/tickets/${index}/acceptance`;
    const acceptance = ticket.acceptance;
    const recipe = acceptance.recipe ? recipes.get(acceptance.recipe) : undefined;
    for (const path of missing(m, acceptance.prerequisite_paths)) {
      if (ticket.status === "done") findings.push({ id: "TSK-021", severity: "error", file, pointer: pointer + "/prerequisite_paths", message: `${ticket.id} is done but needs missing prerequisite ${path}` });
      else if (!canSupply(provider, path)) findings.push({ id: "TSK-021", severity: "error", file, pointer: pointer + "/prerequisite_paths", message: `${ticket.id} needs ${path}, which is absent and outside its scope and dependencies` });
    }
    if (!recipe) continue;
    if (ticket.status === "done" && !recipe.exists) {
      for (const path of missing(m, recipe.implementation_paths)) {
        findings.push({ id: "TSK-021", severity: "error", file, pointer: pointer + "/recipe", message: `${ticket.id} is done but needs missing implementation ${path} for ${recipe.name}` });
      }
    }
    if (!unfinished(ticket)) continue;
    if (!recipe.exists && recipe.owner !== ticket.id) {
      for (const path of missing(m, recipe.implementation_paths)) {
        if (!canSupply(provider, path)) findings.push({ id: "TSK-021", severity: "error", file, pointer: pointer + "/recipe", message: `${ticket.id} needs ${path} for ${recipe.name}. Check the dependency on ${recipe.owner}.` });
      }
    }
    if (typeof acceptance.evidence !== "string") continue;
    for (const conflict of conflicts(acceptance.evidence, recipe)) {
      findings.push({ id: "TSK-022", severity: "warning", file, pointer: pointer + "/evidence", message: `${ticket.id} ${conflict}` });
    }
  }
  return findings;
}
