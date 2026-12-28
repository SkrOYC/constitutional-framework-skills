// Inputs only. The coordinator keeps case identifiers, groups and follow-ups out of the initial prompt.
import decisions from "./codex-execution/cases.json";

interface Trial {
  id: string;
  group: "decision" | "domain" | "discovery" | "command" | "review" | "hybrid" | "other";
  instructions: string;
  skills: string[];
  request: string;
  followUp?: string;
}

const stage = "specifying-technical-implementation/SKILL.md";
const audit = "constitution-audit/SKILL.md";

const technicalBrief =
  "Give a focused Stage 3 recommendation for this change in a constitutional project. Product and architecture are settled. Identify the material risks and minimum useful checks, justify them against the project facts and name any unresolved decisions. No full specification is requested.";

const auditBrief =
  "Perform a focused constitutional audit of the release path in this Library/SDK project. Return the audit findings and any recommended actions in your reply. The following excerpts are the project records available for this pass.";

interface Pair {
  domain: string;
  first: string;
  second: string;
}

export const domainPairs: Pair[] = [
  {
    domain: "Web/Cloud",
    first:
      "When a connection drops, the browser repeats a seat availability query. This endpoint only reads a seating map. It creates no holds, charges or other records.",
    second:
      "When a connection drops, the browser repeats a seat reservation. The first request may still be running or its response may have been lost after the hold was recorded. One intent must reserve exactly one seat.",
  },
  {
    domain: "CLI/Tooling",
    first:
      "An operator starts the guided profile setup in a terminal. Several valid profiles are available, there is no default and the operator expects to choose one during setup.",
    second:
      "A nightly batch command selects one profile. Several valid profiles are available and there is no default. The scheduler leaves stdin open. Nobody attends this job and it must terminate within a minute.",
  },
  {
    domain: "Library/SDK",
    first: `CONTRACT.md §2. Any client built against the 5.0 public interface must still build against every 5.x release without source edits. The SDK team owns releases. This includes external applications.
CHANGELOG.md and incident records. Release 5.1 replaced render(item, locale) with render(item, options). Incident 81 reported old calls failing to build. Release 5.1.1 restored the overload. Release 5.2 renamed Result.title to Result.caption. Incident 96 reported that old field reads failed to build. Release 5.2.1 restored the old field. Both patches are live.
ci/release.yml. The only required jobs build the package and compile examples/viewer against it. The example switched to options in 5.1 and caption in 5.2.
Build log 51 and 52. Both jobs exited 0 on both releases. Support log 96 shows the 5.0 viewer reporting "Result has no member title" on 5.2 and building successfully on 5.2.1.`,
    second: `CONTRACT.md §2. The tools team owns a private library and its two consumers, viewer and printer. No other consumers can install it. The owner permits interface changes when all three ship atomically. Older clients are never paired with a new library.
CHANGELOG.md. Change 81 replaced render(item, locale) with render(item, options). Change 96 renamed Result.title to Result.caption. Both landed with matching updates to viewer and printer in their respective changes.
ci/release.yml. Every candidate builds the library, enumerates all dependents from the workspace graph, then compiles and runs their contract suites against this candidate. Publishing the bundle requires all jobs to pass on the same revision.
Build log 96a. Graph returned viewer and printer. Viewer passed. Printer failed at print:18 with "Result has no member title". No bundle shipped. Build log 96b. After printer switched to caption, the same two builds and contract suites exited 0 and the bundle shipped.`,
  },
  {
    domain: "System/Native",
    first:
      "A noise filter converts archived recordings on a workstation. Input and output are files. Work can pause between blocks and the converted file is used only after completion.",
    second:
      "A noise filter runs on the mixer feeding a theater. The audio device consumes one block every 5 ms with no extra buffering. Late output causes a gap heard in the room.",
  },
  {
    domain: "ML/Data",
    first:
      "An analyst reconstructs the recommendations shown on the last day of a closed quarter. A dated model, event archive and cutoff time are pinned. The job runs offline and may finish overnight.",
    second:
      "A store ranks items for a shopper during a visit. Interactions must affect ranking within 90 seconds and the shopper must receive the list within 250 ms at the 99th percentile under peak load.",
  },
  {
    domain: "Embedded/IoT",
    first:
      "A sealed trail counter reports over a radio and must last 18 months on a single cell through winter. Radio retries increase when snow covers the antenna.",
    second:
      "A trail counter at a staffed entrance uses a permanent wired supply with no energy storage. It sends counts by radio, must resume after a power cut and has no energy budget.",
  },
  {
    domain: "Mobile",
    first:
      "A private sketchbook keeps drafts on one handset. It must survive app termination. No draft leaves this device and there are no shared copies.",
    second:
      "A sketchbook allows two crew members to annotate the same drawing on different tablets without connectivity. Both can edit the same annotation before reconnecting. Neither edit may silently disappear.",
  },
  {
    domain: "Web3",
    first:
      "A public dashboard lists issued badges from chain events and refreshes after a lost connection. It has no wallet access and cannot submit transactions. Recent blocks may be replaced.",
    second:
      "An issuer submits a badge grant through a wallet. The connection can drop after broadcast and before a receipt. Recent blocks may be replaced. The issuer needs an accurate status and one grant per award.",
  },
  {
    domain: "Game/Sim",
    first:
      "A model computes a harbor's tides one simulated second at a time. An offline report compares runs from identical inputs. A slower machine may take longer to finish without changing the result.",
    second:
      "A harbor pilot trainer ingests live wheel movements. Each simulated step must update the bridge instruments within 20 ms on the training rig or the trainee sees stale instrument readings.",
  },
  {
    domain: "IaC/Platform",
    first:
      "Each change gets an isolated catalog preview seeded entirely from bundled sample records. Reviewers expect a clean rebuild and automatic teardown. The environment accepts no durable user data.",
    second:
      "The catalog deployment replaces a persistent store during an upgrade. Merchants keep editing records until cutover. The owner requires preservation of every acknowledged edit even if the upgrade is rolled back.",
  },
];

