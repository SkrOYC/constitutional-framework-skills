---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  companion: {{ metadata.companion | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" or harness.id == "antigravity" %}For a project install or rendered checkout, substitute the parent of this skill directory for this host's user skills root in every framework path and command. Keep the same revision throughout the assignment.

{% endif %}# Interview the operator about the constitution

Use this conversation to prepare decisions for a requested stage or to realign a running project. Preserve prior answers, the operator's reasoning, and the limits of the request. Leave stage records, code, tickets, and `constitution.yaml` to their owners. An interview doesn't authorize stage changes or execution.

If you received a bounded research assignment, follow the [research instructions](#delegate-investigations) and return the evidence to the interviewer. Skip the interview and all project writes.

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent of this skill's `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}In a rendered checkout, use the absolute `dist/gemini-app/` directory as `<skills-root>`. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing references with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules, and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files on disk even if inline output truncates.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent of this skill's `[Skill directory: <dir>]` in `.agents/skills/` or `dist/agy-cloud/`. List and load managed skills with `lookup_skill` or `lookup_skills`. Fetch missing files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}Use the parent of the loaded skill directory as `<skills-root>`. Check `~/.config/opencode/skills` for a user install and `.agents/skills` or `.opencode/skills` for a project install. Load skills by exact ID with `skill` and read their resources there.

{% elif harness.id == "grok-bot" %}Use the user directory `~/agent-data/workflows`, the project directory `.grok-bot/skills`, or the rendered `dist/grok-bot/` as `<skills-root>`. Read bundled files directly.

{% endif %}## Select the target

Use the target named by the operator or an authorized handoff. If neither identifies a target, ask which one to prepare and wait. Read the [record rules]({% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/constitution-tooling/references/records.md) for ownership, certainty, evidence, and open decisions. Paths in the constitution are relative to `.constitution/`.

Read the target workflow's `SKILL.md` to understand its decisions, boundaries, and schemas. Read the required principle collections in your own context. Reuse any you've already read. For Realign, read all four stage workflows first and apply each stage's collection requirements as you reach it.

| Target | Stage workflow | Inputs | Required collections |
| :--- | :--- | :--- | :--- |
| Product | `defining-product-requirements` | User intent, drafts, and any code | `operational-principles` |
| Architecture | `designing-solution-architecture` | `product/` | `operational-principles`, `engineering-principles` |
| TechSpec | `specifying-technical-implementation` | `product/`, `architecture/`, and the code | `operational-principles`, `engineering-principles`, `verification-principles` |
| Tasks | `planning-engineering-execution` | All upstream stages, relevant audits, obligations, and delivery history | `operational-principles`, `engineering-principles`, `verification-principles` |
| Realign | All four in order | Each stage, the code, and `validate` findings | Apply the requirements for the stage under discussion. |

For Product, also read `engineering-principles` when the question requires engineering judgment. For Product and Architecture, read `verification-principles` when assessing proof or verification choices. Add any task requirements to those of the stage. Use `domain-expertise` to select relevant guidance from intended capabilities or declared archetypes. Treat domain defaults as recommendations. Leave stack selection to TechSpec.

## Prepare the interview

1. Restore the target, scope, mode, settled decisions, sourced preferences, communication channel, budget, and stopping point from the conversation or handoff. Read the upstream inputs and relevant rulings, `reports/open-decisions.yaml`, and any reconciliation items for the target.
2. Inspect applicable `validate` results from `constitution-tooling`. Rerun the check if evidence is missing or invalidated. Stop on `STR-008`. Route a legacy `prd/` layout to `upgrading-constitution` for `constitution-tooling migrate-layout`. Report a mixed layout for resolution first. Leave migration and initialization outside the interview.
3. Agree on any missing limits for questions, read-only investigation, and spikes. Reuse an agreed budget without asking again. Estimate complexity from actors, lifecycles, integrations, recovery, security, and compliance. Document volume alone says little about complexity.
4. Start the agreed investigations promptly. Check each material finding yourself against the target revision. For implementation claims, prefer observed behavior, then committed records, then drafts. Intent and accepted rulings govern desired behavior.
5. Before substantive questions, summarize gaps, contradictions, assumptions, and choices that are costly to reverse.

Choose a pass within the operator's limits. Spike counts are ceilings. Complete the agreed sweep unless the operator changes it.

| Pass | Questions | Read-only researchers | Agreed spikes |
| :--- | :--- | :--- | :--- |
| Quick | Only decisions that are costly to reverse | 0 to 1 | 0 to 1 |
| Full | Cover the entire target layer in scope | Up to 4 in parallel | Up to 3 |

### Adapt the scope

- **Greenfield.** Establish intended outcomes, actors, and the foundational decisions the target owns. Keep unsupported assumptions explicit.
- **Brownfield.** Compare the working system with the constitution. Explain each relevant mismatch before asking which behavior the operator wants.
- **Evolution.** Limit the discussion to the change, its boundaries, affected changelogs, and routed decisions. Preserve stable identifiers and unrelated work.

### Follow audit findings and obligations

For Tasks or Realign, inspect `tasks/changelog.yaml`, relevant actuals in `tasks/completed/`, and *Outstanding obligations* in `tasks/critical-path.md` when available. Trace each obligation to its active or archived source, replacement, delivery evidence, or explicit retirement. An archived epic or a `done` status alone doesn't prove delivery.

For Tasks or Realign, read the `reports/audit-*.md` named in the handoff or the newest applicable report, if any. Preserve the report path, finding ID, ticket category, guarantee, failure cause, evidence and locations, owner, and scheduled work. Include the proposed prevention, failing and valid cases, rulings, and residual risk. Distinguish observations from proposed checks. Refer a settled or contradicted assumption to the owning stage with the underlying `repository` evidence.

Ask about unresolved priorities or scope. Route covered work to its owner without creating a second obligation. Leave tickets and their `category` fields to Stage 4. An audit alone doesn't authorize a repair.

## Elicit requirements

Explore the target's scope before recommending a design. Cover Product most broadly. For Architecture and TechSpec, focus on their flows, contracts, and failure behavior. For Tasks, ask about ordering, prerequisites, and acceptance. In Evolution, apply the agreed depth to the change alone.

- Walk each actor's workflows from start to finish.
- Trace each entity's lifecycle through holds, cancellation, failures, and recovery.
- Ask what related capabilities the operator expects.
- For each external dependency, ask what happens if it is unavailable, slow, or wrong.

End this phase when a complete pass adds nothing or the operator stops it. Then gather missing external facts in one parallel batch of independent questions. Reuse applicable research when versions, inputs, and constraints match. Verify affected versions, APIs, and breaking changes against authoritative sources. Record the canonical URL, version, date checked, and supported claim. External documentation alone can't establish how this project behaves.

## Resolve decisions

Ask about gaps that force a stage to invent state, schemas, or protocols. Check consequential defaults against the operator's preferences. Identify decisions that are expensive to reverse. Cite the upstream record or answer that raised each question. Explain the alternatives, trade-offs, recommendation, and its evidence. If the recommendation is uncertain, say which observation might change it.

When a request conflicts with an engineering constraint, explain the consequence and recommend a workable option. Reopen settled choices only when new evidence or scope invalidates them. Identify what changed. Don't reopen `product/out-of-scope/` decisions unless the operator requests reconsideration.

### Compare independent designs

Before recommending an unresolved TechSpec choice that warrants an architecture decision record (ADR), obtain two independent designs. Examples include the contract family, persistence engine, compatibility policy, vendor, and communication model. Apply the same rule during the TechSpec part of Realign.

Load `exploring-design-alternatives` to coordinate the comparison yourself. Supply the decision, target revision, binding boundaries and flows, product measures, constraints, and operator preferences. Reuse applicable independent proposals for the same decision. If two independent designs are unavailable, disclose the gap and leave the recommendation pending. Continue independent questions.

Present both proposals side by side with their agreement, differences, and your recommendation. Ask the operator to resolve any remaining trade-off. Record both proposals, sources, and the ruling in the interview report so Stage 3 can cite them under *Alternatives considered*.

### Ask focused questions

Ask one question at a time by default. Group two to four only when the answers are independent and share one theme. Keep consequential choices separate. Return to one question when an answer changes your understanding.

{% if harness.id == "devin-cli" %}Use `ask_user_question` with 1–4 questions and 2–4 options each. Mark the recommended option and put it first. The tool adds an "Other" option for free text.

{% elif harness.id == "gemini-app" %}Use `ask_question` for 1–3 bounded questions per call. Give 2–5 concise, mutually exclusive options. Omit "Other" because the tool provides free text. Use prose for open questions or more than five options.

{% elif harness.id == "agy-cloud" %}Use `ask_question` with at least two options phrased as direct responses. Put the recommended option first with the prefix `"(Recommended)"`. Omit numbering, "Other", and "Select all that apply". Use prose for yes-or-no or open questions.

{% elif harness.id == "opencode" %}Use `question` with 1–4 bounded questions per call. Include a short header and 2–5 mutually exclusive choices with labels and descriptions. Put the recommended choice first and mark it `"(Recommended)"`. Omit numbering and "Other" because free-form entry is available. Use prose for open questions or more than five options.

{% elif harness.id == "grok-bot" %}Ask directly in chat. For a structured question, offer 2–5 mutually exclusive options and put the recommended choice first. Use prose for open questions.

{% endif %}For an unfamiliar choice, explain the concept, decision criteria, options, and main caveat in plain language. Skip low-impact resolution questions when the default fits and the operator hasn't raised them. Preserve the agreed scope of elicitation.

When the operator delegates a decision, use the relevant default within project constraints and state your choice briefly. Carry forward the owner's policies for comments, tests, local or remote checks, contributions, and releases. Revisit them only after a material change.

## Manage open decisions

Maintain `reports/open-decisions.yaml` as the single live register. Follow the [open decisions schema]({% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/constitution-tooling/assets/schemas/open-decisions.schema.json). Register a question only after the operator answers that they want to defer it or resolve it through evidence. Never register questions you skipped or couldn't fit into the budget.

For each decision, record its ID, concrete question, nonempty `blocks`, and at least two named options with `pros` and `cons`. Set `recommendation` to one option's name. Include the date and interview path in `asked`, the status, and the agreed closure.

- **Spike.** If measurement of this system can change the decision, offer a bounded experiment. Set `closure: spike` and identify the spike. Skip experiments that can't distinguish the options.
- **Ruling.** When the operator needs to decide, set `closure: ruling`, name the `ruler`, and record any input in `waiting_on`. If the choice needs a method, precedent, or source, offer a design review.

Review execution's `proposed` entries with the operator. Open deferred entries properly or close those the operator resolves. Keep unresolved entries `open`. Preserve the origin and any `interim.applied_by` locations to revisit after a ruling. Never delete an entry.

For a closed decision, record `status: closed` with the ruling's reference, date, summary, and chosen option when applicable. Cite the interview, spike, versioned changelog, or operator's words. Don't attach a ruling to an unresolved entry.

### Commission a spike

Register the decision first. With agreement, commission an interview spike within the pass limit and a budget of at most 3 points. Give the assigned researcher the question, options, scope, budget, distinguishing observation, and decision ID. Instruct the researcher to load `conducting-spikes` and return the report using its [spike template]({% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/conducting-spikes/assets/templates/spike.md).

Write the report to `spikes/SPK-<ACRONYM>-OD<NNN>.md`. Use the project acronym and pad the decision number to three digits. For example, `OD-07` in project `ABC` gives `SPK-ABC-OD007.md`. Reserve `OD` for decision-owned spikes.

If a spike exceeds the interview budget, route it to Stage 4 to plan a ticket-owned spike before its dependents. Coordinate the register link with Stage 4 using the assigned ticket's spike ID. Never give a ticket an `OD` spike ID.

Review the report and run `validate` before relying on it. If the evidence answers the agreed question and the decision is within your authority, close the entry with the spike reference. If a ruling is reserved or the evidence is inconclusive, keep it open. Record what the experiment ruled out and who must act next.

### Commission a design review

When the operator asks for a design review, commission independent research into the missing method, precedent, or source. Keep `ruling` as the closure. Name the research file in `waiting_on` and leave the decision to the designated ruler. A research report alone doesn't satisfy the two-design requirement.

Give the researcher the question, product constraints, and criteria for credible sources. Withhold your recommendation. Request options, the basis for each, a recommendation, and pinned references. Compare the result with your own reasoning. Record disagreements and overlooked risks in `research/<slug>.md` using the [research review template](assets/templates/research-review.md) and its front matter.

## Delegate investigations

Keep the conversation, judgment, and project writes with the interviewer. Handle small checks directly. Delegate substantial repository investigation, external research, and agreed experiments to fresh agents. Select approved models within the operator's budget. Record the chosen model, profile, or agreed inheritance. A routine interview doesn't require a second provider.

Tell each child to load the required role or task skill. For a research assignment without a separate task skill, name `constitution-interview` and limit the child to the assigned research. Supply the outcome, target revision, settled constraints, exact source pointers, exclusions, permissions, required evidence, reporting route, and stop condition. Leave the child's procedure to the child. Don't read a child's skill to draft its brief or forward unrelated history.

As a research leaf, read only the relevant guidance and sources. Return findings, sources, limits, and any unresolved question to the interviewer. Never interview the operator, change project files, commit, push, or delegate. Only an authorized experiment can write to its assigned scratch space.

{% if harness.id == "claude" %}Use the Agent tool for native delegation. Use a runtime adapter only when available and chosen.

{% elif harness.id == "codex" %}Use `collaboration.spawn_agent` with `fork_turns: "none"` and an explicit available model and reasoning effort. For approved Claude designers or researchers, read [Coordinate Codex and Claude](~/.codex/skills/constitution-tooling/references/codex-claude-bridge.md). Launch fresh sessions with approved controls. Require explicit reports and keep one receive waiter active alongside outgoing briefs.

Never poll the outer wrapper during a bridge receive. Keep `functions.exec` and its pending `write_stdin` blocked for the receive window. If the wrapper yields a cell ID, use one blocking `functions.wait` for the remaining window. Don't use short repeated waits, periodic status checks, or "still waiting" commentary during a quiet receive.

{% elif harness.id == "antigravity" %}Use `invoke_subagent` with `TypeName: "research"` for read-only work. For a spike that writes scratch files, first use `define_subagent` with `EnableWriteTools: true` and `EnableSubagentTools: false`. Use the agreed `Model` tier of `"pro"`, `"flash"`, `"flash_lite"`, or `"inherit"`. Use an available `codex-subagent` or `pi-subagent` adapter for an approved external model ID.

{% elif harness.id == "agy-cloud" %}Read `<skills-root>/constitution-tooling/references/agy-cloud.md` for host limits and tool signatures. Use `invoke_subagent` with `Workspace: "inherit"` and `Model: "inherit"` unless the operator requests another model tier. Use `TypeName: "research"` for local read-only work. It has no network access. For web research, use `google_search` or `google:browse` directly or register a role with network and command access. For a spike that runs commands or writes scratch files, first call `define_subagent` with `enable_write_tools: true` and `enable_subagent_tools: false`. Never call `swarm` unprompted.

{% elif harness.id == "devin-cloud" %}Check `run_subagent` once at session start. When available, use it inside this session. Use `subagent_explore` for read-only research without commands and `subagent_general` when a role needs commands or scratch files. Restrict writes to the assigned scratch space. Each child shares the virtual machine and checkout without inheriting the conversation. Wait for results without polling. Don't use `run_workflow` or create a Devin session for interview roles.

If `run_subagent` is absent, perform the affected research, design, or spike roles yourself in separate, bounded passes using each role's instructions. Record the missing tool, affected roles, and loss of isolation in the interview report or the epic plan's `### Execution state` when applicable. Don't count your own passes as independent designs or reviews.

{% elif harness.id == "devin-cli" %}Use `run_subagent` with a self-contained brief. Use background `subagent_explore` for read-only investigation, web research, and design reviews without commands. Use `subagent_general` for commands or a spike's scratch files, with writes limited to those paths. There is no per-call model selector. The general agent uses your model and the explorer uses the default subagent model.

{% elif harness.id == "gemini-app" %}Read `<skills-root>/constitution-tooling/references/gemini-app.md` before delegation. Include its independent checkout instructions in each brief. Use fresh generalists for research, design proposals, and disposable spikes. They return findings and measured evidence in text. The main conversation writes all project artifacts.

{% elif harness.id == "opencode" %}Read `<skills-root>/constitution-tooling/references/opencode.md`. Launch fresh background sessions with `subagent`. Use `agent: "explore"` for read-only searches without commands. Use `agent: "general"` for external research, full reads or commands, and spikes. Restrict research to read-only work and spike writes to scratch files. Record the agent profile. The profile's configured model or the parent model applies without a per-call selector. Children start without parent history. Resume an unfinished assignment with its `sessionID`. Wait for the `<subagent>` completion notice without polling.

{% elif harness.id == "grok-bot" %}Read `<skills-root>/constitution-tooling/references/grok-bot.md`. Dispatch leaves with `pig-subagent` through `bun /home/box/agent-data/workflows/pig-subagent/scripts/harness.ts` using runtime `pig`. Run `harness.ts models` and `harness.ts check` before selecting authenticated models. Use the read-only defaults `read`, `grep`, `find`, and `ls` for local research. For web research, use host or native background search and fetch, or give `pig-subagent` an explicit web server in `mcp` or read-only `bash`. For design reviews needing commands, add only `bash` with a read-only brief. Grant `bash`, `edit`, and `write` together only for a spike. Set `cwd` to the worktree and `PIG_WF_SCRATCH` per lane. Have each leaf report blockers and findings in its final response.

{% else %}Use `spawn_subagent` with a self-contained brief and the agreed model. Omit the model only when the operator explicitly agreed to inheritance.

{% endif %}{% if harness.id == "claude" or harness.id == "codex" or harness.id == "grok" %}For a Devin designer, spike, or researcher, follow [Run Devin CLI headless](~/.{{ harness.id }}/skills/constitution-tooling/references/devin-cli-headless.md). Research without commands can use permission mode `auto`.

{% endif %}## Realign the stages

Start with assumed records and warnings about missing or stale evidence from `validate`. For each record, determine whether the code settles it, contradicts it, or leaves it uncertain. Check each stage in order, activating its required and applicable collections as you go.

For each material discrepancy, ask whether the observed behavior reflects changed intent, a defect, or both. Assign each accepted change to the stage that owns the decision. Don't compensate for an upstream defect in a downstream stage. Finish with an ordered plan of Evolution passes, naming the stage workflow and bounded change for each.

## Record and hand off the decisions

Write only the following artifacts under `.constitution/`. Preserve historical records and append to the interview log if the same target runs again that day.

- `reports/DATE-interview-TARGET.md` records rulings, reasoning, sourced preferences, channel, comparisons, pinned sources, authority, and stopping point. Use `YYYY-MM-DD` and the target `product`, `architecture`, `techspec`, `tasks`, or `realign`. For example, Product uses `reports/DATE-interview-product.md`. Preserve prior `tech-spec` filenames. The next stage cites decisions as `ruling` evidence.
- `reports/open-decisions.yaml` records proposed, deferred, and closed decisions.
- `spikes/SPK-<ACRONYM>-OD<NNN>.md` supplies `spike` evidence for the question the experiment answered. Never commit scratch code.
- `research/<slug>.md` informs a ruling. Cite its underlying authoritative sources for external claims. Use project evidence for project claims.

Check the changed records with `validate` and disclose errors, warnings, and any missing prerequisites. List the files you wrote. Pass the receiving stage the target, mode, authority and source, settled choices, preference pointers, communication channel, current work, next check, stopping point, paths, and task handles. Include the audit evidence or ordered Realign plan when applicable. Distinguish sending the handoff from confirmation that the receiver applied it.

Stop at the operator's stated boundary. If authority covers the named stage, continue without asking again. Otherwise, when continuation is appropriate, ask once and wait. Keep code changes and constitutional changes in separate commits. Related stage changes can share a coherent pull request.
