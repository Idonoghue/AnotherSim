// Simple scripted players, ten years each. Does what they do matter, can an employer be saved or lost, and is anything
// a free win?
//   node experiments/prototype/sim/players.mjs [seeds, as 2,4,6] [real|fake|fit] [player, or all] [months]   (every
//   seed plays on seed 1's streets, with its own luck)
import { start, month, census, WANT } from './index.mjs';
import * as A from './acts.mjs';
import * as R from '../record.mjs';
import { region } from './probes/regions.mjs';
import { sum } from './money.mjs';
import { isLand, recipe } from './goods.mjs';
const [seeds, kind, only, months] = [
    (process.argv[2] || '2,4,6').split(',').map(Number),
    process.argv[3] || 'real',
    process.argv[4] || 'all',
    +(process.argv[5] || 120),
  ],
  US = 'administration';
const cash = w => w.parties[US].cash,
  free = (w, kit, place) =>
    Object.values(w.plots).filter(
      p =>
        p.gone == null &&
        !p.building &&
        p.owner === US &&
        (!place || p.place === place) &&
        A.quote(w, 'build', { plot: p.id, kit }).ok,
    ),
  most = w => {
    let x = 0;
    for (const a of [500, 1000, 2000, 4000, 8000]) if (A.quote(w, 'borrow', { amount: a, months: 360 }).ok) x = a;
    return x;
  },
  inTrouble = w =>
    Object.values(w.firms).filter(
      f =>
        f.open &&
        f.owner !== US &&
        f.books.length > 2 &&
        f.books.slice(-3).every(b => b.profit < 0) &&
        f.cash < f.books.at(-1).cost * 1.5,
    );
const homesWhereFull = (w, keep) => {
  for (const p of Object.keys(w.places)) {
    const h = w.econ.history.at(-1)?.places[p];
    if (!h || h.empty > 0.03 * h.homes || cash(w) < keep) continue;
    const q = free(w, 'terrace', p)[0],
      c = q || free(w, 'cottage', p)[0];
    if (c && w.econ.sites.filter(s => s.payer === US).length < 3)
      A.build(w, { plot: c.id, kit: q ? 'terrace' : 'cottage' });
  }
};
const WAYSTRIED = ['printworks', 'cycle works', 'brewery'];
export const PLAYERS = {
  'does nothing': () => {},
  'builds homes where full': w => homesWhereFull(w, 1500),
  'borrows to build homes': w => {
    if (cash(w) < 1500 && most(w)) A.borrow(w, { amount: most(w), months: 360 });
    homesWhereFull(w, 700);
  },
  'lends to works in trouble': w => {
    for (const f of inTrouble(w)) {
      const n = f.books.at(-1).cost * 3;
      if (cash(w) < n * 1.2 && most(w)) A.borrow(w, { amount: most(w), months: 240 });
      A.lend(w, { firm: f.id, amount: Math.min(n, cash(w) * 0.8), rate: 2, months: 72 });
    }
  },
  'gives to works in trouble': w => {
    for (const f of inTrouble(w)) {
      const n = f.books.at(-1).cost;
      if (cash(w) > n * 1.2) A.give(w, { firm: f.id, amount: n });
    }
  },
  'covers losses at works': w => {
    for (const f of Object.values(w.firms)) {
      if (!f.open || isLand(f.way) || f.owner === US) continue;
      const L = f.books.slice(-4);
      if (L.length > 3 && L.every(b => b.profit < 0) && !f.keep) f.keep = Math.round(f.hands + (f.office || 0));
      if (f.keep) {
        const b = f.books.at(-1);
        if (b.profit < 0) {
          if (cash(w) < 1500 && most(w)) A.borrow(w, { amount: most(w), months: 240 });
          if (cash(w) > -b.profit + 600) A.give(w, { firm: f.id, amount: -b.profit });
          else delete f.keep;
        } else if (L.every(b => b.profit > 0)) delete f.keep;
      }
    }
  },
  'stands by the mill': w => {
    const f = w.firms.pallister;
    if (!f.open) {
      f.keep = undefined;
      delete f.keep;
      return;
    }
    const L = f.books.slice(-8),
      b = L.at(-1);
    if (!b) return;
    if (!f.keep && L.length > 7 && L.every(b => b.profit < 0)) f.keep = Math.round(b.hands * 0.6);
    if (!f.keep) return;
    if (L.slice(-4).every(b => b.profit > 0)) {
      delete f.keep;
      return;
    }
    if (b.profit < 0) {
      if (cash(w) < 1500 && most(w)) A.borrow(w, { amount: most(w), months: 360 });
      w.stood = (w.stood || 0) + (A.give(w, { firm: f.id, amount: -b.profit }).cost || 0);
    }
  },
  'reopens the mill': w => {
    const f = w.firms.pallister;
    if (f.open || f.closed == null || f.closed > w.t - 2) return;
    if (!A.quote(w, 'reopen', { firm: f.id }).ok && most(w)) A.borrow(w, { amount: most(w), months: 360 });
    A.reopen(w, { firm: f.id });
  },
  'reopens what shuts': w => {
    for (const f of Object.values(w.firms))
      if (!f.open && f.closed != null && f.closed < w.t - 1 && f.building) {
        const q = A.quote(w, 'reopen', { firm: f.id });
        if (!q.ok && most(w)) A.borrow(w, { amount: most(w), months: 240 });
        A.reopen(w, { firm: f.id });
      }
  },
  'spends everything': (w, t) => {
    if (t % 6 === 0) A.relief(w, { place: ['marrable', 'stennet', 'gant'][(t / 6) % 3], hands: 60, months: 6 });
    if (cash(w) > 3000) for (const l of Object.values(w.roads)) A.road(w, { road: l.id });
    if (most(w)) A.borrow(w, { amount: most(w), months: 240 });
    homesWhereFull(w, 300);
  },
  'doubles the rates': (w, t) => {
    if (t === 0) A.rates(w, { rate: w.econ.rates * 2 });
  },
  'halves the rates': (w, t) => {
    if (t === 0) A.rates(w, { rate: w.econ.rates / 2 });
  },
  'greedy: rates doubled, roads let go': (w, t) => {
    if (t === 0) {
      A.rates(w, { rate: w.econ.rates * 2 });
      A.spend(w, { roads: 0 });
    }
  },
  'greedy, then buys and builds with it': (w, t) => {
    if (t === 0) {
      A.rates(w, { rate: w.econ.rates * 2 });
      A.spend(w, { roads: 0 });
    }
    if (t > 24) {
      for (const id in w.fields) if (w.fields[id].owner !== US && cash(w) > 6000) A.buyLand(w, { field: id });
      homesWhereFull(w, 3000);
    }
  },
  'buys farmland': w => {
    for (const id in w.fields) if (w.fields[id].owner !== US && cash(w) > 2500) A.buyLand(w, { field: id });
  },
  'lets roads go': (w, t) => {
    if (t === 0) A.spend(w, { roads: 0 });
  },
  'metals the station road': (w, t) => {
    if (t === 0) A.road(w, { road: 'marrable-gant' });
  },
  ...Object.fromEntries(
    WAYSTRIED.map(way => [
      'starts a ' + way,
      (w, t) => {
        if (t !== 6) return;
        const q =
          Object.values(w.plots).find(
            p =>
              p.gone == null &&
              !p.building &&
              p.owner === US &&
              p.place === 'marrable' &&
              A.quote(w, 'build', { plot: p.id, way, size: sizeFor(w, way) }).ok,
          ) ||
          Object.values(w.plots).find(
            p =>
              p.gone == null &&
              !p.building &&
              p.owner === US &&
              A.quote(w, 'build', { plot: p.id, way, size: sizeFor(w, way) }).ok,
          );
        w.tried = q
          ? A.build(w, { plot: q.id, way, size: sizeFor(w, way), name: 'Ours' }).ok
            ? 'built'
            : 'refused'
          : 'no plot or money';
      },
    ]),
  ),
};
function sizeFor(w, way) {
  const r = recipe(w, way),
    folk = sum(Object.values(census(w)).map(c => c.people));
  return Math.max(0.5, Math.min(r.usual / r.work, 8000 / (r.plant + 12)));
}
const value = w =>
  sum(
    Object.values(w.plots)
      .filter(p => p.owner === US && p.gone == null && w.buildings[p.building]?.homes)
      .map(p => A.worth(w, p)),
  ) +
  sum(
    Object.values(w.fields)
      .filter(f => f.owner === US && f.gone == null)
      .map(f => A.fieldPrice(w, f)),
  ) +
  sum(
    Object.values(w.firms)
      .filter(f => f.owner === US && f.open)
      .map(f => f.cash + 0.3 * f.plant),
  ) +
  sum(w.econ.loans.filter(l => l.from === US).map(l => l.left));
