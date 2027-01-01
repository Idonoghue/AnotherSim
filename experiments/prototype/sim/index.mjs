// The month. start(world) opens the books; month(world, { due }) runs one month: who works, who pays whom, what is
// made, sold and hauled, who comes, who goes, what is built and what shuts.
// Browser-safe and repeatable: the same seed and the same acts give the same region. People, homes, shops, owners and
// works are read from the record every month and never counted twice.
// Money moves only through pay() in money.mjs. Nothing here looks at how the player is doing.
import * as R from '../record.mjs';
import { fits, holds, homesIn } from '../core/room.mjs';
import { begun as looksWhenBegun, remember, row } from '../core/looks.mjs';
import { tillage, sideline } from './farms.mjs';
import { fortunes, pinched, finish, yieldOf, startMoney, promised, temper } from './owners.mjs';
import { settling } from './settling.mjs';
import { begun, delivered, mended, mends, NEW_KEEPER, renewal, wears } from './renewal.mjs';
import { OVER, muster, allot, skilled, train } from './builders.mjs';
import { FORMAT } from '../core/save.mjs';
import { upTo } from './older.mjs';
import {
  clamp,
  sum,
  r2,
  unit,
  bell,
  account,
  accounts,
  pay,
  news,
  tell,
  count,
  nameOf,
  put,
  draw,
  free,
  lend,
  writeOff,
  repayLoan,
  owed,
  copyDebts,
  allMoney,
  flows,
} from './money.mjs';
import {
  acre,
  allGoods,
  basket,
  bought,
  isLand,
  isWorks,
  listed,
  nearby,
  PAY,
  recipe,
  swings,
  travels,
} from './goods.mjs';
import { marketDay } from './market.mjs';
import { G as GAME, called } from '../core/game.mjs';
import { within } from '../core/door.mjs';
import { choose, short, tick } from '../core/time.mjs';
import { decideAll, opened } from './departments/index.mjs';
import { manned, payroll } from './departments/staff-clerks.mjs';
import { terms } from './departments/works-terms.mjs';
import { gathers } from './departments/finance-terms.mjs';
import { exp, log, pow } from '../core/sums.mjs';
export { pay, flows, account, accounts, allMoney, lend, news, nameOf, owed, free };
export * from './goods.mjs';
export { row };

export const WANT = 0.42; // of all people, how many want paid work
export const KM = 6; // how far somebody walks to work, there and back every day
export const FREIGHT = {
  road: [0.04, 0.05],
  marsh: [0.06, 0.065],
  track: [0.05, 0.075],
  metalled: [0.04, 0.036],
  rail: [0.12, 0.006],
}; // pounds a tonne to load, and for each km
// what the railway asks a tonne, and the part of it that pays the people who load and unload at the station here
const HAND = { heavy: 0.35, light: 0.35, local: 0 },
  LOAD = 0.15;
const RENT = 0.2; // land worked by somebody who doesn't own it lets for a fifth of what it grows
// the part of a rent that goes on repairs: two thirds of it to the people who do them, the rest on brick, slate and
// timber
const MEND = 0.13;
export const RV = 0.024; // a works is rated on this share of its plant a year, a home or shop on its rent
// Where people's money goes: [share, part of it that pays somebody here, how far they will go in km]. Shares from
// docs/design/32; the parts are higher than there because bakers, tailors, cobblers, smiths and other small makers are
// counted in.
export const SPEND = {
  'food shops': [0.4, 0.2, 1],
  inns: [0.09, 0.3, 1],
  'washing, servants, barbers': [0.13, 0.9, 1],
  'carting and cabs': [0.04, 0.6, 2],
  'clothes and household': [0.26, 0.42, 5],
  'doctors, teachers, papers': [0.06, 0.7, 5],
  shows: [0.02, 0.5, 6],
};
// works already here in 1904 are older and need more hands a tonne than the census average; the pit's seam is thin
const OLD = { 'linen mill': 11, foundry: 2.1, brewery: 0.45, coal: 0.14 };
// What a building costs to put up: { work, brick, other }, if people build it by itself. A works' follows from its
// trade
export const costOf = kit => GAME.kits[kit]?.cost;
export const buildable = () => Object.keys(GAME.kits).filter(costOf);
// Houses that somebody builds for others to live in. Which of them, the money says: a villa never pays as a cottage
// does
export const toLet = () => buildable().filter(k => GAME.kits[k].for === 'home' && GAME.kits[k].homes);
const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  season = (w, t) => R.date(w, t).month,
  winter = w => [10, 11, 0, 1, 2].includes(season(w)),
  people = n => Math.round(n),
  cap = s => s[0].toUpperCase() + s.slice(1),
  pounds = x => '£' + Math.round(x).toLocaleString('en-GB');

// ---- Reading the record
// -------------------------------------------------------------------------------------------------
// homes with somebody in them: a family is about five, so a terrace of eight with 38 people is full
export const letIn = b => (b.people ? Math.min(b.homes, Math.ceil(b.people / 4.5)) : 0);
// Is anybody trading there? A shop with rooms over it can be shut while the family still lives above: state.shut.
// state.empty is for a building with nobody in it at all.
export const lit = b => !b.state.shut && !(b.state.empty > 0) && (!b.homes || b.people > 0);
const shutShop = (w, b, why) => {
  if (b.homes && b.people) R.alter(w, b.id, { shut: true }, why);
  else {
    R.alter(w, b.id, { shut: true, empty: 0.1 }, why);
    b.vacated = w.t;
  }
};
export function census(w) {
  const C = {};
  for (const p in w.places) C[p] = { people: 0, homes: 0, lived: 0, list: [], fronts: [], rent: {} };
  for (const id in w.buildings) {
    const b = w.buildings[id];
    if (b.gone != null) continue;
    const c = C[b.place];
    if (b.homes) {
      c.homes += b.homes;
      c.people += b.people;
      c.list.push(b);
      if (b.people) {
        const n = letIn(b);
        c.lived += n;
        if (!b.own) c.rent[b.owner] = (c.rent[b.owner] || 0) + n;
      }
    }
    if (b.use === 'shop' || b.use === 'inn') c.fronts.push(b);
  }
  return C;
}
export const rough = l => {
  const w = l.wear || 0;
  return l.mode === 'rail' ? 1 + 0.1 * w : 1 + 0.4 * w + 4.4 * Math.max(0, w - 0.4) ** 2;
}; // 1.1 for a road in fair order, 1.4 when it is rutted, 3 when it is mud
// What carters lay out on horses, feed and carts for each pound of wages: four tenths on sound roads, and as much more
// as the roads round them are worse. Mud takes two horses for one and lames them
const horses = (w, p) => {
  const L = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === p || l.b === p));
  return 0.4 * (L.length ? sum(L.map(rough)) / L.length : 1);
};
export function ways(w) {
  const ids = Object.keys(w.places),
    D = {},
    wet = [10, 11, 0, 1].includes(season(w));
  for (const a of ids) {
    D[a] = {};
    for (const b of ids) D[a][b] = { c: a === b ? 0 : 1e9, km: a === b ? 0 : 1e9, via: [] };
  }
  for (const l of Object.values(w.roads)) {
    if (l.shut || !D[l.a] || !D[l.b]) continue;
    const [f, k] = FREIGHT[l.mode] || FREIGHT.road,
      c = (f + k * l.km) * rough(l) * (wet && (l.mode === 'marsh' || l.mode === 'track') ? 1.45 : 1);
    if (c < D[l.a][l.b].c) {
      D[l.a][l.b] = { c, km: l.km, via: [l.id] };
      D[l.b][l.a] = { c, km: l.km, via: [l.id] };
    }
  }
  for (const k of ids)
    for (const i of ids)
      for (const j of ids) {
        const a = D[i][k],
          b = D[k][j];
        if (a.c + b.c < D[i][j].c - 1e-9) D[i][j] = { c: a.c + b.c, km: a.km + b.km, via: [...a.via, ...b.via] };
      }
  return D;
}

// ---- The world Outside: prices wander, trends differ by region seed, slumps come when they come
// -----------------------------
// How many Septembers there have been since the game began: every harvest has dice of its own
const harvests = w => {
  const of = t => {
    const { year, month } = R.date(w, t);
    return month < 8 ? year : year + 1;
  };
  return of(w.t) - of(0);
};
// What a thing would fetch in month t if times were neither good nor bad, and if nobody here bought or sold it: prices
// wander about this. For six years at a time a thing gets a little dearer or cheaper, as machines and fashions have
// it. Then others Outside take to making it, or leave off, and half of it is undone in six years more. What its makers
// have to buy in comes into it as well, but so much later: they live with dear leather for some years before boots are
// dear too. So a trade may pay very well or very badly for a time, and none of them does for good
const YEARS = 72, // months from one turn to the next
  BACK = 0.5;
