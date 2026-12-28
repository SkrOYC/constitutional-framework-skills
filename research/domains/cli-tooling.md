# Research for CLI/Tooling

Checked all sources on 2026-12-28 for the [CLI/Tooling reference](../../skills/domain-expertise/references/cli-tooling.md). The standards describe specific interfaces. The recommendations about test inputs, design, and sequencing apply those findings to the risks of each command.

## Who can answer a prompt?

[POSIX.1-2024, `isatty()`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/isatty.html) in The Open Group Base Specifications, Issue 8, distinguishes a terminal device from a person available for interaction. A runner can allocate a terminal without providing an operator. For a command that supports automation, make the unattended choice take precedence over terminal detection. A test with redirected input alone can miss the branch that prompts on a terminal.

[HashiCorp's `terraform apply` reference](https://developer.hashicorp.com/terraform/cli/commands/apply) for Terraform CLI 1.17.x distinguishes disabling interactive input from approving a plan. When approval is missing, disabling input can cause the command to fail. A saved plan has separate approval semantics. This example supports checking for required choices before making changes. It doesn't establish which inputs authorize a different product's operations.

[POSIX.1-2024, `cp`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cp.html), Issue 8, specifies that interactive overwrite prompts use standard error and read replies from standard input. Declining an overwrite can leave that file untouched without making the operation fail. This makes the destination part of the evidence for a cancellation check. A command that also reads data from standard input risks treating a record as consent if it copies this interaction model.

## What can a script depend on?

[POSIX.1-2024, Utility Syntax Guidelines](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap12.html#tag_12_02), Issue 8, section 12.2, gives conventions for options, arguments, and operands. Guideline 10 uses `--` to end option processing. For a utility that adopts this convention, verify that a filename beginning with a hyphen works after the delimiter. The standard recognizes exceptions. Preserve a project's documented syntax when its callers use different conventions.

[POSIX.1-2024, Utility Description Defaults](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap01.html#tag_18_04), Issue 8, section 1.4, distinguishes output, diagnostics, exit status, and effects after errors. A standard utility can continue to other operands after a failure and return an error status. The individual utility can specify different behavior. For a batch command, verify what changed and how the caller detects remaining work. An error status alone gives no assurance of rollback.

The [Git 2.53.0 status manual](https://git-scm.com/docs/git-status/2.53.0) reserves a stable format for scripts with `--porcelain=v1`. The human-readable long format can change. This distinction supports testing a documented machine format with a representative parser and varying presentation settings. Freeze only the fields and formatting the caller relies on under the contract. A tool used solely by a person might need no separate output format.

## What does a command test prove?

The [Python 3.14.11 subprocess reference](https://docs.python.org/3.14/library/subprocess.html) documents separate streams, exit status, and timeouts. It also notes that process creation can exceed a requested timeout. For an unattended setup test, leave input open and silent. Closing it immediately can hide an accidental read that returns at end of input.

Supply actual records when the command legitimately waits for a data stream. A test timeout limits a stalled trial. It doesn't establish a startup target.

[Linux man-pages 6.20, `getrusage()`](https://man7.org/linux/man-pages/man2/getrusage.2.html) documents a maximum resident size for children that represents the largest individual child. It doesn't measure simultaneous memory use across the process tree. If a batch delegates work, choose a measurement that covers the processes in the product limit. For an interactive startup goal, measure launch to the first usable prompt separately from total runtime. Neither source sets a universal resource budget.

## Changes to the stage defaults

The baseline proposed a command tree, shared parsing, output conventions, and a working command. Keep those as a first implementation path when other commands depend on them. A single command with an established parser can use that path directly. A shared definition can prevent mismatches between help text and parsing, but an invocation still needs to cover interaction and observable effects. Choose a scenario, contract check, or benchmark according to the promise at risk.
