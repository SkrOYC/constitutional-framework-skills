# Full PR review

Review the complete GitHub pull request (PR) under the evidence, revision, verification, and authority rules in `reviewing-pull-requests`. For a repair, apply its `since` scope.

## Capture the candidate

For an offline snapshot, [confirm the supplied inputs](offline-snapshot.md#consumer-confirm-inputs-and-review) and skip the hosted commands in this section. Otherwise, use `gh` to collect the metadata and diff.

```sh
gh pr view <number> --json number,url,title,body,author,baseRefName,headRefName,baseRefOid,headRefOid,changedFiles,files,commits,comments,reviews,closingIssuesReferences
gh pr diff <number>
gh pr view <number> --json statusCheckRollup
```

Read every explicitly referenced issue and its comments with `gh issue view <number-or-url> --json number,url,title,body,state,comments`. Missing required issues or an incomplete diff block full coverage. Disclose any unavailable optional check metadata.

Confirm that `HEAD` matches the captured head with clean tracked files. Compute the merge base and compare the file inventory with the complete local change. For a truncated hosted diff, use `git diff <merge-base> <head>` with the captured objects and record that source. Request missing objects from the caller. Never substitute a nearby revision.

Recheck the base and head after collection and before returning the review. Reassess evidence affected by revision changes. Retain source and metadata identities so the caller can identify the reviewed candidate.

## Match the review to the change

Select checks for each affected part of the PR.

- **Constitution only.** Follow [Documents review](documents-review.md). Related stage changes can share a coherent PR. Check the authority for each decision.
- **Other documents.** Verify accuracy against code, command signatures, paths, diagrams, and claimed behavior. Execute code only when it settles an affected claim.
- **Code.** Follow this workflow with relevant acceptance and operational evidence.
- **Mixed.** Review each surface and its interactions. For constitution changes, apply the [record and validation checks](documents-review.md#inspect-machine-check-results) alongside code review. Inspect individual commits in order. A constitution patch can share the PR but requires a separate commit. Report a code commit that rewrites its own governing requirements as `P1`.

Commit and milestone evidence are useful inputs, but the review still covers the full cumulative delta, integration with the captured base, cross-milestone interactions, and the final PR description. No changed surface is exempt merely because a milestone reviewer saw it earlier.

## Establish claims and risk

Read the PR, referenced issues, owner requirements, relevant contracts, and governing decisions. If the PR claims issue closure, verify the complete request and assumptions required for closure. If the repository has a constitution, include the relevant active tickets. Otherwise, use the issue and owner criteria directly.

Identify the safety assumptions most likely to fail. Trace surrounding code, callers, callees, interfaces, configuration, migrations, and observations far enough to decide them. Follow lockfiles and generated changes when they affect the claim. Ignore generated formatting preferences.

For a broad delta, investigate coherent batches ordered by risk, then make an integration pass over their interactions. File and line counts are planning guides, not escalation triggers. If coverage is incomplete, name the unreviewed surfaces and the resulting limit.

## Assess evidence and acknowledged decisions

Use the shared rules for reusing evidence. Run focused checks where needed. Coordinate runtime use with its owner and keep the supplied checkout read-only.

For constitutional tickets, read the declared acceptance mode and evidence. Gherkin applies only where specified. Manifest validation checks file existence and digests. Inspect the underlying observations to assess behavior. Check the final evidence commits and verify patch attribution in the epic closeout.

Before filing findings, read deferred scope, accepted tradeoffs, existing obligation owners, and reasoned dismissals, and do not re-file an accepted preference as a defect. If a deferral leaves a concrete correctness or acceptance defect, explain the affected behavior and why the accepted ruling does not cover it.

For an epic, compare the cumulative change with its owned areas, concurrent sibling areas, contracts, and recorded deviations. Changes within the epic's area need no deviation, even if ticket `scope.in` was omitted or partial. Edits outside that area with no concurrent owner require a record in `deviations` and can proceed. Explain the consequence of changes to another concurrent epic's area, expanded capabilities or contracts, and unauthorized decisions.

## Investigate applicable categories

Select the relevant questions for the risks you identified.

- **Correctness and closure.** Does the integrated behavior satisfy the PR, issue, and acceptance claims? Check relevant boundaries, empty states, partial failures, retries, and call-site compatibility.
- **Security and permissions.** Are authentication, authorization, trust boundaries, and ownership preserved? Can untrusted input cross an interpreter boundary or expose sensitive data?
- **Data and compatibility.** Does the actual contract artifact remain compatible? Can representative stored data, clients, rollouts, and recovery paths preserve required invariants?
- **Concurrency and lifecycle.** What owns shared state and resources? Check ordering, transactions, cancellation, idempotency, cleanup, and competing execution.
- **Performance.** Is there a demonstrated workload, complexity, query, allocation, payload, or contention regression? A pattern such as nested loops or missing caching needs an actual consequence.
- **Verification.** Do assertions observe meaningful public behavior, and does existing coverage address the important regression risk?
- **Operability.** Can required failure states be diagnosed with the project's logs, metrics, traces, or runbooks? Do not invent a telemetry project.
- **Maintainability and standards.** Check the supported interfaces and binding project rules. Report duplicated logic with its owners and alignment needs, even when working copies agree. Investigate other structural concerns before recommending a change.
- **Domain language.** Apply canonical glossary terms to their intended concepts. Refer genuine domain concepts to the owning stage through closeout. Leave unauthorized edits to `product/` out of code commits.

Apply the owner's required gates and contribution policy. Investigate failing checks alongside the code.

## Classify and return findings

Use the shared severity rules. Keep style preferences in General feedback. Report broken acceptance, invalid framework data, false passes, contradictory observations, and failed or missing required proof as `P1`. This includes claiming `live_probe` success without the required manifest and result. Respect evidence timing and valid environmental deferrals. An outdated label alone is bookkeeping.

Keep findings in this order and omit empty subsections.

```md
## Potential Bugs

### P0
path:line-range
Trigger, evidence, cause, consequence, and relevant requirement.

### P1
path:line-range
Trigger, evidence, cause, consequence, and relevant requirement.

### P2
path:line-range
Trigger, evidence, cause, and consequence.

## Flags

### Investigate
path:line-range
Concrete question, evidence available, and the check that can decide it.

### General feedback
path:line-range
Useful non-blocking observation tied to the change.
```

Include the completion fields from `reviewing-pull-requests` and state explicitly when no findings remain. A review grants no merge authority.
