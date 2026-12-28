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

{% endif %}# Design the solution architecture

Stage 2 translates `.constitution/product/` into a logical design in `.constitution/architecture/`. Identify which component owns each product guarantee and which operations can violate it. The design binds Stages 3 and 4.

## Establish scope

Start an Architecture pass only when the request, standing instructions, or an authorized handoff calls for constitutional architecture work. A general design discussion or the presence of `.constitution/` alone doesn't authorize a stage pass. For an interview or an assessment, stay within its scope and leave stage records unchanged.

For a bounded correction that applies a settled decision, use `patching-constitution` and skip the full pass. Supply the authorization, ruling, revision, exact targets, constraints, evidence, and required checks. During a wave, an Architecture patch requires wave lead approval.

Changes to responsibilities, trust boundaries, or protocol categories require an Architecture pass. Route changes to product scope, archetypes, or vocabulary to `defining-product-requirements` and continue independent work.

Read the `SKILL.md` files for `operational-principles` and `engineering-principles`. Read `verification-principles` when a design depends on measurements, a proposed check, or evidence of behavior. Reuse guidance you already read in this context.

Read `{{ skills_dir }}/constitution-tooling/references/records.md` for record ownership, certainty, decisions, and versioning. Paths to project records are relative to `.constitution/`. Before writing a structured file, read its schema in `{{ skills_dir }}/constitution-tooling/assets/schemas/`.

## Assess the inputs

For a legacy `prd/` layout, follow `upgrading-constitution` before stage work. If Product is missing, route the prerequisite to Stage 1 before designing the system. Read all of `product/`, including the glossary, exclusions, jobs, capabilities, and constraint meters. Read the primary and secondary archetypes and their rationale in `constitution.yaml`.

Read `domain-expertise` and only the domain references relevant to the affected surfaces. Use the requirements, risks, and meters to assess which recommendations apply. An archetype alone can't dictate a topology, diagram, or resilience policy. For `Other` or a gap, research the missing guidance and route reusable findings and sources to the project documentation owner.

Select the pass that fits the project.

- **Greenfield.** Design from product requirements. Mark proposed boundaries and flows as `assumed` and state the assumptions.
- **Brownfield.** If records are missing, incomplete, or stale, inspect the repository. Describe the implemented structure, cite verified paths, and report discrepancies with the requirements. Distinguish observed behavior from the intended design.
- **Evolution.** When the code and records agree, inspect affected paths and revise only the requested design and related findings. Preserve identifiers unless the operator authorizes migration.

For a large repository, delegate bounded, read-only surveys where permitted. Before dispatch, read `{{ skills_dir }}/constitution-tooling/references/execution.md` and name the approved model or host agent profile. Give each researcher a fresh context, the revision, and specific questions. Request evidence with paths and verify each path yourself. Leaf agents must ask their lead to coordinate any delegation.

Follow `records.md` to find unresolved Architecture referrals across reconciliation reports, including earlier reports and numbered runs on the same day. Check outstanding `routed` entries with `stage: architecture` against the design and prior rulings. Identify the boundaries, flows, and guarantees each proposed change affects.

Apply explicit decisions from the conversation and interview reports as `ruling` evidence for design choices. Read `reports/open-decisions.yaml`. For a boundary or flow that depends on an unresolved entry, set `certainty: open` and cite its `decision` ID. A ruling alone can't establish that a boundary exists or a flow works.

## Design the system

If `architecture/` is absent, create its files in this pass or run `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts init --root . --stage architecture`. Reread each file before editing and incorporate the operator's changes. Explain any inapplicable section in place.

Keep decisions logical. Leave vendors, managed products, languages, frameworks, versions, implementation contracts, endpoints, and physical schemas to Stage 3. Stage 3 also chooses enforcement mechanisms, commands, and proof. Don't mandate vendor review frameworks or plan tickets.

### Strategy

In `architecture/strategy.md`, explain the pattern, topology, and communication choices. Trace each choice to the vision, relevant archetypes, and quantified constraints. State the trade-offs and cite the method, prior work, or source behind each choice.

If a choice lacks grounds, say so. Identify the question, blocked work, at least two options, trade-offs, recommendation, and closure path. Seek a ruling or route the question to `constitution-interview` for Architecture. When independent designs can clarify the choice, use `exploring-design-alternatives` and obtain the authorized ruling before recording it. Leave the decision register to the interview.

