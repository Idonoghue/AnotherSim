# Rendering a district

**28 December 2026.** The biggest savings came from avoiding repeat work. A full HD town bake took about 1.45 seconds on the development laptop, down from 2.32. Twelve buildings burning together required 64 jobs for the collapse instead of 252 separate jobs. The collapse still sometimes missed the 16.7 ms frame budget.

## What was measured

Headless Chrome, WebGL2 on ANGLE / Direct3D 11, Qualcomm Adreno X1-45. The reference is the original renderer at `7caff81`. Both versions used the same packed inputs and camera. The land test warms the shaders, discards the pictures and times filling the view again. This excludes the planner, mesh construction, initial driver compilation and disk I/O. The revised test includes any subsequent uploads required by a cache miss.

| Work | Original | Revised |
|---|---:|---:|
| Zoom 5, 1920 × 1080, 141 pictures | 2,317 ms | 1,447 ms |
| Zoom 5 draft | 837 ms | 546 ms |
| Zoom 5, redraw all visible tiles from the atlas | 3.1 ms | 3.3 ms |
| Zoom 5, unchanged frame, median | 5.6 ms | 0.8 ms |
| Zoom 5, replace the tallest building, all work together | 536 ms | 350 ms |
| Same change, elapsed time when spread across frames | 1,924 ms | 1,463 ms |
| Zoom 3, 1100 × 700, another rotation, 51 pictures | 1,442 ms | 974 ms |
| Zoom 3 draft | 623 ms | 359 ms |

Timings vary. The close view used 223 buildings and 7,021 plant instances. The wide view used 257 buildings and 23,882 plant instances. The close figures above come from consecutive runs. Another pair gave 2,271 and 1,498 ms for the full bake. The original tall building also finished in 1,204 ms in one run. A small synchronous rebuild took 657 ms once, versus 116–124 ms in two other runs. There is no consistent improvement to every latency.

The revised scrolling tests at 480 and 960 pixels per second found no holes or missing buildings in 27 and 13 sampled frames at either zoom. There were still slow frames. At zoom 5 the repeat run went over 16.7 ms on 4 of 271 and 2 of 136 frames. Pan timing includes filling the newly visible edge. A forced redraw still costs about the same.

### City size

[The CPU test](../../experiments/buildings/render-scale.mjs) holds the view and lighting neighbourhood fixed. It times finding the visible pictures and preparing one building, with one plant per building and GPU calls stubbed out. It measures the cost of looking up a small part of a large city. Only the separate GPU runs above draw real geometry.

| Buildings | Original median | Revised median | Revised index setup |
|---:|---:|---:|---:|
| 1,000 | 0.173 ms | 0.136 ms | 6 ms |
| 10,000 | 1.124 ms | 0.152 ms | 24 ms |
| 100,000 | 7.301 ms | 0.135 ms | 215 ms |

[Town](../../experiments/buildings/town-gl.mjs) indexes building bounds on the ground and in projected tiles. It also groups plants by location and distant buildings by owner cell. Exact intersection tests and original draw order still decide the result. Setup grows with the city and needs repeating for a different projection. The index assumes fixed lot bounds while buildings change state.

## Fire and collapse

The old `many` control repeated the draws of one burning building. The new `events` control uses separate burned models, windows, roofs, shatter geometry, particle emitters and rubble. All start together. Each run uses the same 17-second warning and a 1920 × 1080 view. Frame times include a forced GPU completion. P95 is the 95th percentile of the first 4.5 seconds after the swap.

| Buildings | Falling triangles | Jobs without → with batching | Rubble ready in | Median collapse | P95 | Over 16.7 ms |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 65,054 | 30 → 30 | 1.83 s | 10.8 ms | 14.0 ms | 7 / 253 |
| 4 | 106,765 | 69 → 31 | 2.09 s | 11.8 ms | 21.5 ms | 34 / 246 |
| 12 | 549,614 | 252 → 64 | 4.28 s | 14.7 ms | 28.2 ms | 43 / 238 |

The 12 buildings fell at 17 seconds. Their fire took 10.9 ms median for the first eight seconds and 11.4 ms for the rest. The worst fire frame took 49.6 ms and the worst collapse frame took 35.9 ms. A previous run measured 14.5 ms median and 26.8 ms at P95 during the collapse. The first implementation of the 12-building test, before optimizing debris and effects, took 24.9 ms median.

The original renderer could only run one real event. Two runs of the original single collapse measured 9.4 and 10.5 ms median, with 10.4 and 15.4 ms at P95. The revised single collapse took 10.8 ms median. There is no measured single-collapse speedup.

- [Blaze](../../experiments/buildings/blaze.mjs) prepares future states separately from visible ones. The first three burn pictures share coverage, sun and sky when the atlas has room. Each still appears at its own time. After the last colour swap, the two roof changes and the district update can be prepared before the fall.
- [Town](../../experiments/buildings/town-gl.mjs) combines the dirty ground rectangles per cell and schedules each affected neighbour once. [Baker](../../experiments/buildings/store.mjs) holds the results until the group is ready. At the swap, each falling building takes its old tiles in one instanced draw. Its rubble appears at its own impact time.
- [Debris](../../experiments/buildings/debris.mjs) shares identical corners within a shard. [Fx](../../experiments/buildings/fx-gl.mjs) computes one transform per shard, 6,147 in the district test, and uses it for both camera and shadow. The group shares one shadow map and up to 16 lights. Smoke and flames share bounded particle buffers. The demo frees the damaged and shattered meshes after the fall.
- **Quality tradeoff.** With more than four events, smoke renders at one third of the width and height instead of one half. Newly exposed interior faces use their base material with scorching and light, skipping fine procedural texture. Visible exterior surfaces still sample their original baked pictures. Set `crowded=0` to force the detailed path, which draws depth first to avoid shading hidden floors.
- The experiment models one group starting together. It does not simulate spread, independent disasters on different clocks, collision between buildings or distant-zoom fires. The light budget, shared shadow resolution and finite particle buffers limit visual detail as more events are added. A sudden disaster without the warning would still have to wait for the pictures.

