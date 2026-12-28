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

{% endif %}# Specify technical implementation

Use Stage 3 of the constitutional workflow to translate approved product requirements and logical architecture into technical decisions. Stage 4 plans against those decisions. Paths to stage records are relative to `.constitution/`.

Read the `SKILL.md` files for `operational-principles`, `engineering-principles`, and `verification-principles`. Reuse any you already read in this context. Read `{{ skills_dir }}/constitution-tooling/references/records.md` for ownership, project mode, certainty, evidence, decisions, vocabulary, and versioning.

## Identify the request

Honor the operator's scope, standing instructions, and authorized handoffs. A general engineering question or the presence of `.constitution/` alone doesn't start this workflow.

- For a focused assessment, inspect the supplied facts and relevant sources. Return the recommendation, risks, checks, evidence limits, and open decisions. Stay read-only. Don't initialize records, run a side-effecting experiment, or start a full pass.
- During an interview, apply the decision criteria without writing stage records. Leave any authorized experiments and reporting to `constitution-interview`.
- For a decisions pass, choose the stack and settle the design before Stage 4 plans the work. In Evolution mode, change only the authorized decisions and their consequences.
- For an alignment pass, address discrepancies in a Brownfield project or outstanding referrals after a wave merges and reconciliation finishes. Reopen a settled ruling only at the operator's request.
- For a bounded correction to a settled decision, use `patching-constitution` and skip the full pass. Give the task the authorized ruling, caller, revision, exact targets, constraints, evidence, checks, and return route. The responsible lead verifies the result, owns the separate constitution commit, and obtains independent review.

Keep product scope in Stage 1. Route changes to responsibilities, trust boundaries, or protocol categories to Stage 2. Leave epic and ticket planning to Stage 4. Identify the affected work and continue independent work.

A stage pass writes only `tech-spec/`. During a wave, escalate pinned contracts and corrections beyond the epic's delegated `scope.tech_spec_patchable` files to the wave lead.

## Establish the decision context

For both assessments and full passes, honor the declared primary and any secondary archetypes. When a decision involves domain risks, load `domain-expertise` and consult the relevant references for the affected interfaces and failure modes. Check applicability against project facts. A label alone establishes no technology or verification requirement. Research gaps, including `Other`, and route reusable findings and sources to the authorized owner.

For a full pass, route a legacy `prd/` layout to `upgrading-constitution` and missing prerequisites to the stage that owns them. Gather the following inputs before choosing technologies.

1. Read `constitution.yaml`, `product/`, and `architecture/`. Preserve the product vocabulary, constraints, operator preferences in `product/vision.md`, boundaries, flows, and risks.
2. In Greenfield mode, mark unverified proposals `assumed` with an explicit `assumption`.
3. In Brownfield or Evolution mode, inspect the implementation, lockfiles, layout, and artifacts. Cite repository paths for observed facts. Report conflicts with binding records. Repeated code alone doesn't establish an owner preference.
4. Read session rulings, relevant `constitution-interview` reports, and `reports/open-decisions.yaml`. Mark a dependent record `open` with its `decision` ID. For unresolved choices, give the authorized decision-maker the question, blocked work, options, trade-offs, and recommendation. Leave register changes to the interview or reconciliation.
5. Follow `records.md` to find unresolved Stage 3 referrals across reconciliation reports, including earlier reports and numbered runs on the same day. Check `routed` entries with `stage: tech-spec` for code decisions, drift, missing commands, and unsettled records. Match `refused_settles` to their referrals and route corrections to each record's owner.

### Verify external claims

Research external technologies by default. Check relevant versions, API changes, compatibility, and breaking changes against authoritative sources before selecting a pin. Reuse verifiable evidence from interviews, the project, or a parent when versions, inputs, and constraints match. Refresh claims affected by changes. Apply relevant installed language guidance.

When delegating research, first consult `{{ skills_dir }}/constitution-tooling/references/execution.md` for the host. Send independent questions together within approved capacity. Give each fresh researcher a self-contained, read-only assignment with the revision, decision, sources, constraints, exclusions, expected proof, reporting route, and stop condition. Specify the approved model or profile where supported.

Require the canonical URL, version, date checked, supported claim, limits, and recommendation. Leaf agents return findings without delegation, edits, commits, or pushes. If you are a leaf, request coordination from your lead.

External evidence can establish a dependency's capabilities. Use repository evidence or observations of the project to establish what this system does. Never infer behavior from an empty test suite, a successful build, or a report that still awaits observations.

## Record the specification

For authorized writes, create missing files during the pass or run `init --stage tech-spec` for empty stubs. Use the schemas in `{{ skills_dir }}/constitution-tooling/assets/schemas/`. From the project root, run tooling commands as `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts COMMAND --root .`. Replace `COMMAND` with the command and its options.

### Pin the stack

