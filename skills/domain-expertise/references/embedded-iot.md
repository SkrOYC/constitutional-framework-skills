# Embedded/IoT

Identify who installs, operates, and services the device. Establish what it controls, how it gets power, and which functions must continue without a network or operator.

## Derive limits from deployment

If a battery-powered sensor must run between service visits, use that interval to set a battery life target. Measure current and time across sleep, sensing, transmission, and retries under representative conditions. Estimate life from usable capacity and that duty cycle. Report the estimate and assumptions separately from any observed runtime. See the [sensor battery calculation (PDF)](https://www.ti.com/lit/ug/tidudg5/tidudg5.pdf#page=25).

A mains-only controller needs no battery target. If backup power must sustain operation during outages, measure that interval. Where installation or production limits matter, compare size, weight, peak power, and unit cost with the deployment limits. [RFC 7228](https://www.rfc-editor.org/rfc/rfc7228.html#section-2.1) distinguishes these constraints from memory and processing limits.

When memory is scarce, compare the firmware image with usable flash space and measure peak working memory under load. If a queue can fill, exercise the last available slot and the next arrival. Verify the specified response to exhaustion.

## Trace one signal through the device

Show the hardware partitions and which component owns each input, control decision, and output. If several features need an untested board, establish startup and one signal path through the hardware interface first. For devices that exchange messages, match the bus or message map to the device revision. For memory-mapped peripherals, check [register offsets, widths, access rules, and reset values](https://arm-software.github.io/CMSIS_5/5.9.0/SVD/html/svd_Format_pg.html). Apply a known stimulus and compare the captured trace with the expected output.

For a control deadline, trace the time from stimulus to physical response under competing activity. Compare it with the product meter in a `benchmark`. For `hitl_sil`, record the hardware or simulation version, input sequence, expected outputs, and pass criteria. [Simulation fidelity](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695454/SWE-073%2B-%2BPlatform%2Bor%2BHi-Fidelity%2BSimulations) limits the claim. Replay logic in software and check timing or electrical effects on representative hardware when the model omits them.

## Verify recovery from interruption

If stale readings or a stalled controller can cause harm, identify the approved safe state and who can restore normal operation. Consider a [watchdog](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695798/9.07%2BFault%2BDetection%2Band%2BResponse) when it can detect lost progress independently. On a suitable test rig, check the output during the fault and after recovery.

For field updates, simulate loss of connectivity during transfer or power during installation. Check which approved image and configuration start afterward and whether the operator can resume service. [RFC 9019](https://www.rfc-editor.org/rfc/rfc9019.html#section-4) describes alternatives when the device can't retain a last known good image.
