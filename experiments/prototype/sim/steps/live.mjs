// Rent and rates are paid, and people spend what is left.
import { reached } from '../index.mjs';
import { draw, pay, put } from '../money.mjs';
import { paidUp } from './bills.mjs';
import { spendAt } from './spend.mjs';

export default {
  writes: ['econ.at', 'econ.flows', 'econ.pool', 'firms', 'parties'],
  run(w, M) {
    const E = w.econ,
      { still, ids, places: C, go, calls, took, cut } = M,
      adm = 'administration';
    for (const p of ids) {
      const a = E.at[p],
        me = 'home:' + p,
        c = C[p];
      a.inc += (a.earned + (a.keepers || 0) - a.inc) * 0.3;
      const rent = c.lived * E.rent[p],
        can = Math.min(1, (a.cash * 0.5) / (rent * (1 + E.rates) + 0.01));
      let paid = 0;
      for (const o in c.rent) paid += pay(w, me, o, c.rent[o] * E.rent[p] * can, 'rent');
      paid += pay(w, me, adm, rent * E.rates * can * paidUp(E, calls), 'rates');
      /* nobody calls for them where there is no collector, and they can't be asked for afterwards */ a.behind =
        1 - can;
      let budget = Math.max(c.people * 0.7, a.inc * 0.96 - paid);
      if (a.cash < budget) draw(w, me, budget - a.cash);
      if (a.cash > 2.5 * a.inc) budget += 0.04 * (a.cash - 2.5 * a.inc);
      a.spent = spendAt(w, go, M, p, me, Math.min(budget, a.cash * 0.85));
      if (a.cash > 3 * a.inc && !still) put(w, me, (a.cash - 3 * a.inc) * 0.3);
    }
    // Where the road is good people come in from the farms and villages beyond, who used to go elsewhere
    for (const p of ids) {
      const S = E.at[p].shops,
        x = pay(w, 'outside', 'shops:' + p, 0.1 * Math.max(0, reached(w, p)) * S.takings, 'shopping from further off');
      took[p] += x;
      cut[p] += 0.25 * x;
      S.fund += 0.25 * x;
    }
  },
};
