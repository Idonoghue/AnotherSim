// The public door (contracts/game.d.ts): what the code of a mod is handed, in an act, a step or an event.
//   door(w, game)            the same for all of them, kept as long as the world and the loaded game are
//   handed(w, g, mod)        the same in the hands of one mod: what it does stands under its name
//   quote(game, act, w, args, g)     a plan of a mod's act as the page shows it
import * as R from '../record.mjs';
import * as Door from '../core/door.mjs';
import { meant } from '../core/shapes.mjs';
import * as T from '../core/time.mjs';
import { speaker } from '../core/words.mjs';
import { departments, forPlayer, handed as seated } from './departments/index.mjs';
import { lit } from './index.mjs';
import { pay, account, free, lend, unit, nameOf } from './money.mjs';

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
    office(dept) {
      if (!w.departments?.of[dept] || !departments(w)[dept]) return null;
      const { able, strength, head, terms } = seated(w, dept);
      return { able, strength, head: head?.name ?? null, terms };
    },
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
  Object.create(g, {
    act: {
      value: (name, args) =>
        forPlayer(name, args) ? { ok: false, why: 'only the player may do that' } : Door.act(w, name, args, mod),
      enumerable: true,
    },
  });
// A plan as the page shows it
export const quote = (game, act, w, args, g) => {
  const { no, say, do: go, figures, ...q } = game.acts[act].plan(w, args, g);
  return no ? { ok: false, why: g.say(no) } : { ok: true, why: g.say(say), ...q, ...figures };
};
