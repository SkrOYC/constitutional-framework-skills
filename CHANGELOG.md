# Changelog

## Unreleased

### Fixed

- `constitution-tooling validate` compares a closeout's `tickets_completed` and `tickets_deferred` with the epic's actual `done` and `deferred` tickets in both directions, reporting unknown, duplicated, omitted, and contradictory entries (TSK-012). In active and newly closing epics, `points_completed` is checked against the tickets that are actually `done`. Previously archived epics keep the earlier comparison of `points_completed` with the sum over the listed completed tickets as an error, with the same message; the new list comparisons, and a points mismatch that appears only against the actual `done` tickets, are warnings there. Closes #14.
- `constitution-tooling validate` requires, at closeout, a matching evidence manifest with an explicit result for each `done` ticket accepted by `benchmark`, `stat_threshold`, `hitl_sil`, `visual_regression`, or `runbook_probe`, including supplementary modes (TSK-023). Previously archived epics are exempt. Closes #15.
- `constitution-tooling render` marks a wave epic that has no available entry ticket, so a planned wave no longer presents an epic whose tickets are all blocked, waiting on blocked or deferred prerequisites, or deferred as work that can be dispatched. Waves, open points, and the longest chain are unchanged.
- `constitution-tooling` INFO-CAL no longer counts a completed epic whose actuals record no attributed commits (zero diff lines, files, milestones, and review rounds) as measured zero work. Such epics are excluded from calibration and named on a separate INFO-CAL line as missing Git attribution, and their recorded actuals stay unchanged. A zero-line outcome with attributed commits still counts as measured.
- `constitution-tooling` TSK-010 accepts a product duration in a ticket's acceptance evidence only when it is a number+unit duration inside a quoted fixture declared under the new `acceptance.product_durations`, whose `source` names an upstream constraint, capability, or job that states the same duration in its `statement` or, for a constraint, through its `goal` (a string goal stating it, or a numeric goal with the unit from a `scale` that starts with exactly one time unit and has no digits). A no-number phrase ("due date", "by end of", "calendar week") is excused only inside a valid declared literal whose source statement contains the same phrase. Every other time unit is reported as on master (#17).
- `constitution-tooling` TSK-010 matching is stricter than before: it now also matches abbreviated units such as `2 wks` and `3 mos`, hyphenated units without spaces such as `2-weeks`, and units qualified by working, business, or calendar; it reports a duration at the start of a line in a `|` block scalar in acceptance evidence, and at the start of a line inside a `stop_conditions` item, which master missed because `JSON.stringify` turned the newline into the word character `n`; and spike files are matched with the same broader pattern. Existing constitutions may see new TSK-010 errors (#17).

### Changed

- Devin Cloud uses one VM per epic lead. Only `execute-wave` creates child Devin sessions, one per epic lead; explorers, workers, reviewers, fixers, spec-patch workers, designers, and spikes are normal subagents inside the session that needs them, sharing its VM and checkout, and never commit or push. The transport-commit workaround for child branches is gone. Affected skills: `execute-epic-end-to-end`, `execute-wave`, `pr-review-fix-loop`, `interview`, `specifying-technical-implementation`, `reviewing-milestone-commits`, and `reviewing-pull-requests` move to 0.2.0; `defining-product-requirements`, `designing-solution-architecture`, and `planning-engineering-execution` move to 0.1.1 for the shared framework overview.

### Added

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
