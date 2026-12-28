# Research for mobile apps

Checked all sources on 2026-12-28 for the [Mobile reference](../../skills/domain-expertise/references/mobile.md). The framework's stage guides grouped navigation, persistence, and synchronization in one foundation. The sources support making those decisions separately for each task.

## Lifecycle and access

[Save UI states](https://developer.android.com/topic/libraries/architecture/saving-states) (Android Developers, updated 2026-12-23) compares what survives a configuration change, system termination, and explicit dismissal. The system can end a background process. Screen restoration and permanent storage have different lifetimes.

When a product promises to preserve work, a recovered screen can conceal a missing save. Interrupt the operation, relaunch, and compare the screen with the durable record. A calculator that intentionally clears its display on dismissal needs no persistent history for this reason.

[Request runtime permissions](https://developer.android.com/training/permissions/requesting) (Android Developers, updated 2026-12-24) describes how denial or revocation can disable a feature. It recommends keeping unrelated features available. For example, test whether someone who revokes camera access can continue editing a text draft. This case applies only to an operation that uses protected resources.

## Platform entry points

[Supporting universal links in your app](https://developer.apple.com/documentation/xcode/supporting-universal-links-in-your-app) (Apple, unversioned Xcode article) describes matching supported URLs, checking parameters, and rejecting malformed input. [Receive data from other apps](https://developer.android.com/develop/ui/compose/sharing/receive) (Android Developers, updated 2026-12-24) describes how declared actions and media types route shared content to a destination.

These entry points can bypass the sequence of screens an app normally presents. Test both routing and the resulting changes to user data through the declared entry point. A valid link alone doesn't establish permission to act. Internal navigation doesn't require a public link or share contract. Check any extension-specific lifecycle against the project's target platform.

## Offline behavior

[Build an offline-first app](https://developer.android.com/topic/architecture/data-layer/offline-first) (Android Developers, updated 2026-12-23) distinguishes offline reads, online writes, queued operations, and local edits that synchronize later. The guide covers retry decisions by failure type, revision information, and how independent edits can diverge.

An offline reader can show an outdated copy without ever creating a write conflict. Use the last confirmed update to assess freshness when the age of the data affects the task. A local-only app doesn't need a remote freshness target. For independent writers, start from one revision and vary the order of reconnection. This reveals whether users lose changes or see a misleading completion state. Choose how to merge, reject, or present concurrent edits according to the product's guarantees.

[RFC 9110, section 9.2.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2) (HTTP Semantics, June 2022) describes when a client can repeat a request after losing the response. A lost reply can leave the status of a write unknown. For an app that retries, check that one logical edit produces the intended effect even when the first attempt succeeded. Other transports need their own evidence about delivery and deduplication. The recommendation doesn't prescribe HTTP or automatic retries.

## Measurements and human judgment

[App startup time](https://developer.android.com/topic/performance/issues/launch-time) (Android Developers, updated 2026-11-16) distinguishes cold, warm, and hot launches and separates first display from full interaction. A placeholder can appear while the task remains unavailable. Compare equivalent launch states and measure through the first usable action when the requirement concerns readiness.

[MetricKit](https://developer.apple.com/documentation/metrickit) (Apple, framework available from iOS 13) describes on-device power and performance reporting, including animation hitches. The available metrics and reporting interfaces vary by release. Use representative devices and workloads when assessing animation or energy use. A device-wide summary alone can't attribute a spike to a single action.

[Reduce your app size](https://developer.android.com/topic/performance/reduce-apk-size) (Android Developers, updated 2026-12-24) explains how device-specific distribution changes what someone downloads. If download cost limits adoption, compare the delivered package with the user's budget. A build artifact's size can include resources that the device never receives.

[Performing accessibility testing for your app](https://developer.apple.com/documentation/accessibility/performing-accessibility-testing-for-your-app) (Apple, unversioned accessibility guide) recommends completing tasks with assistive technologies. It identifies simulator limitations for screen reader testing. When warning comprehension matters, record whether someone can identify the pending change and recover it. A check for a label can pass even if the warning is hard to understand.
