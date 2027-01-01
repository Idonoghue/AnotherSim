// Tells what happens (contracts/month.d.ts, Event), and does to time what events do. A trial for step 3. Once a month,
// when everything else is done.
//   events(world, game, G) -> [{ event, from, tells, facts }]      G: the loaded game
// world.events remembers since when something has held, and what has been told: { 'mod:name|b12': [months, told] }
import { at, bend, calendar, on, stands, throwOf, yearOn } from './time.mjs';

const THING = ['building', 'firm', 'plot', 'field', 'road', 'place', 'who']; // tells two of a kind apart
// How likely it is this month: by its years, its chance, and what the timeline we are on makes of it
export function likely(G, w, id, e) {
  // It can divert from its parents and happens nowhere else
  if (e.parents && !e.parents.includes(on(w))) return 0;
  const s = e.strand ?? 'events',
    q = e.by === 'calendar' ? stands(G, w, s, { ...e, timeline: 'any' }) : stands(G, w, s, e);
  if (!q?.w) return 0;
  const year = e.by === 'calendar' ? calendar(w) : yearOn(G, w, s, e.timeline),
    chances = G.timelines[on(w)]?.chances ?? {},
    more = at(chances[id] ?? chances[e.kind] ?? 1, yearOn(G, w, s, on(w)));
  // Without a chance of its own it is certain in its years, and only another timeline can rule it out
  return e.chance == null ? (more > 0 ? 1 : 0) : Math.min(1, at(e.chance, year) * q.w * more);
}
// some: G has only some of the events, and what is remembered of the others stays
// sorry(id, error): told of one that fails, and the others go on. Left out: it is thrown
/* * @param {any} w @param {any} game @param {any} G @param {boolean} [some] @param {(id: string, e: any) => void}
 * [sorry] */
export function events(w, game, G, some = false, sorry) {
  const was = w.events || {},
    now = some ? Object.fromEntries(Object.entries(was).filter(([k]) => !(k.split('|')[0] in G.events))) : {},
    out = [],
    wrote = new Set();
  for (const [id, e] of Object.entries(G.events)) {
    const once = `${id}|once`,
      last = `${id}|told`; // the month, for game.told()
    if (was[last]) now[last] = was[last];
    if (was[once]) {
      now[once] = was[once];
      continue;
    }
    if (e.month && e.month !== game.month) continue;
    const p = likely(G, w, id, e);
    if (!p || (e.needs && !e.needs.every(g => game.has(g)))) continue;
    let found;
    try {
      found = e.when ? [e.when(w, game)].flat() : [{}];
    } catch (x) {
      if (!sorry) throw x;
      sorry(id, x);
      continue;
    }
    for (const facts of found) {
      if (!facts) continue;
      const key = [id, facts[THING.find(k => facts[k] != null) ?? '']].filter(x => x != null).join('|'),
        [n, told] = was[key] || [0, 0];
      if (e.when) now[key] = [n + 1, told];
      if (told || n < (e.after ?? 0)) continue;
      if (p < 1 && throwOf(w.seed, 'event', key, w.t) >= p) continue;
      if (e.when) now[key][1] = 1;
      if (e.once) now[once] = [w.t, 1];
      now[last] = [w.t, 1];
      for (const deed of e.does || []) bend(G, w, id, deed, e.parents);
      // Nobody writes twice in a month. What falls due with it is told by the one letter
      if (e.from && wrote.has(e.from)) continue;
      if (e.from) wrote.add(e.from);
      out.push({ event: id, from: e.from, tells: typeof e.tells === 'function' ? e.tells(facts) : e.tells, facts });
      if (e.once) break;
    }
  }
  if (Object.keys(now).length || w.events) w.events = now;
  return out;
}
