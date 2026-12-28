# Correct an architecture record

Stage 2 describes logical responsibilities, interactions, and failure paths. Check the affected product jobs, capabilities, and constraints. Keep technologies, physical schemas, and ticket planning out of the correction.

- For [boundaries](../../constitution-tooling/assets/schemas/boundaries.schema.json), check responsibilities, inputs, outputs, dependencies, and trust boundaries. Compare each affected edge and protocol category with the diagram in `containers.md`.
- For a [flow](../../constitution-tooling/assets/schemas/flow.schema.json), match the job, capabilities, boundary IDs, and view to the behavior and failure path. Preserve coverage for every `P0` job and capability. Check technical and ticket references to the flow.
- For `strategy.md`, `containers.md`, `resilience.md`, and `risks.md`, trace the correction to the approved structure and product constraints.

A corrected diagram can reflect a settled edge. Moving responsibility across that edge or changing trust or communication semantics requires `designing-solution-architecture`. Return product changes to Stage 1.

Only repository evidence can settle a boundary. A flow requires behavior evidence through real interfaces. Leave evidence updates from execution to closeout and reconciliation.
