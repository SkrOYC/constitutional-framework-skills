---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  companion: {{ metadata.companion | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}# Upgrade a repository's constitution

Use this workflow to upgrade one project's `.constitution/` between waves. Coordinate the decisions, stage changes, reviews, and authorized merges. For a survey-only or planning-only request, stop at the requested result.

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}Use the parent of this skill's `Base directory: <dir>` as `<skills-root>`.

{% elif harness.id == "gemini-app" %}Use the absolute `dist/gemini-app/` directory as `<skills-root>` in a rendered checkout. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing files with `get_skill_resources(name="user:<skill>", filenames=[...])`. Request the survey, CLI, library modules, and schemas from `user:constitution-tooling` together by their exact listed names. Reuse the files on disk if inline output truncates. Follow [Gemini App cloud delegation]({{ skills_dir }}/constitution-tooling/references/gemini-app.md) for independent checkouts and review.

{% elif harness.id == "agy-cloud" %}Use the parent of this skill's `[Skill directory: <dir>]` as `<skills-root>`. Use `.agents/skills/` for a project installation or `dist/agy-cloud/` for a rendered checkout. Load managed skills with `lookup_skill` or `lookup_skills`. Fetch missing files with `get_skill_resources(name="<skill>", filenames=[...])`. Follow the [Antigravity Cloud reference]({{ skills_dir }}/constitution-tooling/references/agy-cloud.md), including its Bun compatibility check.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use `~/agent-data/workflows`, `.grok-bot/skills`, or `dist/grok-bot/` as `<skills-root>` for a user installation, project installation, or rendered checkout, respectively. Read bundled files directly. Follow the [Grok Bot reference]({{ skills_dir }}/constitution-tooling/references/grok-bot.md).

{% endif %}Read [operational principles]({{ skills_dir }}/operational-principles/SKILL.md), [verification principles]({{ skills_dir }}/verification-principles/SKILL.md), and [record ownership and evidence]({{ skills_dir }}/constitution-tooling/references/records.md). Read [engineering principles]({{ skills_dir }}/engineering-principles/SKILL.md) when the changes require engineering judgment. This includes compatibility claims in documents, artifact moves, contract changes, and verification commands. Consult `domain-expertise` for the declared domains relevant to those decisions.

## Confirm the target and survey it

Resolve and state the absolute path of the one repository the operator named before running any command there. Clarify an ambiguous target. Never inspect an excluded repository, even with read-only commands. An installed framework or an existing `.constitution/` alone doesn't authorize an upgrade.

Use Bun with `Bun.YAML`, Git, and the GitHub CLI (`gh`). Replace `REPO` with the confirmed absolute path. Run the read-only tooling survey and retain its output for comparison.

```bash
bun {{ skills_dir }}/constitution-tooling/scripts/survey.ts --root "REPO"
```

Add `--json` for the inventory, including `gates.unknown_checks`, `validate.content_checks`, `validate.post_move_findings`, and `derive.status`. A successful process exit alone doesn't establish readiness. Run other tooling commands as `bun {{ skills_dir }}/constitution-tooling/scripts/cli.ts COMMAND --root "REPO"`, replacing `COMMAND` with the operation and its flags.

Stop on a `BLOCKED` verdict or a failed or unknown readiness check. Report the evidence and who can clear the blocker. Repeat the survey after resolution.

- Require a clean default branch, no open pull requests (PRs), and no wave, epic, or ticket in progress. Inspect active plans and every extra worktree. Unmerged work, dirty or unreadable worktrees, and failed Git or GitHub checks block the upgrade. Preserve `blocked_tickets` and their prerequisites.
- Check the fast-lane watermark and pending `Settles:` trailers. A pending settlement naming `prd/` requires owner resolution before the move. Git history is immutable. The current `reconcile` command refuses the legacy layout. Don't move the layout to bypass this check.
- If both `prd/` and `product/` exist, have the owner resolve the mixed layout. For a legacy `prd/` tree, `STR-008` means normal validation stopped before checking content. Require a successful `migrate-layout --dry-run`. For structured records, use validation on the simulated tree.
- Route any other validation errors, including errors on the simulated tree, to the owning stage before planning. Confirmed Markdown-only records need conversion before structured validation. Investigate a missing `constitution.yaml` with YAML records instead of assuming the project needs conversion.
- The survey skips `derive` until the layout is current and Stage 3 has structured records. Include confirmed drift (exit 1) in the plan. A failed check blocks planning.

## Plan the upgrade

Use the survey to decide which phases apply. Record skipped work and why. If the operator already approved a plan, verify its revision, scope, and assumptions and reuse it. Otherwise, prepare one plan and obtain approval before making changes.

