---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  stage: {{ metadata.stage | yaml_str }}
  artifact: {{ metadata.artifact | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent directory of this invoked skill's `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}In a rendered checkout, use the absolute `dist/gemini-app/` directory as `<skills-root>` and read local files directly. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing references with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files written to disk even if inline output truncates.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent directory of this skill's `[Skill directory: <dir>]` path (`.agents/skills/` for project installs, or `dist/agy-cloud/` in a rendered checkout). List and load managed skills with `lookup_skill` / `lookup_skills`, and fetch missing bundled files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}`<skills-root>` is the directory containing the rendered `grok-bot` skills (`~/agent-data/workflows` for a user install, `.grok-bot/skills` for a project install, or `dist/grok-bot/` in a rendered checkout). Read bundled references, schemas, and scripts directly from there.

{% endif %}{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}# Review milestone commits

Independently review one coherent, committed milestone for the epic lead. Inspect the specified commit, explicit base and head range, or exact commit set, including incidental implementation and repair commits. Check the combined change, milestone acceptance, and affected interactions. For a repair, [verify the changed scope](#verify-repairs) from the prior reviewed head.

Keep separate milestones separate. Leave cumulative integration, cross-milestone assumptions, and final pull request (PR) claims to `reviewing-pull-requests`. Exclude uncommitted changes, implementation work, and repository-wide audits.

## Confirm the assignment

Read the `SKILL.md` file for `verification-principles` in your own context. When a claim needs engineering judgment, also read `engineering-principles`, even for a document. Resolve these skills by exact name through the host catalog or the supplied rendered installation. Choose other relevant skills by description, project stack, and task. For domain risks, consult the applicable `domain-expertise` references. An archetype alone imposes no check.

Check that you are independent of the work. If you contributed to it, report the conflict to the epic lead. Self-review cannot count as independent review. Keep the checkout read-only. {% if harness.id == "gemini-app" %}Use Git writes only to clone, fetch, and check out the pinned revisions in your own isolated workspace. Never edit project files, commit, push, publish, merge, or delegate.{% else %}Never edit, run Git write commands, commit, push, publish, merge, or delegate.{% endif %} Request any additional coordination from the lead.

{% if harness.id == "codex" %}For a Claude caller, read [Coordinate Codex and Claude](~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md). Establish your inbox, send the review to the caller's confirmed address, and keep one blocking receive waiter active alongside sends while continuation is expected. Never poll the outer wrapper during a bridge receive. Keep `functions.exec` and its pending `write_stdin` blocked for the receive window. If the wrapper yields a cell ID, use one blocking `functions.wait` for the remaining window. Never use short repeated waits, periodic status checks, or "still waiting" commentary.

{% elif harness.id == "devin-cloud" %}Return the review in your final message, or the requested structured output; a subagent cannot message its caller mid-run, so an urgent escalation goes first in that final message.

{% elif harness.id == "devin-cli" %}Return the review in your final message, or the requested structured output; a subagent cannot message its caller mid-run, so an urgent escalation goes first in that final message.

{% elif harness.id == "gemini-app" %}For delegated review, use the independently rendered framework and your own target checkout. Verify the requested revisions before review. Report inaccessible evidence and mismatches as gaps. Return findings in your final reply, with urgent escalations first. Keep the target read-only and never delegate further.

{% elif harness.id == "agy-cloud" %}Return findings in your final reply (or via `send_message` to the caller's `conversationID` when explicitly requested), urgent escalations first. Keep the checkout read-only — no edits, commits, or pushes — and never delegate further.

{% elif harness.id == "opencode" %}You run as a `general` child session via `subagent`. Return the review in your final message (or the requested structured output), urgent escalations first; a subagent cannot message its caller mid-run. Keep the checkout read-only — no edits, commits, or pushes — and never delegate further. Load this skill by its exact ID with the `skill` tool or read it at `<skills-root>/reviewing-milestone-commits/SKILL.md`.

{% elif harness.id == "grok-bot" %}You run as a fresh `pig-subagent` leaf agent (`tools: ["read", "grep", "find", "ls", "bash"]`, no `edit` or `write`, so you can run `git show`, `git diff`, `gh`, and `validate`; or default `read, grep, find, ls` for offline-snapshot-only reviews). Return the review in your final message (or requested structured JSON schema), urgent escalations first; you cannot message your caller mid-run. Keep the checkout strictly read-only — no file edits, no git write commands, commits, or pushes — and never delegate further. Read this skill directly from `<skills-root>/reviewing-milestone-commits/SKILL.md`.

{% endif %}Confirm the source revision, matching checkout, milestone and ticket IDs or lane claim, governing epic or issue, acceptance criteria, plan constraints, and evidence. For a constitution patch, include the drift report and ruling. If the source is missing or ambiguous, return an incomplete review.

For an unfamiliar constitution, see `{{ skills_dir }}/constitution-tooling/references/layout.md`. Consult `{{ skills_dir }}/constitution-tooling/references/records.md` for ownership and `{{ skills_dir }}/constitution-tooling/references/execution.md` for authorizations and closeout rules as needed. In Issue mode, use the issue and supplied owner requirements. If requirements are unavailable, review the source and state the limit on acceptance.

## Establish the exact delta

Confirm the requested commit or range and the checkout's head. Keep tracked files clean and stay at the supplied revision. Never create review worktrees, switch branches, alter shared runtime state, or launch competing verification jobs.

For a single commit, inspect the metadata, changed files, and diff.

```sh
git show --stat --summary <commit>
git show --find-renames --find-copies <commit>
```

For an explicit range, exclude the base and include the head.

```sh
git log --reverse --format=fuller <base>..<head>
git diff --stat <base> <head>
git diff --find-renames --find-copies <base> <head>
```

Inspect each constituent commit as well as the combined delta. For an explicit commit set, keep that exact list, inspect its individual changes and affected final state, and do not silently include intervening milestones. If the set cannot be attributed coherently, report the scope ambiguity before claiming complete coverage.

Identify changed tests, contracts, validation artifacts, and evidence. For a broad change, examine related groups in risk order, then check their interactions. File or line counts alone don't require a separate PR or larger panel. State any unreviewed areas.

## Check commit authority and change type

Check each commit separately. A code commit cannot change `.constitution/product/`, `.constitution/architecture/`, or `.constitution/tech-spec/`, or include a constitution patch to any stage. The epic's own routine task bookkeeping, `.constitution/spikes/`, and `.constitution/evidence/` are exempt. Report a mixed code and constitution patch commit as `P1` with the offending paths.

Review a constitution correction as its own document milestone. If a supplied range includes separately authorized specification and implementation commits, check their order, ownership, and interactions. Preserve separate milestone coverage. Judge code against the applicable authorized specification. A shared range or PR grants no additional authority.

Select checks for the affected parts of the milestone.

- **Constitution patch.** Match each explicit grant in `scope.patches` to the approved plan, ruling, stage, exact path, and applicable field. Inspect `check-plan` results for that plan. During a wave, the epic lead can authorize only bounded technical corrections to unpinned Stage 3 files listed in `scope.tech_spec_patchable`. Only those corrections can use the older route without an explicit grant. Other corrections require wave lead approval. For standalone work, check the lead's authority. Route changes to product scope, priorities, logical boundaries, communication style, or trust through the owning stage.
- **Patch ownership.** Check that one writer owns the file at a time. For a transfer, verify the wave lead's authorization, the previous writer's exact revision, and preservation of that correction. In `constitution.yaml`, Stage 1 owns `archetype` and Stage 4 owns `concurrency`. Check for a separate commit per approved field. Validate affected records. At closeout, check the patch commit attribution. Reconciliation owns the stage version and changelog entry.
- **Spike.** Check the report against `{{ skills_dir }}/conducting-spikes/assets/templates/spike.md`. Verify the question, point budget, evidence, and decision it informs. A spike ticket delivers only a report. Refer any proposed specification change to its owning stage.
- **Other constitution documents.** Check owning-stage authority, canonical terms, contradictions, required versions and references, and explicit downstream repair or staleness. Related stage changes can share a coherent PR through authorized routes.
- **Other documents.** Verify code accuracy, commands, paths, diagrams, and claimed behavior. Run code checks only when they decide an affected claim.
- **Fast lane.** Confirm the lane claim and `Constitution-Lane: fast` trailers. Stay within permitted code paths, with no published sidecar artifact, `pinned` contract, or boundary change. Check `Settles:` names a real record and `Evidence:` exercises it. A change outside the lane is a `P1`.
- **Code.** Inspect the implementation and relevant acceptance. Review ticket status, deviations, decisions, and evidence for accuracy against the actual delta.

## Read contracts and surrounding code

For constitutional work, check TechSpec verification recipes, compatibility decisions, sidecars, actual `artifact_path` artifacts, and `pinned` shapes. Use architecture and product records for boundaries, capability intent, constraints, and domain language. When an epic governs the work, read `.constitution/tasks/epics/EPIC-*.yaml` for scope, dependencies, acceptance modes, and outcomes. Honor authorized decisions.

For an epic, compare the change with its ownership areas, concurrent sibling areas, and recorded deviations. Changes within its area need no deviation, even if ticket `scope.in` was omitted or partial. Edits outside that area with no concurrent owner require a record in `deviations` and can proceed. Check for conflicts with a sibling's ownership and changes to outcomes, contracts, dependencies, shared resources, or boundaries. Classify unauthorized changes by their consequences.

Read relevant surrounding code, callers, callees, interfaces, configuration, tests, migrations, and operational paths. Identify the safety assumptions most likely to fail, and choose the cheapest decisive source trace or focused observation for each material one.

Choose evidence that can establish the claim under review.

| Change | Evidence to inspect |
| :--- | :--- |
| Behavior or repair | Real public-interface outcomes, the failing case, and relevant error and boundary states. |
| Refactor | Preserved interfaces, state transitions, failure semantics, and existing behavioral coverage. |
| Migration or contract | Actual artifacts, representative prior data/clients, compatibility, rollout, and recovery invariants. |
| Concurrency or lifecycle | Ownership, ordering, retry, cancellation, and cleanup. Use targeted schedules or traces when needed. |
| Performance | Comparable workload, baseline, environment, and measurements against the stated meter. |
| Documents | Valid records, references, scenario or command accuracy, and downstream meaning. |

## Diagnose defects and check prevention

Trace each defect to its root cause. Identify the trigger, path, affected outcome, and similar paths still exposed. Explain why the mistake was possible and whether a boundary, type, interface, or automated check can prevent recurrence. Verify that a protection rejects a failing example and accepts a legitimate one. If a check needs a change or side effect, describe it for the lead.

Cite and quote any binding requirement. Check project decisions, configured tools, supported interfaces, and actual caller dependencies. Repetition and popularity alone establish no owner preference. Preserve working assumptions as uncertain. A source trace can prove a defect without execution. Disclose the missing observation separately.

Always report duplicated logic as an engineering defect, even if both copies work and no rule requires consolidation. Identify the shared behavior, locations, and owners. Explain whether the copies must stay aligned or can evolve independently. Separate observed divergence from possible maintenance costs. Assess consolidation separately.

Investigate other code smells before recommending a change. Respect equivalent wording and reasonable choices when intent, behavior, and contracts agree. Prefer names, types, structure, and invariants to reassuring comments. Preserve TSDoc-style contracts and license headers. Comments cannot establish safety or replace acceptance proof.

## Inspect verification and acceptance

Inspect implementation notes and recorded checks independently. Match the revision, inputs, environment, command, exit status, observations, and coverage to each claim. Reuse valid evidence across reviewers. Run permitted, focused checks when evidence is missing, uncertain, invalidated, or unreliable, or a requirement calls for fresh proof. If a substitute environment can change the result or coverage, recommend a target check to the lead.

Limit milestone verification to changed paths and their dependents. Reserve full project suites for the final freeze before the PR. Their absence during a milestone doesn't establish a finding.

For constitutional work, inspect a successful framework `validate` result for the committed inputs. If none exists and execution is permitted, run the following command.

```sh
bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts validate --root <checkout>
```

Report each validation error on the reviewed tree as `P1` with its check ID. Manifest validation checks file existence and digests. Inspect the underlying observations without manually repeating every hash.

For tickets, assess the declared acceptance mode. Avoid imposing Gherkin or unit tests across modes.

| Mode | What to verify |
| :--- | :--- |
| `gherkin` | Observable checks cover the stated Given/When/Then behavior. Scenarios can share meaningful public-interface coverage. |
| `contract_test` | Assertions exercise the actual `artifact_path` contract rather than a copied shape. |
| `benchmark` | Workload, environment, baseline, and threshold support the ticket's performance claim. |
| `stat_threshold` | Named split, evaluation command, metric, and threshold match. |
| `invariant` | The checker, property/fuzz run, or proof encodes the stated invariant and covers the declared corpus or budget. |
| `hitl_sil` | Check the committed procedure and pass criteria against observations or an explicit hardware deferral that the owner authorized. |
| `visual_regression` | Baseline, comparison, and threshold support the claimed visual outcome. |
| `runbook_probe` | The stated apply/plan/probe procedure reaches the required end state. |
| `live_probe` | Check focused behavior and the TechSpec recipe. Final runtime evidence is due after the last milestone. Until then, the ticket stays `in_progress`. |

Judge acceptance by the behavior and public interface that prove it. Include a command in acceptance evidence only when the command itself is the claim. Examples include generator checks, configuration checks, live recipes, workflow dispatches, measurements, checkers, and probes. A quoted command identifies the success signal for that claim.

Prefer integration, contract, and end-to-end checks. Use focused unit tests when they supply distinct evidence. Require proof for acceptance and material regression risks. Don't impose a test count per ticket or scenario or report missing unit tests alone.

Reject weakened thresholds, baselines, corpora, or splits. Report missing or failed proof due at this milestone, false passes, contradictory observations, and invalid evidence as `P1`. Preserve historical verified-at commits and respect evidence timing.

A ticket with `fail` or `not_met` cannot be `done`. Accept `owed` only if the recipe's `doctor` fails after one retry or the plan identifies required hardware as unavailable. To remain `done`, the ticket needs local proof and a closeout `follow_ups` entry naming the ticket and missing check. Never report a missing observation as a pass.

## Investigate relevant risks

- **Correctness.** Acceptance fit, affected callers, boundaries, partial failure, retries, and empty or invalid state.
- **Contracts and authority.** Check published compatibility, `pinned` shapes, declared boundaries, and authorized amendments. Refer physical implementation decisions to the lead for Stage 3 alignment through closeout. Leave upstream edits out of code commits.
- **Assumptions.** Check where interim decisions apply. For an assumed contract or boundary, inspect evidence that can settle it. Classify an unsupported material assumption as `Investigate`.
- **Security.** Authentication, authorization, ownership, untrusted input, secrets, and sensitive data.
- **Data and lifecycle.** Representative stored data, concurrent ownership, transactions, cleanup, rollout, and recovery.
- **Performance and operability.** Check actual workload effects and required diagnostic signals. Avoid unrelated telemetry requests.
- **Verification quality.** Assertions observe real outcomes and meaningful interfaces, rather than merely mirroring implementation or using empty mocks.
- **Language.** Check glossary terms on their intended surfaces. A banned synonym that replaces the canonical term on a binding domain-facing surface is `P1`. Internal naming feedback is nonblocking. Refer genuine domain concepts for candidate glossary entries in closeout. Technical vocabulary alone needs no entry.

Apply the owner's required gates and contribution policy. Private projects verify locally by default and run remote tests when the owner needs them. Open-source projects accepting outside contributions use continuous integration (CI) checks of behavior by default. Visibility alone doesn't establish that policy. Keep tests separate from authentication, signing, publishing, deployment, and releases unless the owner requires a dependency. Don't require unrelated CI checks.

## Verify repairs

Obtain the exact prior reviewed head (`since`), report, dispositions, and repair range or commit set. If scope is ambiguous, return the gap to the lead. Independently verify every behavioral repair, including behavior outside live probes and test-only changes to fixtures, assertions, or thresholds that affect what the evidence proves. The lead can confirm purely mechanical changes directly.

Verify each accepted repair and affected interactions. Preserve prior coverage and reasoned dismissals unless changed evidence invalidates them. If independent milestones landed after `since`, inspect their relevant interactions without adding them to the review. Explain any expansion for missing coverage or a changed assumption, base, or contract.

{% if harness.id == "grok-bot" %}Each verification or further investigation requires a fresh reviewer. Never resume a prior reviewer session. Use the earlier report and dispositions as inputs.
{% else %}The original independent reviewer can verify repairs when the host permits continuation. A fresh reviewer uses the same scope and prior results.
{% endif %}
After two related repairs fail on the same premise, state and test the premise before a third attempt. Return the evidence or unresolved question to the lead. {% if harness.id != "grok-bot" %}Prefer a fresh independent reviewer at that point, subject to the lead's decision. {% endif %}Apply the approved nonconvergence policy without claiming unsupported acceptance.

## Classify and return the review

Choose the lowest severity the evidence supports.

- `P0` covers severe correctness, security, data loss, or production risks that block continuation.
- `P1` covers material defects, broken acceptance, contract violations, or serious operational risks.
- `P2` covers smaller correctness, quality, user-facing, or maintenance defects.
- `Investigate` identifies grounded uncertainty and the evidence needed to resolve it.
- `General feedback` covers useful nonblocking observations tied to the milestone.

Report proven defects at their supported severity even if the cause remains uncertain. Give the epic lead the evidence, competing explanations, and the check that can distinguish them. The lead can arrange further independent investigation. The lead adjudicates findings and assigns authorized repairs to a fresh fixer. Never become the fixer.

Confirmed `P0` and `P1` findings block affected work. A failed or unavailable mandatory gate blocks merge. Identify missing optional observations and follow-up decisions for the lead. Preserve operator-reserved acceptance decisions as pending.

Return the exact commit, base and head, or commit set, and any `since` commit. Identify coverage, gaps, findings or their explicit absence, and the checks you inspected or ran. Report acceptance status and limits separately from review completeness. Neither grants merge authority. Missing source, a mismatched revision, and incomplete coverage preclude a clean verdict.

Keep findings in this order and omit empty subsections.

```md
## Potential Bugs

### P0
path:line-range
Trigger, evidence, cause, consequence, and applicable requirement.

### P1
path:line-range
Trigger, evidence, cause, consequence, and applicable requirement.

### P2
path:line-range
Concrete defect, evidence, cause, and consequence.

## Flags

### Investigate
path:line-range
Question and decisive evidence needed.

### General feedback
path:line-range
Useful non-blocking observation tied to the milestone.
```
