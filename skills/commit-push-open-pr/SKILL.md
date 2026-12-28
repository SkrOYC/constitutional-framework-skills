---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  version: {{ metadata.version | yaml_str }}
---

# Commit, push, and open a pull request

Use this workflow to publish the authorized work on the checked-out branch as a GitHub pull request (PR). It works in any repository. Don't start a constitutional workflow or create planning records.

## Confirm scope and publication details

Honor the operator's request, standing instructions, and authorized handoff. Preserve the caller's role, mode, permissions, reporting route, continuation, and stopping point. Opening a PR grants no permission to merge or release.

1. Run `git status --short`, `git branch --show-current`, and `git remote -v`. Inspect the staged, unstaged, and untracked work. Check the upstream with `git rev-parse --abbrev-ref '@{u}'`. Keep the current branch. If the checkout has no branch or includes unrelated work, stop before staging and report the scope issue. Never clean up someone else's changes.
2. Identify the writable remote, published repository and branch, target repository, and base branch from the handoff, branch configuration, remote default, and project conventions. Honor an explicitly configured upstream remote and branch, including a remote branch named differently from the local branch, unless an authorized handoff specifies another destination. Verify the remote push URL identifies the intended published repository on the correct host. If the destination is ambiguous, has multiple push URLs, or cannot be verified, stop and report the blocker. Inspect the cumulative change against the base. Check for an open PR from the same published repository and branch to that base, including on resume.
3. Resolve the commit message, PR title, body, and draft status. Reuse settled values and preferences. Explain the change, rationale, scope, verification, limits, and follow-up. Distinguish pending checks from passed checks.
4. Derive omitted details from the task and repository, and report assumptions. In an interactive run, ask only about a material ambiguity that remains. In an autonomous run, proceed without prompting. If an essential choice exceeds your authority or lacks a safe basis, return that blocker to the caller.

## Check readiness and commit

Inspect the evidence for this candidate first. Reuse reliable results when the inputs, environment, and coverage match. If readiness remains unclear, read [Verification principles](../verification-principles/SKILL.md). Run missing or invalidated checks required before publication. If a required publication check fails or can't run, stop and report the blocker. Identify checks that can run only after publication.

Follow the owner's verification policy. For private projects, default to local checks unless the owner needs remote tests. For open-source projects accepting outside contributions, use the project's contribution checks by default. Repository visibility alone doesn't establish the policy. Keep testing separate from release execution.

Stage with `git add -A` only when the entire worktree change belongs in this commit. Check `git diff --cached` against the approved scope. Preserve separate commits for code and constitutional patches when applicable. If partial staging is necessary, return control to the caller.

Use a descriptive commit message for each coherent change. If there's nothing to commit, skip that step. Confirm the resulting commit and check for unexpected changes before pushing.

## Publish and confirm

1. Record the checked-out branch and full local commit ID. Immediately before pushing, confirm the same branch is checked out and `HEAD` still equals the recorded commit. Push the recorded ID to the confirmed remote branch with `git push REMOTE COMMIT_ID:refs/heads/REMOTE_BRANCH`. Never force a push. Stop if the branch or commit changes before publication.
2. Use `git ls-remote --exit-code PUSH_URL refs/heads/REMOTE_BRANCH` to verify the published commit. Confirm the original local branch remains checked out and `HEAD` still equals that commit. Stop if the push or verification fails or the identities differ. Keep credentials out of reports.
3. On a first push to the intended upstream, verify the remote-tracking ref exists and points to the recorded commit. Stop and report any discrepancy. Set tracking on the original branch with `git branch --set-upstream-to=REMOTE/REMOTE_BRANCH LOCAL_BRANCH`.
4. Find open PRs against the target repository and base. Pass the unqualified branch name to `gh pr list --head`. Compare each candidate's `headRepositoryOwner`, `headRepository`, and `headRefName` with the verified published repository and branch. Reuse an exact match. Stop if the lookup is incomplete or ambiguous.
5. For a new PR, write the multiline description to a temporary file. Set `HEAD_SPEC` to `REMOTE_BRANCH` for the target repository or `FORK_OWNER:REMOTE_BRANCH` for a verified personal fork. Report a blocker for an organization-owned fork because `gh pr create --head` doesn't support that owner type.
6. Immediately before creation, recheck the push URL, published commit, local branch, and `HEAD`. If they still match, run `gh pr create --repo HOST/BASE_OWNER/BASE_REPO --base BASE --head HEAD_SPEC --title TITLE --body-file BODY_FILE`. Add `--draft` only for an authorized draft. Use `--fill` or `--web` only on request.
7. Use `gh pr view PR_URL --repo HOST/BASE_OWNER/BASE_REPO --json number,url,state,baseRefName,headRefName,headRefOid,headRepository,headRepositoryOwner,isDraft`. Confirm the URL, open state, base repository and branch, head repository and branch, recorded commit, and draft status. Recheck the published branch if needed. Report discrepancies before claiming success.

Return the branch, commit, push target, PR number and URL, assumptions, validation limits, and next authorized step. On resume, reuse task handles and distinguish a queued handoff from one the recipient applied.
