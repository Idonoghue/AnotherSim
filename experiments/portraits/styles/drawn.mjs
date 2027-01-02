// Drawn by hand: charcoal and white chalk on toned paper, and pen and wash.
import { G, blendAngles, blur, clamp, clouds, dice, flow, like, make, map, mix, mix3, noise, paint, resize, step } from '../image.mjs';
import { along, cut, edges, stripes } from '../lines.mjs';
import { round } from './engraving.mjs';
import { view } from '../view.mjs';

// Strokes of uneven width and spacing along the directions: how dark each place would be if the hand pressed alike
// everywhere. Values are spread evenly over 0..1
function strokes(angle, pitch, reach, seed) {
  const roll = dice(seed),
    { w, h } = angle,
    n = make(w, h, () => roll());
  let g = along(blur(n, pitch * 0.33), angle, reach, 1.2);
  g = along(g, angle, reach * 0.6, 1.2);
  let m = 0,
    v = 0;
  for (const q of g.d) m += q;
  m /= g.d.length;
  for (const q of g.d) v += (q - m) ** 2;
  v = Math.sqrt(v / g.d.length);
  return map(g, (q) => 0.5 + 0.5 * Math.tanh(((q - m) / v) * 0.85));
}

export function charcoal(s, W, H, px) {
  const over = H > 200 ? Math.max(1, 2 / px) : 3,
    v = view(s, W, H, W * px * over),
    { w, h, k } = v,
    u = 1 / (px * over), // one unit is a pixel on the page
    t = v.g('full'),
    skin = v.g('skin'),
    hair = v.g('hair'),
    beard = v.g('beard'),
    coat = v.g('coat'),
    tie = v.g('tie'),
    linen = v.g('linen'),
    back = v.g('back'),
    hr = map(hair, (q, i) => Math.max(q, beard.d[i])),
    size = H > 200 ? 1 : H > 90 ? 0.72 : 0.55;
  const soft = blur(t, k * 3),
    near = blur(t, k * 30),
    strands = flow(t, k * 6, k * 1.5).a,
    egg = round(v, 0.9);
  const slant = make(w, h, (x, y) => -0.95 + 0.14 * noise(x * u * 0.02, y * u * 0.02, 4));
  const dir = blendAngles(w, h, [[egg, map(skin, (q) => q * 0.4)], [slant, map(skin, (q) => 0.7 + q * 0.2)], [strands, map(hr, (q) => q * 3)]], 3 / u);
  const a = strokes(dir, (0.85 * size) / u, (12 * size) / u, 3),
    b = strokes(map(dir, (q) => q + 0.55), (1.15 * size) / u, (16 * size) / u, 8),
    c = strokes(map(dir, (q) => q + 0.1), (0.9 * size) / u, (9 * size) / u, 12);
  const f = flow(t, k * 4, k).a,
    e1 = edges(blur(t, k * 0.8), f, { fine: Math.max(0.9, k * 2.2), reach: k * 12, sharp: 24, much: 0.99 }),
    e2 = edges(blur(t, k * 2), flow(t, k * 8, k * 2).a, { fine: Math.max(1, k * 4.5), reach: k * 22, sharp: 20, much: 0.99 });
  const grain = (x, y) => 0.6 * noise((x * u) / 0.85, (y * u) / 0.85, 21) + 0.4 * noise((x * u) / 1.9, (y * u) / 1.9, 22);
  const P = [0.735, 0.665, 0.545],
    K = [0.135, 0.115, 0.1],
    C = [0.965, 0.94, 0.875];
  const big = paint(w, h, (x, y, i) => {
    const X = (x * u) / W,
      Y = (y * u) / H,
      q = clamp(soft.d[i] + (t.d[i] - near.d[i]) * 0.6),
      sk = skin.d[i],
      ha = hr.d[i],
      cl = Math.max(coat.d[i], tie.d[i]),
      li = linen.d[i],
      bg = back.d[i];
    // How dark each thing is meant to be. The coat is only begun, and runs out at the foot
    const ends = 1 - step(0.72, 0.97, Y + (clouds(X * 4, Y * 4, 31) - 0.5) * 0.22 + Math.abs(X - 0.5) * 0.25);
    let d = (1 - q) * 0.9 * sk - 0.12 * sk;
    d = Math.max(0, d);
    d = mix(d, clamp((1 - q) * 1.12), ha);
    d = mix(d, clamp(0.36 + (1 - q) * 0.5) * ends, cl);
    d = mix(d, clamp(0.78 - q) * 0.8 * ends, li);
    // A patch of tone behind, on the lit side, brings the face forward
    const side = s.key === 'finance' || s.key === 'candidate' ? 1 - X : X;
    d = mix(d, 0.46 * step(0.36, 0.74, side) * (1 - step(0.35, 0.62, Math.hypot(X - 0.5, (Y - 0.42) * 0.9) + (clouds(X * 5, Y * 5, 7) - 0.5) * 0.3)), bg);
    const gr = grain(x, y);
    // Rubbed tone underneath, then strokes, then the line
    const rub = d * 0.62 * (0.7 + 0.6 * (1 - gr));
    const press = 0.55 + 0.75 * noise((x * u) / 23, (y * u) / 23, 77),
      line = Math.max(
        step(0.3, -0.1, a.d[i] - d * 0.85) * step(0.06, 0.34, d) * press,
        step(0.3, -0.1, b.d[i] - (d - 0.34) * 1.15) * step(0.34, 0.55, d),
      );
    const draw = clamp(Math.max(e1.d[i] * 1.5 - 0.22, (e2.d[i] * 1.4 - 0.3) * 0.85)) * (1 - bg * 0.35) * mix(1, ends, cl * 0.75) * (1 - 0.45 * ha);
    let ink = 1 - (1 - rub) * (1 - line * 0.72 * clamp(1.35 - gr * 1.1)) * (1 - draw * 0.95 * clamp(1.5 - gr * 1.05));
    const paper = P.map((v) => v + (gr - 0.5) * 0.06 + (clouds((x * u) / 34, (y * u) / 34, 40) - 0.5) * 0.08);
    let o = mix3(paper, K, clamp(ink) * 0.95);
    // White chalk where the light falls
    const lit = Math.max(step(0.74, 0.97, q) * sk * 0.75, step(0.6, 0.9, q) * li * ends, step(0.62, 0.95, q) * ha * (s.key === 'finance' ? 0.75 : 0.25));
    const chalk = lit * clamp(0.35 + 1.1 * step(0.25, 0.7, c.d[i])) * clamp(1.55 - gr * 1.25);
    return mix3(o, C, clamp(chalk) * (1 - clamp(ink * 1.3)));
  });
  return down(big, W * px, H * px);
}
const down = (c, W, H) => {
  const o = document.createElement('canvas');
  o.width = W;
  o.height = H;
  const x = o.getContext('2d');
  x.imageSmoothingQuality = 'high';
  let src = c;
  while (src.width > W * 2) {
    const t = document.createElement('canvas');
    t.width = src.width >> 1;
    t.height = src.height >> 1;
    const z = t.getContext('2d');
    z.imageSmoothingQuality = 'high';
    z.drawImage(src, 0, 0, t.width, t.height);
    src = t;
  }
  x.drawImage(src, 0, 0, W, H);
  return o;
};
export { down };

