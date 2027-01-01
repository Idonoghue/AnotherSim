// What a foundry casts and what it casts from, for its yard: columns, pipes, wheels, gratings, railings, moulding
// boxes, pigs. Each lies as it was put down, a little off its neighbour.
// Along x from (x, y) unless it says otherwise; z is what it lies on. turn: quarter turns. All in one iron, so that a
// stack costs no materials.
import { SKIN } from './panes.mjs';
import { odds, warp, note } from './years.mjs';
import { strut } from './works-parts.mjs';
import { cos, sin } from '../core/sums.mjs';
const T = 6.28318,
  tilt = (s, n, x, y, a) => {
    const c = cos(a),
      k = sin(a);
    warp(s, n, (u, v) => {
      const p = u - x,
        q = v - y;
      return [p * c - q * k - p, p * k + q * c - q, 0];
    });
  };
export const irons = c =>
  (c.m.irons ||= {
    fresh: c.m.M('plain', 0x4a4643, { skin: SKIN.iron, age: 0.25 }),
    old: c.m.M('plain', 0x463c37, { skin: SKIN.iron, age: 0.5 }),
    sand: c.s.material({ type: 'heap', c: [0.03, 0.024, 0.019], c2: [0.06, 0.047, 0.035], size: 0.06, plant: 1 }),
  });
