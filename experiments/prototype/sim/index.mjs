// The rules. start(world) opens the books; month(world, { due }) runs one month: who works, who pays whom, what is
// made, sold and hauled, who comes, who goes, what is built and what shuts. The month is in month.mjs, and each of its
// steps in steps/. Here is what several of them ask: what a thing costs, where a works would do well, who lives where.
// Browser-safe and repeatable: the same seed and the same acts give the same region. People, homes, shops, owners and
// works are read from the record every month and never counted twice.
// Money moves only through pay() in money.mjs. Nothing here looks at how the player is doing.
import * as R from '../record.mjs';
import { fits, holds, homesIn } from '../core/room.mjs';
import { begun as looksWhenBegun, remember, row } from '../core/looks.mjs';
import { muster } from './builders.mjs';
import { muster as gangsOf } from './gangs.mjs';
import { FORMAT } from '../core/save.mjs';
import { month } from './month.mjs';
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
  nameOf,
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
import { acre, allGoods, basket, bought, isLand, listed, PAY, recipe, travels } from './goods.mjs';
import { G as GAME, begins } from '../core/game.mjs';
import { lately } from './beginning.mjs';
import { opened } from './departments/index.mjs';
import { exp, log, pow } from '../core/sums.mjs';
export { month };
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
// what the streets of a town add to a tonne that is carted in, out or through it, when they are in a worse state than
// on
// the first day: so many pounds for each time a load is heavier to pull than it was then (gangs.mjs, rut)
export const STREET = 0.06;
// what the railway asks a tonne, and the part of it that pays the people who load and unload at the station here
export const HAND = { heavy: 0.35, light: 0.35, local: 0 },
  LOAD = 0.15;
