---
name: {{ skill_name | yaml_str }}
description: {{ skill_description | yaml_str }}
metadata:
  family: {{ metadata.family | yaml_str }}
  stage: {{ metadata.stage | yaml_str }}
  artifact: {{ metadata.artifact | yaml_str }}
  upstream: {{ metadata.upstream | yaml_str }}
  version: {{ metadata.version | yaml_str }}
---

{% if harness.id == "devin-cloud" or harness.id == "devin-cli" %}`<skills-root>` is the parent directory of this invoked skill’s `Base directory: <dir>`.

{% elif harness.id == "gemini-app" %}In a rendered checkout, use the absolute `dist/gemini-app/` directory as `<skills-root>` and read local files directly. For managed skills, use `skills/user/` in the assigned workspace. List resources with `lookup_skills` and fetch missing references with `get_skill_resources(name="user:<skill>", filenames=[...])`. For Bun, request the listed `constitution-tooling` CLI, `scripts/lib/*.ts` modules and `assets/schemas/*.schema.json` files by exact name in one batch. Reuse the files written to disk even if inline output truncates.

{% elif harness.id == "agy-cloud" %}`<skills-root>` is the parent directory of this skill’s `[Skill directory: <dir>]` path (`.agents/skills/` for project installs, or `dist/agy-cloud/` in a rendered checkout). List and load managed skills with `lookup_skill` / `lookup_skills`, and fetch missing bundled files with `get_skill_resources(name="<skill>", filenames=[...])`.

{% elif harness.id == "opencode" %}`<skills-root>` is the parent directory of this skill’s installed directory: `~/.config/opencode/skills` for a user install or `.opencode/skills` for a project install. Read bundled references and assets directly from there; load skills by their exact ID with the `skill` tool.

{% elif harness.id == "grok-bot" %}`<skills-root>` is the directory containing the rendered `grok-bot` skills (the parent directory of this skill’s directory, `.grok-bot/skills` for a project install, or `dist/grok-bot/` in a rendered checkout). Read bundled references, schemas, and scripts directly from there.

{% endif %}# Planning engineering execution

Stage 4 of the four-stage documentation pipeline. Read `references/framework-overview.md` before doing stage work. Decompose the contracts, schemas, and guidelines under `tech-spec/` into an epic graph under `tasks/epics/`, where every ticket carries an effort estimate, its place inside its epic, mode-tagged acceptance evidence (Gherkin is one mode among several), the flows it implements, and a certainty tag.

Schemas live in `{% if harness.id == "devin-cloud" or harness.id == "devin-cli" or harness.id == "gemini-app" or harness.id == "agy-cloud" or harness.id == "opencode" or harness.id == "grok-bot" %}<skills-root>{% else %}~/.{% if harness.id == "antigravity" %}gemini/antigravity-cli{% else %}{{ harness.id }}{% endif %}/skills{% endif %}/constitution-tooling/assets/schemas/`; `epic.schema.json` is the output contract. Run `render` after writing epics and `validate` before declaring the pass complete.

## Inputs

1. **Upstream directories.** All of `product/`, `architecture/`, and `tech-spec/`; archetype, schemas, contracts, sidecars, and guidelines are binding.
2. **Codebase reality.** In Brownfield or Evolution mode, inspect the repository and match the conventions in use.
3. **Conversation history.** Planning decisions, epic boundaries, and sequencing already settled in the session.
4. **Open decisions.** Read `reports/open-decisions.yaml`. A ticket that depends on an open entry isn't implementation-ready: plan the entry's spike ahead of it, or mark the ticket `open` with the decision to wait for the ruling. An entry the interview already closed with its own spike needs neither: treat it as settled and cite the spike.
5. **Certainty upstream.** The assumed records in `tech-spec/` sidecars, `architecture/boundaries.yaml`, and `product/capabilities.yaml` decide sequencing and estimates, below.
6. **Actuals.** The `actuals` blocks of epics under `tasks/completed/`, and the `INFO-CAL` and `INFO-EST` lines from `validate`. `INFO-CAL` is the actual-to-estimate ratio over epics with independently planned estimates; epics marked `estimate_source: migrated` or `backfilled` carry no forecast and don't count, and neither do epics whose actuals record no attributed commits (all zero), which a second `INFO-CAL` line names as missing Git attribution. State the project's observed diff lines per point and review rounds per point before estimating.
7. **Audit findings.** When planning from an audit, read the newest `reports/audit-*.md`; each ticket planned from a finding carries the finding's category and cites its evidence.
8. **Deferred obligations.** The generated `Outstanding obligations` view in `tasks/critical-path.md` and its source records in active and archived epics; check the newest `tasks/changelog.yaml` and the owners' rulings before carrying work forward.

