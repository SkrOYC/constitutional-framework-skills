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

{% endif %}{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}{% set plan_dir %}.{% if harness.id == "antigravity" %}agents{% elif harness.id == "devin-cloud" or harness.id == "devin-cli" %}devin{% else %}{{ harness.id }}{% endif %}/plans/{% endset %}# Deliver one epic or issue

You are the epic lead. Own the outcome, implementation decisions, verification, commits, and pull request (PR). Delegate product edits to the assigned roles unless the host requires a bounded pass in this session. Honor the requested scope and stop point. A request to inspect, discuss, plan, review, or publish alone doesn't authorize end-to-end execution.

## Identify the caller and scope

Use the invocation and authorized handoff to establish the caller, source of authority, and stop boundary. A plan path alone grants no authority. Respect host, network, sandbox, and filesystem permissions independently of plan validation.

- **Standalone.** A clear request to execute a named planned epic or implement a scoped GitHub issue grants advance approval for that work. Plan it with `invocation.mode: standalone` and `planned_by: self`. Deliver through independent review, PR publication and repair, eligible merge, applicable reconciliation and derivation, and a final report. Only you interact with the operator.
- **Orchestrated.** Under `execute-wave`, use the supplied `planned_by: wave_lead` plan, lane, and rulings in `orchestrated` mode. Skip standalone planning. Report only to the confirmed wave lead. Never merge, reconcile, or approach the operator directly.
- **Single-epic wave.** In `single_epic_wave` mode, adopt the wave plan in this session. Retain the wave lead's operator, merge, and whole-wave reconciliation duties. Don't dispatch or message another lead.

When the operator invokes this skill without a target or authorized continuation, inspect the rendered frontier with `render --stdout` before planning. If no epic can start, report the blocker. If the frontier has one epic and it can start, proceed. If several share the frontier, list their IDs, titles, and eligibility. Ask which one to execute, even when one has higher priority. Selection authorizes that epic alone. Proceed without another routine approval.

Default to autonomous delivery. As a standalone lead, exercise the highest lead's decision authority within the approved scope. In collaborative mode, consult the operator on consequential decisions and respect their chosen implementation and verification roles. During a wave, route that collaboration through the wave lead. Independent review and evidence apply in both modes.

## Load the guidance for this assignment

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}Use the parent of this skill's `Base directory: <dir>` as `<skills-root>`.

