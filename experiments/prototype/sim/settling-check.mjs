// How many buildings change a month because people have settled in, and does the first day leave the drawings alone?
// node sim/settling-check.mjs [seed] [years]
import { load } from '../world/make.mjs';
import { start, month } from './index.mjs';
import * as A from './acts.mjs';
import * as R from '../record.mjs';
import { G } from '../core/game.mjs';
const [seed = 1, years = 10] = process.argv.slice(2).map(Number),
  w = start(await load(seed));
console.log(
  'settled written before the first month:',
  Object.values(w.buildings).filter(b => b.state.settled != null).length,
);
const young = {};
for (const b of R.buildingsIn(w))
  if (1904 - b.built < (G.kits[b.kit].settles || 0)) young[b.kit] = (young[b.kit] || 0) + 1;
console.log('still growing on the first day:', JSON.stringify(young), 'of', R.buildingsIn(w).length);
const N = {},
  all = {};
let bytes = 0;
for (let t = 0; t < years * 12; t++) {
  const was = new Map(Object.values(w.buildings).map(b => [b.id, b.state.settled])),
    n = w.log.length;
  if (t === 2)
    for (const p of Object.values(w.plots)
      .filter(p => p.place === 'marrable' && !p.building && p.owner === 'administration')
      .slice(0, 10))
      A.build(w, { plot: p.id, kit: 'cottage' });
  month(w);
  const L = w.log.slice(n),
    ids = {};
  for (const e of L)
    if (e.type === 'altered') {
      const b = w.buildings[e.id];
      (ids[b.place] ||= new Set()).add(b.id);
      if (was.has(b.id) && was.get(b.id) !== b.state.settled) {
        const y = Math.floor(t / 12);
        (N[b.place] ||= []).push(t);
        all[y] = (all[y] || 0) + 1;
        bytes += JSON.stringify(e).length + 1;
      }
    }
}
console.table(
  Object.fromEntries(
    Object.entries(N).map(([p, L]) => {
      const by = Array.from({ length: years * 12 }, (_, t) => L.filter(x => x === t).length);
      return [
        p,
        {
          'a month': (L.length / years / 12).toFixed(2),
          'most in one month': Math.max(...by),
          'by year': Array.from({ length: years }, (_, y) => L.filter(x => Math.floor(x / 12) === y).length).join(' '),
        },
      ];
    }),
  ),
);
console.log(
  'log entries for it:',
  (bytes / 1e3).toFixed(1),
  'kB of a',
  (JSON.stringify(w).length / 1e6).toFixed(2),
  'MB save;',
  'lived kept for',
  Object.values(w.buildings).filter(b => b.lived != null).length,
);
const homes = R.buildingsIn(w).filter(b => b.built > 1904);
console.log(
  'built since, with settled:',
  homes
    .map(b => b.kit + ' ' + b.built + ': ' + b.state.settled)
    .slice(0, 14)
    .join(', '),
);