## Layer boundaries

Stage 4 doesn't write schemas, define contracts, choose patterns, or redefine requirements.

### Quote the stack, don't choose it

Verification commands a ticket quotes and live-verification recipes come from `tech-spec/guidelines.md` front matter; the validator errors on an undeclared command or recipe. Epic `scope.paths` declares coarse ownership areas (top-level packages, apps, directories) at the granularity concurrency needs, not an exhaustive file inventory, and ticket `scope.in` is optional and advisory. Scoped checks a worker selects for the changed paths and their dependents are milestone work, not ticket quotes. Follow the sourced owner policy in its body for comments, local verification, remote tests, contribution CI, release execution, and required project gates. Contract and data-model artifacts live in the code at their sidecar's `artifact_path`; putting that path in the creating ticket's optional `scope.in` links a planned artifact to its creating ticket without Stage 4 editing the sidecar. Route a missing required command, recipe, layout, or sidecar to Stage 3 through the authorized stage pass, holding only the work that depends on the repair.

### Allowed decisions

- Epic boundaries, dependencies, coarse ownership areas (`scope.paths` at top-level package, app, or directory granularity—not an exhaustive file inventory), and patchable tech-spec files: sidecars, ADRs, `guidelines.md`, and `stack.yaml` only, never a raw artifact
- Ticket granularity: one ticket is one reviewable outcome, forecast on the supported effort scale; split a larger forecast along meaningful outcomes
- Effort on the Fibonacci scale `1, 2, 3, 5, 8`, measuring relative effort and uncertainty, never time
- Where a `Spike` ticket must precede implementation
- Mode-tagged acceptance evidence
- The split between active scope and deferred scope
- The concurrency mechanics in `constitution.yaml`, below

### Forbidden decisions

- Selecting or changing the technical stack
- Redefining endpoints, payloads, schemas, or contracts; a missing contract triggers a Stage 3 pass
- Scheduling work that reintroduces an `out-of-scope/` decision without a Stage 1 Evolution pass
- Writing `critical-path.md` by hand; `render` generates it

## The epic graph

Epics are the dependency nodes. Tickets depend only on tickets in the same epic, and the validator rejects anything else, so a cross-epic need is an epic dependency. Waves are not written: `render` derives them as the epic graph's layers, split wherever two epics in a layer overlap in owned areas (`scope.paths`) or patchable files. Declare `scope.paths` at the coarse granularity concurrency needs (top-level packages, apps, directories); it is not expected to be an exhaustive file inventory.

### Assign epic ids in sequence

