# Layout of a structured constitution

See [record ownership](records.md) for stage responsibilities and [execution records](execution.md) for authorized exceptions during delivery.

Everything lives under `.constitution/` at the repository root. Data files are YAML validated by the schema named beside them; prose files marked "front matter" carry a YAML block validated by that schema. "Writer" names the role that owns decisions in the file. Reconciliation is the tool's `reconcile` command; it can also apply closeout-backed certainty and evidence updates to binding records without changing stage decisions.

A stage directory appears when that stage runs: `init` writes Stage 1 files, and `init --stage architecture` (or a later stage name) adds that stage's empty files. STR-001 in `checks.md` defines which files `validate` requires.

| Path | Form | Schema | Writer |
| :--- | :--- | :--- | :--- |
| `constitution.yaml` | Data: acronym, archetype, surfaces, diff exclusions, default branch, concurrency mechanics, exceptions | `constitution.schema.json` | Stage 1 (archetype and surfaces), Stage 4 (concurrency), user (exceptions) |
| `product/jobs.yaml` | Jobs to be done, with priority and certainty | `jobs.schema.json` | Stage 1 |
| `product/capabilities.yaml` | Capabilities grouped, prioritized, mapped to jobs, with certainty | `capabilities.schema.json` | Stage 1 |
| `product/constraints.yaml` | Planguage meters plus deferred classes with named risk | `constraints.schema.json` | Stage 1 |
| `product/glossary.yaml` | Canonical domain terms and banned synonyms | `glossary.schema.json` | Stage 1 |
| `product/vision.md`, `actors.md`, `domain-model.md` | Prose | none | Stage 1 |
| `product/out-of-scope/*.md` | Prose with front matter: decision, date, ruling | `out-of-scope.schema.json` | Stage 1 |
| `product/changelog.yaml` | Entries newest first, oldest `v0.0.1` | `changelog.schema.json` | Stage 1 or reconciliation of approved corrections |
| `architecture/boundaries.yaml` | Logical boundaries and protocol-labeled edges, with certainty | `boundaries.schema.json` | Stage 2 |
| `architecture/flows/*.md` | Prose with front matter: job, capabilities, boundaries, view, certainty | `flow.schema.json` | Stage 2 |
| `architecture/strategy.md`, `containers.md`, `resilience.md`, `risks.md` | Prose (containers holds the diagram) | none | Stage 2 |
| `architecture/changelog.yaml` | As above | `changelog.schema.json` | Stage 2 or reconciliation of approved corrections |
| `tech-spec/stack.yaml` | Bill of materials with pins and certainty, compatibility policy | `stack.schema.json` | Stage 3; `derive --write` for pin versions and their lockfile evidence |
| `tech-spec/guidelines.md` | Prose with front matter: verification commands, live-verification recipes (launch, doctor, drive, evidence, cleanup), layout, commit convention | `guidelines.schema.json` | Stage 3; reconciliation flips `exists` on resolving commands and recipes as their owner archives, and refuses if they do not resolve; `derive --write` sets layout `exists` flags for source paths |
| `tech-spec/adrs/*.md` | Prose with front matter: id, status, date, certainty | `adr.schema.json` | Stage 3 |
| `tech-spec/contracts/**/*.meta.yaml`, `tech-spec/data-models/**/*.meta.yaml` | Sidecars: surface, flows, boundaries, certainty, and `artifact_path`, the repository-relative path of the contract or schema in the code (never under `.constitution/`). A planned artifact is `assumed` or `open`; once tasks exist, an active ticket that is not done creates it, named by the optional `owner` or covering `artifact_path` in its optional `scope.in`. Scope coverage is the usual claim, because Stage 3 writes sidecars before tickets exist and Stage 4 does not write `tech-spec/`. `pinned: true` marks an artifact that crosses epic boundaries in a wave. Legacy sidecars name a raw artifact beside them with `artifact` instead (TS-008). | `meta.schema.json` | Stage 3; a spec-patch worker for sidecars the epic declared |
| The artifact at `artifact_path` | The contract or data model in its native format, in the code | none | The owning ticket's worker, as ordinary milestone work inside the epic's `scope.paths` |
| `tech-spec/changelog.yaml` | As above | `changelog.schema.json` | Stage 3; reconciliation appends; `derive --write` appends a patch entry with `by: derive` |
| `tasks/epics/EPIC-<ID>-<slug>.yaml` | Epic header, tickets, decisions, and closeout. New epic ids come from `next-epic-id` in sequence, never a mnemonic, and existing ids are never renamed (TSK-024). Optional ticket `replaces` links obligation ownership; closeout `obligation_resolutions` records delivery or retirement evidence. Closeout `code_decisions` routes to Stage 3. Optional ticket `acceptance.product_durations` declares quoted product-duration fixtures in the evidence, each with its `literal` and the upstream `source` record that states the same duration (TSK-010) | `epic.schema.json` | Stage 4; the epic lead for its own file |
| `tasks/completed/` | Archived epic files with actuals and unresolved deferred work; reconciliation rewrites commit references in their closeouts to default-branch counterparts, including rebased commits and squash-mapped commits whose local lane state matches the default-branch commit that introduced the epic's closeout on its changed paths | `epic.schema.json` | Reconciliation; `migrate --repair-estimates` may set `estimate_source: backfilled`, one line per file |
| `tasks/critical-path.md` | Generated scheduling (wave epics with no available entry ticket, or awaiting closeout, are marked), `Blocked work`, `Outstanding obligations`, and delivery/retirement records from active and archived epics, with unverified historical claims labeled. Source references are deferred ticket ids or epic-local SHA-256 follow-up references printed by `render` | none | `render` only |
| `tasks/changelog.yaml` | As above; reconcile's entries also carry `fast_lane_through`, the commit it scanned fast-lane trailers through, and a `fixed` line per applied fast-lane commit | `changelog.schema.json` | Stage 4; reconciliation appends |
| `spikes/SPK-<ACRONYM>-<EPIC><NNN>.md` | Prose from the spike template, budget in points, with optional YAML front matter `product_durations` declaring quoted product-duration fixtures in the report, each with its single-line `literal` and the upstream `source` record that states the same duration (TSK-010); a decision-owned spike puts `OD` and the register entry's number in place of the epic segment | none | The worker of a Spike ticket, or the interview when the spike closes a register entry |
| `evidence/<owner>/manifest.yaml` plus files (`evidence/<ticket>-live/` for a supplementary live probe) | Acceptance evidence: command, verified-at commit, result, and files, with sha256 where a later run compares against them. Historical evidence keeps its recorded revision | `evidence-manifest.schema.json` | The epic lead: acceptance evidence at ticket completion and final live probes after implementation freezes, reusing results whose inputs, environment, and coverage remain valid |
| `research/*.md` | Non-spike deliverables with a front matter `owner`, including design reviews; `README.md` is exempt | none | The interview for a design review, else whoever the owner names |
| `reports/open-decisions.yaml` | The single live register | `open-decisions.schema.json` | Interview; reconciliation appends proposed entries and applies approved rulings |
| `reports/<date>-interview-<target>.md` | Interview record, a log. The target is `product`, `architecture`, `techspec`, `tech-spec`, `tasks`, or `realign`, in any case | none | `constitution-interview` |
| `reports/audit-<timestamp>-<slug>.md` | Audit report | none | `constitution-audit` |
| `reports/<date>-constitution-review.md` | Review of a stage output for layer violations and contradictions | none | An isolated reviewer after a stage pass |
| `reports/<date>-reconciliation.yaml` | Routed items, proposed decisions, candidate terms, the fast-lane commits it scanned, and `commit_mappings` for closeout commit references rewritten from rebased history or from a squashed lane whose local state matches the default-branch commit that introduced the epic's closeout on its changed paths. A later run the same day writes `<date>-reconciliation-2.yaml`, then `-3`, and so on, never overwriting an earlier report. The newest report has the latest date and, within it, the highest run number (the unsuffixed file is run 1); do not sort by file name, which gets this wrong | `reconciliation.schema.json` | Reconciliation, only when something was routed or a commit was mapped |

