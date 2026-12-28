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

{% endif %}# Define product requirements

Stage 1 defines what the product must do, for whom, and why. Write observable guarantees in `.constitution/product/` and declare the product archetypes in `.constitution/constitution.yaml`. These requirements bind Stages 2 through 4.

## Establish scope

Start a Product pass only when the request, standing instructions, or an authorized handoff calls for constitutional product requirements. A general product discussion or the presence of `.constitution/` alone doesn't authorize a stage pass. For an interview or an assessment, stay within its scope and leave stage records unchanged.

For a bounded correction that applies a settled decision, use `patching-constitution` and skip the full pass. Supply the authorization, ruling, revision, exact targets, constraints, evidence, and required checks. During a wave, a Product patch requires wave lead approval. In `constitution.yaml`, the patch can change only the authorized `archetype` field.

Changes to product scope require a Product pass. Route logical boundary changes to `designing-solution-architecture`.

Read the `SKILL.md` file for `operational-principles`. Read `engineering-principles` when feasibility, compatibility, or constraints require engineering judgment. Read `verification-principles` when defining measurements or assessing evidence for a guarantee. Reuse guidance you already read in this context.

Read `{{ skills_dir }}/constitution-tooling/references/records.md` for record ownership, certainty, decisions, and versioning. Paths to project records are relative to `.constitution/`. Before writing a structured file, read its schema in `{{ skills_dir }}/constitution-tooling/assets/schemas/`.

## Identify requirements

Use the operator's request, product notes, conversation, and relevant interview reports. Preserve explicit decisions as `ruling` evidence. Separate the intended outcome from observed behavior and assumptions.

- **Greenfield.** For a product with little or no code, start from the intended actors, capabilities, and interactions. Default to `assumed` and state each assumption.
- **Brownfield.** When records are missing, incomplete, or stale, inspect the repository. Cite verified paths as `repository` evidence of shipped behavior and report discrepancies. Repetition in code doesn't establish product intent, priority, or an operator preference.
- **Evolution.** When the records and code agree, inspect the affected paths and revise only the requested requirements and related findings. Preserve identifiers unless the operator authorizes migration.

For a large repository, delegate bounded, read-only surveys where permitted. Before dispatch, read `{{ skills_dir }}/constitution-tooling/references/execution.md` and name the approved model or host agent profile. Give each researcher a fresh context, the revision, and specific questions. Request evidence with paths and verify each path yourself. Leaf agents must ask their lead to coordinate any delegation.

Follow `records.md` to find unresolved Product referrals across reconciliation reports, including earlier reports and numbered runs on the same day. Check `candidate_terms` against the glossary. Compare `routed` entries with `stage: product` against the requirements, exclusions, and prior rulings. Seek a ruling for proposed scope changes.

Read `reports/open-decisions.yaml` when present. For a record that depends on an unresolved entry, set `certainty: open` and cite its `decision` ID. For a missing decision, describe the question, blocked work, at least two options, trade-offs, recommendation, and closure path. Seek a ruling or route the question to `constitution-interview` for Product. Leave register edits and spikes to their authorized owners. Continue independent work.

## Classify the product

Identify candidate domains from intended capabilities and the surfaces actors use. For an unclassified codebase, infer candidates from shipped surfaces. Honor declared primary and secondary archetypes until an authorized change. A technology preference alone doesn't determine classification.

Read `domain-expertise` and only the relevant domain references. Apply recommendations to actors, risks, and measurements when project facts warrant them. You can consult another domain without reclassifying the product. For `Other` or a gap, research the missing guidance and route reusable findings and sources to the project documentation owner.

## Prepare the records

For a pre-v0.1.0 `prd/` layout, address `STR-008` before any other command. Follow `upgrading-constitution` to preview `migrate-layout --dry-run`, run the authorized migration, and commit it separately.

When creating `constitution.yaml`, use the default branch the operator specified or verify it in the repository settings. Don't infer it from a working branch. If the project has no designated branch yet, both initialization commands default to `main`. Reconciliation requires the recorded branch.

If the repository has no constitution, run `init` from its root. Replace `ACRONYM` with two to six uppercase letters, `ARCHETYPE` with the primary name from `common.schema.json`, and `DEFAULT_BRANCH` with the branch name.

```bash
bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts init --root . --acronym ACRONYM --archetype "ARCHETYPE" --default-branch "DEFAULT_BRANCH"
```

For an interview-only tree, use `init --stage product`. If `constitution.yaml` is missing, include `--acronym`, `--archetype`, and `--default-branch`. Otherwise, preserve the recorded settings. Leave later stages to their owners.