### Boundaries and communication

In `architecture/boundaries.yaml` (`boundaries.schema.json`), identify logical components, bounded contexts, and trust boundaries. Choose a `kind` that fits the system, such as a module, container, process, pipeline stage, or hardware partition. Give each boundary an ID, name, role in `type`, one primary responsibility, inputs, outputs, dependencies, trust status, and certainty.

For each guarantee, identify one responsible boundary. Trace all operations that can violate the guarantee, including paths that bypass the owner. Describe how callers reach the owner through a narrow logical interface. Apply both tests from `engineering-principles` to each boundary.

- **Depth Standard.** Identify the complexity the interface hides from callers.
- **Deletion Test.** Explain which responsibilities or decisions would spread to neighbors if you removed the boundary. Reconsider a boundary that only forwards calls.

Record each communication as an edge with a source, destination, and protocol category. Use `request-response`, `event`, `shared-storage`, `file-handoff`, `in-process`, `ipc`, `bus`, or `other`. Only `repository` evidence of the implemented component can settle a boundary.

In `architecture/containers.md`, diagram the structure with labels that fit the system. Keep the filename for all topologies. When the C4 model doesn't fit, use a labeled `flowchart`. Match each edge and protocol category to `boundaries.yaml`.

### Job flows

Write one `architecture/flows/<slug>.md` per `P0` job, named for the job. Cover every `P0` capability in at least one job flow. Also cover a `P1` job when its failure path needs design. Use `flow.schema.json` for the front matter. Include the job ID, capability IDs, crossed boundary IDs, view, and certainty.

Describe how the actor completes the job. Choose the view according to the behavior you need to explain.

- Use `sequence` for interactions, requests, or messages.
- Use `state` for lifecycle, mode, or protocol transitions.
- Use `dag` for dependencies and lineage in a directed acyclic graph.
- Use `timing` when deadlines determine correctness.
- Use `value-flow` to trace transfers of value.

End each flow with a failure path. Describe the observable result when communication, hardware, or an invariant fails. When `tech-spec/` or `tasks/` exists, investigate warnings about flows without a downstream reference.

Only verification through real interfaces can settle a flow. Reuse meaningful coverage or a focused probe when it exercises the behavior. You don't need a separate test per flow. During execution, the epic lead reports verification in the closeout and `reconcile` applies it.

### Resilience and risk

In `architecture/resilience.md`, cover identity and security, failure handling, telemetry, configuration, and state integrity. For each applicable risk, explain how the responsible boundary preserves the guarantee or limits failure. Tie recovery and degraded behavior to product meters.

In `architecture/risks.md`, record structural risks and debt with a mitigation or follow-up for each. Include proportionate STRIDE threat analysis for trust boundaries, shared tenant data, money movement, or safety risks.

Identify assumptions that can change a boundary, flow, or product meter. For each decision that needs measurement, name the least costly decisive pilot or probe, the observation needed, and the dependent work. Route execution to `constitution-interview` or Stage 3. Stage 2 neither plans nor runs spikes.

### Change history

In `architecture/changelog.yaml` (`changelog.schema.json`), record the semantic version and date of this change, newest first. Set `upstream.product` to the Product version you used.

## Validate and close the pass

Check the authored design before reporting completion.

- [ ] Every major decision traces to a product record or repository evidence. Unsupported choices identify the question and decision owner.
- [ ] Product scope and vocabulary remain intact. The design reflects relevant domains and meters without selecting technology.
- [ ] Each guarantee has an owner. The design accounts for operations that can violate it.
- [ ] Each boundary has a distinct responsibility and passes both design tests. Diagram edges match the records.
- [ ] Each `P0` job has a flow. The flows cover every `P0` capability and describe failure behavior.
- [ ] Each binding record has evidence, an explicit assumption, or the appropriate decision ID. The changelog names the upstream version.

Run `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts validate --root .`. Resolve errors within scope, route dependencies to their owners, and report warnings. A pass with unresolved errors is incomplete.

When authorized, commit the stage separately from code. Small related stage changes and patches can share a pull request. Preserve stage ownership and upstream order. Split unrelated or unwieldy changes. Use `pr-review-fix-loop` in `documents` mode for constitution-only changes and full review when the pull request includes implementation.