{% if harness.id == "claude" %}Use plan mode. Keep repository work read-only and write only the session's plan file.
{% elif harness.id == "codex" %}Write one plan under the project's plan path or `.codex/plans/`. For approved Claude roles, follow [Coordinate Codex and Claude]({{ skills_dir }}/constitution-tooling/references/codex-claude-bridge.md). Record each role's runtime and reporting identity. Keep one blocking receive waiter active alongside sends. Never poll the outer wrapper during a bridge receive. Keep `functions.exec` and its pending `write_stdin` blocked for the receive window. If the wrapper yields a cell ID, use one blocking `functions.wait` for the remaining window. Don't check status or send commentary during a quiet receive.
{% elif harness.id == "antigravity" %}Write one plan under the project's plan path or `.agents/plans/`.
{% elif harness.id == "agy-cloud" %}Write the plan at the project path or under `.agy-cloud/plans/` with `planned_by: self`. Use `ask_question` for approval. Antigravity Cloud has no separate plan mode.
{% elif harness.id == "devin-cloud" %}Write the plan at the project path or under `.devin/plans/` with `planned_by: self`. Use a blocking message to the operator for approval. Devin Cloud has no separate plan mode.
{% elif harness.id == "devin-cli" %}Write the plan at the project path or under `.devin/plans/` with `planned_by: self`. Stay outside read-only Plan mode. Use `ask_user_question` for approval.
{% elif harness.id == "gemini-app" %}Write the plan at the project path or under `.gemini-app/plans/` with `planned_by: self`. Use `ask_question` for approval. Gemini App has no separate plan mode.
{% elif harness.id == "opencode" %}Use the Plan agent or work directly in Build. Record `planned_by: self` and use `question` for approval. In Plan, write only under `~/.opencode/plan/` and keep all assignments read-only. After approval, ask the operator to switch to Build. Copy the approved plan unchanged to the project path or `.opencode/plans/`. In Build, write directly to that destination.
{% elif harness.id == "grok-bot" %}Write the plan at the project path or `.grok-bot/plans/constitution-upgrade.md` with `planned_by: self`. Present it in chat for explicit approval. Grok Bot has no separate plan mode.
{% else %}Use `enter_plan_mode`. Read the repository first. During plan mode, write only to the session's `plan.md` under `~/.grok/sessions/...`.
{% endif %}
1. **Map artifacts.** Follow the [move map](references/move-map.md) for each survey entry. Group by directory. Name each source, classification, target `artifact_path`, reader, companion, owner, ruling, and source of authority. Search code, scripts, workflows, `guidelines.md`, and recipes for references the survey missed, including placeholders.
2. **Compare divergent copies.** Inspect `same-name-differs` entries. Determine whether code has advanced or the specification describes unbuilt behavior. Use read-only exploration for substantial independent comparisons when authorized. Verify any disputed difference against the files.
3. **Identify shared contracts and verification needs.** Find shapes, identifiers, and events that multiple active epics depend on. List each user or client surface, how it launches, and what can exercise it. Keep candidates separate from decisions.
4. **Sequence the work.** Give each phase a scope, stage owner, commit order, PR group, evidence requirements, and stop boundary. Run a required layout migration first and separately. Plan later changes against the migrated records. Group small related changes unless risk, dependencies, scope, or ownership require separate PRs.
5. **Settle choices together.** Cite prior rulings and sourced preferences. Present open artifact, recipe, and pinning choices with the proposed phases, available models, fallback roles, and independent review coverage. Confirm authority for publication and merging separately. Record answers and their sources.

Check the applicable `validate` result before approval. For legacy and Markdown-only trees, apply the survey rules for content checks. An upgrade plan isn't an epic plan. After approval, continue within scope. If a material change exceeds that authority, hold only dependent work and seek a ruling before amending the plan.

## Coordinate the phases

Start each planned branch from the verified default branch. Use `type/description` names such as `chore/constitution-upgrade-artifacts`. Keep code changes separate from constitution changes. Preserve each stage's ownership in separate commits, even within one PR. Write complete commit messages and PR bodies without AI attribution. Keep each body paragraph on one source line.

For each assignment, give the outcome, revision, approved solution, owned and excluded paths, relevant records, expected proof, escalation route, and stop condition. Name the required skill and instruct the assignee to load it in a fresh context. Don't read or reproduce another role's procedure to prepare its brief. Leaf agents never delegate or run Git writes, including commits and pushes. Hold unplanned decisions for a ruling. When the host assigns a role directly to you, load its skill in a separate bounded pass and report the loss of isolation. Self-review never satisfies independent review.

