// The month goes into the books, and the next one begins. Whatever comes after this stands where the player does.
import { G as GAME } from '../../core/game.mjs';
import { tick } from '../../core/time.mjs';
import * as R from '../../record.mjs';
import { WANT, lit } from '../index.mjs';
import { flows, owed, r2, sum } from '../money.mjs';

// What the towns' sheets draw over the years and the row above doesn't hold: who wants work, homes with nobody in them,
// with more than six people to a home and in bad repair (each counted as the layers count them), and the wear of the
// roads out of the place, by length. Only written, never read by the economy
function forSheet(w) {
  const E = w.econ,
    H = E.history.at(-1).places;
  for (const p in H) {
    const L = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === p || l.b === p));
    Object.assign(H[p], {
      want: r2(E.at[p].want),
      bare: 0,
      full: 0,
      worn: 0,
      wear: L.length ? r2(sum(L.map(l => l.wear * l.km)) / sum(L.map(l => l.km))) : null,
    });
  }
  for (const b of R.buildingsIn(w))
    if (b.homes) {
      const h = H[b.place];
      if (!b.people) h.bare += b.homes;
      else if (b.people > b.homes * 6) h.full += b.homes;
      if (b.state.ruin >= 1) h.worn += b.homes;
    }
}

export default {
  writes: ['econ.history', 'econ.income', 'econ.lately', 't'],
  run(w, { still, ids, firms, all, places: C, took }) {
    const E = w.econ,
      t = w.t,
      adm = 'administration';
    {
      const F = flows(w, adm).filter(f => !/loan|plot|building|works|farmland|gift|bargain/.test(f.what)),
        got = sum(F.filter(f => f.to === adm).map(f => f.amount));
      if (!still) E.income += (got - E.income) * 0.15;
      E.lately = { got: r2(got), gave: r2(sum(F.filter(f => f.from === adm).map(f => f.amount))) };
    }
    E.history.push({
      t,
      got: Math.round(E.lately.got),
      gave: Math.round(E.lately.gave),
      world: Object.fromEntries(Object.entries(E.world).map(([g, x]) => [g, +x.toPrecision(4)])),
      rates: E.rates,
      done: r2(E.done),
      cash: Math.round(w.parties.administration.cash),
      debt: Math.round(owed(w, adm)),
      wage: r2(E.wage),
      bank: r2(E.bank),
      people: all,
      homes: sum(ids.map(p => C[p].homes)),
      jobs: Math.round(sum(ids.map(p => E.at[p].jobs))),
      want: Math.round(all * WANT),
      places: Object.fromEntries(
        ids.map(p => {
          const a = E.at[p];
          return [
            p,
            {
              people: C[p].people,
              homes: C[p].homes,
              empty: C[p].homes - C[p].lived,
              jobs: Math.round(a.jobs),
              idle: Math.round(a.idle),
              open: Math.round(a.open),
              rent: r2(E.rent[p]),
              takings: Math.round(took[p]),
              shops: C[p].fronts.filter(lit).length,
              grain: r2(E.prices[p].grain),
              coal: r2(E.prices[p].coal),
              brick: r2(E.prices[p].brick),
            },
          ];
        }),
      ),
      firms: Object.fromEntries(firms.map(f => [f.id, f.open ? Math.round(f.m.hands) : 0])),
      links: Object.fromEntries(Object.entries(E.links).map(([k, l]) => [k, Math.round(l.tonnes)])),
    });
    if (!still) forSheet(w); // read by page/figures/ alone
    w.t++;
    // Only a world that is held back, cut off or on another course has a clock of its own
    if (w.time && !still) tick(GAME, w);
  },
};
