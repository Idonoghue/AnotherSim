// Lines as an engraver cuts them: evenly spaced, following the form, swelling and thinning with the tone.
import { G, at, blur, clamp, dice, like, make, map, slope, step } from './image.mjs';

// Smooths along the lines of a direction picture: what an engraver's or a pencil's stroke does
export function along(g, angle, reach, stepSize = 1) {
  const { w, h } = g,
    o = like(g),
    cs = new Float32Array(w * h),
    sn = new Float32Array(w * h);
  for (let i = 0; i < cs.length; i++) ((cs[i] = Math.cos(angle.d[i])), (sn[i] = Math.sin(angle.d[i])));
  const n = Math.max(1, Math.round(reach / stepSize));
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      let sum = g.d[i],
        t = 1;
      for (let way = -1; way <= 1; way += 2) {
        let X = x,
          Y = y,
          dx = cs[i] * way,
          dy = sn[i] * way;
        for (let k = 1; k <= n; k++) {
          X += dx * stepSize;
          Y += dy * stepSize;
          if (X < 0 || Y < 0 || X > w - 1 || Y > h - 1) break;
          const j = (Y + 0.5 | 0) * w + (X + 0.5 | 0);
          let c = cs[j],
            s = sn[j];
          if (c * dx + s * dy < 0) ((c = -c), (s = -s));
          dx = c;
          dy = s;
          const q = 1 - k / (n + 1);
          sum += at(g, X, Y) * q;
          t += q;
        }
      }
      o.d[i] = sum / t;
    }
  return o;
}

// Even stripes that follow the direction picture, as a phase: cos(phase) is the height of each ridge.
// pitch: from one line to the next, in pixels. They fork and end by themselves where the directions spread
export function stripes(angle, pitch, { rounds = 7, seed = 1, start = null, keep = 2.2 } = {}) {
  const { w, h } = angle,
    k = (2 * Math.PI) / pitch,
    r = Math.ceil(pitch * 1.25),
    even = [],
    odd = [];
  for (let i = -r; i <= r; i++) {
    const e = Math.exp(-(i * i) / (2 * (pitch * 0.55) ** 2));
    even.push(e * Math.cos(k * i));
    odd.push(e * Math.sin(k * i));
  }
  const mean = even.reduce((a, b) => a + b, 0) / even.length;
  for (let i = 0; i < even.length; i++) even[i] -= mean;
  const roll = dice(seed);
  let g = start ?? make(w, h, () => roll() * 2 - 1);
  const q = like(angle);
  const cs = map(angle, Math.cos),
    sn = map(angle, Math.sin);
  for (let n = 0; n < rounds; n++) {
    g = along(g, angle, pitch * keep, Math.max(1, pitch / 4));
    const o = like(angle);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        let a = 0,
          b = 0;
        const nx = -sn.d[i],
          ny = cs.d[i];
        for (let j = -r; j <= r; j++) {
          const v = at(g, x + nx * j, y + ny * j);
          a += v * even[j + r];
          b += v * odd[j + r];
        }
        const m = Math.sqrt(a * a + b * b) + 1e-6;
        o.d[i] = a / m;
        q.d[i] = b / m;
      }
    g = o;
  }
  return g;
}
// Ink where the ridge is high enough for the tone: dark 0 leaves paper, 1 fills. soft is the width of the edge
export const cut = (ridge, dark, soft = 0.18) =>
  map(ridge, (v, i) => {
    const d = dark.d[i];
    if (d <= 0.015) return 0;
    if (d >= 0.985) return 1;
    const t = Math.cos(Math.PI * d);
    return step(t - soft, t + soft, v);
  });

// The drawn edges of things: dark lines that run on, from a flow of directions
export function edges(g, angle, { fine = 1.1, wide = 1.7, much = 0.985, reach = 7, sharp = 18 } = {}) {
  const { w, h } = g,
    o = like(g),
    r = Math.ceil(fine * wide * 2.4),
    a = [],
    b = [];
  let sa = 0,
    sb = 0;
  for (let i = -r; i <= r; i++) {
    const u = Math.exp(-(i * i) / (2 * fine * fine)),
      v = Math.exp(-(i * i) / (2 * (fine * wide) ** 2));
    a.push(u);
    b.push(v);
    sa += u;
    sb += v;
  }
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const nx = -Math.sin(angle.d[i]),
        ny = Math.cos(angle.d[i]);
      let p = 0,
        q = 0;
      for (let j = -r; j <= r; j++) {
        const v = at(g, x + nx * j, y + ny * j);
        p += v * a[j + r];
        q += v * b[j + r];
      }
      o.d[i] = p / sa - (much * q) / sb;
    }
  return map(along(o, angle, reach), (v) => (v > 0 ? 0 : clamp(Math.tanh(-v * sharp))));
}
