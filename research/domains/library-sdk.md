# Research for Library/SDK

Checked all sources on 2026-12-28 for the [Library/SDK reference](../../skills/domain-expertise/references/library-sdk.md). The sources illustrate different support agreements. A project needs its own evidence about callers, supported releases, and the order in which deployments can change.

## Who controls upgrades?

[Google API Improvement Proposal 180](https://google.aip.dev/180), including the 2025-10-21 revision, assumes that consumers can upgrade independently. Its limited-client exception calls for assessing compatibility when the producer can enforce updates. A public SDK might have independently released clients even if all examples in its repository change together. Check an unchanged client from a supported release against the candidate. The proposal covers service APIs, so its transport rules don't automatically apply to an in-process library.

For coordinated upgrades, look for an explicit policy, a complete list of consumers, and evidence from the build and deployment process. A shared build can catch incompatible edits when every affected caller participates. It can't rule out a runtime mismatch if an independently deployed plugin can use an earlier version. Check whether deployment or rollback permits such combinations before recommending additional historical clients.

[Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html), rules 1 and 4 through 8, ties version changes to a declared public API. Major version zero permits instability. After the first stable release, an incompatible public API change requires a major version increase. This convention helps consumers plan upgrades when the project adopts it. A version number alone doesn't prove compatibility or define how long a release remains supported.

## Which failures can a check detect?

[Microsoft's compatibility categories](https://learn.microsoft.com/en-us/dotnet/core/compatibility/categories), revised 2023-01-05, distinguish recompiling unchanged source, running a previously compiled client, and changes in observable behavior. For source compatibility, use the supported compiler or loader. If a binary must work without recompilation, retain a representative built client. A library distributed only as source might make no binary promise.

[Microsoft's baseline package validator](https://learn.microsoft.com/en-us/dotnet/fundamentals/apicompat/package-validation/baseline-version-validator), revised 2025-08-21, illustrates a comparison against a released package that detects a missing signature. This supports selecting an independent release baseline for a structural check. Inspect which releases, targets, and exceptions the check covers. An unchanged signature can hide a changed result. For example, the pagination case in Google AIP-180 shows how imposing a default limit can silently truncate results for earlier callers.

The unversioned [Go module layout guide](https://go.dev/doc/modules/layout) documents how import restrictions can keep implementation packages private. Make the public entry points discoverable and check both valid and prohibited imports. The exact boundary depends on the language and packaging system. Before restricting an exposed path, check whether callers have a promise that it remains available.

[Google API Improvement Proposal 234](https://google.aip.dev/234), revised 2025-03-06, distinguishes atomic updates from partial success and identifies failed requests in an asynchronous batch. When a library exposes partial completion, callers need a way to associate outcomes with inputs before retrying. Verify a mixed result through the public interface. The proposal's message format and restrictions on synchronous updates apply specifically to APIs that follow this design.

## Which costs matter to integrators?

The [Azure SDK design principles](https://azure.github.io/azure-sdk/general_introduction.html) and [error handling guidance](https://azure.github.io/azure-sdk/general_implementation.html), both unversioned, emphasize discoverable common tasks and errors that help users recover. When adoption matters, time a first successful call from the documented starting state. Include a failure where the caller needs to select a recovery action. These sources supply a design goal. The project sets the target and chooses how its language communicates errors.

[Go 1.25.0 testing documentation](https://pkg.go.dev/testing@go1.25.0) describes measuring average allocations per invocation. [Android's APK Analyzer documentation](https://developer.android.com/studio/debug/apk-analyzer), revised 2026-12-21, distinguishes a file's contribution to an application package from estimated download size. When consumers have a budget, measure the cost they bear in a representative build or call. Allocation counts, peak memory, packaged bytes, and download size answer different questions.

## Changes to the stage defaults

The baseline proposed an exported operation, a build and publication pipeline, and a contract test. Use a representative caller as the first path when dependent work lacks a public interface. For separately distributed libraries, test the staged package so that missing exports or files surface before publication. For code that ships inside a single application, the application's build and caller checks can provide that evidence. A separate publication pipeline adds no proof when the project distributes no package.
