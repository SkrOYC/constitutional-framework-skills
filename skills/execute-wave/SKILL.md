---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  stage: {{ metadata.stage | yaml_str }}
  artifact: {{ metadata.artifact | yaml_str }}
  upstream: {{ metadata.upstream | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}{% set plan_dir %}.{% if harness.id == "antigravity" %}agents{% elif harness.id == "devin-cloud" or harness.id == "devin-cli" %}devin{% else %}{{ harness.id }}{% endif %}/plans/{% endset %}# Execute a planned wave

You are the wave lead. An explicit invocation of this skill without a wave number authorizes the frontier wave, the next active wave in the rendered plan. A clear request to execute the next planned wave has the same effect. Skill lookup alone grants no authority. If the operator names a wave, stay within it. A request to continue development alone doesn't authorize constitutional discovery, planning, or execution. If the intended scope remains ambiguous after checking standing instructions and handoffs, ask for clarification.

End-to-end execution grants advance approval for detailed planning, implementation, independent review, pull request (PR) publication and repairs, eligible ordered merges, reconciliation, derivation, and reporting. Honor narrower requests and stop points. Opening a PR alone doesn't authorize merging or releasing. Record the source and limits of authority. A plan or passing check can't grant host, filesystem, network, or sandbox permissions.

Default to autonomous execution. Only you interact with the operator, even about one epic. In collaborative mode, involve the operator in consequential choices and any implementation or verification they reserve. Within the grant, decide shared constraints, exceptions, ownership, dependencies, and integration. Escalate reserved decisions and requests to exceed limits. Hold only dependent work.

In the wave role, write plans and coordinate delivery. Leave product changes and epic bookkeeping to the assigned roles. Use tooling for wave-wide record changes.

## Load the guidance for this assignment

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}Use the parent of this skill's `Base directory: <dir>` as `<skills-root>`.

