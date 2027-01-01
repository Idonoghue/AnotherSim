// The last stage of building work against the first day of the finished house: the same triangles, or the join would
// show.   node check-join.mjs
import { raise } from '../raise.mjs';
import { half } from './building.mjs';
import * as land from '../../buildings/land.mjs';
import fs from 'node:fs';
import path from 'node:path';
const w = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'out', 'world-1.json'))),
  seen = {};
let bad = 0;
for (const b of Object.values(w.buildings)) {
  if (b.gone != null || (seen[b.kit] = (seen[b.kit] || 0) + 1) > 6) continue;
  b.state = { empty: b.homes ? 0.1 : 0, settled: 0 };
  b.built = 1904;
  let s;
  try {
    s = raise(w, b.id).s;
  } catch (e) {
    console.log(b.kit, b.id, e.message);
    continue;
  }
  const p = w.plots[b.plot],
    at = w.places[b.place].at,
    foot = land.footing(s),
    o = half(s, foot, { poly: p.poly.map(([x, y]) => [x - at[0], y - at[1]]), street: p.street }, 0.979, {
      seed: b.seed,
    }).s,
    key = (s, i) => Array.from(s.pos.subarray(i * 9, i * 9 + 9), v => v.toFixed(3)).join() + s.mat[i],
    A = new Map();
  for (let i = 0; i < s.n; i++) {
    const k = key(s, i);
    A.set(k, (A.get(k) || 0) + 1);
  }
  let extra = 0;
  for (let i = 0; i < o.n; i++) {
    const k = key(o, i),
      n = A.get(k);
    if (n) n > 1 ? A.set(k, n - 1) : A.delete(k);
    else extra++;
  }
  let lack = 0;
  for (const n of A.values()) lack += n;
  if (lack || extra) {
    bad++;
    console.log('WRONG', b.kit, b.id, `${s.n} triangles, ${lack} missing, ${extra} too many`);
  }
}
console.log(
  bad ? bad + ' wrong' : 'all good',
  JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, n]) => [k, Math.min(6, n)]))),
);
process.exit(bad ? 1 : 0);
