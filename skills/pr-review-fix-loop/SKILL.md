---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}# Coordinate pull request review and repairs

Use this workflow for an existing GitHub pull request (PR) when the caller requests independent review and repair. For review alone, use `reviewing-pull-requests`. In any repository, check the cumulative change, interactions, and final PR claims. Earlier milestone reviews cover only their assigned changes.

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}Use the parent directory of this skill's `Base directory: <dir>` as `<skills-root>`.

{% elif harness.id == "gemini-app" %}Use the absolute `dist/gemini-app/` directory as `<skills-root>` in a rendered checkout. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing files with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules, and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files on disk if inline output truncates.

{% elif harness.id == "agy-cloud" %}Use the parent of this skill's `[Skill directory: <dir>]` as `<skills-root>` (`.agents/skills/` or `dist/agy-cloud/`). Load managed skills with `lookup_skill` or `lookup_skills`. Fetch missing resources with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use the directory containing the rendered skills as `<skills-root>` (`~/agent-data/workflows`, `.grok-bot/skills`, or `dist/grok-bot/`). Read bundled resources directly.

{% endif %}Read [Operational principles](../operational-principles/SKILL.md) and [Verification principles](../verification-principles/SKILL.md). When a claim, finding, or proposed correction requires engineering judgment, also read [Engineering principles](../engineering-principles/SKILL.md), even for documents. Reuse guidance you already read in your own context. Consult relevant [Domain expertise](../domain-expertise/SKILL.md) for risks specific to the affected behavior.

## Establish the candidate and authority

Resolve the PR from the caller or `gh pr view`. If no PR exists, report the blocker. Record the repository, PR number, base and head commit hashes, merge base, complete file inventory and diff, comments, reviews, and available checks. Identify governing requirements from the operator, project, referenced issues, and applicable records. Don't initiate constitutional planning or create records just to run this loop.

Follow the caller's approved scope, budget, runtime choices, fallbacks, reporting route, and stopping point. Check host permissions and tool schemas before dispatch and after any capability change. Confirm authority for repairs, commits, pushes, and PR updates separately. Escalate decisions outside your authority through the caller. Hold only affected work.

{% if harness.id == "gemini-app" %}Confirm that the parent checkout matches the candidate head with no tracked changes. Each reviewer must verify the same revisions in an independent checkout. If a reviewer can't fetch the pinned revisions, report the missing coverage. A parent-local snapshot can't substitute for the checkout.

{% else %}Confirm the checkout matches the candidate head with no tracked changes. Reviewers must stay in the supplied checkout without switching branches, creating worktrees, or changing shared runtime state. Check each runtime's network access separately from filesystem permissions.

For offline review, follow the producer and reuse rules in `{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/reviewing-pull-requests/references/offline-snapshot.md`. Supply a complete, immutable snapshot in an ignored worktree directory and the matching checkout. Refresh invalidated material in a separate capture. Never modify a snapshot in use.

{% endif %}## Choose independent coverage

Use the caller's `review_panel` and `pr_review` settings when provided. Otherwise, apply these defaults within the operator's constraints.

| Setting | Purpose | Default |
| :--- | :--- | :--- |
| `review_panel` | Each reviewer's runtime, model, and mode | One independent reviewer for bounded, low-risk changes. Two for broad or high-risk changes. Prefer different approved models or runtimes when available. |
| `pr_review.fix_worker` | Runtime and model for repairs | An approved model suited to the correction. |
| `pr_review.review_escalate_at` | Round for reassessing unresolved findings | 4. Repeated failures can require an earlier investigation. |

Choose `full` for the cumulative change or `documents` when every changed path is under `.constitution/`. Assign specialized `standards` or `spec` reviews according to risk. Record each reviewer's scope in the plan or existing run record. A specialized verdict covers only its assignment. Check collective coverage of the whole PR, including interactions, before declaring review complete.

## Brief the reviewers and fixers

For every assignment, name the required skill and tell the child to load its `SKILL.md` in its own context. Use the host's catalog or supply the path to the role's rendered skill. Don't read a child's skill to write its brief or copy the procedure. Give the outcome, PR identity, revisions, approved decisions, constraints, exclusions, source pointers, required evidence, reporting route, and stop condition. Share relevant evidence without unrelated plans or transcripts.

