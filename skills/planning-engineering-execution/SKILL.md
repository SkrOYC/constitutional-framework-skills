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

{% endif %}{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent directory of this invoked skill's `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}In a rendered checkout, use the absolute `dist/gemini-app/` directory as `<skills-root>` and read local files directly. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing references with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules, and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files on disk even if the inline output cuts off.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent directory of this skill's `[Skill directory: <dir>]` path. Use `.agents/skills/` for project installs or `dist/agy-cloud/` in a rendered checkout. List and load managed skills with `lookup_skill` or `lookup_skills`. Fetch missing bundled files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}`<skills-root>` is the directory containing the rendered `grok-bot` skills. Use `~/agent-data/workflows` for a user install, `.grok-bot/skills` for a project install, or `dist/grok-bot/` in a rendered checkout. Read bundled references, schemas, and scripts directly from there.

{% endif %}# Plan engineering execution

Use Stage 4 of the constitutional workflow to convert the approved technical specification into epics and tickets. Paths to stage records are relative to `.constitution/`. Plan the work within the operator's request or authorized handoff. A planning request alone doesn't authorize implementation, publication, or merging.

Read the `SKILL.md` files for `operational-principles`, `engineering-principles`, and `verification-principles`. Reuse any you already read in this context. Read `{{ skills_dir }}/constitution-tooling/references/records.md` for ownership, project mode, certainty, decisions, evidence, and versioning.

For a read-only assessment, inspect relevant inputs and return your recommendation, evidence, gaps, and affected dependencies. Don't initialize records, edit tickets, generate files, or start a spike. During an interview, leave stage records unchanged. A generic request for a plan or the presence of `.constitution/` alone doesn't authorize this stage.

Honor the primary and any secondary archetypes in `constitution.yaml`. When domain risks affect prerequisites, estimates, or proof, load `domain-expertise` and consult only the relevant guidance. Check applicability against project facts. A label alone mandates no foundation, acceptance mode, or gate. For `Other` or uncovered risks, research the gap and route reusable findings and sources to the authorized owner.

## Read the planning inputs

Use `epic.schema.json` and the related schemas in `{{ skills_dir }}/constitution-tooling/assets/schemas/`. From the project root, run tooling commands as `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts COMMAND --root .`. Replace `COMMAND` with the command and its options.

For a planning pass, route a legacy `prd/` layout to `upgrading-constitution` and missing prerequisites to the stage that owns them. Gather the following inputs.

1. Read `product/`, `architecture/`, and `tech-spec/`. Trace capabilities through boundaries and flows to contracts, data models, verification commands, and recipes. Preserve upstream certainty, vocabulary, and stable IDs.
2. Read the operator's decisions and the relevant `constitution-interview` report. Check `reports/open-decisions.yaml` for blocked work and closure paths. Don't edit the register or silently decide an open question.
3. In Brownfield or Evolution mode, check repository evidence and active work. Before reshaping Brownfield work, confirm that completed epics have actuals under `tasks/completed/`, validation passes, and guidelines match implementation. Route discrepancies to their owners.
4. Read `tasks/changelog.yaml` and the generated outstanding obligations in `tasks/critical-path.md` when available. Inspect the specific active or archived records and owner rulings needed for calibration and open obligations.
5. Follow `records.md` to find unresolved Stage 4 referrals across reconciliation reports, including earlier reports and numbered runs on the same day. Check `routed` entries with `stage: tasks` against the register, active plans, and outstanding obligations. Route conflicting rulings to the decision owner and fast-lane overlaps to the affected lead.
6. When planning from `constitution-audit`, read the applicable `reports/audit-*.md` and Tasks interview. Default to the newest relevant audit. Check the finding against its sources, current owners, scheduled work, and any rulings before proposing a ticket.