// Anything turned: prof is [along, radius] from one end to the other.
function turned(s, x, y, z, prof, n, M, cap) {
  const from = s.n,
    R = Math.max(...prof.map(p => p[1])),
    p = (a, u, r) => [x + u, y + cos(a) * r, z + R + sin(a) * r];
  for (let k = 1; k < prof.length; k++)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * T - 1.2,
        b = ((i + 1) / n) * T - 1.2;
      if (sin((a + b) / 2) < -0.75) continue;
      s.quad2(p(a, ...prof[k - 1]), p(b, ...prof[k - 1]), p(b, ...prof[k]), p(a, ...prof[k]), M);
    }
  s.smooth(from, 50);
  for (const [u, r] of [prof[0], prof.at(-1)])
    for (let i = 1; i < n - 1; i += 1) s.tri(p(0, u, r), p((i / n) * T, u, r), p(((i + 1) / n) * T, u, r), cap ?? M);
}
const about = (s, x, y, turn, fn) => {
  s.push(x, y, 0, turn);
  fn();
  s.pop();
};
// A column for a mill or a market: square base, swelling shaft, bell and plate for the beam.
export function column(c, x, y, L = 3.1, R = 0.14, turn = 0, z = 0) {
  const { s } = c,
    I = irons(c),
    M = odds(x, y) < 0.4 ? I.fresh : I.old;
  about(s, x, y, turn, () => {
    turned(
      s,
      0,
      0,
      z,
      [
        [0.05, R * 1.35],
        [0.16, R * 1.35],
        [0.2, R],
        [L * 0.45, R * 0.97],
        [L - 0.42, R * 0.82],
        [L - 0.36, R * 1.05],
        [L - 0.3, R * 0.85],
        [L - 0.08, R * 1.5],
      ],
      s.thin ? 6 : 8,
      M,
    );
    const h = R * 1.75;
    for (const u of [0, L - 0.09]) s.box(u, -h, z, u + 0.07, h, z + h * 1.9, M);
  });
}
export function pipe(c, x, y, L = 2.8, R = 0.2, turn = 0, z = 0) {
  const { s, m } = c,
    I = irons(c),
    M = odds(x, y, z) < 0.3 ? I.fresh : I.old;
  about(s, x, y, turn, () =>
    turned(
      s,
      0,
      0,
      z,
      [
        [0, R * 1.28],
        [0.2, R * 1.28],
        [0.27, R],
        [L, R],
      ],
      s.thin ? 6 : 8,
      M,
      m.soot,
    ),
  );
}
// Pipes in a heap, sockets this way and that.
export function pipes(c, x, y, L, R, n, turn = 0, high = 3) {
  const { s } = c;
  s.push(x, y, 0, turn);
  for (let k = 0; k < high; k++)
    for (let i = 0; i < n - k; i++) {
      const e = (odds(x, i, k) - 0.5) * 0.18,
        v = (i + k * 0.5) * R * 2.62,
        z = k * R * 2.25;
      if ((i + k) % 2) pipe(c, e, v, L, R, 0, z);
      else {
        s.push(L + e, v, 0, 2);
        pipe(c, 0, 0, L, R, 0, z);
        s.pop();
      }
    }
  s.pop();
}
// A wheel or pulley lying flat; a few of them make a pile.
export function flatWheel(c, x, y, R, z = 0, w = 0.16) {
  const { s } = c,
    I = irons(c),
    M = odds(x, y, z) < 0.4 ? I.fresh : I.old,
    n = s.thin ? 8 : 14,
    k = 5,
    a0 = odds(x, z) * T,
    p = (a, r, h) => [x + cos(a) * r, y + sin(a) * r, z + h],
    from = s.n;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * T,
      b = ((i + 1) / n) * T;
    s.quad2(p(a, R, 0), p(b, R, 0), p(b, R, w), p(a, R, w), M);
    s.quad2(p(b, R - 0.11, 0), p(a, R - 0.11, 0), p(a, R - 0.11, w), p(b, R - 0.11, w), M);
  }
  s.smooth(from, 50);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * T,
      b = ((i + 1) / n) * T;
    s.quad2(p(a, R - 0.11, w), p(a, R, w), p(b, R, w), p(b, R - 0.11, w), M);
  }
  for (let i = 0; i < k; i++) {
    const a = a0 + (i / k) * T;
    strut(s, p(a, 0.06, w * 0.5), p(a, R - 0.06, w * 0.5), 0.09, w * 0.6, M);
  }
  s.cyl(x, y, z, 0.13, z + w * 1.3, 0.13, 7, M, 0, c.m.soot);
}
export function wheels(c, x, y, R, n) {
  for (let i = 0; i < n; i++)
    flatWheel(c, x + (odds(x, i) - 0.5) * 0.16, y + (odds(y, i) - 0.5) * 0.16, R * (1 - 0.06 * i), i * 0.2);
}
// Gratings for drains and stokeholds, stacked; the top one is seen to be a grating.
export function gratings(c, x, y, n = 5, w = 1.15, d = 0.62) {
  const { s, m } = c,
    I = irons(c);
  for (let i = 0; i < n; i++) {
    const from = note(s),
      z = i * 0.075,
      M = i % 3 === 1 ? I.fresh : I.old,
      top = i === n - 1;
    if (!top) s.box(x, y, z, x + w, y + d, z + 0.055, M);
    else {
      s.quad([x, y, z + 0.01], [x + w, y, z + 0.01], [x + w, y + d, z + 0.01], [x, y + d, z + 0.01], m.soot);
      for (const v of [0, d - 0.07]) s.box(x, y + v, z, x + w, y + v + 0.07, z + 0.06, M);
      const k = s.thin ? 4 : 6;
      for (let j = 0; j <= k; j++) {
        const u = x + ((w - 0.065) * j) / k;
        s.quad([u, y, z + 0.058], [u + 0.065, y, z + 0.058], [u + 0.065, y + d, z + 0.058], [u, y + d, z + 0.058], M);
      }
    }
    tilt(s, from, x + w / 2, y + d / 2, (odds(x, y, i) - 0.5) * 0.22);
  }
}
// Panels of railing leant against a wall at y; dir: which way they lean out.
export function railings(c, x, y, n = 3, dir = -1, w = 1.7, h = 1.25) {
  const { s } = c,
    I = irons(c);
  for (let i = 0; i < n; i++) {
    const M = i % 2 ? I.old : I.fresh,
      u0 = x + (odds(x, i, 'rail') - 0.5) * 0.5,
      foot = y + dir * (0.42 + i * 0.1),
      at = (u, v) => [u0 + u, foot - dir * ((0.34 * v) / h), v];
    for (const v of [0.12, h - 0.2]) s.quad2(at(0, v), at(w, v), at(w, v + 0.06), at(0, v + 0.06), M);
    const k = s.thin ? 5 : 11;
    for (let j = 0; j <= k; j++) {
      const u = ((w - 0.035) * j) / k;
      s.quad2(at(u, 0.02), at(u + 0.035, 0.02), at(u + 0.035, h - 0.06), at(u, h - 0.06), M);
      s.tri(at(u - 0.025, h - 0.07), at(u + 0.06, h - 0.07), at(u + 0.017, h + 0.06), M);
    }
  }
}
// Moulding boxes: bottomless frames of iron with the black sand still in some of them.
export function flasks(c, x, y, n, w = 1.05, d = 0.8) {
  const { s, m } = c,
    I = irons(c);
  let z = 0;
  for (let i = 0; i < n; i++) {
    const from = note(s),
      h = 0.2 + 0.1 * odds(x, y, i),
      M = odds(x, i, y) < 0.3 ? I.fresh : I.old,
      t = 0.05,
      top = i === n - 1;
    const O = [
        [0, 0],
        [w, 0],
        [w, d],
        [0, d],
      ].map(([a, b]) => [x + a, y + b]),
      N = [
        [t, t],
        [w - t, t],
        [w - t, d - t],
        [t, d - t],
      ].map(([a, b]) => [x + a, y + b]);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) & 3;
      s.quad2([...O[j], z], [...O[k], z], [...O[k], z + h - 0.02], [...O[j], z + h - 0.02], M);
      if (top) {
        s.quad2([...O[j], z + h - 0.02], [...O[k], z + h - 0.02], [...N[k], z + h - 0.02], [...N[j], z + h - 0.02], M);
        s.quad2([...N[k], z + h - 0.12], [...N[j], z + h - 0.12], [...N[j], z + h - 0.02], [...N[k], z + h - 0.02], M);
      }
    }
    if (top) {
      s.quad2(...N.map(p => [...p, z + h - 0.11]), I.sand);
      s.quad2(
        [x + w * 0.47, y + t, z + h - 0.04],
        [x + w * 0.53, y + t, z + h - 0.04],
        [x + w * 0.53, y + d - t, z + h - 0.04],
        [x + w * 0.47, y + d - t, z + h - 0.04],
        M,
      );
    }
    for (const u of [-0.1, w])
      s.quad2(
        [x + u, y + d * 0.3, z + h * 0.6],
        [x + u + 0.1, y + d * 0.3, z + h * 0.6],
        [x + u + 0.1, y + d * 0.38, z + h * 0.6],
        [x + u, y + d * 0.38, z + h * 0.6],
        M,
      );
    tilt(s, from, x + w / 2, y + d / 2, (odds(x, y, i, 'turned') - 0.5) * 0.3);
    z += h;
  }
}
// Pig iron, as it came from the furnace: rough bars laid crosswise, layer on layer.
export function pigs(c, x, y, L, layers) {
  const { s } = c,
    I = irons(c),
    k = Math.floor(L / 0.17);
  for (let j = 0; j < layers; j++)
    for (let i = 0; i < k; i++) {
      if (j === layers - 1 && odds(x, i, 'gone') < 0.3) continue;
      const M = odds(i, j, x) < 0.25 ? I.fresh : I.old,
        e = (odds(x, i, j) - 0.5) * 0.12,
        v = i * 0.17,
        z = j * 0.12,
        A = (u, q, h) => (j % 2 ? [x + v + q, y + u, z + h] : [x + u, y + v + q, z + h]),
        P = u => [A(u, 0.005, 0), A(u, 0.15, 0), A(u, 0.12, 0.11), A(u, 0.035, 0.11)],
        a = P(e),
        b = P(L + e);
      s.quad2(a[0], b[0], b[3], a[3], M);
      s.quad2(a[3], b[3], b[2], a[2], M);
      s.quad2(a[2], b[2], b[1], a[1], M);
      if (i % 2 || j === layers - 1) {
        s.quad2(...a, M);
        s.quad2(...b, M);
      }
    }
}
