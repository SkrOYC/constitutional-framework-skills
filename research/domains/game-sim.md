# Research for games and simulations

Checked all sources on 2026-12-28 for the [Game/Sim reference](../../skills/domain-expertise/references/game-sim.md). The stage guides used a scene, an asset pipeline, and an observable tick as a starting point. A scientific model, an untimed game, and a training simulator can require different evidence even when each advances state in discrete steps.

## Scientific models

[Standard for Models and Simulations](https://standards.nasa.gov/standard/NASA/NASA-STD-7009) (NASA-STD-7009B, March 5, 2024) separates implementation and solution verification from validation against the represented system or an acceptable substitute. [Sections 4.2.3 through 4.2.6 (PDF)](https://standards.nasa.gov/sites/default/files/standards/NASA/B/1/NASA-STD-7009B-Final-3-5-2024.pdf#page=28) describe the scope and limits of each check.

For a model used to make predictions, test a small case with known results and compare predictions with independent observations for the relevant conditions. The first check can expose an implementation error. The second can reveal incorrect assumptions even when the implementation matches its design. The intended use determines the acceptable uncertainty. This distinction doesn't impose the agency's approval process on a project.

[Model Accuracy, Stability, and Sensitivity](https://www.hec.usace.army.mil/confluence/rasdocs/rasum/6.6/performing-a-1d-unsteady-flow-analysis/model-accuracy-stability-and-sensitivity) (US Army Corps of Engineers, HEC-RAS User's Manual 6.6) shows how the computational time step can change predicted peak flow. The manual recommends varying numerical settings to examine sensitivity.

A time step measures a span of simulated time. An offline run can take longer to compute that span without violating numerical accuracy. Check changes in the reported quantities against the tolerances for the intended use. Add a completion deadline when a downstream decision depends on receiving the result in time. The manual's hydraulic parameters don't generalize to other models.

## Interactive timing and experience

[Physics ticks and rendered frames](https://docs.godotengine.org/en/4.6/tutorials/physics/interpolation/physics_interpolation_introduction.html) and [Fixing jitter, stutter and input lag](https://docs.godotengine.org/en/4.6/tutorials/rendering/jitter_stutter.html) (Godot 4.6) distinguish physics updates, displayed frames, and perceived delay. Smoothing motion between ticks can increase input latency. [Fixed updates](https://docs.unity.com/en-us/engine/6000.0/manual/scripting/managing-time-and-frame-rate/fixed-updates) (Unity 6000.0) describes a backlog after a slow frame and a limit on catch-up work.

When a driver depends on timely feedback, trace input sampling, state changes, and the displayed response. Compare delays and missed deadlines under load and after a stall. An average frame rate can hide late responses. These sources don't establish a universal tick frequency, fixed update scheme, or recovery policy. For a puzzle rule that only changes tile positions, compare the board before and after a move.

[Playtest overview](https://learn.microsoft.com/en-us/gaming/game-publishing/concepts/playtest) (Microsoft Game Publishing Guide, updated 2026-12-02) describes evaluating gameplay with a selected group of players. If the acceptance question concerns how steering feels, retain a person's assessment and the conditions they tried. The timing trace explains delay, but the driver judges control. This doesn't require a particular distribution channel or playtest for unrelated changes.

## Reproducibility and shared state

[Simulation, Determinism](https://box2d.org/documentation/md_simulation.html) (Box2D 3.2.0) explains how creation order and compiler options affect deterministic behavior. The manual limits its guarantee to the physics library. Where exact replay matters, control the initial state, ordered input, random choices, and environment. Compare application state across the builds covered by the claim. A repeat on one machine can't establish cross-platform agreement.

[Behavior Space](https://docs.netlogo.org/7.0.4/behaviorspace.html) (NetLogo 7.0.4) describes seed selection, repeated experiments, and computing summary statistics across repetitions. A recorded seed helps reproduce one run. To evaluate a claim about a distribution, vary seeds and specify the sampling plan, statistic, and uncertainty criterion. The documented examples don't set a suitable sample size for another project.

[Understanding networked movement](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine?application_version=5.6) (Unreal Engine 5.6) describes local prediction and corrections from a server that owns the movement result. For independently updated copies of a shared world, test late input and recovery against the agreed source of authority. A single local world needs no network protocol. Other designs can use different ownership rules.

## Asset integrity and capacity

The [glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) (Khronos, revision 2.0.1) defines units and references to external buffers and images. The [glTF validator](https://github.com/KhronosGroup/glTF-Validator) documents checks for embedded and referenced resources in its [README at revision 75f9f56](https://github.com/KhronosGroup/glTF-Validator/blob/75f9f56eb5ccfba7fd2dfb4f30aea046c4ca5a6c/README.md).

For imported content, an omitted dependency or incorrect scale can change rendering or collisions. Check the packaged asset in its actual consumer. Format validation alone can't establish visual appearance or contact behavior. A model that consumes only numerical inputs needs neither a scene nor a graphics format.

[Performance monitors](https://docs.godotengine.org/en/4.6/classes/class_performance.html) (Godot 4.6) documents separate memory counters and warns that some report zero outside debug builds. Where a scene or data set risks exceeding a memory limit, check the peak during a representative load. Confirm that the counter covers the memory pool and build under test before using the result.
