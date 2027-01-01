// What everything costs in each place this month. Whoever a court has given a claim on the rates is paid first.
import { allGoods, recipe, travels } from '../goods.mjs';
import { HAND } from '../index.mjs';
import { clamp, r2, sum } from '../money.mjs';
import { collect } from './bills.mjs';

// A price is what it costs to get the thing. Bought in: the Outside price, handling and the haul. Made here: between
// what the maker would clear by sending it out and what buying it in costs, nearer the top when the region makes less
// than it uses.
function setPrices(w, D) {
  const E = w.econ,
    makers = {};
  for (const f of Object.values(w.firms))
    if (f.open || sum(Object.values(f.stock)) > 0)
      for (const g of [recipe(w, f.way).out, ...Object.keys(recipe(w, f.way).also)]) (makers[g] ??= []).push(f);
  for (const g of allGoods()) {
    const kind = travels(g),
      W = E.world[g],
      h = HAND[kind],
      M = makers[g];
    let s = 0;
    if (M) {
      const have = sum(M.map(f => f.stock[g] || 0)),
        need = E.need[g] || 0,
        want = clamp(2 - have / (need + 0.01));
      /* a month's worth in the yard is what there always is; two months' is a glut */ s = E.short[g] =
        (E.short[g] ?? want) + (want - (E.short[g] ?? want)) * 0.2;
    }
    for (const p in w.places) {
      if (kind === 'local') {
        E.prices[p][g] = W * (M?.some(f => f.place === p) ? 0.75 + 0.4 * s : 1.15);
        continue;
      }
      const top = W + h + D[E.gate][p].c;
      let best = top;
      if (M)
        for (const f of M) {
          const c = D[f.place][E.gate].c,
            low = Math.max(0.1 * W, W - h - c);
          best = Math.min(best, low + (W + h + c - low) * s + D[f.place][p].c);
        }
      E.prices[p][g] = best;
    }
  }
}
function court(w) {
  for (const l of [...w.econ.loans]) if (l.court) collect(w, l);
  w.econ.loans = w.econ.loans.filter(l => l.left > 0.01);
}

export default {
  writes: [
    'econ.flows',
    'econ.haulNow',
    'econ.loans',
    'econ.marks',
    'econ.news',
    'econ.pool',
    'econ.prices',
    'econ.short',
    'firms',
    'parties',
  ],
  run(w, { ids, ways: D }) {
    const E = w.econ;
    E.haulNow = Object.fromEntries(ids.map(p => [p, r2(D[p][E.gate].c)]));
    court(w);
    setPrices(w, D);
  },
};
