# Correct a technical specification

Stage 3 records physical decisions within approved product and architecture constraints. Compare the discrepancy with the implementation, relevant boundaries, flows, and consumers. Read the schema for the record you need.

- For the [stack](../../constitution-tooling/assets/schemas/stack.schema.json), check exact versions, lockfiles, and compatibility policy. Report a lockfile conflict such as `TS-004` to the lead. Leave mechanical pin updates to authorized derivation.
- For [guidelines](../../constitution-tooling/assets/schemas/guidelines.schema.json), check affected commands, live verification recipes, layout, and ticket references. Preserve required checks and ownership of missing prerequisites.
- For an [architecture decision record](../../constitution-tooling/assets/schemas/adr.schema.json), retain the ruling, alternatives, status, and supersession history. Separate the decision from consequences that no one has observed.
- For a contract or data model [sidecar](../../constitution-tooling/assets/schemas/meta.schema.json), check the `.meta.yaml` file, its `artifact_path` in the code, and any creator, flow, boundary, or companion references. Only evidence through the real interface can settle behavior.

Escalate any pinned contract change, including adding or removing a pin, even when the epic lists the file. Route raw artifact changes to the implementation owner. Return unresolved physical decisions to `specifying-technical-implementation` and logical changes to Stage 2.
