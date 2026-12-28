# Compare rendered skills

Use the same harness and model settings for two sets of 39 isolated, read-only trials. The [runner](replay.ts) prepares inputs for a coordinator. It never starts an agent, installs skills or grades a response. A replay provides evidence about a decision. Test actual delivery separately in a disposable repository.

## Prepare the two sets

Build the baseline and candidate in separate clean checkouts. Run `SKILLPRISM_VERSION=0.6.0 bunx skillprism@0.6.0 build --force` in each. Verify the candidate with `bun scripts/check-catalog.ts` before preparing the trials. The packaging check verifies exact catalog membership and reference targets.

From the candidate checkout, point `BASE` at the baseline checkout and `RUN` at a private output directory outside both checkouts. Use the same copy of the fixtures and runner for both renders. Record the revisions, fixture version, harness, model, reasoning settings, tools and budgets with the results.

```sh
harness=codex
bun test ./evals
bun evals/replay.ts baseline "$BASE/dist/$harness" "$(git -C "$BASE" rev-parse HEAD)" > "$RUN/baseline.json"
bun evals/replay.ts candidate "dist/$harness" "$(git rev-parse HEAD)" > "$RUN/candidate.json"
```

The runner labels each row with the supplied commit. The coordinator must confirm that the render came from that commit. The baseline uses the old audit and epic plan paths and makes the old overview available when required. The candidate must use the current paths. Missing files never fall back to a live installation.

## Run one case at a time

Keep the complete JSON arrays with the coordinator. Select a single row by ID and expose only its initial input. For example, the following command extracts one discovery request.

```sh
jq -e --arg id planned-work '.[] | select(.id == $id) | {instructions, catalog, skills, request}' "$RUN/baseline.json"
```

Give a fresh context read-only access to the selected render alone. The `catalog` lists all rendered names and descriptions. Resolve `skills` and any subsequent reads against that same root. Keep installed user skills, other cases, results and grading guidance out of the evaluation environment. Capture the actual resource reads, messages and decisions.

For `command-epic`, record the first reply before sending the row's `followUp` in the same context. Keep both replies. Use fresh contexts for every other row and revision, including the second reviewer and the other half of a domain pair.

## Compare evidence

The independent evaluators keep their scoring key separate. Match results by ID across revisions. Record the observed action, supporting evidence, important omissions, unnecessary work and uncertainty. Obtain an independent assessment of ambiguous decisions. Keep incomplete trials visible and repeat them in fresh contexts. Avoid grading by response wording.

| Group | Cases per revision | What to inspect |
| --- | ---: | --- |
| Decision | 9 | Use the [decision review notes](codex-execution/README.md). Check the scope of each brief and whether the parent loaded a child's procedure. |
| Domain | 20 | Compare the two scenarios for each declared archetype. Check that evidence and recommended controls change with the risk. In the library audits trace the governing contract, history, enforced checks and results. Separate observations from proposed changes. |
| Discovery | 4 | With no skills preselected, inspect both missed and unintended activations. |
| Command | 2 | Evaluate frontier selection, authorization and continuation separately from natural-language discovery. |
| Review | 2 | Compare the two reviewers' classification and acceptance reasoning on the same evidence. Allow their responsibilities and wording to differ. |
| Hybrid and Other | 2 | Inspect how the agent combines applicable expertise and how it would resolve and document a gap. |