const turnsOf = new WeakMap(); // only a memory, for a month
export function trend(w, g, t = w.t) {
  const k = Math.floor(t / YEARS),
    a = turn_(w, g, k),
    b = turn_(w, g, k + 1);
  return listed(w, g) * exp(a + ((b - a) * (t - k * YEARS)) / YEARS);
}
// How far it is from the list by the kth turn, as a logarithm
function turn_(w, g, k) {
  if (k <= 0) return 0;
  let m = turnsOf.get(w);
  if (m?.t !== w.t || m.seed !== w.seed) turnsOf.set(w, (m = { t: w.t, seed: w.seed, of: {} }));
  const id = g + k;
  if (m.of[id] != null) return m.of[id];
  const u = unit(w, g, 'trend', ...(k > 1 ? [k] : [])) - 0.5,
    made = makersOf(g);
  // What a maker spends on each thing that goes into it, as a part of what it fetches: the mean of the trades it is
  // made by
  let stuff = 0;
  for (const way of made) {
    const r = recipe(w, way);
    for (const [i, q] of Object.entries(r.use))
      stuff += (((q * listed(w, i)) / (r.value ?? listed(w, g))) * turn_(w, i, k - 1)) / made.length;
  }
  return (m.of[id] = BACK * turn_(w, g, k - 1) + YEARS * log(1 + u * 0.004) + BACK * stuff);
}
let makers;
function makersOf(g) {
  if (makers?.of !== GAME.trades) {
    makers = { of: GAME.trades, by: {} };
    for (const way of Object.keys(GAME.trades)) (makers.by[GAME.trades[way].makes] ??= []).push(way);
  }
  return makers.by[g] ?? [];
}
// Outside is large, but those of it who deal with us are not: merchants along the railway who take so much of a thing.
// What we have always sent them and fetched from them is in the list already. Who sends more has to find people who
// want it less, or live further off, and who fetches more is asked more. It goes by what came and went in about a year,
// so nobody feels it at once.
//   deals(w, g, more)   by how much that moves the price of it: 1 if all is as it was. more: tonnes a month that
//                       somebody thinks of sending besides, or of fetching if it is less than nothing
const DEPTH = { light: 100000, heavy: 50000 }; // pounds a month. A tenth of this more, and a tenth is off the price
export const deals = (w, g, more = 0) => {
  const { deal, custom } = w.econ;
  return exp((-((deal?.[g] ?? 0) - (custom?.[g] ?? 0) + more) * listed(w, g)) / (DEPTH[travels(g)] ?? Infinity));
};
function dealt(w) {
  const E = w.econ,
    D = (E.deal ??= {});
  for (const g of allGoods()) {
    const n = (E.sent[g] || 0) - (E.brought[g] || 0);
    D[g] = (D[g] ?? n) + 0.08 * (n - (D[g] ?? n));
  }
  // An older game, and the first day: this is what they are used to. They get used to more, but it takes them as long as
  // it takes a merchant to grow old
  const C = (E.custom ??= { ...D });
  for (const g in D) C[g] = (C[g] ?? 0) + 0.004 * (D[g] - (C[g] ?? 0));
}
function outside(w) {
  const E = w.econ,
    t = w.t,
    S = E.slump,
    y = harvests(w);
  if (S.left > 0) {
    if (--S.left === 0) news(w, 'Trade Outside is picking up again');
  } else if (unit(w, t, 'slump') < 0.009) {
    S.left = Math.round(10 + 22 * unit(w, t, 'long'));
    S.deep = 0.08 + 0.2 * unit(w, t, 'deep');
    news(w, 'Buyers Outside are ordering less. Prices are falling');
  }
  S.now += ((S.left > 0 ? S.deep : 0) - S.now) * 0.15;
  const crop = clamp(1 + 0.13 * bell(w, 'harvest outside', y), 0.7, 1.3);
  for (const g of allGoods()) {
    const base =
      trend(w, g, t) * deals(w, g) * (1 - S.now * swings(g)) * (g === 'grain' ? 1 + (1 - crop) * 0.6 : 1);
    E.world[g] *= exp(0.02 * bell(w, 'price', g, t) - 0.1 * log(E.world[g] / base));
  }
  const scare = S.left > 0 && S.now < S.deep * 0.8;
  E.ease = (E.ease || 0) * 0.94 + 0.15 * bell(w, 'bank', t);
  E.bank += (4 + E.ease + (scare ? 1.8 : 0) - E.bank) * 0.3;
  E.bank = clamp(E.bank, 2.5, 8);
  if (Math.abs(E.bank - E.bankTold) > 0.7) {
    news(
      w,
      `Money is ${E.bank > E.bankTold ? 'dearer' : 'cheaper'} Outside: ${E.bank.toFixed(1)} per cent, and it was ${E.bankTold.toFixed(1)}${scare && E.bank > E.bankTold ? '. Lenders are nervous while orders fall' : ''}`,
    );
    E.bankTold = E.bank;
  }
  E.elsewhere = 4.28 * (1 - 0.25 * S.now);
  E.harvest = clamp(1 + 0.12 * bell(w, 'harvest', y), 0.65, 1.28);
  if (season(w) === 8 && Math.abs(E.harvest - 1) > 0.12)
    news(
      w,
      `The harvest was ${E.harvest < 1 ? 'poor' : 'good'}: ${Math.round(E.harvest * 100)} per cent of a usual one`,
    );
}
// A price is what it costs to get the thing. Bought in: the Outside price, handling and the haul. Made here: between
// what the maker would clear by sending it out and what buying it in costs, nearer the top when the region makes less
// than it uses.
function setPrices(w, D) {
  const E = w.econ,
    makers = {};
  for (const f of Object.values(w.firms))
    if (f.open || sum(Object.values(f.stock)) > 0)
      for (const g of [recipe(w, f.way).out, ...Object.keys(recipe(w, f.way).also)]) (makers[g] ??= []).push(f);
  for (const g of allGoods()) {
    const kind = travels(g),
      W = E.world[g],
      h = HAND[kind],
      M = makers[g];
    let s = 0;
    if (M) {
      const have = sum(M.map(f => f.stock[g] || 0)),
        need = E.need[g] || 0,
        want = clamp(2 - have / (need + 0.01));
      /* a month's worth in the yard is what there always is; two months' is a glut */ s = E.short[g] =
        (E.short[g] ?? want) + (want - (E.short[g] ?? want)) * 0.2;
    }
    for (const p in w.places) {
      if (kind === 'local') {
        E.prices[p][g] = W * (M?.some(f => f.place === p) ? 0.75 + 0.4 * s : 1.15);
        continue;
      }
      const top = W + h + D[E.gate][p].c;
      let best = top;
      if (M)
        for (const f of M) {
          const c = D[f.place][E.gate].c,
            low = Math.max(0.1 * W, W - h - c);
          best = Math.min(best, low + (W + h + c - low) * s + D[f.place][p].c);
        }
      E.prices[p][g] = best;
    }
  }
}
// Orders are filled from the cheapest place that has the goods, then from Outside. The buyer pays the maker, the
// carters and the railhead.
const purseOf = (w, who) => (who === 'outside' ? Infinity : account(w, who).cash);
function market(w, D, orders, X) {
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
const moved = (E, from, to, g, n) => {
  if (from !== to) {
    const k = `${from}>${to}>${g}`;
    E.moved[k] = (E.moved[k] || 0) + n;
  }
}; // tonnes last month, by where from, where to and what; 'outside' is one of the places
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
function sendOut(w, D) {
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

// ---- Work: every offer names who pays. Best pay chooses first, and people take the nearest work. Builders have been
// told off to their jobs already (crew: months of work from each place) ----------------------------
function hireAll(w, D, C, offers) {
  const E = w.econ,
    left = {},
    ids = Object.keys(w.places);
  for (const p of ids) {
    left[p] = C[p].people * WANT;
    Object.assign(E.at[p], { want: left[p], jobs: 0, offered: 0, earned: 0 });
  }
  offers.sort((a, b) => !!b.crew - !!a.crew || b.wage - a.wage);
  for (const o of offers) {
    o.got = 0;
    let n = o.payer === 'outside' ? o.n : Math.min(o.n, account(w, o.payer).cash / o.wage);
    o.dry = o.n - n;
    if (o.payer === 'administration' && n < o.n - 0.5) E.unpaid = true;
    E.at[o.place].offered += n;
    for (const p of o.crew
      ? Object.keys(o.crew)
      : ids.filter(p => D[o.place][p].km <= KM).sort((a, b) => D[o.place][a].km - D[o.place][b].km)) {
      const k = Math.min(n, left[p], o.crew?.[p] ?? Infinity);
      if (k <= 1e-6) continue;
      const x = pay(w, o.payer, 'home:' + p, k * o.wage, 'wages');
      E.at[p].earned += x;
      left[p] -= k;
      n -= k;
      o.got += k;
      if (n < 1e-6) break;
    }
    o.short = n;
    E.at[o.place].jobs += o.got;
    o.done?.(o.got, o.dry);
  }
  for (const p of ids) {
    const a = E.at[p];
    a.idle = left[p];
    a.open = sum(offers.filter(o => o.place === p).map(o => o.short));
    a.work = a.want ? 1 - left[p] / a.want : 1;
  }
}

// ---- Households and other people with money
// ---------------------------------------------------------------------------------
function shopping(w, D) {
  // where a pound spent in each place ends up, by kind of shop
  const E = w.econ,
    ids = Object.keys(w.places),
    good = Object.fromEntries(ids.map(p => [p, reached(w, p)])),
    go = {};
  for (const i of ids) {
    go[i] = {};
    for (const j of ids) go[i][j] = [0, 0];
    for (const k in SPEND) {
      const [share, cut, reach] = SPEND[k],
        pull = ids.map(
          j =>
            pow(Math.max(E.at[j].shops.takings, 5), reach < 5 ? 1 : 1.2) *
            exp(-((D[i][j].km / reach) ** 2)) *
            (i === j ? 1 : 1 + 0.5 * good[j]),
        ) /* nobody walks to the next town for a loaf. For a coat they do, and a bigger town has more to choose from */,
        all = sum(pull);
      ids.forEach((j, n) => {
        go[i][j][0] += (share * pull[n]) / all;
        go[i][j][1] += (share * cut * pull[n]) / all;
      });
    }
  }
  return go;
}
function spendAt(w, go, X, place, who, amount) {
  const have = Math.min(amount, account(w, who).cash);
  for (const j in go[place]) {
    const [a, b] = go[place][j],
      x = pay(w, who, 'shops:' + j, have * a, 'shopping');
    X.took[j] += x;
    w.econ.at[j].shops.fund += (x * b) / a;
    X.cut[j] += (x * b) / a;
  }
  return have;
}
const localOwner = f => f.local && f.owner !== 'administration';

export function start(w) {
  const ids = Object.keys(w.places),
    u = (...k) => unit(w, 'start', ...k),
    station = R.buildingsIn(w).find(b => b.kit === 'station');
  if (!w.parties.outside) R.addParty(w, { id: 'outside', name: 'Outside', kind: 'outside' });
  if (!w.parties.landlords) R.addParty(w, { id: 'landlords', name: 'Private landlords', kind: 'person', cash: 20000 });
  const E = (w.econ = {
    wage: 5,
    bank: 4,
    rates: 0.42,
    ratesThere: 0.42,
    harvest: 1,
    gate: w.econ?.gate || station?.place || (w.places.gant ? 'gant' : ids[0]),
    world: {},
    prices: {},
    stock: {},
    made: {},
    used: {},
    brought: {},
    sent: {},
    need: {},
    short: {},
    links: {},
    at: {},
    rent: {},
    under: {},
    elsewhere: 4.28,
    crew: { staff: 1, roads: 1, water: 1, schools: 1 },
    marks: [],
    budget: {},
    bankTold: 4,
    pool: { cash: 0, abroad: 0, owes: {} },
    loans: [],
    nextLoan: 1,
    sites: [],
    nextSite: 1,
    relief: [],
    slump: { left: 0, deep: 0, now: 0 },
    flows: {},
    news: [],
    history: [],
  });
  for (const g of allGoods()) E.world[g] = listed(w, g);
  let C = census(w),
    all = sum(Object.values(C).map(c => c.people));
  const before = all,
    big = ids.reduce((a, b) => (C[a].people > C[b].people ? a : b));
  E.main = big;
  for (const p of ids) {
    E.prices[p] = {};
    E.stock[p] = {};
    E.made[p] = {};
    E.used[p] = {};
    E.rent[p] = p === big ? 1.15 : 0.95;
    E.at[p] = {
      cash: C[p].people * 3.2,
      inc: C[p].people * 1.9,
      shops: {
        cash: C[p].people * 0.9,
        fund: C[p].people * 0.35,
        takings: C[p].people * 1.5,
        hands: C[p].people * 0.12,
      },
      carters: { cash: 40, hands: 0 },
      drift: 0,
      lean: 0,
    };
  }
  const S0 = soil(w);
  for (const p of ids)
    if (S0[p] && !Object.values(w.firms).some(f => f.place === p && isLand(f.way))) {
      const b = R.buildingsIn(w, p).find(b => b.kit === 'farmyard' && !b.firm);
      if (!b) continue;
      const id = `${p}-farms`,
        name = `${w.places[p].name} farms`;
      if (!w.parties[id]) R.addParty(w, { id, name, kind: 'farm' });
      w.firms[id] = {
        id,
        name,
        owner: id,
        way: 'grain',
        place: p,
        building: b.id,
        cash: 0,
        size: (S0[p].ha * acre(w, 'grain').tonnes) / 12,
        hands: 0,
        out: 0,
        books: [],
        open: true,
      };
      b.firm = id;
    } // fields and a farmyard, and nobody down to work them
  // the old works were put where the stuff was
  for (const f of Object.values(w.firms))
    for (const g of ['clay', 'stone', 'sand']) if (recipe(w, f.way).use?.[g]) (E.under[f.place] ??= []).push(g);
  for (const f of Object.values(w.firms)) {
    const r = recipe(w, f.way);
    if (isLand(f.way) && S0[f.place]) f.size = r2((S0[f.place].ha * acre(w, f.way).tonnes) / 12);
    Object.assign(f, {
      local: isLand(f.way)
        ? true
        : (f.local ?? (r.kind !== 'dig' && (r.plant * f.size < 6000 || r.out === 'brick' || u(f.id, 'local') < 0.6))),
      /* a small works is a family's, a pit takes more money than a family has, and a mill may be either */ ...suited(
        w,
        f.way,
        f.place,
        OLD[f.way],
      ),
      plan: 1,
      pay: 1,
      stock: { [r.out]: f.size * 0.8 },
      got: 0,
      cost: 0,
      debt: 0,
      plant: r.plant * f.size,
      lean: 0,
      dug: 0,
      since: 0,
      built: w.buildings[f.building]?.built,
      m: blank(),
    });
    f.work0 = f.work;
    if (r.kind === 'dig') f.seam = Math.round((40 + 220 * u(f.id, 'seam')) * f.size);
    f.out = f.size;
    E.need[r.out] = f.size * 0.8;
  }
  const adm = w.parties.administration,
    debt = adm.debt;
  adm.debt = 0;
  for (const p of Object.values(w.parties))
    if (p.id !== 'outside' && p.kind === 'person' && p.cash > 8000) p.float = 8000;
  const bills = all => ({
    staff: Math.round(0.033 * all),
    roads: Math.round(
      3.2 *
        sum(
          Object.values(w.roads)
            .filter(l => l.mode !== 'rail')
            .map(l => l.km),
        ),
    ),
    water: Math.round(0.011 * all),
    schools: 0.021,
  });
  E.budget = bills(all);
  // staff, roads and water in pounds a month, the roads at 38 pounds a km a year; schools in pounds a head, because
  // every child must be taught
  E.roadsNeed = E.budget.roads || 1;
  // The years before the first day. Shops, prices and stocks find their level, and anybody there was never any work for
  // has already gone, by the same rule that moves people later. Nobody builds, borrows or decides anything, and all
  // cash is then set to its opening figure.
  const keep = Object.fromEntries(Object.values(w.parties).map(p => [p.id, p.cash])),
    n = w.log.length;
  for (const f of Object.values(w.firms)) f.cash = 1e5;
  adm.cash = 1e5;
  const quiet = E.loans;
  E.loans = [];
  const YEARS = 90;
  for (let i = 0; i < YEARS; i++) {
    if (i === YEARS - 6) E.budget = bills(sum(Object.values(census(w)).map(c => c.people)));
    /* goods too heavy to send away are made for the district, so nobody would have built more than its orders and
     * half as much again */
    if (i === YEARS - 40)
      for (const f of Object.values(w.firms)) {
        const r = recipe(w, f.way);
        if (
          r.kind === 'works' &&
          travels(r.out) !== 'light' &&
          f.away < f.cost &&
          f.asked > 0 &&
          f.size > 2 * f.asked
        ) {
          const to = Math.max(1, Math.round(f.asked * 1.6));
          f.plan *= f.size / to;
          f.plan = clamp(f.plan, 0.1, 1);
          f.plant *= to / f.size;
          f.size = to;
        }
      }
    month(w, { still: true, keep, move: i > 8 && i < YEARS - 6 });
  }
  E.loans = quiet;
  E.custom = { ...E.deal };
  w.t = 0;
  for (const g of allGoods()) E.world[g] *= exp(0.05 * bell(w, 'start', g));
  /* those years had ordinary prices. Today's are today's */ w.log.splice(
    0,
    w.log.length,
    ...w.log.slice(0, n),
    ...tidy(w, n),
  );
  for (const b of R.buildingsIn(w))
    if (b.vacated != null) {
      const m = Math.floor(30 * u(b.id, 'left'));
      b.vacated = -m;
      Object.assign(b.state, { empty: Math.max(0.1, Math.round(m / 6) / 2), ruin: 0, vac: m >= 12 });
    } // they went over the last two or three years
  all = sum(Object.values((C = census(w))).map(c => c.people));
  E.opened = { people: before, stayed: all };
  {
    const F = flows(w),
      got = k => sum(F.filter(f => f.to === 'administration' && k(f.what)).map(f => f.amount)),
      base = got(k => k === 'rates') / E.rates,
      out =
        sum(F.filter(f => f.from === 'administration').map(f => f.amount)) + (debt ? debt * (4 / 1200 + 1 / 480) : 0);
    E.income = got(k => !/plot|loan/.test(k));
    E.rates = Math.max(0.05, Math.round((100 * (out - got(k => k !== 'rates'))) / base) / 100);
  } // the rate somebody set last year to cover last year's bills. From here on it is yours
  E.ratesThere = E.rates;
  if (debt)
    E.loans.push({
      id: 'l' + E.nextLoan++,
      from: 'outside',
      to: 'administration',
      left: debt,
      rate: 4,
      each: debt / 480,
      since: 0,
      late: 0,
    });

  for (const p of Object.values(w.parties)) p.cash = keep[p.id];
  for (const p of ids) {
    const a = E.at[p];
    a.cash = a.inc * (2.2 + 0.6 * u(p, 'purse'));
    /* the two or three months' money a family keeps by */ a.shops.cash =
      Math.max(0, a.shops.fund) + a.shops.takings * 0.25;
    a.lean = 0;
    a.drift = 0;
    a.told = 0;
    a.shutNow = [];
    a.openNow = [];
    a.front = Math.max(0.5, a.shops.hands / Math.max(1, C[p].fronts.filter(lit).length));
  }
  const saved = all * 3;
  E.pool = { cash: saved, abroad: 0, owes: {} };
  for (const p of ids) E.pool.owes['home:' + p] = (saved * C[p].people) / all;
  for (const f of Object.values(w.firms)) {
    const month1 = f.m.goods + f.m.wages + f.m.upkeep + 1;
    f.cash = Math.round(month1 * (1.5 + 5 * u(f.id, 'cash')));
    f.books = [];
    f.lean = 0;
    f.dug = 0;
    f.stock = { [recipe(w, f.way).out]: f.stock[recipe(w, f.way).out] || 0 };
    const own = w.parties[f.owner];
    if (own && localOwner(f)) own.cash += Math.round(f.plant * 0.05 * u(f.id, 'own'));
    if (f.way !== 'grain' && u(f.id, 'debt') < 0.35)
      E.loans.push({
        id: 'l' + E.nextLoan++,
        from: 'outside',
        to: 'firm:' + f.id,
        left: Math.round(f.plant * (0.1 + 0.2 * u(f.id, 'much'))),
        rate: 5,
        each: (f.plant * 0.2) / 120,
        since: 0,
        late: 0,
      });
  }
  E.flows = {};
  E.news = [];
  E.history = [];
  w.parties.outside.cash = 0;
  w.parties.outside.cash = -allMoney(w);
  copyDebts(w);
  busy(w);
  E.builders = muster(w);
  remember(w); // whoever was put there before the first day
  ready(w, FORMAT);
  return w;
}
const blank = () => ({ sales: 0, sold: 0, goods: 0, wages: 0, upkeep: 0, rates: 0, interest: 0, hands: 0 });

// The log of those years, kept to one entry a building: the picture was baked from the record as it was made, and has
// to be told who has gone.
function tidy(w, n) {
  const seen = new Map();
  for (const e of w.log.slice(n)) seen.set(e.type + e.id, e);
  return [...seen.values()].map((e, i) => ({ ...e, n: n + i, t: 0 }));
}
// Farmland as the record has it: hectares in each place, and whose. A farm works all of its place's fields and rents
// what isn't its own.
export function soil(w) {
  const o = {};
  for (const id in w.fields) {
    const x = w.fields[id];
    if (x.gone != null || !x.ha) continue;
    const s = (o[x.place] ??= { ha: 0, of: {} });
    s.ha += x.ha;
    s.of[x.owner] = (s.of[x.owner] || 0) + x.ha;
  }
  return o;
}
// What a works buys in, and its months of work a tonne. Where there is clay underfoot a brickworks digs its own.
export function suited(w, way, place, work = recipe(w, way).work) {
  const use = {},
    has = w.econ.under[place] || [];
  for (const [g, q] of Object.entries(recipe(w, way).use))
    if (has.includes(g)) work += q * recipe(w, g).work;
    else use[g] = q;
  // Works Outside sell at the price on the list and earn an ordinary living by it: about 10 in the hundred on their
  // plant, and 7 for its upkeep. What their materials and wages leave beyond that is cost the list doesn't show: duty,
  // insurance, the office, travellers, waste. Anybody here pays it too
  const r = recipe(w, way),
    other =
      r.kind === 'works'
        ? Math.max(
            0,
            r.value * (1 - (0.17 * r.plant) / 12 / r.value) -
              sum(Object.entries(r.use).map(([g, q]) => q * listed(w, g))) -
              work * PAY,
          )
        : 0;
  return { use, work, other };
}

export const month = (w, opts) => within(w, () => turn(w, opts));
function turn(w, opts = {}) {
  if (!opts.still && !readied.has(w)) ready(w);
  const E = w.econ,
    t = w.t,
    still = opts.still,
    ids = Object.keys(w.places),
    firms = Object.values(w.firms),
    C = census(w),
    X = { need: {}, took: {}, cut: {} },
    calls = gathers(w);
  E.flows = {};
  E.still = !!still;
  E.unpaid = false;
  E.brought = {};
  E.sent = {};
  E.moved = {};
  if (!still) outside(w);
  for (const p of ids) {
    E.made[p] = {};
    E.used[p] = {};
    X.took[p] = 0;
    X.cut[p] = 0;
  }
  for (const l in w.roads) E.links[l] = { tonnes: 0 };
  const D = ways(w);
  E.haulNow = Object.fromEntries(ids.map(p => [p, r2(D[p][E.gate].c)]));
  court(w);
  setPrices(w, D);
  const go = shopping(w, D),
    adm = 'administration';
  // 1. Everybody with money says how many hands they will pay for
  const land = soil(w),
    offers = [],
    ask = (payer, place, amount, wage = E.wage, extra) => {
      if (amount > 0.01) offers.push({ payer, place, n: amount / wage, wage, ...extra });
    };
  for (const f of firms) {
    f.m = blank();
    f.hands = 0;
    f.out = 0;
    if (!f.open) continue;
    const r = recipe(w, f.way),
      P = E.prices[f.place],
      me = 'firm:' + f.id;
    if (r.kind === 'farm' && land[f.place]) {
      f.size = r2((land[f.place].ha * acre(w, f.way).tonnes) / 12);
      f.plant = r.plant * f.size;
      tillage(w, f);
      if (f.side?.work) {
        const each = E.wage * f.pay;
        f.sideHands = 0;
        ask(me, f.place, Math.min(f.side.work * each, f.cash * 0.3), each, {
          done: n => {
            f.sideHands = n;
            f.m.wages += n * each;
          },
        });
      }
    }
    f.goods1 = f.other + sum(Object.entries(f.use).map(([g, q]) => q * P[g]));
    f.wage1 = f.work * E.wage * f.pay;
    f.yields = r.kind === 'farm' ? E.harvest * yieldOf(w, f) : r.kind === 'works' ? knack(w, f.way) : 1;
    f.cost = r.kind === 'farm' ? f.goods1 + f.wage1 / f.yields : (f.goods1 + f.wage1) / f.yields;
    if (!f.got) f.got = P[r.out];
    f.away =
      travels(r.out) === 'local'
        ? 0
        : E.world[r.out] -
          HAND[travels(r.out)] -
          D[f.place][E.gate].c; /* what a tonne would leave if it went Outside */
    const fixed = (f.plant * 0.055) / 12;
    let q = f.size * f.plan;
    if (f.keep) q = Math.max(q, Math.min(f.size, Math.max(0, f.keep - fixed / E.wage) / f.work));
    /* an owner's promise, kept while there is money for it */ f.wanted = q;
    q = Math.min(q, Math.max(0, f.cash - fixed) / (f.goods1 + f.wage1));
    f.can = q;
    const each = E.wage * f.pay * (f.hours || 1);
    ask(me, f.place, q * f.wage1, each, {
      done: n => {
        f.hands = n;
        f.m.wages += n * each;
      },
    });
    ask(me, f.place, fixed, E.wage, {
      done: n => {
        f.m.upkeep += n * E.wage;
        f.office = n;
      },
    });
  }
  const share = p => C[p].people / Math.max(1, sum(ids.map(q => C[q].people))),
    B = E.budget,
    clerks = payroll(w);
  if (clerks != null) B.staff = clerks; // each of them is counted, and those who have gone are not in it
  for (const p of ids) {
    for (const [k, need] of [
      ['staff', B.staff * ((p === E.main ? 0.8 : 0) + 0.2 * share(p))],
      ['water', B.water * share(p)],
      ['schools', B.schools * 0.85 * C[p].people],
      ['roads', B.roads * 0.8 * share(p)],
    ]) {
      const bill = need * (k === 'staff' && clerks != null ? 1 : E.crew[k]),
        G = ((X.crew ??= {})[k] ??= [0, 0]);
      G[0] += bill;
      ask(adm, p, bill, E.wage, {
        done: (n, dry) => {
          G[1] += dry * E.wage;
        },
      });
    }
    const S = E.at[p].shops;
    ask('shops:' + p, p, Math.min(Math.max(0, S.fund), S.hands * E.wage), E.wage, {
      done: n => {
        S.fund -= n * E.wage;
        S.at = n;
      },
    });
    const K = E.at[p].carters;
    K.horses = horses(w, p);
    ask('carters:' + p, p, (K.cash * 0.9) / (1 + K.horses), E.wage, {
      done: n => {
        K.hands = n;
      },
    });
    for (const o in C[p].rent) ask(o, p, C[p].rent[o] * E.rent[p] * MEND * 0.65, E.wage);
    {
      const of = {};
      for (const b of C[p].fronts) if (lit(b)) of[b.owner] = (of[b.owner] || 0) + 1;
      for (const o in of) ask(o, p, of[o] * shopLet(w, p) * MEND * 0.65, E.wage);
    }
  }
  for (const r of E.relief)
    if (r.until > t)
      ask(adm, r.place, r.hands * E.wage * 0.85, E.wage * 0.85, {
        done: n => {
          r.at = n;
        },
      });
  const { craft, hold } = terms(w),
    G = still ? new Map() : allot(w, { hold });
  for (const [s, g] of G) {
    s.at = 0;
    if (g.men && (s.road || s.kind === 'streets')) s.from = g.from;
    else delete s.from;
    const pay1 = E.wage * OVER,
      own = skilled(s, g),
      done = n => {
        s.at += n;
        s.work -= n;
        s.paid += n * pay1;
      };
    if (
      s.payer === adm &&
      (g.t > 0 || g.why === 'money') &&
      account(w, adm).cash < (Math.min(s.work, s.pace) - 0.5) * pay1
    )
      E.unpaid = true;
    ask(s.payer, s.place, own * pay1, pay1, {
      crew: Object.fromEntries(Object.entries(g.from).map(([p, n]) => [p, (own * n) / g.men])),
      done,
    });
    ask(s.payer, s.place, (g.t - own) * pay1, pay1, { done });
  } // builders, and labourers with them: builders.mjs
  hireAll(w, D, C, offers);
  // 2. Materials are bought, things are made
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
  market(w, D, orders, X);
  for (const f of firms) f.m.goods = Math.max(0, before[f.id] + f.m.sales - f.cash);
  // 3. Rent, rates and shopping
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
    /* nobody calls for them where there is no collector, and they can't be asked for afterwards */ a.behind = 1 - can;
    let budget = Math.max(c.people * 0.7, a.inc * 0.96 - paid);
    if (a.cash < budget) draw(w, me, budget - a.cash);
    if (a.cash > 2.5 * a.inc) budget += 0.04 * (a.cash - 2.5 * a.inc);
    a.spent = spendAt(w, go, X, p, me, Math.min(budget, a.cash * 0.85));
    if (a.cash > 3 * a.inc && !still) put(w, me, (a.cash - 3 * a.inc) * 0.3);
  }
  // Where the road is good people come in from the farms and villages beyond, who used to go elsewhere
  for (const p of ids) {
    const S = E.at[p].shops,
      x = pay(w, 'outside', 'shops:' + p, 0.1 * Math.max(0, reached(w, p)) * S.takings, 'shopping from further off');
    X.took[p] += x;
    X.cut[p] += 0.25 * x;
    S.fund += 0.25 * x;
  }
  // 4. Shops stock up. Whatever a works here makes is bought here first
  const buys = [],
    took = sum(Object.values(X.took)) || 1,
    all = sum(ids.map(p => C[p].people));
  for (const p of ids) {
    const S = E.at[p].shops;
    S.takings += (X.took[p] - S.takings) * 0.5;
    shopRent(w, C, p, calls);
    const G = Math.max(0, S.cash - S.fund - 0.15 * S.takings),
      P = E.prices[p],
      heads = (all * X.took[p]) / took,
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
    X[p] = Math.max(0, G - cost * k);
  }
  market(w, D, buys, X);
  for (const p of ids) {
    const S = E.at[p].shops,
      me = 'shops:' + p;
    pay(w, me, 'outside', X[p] * 0.97, 'sundry goods');
    S.hands += (Math.max(0, X.cut[p] - (S.rates || 0) - (S.dues || 0)) / E.wage - S.hands) * 0.35;
    const over = S.fund - 1.6 * X.cut[p];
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
  E.need = X.need;
  for (const p of ids) {
    E.stock[p] = {};
  }
  for (const f of firms)
    for (const g in f.stock) if (f.stock[g] > 0.01) E.stock[f.place][g] = r2((E.stock[f.place][g] || 0) + f.stock[g]);
  // 5. The other bills
  for (const f of firms) {
    const me = 'firm:' + f.id;
    if (f.open) {
      f.m.upkeep += pay(w, me, 'outside', (f.plant * 0.012) / 12, 'parts and repairs');
      const off = f.free && t - f.since < f.free ? 0 : 1; // promised to whoever was asked to come
      f.m.rates = pay(w, me, adm, ((f.plant * RV) / 12) * E.rates * paidUp(E, calls) * off, 'rates');
      if (isLand(f.way) && land[f.place])
        for (const [o, ha] of Object.entries(land[f.place].of))
          if (o !== f.owner) f.m.upkeep += pay(w, me, o, (ha * landRent(w, f.way)) / 12, 'rent for land');
    }
  }
  crewed(w, X, all);
  const done = (E.done = r2(
    sum(Object.entries(E.crew).map(([k, c]) => c * (k === 'schools' ? B.schools * all : B[k]))) /
      Math.max(1, B.staff + B.water + B.roads + B.schools * all),
  ));
  pay(w, 'outside', adm, all * 0.012 * E.crew.schools * clamp(B.schools / 0.021, 0, 1), 'school grant');
  /* paid for children who were taught */ pay(
    w,
    adm,
    'outside',
    B.roads * 0.2 * E.crew.roads + B.schools * 0.15 * all * E.crew.schools,
    'stone and books',
  );
  marketDay(w, { D, land, C, paid: paidUp(E, calls) });
  for (const l of [...E.loans]) if (!l.court) collect(w, l);
  E.loans = E.loans.filter(l => l.left > 0.01);
  {
    const P = E.pool;
    if (P.abroad > 0) pay(w, 'outside', 'pool', (P.abroad * (E.bank - 0.5)) / 1200, 'interest');
    for (const k in P.owes) P.owes[k] *= 1 + Math.max(0, E.bank - 1.2) / 1200;
  }
  if (E.unpaid) {
    if (!E.broke) {
      E.broke = t || 1;
      if (t - (E.toldBroke ?? -99) > 11) {
        E.toldBroke = t;
        news(w, 'The Administration cannot pay everybody it employs. Those who got nothing are leaving', { who: adm });
      }
    }
  } else E.broke = 0;
  for (const l of Object.values(w.roads))
    if (l.mode !== 'rail') {
      const back = mends(w, l, { craft });
      l.wear = clamp((l.wear || 0) + wears(w, l) - back);
      mended(w, l, back, still);
      if (!still) rutted(w, l, D);
    }
  for (const r of E.relief)
    if (r.at > 0) {
      const near = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === r.place || l.b === r.place));
      for (const l of near) l.wear = clamp(l.wear - (0.012 * r.at) / near.length / l.km);
    }
  E.relief = E.relief.filter(r => r.until > t + 1);
  for (const f of firms) {
    if (!f.open) continue;
    const m = f.m;
    m.profit = m.sales - m.goods - m.wages - m.upkeep - m.rates - m.interest;
    if (m.sold > 0.01) f.got += (m.sales / m.sold - f.got) * 0.4;
    m.hands = f.hands + (f.office || 0) + (f.side?.work ? f.sideHands || 0 : 0);
    const per = f.out > 0.001 ? f.out : f.q || 1;
    f.books.push({
      t,
      price: r2(f.got),
      goods: r2(m.goods / per),
      wages: r2(m.wages / per),
      keep: r2(m.upkeep + m.rates + m.interest),
      profit: r2(m.profit),
      out: r2(f.out),
      hands: Math.round(m.hands),
      sold: r2(m.sold),
      sales: r2(m.sales),
      cost: r2(m.goods + m.wages + m.upkeep + m.rates + m.interest),
      rates: r2(m.rates),
      interest: r2(m.interest),
      cash: r2(f.cash),
    });
    if (f.books.length > 130) f.books.shift();
  }
  // 6. People decide
  if (!still) {
    for (const f of firms) decide(w, f, X);
    owners(w, go, X, C);
    sites(w, G, craft);
    moving(w, C, D);
    train(w, G, C);
    landlords(w, C, D);
    reopen(w, D);
    talk(w);
    fortunes(w, C, D);
    wages(w, C);
    leases(w);
    busy(w);
    settling(w, C);
    opts.due?.(w);
    copyDebts(w);
    renewal(w);
  } else {
    for (const f of firms) if (f.open) plan(w, f);
    owners(w, go, X, C, true);
    if (opts.move) moving(w, C, D);
    for (const p in w.parties) if (p !== 'outside') w.parties[p].cash = p === 'administration' ? 1e5 : opts.keep[p];
    for (const f of firms) f.cash = 1e5;
    for (const p of ids) {
      E.at[p].carters.cash = Math.max(20, E.at[p].carters.cash);
      E.at[p].cash = Math.max(E.at[p].cash, C[p].people);
    }
  }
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
    done: r2(done),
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
            takings: Math.round(X.took[p]),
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
  // Last of all, so that they stand where the player does: the month is over and its figures are there
  if (!still) decideAll(w);
  return w;
}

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