- Tell each independent reviewer to load `reviewing-pull-requests`. Supply the assigned mode and scope, checkout, and any snapshot. Require a read-only review, root-cause analysis, and the mode's findings format. Prohibit changes to project files and shared runtime state.
- After authorizing a correction, tell a fresh fixer to load `fixing-review-findings`. Give the fixer the reviewer's diagnosis, accepted findings, approved solution, checkout, owned paths, prior attempts, and verification targets. Require uncommitted changes and a report. The lead owns commits and authorized publication.
- Neither role can delegate, change shared Git state, commit, or publish.{% if harness.id == "gemini-app" %} A generalist can clone, fetch, and check out a detached revision only to prepare or refresh its own pinned checkouts. Keep project files read-only during review.{% else %} Prohibit Git write commands in both roles.{% endif %} If a host requires the lead to perform a repair, load the fixer skill in a separate bounded pass. Record the loss of isolation. Self-review never satisfies independent review.

## Dispatch on this host

{% if harness.id == "devin-cloud" %}Check `run_subagent` once at session start. Use `subagent_general` for both roles in this session. Reviewers need `exec` for verification. Explicitly forbid edits, commits, and pushes for reviewers. Give both roles absolute checkout and applicable plan paths on the shared VM. Wait for the final report without polling. Never use `run_workflow`.

If `run_subagent` is absent, handle each repair in a separate lead pass. Record the missing tool and affected roles under `### Execution state` in the plan, or in the run report without a plan. Only the independent reviewer has a child-session fallback. You can request one approval-gated `devin_session_create` call for that reviewer. Proceed only on approval. Supply the repository, pushed branch, PR, revisions, approved mode and model, role skill, read-only limits, and required evidence. Don't rely on paths from another VM. If the call is unavailable, rejected, or unanswered, complete authorized work and report the lack of independent review in execution state and the authorized PR update. Don't claim a clean review or proceed to merge. Reuse that reviewer session for verification when supported.

{% elif harness.id == "devin-cli" %}Use `run_subagent` with `subagent_general` for both roles. Reviewers need `exec` for verification. Explicitly forbid edits, commits, and pushes for reviewers. Give both roles absolute checkout and applicable plan paths. They share this checkout and inherit your model. Wait for completion notifications or use one `read_subagent` call with `block: true` when no other work remains. Never poll. The final message is the report. To continue an independent reviewer, use `run_subagent` with `resume: <agent_id>` in the foreground.

{% elif harness.id == "claude" %}Pass the approved model on every dispatch. For Claude, use the Agent tool with a non-fork type such as `subagent_type: "general-purpose"`. A fork inherits parent history. Check the actual tools available to background agents. For Codex or pi reviewers, use the one-off form and read-only controls of `codex-subagent` or `pi-subagent`. Discover model IDs with the corresponding `models` command. Direct external reviewers to read `~/.claude/skills/reviewing-pull-requests/SKILL.md`.

{% elif harness.id == "codex" %}Use `collaboration.spawn_agent` with `fork_turns: "none"` for fresh Codex reviewers and fixers. Use the approved available model and reasoning effort. Full-history forks inherit both and reject overrides. Children inherit host permissions, so explicitly restrict each role in its brief. Use `followup_task` to continue an independent Codex reviewer. For pi reviewers, use `pi-subagent` with supported read-only controls.

For a Claude caller, reviewer, or fixer, read [Coordinate Codex and Claude](~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md). Launch Claude roles in fresh background sessions with the approved model, effort, permissions, checkout, and stop condition. Direct each role to its own rendered skill under `~/.claude/skills/` or `~/.codex/skills/`. Include the bridge reporting contract and caller identity in cross-runtime briefs. Require Claude to report through native `SendMessage`.

Never poll the outer wrapper during a bridge receive. Keep one waiter active alongside sends. Keep `functions.exec` and its pending `write_stdin` blocked for the receive window. If the wrapper already yielded a cell ID, resume the same cell with one blocking `functions.wait` for the remaining window. Never use repeated short waits, periodic status checks, or "still waiting" commentary during a quiet receive. Report a host limit if the wrapper can't honor the window.

{% elif harness.id == "antigravity" %}Use `invoke_subagent` with fresh context. Select the approved model and role controls from the exposed schema. Children inherit host permissions. Disabling write tools can remove command execution. If a read-only reviewer can't verify identity or investigate a claim, supply a complete snapshot or use an approved capable runtime. Report any remaining gaps. Use `codex-subagent` or `pi-subagent` in one-off mode with read-only controls for external reviewers. Discover model IDs with the corresponding `models` command. Direct reviewers to `~/.gemini/antigravity-cli/skills/reviewing-pull-requests/SKILL.md`.

{% elif harness.id == "agy-cloud" %}Read `<skills-root>/constitution-tooling/references/agy-cloud.md`. Use `invoke_subagent` with `Workspace: "inherit"` and `Model: "inherit"` unless the operator approves a model override. Use `define_subagent(enable_write_tools: true, enable_subagent_tools: false)` for fixers and reviewers who need `run_command`. Disabling write tools removes command execution. Forbid reviewer edits, commits, and pushes explicitly. Use `TypeName: "research"` only for offline snapshots that need neither shell nor network. Wait for reactive wakeup. Never poll `manage_subagents` or invoke `swarm` unprompted. To continue an independent reviewer, use `send_message` with its `conversationID` as `Recipient`.

