// What stands on nobody's plot, set down where the region says: hedges, gates, carts and beasts, river water, the weir,
// bridges, the railway. The models are kits/land.mjs's and kits/works-weir.mjs's; only the water is made here.
// Anything there are many of is one small model and a list of places, which costs almost nothing in a bake. The rest
// are single meshes.
import * as G from './region.mjs';
import { runs } from '../../buildings/water.mjs';
import { Scene } from '../../buildings/core.mjs';
import { turn } from '../../buildings/lots.mjs';
import { dist, mixp, sub, unit, add } from '../../buildings/parcels.mjs';
import * as L from '../kits/land.mjs';
import { raiseWeir } from '../kits/works-weir.mjs';
import { atan2, cos, sin } from '../core/sums.mjs';
export const HEDGE = 6.4;
export const fine = (p, step) => {
  const o = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const n = Math.max(1, Math.ceil(dist(p[i], p[i - 1]) / step));
    for (let k = 1; k <= n; k++) o.push(k === n ? p[i] : mixp(p[i - 1], p[i], k / n));
  }
  return o;
};
export const hedges = (month, lod) =>
  [0, 1, 2, 3].map(
    i =>
      L.line(
        null,
        'hedge',
        [
          [-HEDGE / 2 - 0.15, 0],
          [HEDGE / 2 + 0.15, 0],
        ],
        { seed: i + 3, month, lod, wild: 0.2 + 0.2 * i, leaves: 20 },
      ).s,
  );
const kept = new Map();
export const thing = (name, v) => {
  const k = name + v;
  if (!kept.has(k)) kept.set(k, L.thing(name, v));
  return kept.get(k);
};

// River water: a sheet a little wider than the river's bed, so the bank decides where the edge falls. It breaks at the
// weir.
const WATER = { type: 'water', c: [0.03, 0.04, 0.036], age: 0 };
export function river({ E, loc }) {
  const R = G.RIVER,
    out = [],
    half = G.HALF + 3.5,
    P = [];
  for (let s = 0; s <= R.L; s += 10) P.push(s);
  P.push(G.WEIR_S - 0.01, G.WEIR_S + 0.01);
  P.sort((a, b) => a - b);
  let run = [];
  const flush = () => {
    if (run.length > 1) {
      const s = new Scene(),
        m = s.material(WATER);
      for (let i = 1; i < run.length; i++) {
        const a = run[i - 1],
          b = run[i];
        if (a.s < G.WEIR_S && b.s > G.WEIR_S) continue;
        for (let k = 0; k < 4; k++) {
          const p = (q, t) => [...add(q.p, q.n, half * (1 - t / 2)), q.z];
          s.quad(p(a, k), p(a, k + 1), p(b, k + 1), p(b, k), m, runs(a.a));
        }
      }
      out.push({ s, F: 0, kind: 'water' });
    }
    run = [];
  };
  for (const s of P) {
    const [x, y, a] = R.at(s),
      p = loc([x, y]),
      n = [-sin(a), cos(a)];
    if (p[0] < E[0] - 60 || p[1] < E[1] - 60 || p[0] > E[2] + 60 || p[1] > E[3] + 60) {
      flush();
      continue;
    }
    run.push({ s, p, n, a, z: G.level(x, s > G.WEIR_S) });
    if (run.length > 24) {
      const last = run.at(-1);
      flush();
      run = [last];
    }
  }
  flush();
  return out;
}
export function weir(w, q) {
  const r = raiseWeir(w, q.id);
  return { s: r.s, F: r.z, kind: 'weir', thing: q.id };
}
// A road bridge between two points of a street, or for the railway. water(x, y): level of the river there. h: the
// ground.
export function bridge(pts, o, h, water) {
  const a = pts[0],
    b = pts.at(-1),
    m = mixp(a, b, 0.5),
    za = a[2] ?? a.z ?? h(...a),
    zb = b[2] ?? b.z ?? h(...b),
    z = Math.max(za, zb),
    low = water(...m),
    u = unit(sub(b, a)),
    s = L.bridge({
      span: dist(a, b),
      width: o.w + 2 * o.walk + 1.2,
      walk: o.walk,
      water: z - low,
      bed: x => h(...add(m, u, x)) - z,
      surface: o.surface,
      kind: o.kind ?? 'stone',
      seed: 3,
    });
  turn(s, m, atan2(u[1], u[0]));
  return { s, F: z, kind: 'bridge' };
}
export function railway(pts, h, gaps) {
  const s = new Scene();
  L.line(s, 'track', pts, { h, seed: 5, gaps });
  return { s, F: 0, kind: 'track' };
}