// Tells when a road gets bad or good again, with what it does to a load, and hands its wear to the stretches of it
// inside the towns, which the picture is drawn from
function rutted(w, l, D) {
  const was = l.told || 0,
    now = l.wear > 0.8 ? 2 : l.wear > 0.55 ? 1 : l.wear < 0.45 ? 0 : was,
    name = `The road from ${w.places[l.a].name} to ${w.places[l.b].name}`;
  if (now !== was) {
    l.told = now;
    news(
      w,
      now > was
        ? `${name} is ${now === 2 ? 'mud' : 'badly rutted'}. A load costs ${rough(l).toFixed(1)} times what it would on a sound one`
        : now
          ? `${name} is no longer mud, but it is still rutted`
          : `${name} has been put right`,
      { road: l.id, place: l.a },
    );
  }
  const street = Math.round(10 * clamp(l.wear + 0.2)) / 10;
  for (const id in w.streets) {
    const s = w.streets[id];
    if (s.road === l.id && Math.abs((s.wear ?? 0.5) - street) >= 0.1) s.wear = street;
  }
}
// A lender's monthly bill. What isn't paid is still owed: missed interest is added to the debt, and missed repayments
// fall due next time. Of bonds only the interest is paid, until the month in which the whole of them is due.
function collect(w, l) {
  const E = w.econ,
    bill = (l.left * l.rate) / 1200,
    ripe = l.due != null && w.t >= l.due,
    due = ripe ? l.left : Math.min((l.back || 0) + l.each, l.left),
    x = pay(w, l.to, l.from, bill, 'interest'),
    k = pay(w, l.to, l.from, due, 'loan repaid'),
    about = { who: l.to, ...(l.to.startsWith('firm:') ? { firm: l.to.slice(5) } : {}) };
  l.left += bill - x - k;
  l.back = due - k;
  if (l.to.startsWith('firm:')) w.firms[l.to.slice(5)].m.interest += x;
  if (ripe && (l.left < 0.01 || w.t === l.due)) {
    const rest = sum(E.loans.filter(o => o.bond === l.bond && o.due <= w.t).map(o => o.left));
    if (l.left >= 0.01 || rest < 0.01)
      tell(
        w,
        'bonds ' + l.bond,
        () =>
          l.left >= 0.01
            ? `The bonds of ${R.date(w, l.since).year} fell due, and the Administration could not repay them`
            : `The Administration has repaid its bonds of ${R.date(w, l.since).year}, ${pounds(l.whole)} in all`,
        about,
      );
  }
  if (x + k < (bill + due) * 0.98) {
    if (l.to === 'administration' && E.marks.at(-1) !== w.t) E.marks.push(w.t);
    if (!l.late++)
      tell(w, `missed ${l.to} ${l.from}`, () => `${nameOf(w, l.to)} missed a payment to ${nameOf(w, l.from)}`, about);
    if (l.to === 'administration' && l.late >= 6 && !l.court) {
      l.court = true;
      news(
        w,
        `${l.from === 'outside' ? 'Lenders Outside have' : 'The savings bank has'} gone to court over ${l.late} missed payments. They are now paid out of the rates before anybody else`,
        about,
      );
    }
  } else {
    l.late = 0;
    if (l.court) {
      l.court = false;
      news(w, 'The Administration has caught up with its lenders, and the court has let go of the rates', about);
    }
  }
}
// Three in ten come to the office and pay without being called on. The others are called on by whoever is paid and at
// work, and the more clerks Finance has the better: calls is 1 with as many as usual (departments/finance-terms.mjs)
const paidUp = (E, calls) => 0.3 + 0.7 * E.crew.staff * calls;
// Clerks, water men, teachers and road men. Half of those who aren't paid are gone the next month, and half stay on in
// hope; what the others did stops. New ones come slowly, slower to somebody known not to pay. E.crew is the part of
// each at work, E.marks the months somebody went unpaid, us or a lender, and people remember those for five years.
// Where there are departments the clerks are counted one by one (departments/staff-clerks.mjs). Then E.crew.staff is 1,
// and how few there are is in `calls` alone
function crewed(w, X, all) {
  const E = w.econ,
    t = w.t,
    WHAT = {
      staff: ['Hardly anybody is left to collect the rates or the market dues', 'There are collectors enough again'],
      water: ['Nobody is looking after the pumps', 'The pumps are looked after again'],
      schools: ['The schools have shut, because the teachers were not paid', 'The schools are open again'],
      roads: ['Nobody is mending the roads', 'The road men are back at work'],
    };
  let missed = false;
  for (const k in E.crew) {
    const [bill, unpaid] = X.crew?.[k] || [0, 0],
      got = bill > 0.01 ? 1 - unpaid / bill : 1,
      short = got < 0.97;
    if (short) missed = true;
    let here; // of the men wanted, how many there are
    if (k === 'staff' && w.departments) {
      here = manned(w, { got, all });
      E.crew.staff = 1;
    } else
      here = E.crew[k] = short
        ? E.crew[k] * (0.5 + 0.5 * got)
        : Math.min(1, E.crew[k] + 0.1 / (1 + 0.12 * E.marks.length));
    const told = (E.crewTold ??= {})[k];
    if (here < 0.4 && !told) {
      E.crewTold[k] = t || 1;
      news(w, WHAT[k][0], { who: 'administration' });
      schoolhouse(w, k, true);
    } else if (here > 0.8 && told) {
      E.crewTold[k] = 0;
      news(w, WHAT[k][1], { who: 'administration' });
      schoolhouse(w, k, false);
    }
  }
  E.marks = E.marks.filter(m => m > t - 60);
  if (missed && !E.still && E.marks.at(-1) !== t) E.marks.push(t);
}
const schoolhouse = (w, k, shut) => {
  if (k === 'schools')
    for (const b of R.buildingsIn(w))
      if (b.kit === 'school') R.alter(w, b.id, { shut }, shut ? 'the teachers were not paid' : 'the teachers are back');
};
function court(w) {
  for (const l of [...w.econ.loans]) if (l.court) collect(w, l);
  w.econ.loans = w.econ.loans.filter(l => l.left > 0.01);
}
// Whoever keeps a shop or an inn pays rent for it, and rates on the rent. It costs more to build than a cottage and
// lets for as much more.
export const shopLet = (w, p) => (w.econ.rent[p] * houseCost(w, p, 'shop')) / houseCost(w, p, 'cottage');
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
// a hectare a year
export const landRent = (w, way = 'grain') => acre(w, way).tonnes * w.econ.world[recipe(w, way).out] * RENT;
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

