# Game/Sim

Identify who relies on the result and what makes it useful. A model time step advances simulated time. A real-time deadline limits how long an update can take. Determine whether a late update changes an outcome, delays delivery, or only affects presentation.

## Check scientific results against their intended use

For an offline river model, ask which estimates the analyst uses and what errors matter. Define units, initial and boundary conditions, the simulated interval, and acceptable errors in peak flow or arrival time. Separate input preparation, model calculations, and reporting where each can change the result.

If those steps form a shared prerequisite, run one small case from scenario input to reported values. Compare the result with a known solution to detect implementation errors. For a claim about a real river, [compare predictions with independent observations](https://standards.nasa.gov/standard/NASA/NASA-STD-7009) under relevant conditions. Vary the [time step](https://www.hec.usace.army.mil/confluence/rasdocs/rasum/6.6/performing-a-1d-unsteady-flow-analysis/model-accuracy-stability-and-sensitivity) to reveal numerical sensitivity. Add a runtime budget if completion time affects delivery or cost.

## Trace an action through the simulation

For a driving simulator, a useful first path takes one steering input through a state update to a visible response. Identify who samples inputs, advances vehicle state, and displays the scene. Specify which update receives an input and what happens when work falls behind.

If a late update affects control, use a `benchmark` to measure missed deadlines and [input-to-effect latency](https://docs.godotengine.org/en/4.6/tutorials/rendering/jitter_stutter.html) under representative load. Introduce a stall and check recovery against the agreed policy. If smooth motion matters, measure [frame pacing separately from simulation updates](https://docs.godotengine.org/en/4.6/tutorials/physics/interpolation/physics_interpolation_introduction.html). For an untimed puzzle, a `gherkin` scenario can check an action and the resulting board state.

If acceptance depends on steering feel, record the scenario and the driver's [playtest feedback](https://learn.microsoft.com/en-us/gaming/game-publishing/concepts/playtest) alongside the timing results. A latency measurement alone can't establish how the controls feel.

## Match reproducibility to the claim

For [deterministic replay](https://box2d.org/documentation/md_simulation.html), specify the supported builds and platforms. Replay the same initial state, ordered inputs, and any random seeds. Compare the promised state at checkpoints to locate the first divergence. For a [prediction based on random sampling](https://docs.netlogo.org/7.0.4/behaviorspace.html), vary recorded seeds across repeated runs. Use `stat_threshold` to compare the agreed statistic and uncertainty against the target.

If networked participants maintain separate copies of a world, define who owns each update and how peers [correct divergent state](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine?application_version=5.6). Delay an update and verify the resulting state on each device.

## Check imported assets and memory limits

If imported assets affect behavior or presentation, define supported formats, units, and dependencies. [Validate referenced resources](https://github.com/KhronosGroup/glTF-Validator) and load a representative asset from the shipped package. Check collision behavior for geometry changes. For a visual claim, use `visual_regression` to compare the rendered scene with an independently reviewed reference.

If a scene or data set risks exceeding a memory limit, measure [peak memory](https://docs.godotengine.org/en/4.6/classes/class_performance.html) while loading it. Confirm that the counter works in the tested build and covers the memory pool in question.
