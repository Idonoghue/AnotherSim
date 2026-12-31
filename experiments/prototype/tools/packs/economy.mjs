// Ten years of the real economy with a mod and without it, for tools/mod.mjs. The mod's entries are poured into the
// lists of today (pour.mjs). Three games, alike but for the dice, so that what the mod does can be told from luck.
import * as R from '../../record.mjs';
import * as S from '../../sim/index.mjs';
import { allMoney, pay } from '../../sim/money.mjs';
import { due } from '../../trade/offers.mjs';
import { load as region } from '../../world/make.mjs';
import { events } from '../../core/events.mjs';
import * as T from '../../core/time.mjs';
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

// deeds: { month: [who, deeds, parents] } is done to time as an event would do it. How far the years have got is told
// by
// core/time.mjs; what can't be had from Outside is cut off in the real market
// A house, a works or a street that looks otherwise than a year ago and wasn't made anew
const popped = (w, seen) => {
  const out = [];
  for (const [kind, now, made] of [
    ['buildings', b => `${b.kit} ${b.seed} ${b.style ?? ''}`, b => `${b.built} ${b.gone}`],
    ['streets', s => s.surface, s => `${s.t} ${s.gone} ${s.made?.at}`],
  ])
    for (const [id, x] of Object.entries(w[kind])) {
      const is = [now(x), made(x)],
        was = seen[id];
      if (was && was[0] !== is[0] && was[1] === is[1])
        out.push(`${kind} ${id} turned from ${was[0]} to ${is[0]} without having been made anew`);
      seen[id] = is;
    }
  return out;
};

export function play(G, mods, { dice = 1, months = 120, fate = 'ordinary', watch, deeds = {} } = {}) {
  const w = copy(raw);
  w.seed = dice; // the region stays, only chance is another
  const undo = mods.length ? pour(G, mods) : () => {};
  const mine = id => mods.includes(id.split(':')[0]) && id.includes(':');
  const settled = {};
  const told = [];
  const wrong = new Set();
  const took = [];
  let spent = 0;
  try {
    for (const id in G.owners) if (mine(id)) settled[id] = pour.settle(G, w, id);
    S.start(w);
    globalThis.SHORT = good => T.short(w, good);
    const g = door(w, G);
    const seen = {};
    popped(w, seen);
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
      const [by, does, parents] = deeds[i] ?? [];
      for (const d of does ?? []) T.bend(G, w, by, d, parents);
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
      T.tick(G, w);
      took.push(performance.now() - a);
      for (const q of i % 12 === 11 ? popped(w, seen) : []) wrong.add(q);
      if (watch) watch(w, g, i);
    }
    const no = nowhere(w);
    if (no) wrong.add(`a number is lost: ${no}`);
    if (Math.abs(allMoney(w)) > 0.01)
      wrong.add(`£${allMoney(w).toFixed(2)} has come from nowhere. Money moves only through game.pay`);
    if (R.check(w).length) wrong.add(`the record disagrees with itself: ${R.check(w)[0]}`);
    took.sort((a, b) => a - b);
    return { w, g, settled, told, wrong: [...wrong], ms: mean(took), worst: took.at(-1), spent: spent / months };
  } finally {
    globalThis.HIRE = globalThis.SHORT = undefined;
    undo();
  }
}

// What an event that cuts trade off does to the real economy: two years of peace, then the event, then what comes after
export function broken(G, mod, id) {
  const e = G.events[id],
    lasts = Math.max(...e.does.map(d => (d.short ? (d.in ?? 0) + (d.months ?? 120) : 0))),
    years = [];
  const q = play(G, [mod], {
    months: 24 + lasts + 60,
    deeds: { 24: [id, e.does, e.parents] },
    watch: (w, g, i) => {
      if (i % 12 === 11) years.push(figures(w));
    },
  });
  const working = f => Object.keys(f.made).filter(k => f.made[k] > 1),
    name = L => L.map(k => k.split(':').at(-1)).join(', ') || 'none',
    [was, soon, last, after] = [years[1], years[3], years[1 + Math.floor(lasts / 12)], years.at(-1)],
    line = f =>
      `${Math.round(f.people).toLocaleString('en-GB')} people, ${f['out of work, in the hundred'].toFixed(0)} in the hundred out of work, ${f['works open']} works open`;
  return {
    wrong: q.wrong,
    lines: [
      `the year before: ${line(was)}`,
      `its second year: ${line(soon)}`,
      `its last: ${line(last)}. Fallen idle: ${name(working(was).filter(k => !working(last).includes(k)))}`,
      `five years after: ${line(after)}. At work again: ${name(working(after).filter(k => !working(last).includes(k)))}`,
    ],
  };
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