// ---- What a works does about its books. Read top to bottom: this is the order an owner tries things in
// ----------------------
const edgeOf = f => f.got * f.yields - f.goods1 * (isLand(f.way) ? f.yields : 1) - f.wage1;
// How much to make: more while each tonne pays and the yard isn't full, less when it can't be sold or doesn't pay. A
// family holds on longer than a company Outside
// How busy a works looks: building.state.work, in quarters, 0 when it is open and nobody is there. It holds until the
// hands are well past a boundary, because each change rebuilds the model on screen.
// A farm's hands hardly move so it is left out, which means fully at work. The market has state.filled, from
// market.mjs.
const HOLD = 0.17; // an eighth would be the boundary itself
function busy(w) {
  for (const f of Object.values(w.firms)) {
    const b = f.open && w.buildings[f.building];
    if (!b || b.gone != null || isLand(f.way)) continue;
    const x = clamp((f.hands * (f.hours || 1)) / (f.size * f.work + 0.001)),
      was = b.state.work ?? 1;
    if (f.hands < 0.5 ? was !== 0 : was === 0 || Math.abs(x - was) > HOLD) {
      const work = f.hands < 0.5 ? 0 : Math.max(0.25, Math.round(x * 4) / 4);
      if (work !== was)
        R.alter(
          w,
          b.id,
          { work },
          work ? `${f.name} has work for ${Math.round(f.hands)} people` : `${f.name} has nobody at work`,
        );
    }
  }
}
function plan(w, f) {
  // what is made one month is sold the next, so a month's worth in the yard is usual
  const r = recipe(w, f.way),
    last = f.books.at(-1),
    rows = f.books.slice(-3),
    sells = sum(rows.map(b => b.sold)) / rows.length,
    heap = (f.stock[r.out] || 0) / (sells + 0.02 * f.size),
    edge = edgeOf(f),
    where = { firm: f.id, place: f.place },
    costs = last.cost + 1,
    full = r.kind !== 'farm' && heap > 1.9;
  const E = w.econ,
    say = why => {
      if (!f.cutting && f.plan < 0.85) {
        f.cutting = w.t || 1;
        news(w, `${f.name} is making less. ${why}`, where);
      }
    };
  if (r.kind !== 'farm' && travels(r.out) !== 'light' && f.away < f.cost) {
    // it lives on orders from round here, and sees them come in. It makes enough to fill them and to have a month's
    // worth in the yard
    const all = sum(
        Object.values(w.firms)
          .filter(o => o.open && recipe(w, o.way).out === r.out && (travels(r.out) !== 'local' || o.place === f.place))
          .map(o => o.size),
      ),
      mine = ((travels(r.out) === 'local' ? E.used[f.place][r.out] || 0 : E.need[r.out] || 0) * f.size) / all;
    f.asked = f.asked == null ? mine : f.asked + (mine - f.asked) * 0.15;
    const aim = clamp((f.asked * (1.5 - (0.5 * (f.stock[r.out] || 0)) / (f.asked + 0.01))) / f.size, 0.03, 1),
      was = f.plan;
    if (edge > 0 || f.plan > aim) f.plan += clamp(aim - f.plan, -0.1, 0.06);
    else if (f.lean > 3) f.plan = Math.max(0.03, f.plan - 0.05);
    if (f.plan < was - 0.02) say(full ? 'It cannot sell what it has' : 'Fewer orders are coming in');
  } else if (edge > 0.04 * f.got && heap < 1.35) f.plan = Math.min(1, f.plan + 0.06);
  else if (full || edge < 0) {
    const slow = full
      ? 0.07
      : E.still || !(localOwner(f) && f.cash > costs * 3 && f.lean < 9)
        ? localOwner(f) || f.owner === 'administration'
          ? 0.05
          : 0.1
        : 0;
    f.plan = Math.max(0.1, f.plan - slow);
    if (slow) say(full ? 'It cannot sell what it has' : 'Each tonne costs more than it fetches');
  }
  if (f.plan > 0.97) f.cutting = 0;
}
function decide(w, f, X) {
  const E = w.econ,
    t = w.t,
    me = 'firm:' + f.id,
    r = recipe(w, f.way),
    where = { firm: f.id, place: f.place };
  if (!f.open) return;
  const last = f.books.at(-1),
    year = f.books.slice(-12),
    gain = sum(year.map(b => b.profit)),
    costs = last.cost + 1,
    edge = edgeOf(f);
  const short = f.hands * (f.hours || 1) < f.can * f.work * 0.93,
    tight = f.cash < costs * 1.3;
  f.lean = last.profit < 0 ? f.lean + 1 : Math.max(0, f.lean - 2);
  f.idle = f.hands < 1 ? (f.idle || 0) + 1 : 0;
  plan(w, f);
  if (!localOwner(f) && f.owner !== 'administration' && !f.keep && f.lean >= 8 && gain < 0 && !f.asking) {
    f.asking = t;
    news(
      w,
      `The owners of ${f.name}, Outside, are asking whether to close it. It has lost ${pounds(-sum(f.books.slice(-8).map(b => b.profit)))} in eight months`,
      where,
    );
  } else if (f.lean === 0) f.asking = 0;
  if (short && f.pay < 1.25 && edge > 0.08 * f.got) {
    f.pay = Math.min(1.25, f.pay + 0.02);
  } else if (!short && f.pay > (f.fair || 1.02)) f.pay -= 0.005;
  else if (f.pay < 1 && last.profit > 0 && f.lean === 0 && f.cash > costs * 2.5) {
    f.pay = Math.min(1, f.pay + 0.02);
    if (f.pay === 1) news(w, `${f.name} is paying full wages again`, where);
  }
  if (last.profit < 0 && f.cash < costs * 2.2 && pinched(w, f, costs)) {
    /* something short of cutting wages */
  } else if (last.profit < 0 && tight) {
    const ok = (k, n) => (f[k] ?? -99) < t - n;
    if (f.pay > 0.86 && ok('cutPay', 5)) {
      f.cutPay = t;
      f.pay = Math.max(0.85, f.pay - 0.07);
      news(
        w,
        `${f.name} has cut wages to ${Math.round(f.pay * 100)} per cent of the usual rate. It lost ${pounds(-last.profit)} last month`,
        where,
      );
    } else if (ok('borrowed', 10) && f.lean < 30) {
      const want = Math.min(costs * 3, f.plant * 0.4 - owed(w, me));
      f.borrowed = t;
      if (want > costs && gain > -0.12 * f.plant && free(w) > want) {
        lend(w, 'pool', me, want, r2(E.bank + 1.5), 60, 'a loan');
        news(w, `${f.name} has borrowed ${pounds(want)} from the savings bank`, where);
      } else if ((f.refused = t))
        news(
          w,
          `The savings bank will not lend to ${f.name}. ${gain <= -0.12 * f.plant ? 'It has lost too much this year' : free(w) <= want ? 'It has too little to lend' : 'It owes enough already'}`,
          where,
        );
    } else if (localOwner(f) && ok('ownMoney', 3) && w.parties[f.owner].cash > costs) {
      f.ownMoney = t;
      const x = pay(w, f.owner, me, Math.min(costs * 2, w.parties[f.owner].cash * 0.6), 'own money put in');
      news(w, `The owner of ${f.name} has put in ${pounds(x)} of their own`, where);
    } else if (f.plan > 0.3 && ok('laidOff', 2)) {
      f.laidOff = t;
      const n = f.hands;
      f.plan *= 0.75;
      news(
        w,
        `${f.name} is putting ${Math.max(1, Math.round(n * 0.25))} people off. It lost ${pounds(-last.profit)} last month and has ${pounds(f.cash)} left`,
        where,
      );
    }
  }
  const loans = E.loans.filter(l => l.to === me && l.late > 8);
  if (
    (f.cash < costs * 0.25 && last.profit < 0 && f.idle > 1) ||
    (f.cash < f.plant * 0.002 && f.lean > 3) ||
    loans.length ||
    (!f.keep &&
      f.owner !== 'administration' &&
      ((!localOwner(f) && f.lean > 14 && gain < -0.05 * f.plant) ||
        (f.plan <= 0.12 && f.lean > 12 && gain < -0.02 * f.plant)))
  )
    return shut(
      w,
      f,
      loans.length
        ? 'It could not pay its loans'
        : f.cash < costs * 0.5
          ? 'It had no money left'
          : `It had lost money for ${f.lean} months`,
    );
  if (season(w) === 2 && t > 2) {
    dearer(w, f);
    const keep = costs * 5 + promised(w, me);
    let spare = f.cash - keep;
    for (const [who, part] of Object.entries(f.partners || {}))
      if (spare > 0 && gain > 0) spare -= pay(w, me, who, Math.min(spare, gain * 0.55) * part, 'a share of the profit');
    if (spare > 0 && gain > 0) {
      const x = pay(
        w,
        me,
        localOwner(f) ? f.owner : f.owner === 'administration' ? 'administration' : 'outside',
        localOwner(f) || f.owner === 'administration'
          ? Math.min(spare, gain * (localOwner(f) ? 0.55 : 0.8))
          : spare * 0.9,
        'profit paid out',
      );
      f.paid = x;
    }
  }
  f.full =
    f.plan > 0.98 && f.hands > f.size * f.work * 0.95 && gain > 0.14 * f.plant && year.length > 11
      ? (f.full || 0) + 1
      : 0;
  if (
    (f.owner === 'administration' || f.owner === 'outside') &&
    r.kind !== 'farm' &&
    f.full > 10 &&
    f.cash > costs * 3 + f.plant * 0.1 &&
    !E.sites.some(s => s.firm === f.id)
  ) {
    const add = 0.15,
      cost = f.plant * add;
    pay(w, me, 'outside', cost * 0.5, 'machines');
    f.full = 0;
    site(w, {
      kind: 'grow',
      firm: f.id,
      payer: me,
      place: f.place,
      work: (cost * 0.35) / E.wage,
      brick: (cost * 0.15) / E.prices[f.place].brick,
      pace: 12,
      add,
      what: 'an extension',
    });
    news(w, `${f.name} is building on`, where);
  }
}
export function shut(w, f, why) {
  const me = 'firm:' + f.id,
    n = Math.round(f.hands),
    E = w.econ,
    was = f.books.at(-2)?.hands ?? n;
  f.open = false;
  f.hands = 0;
  f.out = 0;
  f.plan = 0;
  f.closed = w.t;
  const lost = {};
  for (const l of E.loans.filter(l => l.to === me)) {
    repayLoan(w, l, f.cash);
    if (l.left > 0.01) {
      writeOff(w, l);
      lost[l.from] = (lost[l.from] || 0) + l.left;
    }
  }
  for (const [who, x] of Object.entries(lost))
    if (x > 1)
      news(w, `${who === 'outside' ? 'Lenders Outside' : cap(nameOf(w, who))} lost ${pounds(x)} lent to ${f.name}`, {
        firm: f.id,
      });
  pay(w, me, localOwner(f) || f.owner === 'administration' ? f.owner : 'outside', f.cash, 'what was left');
  if (f.building && w.buildings[f.building]?.gone == null) {
    R.alter(w, f.building, { empty: 0.1 }, `${f.name} has closed`);
    w.buildings[f.building].vacated = w.t;
  }
  E.sites = E.sites.filter(s => s.firm !== f.id || s.kind !== 'grow');
  news(w, `${f.name} has closed. ${why}. ${Math.max(n, was)} people worked there`, { firm: f.id, place: f.place });
}

