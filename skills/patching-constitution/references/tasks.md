# Correct a planning record

Stage 4 records work, ownership, and sequencing. During execution, confirm the wave lead's decision or the authorized standalone ruling. An execution patch can target only the assigned [active epic](../../constitution-tooling/assets/schemas/epic.schema.json) or the `concurrency` field in [`constitution.yaml`](../../constitution-tooling/assets/schemas/constitution.schema.json).

- **Epic.** Preserve identifiers, ownership, dependencies, and acceptance obligations outside the exact correction. Keep ticket dependencies within the epic. Express cross-epic prerequisites on the epic. Check verification commands and recipes against Stage 3. Preserve audit sources, deferred obligations, and spike links.
- **Concurrency.** A `field: concurrency` grant covers only the approved worktree, branch, or merge settings. Check affected plans and worktrees. Leave `archetype` and every other field untouched.

Use `render --stdout` to inspect scheduling without changing generated files. Check blockers, overlaps, wave order, and affected dependents. Ask the lead to amend and revalidate affected plans before dependent work resumes. Return broader replanning to `planning-engineering-execution`.

Leave routine status and closeout updates to the epic lead. Don't edit another epic, completed records, actuals, or `tasks/critical-path.md`.
