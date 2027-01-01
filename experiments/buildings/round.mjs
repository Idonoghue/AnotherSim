// Round things of few faces, lit smoothly. A kit says so in the material: s.material({ ..., round: 1 }), or round: 40
// for the sharpest angle, in degrees, that still counts as round (55 if it doesn't say).
// Nothing else changes for the kit: the normals are worked out from the finished model when it is packed, after all
// bending, turning and settling.
//   normals(pos, faces, angle) -> Float32Array, 9 numbers a face: a normal for every corner, the mean of the faces that
//   meet there within the angle.   pos: 9 numbers a face. faces: which of them belong to the round thing.
import { leafSeed, SORTS } from './leaf.mjs';
import { cos, hypot } from '../prototype/core/sums.mjs';
// Numbers for corners: those that round to the same centimetre get the same, counted from 0 in the order they come. n:
// how many corners at most. per: 100 for a centimetre, 500 for two millimetres.
export const corners = (n, per = 100) => {
  let size = 1024;
  while (size < n * 2) size *= 2;
  const at = new Int32Array(size).fill(-1),
    X = new Int32Array(n),
    Y = new Int32Array(n),
    Z = new Int32Array(n);
  let many = 0;
  return (x, y, z) => {
    x = Math.round(x * per);
    y = Math.round(y * per);
    z = Math.round(z * per);
    let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
    h = (h ^ (h >>> 15)) & (size - 1);
    for (let i; (i = at[h]) >= 0; h = (h + 1) & (size - 1)) if (X[i] === x && Y[i] === y && Z[i] === z) return i;
    X[many] = x;
    Y[many] = y;
    Z[many] = z;
    return (at[h] = many++);
  };
};
export function normals(pos, faces, angle = 55) {
  const n = faces.length,
    N = new Float32Array(n * 3),
    out = new Float32Array(n * 9),
    at = [],
    most = cos((angle * Math.PI) / 180),
    named = corners(n * 3, 500),
    of = new Int32Array(n * 3),
    long = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const o = faces[i] * 9,
      ax = pos[o + 3] - pos[o],
      ay = pos[o + 4] - pos[o + 1],
      az = pos[o + 5] - pos[o + 2],
      bx = pos[o + 6] - pos[o],
      by = pos[o + 7] - pos[o + 1],
      bz = pos[o + 8] - pos[o + 2];
    N[i * 3] = ay * bz - az * by;
    N[i * 3 + 1] = az * bx - ax * bz;
    N[i * 3 + 2] = ax * by - ay * bx;
    for (let k = 0; k < 3; k++) {
      const p = o + k * 3,
        q = (of[i * 3 + k] = named(pos[p], pos[p + 1], pos[p + 2]));
      (at[q] ||= []).push(i);
    }
    long[i] = hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
  }
  for (let i = 0; i < n; i++) {
    const x = N[i * 3],
      y = N[i * 3 + 1],
      z = N[i * 3 + 2],
      l = long[i];
    for (let k = 0; k < 3; k++) {
      let X = 0,
        Y = 0,
        Z = 0;
      for (const j of at[of[i * 3 + k]]) {
        const u = N[j * 3],
          v = N[j * 3 + 1],
          w = N[j * 3 + 2],
          m = long[j];
        if ((u * x + v * y + w * z) / (l * m) >= most) {
          X += u;
          Y += v;
          Z += w;
        }
      }
      const m = hypot(X, Y, Z) || 1,
        p = i * 9 + k * 3;
      out[p] = X / m;
      out[p + 1] = Y / m;
      out[p + 2] = Z / m;
    }
  }
  return out;
}
// For the packed meshes of the game: a seed for every corner of a round face, or null if nothing in the scene is round.
// The normal takes the seed's place; what is left of it still tells one piece from another.
export function roundSeeds(s) {
  const by = new Map();
  for (let i = 0; i < s.n; i++) {
    const m = s.mats[s.mat[i]];
    if (!m.round || s.seed[i] < 0) continue;
    let L = by.get(s.mat[i]);
    if (!L) by.set(s.mat[i], (L = []));
    L.push(i);
  }
  if (!by.size) return null;
  const out = new Map();
  for (const [k, L] of by) {
    const r = s.mats[k].round,
      N = normals(s.pos, L, r > 1 ? r : 55);
    L.forEach((f, i) => {
      const own = Math.abs(s.seed[f] * 7.31) % 1;
      out.set(
        f,
        [0, 3, 6].map(q => leafSeed(own, [N[i * 9 + q], N[i * 9 + q + 1], N[i * 9 + q + 2]], 'round')),
      );
    });
  }
  return out;
}
export const ROUND = SORTS.round;
