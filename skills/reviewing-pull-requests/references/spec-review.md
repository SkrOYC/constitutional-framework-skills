# Spec review

Review the integrated change against its declared acceptance criteria, contracts, product constraints, and architectural boundaries. Apply the candidate, evidence, verification, and completion rules in `reviewing-pull-requests`. Limit the verdict to compliance with requirements.

## Read the applicable requirements

Without a constitution, use the referenced issues, owner requirements, and applicable contracts. State what missing requirements prevent you from verifying. Avoid inferring requirements from popularity or repetition.

For constitutional work, read active tickets in `.constitution/tasks/epics/EPIC-*.yaml`, their acceptance modes and evidence, and the authorized plan. Check TechSpec guidelines, verification recipes, compatibility decisions, contract and data model sidecars, actual artifacts at `artifact_path`, and any `pinned` shape. Use `.constitution/architecture/` for boundaries and flows, `.constitution/product/` for capability intent and constraints, and `glossary.yaml` for canonical domain terms.

Cite and quote the requirement each finding depends on. A source trace and the affected contract can also establish a defect.

## Match the review to the delta

Capture the complete candidate through `gh` or the offline snapshot. Check all relevant changes within the assigned scope.

- **Constitution documents.** Apply the [record and validation checks](documents-review.md#inspect-machine-check-results) to relevant changes. Check stage ownership, required versions and changelogs, contradictions, references, and downstream effects. Related stage changes can share a coherent PR when each stage uses its authorized route.
- **Other documents.** Check accuracy against the actual code, commands, contracts, and claimed behavior.
- **Code.** Compare integrated behavior with declared ticket outcomes, contracts, boundaries, and compatibility rules.
- **Mixed changes.** Inspect the separate code/spec commits and their sequence, judging the code against the applicable authorized spec. A shared PR does not authorize a code commit to rewrite its own upstream requirements.

For a broad delta, investigate coherent risk-based batches and then their interactions. Size thresholds are planning guides, not escalation or separate-PR requirements.

## Verify claims and evidence

Map each claimed outcome to its implementation and proof. For a ticket, use its declared acceptance mode. Match evidence to the public behavior, contract, benchmark, invariant, visual comparison, runbook, hardware procedure, or live probe. Avoid imposing Gherkin or a test count across modes.

Test the assumptions that matter to the outcome. Inspect actual artifacts and retained observations before accepting a manifest's pass label.

Treat milestone evidence as scoped implementation proof, and independently examine cumulative interactions, integration with the captured base, compatibility, and final PR claims.

Check for unauthorized expansion of capabilities or contracts, missing acceptance behavior, and boundary changes. For an epic, check for conflicting concurrent owners. Changes within its area need no deviation. Edits outside that area with no concurrent owner require a record in `deviations` and can proceed. Review deviations in context.

Read accepted decisions, deferred obligations and their owners, and prior dismissals, and do not re-file an accepted preference. If a known gap causes a concrete defect outside the accepted ruling, explain the trigger and violated requirement.

## Check relevant contracts and invariants

- **Correctness.** Required state transitions, error outcomes, edge conditions, partial failures, retries, and issue closure behave as specified.
- **Security.** Authentication, authorization, trust boundaries, input handling, and sensitive-data rules preserve the declared guarantees.
- **Compatibility and data.** Published surfaces, `pinned` shapes, stored data, rollout, and recovery remain consistent with the compatibility ADR and approved amendments.
- **Concurrency and resources.** Ownership, ordering, cancellation, transactions, idempotency, and cleanup preserve the relevant invariants.
- **Performance.** Verify stated thresholds with comparable measurements. A loop or cache miss alone cannot prove a regression.
- **Verification quality.** Check meaningful outcomes through real interfaces. Flag false passes and materially unsupported acceptance claims. Missing unit tests alone establish no defect.
- **Domain language.** Canonical terms apply on the intended domain surfaces, and a banned synonym is banned only when replacing its canonical concept. A real new concept routes to the owning stage, not an unauthorized glossary edit in a code commit. Technical words such as pool, worker, or cache do not automatically need glossary entries.

## Return findings

Use the shared severity rules. Report broken acceptance, material contract or boundary violations, and domain-facing naming violations of binding rules as `P1`. Smaller specification, logic, scope, compatibility, or verification defects are `P2`.

Preserve historical verified-at commits. Report a `done` ticket with failed or absent required proof, false passes, contradictory observations, and invalid framework data as acceptance defects. Respect evidence timing and eligible environmental deferrals.

Include the completion fields from `reviewing-pull-requests`. Use this format for findings and omit empty subsections.

```md
## Spec Findings

### P0
path:line-range
Trigger, evidence, cause, severe consequence, and applicable requirement.

### P1
path:line-range
Trigger, evidence, cause, consequence, and applicable requirement.

### P2
path:line-range
Concrete deviation, evidence, cause, and consequence.

### Investigate
path:line-range
Question and evidence needed to decide it.

### General feedback
path:line-range
Non-blocking spec-alignment observation.
```
