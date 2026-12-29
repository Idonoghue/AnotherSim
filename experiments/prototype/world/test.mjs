// Checks on a planned region, without a browser.   node world/test.mjs [seed]
// Does every building raise, does the record agree with itself, does the same seed give the same world, and does any plot lie on a street, on water or on another plot.
import { make, PLACES } from './make.mjs'; import { check } from '../record.mjs'; import { raise } from '../raise.mjs'; import * as G from './region.mjs'; import { overlaps } from './lay.mjs'; import { mean, toSeg, dist } from '../../buildings/parcels.mjs';
const mixp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const inset = (P, k) => { const m = mean(P); return P.map(p => { const d = dist(p, m) || 1; return mixp(p, m, Math.min(.9, k / d)); }); };
const rim = (P, step) => P.flatMap((a, i) => { const b = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(dist(a, b) / step)); return Array.from({ length: n }, (_, k) => mixp(a, b, k / n)); });
// What is wrong with the plots of a world: a list of sentences.
export function faults(w, place) {
  const bad = [], P = Object.values(w.plots).filter(p => p.gone == null && (!place || p.place === place)), S = Object.values(w.streets).filter(s => s.gone == null && (!place || s.place === place));
  for (const p of P) { const q = inset(p.poly, .6), pts = [...rim(q, 2), mean(p.poly)]; let on = 0; for (const s of S) { if (s.place !== p.place || on) continue; const r = s.w / 2 + s.walk; for (let i = 1; i < s.pts.length && !on; i++) { const a = s.pts[i - 1], b = s.pts[i]; if (pts.some(v => toSeg(v, a, b) < r - .3)) { bad.push(`${p.id} (${p.place}, ${w.buildings[p.building]?.kit || 'free'}) lies on street ${s.id}`); on = 1; } } }
    if (pts.some(([x, y]) => G.RIVER.d(x, y) < G.HALF + 4)) bad.push(`${p.id} (${p.place}) is in the river`); else if (pts.some(([x, y]) => G.BROOK.d(x, y) < 3)) bad.push(`${p.id} (${p.place}) is in the brook`);
    const s = w.streets[p.on]; if (!s) bad.push(`${p.id} (${p.place}) faces no street`); else { const m = p.poly.map((a, i) => p.street[i] ? mixp(a, p.poly[(i + 1) % p.poly.length], .5) : null).filter(Boolean), d = Math.min(...m.map(v => { let e = 1e9; for (let i = 1; i < s.pts.length; i++) e = Math.min(e, toSeg(v, s.pts[i - 1], s.pts[i])); return e; })); if (d > s.w / 2 + s.walk + 3.5) bad.push(`${p.id} (${p.place}) stands ${d.toFixed(1)} m from street ${s.id}`); } }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (a.place !== b.place || dist(a.poly[0], b.poly[0]) > 200) continue; if (overlaps(a.poly, b.poly, .4)) bad.push(`${a.id} and ${b.id} (${a.place}) overlap`); }
  return bad;
}
if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const seed = +(process.argv[2] || 1), t = performance.now(), w = make(seed), A = JSON.stringify(w), again = JSON.stringify(make(seed)) === A; console.log('made twice in', ((performance.now() - t) / 1000).toFixed(1), 's; same both times:', again); console.log('check', check(w), 'no room for', Object.entries(PLACES).flatMap(([k, d]) => (d.lost || []).map(l => `${k} ${l}`)));
  const T = {}; let bad = 0; for (const b of Object.values(w.buildings)) { const t0 = performance.now(); try { const r = raise(w, b.id), k = T[b.kit + (r.stand ? ' (stand-in)' : '')] ??= { n: 0, tris: 0, most: 0, ms: 0 }; k.n++; k.tris += r.s.n; k.most = Math.max(k.most, r.s.n); k.ms += performance.now() - t0; } catch (e) { bad++; console.log(b.id, b.kit, e.message); } }
  for (const k of Object.values(T)) { k.avg = Math.round(k.tris / k.n); k.ms = Math.round(k.ms / k.n); } console.table(T); console.log(Object.keys(w.buildings).length, 'buildings,', bad, 'did not raise'); const f = faults(w); console.log(f.length, 'faults in the plots'); for (const q of f) console.log(' ', q); process.exit(bad || !again || f.length ? 1 : 0);
}
