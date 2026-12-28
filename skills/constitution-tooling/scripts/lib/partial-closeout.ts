import { isDeepStrictEqual } from "node:util";
import type { EpicDoc, Model } from "./model.ts";
import type { CloseoutPatch } from "./patches.ts";
import { commitFiles, gitText, looksLikeCommitId } from "./repo.ts";
import { parseYaml } from "./yaml.ts";

type PatchEvidence = Pick<CloseoutPatch, "path" | "commit"> & Partial<Pick<CloseoutPatch, "stage" | "field">>;

interface AppliedCloseout {
  revision: string;
  unchanged: boolean;
  applied(patch: PatchEvidence): boolean;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Find the committed partial closeout even if later ticket updates replaced its generated actuals. */
export function priorCloseout(m: Model, doc: EpicDoc): AppliedCloseout | undefined {
  const entries: unknown = m.changelogs.tasks?.data?.entries;
  if (!doc.data?.closeout || !Array.isArray(entries)) return;
  const parents = new Set<string>();
  for (const entry of entries) {
    if (record(entry) && entry.by === "reconcile" && looksLikeCommitId(entry.fast_lane_through)) {
      parents.add(entry.fast_lane_through);
    }
  }
  if (!parents.size) return;

  // A proposed archive still has its history under tasks/epics/ until publication.
  const path = doc.path.replace(/^\.constitution\/tasks\/completed\//, ".constitution/tasks/epics/");
  const history = gitText(m.root, "log", "--no-merges", "--diff-filter=AM", "--format=%H %P", "--", path);
  for (const line of history.split("\n")) {
    const [revision, parent] = line.split(" ");
    if (!revision || !parent || !parents.has(parent)) continue;
    if (!commitFiles(m.root, revision).includes(".constitution/tasks/changelog.yaml")) continue;
    const epic = parseYaml(gitText(m.root, "show", `${revision}:./${path}`), path);
    if (!record(epic) || epic.id !== doc.data.id || !record(epic.closeout)) continue;
    const closeout = epic.closeout;
    const measured = record(closeout.actuals) && closeout.actuals.merged_commit;
    if (!looksLikeCommitId(measured) || !parent.startsWith(measured)) continue;
    return {
      revision,
      unchanged: isDeepStrictEqual(closeout, doc.data.closeout),
      applied(patch) {
        const records = patch.stage ? closeout.patches : closeout.spec_patches;
        return Array.isArray(records) && records.some((item) => record(item)
          && item.stage === patch.stage && item.field === patch.field && item.path === patch.path && item.commit === patch.commit);
      },
    };
  }
}
