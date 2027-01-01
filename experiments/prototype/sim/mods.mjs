// What mods do while the game runs. The base game does all of this in its own way, in sim/index.mjs, and until the
// month is taken apart into steps (contracts/README.md, "Step 4 has to bring") a mod's part comes at its end, after the
// post.
//   first(w)          a game begins: whoever a mod brings is settled, the books are opened, and the list of commands
//   turn(w)           for month(w, { due: turn }): the post, and then the mods: their steps, what has happened, and
//                     their crops
// What is given and told in turn() was decided from the world, so it comes about again when the game is played again.
// A step that fails is left out for that month and told of once (trouble()); the others go on.
import { act, begin } from '../core/door.mjs';
import { events } from '../core/events.mjs';
import { G } from '../core/game.mjs';
import { post } from '../trade/offers.mjs';
import { acre } from './goods.mjs';
import { door, handed } from './handed.mjs';
import { census, start, ways } from './index.mjs';
import { nameOf } from './money.mjs';
import { fields, settle, stays } from './newcomers.mjs';

const ours = table => Object.entries(table ?? {}).filter(([id]) => id.includes(':')),
  packOf = id => id.split(':')[0];
const these = () => G.packs.map(({ id, version }) => ({ id, version }));

export function first(w) {
  const not = ours(G.owners).flatMap(([id]) => {
    const why = settle(w, id)?.why;
    return why && !w.parties[id] ? [[id, why]] : [];
  });
  start(w);
  begin(w);
  for (const [id, why] of not) stays(w, id, why);
  // With which mods it began stands at the head of the list
  if (G.packs.length > 1) act(w, 'packs', { packs: these() });
  crops(w);
  return w;
}

// A month's crop of every use of land that names its fields, in the yards of the farms there
export function crops(w) {
  for (const [id, use] of ours(G.land)) {
    if (!use.field) continue;
    for (const [p, ha] of Object.entries(fields(w, use))) {
      const farms = ha && Object.values(w.firms).find(f => f.place === p && f.way === 'grain');
      if (farms) farms.stock[use.gives] = (farms.stock[use.gives] || 0) + (ha * acre(w, id).tonnes) / 12;
    }
  }
}

// What everybody is handed is kept with the world, and its lists with it (handed.mjs)
const doors = new WeakMap();
export function doorOf(w) {
  let q = doors.get(w);
  if (q?.packs !== G.packs) doors.set(w, (q = { packs: G.packs, g: door(w, G) }));
  return q.g;
}

// Something has happened: a slip on the desk, for the paper knows nothing of it. An owner writes it in their own words
const ABOUT = ['building', 'firm', 'plot', 'field', 'road', 'place'];
function tell(w, { event, from, tells, facts }, g) {
  const text = g.say({ say: tells, ...facts }),
    E = w.econ,
    printed = E.printed === E.news.length;
  E.news.push({
    t: w.t,
    text: from ? `${nameOf(w, from)} writes: ${text}` : text.replace(/\.$/, ''),
    slip: true,
    event,
    ...Object.fromEntries(ABOUT.filter(k => facts?.[k] != null).map(k => [k, facts[k]])),
  });
  if (printed) E.printed = E.news.length;
}

let told = new Set(),
  complain = (id, e) => console.warn(`${id}: ${e.stack}`);
// f(id, error): who is to hear of a step or an event that failed
export const trouble = f => {
  complain = f;
  told = new Set();
};
const sorry = (id, e) => {
  if (told.has(id)) return;
  told.add(id);
  complain(id, e);
};

// watch: for tools that look on. step(id, run, g): runs it, run(g), with what it is handed. happened(events, ask, g):
// asks them, ask(events, g). event(e, g): what was told
/** @param {any} w @param {{ step?: (id: string, run: (g?: any) => void, g: any) => void, event?: (e: any, g: any) => void,
 * happened?: (events: any, ask: (L: any, g?: any) => any[], g: any) => any[] }} [watch] */
export function mods(
  w,
  { step = (id, run) => run(), happened = (L, ask) => ask(L), event = (e, g) => tell(w, e, g) } = {},
) {
  if (G.packs.length < 2) return;
  const g = doorOf(w);
  for (const [id, s] of ours(G.steps)) {
    if (s.instead) continue; // in place of a step of the game's own: when the month has steps
    try {
      const mine = handed(w, g, packOf(id)),
        month = { places: census(w), ways: ways(w), offers: [] };
      step(id, (q = mine) => s.run(w, month, q), mine);
    } catch (e) {
      sorry(id, e);
    }
  }
  // All of them together, for nobody writes twice in a month
  const heard = Object.fromEntries(ours(G.events));
  if (Object.keys(heard).length)
    for (const q of happened(heard, (L, q = g) => events(w, q, { ...G, events: L }, true, sorry), g)) event(q, g);
  crops(w);
}
export const turn = w => {
  post(w);
  mods(w);
};
