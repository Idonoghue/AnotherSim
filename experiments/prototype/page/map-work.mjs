// Paints the paper under the flat map, off the main thread: hills, woods, marsh and water from the region's own ground.
// First roughly, then properly.
import * as G from '../world/region.mjs';
const PAPER = [240, 231, 207],
  WOOD = [196, 205, 160],
  WET = [206, 215, 196],
  HIGH = [226, 208, 172],
  WATER = [158, 187, 192],
  LINE = [196, 160, 118],
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
  clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function paint(mpp) {
  const [x0, y0, x1, y1] = G.BOUNDS,
    w = Math.round((x1 - x0) / mpp),
    h = Math.round((y1 - y0) / mpp),
    z = new Float32Array((w + 1) * (h + 1)),
    px = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) z[j * (w + 1) + i] = G.height(x0 + i * mpp, y1 - j * mpp);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) * mpp,
        y = y1 - (j + 0.5) * mpp,
        k = j * (w + 1) + i,
        a = z[k],
        sx = (z[k + 1] - a) / mpp,
        sy = (a - z[k + w + 1]) / mpp;
      let c;
      if (G.RIVER.d(x, y) < G.HALF) c = WATER;
      else {
        c = mix(PAPER, HIGH, clamp((a - 60) / 170));
        const m = G.marsh(x, y);
        if (m > 0.1) {
          c = mix(c, WET, clamp(m * 1.4));
        }
        const t = G.woods(x, y);
        if (t > 0.25) c = mix(c, WOOD, 0.85);
        const lit = clamp(1 + sx * 0.9 - sy * 0.9, 0.74, 1.07);
        c = c.map(v => v * lit);
        const f = v => Math.floor(v / 20);
        if (mpp < 20 && (f(a) !== f(z[k + 1]) || f(a) !== f(z[k + w + 1])) && a > 20) c = mix(c, LINE, 0.5);
      }
      const o = (j * w + i) * 4;
      px[o] = c[0];
      px[o + 1] = c[1];
      px[o + 2] = c[2];
      px[o + 3] = 255;
    }
  return new ImageData(px, w, h);
}
for (const mpp of [55, 9]) {
  const b = await createImageBitmap(paint(mpp));
  postMessage(b, [b]);
}