Keep the effective authority and its source, role, mode, repository, revision, approved changes, rulings, communication channel, task handles, artifacts, next check, and stop boundary across handoffs. On resume, verify the recorded state and rerun invalidated checks. Distinguish queued, delivered, and applied instructions when the host exposes those states. A changed assignment grants no additional host permissions.

### Move the legacy layout

For a legacy `prd/` tree, reserve a dedicated branch and PR such as `chore/constitution-layout-product`. Recheck readiness before branching. Follow the [layout migration reference]({{ skills_dir }}/constitution-tooling/references/layout.md) and the move map.

1. Inspect `migrate-layout --dry-run --json` against the survey. Compare machine references, report renames, operational text, historical records, external references, and post-move findings. Resolve unexpected rewrites before applying them.
2. On a clean committed tree, run `migrate-layout` without `--dry-run`. The tool writes files and renames the directory last. It never commits. If interrupted, inspect the changes before resuming.
3. For structured records, require `validate` to pass and check `derive` for new drift where Stage 3 exists. For Markdown-only records, confirm the new directory and preserved contents.
4. Commit the layout change under `.constitution/` alone. Include schema version 2 for structured records and the prescribed interview report renames. Keep historical contents intact. The move changes no stage decision and needs no semantic changelog entry.
5. Correct live references outside `.constitution/` in separate commits, keeping project tests passing. In a dedicated `AGENTS.md` commit, explain the schema v2 rename from `prd` to `product`. Require live paths to use `.constitution/product/` and preserve historical evidence, interview contents, completed narratives, commit messages, and trailers.
6. Report the classification counts and explain what stayed unchanged. Complete independent review and an authorized merge before starting subsequent work. Survey the merged default branch again.

### Convert Markdown records