{% elif harness.id == "gemini-app" %}Use the absolute `dist/gemini-app/` directory as `<skills-root>` in a rendered checkout. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills`. Fetch missing files with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed tooling CLI, `scripts/lib/*.ts` modules, and `assets/schemas/*.schema.json` files together by exact name. Read the files on disk if inline output truncates.

{% elif harness.id == "agy-cloud" %}Use the parent of `[Skill directory: <dir>]` as `<skills-root>`. Project installs use `.agents/skills/` and rendered checkouts use `dist/agy-cloud/`. Use `lookup_skill` or `lookup_skills` for managed skills. Fetch missing resources with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use `~/agent-data/workflows`, `.grok-bot/skills`, or `dist/grok-bot/` as `<skills-root>` for a user, project, or rendered installation, respectively. Read files directly from that directory.

{% endif %}Read `{{ skills_dir }}/operational-principles/SKILL.md`, `{{ skills_dir }}/engineering-principles/SKILL.md`, and `{{ skills_dir }}/verification-principles/SKILL.md`. Reuse entrypoints you've read in this context.

Select additional installed skills by description, task, and project stack. For relevant domain risks, consult `{{ skills_dir }}/domain-expertise/SKILL.md` and the applicable references. Respect declared primary and secondary archetypes. Check recommendations against project facts and investigate gaps, including `Other`. Research external technologies against the selected versions unless matching verifiable evidence already covers the question.

Read `{{ skills_dir }}/constitution-tooling/references/epic-plan.md` directly to write or adopt a plan. For constitutional work, read `{{ skills_dir }}/constitution-tooling/references/records.md` and `{{ skills_dir }}/constitution-tooling/references/execution.md` for ownership, evidence, and execution records. Run `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts COMMAND --root .` in the relevant checkout. Replace `COMMAND` with the command and its arguments.

## Prepare a standalone assignment

For a planned epic, identify the active `.constitution/tasks/epics/EPIC-<ID>-<slug>.yaml` file. Confirm its prerequisites and eligibility.

For an issue, check `gh auth status` and run `gh issue view ISSUE --json number,url,title,body,state,comments` with its number or URL in place of `ISSUE`. Confirm the repository, issue state, and requested outcome from the title, body, and discussion. Use the returned number for `<number>` and include the issue title and URL in the plan and assignment. Clarify material gaps before acting on them. Choose the applicable route.

- **No constitution.** Write a `kind: no_constitution` plan with `epic: ISSUE-<number>` and `epic_file: none`. Use `check-plan`, project rules, issue requirements, independent reviews, and PR notes. Skip constitutional records, validation, reconciliation, and derivation.
- **Fast lane.** Use `kind: fast_lane`, `epic: ISSUE-<number>`, and `epic_file: none` for one code-only milestone. It must avoid published surfaces named by sidecars, pinned contracts, and architectural boundaries. Its paths can fall within at most one active epic's ownership. Coordinate any overlap before writing.
- **Out-of-band epic.** For other constitutional issues, prepare a dedicated lane and assign a bounded planning pass there.{% if harness.id == "opencode" %} Use Build for this work. The Plan agent can't delegate writes.{% endif %} Direct the assignee to load `planning-engineering-execution` in issue mode for one `out_of_band` epic with `source: github#<number>`. Use `next-epic-id`, preserve existing IDs, and run `render`. Keep planning edits in the lane for validation and a separate constitution commit. Honor dependencies and resolve running-wave conflicts with the wave lead before overlapping work. Record the decision.

For constitutional work, read the assigned tickets, `scope.paths`, patch grants, certainty, acceptance modes, and evidence. Inspect the rendered critical path, concurrency rules, cited verification commands, recipes, technical records, sidecars, architecture flows, glossary, and relevant `reports/open-decisions.yaml` entries. Check project instructions in the actual worktree for mandatory checks, service lifecycle, locks, and ports.

### Write and validate the plan

Use the project path or `{{ plan_dir }}` outside `.constitution/`.{% if harness.id == "claude" %} If Claude Code requires plan mode, prepare any issue records first. Use its single writable plan file, check the draft, and respect host exit controls. Copy the validated plan unchanged to its repository path and check the copy.{% elif harness.id == "grok" %} If using `enter_plan_mode`, prepare issue records first. In that mode, write only the session `plan.md` under `~/.grok/sessions/`. Respect `exit_plan_mode` controls and run `check-plan` on the repository copy after exit. Don't enter plan mode solely to request another approval.{% elif harness.id == "opencode" %} Plan directly in Build when possible. In the Plan agent, write only under `~/.opencode/plan/` and respect shell permissions. Ask the operator to switch to Build for repository writes, including out-of-band planning. Don't delegate writes from the Plan agent. Check the copy in Build.{% elif harness.id == "devin-cli" %} Work outside read-only Plan mode.{% elif harness.id == "grok-bot" %} Operate from `/workspace/<repo>` or the assigned worktree. Use the host reference to discover authenticated models before filling the plan.{% elif harness.id == "gemini-app" %} Record the framework commit and authority to publish candidates for independent review.{% endif %}

1. Inspect the default branch and record the revision and completed, partial, and missing work. Delegate substantial independent exploration as read-only research. Group work by complete outcomes, risk, real dependencies, and capacity. Several tickets or commits can share one coherent milestone. A file count alone doesn't require a split.
2. Complete the plan sections, including `invocation`, `wave: 0`, `siblings: []`, `repository_state` assertions, scoped acceptance, and required gates. Identify who owns each guarantee and how to catch a representative mistake without rejecting valid behavior. For existing violations, prevent additional ones first. Plan cleanup separately when authorized.
3. Resolve consequential choices and record the approved approach, exclusions, and limits. Set `autonomy.policy`, models, reasoning effort, review scopes, budget, liveness, and available fallbacks. A standalone or `single_epic_wave` plan can't use `escalate_wave_lead`.
4. Establish reproducible setup, focused checks, and verification ownership. Test unproven launch and doctor steps. For an uncertain shared prerequisite, plan a focused `pilot: true` milestone with decisive evidence. Hold only work that depends on it until independent review confirms the result or an approved alternative.
5. For PRs, default to one independent reviewer for bounded, low-risk changes and two for broad or high-risk changes. Prefer different approved models or runtimes. Record full or specialized scopes and ensure collective coverage. Honor operator requirements.
6. Record the source of authority and standing decisions under Step-0 rulings. Run `validate` where applicable and `check-plan FILE` with the plan path. Correct errors and revalidate amendments. After the checks pass, proceed unless the operator explicitly requested plan approval. Respect any required host prompt separately.
7. Create the planned branch and worktree or reuse the prepared issue lane. Follow the project's concurrency rules and authorized merge strategy.{% if harness.id == "devin-cloud" %} Record this VM's checkout as `worktree` and push the branch when authorized.{% elif harness.id == "agy-cloud" %} Use `.agy-cloud/worktrees/EPIC-<ID>` with absolute `Cwd` paths.{% elif harness.id == "opencode" %} Use `.opencode/worktrees/EPIC-<ID>` with absolute `workdir` paths.{% elif harness.id == "grok-bot" %} Use `.grok-bot/worktrees/EPIC-<ID>` and the matching lane scratch directory.{% endif %}

## Adopt or resume the plan

For a supplied plan, read its binding constraints, execution state, and relevant amendments before the epic file. Restore the source of preferences, invocation mode, caller, authority, stop boundary, milestone, next gate, valid proof, and agent, session, and command handles. Compare recorded revisions, commits, PR state, merges, and reconciliation with the repository. Don't replay completed actions or dispatch duplicates.

Check `repository_state` for the upcoming work and rerun only invalidated readiness checks. A failed assertion can require a local adjustment or a ruling. You can regroup milestones, reorder independent steps, and adapt the implementation within approved requirements and contracts. Record material adaptations in execution state. Revalidate binding amendments with `check-plan` and run `validate` when its inputs change.

### Decide or escalate

Before assigning work, resolve consequential implementation choices. A worker or fixer must send evidence, options, and a recommendation before making any unplanned decision. Pause only the affected work. Investigate the issue, rule within your authority, and return the ruling to the same worker for the unfinished assignment.

Escalate changes to requirements, acceptance criteria, contracts, architectural boundaries, cross-epic dependencies, ownership, or approved limits. Escalate infeasible binding decisions and unresolved conflicts. In orchestrated mode, the wave lead rules. In standalone or direct wave mode, decide within the grant and preserve out-of-scope decisions for the operator. An autonomy action never overrides these limits.

Use `## Blocked` to report the trigger, source and revision, observed discrepancy, affected milestone and dependents, options, evidence, recommendation, and work that can continue. Include the smallest proposed amendment for `plan_drift`. Continue independent work and reread applicable amendments before resuming affected work.

For `open_decision` or a local blocker, apply the plan's policy. Adopt a recommendation only as a reversible local assumption under `adopt_recommendation`. Leave upstream records and concurrent ownership unchanged. Record the question, affected tickets and paths, at least two options with trade-offs, the recommendation, and the closure path.

For an epic, use `decisions` in the shape required by `open-decisions.schema.json`. Include the decision ID, `asked.date`, and `asked.in`. For an adopted assumption, set `interim.assumption` to the recommendation and list each use in `interim.applied_by`. The plan's `open_decisions[].interim` is a string summarizing a registered decision. For `fast_lane` or `no_constitution`, record the decision and its uses in the plan body and PR. Keep `status: proposed` on the epic decision until an authorized ruling. Record the ruler, reference, date, and decision before closing it, and revisit each use.

For a design choice that warrants independent alternatives, use `exploring-design-alternatives` with the decision and constraints. For a bounded experiment, give `conducting-spikes` the question, scope, budget, and decisive observation. Evaluate the recommendation and obtain any required ruling. Rule challenges need evidence of harm and a proposed change. Keep the rule in effect until the authorized owner decides.

### Coordinate with sibling lanes

In orchestrated mode, align shared conventions and communicate resource use through supported channels. Keep project locks authoritative. A sibling can't alter your ownership, commitments, or merge order. Escalate a necessary unanswered question or conflict through the wave lead. Record exchanges that affect decisions, delivery failures, and remaining obligations.

## Dispatch roles on the selected host

Before any delegation, verify the exposed tools, approved models, reasoning effort, and context isolation. Repeat this check only when capabilities change. Keep the epic lead's runtime fixed. Select each leaf role independently within project and operator limits. Use supported model controls or record approved inheritance.

{% if harness.id == "claude" %}Use a non-fork Claude Agent type such as `subagent_type: "general-purpose"` or an approved adapter. A fork inherits the parent history. If no approved route isolates context, report a capability blocker. Keep cleanup commands inspectable under background permission controls. An unattended prompt can time out as a denial.

Only a dispatched background lead uses `SendMessage` to report. Address the wave lead and siblings by confirmed unique names. A final reply alone doesn't reach the wave lead. On failed report delivery, refresh the identity and retry once. If that fails, save `<worktree>/.claude/scratch/undelivered-wave-report.md` until confirmed delivery. Remove the file only after confirmation. Wait for background completion or use `Monitor` on the owned exit marker.

{% elif harness.id == "codex" %}Use `collaboration.spawn_agent` with `fork_turns: "none"` and supported model and effort settings. Full-history forks inherit model and effort. Use `collaboration.send_message` for active Codex leads and siblings. Return reports through the native parent route and await `collaboration.followup_task` when idle. Use `followup_task` to resume unfinished work after a ruling. A message alone doesn't resume an idle child. Use the bridge's explicit addresses for Claude siblings and callers.

{% elif harness.id == "agy-cloud" %}Read `<skills-root>/constitution-tooling/references/agy-cloud.md`. Register leaf roles with `define_subagent` and `enable_subagent_tools: false`. Writers and reviewers needing shell checks require `enable_write_tools: true`. Give reviewers explicit read-only instructions. Use `TypeName: "research"` for local exploration without network or shell. Pass `Workspace: "inherit"` to `invoke_subagent`. Use `Model: "inherit"` unless the operator explicitly selects a model tier. Supply the absolute worktree in the brief and as `Cwd` for `run_command`.

Use returned `conversationID` values with `send_message` for siblings, reports, and continuation. Wait for reactive wakeup. Never poll `manage_subagents` or `manage_task` or invoke `swarm` unprompted.

{% elif harness.id == "antigravity" %}Check the exposed schema and register isolated leaf roles without delegation. Verify shell availability for reviewer checks. If a read-only type lacks it, choose an approved alternative and disclose any gap. Use `invoke_subagent` and retain its returned `conversationId`. Use `send_message` with that ID as `Recipient` for siblings and continuation. End the turn with the report to the wave lead. Wait for task and message events.

{% elif harness.id == "devin-cloud" %}Check `run_subagent` once at session start. Use it for each fresh role in this session's VM and checkout. Use `subagent_general` for any edit or command, including reviewers briefed read-only. Reserve `subagent_explore` for command-free research. Record the session's model for leaves. Never substitute `run_workflow` or create sessions for workers. Address siblings and urgent escalations by Devin session ID with `devin_session_interact` action `message`. Return final results in the final message. Wait for settle notifications without polling.

If `run_subagent` is absent, perform assignments other than reviews yourself in separate, bounded passes. Load the named role or task skill. Record the missing tool, loss of isolation, and affected roles in `### Execution state`. For the required independent reviewer only, you can request one approval-gated `devin_session_create` call. Proceed only on approval. Supply the repository, pushed branch, PR or revision, review skill, approved model or mode, read-only scope, and expected proof. If unavailable, rejected, or unanswered, complete permissible work. Record the review as lacking independence in execution state and the PR. Never claim independent clearance or merge without required independent review.

{% elif harness.id == "devin-cli" %}Use `run_subagent` with `subagent_general` for roles that edit or run commands, including reviewers briefed read-only. Reserve `subagent_explore` for command-free research. Record that profile as the model. Subagents share the lane worktree and use its absolute path as `workdir`. They can't delegate or use `ask_user_question`.

Use `is_background: true` for independent tasks. Wait for completion events or one blocking `read_subagent` with `block: true`. Background tools need prior session approval. Resolve denials before resuming unfinished work in the foreground with `resume: <agent_id>`. A headless lead can't message the wave lead or siblings. End the run with exactly one `## Blocked` or `## Epic report` final message. Include cross-lane questions in `## Blocked` and await `devin -r` continuation.

{% elif harness.id == "opencode" %}Read `<skills-root>/constitution-tooling/references/opencode.md`. Dispatch fresh child sessions with `subagent` and `agent: "general"` for work requiring edits or commands, including reviewers briefed read-only. Use `explore` only for command-free search. Record the selected agent ID as the model. There is no per-call model or effort selector. Use absolute paths and shell `workdir` in the shared filesystem.

Wait for final `<subagent>` completion notices without polling. Ignore interim notices. Resume an unfinished assignment with its `sessionID`. An orchestrated lead can't message siblings or the wave lead mid-run. End the turn with `## Blocked` for cross-lane questions and escalations or `## Epic report` for completion. The wave lead continues the same session.

{% elif harness.id == "gemini-app" %}Read `<skills-root>/constitution-tooling/references/gemini-app.md` and include its pinned checkout instructions in each generalist's brief. The main conversation owns project changes, commits, PRs, and authorized pushes. For each writing role, load its skill and perform a separate bounded pass. Record inherited execution and loss of isolation. Use `invoke_subagent` with `generalist` for independent reviews, research, designs, and disposable experiments. Use repository-relative paths and exact framework and project commits. Wait for completion events and retain `conversation_id`.

Before each review, push the candidate when authorized and verify the remote commit. Require independent checkouts and hold dependent work and merging if publication or verification fails. In orchestrated mode, record reports in the lane plan and switch to the wave role for decisions.

{% elif harness.id == "grok-bot" %}Read `<skills-root>/constitution-tooling/references/grok-bot.md`. Run all leaves through `pig-subagent` on runtime `pig`. Discover authenticated models with `bun /home/box/agent-data/workflows/pig-subagent/scripts/harness.ts models`. Set `cwd` to the absolute worktree and `PIG_WF_SCRATCH=/workspace/<repo>/.grok-bot/pig-scratch/EPIC-<ID>`. Give each leaf its rendered skill path. Use `bash`, `edit`, `write`, and read tools for writers. Before launching a worker, set `PIG_WF_KEEP_SESSIONS=1`. To continue unfinished work, pass the retained `sessionId` as `resumeSessionId` with the ruling. Journal replay doesn't resume a worker.

For every review and verification pass, require a fresh `agent()` call with `tools: ["read", "grep", "find", "ls", "bash"]` and explicit read-only instructions. Never resume a reviewer or replay a review journal. Follow the host's detached work and completion rules. Limit leaf concurrency, serialize heavy builds, and enforce `PIG_WF_BUDGET` with `budget.byPhase()`.

A background epic lead can't spawn native children or message siblings or the wave lead mid-run. End the turn with `## Blocked` for cross-lane questions and escalations or `## Epic report` for completion. The wave lead resumes the same finished lead after a ruling.

{% elif harness.id == "grok" %}Use `spawn_subagent` without a subagent type. Specify permissions in the brief and request a model override only when supported. Verify granted nesting depth and tool availability before dispatch. Don't change user configuration. Use `run_in_background` and collect the recorded task with `get_command_or_subagent_output` and `task_ids: [id]`. For shell jobs, use `block_until_ms: 0`. For approved Codex or pi leaf roles, use the one-off form of `codex-subagent` or `pi-subagent`.

Where enabled, use `send_subagent_message` by subagent ID for siblings. A lead can't message the root. End the turn with the report and await supported continuation. Interim notifications don't establish completion.

{% else %}Use the host's supported isolation, reporting, and continuation controls. Report any missing capability that prevents the required independent review.

{% endif %}{% if harness.id == "codex" %}For any Claude role or caller, read `~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md`. Keep the persistent inbox online. Give Claude the confirmed caller identity and require explicit `SendMessage` reports. A final Claude reply alone doesn't reach the caller. Record each runtime, native handle, bridge address, and continuation route.

While continuation is expected, start one blocking receive waiter alongside outgoing messages. Request a full hour at both layers. Keep `functions.exec` and its pending `write_stdin` blocked for the entire receive window. If the wrapper yields a cell ID, use one blocking `functions.wait` for the remaining window. Never poll the outer wrapper, make short repeated waits, check status periodically, or send waiting commentary during a quiet receive.

{% endif %}{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" %}For headless Devin CLI, use `~/.{{ harness.id }}/skills/constitution-tooling/references/devin-cli-headless.md`. Assign only leaf roles. Record the approved permission mode, `model_uid` from `devin models list --format json`, and exported `session_id`. Check stderr for rejected tools even on exit 0.

{% endif %}Use completion events and owned command handles. While work progresses, prepare independent work or wait. Don't inspect unfinished changes to steer routine preferences. Intervene for blockers, changed constraints, material risks, resource contention, or `liveness.stall_after_minutes` without progress. A moving check or a known queue isn't a stall. Distinguish failed launches from active work. Apply the `stall` policy only after inspection and confirm previous writers have stopped before replacement.

At `budget.threshold_pct` or model unavailability, use only supported and approved `budget.fallback_models` within the ceiling. Record actual usage and fallback decisions, including gaps. If none can run, report the blocker and continue independent work without weakening review or acceptance.

## Assign one coherent milestone

Give each role a fresh context without parent history.{% if harness.id == "gemini-app" %} For writing assignments, use the separate main-conversation passes required by this host. Apply the named role's skill within that pass.{% elif harness.id == "devin-cloud" %} When `run_subagent` is missing, follow this host's rules for bounded passes and independent review.{% endif %} Don't read a child's instructions to prepare its brief. Leave its procedure in its own skill. Direct the child to load the named role and task skills and select applicable expertise independently.

Supply the outcome, approved solution, revision, checkout and source pointers, ticket and acceptance references, owned paths, exclusions, constraints, evidence to return, escalation route, and stop boundary.{% if harness.id != "gemini-app" %} Supply absolute worktree and plan paths in the shared checkout.{% endif %} Require no commits, pushes, further delegation, or operator contact from leaves. Keep credentials out of logs. Limit cleanup to verified, owned paths.

- **Implementation.** Assign a fresh worker to load `implementing-milestones` for the complete milestone. Delegate mechanical choices only. Require the worker to investigate surprises and await a ruling before unplanned changes. Never reuse a completed worker for another milestone or a review repair.
- **Spike.** Assign `conducting-spikes` with the ticket's points and authorized report path. A constitutional spike delivers only its report. Review it as a document milestone. Record the recommendation and route any needed implementation as separately authorized work.
- **Correction.** For a settled, bounded constitutional decision, assign `patching-constitution` with the exact authorization, files or fields, revision, and required proof. Use `models.spec_patch_worker`. Keep the correction separate from implementation.
- **Conflicts and failed checks.** For a rebase conflict or failed gate without a review finding, diagnose the problem and obtain or issue a ruling within your authority. Assign a bounded `implementing-milestones` pass for the approved code edits and focused checks. Retain all Git writes, update affected records, and require independent review of the resolution before merge.
- **Review and repair.** Assign `reviewing-milestone-commits` for committed milestones and `reviewing-pull-requests` through `pr-review-fix-loop` for cumulative review. Assign a fresh `fixing-review-findings` fixer for each authorized batch of adjudicated review findings.

### Handle drift before expanding work

Classify each drift report against the cited record and observed behavior. An orchestrated epic lead can authorize bounded technical corrections only to unpinned Stage 3 files explicitly listed in `scope.tech_spec_patchable`. Escalate pinned contracts and changes beyond that delegation. In a wave, Stages 1, 2, and 4 require wave approval. In standalone mode, exercise the corresponding highest-lead authority within scope. Route changes to pinned contracts through the authorized owning stage. Preserve routine bookkeeping authority over your own epic.

Follow the execution reference for grants, field ownership, and transfers. Mirror approved `scope.patches` exactly in the plan's `patches`. Keep one authorized writer per file. Verify the preceding revision and preserve the first edit before taking ownership. Validate the assignment and plan before dispatch. Validate the correction before committing it separately in this epic's PR. Obtain independent review and record the commit in `closeout.patches` for an explicit grant. Leave versions and changelogs to reconciliation.

Route substantive changes in product scope or business intent to Stage 1 and logical boundaries to Stage 2. Route missing technical contracts, sidecars, or recipes to Stage 3 and scheduling or acceptance gaps to Stage 4. Treat uncertain authority as a blocker. Don't change upstream records on an assumption.

## Verify and commit the milestone

Inspect the completed work and proof. Record the revision, command, exit status, environment, outcome, and limitations. Reuse reliable evidence for matching inputs, environment, and coverage. Require missing or invalidated checks for changed paths, dependencies, and foreseeable failure modes. Prefer behavior through actual interfaces. Honor stricter project gates. Schedule full suites at the final candidate unless the project requires them earlier.

1. Compare the staged diff with the assignment. Preserve unrelated work. Check any `.constitution/` edits against the named role's authority. Ordinary workers write no constitutional records. Require separate authorization for a fix to the epic's own bookkeeping. Reject remaining temporary `[DEBUG-` instrumentation.
2. Treat `scope.paths` as ownership and `scope.in` as advisory. Within the approved outcome, record files and reasons in `deviations` for changes to otherwise unowned areas. Never use a deviation to claim a sibling's paths or expand authority.
3. Check published surfaces against the compatibility decision. Treat a sidecar's `artifact_path` as code. Keep code commits separate from changes to `product/`, `architecture/`, `tech-spec/`, or `tasks/` records. Routine bookkeeping for this epic, authorized spike reports, and evidence can accompany code. A constitutional correction always has a separate commit.
4. Identify protections for affected contracts, schemas, locks, fixtures, generated files, and baselines. Preserve valid checks. Update only assertions or inputs invalidated by authorized changes. Verify failure and valid examples. Check every restated value and apply `references/evidence-preservation.md` when citing external sources. Finalize digest-bound content after review.
5. Apply the declared acceptance modes. For choices without a Stage 3 record, add the decision, paths, and commit to `code_decisions` in the closeout draft. Identify settled assumptions and supporting repository evidence. Run `validate` on changed inputs. Commit only the verified assignment, naming ticket IDs in the subject and proof in the body. Record the commit.

### Match proof to acceptance

Use the ticket's primary and supplementary modes. Preserve each obligation even when one check supports multiple claims.

| Mode | Required observation |
| :--- | :--- |
| `gherkin` | Scenarios succeed through the public interface. |
| `contract_test` | Assertions pass against the actual artifact at `artifact_path`. |
| `benchmark` | The named harness meets the meter threshold against its baseline. |
| `stat_threshold` | The evaluation meets the threshold on the specified split. |
| `invariant` | The checker, property test, fuzz target, or proof succeeds for the stated scope. |
| `hitl_sil` | The procedure log meets the stated criteria or documents eligible unavailable hardware. |
| `visual_regression` | The baseline comparison stays within the threshold. |
| `runbook_probe` | The prescribed commands demonstrate the expected final state. |
| `live_probe` | Focused milestone proof succeeds. Capture the recipe's expected state after the last milestone. |

For run evidence, write `.constitution/evidence/<ticket>/manifest.yaml` when the ticket completes. Give each additional measured mode its own directory and manifest with the same ticket owner. For example, use `<ticket>-runbook/` for a supplementary runbook probe and `<ticket>-live/` for a supplementary live probe.

Follow `evidence-manifest.schema.json` and the execution reference. Record the owner, mode, producing command and commit, criteria, files, and result. Include `sha256` for benchmark, statistical, and visual comparisons and every baseline or measurement file. Keep only decisive, sanitized artifacts. Retain the historical verified commit across rebases. For a shared capture, list additional tickets in `covers`. Separate any ticket with a different result.

- **`pass`** requires the expected observation.
- **`fail`** means the result was wrong. Apply `test_failure`. Never relabel a failure.
- **`not_met`** means the specified state is unreachable on the system. Defer the ticket and route the gap.
- **`owed`** applies only when the recipe's doctor fails after one retry or the plan names unavailable hardware needed for a step. A ticket can remain `done` only with the required local proof and a closeout `follow_ups` entry naming the ticket and outstanding check.

Set completed tickets to `done` only when their acceptance rules allow it. Keep tickets awaiting a live capture `in_progress`. Never mark a ticket `done` with `fail` or `not_met` evidence. If the reviewing environment might change the result or coverage is uncertain, recommend target verification to the highest lead. A required check that can't run blocks merge regardless of ticket status.

### Obtain independent review and resolve findings

Before dependent work relies on each coherent committed milestone, dispatch one independent reviewer to load `reviewing-milestone-commits`. Pass the exact base and head or commit set, acceptance pointers, evidence, drift, and any fast-lane claim. Require read-only review of the complete change and affected interactions. Keep the reviewed inputs stable while independent work proceeds. Incidental commits don't each require another full review.

Reviewers own root-cause diagnosis. If the cause is unclear, {% if harness.id == "grok-bot" %}commission a fresh independent investigation{% else %}continue with the independent reviewer where supported or commission a fresh independent investigation{% endif %}. Check each finding against the code and requirements. Retain attribution, disposition, and evidence or the accepted ruling for any dismissal. Confirmed `P0` and `P1` findings block affected work. Weigh consequences and repair cost for smaller defects.

Authorize the correction before assigning a fresh `fixing-review-findings` fixer. Require a ruling before the fixer expands scope. Verify and commit the repair. Require independent verification of behavioral changes and affected interactions, including changes to fixtures, assertions, or thresholds that affect what tests prove. You can confirm purely mechanical corrections directly.

Supply the previous reviewed head as `since`, exact repair range, relevant intervening changes, findings, and dispositions.{% if harness.id == "grok-bot" %} Use a fresh reviewer for every pass.{% else %} The original independent reviewer can verify the repair when the host supports continuation.{% endif %} Reopen other coverage only for a material interaction or a gap. After two related repairs fail on the same premise, state and test that premise before another attempt. Prefer a fresh independent reviewer then. Apply `review_nonconvergence` and the approved resource limits.

### Preserve fast-lane attribution

For `fast_lane`, keep the same independent review gates. Every commit must carry `Constitution-Lane: fast`. Append one `Settles: RECORD` trailer per claim, using a path relative to `.constitution/` with an optional `#RECORD_ID` suffix. For all claims in that commit, supply one `Evidence: PROOF_PATH` trailer naming a repository path that exists at that commit and proves every claim. Reconciliation uses only the first evidence path.

When claims require different proof paths, use separate commits and preserve each trailer block through a rebase merge. For a squash merge, end the squash commit body with one trailer block. Consolidate proof into one reviewed path or omit unsupported claims from the block and route them for follow-up in the PR. Verify the trailers on the default branch before reconciliation.

If review disproves the lane classification, hold the affected work and route it to out-of-band planning. Keep only a valid, independently reviewed subset in a fast-lane PR. Never create an epic closeout for this route.

## Close out and publish

1. Freeze implementation. Complete required final checks and full suites once for this candidate, reusing valid results. Run each `live_probe` recipe, including launch, doctor, scenario, capture, and cleanup. Share sessions where possible. Record results and complete or defer each ticket. For deferrals, record `deferred_to` and the reason.
2. For an epic, complete the `closeout` block with delivered and deferred tickets, points, patch commits, changelog entries, candidate terms, upstream referrals, follow-ups, code decisions, and settled records. Preserve obligations and resolution evidence. Leave `actuals` to reconciliation. Validate and commit the epic file separately. Keep live evidence commits free of code. Include evidence-only commits in PR review.
3. Use `commit-push-open-pr` with the authorized base, title, body, and readiness status. Explain what changed and why. Include milestone review outcomes, deviations, patches, interim assumptions and uses, verification results and limits, and unresolved obligations. Without an epic, use the PR and plan for the applicable records.
4. Run `pr-review-fix-loop` with the plan's `review_panel`, `pr_review`, and authority limits. Direct reviewers to load `reviewing-pull-requests` for cumulative coverage, integration risks, and the final claims. Preserve reviewer attribution and the *Act on*, *Consider*, *Noted*, and *Dismissed* dispositions. Require independent verification of repairs. If the approved panel can't run, refer any reduction to the highest lead.
5. For a repair that affects a probe, commit the code first. Rerun that probe, apply `test_failure` for failures, and independently verify behavioral repairs. Validate and commit changed evidence with consistent ticket status and closeout updates, separately from code. Defer any unresolved `fail` or `not_met` and record eligible `owed` checks. Keep unaffected historical proof. Recheck affected gates and confirm review covers the resulting head.

## Finish according to the invocation

For an orchestrated epic, send `## Epic report` through the recorded route. Give the PR, reviewed base, merge base, final head including evidence commits, review scope, dispositions, and remaining blockers. Include milestone proof, final gates, ticket outcomes, patches, decisions, deferrals, probe results, follow-ups, and material changes in resources or sibling coordination. Keep the required handles available for integration follow-up. Leave branch cleanup, merge, reconciliation, and operator reporting to the wave lead.

For `single_epic_wave`, return to `execute-wave` in this session for ordered integration, whole-wave reconciliation, and a single report.

### Integrate a standalone delivery

Evaluate review coverage, ticket acceptance, and authorization to merge separately. A specialized verdict covers only its stated scope. If a second reviewer and approved replacements are unavailable, reassess the risk and collective coverage. Unless the operator requires two reviewers, you can amend the plan to accept one completed independent full review. Never waive independent review, a blocking finding, or stricter project requirements.

Block a merge if a mandatory gate fails or can't run. If a substitute environment can change the result or its coverage is uncertain, decide whether to require target verification. Honor project requirements. For unavailable optional checks, decide whether to merge based on the risk. State the missing observation and an explicit follow-up in the closeout or PR. A merge ruling never turns missing or failing evidence into a pass.

If the operator reserves user experience judgment, you can authorize a reversible merge after assessing risk. Record acceptance as pending. Require the project's feature flag mechanism to keep the change disabled until approval. You can authorize adding a flag through that mechanism. If the project lacks one, hold the merge for operator approval.

Fetch the PR base and head. Confirm the target branch and reviewed head, and retain the reviewed base and merge base. Resolve rebase conflicts through the bounded implementation assignment above. Publish every rebased PR head through the project's permitted workflow. Require an authorized update that fails if the remote head has moved from the confirmed commit. Block integration if publication is forbidden or unavailable.

Before independent review, before running merge gates, and immediately before merging, confirm that the remote PR base and head match the intended branches and the exact commits in the integration checkout. If either moves, stop integration, fetch the new revisions, and reassess the candidate. Treat stale approvals and check results as invalid after any change. Renew required approvals and rerun affected checks before merging.

Assess both the patch and changed base assumptions. Commission scoped independent verification of conflict resolutions, changed patches, affected interactions, or material uncertainty. Run required merge gates on the published candidate. After corrections, update affected records, publish the new head under the same safeguards, and repeat the affected verification.

After the last required verification, stop owned services and confirm their processes exited. Remove only authorized state. Finish operations that need the worktree and retain lane history for commit attribution before branch deletion.

If the operator reserved the merge, report the reviewed head and remaining integration steps, then stop. Otherwise, use the configured merge skill and, when it invokes `gh pr merge`, supply `--match-head-commit` with the verified head. This guards the head only and does not atomically lock the base. Honor project protections and merge queues. If the candidate changes, stop and reassess it under the checks above. Wait for any queued merge to complete, then verify the actual merged result against the verified candidate, accounting for the configured merge strategy. Record the merged revision. If the result is unexpected, stop dependent work and resolve the discrepancy.

For constitutional work, check for pending fast-lane commits on the clean, up-to-date default branch. Even `--epic` includes them. Coordinate unrelated work with its owner and confirm authority before reconciliation. For a merged epic, run `reconcile --epic ID` with the epic ID. For a fast lane, preserve its trailers and run `reconcile` without selecting an epic only when no unrelated closeouts can be affected. After reconciliation, run `derive --write` and commit any changes separately. Run `validate`. Verify stage updates and routed obligations. Never repeat completed merges, reconciliation, or derivation after a pause.

### Report results or preserve a blocker

On interruption, record the blocker, merged and last verified revisions, pending decisions, completed actions, and next step in execution state. Keep independent work moving. Never claim a clean review, acceptance, or successful merge without the corresponding evidence.

As standalone lead, summarize the delivery, PR and merge status, consequential decisions and reasons, outstanding checks and obligations, and next action. Keep details in the closeout or PR. Route framework feedback through the wave lead during a wave. Standalone delivery alone grants no authority to file external feedback or change the framework.
