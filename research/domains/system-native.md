# Research for system and native software

Checked all sources on 2026-12-28 for the [System/Native reference](../../skills/domain-expertise/references/system-native.md). The platform documents illustrate failure modes. The project's supported environments determine which ones matter.

## Deadlines and output

Apple's [Analyzing audio performance with Instruments](https://developer.apple.com/documentation/audiotoolbox/analyzing-audio-performance-with-instruments) describes how late buffer delivery interrupts playback. The unversioned Audio Toolbox article relates timing to buffer size, sample rate, scheduling, allocation, and blocking. Apple's [`isRenderingOffline` documentation](https://developer.apple.com/documentation/audiotoolbox/auaudiounit/isrenderingoffline) identifies a rendering context without real-time deadlines for version 3 audio units.

The distinction applies even to the same computation. A live consumer can run out of samples despite adequate average throughput. An offline export can tolerate variation between cycles, subject to its completion target.

The [Android AAudio guide](https://developer.android.com/ndk/guides/audio/aaudio/aaudio), updated 2026-11-26, explains how larger buffers can conceal brief delays at the cost of responsiveness. Measure end-to-end latency separately when that tradeoff matters. These sources leave the deadline, acceptable miss rate, and output tolerance to the project.

## Process boundaries and cancellation

Microsoft's [Designing Remotable Interfaces](https://learn.microsoft.com/en-us/windows/win32/com/designing-remotable-interfaces) covers Win32 component interfaces, updated 2020-01-29. It explains how a declaration can work locally but fail across threads or processes. This justifies exercising a supported client across the actual boundary before dependent features rely on it. The specific declaration format and compatibility rules belong to the target platform. A pure transformation with no such boundary can stand alone.

Microsoft's [Canceling Pending I/O Operations](https://learn.microsoft.com/en-us/windows/win32/fileio/canceling-pending-i-o-operations), updated 2023-05-01, distinguishes a cancellation request from completion. Windows can finish a pending operation normally after the caller requests cancellation. Reusing operation state too early can corrupt later work. Check both event orders when the platform permits them. Use the target's documented ownership and release rules for other interfaces.

## Resource limits and recovery

Apple's [Identifying high-memory use with jetsam event reports](https://developer.apple.com/documentation/xcode/identifying-high-memory-use-with-jetsam-event-reports) describes devices where memory pressure can trigger process termination. This unversioned Xcode article covers iOS, iPadOS, tvOS, visionOS, and watchOS. For comparison, [`malloc` in The Open Group Base Specifications, Issue 8](https://pubs.opengroup.org/onlinepubs/9799919799/functions/malloc.html), 2024 edition, defines an allocation failure for insufficient storage. A check for a reported failure alone can't establish recovery from a terminated process. Choose the failure path and memory meter for the supported target.

The [NASA Software Engineering Handbook on fault detection and response](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695798/9.07%2BFault%2BDetection%2Band%2BResponse), version D, section 9.07, describes the consequences of an undetected timer failure. The transferable principle is independent detection when unattended work can stall with serious consequences. Verify that the chosen response preserves valid state and tolerates slow progress. The flight example doesn't justify automatic restarts for ordinary batch jobs.
