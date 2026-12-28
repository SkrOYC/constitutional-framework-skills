# Mobile

Start with the task someone needs to complete on a device. Treat the operating system as an actor when it can interrupt that task, change access, or deliver input from another app.

## Separate interruption from data loss

If users can leave a task unfinished, decide what survives a switch to another app, process termination, and deliberate dismissal. Distinguish [temporary screen state from durable work](https://developer.android.com/topic/libraries/architecture/saving-states). Assign responsibility for restoring the screen and recovering saved changes. For an editor, interrupt a save, restart the app, and check both the visible draft and the stored revision.

If an action requires [permission](https://developer.android.com/training/permissions/requesting), define what remains available after denial or revocation. Exercise both paths, including revocation while the app is in the background. Check that users can finish unrelated actions without granting access.

If the app accepts [deep links](https://developer.apple.com/documentation/xcode/supporting-universal-links-in-your-app), [shared content](https://developer.android.com/develop/ui/compose/sharing/receive), or extension requests, identify the receiving boundary. Specify accepted routes, payloads, access checks, and rejection behavior. Use a `contract_test` to send a valid request and a malformed or unauthorized one through the platform entry point. Check the destination and any changes to user data.

## Decide what works offline

A local calculator has no remote copy to reconcile. If users [read cached data offline](https://developer.android.com/topic/architecture/data-layer/offline-first), identify how they recognize stale or unavailable results. If freshness matters, measure the age of the last confirmed data during disconnection and after recovery.

If users can edit shared data offline, distinguish local saves from remote confirmation. If the app [retries writes](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2), specify when to stop and how to avoid applying an edit twice. Drop the reply after a successful write and check the shared record after the retry.

If writers can change the same revision independently, identify who resolves conflicts and how users recover their work. Edit the same revision on two devices and reconnect them in different orders. Check both copies, pending changes, and the shared record against the agreed resolution policy.

## Choose a first path and its evidence

If several features need a shared app shell, complete one task through the entry point and screen first. Add navigation, storage, or synchronization only where the task depends on it. For an offline editor, a `gherkin` scenario can cover reopening a pending edit and seeing its status after reconnecting.

For a launch target, use a `benchmark` to time [cold and warm starts](https://developer.android.com/topic/performance/issues/launch-time) separately through the first usable action. If scrolling smoothness or battery life matters, measure [animation stalls or energy use](https://developer.apple.com/documentation/metrickit) under a representative workload. If connectivity limits installation, measure the [download size](https://developer.android.com/topic/performance/reduce-apk-size) for the target device.

If acceptance depends on whether someone can understand a sync warning with a screen reader, observe the task with [assistive technology](https://developer.apple.com/documentation/accessibility/performing-accessibility-testing-for-your-app). Record what the person heard and whether they could recover their work.