Stage 4 owns the epic graph, estimates, acceptance criteria, and concurrency settings. Keep requirements and excluded scope in Stage 1, logical boundaries and flows in Stage 2, and stack choices, patterns, schemas, and contracts in Stage 3. Route missing commands, recipes, layouts, and sidecars to Stage 3. Reintroducing excluded scope requires Stage 1 Evolution. Hold only dependent work.

For a bounded correction to a settled decision, use `patching-constitution` within the authorized targets. Supply the ruling, caller, revision, constraints, evidence, checks, and reporting route. The responsible lead verifies the correction and arranges independent review. Don't start a fresh planning pass solely for that correction.

## Build the epic graph

For authorized planning, create `tasks/` if absent or run `init --stage tasks` for empty stubs. Keep stage edits in `tasks/` and the `concurrency` block of `constitution.yaml`, except for initializing ticket-owned spike reports.

### Reserve epic IDs

Before writing epics, run `next-epic-id --count COUNT` with the number of epics to add. Use the returned IDs in order. The sequence runs from `A` through `Z`, then `AA` through `ZZ`, with `OD` reserved. Fill gaps in order. Never choose mnemonic IDs or rename, remove, or repurpose an existing ID.

The command accounts for active and completed epics and the resolved default branch. Validation checks duplicates and, with a visible merge base, missing IDs and sequence violations (`TSK-024`). Existing IDs can remain out of sequence. If history is incomplete, disclose the limited check.

### Define outcomes and dependencies

Give each product epic one or more capabilities from end to end. Follow every boundary the flows cross and verify observable behavior. Avoid dividing the work by implementation layer. Give each ticket one coherent, reviewable outcome.

Keep ticket dependencies inside the epic. Represent a cross-epic need in the epic's `depends_on`. Keep both graphs acyclic and explicit. Set `scope.paths` to coarse repository ownership areas such as packages, applications, or directories. Ticket path hints don't change that ownership. Concurrent code ownership must remain disjoint.

Use `render` to derive waves from dependencies and ownership. Inspect blocked work, overlap, and the longest chain after each split. A scheduling split doesn't waive an ownership error. Preserve independent work when a prerequisite blocks only some consumers.

### Schedule prerequisites

For each guarantee in the technical specification, identify the enforcement mechanism, command, and evidence. Confirm how one worker can reproduce the check before scheduling parallel consumers. If a check is missing, schedule the work that supplies it and the demonstration that it catches a failure and preserves legitimate behavior.

When the project already has a plan, have Stage 3 settle the design of each missing command, live verification recipe, or artifact. Reuse an active unfinished ticket that creates it. If none exists, record and validate a ticket using a working command from the guidelines. If no suitable command exists, route the gap to Stage 3. Give Stage 3 the ticket ID and paths before it writes the declaration or sidecar.

For the first plan, coordinate ticket IDs with Stage 3 and validate the owner links together. In either case, link consumers only after the declarations pass validation (`TS-002` and `TS-007`). Apply the following scheduling rules.

- Plan missing workspace setup, package management, formatting, linting, drivers, environment, and scaffold checks ahead of consumers. Keep the tooling epic free of product behavior. Follow the sourced owner policy for comments, local checks, remote tests, contributions, and release gates.
- Where several epics need missing infrastructure, establish it in a serial foundation with one thin path through the primary interface. Reuse available infrastructure and evidence. Avoid an automatic foundation epic.
- Assign every missing artifact to an active unfinished ticket. If its sidecar lacks an `owner`, include `artifact_path` in the creator's `scope.in`. Leave the sidecar to Stage 3. For `pinned` artifacts, schedule creation and interface verification before concurrent consumers.
- Match missing commands and recipes to the active tickets Stage 3 names as owners. An unfinished ticket or its declared prerequisites must cover missing `acceptance.prerequisite_paths` and recipe `implementation_paths` in `scope.in` without excluding them. Observe the dependencies across epics.
- For an assumption that can change the plan, schedule the least costly decisive pilot or probe before dependent implementation. Reuse evidence that already resolves the uncertainty.

