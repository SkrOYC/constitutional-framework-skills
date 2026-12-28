# Composable skills migration results

Two independent reviewers approved the workflow and tooling changes from [the baseline](https://github.com/SkrOYC/constitutional-framework-skills/tree/b4b0f526ca98565291d63810f3a9043d6a0ed998) through [the functional candidate](https://github.com/SkrOYC/constitutional-framework-skills/tree/44efa61d47b8f860cbab7bdd60b976b7582630e5). The linked revisions contain the same skill sources, harness configuration, and test inputs as the recorded runs. Publication requires a separate decision.

## Decisions and discovery

The [trial procedure](README.md) used private variants of all 39 cases. Each revision received the same requests, including the second turn of the epic selection case. The read-only trials used Codex CLI 0.180.0 with its default model and medium reasoning effort. Each case started in a fresh context. Independent evaluators checked the decisions and the files agents actually read.

| Cases | Baseline | [Integrated guidance](https://github.com/SkrOYC/constitutional-framework-skills/tree/3d588fc8c56dae1ab3c9a6bc817e1b0870a9613e) |
| --- | ---: | ---: |
| Delegation, repair, and review decisions | 9 of 9 | 9 of 9 |
| Natural requests and explicit commands | 3 of 6 | 6 of 6 |
| Independent reviewers assessing the same defect | 2 of 2 | 2 of 2 |
| Paired scenarios for 10 domains | 20 of 20 | 20 of 20 |
| Hybrid and unlisted products | 1 of 2 | 2 of 2 |

The baseline missed three authorization decisions and the research step for an unlisted domain. An [intermediate candidate](https://github.com/SkrOYC/constitutional-framework-skills/tree/d90430acca115d19705076c2967b1ccc83ef9f36) left two verification proposals incomplete. After a [guidance change](https://github.com/SkrOYC/constitutional-framework-skills/commit/521853da78ba77ddda85ce614397f9153e12ce46), fresh trials covered delivery to the actual device and retries while a submission's outcome remained uncertain. Both pairs and the full set passed on replay.

The two Library/SDK audits reached different conclusions. The public library audit traced two caller failures to checks that used only updated examples. It proposed testing an unchanged supported client. The internal library audit verified that an enforced build already caught incompatible changes across all consumers and kept that control.

Four additional trials kept project facts fixed and changed only the primary archetype. The unattended command retained the same input and destination safeguards under CLI/Tooling and Library/SDK. Offline replay retained the same reproducibility and historical cutoff requirements under Game/Sim and ML/Data. The library variant consulted one extra reference. These observations cover the tested requests and harness only.

## Private delivery trial

Two epic leads delivered separate PRs in a disposable repository using the integrated guidance. A worker escalated a conflict with a pinned report format. The wave lead reproduced the rejection, ruled on the correction, and revalidated the plans. The original worker resumed. A separate assignment changed only the authorized technical record.

The other epic progressed concurrently. It handled the initial navigation samples correctly. A larger publishing input exposed repeated work in heading ID assignment. A fresh fixer repaired the problem, and the independent reviewer verified the output and performance. This extra workload was separate from the required benchmark.

Both PRs passed independent agent review. The second PR retained all three patches after rebasing onto the first. Independent review covered the shared command path again. All 10 project tests, lint, type checking, and the benchmark passed. The repository required no hosted approvals.

The wave lead verified both merged trees, deleted both branches, and reconciled the two epics once. Three evidence references mapped to their rebased commits. The technical specification and Tasks versions each advanced once. Two architecture claims gained evidence without changing a design decision. Derivation found no drift. Validation reported zero errors or warnings, and no obligations remained.

The private wave used the sources now preserved at `3d588fc`. Later tooling fixes left the rendered instructions unchanged through `44efa61`. A separate offline replay of the merged inputs with that candidate reproduced the complete reconciled tree and commit mappings. Review coverage came from the verdicts and reviewed revisions. The Git-derived counts of review rounds and milestones varied with commit wording.

## Tooling and distribution

The functional candidate passed 944 source tests, six rendered bridge tests, and strict type checking across 55 TypeScript files. The checks covered conflicting grants, stale transfers, disjoint owners, rejection without writes, rebased and squashed commits, pending and repeated reconciliations, and layout derivation.

Skillprism 0.6.0 validated all 23 skills on 10 harnesses. Eight isolated project installations matched their pinned builds. A clean upgrade removed retired names and preserved an unrelated skill. Two cloud packages were staged locally. The Devin Cloud plugin matched its render. The Gemini App package included the commit pin and used at most 57 entries per skill. Live workflow testing covered Codex only.

## Compatibility with the previous catalog

The original 806 source tests and six rendered bridge tests passed on both the baseline and [the compatibility revision](https://github.com/SkrOYC/constitutional-framework-skills/tree/4255894aa4a3aedd5a2cde77131658553a863f65). The same survey test file ran beside the relocated survey. A separate inventory traced all 14 original entrypoints across ten harnesses to their current names. The seven copies of the framework overview per harness gave way to shared record and execution guidance.

Additional comparisons caught cases the original tests missed. Equivalent relative paths now identify the same active epic and legacy Stage 3 records. Disjoint recursive patterns and existing files can share a wave. Genuine overlap still prevents concurrent writes. Read-only scenarios also checked external lead selection, interrupted session recovery, and approved model changes on resumed work.
