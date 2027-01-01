// What a region is like, read from its world: for the start page. Nothing here is written down beforehand.
import { totals } from '../../record.mjs';
import { G } from '../../core/game.mjs';
import { name as goodName, low } from '../../trade/goods.mjs';
import { firmName, when, num } from '../words.mjs';
import { amount } from '../units.mjs';
export function facts(w) {
  const firms = Object.values(w.firms).filter(f => f.open),
    farms = firms.filter(f => G.land[f.way]),
    works = firms.filter(f => !G.land[f.way]).sort((a, b) => b.hands - a.hands),
    at = id => w.places[id].name,
    hands = L => L.reduce((n, f) => n + f.hands, 0);
  return {
    date: when(w.t),
    people: totals(w).people,
    places: Object.values(w.places)
      .map(p => ({ name: p.name, people: totals(w, p.id).people }))
      .sort((a, b) => b.people - a.people),
    lives: [
      ...works.map(f => ({ name: firmName(f), place: at(f.place), hands: f.hands })),
      ...(farms.length ? [{ name: 'Farms', place: '', hands: hands(farms) }] : []),
    ].sort((a, b) => b.hands - a.hands),
    sends: Object.entries(w.econ.sent || {})
      .filter(([, q]) => q > 0.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([g, q]) => ({ good: goodName(g), much: amount(g, q) })),
    brings: Object.entries(w.econ.brought || {})
      .filter(([, q]) => q > 0.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([g]) => low(g)),
  };
}
export { num };
