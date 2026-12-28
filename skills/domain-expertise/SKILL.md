---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

# Select domain expertise

Start with the decision, the part of the product it affects, and the failure that matters. Honor the project's declared primary archetype and any declared secondary archetypes. Read the rationale for the classification. During discovery, use intended capabilities and user interactions to identify candidate domains. Route classification decisions to the authorized Stage 1 owner.

## Choose a reference

Read only the relevant sections. A task can involve another domain without changing the project's classification. For example, a public client library for a simulator can require compatibility checks without rendering checks.

- [Web/Cloud](references/web-cloud.md) for network requests, distributed processing, availability, and retries.
- [CLI/Tooling](references/cli-tooling.md) for interactive commands, automation, streams, and exit behavior.
- [Library/SDK](references/library-sdk.md) for public interfaces, caller compatibility, packaging, and adoption.
- [System/Native](references/system-native.md) for process boundaries, resources, performance, and lifecycle.
- [ML/Data](references/ml-data.md) for datasets, statistical quality, training, and inference.
- [Embedded/IoT](references/embedded-iot.md) for hardware behavior, power, deadlines, and device updates.
- [Mobile](references/mobile.md) for suspension, connectivity, permissions, and device-specific behavior.
- [Web3](references/web3.md) for chain state, submission, finality, and contract interfaces.
- [Game/Sim](references/game-sim.md) for simulation, interaction, content, and timing.
- [IaC/Platform](references/iac-platform.md) for provisioning, infrastructure state, isolation, and recovery.

## Apply the guidance

Use each recommendation as a starting point. Identify the fact that makes it relevant and what evidence can settle the claim. Skip assumptions the project doesn't support. Preserve explicit requirements, applicable standards, and the limits of your assignment.

In Product, describe outcomes and measures. In Architecture, describe logical boundaries and failure behavior. Leave stack choices and version-specific procedures to technical specification. In planning, use actual dependencies and acceptance criteria. During execution and review, follow the authorized decisions and escalate conflicts to their owner.

For `Other` or a gap in coverage, research the affected surface using authoritative sources. Return the supported claim, source, applicable version, date checked, and limits. Route reusable project findings to the owner of the relevant record. Send broadly useful improvements to the wave lead for the framework feedback process when applicable.