### Which passes mattered

[The profiler](../../experiments/buildings/fire-page.mjs) advances at a fixed step, drains the baker outside the samples and measures eight repeats at each scene time using disjoint timer queries. These numbers isolate GPU costs. They exclude scheduling and main-thread work.

At 0.6 seconds into the 12-building fall, shading the debris took 15.7 ms. A depth pass costing 1.62 ms reduced shading to 7.83 ms. The crowded path took 5.07 ms for debris without the extra depth pass. Other large costs were the lit town at 4.09 ms, the shadow at 1.59 ms, smoke at 1.54 ms and final grading and sharpening at 1.24 ms. Computing all shard transforms took 0.05 ms. At 12 seconds smoke alone still cost 3.67 ms.

## Baking and memory

- [The loader](../../experiments/buildings/town-data.mjs) reads typed views of one packed buffer. Building meshes upload on first use. A 128 MiB least-recently-used cache trims between recipes so a large active recipe can exceed it temporarily. The limit covers ordinary building meshes. Ground maps, plants, temporary effect geometry and the packed input are additional. A 96 MiB experiment caused 977 evictions on the close test. The 128 MiB run needed none.
- [The GPU baker](../../experiments/buildings/gpu.mjs) packs 16 sky projections into a single depth target. Its sky depth samples use 16 bits, down from 24, which can slightly change occlusion along edges. It reuses the same light maps and prepared meshes across parts, rejects casters outside the sun projection, combines neighbour prisms into position buffers, and shares terrain indices. Full bakes keep the existing direction counts, surface samples and 64-bit tile format.
- The baker pipelines up to six outstanding tile masks. A fresh pixel pack buffer per mask avoids an ANGLE failure seen when reusing differently sized buffers. The static frame cache checks camera, lighting, atlas changes and reuse of the output by a different draw. Moving views can also reuse the instance list between tile crossings.
- Zoom 5 still used 69.6 MB for the initial atlas contents. Extra sky storage increased scratch space from 110.9 to 119.3 MB. Recycled sheets held roughly 44–48 MB after scrolling, up from 30 MB. The 12-event pack fell from 262 to 230 MB after indexing debris. Generating all the models and packing the revised district took about 12 seconds on one run. Loading a full packed city and compiling shaders still cost seconds.
- The district run used 61.5 MB for temporary damage and fall geometry in addition to a peak of 114 MB in the building cache. After the last fall ends the demo retires one event's temporary GPU resources per frame. This keeps the rubble available and avoids deleting all 12 sets of buffers in one frame. It still retains the packed input on the CPU.
- **Next measurements.** Stream packed geometry by cell and run model generation outside the rendering thread. Track resident bytes separately for transient meshes and pooled sheets. For busy frames, measure light lists per screen tile and reduced smoke overdraw first. Retest with a normal asynchronous frame loop and on other GPUs. The current synchronized timings cannot establish a sustained frame rate on other machines.

## Visual checks

Both saved drafts matched the original exactly. Mean absolute RGB differences were 0.00036 at zoom 5 and 0.00140 at zoom 3 on a 0–255 scale. The largest individual differences were 5 and 8. Across twelve 1280 × 720 stills of the single fire, the worst frame mean was 0.143. Individual moving pixels can differ much more around debris edges. The six-kit immediate-versus-synchronized GPU check reported zero differences for both sprites and live geometry.

## Reproduce

Run these commands in PowerShell from `experiments/buildings`. They require Node and the installed Chrome used by [the existing runner](../../experiments/buildings/gpu-run.mjs). Generated packs and screenshots stay in the ignored output directory. Use the same binary to compare code revisions.

```powershell
node --test render-check.mjs
node render-scale.mjs
node gpu-run.mjs check

$env:LIMIT = '240'
$env:LAND = 'fire'
$env:EVENT = '385,285'
$env:EVENTS = '1'
node odd.mjs pack knoll falk organic 5 1920 1080 376 306
node gpu-run.mjs land
node gpu-run.mjs fire time 1920 1080 day

$env:LAND = 'district12'
$env:EVENTS = '12'
node odd.mjs pack knoll falk organic 5 1920 1080 376 306
$env:ASK = 'events=12'
node gpu-run.mjs fire time 1920 1080 day
node gpu-run.mjs fire profile 1920 1080 day
$env:ASK = 'events=4'
node gpu-run.mjs fire time 1920 1080 day
$env:ASK = 'events=1'
node gpu-run.mjs fire stills 1280 720 day

Remove-Item Env:EVENT, Env:EVENTS
$env:TURN = '1'
$env:LAND = 'farview'
$env:ASK = 'tag=far-'
node odd.mjs pack knoll falk organic 3 1100 700 376 306
node gpu-run.mjs land
Remove-Item Env:ASK, Env:TURN, Env:LAND, Env:LIMIT
```

Legacy single-event packs still work. For the CPU baseline, run the same [scale script](../../experiments/buildings/render-scale.mjs) alongside the original modules. The [automated checks](../../experiments/buildings/render-check.mjs) cover all rotations and zooms, clipping, batch tile coverage, staged lighting and swaps, debris indexing, geometry growth, cache invalidation and mesh eviction.
