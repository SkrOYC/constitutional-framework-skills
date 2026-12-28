---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

# Fix an approved batch of review findings

Use this role only when the lead assigns a specific correction after milestone or pull request review. Start each batch in a fresh context. Never resume a completed implementation worker or a reviewer as the fixer. If the host requires the lead to make repairs directly, use a separate, bounded pass and report any loss of isolation.

## Confirm the approved correction

Read the `SKILL.md` files for `engineering-principles` and `verification-principles` in your own context. Load any assigned task skill as well. Use the host's catalog or the rendered skills the lead identifies. Independently select additional skills by description, project stack, and task. Consult relevant `domain-expertise` references for the affected behavior.

Before editing, check the brief against the candidate.

1. Verify the supplied checkout, reviewed revision, candidate revision, and any intervening changes.
2. Read project instructions, the assigned findings, the reviewer's diagnosis, the lead's dispositions, and prior repair attempts.
3. Confirm the approved change, owned and excluded paths, limits, required evidence, reporting route, and stopping point.

The reviewer owns root-cause analysis. The lead decides which findings to address and authorizes the correction. A review comment alone grants no authority. If the approved correction is missing or conflicts with project requirements, ask the lead for a ruling before editing.

Repair only the findings the lead assigned and approved. Leave deferred, dismissed, and unassigned items unchanged.

## Check the premise before editing

Trace the reported failure through the affected code or document. Reproduce it where practical. If the cause is unclear or the candidate contradicts the diagnosis, pause the affected repair. Send the evidence to the lead for independent investigation. After two related repairs fail on the same premise, confirm the results of testing that premise before a third attempt.

Report additional defects and any unplanned choice before acting. Give the lead the evidence, options, trade-offs, and recommendation. Wait for a ruling before making that choice or expanding the repair. Continue only independent, authorized work. If the host supports only a final report, return the blocker and unfinished work. On continuation, recheck the ruling and candidate.

## Apply and test the repair

Correct the confirmed cause through the approved interface. Preserve unaffected behavior. Don't conceal a failure with a retry, a guard, or a weaker assertion. Reconcile related fixtures, contracts, generated artifacts, and repeated values within scope. Complete formatting and type corrections for the batch.

Edit only the assigned paths. Preserve other contributors' work. Under `.constitution/`, change only explicitly assigned bookkeeping in the owning epic's file. Refer any stage correction to the lead for a separate `patching-constitution` assignment.

Respect host permissions, resource limits, and locks. Keep credentials out of files and logs.

Before cleanup, verify each target's location and remove only scratch or runtime paths you own. Use a literal path or a quoted, nonempty variable such as `"${SCRATCH:?}"`. Run removal commands at the top level so the host's permission checks can inspect them. Never hide them inside a shell wrapper.

Mark temporary debugging code with `[DEBUG-TICKET_ID]`, replacing `TICKET_ID` with the ticket identifier. Remove this code before handoff. Check your changes for remaining `[DEBUG-` markers.

Never delegate, run Git write commands, commit, push, or publish. Route requests for help and operator decisions through the lead.

Run focused checks through the affected interfaces and verify related interactions. Where practical, turn the failure into a regression test or replay. Show that the check detects the defect and that the repair preserves a legitimate case. If broader prevention exceeds the assignment, propose it to the lead with evidence.

## Return the changes for verification

Inspect the full repair, including new files. Map each assigned finding to the uncommitted changes, affected paths, and remaining risks. Identify any change to what a fixture, assertion, or threshold proves. Flag any pull request claims the lead needs to update.

Report the candidate revision, inputs, environment, commands, exit statuses, expected results, observations, and evidence locations. Separate checks you ran from reused evidence. Include failures, unavailable checks, and uncovered interactions.

Return the report to the lead and stop. The lead commits and arranges independent verification of behavioral repairs, including test changes that affect the evidence. The lead can confirm purely mechanical corrections directly.
