// Printed in flat colours: a bold woodcut of the 1890s, a cigarette card, and a caricature from a society weekly.
import { G, at, blendAngles, blur, canvas, clamp, clouds, dice, flow, hex, like, make, map, mix, mix3, noise, paint, pen, step } from '../image.mjs';
import { cut, edges, stripes } from '../lines.mjs';
import { coloured } from '../colour.mjs';
import { down, patches } from './drawn.mjs';
import { view } from '../view.mjs';

const WOOD = { staff: '#b0854c', finance: '#7c8b62', works: '#a95f3c', planning: '#6f8896', candidate: '#a0916a' };
// Black, one colour and the paper. Whatever is small goes; whatever is dark becomes one shape
export function woodcut(s, W, H, px) {
  const over = Math.max(2, Math.ceil(4 / px)) * (W < 130 && px < 2 ? 1.25 : 1) * (W > 200 ? 0.75 : 1),
    v = view(s, W, H, W * px * over),
    { w, h, k } = v,
    u = 1 / (px * over),
    t = v.g('full'),
    near = blur(t, k * 55),
    flat = patches(map(t, (q, i) => clamp(q + (q - near.d[i]) * 0.55)), Math.max(2, k * 10), 2),
    fine = patches(blur(t, k * 1.2), Math.max(1.6, k * 4), 1),
    skin = blur(v.g('skin'), k * 2.5),
    hair = blur(v.g('hair'), k * 3),
    beard = blur(v.g('beard'), k * 3),
    coat = blur(v.g('coat'), k * 3),
    tie = blur(v.g('tie'), k * 2),
    linen = blur(v.g('linen'), k * 2),
    back = v.g('back'),
    hr = map(hair, (q, i) => Math.max(q, beard.d[i]));
  // Firm edges: round off the corners a knife wouldn't follow
  const firm = (g, r = 5) => map(blur(map(blur(g, k * r), (q) => step(0.42, 0.58, q)), k * r * 0.6), (q) => step(0.42, 0.58, q));
  const grey = s.key === 'finance';
  const f = flow(t, k * 6, k * 1.5).a;
  const line = edges(blur(t, k * 1.5), flow(t, k * 7, k * 2).a, { fine: Math.max(1, k * 3.4), reach: k * 22, sharp: 26, much: 0.99 });
  const shade = firm(make(w, h, (x, y, i) => (flat.d[i] < 0.4 ? 1 : 0) * step(0.4, 0.6, skin.d[i])), 4),
    small = firm(make(w, h, (x, y, i) => (fine.d[i] < 0.27 ? 1 : 0) * step(0.5, 0.7, skin.d[i])), 1.6),
    drawn = firm(make(w, h, (x, y, i) => step(0.55, 0.75, line.d[i] * 1.5) * step(0.35, 0.6, skin.d[i] + linen.d[i])), 1.4);
  const wire = s.wire ? v.g('wire') : null;
  const comb = stripes(f, (W > 200 ? 3.6 : W > 90 ? 3.0 : 2.7) / u, { seed: 4, rounds: 3, keep: 3 }),
    tr = cut(comb, make(w, h, (x, y, i) => hr.d[i] * clamp((fine.d[i] - (grey ? 0.3 : 0.24)) * (grey ? 1.5 : 1.15))), 0.2),
    strand = firm(tr, 0.9);
  const body = firm(make(w, h, (x, y, i) => Math.max(coat.d[i], tie.d[i])), 4),
    head = firm(hr, 3.5),
    lin = firm(linen, 3);
  const K = [0.1, 0.085, 0.075],
    P = [0.925, 0.875, 0.755],
    B = hex(WOOD[s.key]);
  const big = paint(w, h, (x, y, i) => {
    const X = x * u,
      Y = y * u,
      grain = noise(X / 0.7 + noise(X / 9, Y / 40, 3) * 3, Y / 26, 7), // the plank shows in the flat colour
      ink = noise(X / 1.2, Y / 1.2, 9),
      wall = B.map((q) => q + (grain - 0.5) * 0.11 + (clouds(X / 22, Y / 22, 2) - 0.5) * 0.05),
      paper = P.map((q) => q + (ink - 0.5) * 0.03);
    const m = W > 200 ? 7 : W > 90 ? 3.5 : 2,
      rag = (noise(X / 3, Y / 3, 14) - 0.5) * 1,
      frame = Math.min(X, W - X, Y, H - Y) + rag * 0.7;
    let c = wall;
    c = mix3(c, paper, clamp(skin.d[i] > 0.5 || lin.d[i] > 0.5 ? 1 : 0));
    const half = shade.d[i] * (skin.d[i] > 0.5 ? 1 : 0);
    c = mix3(c, mix3(P, B, 0.72).map((q) => q * 0.86 + (grain - 0.5) * 0.08), half);
    let black = 0;
    black = Math.max(black, body.d[i]);
    black = Math.max(black, head.d[i] * (1 - strand.d[i]));
    black = Math.max(black, Math.max(small.d[i], drawn.d[i]), wire ? step(0.35, 0.6, wire.d[i]) : 0);
    if (strand.d[i] > 0.5 && head.d[i] > 0.5) c = grey ? paper : mix3(paper, B, 0.55);
    if (lin.d[i] > 0.5) black = Math.min(black, drawn.d[i]);
    const bare = step(0.66, 0.8, clouds(X / 2.2, Y / 2.2, 21, 2)) * 0.28; // where the block missed
    c = mix3(c, K.map((q) => q + (ink - 0.5) * 0.03), clamp(black * (1 - bare)));
    return mix3(P.map((q) => q * 0.99 + (ink - 0.5) * 0.03), c, step(m - 0.3, m + 0.3, frame));
  });
  return down(big, W * px, H * px);
}

