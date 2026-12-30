// Round things of few faces, lit smoothly. A kit says so in the material: s.material({ ..., round: 1 }), or round: 40 for the sharpest angle, in degrees, that still counts as round (55 if it doesn't say).
// Nothing else changes for the kit: the normals are worked out from the finished model when it is packed, after all bending, turning and settling.
//   normals(pos, faces, angle) -> Float32Array, 9 numbers a face: a normal for every corner, the mean of the faces that meet there within the angle.   pos: 9 numbers a face. faces: which of them belong to the round thing.
import { leafSeed, SORTS } from './leaf.mjs';
export function normals(pos, faces, angle = 55) {
  const n = faces.length, N = new Float32Array(n * 3), out = new Float32Array(n * 9), at = new Map(), most = Math.cos(angle * Math.PI / 180), key = o => Math.round(pos[o] * 500) + ',' + Math.round(pos[o + 1] * 500) + ',' + Math.round(pos[o + 2] * 500);
  for (let i = 0; i < n; i++) { const o = faces[i] * 9, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2], bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2]; N[i * 3] = ay * bz - az * by; N[i * 3 + 1] = az * bx - ax * bz; N[i * 3 + 2] = ax * by - ay * bx; for (let k = 0; k < 3; k++) { const q = key(o + k * 3); (at.get(q) || at.set(q, []).get(q)).push(i); } }
  for (let i = 0; i < n; i++) { const o = faces[i] * 9, x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], l = Math.hypot(x, y, z) || 1; for (let k = 0; k < 3; k++) { let X = 0, Y = 0, Z = 0; for (const j of at.get(key(o + k * 3))) { const u = N[j * 3], v = N[j * 3 + 1], w = N[j * 3 + 2], m = Math.hypot(u, v, w) || 1; if ((u * x + v * y + w * z) / (l * m) >= most) { X += u; Y += v; Z += w; } } const m = Math.hypot(X, Y, Z) || 1; out.set([X / m, Y / m, Z / m], i * 9 + k * 3); } }
  return out;
}
// For the packed meshes of the game: a seed for every corner of a round face, or null if nothing in the scene is round. The normal takes the seed's place; what is left of it still tells one piece from another.
export function roundSeeds(s) {
  const by = new Map(); for (let i = 0; i < s.n; i++) { const m = s.mats[s.mat[i]]; if (!m.round || s.seed[i] < 0) continue; let L = by.get(s.mat[i]); if (!L) by.set(s.mat[i], L = []); L.push(i); } if (!by.size) return null;
  const out = new Map(); for (const [k, L] of by) { const r = s.mats[k].round, N = normals(s.pos, L, r > 1 ? r : 55); L.forEach((f, i) => { const own = Math.abs(s.seed[f] * 7.31) % 1; out.set(f, [0, 3, 6].map(q => leafSeed(own, [N[i * 9 + q], N[i * 9 + q + 1], N[i * 9 + q + 2]], 'round'))); }); } return out;
}
export const ROUND = SORTS.round;