Not in the constitution: epic plan files, which are session artifacts validated by `check-plan` against `epic-plan.schema.json`; generated inventories, client deliverables, HTML renderings, and anything a program writes on every run. Point at other external artifacts from a research file if they matter.

Migration recovery files at the repository root also stay outside `.constitution/`: `.constitution-migration-sources-<unique>/` preserves removed nonempty source files byte-for-byte, and `.constitution-migration-report.md` names each source, destination, and conservation task. Remove them only after comparing all source records and fields with their destinations and resolving unsupported content.

## Migrating the pre-v0.1.0 Stage 1 layout

A constitution written before v0.1.0 keeps Stage 1 under `.constitution/prd/` with `schema_version: 1`. `validate` and every other command stop on it with one STR-008 finding; `migrate-layout` is the only command that reads it, whether the constitution is structured or still markdown.

```bash
bun <skills-root>/constitution-tooling/scripts/cli.ts migrate-layout --root <repo> --dry-run
bun <skills-root>/constitution-tooling/scripts/cli.ts migrate-layout --root <repo> [--json]
```

Add `--help` or `-h` to print the command's usage and accepted flags without touching the tree.

It renames `prd/` to `product/` with a plain filesystem rename, sets `schema_version: 2` when `constitution.yaml` exists, renames `reports/*-interview-prd.md` to `*-interview-product.md`, and rewrites references by class instead of replacing the string `prd`:

