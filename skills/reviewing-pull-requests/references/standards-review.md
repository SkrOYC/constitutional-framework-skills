# Standards review

Assess conformance to project standards and the practical consequences of the change's structure. Apply the candidate, evidence, verification, and completion rules in `reviewing-pull-requests`. Limit the verdict to standards.

## Read the governing standards

Read repository instructions, owner decisions, configured checks, and applicable architecture boundaries. In a constitutional repository, include the relevant `.constitution/tech-spec/guidelines.md` rules. Inspect the complete candidate, referenced issues, PR decisions, and authorized exceptions through `gh` or the offline snapshot.

Check conventions against the interfaces, types, diagnostics, and behavior the system supports. Nearby code can establish compatibility constraints. A popular or repeated pattern alone cannot establish a binding convention. Cite the rule or demonstrate the engineering defect.

For documents, check the instructions, references, and downstream claims. Check stage ownership and canonical terms where applicable. Run code checks only to verify a relevant claim.

## Investigate structural signals

Always report duplicated logic as an engineering defect, even if both copies work, checks pass, and no rule requires consolidation. Name the shared behavior and owners. Explain whether the copies must stay aligned or can evolve independently. Separate observed divergence from potential maintenance costs. Assess the cost and value of consolidation separately.

Use the other code smells in this table to investigate concrete consequences. Reuse valid checks and honor authorized tradeoffs.

| Signal | Question to decide |
| :--- | :--- |
| Mysterious name | Does ambiguity conceal a contract, state, or caller mistake? |
| Feature envy | Does data access break ownership or invariants, or is this the right orchestration boundary? |
| Data clumps | Do the values form one invariant-bearing concept, or are they independent inputs? |
| Primitive obsession | Can an invalid domain value cross a real boundary that a type would protect? |
| Repeated switches | Can the cases drift, or does explicit branching preserve a useful local contract? |
| Shotgun surgery | Does one behavior require coordinated edits that are likely to be missed? |
| Divergent change | Do unrelated responsibilities interfere or create conflicting dependencies? |
| Speculative generality | Does unused flexibility add concrete complexity, risk, or unsupported behavior? |
| Message chains | Is the caller coupled to internal ownership that is likely to break its contract? |
| Middle man | Does delegation preserve a boundary or obscure behavior and errors? |
| Refused bequest | Does an implementation violate its substitutability or inherited contract? |

Before recommending extraction, polymorphism, a wrapper type, or composition, explain the failure or maintenance cost and assess the cost of changing the design.

## Check applicable standards

- **Layout and boundaries.** Are changed files in the required locations? Do dependencies preserve declared boundaries and allowed import directions?
- **Patterns and interfaces.** Do error handling, state ownership, data access, and exported signatures match binding conventions or a justified deviation?
- **Operability.** Do affected critical paths retain required diagnostic signals without leaking sensitive data? Do not demand unrelated logs or telemetry.
- **Tooling.** Do types, generated artifacts, configuration, and checks preserve the project's workflow and supported environment?
- **Comments and contracts.** Prefer names, types, structure, and invariants to reassuring comments. Respect TSDoc-style contracts and license headers.
- **Verification.** Prefer meaningful public-interface checks. Reuse valid lint and type results. Missing unit tests alone establish no violation. Don't impose a test count.
- **Scope.** Distinguish routine adaptations within the approved envelope from actual scope expansion or shared-contract changes that need owning authority.

For a broad delta, investigate coherent batches, then their interactions. Size alone does not establish a defect or require more reviewers. Record uncovered scope.

## Return findings

Use the shared severity rules. A material violation of a binding rule or boundary is `P1`. A smaller structural or maintenance defect is `P2`. Accepted style tradeoffs resolve preference concerns. Report proven defects with their practical consequences.

Include the completion fields from `reviewing-pull-requests`. Use this format for findings and omit empty subsections.

```md
## Standards Findings

### P0
path:line-range
Rule or guarantee, evidence, cause, and severe consequence.

### P1
path:line-range
Rule or guarantee, evidence, cause, and consequence.

### P2
path:line-range
Concrete structural defect, evidence, cause, and consequence.

### Investigate
path:line-range
Question and decisive evidence needed.

### General feedback
path:line-range
Non-blocking observation tied to the change.
```