const SKY = { staff: ['#c98f4e', '#f0d9a0'], finance: ['#5f8a72', '#d9dfb4'], works: ['#b4553a', '#f1c892'], planning: ['#4f7fa0', '#dfe3c8'], candidate: ['#8a7aa0', '#efd8bd'] };
// A cigarette card: colour over colour from stones, each laid in small dots, and a line of text
export function litho(s, W, H, px, o = {}) {
  const foot = H > 200 ? 36 : H > 90 ? 15 : 0,
    m = H > 200 ? 8 : H > 90 ? 4 : 2.5,
    iw = W - 2 * m,
    ih = H - 2 * m - foot,
    over = Math.max(1, Math.round((W > 200 ? 3 : 4) / px)),
    v = view(s, iw, ih, iw * px * over),
    { w, h, k } = v,
    u = 1 / (px * over),
    back = v.g('back'),
    skin = v.g('skin'),
    t0 = v.g('full'),
    near = blur(t0, k * 40),
    t = patches(map(t0, (q, i) => clamp(q + (q - near.d[i]) * 0.35)), Math.max(1.5, k * 5), 1);
  const col = coloured({ ...s, full: undefined }, { ...v, g: (n) => (n === 'full' ? t : v.g(n)) }),
    sky = (o.sky ?? SKY[s.key]).map(hex);
  const f = flow(t0, k * 5, k * 1.2).a,
    ln = edges(blur(t0, k), f, { fine: Math.max(0.85, k * 1.9), reach: k * 14, sharp: 28, much: 0.988 });
  const p = W > 200 ? 1.75 : 1.5;
  // Each ink in its own screen of dots, as the artist stippled it on the stone
  const spot = (X, Y, a) => {
    const c = Math.cos(a),
      q = Math.sin(a),
      A = ((X * c + Y * q) * 2 * Math.PI) / p,
      B = ((-X * q + Y * c) * 2 * Math.PI) / p;
    return 0.5 + 0.25 * (Math.cos(A) + Math.cos(B)) + (noise(X / 0.8, Y / 0.8, 3 + a) - 0.5) * 0.25;
  };
  const INK = [hex('#f2cf7a'), hex('#d9705a'), hex('#6f9ab0'), hex('#3b2a22')];
  const inner = paint(w, h, (x, y, i) => {
    const X = x * u,
      Y = y * u;
    let c = col(i);
    const g = clamp(Y / ih + (clouds(X / 24, Y / 15, 8) - 0.5) * 0.45);
    c = mix3(c, mix3(sky[0], sky[1], g), clamp(back.d[i] * 1.15 - 0.05));
    const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    c = c.map((q) => clamp((l + (q - l) * 1.5) * 1.1 + 0.02));
    // Split into four inks over cream
    const ky = clamp(1 - c[2] / Math.max(c[0], 0.05)) * 1.15,
      kr = clamp(1 - c[1] / Math.max(c[0], 0.05)) * 1.5,
      kb = clamp(1.05 - c[0] / Math.max(c[2], c[1] * 0.9, 0.05)) * 1.6 + clamp(0.5 - l) * 0.3,
      kk = clamp(1.02 - Math.max(...c) * 1.04);
    let z = [0.975, 0.945, 0.865];
    [ky, kr, kb, kk].forEach((a, j) => {
      const d = step(-0.22, 0.22, a * 1.1 - spot(X, Y, j * 0.45 + 0.2)),
        solid = clamp(a);
      const use = mix(solid, d, 0.5) * step(0.02, 0.1, a);
      z = z.map((q, n) => q * mix(1, INK[j][n], use));
    });
    const line = clamp(ln.d[i] * 1.5 - 0.42) * (1 - back.d[i] * 0.5);
    return mix3(z, [0.2, 0.12, 0.09], line * 0.85);
  });
  const c = canvas(W * px, H * px),
    x = pen(c);
  x.drawImage(
    paint(W * px, H * px, (X, Y) => {
      const a = X / px,
        b = Y / px,
        r = Math.min(a, b, W - a, H - b),
        n = (noise(a / 1.2, b / 1.2, 5) - 0.5) * 0.03 + (clouds(a / 22, b / 22, 6) - 0.5) * 0.07 - 0.08 * (1 - step(0, 2.5, r + noise(a / 2, b / 2, 7) * 1.5));
      return [0.945 + n, 0.915 + n, 0.83 + n * 1.2];
    }),
    0,
    0,
  );
  x.drawImage(down(inner, Math.round(iw * px), Math.round(ih * px)), m * px, m * px);
  x.strokeStyle = '#3b2a22';
  x.lineWidth = (H > 200 ? 1 : 0.7) * px;
  x.strokeRect(m * px, m * px, iw * px, ih * px);
  if (foot && !o.plain) {
    x.fillStyle = '#3b2a22';
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    if (H > 200) {
      x.font = `${15 * px}px OSB`;
      x.fillText(s.name, (W / 2) * px, (H - 25) * px);
      x.font = `${12.5 * px}px OSI`;
      x.fillText(s.post, (W / 2) * px, (H - 10) * px);
    } else {
      x.font = `${10.5 * px}px OSB`;
      x.fillText(s.name, (W / 2) * px, (H - 7) * px, W - 8);
    }
  }
  return c;
}

