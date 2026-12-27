# Constitutional Framework Skills

One [skillprism](https://tuvren.github.io/skillprism/) source for the AI Project Development Framework skills, compiled to Claude Code, Codex CLI, OpenCode, Grok CLI, Antigravity CLI, Antigravity Cloud (`agy-cloud`), Devin Cloud (Cognition’s cloud agent), the local Devin CLI, Gemini App, and Grok Bot (`grok-bot`).

`skills/` is the only source of truth. Each harness gets its own rendered `SKILL.md` carrying that harness's delegation and plan-file mechanics, and its own rendered references where those differ. Editors and agents still read the same framework: a governed, directory-isolated artifact chain under `.constitution/`.

## Execution principles

- Resolve scope, prerequisites, verification ownership, evidence needs, and available model fallbacks during planning.
- Give each milestone a fresh worker and independent review. Keep routine corrections and focused verification in that worker's assignment.
- Let epic leads adapt execution within approved outcomes and authority; wave leads own cross-epic decisions. A single epic needs no extra lead layer.
- Reuse valid verification for unchanged inputs; rerun for changed inputs, uncovered risk, or a required project gate.
- Review independently, with a panel sized to risk and capabilities available in the current harness.
- Capture minimal acceptance evidence once after implementation freezes. Keep bulk run output outside the constitution.
- Keep small related stage changes and patches in a coherent pull request, preserving stage ownership and separate code/spec commits.

Write almost no ordinary code comments or isolated unit tests. Prefer clear names and types, public-interface behavior checks, and useful coverage. TSDoc-style contracts, licenses, and rare essential constraints remain appropriate.

Private projects verify locally by default, with CI/CD focused on secure publishing, deployment, and release. Open-source projects accepting outside contributions use contribution CI behavior checks by default. Test workflows stay separate from release execution. Owner requirements and required project gates govern; repository visibility alone does not establish the contribution model.

Harness adapters change tool usage, not these policies. Project instructions supply runtime limits, commands, and stronger requirements. No particular model vendor, application architecture, or deployment environment is required.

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

OpenCode is a skillprism built-in with user skills at `~/.config/opencode/skills/` and project skills at `.opencode/skills/`. Grok, Grok Bot, Antigravity (CLI and Cloud), both Devin harnesses, and Gemini App use custom definitions in `harnesses/` for their ids, capability flags, and directories. Grok Bot installs at user scope via `skillprism add --target user` into `~/agent-data/workflows/` alongside `pig-subagent`. Devin Cloud ships only as a packaged plugin (`harnesses/devin-cloud.yaml` is never passed to `skillprism add`), Gemini App stores user skills via `skills:save_skill` / `skills:update_skill`, and `agy-cloud` stores user skills in its managed DB via `save_skill` / `update_skill` (sharing `.agents/skills/` project scope with `antigravity` CLI), so none of those three is passed to `skillprism add --target user`.

## Skills

Fourteen framework skills. `stage`/role comes from each `skill.yaml`'s `metadata`; `skill.yaml` is the source of truth and this table is maintained by hand.

| Skill | Role | Artifact |
| :--- | :--- | :--- |
| `defining-product-requirements` | Stage 1 — Product Definer | `.constitution/product/`, `constitution.yaml` archetype |
| `designing-solution-architecture` | Stage 2 — Solution Architect | `.constitution/architecture/` |
| `specifying-technical-implementation` | Stage 3 — Tech Lead | `.constitution/tech-spec/` |
| `planning-engineering-execution` | Stage 4 — Engineering Planner | `.constitution/tasks/` |
| `interview` | Companion | interview record, open-decisions register |
| `audit-improvements` | Audit | `.constitution/reports/audit-*.md` |
| `constitution-tooling` | Tooling | validation findings, rendered `critical-path.md`, migrated/reconciled `.constitution/` |
| `execute-epic-end-to-end` | Execution — epic lead | epic plan file, milestone commits, review-clean PR |
| `execute-wave` | Execution — wave lead | epic plan files, epic PRs, reconciliation commit |
| `pr-review-fix-loop` | Execution — review loop | review findings, fix commits |
| `reviewing-milestone-commits` | Review | review findings returned to the epic lead |
| `reviewing-pull-requests` | Review (router) | review findings |
| `upgrading-constitution-repos` | Companion | migrated `.constitution/` across reviewable phases |
| `commit-push-open-pr` | Git workflow | git history, GitHub PR |

`reviewing-pull-requests` routes to `standards`, `spec`, `full`, or `documents` workflows in its `references/`. `reviewing-milestone-commits` is self-contained.

## Usage

Pin `SKILLPRISM_VERSION` — without it the launcher hits GitHub's API on every invocation and eventually 403s.

```bash
export SKILLPRISM_VERSION=0.6.0

bunx skillprism@0.6.0 validate .    # check every skill for every harness
bunx skillprism@0.6.0 build         # compile to dist/<harness>/, never touches live dirs
bunx skillprism@0.6.0 build --force # overwrite existing dist/ files non-interactively

# Install where an agent actually reads skills. `add` is separate from `build`.
bunx skillprism@0.6.0 add . --target project
bunx skillprism@0.6.0 add . --target user --harnesses claude,codex,opencode,grok,antigravity,devin-cli
```

## Install into Devin Cloud

From this checkout, run:

```bash
./scripts/package-devin-cloud-plugin.sh
```

The script pins `SKILLPRISM_VERSION=0.6.0`, builds all 14 skills for all configured harnesses, and assembles `dist/devin-cloud-plugin/` with `.devin-plugin/plugin.json` and `skills/`. Install or upload that directory as a Devin plugin; the script does not modify live user skills. The plugin version is read from the root `VERSION` file. Keep the packaged directory for installation. Re-upload the plugin when moving to this version: its `plugin.json` carries `platforms: ["cloud"]`, which prevents it loading in the Devin CLI.

Under Devin Cloud, VMs are limited to one per epic lead, except the single approval-gated reviewer child session described in the `run_subagent` fallback. `execute-wave` creates a child Devin session with `devin_session_create`, on its own VM, only for each epic lead: pass the repository, pushed lane branch, plan path and contents, and skill to invoke; choose the lead’s batch-level `devin_mode`, request `notify_on_response=true`, and wait for settle notifications rather than polling. Use session ids for messages. Every other role — explorers, workers, reviewers, fixers, spec-patch workers, designers, spikes — is a normal `run_subagent` subagent inside the session that needs it (`subagent_general` for roles that edit files or run commands — reviewers need `exec` for verification but are told to make no edits, commits, or pushes — and `subagent_explore` only for read-only research needing no commands), sharing that VM and checkout; the single exception is the approval-gated reviewer child session described in the `run_subagent` fallback. Subagents never commit or push, and the lead owns every commit. `run_workflow` is not used for framework roles. A lane’s `worktree` records a verification checkout on the wave lead’s VM; fetch the remote branch before verifying a lead’s work. Check `run_subagent` once at session start: when it is absent, the epic lead performs worker, fixer, spec-patch worker, designer, spike, and research/explorer roles itself in fresh, self-contained passes per milestone and records the deviation naming the missing tool and affected roles in the plan's `### Execution state` section. Reviewers are the only role with a child-session route: independent review cannot be satisfied by the lead itself, so the lead may call `devin_session_create` once for the required independent reviewer; the call is approval-gated, so it proceeds only if approved. If the call is unavailable, rejected, or unanswered, the lead completes the work, records the review as not independent in the plan's `### Execution state` section and the PR without claiming review-clean status, and no merge proceeds without the required independent review. When `devin_session_create` is absent, `execute-wave` runs a one-epic wave directly as epic lead and otherwise stops with a blocker.

Under the Devin CLI the interactive session is the epic lead and dispatches leaf roles directly with `run_subagent` — `subagent_general` for roles that edit or run commands, `subagent_explore` for read-only research — sharing one worktree, with subagents never committing. Multi-epic waves run one headless lead per lane (`devin -p --prompt-file ... --export`, resumed with `devin -r <session id>`), reporting through report files rather than cross-session messaging.

## Install into Gemini App

Gemini App runs in the cloud. From a clean checkout of a published framework commit **inside the assigned workspace**, stage the managed skills with Python 3, Jinja2 and PyYAML. This also works on the tested Debian 12 image where the Skillprism binary requires a newer GLIBC.

```sh
python3 scripts/render-gemini-app.py --package
```

Install each of the 14 directories with `skills:save_skill(skill_dir="<absolute-workspace-path>/dist/gemini-app-install/<skill-name>")`. For requested updates use `skills:update_skill(name="<skill-name>", skill_dir=...)`. Clean up the staging directory after installation. Packaging omits fixtures and tests, checks the 100-entry archive limit, emits plain names and descriptions for the managed importer, and records the framework commit in each skill. Running the renderer without `--package` produces the complete development tree under `dist/gemini-app/`.

### Running in the cloud

The main conversation uses `lookup_skills(skill_names=["user:constitution-tooling"])` to list resources. Request the CLI, library modules and schemas together with `get_skill_resources`. Read the files materialized under `skills/user/` even when inline output truncates. Run `bun run skills/user/constitution-tooling/scripts/cli.ts` directly. Plans live at the project path or `.gemini-app/plans/` outside `.constitution/`. Use `ask_question` for the single plan approval.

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

## How harness differences are handled

- **Tooling paths** resolve to each existing harness’s user skill root. The Devin harnesses render `<skills-root>/...`, defined as the parent directory of the invoked skill’s `Base directory: <dir>`, so plugin cache locations need not be predictable. `agy-cloud` resolves `<skills-root>` as the parent directory of `[Skill directory: <dir>]` (or `.agents/skills/` / `dist/agy-cloud/`). `opencode` resolves `<skills-root>` as `~/.config/opencode/skills` for a user install or `.opencode/skills` for a project install. `grok-bot` resolves `<skills-root>` as `~/agent-data/workflows` for a user install, `.grok-bot/skills` for a project install, or `dist/grok-bot/` in a rendered checkout.
- **`SKILL.md` conditionals**: delegation, planning, and messaging have explicit `opencode`, `devin-cloud`, `devin-cli`, `gemini-app`, `agy-cloud`, and `grok-bot` branches alongside existing harness behavior. OpenCode planning can run in the built-in `plan` agent (whose only editable path is `~/.opencode/plan/`; the user switches to Build before repo writes and the approved draft is then materialized at `.opencode/plans/`) or directly in Build, where the agent writes `.opencode/plans/EPIC-<ID>.md` before approval; worktrees live under `.opencode/worktrees/`. It delegates with `subagent` (`general` for workers, fixers, spec-patch workers, and read-only-briefed reviewers; `explore` only for command-free read-only research); children run in background sessions, return `sessionID` handles for continuation, and report through `<subagent>` completion notices without polling. `subagent` has no per-call model selector (the agent's configured model or parent inheritance applies), `experimental.subagent_depth` defaults to 2, and sibling messaging is unavailable; full behavior is in `skills/constitution-tooling/references/opencode.md.j2`. Devin Cloud uses fresh child sessions on separate VMs created with `devin_session_create`, approved batch-level `devin_mode`, `run_subagent` leaf roles with the lead-performed fallback when it is absent, session-id messaging, and settle notifications without polling. The Devin CLI uses `run_subagent` leaf roles in a shared worktree, headless lane leads launched with `devin -p` and resumed with `devin -r`, and one-time approval through `ask_user_question`. Both write plans at the project path or `.devin/plans/`. `agy-cloud` uses `define_subagent` (snake_case capability flags) and `invoke_subagent` (`Workspace: "inherit"` only, `Model: "inherit"` default, reactive wakeup, no unprompted `swarm`), `ask_question` for Step-0 approval, plans at `.agy-cloud/plans/`, and worktrees under `.agy-cloud/worktrees/`; full tool signatures and host realities live in `skills/constitution-tooling/references/agy-cloud.md.j2`. `grok-bot` uses a three-tier Wave Lead bot → parallel native background worker Epic Leads → `pig-subagent` leaf agents architecture under `/workspace/<repo>`, with plans in `.grok-bot/plans/`, worktrees in `.grok-bot/worktrees/EPIC-<ID>`, per-lane `PIG_WF_SCRATCH`, and full host rules in `skills/constitution-tooling/references/grok-bot.md.j2`. Codex-only bridge templates render empty for the other harnesses, so skillprism 0.6.0 omits those files entirely outside Codex.
- **Templated references**: any file named `*.j2` anywhere in a skill directory renders once per harness with the suffix stripped ([skillprism#46](https://github.com/Tuvren/skillprism/issues/46), fixed in v0.5.0). The harness-sensitive references are `.md.j2` templates and use the same `harness.*` context as `SKILL.md`. Everything else is copied verbatim, so non-templated references, assets, and scripts must stay harness-neutral.
- **Descriptions are one short string for all harnesses.** Codex rejects a description over 500 bytes (Claude Code allows more, Grok none documented) and caps its initial skills list, so each description stays comfortably under 500 and prioritizes clarity over richness.
- **Location-independent scripts.** `upgrading-constitution-repos/scripts/survey.ts` derives the `constitution-tooling` CLI from `import.meta.dir` and scans `.claude`, `.codex`, `.opencode`, `.grok`, `.agents`, `.agy-cloud`, `.devin`, `.gemini-app`, and `.grok-bot` plan directories.

## Notes

- The hand-synced copies this replaces had drifted; the unified source uses the newest canonical content (from the `~/.claude/skills` repository) for every harness, so Codex and Grok pick up checks and wording their copies lacked.
- `constitution-tooling`'s `epic-plan.schema.json` accepts every runtime (`claude`, `codex`, `opencode`, `grok`, `grok-bot`, `antigravity`, `agy-cloud`, `devin`, `devin-cloud`, `devin-cli`, `gemini-app`, `pi`, `pig`) so a plan written under one harness validates under the others.
- Devin CLI `read_config_from` imports (from Claude or Codex) can load duplicate copies of these skills from `~/.claude/skills` and `~/.codex/skills`; disable those imports when the `devin-cli` harness is installed.
- v0.5.0 is a breaking change for projects that shipped `*.j2` files expecting them to be copied unchanged: those files are now templates.

## Releasing

The framework version lives in the root `VERSION` file, and `CHANGELOG.md` records each release. To cut a release:

1. Update `VERSION` to the new `X.Y.Z`.
2. Make sure every skill changed since the previous release has bumped its own `metadata.version`; `bun scripts/check-skill-versions.ts` fails until it has. Skills version independently of the framework and of each other; each rendered `SKILL.md` carries its version in the frontmatter (the agentskills.io convention).
3. Add a `vX.Y.Z` entry to `CHANGELOG.md`.
4. Verify: `bun scripts/check-skill-versions.ts`, `validate`, `build --force`, and the constitution-tooling tests (see `AGENTS.md`).
5. Merge the release branch.
6. Tag the merge commit `vX.Y.Z`.
