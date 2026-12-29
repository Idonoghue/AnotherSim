# 31. A faster live renderer

**29 December 2026.** Planned towns now draw in about half the time, with the look the user approved left alone. Both 720p zooms fit in 60 frames a second. 1080p doesn't yet.

| Median frame, camera and sun moving | Before | Now | Now, not waiting for each frame |
|---|---:|---:|---:|
| `close`: zoom 5, 1920 × 1080 | 39.7 ms | 21.8 ms | 19.1 ms |
| `east`, `back`: zoom 5, 1280 × 720 | 17.6–18.0 ms | 9.7–9.8 ms | 8.1 ms |
| `wide`, `north`: zoom 4, 1280 × 720 | 31.1–33.2 ms | 15.1–16.0 ms | 11.9–13.3 ms |

Before is commit e62d89f. Both versions ran in turn on the Adreno X1-45, in headless Chrome. The [twelve collapses](28-orbit-disaster.md) at 1080p got faster too: the collapse median went from 27.8 to 22.0 ms at zoom 5 and from 34.7 to 25.4 at zoom 4.

**The price** is loading. A town took 0.1 s to load and now takes 4 to 6, nearly all of it finding visible triangles. At 1080p it also uses roughly 190 MB more graphics memory (worked out from texture sizes, not measured).

## Where the time went

Milliseconds a pass, from timers on the graphics card.

| Pass | 1080p before | 1080p now | Zoom 4 before | Main change |
|---|---:|---:|---:|---|
| Ground colour | 10.1 | 1.3 | 6.9 | Stored |
| Lighting | 7.2 | 4.0 | 3.7 | Split in three |
| City geometry | 6.4 | 2.7 | 10.8 | Fewer triangles, no extra stage |
| Height layer | 3.2 | 3.0 | 1.6 | |
| Grass strokes | 2.8 | 2.5 | 1.7 | |
| Averaging frames | 2.6 | 2.5 | 1.2 | |
| Shadow maps | 1.3 | 0.8 | 2.1 | No extra stage |
| Grading, sharpening | 1.2 | 1.2 | 0.5 | |

## What helped

* **Ground colour is stored.** It depends only on the place, yet was worked out for every pixel of every frame. Now it is drawn once into a map with 1.7 samples a pixel. Saved 9.0 ms a frame at 1080p and 6.4 at zoom 4.
* **One setting removed a hidden shader stage.** OpenGL and Direct3D disagree on which corner of a triangle supplies a flat value. Chrome appears to hide this with an extra stage on every draw. All three corners agree here, so the renderer asks for Direct3D's rule. At zoom 4 the city pass went from 6.4 to 3.7 ms and shadow maps from 2.1 to 1.2.
* **Only triangles that can be seen are drawn.** The camera's tilt never changes, so from any eighth of a turn only 25–31% of a building's triangles can show, and 49–67% of a plant's. [seen.mjs](../../experiments/buildings/seen.mjs) lists them for each model and direction. Saves 2.5 ms at zoom 4 and 1.5 at zoom 5, measured after the setting above.
* **Lighting is three small shaders**, for ground, leaves and the rest, chosen by the depth test. 7.1 to 4.9 ms at 1080p. Leaving out the shadow map for falling buildings where nothing can fall took it to 4.0.
* **Small ones, 0.1 to 0.6 ms each:** buildings upload their position once, the camera draws ground in 64 m squares, and the strokes and rock ledges skip work that can't show.

## What did not

* **Skipping triangles that face away:** slower (11.5 against 10.7 ms), and it changed the picture, because triangles are not wound consistently.
* **Front-to-back drawing and hiding what is behind buildings to save pixels:** not built. Drawing the whole city into one pixel cost 10.8 of 11.1 ms, so pixels were never the problem.
* **Sharing corners between triangles:** 0.1–0.25 ms, not worth the loading time.
* **A smaller colour format:** no gain, and slightly different colours.
* **Reading rounded depth when averaging frames:** saved 0.2 ms, but glass flickered more in a turn. Undone.

Not tried: tracing height or strokes at lower resolution, or trimmed lists for the shadow maps. The first could change the look, so it needs the user's eye.

## Is the picture the same?

Difference from the approved version, 0 to 255 a channel. Shimmer is how far apart two mid-turn arrivals at the same view are.

| View | At rest | Visibly off | Shimmer before | Shimmer now |
|---|---:|---:|---:|---:|
| `close` | 0.34 | 0.06% | 2.82 | 2.74 |
| `east` | 0.29 | 0.04% | 2.68 | 2.61 |
| `back` | 0.25 | 0.04% | 2.74 | 2.67 |
| `wide` | 0.58 | 0.14% | 4.25 | 4.10 |
| `north` | 0.50 | 0.13% | 3.69 | 3.54 |

Plants alone shimmer up to 1% more at zoom 4. In the disaster scene, stills match apart from a few stray pixels.

One version along the way drew wrong pictures at more than twice the speed, but only when each frame was waited for. The sorting pass wrote depth and nothing else, and giving it a colour target cured it. It looks like a driver fault. `speed.mjs pictures` now checks for this.

## Measuring

`node speed.mjs <scene> profile`, `time` or `pictures`, in `experiments/buildings`, after `compare.mjs` has made the packs. It compares the working files with the last commit. Two towns loaded at once run short of graphics memory and make both look slow, so give each variant `"own": {}` when the town loader differs.

## For building on it

* **Setting that must be on:** `WEBGL_provoking_vertex`, first corner. `district()` sets it for the whole context. Anything that draws without calling `district()` must set it too.
* **Visible triangles.** `loadTown()` calls `trim()` once for each model: 32 small pictures from all around, read back, about 22 ms each on average. The result is one index buffer with eight ranges, for the camera's turn less the object's own. Buildings are looked at with 2 times the screen's pixels a metre and plants with 5. Lists depend on the camera's tilt and the finest zoom used. They are kept in memory only, not in the pack.
* **Ground squares.** `squares(64)` makes a mesh for each square, at 1 m steps, within the circle the camera can turn in. The larger squares for shadow and sky are separate. At zoom 5 both are 64 m.
* **Adding or removing a building while running is not supported yet.** It would need:
  * The building's mesh, visible list (or draw it whole until that is ready), entry in `batches`, and entry in the shadow casters. The three shadow maps then catch up over about 20 frames.
  * Its materials and position in the `mats` texture, which has a fixed size and holds positions after all materials.
  * The sky light volume, which is only ever built whole.
  * The ground cover and colour maps, if the ground around it changed. `reliefMap()` only draws them whole, though nothing in them reaches further than a few metres.
  * Ground squares only if the land itself changes shape.
* **What still grows with the town:** every object is tested against the view every frame, with no grid. All buildings in a pack are loaded, wherever they are. All shadow casters are redrawn every ten frames. Loading grows with the number of different models. Limits are 65,536 objects and 16.7 million material slots.
* **What grows with the view instead:** the colour map, capped at 6,144 samples a side (108 MB at 1080p), the cover map, and the sky light. All are centred on a camera that turns in place. A camera that moves needs them in tiles.
