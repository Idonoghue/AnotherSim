// What an owner is worth: money, works, houses and land, less what they owe.
import { cash, firmsOf, debt } from '../../trade/books.mjs'; import { worth, fieldPrice } from '../acts.mjs';
export function totalOf(w, id) {
  const money = cash(w, id), works = firmsOf(w, id).filter(f => f.open).reduce((a, f) => a + .3 * f.plant, 0); let land = 0;
  for (const p of Object.values(w.plots)) if (p.owner === id && p.gone == null && !w.buildings[p.building]?.firm) land += worth(w, p); for (const f of Object.values(w.fields)) if (f.owner === id && f.gone == null) land += fieldPrice(w, f);
  const lent = w.econ.loans.filter(l => l.from === id || (l.from.startsWith('firm:') && w.firms[l.from.slice(5)]?.owner === id)).reduce((a, l) => a + l.left, 0), owes = debt(w, id); const shares = (w.econ.owners?.[id]?.shares || 0) * (1 - 1.8 * w.econ.slump.now); return { shares, money: money + lent, works, land, debt: owes, all: shares + money + lent + works + land - owes };
}
