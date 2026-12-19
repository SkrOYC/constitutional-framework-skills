# Changelog

## Unreleased

### Fixed

- `constitution-tooling` refuses to run a command on `--help`, `-h`, an unknown flag, or a value-taking flag with no value. `--help` and `-h` print the global command list, or the command's usage and accepted flags when given after a command, and exit 0 without touching the filesystem. Each command declares the flags it accepts alongside the global `--root` and `--json`; any unrecognized token that starts with `-`, including a single-dash typo such as `-dryrun`, or a missing flag value prints an error naming the flag plus the command's usage to stderr and exits 2 before any work, and a flag value starting with `-` is never swallowed as the value. An unknown command prints `unknown command` and the global usage to stderr and exits 2, with or without `--help`. Closes #27.
- `constitution-tooling validate` compares a closeout's `tickets_completed` and `tickets_deferred` with the epic's actual `done` and `deferred` tickets in both directions, reporting unknown, duplicated, omitted, and contradictory entries (TSK-012). In active and newly closing epics, `points_completed` is checked against the tickets that are actually `done`. Previously archived epics keep the earlier comparison of `points_completed` with the sum over the listed completed tickets as an error, with the same message; the new list comparisons, and a points mismatch that appears only against the actual `done` tickets, are warnings there. Each problem is reported once: a `tickets_completed` entry naming no ticket is the earlier "status is not done" error (still an error in every epic) with the missing ticket named, a `done` ticket in both lists is reported only as listed in both, and the "status is not done" pointer now carries the entry index. Closes #14.
- `constitution-tooling validate` requires, at closeout, a matching evidence manifest with an explicit result for each `done` ticket accepted by `benchmark`, `stat_threshold`, `hitl_sil`, `visual_regression`, or `runbook_probe`, including supplementary modes (TSK-023). Previously archived epics are exempt. Closes #15.
- `constitution-tooling render` marks a wave epic that has no available entry ticket, so a planned wave no longer presents an epic whose unfinished tickets are all blocked or waiting on unfinished prerequisites as work that can be dispatched. Every `blocked` ticket is listed as blocked, even when its own dependency is unfinished, and an epic whose tickets are all done or deferred is marked awaiting closeout rather than held. Waves, open points, and the longest chain are unchanged. Closes #19.
- `constitution-tooling validate` warns (TSK-020) when a repository obligation resolution cites an abbreviated or uppercase commit id in `evidence.version` while its artifact is still present, because the historical check later accepts only the full lowercase id. When the prefix uniquely matches a local commit, the warning names it and whether the artifact exists there, looked up relative to the validated root; ambiguous, non-commit, and unknown prefixes, a local branch or tag with the same hex name, and objects missing from a shallow or partial clone ("not present locally") are reported as such. Missing history is never fetched, and a resolved prefix never becomes historical proof. Closes #18.
- `constitution-tooling` INFO-CAL no longer counts a completed epic whose actuals record no attributed commits (zero diff lines, files, milestones, and review rounds) as measured zero work. Such epics are excluded from calibration and named on a separate INFO-CAL line as missing Git attribution (only epics that would otherwise count; one already excluded for its estimate is not named), and their recorded actuals stay unchanged. The calibration line says "1 completed epic" in the singular. A zero-line outcome with attributed commits still counts as measured.
- `constitution-tooling` TSK-010 accepts a product duration in a ticket's acceptance evidence only when it is a number+unit duration inside a quoted fixture declared under the new `acceptance.product_durations`, whose `source` names an upstream constraint, capability, or job that states the same duration in its `statement` or, for a constraint, through its `goal` (a string goal that is only that duration, or a numeric goal with the unit from a `scale` that starts with exactly one time unit and has no digits). The tail of a range or decimal comma ("5 days" in "3-5 days" or "2,5 days") is never excused and is not stated by a source, and no source states a sprint count. A no-number phrase ("due date", "by end of", "calendar week") is excused only inside a valid declared literal whose source statement contains the same phrase. Every other time unit is reported as on master (#17).
- `constitution-tooling` TSK-010 matching is stricter than before: it now also matches abbreviated units such as `2 wks` and `3 mos` in any letter case, hyphenated units without spaces such as `2-weeks`, and units qualified by working, business, or calendar; it reports a duration at the start of a line in a `|` block scalar in acceptance evidence, and at the start of a line inside a `stop_conditions` item, which master missed because `JSON.stringify` turned the newline into the word character `n`; and spike files are matched with the same broader pattern. Existing constitutions may see new TSK-010 errors (#17).

### Changed

- Devin Cloud uses one VM per epic lead. Only `execute-wave` creates child Devin sessions, one per epic lead; explorers, workers, reviewers, fixers, spec-patch workers, designers, and spikes are normal subagents inside the session that needs them, sharing its VM and checkout, and never commit or push. The transport-commit workaround for child branches is gone. Affected skills: `execute-epic-end-to-end`, `execute-wave`, `pr-review-fix-loop`, `interview`, `specifying-technical-implementation`, `reviewing-milestone-commits`, and `reviewing-pull-requests` move to 0.2.0; `defining-product-requirements`, `designing-solution-architecture`, and `planning-engineering-execution` move to 0.1.1 for the shared framework overview.
- Skill versions for this release: `constitution-tooling` moves to 0.3.0 (minor: the optional `acceptance.product_durations` schema field, the new TSK-023 error, and stricter TSK-010 and TSK-012 matching); `execute-epic-end-to-end`, `execute-wave`, `interview`, and `specifying-technical-implementation` move to 0.2.1, and `defining-product-requirements`, `designing-solution-architecture`, and `planning-engineering-execution` to 0.1.2, because the shared framework overview (and the `planning-engineering-execution` actuals step) now state that INFO-CAL excludes epics without Git attribution.
- Ticket acceptance states the behavior that must be true and the public interface that proves it, and quotes a command only when the command itself is the claim: a generator in check mode, a configuration check, a live-verification recipe, or a workflow dispatch. Milestone verification is scoped to the changed paths and their dependents and never reruns a whole project's suite; the full suites run once per epic at the final freeze before the pull request and are recorded with the closeout, not per ticket. Affected skills: `constitution-tooling` (schema descriptions and example fixtures), `planning-engineering-execution`, `execute-epic-end-to-end`, `reviewing-milestone-commits`, and the five other skills carrying the shared framework overview. Closes #34.

### Added

- Optional `acceptance.product_durations` in the epic schema: `{ literal, source }` entries that declare a quoted product fixture carrying a duration and the upstream `NFC-`, `CAP-`, or `JOB-` record that states it (see TSK-010).
- `scripts/check-skill-versions.ts` fails when a skill directory changed since the latest `v*` tag without a higher `metadata.version`. `--since REF` picks another baseline, and skills added after the tag are exempt.

## v0.1.0

First versioned release of the constitutional framework skills. It contains a breaking change to the Stage 1 layout.

### Breaking

- Stage 1 is now `product`: the `.constitution/prd/` directory is `.constitution/product/`, and `--stage prd` is `--stage product`.
- The constitution schema is now `schema_version: 2`.
- Interview reports for Stage 1 are named `interview-product`.
- Stage 1 check ids are renamed from the old PRD ids to `PRODUCT-001` through `PRODUCT-006`.
- A legacy `prd/` layout, or one holding both `prd/` and `product/`, now stops with the `STR-008` error instead of being read silently.
- The epic enum `kind: product` and the skill name `defining-product-requirements` are unchanged.

### Added

- `constitution-tooling migrate-layout` moves a repository from the `prd/` layout to `product/` and bumps it to schema v2.
- `upgrading-constitution-repos` gains a Stage 1 layout migration phase, and its survey now reports the Stage 1 layout before an upgrade.
- Root `VERSION` file and this changelog. `scripts/package-devin-cloud-plugin.sh` reads the plugin version from `VERSION`.
- Every skill's `SKILL.md` frontmatter carries that skill's own version as `metadata.version`, following the agentskills.io convention. Skills version independently of the framework and of each other, all starting at `0.1.0`. `scripts/check-skill-versions.ts` verifies each version is present and well-formed, and plugin packaging runs it.

### Fixed

- `constitution-tooling` accepts four-digit open-decision ids.
- The Codex bridge advertises the peer permission mode: `ccbridge serve` and `send` accept `--from-mode`, and messages carry it in a cross-session-message envelope.

### Staying on the old behavior

A repository that is intentionally not migrated can pin the pre-rename framework commit `6894d2a`. Treat that as an exception, not the normal state.
