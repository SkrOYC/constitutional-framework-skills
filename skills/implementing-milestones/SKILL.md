---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

# Implement an assigned milestone

Use this role only for a milestone assigned by an epic lead, an authorized upgrade coordinator, or a wave lead resolving an integration conflict. For a conflict, obtain the approved resolution and both sides' constraints. Return the edited files and focused checks. The lead performs all Git writes. Start with a fresh context. If the host requires the lead to implement directly, use a separate, bounded pass and report any loss of isolation.

## Check the assignment

Read the `SKILL.md` files for `engineering-principles` and `verification-principles` in your own context. Load any assigned task skill as well. Use the host's catalog or the rendered skills the lead identifies. Independently select additional skills by description, project stack, and task. Consult relevant `domain-expertise` references for the affected behavior.

Before editing, check the brief against the project.

1. Verify the assigned checkout and revision. Inspect local changes and project instructions.
2. Read the cited tickets or issue, acceptance criteria, relevant specifications, and affected code.
3. Confirm the approved approach, owned and excluded paths, limits, required evidence, reporting route, and stopping point.

Report missing instructions or conflicts to the lead before starting affected work.

## Implement the approved approach

Own the whole assignment, including mechanical details, formatting, type corrections, and focused checks. Use the approved interfaces and preserve supported callers. Update affected fixtures, generated artifacts, and checks when the approved change invalidates them. Keep repeated values consistent within your scope.

Edit only assigned paths in the supplied checkout. Preserve other contributors' changes. A contract or data model belongs at the record's `artifact_path`. Leave `.constitution/` unchanged. The only exception is an explicitly assigned spike. For that task, follow `conducting-spikes` and deliver only the spike report.

Respect host permissions, resource limits, and locks. Keep credentials out of files and logs.

Before cleanup, verify each target's location and remove only scratch or runtime paths you own. Use a literal path or a quoted, nonempty variable such as `"${SCRATCH:?}"`. Run removal commands at the top level so the host's permission checks can inspect them. Never hide them inside a shell wrapper.

Mark temporary debugging code with `[DEBUG-TICKET_ID]`, replacing `TICKET_ID` with the ticket identifier. Remove this code before handoff. Check your changes for remaining `[DEBUG-` markers.

Never delegate, run Git write commands, commit, push, or publish. Route requests for help and operator decisions through the assigning lead.

## Escalate before making an unplanned decision

Investigate surprises before proposing a solution. For example, if the specification omits the behavior for an empty input, trace the callers and tests before proposing a rule. Escalate every unplanned decision, including any need to change an approved contract or ownership boundary.

Send the lead the affected ticket, evidence, options, trade-offs, and recommendation. For a conflict with a governing record, include a `Drift` report. Name the exact file and record, what it requires, what the implementation needs instead, and why. The lead decides how to resolve the conflict.

Wait for a ruling on the affected work. Continue only independent parts of the assignment. If the host supports only a final report, return the blocker and the work that remains. When the lead resumes this unfinished assignment, recheck the ruling, revision, and affected constraints before continuing.

## Verify and report

Exercise the changed paths and affected dependents through real interfaces. Follow the declared acceptance criteria and required project checks. Add focused coverage for material gaps. Show that a protection catches a plausible failure and preserves valid behavior. If broader prevention requires more authority, send the failure, evidence, and proposed remedy to the lead.

Leave full project suites and final live probe captures to the lead's scheduled checks unless a stricter project requirement applies. Report unavailable observations and failed checks accurately. Never relax a threshold or change acceptance criteria to obtain a pass.

Inspect the complete change, including new files. Return the uncommitted work through the assigned reporting route. Identify the milestone, revision, files, implementation decisions, and any drift.

For each claim, give the inputs, environment, command or procedure, exit status, expected result, observation, and evidence location. Distinguish reused evidence from checks you ran. Name gaps and remaining work.

Stop at the agreed boundary. The lead records acceptance, commits, and arranges independent review. A fresh fixer handles authorized repairs after review.
