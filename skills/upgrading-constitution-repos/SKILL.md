---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  companion: {{ metadata.companion | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent directory of this invoked skill’s `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}In a rendered checkout, use the absolute `dist/gemini-app/` directory as `<skills-root>` and read local files directly. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing references with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files written to disk even if inline output truncates.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent directory of this skill’s `[Skill directory: <dir>]` path (`.agents/skills/` for project installs, or `dist/agy-cloud/` in a rendered checkout). List and load managed skills with `lookup_skill` / `lookup_skills`, and fetch missing bundled files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}`<skills-root>` is the parent directory of this skill’s installed directory: `~/.config/opencode/skills` for a user install or `.opencode/skills` for a project install. Read bundled references and assets directly from there; load skills by their exact ID with the `skill` tool.

{% elif harness.id == "grok-bot" %}`<skills-root>` is the directory containing the rendered `grok-bot` skills (the parent directory of this skill’s directory, `.grok-bot/skills` for a project install, or `dist/grok-bot/` in a rendered checkout). Read bundled references, schemas, and scripts directly from there.

{% endif %}# Upgrading constitution repos

Bring one repository's `.constitution/` up to the current framework. A repository that never upgrades the artifact layout still works, with warnings. The one exception is a pre-v0.1.0 `prd/` Stage 1 layout, which no command reads until Phase 0 moves it to `product/`. Upgrading removes the duplicate contract and schema copies that turn ordinary code changes into spec patches, gives autonomous runs a way to prove behavior on the running system, and fixes the calibration data.

Read `{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/specifying-technical-implementation/references/framework-overview.md` first, then the sidecar and live-verification sections of `{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/specifying-technical-implementation/SKILL.md`. The CLI is `bun run {% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/constitution-tooling/scripts/cli.ts <command> --root <repo>`.

## Hard rules

- **One repository per run, named by the user.** Resolve and state its absolute path before touching anything; ask only when the target is ambiguous. If the user has said a repository is off limits, don't run anything there, including read-only commands.
- **Never during a wave.** Require a clean default branch, no open pull requests, and no tickets in progress. Preserve tickets on hold (`blocked_tickets`) and their prerequisites through migration. Inspect extra worktrees. The survey blocks on unmerged commits, local changes, or unreadable worktrees. Report any failed or unknown gate and stop. Failed worktree discovery, Git status, or GitHub pull request checks leave readiness unconfirmed.
- **The two-commit rule holds throughout.** A commit that changes code never changes `product/`, `architecture/`, or `tech-spec/`, and the reverse. `references/move-map.md` gives the commit order.
{% if harness.id == "codex" or harness.id == "antigravity" %}- **The user decides once, during planning.** Put unsettled judgments in the plan, reusing sourced preferences and existing rulings. After approval, run the phases without further questions unless a material change exceeds that authority; Phase 3 asks only for stage decisions the approved plan leaves unresolved.{% elif harness.id == "agy-cloud" %}- **The user decides once, during planning.** Write the plan at the project path or `.agy-cloud/plans/`, with `planned_by: self`, and ask for approval once with `ask_question`. After approval, run the phases within approved authority; escalate only material changes beyond it.{% elif harness.id == "devin-cloud" %}- **The user decides once, during planning.** Write the plan at the project path or `.devin/plans/`, with `planned_by: self`, and ask for approval once via a blocking message to the user. After approval, run the phases within approved authority; escalate only material changes beyond it.{% elif harness.id == "devin-cli" %}- **The user decides once, during planning.** Write the plan at the project path or `.devin/plans/`, with `planned_by: self`, and ask for approval once with `ask_user_question`. After approval, run the phases within approved authority; escalate only material changes beyond it.{% elif harness.id == "gemini-app" %}- **The user decides once, during planning.** Write the plan at the project path or `.gemini-app/plans/`, with `planned_by: self`, and ask for approval once with `ask_question`. After approval, run the phases within approved authority; escalate only material changes beyond it.{% elif harness.id == "opencode" %}- **The user decides once, during planning.** Run Step 2 in the Plan agent or directly in Build. In the Plan agent, only files under `~/.opencode/plan/` are editable: write the draft there with `planned_by: self`, run `validate`, and ask for approval once with `question`; after approval ask the user to switch to Build and write the approved plan unchanged to the project path or `.opencode/plans/`. In Build, write the plan directly at the project path or `.opencode/plans/`, run `validate`, ask for approval once with `question`, and execute the phases within approved authority. Escalate only material changes beyond it.{% elif harness.id == "grok-bot" %}- **The user decides once, during planning.** Grok Bot has no separate plan mode: write the upgrade plan directly at the project path or `.grok-bot/plans/constitution-upgrade.md` with `planned_by: self`, run `validate`, present the plan in chat, and obtain one explicit approval before executing the phases within approved authority. Escalate only material changes beyond it.{% else %}- **The user decides once, in plan mode.** Put unsettled judgments in the plan, reusing sourced preferences and existing rulings. After approval, run the phases without further questions unless a material change exceeds that authority; Phase 3 asks only for stage decisions the approved plan leaves unresolved.{% endif %}
- **Merge within the user's authority.** Finish with review-clean PRs. The user merges, or authorizes you to; reuse an authorization already given. Review completeness, acceptance status, required project gates, and merge permission stay distinct.
- **Group related work.** Small related phases, stage changes, and patches share one branch and coherent PR by default, with separate commits preserving stage ownership and the code/spec boundary. Split PRs for a meaningful scope, risk, dependency, or owner boundary, not because a phase or stage ended.
- **Commits and PRs.** Branches follow `type/description` (`chore/constitution-upgrade-estimates`, `chore/constitution-upgrade-artifacts`, `docs/constitution-live-verification`). Commit messages and PR bodies are human-written and complete, with body paragraphs on one line each and no AI attribution.

## Step 1: Survey

Run the survey from this skill's directory:

```bash
bun {% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/upgrading-constitution-repos/scripts/survey.ts --root <repo>
```

The survey is read-only. It runs `validate` and `derive`, checks the gates, and lists every legacy artifact with a classification, the patchable entries that name raw artifacts, back-filled estimates, declared recipes, sidecars by surface, and surface globs still pointing into `tech-spec/`. On a legacy `prd/` layout it also reports the layout state, the references `migrate-layout` would rewrite by class, the `.constitution/prd` references outside `.constitution/`, pending fast-lane `Settles:` trailers naming `prd/`, and the post-move validation findings `migrate-layout --dry-run` reports for the would-be migrated tree. Because `validate` stops at STR-008 on that layout, the survey distinguishes a genuine zero-error run from content checks that did not run: for a structured legacy repository it counts and lists the post-move findings as the content errors, and if `migrate-layout --dry-run` refuses it blocks planning because content checks could not run; a markdown-only constitution has nothing to validate until `migrate` converts it. Keep its output for the final comparison; add `--json` for the data in machine-readable form (`validate.content_checks` says whether content checks ran, and `validate.post_move_findings` holds the dry run's findings).

If the verdict is BLOCKED, report the failing gates and stop. `validate` errors other than the STR-008 layout finding—including the post-move validation errors the survey lists for a legacy layout—predate the upgrade and are the owning stage's to fix: report them and stop.

If a prerequisite conversion reports conservation TODOs, inspect each source, destination, and recovery reference. Unsupported substantive records stay unresolved until their owning stage reviews them, so preserve the byte-exact originals in `.constitution-migration-sources-<unique>/` outside `.constitution/` until that review completes, even though conversion succeeded.

{% if harness.id == "claude" %}## Step 2: Plan in plan mode

Plan mode lets you write only its one plan file, so do all of this read-only and put the result there.
{% elif harness.id == "codex" %}## Step 2: Plan

Write one plan file under the project's plan path or `.codex/plans/` before asking for approval; Codex needs no plan-mode switch or special plan file. For approved Claude roles during stage alignment or review, read [Coordinate Codex and Claude](~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md); record each role's runtime and reporting identity, and keep one blocking receive waiter active alongside sends.
{% elif harness.id == "antigravity" %}## Step 2: Plan

Write one plan file under the project's plan path or `.agents/plans/` before asking for approval.
{% elif harness.id == "agy-cloud" %}## Step 2: Plan

Write the plan at the project path or `.agy-cloud/plans/`, with `planned_by: self`; Antigravity Cloud has no separate plan mode. Run `validate`, then ask the user to approve once with `ask_question`. Record rulings and check amendments against the approved scope before execution.
{% elif harness.id == "devin-cloud" %}## Step 2: Plan

Write the plan at the project path or `.devin/plans/`, with `planned_by: self`; Devin has no plan mode. Run `validate`, then ask the user to approve once via a blocking message to the user. Record rulings and check amendments against the approved scope before execution.
{% elif harness.id == "devin-cli" %}## Step 2: Plan

Write the plan at the project path or `.devin/plans/`, with `planned_by: self`; planning runs outside Plan mode, which is read-only. Run `validate`, then ask the user to approve once with `ask_user_question`. Record rulings and check amendments against the approved scope before execution.
{% elif harness.id == "gemini-app" %}## Step 2: Plan

Write the plan at the project path or `.gemini-app/plans/`, with `planned_by: self`; Gemini App has no separate plan mode. Run `validate`, then ask the user to approve once with `ask_question`. Record rulings and check amendments against the approved scope before execution.
{% elif harness.id == "opencode" %}## Step 2: Plan in the Plan agent or Build

Run planning in the `plan` agent or directly in Build. In the Plan agent, write the draft only under `~/.opencode/plan/` (for example `~/.opencode/plan/constitution-upgrade.md`), with `planned_by: self`, and run `validate`; when it is clean, present the plan and ask the user to approve once with the `question` tool. After approval, ask the user to switch to Build, write the approved plan unchanged to the project path or `.opencode/plans/`, and execute the phases within approved scope. Directly in Build, write the plan at the project path or `.opencode/plans/`, run `validate`, ask for approval once with the `question` tool, and execute within approved scope. Record rulings and check amendments against the approved scope before execution; skip planning if the upgrade plan is already approved.
{% elif harness.id == "grok-bot" %}## Step 2: Plan

Grok Bot has no separate plan mode. Write the upgrade plan directly at the project path or `.grok-bot/plans/constitution-upgrade.md` with `planned_by: self`, run `validate`, and when it is clean present the plan in chat and obtain one explicit approval from the user before execution. Record rulings and check amendments against the approved scope; skip planning if the upgrade plan is already approved.
{% else %}## Step 2: Plan in plan mode

Call `enter_plan_mode`; while it is active, the only writable file is the session `plan.md` under `~/.grok/sessions/...`. Do the repository reads first and put the plan there. Skip plan mode if the upgrade plan is already approved.{% endif %}

1. **Build the move map.** For every legacy artifact, apply `references/move-map.md` and record: the artifact, its survey kind, the target `artifact_path`, the readers to repoint, the companion decision, and whether it needs the user's ruling, grouping entries by directory. For `same-name-differs` entries, inspect bounded diffs directly or batch substantial independent comparisons into read-only exploration assignments on available approved models; each assignment distinguishes a code copy that is ahead from planned shape the code lacks. Check their summaries against the files for any entry you'll ask about. Also grep the repository, `guidelines.md` commands and recipes, CI, and scripts for tech-spec paths the survey couldn't see, such as placeholders.
2. **Find pinned-contract candidates.** Shapes two or more active epics depend on: the same sidecar in several epics' flows, identifiers or events named across epics. List them for phase 3; don't mark anything yet.
3. **Find recipe candidates.** Each surface a user or client touches (from the sidecars' surface kinds and the archetype), how it launches locally today, and what could drive it: an existing e2e harness, a CLI, HTTP, a browser controller. List them for phase 3.
4. **Write the phases** (below), putting Phase 0 first and alone when the survey reports a legacy layout, so later phases are planned against the migrated repository with concrete scope, stage ownership, commit order, PR grouping, verification, and the authorized stop boundary. Skip, and say so, any phase with nothing to do. Preserve project verification policy: private work verifies locally by default with remote tests opt-in, outside contributions can justify contribution CI, and repository visibility doesn't establish that model. Test workflows or actions stay separate from release execution; existing owner gates remain binding.
5. **Settle the remaining choices in one exchange.** Cover unresolved move-map rulings (prose contracts, derived tables, planned shape), pinned and recipe candidates, which phases to run, available models, role fallbacks, and a risk-appropriate independent review panel. Cite already settled choices rather than reasking them. Use the harness's approval flow, record the answers and their sources in the plan, and execute from it. Don't introduce a model vendor as a prerequisite.

Carry a compact handoff between stage passes and resumes: role and mode, effective authority and its source, repository and revision, approved delta, preference and ruling pointers, communication channel, current group, next gate, stop boundary, artifact paths, and native task handles. On resume, restore that state and rerun only invalidated readiness checks. Distinguish queued, delivered, and applied instructions where the harness exposes those states. A task amendment doesn't grant host permissions.

## Step 3: Run the phases

Create the branch or branches chosen in the plan from the default branch. Review each PR with `pr-review-fix-loop`, choosing the mode from its complete diff: `documents` for a constitution-only PR, `full` otherwise. Require a successful `validate` for each commit's validation inputs, reusing an unchanged result, and reuse other verification by revision, relevant inputs, environment, and coverage, running only missing or invalidated checks. If a commit would introduce an unexpected new error, stop the affected work and report; owning stages repair upstream decisions through the authorized route.

### Phase 0: Layout (only when the survey reports a legacy `prd/` layout)

A constitution written before v0.1.0 keeps Stage 1 under `.constitution/prd/` with `schema_version: 1`. Framework v0.1.0 renamed Stage 1 to `product/` with schema version 2, and every command except `migrate-layout` stops on the old layout with one STR-008 finding. This phase runs before every other phase, because they all need the current layout; it belongs on its own branch and PR (`chore/constitution-layout-product`), merged before the later phases start. A markdown-only constitution gets this layout-only migration too; converting it to the structured form stays a separate PR afterward, through `migrate`. If the survey reports both `prd/` and `product/`, stop: `migrate-layout` refuses, and the owner resolves the mixture by hand.

{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}
1. **Verify the gates.** The survey's verdict is clear: default branch checked out and clean, no open pull requests, no ticket in progress, and every extra worktree inspected and found free of unmerged work. A layout move under an in-flight epic strands its branch.
2. **Process or rule out pending fast-lane reconciliation.** `Settles:` trailers are immutable git history, so a fast-lane commit after `fast_lane_through` that still names `prd/...` can't be rewritten. Run `reconcile` first when the survey lists any, and re-survey; otherwise state in the plan that the survey found none.
3. **Dry-run and inspect.** Run `bun {{ skills_dir }}/constitution-tooling/scripts/cli.ts migrate-layout --root <repo> --dry-run` (add `--json` for the data). Check each class against the survey's counts: rewritten machine references (stage and directory values in current YAML, completed-epic closeouts, and reconciliation reports including numbered runs, `upstream.prd` keys, `record:` paths, open-decision `blocks`), renamed interview reports, rewritten operational text, preserved historical references, and external references. Completed-epic narrative, evidence, interview contents, changelog prose, spikes, research, commit messages, and trailers stay as they are; a `prd` left in one of those is expected. The dry run also lists post-move validate findings other than STR-008 separately; their errors are pre-existing content errors and block planning until the owning stage fixes them. The goal is no live machine-readable or operational dependence on `prd`, not zero occurrences. Put any surprise in the plan as a ruling.
4. **Migrate.** Run the same command without `--dry-run`, from a clean committed tree. It edits files only and never commits; it renames the directory last, so rerunning after an interruption finishes the migration.
5. **Validate** structured repositories: `validate --root <repo>` must report no new errors, and `derive` no drift the move caused. A markdown-only constitution has nothing to validate yet; confirm the survey reads it as the `product` layout.
6. **Commit `.constitution/` on its own.** One constitution-only commit holding the directory rename, `schema_version: 2`, renamed interview reports, and rewritten references. Don't add semantic stage changelog entries for the rename: the migration changes layout and machine encoding, not product meaning.
7. **Update external operational references in separate non-constitution commits.** The dry run's external references and the survey's `.constitution/prd` hits outside `.constitution/` (scripts, CI, docs, `AGENTS.md`, tests) become `.constitution/product`, each commit leaving the repository's own tests passing. Give the consumer repository's `AGENTS.md` this note in its own commit, adjusting nothing else about it:

   > Framework v0.1.0 / constitution schema v2 renamed Stage 1 from `prd` to `product`. Current operational references use `.constitution/product/`. Historical evidence, completed-epic narratives, interview contents, commit messages, and git history may still mention `prd`; do not rewrite those historical records. A live machine-readable `prd` reference on a current branch indicates an incomplete layout migration.

8. **Review the PR** with `pr-review-fix-loop` in `full` mode, since the diff mixes `.constitution/` with code and docs. The PR body lists the classified dry-run summary, the preserved historical references and why they stay, and the external references updated.

After the PR merges, re-run the survey: the layout reads `product`, schema version 2, and the later phases proceed.

### Phase 1: Estimates (only when the survey lists back-filled estimates)

Run `migrate --repair-estimates --root <repo>`. It marks the listed epics `estimate_source: backfilled` in place and prints them. Add a patch entry to `tasks/changelog.yaml` saying the estimates were marked so calibration excludes them. Commit, and confirm `validate` shows no TSK-015 and that the `INFO-CAL` line counts only planned estimates.

### Phase 2: Artifacts into the code

Work group by group, following `references/move-map.md`: a code commit, a Stage 3 tech-spec constitution commit, and a Stage 4 patch commit. The owning stage performs its approved bounded delta without repeating settled design.

{% if harness.id == "gemini-app" %}Perform each code group in a bounded main-conversation pass using its move-map entries, exact readers, constraints and focused checks. Keep constitution edits separate.{% elif harness.id == "opencode" %}Handle tiny mechanical groups directly. For a substantial independent code group, dispatch a fresh `general` child session with `subagent` and a self-contained brief giving the revision, move-map entries, exact readers, constraints, expected outcome, focused checks, and the instruction not to touch `.constitution/`, commit, push, or delegate further; `subagent` has no per-call model selector, so record the approved agent profile. Workers share the checkout and return their report in the final message; wait on the `<subagent>` completion notice without polling and make the commit yourself.{% elif harness.id == "grok-bot" %}Handle tiny mechanical groups directly. For a substantial independent code group, dispatch a fresh `pig-subagent` editing worker (`agent()` with `bash`, `edit`, `write` + read tools, `cwd` set to the checkout, and `PIG_WF_SCRATCH` under `.grok-bot/pig-scratch/`) with a self-contained brief giving the revision, move-map entries, exact readers, constraints, expected outcome, focused checks, and the instruction not to touch `.constitution/`, run git write/commit/push commands, or delegate further; verify and make the commit yourself.{% else %}Handle tiny mechanical groups directly. For a substantial independent code group, assign a worker on the plan's available model through native delegation or a chosen adapter, giving it the revision, move-map entries, exact readers, constraints, expected outcome, focused checks, and the instruction not to touch `.constitution/` or delegate further; the worker completes routine formatting, types, and focused behavior checks.{% endif %} Prefer public-interface behavior evidence and existing coverage over isolated unit tests or a test quota. Express meaning in names, types, structure, and invariants; ordinary comments are rare, with TSDoc-style API contracts and licenses exempt.{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" %} A `devin-cli` worker runs headless per [Run Devin CLI headless](~/.{{ harness.id }}/skills/constitution-tooling/references/devin-cli-headless.md).{% endif %}

After the last group:

- Run `render` and check that the waves didn't change in a way the plan didn't expect; new `scope.paths` can make two epics overlap.
- Run `derive`. If it reports DRV-001 or DRV-002 drift, run `derive --write` and commit that as its own constitution commit.
- Confirm that `validate` shows no TS-008 or TSK-017 for the groups you moved, and no new errors.

At the planned PR boundary, the PR body lists the executed move map, every ruling applied, and before and after warning counts.

### Phase 3: Live verification and pinned contracts (Stage 3 Evolution pass)

Run `specifying-technical-implementation` in Evolution mode, decisions pass, with the recipe and pinned candidates from the plan as its delta. Stage 3 owns these decisions; pass it the approved rulings and continuation authority.

- A recipe that runs today is `exists: true`. One the project can't run yet is `exists: false` and needs an owning ticket: check existing owners and outstanding obligations first, then run `planning-engineering-execution` for any needed Stage 4 patch in its own commit.
- Declare recipes only. Don't add `live_probe` to existing tickets: a ticket gains a probe when Stage 4 next plans it, and only when its tests can't exercise the surface faithfully.
- Mark the confirmed shared shapes `pinned: true`, with their entities and fields in the companion markdown.

## Step 4: Report

Re-run the read-only survey for comparison, identifying the upgrade's own branch and PR as expected execution state rather than claiming the initial readiness gates still pass while that work is open. Report to the user:

- the pull requests, phases grouped in each, and their review outcome
- the before and after counts for TS-008, TSK-017, and TSK-015
- recipes declared and their `exists` state
- contracts pinned
- every ruling applied
- unresolved conservation TODOs and the retained recovery-source location, when conversion required them
- anything skipped, with the reason
- the next authorized action and stop boundary: merge any split PRs in dependency order, then Stage 4 can cite the recipes when it next plans tickets whose tests can't exercise a surface, and the next wave's step 0 can rely on the pinned contracts

When merging is already authorized, use the agreed merge skill in dependency order; otherwise stop with the reviewable result and the permission still needed.

## Resources

- `scripts/survey.ts`: the read-only survey; run before planning and again at the end.
- `references/move-map.md`: the Stage 1 layout migration classification, then where each kind of legacy artifact goes, what to sweep with it, and the commit order.
