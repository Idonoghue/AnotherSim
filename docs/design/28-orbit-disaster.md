# 28. Twelve collapses under a moving sun

For the follow-up on retiring settled debris and testing 60 Hz throughput, see [Retiring debris](29-retiring-debris.md).

The [district experiment](27-rendering-a-district.md) held the view still. Here the camera turns continuously through 360° in 31 seconds while solar azimuth advances 26.35° and elevation rises 6.51°. At 17 seconds all twelve burning buildings begin falling together. The same laptop can render this sequence inside a 30 Hz budget at 1080p up close and at 900p farther out. The wider 1080p view exceeds the budget around impact. There is little margin for simulation work on the slowest frames.

Live WebGL 2 is the default for the building GPU runner. From `experiments/buildings`, run `node gpu-run.mjs` to generate `out/orbit.bin` if missing and render the equivalent of `orbit stills 5 1920 1080`. This shortcut always uses the orbit pack, even if LAND is set. Run `node orbit-pack.mjs` to rebuild after changing the generator. Explicit `land` and `fire` commands retain the [original baking path](../../experiments/buildings/town-gl.mjs).

The timings come from headless Chrome on the Qualcomm Adreno X1-45 through ANGLE and D3D11. Each row is a single run.

## What actually runs

* The [generator](../../experiments/buildings/orbit-pack.mjs) fills 40 × 40 flat blocks with 14,087 buildings. It combines frontages from 40 templates, sharing meshes between sites. The 409 assets include streets, parks, damage stages and debris. Drawing every intact site plus its street furniture would submit 98.58 million triangles.
* A fixed pivot lets the [loader](../../experiments/buildings/orbit-city.mjs) keep the whole layout but upload only meshes needed around the orbit. It keeps tall offscreen shadow casters. Per-frame frustum tests use projected lot bounds. The twelve incident sites always enter the event pass. Lot counts describe submissions, including occluded buildings. They exclude parks, parking lots and streets.
* Six offices, three walkups, two modern buildings and a shop group ignite on both sides of the central street. These are twelve separate sites. Together they have 16,435 independently transformed pieces and 1,028,550 falling triangles. The runner checks that twelve falling meshes are present throughout the 135-frame collapse window, that all twelve rubble piles appear and that the flying geometry retires.
* The [renderer](../../experiments/buildings/orbit-gl.mjs) updates the 2048² shadow map for the affected sites every frame. Their intact meshes never enter the surrounding city's three 4096² maps. Two completed maps bracket the current light direction while ten groups of casters build the next one. This relies on a predictable sun path. The angle between successive samples is about 0.28° in azimuth.
* The [lighting pass](../../experiments/buildings/orbit-shaders.mjs) evaluates procedural materials once per visible pixel. The original material coordinates follow each spinning shard. Opaque surfaces reuse depth-checked history. Debris skips that history. Flames and reduced-resolution smoke composite afterward. The cheaper foliage setting and cached noise remain enabled. No architectural detail was flattened for these runs.

## Synchronized frame cost

Each configuration runs the same 930-frame path twice at fixed simulation steps of 1/30 s. The control keeps all buildings intact and still updates the camera and both kinds of sun shadow. The disaster adds ignition, damage, collapse, dust and persistent rubble. One readback forces GPU completion after each frame. The measurements include the JavaScript updates, draw submission, GPU work and synchronization. They exclude model generation, setup, recording, display presentation and the rest of a city simulation.

| View | Control median | Disaster median | Disaster p95 | Worst | Over 33.33 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Close, 1920 × 1080 | 14.9 ms | 21.1 ms | 29.2 ms | 33.3 ms | 0 / 930 |
| Wide, 1920 × 1080 | 23.5 ms | 28.3 ms | 34.8 ms | 37.5 ms | 167 / 930 |
| Wide, 1600 × 900 | 20.2 ms | 24.6 ms | 31.4 ms | 32.8 ms | 0 / 930 |

The wider view covers four times the ground area. During collapse, the median camera pass submitted 80 sites and 2.09 million triangles up close, or 266 sites and 4.02 million triangles in both wide runs. The respective peaks over the full sequence were 85 and 278 sites. Shadow draws are additional work. Keeping the same view at 900p reduces pixel work by 31% while retaining the geometry.

