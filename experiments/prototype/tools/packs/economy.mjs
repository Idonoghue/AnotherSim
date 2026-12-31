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
import { beat, fair, median } from './pace.mjs';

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

// How often each call through the door is made, and how long it takes
const counted = (g, calls) =>
  new Proxy(g, {
    get(o, k) {
      const f = o[k];
      if (typeof f !== 'function') return f;
      return (...a) => {
        const t = performance.now();
        try {
          return f.apply(o, a);
        } finally {
          const c = (calls[k] ??= { n: 0, ms: 0 });
          c.n++;
          c.ms += performance.now() - t;
        }
      };
    },
  });

// year: when the game begins, for the mod's own prices and its door. Whatever else there is stays as it was in 1904
// deeds: { month: [who, deeds, parents] } is done to time as an event would do it. How far the years have got is told
// by core/time.mjs; what can't be had from Outside is cut off in the real market
// calls: { } to be filled with what each step and event asks of the game, and how long it takes: { id: { ms, of } }
export function play(
  G,
  mods,
  { dice = 1, months = 120, year = 1904, fate = 'ordinary', watch, deeds = {}, calls } = {},
) {
  const w = copy(raw);
  w.seed = dice; // the region stays, only chance is another
  if (year !== 1904) w.starts = [year, 3];
  const undo = mods.length ? pour(G, mods, { year }) : () => {};
  const mine = id => mods.includes(id.split(':')[0]) && id.includes(':');
  const settled = {};
  const told = [];
  const wrong = new Set();
  const took = [];
  const spent = [];
  const beats = [];
  // What a tonne takes where the works of the mod stand, as long as they are open
  const stood = {};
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
    // Whose turn it is, for the sums of what each takes
    const turn = (id, f) => {
      if (!calls) return f(g);
      const c = (calls[id] ??= { ms: 0, of: {} }),
        t = performance.now(),
        out = f(counted(g, c.of));
      c.ms += performance.now() - t;
      return out;
    };
    for (let i = 0; i < months; i++) {
      let mineOnly = 0;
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
            turn(id, g => s.run(w, /** @type {any} */ ({}), g));
            mineOnly += performance.now() - b;
            const is = was && tables(w);
            for (const k in is)
              if (was[k] !== is[k] && !s.writes.includes(k))
                wrong.add(`${id} writes to ${k}, which is not in its writes`);
          }
          const b = performance.now();
          const happened = calls
            ? Object.keys(heard).flatMap(id => turn(id, g => events(w, g, { ...G, events: { [id]: heard[id] } }, true)))
            : events(w, g, { ...G, events: heard });
          mineOnly += performance.now() - b;
          for (const e of happened) {
            const text = g.say({ say: e.tells, ...e.facts });
            told.push({ ...e, t: w.t, text, fate });
          }
        },
      });
      T.tick(G, w);
      took.push(performance.now() - a);
      spent.push(mineOnly);
      beats.push(beat());
      for (const s of Object.values(settled)) {
        const f = s?.firm;
        if (f?.open)
          stood[f.id] = {
            under: Object.keys(G.trades[f.way]?.uses || {}).filter(g => !(g in f.use)),
            goods: Object.entries(f.use).map(([good, q]) => ({ good, q, price: w.econ.prices[f.place][good] })),
            other: f.other,
            wage: f.work * w.econ.wage * f.pay,
            size: f.size,
          };
      }
      for (const q of i % 12 === 11 ? popped(w, seen) : []) wrong.add(q);
      if (watch) watch(w, g, i);
    }
    const no = nowhere(w);
    if (no) wrong.add(`a number is lost: ${no}`);
    if (Math.abs(allMoney(w)) > 0.01)
      wrong.add(`£${allMoney(w).toFixed(2)} has come from nowhere. Money moves only through game.pay`);
    if (R.check(w).length) wrong.add(`the record disagrees with itself: ${R.check(w)[0]}`);
    return {
      w,
      g,
      settled,
      stood,
      told,
      wrong: [...wrong],
      ms: fair(median(took), beats),
      spent: fair(median(spent), beats),
    };
  } finally {
    globalThis.HIRE = globalThis.SHORT = undefined;
    undo();
  }
}

// What the last year of a works came to, for each tonne: what it sold for, and what it took where it stands. Goods have
// the price of the place, carting included
export function reckoned(q, f) {
  const p = x => `£${x.toFixed(2)}`,
    short = id => id.split(':').at(-1),
    L = f.books.slice(-12),
    sum = k => L.reduce((s, b) => s + b[k], 0),
    [out, sold] = [sum('out'), sum('sold')],
    at = q.stood[f.id];
  if (!at || out < 0.01) return 'it made nothing in its last year';
  const keep = sum('keep') / out,
    goods = at.goods.map(g => `${g.q} t of ${short(g.good)} at ${p(g.price)}`),
    cost = at.goods.reduce((s, g) => s + g.q * g.price, 0);
  return `a tonne sold for ${p(sold > 0.01 ? sum('sales') / sold : 0)}. At its last prices it took ${p(cost)} of goods (${[...goods, ...at.under.map(g => `${short(g)} dug where it stands`)].join(', ') || 'none'}), ${p(at.wage)} of wages, ${p(at.other)} for duty, office and waste, and ${p(keep)} for repairs, rates and interest: ${p(cost + at.wage + at.other + keep)}. It sold ${Math.round(sold)} tonnes of the ${Math.round(at.size * L.length)} it could have made`;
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