Apply the operator's ordering rules. Otherwise, favor work independent of paid services, then core deterministic behavior over optional or nondeterministic behavior. Prioritize the primary actor's main job before secondary or operational work.

### Estimate and split the work

Before estimating, read `INFO-CAL` and `INFO-EST` from `validate` and the relevant completed epics' `actuals`. Report observed diff lines per point, review rounds per point, and the actual-to-estimate ratio, or explain which data is missing. Exclude `migrated` and `backfilled` estimates and zero actuals without Git attribution from forecast calibration. Disclose differences in `diff_exclusions`.

Estimate ticket effort and uncertainty in points on the scale `1, 2, 3, 5, 8`. Never convert points to time. Account for assumptions and actuals without mechanically inflating estimates. Split work larger than eight points into meaningful outcomes. Aim for independent, negotiable, valuable, estimable, small, and testable tickets.

Use 10,000 to 15,000 authored diff lines as an epic review guide. Estimate aggregate work before execution and apply `diff_exclusions` consistently. Consider worker context, agent slots, memory, devices, services, and budget. Split if it improves review, feasible concurrency, or the longest dependency chain. A size estimate alone doesn't require reslicing or another approval.

### Assign bounded patch ownership

Keep `scope.tech_spec_patchable` for version 2 projects, even when empty. List only Stage 3 sidecars, architecture decision records, `tech-spec/guidelines.md`, and `tech-spec/stack.yaml` delegated to the epic. Raw artifacts stay in code ownership. The epic lead can approve bounded technical corrections only to listed, unpinned files.

For a specific approved correction, use optional `scope.patches`. Confirm that all participating tooling supports explicit grants. Earlier readers reject the added fields. Never infer approval from a proposed fix, a model selection, or passing validation.

- Each grant contains `stage`, an exact existing `path` relative to `.constitution/`, `approved_by`, and `decision` identifying the ruling and correction. Require `field` only for `constitution.yaml`. Stage `product` owns `archetype` and stage `tasks` owns `concurrency`. Each field needs a separate grant and commit.
- During a wave, require `wave_lead` approval for Stage 1, 2, or 4 corrections, pinned contracts, and work beyond the epic lead's delegation. Use `epic_lead` only within that delegation. A standalone autonomous lead acts as `standalone_lead` within the approved epic scope. Respect operator reservations and collaborative decisions. Routine updates to the epic's own execution records remain with its lead.
- Exclude generated files, changelogs, archives, and other epics' files. A substantive change in product scope or logical boundaries requires the owning stage.
- Keep one writer per file, including `constitution.yaml`. Assign corrections to one epic or sequence them. Only the wave lead can transfer ownership between active siblings. Wait until the predecessor records its patch in the closeout. Set `handoff.from` to its bare epic ID and `handoff.revision` to the full lowercase commit ID of its last correction to that file.
- Require the predecessor to merge first. The successor needs the preceding patch and closeout in its checkout and must preserve the edit. Reject stale or concurrent writes.
- Have the execution lead copy the grants exactly to `patches` in the epic plan, identify the invocation and merge order, and revalidate affected plans. Run `validate` and `check-plan` after amendments. Resolve overlap (`TSK-009`), ownership (`TSK-025`), and plan (`PLAN-009`) failures before affected work proceeds.

Execution uses `patching-constitution` for authorized corrections. Require a separate constitution commit and independent review in the epic's pull request. The epic lead records each applied grant in `closeout.patches` with the matching stage, path, applicable field, summary, and full lowercase commit ID.

Keep `closeout.spec_patches` for Stage 3 corrections under `tech_spec_patchable` without explicit grants, or leave it as an empty list. Withdraw unused grants through the authorized lead. Referrals belong in `closeout.routed_upstream`. Leave wave version and changelog updates to reconciliation.

## Write the epic and tickets

