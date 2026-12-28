---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}# Explore design alternatives

Compare two independent designs for a decision at any stage of development. Read [Operational principles](../operational-principles/SKILL.md) and [Engineering principles](../engineering-principles/SKILL.md) in your own context. If the decision depends on measurements or verification strategy, also read [Verification principles](../verification-principles/SKILL.md). Consult [Domain expertise](../domain-expertise/SKILL.md) for relevant risks.

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent of this skill's `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}Use `skills/user/` in the assigned workspace or the absolute `dist/gemini-app/` directory in a rendered checkout as `<skills-root>`. For managed skills, use `lookup_skills` and fetch missing files with `get_skill_resources(name="user:<skill>", filenames=[...])`.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent of `[Skill directory: <dir>]` in `.agents/skills/` or `dist/agy-cloud/`. Use `lookup_skill` and fetch missing files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use `~/agent-data/workflows`, the project's `.grok-bot/skills`, or the rendered `dist/grok-bot/` as `<skills-root>`.

{% endif %}If the caller assigned you one design, follow [Prepare one proposal](references/proposal.md) and return it to the coordinator. A leaf must never delegate. If you need additional designers as a leaf, send the decision and constraints to your lead for coordination.

## Establish the comparison

As coordinator, confirm the decision, authorized scope, decision owner, constraints, budget, and evidence that could change the recommendation. Respect settled choices. Keep the alternatives within the caller's stage and authority.

Check for independent proposals the caller or an earlier workflow already obtained. Reuse each one if the question, constraints, and relevant evidence still match. Check that the authors worked independently from equivalent briefs. If a proposal is out of date, retain useful evidence and replace only the missing or invalid proposal.

## Coordinate independent designers

1. Prepare one neutral brief. Include the question, target revision, source pointers, binding requirements, constraints, explicit operator preferences, excluded work, expected evidence, reporting route, and stop condition. Include relevant flows, boundaries, and product measures when they apply.
2. Instruct each designer to load `exploring-design-alternatives` for one proposal. Leave the designer's procedure to that role. Withhold your preference, other proposals, prior recommendations, and unrelated transcripts. If a source reveals a preference, provide the relevant facts separately.
3. Follow [Designer dispatch](references/dispatch.md) for each missing proposal. Give both designers identical briefs in separate fresh contexts. Prefer different approved models or runtimes when available. You can use the same model in two isolated sessions.
4. Keep the proposals private until both arrive. Provide any material clarification to both designers without disclosing the other's work. If the decision changes, reassess earlier proposals against the revised brief.

If independent work is unavailable, report the limitation to the caller. You can return a preliminary analysis within scope. Never count two passes by one author as independent or claim that a required comparison is complete.

## Recommend an approach

Evaluate both proposals against the same criteria. Check the evidence behind disputed claims. Identify shared conclusions, disagreements, assumptions, and the failure each design handles better. Explain how the trade-offs affect the caller's decision. Agreement can strengthen a recommendation but can't verify a factual claim.

Recommend a design, a justified combination, or retaining the existing approach. Explain what you rejected and why. If the evidence doesn't distinguish the options, name the smallest decisive observation or the judgment the owner must make. Leave additional experiments to the caller.

Return the comparison and its sources directly. The caller obtains and records the authorized ruling. In a constitutional workflow, identify any affected decision, research report, or architecture decision record for the caller. Outside that workflow, require no stage artifacts. Don't implement a proposal, edit project records, publish, or treat the comparison as independent review of an implementation.
