# Library/SDK

For a library or software development kit (SDK), identify the developers who integrate it and the teams that control upgrades. Check the support policy, actual callers, and release history. Which callers must keep working unchanged?

## Determine who can upgrade together

If callers upgrade independently, identify the supported releases and environments. Record which unchanged callers can complete their tasks after an upgrade. A test suite that updates every caller alongside the library can miss a break.

If the owner permits [coordinated upgrades](https://google.aip.dev/180), verify that the build covers every affected caller. Check that deployment and rollback preserve compatible combinations. An internal plugin on a separate release schedule can invalidate that assumption. When all callers move together, reuse checks that reject an incompatible change and accept a coordinated migration. Historical clients outside that agreement need no additional compatibility gate.

## Define the public contract

If callers can depend on implementation details, show the supported entry points and [private modules](https://go.dev/doc/modules/layout). Before restricting imports, check which paths the project promises to support. Verify that the public import works and that a prohibited import fails with guidance on the alternative.

Describe the public surface through the language's exported declarations and document defaults, results, and errors callers can act on. If a batch can [partially succeed](https://google.aip.dev/234), state how a caller distinguishes completed items from failures and what it can retry.

Record the version and deprecation policy. If the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html), identify the public API it covers. From version 1.0.0 onward, incompatible public API changes require a major version increase.

## Verify the promised compatibility

If dependent work lacks a usable public interface, start with one exported operation and a caller that exercises it. For a separately distributed package, rehearse the release pipeline up to publication. Test the staged package as a consumer.

Match each `contract_test` to the [compatibility guarantee](https://learn.microsoft.com/en-us/dotnet/core/compatibility/categories).

- **Source compatibility.** Build or load unchanged caller source against the candidate. A [comparison with a released package](https://learn.microsoft.com/en-us/dotnet/fundamentals/apicompat/package-validation/baseline-version-validator) can flag removed exports early.
- **Binary compatibility.** Run a previously built caller with the candidate library without recompiling the caller.
- **Behavioral compatibility.** Run representative calls and check results, side effects, and failure handling. An unchanged signature can hide a changed default that silently limits returned records.

When assessing a recurring break, trace affected releases to the check that missed it. If a check only covers updated clients, propose an unchanged caller that reproduces the failure. Look for evidence that the check rejects the break and accepts a compatible change. Distinguish observed results from proposed tests.

If [ease of adoption](https://azure.github.io/azure-sdk/general_introduction.html) matters, measure time from a clean setup to the first successful call using the published instructions. If consumers have a resource budget, use a `benchmark` to measure bytes added to a shipped application or allocations per call.