function owners(w, go, X, C, still) {
  // people who own things live here and spend here, or live Outside and don't
  const E = w.econ,
    live = {};
  for (const f of Object.values(w.firms))
    if (localOwner(f)) {
      live[f.owner] = f.place;
      if (f.open && isLand(f.way)) {
        const spare = still ? f.m.profit * 5 : f.cash - (f.m.wages + f.m.upkeep) * 3;
        if (spare > 0) {
          E.at[f.place].keepers += pay(w, 'firm:' + f.id, 'home:' + f.place, spare * 0.16, "the farmers' living");
          pay(w, 'firm:' + f.id, f.owner, spare * 0.04, 'put by from the farm');
        }
      }
    }
  const gotBy = {};
  for (const k in E.flows) {
    const id = k.split('>')[1];
    if (w.parties[id] && !/lent|loan|savings/.test(k)) gotBy[id] = (gotBy[id] || 0) + E.flows[k];
  }
  for (const p of Object.values(w.parties)) {
    if (p.kind === 'outside' || p.kind === 'administration' || p.kind === 'town') continue;
    const mine = Object.values(w.firms).filter(f => f.owner === p.id || f.id === p.id);
    if (mine.length && !mine.some(localOwner)) {
      pay(
        w,
        p.id,
        mine[0].open && mine[0].owner === p.id ? 'firm:' + mine[0].id : 'outside',
        p.cash,
        'rents from its houses',
      );
      continue;
    }
    const got = gotBy[p.id] || 0;
    const at = live[p.id] || E.main;
    p.inc = (p.inc ?? got) + (got - (p.inc ?? got)) * 0.15;
    const owes = E.pool.owes[p.id] || 0,
      T = temper(w, p.id),
      free1 = Math.max(0, p.cash - promised(w, p.id)),
      more = still ? 0 : Math.min(free1, owes * 0.0025 * (0.4 + 1.2 * T.restless) * (T.age > 65 ? 1.4 : 1));
    /* they live on the interest, some of them on more */ const x =
      Math.min(free1 * 0.5, p.inc * 0.6 + free1 * 0.004) + more;
    if (x > 0.5) spendAt(w, go, X, at, p.id, x);
    if (!still && owes > more) draw(w, p.id, more);
    if (p.id === 'landlords' && !still && season(w) === 11 && free1 + owes > 14000) {
      const y = (free1 + owes - 14000) * 0.3;
      draw(w, p.id, Math.max(0, y - p.cash));
      pay(w, p.id, 'outside', y, 'drawn by landlords who live elsewhere');
    }
    const float = (p.float ?? 3000) + promised(w, p.id);
    if (p.cash > float) put(w, p.id, (p.cash - float) * 0.15);
  }
  const P = E.pool,
    all = sum(Object.values(P.owes)),
    idle = P.cash - 0.2 * all;
  if (idle > 200) P.abroad += pay(w, 'pool', 'outside', idle * 0.3, 'savings lent Outside');
}

