// A wood engraving, as the illustrated papers printed them. Three layers of line, each following its own thing: hair
// its strands, a face its roundness, a coat its hang. Lines are cut for the size they are printed at, never shrunk.
import { G, blendAngles, blur, canvas, clamp, dice, flow, make, map, mix, noise, clouds, paint, pen, resize, step } from '../image.mjs';
import { along, cut, edges, stripes } from '../lines.mjs';
import { view } from '../view.mjs';

// Angles of the lines on a face: as if drawn round an egg that looks where the face looks
export function round(v, tilt = 0.32) {
  const [cx, cy, rx, ry] = v.egg;
  return make(v.w, v.h, (x, y) => {
    const a = (x - cx) / rx,
      b = (y - cy) / ry,
      bow = clamp(a, -1.25, 1.25);
    return tilt + bow * 0.62 * (b > -0.1 ? 1 : 0.5) * Math.sign(b + 0.1 || 1) * Math.min(1, Math.abs(b + 0.1) * 1.6) + b * 0.1;
  });
}

export function engrave(s, W, H, { px = 1, pitch = 2.6, over = 3, ground = 0.55, cross = true, punch = 1 } = {}) {
  const v = view(s, W, H, W * px * over),
    { w, h } = v,
    p = pitch * over;
  const t0 = v.g('tone'),
    hair = v.g('hair'),
    beard = v.g('beard'),
    coat = v.g('coat'),
    skin = v.g('skin'),
    linen = v.g('linen'),
    tie = v.g('tie'),
    back = v.g('back');
  const full = v.g('full');
  // Tones: a printer's range, with the near differences drawn out
  const near = blur(full, v.k * 26),
    fine = blur(full, v.k * 2.2);
  const t = map(fine, (q, i) => clamp(q + (q - near.d[i]) * 0.9 * punch));
  const dark = make(w, h, (x, y, i) => {
    const q = t.d[i];
    let d = Math.pow(1 - q, 1.05);
    const sk = skin.d[i],
      hr = Math.max(hair.d[i], beard.d[i]),
      cl = Math.max(coat.d[i], tie.d[i]);
    d = mix(d, clamp((d - 0.1) * 1.12), sk);
    d = mix(d, clamp((1 - q) * 1.12 + 0.03), hr);
    d = mix(d, clamp(0.42 + (1 - q) * 0.56), cl);
    d = mix(d, clamp((d - 0.06) * 0.9), linen.d[i]);
    // Behind: ruled lines that fade out into the paper
    const X = x / w - 0.5,
      Y = y / h - 0.45,
      edge = Math.sqrt(X * X * 4.6 + Y * Y * 3.1) + (noise(x / (p * 5), y / (p * 2), 3) - 0.5) * 0.16;
    d = mix(d, ground * (1 - step(0.5, 0.98, edge)) * (0.75 + 0.5 * (x / w)), back.d[i]);
    // The bust ends in lines that run out, not in a cut
    d *= 1 - step(0.86, 1.06, y / h + (noise(x / (p * 2.5), 0, 9) - 0.5) * 0.16 + X * X * 0.5) * (back.d[i] < 0.5 ? 1 : 0);
    return clamp(d);
  });
  const strands = flow(full, v.k * 7, v.k * 1.6).a,
    egg = round(v);
  const hr = map(hair, (q, i) => Math.max(q, beard.d[i]) * 1.6);
  const main = blendAngles(w, h, [[egg, skin], [strands, hr], [0.95, map(coat, (q, i) => q + tie.d[i])], [-0.35, linen], [0, back]], p * 0.9);
  const wave = (a, mean, seed) => stripes(a, p, { seed, rounds: 6, start: make(w, h, (x, y) => Math.cos(((y * Math.cos(mean) - x * Math.sin(mean)) * 2 * Math.PI) / p)) });
  const first = wave(main, 0.15, 1);
  let ink = cut(first, map(dark, (d) => (cross ? Math.min(d * 1.0, 0.5 + (d - 0.5) * 0.85) : d)), 0.2);
  if (cross) {
    const second = wave(map(main, (a, i) => a + mix(1.05, 0.5, Math.min(1, hr.d[i]))), 1.15, 2),
      d2 = map(dark, (d, i) => clamp((d - 0.44) * 1.25) * (1 - 0.75 * Math.min(1, hr.d[i])) * (1 - back.d[i] * 0.7));
    const k2 = cut(second, d2, 0.2);
    ink = map(ink, (q, i) => Math.max(q, k2.d[i]));
  }
  // Eyes, the line of a mouth, the edge of a collar: cut by hand
  const f = flow(full, v.k * 4.5, v.k * 1.2).a,
    e = edges(blur(full, v.k * 0.6), f, { fine: Math.max(0.8, v.k * 2.1), reach: v.k * 12, sharp: 30, much: 0.985 }),
    must = map(full, (q, i) => clamp((0.3 - q) * 7) * skin.d[i]);
  ink = map(ink, (q, i) => Math.max(q, clamp(e.d[i] * 1.5 - 0.35) * (1 - back.d[i]) * (1 - 0.55 * Math.min(1, hr.d[i])), must.d[i]));
  // Ink on paper: it runs a little, and misses here and there
  const spread = blur(ink, over * 0.28);
  const printed = map(spread, (q, i) => {
    const x = i % w,
      y = (i / w) | 0;
    return step(0.4, 0.62, q + (noise(x / 2.2, y / 2.2, 5) - 0.5) * 0.22) * (0.93 + 0.07 * noise(x / 9, y / 9, 6));
  });
  return resize(printed, W * px, H * px);
}