| Phase | Close 1080p median / p95 | Wide 1080p median / p95 | Wide 900p median / p95 |
| --- | ---: | ---: | ---: |
| Burning, 0–17 s | 18.4 / 22.2 ms | 26.8 / 29.7 ms | 23.1 / 26.3 ms |
| Collapse, 17–21.5 s | 26.4 / 27.1 ms | 33.5 / 34.6 ms | 30.1 / 32.0 ms |
| Dust, 21.5–28 s | 26.8 / 30.4 ms | 32.9 / 35.9 ms | 29.6 / 31.7 ms |
| Smouldering, 28–31 s | 22.4 / 23.7 ms | 28.2 / 29.0 ms | 24.8 / 26.3 ms |

At 1080p the matched control during collapse took 15.0 ms close and 22.9 ms wide. The incident added 11.4 ms and 10.6 ms respectively. The worst frames came around 24–25 seconds, when moving shards, rubble and dust overlap. Even the close run exceeded the 16.67 ms budget for 60 Hz on 928 of the 930 disaster frames.

All 167 over-budget wide 1080p frames occurred while the twelve falling meshes were active. Within the dust phase, the 106 frames that still draw shards had a median of 34.6 ms and 4.17 million camera triangles. The 89 subsequent frames with dust and no shards had a median of 29.5 ms and 3.20 million triangles. The viewpoint and particle load also change across this boundary. A useful follow-up would retire settled groups of shards from both camera and shadow passes, then compare identical angles before reducing facade detail.

## Additional measurements

The memory, shadow interval, paced and still-image comparisons below used an earlier revision in the same testing session. The final synchronized runs and recordings also correct the material projection on spinning debris. The correction rotates the normal used to choose brick and scorch coordinates back to the surface's rest orientation while retaining the current normal for lighting.

## Wall-clock check

In a separate [paced run](../../experiments/buildings/orbit-page.mjs), the renderer requested one frame every 33.33 ms and polled the previous GPU fence at each timer callback. All three runs finished the 31 s orbit within 18 ms of schedule. Each had at most one unfinished frame at a check. The measured clock includes waiting for the next tick. It excludes physical presentation.

| View | GPU still busy at next check | Of those, checks less than 33.33 ms apart | Timer lateness p95 |
| --- | ---: | ---: | ---: |
| Close 1080p | 48 / 930 | 48 | 11.5 ms |
| Wide 1080p | 176 / 930 | 153 | 11.0 ms |
| Wide 900p | 105 / 930 | 101 | 11.6 ms |

A late callback shortens the next interval when keeping to a fixed schedule. This can leave an otherwise fast frame unfinished at the next poll. Conversely, a late poll gives the GPU extra time to finish. These counts show pacing risk and cannot determine the number of dropped frames on a monitor.

## Geometry and shadow costs

Indexing identical static corners, including the material and seed, lowered the complete pack from 269.7 to 166.8 MB. The [indexer](../../experiments/buildings/debris.mjs) preserves triangle order and winding. Local GPU geometry went from 195 to 119 MB close and from 225 to 136 MB wide. The twelve falling meshes already used indexed geometry in both cases. The reduction saves memory. It did little for speed here.

| Wide 1080p variant | Collapse median / p95 | Dust median / p95 | Frames over budget |
| --- | ---: | ---: | ---: |
| Unindexed surroundings, ten steps | 31.9 / 33.7 ms | 31.9 / 34.7 ms | 77 |
| Unindexed surroundings, twenty steps | 31.6 / 34.0 ms | 31.7 / 34.7 ms | 69 |
| Indexed surroundings, ten steps | 33.1 / 35.2 ms | 32.4 / 34.7 ms | 127 |

The indexed run was a little slower at this zoom. The 20-step experiment buys little while doubling angular separation between the two static shadow samples. The default keeps the compact geometry and ten-step lighting. Across twelve matching 1080p close stills before and after indexing, the mean absolute RGB difference was 0.039 on a 0–255 scale. One late frame accounted for most of it, with a maximum channel difference of 143. Repeat captures of the same build also varied slightly. Treat pixel differences as an observation across runs, without attributing all of them to indexing.