// Smooths into flat places with firm borders, as a brush full of wash leaves them: of eight directions around a point
// the calmest wins
export function patches(g, r, rounds = 1) {
  let o = g;
  for (let n = 0; n < rounds; n++) {
    const m = blur(o, r * 0.5),
      sq = blur(map(o, (v) => v * v), r * 0.5),
      { w, h } = g,
      q = like(g),
      D = [...Array(8)].map((_, i) => [Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r]);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        let a = 0,
          b = 0;
        for (const [dx, dy] of D) {
          const j = clamp(Math.round(y + dy), 0, h - 1) * w + clamp(Math.round(x + dx), 0, w - 1),
            v = Math.max(0, sq.d[j] - m.d[j] * m.d[j]),
            k = 1 / (1e-5 + v) ** 2.5;
          a += m.d[j] * k;
          b += k;
        }
        q.d[i] = a / b;
      }
    o = q;
  }
  return o;
}

export function wash(s, W, H, px) {
  const over = H > 200 ? Math.max(1, 2 / px) : 3,
    v = view(s, W, H, W * px * over),
    { w, h, k } = v,
    u = 1 / (px * over),
    t = v.g('full'),
    near = blur(t, k * 34),
    back = v.g('back'),
    coat = v.g('coat'),
    tie = v.g('tie'),
    skin = v.g('skin'),
    hair = v.g('hair'),
    beard = v.g('beard'),
    linen = v.g('linen');
  const lit = map(t, (q, i) => clamp(q + (q - near.d[i]) * 0.5)),
    flat = patches(lit, Math.max(2, k * 9), 2);
  const wob = (x, y, a) => (clouds((x * u) / 7, (y * u) / 7, a) - 0.5) * 0.11;
  const inside = make(w, h, (x, y, i) => {
    const X = (x * u) / W - 0.5,
      Y = (y * u) / H;
    return 1 - step(0.84, 0.9, Y + (clouds((x * u) / 42, 0, 5, 2) - 0.5) * 0.14 + (noise((x * u) / 6, (y * u) / 9, 6) - 0.5) * 0.025 + X * X * 0.35);
  });
  // Each wash is one tone with a darker rim where it dried
  const layer = (f, seed) => {
    const m = make(w, h, (x, y, i) => step(-0.018, 0.018, f(i) + wob(x, y, seed))),
      b = blur(m, 1.5 / u),
      c = blur(m, 7 / u);
    return map(m, (q, i) => q * (0.72 + 0.5 * clamp(1 - b.d[i]) + 0.35 * clamp(1 - c.d[i])));
  };
  const cl = map(coat, (q, i) => Math.max(q, tie.d[i])),
    hr = map(hair, (q, i) => Math.max(q, beard.d[i])),
    per = (i) => 1 - back.d[i];
  const A = layer((i) => (0.66 - flat.d[i]) * skin.d[i] * 1 - (1 - skin.d[i]) * 0.3, 11),
    B = layer((i) => (inside.d[i] > 0.5 ? (0.43 - flat.d[i]) * per(i) - back.d[i] * 0.2 : -0.2), 12),
    D = layer((i) => (inside.d[i] > 0.5 ? (0.24 - flat.d[i]) * per(i) - back.d[i] * 0.2 : -0.2), 13),
    E = layer((i) => (inside.d[i] > 0.5 ? (cl.d[i] - 0.5) * 0.5 : -0.25), 14),
    F = layer((i) => (hr.d[i] - 0.5) * 0.4 + (0.78 - flat.d[i]) * 0.6 * hr.d[i] - (1 - hr.d[i]) * 0.2, 15),
    L = layer((i) => (inside.d[i] > 0.5 ? (0.62 - flat.d[i]) * linen.d[i] - (1 - linen.d[i]) * 0.3 : -0.3), 16);
  const X0 = s.key === 'finance' || s.key === 'candidate' ? 0.16 : 0.84;
  const bg = layer((i) => {
    const x = i % w,
      y = (i / w) | 0,
      X = (x * u) / W,
      Y = (y * u) / H;
    return 0.3 - Math.hypot((X - X0) * 1.15, (Y - 0.5) * 0.85) + (clouds(X * 3.4, Y * 4.5, 51) - 0.5) * 0.34 - (1 - back.d[i]) * 0.5;
  }, 17);
  // Pen hatching in the deep places, by a hand in no hurry
  const slant = make(w, h, (x, y) => -0.9 + 0.2 * (noise((x * u) / 30, (y * u) / 30, 91) - 0.5)),
    hs = H > 200 ? 2.5 : 1.9,
    hatch = stripes(blendAngles(w, h, [[slant, map(hr, (q) => 1 - 0.95 * q)], [flow(t, k * 9, k * 2).a, map(hr, (q) => q * 2)]], 4 / u), hs / u, { seed: 5, rounds: 2, keep: 3 }),
    hk = cut(hatch, make(w, h, (x, y, i) => (inside.d[i] > 0.5 ? per(i) : 0) * clamp(0.62 - flat.d[i]) * mix(0.42, 0.75, cl.d[i]) * (1 - 0.45 * hr.d[i]) * (0.6 + 0.8 * noise((x * u) / 12, (y * u) / 12, 92))), 0.25);
  const fl = flow(t, k * 5, k * 1.2).a,
    e1 = edges(blur(t, k), fl, { fine: Math.max(0.85, k * 1.5), reach: k * 15, sharp: 30, much: 0.988 }),
    e2 = edges(blur(t, k * 2), flow(t, k * 9, k * 2).a, { fine: Math.max(1, k * 2.9), reach: k * 26, sharp: 22, much: 0.99 });
  const I = [0.19, 0.125, 0.075];
  const big = paint(w, h, (x, y, i) => {
    const gr = noise((x * u) / 1.1, (y * u) / 1.1, 61) - 0.5,
      set = clouds((x * u) / 3.2, (y * u) / 3.2, 62) - 0.5; // pigment that settled in the hollows
    let d = 0;
    const lay = (m, n) => (d = 1 - (1 - d) * (1 - clamp(m.d[i] * n * (1 + set * 0.7 + gr * 0.25), 0, 0.97)));
    lay(bg, 0.2);
    lay(A, 0.17);
    lay(F, 0.3);
    lay(E, 0.55 * (1 - 0.6 * step(0.66, 0.9, (y * u) / H)));
    lay(L, 0.14);
    lay(B, 0.3 * (1 - 0.5 * cl.d[i] * step(0.66, 0.9, (y * u) / H)));
    lay(D, 0.55);
    const press = 0.75 + 0.5 * noise((x * u) / 9, (y * u) / 9, 71),
      pen1 = clamp((e1.d[i] * 1.7 - 0.5) * press * 1.6),
      pen2 = clamp((e2.d[i] * 1.7 - 0.62) * press * 1.8),
      line = Math.max(Math.max(pen1, pen2 * 0.9) * (1 - 0.35 * hr.d[i]) * mix(1, inside.d[i], cl.d[i]), hk.d[i] * 0.8);
    const P = [0.935, 0.905, 0.835].map((q) => q + gr * 0.035 + (clouds((x * u) / 40, (y * u) / 40, 81) - 0.5) * 0.05);
    const o = P.map((q, j) => q * mix(1, I[j] + 0.05, d));
    return mix3(o, [0.1, 0.07, 0.05], line * 0.92);
  });
  return down(big, W * px, H * px);
}
