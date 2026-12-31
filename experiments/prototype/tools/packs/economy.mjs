// Ten years of the real economy with a mod and without it, for tools/mod.mjs. The mod's entries are poured into the
// lists of today (pour.mjs). Three games, alike but for the dice, so that what the mod does can be told from luck.
import * as R from '../../record.mjs';
import * as S from '../../sim/index.mjs';
import { allMoney, pay } from '../../sim/money.mjs';
import { due } from '../../trade/offers.mjs';
import { load as region } from '../../world/make.mjs';
import { events } from '../../core/events.mjs';
import { door } from './door.mjs';
import { pour } from './pour.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
export const raw = await region(1);
const mean = L => L.reduce((a, b) => a + b, 0) / L.length;

// What may happen to a game besides: things that never come about by themselves in ten quiet years
export const FATES = {
  ordinary: () => {},
  'we cannot pay anybody': w => {
    pay(w, 'administration', 'outside', w.parties.administration.cash, 'taken away for a trial');
    w.econ.rates = 0;
  },
  'a long slump': w => Object.assign(w.econ.slump, { left: 9, deep: 0.28 }),
};

// Tables a step wrote to, by name
const tables = w => {
  const o = {};
  for (const k in w) if (k !== 'econ') o[k] = JSON.stringify(w[k]);
  for (const k in w.econ) o['econ.' + k] = JSON.stringify(w.econ[k]);
  return o;
};
const nowhere = (x, at = '', deep = 0) => {
  if (typeof x === 'number') return Number.isFinite(x) ? '' : `${at} is ${x}`;
  if (x && typeof x === 'object' && deep < 6)
    for (const k in x) {
      const s = nowhere(x[k], at ? `${at}.${k}` : k, deep + 1);
      if (s) return s;
    }
  return '';
};

export function play(G, mods, { dice = 1, months = 120, fate = 'ordinary', watch } = {}) {
  const w = copy(raw);
  w.seed = dice; // the region stays, only chance is another
  const undo = mods.length ? pour(G, mods) : () => {};
  const mine = id => mods.includes(id.split(':')[0]) && id.includes(':');
  const settled = {};
  const told = [];
  const wrong = new Set();
  const T = [];
  let spent = 0;
  try {
    for (const id in G.owners) if (mine(id)) settled[id] = pour.settle(G, w, id);
    S.start(w);
    const g = door(w, G);
    const steps = Object.entries(G.steps).filter(([id, s]) => mine(id) && s.instead !== 'hire');
    const hire = Object.entries(G.steps).find(([id, s]) => mine(id) && s.instead === 'hire')?.[1];
    if (hire)
      globalThis.HIRE = (w, ways, C, offers) => {
        hire.run(w, { places: C, ways, offers }, g);
        for (const o of offers) o.done?.(o.got, o.dry);
      };
    const heard = Object.fromEntries(Object.entries(G.events).filter(([id]) => mine(id)));
    for (let i = 0; i < months; i++) {
      FATES[fate](w);
      const a = performance.now();
      if (mods.length) pour.crops(G, w, mods);
      S.month(w, {
        due: w => {
          due(w);
          for (const [id, s] of steps) {
            const was = i % 12 === 7 && tables(w);
            const b = performance.now();
            s.run(w, /** @type {any} */ ({}), g);
            spent += performance.now() - b;
            const is = was && tables(w);
            for (const k in is)
              if (was[k] !== is[k] && !s.writes.includes(k))
                wrong.add(`${id} writes to ${k}, which is not in its writes`);
          }
          const b = performance.now();
          const happened = events(w, g, { ...G, events: heard });
          spent += performance.now() - b;
          for (const e of happened) {
            const text = g.say({ say: e.tells, ...e.facts });
            told.push({ ...e, t: w.t, text, fate });
          }
        },
      });
      T.push(performance.now() - a);
      if (watch) watch(w, g, i);
    }
    const no = nowhere(w);
    if (no) wrong.add(`a number is lost: ${no}`);
    if (Math.abs(allMoney(w)) > 0.01)
      wrong.add(`£${allMoney(w).toFixed(2)} has come from nowhere. Money moves only through game.pay`);
    if (R.check(w).length) wrong.add(`the record disagrees with itself: ${R.check(w)[0]}`);
    T.sort((a, b) => a - b);
    return { w, g, settled, told, wrong: [...wrong], ms: mean(T), worst: T.at(-1), spent: spent / months };
  } finally {
    globalThis.HIRE = undefined;
    undo();
  }
}

// The figures of the last year of a game
export function figures(w) {
  const E = w.econ,
    H = E.history.slice(-12),
    firms = Object.values(w.firms),
    year = f => f.books.slice(-12).reduce((s, b) => s + b.out, 0),
    made = {};
  for (const f of firms) made[f.way] = (made[f.way] || 0) + year(f);
  return {
    people: mean(H.map(h => h.people)),
    'in work': mean(H.map(h => h.jobs)),
    'out of work, in the hundred': 100 * mean(H.map(h => Math.max(0, 1 - h.jobs / h.want))),
    'homes empty': mean(H.map(h => Object.values(h.places).reduce((s, p) => s + p.empty, 0))),
    'wage, £ a month': mean(H.map(h => h.wage)),
    'spent in shops, £ a month': mean(H.map(h => Object.values(h.places).reduce((s, p) => s + p.takings, 0))),
    'our cash, £': mean(H.map(h => h.cash)),
    'works open': firms.filter(f => f.open).length,
    prices: Object.fromEntries(
      Object.keys(E.world).map(g => [g, mean(Object.keys(w.places).map(p => E.prices[p][g]))]),
    ),
    made,
    open: firms.filter(f => f.open).map(f => f.id),
  };
}
