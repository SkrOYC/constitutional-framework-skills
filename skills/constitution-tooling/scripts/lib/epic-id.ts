// Epic ids follow one strict sequence: A-Z, then AA-AZ, BA-BZ, ... ZZ. OD is reserved for decision-owned spikes.
import type { EpicDoc, Model } from "./model.ts";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const RESERVED_EPIC_IDS: ReadonlySet<string> = new Set(["OD"]);

function* epicIdSequence(): Generator<string> {
  for (const first of ALPHABET) yield first;
  for (const first of ALPHABET) for (const second of ALPHABET) yield first + second;
}

/** Rank of an epic id in the sequence, or Infinity when it is not in the schema's one-or-two-letter range. */
function epicIdRank(id: string): number {
  if (!/^[A-Z]{1,2}$/.test(id)) return Number.POSITIVE_INFINITY;
  if (id.length === 1) return ALPHABET.indexOf(id);
  return ALPHABET.length + ALPHABET.indexOf(id[0]!) * ALPHABET.length + ALPHABET.indexOf(id[1]!);
}

export function compareEpicIds(a: string, b: string): number {
  return epicIdRank(a) - epicIdRank(b) || a.localeCompare(b);
}

/** The next `count` ids in sequence that are neither reserved nor in `used`; gaps in the sequence are free. */
export function nextEpicIds(used: Iterable<string>, count: number): string[] {
  const taken = new Set(used);
  const out: string[] = [];
  for (const id of epicIdSequence()) {
    if (RESERVED_EPIC_IDS.has(id) || taken.has(id)) continue;
    out.push(id);
    if (out.length === count) return out;
  }
  if (out.length < count) throw new Error(`only ${out.length} free epic id(s) remain in the A-Z and AA-ZZ sequence`);
  return out;
}

/** Every id an active or completed epic uses, including a file's id when the record itself lacks one. */
export function usedEpicIds(epics: readonly EpicDoc[]): Set<string> {
  const used = new Set<string>();
  for (const epic of epics) {
    if (typeof epic.data?.id === "string" && epic.data.id) used.add(epic.data.id);
    if (epic.fileId) used.add(epic.fileId);
  }
  return used;
}

type GitResult = { ok: boolean; out: string };

function git(root: string, args: string[]): GitResult {
  try {
    const result = Bun.spawnSync(["git", "--no-optional-locks", ...args], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_OPTIONAL_LOCKS: "0" },
    });
    return { ok: result.exitCode === 0, out: result.stdout.toString().trim() };
  } catch {
    return { ok: false, out: "" };
  }
}

function defaultBranchRef(root: string, configured: unknown): string | null {
  if (!git(root, ["rev-parse", "--is-inside-work-tree"]).out.startsWith("true")) return null;
  const candidates: string[] = [];
  if (typeof configured === "string" && configured.trim()) candidates.push(configured.trim());
  const originHead = git(root, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]);
  if (originHead.ok && originHead.out) candidates.push(originHead.out.replace(/^origin\//, ""));
  candidates.push("main", "master");
  const seen = new Set<string>();
  for (const name of candidates) {
    if (!name || seen.has(name)) continue;
    seen.add(name);
    for (const ref of [`refs/heads/${name}`, `refs/remotes/origin/${name}`]) {
      if (git(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).out) return ref;
    }
  }
  return null;
}

/** Epics whose id is absent from the default branch, or null when git or that branch cannot be read. */
export function addedEpics(m: Model): EpicDoc[] | null {
  if (!m.epics.length) return [];
  const branch = defaultBranchRef(m.root, m.constitution?.data?.default_branch);
  if (!branch) return null;
  const tree = git(m.root, ["ls-tree", "-r", "--name-only", branch, "--", ".constitution/tasks/epics", ".constitution/tasks/completed"]);
  if (!tree.ok) return null;
  const paths = new Set<string>();
  const ids = new Set<string>();
  for (const line of tree.out.split("\n")) {
    const path = line.trim();
    if (!path) continue;
    paths.add(path);
    const match = /(?:^|\/)EPIC-([A-Z]{1,2})-[^/]+\.yaml$/.exec(path);
    if (match?.[1]) ids.add(match[1]);
  }
  return m.epics.filter((epic) => {
    if (paths.has(epic.path)) return false;
    const id = typeof epic.data?.id === "string" && epic.data.id ? epic.data.id : epic.fileId;
    return !id || !ids.has(id);
  });
}
