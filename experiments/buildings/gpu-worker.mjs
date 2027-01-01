// Builds one patch of town off the main thread and hands back a mesh ready for the graphics card.
import { Scene } from './core.mjs';
import { city, BW, BD, RW } from './street.mjs';
import { TYPES } from './glsl.mjs';
import { STUFFS, stuffRow } from './stuff.mjs';
import { roundSeeds } from './round.mjs';
import { atan2 } from '../prototype/core/sums.mjs';
export const PX = BW + RW,
  PY = BD + RW;
const BASE = [
  ['mixed', 'mixed', 'suburb'],
  ['downtown', 'downtown', 'mixed'],
  ['mixed', 'industry', 'suburb'],
];
// Patch (i, j) covers k x k blocks. The same patch always comes out the same.
export function patch(i, j, k, thin = 0, leaves = 1) {
  const s = new Scene();
  s.thin = thin;
  s.leaves = leaves;
  const plan = Array.from({ length: k }, (_, b) =>
    Array.from({ length: k }, (_, a) => BASE[((((j + 1) * k - 1 - b) % 3) + 3) % 3][(((i * k + a) % 3) + 3) % 3]),
  );
  s.push(i * k * PX, j * k * PY);
  city(s, 1 + (((i * 7349 + j * 9151 + k * 31) >>> 0) % 99991), plan, {}, undefined, undefined, true);
  s.pop();
  return s;
}
// A window, a door or a mark on a wall that knows its own lower left corner (spot) and its size (wide, high): see
// facing.mjs. glaze: what sort of window, a whole number, and the depth of its reveal after the point.
// Iron bent over a round roof: bentIron() in facing.mjs.
const bentRow = q => [
  q.age ?? 0.35,
  q.bend,
  16,
  q.laps?.[0] ?? 1,
  atan2(q.axis[1], q.axis[0]),
  q.laps?.[1] ?? 2,
  0,
  q.old || 0,
];
const spotRow = q =>
  q.type === 'glass'
    ? [q.age ?? 0.35, 1 + q.glaze, q.occ ?? 1, q.spot[2], q.spot[0], q.spot[1], q.wide, q.high]
    : [
        q.age ?? 0.35,
        q.high,
        (q.sign >= 0 ? 32 + q.sign : q.skin) + (q.eaves ? 0.25 : 0),
        q.spot[2],
        q.spot[0],
        q.spot[1],
        q.wide,
        q.old || 0,
      ];
export function packMesh(s) {
  const buf = new ArrayBuffer(s.n * 60),
    f = new Float32Array(buf),
    u = new Uint32Array(buf),
    lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9],
    p = s.pos,
    n = s.n,
    R = roundSeeds(s);
  for (let i = 0; i < n * 3; i++) {
    const o = i * 5,
      q = i * 3,
      t = (i / 3) | 0;
    f[o + 3] = R?.get(t)?.[i % 3] ?? s.seed[t];
    u[o + 4] = s.mat[t];
    for (let a = 0; a < 3; a++) {
      const v = (f[o + a] = p[q + a]);
      if (v < lo[a]) lo[a] = v;
      if (v > hi[a]) hi[a] = v;
    }
  }
  const W = 1020,
    H = Math.ceil((s.mats.length * 3) / W),
    mats = new Float32Array(W * H * 4);
  s.mats.forEach((q, i) =>
    mats.set(
      [
        ...q.c,
        TYPES.indexOf(q.type),
        ...(STUFFS[q.type]
          ? stuffRow(q)
          : q.type === 'corr' && q.bend
            ? bentRow(q)
            : q.spot
              ? spotRow(q)
              : [
                  q.age ?? 0.35,
                  q.refl || q.tint || 0,
                  q.occ ?? (q.skin ?? 1) + (q.eaves ? 0.25 : 0),
                  q.org[2],
                  q.ivy || 0,
                  q.soot || 0,
                  q.dry || 0,
                  q.old || 0,
                ]),
      ],
      i * 12,
    ),
  );
  return { buf, n: n * 3, mats, lo, hi, masses: new Float32Array(s.masses.flat()) };
}
if (typeof WorkerGlobalScope !== 'undefined')
  onmessage = ({ data: { id, i, j, k, thin, leaves } }) => {
    const t = performance.now(),
      m = packMesh(patch(i, j, k, thin, leaves));
    postMessage({ id, i, j, ...m, ms: performance.now() - t }, [m.buf, m.mats.buffer, m.masses.buffer]);
  };