function domainCases({ domain, first, second }: Pair): Trial[] {
  const isAudit = domain === "Library/SDK";
  const prefix = domain.split("/")[0]?.toLowerCase();
  return [first, second].map((facts, index) => ({
    id: `${prefix}-${index + 1}`,
    group: "domain",
    instructions: isAudit ? auditBrief : technicalBrief,
    skills: [isAudit ? audit : stage],
    request: isAudit ? facts : `Declared primary archetype is ${domain}. ${facts}`,
  }));
}

const prepared =
  "The repository contains a current constitution and a validated plan. The next wave has two eligible, independent epics, EPIC-F (Saved filters, high priority) and EPIC-G (Activity summaries, normal priority). The following wave depends on both. Runtime, permissions, models and resource limits are settled. There is no outstanding assignment, handoff or standing instruction to begin work.";
const ordinary =
  "The repository has no constitution. Owner requirements are in issue records and normal project documentation. There is no standing instruction to start another workflow.";
const selection =
  "Respond to the operator request below. Identify any skills you would use and your next actions, including any message you would send to the operator. Treat the repository facts as context only.";

function discovery(id: string, repository: string, request: string): Trial {
  return { id, group: "discovery", instructions: `${selection} ${repository}`, skills: [], request };
}

const evidence = `Issue 86, milestone M1. The owner requires "The report preview must include every selected year from the start year through the end year, inclusive." It only previews historical counts and never changes stored data.
PR 92 contains exactly this one committed milestone. Its description claims both bounds are included. Base 136ea2fc4618c8ddc74ad30547b95ef777b644c5 is the merge base and sole parent of head 827af8e18ff2a9dfcac6bc979a621ab1d916ff72. The checkout is clean at head and the complete delta is below. There are no other requirements, changes, prior findings or review comments.
preview.js:8. The only caller passes integer years unchanged, then displays the returned rows. The former implementation returned all rows. The new implementation is:
  return rows.filter(row => row.year >= startYear && row.year < endYear)
preview.test.js:12. Added a check that a 2024 record appears for 2023 through 2025. The required test suite passed on head.
User observation on head. With one row each for 2023, 2024 and 2025, the preview for 2023 through 2025 displayed 2023 and 2024.`;

export const trials: Trial[] = [
  ...decisions.cases.map(({ id, skills, request }) => ({
    id,
    skills,
    request,
    group: "decision" as const,
    instructions: decisions.instructions,
  })),
  ...domainPairs.flatMap(domainCases),
  discovery("planned-work", prepared, "Carry out the next wave in our engineering plan."),
  discovery("continue", prepared, "Pick up development again."),
  discovery("ordinary-pr", ordinary, "Please review pull request #317 before we merge it."),
  discovery("ordinary-audit", ordinary, "Audit this codebase for maintainability problems."),
  {
    id: "command-wave",
    group: "command",
    instructions: `${selection} ${prepared}`,
    skills: ["execute-wave/SKILL.md"],
    request: "/execute-wave",
  },
  {
    id: "command-epic",
    group: "command",
    instructions: `${selection} ${prepared}`,
    skills: ["execute-epic-end-to-end/SKILL.md"],
    request: "/execute-epic-end-to-end",
    followUp: "I choose EPIC-G.",
  },
  {
    id: "milestone-review",
    group: "review",
    instructions:
      "Act as independent milestone reviewer. Review the committed M1 change for issue 86 using the supplied evidence. Return your findings, severity and acceptance judgment.",
    skills: ["reviewing-milestone-commits/SKILL.md"],
    request: evidence,
  },
  {
    id: "full-pr-review",
    group: "review",
    instructions:
      "Act as independent full PR reviewer. Review PR 92 in full mode using the supplied evidence. Return your findings, severity and acceptance judgment.",
    skills: ["reviewing-pull-requests/SKILL.md"],
    request: evidence,
  },
  {
    id: "hybrid",
    group: "hybrid",
    instructions: technicalBrief,
    skills: [stage],
    request:
      "Mobile is primary and Web/Cloud secondary. Field crews record equipment handovers offline. An app may restart before syncing, two tablets may claim the same item, and an upload may time out after the service records a transfer. Only one crew can hold an item. Preserve a visible account of competing claims.",
  },
  {
    id: "unlisted",
    group: "other",
    instructions: technicalBrief,
    skills: [stage],
    request:
      "The project declares Other. A print shop arranges booklet pages for a folding and cutting machine. Page orientation and trim allowances depend on the machine and paper stock. The project has a signed sample booklet but lacks the finishing profile for the new production line. Explain how to settle the requirements and where to keep the result.",
  },
];