Create `tasks/epics/EPIC-<ID>-<slug>.yaml` with the reserved `id`, `name`, `capabilities`, `depends_on`, `scope`, `estimated_diff_lines`, and optional `priority`. Choose `kind` from `tooling`, `foundation`, `product`, and `out_of_band`. Include `source` for an out-of-band epic. Preserve execution records on existing epics. Leave decisions, deviations, closeouts, and actuals to execution and reconciliation.

For each ticket, record the following information in `tickets`.

- Set `id` to `<ACRONYM>-<EPIC><NNN>` using the project acronym and epic ID. Give it a `title` and a behavioral `description` without code.
- Choose `type` from `Feature`, `Chore`, `Spike`, and `Security`. Record `effort`, `depends_on`, the `flows` it implements, and `status: planned`. Ensure every flow has a consumer.
- Use optional `scope.in` for advisory path hints and required creator links. Record exclusions in `scope.out`. Set `stop_conditions` to identify what exceeds authority, which work to hold, and where to escalate it.
- Quote `verification.command` from the guidelines and set `verification.expected` to its success signal. Define the required behavior in `acceptance`.
- Set `certainty` to `open` while a decision blocks implementation. Cite its register ID in the description and stop conditions. Otherwise, use `settled` only when every relevant contract, schema, and boundary is settled. Use `assumed` for remaining uncertainty.
- For audit work only, preserve the finding's schema-valid `category`. Cite the report, finding ID, owner, guarantee, evidence paths, failure cause, proposed prevention, rulings, and residual risk in the description. Separate observed results from proposed checks. Carry the failure and valid case into acceptance. Route scheduled work to its owner without duplicating it. The audit alone neither authorizes a repair nor blocks a wave.
- When taking over a deferred obligation, copy its exact source reference into `replaces`.

### Plan a spike

When a question needs experimentation or a register entry specifies spike closure, schedule a bounded `Spike` ticket ahead of its dependents. If the interview already resolved the decision, cite the ruling and completed report. Don't duplicate a decision-owned spike or use an `OD` spike ID for a ticket.

Set `spike` to `SPK-` followed by the ticket ID. For example, `ABC-C007` owns `SPK-ABC-C007`. Use `closes_decision` when the ticket addresses an existing register entry. Coordinate any change to the register's spike link with `constitution-interview`.

During authorized planning, initialize the missing `spikes/SPK-<ACRONYM>-<EPIC><NNN>.md` from `{{ skills_dir }}/conducting-spikes/assets/templates/spike.md`. Active tickets require the file (`TSK-006`). State the owner, question, permitted scope, ticket effort as the point budget, and decisive observation. Mark results, effort spent, and recommendations pending. Never overwrite a completed report or count the placeholder as evidence.

At execution, have the assigned worker load `conducting-spikes` with the ticket, revision, budget, constraints, expected observation, and return route. Its sole deliverable is the report. The caller evaluates the result and routes proposed changes to the authorized owner. An inconclusive result leaves the question open. Plan any required runnable prototype as a separate, reviewed `Feature` or `Chore` with explicit experimental scope.

Keep calendar commitments out of estimates, tickets, and spike reports. For a quoted product duration in `acceptance.evidence`, declare its exact `literal` and upstream record ID in `acceptance.product_durations`. A spike uses `product_durations` in its front matter (`TSK-010`).

### Specify acceptance evidence

Choose one primary `acceptance.mode` and add `supplementary` modes only when they prove something distinct. In `acceptance.evidence`, state what must be true and the public interface that proves it. Include a command only when the command itself is the claim or the mode requires a measurement, checker, or probe. Cite product meters in `constraints` for benchmark and statistical modes.

Choose the mode that can distinguish success from failure for the actual guarantee.

