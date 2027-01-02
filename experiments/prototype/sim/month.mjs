// The month: named steps, one after the other (contracts/month.d.ts). Each of ours is a file in steps/. What one leaves
// for the next is in M, which is gone when the month is over.
//   month(w, { due, watch })    runs one. due(w) is the post: trade/ knows it, and the rules don't. due.paper(w), if it
//                               has one, makes the newspaper when all is done
//             still, move       for start() in index.mjs: the years before the first day, in which nobody builds,
//                               borrows or writes. move: people may come and go
//             watch             for tools that look on: step(id, run, g) runs a mod's step, run(g), and theirs(f) the
//                               one it stands for, f(); happened and event are those of happened() in mods.mjs;
//                               department(id, f) lets one decide, f()
//   STEPS                       ours, in their order: { id: step }
//   inOrder(steps)              the same with those of mods in their places: [{ id, by }]. by: the steps of mods that
//                               stand for it, the one that is asked first at the end
// M has what the contract promises (places, ways, offers), and what ours leave for each other:
//   ids, firms      places and works as the month began: whoever comes in it has their first month in the next
//   all, share(p)   people in the whole region as the month began, and the part of them that lives in p
//   land, calls     soil() by place; how well rates are called for (departments/finance-terms.mjs)
//   go              where a pound spent in each place goes (steps/spend.mjs)
//   need, took, cut what was asked for of each good; what shops took in each place, and what they may keep of it
//   crew, gangs     what our own people were owed and missed; builders on each site (builders.mjs)
//   craft           how sound our work is (departments/works-terms.mjs)
// A step of a mod that fails is left out for that month and told of once; if it stood for one of ours, ours is done.
import { within } from '../core/door.mjs';
import { G } from '../core/game.mjs';
import { ready, readied, soil, census, ways } from './index.mjs';
import { gathers } from './departments/finance-terms.mjs';
import { doorOf, happened, mine, sorry } from './mods.mjs';
import { sum } from './money.mjs';
import { shopping } from './steps/spend.mjs';
import accounts from './steps/accounts.mjs';
import bills from './steps/bills.mjs';
import books from './steps/books.mjs';
import build from './steps/build.mjs';
import buy from './steps/buy.mjs';
import decide from './steps/decide.mjs';
import departments from './steps/departments.mjs';
import hire from './steps/hire.mjs';
import live from './steps/live.mjs';
import make from './steps/make.mjs';
import move from './steps/move.mjs';
import offer from './steps/offer.mjs';
import outside from './steps/outside.mjs';
import prices from './steps/prices.mjs';
import renew from './steps/renew.mjs';
import settle from './steps/settle.mjs';
import shops from './steps/shops.mjs';

export const STEPS = {
  ...{ outside, prices, offer, hire, buy, live, shops, make, bills, books, decide, build, move, settle },
  letters: {
    writes: [
      'econ.at',
      'econ.flows',
      'econ.loans',
      'econ.news',
      'econ.pool',
      'econ.sites',
      'firms',
      'parties',
      'plots',
      'trade',
    ],
    run: (w, M) => M.due?.(w),
  },
  events: { writes: ['events', 'econ.news', 'time'], run: (w, M) => happened(w, M.watch) },
  ...{ renew, accounts, departments },
  // The newspaper, once everybody has decided: what trade/ knows how to do with the month, if it came along
  paper: {
    writes: ['econ.issues', 'econ.press', 'econ.printed', 'econ.wired', 'econ.wires'],
    run: (w, M) => M.due?.paper?.(w),
  },
};
// The years before the first day have no others than these
const STILL = [
  'prices',
  'offer',
  'hire',
  'buy',
  'live',
  'shops',
  'make',
  'bills',
  'books',
  'decide',
  'move',
  'accounts',
];
// Later steps need what these leave. A mod may stand for one only if it lets it have its turn as well
const NEEDED = ['offer', 'buy', 'live', 'shops', 'make', 'bills', 'books', 'accounts'];