function sites(w, G, craft) {
  // building work under way: the customer pays the men and the brickworks month by month, and the job stops if they
  // can't
  const E = w.econ;
  begun(w, craft);
  for (const s of [...E.sites]) {
    if (s.other > 0 && s.at > 0) {
      const x = pay(
        w,
        s.payer,
        'outside',
        Math.min(s.other, s.otherAll * Math.max(0.1, s.at / (s.workAll || s.at))),
        'timber, slate and glass',
      );
      s.other -= x;
      s.paid += x;
    }
    const why = G.get(s)?.why;
    if (s.at < 0.5 && s.work > 0.5 && why !== 'held' && why !== 'papers') {
      s.stopped = (s.stopped || 0) + 1;
      if (s.stopped === 3 && why !== 'clerks' && (why === 'money' || s.work < s.workAll))
        news(
          w,
          `Building has stopped at ${s.what || 'a site'} in ${w.places[s.place].name}: ${why === 'money' ? `${nameOf(w, s.payer)} has no money for it` : 'no builders to be had'}`,
          { place: s.place, plot: s.plot },
        );
      else if (s.stopped === 3 && s.payer === 'administration')
        news(
          w,
          why === 'clerks'
            ? `Nobody at Works has had time yet for ${s.what || 'our work'} in ${w.places[s.place].name}. They have more in hand than they can look after`
            : `No builders have come yet for ${s.what || 'our work'} in ${w.places[s.place].name}. They are busy on work agreed earlier`,
          { place: s.place, plot: s.plot },
        );
    } else s.stopped = 0;
    if (s.work > 0.01 || s.brick > 0.5) {
      if (s.work <= 0.01) s.work = 0.02;
      continue;
    }
    E.sites = E.sites.filter(o => o !== s);
    const f = w.firms[s.firm];
    if (s.kind === 'grow' && f) {
      f.size = r2(f.size * (1 + s.add));
      f.plant *= 1 + s.add;
      news(w, `${f.name} has finished building on`, { firm: f.id, place: f.place });
    }
    if (s.kind === 'building') {
      const p = w.plots[s.plot];
      if (p.building || p.gone != null) continue;
      const b = R.build(
        w,
        s.plot,
        {
          kit: s.kit,
          ...(s.seed != null ? { seed: s.seed } : {}),
          homes: s.homes || 0,
          use: s.use,
          ...(s.firm ? { firm: s.firm } : {}),
          ...(s.name ? { name: s.name } : {}),
          ...(s.own ? { own: true } : {}),
          made: s.made,
          state: { empty: s.homes ? 0.1 : 0, settled: 0 },
        },
        `${nameOf(w, s.payer)} had it built for ${pounds(s.paid)}`,
      );
      remember(w, b);
      b.cost = Math.round(s.paid);
      if (s.homes) b.vacated = w.t;
      if (w.plots[s.plot].lease?.to === s.payer) b.owner = s.payer;
      if (f) {
        if (s.start) pay(w, s.payer, 'firm:' + f.id, s.start, 'money to start');
        f.building = b.id;
        f.built = b.built;
        f.open = true;
        f.since = w.t;
        news(w, `${f.name} has opened`, { firm: f.id, place: f.place });
      }
      if (!s.homes || s.payer === 'administration')
        news(w, `Finished in ${w.places[s.place].name}: ${s.what || 'a ' + s.kit}`, {
          place: s.place,
          plot: s.plot,
          building: b.id,
        });
    }
    if (s.kind === 'road') {
      const l = w.roads[s.road];
      Object.assign(l, s.to);
      news(w, `The road from ${w.places[l.a].name} to ${w.places[l.b].name} is finished`, { road: l.id });
    }
    if (s.kind === 'mend') {
      R.alter(w, s.building, { ruin: 0, vac: false }, 'repaired');
      tell(
        w,
        'mended ' + s.place,
        n =>
          n > 1
            ? `${count(n)} buildings in ${w.places[s.place].name} have been repaired`
            : `A building in ${w.places[s.place].name} has been repaired`,
        { place: s.place, building: s.building },
      );
    }
    finish(w, s);
    delivered(w, s);
    if (s.name === 'Reading room') E.at[s.place].room = w.t || 1;
    if (s.kind === 'streets') {
      for (const p of s.plots) delete w.plots[p].rough;
      news(w, `${s.plots.length} new plots are ready to build on in ${w.places[s.place].name}`, {
        place: s.place,
        plot: s.plots[0],
        plots: s.plots,
      });
    }
  }
}

