# Evidence decisions

Choose the least costly observation that resolves the uncertainty while preserving the project's required checks.

## Exercise the failure

Suppose a retry during a save can create two revisions. Sequential retries establish behavior only after the first save finishes. To test overlap, pause the first write after it checks the revision. Start a concurrent retry with the same request identifier, then release the first write.

Inspect the resulting history through the public interface. Check for a single saved revision and the promised response to each caller. Confirm that a distinct valid edit succeeds. Keep the schedule or replay seed if it reproduces the defect.

A model that explores both write orders can test the rule within its assumptions. If it assumes atomic storage, check that assumption against the actual storage implementation.

## Reuse a result after a change

A reviewer receives a passing import test from an earlier revision. Compare the importer, inputs, dependencies, runtime, and assertions with the candidate. If only unrelated text changed, retain the original result and its revision. Don't relabel historical evidence.

If a revised fixture omits a required format, a passing rerun leaves a gap. Exercise that format against the candidate or report the missing proof. A successful digest check establishes artifact identity alone.

## Choose where to run a check

Honor owner requirements and mandatory checks. For private projects, verify locally by default. For open source projects that accept outside contributions, prefer contribution checks in continuous integration. Confirm the contribution policy independently of repository visibility. Keep tests separate from signing, publishing, and deployment unless the owner requires a dependency.

## Report an unavailable observation

Suppose a simulator confirms the recovery sequence, but only the target device can establish recovery after power loss. Report the simulator result and the missing device observation separately. If target verification is mandatory, keep the merge blocked.

In a wave, the wave lead assesses any missing optional check. Record the risk, decision, and explicit follow-up in the epic closeout. A merge decision cannot waive a blocking finding or turn missing evidence into a pass.

For constitutional tickets, keep `fail` for an observed wrong result and `not_met` for an unreachable specified outcome. Neither permits `done`. Use `owed` only for eligible environmental limits under the execution procedure. A `done` ticket with `owed` requires a closeout follow-up naming the ticket and missing check.