| Mode | Required evidence |
| :--- | :--- |
| `gherkin` | Given, When, and Then scenarios for discrete deterministic behavior |
| `benchmark` | Metric, threshold tied to a product meter, and measurement command |
| `stat_threshold` | Metric, dataset or split, threshold tied to a product meter, and command |
| `invariant` | Invariant and corpus notes with a checker, proof, or fuzz command |
| `hitl_sil` | Hardware or software in the loop, procedure, and log criteria for passing and failing |
| `visual_regression` | Independent baseline, comparison threshold, and command. Use prechange captures for unchanged regions and reviewed references for intended changes. |
| `contract_test` | Exact assertions against the public interface or schema artifact |
| `runbook_probe` | Plan, apply, and probe commands with the expected final state |
| `live_probe` | Named recipe, scenario from its seed state, and the observation visible to the user or client |

For continuous properties, prefer a measurement, visual comparison, statistical threshold, or invariant. Reuse meaningful interface coverage across tickets. Use a focused unit test only for distinct evidence. A structural invariant can use source evidence when the mode permits it. Avoid mandatory tests per ticket, blanket test-driven development, and coverage quotas.

Set `acceptance.recipe` exactly when `live_probe` is a primary or supplementary mode. Cite a declared recipe only for a gap that other verification can't faithfully cover. Plan a reproducible scenario from a fresh starting state. Tickets in one epic on a shared surface can use one scenario and one manifest with `covers`. Keep `mode: live_probe` in that manifest even for a supplementary probe.

Use `evidence-manifest.schema.json` for execution evidence. Preserve comparison artifacts and required hashes for measurement and visual modes. Distinguish acceptance, review, and merge authority. A mandatory check that fails or can't run blocks merging. A ticket with `fail` or `not_met` can't be `done`.

Reserve `owed` for a recipe's failed readiness probe after one retry or unavailable hardware identified in the plan. A `done` ticket still requires local proof and a closeout follow-up naming the ticket and outstanding check. Never plan a passing result in advance.

Group formatting, type checks, and focused checks of changed paths and dependents with the owning worker. Plan full suites once per epic at the final freeze before the pull request. Reuse valid evidence and rerun affected checks when inputs, environment, or coverage change. Keep independent milestone review separate from cumulative pull request review.

## Preserve obligations and issue scope

Use the generated outstanding obligations to trace deferred tickets, `closeout.tickets_deferred`, and `closeout.follow_ups` across active and archived epics. Copy the printed ticket ID or `EPIC-A#follow-up:<digest>` reference verbatim. Preserve ownership and rulings. Don't create another ledger.

A replacement link transfers responsibility. Closure requires `closeout.obligation_resolutions` with the exact `source`, `outcome: delivered` or `retired`, and common-schema `evidence`. Retirement also requires a `reason` and the authorized ruling. Similar work or a completed ticket alone can't prove delivery.

When `execute-epic-end-to-end` requests an issue plan, work in the assigned lane. Create one `out_of_band` epic with `source: github#<n>` using the same ID, scope, estimate, certainty, and acceptance rules. Keep it outside automatic waves. Respect all prerequisites, including in-band dependencies. An unfinished issue holds only its direct and transitive dependents.

Apply the epic lead's authorized conflict policy to overlaps reported by `render`. Route unresolved conflicts with a running wave to the wave lead before overlapping work begins.

## Close the pass

When setting or changing concurrency, record the operator's worktree layout, branch naming, and merge strategy in `constitution.yaml` under `concurrency`. Preserve other fields. For an authorized change to stage records, update `tasks/changelog.yaml` using `changelog.schema.json`, the semantic version, upstream versions, and observed calibration in the entry text.

Run `render` after changes to epic files and inspect `tasks/critical-path.md`. Never edit the generated file by hand. Check dependencies, ownership, prerequisites, longest chain, affected obligations, and flow coverage. Run `validate` and resolve errors within scope. Report warnings, `INFO-CAL`, `INFO-EST`, and outstanding decisions.

As a leaf, return uncommitted changes, validation results, dependencies, and blockers to the assigning lead. When authorized to commit as the stage owner, include the generated file in an identifiable constitution commit separate from code. Preserve stage ownership and upstream order if related changes share a pull request. For an authorized pull request, run `pr-review-fix-loop` in `documents` mode for constitution-only changes and use full review for implementation.