// How far the rates here are above those of the towns by the railway, which are what they were here in 1904: 0, or .1 for
// two shillings in the pound more. Everybody who could live or work somewhere else looks at that, and looks at it harder
// than at a shilling on the rent, because it is in the paper every March.
//   people       fewer come, and some go who have work (moving)
//   companies    their machines can stand anywhere. A part of them goes each year (dearer), and who is asked to come
//                wants so much more for it (departments/planning-firms.mjs)
//   owners here  put less into what they have (owners.mjs)
export const above = w => w.econ.rates - w.econ.ratesThere;
const dearer = (w, f) => {
  const x = above(w) - 0.04; // a few pence are grumbled at and paid
  if (x <= 0 || f.owner === 'administration' || isLand(f.way) || recipe(w, f.way).kind === 'dig' || f.keep) return;
  const part = Math.min(0.15, (localOwner(f) ? 0.14 : 0.3) * x),
    gone = f.plant * part;
  f.size = r2(f.size * (1 - part));
  f.plant -= gone;
  pay(w, 'outside', localOwner(f) ? f.owner : 'firm:' + f.id, gone * 0.4, 'machines sold');
  if (w.t - (f.toldRates ?? -99) > 30) {
    f.toldRates = w.t;
    news(
      w,
      `${f.name} is moving some of its machines to where the rates are lower. They are ${Math.round(w.econ.rates * 100)}p in the pound here, and about ${Math.round(w.econ.ratesThere * 100)}p in other towns`,
      { firm: f.id, place: f.place },
    );
  }
};
// How well a place can be got at, against the day when the game began: 0 as it was then, 1 when all its roads have been
// laid with hard stone that were gravel, and less than nothing when they have gone to mud. Carters have it in their
// bills (ways). Besides, people like to live where they can get to and from (moving), and pay for it (landlords). The
// country comes to shop where the road is good (shopping), from beyond the region too. And whoever looks for a place for
// a works asks for the road first
export const ROAD = { metalled: 1, road: 0, track: -0.5, marsh: -0.9 };
const stands = (w, p) => {
  const L = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === p || l.b === p));
  return L.length ? sum(L.map(l => (l.shut ? -1.5 : (ROAD[l.mode] ?? 0) - 1.4 * Math.max(0, (l.wear || 0) - 0.4)))) / L.length : 0;
};
export const reached = (w, p) => clamp(stands(w, p) - (w.econ.at[p].ways0 ??= stands(w, p)), -1, 1.5);

// What a month's pay is worth after a worker's share of the rent and rates: two in a home have work, more or less. Six
// tenths of the rest goes on goods, so dear goods make it worth less. E.elsewhere is the same sum in the towns by the
// railway that people could go to, and it falls a little when trade does
const LARDER = { grain: 0.165, coal: 0.9 };
export const dear = (w, p) => {
  const E = w.econ;
  let here = 0,
    there = 0;
  const add = (g, q) => {
    here += q * E.prices[p][g];
    there += q * (E.world[g] + HAND[travels(g)]);
  };
  for (const g in LARDER) add(g, LARDER[g]);
  for (const g of basket()) add(g, bought(w, g));
  return here / there;
};
export const livingAt = (w, p) => (w.econ.wage - (w.econ.rent[p] * (1 + w.econ.rates)) / 2) / (0.4 + 0.6 * dear(w, p));
const money = x => {
  const p = Math.round(x * 240),
    s = Math.floor((p % 240) / 12);
  return `£${Math.floor(p / 240)}${s ? ` ${s}s` : ''}`;
};
// Rent and rates against what comes into a home. Over a sixth, and some families share a house, or go to a cheaper
// place from which they can still walk to work. Well under, and lodgers take a home of their own
function crowd(w, C, D, p, pick) {
  const E = w.econ,
    a = E.at[p],
    c = C[p],
    cost = (E.rent[p] * (1 + E.rates)) / Math.max(1, a.inc / Math.max(1, c.lived)),
    homes = c.list.filter(b => b.people > 0),
    sound = b => (b.state.ruin || 0) < 2,
    one = b => Math.max(1, Math.round(b.people / Math.max(1, letIn(b))));
  const leave = (b, k, why) => {
      b.people -= k;
      if (!b.people) {
        R.alter(w, b.id, { empty: 0.1 }, why);
        b.vacated = w.t;
      }
    },
    enter = (b, k) => {
      const was = b.people;
      b.people += k;
      if (!was) {
        R.alter(w, b.id, { empty: 0, vac: false }, 'a family moved in');
        delete b.vacated;
      }
    };
  a.share = r2(cost);
  a.press =
    (a.press || 0) +
    c.lived * 0.012 * clamp((cost - 1 / 6) / 0.05, 0, 3) -
    c.lived * 0.006 * clamp((1 / 7 - cost) / 0.04, 0, 1);
  a.press = clamp(a.press, -6, 12);
  let n = 0;
  for (let g = 0; a.press >= 1 && g < 12; g++) {
    a.press--;
    const from = pick(
      homes.filter(b => b.people && !(b.use !== 'home' && lit(b))),
      p,
      'share',
      g,
    );
    if (!from) break;
    const k = one(from),
      near = Object.keys(w.places)
        .filter(q => q !== p && D[p][q].km <= KM && E.rent[q] < E.rent[p] * 0.85)
        .sort((x, y) => E.rent[x] - E.rent[y])[0],
      away =
        near &&
        pick(
          C[near].list.filter(b => !b.people && sound(b)),
          p,
          'cheaper',
          g,
        ),
      to =
        away ||
        pick(
          homes.filter(b => b !== from && b.people && b.people + k <= b.homes * 10 && b.people < b.homes * 7),
          p,
          'with',
          g,
        );
    if (!to) break;
    leave(from, k, away ? 'the family has gone somewhere cheaper' : 'the family has moved in with another');
    enter(to, k);
    if (away) {
      c.people -= k;
      C[near].people += k;
    }
    n++;
  }
  for (let g = 0; a.press <= -1 && g < 6; g++) {
    a.press++;
    const from = homes.filter(b => b.people >= b.homes * 7)[0],
      to = pick(
        c.list.filter(b => !b.people && sound(b)),
        p,
        'own',
        g,
      );
    if (!from || !to) break;
    const k = Math.min(5, Math.floor(from.people / 2));
    leave(from, k, '');
    enter(to, k);
  }
  if (n) {
    a.doubled = (a.doubled || 0) + n;
    if (a.doubled >= 6 && w.t - (a.toldDouble ?? -99) >= 6) {
      news(
        w,
        `${count(a.doubled)} families in ${w.places[p].name} have given up their homes to share or to live somewhere cheaper. Rent and rates take ${Math.round(cost * 100)} per cent of what comes in`,
        { place: p },
      );
      a.toldDouble = w.t;
      a.doubled = 0;
    }
  }
}
function moving(w, C, D) {
  // people without work leave; people come when there is work and somewhere to live
  const E = w.econ,
    t = w.t,
    pick = (list, ...k) => list[Math.floor(unit(w, t, ...k) * list.length)];
  for (const p in w.places) {
    const a = E.at[p],
      c = C[p],
      idle = Math.max(0, a.idle - 0.05 * a.want),
      poor = a.cash < a.inc * 0.6 ? 1.8 : 1;
    const here = livingAt(w, p),
      gap = E.elsewhere / here - 1,
      noSchool = 1 - E.crew.schools,
      steep = clamp(above(w) / 0.25, -0.6, 2),
      road = reached(w, p),
      off =
        c.people *
        (0.004 * clamp((gap - 0.02) / 0.1, 0, 2.5) +
          0.0025 * Math.max(0, steep) +
          0.003 * noSchool +
          0.002 * (1 - E.crew.water) +
          0.0012 * Math.max(0, -road)) *
        (a.room ? 0.85 : 1) *
        (1 - 0.3 * Math.max(0, road));
    /* somebody is always on the edge of going. Families with children go where there is a school, and anybody goes
     * where there is water */
    let n = (idle / WANT) * 0.055 * poor + off;
    a.gap = r2(gap);
    if (gap > 0.12 && !a.toldGap) {
      a.toldGap = t || 1;
      news(
        w,
        `People with work are leaving ${w.places[p].name}. After rent, rates and the price of goods, a month's pay is worth ${money(here)} there and ${money(E.elsewhere)} elsewhere`,
        { place: p },
      );
    } else if (gap < 0.07) a.toldGap = 0;
    a.gone = 0;
    a.came = 0;
    a.drift += c.people * 0.0008 - n;
    let guard = 0;
    while (a.drift < -4 && c.people > 0 && guard++ < 400) {
      const b =
        pick(
          c.list.filter(b => b.people > 0 && !(b.use !== 'home' && lit(b))),
          p,
          'go',
          guard,
        ) ||
        pick(
          c.list.filter(b => b.people > 0),
          p,
          'go',
          guard,
        );
      if (!b) break;
      /* a family with a shop that pays stays */ const k = Math.min(
        b.people,
        Math.max(1, Math.round(b.people / Math.max(1, letIn(b)))),
      );
      b.people -= k;
      c.people -= k;
      a.drift += k;
      a.gone += k;
      if (!b.people) {
        R.alter(w, b.id, { empty: 0.1 }, 'the family left to look for work');
        b.vacated = t;
      }
    }
    let room = sum(c.list.map(b => ((b.state.ruin || 0) > 1 ? 0 : Math.max(0, b.homes * 6 - b.people)))),
      near = a.open;
    for (const q in w.places) if (q !== p && D[p][q].km <= KM) near += E.at[q].open * 0.25;
    near = Math.max(0, near - Math.max(0, a.idle));
    // Who looks for work asks what is left of a month's pay there, what the rates are, and how one gets there
    const look = (near / WANT) * 0.3 * clamp(1 - 2 * gap, 0.5, 2) * clamp(1 - 0.5 * steep + 0.35 * road, 0.2, 1.8);
    let come = Math.min(room, look);
    a.turned = Math.max(0, Math.round(look - room));
    if (come > 0) a.drift += come;
    guard = 0;
    while (a.drift >= 4 && guard++ < 400) {
      const free = c.list.filter(b => !b.people && (b.state.ruin || 0) < 2),
        b = free.length
          ? pick(free, p, 'come', guard)
          : pick(
              c.list.filter(b => b.people < b.homes * 6),
              p,
              'lodge',
              guard,
            );
      if (!b) {
        a.drift = 0;
        break;
      }
      const k = Math.min(Math.round(a.drift), b.people ? Math.max(1, b.homes * 6 - b.people) : 5 * b.homes, 5);
      const was = b.people;
      b.people += k;
      c.people += k;
      a.drift -= k;
      a.came += k;
      if (!was) {
        R.alter(w, b.id, { empty: 0, vac: false }, 'a family moved in');
        delete b.vacated;
      }
    }
    if (!E.still) crowd(w, C, D, p, pick);
    // empty homes go to ruin and then come down
    for (const b of [...c.list, ...c.fronts.filter(b => !b.homes)])
      if (!b.people && b.vacated != null) {
        const y = (t - b.vacated) / 12;
        if (Math.abs(y - b.state.empty) >= 0.5)
          R.alter(
            w,
            b.id,
            { empty: Math.round(y * 2) / 2, vac: y >= 1, ruin: y >= 6 ? 2 : y >= 3 ? 1 : b.state.ruin || 0 },
            'standing empty',
          );
        if (
          y > 7 &&
          !E.still &&
          season(w) === 4 &&
          b.owner !== 'administration' &&
          unit(w, t, b.id, 'down') < 0.5 &&
          pay(w, b.owner, 'home:' + p, 8, 'pulling down') > 7
        ) {
          R.clear(w, b.id, 'nobody had lived there for years');
          tell(
            w,
            'down ' + p,
            n =>
              `${n > 1 ? count(n) + ' houses' : 'A house'} in ${w.places[p].name} ${n > 1 ? 'have' : 'has'} been pulled down. ${n > 1 ? 'They' : 'It'} had stood empty for seven years`,
            { place: p, plot: b.plot, building: b.id },
          );
        }
      }
    // shop fronts: as many lit as there are hands to stand behind the counters
    a.front ??= Math.max(1, a.shops.hands / Math.max(1, c.fronts.length));
    const open = c.fronts.filter(lit),
      dark = c.fronts.filter(b => !lit(b) && (b.state.ruin || 0) < 2),
      should = a.shops.hands / a.front,
      kind = b => (b.use === 'inn' ? 'An inn' : 'A shop'),
      where = b => ({ place: p, building: b.id, plot: b.plot });
    if (open.length > should + 1 && open.length > 1) {
      const b = pick(open, p, 'shut');
      shutShop(w, b, 'too little custom');
      (a.shutNow ||= []).push(b.id);
    } else if (should > open.length + 0.5 && dark.length) {
      const some = dark.filter(b => !b.homes || b.people),
        b = some.length ? pick(some, p, 'open') : pick(dark, p, 'open'),
        from =
          b.homes && !b.people
            ? pick(
                c.list.filter(x => x.use === 'home' && x.people > 0),
                p,
                'keeper',
              )
            : null;
      if (from) {
        const k = Math.min(5, from.people);
        from.people -= k;
        b.people += k;
        if (!from.people) {
          R.alter(w, from.id, { empty: 0.1 }, 'the family has taken a shop');
          from.vacated = t;
        }
      }
      if (!b.homes || b.people) {
        R.alter(w, b.id, { shut: false, empty: 0, vac: false }, NEW_KEEPER);
        delete b.vacated;
        (a.openNow ||= []).push(b.id);
      }
    }
    if (t % 6 === 5)
      for (const [k, say] of [
        ['shutNow', 'closed for want of custom'],
        ['openNow', 'opened'],
      ]) {
        const L = (a[k] || []).filter(id => lit(w.buildings[id]) === (k === 'openNow'));
        if (L.length) {
          const b = w.buildings[L[0]];
          news(
            w,
            L.length > 1
              ? `${count(L.length)} shops in ${w.places[p].name} have ${say} since ${MONTHS[season(w, t - 5)]}`
              : `${kind(b)} in ${w.places[p].name} has ${say}`,
            { ...where(b), buildings: L },
          );
        }
        a[k] = [];
      }
    a.shopShort = should - open.length - dark.length > 0.8 ? (a.shopShort || 0) + 1 : 0;
    if (a.work < 0.75 && !a.told) {
      a.told = t;
      news(
        w,
        `One in ${Math.max(2, Math.round(1 / (1 - a.work)))} people who want work in ${w.places[p].name} has none`,
        { place: p },
      );
    } else if (a.work > 0.88) a.told = 0;
  }
}

