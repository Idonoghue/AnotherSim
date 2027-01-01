// Goods change hands and are carted: for every step in which somebody buys or sells.
import { short } from '../../core/time.mjs';
import { recipe, travels } from '../goods.mjs';
import { HAND, LOAD } from '../index.mjs';
import { account, pay } from '../money.mjs';

// Orders are filled from the cheapest place that has the goods, then from Outside. The buyer pays the maker, the
// carters and the railhead.
const purseOf = (w, who) => (who === 'outside' ? Infinity : account(w, who).cash);
export function market(w, D, orders, X) {
  const E = w.econ,
    by = {};
  for (const o of orders)
    if (o.q > 1e-6) {
      (by[o.good] ??= []).push(o);
      X.need[o.good] = (X.need[o.good] || 0) + o.q;
    }
  for (const g in by) {
    const kind = travels(g),
      makers = Object.values(w.firms).filter(f => (f.stock[g] || 0) > 1e-6);
    for (const o of by[g]) {
      let q = o.q;
      o.got = 0;
      const near = makers
        .filter(f => f.stock[g] > 1e-6 && (kind !== 'local' || f.place === o.place))
        .map(f => [f, E.prices[f.place][g], D[f.place][o.place]])
        .sort((a, b) => a[1] + a[2].c - b[1] - b[2].c);
      for (const [f, price, way] of near) {
        const n = Math.min(q, f.stock[g], purseOf(w, o.who) / (price + way.c));
        if (n <= 1e-6) continue;
        const x = pay(w, o.who, 'firm:' + f.id, n * price, g);
        cartage(w, o.who, f.place, n * way.c);
        f.stock[g] -= n;
        f.m.sales += x;
        f.m.sold += g === recipe(w, f.way).out ? n : 0;
        haul(E, way, n);
        moved(E, f.place, o.place, g, n);
        q -= n;
        o.got += n;
        if (q < 1e-6) break;
      }
      if (q > 1e-6 && kind !== 'local' && !short(w, g)) {
        const way = D[E.gate][o.place],
          price = E.world[g] + HAND[kind],
          n = Math.min(q, purseOf(w, o.who) / (price + way.c));
        if (n > 1e-6) {
          pay(w, o.who, 'outside', n * (price - LOAD), g);
          pay(w, o.who, 'carters:' + E.gate, n * LOAD, 'loading at the station');
          cartage(w, o.who, E.gate, n * way.c);
          haul(E, way, n);
          moved(E, 'outside', o.place, g, n);
          o.got += n;
          E.brought[g] = (E.brought[g] || 0) + n;
        }
      }
      const U = E.used[o.place];
      U[g] = (U[g] || 0) + o.got;
      o.done?.(o.got);
    }
  }
}
// Tonnes this month, by where from, where to and what; 'outside' is one of the places
const moved = (E, from, to, g, n) => {
  if (from !== to) {
    const k = `${from}>${to}>${g}`;
    E.moved[k] = (E.moved[k] || 0) + n;
  }
};
// Works with horses and carts of their own pay the carters for a fifth of what they send, and keep horses and drivers
// for the rest: about a third cheaper
function cartage(w, who, place, x) {
  const f = who.startsWith('firm:') && w.firms[who.slice(5)];
  if (!f?.carts) return pay(w, who, 'carters:' + place, x, 'haulage');
  const own = x * 0.8,
    c = pay(w, who, 'carters:' + place, x - own, 'haulage'),
    h = pay(w, who, 'outside', own * 0.3, 'feed and harness'),
    d = pay(w, who, 'home:' + f.place, own * 0.4, 'drivers');
  w.econ.at[f.place].earned = (w.econ.at[f.place].earned || 0) + d;
  return c + h + d;
}
const haul = (E, way, n) => {
  for (const l of way.via) E.links[l].tonnes += n;
};
export function sendOut(w, D) {
  // what nobody here bought goes by rail, unless the price would not cover much of the cost: then it is heaped
  const E = w.econ;
  for (const f of Object.values(w.firms))
    for (const g in f.stock) {
      const kind = travels(g);
      if (kind === 'local') {
        if (g === 'milk' && f.side) {
          f.stock.butter = (f.stock.butter || 0) + f.stock.milk / 24;
          f.stock.milk = 0;
        } /* what the town doesn't drink is churned */ else f.stock[g] *= 0.2;
        continue;
      }
      const keep = kind === 'heavy' && !f.dump ? Math.min(f.stock[g], 0.25 * (E.need[g] || 0)) : 0,
        n = f.stock[g] - keep,
        way = D[f.place][E.gate],
        net = E.world[g] - HAND[kind] - way.c;
      if (
        short(w, g) ||
        n < 1e-6 ||
        net <= 0 ||
        (f.open && !f.dump && g === recipe(w, f.way).out && net < 0.5 * f.cost)
      )
        continue;
      const x = pay(w, 'outside', 'firm:' + f.id, n * (E.world[g] - HAND[kind] + LOAD), g);
      pay(w, 'firm:' + f.id, 'carters:' + E.gate, n * LOAD, 'loading at the station');
      const c = cartage(w, 'firm:' + f.id, f.place, n * way.c);
      f.stock[g] -= n;
      f.m.sales += x - n * LOAD - c;
      f.m.sold += g === recipe(w, f.way).out ? n : 0;
      haul(E, way, n);
      moved(E, f.place, 'outside', g, n);
      E.sent[g] = (E.sent[g] || 0) + n;
    }
}