In `tech-spec/stack.yaml`, follow `stack.schema.json`. Include each language, runtime, framework, package, database, and tool the project needs in `bill_of_materials`. Give each entry a name, role, exact version, ecosystem, justification against constraints, certainty, and optional radar ring. Add vendor guidance only after selecting the vendor.

Record the pinning rule, lockfiles, and upgrade boundaries in `compatibility_policy`. If the system owns no durable state, explain why in `no_durable_state`. Specify migration and compatibility policies for changes that can break running clients or stored history.

A lockfile that agrees with a pin provides `repository` evidence. For external pin evidence, use the package version in `evidence.version` and put the document revision in `note`. Include the source and date. Inspect `TS-004` for mismatches and missing pins in supported lockfiles. Resolve errors before declaring success.

### Record expensive decisions

Write an architecture decision record (ADR) for each choice that's expensive to reverse. Consider contract families, storage engines, compatibility policies, vendors, and communication mechanisms. Use `tech-spec/adrs/ADR-<NNNN>-<slug>.md` and `adr.schema.json`. Keep the decision's ID, status, date, reciprocal supersession links, and certainty in front matter.

Unless the operator already ruled on the choice in this session, invoke `exploring-design-alternatives` before recommending a design. Supply the question, revision, binding boundaries and flows, product measures, operator preferences, exclusions, budget, and applicable prior proposals. Require two independent designs. Reuse proposals from the interview if they address the same decision under the same constraints. If independence is unavailable, disclose the gap and leave the decision unresolved.

Evaluate the comparison against `architecture/risks.md` and two design questions. Does a small interface hide meaningful complexity (the Depth Standard)? If the boundary disappeared, would complexity spread to its neighbors (the Deletion Test)? Explain any combined design, agreement, or unresolved disagreement. For a reversible choice that needs no ADR, briefly explain why one design suffices.

Obtain the authorized ruling. Use the MADR or Nygard template consistently for context, decision, alternatives considered, and consequences. Record both proposals and the selection rationale under alternatives considered, or cite the operator's prior ruling. A ruling settles the decision. Keep consequences assumed in the body until observed.

### Coordinate missing prerequisites

Agree on the design, paths, and proof for each missing command, live verification recipe, or artifact. If `tasks/` exists, check for an active unfinished ticket that creates the prerequisite. If none exists, identify a working verification command in the guidelines or document one first. Ask Stage 4 to record and validate the ticket using that command. Wait for the ticket before writing the declaration or sidecar.

Before the first plan, you can describe planned prerequisites without ticket IDs. Coordinate the owner links with Stage 4 as it prepares the first tickets. In both cases, validate the linked records before Stage 4 adds consumers.

### Select contract and data model artifacts

Start with the architecture boundaries and priority `P0` flows. Trace every flow to its actual interfaces and durable data. For each shipped or integration surface and each durable shape the system owns, choose the artifact that the build, runtime, or consumers use. Record its format and location in the layout. Don't create artifacts for absent surfaces.

- For an HTTP API, define an explicit error model and select the supported API description. Consider OpenAPI and Problem Details when they match the contract.
- For asynchronous messages, identify the channels, operations, and payload schema. Consider AsyncAPI when the tooling consumes it.
- For structured JSON, select a supported JSON Schema dialect or the stack's equivalent. For remote procedure calls, identify the interface definition consumed by the implementation or generator.
- For an adopted protocol, pin the upstream specification as external evidence. Record supported versions and extensions in a manifest.
- For other public or platform interfaces, use the declared target and its native interface format. Keep human interaction guidance in the guidelines or product records.
- For durable data, identify the migrations the tool applies or the authoritative schema that generates them.

Keep raw artifacts in the code, outside `.constitution/`. In `tech-spec/contracts/` or `tech-spec/data-models/`, write one `<name>.meta.yaml` sidecar per artifact using `meta.schema.json`. Set `surface`, `flows`, `boundaries`, the repository-relative `artifact_path`, certainty, and `validate_with` when available. For purpose or invariants the artifact can't express, link a Markdown file with the same stem through `companion`.

For a planned artifact, use `assumed` and state the `assumption`, or use `open` for a pending decision. Describe the decisive observation in `settles_when`. When `tasks/` exists, name the creating ticket in `owner` or verify that its `scope.in` covers `artifact_path` (`TS-007`).

When concurrent epics depend on one shape, set `pinned: true`. Record only the required entities, fields, meanings, and allowed values in the companion. Have Stage 4 schedule the artifact and decisive interface verification before its consumers. Settle a sidecar only when behavior through the public interface exercises the artifact. Cite the relevant evidence from execution.

For a raw artifact beside its sidecar (`TS-008`), coordinate two commits. The code owner first establishes the artifact at its build location if necessary. An authorized constitution commit then sets `artifact_path`, removes the duplicate and legacy `artifact` field, and preserves the glossary checks. Route any change to `constitution.yaml` surface globs to Stage 1.

