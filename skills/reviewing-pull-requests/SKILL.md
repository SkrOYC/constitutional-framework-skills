---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent directory of this invoked skill’s `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}In a rendered checkout, use the absolute `dist/gemini-app/` directory as `<skills-root>` and read local files directly. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing references with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files written to disk even if inline output truncates.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent directory of this skill’s `[Skill directory: <dir>]` path (`.agents/skills/` for project installs, or `dist/agy-cloud/` in a rendered checkout). List and load managed skills with `lookup_skill` / `lookup_skills`, and fetch missing bundled files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}`<skills-root>` is the parent directory of this skill’s installed directory: `~/.config/opencode/skills` for a user install or `.opencode/skills` for a project install. Read bundled references and assets directly from there; load skills by their exact ID with the `skill` tool.

{% elif harness.id == "grok-bot" %}`<skills-root>` is the directory containing the rendered `grok-bot` skills (`~/agent-data/workflows` for a user install, `.grok-bot/skills` for a project install, or `dist/grok-bot/` in a rendered checkout). Read bundled references, schemas, and scripts directly from there.

{% endif %}# Reviewing pull requests

Review a complete, revision-bound PR candidate in the requested mode. Use the matching workflow:

- `mode: "standards"`: [Standards review](references/standards-review.md).
- `mode: "spec"`: [Spec review](references/spec-review.md).
- `mode: "documents"`: [Documents review](references/documents-review.md), for constitution-only PRs.
- `mode: "full"` or no mode: [Full review](references/full-review.md).

Run that workflow's checks with the shared rules below. An axis review covers only its axis and does not claim a full review.

{% if harness.id == "codex" %}For a Claude caller, read [Coordinate Codex and Claude](~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md). Establish your inbox, send the review through the caller's confirmed address, and keep one blocking receive waiter active alongside sends while the assignment expects continuation. Preserve the review-only scope.

{% elif harness.id == "devin-cloud" %}Return the review in your final message, or the requested structured output; a subagent cannot message its caller mid-run, so an urgent escalation goes first in that final message.

{% elif harness.id == "devin-cli" %}Return the review in your final message, or the requested structured output; a subagent cannot message its caller mid-run, so an urgent escalation goes first in that final message.

{% elif harness.id == "gemini-app" %}For delegated review, use the independently rendered framework and your own target checkout. Verify the requested revisions before review. Report inaccessible evidence and mismatches as gaps. Return findings in your final reply, with urgent escalations first. Keep the target read-only and never delegate further.

{% elif harness.id == "agy-cloud" %}Return findings in your final reply (or via `send_message` to the caller's `conversationID` when explicitly requested), urgent escalations first. Keep the checkout read-only — no edits, commits, or pushes — and never delegate further.

{% elif harness.id == "opencode" %}You run as a `general` child session via `subagent`. Return the review in your final message, urgent escalations first; a subagent cannot message its caller mid-run. Keep the checkout read-only — no edits, commits, or pushes — and never delegate further. Load this skill by its exact ID with the `skill` tool or read it at `<skills-root>/reviewing-pull-requests/SKILL.md`.

{% elif harness.id == "grok-bot" %}You run as a fresh `pig-subagent` leaf agent (`tools: ["read", "grep", "find", "ls", "bash"]`, no `edit` or `write`, so you can run `git show`, `git diff`, `gh`, and `validate`; or default `read, grep, find, ls` for offline-snapshot-only reviews). Return the review in your final message (or requested structured JSON schema), urgent escalations first; you cannot message your caller mid-run. Keep the checkout strictly read-only — no file edits, no git write commands, commits, or pushes — and never delegate further. Read this skill directly from `<skills-root>/reviewing-pull-requests/SKILL.md`.

{% endif %}## Evidence and review judgment

{% if harness.id == "codex" %}Review consequences: use the governing intent and observable behavior to tell defects from equivalent wording or reasonable implementation choices. A finding needs an affected outcome, binding requirement, or concrete operational failure; do not prescribe an abstraction merely to reconcile harmless differences. Required gate failures and demonstrated correctness defects still need an honest disposition, though a compatible interpretation may establish that no code change is needed.

{% elif harness.id == "devin-cloud" %}{% endif %}State the important safety assumptions, what must remain true for the change to be safe, then decide each with the cheapest evidence, following affected callers, data paths, failure states, and governing contracts. Match proof to the change:

| Change | Useful decisive evidence |
| :--- | :--- |
| Behavior or bug repair | Real public-interface results, including the failing case and relevant failure paths. |
| Refactor | Preserved interfaces, state transitions, failure semantics, and public behavior; existing regression coverage. |
| Contract, migration, or stored data | Compatibility against the actual artifact, representative prior data or clients, and rollout/recovery invariants. |
| Concurrency or lifecycle | Ordering, ownership, cancellation, retry, and cleanup traces; a targeted schedule or reproducible race when needed. |
| Performance | Comparable workload, environment, baseline, and measurements against the stated threshold. |
| Documents or tooling instructions | Referenced sources, resolvable paths and records, valid structure, and meaningful command or scenario checks when needed. |

Prefer useful existing coverage and real behavior checks. Pure unit tests are rare high-value exceptions, and missing unit tests alone is not a finding. Do not impose a test-per-ticket quota or request implementation-mirroring assertions. Missing evidence matters when a concrete acceptance claim or material regression risk lacks proof.

Ground findings in the candidate, surrounding code, referenced requirements, or established project conventions, and cite and quote any requirement a finding depends on. A decisive source trace can prove a defect without runtime execution; disclose execution limits without downgrading an established bug to speculation. An uncertain claim needs a concrete question and evidence path.

Code smells prompt investigation, not a prescribed refactor; explain the actual consequence before recommending structural change. Prefer names, types, structure, and invariants over ordinary code comments, with TSDoc-style contracts and license headers exempt. Comments explain intent; they do not prove safety or override code, contracts, or acceptance.

## Candidate inputs

When the caller supplies `snapshot: ABSOLUTE_DIRECTORY`, expected `head: HEAD_SHA`, and a checkout, read [Offline snapshot](references/offline-snapshot.md) first; its completeness and revision checks replace GitHub fetch steps. Use the snapshot for hosted context and the matching checkout for surrounding code. A missing required input produces an incomplete-review report.

Without a snapshot, capture and confirm the base and head SHAs, merge base, full diff and changed-file inventory, PR context, and referenced issues. Confirm the supplied checkout matches the head with no tracked edits. Keep the review read-only: do not switch branches, create worktrees, or compete for shared runtime state. Do not review a partial diff as if it were the whole candidate.

## Milestone evidence and verification rounds

A milestone review covers its scoped implementation and acceptance. A PR review accounts for the full cumulative delta, cross-milestone interactions, integration with the captured base, and final PR claims; reuse valid milestone evidence without assuming it proves the integrated PR.

When the prompt names `since` and prior findings, review the delta from that exact commit to the head plus its affected dependencies and interactions, retaining complete candidate context. Confirm each prior Act-on finding is resolved and report unresolved ones at their original severity. Do not reopen a reasoned dismissal unless the delta or other changed evidence invalidates its grounds. Expand coverage when a base change, repaired shared assumption, changed contract, or missing prior coverage requires it.

{% if harness.id == "codex" %}This verification scope takes precedence over a mode's initial full-review checklist. Complete candidate context is there for interactions, not a reason to repeat unaffected analysis or rebuild unchanged capture material; name any reason to expand. Continuing reviewers and fresh verifiers apply the same scope and preserve prior dispositions.

{% elif harness.id == "devin-cloud" %}{% endif %}Inspect recorded results by source and input identity, command, environment, outcome, and coverage. Rerun only invalidated, unreliable, missing, risk-driven, or required checks; a role change alone does not invalidate evidence. Historical verified-at evidence stays historical: assess whether its inputs cover the candidate rather than demanding a fresh SHA label.

Every final behavioral repair needs scoped independent review, whether or not a live probe covers that behavior, because runtime checks and review answer different questions.

## Completion and authority

Return the reviewed base/head and any `since` SHA, coverage completed and gaps, findings or an explicit statement that there are none, and verification results inspected or run, with acceptance evidence limits stated separately. An access error, wrong revision, empty response, or incomplete coverage is not a clean review. These fields take precedence over a mode's restrictions on text outside findings; keep its findings format.

Review completeness, acceptance status, and merge authorization are distinct; clean review or passing checks do not imply merge permission. Apply required owner gates without inventing a universal CI requirement. Private projects verify locally by default, and remote tests require an owner need. Open-source projects accepting outside contributions use contribution CI behavior checks by default; visibility alone does not establish contribution policy. Keep test workflows/actions separate from authentication, signing, publishing, deployment, and release execution, adding a dependency between them only when the owner requires it.
