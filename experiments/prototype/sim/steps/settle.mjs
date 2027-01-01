// What follows from it all: builders learn, landlords build, works open again, and wages, rents and fortunes move.
import { G as GAME } from '../../core/game.mjs';
import { row } from '../../core/looks.mjs';
import { choose } from '../../core/time.mjs';
import * as R from '../../record.mjs';
import { train } from '../builders.mjs';
import { recipe } from '../goods.mjs';
import {
  MEND,
  back,
  bare,
  begin,
  busy,
  homesOn,
  houseCost,
  letIn,
  plotPrice,
  pounds,
  promise,
  reached,
  site,
  sizeOf,
  toLet,
} from '../index.mjs';
import { clamp, count, draw, free, lend, nameOf, news, owed, pay, r2, sum, unit } from '../money.mjs';
import { fortunes, startMoney } from '../owners.mjs';
import { settling } from '../settling.mjs';

function leases(w) {
  for (const p of Object.values(w.plots)) {
    const b = p.building && w.buildings[p.building];
    if (p.lease && p.lease.until <= w.t) delete p.lease;
    if (b && b.owner !== p.owner && !p.lease) {
      R.sell(w, p.id, p.owner, 'the lease has run out');
      news(
        w,
        `The lease on a plot in ${w.places[p.place].name} has run out, and what stands on it now belongs to ${nameOf(w, p.owner)}`,
        { place: p.place, plot: p.id, building: b.id, who: p.owner },
      );
    }
  }
}
// A house needs mending to about a hundredth of its cost a year. What the rent doesn't cover is left undone, and when a
// house's worth of it has gathered, a house shows it: first a neglected yard, then a bad roof
function letGo(w, p, a, c, cost) {
  a.undone = (a.undone || 0) + c.lived * ((cost * 0.009) / 12 - w.econ.rent[p] * MEND);
  const worst = cost * 0.12,
    own = c.list.filter(b => b.owner !== 'administration' && b.people);
  if (a.undone < -worst) {
    a.undone = 0;
    const b = c.list.find(b => b.people && b.state.vac && b.owner !== 'administration');
    if (b) R.alter(w, b.id, { vac: false, ruin: 0 }, 'the rent pays for repairs again');
  }
  if (a.undone < worst) return;
  a.undone -= worst;
  const bad = own.filter(b => b.state.vac && !b.state.ruin),
    pickOne = L => L[Math.floor(unit(w, w.t, p, 'let go') * L.length)],
    b = bad.length > own.length * 0.06 ? pickOne(bad) : pickOne(own.filter(b => !b.state.vac));
  if (!b) return;
  const n = letIn(b);
  R.alter(w, b.id, b.state.vac ? { ruin: 1 } : { vac: true }, 'the rent no longer pays for its repairs');
  a.gone1 = (a.gone1 || []).concat(b.id);
  if (a.gone1.length >= 4) {
    news(
      w,
      `${count(a.gone1.length)} landlords in ${w.places[p].name} have stopped mending their houses. The rent no longer pays for it`,
      { place: p, building: b.id, buildings: a.gone1 },
    );
    a.gone1 = [];
  }
}
function landlords(w, C, D) {
  // private houses and shops: built when what is there is full and the rent beats the bank
  const E = w.econ,
    me = 'landlords',
    L = w.parties[me];
  if (!L) return;
  for (const p in w.places) {
    const a = E.at[p],
      c = C[p],
      full = c.people / Math.max(1, c.homes),
      empty = 1 - c.lived / Math.max(1, c.homes),
      cost = houseCost(w, p, 'cottage');
    // Rents go up when nothing stands empty and people double up, down when houses can't be let. Nobody can ask more
    // than people have, or lets for less than the repairs
    const pull = clamp(0.1 * (0.04 - empty) + 0.02 * Math.max(0, full - 5.2) + 0.0015 * reached(w, p), -0.005, 0.008),
      most1 = (0.26 * a.inc) / Math.max(1, c.lived) / (1 + E.rates);
    if (pull < 0 ? E.rent[p] > (cost * 0.02) / 12 : E.rent[p] < most1) E.rent[p] *= 1 + pull;
    if (E.rent[p] > most1 * 1.15) E.rent[p] *= 0.995;
    letGo(w, p, a, c, cost);
    a.yield = r2(back(w, p, 'cottage', 1));
    const going = E.sites.filter(s => s.place === p && s.payer === me).length,
      most = Math.max(1, Math.round(c.homes / 120)),
      over = E.bank + 0.3;
    if (empty < 0.02 && full > 4.8 && a.work > 0.93) build(p, 'home', toLet(), Math.min(most, 3) - going, over);
    if (a.shopShort > 9 && going < most) build(p, 'shop', ['shop'], 1, over);
  }
  function build(p, use, kits, n, over) {
    for (const q of bare(w)) {
      if (q.place !== p) continue;
      if (n < 1) return;
      if (
        q.building ||
        q.rough ||
        q.held ||
        q.lease ||
        q.use !== use ||
        (q.owner !== me && q.owner !== 'administration') ||
        E.sites.some(s => s.plot === q.id)
      )
        continue;
      const price = q.owner === me ? 0 : (q.price ?? plotPrice(w, q)),
        seen = {},
        // what it would bring in the hundred. 0: it doesn't fit, or not even the largest would be worth its cost
        worth = k => {
          if (seen[k] != null) return seen[k];
          if (back(w, p, k, GAME.kits[k].homes.each ? 7 : 1, price) <= over) return (seen[k] = 0);
          const homes = homesOn(w, q, k);
          return (seen[k] = homes ? back(w, p, k, homes, price) : 0);
        },
        pays = k => kits.includes(k) && worth(k) > over;
      if (!kits.some(pays)) continue;
      // They go by the money: of what is usual by now and pays, the best
      const k = choose(GAME, w, use, q.id, { fits: pays, worth })?.id;
      if (!k) continue;
      const homes = homesOn(w, q, k),
        cost = houseCost(w, p, k, homes),
        all = cost + price;
      if (L.cash < all * 1.2) draw(w, me, all * 1.2 - L.cash);
      if (L.cash < all * 1.2 && free(w) > cost * 0.6 && owed(w, me) < 6 * L.inc)
        lend(w, 'pool', me, cost * 0.6, r2(E.bank + 0.8), 180, 'a loan to build');
      if (L.cash < all) return;
      if (price) {
        pay(w, me, 'administration', price, 'a plot');
        R.sell(w, q.id, me, 'bought to build on');
      }
      site(w, {
        kind: 'building',
        payer: me,
        place: p,
        plot: q.id,
        kit: k,
        use,
        ...row(w, q.id, k),
        ...sizeOf(k, homes),
        pace: 6,
        what: use === 'home' ? (homes > 1 ? `a row of ${homes} houses` : 'a house') : 'a shop',
      });
      n--;
    }
  }
}
// What a trade clears here gets about: a commercial traveller needs no books to see who is building on. It takes a year
// or two of very good years until somebody comes of it, and five or six of fairly good ones. Whoever owns the works
const USUAL = 0.14;
function talk(w) {
  const E = w.econ,
    T = (E.talk ??= {}),
    of = {},
    // They hear sooner of a place that carriers and travellers like to come to
    road = 0.03 * Math.max(0, ...Object.keys(w.places).map(p => reached(w, p)));
  for (const f of Object.values(w.firms))
    if (f.open && recipe(w, f.way).kind === 'works' && f.books.length > 11) (of[f.way] ??= []).push(f);
  for (const way of new Set([...Object.keys(T), ...Object.keys(of)])) {
    const F = of[way] ?? [],
      plant = sum(F.map(f => f.plant)),
      y = plant ? sum(F.map(f => sum(f.books.slice(-12).map(b => b.profit)))) / plant : 0;
    T[way] = r2(clamp((T[way] ?? 0) + Math.min(y, 0.8) + road - USUAL, 0, 9));
    if (!T[way]) delete T[way];
  }
}
function reopen(w, D) {
  // a shut works, or a plot laid out for one, is looked at by people with money
  const E = w.econ,
    t = w.t;
  for (const f of Object.values(w.firms)) {
    if (
      f.open ||
      f.closed == null ||
      !f.building ||
      w.buildings[f.building].gone != null ||
      E.sites.some(s => s.firm === f.id)
    )
      continue;
    const good = promise(w, D, f.way, f.place, f.work, f.size) > 0.08;
    f.look = good ? (f.look || 0) + 1 : 0;
    const y = (t - f.closed) / 12,
      b = w.buildings[f.building];
    if (Math.abs(y - b.state.empty) >= 0.5)
      R.alter(w, b.id, { empty: Math.round(y * 2) / 2, vac: y > 1, ruin: y > 6 ? 2 : y > 3 ? 1 : 0 }, 'standing empty');
    if (f.owner === 'administration' || f.look < 16) continue; /* owners here have had ten months to think about it */
    const need = startMoney(w, f);
    begin(w, f, 'outside', need);
    news(w, `A company Outside has reopened ${f.name} with ${pounds(need)}`, { firm: f.id, place: f.place });
  }
}
function wages(w, C) {
  // the going rate follows how hard hands are to find, and bread
  const E = w.econ,
    ids = Object.keys(w.places),
    want = sum(ids.map(p => E.at[p].want)) || 1,
    open = sum(ids.map(p => E.at[p].open)) / want,
    idle = sum(ids.map(p => E.at[p].idle)) / want,
    bread = sum(ids.map(p => E.prices[p].grain * C[p].people)) / Math.max(1, sum(ids.map(p => C[p].people))) / 8;
  E.wage *= 1 + clamp(0.06 * open - 0.02 * Math.max(0, idle - 0.06) + 0.004 * (bread - 1), -0.004, 0.006);
  E.wage = Math.max(3.2, E.wage);
}

export default {
  writes: [
    'buildings',
    'econ.at',
    'econ.builders',
    'econ.farms',
    'econ.flows',
    'econ.forSale',
    'econ.loans',
    'econ.marks',
    'econ.news',
    'econ.nextLoan',
    'econ.nextSite',
    'econ.owners',
    'econ.pool',
    'econ.rent',
    'econ.sites',
    'econ.talk',
    'econ.wage',
    'fields',
    'firms',
    'log',
    'next',
    'parties',
    'plots',
    'streets',
  ],
  run(w, { gangs, places: C, ways: D }) {
    train(w, gangs, C);
    landlords(w, C, D);
    reopen(w, D);
    talk(w);
    fortunes(w, C, D);
    wages(w, C);
    leases(w);
    busy(w);
    settling(w, C);
  },
};
