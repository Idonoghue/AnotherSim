// Shops stock up, and what nobody here wants is sent out. Whatever a works here makes is bought here first.
import { called } from '../../core/game.mjs';
import { allGoods, basket, bought, nearby, recipe } from '../goods.mjs';
import { lit, shopLet, winter } from '../index.mjs';
import { clamp, news, pay, sum } from '../money.mjs';
import { paidUp } from './bills.mjs';
import { market, sendOut } from './carry.mjs';

function dealt(w) {
  const E = w.econ,
    D = (E.deal ??= {});
  for (const g of allGoods()) {
    const n = (E.sent[g] || 0) - (E.brought[g] || 0);
    D[g] = (D[g] ?? n) + 0.08 * (n - (D[g] ?? n));
  }
  // An older game, and the first day: this is what they are used to. They get used to more, but it takes them as long
  // as
  // it takes a merchant to grow old
  const C = (E.custom ??= { ...D });
  for (const g in D) C[g] = (C[g] ?? 0) + 0.004 * (D[g] - (C[g] ?? 0));
}
// the rent is in the price of the goods, the same for every shop. The rates come out of what the keeper and the hands
// would have had
function shopRent(w, C, p, calls) {
  const E = w.econ,
    S = E.at[p].shops,
    me = 'shops:' + p,
    open = C[p].fronts.filter(lit),
    each = shopLet(w, p),
    can = clamp(((S.cash - S.fund - 0.15 * S.takings) * 0.5) / (open.length * each * (1 + E.rates) + 0.01)),
    of = {};
  for (const b of open) of[b.owner] = (of[b.owner] || 0) + 1;
  for (const o in of) pay(w, me, o, of[o] * each * can, 'shop rent');
  const x = pay(
    w,
    me,
    'administration',
    Math.min(open.length * each * E.rates * paidUp(E, calls), 0.6 * Math.max(0, S.fund)),
    'rates',
  );
  S.fund -= x;
  S.rates = x;
}
// How well a trade is understood here. Hands who have never made a boot spoil leather and take their time over it.
// After some years they know their trade, their children grow up in it, and buyers Outside know the name of the place.
// It
// belongs to the region and not to a works: whoever sets up beside the first one finds the hands there. The more people
// live by it, against what one works of that kind usually employs, the further it goes, and when the last of them has
// shut it is lost again as slowly.
//   econ.known[way]   0 to 1. .5 is what it was for the trades that were here in 1904, and what the prices reckon with
//   knack(w, way)     what comes out for each pound that goes in
const TAKES = 110; // months until two thirds of the way is gone
function learn(w) {
  const E = w.econ,
    K = (E.known ??= Object.fromEntries(Object.values(w.firms).map(f => [f.way, 0.5]))),
    at = {};
  for (const f of Object.values(w.firms))
    if (f.open && recipe(w, f.way).kind === 'works') at[f.way] = (at[f.way] || 0) + f.hands;
  for (const way of new Set([...Object.keys(K), ...Object.keys(at)])) {
    const n = at[way] || 0,
      was = K[way] ?? 0;
    K[way] = was + (n / (n + 0.7 * (recipe(w, way).usual || 20)) - was) / TAKES;
    if (was < 0.66 && K[way] >= 0.66) {
      const f = Object.values(w.firms)
        .filter(f => f.open && f.way === way)
        .sort((a, b) => b.hands - a.hands)[0];
      news(w, `${w.places[f.place].name} is getting a name Outside for its ${called(recipe(w, way).out)}`, {
        firm: f.id,
        place: f.place,
      });
    }
  }
}

export default {
  writes: [
    'econ.at',
    'econ.brought',
    'econ.custom',
    'econ.deal',
    'econ.flows',
    'econ.known',
    'econ.links',
    'econ.moved',
    'econ.pool',
    'econ.sent',
    'econ.used',
    'firms',
    'parties',
  ],
  run(w, M) {
    const E = w.econ,
      { still, ids, firms, all, places: C, ways: D, share, calls, took, cut } = M;
    const buys = [],
      spent = sum(Object.values(took)) || 1,
      spare = {};
    for (const p of ids) {
      const S = E.at[p].shops;
      S.takings += (took[p] - S.takings) * 0.5;
      shopRent(w, C, p, calls);
      const G = Math.max(0, S.cash - S.fund - 0.15 * S.takings),
        P = E.prices[p],
        heads = (all * took[p]) / spent,
        ease = clamp(S.takings / (heads + 1) / 1.45, 0.35, 1.4),
        L = [],
        add = (g, q) => {
          if (q > 0) L.push([g, q]);
        };
      const here = g => firms.some(f => f.place === p && (f.stock[g] || 0) > 0.01);
      let loaf = (bought(w, 'bread') / 12) * C[p].people;
      if (here('bread')) {
        const n = Math.min(loaf, sum(firms.filter(f => f.place === p).map(f => f.stock.bread || 0)));
        add('bread', n);
        loaf -= n;
      }
      if (firms.some(f => f.stock.flour > 0.01)) {
        const n = Math.min(loaf * 0.75, sum(firms.map(f => f.stock.flour || 0)) * share(p));
        add('flour', n);
        loaf -= n / 0.75;
      }
      add('grain', loaf * 0.75 * 1.38);
      add('coal', C[p].people * (winter(w) ? 0.11 : 0.06));
      for (const g of basket()) add(g, (bought(w, g) / 12) * heads * ease);
      for (const g of nearby()) if (here(g)) add(g, (bought(w, g) / 12) * heads * ease);
      const cost = sum(L.map(([g, q]) => q * P[g])),
        k = Math.min(1, (G * 0.97) / (cost + 0.01));
      for (const [g, q] of L) buys.push({ who: 'shops:' + p, place: p, good: g, q: q * k });
      spare[p] = Math.max(0, G - cost * k);
    }
    market(w, D, buys, M);
    for (const p of ids) {
      const S = E.at[p].shops,
        me = 'shops:' + p;
      pay(w, me, 'outside', spare[p] * 0.97, 'sundry goods');
      S.hands += (Math.max(0, cut[p] - (S.rates || 0) - (S.dues || 0)) / E.wage - S.hands) * 0.35;
      const over = S.fund - 1.6 * cut[p];
      E.at[p].keepers = 0;
      if (over > 0) {
        const x = pay(w, me, 'home:' + p, over * 0.5, "keepers' living");
        S.fund -= x;
        E.at[p].keepers = x;
      }
      const K = E.at[p].carters;
      pay(w, 'carters:' + p, 'outside', K.hands * E.wage * K.horses, 'horses, carts and feed');
    }
    sendOut(w, D);
    dealt(w);
    if (!still) learn(w);
  },
};
