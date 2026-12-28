---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent directory of this invoked skill's `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}In a rendered checkout, use the absolute `dist/gemini-app/` directory as `<skills-root>` and read local files directly. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing references with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files written to disk even if inline output truncates.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent directory of this skill's `[Skill directory: <dir>]` path (`.agents/skills/` for project installs, or `dist/agy-cloud/` in a rendered checkout). List and load managed skills with `lookup_skill` / `lookup_skills`, and fetch missing bundled files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}`<skills-root>` is the directory containing the rendered `grok-bot` skills (`~/agent-data/workflows` for a user install, `.grok-bot/skills` for a project install, or `dist/grok-bot/` in a rendered checkout). Read bundled references, schemas, and scripts directly from there.

{% endif %}# Review a pull request

Independently review the cumulative change in a GitHub pull request (PR). Check integration with the captured base, cross-milestone interactions, and final claims within your assigned scope. Return findings to the review coordinator or, for a direct request, to the requester.

This workflow applies in any repository. Without a constitution, use referenced issues, owner requirements, repository instructions, and supported behavior. Skip constitutional checks. Never create records or start a constitutional workflow as a side effect. State any limits on assessing acceptance.

## Confirm the assignment

Read the `SKILL.md` file for `verification-principles` in your own context. When a claim needs engineering judgment, also read `engineering-principles`, even for a document. Resolve these skills by exact name through the host catalog or the supplied rendered installation. Choose other relevant skills by description, project stack, and task. For domain risks, consult the applicable `domain-expertise` references. An archetype alone imposes no check.

Use the requested mode and apply this skill's shared rules.

- For `mode: "full"` or no mode, follow [Full PR review](references/full-review.md).
- For `mode: "standards"`, follow [Standards review](references/standards-review.md).
- For `mode: "spec"`, follow [Spec review](references/spec-review.md).
- For `mode: "documents"`, follow [Documents review](references/documents-review.md) for constitution-only PRs.

A specialized verdict covers only the assigned scope. On a panel, return your own assessment and flag coverage gaps for the coordinator, who checks collective coverage. If you contributed to the change, disclose the conflict. Self-review cannot count as independent review. {% if harness.id == "gemini-app" %}Use Git writes only to clone, fetch, and check out the pinned revisions in your own isolated workspace. Never edit project files, commit, push, publish, merge, or delegate.{% else %}Never edit, run Git write commands, commit, push, publish, merge, or delegate.{% endif %} Request any additional coordination from the caller.

{% if harness.id == "codex" %}For a Claude caller, read [Coordinate Codex and Claude](~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md). Establish your inbox, send the review to the caller's confirmed address, and keep one blocking receive waiter active alongside sends while continuation is expected. Never poll the outer wrapper during a bridge receive. Keep `functions.exec` and its pending `write_stdin` blocked for the receive window. If the wrapper yields a cell ID, use one blocking `functions.wait` for the remaining window. Never use short repeated waits, periodic status checks, or "still waiting" commentary.

{% elif harness.id == "devin-cloud" %}Return the review in your final message, or the requested structured output; a subagent cannot message its caller mid-run, so an urgent escalation goes first in that final message.

{% elif harness.id == "devin-cli" %}Return the review in your final message, or the requested structured output; a subagent cannot message its caller mid-run, so an urgent escalation goes first in that final message.

{% elif harness.id == "gemini-app" %}For delegated review, use the independently rendered framework and your own target checkout. Verify the requested revisions before review. Report inaccessible evidence and mismatches as gaps. Return findings in your final reply, with urgent escalations first. Keep the target read-only and never delegate further.