| Rewritten | Preserved and listed |
| :--- | :--- |
| `stage: prd` and `directory: prd` schema values in current YAML, reconciliation reports (including numbered `<date>-reconciliation-<N>.yaml` runs), and completed-epic closeouts | Completed-epic prose, milestone and evidence `files` arrays |
| changelog `upstream.prd` keys | Changelog entry prose |
| `settled[].record`, open-decision `blocks` and `applied_by`, active-epic path references | `evidence/`, `spikes/`, `research/`, interview report contents, other reports, recorded rulings |
| References to a renamed interview report in current files | Everything else that still says `prd`, reported with its class |
| Exact `.constitution/prd/` and `prd/<file>` paths in current stage prose and open-decision text, plus relative Markdown links that resolve into the old Stage 1 tree | |

References outside `.constitution/` (tracked files from `git ls-files`, or a walk that skips `.git` and `node_modules` outside git) are reported as external references requiring owner review and never edited; the upgrade workflow updates them in separate commits. The command refuses when `product/` already exists, when `prd/` does not exist, when both exist, or when renaming an interview report would overwrite an existing one; it exits 2 without touching anything. `--dry-run` prints the same summary and writes nothing; `--json` prints it as the arrays `rewritten_machine_references`, `renamed_files`, `rewritten_operational_text`, `preserved_historical_references`, `external_references`, and `post_move_validation`; the five layout arrays carry `path` and, where relevant, `line`, `field`, `before`, `after`, and `class`, and `post_move_validation` holds validate findings (`id`, `severity`, `file`, `pointer`, `message`). It never commits. Run it from a clean committed tree: it writes the content edits and the report renames first and renames `prd/` last, so the tree stays a legacy layout until the end and rerunning after an interruption finishes the migration. Run `validate` afterward on a structured constitution; a markdown-only one then goes through the migration in SKILL.md.

When `.constitution/constitution.yaml` exists, both a dry run and a real run also run full `validate` on the migrated tree, reporting every finding other than STR-008 as `post_move_validation` separately from the migration classes. A dry run copies the real `.constitution/` directory (the target directory when `.constitution` is a symlink) to a scratch directory under the OS temp directory, refuses nested symlinks inside `.constitution/` instead of copying or writing through them, reads everything else from the real repository root, and deletes the copy even when validation fails, so it never changes the real tree. Errors there are pre-existing: they are not caused by the layout change, and the migration command still exits 0. The upgrade survey treats them as errors that block the upgrade plan, blocks planning when the dry run refuses so content checks could not run, and `validate` reports them again after a real migration. A markdown-only constitution has no structured tree to validate until `migrate` converts it, so its `post_move_validation` stays empty. Under `schema_version: 2`, a reconciliation report left with `stage: prd` or `directory: prd` after the move is STR-009.

Review warnings for possible live legacy references that the automatic rewrite left in current files. The preserved-reference list includes lines that still mention `prd` with an `-unrewritten` class. Markdown links in prose and YAML scalars resolve from their source document and keep their labels, query strings, fragments, and titles. When an encoded local link needs manual review, the warning names its source line and migrated target relative to the repository root. Link recognition covers common forms, so review unusual link syntax as well.
