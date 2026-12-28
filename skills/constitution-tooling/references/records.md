# Constitutional records

Paths are relative to the project's `.constitution/` directory. Consult [the file map](layout.md) for writers and schema names, and [the checks](checks.md) for diagnostics. Read the schemas for the records you own. Run `validate` against the project after a change. Report warnings, including any effect on a dependent stage.

## Choose the scope

- **Greenfield.** Start from the operator's goals when prior records and implementation evidence are absent. Mark unverified claims as `assumed`. Initialize only the stages needed.
- **Brownfield.** When code exists but records are missing or stale, inspect the relevant repository paths. Distinguish observed behavior from explicit preferences and record gaps.
- **Evolution.** When records and code agree, change only the requested part and anything the reconciliation report routes to your stage. Preserve stable identifiers unless a migration explicitly changes them.

For a legacy `prd/` layout, route the upgrade to `upgrading-constitution`. Report a mixed layout for resolution. A partial pipeline can end after any completed stage. Don't write a later stage while its upstream is missing.

## Preserve decision ownership

Each stage reads all upstream directories. If the work exposes an upstream defect, identify the owner and hold only dependent work. Address every applicable output requirement. When a section has no purpose for this project, state why instead of inventing infrastructure or records.

- **Product.** Stage 1 owns `product/`, the archetype and surface declarations. The declared surfaces determine where glossary checks apply.
- **Architecture.** Stage 2 owns `architecture/`, including logical boundaries, flow responsibilities, and resilience. It can't add product scope.
- **Technical specification.** Stage 3 owns `tech-spec/`, including pins, guidelines and sidecars. Contracts and data models live where the code uses them. The decisions pass establishes their approved shape and location. The alignment pass handles routed decisions after delivery.
- **Planning.** Stage 4 owns `tasks/` and concurrency in `constitution.yaml`. It can initialize a pending ticket-owned spike report without inventing results. It can't invent endpoints or revise a contract.
- **Interview.** `constitution-interview` owns the interview record and open decisions. It can commission a design review or decision-owned spike. It leaves stage decisions for their owners.
- **Execution.** See [execution records](execution.md) for authorized corrections, evidence, bookkeeping, and reconciliation. The lead records discrepancies. Only the authorized patch procedure can amend a stage record during execution.

For a bounded correction to a settled decision, use `patching-constitution`. A change in product scope or a logical boundary needs the owning stage's Evolution pass. Keep code separate from stage corrections. Related changes can share a pull request while preserving separate commits, stage order, and independent review. Use `documents` review only when every changed path belongs to the constitution.

## State what the evidence establishes

A `settled` record requires evidence of the exact claim. Use the applicable schema to choose the evidence kind.

- `repository` names a path proving a fact about the implementation, such as a dependency pin in a lockfile. Code alone can't establish an owner's preference.
- `external` cites the source, version where applicable, checked date and supported claim. It can establish an external capability, never the project's actual behavior.
- `ruling` cites an authorized decision, such as an interview record or operator instruction.
- `measurement` points to the evidence directory and its manifest. Preserve the observed inputs and results.
- `spike` identifies the bounded investigation that answered the question. A report under `research/` informs a ruling. Its existence alone settles nothing.

For an unverified claim, use `assumed` with the assumption beside it. For a blocking choice, use `open` and identify the decision. Some records, such as tickets, use a narrower schema. Put the decision identifier and stop condition in the supported fields. Reassess claims when their evidence no longer applies. An unresolved recommendation has no force as an owner decision.

## Keep one decision register

Use `reports/open-decisions.yaml`. Each decision includes one question, affected work, at least two options and their trade-offs, a recommendation, and a closure path. A ruling names the decision-maker and the input needed. A spike names its identifier. If a decision-owned spike exceeds the agreed interview budget, route it to Stage 4 before dependent work.

During execution, propose or record rulings through the epic's `decisions` list. Read these during continuation. Reconciliation applies approved rulings to matching identifiers and questions, preserves conflicts for resolution, and carries unresolved proposals forward. Reconciliation never creates approval.

## Follow unresolved referrals

Inspect relevant `reports/DATE-reconciliation.yaml` files in date order, starting with the unsuffixed report and then numeric suffixes for that date. Include any earlier items the owning stage hasn't resolved. Search relevant fields first and read the matching entries. If coverage is uncertain, search earlier reports too.

Check `routed`, `candidate_terms`, `refused_settles`, `proposed_decisions`, and `stale_owners` against the appropriate owner, ruling, or delivery evidence. Reuse matching obligations. Only evidence that the owner disposed of the specific item ends the referral. A version bump, reconciliation, derivation, or unrelated correction doesn't establish resolution.

## Preserve vocabulary and obligations

Use `product/glossary.yaml` for domain terms. A banned synonym replacing a canonical term on a declared surface is a `P1` finding. Technical vocabulary and off-surface occurrences don't trigger that rule. Route missing domain concepts to Product. During execution, include candidate terms in the epic closeout.

Read the generated outstanding obligations in `tasks/critical-path.md` and follow source records. Check prior owners, scheduled replacements, delivery proof, and explicit retirement before proposing work. A completed epic or an informal promise alone doesn't discharge an obligation. Read archives only to answer a specific question.

## Version changed directories

Each stage's `changelog.yaml` starts at `v0.0.1`. Record upstream versions used for each change. Increment the major version for a rewrite of the governing structure, the minor version for expanded scope or epics, and the patch version for corrections. Omit no-op reviews. During waves, reconciliation owns version updates. Outside a wave, the owning stage records its own changes.
