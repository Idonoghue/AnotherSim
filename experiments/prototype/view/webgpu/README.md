# Trial: would WebGPU draw the woods a third quicker?

**No.** On the ASUS (Adreno X1-45, driver 31.0.112.0, Chrome 159) it draws the same shapes 1.7 to 2.6 times slower than WebGL2, and Chrome and Edge don't offer it on this card at all. Nothing in the game uses this folder. Measured 30 December 2026.

## Is it there?

`navigator.gpu` exists, but `requestAdapter()` gives null in Chrome 159 and Edge 159, with and without a window. chrome://gpu: "Blocklisted by vendor/device/driver string pattern on Qualcomm Windows". Edge's page names no reason. With `--enable-unsafe-webgpu` both give the card, through Direct3D 12, with `timestamp-query`, `indirect-first-instance`, `shader-f16` and `subgroups`. All that follows was measured in Chrome with that flag, which no player has.

## The shapes of Stennet, June, 1920 x 1080

Median ms on the card, by its own timer; three rounds of two runs of 20 frames, in turn. In brackets: how far two runs of the same thing lay apart, median and at most.

| | 5 px a metre | 0.87 px a metre |
|---|---|---|
| triangles, of them trees | 3.11 M, 2.52 | 4.18 M, 3.88 |
| WebGL2, as the game does it | 15.8 (0.1, 0.1) | 15.0 (0.1, 0.1) |
| WebGPU, the same list | 27.0 (0.4, 0.8) | 39.3 (4.9, 10.2) |
| WebGPU, leaf cards sifted in a compute pass, drawn indirectly | 28.8 (0.4, 0.6) | 40.7 (1.9, 2.4) |
| of that the compute pass | 1.9 | 3.1 |

By the clock, frames sent one after another: 16.4, 27.3, 29.7 and 15.7, 41.0, 41.3. The game's own pass took 15.5 and 15.5 the same evening.

First start, shaders the driver has never seen, four new browsers, ms: compiling 57 to 72 in WebGL2 and 92 to 94 in WebGPU; first drawing 158 to 177 and 111 to 128. Together about the same. These are small shaders. The big ones for light, which have been the trouble, were not put into WGSL.

**The same picture:** every pixel is covered in both. At 5 px a metre .05 % of pixels show another tree or material, .13 % lie more than 2 cm nearer or further, .32 % differ in brightness; at .87 it is .04, .08 and .14. The sifted picture is the plain WebGPU one, to the last bit but for .001 % at 5 px.

## Why it is slower, as far as I know

- The driver draws these shapes in a quick way or a slow one. In WebGL2 the ground and houses, drawn before the trees, bring on the quick one. The trees alone take 25 and 40 to 50 ms there too, in the game's own code as well.
- WebGPU was never seen in the quick way: not with trees in a pass of their own, another depth format, a buffer the pixels may write to, an occlusion query, lists that stay or are sent each frame, or without Direct3D 12's render passes (`bench.mjs ways`).
- Sifting leaves 43 and 51 % of the triangles and saves nothing, so in the slow way it isn't the triangles that cost. What the driver does differently I don't know.
- **For the game:** something drawn before the trees is worth 25 ms at the outermost zoom. Whoever changes the order of drawing should time it.

## Files

`probe.mjs` (is it there; `--allowed` with the flag), `export.mjs` (writes one real frame's drawings into out/woods.*), `shapes.mjs` (the shaders in WGSL), `bench-page.mjs` and `bench.mjs` (`match`, `time`, `compile`, `sieve`, `why` for parts of the list, `ways`). Always through `node gpu.mjs`. They use port 1950.
