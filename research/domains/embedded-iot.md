# Research for embedded devices and the Internet of Things

Checked all sources on 2026-12-28 for the [Embedded/IoT reference](../../skills/domain-expertise/references/embedded-iot.md). Physical constraints and recovery requirements depend on the installation, available power, and consequences of a failed device.

## Energy, memory, and deployment

[RFC 7228, Terminology for Constrained-Node Networks](https://www.rfc-editor.org/rfc/rfc7228.html#section-2.1), May 2014, distinguishes limits on code space, state, buffers, processing, and physical resources. Its [energy classes](https://www.rfc-editor.org/rfc/rfc7228.html#section-4.2) distinguish a lifetime energy allowance from periodic replenishment and continuous power. This informational classification supplies questions for discovery. Its example memory sizes don't establish thresholds for a project.

The [Texas Instruments sensor reference design (PDF)](https://www.ti.com/lit/ug/tidudg5/tidudg5.pdf#page=25), TIDUDG5, December 2017, section 3.2.1.2, estimates lifetime from standby, reporting, polling, and battery capacity. It accounts for battery aging and varies the polling interval. Transfer the measurement method to the actual duty cycle, including extra transmissions under poor connectivity. The example's currents, intervals, and lifetime apply only to that design. A mains controller with a backup supply needs evidence for the promised outage duration.

## Hardware interfaces and timing

Arm's [System View Description format](https://arm-software.github.io/CMSIS_5/5.9.0/SVD/html/svd_Format_pg.html), version 1.3.9 in the 5.9.0 documentation, describes peripheral addresses, register widths, access permissions, side effects, and reset values. The format illustrates what to check against the hardware revision. It can't establish bus timing or the meaning of an external sensor message. Use the device's own specification and compare the observed signal with a known input.

The NASA Software Engineering Handbook, version D, covers [target hardware and simulation fidelity in SWE-073](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695454/SWE-073%2B-%2BPlatform%2Bor%2BHi-Fidelity%2BSimulations). [Section 9.14](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695805/9.14%2BResource%2BUsage%2BMeasurement) discusses selecting resources to measure, including stack use and cycle slips. A software replay can verify state changes. Claims about electrical behavior or physical deadlines need evidence that covers those effects. NASA's flight requirements apply within their own scope.

## Faults and updates

The same handbook covers [fault detection and response](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695798/9.07%2BFault%2BDetection%2Band%2BResponse) and [safe initialization](https://swehb.nasa.gov/spaces/SWEHBVD/pages/102695801/9.10%2BInitialization%2B-%2BSafe%2BMode) in sections 9.07 and 9.10. A timer can fail, and restarting with suspect state can repeat a fault. Check the physical outcome during failure and recovery. The project's hazard analysis determines which state is safe and whether a watchdog helps.

[RFC 9019, A Firmware Update Architecture for Internet of Things](https://www.rfc-editor.org/rfc/rfc9019.html#section-4), April 2021, sections 3 and 4, discusses interrupted transfers, installation, image verification, and recovery. For devices with field updates, check the transition back to an approved working state after an interruption. The informational architecture describes several recovery strategies. It doesn't require every device to keep two full application images or permit a downgrade.
