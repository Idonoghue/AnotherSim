# 30. Baked against live

**29 December 2026.** The same planned, sloping town now goes through both renderers, with the same camera and sun. The first run showed live losing at edges and going soft in motion. Both are improved. What remains is almost all one shortcut, looked-up noise. With exact noise, live comes within 0.1 of baked.

The live frame times below are out of date: [31](31-faster-live.md) roughly halves them.

Run `node compare.mjs` in `experiments/buildings`, then open `out/compare.html` for the pictures under a slider. The first run packs the scenes, which takes a few minutes. Name scenes to run fewer: `node compare.mjs close wide`.

## How it works

* The referee is the slow tracer in [trace.mjs](../../experiments/buildings/trace.mjs), which the baker was written to match. It has its own flaws, so the table by surface also compares live directly with baked.
* Five views: three camera turns at zoom 5, and two different towns at zoom 4. [The page](../../experiments/buildings/compare-page.mjs) draws every picture in one browser session.
* Views line up within 0.07 of a pixel, so differences are not caused by a shifted camera.
* Each check changes one thing in the live renderer towards what the baker does. [The measures](../../experiments/buildings/compare-metrics.mjs) have their own tests: `node --test compare-check.mjs`.

The live renderer could only draw flat repeated blocks. [orbit-town.mjs](../../experiments/buildings/orbit-town.mjs) loads the baker's packs instead, with slopes, painted ground, and turned plants, cars and fences.

## Ground with height, and deeper trees

Added after the numbers under Picture were taken. On by default for planned towns in the live renderer only. The baker still paints flat ground.

* **Ground.** Both renderers painted colour onto a smooth 1 m mesh, and rock was a grey tint that faded in with slope. Now a map, drawn once from the same habitat rules, says how high grass, brush, rock and lumps stand at each spot. Each pixel's view ray is followed down through that layer, with a short second ray towards the sun. The code is in [relief.mjs](../../experiments/buildings/relief.mjs).
* **Grass is drawn as strokes.** Smooth clumps read as blobs. A random height for every pixel-wide spot, tried next, read as static: stems packed that tightly hide all but each other's tips. Now a separate pass draws each stroke with a root, a length of a few pixels, a bend shared with its neighbours, and a pale tip over a dark root. Strokes are about 1.5 m tall at zoom 5 and 3 m at zoom 4, far taller than real grass, because nothing shorter shows a direction. Reaching one view mid-turn at two different moments, grass differs by 3.3 a channel at 1080p and buildings by 4.6.
* **Edges taper.** Grass and brush can only climb so fast from the lowest ground nearby. Without that, tall grass beside a bare yard ended in a ragged dark wall.
* **Where flat meets cliff.** Rock and grass compete by height, so the edge is broken stone with turf between, not a blend. Grass hangs over the lip, and loose stones and brush gather at the foot.
* **Slopes** are lit as if they leaned 60% further than they do. This costs nothing measurable.
* **Trees.** The sky light map has a sample every 2 to 3.5 m, too coarse for the inside of a crown. Leaves and ground now also look at the depths of nearby pixels. Difference from the tracer on plants fell from 13.5 to 11.7. Baked is 12.4.

| Median frame, camera and sun moving | Before | Now |
|---|---:|---:|
| Zoom 5, 1920 × 1080 | 28.2 ms | 39.5 ms |
| Zoom 5, 1280 × 720 | 13.2 ms | 17.9 ms |
| Zoom 4, 1280 × 720 | 26.0–26.7 ms | 31.3–32.9 ms |

At 1080p the height layer is about 6 ms of the added time, the grass strokes about 3 and the trees about 2. This chip slows down sharply when one shader gets large: moving the rays into a small pass of their own saved 2 to 4 ms with the same picture.

Overall difference from the tracer rises from 10.2 to 12.0 with the height layer on. That is expected, because the tracer's ground is flat, so ground can only be judged by eye. The page's "Painted ground" row leaves the layer out, and so do the checks below it.

Still weak: mown lawns are only slightly less flat. Grass and brush do not cast shadows on buildings. The placed shrubs and boulders are still there, now standing in the grass.

## Picture

Average over the five views, before the ground and tree changes above. Difference is per colour channel, 0 to 255. "First run" is the live renderer before the edge and shadow changes.

| | First run | Now |
|---|---:|---:|
| Baked | 7.3 | 7.3 |
| Live, camera at rest | 11.4 | 10.3 |
| Live, mid-turn at 11.6° a second | 12.0 | 11.0 |
| Live with exact noise | 8.5 | 7.3 |
| Live with averaged edges | 10.1 | 10.0 |
| Live with exact seeds | 11.1 | 10.1 |
| Live with finer shadows | 11.1 | 10.2 |
| Live with finer sky light | 11.1 | 10.1 |
| Live with all five | 6.5 | 6.5 |

### What changed

* **Edges.** Each frame looks at a slightly different spot in every pixel and adds it to the frames before. The old rule threw those frames away wherever depth jumped, which is every outline. Now history counts if its depth is found anywhere in the 3 × 3 pixels around, and its colour is held to the range seen there. Roof lines are smooth and the bright specks in trees are gone.
* **Stillness.** With camera and sun at rest, the picture used to change by 2.8 to 4.8 a frame. Now it is 0.7 to 1.0.
* **Turning.** Fine contrast went from 61% to 72% of the tracer's. History is read with a bicubic filter, and counts for less while the view moves. It is still softer than at rest, at 90%, which matches baked.
* **Shadows.** The filter was about two pixels wide, though a shadow map texel is smaller than a pixel. It is now about half that. Doubling the map's resolution on top changes little.

### What is left

* **Noise moves things more than it spoils them.** The live renderer reads stains, dry grass and flower patches from one stored texture, so they appear in other places than in the baked town. Working the noise out exactly costs 10 to 21 ms a frame. If the live look is preferred, there is nothing to fix here.
* **Windows** differ from the tracer in both renderers. Live is much closer to baked there than either is to the tracer.

## Speed

Before the ground and tree changes above. Qualcomm Adreno X1-45. Every frame waits for the graphics card to finish.

| | Baked | Live |
|---|---:|---:|
| Frame, zoom 5, 1920 × 1080 | 3.7 ms | 28.2 ms |
| Frame, zoom 5, 1280 × 720 | 1.8–1.9 ms | 13.2 ms |
| Frame, zoom 4, 1280 × 720 | 1.8–1.9 ms | 26.0–26.7 ms |
| New view, camera turn or sun angle | 852–1,663 ms | none |
| Replacing the tallest building | 208–387 ms | not measured |

The baked frame is a full redraw of a still view. An unchanged baked frame costs less. The live frame has both the camera and the sun moving.

The edge and shadow changes cost 0.3 to 0.9 ms a frame here. In the [twelve collapses](28-orbit-disaster.md) at zoom 5 and 1080p, the median frame went up by 0.3 to 1.2 ms depending on the phase, so the times in that document are slightly low.

## Limits

Daytime only, zooms 4 and 5 only, with no fire, traffic or people. Numbers say how different two pictures are, and cannot say which looks better. One graphics card.

The comparison also exposed a bug: the live renderer kept drawing into an old shadow map if the map size changed within a session. Fixed in [orbit-gl.mjs](../../experiments/buildings/orbit-gl.mjs). Runs with a single size were never affected.
