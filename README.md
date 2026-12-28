# Constitutional framework skills

This repository builds 23 [Agent Skills](https://agentskills.io/specification) for 10 harnesses. Use them to turn product intent into architecture, technical decisions, and a dependency graph of epics. The execution workflows deliver those epics through independent review, integration, and reconciliation.

## Choose a workflow

Use natural language or your harness's exact invocation syntax. Installing skills or finding a `.constitution/` directory doesn't authorize execution.

- **Plan a product.** Ask for a constitutional Product interview, then work through the four stages. Each stage owns its decisions and records.
- **Run a wave.** Request `Execute the next planned wave` or invoke `execute-wave`. This authorizes detailed planning and delivery of that wave within your limits. Ask for planning only or an approval checkpoint if you want to inspect the plan first.
- **Run one epic.** Invoke `execute-epic-end-to-end` with a planned epic or a clearly scoped issue. If you omit the target and several epics share the frontier, the lead asks you to choose.
- **Review a change.** Ask for a PR review. General-purpose review, publication, design, and experimentation also work without a constitution. A review alone doesn't authorize repairs, publication, or merge.
- **Audit a constitutional project.** Ask for a constitutional audit. The auditor prioritizes evidence of recurring problems and identifies where the codebase can prevent them. It leaves code, specifications, and ticket creation to their owners.

Execution defaults to autonomous delivery through the authorized merge and reconciliation. You can reserve decisions, limit resources, choose models, or work collaboratively with the highest active lead. Explicit project gates and host permissions remain binding.

### How work moves between agents

The wave lead plans every epic and delegates delivery to epic leads. Epic leads resolve consequential decisions before dispatching workers. A worker implements the assigned approach and returns unexpected choices to the lead with evidence. An independent reviewer diagnoses defects. The lead authorizes a correction and assigns a fresh fixer.

Apply the [guide to structural trust](https://gist.github.com/SkrOYC/aa9710e61029e633f1ab9376cd871e82/f0bedabdf5a4ed14a80afc7ef3b9d64697f64017) to the codebase and to the framework itself. Prefer boundaries and interfaces that prevent errors. Use repeatable checks for enforceable rules, and exercise the actual behavior at risk. Reserve judgment for decisions that depend on context.

## Harnesses

| Harness | Kind | User skill root | Invocation |
| :--- | :--- | :--- | :--- |
| `claude` (Claude Code) | skillprism built-in | `~/.claude/skills/` | `/skill-name` |
| `codex` (Codex CLI) | skillprism built-in | `~/.codex/skills/` | `/skill-name` |
| `opencode` (OpenCode) | skillprism built-in | `~/.config/opencode/skills/` | `@skill-name` / `skill` tool |
| `grok` (Grok CLI) | custom, `harnesses/grok.yaml` | `~/.grok/skills/` | `/skill-name` |
| `antigravity` (Antigravity CLI) | custom, `harnesses/antigravity.yaml` | `~/.gemini/antigravity-cli/skills/` | `/skill-name` |
| `agy-cloud` (Antigravity Cloud) | custom, `harnesses/agy-cloud.yaml` | managed skills DB (`save_skill`) / `~/.gemini/config/skills/` | `lookup_skill` / `/{name}` |
| `devin-cloud` (Devin Cloud) | plugin, `platforms: ["cloud"]` | plugin cache | `/skill-name` |
| `devin-cli` (Devin CLI) | custom, `harnesses/devin-cli.yaml` | `~/.config/devin/skills/` | `/skill-name` |
| `gemini-app` (Gemini App) | custom, `harnesses/gemini-app.yaml` | managed skills DB (`skills:save_skill`) | `user:skill-name` |
| `grok-bot` (Grok Bot) | custom, `harnesses/grok-bot.yaml` | `~/agent-data/workflows/` | `skill-name` |

For a project install, use the directory containing the invoked skill and its siblings. Codex, OpenCode, Antigravity CLI, and Antigravity Cloud can share `.agents/skills/`. Install one of those renders per project root. Don't mix harness-specific files or different framework revisions in one catalog.

Use the host references for [OpenCode](skills/constitution-tooling/references/opencode.md.j2), [Grok Bot](skills/constitution-tooling/references/grok-bot.md.j2), [Antigravity Cloud](skills/constitution-tooling/references/agy-cloud.md.j2), and [Gemini App](skills/constitution-tooling/references/gemini-app.md.j2). For the Devin CLI, disable imports of the same skills from other harnesses to avoid duplicate entries.

## Skill catalog

Choose skills by their outcome. Parents identify delegated roles explicitly. Each agent loads only the additional guidance relevant to the assignment.

| Purpose | Skills | Result |
| --- | --- | --- |
| Product | `defining-product-requirements` | Scope, jobs, constraints, vocabulary, and archetype |
| Architecture | `designing-solution-architecture` | Logical boundaries, flows, and risks |
| Technical specification | `specifying-technical-implementation` | Decisions, stack pins, interface records, and verification recipes |
| Planning | `planning-engineering-execution` | Epics, tickets, and derived waves |
| Project maintenance | `constitution-interview`, `constitution-audit`, `upgrading-constitution` | Decisions, evidence-backed findings, or a reviewed upgrade |
| Tooling | `constitution-tooling` | Schemas, checks, survey, migration, rendering, and reconciliation |
| Delivery | `execute-wave`, `execute-epic-end-to-end` | Plans, reviewed changes, and closeouts |
| Delegated work | `implementing-milestones`, `fixing-review-findings` | Bounded changes and focused evidence for the lead |
| Review | `reviewing-milestone-commits`, `reviewing-pull-requests` | Independent findings at the assigned scope |
| PR workflows | `commit-push-open-pr`, `pr-review-fix-loop` | Authorized publication or coordinated review and repair |
| Specialized tasks | `conducting-spikes`, `exploring-design-alternatives`, `patching-constitution` | Experiment results, independent alternatives, or a scoped correction |
| Shared principles | `operational-principles`, `engineering-principles`, `verification-principles` | Role boundaries, engineering decisions, and useful proof |
| Domain guidance | `domain-expertise` | Conditional guidance from 10 [domain references](skills/domain-expertise/references/) |

Use the [operational principles](skills/operational-principles/SKILL.md) to assign work, the [engineering principles](skills/engineering-principles/SKILL.md) to resolve competing guidance, and the [verification principles](skills/verification-principles/SKILL.md) to choose evidence. The [domain research notes](research/domains/) document sources and limitations.

## Upgrade from the previous catalog

Update custom prompts, automation, and explicit skill paths. The three renamed skills have no runtime aliases.

- `interview` becomes `constitution-interview`.
- `audit-improvements` becomes `constitution-audit`.
- `upgrading-constitution-repos` becomes `upgrading-constitution`.

Historical report names remain valid. Upgrade all participating agents together. With skillprism 0.6.0, overwriting a catalog can leave retired names and resources in place. An obsolete overview can survive inside a skill that kept its name.

For a project upgrade, inventory each harness with `bunx skillprism@0.6.0 list --target project` and the version pin in [Build and verify](#build-and-verify). Check each installation's source and preserve local changes. Rehearse a clean installation in an isolated project before replacing confirmed framework copies. If removal is authorized, name only the verified framework skills and the intended harness and scope. Preserve unrelated skills and verify the final catalog against the reviewed revision.

The structured project schema remains version 2. Upgrade every participating agent and tool before using explicit stage patch grants. Earlier schema readers reject the additional fields. For unmodified projects, the legacy Stage 3 lists remain valid. Use [execution records](skills/constitution-tooling/references/execution.md.j2) for authority, ordered transfers, and closeout evidence. Use [record ownership](skills/constitution-tooling/references/records.md) for stage boundaries and certainty.

## Build and verify

Use a clean checkout with Bun and Git. Pin both the launcher and binary to 0.6.0. Start with an empty `dist/` because forced builds can retain files removed from the source.

```sh
export SKILLPRISM_VERSION=0.6.0
bun scripts/check-skill-versions.ts
bun test --timeout 60000 ./scripts ./evals ./skills/constitution-tooling/scripts
bunx skillprism@0.6.0 validate .
bunx skillprism@0.6.0 build --force
bun scripts/check-catalog.ts
bun test dist/codex/constitution-tooling/scripts/ccbridge.test.ts
```

Builds write only to `dist/`. The catalog check compares the expected names, source metadata, and rendered skills. It also verifies resources and host-specific omissions. The [behavioral trials](evals/README.md) test decisions and activation separately.

### Install a project catalog

Run project installations from the directory containing the intended `skillprism.yaml`. Version 0.6.0 searches parent directories for that file. A Git checkout alone doesn't establish the installation root.

For a first trial, create a disposable project from its parent directory. For an existing repository without a manifest, generate this scaffold separately and copy only its `skillprism.yaml` to the repository root. Preserve existing configuration.

```sh
export SKILLPRISM_VERSION=0.6.0
bunx skillprism@0.6.0 init project framework-trial --harnesses codex
cd framework-trial
```

From the target project, select its harness explicitly. This example installs the published default branch for Codex and lists the recorded source.

```sh
export SKILLPRISM_VERSION=0.6.0
bunx skillprism@0.6.0 add SkrOYC/constitutional-framework-skills --target project --harnesses codex --all
bunx skillprism@0.6.0 list --target project --harnesses codex
```

For a custom harness, place its matching [harness definition](harnesses/) in the target project's `harnesses/` directory before installation. Use the definition from the revision you're installing. For example, Grok needs `harnesses/grok.yaml`. Run installation commands one at a time when they share an installer inventory.

To test a published candidate, append `#COMMIT_SHA` to the repository name and replace `COMMIT_SHA` with its full commit identifier. For local installation, specify the path to a clean source tree without rendered copies. For user-wide installation instructions, see [Install from GitHub](AGENTS.md#install-from-github). A local source or pinned commit won't track the default branch.

## Install into Devin Cloud

Build and verify the plugin from this checkout.

```bash
./scripts/package-devin-cloud-plugin.sh
```

The script pins `SKILLPRISM_VERSION=0.6.0`, builds all 23 skills for all configured harnesses, and assembles `dist/devin-cloud-plugin/` with `.devin-plugin/plugin.json` and `skills/`. Install or upload that directory as a Devin plugin; the script does not modify live user skills. The plugin version is read from the root `VERSION` file. Keep the packaged directory for installation. Re-upload the plugin when moving to this version: its `plugin.json` carries `platforms: ["cloud"]`, which prevents it loading in the Devin CLI.

Under Devin Cloud, VMs are limited to one per epic lead, except the single approval-gated reviewer child session described in the `run_subagent` fallback. `execute-wave` creates a child Devin session with `devin_session_create`, on its own VM, only for each epic lead: pass the repository, pushed lane branch, plan path and contents, and skill to invoke; choose the lead’s batch-level `devin_mode`, request `notify_on_response=true`, and wait for settle notifications rather than polling. Use session ids for messages. Every other role — explorers, workers, reviewers, fixers, spec-patch workers, designers, spikes — is a normal `run_subagent` subagent inside the session that needs it (`subagent_general` for roles that edit files or run commands — reviewers need `exec` for verification but are told to make no edits, commits, or pushes — and `subagent_explore` only for read-only research needing no commands), sharing that VM and checkout; the single exception is the approval-gated reviewer child session described in the `run_subagent` fallback. Subagents never commit or push, and the lead owns every commit. `run_workflow` is not used for framework roles. A lane’s `worktree` records a verification checkout on the wave lead’s VM; fetch the remote branch before verifying a lead’s work. Check `run_subagent` once at session start: when it is absent, the epic lead performs worker, fixer, spec-patch worker, designer, spike, and research/explorer roles itself in fresh, self-contained passes per milestone and records the deviation naming the missing tool and affected roles in the plan's `### Execution state` section. Reviewers are the only role with a child-session route: independent review cannot be satisfied by the lead itself, so the lead may call `devin_session_create` once for the required independent reviewer; the call is approval-gated, so it proceeds only if approved. If the call is unavailable, rejected, or unanswered, the lead completes the work, records the review as not independent in the plan's `### Execution state` section and the PR without claiming review-clean status, and no merge proceeds without the required independent review. When `devin_session_create` is absent, `execute-wave` runs a one-epic wave directly as epic lead and otherwise stops with a blocker.

Under the Devin CLI the interactive session is the epic lead and dispatches leaf roles directly with `run_subagent` — `subagent_general` for roles that edit or run commands, `subagent_explore` for read-only research — sharing one worktree, with subagents never committing. Multi-epic waves run one headless lead per lane (`devin -p --prompt-file ... --export`, resumed with `devin -r <session id>`), reporting through report files rather than cross-session messaging.

## Install into Gemini App

Gemini App runs in the cloud. From a clean checkout of a published framework commit **inside the assigned workspace**, stage the managed skills with Python 3, Jinja2 and PyYAML. This also works on the tested Debian 12 image where the Skillprism binary requires a newer GLIBC.

```sh
python3 scripts/render-gemini-app.py --package
```

Install each of the 23 directories with `skills:save_skill(skill_dir="<absolute-workspace-path>/dist/gemini-app-install/<skill-name>")`. For requested updates use `skills:update_skill(name="<skill-name>", skill_dir=...)`. Clean up the staging directory after installation. Packaging omits fixtures and tests, checks the 100-entry archive limit, emits plain names and descriptions for the managed importer, and records the framework commit in each skill. Running the renderer without `--package` produces the complete development tree under `dist/gemini-app/`.

### Running in the cloud

The main conversation uses `lookup_skills(skill_names=["user:constitution-tooling"])` to list resources. Request the CLI, library modules and schemas together with `get_skill_resources`. Read the files materialized under `skills/user/` even when inline output truncates. Run `bun run skills/user/constitution-tooling/scripts/cli.ts` directly. Plans live at the project path or `.gemini-app/plans/` outside `.constitution/`.

A clear request to execute a wave or epic authorizes planning and delivery within the stated limits. Proceed after validation and plan checks pass. Use `ask_question` for plan approval only if the operator requested that checkpoint. Honor any separate host permissions.

The main conversation implements each lane, fixes findings, and owns all project commits, pushes, PRs and merges. Generalists can explore, research, run disposable spikes and review in parallel. They return text. User skill forwarding failed in cloud tests, and sandbox paths and Canvas artifacts provide no supported handoff. Follow the [cloud delegation procedure](skills/constitution-tooling/references/gemini-app.md.j2) to provision each generalist independently at the packaged framework SHA. Resume the same assignment with `send_message(conversation_id=...)` after checking its revisions.

Before independent review, publish the candidate through the authorized workflow and verify its remote SHA. Reviewers fetch the exact target in their own checkout. If the remote revision or required review is unavailable, hold dependent work and merge. Preserve authorized work before the ephemeral workspace expires.

## Project structure

```
skills/<name>/
  skill.yaml            # name, description, metadata, variables, overrides
  SKILL.md              # templated per harness
  references/           # *.j2 files are templates; other files are copied verbatim
  assets/               # same: *.j2 rendered, the rest copied
  scripts/              # same: *.j2 rendered, the rest copied
harnesses/grok.yaml     # custom harness for Grok CLI
harnesses/grok-bot.yaml # Grok Bot workflows
harnesses/antigravity.yaml # custom harness for Antigravity CLI
harnesses/agy-cloud.yaml # custom harness for Antigravity Cloud (remote VM)
harnesses/devin-cloud.yaml # custom harness for Devin Cloud (plugin only)
harnesses/devin-cli.yaml  # custom harness for the local Devin CLI
harnesses/gemini-app.yaml # custom harness for Gemini App (managed skills DB)
scripts/package-devin-cloud-plugin.sh # build and package the Devin Cloud plugin
scripts/render-gemini-app.py          # render dist/gemini-app/ in GLIBC 2.36 sandboxes
skillprism.yaml         # harnesses + skills_dir
dist/<harness>/         # build output (gitignored)
```

## Maintain the framework

Edit `skills/` and the harness definitions. Use `.md.j2` when a reference needs harness-specific rendering. Keep neutral resources portable. A template that renders empty produces no file. Preserve the [Codex bridge receive protocol](skills/constitution-tooling/references/codex-claude-bridge.md.j2) and limit headless Devin to approved leaf roles.

Each skill has an independent semantic version in `skill.yaml` and the generated front matter. A renamed skill retains its version history. Run the [contributor checks](AGENTS.md#before-calling-a-change-done) before proposing changes.

### Release review

Complete independent review, the [repository checks](AGENTS.md#before-calling-a-change-done), and the [behavioral trials](evals/README.md) before selecting the framework version. Review the versioned candidate and verify its packages against the intended base. Changes to the default branch affect GitHub installations immediately. Follow the [release procedure](AGENTS.md#releasing) only with publication authority.
