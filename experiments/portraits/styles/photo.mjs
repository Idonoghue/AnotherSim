// Photographs of the time: a mounted print, the same coloured by hand, a blueprint, and as a newspaper printed it.
import { G, blur, canvas, clamp, clouds, hex, make, map, mix, mix3, noise, paint, pen, ramp, resize, step } from '../image.mjs';
import { coloured } from '../colour.mjs';
import { view } from '../view.mjs';

const PRINTS = {
  // Each studio's paper ages in its own way; the newest is hardly brown yet
  staff: ramp('#2e1a14', 0, '#7d5744', 0.4, '#c7a582', 0.74, '#ecdcbf', 1),
  finance: ramp('#33201a', 0, '#84604e', 0.42, '#c9ab8b', 0.75, '#eadabd', 1),
  works: ramp('#2b1a0e', 0, '#7a5836', 0.4, '#c2a06c', 0.74, '#e8d4a8', 1),
  planning: ramp('#2c1d1c', 0, '#7d6158', 0.42, '#c6ab98', 0.75, '#ebddca', 1),
  candidate: ramp('#201a18', 0, '#6b5f58', 0.42, '#b9aa9b', 0.75, '#e9e0d0', 1),
};
// For everybody else: brown in different degrees, and all warm enough to lie on a green or a blue folder
const AGED = [
  ramp('#2e1a10', 0, '#7c5638', 0.4, '#c7a273', 0.74, '#ecdab2', 1),
  ramp('#33201a', 0, '#84604a', 0.42, '#caab83', 0.75, '#ebdab6', 1),
  ramp('#2b1a0e', 0, '#775637', 0.4, '#bf9e6e', 0.74, '#e8d5aa', 1),
  ramp('#2a1d18', 0, '#75594a', 0.42, '#c2a684', 0.75, '#ebdcbd', 1),
];
const seedOf = (k) => [...k].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1000;

// The print itself. tint: hand colouring, 0..1
export function print(s, W, H, px, { tint = 0, tone = null, fade = 1 } = {}) {
  const v = view(s, W, H, W * px),
    { w, h } = v,
    g = v.g('tone'),
    near = blur(g, v.k * 30),
    sharp = blur(g, 0.45),
    R = tone ?? PRINTS[s.key] ?? AGED[seedOf(s.key) % AGED.length],
    q = seedOf(s.key),
    u = 1 / px,
    col = tint ? coloured(s, v) : null;
  return paint(w, h, (x, y, i) => {
    let t = clamp(g.d[i] + (g.d[i] - sharp.d[i]) * 0.9 + (g.d[i] - near.d[i]) * 0.12);
    t = 0.03 + 0.95 * Math.pow(t, 0.96);
    const X = x / w,
      Y = y / h,
      rim = Math.min(X, 1 - X, Y, 1 - Y);
    // Faded from the edges inwards, and in clouds
    const old = fade * clamp(0.22 * (1 - step(0, 0.16, rim + (clouds(X * 5, Y * 5, q) - 0.5) * 0.13)) + 0.1 * step(0.5, 0.85, clouds(X * 3, Y * 3, q + 5)));
    t = mix(t, 0.72 + t * 0.2, old);
    t += (noise((x * u) / 0.6, (y * u) / 0.6, q) - 0.5) * 0.045 + (noise((x * u) / 1.7, (y * u) / 1.7, q + 2) - 0.5) * 0.03;
    let c = R(clamp(t));
    if (col) {
      const k = col(i),
        l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2],
        m = 0.3 * k[0] + 0.59 * k[1] + 0.11 * k[2] + 0.02;
      // Thin colour laid over a brown print: it only takes where there is light enough
      const lay = tint * k[3] * step(0.06, 0.45, l);
      c = mix3(c, [clamp((k[0] / m) * l), clamp((k[1] / m) * l), clamp((k[2] / m) * l)], lay);
    }
    // Brown spots of damp
    const fox = step(0.7, 0.82, clouds((x * u) / 9, (y * u) / 9, q + 11, 3)) * step(0.45, 0.75, noise((x * u) / 37, (y * u) / 37, q + 12));
    c = mix3(c, [0.62, 0.42, 0.22], fox * 0.28 * fade);
    // A little shine: the print is curved and has been under glass
    const shine = 0.05 * Math.exp(-(((X * 0.9 + Y * 0.35 - 0.38) / 0.16) ** 2));
    return [c[0] + shine, c[1] + shine, c[2] + shine * 0.9];
  });
}
const card = (c, W, H, px, colour, q) => {
  const k = hex(colour),
    x = pen(c),
    u = 1 / px,
    p = paint(W * px, H * px, (X, Y) => {
      const n = (noise((X * u) / 1.3, (Y * u) / 1.3, q) - 0.5) * 0.05 + (clouds((X * u) / 26, (Y * u) / 26, q + 1) - 0.5) * 0.13,
        rim = Math.min(X, Y, W * px - X, H * px - Y) / px,
        worn = (1 - step(0, 3.2, rim + noise((X * u) / 3, (Y * u) / 3, q + 3) * 2)) * 0.13;
      return k.map((v) => clamp(v + n - worn));
    });
  x.drawImage(p, 0, 0);
};
// A mounted card: thick board with worn corners, a gilt edge, and the studio's name when there is room
export function mounted(s, W, H, px, inside, { board = '#e6d9bd', ink = '#8a6a34', name = true } = {}) {
  const c = canvas(W * px, H * px),
    x = pen(c),
    q = seedOf(s.key),
    big = H > 200,
    m = big ? 9 : H > 90 ? 5 : 3,
    foot = big && name ? 34 : m;
  x.save();
  x.beginPath();
  x.roundRect(0, 0, W * px, H * px, (big ? 7 : H > 90 ? 3 : 1.5) * px);
  x.clip();
  card(c, W, H, px, board, q);
  const pic = inside(W - 2 * m, H - m - foot);
  x.shadowColor = 'rgba(40,20,5,.55)';
  x.shadowBlur = 1.5 * px;
  x.drawImage(pic, m * px, m * px, (W - 2 * m) * px, (H - m - foot) * px);
  x.shadowColor = 'transparent';
  if (big) {
    x.strokeStyle = ink;
    x.lineWidth = 0.9 * px;
    x.strokeRect((m - 2.5) * px, (m - 2.5) * px, (W - 2 * m + 5) * px, (H - m - foot + 5) * px);
    if (name) {
      x.fillStyle = ink;
      x.textBaseline = 'alphabetic';
      x.font = `${15 * px}px Petit`;
      x.fillText('J. Pell', (m + 4) * px, (H - 11) * px);
      x.font = `${9.5 * px}px OS`;
      x.letterSpacing = 1.6 * px + 'px';
      x.textAlign = 'right';
      x.fillText('MARRABLE', (W - m - 3) * px, (H - 12) * px);
      x.letterSpacing = '0px';
    }
  }
  x.lineWidth = 1 * px;
  x.strokeStyle = 'rgba(255,248,225,.5)';
  x.strokeRect(0.5 * px, 0.5 * px, W * px, H * px);
  x.restore();
  return c;
}
export const cabinet = (s, W, H, px) => mounted(s, W, H, px, (w, h) => print(s, w, h, px));
export const tinted = (s, W, H, px) => mounted(s, W, H, px, (w, h) => print(s, w, h, px, { tint: 0.85, fade: 0.55 }), { board: '#ded2b8' });