const RENT = 0.2; // land worked by somebody who doesn't own it lets for a fifth of what it grows
// the part of a rent that goes on repairs: two thirds of it to the people who do them, the rest on brick, slate and
// timber
export const MEND = 0.13;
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
// What a building costs to put up: { work, brick, other }, if people build it by itself. A works' follows from its
// trade
export const costOf = kit => GAME.kits[kit]?.cost;
export const buildable = () => Object.keys(GAME.kits).filter(costOf);
// Houses that somebody builds for others to live in. Which of them, the money says: a villa never pays as a cottage
// does
export const toLet = () => buildable().filter(k => GAME.kits[k].for === 'home' && GAME.kits[k].homes);
export const MONTHS = [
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
// homes with somebody in them: a family is about five, so a terrace of eight with 38 people is full
export const letIn = b => (b.people ? Math.min(b.homes, Math.ceil(b.people / 4.5)) : 0);
// Is anybody trading there? A shop with rooms over it can be shut while the family still lives above: state.shut.
// state.empty is for a building with nobody in it at all.
export const lit = b => !b.state.shut && !(b.state.empty > 0) && (!b.homes || b.people > 0);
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
// 1.1 for a road in fair order, 1.4 when it is rutted, 3 when it is mud
export const rough = l => {
  const w = l.wear || 0;
  return l.mode === 'rail' ? 1 + 0.1 * w : 1 + 0.4 * w + 4.4 * Math.max(0, w - 0.4) ** 2;
};
export function ways(w) {
  const ids = Object.keys(w.places),
    D = {},
    wet = [10, 11, 0, 1].includes(season(w));
  for (const a of ids) {
    D[a] = {};
    for (const b of ids) D[a][b] = { c: a === b ? 0 : 1e9, km: a === b ? 0 : 1e9, via: [] };
  }
  const ruts = p => w.econ?.at?.[p]?.ruts ?? 0;
  for (const l of Object.values(w.roads)) {
    if (l.shut || !D[l.a] || !D[l.b]) continue;
    const [f, k] = FREIGHT[l.mode] || FREIGHT.road,
      c =
        (f + k * l.km) * rough(l) * (wet && (l.mode === 'marsh' || l.mode === 'track') ? 1.45 : 1) +
        STREET * (ruts(l.a) + ruts(l.b));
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
export const localOwner = f => f.local && f.owner !== 'administration';

// Works that are here on the first day are older than those the trades tell of: by who has them, or else by another of
// the same trade
const old = f => {
  const { owners = {} } = begins();
  return (owners[f.id]?.works ?? Object.values(owners).find(o => o.works?.trade === f.way && o.works.work)?.works)
    ?.work;
};
// S: what a scenario says has happened of late (beginning.mjs)
export function start(w, S = {}) {
  const ids = Object.keys(w.places),
    u = (...k) => unit(w, 'start', ...k),
    station = R.buildingsIn(w).find(b => b.kit === 'station');
  if (!w.parties.outside) R.addParty(w, { id: 'outside', name: 'Outside', kind: 'outside' });
  if (!w.parties.landlords) R.addParty(w, { id: 'landlords', name: 'Private landlords', kind: 'person', cash: 20000 });
  const E = (w.econ = {
    wage: begins().wage,
    bank: begins().bank,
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
    bankTold: begins().bank,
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
        old(f),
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
  const still = move => {
    month(w, { still: true, move });
    const C = census(w);
    for (const p in w.parties) if (p !== 'outside') w.parties[p].cash = p === 'administration' ? 1e5 : keep[p];
    for (const f of Object.values(w.firms)) f.cash = f.open ? 1e5 : 0;
    for (const p of ids) {
      E.at[p].carters.cash = Math.max(20, E.at[p].carters.cash);
      E.at[p].cash = Math.max(E.at[p].cash, C[p].people);
    }
  };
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
    still(i > 8 && i < YEARS - 6);
  }
  const past = lately(w, S, () => still(true));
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
      const since = past.from + past.months - b.vacated,
        m = since <= past.months ? since : Math.floor(30 * u(b.id, 'left'));
      b.vacated = -m;
      Object.assign(b.state, { empty: Math.max(0.1, Math.round(m / 6) / 2), ruin: 0, vac: m >= 12 });
    } // they went over the last two or three years, or since what the scenario tells of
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
    if (!f.open) {
      Object.assign(f, { cash: 0, books: [], stock: {} });
      continue;
    }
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
  gangsOf(w);
  remember(w); // whoever was put there before the first day
  ready(w, FORMAT);
  return w;
}
export const blank = () => ({ sales: 0, sold: 0, goods: 0, wages: 0, upkeep: 0, rates: 0, interest: 0, hands: 0 });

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
// Whoever keeps a shop or an inn pays rent for it, and rates on the rent. It costs more to build than a cottage and
// lets for as much more.
export const shopLet = (w, p) => (w.econ.rent[p] * houseCost(w, p, 'shop')) / houseCost(w, p, 'cottage');
// a hectare a year
export const landRent = (w, way = 'grain') => acre(w, way).tonnes * w.econ.world[recipe(w, way).out] * RENT;
// How much to make: more while each tonne pays and the yard isn't full, less when it can't be sold or doesn't pay. A
// family holds on longer than a company Outside
// How busy a works looks: building.state.work, in quarters, 0 when it is open and nobody is there. It holds until the
// hands are well past a boundary, because each change rebuilds the model on screen.
// A farm's hands hardly move so it is left out, which means fully at work. The market has state.filled, from
// market.mjs.
const HOLD = 0.17; // an eighth would be the boundary itself
export function busy(w) {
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

// How far the rates here are above those of the towns by the railway, which are what they were here in 1904: 0, or .1
// for
// two shillings in the pound more. Everybody who could live or work somewhere else looks at that, and looks at it
// harder
// than at a shilling on the rent, because it is in the paper every March.
//   people       fewer come, and some go who have work (moving)
//   companies    their machines can stand anywhere. A part of them goes each year (dearer), and who is asked to come
//                wants so much more for it (departments/planning-firms.mjs)
//   owners here  put less into what they have (owners.mjs)
export const above = w => w.econ.rates - w.econ.ratesThere;
// How well a place can be got at, against the day when the game began: 0 as it was then, 1 when all its roads have been
// laid with hard stone that were gravel, and less than nothing when they have gone to mud. Carters have it in their
// bills (ways). Besides, people like to live where they can get to and from (moving), and pay for it (landlords). The
// country comes to shop where the road is good (shopping), from beyond the region too. And whoever looks for a place
// for
// a works asks for the road first
export const ROAD = { metalled: 1, road: 0, track: -0.5, marsh: -0.9 };
const stands = (w, p) => {
  const L = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === p || l.b === p));
  return L.length
    ? sum(L.map(l => (l.shut ? -1.5 : (ROAD[l.mode] ?? 0) - 1.4 * Math.max(0, (l.wear || 0) - 0.4)))) / L.length
    : 0;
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
export const money = x => {
  const p = Math.round(x * 240),
    s = Math.floor((p % 240) / 12);
  return `£${Math.floor(p / 240)}${s ? ` ${s}s` : ''}`;
};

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
export const readied = new WeakSet();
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

// One engine drives ten machines as well as two, and one clerk writes the letters of both. A large works costs less for
// each tonne that it makes, and takes fewer hands to it; a shed for six costs more and takes more. So whoever can fill
// a large one does better than several small ones, and whoever can't has all of it standing there.
//   scale(w, way, size) -> { plant, work }    against a works of middling size, 1 each
const MIDDLING = 7000; // pounds
export const scale = (w, way, size) => {
  const x = Math.max(200, recipe(w, way).plant * size) / MIDDLING;
  return { plant: clamp(pow(x, -0.1), 0.8, 1.25), work: clamp(pow(x, -0.06), 0.88, 1.14) };
}; // months until two thirds of the way is gone
export const knack = (w, way, least = 0) => {
  const k = w.econ.known ? Math.max(least, w.econ.known[way] ?? 0) : 0.5;
  return k < 0.5 ? 0.965 + 0.07 * k : 1 + 0.14 * (k - 0.5);
};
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