// What a building takes. A longer row takes more of everything.
// Left out: what its card reckons with
export const sizeOf = (kit, homes) => {
  const h = costOf(kit),
    usual = h.homes ?? homesIn(kit, GAME.kits[kit].size[0]),
    k = usual ? (homes ?? usual) / usual : 1;
  return { homes: homes ?? usual, work: h.work * k, brick: h.brick * k, other: h.other * k };
};
export const localPoly = (w, p) => p.poly.map(([x, y]) => [x - w.places[p.place].at[0], y - w.places[p.place].at[1]]);
// The plots nobody has built on, in the record's order. The log has a line whenever that changes
const bareOf = new WeakMap();
export function bare(w) {
  let m = bareOf.get(w);
  if (!m || m.n !== w.log.length || m.next !== w.next)
    bareOf.set(
      w,
      (m = { n: w.log.length, next: w.next, list: Object.values(w.plots).filter(p => p.gone == null && !p.building) }),
    );
  return m.list;
}
// Brings an older save up to today (older.mjs; format is the number it came with), and measures every free plot for
// every kind of house, which takes a tenth of a second or two. start() does it, and a page that opens a saved game
// should
// call it while it is still opening. Otherwise it falls in the first month
const readied = new WeakSet();
export function ready(w, format) {
  readied.add(w);
  upTo(w, format);
  // Goods of a mod that is new to this game
  for (const g of allGoods()) w.econ.world[g] ??= listed(w, g);
  w.econ.ratesThere ??= w.econ.history[0]?.rates ?? w.econ.rates;
  for (const p of bare(w)) for (const k of [...toLet(), 'shop']) homesOn(w, p, k);
  opened(w);
}
const measured = new WeakMap(); // only a memory: never saved, and forgetting it changes nothing
export function homesOn(w, p, kit) {
  let m = measured.get(p);
  if (!m) measured.set(p, (m = {}));
  if (m[kit] == null) {
    const poly = localPoly(w, p);
    const each = GAME.kits[kit].homes;
    if (!each || !holds(kit, poly, p.street)) m[kit] = 0;
    else m[kit] = typeof each === 'number' ? each : homesIn(kit, fits(kit, poly, p.street).W);
  }
  return m[kit];
} // how many homes this kit would hold on this plot; 0 if it doesn't fit
export const back = (w, p, kit, homes, land) => {
  const E = w.econ,
    l = E.rent[p] * (homes + (kit === 'shop' ? shopLet(w, p) / E.rent[p] : 0));
  return ((l * 12 * 0.87) / (houseCost(w, p, kit, homes) + (land ?? E.rent[p] * GROUND))) * 100;
}; // rent less repairs, in the hundred, on what it costs
export function houseCost(w, place, kit, homes) {
  const h = sizeOf(kit, homes),
    E = w.econ;
  return h.work * E.wage * 1.05 + h.brick * E.prices[place].brick + h.other;
}
// a fifth of what a home there lets for is for the ground, over twenty years. trade/books.mjs reckons it the same way
export const plotArea = p => {
    let a = 0;
    p.poly.forEach(([x, y], i) => {
      const [u, v] = p.poly[(i + 1) % p.poly.length];
      a += x * v - u * y;
    });
    return Math.abs(a / 2);
  },
  GROUND = 12 * 0.2 * 20,
  plotPrice = (w, p) => Math.round(w.econ.rent[p.place] * GROUND * clamp(plotArea(p) / 312, 0.4, 6) * 10) / 10;
export function site(w, s) {
  const S = {
    id: 's' + w.econ.nextSite++,
    seed: (w.next * 7919 + w.econ.nextSite * 104729) % 99991,
    paid: 0,
    since: w.t,
    brick: 0,
    other: 0,
    pace: 8,
    ...s,
  };
  // What it will look like is settled when it is begun: it rises as the house that will stand there
  if (S.kind === 'building') {
    S.made = looksWhenBegun(w, S);
    S.style = undefined; // it was only asked for
  }
  S.workAll = S.work;
  S.otherAll = S.other;
  w.econ.sites.push(S);
  return S;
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
    const pull = clamp(
        0.1 * (0.04 - empty) + 0.02 * Math.max(0, full - 5.2) + 0.0015 * reached(w, p),
        -0.005,
        0.008,
      ),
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

// One engine drives ten machines as well as two, and one clerk writes the letters of both. A large works costs less for
// each tonne that it makes, and takes fewer hands to it; a shed for six costs more and takes more. So whoever can fill
// a large one does better than several small ones, and whoever can't has all of it standing there.
//   scale(w, way, size) -> { plant, work }    against a works of middling size, 1 each
const MIDDLING = 7000; // pounds
export const scale = (w, way, size) => {
  const x = Math.max(200, recipe(w, way).plant * size) / MIDDLING;
  return { plant: clamp(pow(x, -0.1), 0.8, 1.25), work: clamp(pow(x, -0.06), 0.88, 1.14) };
};
// How well a trade is understood here. Hands who have never made a boot spoil leather and take their time over it. After
// some years they know their trade, their children grow up in it, and buyers Outside know the name of the place. It
// belongs to the region and not to a works: whoever sets up beside the first one finds the hands there. The more people
// live by it, against what one works of that kind usually employs, the further it goes, and when the last of them has
// shut it is lost again as slowly.
//   econ.known[way]   0 to 1. .5 is what it was for the trades that were here in 1904, and what the prices reckon with
//   knack(w, way)     what comes out for each pound that goes in
const TAKES = 110; // months until two thirds of the way is gone
export const knack = (w, way, least = 0) => {
  const k = w.econ.known ? Math.max(least, w.econ.known[way] ?? 0) : 0.5;
  return k < 0.5 ? 0.965 + 0.07 * k : 1 + 0.14 * (k - 0.5);
};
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
// What a works of this kind would clear in a year at today's prices here, for each pound put into it. size: tonnes a
// month. more: how many of them are new to the market, which is what moves the price of what it makes and of what it
// takes. All, unless it is at work already; whoever doesn't think of that says 0
export function promise(w, D, way, place, was, size = 0, more = size) {
  const E = w.econ,
    r = recipe(w, way),
    big = size ? scale(w, way, size) : { plant: 1, work: 1 },
    // One that is there already has the hands it has
    work = was ?? suited(w, way, place).work * big.work,
    { use, other } = suited(w, way, place, work),
    P = E.prices[place],
    kind = travels(r.out),
    moves = (g, n) => (more ? deals(w, g, n * more) / deals(w, g) : 1),
    off = moves(r.out, 1),
    // In a few years they will have learnt some of it
    good = r.kind === 'works' ? knack(w, way, 0.3) : 1,
    out = kind === 'local' ? 0 : E.world[r.out] * off - HAND[kind] - D[place][E.gate].c,
    others = sum(
      Object.values(w.firms)
        .filter(f => f.open && recipe(w, f.way).out === r.out)
        .map(f => f.out),
    ),
    room = Math.max(0, (E.need[r.out] || 0) * 0.9 - others),
    here = size ? clamp(room / size) : room > 5 ? 0.5 : 0;
  const cost =
      (other + sum(Object.entries(use).map(([g, q]) => q * P[g] * moves(g, -q))) + work * E.wage) / good -
      sum(Object.entries(r.also).map(([g, q]) => q * E.world[g] * moves(g, q) * 0.9)),
    near = Math.max(out, out + 0.5 * (P[r.out] * off - out));
  // what is bought here fetches more, and the rest has to go Outside. Then its upkeep, and the rates on it
  return (
    (12 * good * (here * (near - cost) + (1 - here) * Math.max(0, out - cost))) / (r.plant * big.plant) -
    0.071 -
    RV * E.rates
  );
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
// what the machines would fetch from somebody who had to come and take them away
export const shutPrice = f => Math.round(f.plant * 0.15 * (f.rust ?? 1));
export function begin(w, f, who, money) {
  const x = f.owner === who ? 0 : shutPrice(f);
  if (w.parties[who].cash < money + x) draw(w, who, money + x - w.parties[who].cash);
  pay(w, who, f.owner, x, 'a works');
  pay(w, who, 'firm:' + f.id, money, 'money to start');
  Object.assign(f, {
    open: true,
    plan: 0.5,
    pay: 1,
    got: 0,
    lean: 0,
    idle: 0,
    local: who !== 'outside',
    owner: who,
    since: w.t,
    look: 0,
    books: [],
    cutting: 0,
  });
  for (const k of ['cutPay', 'borrowed', 'laidOff', 'ownMoney']) delete f[k];
  for (const k of [
    'partners',
    'hours',
    'shift',
    'fair',
    'seeking',
    'refused',
    'pinch',
    'dump',
    'larder',
    'rust',
    'hope',
    'tried',
    'draw',
  ])
    delete f[k];
  const b = w.buildings[f.building];
  if (b) {
    R.sell(w, b.plot, who, 'the works changed hands');
    R.alter(w, b.id, { empty: 0, vac: false, ruin: 0 }, `${f.name} has reopened`);
    delete b.vacated;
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
