// A mod's own beginning in a region of ours, played for some years: for tools/packs/check.mjs. One in a region of its
// own is played by elsewhere.mjs.
//   begins(G, scenario, months) -> { day, years, firms }
// G is loaded for that scenario. day: what there is on the first day. years: every other one. firms: what has become of
// the works that the scenario speaks of
import { month } from '../../sim/index.mjs';
import { first } from '../../sim/newcomers.mjs';
import { owed } from '../../sim/money.mjs';
import * as R from '../../record.mjs';
import { load as region } from '../../world/make.mjs';
import { pour } from './pour.mjs';

export async function begins(G, scenario, months = 120) {
  const S = G.scenarios[scenario],
    raw = await region(1, false, false, S.region),
    back = pour(G);
  try {
    const w = first(raw),
      E = w.econ,
      out = () => {
        const L = Object.values(E.at),
          want = L.reduce((n, a) => n + a.want, 0);
        return Math.round((100 * L.reduce((n, a) => n + a.idle, 0)) / want);
      },
      day = {
        people: R.totals(w).people,
        out: out(),
        cash: Math.round(w.parties.administration.cash),
        debt: Math.round(owed(w, 'administration')),
        missing: Object.keys(S.owners ?? {}).filter(id => !w.parties[id]),
      },
      years = [];
    for (let i = 1; i <= months; i++) {
      month(w);
      if (i % 24 === 0)
        years.push({ people: R.totals(w).people, out: out(), cash: Math.round(w.parties.administration.cash) });
    }
    const firms = Object.keys(S.owners ?? {})
      .map(id => w.firms[id])
      .filter(f => f && G.trades[f.way])
      .map(f => ({ name: f.name, way: f.way, open: f.open, closed: f.closed, hands: Math.round(f.hands) }));
    return { day, years, firms };
  } finally {
    back();
  }
}
