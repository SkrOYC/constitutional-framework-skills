# Correct a product record

Stage 1 records the product's intended outcomes. Check the ruling against the affected actors, jobs, capabilities, constraints, and exclusions. Keep implementation choices out of product requirements.

- For [jobs](../../constitution-tooling/assets/schemas/jobs.schema.json) and [capabilities](../../constitution-tooling/assets/schemas/capabilities.schema.json), preserve the actor, outcome, priority, and job links unless the approved correction fixes an inaccurate record. Check dependent flows and tickets. Delivery status belongs to Tasks.
- For [constraints](../../constitution-tooling/assets/schemas/constraints.schema.json), keep the scale, meter, goal, and failure threshold consistent. Only measurement evidence settles a meter. Preserve any stated risk for a deferred class.
- For the [glossary](../../constitution-tooling/assets/schemas/glossary.schema.json), check canonical domain terms and affected surfaces. Avoid banning common language or generic technical terms.
- For `vision.md`, `actors.md`, `domain-model.md`, or [out-of-scope decisions](../../constitution-tooling/assets/schemas/out-of-scope.schema.json), preserve intent and the ruling history. Route any request to revive an excluded concept to `defining-product-requirements`.

In [`constitution.yaml`](../../constitution-tooling/assets/schemas/constitution.schema.json), a Product grant covers only `field: archetype`. Check the primary and secondary classifications and the rationale against actual product surfaces. Leave `surfaces`, `concurrency`, and all other fields unchanged.
