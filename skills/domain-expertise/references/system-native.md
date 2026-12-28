# System/Native

Identify the caller, the target environment, and what happens if work finishes late. Include the operating system or runtime as an actor when it can deny permission, suspend work, or end the process.

## Match the meter to the output

An offline image converter can finish late and produce the correct file. Compare the result for a known input with the expected output. Measure completion time or peak memory if the job has a limit. Skip per-frame deadlines when nothing consumes intermediate frames.

Live audio can drop out when a single buffer arrives late. If a consumer sets the pace, identify the frame, tick, or buffer deadline and the response to a miss. Keep work with unbounded waits outside that path. See [Apple's audio timing analysis](https://developer.apple.com/documentation/audiotoolbox/analyzing-audio-performance-with-instruments).

Average throughput can hide interruptions. Measure delivery where the consumer needs the result. If a device sets the deadline, exercise the actual output device under the supported load. A timing trace that ends when computation finishes leaves the handoff unverified.

For a `benchmark`, record the target, load, cycle times, missed deadlines, and resulting gaps against the product meter. If responsiveness matters, measure input-to-output latency separately. [Larger buffers can prevent gaps but increase latency](https://developer.android.com/ndk/guides/audio/aaudio/aaudio).

For a discrete outcome such as denying a request, a `gherkin` scenario can show what the caller observes. For frame appearance, `visual_regression` can compare the output with an independent baseline. A matching image says nothing about delivery time.

## Exercise the platform boundary

Show which modules share a process and where calls cross process or privilege boundaries. For platform integration, use the declared target's interface definition or public declarations. Identify the supported caller versions, data layout, errors, and resource owners. A local call can hide [cross-process failures](https://learn.microsoft.com/en-us/windows/win32/com/designing-remotable-interfaces).

If several features need an unproven platform entry point, start with one round trip through it. Exercise a permitted call and a denied or failed call through the real boundary with a `contract_test`. If the shared dependency is a pure computation, start with a known input and result there. Skip process setup for an in-process path.

## Protect resources during failure

If [cancellation can race with completion](https://learn.microsoft.com/en-us/windows/win32/fileio/canceling-pending-i-o-operations), let one owner release the buffer after the platform finishes using it. Exercise both orders. Check for one final result, one release, and no late writes.

When [memory pressure can end a process](https://developer.apple.com/documentation/xcode/identifying-high-memory-use-with-jetsam-event-reports), bound pending work and define what survives interruption. At the limit, check the caller's error or restart behavior. If the job replaces a file, verify that interruption preserves the last valid result.

For unattended work that can stall, consider a [watchdog](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695798/9.07%2BFault%2BDetection%2Band%2BResponse) only if a supervisor can detect lost progress and recover safely. Verify recovery after a stall and continued operation during a legitimate slow job.
