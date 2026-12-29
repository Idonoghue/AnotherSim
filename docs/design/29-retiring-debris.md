# 29. Retiring debris during a collapse

During [twelve simultaneous collapses](28-orbit-disaster.md), full-detail rendering throughput rose from 40.0 to 45.5 fps up close and from 33.5 to 36.9 fps in the wide view. The improvement comes mostly after impact. At the start of the collapse almost every piece can still affect a pixel or a shadow.

## What changed

The [motion shader](../../experiments/buildings/fx-gl.mjs) already shrinks pieces to zero after they land. Previously the renderer kept drawing every triangle until a common eight-second timeout. The camera, sun and the baked-town depth pass now use the same surviving indices.

* A second entry point runs the same motion code once for each new group of falls. It reads back one deadline per piece in a single GPU transfer. A piece expires after its staggered start, release, flight, 0.25 s rest and 0.7 s shrink. The cutoff adds 1/120 s for rounding. Invalid times leave the piece active. This introduces one synchronization at the onset of a group. That work is included in the timings.
* The [index compactor](../../experiments/buildings/debris.mjs) retains the order and winding of complete triangles. The largest building has 278,982 falling triangles. Rewriting a whole building at once caused a 42.2 ms frame in the wide view. Updates now scan at most 98,304 triangles per frame in chunks of at most 49,152. Deferred updates leave some zero-area triangles in the draw list. Each building stops drawing immediately after its final deadline.
* A fall owns its temporary index buffers, so another instance can use the same source mesh. Pose slots, shadow extent and the original event lifetime stay stable until cleanup. The camera still sees the original rubble models, smoke, flames and architectural detail.

## Distance from 60 fps

The hardware is a Qualcomm Adreno X1-45 running WebGL 2 in headless Chrome via ANGLE and D3D11. Both views used the same 1920 × 1080 output, 14,087-building layout, full orbit, sun trajectory, twelve incidents, 16,435 moving pieces and original material and lighting shaders. Both configurations kept the same static shadow sampling rate in simulation time. There was one full run per configuration.

The [stream test](../../experiments/buildings/orbit-page.mjs) advances the scene at 60 steps per simulated second and drains the GPU after every 30 distinct frames. This allows the CPU and GPU to overlap. Throughput is total frames divided by total elapsed render time, with no waiting for display refresh. It excludes startup, the game simulation, recording and presentation.

| Interval | Close before | Close after | Wide before | Wide after |
| --- | ---: | ---: | ---: | ---: |
| Burning, 0–17 s | 62.18 | 62.45 | 44.63 | 45.21 |
| Early collapse, 17–21.5 s | 41.85 | 43.15 | 34.21 | 34.82 |
| Late collapse, 21.5–25 s | 37.76 | 48.81 | 32.72 | 40.05 |
| All falling debris, 17–25 s | 39.96 | 45.45 | 33.54 | 36.93 |
| Aftermath, 25–31 s | 47.37 | 47.94 | 40.26 | 40.33 |
| Whole orbit, 0–31 s | 51.64 | 54.07 | 40.34 | 41.81 |

Over the falling interval, the average render cost is now 22.0 ms close and 27.1 ms wide. Reaching the 16.67 ms target requires another 5.3 ms close or 10.4 ms wide, approximately 24% and 38% of the remaining work. The slowest half-second intervals in the optimized run were 40.9 and 33.2 fps. No half-second block during collapse reached 60 fps. The small changes outside the collapse give an indication of run-to-run variation. Retirement is inactive there.

## Cross-check with a GPU drain every frame

The existing `time` test steps the scene at 30 Hz and waits for GPU completion every frame. This slower submission method is useful for locating long frames. The close view submitted about 141 million debris triangles to the camera over the eight-second event, down from 248 million. The moving shadow pass avoided the same work. During these runs, the final partial chunk could linger until the next scheduled update. The final implementation checks the last deadline first.

| 1080p test | Median during falls | 95th percentile | Worst | Over 33.33 ms |
| --- | ---: | ---: | ---: | ---: |
| Close before | 27.3 ms | 30.5 ms | 30.9 ms | 0 |
| Close after | 24.7 ms | 27.9 ms | 29.5 ms | 0 |
| Wide before | 34.0 ms | 35.9 ms | 36.3 ms | 151 |
| Wide after | 31.8 ms | 35.3 ms | 36.6 ms | 58 |

The [paired GPU check](../../experiments/buildings/orbit-check.mjs) runs at 60 Hz. It inspects all nine entries of each retired transform and compares the final RGB image against a second draw using every index. Both draws see the same simulation state, camera jitter, previous opaque history and light direction. The reference also rebuilds the live shadow map from all triangles. An explicit GPU barrier before each comparison keeps timing differences between repeated draws out of the check.

Both zooms matched exactly across 188 paired frames each, including 97 frames during the eight-second fall. Each run inspected 7,905,235 piece transforms, of which 3,623,884 were beyond their cutoff. All of those had zero extent. The separate baked-town test also completed twelve simultaneous falls using the shared drawing path.

## Where the remaining time goes

Early in the fall, the GPU profile attributes about 6.3–6.5 ms to moving geometry across the camera and shadow passes. At 23 s in an initial retirement run those two passes took about 0.2 ms combined. Even then, lighting costs roughly 8–9 ms, surrounding geometry costs about 4–5 ms close or 9–11 ms wide, and close-view smoke can reach 5 ms. These are per-pass timer queries in separate profiling runs.

The next high-value tests are caching the material evaluation independently of directional light, conservative visibility rejection for entire groups of static geometry, and reducing transparent smoke overdraw. Two trial shortcuts were discarded. Skipping the far sides of closed boxes changed edge pixels, and regrouping fire lights changed some shader results. Neither is active in these measurements.

## Reproduce

In PowerShell from `experiments/buildings`, with Node and Chrome installed, use the same city pack for every run. Leave `LAND` unset. The runner writes samples and validation details under the ignored `out` directory.

```powershell
node --test render-check.mjs
node orbit-pack.mjs 40
$env:LIMIT = '300'
foreach ($zoom in 5, 4) {
  $env:ASK = 'tag=full-&retire=0'
  node gpu-run.mjs orbit stream $zoom
  node gpu-run.mjs orbit time $zoom
  $env:ASK = 'tag=live-'
  node gpu-run.mjs orbit stream $zoom
  node gpu-run.mjs orbit time $zoom
  node gpu-run.mjs orbit verify $zoom
  node gpu-run.mjs orbit profile $zoom
}
Remove-Item Env:ASK, Env:LIMIT
```

The optional `profile` mode requires WebGL timer queries. Both experiments enable retirement by default. Set `retire=0` on the orbit runner to retain every index for comparison.
