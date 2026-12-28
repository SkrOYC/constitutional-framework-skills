---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

# Engineering principles

Start with the behavior the change must preserve or deliver. Trace the relevant callers, data, failure paths, and contracts. Use the project's own sources and records. This guidance applies with or without a constitution.

## Resolve competing guidance

Within your authority and host permissions, apply the first applicable source in this order.

1. Explicit operator decisions and authorized exceptions.
2. Project decisions, standards, guidelines, and configured tools, including lint rules.
3. Applicable installed skills outside this framework and explicit engineering preferences.
4. These engineering principles.
5. Authoritative external guidance and ecosystem conventions.
6. Your judgment within the assignment.

Code establishes observable behavior and compatibility constraints. Repeated patterns alone don't establish an owner preference. Preserve assumptions as uncertain until evidence or an authorized decision resolves them. A worker must escalate an unplanned choice before acting, even when the evidence suggests a clear answer.

Research external technologies by default. Check versions, APIs, and breaking changes against authoritative sources. Reuse verifiable project or parent research when the versions, inputs, and constraints match. Refresh unsupported or outdated claims. Verify project behavior against project evidence.

## Prevent mistakes at the boundary

Choose the simplest design that meets the requirements and limits operational cost. Give each decision one owner. Evaluate proposed boundaries with two tests adapted from John Ousterhout's *A Philosophy of Software Design*.

- **Depth Standard.** A deep boundary hides substantial complexity behind a small public interface. Name the decisions callers no longer need to make.
- **Deletion Test.** Imagine moving the work into neighboring components. If callers inherit real complexity or responsibility, the boundary earns its place. If only forwarding code disappears, reconsider it.

Use narrow interfaces, explicit dependencies, and types that exclude invalid states. Validate external inputs at the boundary. Express intent through names, structure, and invariants. Keep comments for essential constraints, public contracts, and required notices.

For rules a tool can enforce, use a compiler, schema, linter, formatter, or dependency check. Identify the violation and name the supported alternative in the diagnostic. Check that a plausible mistake fails and a legitimate use succeeds.

## Preserve supported behavior

Identify which callers, stored formats, and deployment combinations the project supports. Check representative consumers against the actual contract. Preserve error behavior, ordering, and recovery where callers rely on them. Route incompatible changes to the decision owner before changing the contract.

Prevent additional violations first. Only migrate or remove earlier examples within authorized scope. Report duplicated logic even when both copies work. Identify the decision, its owners, whether the copies must stay aligned, and any observed divergence. Assess consolidation separately.

During design, name the guarantee, owner, and operations that can break it. Specify the protection and its check before scheduling work that depends on them. During implementation, use the approved path. During review or audit, trace bypasses and explain the earliest reliable prevention. Respect read-only assignments.

For worked examples, see [Boundary decisions](references/boundaries.md).
