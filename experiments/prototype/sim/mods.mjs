// What mods do while the game runs, for the month (month.mjs). Its steps stand among ours there.
//   doorOf(w), mine(w, id)   what the code of a mod is handed (handed.mjs), and the same in the hands of the mod of
//   `id`
//   happened(w, watch)       the events are asked whether they are so, and told
//   (and with them come the acts of mods: whoever loads this can give them through the door, core/door.mjs)
//   crops(w)                 a month's crop of every use of land that a mod brings
//   trouble(f), sorry(id, e) who hears of a step or an event that failed. Each is told of once, and the others go on
// What is given and told here was decided from the world, so it comes about again when the game is played again.
import { lent } from '../core/door.mjs';
import { events } from '../core/events.mjs';
import { G } from '../core/game.mjs';
import { acre } from './goods.mjs';
import { door, handed, quote } from './handed.mjs';
import { nameOf } from './money.mjs';

const ours = table => Object.entries(table ?? {}).filter(([id]) => id.includes(':')),
  packOf = id => id.split(':')[0];

// Hectares of each place that have been put to this use already
export const fields = (w, use) => {
  const ha = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
  if (use?.field)
    for (const f of Object.values(w.fields)) if (f.gone == null && f.kind === use.field) ha[f.place] += f.ha;
  return ha;
};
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
export const sorry = (id, e) => {
  if (told.has(id)) return;
  told.add(id);
  complain(id, e);
};

// What the steps and events of one mod are handed
export const mine = (w, id) => handed(w, doorOf(w), packOf(id));

// Every event is asked whether it is so, all of them together, for nobody writes twice in a month.
// For tools that look on: happened(events, ask, g) asks them, ask(events, g). event(e, g): what was told
export function happened(w, { happened: look = (L, ask) => ask(L), event = (e, g) => tell(w, e, g) } = {}) {
  const heard = Object.fromEntries(ours(G.events));
  if (!Object.keys(heard).length) return;
  const g = doorOf(w);
  for (const q of look(heard, (L, q = g) => events(w, q, { ...G, events: L }, true, sorry), g)) event(q, g);
}

// ---- What mods bring that can be done. A plan is made twice, for the quote and for the deed, as with ours; one that
// fails is a refusal, and told of once
const NOT = 'That cannot be done at present',
  deed = (id, e) => ({
    ...(e.dept ? { dept: e.dept } : {}),
    quote(w, args) {
      try {
        return quote(G, id, w, args, mine(w, id));
      } catch (x) {
        sorry(id, x);
        return { ok: false, why: NOT };
      }
    },
    does(w, args) {
      const q = this.quote(w, args);
      return q.ok ? { ok: true, why: q.why, ...e.plan(w, args, mine(w, id)).do() } : q;
    },
  }),
  known = new WeakMap(); // by the table of acts, for it changes only with the mods
lent(() => {
  let L = known.get(G.acts);
  if (!L) known.set(G.acts, (L = Object.fromEntries(ours(G.acts).map(([id, e]) => [id, deed(id, e)]))));
  return L;
});
