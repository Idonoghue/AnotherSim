// Works and builders buy what they need, out of what was made last month and then from Outside.
import { recipe } from '../goods.mjs';
import { MEND, lit, shopLet } from '../index.mjs';
import { pay } from '../money.mjs';
import { market } from './carry.mjs';

export default {
  writes: [
    'econ.at',
    'econ.brought',
    'econ.flows',
    'econ.links',
    'econ.moved',
    'econ.news',
    'econ.pool',
    'econ.sites',
    'econ.surfacing',
    'econ.used',
    'firms',
    'parties',
  ],
  run(w, M) {
    const E = w.econ,
      { ids, firms, places: C, ways: D } = M;
    const orders = [];
    for (const f of firms)
      if (f.open) {
        const r = recipe(w, f.way);
        f.q = Math.min(f.can, (f.hands * (f.hours || 1)) / f.work);
        f.fit = 1;
        for (const [g, n] of Object.entries(f.use)) {
          const had = Math.min(f.larder?.[g] || 0, n * f.q);
          if (had) f.larder[g] -= had;
          if (n * f.q - had > 1e-6)
            orders.push({
              who: 'firm:' + f.id,
              place: f.place,
              good: g,
              q: n * f.q - had,
              done: got => {
                f.fit = Math.min(f.fit, f.q > 0 ? (had + got) / (n * f.q) : 0);
              },
            });
        }
      }
    for (const s of E.sites)
      if (s.brick > 0 && s.at > 0)
        orders.push({
          who: s.payer,
          place: s.place,
          good: 'brick',
          q: Math.min(s.brick, Math.max(s.at / (s.work + s.at), 0.1) * s.brick + 1),
          done: got => {
            s.brick -= got;
            s.paid += got * E.prices[s.place].brick;
          },
        });
    // What roads and streets are to be laid with (renewal.mjs)
    for (const q of E.surfacing ?? []) orders.push({ who: 'administration', ...q });
    delete E.surfacing;
    for (const p of ids)
      for (const o in C[p].rent) {
        const x = C[p].rent[o] * E.rent[p] * MEND * 0.175;
        orders.push({ who: o, place: p, good: 'brick', q: x / E.prices[p].brick });
        pay(w, o, 'outside', x, 'slate and timber for repairs');
      }
    for (const p of ids) {
      const of = {};
      for (const b of C[p].fronts) if (lit(b)) of[b.owner] = (of[b.owner] || 0) + 1;
      for (const o in of) {
        const x = of[o] * shopLet(w, p) * MEND * 0.175;
        orders.push({ who: o, place: p, good: 'brick', q: x / E.prices[p].brick });
        pay(w, o, 'outside', x, 'slate and timber for repairs');
      }
    }
    for (const f of firms)
      if (f.open)
        orders.push({
          who: 'firm:' + f.id,
          place: f.place,
          good: 'brick',
          q: (f.plant * 0.003) / 12 / E.prices[f.place].brick,
        });
    const before = Object.fromEntries(firms.map(f => [f.id, f.cash + 0]));
    for (const f of firms)
      if (f.open && f.other) pay(w, 'firm:' + f.id, 'outside', f.other * f.q, 'office, insurance and duty');
    market(w, D, orders, M);
    for (const f of firms) f.m.goods = Math.max(0, before[f.id] + f.m.sales - f.cash);
  },
};