Reread each file before editing and integrate changes with the operator's edits. Address every applicable section. Explain omissions in place when the format allows. Keep technologies, protocols, endpoints, schemas, code layout, tickets, and implementation steps out of requirements.

### Project classification

In the `archetype` block of `constitution.yaml` (`constitution.schema.json`), set `primary`, `confidence`, and a `rationale` tied to the problem. For a hybrid product, list the other archetypes in `secondary` and identify which surfaces each covers. For `Other`, explain the choice in `other_justification`.

In a full Product pass, set the separate `surfaces` list to repository-relative globs covering every domain-facing path. Include source files that expose public names or interface text. Preserve unrelated fields, including Stage 4's `concurrency`.

### Vision, actors, and domain model

- In `product/vision.md`, summarize the problem, value, scope, and optional positioning. Record technical preferences only under `Appendix: Operator preferences`. Keep the archetype in `constitution.yaml`.
- In `product/actors.md`, describe goals, motivations, constraints, and operating contexts, starting with the primary actor. Include nonhuman actors when their actions affect outcomes.
- In `product/domain-model.md`, draw a Mermaid concept or entity-relationship diagram using canonical domain terms. Leave system structure to Stage 2.

### Jobs and capabilities

In `product/jobs.yaml` (`jobs.schema.json`), give each job an ID, actor, outcome, priority, and certainty. Each job tells a story an actor can finish. Stage 2 uses these jobs to define flows. Use 3 to 12 jobs as a guide. If you find dozens, check whether they describe individual capabilities.

In `product/capabilities.yaml` (`capabilities.schema.json`), give each capability an ID, group, priority, statement, rationale, at least one job ID, and certainty. Preserve a prior identifier in `legacy_id` when needed. Use `P0`, `P1`, or `P2` for both jobs and capabilities.

State one observable guarantee per capability. Describe the conditions, actor, expected result, and what must remain true if the operation fails. Prefer Easy Approach to Requirements Syntax (EARS) patterns for ubiquitous, event-driven, state-driven, unwanted, or optional behavior.

A ruling can settle a job or capability. In Brownfield, verified repository evidence can also settle what the product delivers. Keep shipped capabilities and their priorities. Derive delivery status from `tasks/completed/`. Move only rejected or deferred concepts out of scope.

### Measurable constraints

In `product/constraints.yaml` (`constraints.schema.json`), describe each quality attribute with an ID, class, statement, and certainty. Use the Planguage fields `scale`, `meter`, `goal`, optional `stretch`, and `fail`. Define what to measure, under which conditions, and which result counts as failure. For time measurements, name the statistic.

Choose relevant classes from performance, reliability, security, privacy, operability, compatibility, cost, and `archetype`. For an unmeasured target without an open decision, use `assumed` and explain the assumption. Only `measurement` evidence in `evidence/` can settle a meter. If you defer quantification, list the class and its risk under `deferred`. Don't invent thresholds.

### Domain vocabulary

In `product/glossary.yaml` (`glossary.schema.json`), define each singular canonical term in at most two sentences. In `do_not_use`, list only competing domain synonyms. Exclude generic words, technical vocabulary, and other canonical terms. The validator flags banned synonyms on declared surfaces. Treat those violations as `P1` in review and occurrences elsewhere as general feedback.

### Exclusions and change history

Write one `product/out-of-scope/<slug>.md` per rejected or deferred concept. Use `out-of-scope.schema.json` for the front matter. Include the decision, date, ruling reference, and any condition for revisiting it. Explain the context, rationale, and consequences. Reconsider exclusions only through Product Evolution.

In `product/changelog.yaml` (`changelog.schema.json`), record the semantic version and date of this change, newest first. Group entries under `added`, `changed`, `deprecated`, `removed`, `fixed`, and `security` as applicable.

## Validate and close the pass

Check the authored records before reporting completion.

- [ ] The classification and surfaces cover the intended product. The glossary and domain model agree.
- [ ] Each job describes an outcome the actor can achieve. Each capability serves a job and states an observable guarantee.
- [ ] Each quality constraint has a meter or a named risk of deferral.
- [ ] Shipped capabilities remain in scope. Rejections and deferrals have decision records.
- [ ] Requirements exclude implementation choices. Only the vision appendix records technical preferences.
- [ ] Each binding record has evidence, an explicit assumption, or the appropriate decision ID. The changelog reflects this change.

Run `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts validate --root .`. Resolve errors within scope, route dependencies to their owners, and report warnings. A pass with unresolved errors is incomplete.

When authorized, commit the stage separately from code. Small related stage changes and patches can share a pull request. Preserve stage ownership and upstream order. Split unrelated or unwieldy changes. Use `pr-review-fix-loop` in `documents` mode for constitution-only changes and full review when the pull request includes implementation.
