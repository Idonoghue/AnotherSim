// The public door (contracts/game.d.ts) over the code of today: what a pack is handed.
import { stood } from '../../kits/years.mjs';
import * as R from '../../record.mjs';
import { lit } from '../../sim/index.mjs';
import { pay, account, free, lend, unit, nameOf } from '../../sim/money.mjs';
import * as parts from '../../kits/works-parts.mjs';
import { speaker } from '../../core/words.mjs';
import { meant } from '../../core/shapes.mjs';
import * as T from '../../core/time.mjs';
import * as Door from '../../core/door.mjs';

// What a drawing is built with: what the contract promises (Tools in contracts/kit.d.ts) and no more
export const PROMISED = [
  'srgb',
  'start',
  'block',
  'pitch',
  'arched',
  'hoist',
  'pots',
  'yard',
  'worn',
  'ruts',
  'heap',
  'barrel',
  'lying',
  'cart',
  'hands',
  'wall',
  'tree',
  'neglect',
];
// What a drawing is told of its building (Looks). Not today's year, nor the calendar's year in which it was built:
// asked
// for one of them it says why not. The kits of today are told both and use them only for how long it has stood
const real = new WeakMap();
export const looks = (st, numbers) => {
  const more = {
    numbers,
    years: stood(st),
    made: st.made ?? { whole: { at: st.built, ...(st.style ? { look: st.style } : {}) } },
  };
  const p = new Proxy(st, {
    get(o, k) {
      if (k === 'year' || k === 'built')
        throw Error(
          `a drawing isn't told st.${String(k)}, or it would change overnight when the year does. st.years is how long it has stood, st.made.whole.at the state of the art when it was made`,
        );
      return k in more ? more[k] : o[k];
    },
  });
  real.set(p, st);
  return p;
};
const start = (s, r, W, D, st, table, tough) =>
  parts.start(
    s,
    r,
    W,
    D,
    real.get(st) ?? st,
    Object.fromEntries(
      Object.entries(table).map(([k, x]) => [
        k,
        { w: 1, built: [1, 9999], ...x, ...(k === st.style ? st.numbers : {}) },
      ]),
    ),
    tough,
  );
export const TOOLS = new Proxy(Object.fromEntries(PROMISED.map(k => [k, k === 'start' ? start : parts[k]])), {
  get(o, k) {
    if (k in o) return o[k];
    throw Error(`there is no tool "${String(k)}". ${meant(String(k), PROMISED)}`);
  },
});

const ROUND = 1.25; // nobody walks as the crow flies
const mids = new WeakMap();
const middle = p => {
  let m = mids.get(p);
  if (!m) mids.set(p, (m = p.poly.reduce(([x, y], q) => [x + q[0] / p.poly.length, y + q[1] / p.poly.length], [0, 0])));
  return m;
};
const NONE = Object.freeze([]);
export function door(w, game) {
  // Lists are made in one go for all places, and only when something has been built, sold or pulled down since. Frozen,
  // for all who ask get the same one
  let kept = {};
  const list = (all, kind, place) => {
    if (kept.n !== w.log.length) kept = { n: w.log.length };
    if (!kept[kind]) {
      const of = {};
      const every = all(w);
      for (const x of every) (of[x.place] ??= []).push(x);
      for (const p in of) Object.freeze(of[p]);
      kept[kind] = { every: Object.freeze(every), of };
    }
    return place == null ? kept[kind].every : (kept[kind].of[place] ?? NONE);
  };
  const name = id => {
    if (w.places[id]) return w.places[id].name;
    if (w.parties[id] || id === 'pool' || id.includes(':')) {
      try {
        return nameOf(w, id);
      } catch {} // a colon may also be a mod's
    }
    if (w.firms[id]) return w.firms[id].name;
    for (const kind of ['goods', 'trades', 'kits', 'land']) if (game[kind][id]) return game.name(kind, id);
    return id;
  };
  // The paper writes as its editor learnt to
  const say = speaker(game.words, name, (key, L) =>
    T.wording(game, w, 'editor', w.office?.editor ?? { at: T.starts(w)[0] })(key, L),
  );
  return {
    get year() {
      return Math.floor(T.calendar(w));
    },
    get month() {
      return ((T.starts(w)[1] - 1 + w.t) % 12) + 1;
    },
    art: strand => T.art(game, w, strand),
    get timeline() {
      return T.on(w);
    },
    strands: T.strandsOf(game),
    has: good => T.can(game, w, good),
    told: id => {
      if (!game.events[id]) throw Error(`game.told: there is no event "${id}". ${meant(id, Object.keys(game.events))}`);
      return w.events?.[`${id}|told`]?.[0] ?? null;
    },
    choose: (job, thing, o) => T.choose(game, w, job, thing, o)?.id ?? null,
    bend: (by, deed) => T.bend(game, w, by, deed),
    unbend: by => T.unbend(w, by),
    buildings: place => list(R.buildingsIn, 'buildings', place),
    plots: place => list(R.plotsIn, 'plots', place),
    trading: b => (b.firm ? !!w.firms[b.firm]?.open : lit(b)),
    is: (b, what) => !!game.kits[b.kit]?.is?.includes(what),
    nearest(from, to) {
      const [x, y] = middle(w.plots[from.plot]);
      let best = Infinity;
      for (const b of to) {
        const [u, v] = middle(w.plots[b.plot]),
          d = (u - x) * (u - x) + (v - y) * (v - y);
        if (d < best) best = d;
      }
      return (Math.sqrt(best) / 1000) * ROUND;
    },
    name,
    get: (kind, id) => game[kind][id],
    chance: (...about) => unit(w, w.t, ...about),
    write: (as, x) => game.words.formats[as](x, name),
    cash: id => account(w, id).cash,
    pay: (from, to, amount, what) => pay(w, from, to, amount, what),
    get savings() {
      return free(w);
    },
    lend: (from, to, amount, rate, m) => lend(w, from, to, amount, rate, m),
    quote: (name, args) => Door.quote(w, name, args),
    act: () => {
      throw Error('game.act: only an act or a step of a mod may give a command');
    },
    tell: (key, facts, about) => w.econ.news.push({ t: w.t, text: say({ say: key, ...facts }), ...about }),
    say, // not in the contract: only the page turns facts into words
  };
}
// The same, in the hands of one mod: what it does stands under its name
export const handed = (w, g, mod) =>
  Object.create(g, { act: { value: (name, args) => Door.act(w, name, args, mod), enumerable: true } });
// A plan as the page shows it
export const quote = (game, act, w, args, g) => {
  const { no, say, do: go, figures, ...q } = game.acts[act].plan(w, args, g);
  return no ? { ok: false, why: g.say(no) } : { ok: true, why: g.say(say), ...q, ...figures };
};