{% elif harness.id == "gemini-app" %}Read `<skills-root>/constitution-tooling/references/gemini-app.md`. Include the instructions for independent framework and target checkouts in every reviewer brief. Give the pinned framework commit, fetchable target ref, exact revisions, repository-relative paths, and relevant evidence excerpts. Use `invoke_subagent` with fresh `generalist` reviewers. The main conversation handles each repair in a separate pass, commits, and pushes within authorization. Confirm the exact remote head before every review. Wait for completion notifications without polling. To continue an independent reviewer, use `send_message(conversation_id=...)` and require verification of both checkouts again.

{% elif harness.id == "opencode" %}Read `<skills-root>/constitution-tooling/references/opencode.md`. Start each role with `subagent` and `agent: "general"` in a fresh background session. Give absolute paths in the brief. Reviewers need shell commands for verification. Forbid edits, commits, and pushes for reviewers. Reserve `agent: "explore"` for read-only research without commands. Record the approved agent profile and returned `sessionID`. The configured or inherited model applies without per-call model or effort selection. Wait for the final `<subagent>` notice without polling. A notice reporting ongoing work is interim. Use the final message as the report. Pass the recorded `sessionID` to `subagent` for reviewer continuation.

{% elif harness.id == "grok-bot" %}Read `<skills-root>/constitution-tooling/references/grok-bot.md`. Dispatch both roles through `pig-subagent` with runtime `pig`. Discover authenticated model IDs with `bun /home/box/agent-data/workflows/pig-subagent/scripts/harness.ts models`. Use a separate `PIG_WF_SCRATCH` per lane, such as `/workspace/<repo>/.grok-bot/pig-scratch/EPIC-<ID>`. Give each role the absolute path to its rendered `SKILL.md`. Use final reports for results and escalations.

Use a fresh `agent()` call on every review, investigation, and re-review. Never reuse or resume a reviewer session. Set `tools: ["read", "grep", "find", "ls", "bash"]` with explicit read-only rules. Omit `edit` and `write`. Reserve command-free tools for offline snapshots that need no shell. Prefer a stronger or different approved reasoning model from the worker. For fixers, set `cwd` to the lane worktree and enable `bash`, `edit`, `write`, and read tools. For repairs longer than about 10 minutes, use the detached runner and exit marker. Use `PIG_WF_RESUME=<journal>` only for an interrupted, unfinished assignment.

{% else %}Use `spawn_subagent` without a subagent type for Grok roles. Follow the exposed schema and approved model or inheritance policy. Don't pass an unsupported `model` argument. For Codex or pi reviewers, use the one-off form and read-only controls of `codex-subagent` or `pi-subagent`. Discover model IDs with the corresponding `models` command. Direct external reviewers to read `~/.{{ harness.id }}/skills/reviewing-pull-requests/SKILL.md`.