const known = new WeakMap(); // by the table of steps, for it changes only with the mods
export function inOrder(steps) {
  let L = known.get(steps);
  if (L) return L;
  L = Object.keys(STEPS).map(id => ({ id, after: null, by: [] }));
  const put = id => {
    const { instead, before, after = 'letters' } = steps[id],
      i = L.findIndex(s => s.id === (instead ?? before ?? after));
    if (i < 0) return false;
    if (instead) L[i].by.push(id);
    else if (before) L.splice(i, 0, { id, after: null, by: [] });
    else {
      // Behind those that came after it already, and whoever came after them
      const there = [after];
      let j = i + 1;
      for (; there.includes(L[j]?.after); j++) there.push(L[j].id);
      L.splice(j, 0, { id, after, by: [] });
    }
    return true;
  };
  // One may come after another that stands later in the list, so those that find nobody are asked again
  let left = Object.keys(steps).filter(id => id.includes(':'));
  while (left.length) {
    const still = left.filter(id => !put(id));
    if (still.length === left.length) break; // after one another in a ring: nobody can say when that is
    left = still;
  }
  known.set(steps, L);
  return L;
}

// The month as it begins
function begin(w, { still, due, watch }) {
  const E = w.econ,
    ids = Object.keys(w.places),
    zero = () => Object.fromEntries(ids.map(p => [p, 0])),
    M = {
      ...{ still: !!still, due, watch, ids, firms: Object.values(w.firms), offers: [] },
      ...{ places: census(w), ways: null, all: 0, land: null, calls: gathers(w), go: null },
      ...{ need: {}, took: zero(), cut: zero(), crew: {}, gangs: new Map(), craft: 1 },
      share: p => M.places[p].people / Math.max(1, M.all),
    };
  M.all = sum(ids.map(p => M.places[p].people));
  E.flows = {};
  E.still = !!still;
  E.unpaid = false;
  E.brought = {};
  E.sent = {};
  E.moved = {};
  for (const p of ids) {
    E.made[p] = {};
    E.used[p] = {};
  }
  for (const l in w.roads) E.links[l] = { tonnes: 0 };
  M.land = soil(w);
  M.ways = ways(w);
  M.go = shopping(w, M.ways);
  return M;
}

// A mod's step. theirs: the one it stands for, if it does
function ofMod(w, M, id, theirs) {
  const step = G.steps[id],
    g = mine(w, id),
    { step: look = (id, run) => run(), theirs: aside = f => f() } = M.watch ?? {},
    // Counted anew when it is asked for, since something may have changed since the month began
    month = Object.create(M, { places: { get: () => census(w) }, ways: { get: () => ways(w) } });
  let asked = !theirs,
    broke;
  const ask = () => {
    if (asked) return;
    asked = true;
    try {
      aside(theirs);
    } catch (e) {
      broke = e;
      throw e;
    }
  };
  try {
    look(id, (q = g) => step.run(w, month, q, ask), g);
  } catch (e) {
    if (e === broke) throw e; // not the mod's fault
    sorry(id, e);
    ask();
  }
  if (!asked && NEEDED.includes(step.instead)) {
    sorry(id, Error(`the month can't do without the step ${step.instead}. Call theirs() in place of leaving it out`));
    ask();
  }
  // The rest of the month goes on with what there is now
  if (step.writes.includes('buildings')) M.places = census(w);
  if (step.writes.includes('roads')) M.ways = ways(w);
}

export const month = (w, opts) => within(w, () => turn(w, opts));
function turn(w, opts = {}) {
  if (!opts.still && !readied.has(w)) ready(w);
  const M = begin(w, opts),
    L = opts.still ? STILL.filter(id => id !== 'move' || opts.move).map(id => ({ id, by: [] })) : inOrder(G.steps);
  for (const { id, by } of L) {
    let run = STEPS[id] ? () => STEPS[id].run(w, M, doorOf(w)) : () => ofMod(w, M, id);
    for (const mod of by) {
      const theirs = run;
      run = () => ofMod(w, M, mod, theirs);
    }
    run();
    // Whoever did the hiring, those who asked for people write down who came
    if (id === 'hire') for (const o of M.offers) o.done?.((o.got ??= 0), (o.dry ??= 0));
  }
  return w;
}