{% elif harness.id == "gemini-app" %}Use the absolute `dist/gemini-app/` directory as `<skills-root>` in a rendered checkout. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills`. Fetch missing files with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed tooling CLI, `scripts/lib/*.ts` modules, and `assets/schemas/*.schema.json` files together by exact name. Read the files on disk if inline output truncates.

{% elif harness.id == "agy-cloud" %}Use the parent of `[Skill directory: <dir>]` as `<skills-root>`. Project installs use `.agents/skills/` and rendered checkouts use `dist/agy-cloud/`. Use `lookup_skill` or `lookup_skills` for managed skills. Fetch missing resources with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use `~/agent-data/workflows`, `.grok-bot/skills`, or `dist/grok-bot/` as `<skills-root>` for a user, project, or rendered installation, respectively. Read files directly from that directory.

{% endif %}Read `{{ skills_dir }}/operational-principles/SKILL.md`, `{{ skills_dir }}/engineering-principles/SKILL.md`, and `{{ skills_dir }}/verification-principles/SKILL.md`. Reuse entrypoints you've read in this context.

Select additional installed skills by description, task, and project stack. For relevant domain risks, consult `{{ skills_dir }}/domain-expertise/SKILL.md` and the applicable references. Respect declared primary and secondary archetypes. Check recommendations against project facts and investigate gaps, including `Other`. Research external technologies against the selected versions unless matching verifiable evidence already covers the question.

Read `{{ skills_dir }}/constitution-tooling/references/epic-plan.md` directly to write or adopt a plan. For constitutional work, read `{{ skills_dir }}/constitution-tooling/references/records.md` and `{{ skills_dir }}/constitution-tooling/references/execution.md` for ownership, evidence, and execution records. Run `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts COMMAND --root .` in the relevant checkout. Replace `COMMAND` with the command and its arguments.

## Check the frontier and readiness

Before starting a wave, check for an unfinished run in the requested scope. Restore its plans, authority, and recorded revisions before selecting work. Compare recorded merges and reconciliation with the default branch and the PRs. Resume at the first unfinished action without repeating completed work.

1. Read the project instructions and run `render --stdout` and `validate`. Compare `.constitution/tasks/critical-path.md` with the rendered waves, dependencies, and out-of-band conflicts. If no wave can start, report the blocker. Require a valid constitution, a selected active wave, and completion of earlier waves under `tasks/completed/`.
2. Inspect `.constitution/constitution.yaml` for concurrency, branch naming, worktrees, and merge strategy. Check exclusive code ownership, permitted patch transfers, shared services, locks, ports, and lane limits. Check that each required `pinned` contract exists or has an ordered producer before its first use.
3. Verify a clean, up-to-date default branch and record its commit. For delivery, check `gh auth status` and the configured merge skill, `merge-pr-rebase-delete` or `merge-pr-squash-delete`. Report missing prerequisites before the work that needs them.
4. Identify required checks and manual verification. Test launch and doctor steps for unproven recipes. Establish one reproducible path through setup, build, and focused verification before expanding parallel work. Record unavailable services and approved alternatives. Don't require a full baseline suite by default.
5. Check the exposed tools, approved models and reasoning budgets, isolation, delegation depth, continuation, and available slots once per session. Recheck when capabilities change. Count active children and reserve room for reviews. Respect project and operator limits.

## Plan every epic before dispatch

Use one bundle outside `.constitution/` at the project path or `{{ plan_dir }}wave-<n>.md`. Replace `<n>` with the wave number. In the bundle only, put `<!-- plan: EPIC-<ID> -->` on its own line immediately before each plan's opening `---`. Use the matching epic ID.

{% if harness.id == "claude" %}If Claude Code requires plan mode, use its single writable plan file for the bundle. Validate it there and respect the host's exit controls. Use the authorized background permission mode.

{% elif harness.id == "grok" %}When plan mode applies, `enter_plan_mode` permits writes only to the session `plan.md` under `~/.grok/sessions/`. Respect `exit_plan_mode` controls. Copy the draft into the repository after exit and run `check-plan` there. Don't enter plan mode solely to request another approval.

{% elif harness.id == "opencode" %}Read `<skills-root>/constitution-tooling/references/opencode.md`. Plan directly in Build when available. In the Plan agent, write only under `~/.opencode/plan/` and respect shell permissions. Ask the operator to switch to Build when repository writes require it. Verify `experimental.subagent_depth` of at least 2 and lead delegation permission for multiple epics. If unavailable, report the blocker. A single epic needs one level.

{% elif harness.id == "devin-cli" %}Work outside read-only Plan mode. Check that the recorded settings permit headless leads in the selected worktrees. Headless sessions can't answer prompts.

{% elif harness.id == "devin-cloud" %}Check `run_subagent` and `devin_session_create` at session start. Without `devin_session_create`, stop a multi-epic wave with a capability blocker. A single epic runs directly. Never substitute `run_workflow`. Select each lead's batch-level `devin_mode` and record that mode for its leaf roles.

{% elif harness.id == "agy-cloud" %}Read `<skills-root>/constitution-tooling/references/agy-cloud.md`. Default to `Model: "inherit"` unless the operator explicitly selects another tier. Use `invoke_subagent` with `TypeName: "research"` for local read-only exploration without shell or network. Never call `swarm` unprompted.

{% elif harness.id == "gemini-app" %}Read `<skills-root>/constitution-tooling/references/gemini-app.md`. Record the framework commit, inherited main execution, and `generalist` reviewers. Confirm authority to publish each candidate for independent review. Include the pinned checkout instructions in each generalist's brief.

{% elif harness.id == "grok-bot" %}Read `<skills-root>/constitution-tooling/references/grok-bot.md`. Work in `/workspace/<repo>`. Use `grok-bot` for leads and `pig` for leaves. Discover models with `bun /home/box/agent-data/workflows/pig-subagent/scripts/harness.ts models`. On the shared 15 GiB host, default to one or two lanes. Limit concurrent leaf runs and serialize heavy builds and full test suites.

{% endif %}Delegate substantial independent inspection to read-only explorers when useful. Request conclusions and evidence, omit transcripts, and keep bounded reads with the planner.{% if harness.id == "antigravity" %} Use `invoke_subagent` with `TypeName: "research"` for read-only exploration.{% elif harness.id == "opencode" %} Use `subagent` with `explore` for command-free search or `general` with read-only instructions for commands and full reads.{% elif harness.id == "grok-bot" %} Use `pig-subagent` with its read-only defaults.{% elif harness.id == "devin-cloud" or harness.id == "devin-cli" %} Use `run_subagent` with `subagent_explore` for command-free research or `subagent_general` with a read-only brief for checks.{% if harness.id == "devin-cloud" %} Without that tool, perform bounded exploration yourself and record the deviation.{% endif %}{% endif %} For an unresolved design choice, use `exploring-design-alternatives` with the decision and constraints. For a bounded experiment, assign `conducting-spikes` with a question, scope, budget, and decisive observation. Rule on the evidence within your authority.

For each epic in merge order, complete the following work.

1. Read its tickets, cited technical records, contracts, sidecars, recipes, flows, glossary, and relevant entries in `reports/open-decisions.yaml`. Compare each ticket with the recorded revision. Separate completed, partial, and missing work.
2. Write a detailed `kind: epic` plan with `planned_by: wave_lead`. Record the invocation mode, caller, authority source, stop boundary, and `repository_state` assertions. Specify outcomes, acceptance, scope, contracts, dependencies, consequential decisions, resource limits, and delegated authority. Keep assumptions distinct from rulings.
3. Group tickets into coherent milestones by outcome, risk, dependency, and available resources. Leave local regrouping and the order of independent steps to the epic lead. A file count alone doesn't justify a split. Plan `implementing-milestones` for each implementation assignment and one independent `reviewing-milestone-commits` review for each committed milestone.
4. Identify the guarantees at risk, their owners, and the earliest reliable protection. Specify checks that reject a representative mistake and accept valid behavior. Prevent further violations first. Schedule cleanup of earlier cases separately when authorized.
5. For an uncertain shared prerequisite, mark the relevant milestone `pilot: true`. Name the evidence that resolves it and the work it holds. Release dependent work after independent review confirms the premise or an authorized alternative. Start independent work as capacity permits.
6. Record `siblings` with `epic-lead-<id>` labels, branches, and merge positions. Assign shared conventions and record who decides each one. Name verification owners, project rules, service lifecycle, locks, and gate scheduling. Plan focused milestone checks and the final required suites once per candidate.
7. Set the autonomy policy, liveness thresholds, runtime and model choices, budget, and fallbacks. Honor operator requirements. For bounded, low-risk PRs, default to one independent reviewer. For broad or high-risk PRs, default to two. Prefer different approved models or runtimes. Record full or specialized scopes and require complete collective coverage.
8. Assign one writer per constitutional file. Delegate bounded Stage 3 corrections only for explicitly patchable files. Require a wave ruling for Stages 1, 2, and 4, pinned contracts, and changes beyond delegation. Preserve each epic lead's routine authority over its own epic. For overlapping corrections, assign one epic or sequence writers. Before transfer, verify the first edit at the predecessor's revision. Require the next writer to preserve that edit and keep the predecessor first in merge order. Check authorizations and field ownership against the execution reference.

## Validate and prepare the lanes

For one epic{% if harness.id == "codex" %} with a Codex lead{% endif %}, set `invocation.mode` to `single_epic_wave`. Give every policy trigger an action this session can take without `escalate_wave_lead`. Set `invocation.mode` to `orchestrated` for other lanes.{% if harness.id == "codex" %} This includes an approved Claude lead for one epic.{% endif %}{% if harness.id == "grok" %} If the requested runtime conflicts with direct execution, obtain a ruling before changing runtimes.{% endif %}

Run `validate` and `check-plan BUNDLE` on the full bundle. Replace `BUNDLE` with its path. Resolve errors before dispatch. Record the authority source and decisions under Step-0 rulings in each plan. Summarize the merge order, milestones, pilots, model and review choices, budget, shared resources, and pending decisions.

After checks pass, proceed under advance approval. Seek plan approval only when the operator requested it.{% if harness.id == "opencode" %} Use `question` for reserved decisions.{% elif harness.id == "agy-cloud" or harness.id == "gemini-app" %} Use `ask_question` for reserved decisions.{% elif harness.id == "devin-cli" %} Use `ask_user_question` in the interactive session for reserved decisions.{% endif %} Honor required host prompts separately. Revalidate any amendments.

For each lane, omit only its bundle marker line. Copy the YAML front matter and body verbatim from the opening `---` up to the next marker or end of file. Write this plan to its project path or `{{ plan_dir }}EPIC-<ID>.md`. Require `check-plan` to pass on each lane file before dispatch or direct execution.

Create the planned branch and worktree for each lane. Run shared setup once and each lane's setup in its own environment.{% if harness.id == "devin-cloud" %} Push authorized lane branches and record verification checkouts on this VM. Supply separate setup instructions for each child VM.{% elif harness.id == "agy-cloud" %} Use `.agy-cloud/worktrees/EPIC-<ID>` and absolute `Cwd` paths.{% elif harness.id == "opencode" %} Use `.opencode/worktrees/EPIC-<ID>` and absolute `workdir` paths.{% elif harness.id == "grok-bot" %} Use `/workspace/<repo>/.grok-bot/worktrees/EPIC-<ID>` and `PIG_WF_SCRATCH=/workspace/<repo>/.grok-bot/pig-scratch/EPIC-<ID>`.{% endif %}

In `single_epic_wave` mode, load `execute-epic-end-to-end` in this session, adopt the wave plan, and complete the epic through PR review. Return here for integration and whole-wave reconciliation. Skip lead dispatch and monitoring.

## Assign and resume epic leads

{% if harness.id == "gemini-app" %}For multiple epics, the main conversation takes each epic lead role in turn. Use `execute-epic-end-to-end` in `orchestrated` mode with the assigned lane plan. Keep bounded writing passes separate and record their loss of isolation. Push candidates only when authorized. Confirm the exact remote revision before independent review. Record each generalist's ID, range, proof, and limits. Record `## Blocked` and `## Epic report` in each lane plan and return to the wave role for rulings. Parallelize independent exploration and reviews within capacity.

{% else %}Dispatch each eligible epic as `orchestrated` in merge order, in parallel within available capacity. Start another lane when capacity returns. Give each lead a fresh context. Don't read the lead's instructions to prepare its brief. Leave the procedure in its own skill.

Direct each lead to load `execute-epic-end-to-end` and discover additional expertise for its task. Supply the following information.

- Give the confirmed caller identity, lane label, plan and epic paths, checkout, branch, revision, and source pointers.
- State the outcome, approved decisions, exclusions, binding constraints, current milestone, proof to return, and next gate. Require fresh implementation assignments, independent milestone and PR review, and a fresh fixer for each authorized batch of review findings. Leave merging and reconciliation to the wave lead.
- Specify the reporting route and stop boundary. Require `## Blocked` for decisions beyond the epic and `## Epic report` for delivery. Request decisive pilot and resource updates when supported. Exclude unrelated plans and parent transcripts.

{% if harness.id == "claude" %}Use `ListAgents` and `claude agents --json` to verify the wave session's unique name and ID. Record them in each plan and brief. Check lead names for conflicts. Launch each lead as a background session in its trusted worktree. Set `LEAD`, `MODEL`, `MODE`, and `BRIEF` to the unique name, selected model, authorized permission mode, and brief. Run `claude --bg -n "$LEAD" --model "$MODEL" --permission-mode "$MODE" "$BRIEF"`. Retain the background ID and matching `sessionId`.

Use `SendMessage` by current unique name. Only explicit messages deliver reports. On notification or recovery, check `<worktree>/.claude/scratch/undelivered-wave-report.md`. Confirm your identity to the lead for redelivery. After restart, match `ListAgents` and `claude agents --json --all` to the recorded session. Amend changed identity mappings and notify every lead before resuming.

A session marked `done` with status `idle` remains resumable. For an unattended prompt, inspect `claude logs BACKGROUND_ID` for the recorded session and preserve the prompt and its reason in the plan. Obtain the required ruling or permission without bypassing host controls. If the affected session is stuck and stopping it is needed and authorized, use `claude stop BACKGROUND_ID` only for that session, then recheck `claude agents --json --all`. Never use `claude rm`, which can delete a worktree. After the ruling, resume the original conversation from its worktree with `claude --bg --resume SESSION_ID` and the ruling, preserving the approved model and permission mode.

Claude may start a copy. Check the returned identity, update mappings if needed, and confirm the predecessor cannot write before continuing. Confirm `failed`, `stopped`, or absence before replacement.

{% elif harness.id == "codex" %}Select Codex or Claude independently per role. For Codex, use `collaboration.spawn_agent` with `fork_turns: "none"` and supported model and effort settings. Reserve slots for children. Continue an idle lead with `collaboration.followup_task`. For Claude, start the inbox first and launch `claude --bg` in the prepared worktree. Retain its background ID, full session ID, unique name, and message address. Use `claude agents --json --all` for recovery. A session that ends a turn can remain available.

{% elif harness.id == "antigravity" %}Check the exposed `define_subagent` and `invoke_subagent` schemas. Define leads with bookkeeping and delegation permissions. Use supported model controls. Record the returned `conversationId` for each lead. Distribute the sibling IDs and resume the same lead with `send_message` using its `conversationId` as `Recipient`. Wait for messages and task completion events.

{% elif harness.id == "agy-cloud" %}Use `define_subagent` with `enable_write_tools: true` and `enable_subagent_tools: true` for leads. Disable delegation for leaves. Dispatch through `invoke_subagent` with `Workspace: "inherit"` and the selected `Model`. Supply absolute plan and worktree paths. Distribute sibling IDs and continue leads with `send_message(Recipient=<conversationID>, Message=...)`. Wait for reactive wakeup. Never poll `manage_subagents` or `manage_task`. During recovery, `idle` and `waiting_for_message` indicate resumable sessions.

{% elif harness.id == "devin-cloud" %}Create one child session on its own VM per epic lead with `devin_session_create` and `notify_on_response=true`. Supply the repository, pushed branch, plan path and contents, VM-local setup, and caller session ID. Record session IDs in `siblings`. Use `devin_session_interact` with action `message` by session ID for urgent escalation, sibling IDs, rulings, and amended plans. Wait for settle notifications before `get` or `get_messages`. Fetch each pushed branch before verifying. A quiet local checkout says nothing about remote progress.

Use `run_subagent` for leaf roles within each session. Without it, the lead performs bounded passes for roles other than review and records the missing tool and affected roles. Only the required independent reviewer can use one approval-gated child session as a fallback. If unavailable, rejected, or unanswered, record the missing independent review in execution state and the PR. Keep the merge blocked.

{% elif harness.id == "devin-cli" %}Launch one headless root process per lane with `exec` in the background, `timeout: 0`, and the lane worktree as `workdir`. Use the approved model ID from `devin models list`. Set `BRIEF` to the absolute brief path, `MODEL` to the selected ID, and `MODE` to the authorized permission mode. Set `EXPORT` to a dedicated export path under `.devin/scratch/` and `RUN` to a unique path prefix per attempt. Use `--respect-workspace-trust false` only for an authorized, trusted worktree.

```sh
result=0
devin -p --prompt-file "$BRIEF" --model "$MODEL" \
    --permission-mode "$MODE" --respect-workspace-trust false \
    --export "$EXPORT" > "$RUN-report.md" 2> "$RUN-stderr.log" || result=$?
printf '%s\n' "$result" > "$RUN.exit"
```

Retain the shell handle and the top-level `session_id` from the export. Record that ID in `siblings`. Wait for the exit marker or owned command completion. Check exit status, the captured final report, and stderr. A rejected confirmation, missing report, or nonzero status means incomplete work even if some edits succeeded.

Headless leads can't message other sessions. Route cross-lane questions through `## Blocked`. Resume the same finished session with `devin -r SESSION_ID -p --prompt-file RULING_FILE --model "$MODEL" --permission-mode "$MODE" --respect-workspace-trust false --export "$EXPORT"`, supplying the ruling and amended plan. Use the trust flag only under the same authorized trusted-worktree condition.

Preserve the approved model by default. Apply an approved `fallback_models` model ID with `--model` to resumed and newly launched leads when the budget policy triggers, and record the amendment. Preserve the session ID, permission and workspace trust settings, and export path on resume, with distinct report, stderr, and exit files. Stop a confirmed stalled process through its own `kill_shell` handle only under the stall policy.

{% elif harness.id == "opencode" %}Use `subagent` with `agent: "general"` or an approved configured agent and absolute plan and worktree paths. Record the agent ID as the model. There is no per-call model or effort selector. Record the returned `sessionID` for each sibling in `siblings`. A child can't message the wave lead or siblings mid-run. Wait for the final `<subagent>` completion notice. Route cross-lane questions through `## Blocked` and continue the same child with `subagent` and its `sessionID`.

{% elif harness.id == "grok-bot" %}Run each epic lead as a native background worker with absolute worktree, scratch, and plan paths. It can't spawn native agents or message siblings or the wave lead mid-run. Use `pig-subagent` for all leaves. Require a fresh independent `agent()` call on every review and verification pass. Never resume a reviewer.

Wait for completion notifications. Handle cross-lane questions in the final `## Blocked` report. Resume that same finished epic lead with its context, ruling, and amended plan. Steer a running worker only for urgent changes. During recovery, inspect the lane worktree, branch, and `PIG_WF_SCRATCH` journals for detached work before replacement.

{% elif harness.id == "grok" %}For a multi-epic wave, dispatch each lead on the runtime and model approved in `models.epic_lead`. For native Grok leads, check for granted depth of at least two and lead delegation tools before dispatching multiple epics. Report missing capabilities without changing user configuration. Use `spawn_subagent` without a subagent type, with `run_in_background: true` and `cwd` set to the existing worktree. Use a model override only if supported, or approved inheritance. Collect results through `get_command_or_subagent_output` with `task_ids: [id]`. Ignore interim notifications while the lead's own background work runs.

For an approved Codex or pi lead, load `codex-subagent` or `pi-subagent` and use its supported one-off form in the lane worktree. Verify that the adapter supports the approved model, delegation needed for fresh workers and independent reviewers, reporting, and continuation after a ruling. Record the actual runtime, model, handle, reporting route, and continuation controls. Route blockers through the supported report and resume the original session when supported. If the approved adapter or a required control is unavailable, report the capability blocker or obtain an authorized plan amendment. Never silently substitute native Grok or Grok Bot.

A native Grok lead reports to the root by ending its turn. Check whether `send_subagent_message` is available for continuation and sibling communication. It requires `GROK_ACTIVE_AGENT_MESSAGES` or `[features] active_agent_messages`. Address messages by subagent ID and distribute those IDs to siblings. Without messaging, use supported parent handles and report any missing continuation route.

{% else %}Use the host's supported isolation, delegation, and reporting controls. Report a missing continuation route or any capability that prevents independent review.

{% endif %}{% endif %}{% if harness.id == "codex" %}For any Claude role or caller, read `~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md`. Keep the persistent inbox online. Give Claude the confirmed caller identity and require explicit `SendMessage` reports. A final Claude reply alone doesn't reach the caller. Record each runtime, native handle, bridge address, and continuation route.

While continuation is expected, start one blocking receive waiter alongside outgoing messages. Request a full hour at both layers. Keep `functions.exec` and its pending `write_stdin` blocked for the entire receive window. If the wrapper yields a cell ID, use one blocking `functions.wait` for the remaining window. Never poll the outer wrapper, make short repeated waits, check status periodically, or send waiting commentary during a quiet receive.

{% endif %}{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" %}For headless Devin CLI, use `~/.{{ harness.id }}/skills/constitution-tooling/references/devin-cli-headless.md`. Assign only leaf roles. Record the approved permission mode, `model_uid` from `devin models list --format json`, and exported `session_id`. Check stderr for rejected tools even on exit 0.

{% endif %}Record the actual handle and reporting route for each assignment. Update affected plans and distribute changed identities after replacement. A queued message doesn't prove delivery or action. Preserve undelivered work without duplicate dispatch.

## Resolve blockers and protect independent work

Respond to a reported blocker, a changed constraint, material risk, or resource contention. Otherwise, prepare integration, advance independent work, or wait for completion. Don't supervise unfinished code or demand activity reports.

1. Record the affected epic, milestone, evidence, options, recommendation, and dependencies, including later waves. Hold only work that relies on the decision.
2. Rule on shared changes within your authority. An interim assumption must be reversible and local. It can't change upstream records, ownership, acceptance, or binding contracts. Route substantive product or boundary changes through the owning stage. Direct settled corrections to the authorized epic lead for `patching-constitution`.
3. Record each ruling and rationale in the affected plans. For a binding change, amend all affected constraints and milestones, rerun `validate` and `check-plan`, and communicate the ruling through the recorded routes. Continue the original leads so unfinished assignments can resume. If the ruling exceeds your authority, preserve the blocker for the operator.

### Recover interrupted work

On a notification, inspect the affected lane and dependents. Consult the recorded branch, PR, session, command handles, and plan side effects. Don't poll or start another job to check progress. A gate making progress, a resource queue, and a lead waiting for your ruling don't count as stalls.

At `liveness.stall_after_minutes` without observable progress, apply the `stall` policy. Where supported, request state once. Distinguish a failed launch from an active job. Confirm the predecessor and any detached workers can no longer write before replacing a lead. Preserve sourced preferences, rulings, caller, stop boundary, current milestone, next gate, valid proof, and pending decisions. Recheck only invalidated readiness and assertions.

Diagnose the failure before retrying. Split remaining work after context exhaustion, use approved alternatives for service failures, and allow at most one unexplained retry within `max_attempts`. After exhaustion, route unfinished tickets with reasons and arrange closeout for completed work within authority. A committed `in_progress` ticket awaiting only its `live_probe` capture needs that capture first.

Track actual usage and record unavailable figures.{% if harness.id == "claude" %} For Claude sessions, aggregate usage from matching transcripts under `~/.claude/projects/` by unique assistant message ID. Count other runtimes from epic reports.{% elif harness.id == "codex" %} Use Codex completion and explicit Claude reports. The bridge doesn't measure model usage.{% elif harness.id == "grok-bot" %} Apply `PIG_WF_BUDGET` and inspect `budget.byPhase()`.{% elif harness.id == "devin-cli" %} Use exported metrics and lead reports.{% endif %} At `budget.threshold_pct`, record and apply `fallback_models` for affected assignments using supported controls. If none can run within limits, report the blocker and preserve independent review and acceptance requirements.

## Merge eligible PRs in order

Start integration as soon as the next lane qualifies, while later lanes continue. To pass a held lane, first authorize and record a change in order after checking dependencies and any operator restrictions. Amend and revalidate affected plans.

Evaluate review coverage, ticket acceptance, and authorization to merge separately. A specialized verdict covers only its stated scope. If a second reviewer and approved replacements are unavailable, reassess the risk and collective coverage. Unless the operator requires two reviewers, you can amend the plan to accept one completed independent full review. Never waive independent review, a blocking finding, or stricter project requirements.

Block a merge if a mandatory gate fails or can't run. If a substitute environment can change the result or its coverage is uncertain, decide whether to require target verification. Honor project requirements. For unavailable optional checks, decide whether to merge based on the risk. Require the closeout to state the missing observation and an explicit follow-up. A merge ruling never turns missing or failing evidence into a pass.

If the operator reserves user experience judgment, you can authorize a reversible merge after assessing risk. Record acceptance as pending. Require the project's feature flag mechanism to keep the change disabled until approval. You can authorize the epic lead to add a flag through that mechanism. If the project lacks one, hold the merge for operator approval.

1. Fetch the current default branch and PR head. Confirm the PR targets the authorized branch and its head matches the reported reviewed head. Retain the reviewed base, merge base, head, and lane history needed for attribution. Compute `git diff REVIEWED_MERGE_BASE REVIEWED_HEAD | git patch-id --stable` with the recorded commits. Have the epic lead rebase the lane onto the current default branch.
2. For a conflict, authorize a resolution that preserves both contracts. Assign a bounded `implementing-milestones` pass for the approved code edits and focused checks, directly or through the epic lead. The epic lead owns lane Git writes and updates affected records under the existing stage rules. Record the conflict and ruling in the plan. Route incorrect ownership claims to Stage 4.
3. Have the epic lead publish every rebased PR head through the project's permitted workflow. Require an authorized update that fails if the remote head has moved from the confirmed commit. Block that integration if publication is forbidden or unavailable. Never overwrite concurrent work.
4. Before independent review, before running merge gates, and immediately before merging, confirm that the remote PR base and head match the intended branches and the exact commits in the integration checkout. If either moves, stop that integration, fetch the new revisions, and reassess the candidate. Treat stale approvals and check results as invalid after any change. Renew required approvals and rerun affected checks before merging.
5. Compare the rebased patch ID and inspect changes to the base. Require scoped independent verification of conflict resolutions and changed patches through `pr-review-fix-loop` using `reviewing-pull-requests`. Even with an identical patch ID, check changed helpers, contracts, configuration, and runtime assumptions. Require independent verification of affected or materially uncertain interactions. Reuse unaffected judgments and disclose the limits of retained evidence.
6. Run required merge gates on the published candidate. Rerun only invalidated probes or measurements and record results in the PR. Preserve historical verification commits. Return gate failures to the epic lead for diagnosis, bounded implementation, and closeout updates. Reserve `fixing-review-findings` for adjudicated review findings. Repeat publication and independent verification for the resulting changes.
7. After verification, stop owned services and confirm their child processes exited. Remove only authorized lane state. Restore the runtime if verification resumes. Complete worktree-dependent operations before branch deletion.
8. Use the configured merge skill and, when it invokes `gh pr merge`, supply `--match-head-commit` with the verified head. This guards the head only and does not atomically lock the base. Honor project protections and merge queues. If the candidate changes, stop and reassess it under the checks above. Wait for any queued merge to complete, then verify the actual merged result against the verified candidate, accounting for the configured merge strategy. Record the merged revision. If the result is unexpected, stop dependent work and resolve the discrepancy before advancing.

## Reconcile and report

After the last merge, confirm a clean, up-to-date default branch. Verify that the authorized branch and runtime cleanup finished. Keep the lane history available locally for rebase and squash attribution. If a mapping is uncertain, restore the missing commit history or report the blocker. Never guess a replacement commit.

Confirm every planned epic has its merged closeout. Check for pending fast-lane commits since the last reconciliation. The `--epic` filter also processes those commits, so coordinate with their owners and confirm authority before including unrelated work.

Run `reconcile --epic C,D` exactly once for the whole wave, replacing `C,D` with the comma-separated IDs of all planned epics. Check the applied IDs, archives, patch attribution, fast-lane results, routed items, obligations, and resulting commit. Then run `derive --write` exactly once and commit any changes separately as a constitution-only commit. Run `validate`. Verify a single version and changelog update per affected stage, with consistent upstream references. Never reconcile individual lanes during the wave.

On interruption, save the blocker, merged revisions, last verified revision, pending decisions, completed commands, and next action in execution state. On resumption, compare that state with the repository before continuing.

Collect challenges with evidence of harm and a recommended change. Only with an applicable operator grant and permitted disclosure can you submit substantive feedback to the [framework issue tracker](https://github.com/SkrOYC/constitutional-framework-skills/issues). Consolidate related cases, check for duplicates, and remove sensitive project information. Otherwise, keep feedback local. Framework changes require separate authorization.

Give the operator an executive summary of results, merged PRs and revisions, consequential decisions and reasons, unresolved obligations, and readiness for the next wave. Link submitted issues. Keep details in epic closeouts and plans. State any missing review, failed check, pending acceptance, or blocked integration explicitly.
