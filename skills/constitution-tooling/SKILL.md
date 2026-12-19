---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  stage: {{ metadata.stage | yaml_str }}
  artifact: {{ metadata.artifact | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent directory of this invoked skill’s `Base directory: <dir>`.

{% endif %}# Constitution tooling

One CLI, run from the skills directory against any repository, so it never enters the project's dependency graph:

```bash
bun run {% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/constitution-tooling/scripts/cli.ts <command> --root <repo> [--json]
```

Facts that something reads mechanically live in YAML files validated by the schemas under `assets/schemas/`; prose lives in markdown, with front matter where one fact must be read. `references/layout.md` lists every file, its schema, and its writer; `references/checks.md` lists every check id `validate` can print. Stage skills hand the relevant schema to the agent writing a file as its output contract.

{% if harness.id == "codex" %}For communication with Claude in any role, read [Coordinate Codex and Claude](references/codex-claude-bridge.md); the bundled `scripts/ccbridge.ts` provides the persistent inbox, explicit-address sends, one-hour blocking waits, and read acknowledgments. Keep sending and receiving active together throughout an exchange. Never poll the outer wrapper; keep both tool layers blocked for the pending receive window.

{% elif harness.id == "devin-cloud" %}{% endif %}{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" %}To run a leaf role on headless Devin CLI, read [Run Devin CLI headless](references/devin-cli-headless.md).

{% endif %}## Commands

| Command | What it does | Who runs it |
| :--- | :--- | :--- |
| `validate` | Schemas, cross-file invariants, and repository-facing checks. Missing later stages are not errors; coverage checks that need a later stage run once it is present. Exit 1 on any error; `--json` for machine output. | One execution owner per set of validation inputs; stages, leads, and reviewers inspect that result and rerun when inputs change; reconciliation before and after |
| `init --acronym ABC --archetype <name>` | Scaffolds Stage 1 files that validate, with `product/changelog.yaml` at `v0.0.1`. Optional `--secondary a,b`, `--default-branch`. Refuses if `.constitution/` already exists; use `--stage` instead. | Stage 1, once, on a repository with no constitution |
| `init --stage STAGE` | Adds one stage's empty files to an existing constitution. `STAGE` is `product`, `architecture`, `tech-spec`, or `tasks`. Refuses if the stage already has files or an upstream stage is missing. `--stage product` on an interview-only tree needs `--acronym` and `--archetype` when `constitution.yaml` is missing. | The matching stage skill, at the start of the pass |
| `render` | Regenerates `tasks/critical-path.md` from active and archived epic records: totals, longest chain, eligible waves, blocked prerequisites, out-of-band conflicts, outstanding obligations, build order, ticket order, and concurrency mechanics. In the wave table, an epic with no available entry ticket (every unfinished ticket whose in-epic dependencies are done is `blocked`, or none exists) is marked as such, listing every `blocked` ticket as blocked and the rest as waiting, and an epic whose tickets are all done or deferred is marked awaiting closeout; it keeps its wave, points, and place in the longest chain, and the mark is a planning signal, not a gate. `--stdout` prints instead of writing. Refuses to write before Stage 4 has run. | Stage 4 after writing epics; reconcile runs it itself |
| `migrate` | Converts a markdown constitution to the structured layout, then renders. Before removing a nonempty source, preserves its exact bytes, at its relative path, under the repository-root `.constitution-migration-sources-<unique>/` directory, and records source, destination, and conservation work in `.constitution-migration-report.md`. `--date` fixes the date. Migrated epics carry `estimate_source: migrated` and no estimate; actuals never become estimates. | Once per repository, in a worktree |
| `migrate --repair-estimates` | On an already structured constitution, marks every completed epic whose planned estimate equals its measured diff as `estimate_source: backfilled`, editing that one line in place, and prints the files. Never runs the markdown migration or commits. | Once, on a repository migrated before estimates carried a source |
| `migrate-layout [--dry-run]` | Converts the pre-v0.1.0 Stage 1 layout, `.constitution/prd/` with `schema_version: 1`, to the current one: renames the directory to `product/`, moves `schema_version` to 2, renames `reports/*-interview-prd.md` to `*-interview-product.md`, and rewrites live references class by class (schema `stage`/`directory` values, changelog `upstream.prd` keys, `settled[].record` and open-decision `blocks`/`applied_by` paths, active epic references, relative Markdown links to Stage 1 and exact `.constitution/prd/` and `prd/<file>` paths in current stage prose). Completed-epic prose, evidence, spikes, research, interview contents, changelog prose, and other reports stay byte-for-byte and are listed as preserved historical references; references outside `.constitution/` are only reported for owner review. It is the only command that reads a legacy tree, structured or markdown-only, and it refuses when `product/` already exists, when `prd/` is missing, or when both exist (exit 2). When `.constitution/constitution.yaml` exists, both a dry run and a real run also run full `validate` on the migrated tree and list every finding other than STR-008 in `post_move_validation` (in the readable summary and `--json`); a dry run copies the real `.constitution/` directory (the target when `.constitution` is a symlink) to a scratch directory under the OS temp directory, refuses nested symlinks instead of writing through them, reads everything else from the real repository root, and removes the copy even on failure, while a real run validates the migrated repository; validation errors there predate the layout change and do not change the exit code. A markdown-only constitution has nothing to validate until `migrate` converts it, so its `post_move_validation` is empty. `--dry-run` computes the same summary and changes nothing; `--json` prints it as arrays `rewritten_machine_references`, `renamed_files`, `rewritten_operational_text`, `preserved_historical_references`, `external_references`, and `post_move_validation`. Edits files only; never commits. Run it from a clean committed tree: it writes the content edits and report renames first and renames the directory last, so rerunning after an interruption finishes the migration. A markdown-only constitution then runs `migrate` as a separate step. | The upgrade workflow, once per repository, after the gates pass; then `validate` and a constitution-only commit |
| `format` | Re-emits the four stage changelogs (`--all`: every YAML data file outside `completed/`, `archived/`, `evidence/`, `reports/`) in the canonical block style: a scalar list stays inline only when its line is 80 characters or shorter, otherwise it gets one item per line; free text is quoted whenever a plain scalar would not read back unchanged, and a multi-line string uses a literal block, with `|-` or `|+` when a clipped block would change the trailing newlines and an explicit indentation indicator when the first content line is indented, falling back to a quoted scalar only when no literal block preserves the value. Skips files with comments and any file whose parsed value would change. `--check` writes nothing and exits 1 when a file would change. `reconcile` and `derive` prepend changelog entries as text, so they never reformat older entries. | Once per repository to normalize changelogs; local verification or an owner-required contribution CI check as `format --check` |
| `derive` | Compares the mechanical facts tech-spec restates with the repository: stack pins against lockfiles (DRV-001) and layout `exists` flags against the tree (DRV-002), plus report-only findings (DRV-003). Exit 1 on unapplied drift. `--write` applies DRV-001 and DRV-002 and adds a patch-level tech-spec changelog entry with `by: derive`; `--date` fixes its date; `--json` for machine output. As with `reconcile`, rewriting re-emits the YAML of `stack.yaml` and the guidelines front matter, losing comments there and changing long lists to block style. `reconcile` never makes these edits. | `execute-wave` after `reconcile`, committed as a constitution-only commit; anyone checking tech-spec against the code |
| `check-plan <file>` | Validates front matter against `epic-plan.schema.json` and cross-checks epic identity, registered decisions, active siblings, explicit invocation mode, and one autonomy entry per trigger; milestone bodies stay unchecked. Handles one plan or a marker-delimited bundle, for every `kind` (`epic`, `fast_lane`, `no_constitution`); `references/checks.md` (Plan checks) defines bundles, kinds, and each PLAN check. Exit 1 on errors; `--json` for machine output. The file resolves from the current directory; `--root` names its repository. | The epic lead in standalone step 0, and `execute-wave` on every plan before approval |
| `reconcile` | Applies merged closeouts (git actuals, settled records, proposed decisions and approved rulings, changelogs, verification flags, Stage 3 routing, archive, render, and commit) and the fast-lane commits since the last run. Before writing, it checks that every commit a closeout records (spec patches, code decisions, settled evidence, obligation resolutions) is an ancestor of the default branch; a commit a rebase merge rewrote is replaced with its unique default-branch counterpart, matched by stable patch id across the complete post-merge-base range and falling back to an exact unique subject match; a commit a squash merge collapsed is mapped to the single non-merge default-branch commit that introduced its epic's closeout only when the original is a non-merge commit with at least one changed path, that default-branch commit changes every path the original changed, and a local commit descending from the original — on a local branch, remote-tracking branch, tag, or HEAD — has the same tree as that default-branch commit on the paths it changed. Each replacement is normalized to its full lowercase id and reported under `commit_mappings` in the reconciliation report and CLI output. An unknown commit or one with no unique counterpart stops reconciliation before writes, naming the record and commit; when a squashed lane's local state is absent, the refusal suggests fetching the lane branch or a tag containing it so the mapping can be verified. Repository evidence versions shaped like a full 40- or 64-hex id are commit references; a shorter hex value of at least 7 characters is treated as a commit only when it resolves to a local commit object, leaving document revisions untouched, and a 4- to 6-character hex value such as `2024` is never treated as a commit. Refuses input whose plain scalar was already truncated by a numeric comment (YAML-002), writes free text through the YAML serializer, which quotes any scalar YAML would truncate or reinterpret, and re-reads every file it wrote to compare the stored values with the intended ones. Validates the proposed constitution before writing or committing; on a validation failure or round-trip mismatch, original files, index, and commits stay unchanged and the error names the file and path. `--epic C,D` limits epics (`EPIC-C` also works); exit 2 when no closeout matches and no fast-lane commit is pending. `--no-commit` leaves successful changes uncommitted; `--date` fixes the date. Refuses off the default branch, on a dirty tree, or without applicable work. | The epic lead after a single merge, or `execute-wave` once per wave |

Reconciliation applies active closeout checks to the epics it closes; previously archived history keeps its warning and exemption rules. An unresolved verification command or live recipe owned by a ticket being archived blocks reconciliation without writes: create the missing prerequisite, or have Stage 3 reassign or remove the declaration, then retry.

## Plan authority

The optional top-level `invocation` records `mode` (`standalone`, `orchestrated`, or `single_epic_wave`), `caller`, `effective_authority`, and `stop_boundary`. Standalone plans use `planned_by: self`; the other modes use `planned_by: wave_lead`, and `single_epic_wave` requires `lanes_in_wave: 1`. The direct single-epic lead performs wave planning and required integration responsibilities without a separate wave lead. Task authority never grants host permissions, and schema validation does not cover them.

Approved `reasoning_effort` can accompany runtime/model selections in `models`, `review_panel`, `pr_review.fix_worker`, and `budget.fallback_models`; verify the runtime exposes that control. Both `invocation` and `reasoning_effort` are optional, so legacy plans without them remain valid. `verbatim_project_rules` is required but can be empty; quote only essential rules and use focused pointers in milestone bodies.

## Fast-lane commits

A code-only fix that skips the epic flow marks itself with git trailers in the last paragraph of its commit message. They must survive into the commit on the default branch; with a squash merge, put them at the end of the squash message:

```text
Constitution-Lane: fast
Settles: product/capabilities.yaml#CAP-002
Evidence: src/core/render.ts
```

`Settles` repeats, one record per line, in a closeout's `path#id` or `path` form. `Evidence` is the repository path that proves the record and has no default: a commit with `Settles` and no `Evidence`, or whose `Evidence` path does not exist at that commit, settles nothing and is routed. `reconcile` scans commits after the `fast_lane_through` watermark of the newest tasks changelog entry that carries one (all history when none does), oldest first, and every run writes the `HEAD` it scanned through as the new watermark. An applied commit becomes a `fixed` line, `<subject> (<short sha>, fast lane)`, in the new tasks changelog entry and settles its records with repository evidence at that commit.

The lane allows a fix inside one active epic's owned paths: it is applied like any other, and a routed item in the reconciliation report tells that epic's lead about the overlap (the report's `fast_lane` entry names the epic under `overlap`). A commit that names a ticket id or touches paths owned by more than one active epic is routed instead of applied, because that work belongs in an epic's flow. A record that does not resolve is routed too, as is a record path that is absolute, has a `..` segment, or resolves outside `.constitution/`; reconcile never writes outside the constitution.

## Working with repository paths

- For generated layout entries, record the command in `generated_by`, for example `{ path: generated/types.d.ts, purpose: Client types, generated_by: bun run codegen }`. Validation reports how to produce missing outputs. Derivation ignores their presence and leaves any existing `exists` flag alone.
- In a live-verification recipe, list concrete repository-relative files in `implementation_paths` when the commands alone cannot identify what implements the recipe. In a ticket, list required inputs in `acceptance.prerequisite_paths`. Both lists are optional. Existing files can be shared. For missing files, declare scope on the responsible ticket or a dependency. Use ticket dependencies inside an epic and epic dependencies across epics. Completed and deferred tickets cannot supply missing files. A done ticket in an active or newly closing epic must have each explicit prerequisite and named recipe implementation present. Previously archived and deferred tickets are exempt.
- For Bun stack entries, use the exact package key in `name`. A spelling suggestion leaves both the name and the pin unchanged.

## Reading reconciliation totals

Reconciliation counts a commit once when its subject contains a complete ticket ID from the epic. The epic totals include shared commits. The `per_ticket` counts include only commits attributable to one ticket. Read `closeout.actuals.shared_commits` for the commit, ticket IDs, diff lines and review status of each shared contribution. A zero in `per_ticket` can mean all work was shared.

## Deferred obligations

`render` derives `Outstanding obligations` in `tasks/critical-path.md` from deferred tickets, closeout deferrals, and follow-ups in active and archived epics; there is no separate obligation ledger. Its delivery and retirement records label unverified historical claims explicitly. Archival, a `done` status, or a plausible replacement never establishes delivery.

Use the source reference printed by `render`: the original deferred ticket id, or `EPIC-A#follow-up:<hash>` for a legacy follow-up. The hash is the first 12 lowercase hexadecimal characters of SHA-256 over its exact UTF-8 text. Identical follow-up text in the same epic deduplicates; conflicting source records are errors.

An optional ticket `replaces` array links the source obligations or linked replacement tickets it takes over; ownership follows that chain without closing the source. A closeout's optional `obligation_resolutions` array records `source`, `outcome` (`delivered` or `retired`), and structured `evidence`. Retirement also requires `reason`, naming why the obligation no longer applies and the supporting authority or ruling.

Unknown references and unresolved ownership forks produce TSK-020 errors. An explicit source resolution can close a fork and takes precedence over later replacement outcomes or status. Reachable cycles, conflicting source records, duplicate ticket records, and conflicting resolutions for the same reference remain errors and keep the obligation outstanding. So does an unavailable repository, spike, or measurement reference in an active or newly closing epic, even alongside another valid resolution; for repository evidence, an artifact available at the full immutable git SHA recorded in `evidence.version` instead preserves the resolution with a historical-availability warning. That check establishes artifact availability, not semantic proof of delivery or retirement.

While the repository artifact of a resolution is still present, `validate` also warns (TSK-020) when `evidence.version` is an abbreviated or uppercase commit id, because the historical check later accepts only the full immutable id. The warning recommends recording the full id and, when the prefix uniquely matches one local commit, names that commit and whether the artifact exists there. Ambiguous, non-commit, and unknown prefixes are reported as such, a local branch or tag with the same hex name is called out as mutable, and an object missing from a shallow or partial clone is reported as not present locally; missing history is never fetched. The artifact path is looked up relative to the validated root, so `--root` may point below the repository top level. Resolving a prefix is advisory only: it does not turn the abbreviated id into historical proof. Without a local Git repository the prefix cannot be checked, so no such warning is raised. When `evidence.version` is a full commit id that exists locally, `validate` warns (TSK-020) if the referenced repository path, normalized relative to the validated root, does not exist at that commit, since the cited revision may predate the artifact; a reference naming the validated root itself is skipped. Existing archived records are not rewritten by this check.

A previously archived resolution with unavailable proof and no verified historical artifact stays labeled as an unverified historical claim, with a warning. Review the claim and its limits; don't silently treat it as verified delivery.

## Reading findings

Findings print as `SEVERITY ID file#pointer` with one line of explanation. Errors fail validation. Warnings do not, and most are decay, such as evidence whose reference disappeared or a pin that moved. Info is context: certainty distribution per directory, the share of tickets at the ceiling, estimate calibration over planned estimates, and active points. Nothing about estimates is ever an error.

A project may downgrade a check to info by listing it under `exceptions` in `constitution.yaml` with a reason, which the finding then prints. Use it for named, user-approved exceptions, never to silence a check the project has not thought about.

## Migrating the pre-v0.1.0 Stage 1 layout

A repository with `.constitution/prd/` (schema v1) is a legacy layout: every command but `migrate-layout` stops with STR-008. Run `migrate-layout --root <repo> --dry-run` (add `--help` to print its usage without touching the tree), read the classification and its separate `post-move validate findings` (validation errors there predate the move and need the owning stage's fix), run it without `--dry-run`, then `validate` (a markdown-only constitution runs `migrate` next, as a separate step). The command never commits; the layout change belongs in its own constitution-only commit, and the references it only reports outside `.constitution/` belong in separate commits. [references/layout.md](references/layout.md) lists what it rewrites and what it preserves.

## Migrating an existing constitution

Automatic repository text scans skip the reserved `.constitution-migration-sources-*` directories at the repository root, so conservation review stays manual.

1. Create a git worktree on a branch so nothing changes in the checked-out tree.
2. Run `migrate`.
3. Read `.constitution-migration-report.md`. Compare every preserved source record and field, including partially recognized records, with its destination, and resolve unsupported content before removing that source. Also complete capability-to-job mappings, decision options and closure paths, banned lists, flows per ticket, and epic headers.
4. Run `validate` until it reports no errors. Warnings about decayed evidence and layout paths are expected on a young repository.
5. Once conservation review is done and every report item is resolved, remove the preserved sources and the report. Commit the migration and open its pull request; small related stage repairs can share it with separate ownership and commit boundaries.

## Rules the tool enforces that the prose skills only state

- Ticket dependencies stay inside their epic; a cross-epic need is an epic dependency.
- An active out-of-band prerequisite keeps dependent in-band epics and their transitive dependents out of scheduled waves; the rendered blocked section holds that work until the prerequisite is satisfied.
- Missing, cyclic, or conflicting prerequisites also keep affected work out of runnable waves. Active out-of-band prerequisites stay in valid longest-chain analysis; invalid dependency chains are excluded and reported.
- Two active epics with no dependency path between them must be scope-disjoint on paths and on patchable tech-spec files, because the plan may run them in parallel.
- A settled record needs evidence the tool can see; an assumed record needs its assumption; an open record names a decision. Evidence that disappears decays the record.
- Every verification command a ticket quotes exists in guidelines, and every command guidelines marks as existing resolves. The same holds for live-verification recipes: a `live_probe` ticket names a declared recipe, and an existing recipe's commands resolve.
- A sidecar points at its contract or schema in the code through `artifact_path`. The artifact exists or, while the sidecar is still assumed or open, has an active creator (TS-007). A pinned artifact exists, is settled, or has such a creator (TS-009), so a wave never runs against one nobody will land.
- Banned synonyms are a grep on the surfaces `constitution.yaml` declares, and only there.
- `reports/` holds five kinds of file and nothing else. Acceptance evidence lives in `evidence/` with a manifest, research in `research/`, generated inventories outside the constitution.
- Reconciliation records facts and routes judgment. It changes upstream certainty only for records the closeout settled; its other tech-spec writes are changelog entries and verification-command or live-recipe `exists` flags.

## Tests

```bash
bun test {% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/constitution-tooling/scripts/
```

The fixtures under `assets/fixtures/` cover valid, invalid, legacy, and partial constitutions; preserve those checks. For a tooling defect, prefer a focused regression through the CLI or a public operation that demonstrates the failed behavior, and avoid wording tests and proliferating isolated tests. Reuse valid results while the tested inputs and environment are unchanged.