{% elif harness.id == "agy-cloud" %}Return findings in your final reply (or via `send_message` to the caller's `conversationID` when explicitly requested), urgent escalations first. Keep the checkout read-only — no edits, commits, or pushes — and never delegate further.

{% elif harness.id == "opencode" %}You run as a `general` child session via `subagent`. Return the review in your final message, urgent escalations first; a subagent cannot message its caller mid-run. Keep the checkout read-only — no edits, commits, or pushes — and never delegate further. Load this skill by its exact ID with the `skill` tool or read it at `<skills-root>/reviewing-pull-requests/SKILL.md`.

{% elif harness.id == "grok-bot" %}You run as a fresh `pig-subagent` leaf agent (`tools: ["read", "grep", "find", "ls", "bash"]`, no `edit` or `write`, so you can run `git show`, `git diff`, `gh`, and `validate`; or default `read, grep, find, ls` for offline-snapshot-only reviews). Return the review in your final message (or requested structured JSON schema), urgent escalations first; you cannot message your caller mid-run. Keep the checkout strictly read-only — no file edits, no git write commands, commits, or pushes — and never delegate further. Read this skill directly from `<skills-root>/reviewing-pull-requests/SKILL.md`.

{% endif %}## Confirm the candidate

For `snapshot: ABSOLUTE_DIRECTORY`, read [Offline snapshot](references/offline-snapshot.md) first. Verify the expected base and head commits, checkout, and complete hosted context using its consumer instructions. Skip GitHub fetches. Missing required inputs mean incomplete review.

Otherwise, use `gh` to capture the PR context, referenced issues, exact base and head commits, and complete diff and inventory. Confirm the merge base and compare the inventory with the local change. Recheck the base and head before reporting. A moving candidate invalidates affected evidence.

Confirm the supplied checkout matches the head with clean tracked files. Keep it read-only. Never switch branches, create worktrees, or compete for shared runtime state. If the source is incomplete or the revision differs, identify the gap.

## Evaluate evidence

Identify what must remain true for the change to be safe. Follow affected callers, data paths, failure states, and governing contracts. Choose the least costly check that can decide each material claim.

| Change | Useful decisive evidence |
| :--- | :--- |
| Behavior or bug repair | Real public-interface results, including the failing case and relevant failure paths. |
| Refactor | Preserved interfaces, state transitions, failure semantics, public behavior, and regression coverage. |
| Contract, migration, or stored data | Compatibility against the actual artifact, representative prior data or clients, and rollout/recovery invariants. |
| Concurrency or lifecycle | Ordering, ownership, cancellation, retry, and cleanup traces. Use a targeted schedule or reproducible race when needed. |
| Performance | Comparable workload, environment, baseline, and measurements against the stated threshold. |
| Documents or tooling instructions | Referenced sources, resolvable paths and records, valid structure, and meaningful command or scenario checks when needed. |

Prefer integration, contract, and end-to-end checks. Use focused unit tests when they supply distinct evidence. Require proof for acceptance and material regression risks. Don't impose a test count per ticket, request assertions that mirror the implementation, or report missing unit tests alone.

Assess recorded results independently. Match the revision, inputs, command, environment, exit status, observed outcome, and coverage to each claim. Reuse reliable evidence, including milestone results that apply to the integrated candidate. Preserve historical verified-at commits. Run permitted, focused checks for missing, uncertain, invalidated, unreliable, or explicitly required proof. A change of reviewer alone doesn't invalidate evidence.

If a substitute environment can change the result or coverage, recommend a target check to the lead.

For constitutional tickets, consult `{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/constitution-tooling/references/execution.md` for authorization and closeout rules as needed. A ticket with `fail` or `not_met` cannot be `done`. Accept `owed` only if the recipe's `doctor` fails after one retry or the plan identifies required hardware as unavailable. To remain `done`, the ticket needs local proof and a closeout `follow_ups` entry naming the ticket and missing check. Never report a missing observation as a pass.

## Diagnose defects and check prevention

Cite and quote any requirement a finding depends on. Check project decisions, configured tools, supported interfaces, and actual caller dependencies. Repetition and popularity alone establish no owner preference. Preserve uncertainty around working assumptions. Respect equivalent wording and reasonable implementation choices when intent, behavior, and contracts agree.

Trace each defect to its root cause. Identify the trigger, path, consequence, and similar paths still exposed. Explain why the mistake was possible and whether a boundary, type, interface, or automated check can prevent recurrence. Verify that a protection rejects a failing example and accepts a legitimate one. If a check needs a change or side effect, describe it for the lead.

Always report duplicated logic as an engineering defect, even if both copies work and no rule requires consolidation. Identify the shared behavior, locations, and owners. Explain whether the copies must stay aligned or can evolve independently. Separate observed divergence from possible maintenance costs. Assess consolidation separately. In a specialized review, flag observations outside your assignment for the coordinator without expanding your verdict.

Investigate other code smells before recommending structural changes. Prefer names, types, structure, and invariants over reassuring comments. Respect TSDoc-style contracts and license headers. Comments cannot prove safety or override code, contracts, or acceptance.

## Verify repairs

For verification, obtain the prior reviewed head (`since`), findings, and dispositions. Review the exact delta to the candidate head and its affected dependencies and interactions. Keep complete candidate context available. This scope takes precedence over each mode's initial checklist.

Verify each prior *Act on* finding in scope. Report unresolved items at their original severity. Preserve applicable coverage and reasoned dismissals unless changed evidence invalidates them. Explain any expansion for missing coverage or a changed base, contract, or shared assumption.

Independently verify every behavioral repair, including behavior outside live probes and changes to fixtures, assertions, or thresholds that affect what tests prove. The lead can confirm purely mechanical changes directly.

{% if harness.id == "grok-bot" %}Each verification or further investigation requires a fresh reviewer. Never resume a prior reviewer session. Use the prior report and dispositions as inputs.
{% else %}The original independent reviewer can verify repairs when the host permits continuation. A fresh reviewer uses the same scope and prior results.
{% endif %}
After two related repairs fail on the same premise, state and test that premise before a third attempt. Return the evidence or unresolved question to the coordinator.{% if harness.id != "grok-bot" %} Prefer a fresh independent reviewer at that point, subject to the lead's decision.{% endif %}

## Classify and return the review

Use the lowest severity the evidence supports and the requested mode's report format.

- `P0` covers severe correctness, security, data loss, or production risks that block continuation.
- `P1` covers material defects, broken acceptance or issue closure, contract violations, or serious operational risks.
- `P2` covers smaller correctness, quality, user-facing, or maintenance defects.
- `Investigate` identifies grounded uncertainty and the evidence needed to resolve it.
- `General feedback` covers useful nonblocking observations tied to the PR.

A source trace can establish a defect without execution. Disclose the missing observation separately. Preserve the severity of a proven defect even if its cause remains uncertain. Give the coordinator the evidence, competing explanations, and a check that distinguishes them. The lead decides whether to investigate further, adjudicates findings, and assigns authorized repairs to a fresh fixer. Never become the fixer.

Confirmed `P0` and `P1` findings block affected work. A failed or unavailable mandatory gate blocks merge. Identify missing optional observations and follow-up decisions for the lead. Preserve operator-reserved acceptance decisions as pending.

Return the reviewed base and head, merge base, any `since` commit, assigned mode, coverage, gaps, and findings or their explicit absence. Distinguish checks you inspected from checks you ran. Include these fields with the mode's findings format. An access error, wrong revision, empty response, or incomplete coverage precludes a clean verdict.

Report review completeness, acceptance status and limits, and merge authorization separately. A review or passing check grants no merge authority.

Apply the owner's required gates and contribution policy. Private projects verify locally by default and run remote tests when the owner needs them. Open-source projects accepting outside contributions use continuous integration (CI) checks of behavior by default. Visibility alone doesn't establish that policy. Keep tests separate from authentication, signing, publishing, deployment, and releases unless the owner requires a dependency. Don't require unrelated CI checks.