// What a caricaturist would seize on in each: [x, y, reach, wider, taller, right, down] on the 960 x 1200 cut
const JEST = {
  finance: [[470, 500, 75, 1.35, 1.45, -14, 16], [500, 250, 190, 1.12, 1.3, 0, -20], [500, 445, 120, 1.2, 1.18, 0, 0], [490, 720, 110, 1.05, 1.3, -14, 34]],
  works: [[478, 600, 110, 1.5, 1.45, 0, 4], [478, 690, 170, 1.28, 1.1, 0, 14], [480, 430, 100, 0.86, 0.86, 0, 0], [476, 230, 190, 0.9, 0.86, 0, 20]],
  planning: [[245, 510, 70, 1.5, 1.5, -24, -4], [628, 500, 50, 1.5, 1.45, 22, 0], [430, 270, 180, 1.14, 1.34, 0, -34], [490, 505, 62, 1.2, 1.12, 0, -14], [480, 690, 90, 0.9, 1.25, 0, 22]],
  staff: [[440, 170, 190, 1.3, 1.5, 0, -34], [492, 560, 64, 1.05, 1.4, 0, 18], [490, 648, 64, 0.78, 0.8, 0, -4], [480, 455, 130, 1.16, 1.12, 0, -6], [470, 740, 100, 0.84, 1.1, 0, 16]],
  candidate: [[490, 445, 130, 1.3, 1.42, 0, 0], [590, 170, 210, 1.25, 1.25, 10, -14], [460, 640, 62, 1.25, 1.2, 0, 4], [520, 740, 110, 0.8, 1.05, 0, 8], [450, 550, 52, 0.84, 0.9, 0, 4]],
};
// The same person bent out of shape: every tone and mask goes along
export function bent(s, much = 1) {
  if (s.bent) return s.bent;
  const { W, H } = s,
    X = G(W, H),
    Y = G(W, H),
    jest = JEST[s.key],
    chin = Math.max(...s.marks.contour.map((q) => q[1])) + 20,
    mx = s.marks.contour.reduce((a, q) => a + q[0] / s.marks.contour.length, 0);
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i++) {
      // A big head on small shoulders
      const low = step(chin - 60, chin + 160, y),
        big = mix(1.1, 0.64, low);
      let a = mx + (x - 480) / big,
        b = y < chin ? chin + (y - chin) / 1.1 : chin + (y - chin) * mix(0.91, 1.25, low);
      b += 22;
      for (const [cx, cy, r, sx, sy, dx, dy] of jest) {
        const u = (a - cx - dx * much) / r,
          v = (b - cy - dy * much) / r,
          k = Math.exp(-(u * u + v * v) * 0.8) * much;
        a = mix(a, cx + (a - cx - dx) / sx, k);
        b = mix(b, cy + (b - cy - dy) / sy, k);
      }
      X.d[i] = a;
      Y.d[i] = b;
    }
  const go = (g, out) => map(X, (a, i) => (out !== undefined && (a < 0 || a > W - 1 || Y.d[i] < 0) ? out : at(g, a, Y.d[i])));
  const o = { ...s };
  for (const k of ['tone', 'full', 'hair', 'beard', 'linen', 'tie', 'skin', 'coat', 'lips', 'wire']) if (s[k]) o[k] = go(s[k]);
  o.back = go(s.back);
  // Shoulders that slope away, for those who filled the frame
  const fall = make(W, H, (x, y) => step(14, -14, chin - 70 + Math.pow(Math.abs(x - 480) / 300, 3.4) * 190 + Math.abs(x - 480) * 0.5 - y) * step(425, 395, Math.abs(x - 480) + (1200 - y) * 0.06));
  o.coat = map(o.coat, (v, i) => v * fall.d[i]);
  o.back = map(o.back, (v, i) => Math.max(v, (((i / W) | 0) > chin - 80 ? 1 : 0) * (1 - fall.d[i]) * (1 - clamp(o.skin.d[i] + o.linen.d[i] + o.tie.d[i] + o.hair.d[i] + o.beard.d[i]))));
  const pts = (l) =>
    l.map(([px, py]) => {
      // Where a mark went: a few steps back towards it
      let x = px,
        y = py;
      for (let n = 0; n < 12; n++) {
        const i = clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1);
        x += (px - X.d[i]) * 0.8;
        y += (py - Y.d[i]) * 0.8;
      }
      return [x, y];
    });
  o.marks = Object.fromEntries(Object.entries(s.marks).map(([k, v]) => [k, Array.isArray(v) ? pts(v) : v]));
  o.close = [480, 500, 960];
  return (s.bent = o);
}
// In the manner of the society weeklies: crayon on stone and a few thin colours, the figure alone on the page
export function caricature(s0, W, H, px) {
  const s = bent(s0),
    over = W > 200 ? Math.max(1, 2 / px) : 3,
    v = view(s, W, H, W * px * over),
    { w, h, k } = v,
    u = 1 / (px * over),
    t = v.g('full'),
    back = v.g('back'),
    skin = v.g('skin'),
    hair = v.g('hair'),
    beard = v.g('beard'),
    coat = v.g('coat'),
    linen = v.g('linen'),
    near = blur(t, k * 36),
    flat = patches(map(t, (q, i) => clamp(q + (q - near.d[i]) * 0.5)), Math.max(1.5, k * 5), 1),
    col = coloured(s, { ...v, g: (n) => (n === 'full' ? flat : v.g(n)) }),
    ln = edges(blur(t, k), flow(t, k * 5, k * 1.2).a, { fine: Math.max(0.85, k * 1.7), reach: k * 15, sharp: 28, much: 0.988 }),
    rim = blur(map(back, (q) => q), k * 2.2);
  const big = paint(w, h, (x, y, i) => {
    const X = x * u,
      Y = y * u,
      ends = 1 - step(0.82, 0.985, Y / H + (clouds(X / 44, Y / 60, 5, 2) - 0.5) * 0.14),
      tooth = 0.55 * noise(X / 0.75, Y / 0.75, 11) + 0.45 * noise(X / 1.7, Y / 1.7, 12),
      P = [0.935, 0.905, 0.825].map((q) => q + (tooth - 0.5) * 0.02 + (clouds(X / 50, Y / 50, 3) - 0.5) * 0.06),
      on = clamp(1 - back.d[i]) * mix(1, ends, step(0.6, 0.75, Y / H));
    let c = col(i);
    const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    // Thin flat colour, then crayon in the shadows through the tooth of the stone
    const thin = mix3([1, 0.985, 0.95], c.map((q) => clamp((l + (q - l) * 1.25) * 1.06 + 0.05)), mix(0.8, 0.92, coat.d[i]));
    let o = P.map((q, j) => mix(q, thin[j] * (0.96 + 0.04 * q), on));
    const d = clamp((0.72 - flat.d[i]) * 1.25) * on * (1 - 0.35 * skin.d[i]);
    const cr = step(-0.2, 0.2, d * 1.15 - tooth);
    o = mix3(o, [0.17, 0.13, 0.11], cr * 0.5 * step(0.02, 0.2, d));
    // A soft shadow on the page behind, as they always put one
    const sh = back.d[i] * clamp(1 - Math.hypot((X / W - 0.66) * 2.1, (Y / H - 0.62) * 1.5)) * 0.28;
    o = mix3(o, [0.55, 0.52, 0.44], sh * step(-0.15, 0.25, 0.62 - tooth));
    const edge = step(0.25, 0.5, rim.d[i]) * step(0.78, 0.5, rim.d[i]) * 0.55;
    const line = Math.max(clamp(ln.d[i] * 1.7 - 0.45) * (1 - step(0.55, 0.95, rim.d[i])), edge) * mix(1, ends, step(0.6, 0.75, Y / H));
    return mix3(o, [0.15, 0.11, 0.09], line * clamp(1.35 - tooth * 0.75) * 0.88);
  });
  return down(big, W * px, H * px);
}