Geometry is only part of the footprint. There are three large depth maps plus a local one, a visibility buffer, two floating-point history textures, effects and post-processing targets. The two precomputed sky volumes together cost another 79 MB close or 46 MB wide, with coarser cells for the wide view. Setup from an in-memory pack through shader warm-up took 4.6 s close and 5.3 s wide in the final 1080p runs. It includes volume preparation. Both views still have appreciable startup work.

## What a flat facade would lose

A facade can store brick colour, mortar, staining and material response while the shader still lights it at the current sun angle. A normal map can turn the local highlight. A flat wall by itself has no projecting platform to block the sun, expose a railing in silhouette, or create a gap between wall and stair as the camera turns. A painted shadow stays fixed.

The [isolated check](../../experiments/buildings/escape-check.mjs) uses the kit's [fire escape](../../experiments/buildings/parts.mjs) with four landings, 672 triangles and a 1.1 m projection. Both images show the steel with the same camera and sky lighting. Only its participation in the direct shadow pass changes. Under the two endpoint sun directions, the shadow sweeps across the windows and brick. In a strip beyond the steel's projected edge, 31,642 pixels darkened by more than 12 red-channel levels initially and 8,771 at the end. This magnified 640 × 592 check uses the incident's shadow texel size and filter. These counts apply to the test wall only.

Keep projecting landings, steps, balconies and deep reveals as geometry close up. At distance, try a coarser shadow-casting mesh and retain the silhouette where it is visible. Test the simpler shape from a grazing angle. Even the existing maps sample roughly 11 cm per texel on the affected sites and 20 cm in the wide surroundings. An 8 cm rail can soften or disappear while a landing still casts a clear moving shadow.

## Scope and next tests

The baked town supports planned lots, sloping ground, plants and zooms 1–5. Live orbit currently supports zooms 4 and 5. It uses daytime lighting throughout, including for smoke and post-processing. The baked fire scene also supports night. For a visual comparison, render the same district with matching camera, sun and incident timing. Check fine railings, foliage and newly exposed edges in motion, since live temporal filtering and the baker's supersampling can resolve those differently. The debris retirement checks compare two versions of the same renderer.

This proves a continuous yaw sweep at 45° pitch, with a predictable daytime sun path. This city uses repeated assets on flat streets. It has no moving traffic, agents, simulation tick, streaming across the map or interactive camera input. The twelve fracture meshes are prepared in advance. Sky occlusion switches between precomputed before and after fields 1.6 s after fracture, so ambient light can change abruptly. Direct shadows continue to follow the falling surfaces. Low sun near sunrise or sunset would require greater caster reach and a different shadow coverage test.

A practical next step is to keep full geometry near incidents and spend less on distant buildings, then retest while crossing into new blocks. The 900p result makes a temporary resolution change worth testing during a busy wide shot. A full game needs additional headroom for simulation and presentation.

## Reproduce

Use PowerShell in `experiments/buildings` with Node and Chrome. Leave `LAND` and `ASK` unset for the defaults. The [runner](../../experiments/buildings/gpu-run.mjs) puts JSON including per-frame samples, PNGs and WebM files in the ignored `out` folder. A tag keeps runs at the same zoom separate.

```powershell
node --test render-check.mjs
node gpu-run.mjs check
node gpu-run.mjs orbit escape
node orbit-pack.mjs 40
$env:LIMIT = '240'
node gpu-run.mjs orbit time 5
node gpu-run.mjs orbit time 4
node gpu-run.mjs orbit pace 5
node gpu-run.mjs orbit pace 4
$env:ASK = 'tag=small-'
node gpu-run.mjs orbit time 4 1600 900
node gpu-run.mjs orbit pace 4 1600 900
Remove-Item Env:ASK
node gpu-run.mjs orbit stills 5
node gpu-run.mjs orbit stills 4
node gpu-run.mjs orbit film 5
node gpu-run.mjs orbit film 4
Remove-Item Env:LIMIT
```

For the unindexed variant, generate with `node orbit-pack.mjs 40 --unindexed`. Use `$env:ASK = 'tag=slow-&interval=20'` for the longer static shadow cycle. Restore the default pack and clear the override after comparing. Each 39-second recording contains the timed orbit plus eight seconds to see the rubble as dust settles. The encoder receives all 1,170 frames offline at 30 frames per second. Playback speed is independent of rendering performance.
