// Checks on a planned region, without a browser.   node world/test.mjs [seed]
// Does every building raise and pack for the graphics card, does the record agree with itself, does the same seed give
// the same world, and does any plot lie on a street, on water or on another plot.
import { make, PLACES } from './make.mjs';
import { check } from '../record.mjs';
import { raise } from '../raise.mjs';
import * as G from './region.mjs';
import { overlaps } from './lay.mjs';
import { mean, toSeg, dist, inPoly } from '../../buildings/parcels.mjs';
import { packMesh } from '../../buildings/gpu-worker.mjs';
const mixp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// Points all along a plot's edge, k metres inside it. Works for bent shapes too, whose middle may lie outside them.
const inset = (P, k, step) =>
  P.flatMap((a, i) => {
    const b = P[(i + 1) % P.length],
      L = dist(a, b) || 1,
      n = [(-(b[1] - a[1]) / L) * k, ((b[0] - a[0]) / L) * k],
      N = Math.max(1, Math.ceil(L / step));
    return Array.from({ length: N }, (_, j) => {
      const p = mixp(a, b, (j + 0.5) / N);
      return [p[0] + n[0], p[1] + n[1]];
    });
  }).filter(p => inPoly(P, p) && P.every((a, i) => toSeg(p, a, P[(i + 1) % P.length]) > k - 0.02));
// Streets nobody can reach. Two streets hang together only where they share a point: one that merely touches another is
// an island, and no cart gets there. The region's roads join the places; a road takes up a street that ends or passes
// within 2 m of its own end.
export function islands(w) {
  const up = [],
    find = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    key = p => Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50),
    at = new Map(),
    of = [],
    S = Object.values(w.streets).filter(s => s.gone == null && s.cls !== 'steps' && s.cls !== 'path'),
    node = p => {
      const k = key(p);
      if (!at.has(k)) {
        at.set(k, up.length);
        up.push(up.length);
        of.push(p);
      }
      return at.get(k);
    };
  for (const s of S)
    s.pts.forEach((p, i) => {
      const a = node(p);
      if (i) up[find(a)] = find(node(s.pts[i - 1]));
    });
  const n = of.length;
  for (const r of Object.values(w.roads)) {
    let one = -1;
    for (const p of r.pts)
      for (let i = 0; i < n; i++)
        if (Math.abs(of[i][0] - p[0]) < 2 && Math.abs(of[i][1] - p[1]) < 2) {
          if (one < 0) one = i;
          else up[find(i)] = find(one);
        }
  }
  const len = new Map();
  for (const s of S) {
    const c = find(node(s.pts[0])),
      q = len.get(c) || { m: 0, ids: [], at: s.pts[0], places: new Set() };
    q.m += s.pts.reduce((a, p, i) => (i ? a + dist(p, s.pts[i - 1]) : 0), 0);
    q.ids.push(s.id);
    q.places.add(s.place);
    len.set(c, q);
  }
  return [...len.values()]
    .sort((a, b) => b.m - a.m)
    .slice(1)
    .map(q => ({ ...q, places: [...q.places] }));
}
// What is wrong with the plots of a world, and with its streets: a list of sentences.
export function faults(w, place) {
  const bad = [],
    P = Object.values(w.plots).filter(p => p.gone == null && (!place || p.place === place)),
    S = Object.values(w.streets).filter(s => s.gone == null && (!place || s.place === place));
  for (const p of P) {
    const m0 = mean(p.poly),
      pts = [...inset(p.poly, 0.5, 1.5), ...(inPoly(p.poly, m0) ? [m0] : [])];
    let on = 0;
    for (const s of S) {
      if (s.place !== p.place || on) continue;
      const r = s.w / 2 + s.walk;
      for (let i = 1; i < s.pts.length && !on; i++) {
        const a = s.pts[i - 1],
          b = s.pts[i];
        if (pts.some(v => toSeg(v, a, b) < r - 0.3)) {
          bad.push(`${p.id} (${p.place}, ${w.buildings[p.building]?.kit || 'free'}) lies on street ${s.id}`);
          on = 1;
        }
      }
    }
    if (pts.some(([x, y]) => G.RIVER.d(x, y) < G.HALF + 4)) bad.push(`${p.id} (${p.place}) is in the river`);
    else if (pts.some(([x, y]) => G.BROOK.d(x, y) < 3)) bad.push(`${p.id} (${p.place}) is in the brook`);
    const s = w.streets[p.on];
    if (!s) bad.push(`${p.id} (${p.place}) faces no street`);
    else {
      const m = p.poly
          .map((a, i) =>
            p.street[i] || p.farm /* a labourer's cottage may stand gable-end to its lane, its door to the side */
              ? mixp(a, p.poly[(i + 1) % p.poly.length], 0.5)
              : null,
          )
          .filter(Boolean),
        d = Math.min(
          ...m.map(v => {
            let e = 1e9;
            for (let i = 1; i < s.pts.length; i++) e = Math.min(e, toSeg(v, s.pts[i - 1], s.pts[i]));
            return e;
          }),
        );
      if (d > s.w / 2 + s.walk + 3.5) bad.push(`${p.id} (${p.place}) stands ${d.toFixed(1)} m from street ${s.id}`);
    }
  }
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++) {
      const a = P[i],
        b = P[j];
      if (a.place !== b.place || dist(a.poly[0], b.poly[0]) > 200) continue;
      if (overlaps(a.poly, b.poly, 0.4)) bad.push(`${a.id} and ${b.id} (${a.place}) overlap`);
    }
  for (const q of islands(w))
    if (!place || q.places.includes(place))
      bad.push(
        `${q.ids.slice(0, 4).join(', ')}${q.ids.length > 4 ? ' ...' : ''} (${q.places.join(', ')}) can't be reached by any street: ${Math.round(q.m)} m from ${q.at.slice(0, 2).map(Math.round)}`,
      );
  return bad;
}
if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const seed = +(process.argv[2] || 1),
    t = performance.now(),
    w = make(seed),
    A = JSON.stringify(w),
    again = JSON.stringify(make(seed)) === A;
  console.log('made twice in', ((performance.now() - t) / 1000).toFixed(1), 's; same both times:', again);
  console.log(
    'check',
    check(w),
    'no room for',
    Object.entries(PLACES).flatMap(([k, d]) => (d.lost || []).map(l => `${k} ${l}`)),
  );
  const T = {};
  let bad = 0;
  for (const b of Object.values(w.buildings)) {
    const t0 = performance.now();
    try {
      const r = raise(w, b.id);
      packMesh(r.s);
      const k = (T[b.kit + (r.stand ? ' (stand-in)' : '')] ??= { n: 0, tris: 0, most: 0, ms: 0 });
      k.n++;
      k.tris += r.s.n;
      k.most = Math.max(k.most, r.s.n);
      k.ms += performance.now() - t0;
    } catch (e) {
      bad++;
      console.log(b.id, b.kit, e.message);
    }
  }
  for (const k of Object.values(T)) {
    k.avg = Math.round(k.tris / k.n);
    k.ms = Math.round(k.ms / k.n);
  }
  console.table(T);
  console.log(Object.keys(w.buildings).length, 'buildings,', bad, 'did not raise or pack');
  const f = faults(w);
  console.log(f.length, 'faults in the plots');
  for (const q of f) console.log(' ', q);
  process.exit(bad || !again || f.length ? 1 : 0);
}
