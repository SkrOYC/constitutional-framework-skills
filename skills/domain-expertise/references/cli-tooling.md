# CLI/Tooling

For each command-line interface (CLI) task, identify who invokes the command and who consumes its output. Check how operators, scripts, and scheduled jobs supply input. A [terminal connection](https://pubs.opengroup.org/onlinepubs/9799919799/functions/isatty.html) alone can't establish that someone can answer a question.

## Decide when the command can prompt

An interactive setup command can ask the operator to choose a destination. Show what happens if the operator accepts, cancels, or closes the input stream. Check the destination after each outcome.

In unattended mode, take required choices from documented inputs without prompting. If a choice is missing and has no authorized default, exit with an error before changing the destination. Explain how to supply the missing value. [Disabling prompts and granting approval](https://developer.hashicorp.com/terraform/cli/commands/apply) are separate decisions.

If a command reads records from standard input, it can wait for those records. Keep confirmation separate so the command can't consume a record as an answer.

## Define what callers can rely on

If several commands share interaction rules, show which module decides when to prompt and how it reports failures. Trace the decision through any helpers that can also prompt. For batch operations, specify which items can succeed independently and how callers identify unfinished work after an interruption.

Describe the command tree, flags, operands, defaults, input sources and their precedence, output streams, and exit statuses. Where callers expect [POSIX utility syntax](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap12.html#tag_12_02), test a filename that starts with a hyphen after the `--` delimiter. If tooling can check a machine-readable command definition, use it to detect differences between accepted arguments and help text.

If another program parses standard output, send diagnostics to standard error. Define which fields, record separators, and [exit statuses](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap01.html#tag_18_04) remain stable. Check the [script format](https://git-scm.com/docs/git-status/2.53.0) with an unchanged consumer, even when interactive wording changes.

## Exercise the command

If dependent work lacks a shared command interface, implement one working command through argument parsing, execution, and output first. Reuse a working path when it covers the same rules.

Use a `gherkin` scenario for an operator's choices or a `contract_test` for a script's expectations. Exercise the actual command. Check both streams, the exit status, and resulting files.

For unattended setup, leave input open without sending answers and set a test timeout. Verify that the command exits with an error for a missing required choice and succeeds with complete inputs. Neither case can prompt, even with a terminal attached.

If a batch permits partial success, cause a failure after one successful item. Verify that the caller can identify both outcomes. If the operation promises atomic changes, verify that a failed batch leaves every item unchanged.

If startup delay affects repeated use, benchmark time to the first usable prompt or result. If large inputs threaten a memory limit, measure peak memory for a representative batch. Use `benchmark` against the applicable product meter and record the input, environment, and processes measured.
