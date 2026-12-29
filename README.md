<img src="assets/icon.svg" width="64" height="64" alt="">

# AnotherSim

Created in [T3 Code](https://t3.codes).

## Render a city

From `experiments/buildings`, run `node gpu-run.mjs` with Node and Chrome installed. The default live WebGL 2 renderer builds a city on first use, rotates the camera under moving sunlight and renders twelve simultaneous collapses. The headless run saves 13 full-HD images in `out/gpu-orbit5-*.png`. Use `node gpu-run.mjs orbit film` for a recording.

See [live rendering and current limits](docs/design/28-orbit-disaster.md) and [baked district commands](docs/design/27-rendering-a-district.md#reproduce).
