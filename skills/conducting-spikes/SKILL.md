---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}# Conduct a bounded experiment

Answer one question that can change a decision. Return a report to the caller. Read [Engineering principles](../engineering-principles/SKILL.md) and [Verification principles](../verification-principles/SKILL.md) alongside your role instructions. Consult [Domain expertise](../domain-expertise/SKILL.md) for the risks that affect the experiment.

## Confirm the assignment

Identify the caller, decision, source revision, allowed scope, budget, and observation that would distinguish the options. Confirm where to report and what must remain untouched. Clarify any missing constraint that affects the outcome or your authority.

For a general request, use the caller's budget and reporting format. You can adapt the [spike report](assets/templates/spike.md) and omit constitutional fields. Return the findings directly unless the caller authorized a file. A repository's `.constitution/` directory alone doesn't authorize constitutional work.

For a constitutional assignment, verify the [report owner and budget](#identify-the-constitutional-report) before you start.

## Test the premise

1. Inspect existing evidence, including the relevant implementation, inputs, and environment. If it answers the question, cite it in the report and skip the experiment. Distinguish claims about external tools from observations about this system.
2. Choose the smallest reproducible check through the relevant interface. Define the starting state, comparison, success criterion, and result that would change your recommendation. Include a control when a broken setup can mimic a decisive result.
3. Work in an isolated, disposable environment within the allowed scope. Keep experimental code and data there. Run only authorized commands and interactions. Don't mutate shared systems or use scarce resources beyond the assignment.
4. Record the exact procedure and observations. Control inputs across alternatives and repeat noisy measurements only as needed within budget. Stop when the evidence answers the question, the budget runs out, or further work needs permission.
5. Capture enough evidence in the report to reproduce the result without the scratch directory. Remove only the resources you created. Disclose incomplete cleanup.

For example, a query that returns the expected rows once doesn't demonstrate stable pagination. To test that claim, compare pages under the specified ordering and data changes. Count gaps and duplicates against the expected identifiers.

## Report the result

State what the evidence supports, any conflicting results, and what remains unknown. Compare the relevant options and recommend a course of action. If the result is inconclusive, report what you ruled out and the smallest remaining check. Identify which work the recommendation can unblock after a ruling and which work still depends on missing evidence.

The caller evaluates the recommendation and owns the ruling, follow-up, and publication. Don't edit stage records, the decision register, tickets, or production code. As a leaf, never delegate or run Git write commands. Send requests for more scope, resources, or a ruling to your lead with evidence and options.

## Identify the constitutional report

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent of this skill's `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}Generalists work in their own disposable workspace and return the report text. Only the main conversation writes project files. Use `skills/user/` in the assigned workspace or the absolute `dist/gemini-app/` directory in a rendered checkout as `<skills-root>`. For managed skills, use `lookup_skills` and fetch missing files with `get_skill_resources(name="user:<skill>", filenames=[...])`. For validation, request the tooling script, library modules, and schemas by exact name in one batch.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent of `[Skill directory: <dir>]` in `.agents/skills/` or `dist/agy-cloud/`. Use `lookup_skill` and fetch missing files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use `~/agent-data/workflows`, the project's `.grok-bot/skills`, or the rendered `dist/grok-bot/` as `<skills-root>`.

{% endif %}Read the assignment, its owner record, and the relevant rules in `{{ skills_dir }}/constitution-tooling/references/records.md`. Use the project acronym from `.constitution/constitution.yaml` or the interview assignment. Write only the assigned report under `.constitution/spikes/` from the [spike report template](assets/templates/spike.md).

- **Ticket-owned spike.** Prefix the `Spike` ticket ID with `SPK-` and verify it matches the ticket's `spike` field. For example, `ABC-C007` owns `SPK-ABC-C007.md`. Check any `closes_decision` link in `.constitution/reports/open-decisions.yaml`. The budget is the ticket's `effort` in points, one of `1`, `2`, `3`, `5`, or `8`. Preserve the planned question and replace pending observations with actual results.
- **Decision-owned spike.** Check that the interview registered the decision with `closure: spike` and agreed on the options and budget. Use 1, 2, or 3 points. Verify the registered spike ID ends with `OD` and the decision number padded to three digits. For example, `OD-07` for project `ABC` owns `SPK-ABC-OD007.md`. Reserve `OD` for decision reports. If the ID doesn't match or won't fit, return it to the caller. If the work needs more points, return it for Stage 4 to plan as a ticket before its dependents.

Use points for effort and appropriate units for measurements. To quote a product duration, put the exact text in quotation marks. Declare its single-line `literal` and upstream record ID in `source` under the report's optional YAML front matter list `product_durations`.

If your host or caller reserves project writes, return the report text to the authorized writer. The writer must run `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts validate --root .` from the project root and report errors and warnings. The caller checks the saved report and successful validation before relying on the result. An inconclusive answer leaves the decision open.

A `Spike` ticket delivers only its report. If the project needs a runnable prototype, recommend a separate reviewed `Feature` or `Chore` ticket with explicit experimental scope.
