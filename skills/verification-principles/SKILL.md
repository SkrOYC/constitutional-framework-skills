---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

# Verification principles

For each material claim, identify the requirement, a plausible failure, and the observation that distinguishes success from failure. Use the project's acceptance criteria and required checks. This guidance applies with or without a constitution.

## Choose decisive evidence

Prefer integration, contract, and end-to-end checks through real interfaces. Add a focused unit test when it supplies distinct evidence. One check can cover several claims. A passing result establishes only what the check exercises.

- **Behavior.** Reproduce the failure where practical. Turn it into a regression test, property, or deterministic replay. Show that the check catches the failure and accepts a legitimate case.
- **Complex interactions.** For high-risk concurrency or state transitions, consider modeling allowed states and checking an invariant across possible orderings. State the assumptions, bounds, and differences between the model and implementation.
- **Runtime.** When timing, state, or the environment matters, exercise the affected path. Capture the action and observable outcome through repeatable interactions, assertions, or traces.
- **Judgment.** For behavioral guidance, compare decisions in independent trials with equivalent inputs. Keep expected answers separate from the instructions under test.

A source trace can establish a defect. Identify the exact path and consequence. Disclose any missing runtime observation. If an assignment is read-only, inspect available evidence and propose any check that requires changes or side effects.

## Make checks reproducible

Give one agent a fast way to exercise the relevant path from a known state. Control inputs, clocks, and randomness where they affect the outcome. Reuse the same checks locally and in continuous integration where practical. Preserve required thresholds, workloads, baselines, and environments.

During implementation, check the changed paths and affected dependents. At the project's required checkpoints, verify the integrated candidate. Independent reviewers assess each claim against that candidate, including interactions and changes to fixtures, assertions, or thresholds.

Reuse reliable evidence when the relevant inputs, environment, and coverage match. A different reviewer alone doesn't invalidate it. After a repair or rebase, reassess affected claims. Rerun checks when the project requires a fresh result or the evidence is unreliable, uncertain, or invalid. Cover material gaps within your authority.

## Report results and limits

Use the existing task or review record. Identify the revision, inputs, environment, command or procedure, exit status if applicable, expected outcome, actual observation, and coverage limits. Distinguish results you inspected, checks you ran, and checks you propose. Preserve failed attempts and explain passing retries.

If a substitute environment can change the result or its coverage is uncertain, recommend verification on the target. Name the missing observation and route the decision to the authorized lead. A failed or unavailable mandatory check blocks merge. Report review completeness, acceptance, and merge authorization separately.

For examples of regression checks, evidence reuse, and environmental limits, see [Evidence decisions](references/evidence.md).