{% endif %}{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" %}For a headless Devin reviewer or fixer, follow [Run Devin CLI headless](~/.{{ harness.id }}/skills/constitution-tooling/references/devin-cli-headless.md). Tell it to invoke the assigned role skill by name from its own Devin CLI installation. Check stderr for rejected calls even on exit code 0.

{% endif %}## Assess review results

Start each initial reviewer in a fresh context. Dispatch reviewers in parallel within the approved limits. Surface urgent defects and failed mandatory checks immediately. Collect every required result before final triage. Retain each reviewer's identity, mode, reviewed base and head, any `since` commit, coverage and gaps, findings or explicit absence of findings, checks inspected or run, and evidence limits.

An empty reply, inaccessible candidate, wrong revision, or incomplete review leaves a gap. Correct the cause and retry once when useful. Try approved replacements. If no approved route supplies the required independent coverage, report the blocker.

If the second reviewer and approved replacements are unavailable, escalate for a coverage and risk decision. During a wave, only the wave lead can reduce the panel. A standalone autonomous epic lead holds that authority within the approved epic. Unless the operator requires two reviews, the authorized lead can amend and revalidate the plan to accept one completed independent full review. A specialized review alone can't qualify. Outside epic execution, follow the operator's explicit fallback or return the decision to the caller.

Before accepting results, confirm the hosted base, head, and requirements. After a rebase or other change, refresh the candidate and reassess affected judgments and integration risks, even when the head hasn't moved. Reuse evidence only when its inputs, environment, and coverage remain applicable. Rerun missing, uncertain, invalidated, or expressly required checks. A change of reviewer alone doesn't invalidate evidence.

## Decide which findings to address

Reviewers own root-cause analysis. If a cause remains unclear, {% if harness.id == "grok-bot" %}assign a fresh independent reviewer to investigate{% else %}continue with the original independent reviewer when supported or assign a fresh independent reviewer to investigate{% endif %}. Keep `Investigate` items open until the evidence supports a disposition. Don't send an unresolved diagnosis to a fixer.

As lead, check each finding against the candidate, governing requirements, and actual consequences. Group duplicate reports while preserving attribution, locations, and distinct effects. Evaluate duplicated logic as an engineering defect even when both copies work. Assess which behavior must stay aligned and whether divergence has occurred. Record the reason for each disposition in the plan, run record, or report.

- **Act on.** Confirmed `P0` and `P1` findings block affected work. Include broken acceptance, failed mandatory gates, false passes, and missing required proof. For `P2` defects, weigh the consequences against repair cost. Consider broken commands, handoffs, contracts, and user-visible effects.
- **Consider.** For a valid smaller defect or improvement whose repair doesn't justify the cost or scope, identify the follow-up owner.
- **Noted.** Retain useful context and historical evidence. An earlier verification hash alone doesn't invalidate a result.
- **Dismissed.** For an unsupported, incorrect, preference-only, or resolved claim, cite the contrary evidence or accepted ruling. A comment can explain intent. It can't establish safe behavior or override a concrete defect.

If the initial review is complete and no *Act on* findings remain, skip repairs and report the result.

## Authorize and verify repairs

Group accepted findings by cause, scope, and required proof. Resolve consequential choices before assigning each batch. Use a fresh fixer for each authorized batch. Never resume a completed implementation worker or use the reviewer as a fixer. If the fixer reports another defect or an unplanned choice, rule on it or escalate before expanding the repair.

For constitutional records, preserve stage ownership. Route a bounded stage correction to a separate authorized `patching-constitution` assignment. Direct the assignee to load that task skill. Keep the correction in a separate constitution commit and require validation and independent review. Route scope or boundary changes to the owning stage. During a documents review, check contradictions, references, and downstream effects. Report opportunities for automated checks separately.

Review the returned changes and evidence. Follow the caller's commit process or have the authorized lead commit and push descriptive, coherent repairs. Avoid empty commits and unrelated changes. Confirm the published head and update PR claims within the approved publication scope.

Require independent verification of every behavioral repair and affected interaction. Include test-only changes to fixtures, assertions, or thresholds that can alter what the evidence proves. Passing runtime checks alone can't replace review. The lead can confirm purely mechanical corrections directly when they leave behavior, assumptions, and claims unchanged.

{% if harness.id == "grok-bot" %}Use a fresh independent reviewer for every verification pass.{% else %}The original independent reviewer can verify the repair where continuation is supported. Otherwise, dispatch a fresh independent reviewer.{% endif %} Reassess panel size against the repair risk. Give each verifier the exact prior reviewed commit as `since`, the repair diff, current base and head, prior report and dispositions, relevant interactions, and reusable evidence. Keep the complete candidate available. Verify every accepted repair. Expand coverage only for missing coverage, changed interactions, or invalidated assumptions. Reopen a dismissal only if its grounds changed.

Triage further findings and repeat the repair and verification steps for unresolved *Act on* findings. After two related repairs fail on the same premise, require the reviewer to state and test that premise before a third attempt. Record the expected invariant, contrary observation, decisive check, and revised diagnosis. {% if harness.id == "grok-bot" %}Use a fresh reviewer as required on this host.{% else %}Prefer a fresh independent reviewer at this point. The lead can retain the original independent reviewer when the host supports continuation.{% endif %}

At `review_escalate_at`, reconsider the diagnosis, evidence, resources, and authority. Change strategy where justified. Follow `pr_review.stop` and the caller's fallback or nonconvergence policy. If no authorized path remains, report the unresolved defect, failed attempts, evidence, and decision needed. A round limit never establishes a pass.

## Report the outcome

Report the final base and head, reviewers, scopes, dispositions and reasons, repairs, strategy changes, follow-up owners, and verification limits. If authorized, post one cumulative PR update at completion or a material blocker unless the owner requires per-round comments. Report these decisions separately.

- **Review completeness.** Require all agreed independent coverage and resolution of every *Act on* finding. No extra clean round is necessary.
- **Acceptance.** Identify passed, failed, missing, and pending observations against project requirements. If a substitute environment might change a result, recommend a target check. Preserve failed results and pending operator decisions.
- **Merge authorization.** This workflow grants none. A failed or unavailable mandatory gate, unresolved blocking finding, or missing required independent review blocks merge. For unavailable optional checks, give the authorized lead the missing observation, risk, and proposed follow-up. Record any ruling and follow-up in the epic closeout when applicable. A risk decision can't convert missing evidence into a pass.