// A blueprint, as an engineer's office makes them: two salts brushed on any paper and laid in the sun
export function blueprint(s, W, H, px) {
  const v = view(s, W, H, W * px),
    { w, h } = v,
    g = v.g('tone'),
    R = ramp('#0c2440', 0, '#1d4f80', 0.35, '#6f9fc0', 0.7, '#dde5dc', 1),
    u = 1 / px,
    q = seedOf(s.key) + 40,
    m = H > 90 ? 4.5 : 2.5;
  return paint(w, h, (x, y) => {
    const i = y * w + x,
      X = x * u,
      Y = y * u,
      // The brush left its strokes round the edge
      rag = (noise(Y / 2.2, X / 40, q) - 0.5) * m * 1.5 + (noise(X / 2.2, Y / 40, q + 1) - 0.5) * m * 1.5,
      rim = Math.min(X, W - X, Y, H - Y) + rag,
      on = step(m * 0.75, m * 1.15, rim),
      streak = (noise(X / 1.1, Y / 60, q + 2) - 0.5) * 0.06,
      t = clamp(g.d[i] * 0.94 + 0.02 + streak + (noise(X / 0.8, Y / 0.8, q + 3) - 0.5) * 0.06),
      paper = [0.9, 0.87, 0.78].map((k) => k + (noise(X / 1.4, Y / 1.4, q + 4) - 0.5) * 0.05 + (clouds(X / 30, Y / 30, q + 5) - 0.5) * 0.08);
    return mix3(paper, R(t), on);
  });
}

// As the paper prints it: dots through a screen, on soft grey stock. The picture itself, without its paper: alpha is ink
export function dots(s, W, H, px, { pitch = 3, over = 4, oval = true } = {}) {
  const v = view(s, W, H, W * px * over),
    { w, h } = v,
    g = v.g('tone'),
    near = blur(g, v.k * 24),
    back = v.g('back'),
    p = pitch * px * over,
    ink = make(w, h, (x, y, i) => {
      let t = clamp(g.d[i] * 1.06 + (g.d[i] - near.d[i]) * 0.55 - 0.02);
      const X = x / w - 0.5,
        Y = y / h - 0.5,
        r = Math.sqrt(X * X * 4 + Y * Y * 4);
      t = mix(t, Math.min(t, 0.78), back.d[i] * 0.7);
      if (oval) t = mix(t, 1.2, step(0.93, 0.99, r));
      const a = ((x + y) * Math.SQRT1_2 * Math.PI * 2) / p,
        b = ((x - y) * Math.SQRT1_2 * Math.PI * 2) / p,
        spot = 0.5 + 0.25 * (Math.cos(a) + Math.cos(b)),
        d = 1 - t + (noise((x / over) * 1.3, (y / over) * 1.3, 8) - 0.5) * 0.1;
      return step(-0.1, 0.1, d * 1.04 - spot);
    });
  return resize(blur(ink, over * 0.22), W * px, H * px);
}
export const onPaper = (ink, px, { paper = [0.855, 0.835, 0.78], colour = [0.13, 0.115, 0.1], solid = 0.93, q = 3 } = {}) =>
  paint(ink.w, ink.h, (x, y, i) => {
    const X = x / px,
      Y = y / px,
      n = (noise(X / 1.2, Y / 1.2, q) - 0.5) * 0.045 + (clouds(X / 24, Y / 24, q + 1) - 0.5) * 0.09,
      fibre = (noise(X / 0.9, Y / 9, q + 2) - 0.5) * 0.03;
    return mix3(paper.map((v) => v + n + fibre), colour, ink.d[i] * solid);
  });
export const halftone = (s, W, H, px) => onPaper(dots(s, W, H, px, { pitch: H > 200 ? 3.3 : H > 90 ? 2.8 : 2.3 }), px);
