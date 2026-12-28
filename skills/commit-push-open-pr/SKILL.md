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
2. Identify the writable remote, target repository, and base branch from the handoff, branch configuration, remote default, and project conventions. Inspect the cumulative change against the base. Check for an open PR from the same repository and branch to that base, including on resume.
3. Resolve the commit message, PR title, body, and draft status. Reuse settled values and preferences. Explain the change, rationale, scope, verification, limits, and follow-up. Distinguish pending checks from passed checks.
4. Derive omitted details from the task and repository, and report assumptions. In an interactive run, ask only about a material ambiguity that remains. In an autonomous run, proceed without prompting. If an essential choice exceeds your authority or lacks a safe basis, return that blocker to the caller.

## Check readiness and commit

Inspect the evidence for this candidate first. Reuse reliable results when the inputs, environment, and coverage match. If readiness remains unclear, read [Verification principles](../verification-principles/SKILL.md). Run missing or invalidated checks required before publication. If a required publication check fails or can't run, stop and report the blocker. Identify checks that can run only after publication.

Follow the owner's verification policy. For private projects, default to local checks unless the owner needs remote tests. For open-source projects accepting outside contributions, use the project's contribution checks by default. Repository visibility alone doesn't establish the policy. Keep testing separate from release execution.

Stage with `git add -A` only when the entire worktree change belongs in this commit. Check `git diff --cached` against the approved scope. Preserve separate commits for code and constitutional patches when applicable. If partial staging is necessary, return control to the caller.

Use a descriptive commit message for each coherent change. If there's nothing to commit, skip that step. Confirm the resulting commit and check for unexpected changes before pushing.

## Publish and confirm

1. Push only the checked-out branch to the confirmed remote. For the first push, use `git push -u REMOTE BRANCH`. For later pushes, use `git push REMOTE BRANCH`. Replace `REMOTE` and `BRANCH` with the verified names. Don't force a push.
2. Confirm the remote branch points to the local commit with `git ls-remote --exit-code REMOTE refs/heads/BRANCH`. If the push or verification fails, stop before creating a PR.
3. If the matching PR already exists, skip creation. Otherwise, write the multiline description to a temporary file and run `gh pr create --repo OWNER/REPO --base BASE --head HEAD_BRANCH --title TITLE --body-file BODY_FILE`. Supply the target repository, approved base, published head branch, title, and file path. Add `--draft` only for an authorized draft. Use `--fill` or `--web` only on request.
4. Use the PR URL in `gh pr view PR_URL --json number,url,baseRefName,headRefName,headRefOid,isDraft`. Confirm the repository, branches, head commit, and draft status. Report discrepancies before claiming success. Return the branch, commit, push target, PR number and URL, assumptions, validation limits, and next authorized step. On resume, reuse task handles and distinguish a queued handoff from one the recipient applied.
