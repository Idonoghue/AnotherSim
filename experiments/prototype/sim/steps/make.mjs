// This month's goods go into the yard, to be sold next month.
import { crops } from '../mods.mjs';
import { sideline } from '../farms.mjs';
import { recipe } from '../goods.mjs';
import { news, r2 } from '../money.mjs';

export default {
  writes: ['econ.flows', 'econ.made', 'econ.need', 'econ.stock', 'firms', 'parties'],
  run(w, { still, ids, firms, need }) {
    const E = w.econ,
      t = w.t;
    for (const f of firms)
      if (f.open) {
        const r = recipe(w, f.way),
          n = f.q * f.fit * f.yields;
        f.out = n;
        f.stock[r.out] = (f.stock[r.out] || 0) + n;
        for (const [g, q] of Object.entries(r.also)) {
          f.stock[g] = (f.stock[g] || 0) + q * n;
          E.made[f.place][g] = (E.made[f.place][g] || 0) + q * n;
        }
        E.made[f.place][r.out] = (E.made[f.place][r.out] || 0) + n;
        if (f.side) sideline(w, f);
        if (f.seam) {
          f.dug += n;
          const deep = f.dug / f.seam;
          f.work = f.work0 * (1 + 0.6 * Math.max(0, deep - 0.5));
          if (deep > 0.8 && !f.thin) {
            f.thin = t;
            news(w, `The seam at ${w.places[f.place].name} is getting thin. Each tonne takes more men than it did`, {
              firm: f.id,
              place: f.place,
            });
          }
        }
      }
    if (!still) crops(w);
    E.need = need;
    for (const p of ids) {
      E.stock[p] = {};
    }
    for (const f of firms)
      for (const g in f.stock) if (f.stock[g] > 0.01) E.stock[f.place][g] = r2((E.stock[f.place][g] || 0) + f.stock[g]);
  },
};