Epic ids follow one strict sequence: `A`–`Z`, then `AA`–`AZ`, `BA`–`BZ`, and so on through `ZZ`; `OD` is reserved. Before writing epic files, run `constitution-tooling`'s `next-epic-id --root <repo> --count N` command to get the ids for the N new epics in sequence order. An id is used when any active epic in `tasks/epics/` or completed epic in `tasks/completed/` uses it, or the default branch does, and a gap in the sequence counts as free, so each new epic takes the first unused id. Never choose a mnemonic id and never rename an existing id, because commits, rulings, evidence, and obligation records reference it. `validate` reports TSK-024 when a newly added epic — one whose id does not appear in any epic file at the default branch's merge base with `HEAD`, so moving an epic between `tasks/epics/` and `tasks/completed/` or changing only its slug is not new — is out of sequence — with k new epics, the first k free ids counted from the non-new working-tree ids, that baseline, and the default branch ref tip are expected, and every new epic outside them is reported — including when a new epic reuses an id the default branch already uses, when two active or completed epics share an id, or when an id from that baseline no longer exists in the working tree because an existing epic was renamed or removed; existing out-of-sequence ids are grandfathered. When the merge base is unavailable (outside a git repository, or in a shallow or grafted clone whose `HEAD` shares no visible ancestor with the default branch), only the duplicate-id check runs, while `next-epic-id` still counts the working tree and any default branch ref tip it resolves. Because checking is by id, replacing an epic's content under the same id is not detected.

### Cut vertical slices

Every product epic delivers one or more capabilities end to end, through every boundary its flows cross, with meaningful behavior verification; the boundary list makes the slice fit the archetype. Don't create horizontal layer epics such as "all repositories", "all drivers", or "all routes".

### Plan for execution

Identify prerequisites, public contracts, implementation seams, and operational readiness before scheduling dependent implementation. When an uncertain prerequisite could change the plan, use the cheapest executable pilot or probe early; it holds only dependent work.

Every ticket is a coherent outcome with focused verification that prefers real public-interface behavior and meaningful coverage; isolated unit tests are rare high-value exceptions. Don't introduce test-per-ticket quotas, blanket test-driven development, coverage targets, or reassuring comments.

Ticket acceptance states the behavior that must be true and the public interface that proves it. During milestones the worker selects scoped checks for the changed paths and their dependents, and a milestone never reruns a whole project's suite; the full suites run once per epic at the final freeze before the pull request, recorded with the epic's closeout, not per ticket.

Group routine formatting, types, and focused checks with the owning worker assignment, and record exclusions so incidental cleanup cannot widen an epic. The execution plan names check ownership and final gates and reuses results while their inputs, environment, and coverage remain valid. Independent milestone review and PR integration review remain distinct obligations.

Use the smallest lead structure that fits: one epic can run directly under its epic lead, including the required merge and reconciliation duties.

### Size and split

Use 10,000 to 15,000 authored diff lines as an epic review guide. Before execution, aggregate the proposed work, apply `diff_exclusions` consistently, and account for worker context and actual resource constraints; generated output and retained logs don't justify artificial source milestones. Disclose calibration measured with different exclusions.

Split when scope-disjoint parts improve review or feasible concurrency, or shorten the longest chain, and check `render` after changing the graph; path-disjoint work still competes for slots, memory, devices, services, and budget. A numerical overrun alone doesn't justify late reslicing, another approval, or extra closeouts; preserve coherent outcomes and independent review.

### Establish missing prerequisites first

Plan missing repository tooling before work that needs it: workspace, package manager, lint and format, verification drivers, reproducible environment, and the scaffold checks Stage 3 identified. A tooling epic contains no product behavior. CI/CD work adds no remote tests or release gates beyond what the recorded development model and owner policy require.

When product epics share missing substrate, establish it in a serial foundation with one thin path through the primary interface, reusing substrate and evidence that already exist. Every missing `pinned` contract lands at its `artifact_path` with decisive interface verification before concurrent consumers. The foundation fits the archetype:

| Primary archetype | Foundation epic typically contains |
| :--- | :--- |
| Web/Cloud | The physical schema and migrations, identity context, generated clients, the shared UI kit, a security boundary probe |
| CLI/Tooling | The command tree skeleton, argument parsing, output conventions, one working command |
| Library/SDK | The public API skeleton, build and publish pipeline, one exported function with its contract test |
| System/Native | Process and IPC scaffolding, platform entry points, one round trip; or a pure core when everything else depends on it |
| ML/Data | Data loading and validation, the experiment harness, one end-to-end run on a small split |
| Embedded/IoT | Board bring-up, the hardware abstraction layer, one signal path |
| Mobile | App shell, navigation, persistence and sync scaffolding, one screen wired end to end |
| Web3 | Base contracts, deployment scripts, the test chain harness, one value-moving transaction under invariant test |
| Game/Sim | The engine loop, scene scaffolding, asset pipeline entry, one observable tick |
| IaC/Platform | Control plane skeleton, tenancy and policy scaffolding, state backend, one resource applied with a probe |

### Priority order

Record and apply the user's ordering rules from the interview. When the user gives none: work that runs without a paid service first; core deterministic capability before optional or nondeterministic capability; what lets the primary actor do their main job before what serves secondary actors or the product's own operation.

### Sequence and estimate against certainty

A ticket is `settled` when every contract, schema, and boundary it touches is settled, and `assumed` otherwise. Put the cheapest decisive exercise of a risky assumed contract before its consumers. Adjust estimates for the uncertainty and observed actuals rather than inflating every assumed ticket mechanically.

### Spike instead of silent choice

When an unanswered choice could change implementation, use the cheapest decisive evidence; a question existing evidence answers gets no spike. Plan a bounded `Spike` ticket before its dependents when execution is needed or an open decision specifies spike closure. Its `spike` field names `SPK-<ACRONYM>-<EPIC><NNN>`, and `closes_decision` names a register entry it closes. The validator rejects a ticket with an `OD` spike id or an active epic with id `OD`.

A spike may recommend a contract change; the owning stage makes that repair through the authorized route, and neither Stage 4 nor the implementing worker rewrites the contract. The template is `assets/templates/spike.md`, the budget is the ticket's effort in points, and investigation stops when the decision has enough evidence. A spike that quotes product text carrying a duration declares the quoted literal and its upstream `source` in the optional `product_durations` front matter list, using the same structural exception as a ticket's `acceptance.product_durations` (TSK-010).

## Output files

If `tasks/` doesn't exist, run `init --stage tasks` for empty stubs or create the files in this pass; `render` refuses to write while `tasks/` is absent.

### `tasks/epics/EPIC-<ID>-<slug>.yaml`, schema `epic.schema.json`

Header: id from `next-epic-id` in sequence, never a mnemonic, and existing ids are never renamed; name, kind (`tooling`, `foundation`, `product`, or `out_of_band` with its source), the capabilities it delivers, `depends_on`, `scope` with coarse ownership areas (`paths` — top-level packages, apps, or directories for concurrency disjointness, not expected to be an exhaustive file inventory) and `tech_spec_patchable`, `estimated_diff_lines`, optional priority. Then tickets:

- **id** as `<ACRONYM>-<EPIC><NNN>`, matching `constitution.yaml`
- **type**, **effort**, **depends_on** within the epic
- **scope** (optional): advisory `in` path hints for the worker (not a contract and not expected to be exhaustive; include a planned sidecar's `artifact_path` when the sidecar has no `owner`, or a missing `prerequisite_paths` / recipe `implementation_paths` entry this ticket supplies) and optional `out` exclusions
- **verification** quoting a guidelines command and the expected success signal; it names the project command whose success signal confirms the ticket's claim, not a per-milestone whole-suite run
- **stop_conditions** with concrete conditions outside the approved envelope, the affected work to hold, and its repair or escalation route
- **description** at the behavioral level, no code
- **acceptance** with one primary mode, an evidence body stating the behavior that must be true and the public interface that proves it, supplementary modes when they add proof, the constraint meters a benchmark or stat_threshold cites, and `recipe` naming the live-verification recipe when `live_probe` is among the modes; acceptance evidence does not quote a test command as the requirement, and a command appears only when the command itself is the claim
- **flows** the ticket implements, so flows have consumers
- **certainty** and **status** `planned`
- **category** only when planned from an audit finding
- **replaces**, optionally, with the exact source references of deferred obligations this ticket takes over

The epic file is also execution bookkeeping, where the lead writes statuses, deviations, discovered decisions, and the closeout; leave those fields absent.

#### Acceptance modes

| Mode | Evidence body |
| :--- | :--- |
| `gherkin` | Given / When / Then scenarios for discrete, deterministic behavior |
| `benchmark` | Metric, threshold citing a product meter, and command |
| `stat_threshold` | Metric, dataset or split, threshold, and command |
| `invariant` | Invariant statement, checker or proof or fuzz command, corpus notes |
| `hitl_sil` | Hardware or software-in-the-loop procedure and pass/fail log criteria |
| `visual_regression` | A baseline produced independently of the run under test, never by it: a pre-change capture for regions the ticket must not change, a reviewed reference for regions it changes on purpose; plus diff threshold and command |
| `contract_test` | Exact assertions against the public surface or schema artifact |
| `runbook_probe` | Apply, plan, probe commands and the expected end state |
| `live_probe` | The recipe named in `recipe`, the scenario it drives from the recipe's seed state, and the evidence that proves it: the screen state, log line, response, or file the user or client would see |

Name the behavior that must be true and the public interface that proves it: an API operation through its router, a screen, a migration, or a contract artifact. A command appears in acceptance evidence only when the command itself is the claim: a generator in check mode, a configuration check, a live-verification recipe, a workflow dispatch, or the mode's own measurement, checker, or probe command. Acceptance modes specify proof, not a requirement to add a test; match evidence to the claim and risk. Existing interface coverage can satisfy several tickets, and source-based proof can establish a structural invariant when the mode permits it. Disclose unavailable execution and any remaining acceptance gap.

Add `live_probe` only for a gap existing verification cannot establish faithfully: a served or built artifact, device, runtime, external system, or interactive UI state. Coverage that drives the real router, CLI invocation, or library public surface needs no duplicate probe. Tickets of one epic on the same surface can share one scenario and one manifest whose `covers` lists them; plan the smallest observations that prove the scenario, which must reach its named state from the recipe's seed state on a fresh stack. The manifest uses `mode: live_probe` even when that mode is supplementary; measurement modes retain their comparison artifacts.

Prefer benchmark, visual_regression, stat_threshold, or invariant over Gherkin for continuous properties. Defaults by archetype: Web/Cloud and Mobile gherkin with contract_test on public contracts; CLI/Tooling gherkin or contract_test with benchmark for performance constraints; Library/SDK contract_test; System/Native gherkin for discrete behavior and benchmark or visual_regression for loops and frames; ML/Data stat_threshold; Embedded/IoT hitl_sil or timing benchmark; Web3 invariant on-chain and gherkin off-chain; Game/Sim benchmark or visual_regression with gherkin for discrete flows; IaC/Platform runbook_probe.

### `constitution.yaml`, concurrency block

Record the worktree layout, branch naming, and merge strategy the user chose; `execute-wave` and the epic lead read them from there and don't improvise.

### `tasks/critical-path.md`

Generated: run `render` after every change to the epic files and commit the result.

### `tasks/changelog.yaml`, schema `changelog.schema.json`

Add this pass's entry with the SemVer bump, the upstream versions, and the observed calibration ratio you planned against.

### Deferred obligations

The generated view follows deferred tickets, `closeout.tickets_deferred`, and `closeout.follow_ups` through active and archived epics. To take over work, set a replacement ticket's `replaces` to the exact source references from that view: an original ticket id, or `EPIC-A#follow-up:<digest>`, where `<digest>` is the first 12 lowercase hexadecimal characters of the exact follow-up text's UTF-8 SHA-256 hash. Copy the generated reference; reordering or archiving doesn't change it.

Replacement ownership doesn't prove delivery: an obligation stays outstanding until execution records terminal closure in `closeout.obligation_resolutions` with `source`, `outcome: delivered` or `retired`, and common-schema `evidence`, plus `reason` for a retirement. Don't infer closure from a done status, similar work, or an unsupported claim. Preserve existing owners and rulings, route upstream policy changes to their owning stage, and keep no separate manual obligation ledger.

## Out-of-band epics from issues

When `execute-epic-end-to-end` dispatches a planning pass for a GitHub issue, plan one epic with `kind: out_of_band` and `source: github#<n>`, taking its id from `next-epic-id` before writing the file: derive tickets from the issue, assign modes and certainty, declare scope, and estimate. It stays outside automatic waves but honors every actual prerequisite, including in-band epics, and while unfinished holds only its in-band dependents and their transitive dependents. Apply the epic lead's approved policy to the path conflicts `render` reports, without another routine approval.

## Brownfield maintenance audit

Before reshaping active work in a Brownfield repository, confirm that completed epics sit in `completed/` with actuals, `validate` is clean, and `guidelines.md` still matches implementation reality. If the previous epic drifted from the guidelines, report the mismatch and name Stage 3 as its owner.

## Close the pass

Put this pass in an identifiable constitution commit, with code and specification changes in separate commits. Small related stage passes or patches can share one coherent pull request; preserve stage ownership and upstream ordering, and split unrelated or unwieldy work when that improves review. Run `pr-review-fix-loop` in `documents` mode for a constitution-only PR, or full review when it includes implementation.

## Validation checklist

- [ ] `validate` reports no errors and `render` has been run; warnings and the `INFO-EST` line are in your closing report.
- [ ] Every ticket is one reviewable outcome, uses the supported effort scale, and reasonably satisfies INVEST.
- [ ] Ticket dependencies stay inside their epic; both ticket and epic dependencies are explicit and acyclic.
- [ ] Every ticket has a primary mode with mode-valid evidence, and benchmark or statistical modes cite product meters.
- [ ] Every ticket names the flows it implements, and every flow has at least one consumer.
- [ ] Every ticket-owned spike is a `Spike` ticket with a spike id, and every open decision with spike closure has its spike planned ahead of what it blocks, unless the interview already wrote and closed it.
- [ ] No ticket invents an upstream contract, schema, or API; every quoted verification command and recipe traces to guidelines, and epic `scope.paths` declares coarse ownership areas rather than a file inventory.
- [ ] No ticket reintroduces an out-of-scope decision.
- [ ] Every product epic is a vertical slice with declared scope; authored diff estimates, exclusions, and resource constraints support coherent execution.
- [ ] Tooling contains no product behavior; missing tooling and shared foundation precede only the work that needs them.
- [ ] Every missing `pinned` contract has a creating ticket and decisive interface verification before its consumers; planned artifacts without a sidecar `owner` appear in their creating ticket's optional `scope.in`.
- [ ] No `tech_spec_patchable` entry names a raw artifact.
- [ ] Acceptance states the behavior and the public interface that proves it, uses meaningful interface coverage or focused proof, quotes a command only when the command itself is the claim, and adds `live_probe` and its `recipe` only for a real gap; no test-per-ticket quota was introduced.
- [ ] Estimates cite the `INFO-CAL` ratio, or say there isn't one yet.
- [ ] Concurrent epics are scope-disjoint; the rendered waves and longest chain were checked after any split.
- [ ] New epic ids come from `next-epic-id` in sequence, and no existing id was renamed.
- [ ] Assumed tickets are sequenced after the tickets that settle what they depend on, and estimated accordingly.
- [ ] Deferred obligations have explicit ownership or remain visibly outstanding; delivery and retirement claims have evidence.
- [ ] Out-of-band prerequisites hold only their dependent work, including transitive dependents.
- [ ] No ticket, epic, or spike carries an undeclared date, hour, day, or calendar commitment.
- [ ] `tasks/changelog.yaml` has this pass's entry.
