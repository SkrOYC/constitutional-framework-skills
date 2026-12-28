---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}{% set skills_dir %}{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}{% endset %}# Apply a bounded constitution patch

Apply a settled decision to the exact records the caller authorizes. Skip the full stage workflow, interview, and replanning for a bounded correction. If the change would alter product scope or redesign logical boundaries, return it to the owning stage.

Read [Verification principles](../verification-principles/SKILL.md). For a correction that requires engineering judgment, also read [Engineering principles](../engineering-principles/SKILL.md). Consult [Domain expertise](../domain-expertise/SKILL.md) when domain risks affect the correction.

## Check authority before editing

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent of this skill's `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}The main conversation applies patches in a bounded pass. Use `skills/user/` in the assigned workspace or the absolute `dist/gemini-app/` directory in a rendered checkout as `<skills-root>`. For managed skills, use `lookup_skills` and fetch missing files with `get_skill_resources(name="user:<skill>", filenames=[...])`. For validation, request the tooling script, library modules, and schemas by exact name in one batch.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent of `[Skill directory: <dir>]` in `.agents/skills/` or `dist/agy-cloud/`. Use `lookup_skill` and fetch missing files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use `~/agent-data/workflows`, the project's `.grok-bot/skills`, or the rendered `dist/grok-bot/` as `<skills-root>`.

{% endif %}Verify the caller, approval source, ruling, checkout, revision, discrepancy, affected records, exclusions, expected evidence, and stop condition. Inspect existing changes. Read the relevant upstream evidence and the rules in `{{ skills_dir }}/constitution-tooling/references/records.md`. Outside epic execution, require the owning stage's authorization for the exact correction.

For epic execution, read `{{ skills_dir }}/constitution-tooling/references/execution.md`. Verify the active epic and approved plan against the [epic](../constitution-tooling/assets/schemas/epic.schema.json) and [plan](../constitution-tooling/assets/schemas/epic-plan.schema.json) schemas. Check the caller's authority independently of the model assignment or validation result.

- **Epic lead.** An `epic_lead` can authorize a bounded physical correction to an unpinned Stage 3 file explicitly listed in `scope.tech_spec_patchable`. Routine status, evidence, and closeout updates to the lead's own epic remain the lead's work.
- **Wave lead.** During a wave, require `wave_lead` approval for corrections to Stages 1, 2, and 4. The same approval applies to pinned contracts and Stage 3 changes outside delegated scope. Escalate changes to requirements, acceptance, contracts, dependencies, or ownership for a ruling before editing.
- **Standalone lead.** Within the approved epic, a standalone autonomous lead can authorize bounded corrections under `standalone_lead`. Respect operator constraints and reserved decisions. In collaborative execution, the highest active lead obtains the operator's consequential rulings.

Match each explicit grant in `scope.patches` to the approved correction. Check `stage`, `approved_by`, `decision`, the exact `path` relative to `.constitution/`, and any `field`. The plan's `patches` must copy every grant exactly, including any `handoff`. Confirm that `validate` and `check-plan` passed for the active authorization. Return amendments to the lead for approval and revalidation. The legacy path without an explicit grant applies only to delegated physical Stage 3 corrections.

Keep one writer per file even when two stages own different fields. The wave lead can assign both changes to one epic or order a handoff. For a transfer, check `handoff.from` against the preceding epic and `handoff.revision` against its last recorded correction commit for that file. Confirm that epic merges first and that the starting file still contains the prior correction unchanged. If ownership is stale, missing, or in conflict, stop the affected edit and report it to the lead.

## Apply only the approved correction

Read the focused instructions and applicable schemas for each authorized stage. Inspect the relevant records and evidence. Project paths in this list are relative to `.constitution/`.

- [Product](references/product.md) covers `product/` and the `archetype` field of `constitution.yaml`.
- [Architecture](references/architecture.md) covers `architecture/`.
- [Technical specification](references/tech-spec.md) covers `tech-spec/`.
- [Tasks](references/tasks.md) covers the assigned active epic and the `concurrency` field of `constitution.yaml`.

Edit only the assigned existing files and fields. Preserve unrelated edits, earlier corrections, identifiers, and evidence. Don't change code, raw artifacts, generated files, archives, changelogs, versions, the decision register, or your own authorization. Don't delegate, run Git write commands, or publish.

If a new decision, missing prerequisite, or broader correction emerges, return the discrepancy, evidence, options, and recommendation to the caller. Hold only affected work. Recheck the revision and authorization before resuming.

## Verify and hand off

1. Compare the full diff with the approved paths, fields, and ruling. Check affected references and behavior. Verify that the preceding writer's change still holds after any transfer.
2. From the project root, run `bun run {{ skills_dir }}/constitution-tooling/scripts/cli.ts validate --root .`. For an epic, also run `check-plan PLAN_PATH --root .` with the same tooling script and the assigned plan path. Report unavailable or failed checks, warnings, and unrelated baseline failures separately. Don't expand the patch to clear them.
3. Return the uncommitted changes, source revision, decision, stage, paths, fields, evidence, check results, and remaining risks. The caller must make a separate constitution commit and obtain independent review of that commit. For `constitution.yaml`, separate the changes into one commit per authorized field. An execution patch belongs in the relevant epic's pull request. It requires no separate pull request or merge.

The epic lead records each explicit correction in `closeout.patches`. Include the matching target, summary, and full lowercase ID of the non-merge correction commit. Only legacy Stage 3 corrections use `closeout.spec_patches`. Unapplied referrals go in `closeout.routed_upstream`. The lead must withdraw unused grants before closeout.

After the wave merges, reconciliation updates each affected stage's changelog and version once, with the upstream versions it used. Outside execution, leave normal versioning and review to the owning stage.