export function play(w, act, n) {
  let broke = 0;
  for (let t = 0; t < n; t++) {
    act(w, t);
    month(w);
    if (w.econ.broke) broke++;
  }
  const h = w.econ.history.at(-1),
    debt = w.econ.loans.filter(l => l.to === US).reduce((s, l) => s + l.left, 0);
  return {
    people: h.people,
    jobs: h.jobs,
    work: Math.round((100 * h.jobs) / h.want),
    cash: Math.round(cash(w)),
    debt: Math.round(debt),
    owns: Math.round(value(w)),
    worth: Math.round(cash(w) - debt + value(w)),
    broke,
    shut: Object.values(w.firms)
      .filter(f => !f.open && f.closed != null)
      .map(f => f.name)
      .join(' '),
    wage: h.wage,
    mill: h.firms.pallister,
    homes: h.homes,
    empty: Object.values(h.places).reduce((a, p) => a + p.empty, 0),
    marks: w.econ.marks.length,
    ...(w.stood ? { gave: Math.round(w.stood) } : {}),
    ...(w.tried
      ? {
          ours:
            w.tried +
            (Object.values(w.firms).find(f => f.name === 'Ours')
              ? (f =>
                  ` ${f.open ? 'open' : f.closed != null ? 'SHUT at ' + f.closed : 'never opened'} ${Math.round(f.hands)} hands, last year ${Math.round(sum(f.books.slice(-12).map(b => b.profit)))}`)(
                  Object.values(w.firms).find(f => f.name === 'Ours'),
                )
              : ''),
        }
      : {}),
  };
}
if (process.argv[1] === import.meta.filename)
  for (const s of seeds) {
    console.log(`\nseed ${s}`);
    const T = {};
    for (const [k, f] of Object.entries(PLAYERS))
      if (only === 'all' || k.includes(only) || k === 'does nothing')
        T[k] = play(start(Object.assign(region(1, kind), { seed: s })), f, months);
    console.table(T);
  }