For a confirmed Markdown-only project with the `product/` layout, use a separate branch, worktree, and PR. Follow [Survey and migrate a project]({{ skills_dir }}/constitution-tooling/SKILL.md#survey-and-migrate-a-project) and run `migrate`. Compare each item in `.constitution-migration-report.md` with its source and destination, including partially recognized fields.

Preserve the byte-exact originals under `.constitution-migration-sources-<unique>/` outside `.constitution/`. Route unsupported records to their owning stages. Keep the recovery files and report until all conservation tasks are resolved. Require successful validation, independent review, and authorized merge. Survey the merged records before relying on the inventory for later phases.

### Repair estimates

Ask Stage 4 (`planning-engineering-execution`) to distinguish missing estimates on active epics from backfilled estimates on completed epics. Both can produce `TSK-015`. For authorized repairs on completed records, run `migrate --repair-estimates` and inspect every changed `estimate_source: backfilled`. Never copy actuals into planned estimates.

Have Stage 4 record the patch in `tasks/changelog.yaml`. Check that `validate` clears the affected warnings and `INFO-CAL` counts only planned estimates. Route missing active estimates to Stage 4 for independent estimation.

### Move artifacts and update their readers

Apply one approved group from the move map at a time. {% if harness.id == "gemini-app" %}Keep `.constitution/` unchanged during code work. Update the named readers and verify behavior through the relevant public interfaces.{% else %}For each substantial code group, assign a bounded upgrade milestone to a fresh worker. Instruct the worker to load `implementing-milestones`, preserve `.constitution/`, update the named readers, and verify behavior through the relevant public interfaces. Handle small mechanical groups directly. Verify the returned changes before committing.{% endif %}

{% if harness.id == "gemini-app" %}Perform each code group in a separate main-conversation pass with `implementing-milestones`. Only the main conversation writes project files. Use fresh generalists with independent pinned checkouts for read-only analysis and review. Verify publication authority and the remote revision before review.
{% elif harness.id == "opencode" %}In Build, use `subagent` with `agent: "general"` for editing or commands. Reserve `explore` for read-only research without commands. Supply absolute paths, record the approved agent profile and `sessionID`, and wait for the final `<subagent>` notice without polling. The child shares the checkout, uses the configured model, and reports in its final message.
{% elif harness.id == "grok-bot" %}Use `pig-subagent` with `agent()`, read tools, `bash`, `edit`, and `write`. Set `cwd` to the absolute checkout path and `PIG_WF_SCRATCH` under `.grok-bot/pig-scratch/`. Prohibit Git writes. Require a final report for escalations. Use a fresh reviewer for every review and re-review.
{% elif harness.id == "devin-cloud" %}Use `run_subagent` on the shared VM with `subagent_general` for editing or commands. Reserve `subagent_explore` for read-only research without commands. If `run_subagent` is absent, handle each group in a separate lead pass and record the affected roles in the plan's execution state. Only independent review can use the approval-gated child session described in `pr-review-fix-loop`. Never start a worker VM.
{% elif harness.id == "devin-cli" %}Use `run_subagent` with `subagent_general` for editing or commands. Reserve `subagent_explore` for read-only research without commands. The interactive session owns all commits. Wait for completion notifications or use a blocking `read_subagent` call without polling.
{% elif harness.id == "agy-cloud" %}Use `invoke_subagent` with `Workspace: "inherit"` and `Model: "inherit"` unless the operator approves a different model. Enable write tools for commands, disable nested delegation, and wait for notifications without polling. Keep concurrent writers in distinct worktrees and pass absolute paths.
{% elif harness.id == "antigravity" %}Use `invoke_subagent` with fresh context and the approved model. Check the exposed role controls. A reviewer who needs command execution must still leave project files unchanged.
{% elif harness.id == "codex" %}Use fresh Codex sessions with `fork_turns: "none"` for native assignments. Use the bridge only for approved Claude roles.
{% elif harness.id == "claude" %}Use the Agent tool with a fresh, non-forked session and an approved model.
{% else %}Use fresh native assignments or the approved adapter with the model recorded in the plan.
{% endif %}{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" %}
For approved Devin CLI leaves, follow [Run Devin CLI headless]({{ skills_dir }}/constitution-tooling/references/devin-cli-headless.md). Inspect stderr for rejected tool calls even when the process exits successfully.
{% endif %}
Follow the stage order in the move map. Use `defining-product-requirements` for changes to the product surfaces, `specifying-technical-implementation` for sidecars and commands, and `planning-engineering-execution` for epic ownership. Refer changes to logical boundaries to `designing-solution-architecture`. For a bounded correction, have the owning stage authorize the exact decision and records before assigning `patching-constitution`. Keep substantive changes and surface declarations with the owning stages.

After the last group, have Stage 4 run `render` if tasks exist. Check wave order, ownership conflicts, and prerequisites against the plan. Run `derive` if Stage 3 exists. For approved `DRV-001` or `DRV-002` drift, run `derive --write` in a separate constitution commit. Report `DRV-003` for investigation. Check that `validate` clears `TS-008` and `TSK-017` for the migrated groups without introducing errors.

### Define verification recipes and pin shared contracts

Run the decisions pass of `specifying-technical-implementation` in Evolution mode with the approved candidates, rulings, and continuation authority. Stage 3 owns these decisions.

- Mark a runnable recipe `exists: true`. For a missing recipe, settle the design in Stage 3 and check outstanding obligations and active owners.
- If the project has a plan, follow the [commit order for prerequisites](references/move-map.md#assign-changes-and-commits). Stage 4 commits any missing owner ticket first, using a working verification command from `guidelines.md`. Stage 3 then commits the recipe with `exists: false` and the ticket ID in `owner` (`TS-002`). Validate each commit before Stage 4 adds dependent tickets.
- Leave `live_probe` off existing tickets. Stage 4 adds a probe when it next plans a ticket whose tests can't exercise the surface faithfully.
- Set `pinned: true` only for confirmed shared contracts. Record their entities and fields in the companion Markdown.

## Review, merge, and report

Require successful `validate` evidence for each structured commit. Reuse checks only when their revision, relevant inputs, environment, and coverage remain applicable. Stop affected work on unexpected errors. Respect owner-required checks. Private work defaults to local verification, with remote tests by agreement. Confirm the contribution model before adding contribution checks. Keep test workflows separate from release execution.

At each approved PR boundary, use `commit-push-open-pr` within publication authority. Include the executed move map, rulings, and changes in warning counts. Run `pr-review-fix-loop` on the complete diff. Use `documents` when every changed path is under `.constitution/` and `full` otherwise. Require independent review of each PR and verification of behavioral repairs. Keep review coverage, acceptance, required checks, and merge permission distinct.

Use the agreed merge strategy in dependency order only when authorized and all required checks and reviews pass. Reuse permission already granted. Otherwise, report the reviewable result, remaining blocker, and next authorized action. Don't start work that depends on an unmerged prerequisite.

Repeat the read-only survey for comparison. Identify any open upgrade branch and PR in the results. Don't claim that the initial readiness checks pass while upgrade work remains open. Report the PRs and phases, revisions, review outcomes, before and after counts for `TS-008`, `TSK-017`, and `TSK-015`, recipe availability, contract pins, and rulings. Include skipped work, unresolved conservation tasks, saved source locations, and the next owner and stop boundary.