### Define implementation and verification guidelines

Use `guidelines.schema.json` for the front matter of `tech-spec/guidelines.md`. Stage 4 quotes the commands and live verification recipes from this file.

- In `layout`, list target paths, their purpose, and artifact locations. Mark missing source paths `exists: false`. Identify generated outputs with `generated_by`.
- Record `commit_convention` and any applicable `safety_standard`. Include coding, linting, formatting, observability, deployment, and migration rules in the body.
- For each significant guarantee, identify the operation that can violate it. Choose the earliest reliable enforcement mechanism. Specify a command, a failure it must detect, a valid case it must preserve, and the observable evidence. Reuse effective controls. Explain what still needs judgment.
- In `verification_commands`, declare each command's name, bare command, and `exists` flag. Assume an active environment. Reserve bootstrap prefixes for tooling tickets.
- For missing commands and recipes, set `exists: false`. When `tasks/` exists, set `owner` to the creating ticket's ID. Validation checks command resolution and active ownership (`TS-001` and `TS-002`). A command that resolves still needs evidence that it checks the intended behavior.

Record the owner's development and contribution model, policy, and sources. Preserve required project gates. Apply engineering and verification guidance to comments and tests. Don't impose testing or coverage quotas.

For private development, default to local verification. Use remote tests when the owner requires them. Focus automation on secure authentication, signing, artifact publication, deployment, and release. For projects accepting outside contributions, default to behavior checks in contribution workflows. Visibility alone doesn't establish this model. Keep test workflows separate from release execution and document only required coupling.

### Cover gaps in interface verification

Add a `live_verification` recipe only for observable behavior that existing verification can't faithfully establish. For each recipe, name the gap, seed state, and minimal observations. Reuse interface drivers. Declare a unique `name`, `surface`, `launch`, a fast readiness probe in `doctor`, and `drive` with `drive_kind` set to `command`, `tool`, or `manual`.

Specify `evidence.kind` as `screenshot`, `log_line`, `http_response`, or `file` and describe the capture in `evidence.ref`. Include `cleanup` for owned resources, `exists`, and any required `implementation_paths`. If local verification is infeasible, state the reason and remaining acceptance gap in the body.

Stage 4 cites the recipe for `live_probe` acceptance. The epic lead verifies it after the last relevant milestone and before closeout, reusing applicable results. Keep selected proof and a concise outcome. Leave full successful logs and intermediate captures outside the constitution.

## Route uncertain prerequisites

If an assumption can change the plan, specify the least costly decisive check before dependent work. Identify the question, public interface, expected observation, and affected consumers. A scaffold can check pins, layout, compilation, launch, and readiness. A thin path through the real interface can test a risky integration.

If a bounded experiment is necessary, send the proposed scope, budget, and decisive observation to `constitution-interview` or Stage 4. The authorized caller assigns `conducting-spikes`. Stage 3 evaluates the resulting evidence and records only decisions within its authority. Leave experimental code and ticket creation outside this pass.

## Align after implementation

For an authorized alignment pass, review the routed items against the merged implementation.

1. Inspect `derive` and `validate` results. Reuse the wave's completed reconciliation and derivation. For an independent, authorized correction of unambiguous mechanical drift, use `derive --write` for pin versions and layout flags. Resolve ambiguous discrepancies through a ruling. Don't repeat wave commands or bypass validation.
2. Trace each unresolved code decision to `closeout.code_decisions` in the source epic. Cite the observed dependency, pattern, convention, or contract shape and its location. Recommend adoption in guidelines or an ADR, or propose a defect for Stage 4. Obtain the operator's ruling. Cite the ruling and repository evidence for adopted decisions. Route confirmed defects to Stage 4.
3. Point sidecars at verified artifact paths. Use closeout evidence to settle only claims it establishes. Update observed ADR consequences and preserve the decisions.

## Close the pass

For a change to stage records, update `tech-spec/changelog.yaml` under `changelog.schema.json` with the semantic version and `upstream` versions of `product` and `architecture`. Don't duplicate changes already recorded by tooling.

Run `validate` and resolve errors within scope. Report warnings, outstanding decisions, and routed work. Confirm that each planned artifact, command, and recipe has the required evidence or a clear path to verification.

Check which tickets or sidecars reference each flow (`ARC-003`). A ticket alone can cover an internal flow without a contract or durable data. If that flow lacks a ticket, flag it for Stage 4. Don't invent a contract to clear a warning.

As a leaf, return the uncommitted changes, evidence, and blockers to your lead. When authorized to commit as the stage owner, keep the stage change in an identifiable constitution commit separate from code. Preserve stage ownership and upstream order if related changes share a pull request. For an authorized pull request, run `pr-review-fix-loop` in `documents` mode for constitution-only work and use full review for implementation.
