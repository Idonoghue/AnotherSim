// What is made anew, and when: docs/design/35-time.md, "How a thing changes". Once a month, last of all. Nothing else
// gives a wall another sign or a road another surface, and whatever does it chooses what is usual by then
// (core/time.mjs), so that the years show where something was renewed and nowhere else.
//   a sign    after its life, when the building has changed hands, and when a works has shut or opened
//   a road    between two towns, when as much of it has been mended as there is of it, or when it is ordered
//   a street  in a town, by the same rule: streets(w, craft), once a month
// And how things wear, which is where the head of Works shows (departments/works-terms.mjs):
//   wears(w, l, o)     what a month of weather and carts does to a road
//   mends(w, l, o)     what the road men put back in a month
//   foresee(w, l, o)   both of them, month after month from now on: the wear at the end of each
//   begun(w, craft), delivered(w, s)    under whom a job of ours was done, month by month, and what it is worth when it
//   is
//                      finished: road.sound and building.sound, 1 or left out as it always was. An unsound road wears
//                      sooner, and a house of ours that was badly built has to be mended after some years
import * as R from '../record.mjs';
import { G } from '../core/game.mjs';
import { calendar, choose, date, life, made } from '../core/time.mjs';
import { repaint } from '../core/looks.mjs';
import { hypot } from '../core/sums.mjs';
import { clamp, count, news, tell, unit } from './money.mjs';
import { terms } from './departments/works-terms.mjs';

const US = 'administration',
  WET = [10, 11, 0, 1, 2],
  pounds = x => '£' + Math.round(x).toLocaleString('en-GB');

const lives = new WeakMap(); // only a memory: months that a sign lasts
// A sign is painted so many months after the last time, and if nobody wrote down when that was, as if it had always
// been
const worn = (w, b) => {
  const s = b.made.sign;
  let lasts = lives.get(s);
  if (!lasts) lives.set(s, (lasts = Math.round(12 * life(G, w, 'sign', b.id, s.at))));
  const age = Math.round((calendar(w) - s.at) * 12);
  return age > 0 && age % lasts === 0;
};
export function renewal(w) {
  const t = w.t,
    due = new Set();
  // All that somebody bought, built or handed over since the last time stands in the log with this month
  for (let i = w.log.length - 1; i >= 0 && w.log[i].t === t; i--) {
    const e = w.log[i];
    if (e.type === 'owner') due.add(w.plots[e.id]?.building);
    if (e.type === 'altered' && e.why === NEW_KEEPER) due.add(e.id);
  }
  for (const f of Object.values(w.firms)) if (f.closed === t || (f.open && f.since === t && t)) due.add(f.building);
  for (const id in w.buildings) {
    const b = w.buildings[id];
    if (b.gone == null && b.made && (due.has(id) || (b.made.sign && worn(w, b)))) repaint(w, b);
    if (b.sound < 1 && b.gone == null && b.owner === US) fails(w, b);
  }
}
export const NEW_KEEPER = 'taken by a new keeper';

// So much of what is wrong with a road has been put back this month. What it is laid with changes only when that comes
// to the whole of it, and then in the country, and in the towns where it was laid with the same
const JOB = { metalled: 'hard road', track: 'lane' };
export const usually = (w, l, mode = l.mode) => choose(G, w, JOB[mode] ?? 'road', l.id);
export function mended(w, l, part, still) {
  l.mended = (l.mended ?? 0) + part;
  if (l.mended < 1) return;
  l.mended -= 1;
  if (still) return; // the years before the first day: whatever lies there has been laid by then
  sounds(l, terms(w).craft);
  const got = usually(w, l);
  if (!got) return; // nothing can be had to lay it with: it goes on being mended with what there is
  if (bought(w, got.id, l.a, l.km)) lay(w, l, got.id);
  else l.mended = 1; // next month, if there is money then
}
function lay(w, l, surface) {
  const was = l.surface;
  l.surface = surface;
  l.made = made(G, w, 'streets', surface);
  for (const s of Object.values(w.streets))
    if (s.road === l.id && s.gone == null && s.surface === was) Object.assign(s, { surface, made: l.made });
}

// ---- What a surface takes
// Tonnes for each km of it, seven metres wide, by its entry. We buy them where the work is, next month, like any works
// (steps/buy.mjs). Gravel and stone take none: they are in what the road men cost. Is there money for it?
function bought(w, surface, place, km, wide = 7) {
  const uses = Object.entries(G.surfaces[surface].uses ?? {}).map(([good, q]) => ({
      good,
      q: (q * km * wide) / 7,
      place,
    })),
    cost = uses.reduce((s, { good, q }) => s + q * w.econ.prices[place][good], 0);
  if (cost > w.parties[US].cash) return false;
  if (uses.length) (w.econ.surfacing ??= []).push(...uses);
  return true;
}

// ---- The streets of a town
// They wear with the years and with what is carted there, and the gangs see to them as they do to the roads
// (gangs.mjs):
// a gang that is in a town for a month puts right so much of what is wrong with its streets, and in the other months
// nobody does. Nothing is charged for it beside the gangs.
// Out in the fields a lane belongs to its farm, and a yard to whoever has the plot. A stretch of a road between towns
// goes with that road as long as it is laid with the same.
// of what is carted in and out of a place, so much goes by it
export const PART = { road: 0.5, street: 0.15, lane: 0.04 },
  ROAD = 7.5; // years that a road lasts: jobs.mjs has the others'
export const long = s =>
  s.pts.slice(1).reduce((a, p, i) => a + hypot(p[0] - s.pts[i][0], p[1] - s.pts[i][1]), 0) / 1000;
export const isOurs = (w, s) =>
  s.gone == null && !s.far && !s.bridge && !(s.road && w.roads[s.road]?.surface === s.surface);
// What it is laid for. Whoever has setts doesn't get gravel again
const taskOf = s =>
  G.surfaces[s.surface]?.for.includes('main') ? 'main' : s.cls === 'road' || s.cls === 'lane' ? s.cls : 'street';
// A street lasts longer than a road in the open, each its own time: it goes by the same law, and slower
export const slowly = (w, s) => ROAD / life(G, w, taskOf(s), s.id, s.made?.at ?? 0);
// care(place): what part of what is wrong with its streets the gangs put right this month
export function streets(w, care) {
  const E = w.econ,
    { month } = date(w),
    carted = {},
    r4 = x => Math.round(x * 1e4) / 1e4;
  for (const id in w.streets) {
    const s = w.streets[id];
    if (!isOurs(w, s)) continue;
    carted[s.place] ??= [E.used, E.made].reduce((a, T) => a + Object.values(T[s.place]).reduce((x, q) => x + q, 0), 0);
    const tonnes = s.road ? E.links[s.road].tonnes : carted[s.place] * (PART[s.cls] ?? PART.lane),
      task = taskOf(s),
      slow = slowly(w, s),
      back = slow * care(s.place) * (s.wear ?? 0.3);
    // How much of its life was behind it on the first day. What was wrong with it then beyond the usual counts for
    // nothing, or a street would be due for having been neglected
    if (s.mended == null) {
      const usual = (wears(w, s, { tonnes, month: 5 }) * 1.7) / 0.04;
      s.mended = s.laid != null ? 0 : r4(unit(w, id, 'mended') - Math.max(0, (s.wear ?? 0.3) - usual));
    }
    s.wear = r4(clamp((s.wear ?? 0.3) + slow * wears(w, s, { tonnes, month }) - back));
    s.mended = r4(s.mended + back);
    if (s.mended < 1) continue;
    const got = choose(G, w, task, id)?.id ?? s.surface,
      // Of two that have always been right neither takes the other's place: ash from the boilers stays ash
      surface = G.surfaces[got].years || G.surfaces[s.surface]?.years ? got : s.surface;
    if (!bought(w, surface, s.place, long(s), s.w)) {
      s.mended = 1; // next month, if there is money then
      continue;
    }
    s.mended = r4(s.mended - 1);
    Object.assign(s, { surface, made: made(G, w, 'streets', surface) });
  }
}

// ---- How a road wears
// With the weather and with what goes over it, and the gangs put back a part of what is wrong. With as many as it needs
// it settles at fair; with nobody mending it is mud in about five years
export const wears = (w, l, { tonnes = w.econ.links[l.id].tonnes, month = date(w).month, sound = l.sound ?? 1 } = {}) =>
  ((WET.includes(month) ? 1.6 : 0.6) * (0.009 + tonnes * 1e-5) * (G.surfaces[l.surface]?.wears ?? 1)) / sound;
// What they put back in an ordinary month, as if each road had its share of them all the time: for the years before the
// first day, and for whoever looks ahead. roads: pounds a month, and crew: the part of the men who have been paid
export const mends = (w, l, { roads = w.econ.budget.roads, crew = w.econ.crew.roads, craft = terms(w).craft } = {}) =>
  0.04 * (clamp(roads / w.econ.roadsNeed, 0, 3) * crew * craft) * (l.wear || 0);
export function foresee(w, l, { months, rate = 1, ...o }) {
  const L = { ...l },
    now = date(w).month,
    out = [];
  for (let i = 0; i < months; i++) {
    L.wear = clamp((L.wear || 0) + rate * wears(w, L, { ...o, month: (now + i) % 12 }) - mends(w, L, o));
    out.push(L.wear);
  }
  return out;
}

// A job, as one speaks of it: 'the road from Marrable to Stennet', 'a house in Cray'
export const jobOf = (w, s) => {
  const l = s.kind === 'road' && w.roads[s.road];
  return l
    ? `the road from ${w.places[l.a].name} to ${w.places[l.b].name}`
    : `${s.what || 'the work'} in ${w.places[s.place].name}`;
};

// ---- Under whom it was done
const sounds = (x, good) => {
  if (Math.abs(good - 1) > 0.005) x.sound = Math.round(good * 1000) / 1000;
  else delete x.sound;
};
export function begun(w, craft) {
  if (craft !== 1)
    for (const s of w.econ.sites) if (s.payer === US && s.at > 0) s.faults = (s.faults || 0) + (1 - craft) * s.at;
}
export function delivered(w, s) {
  if (s.payer !== US) return;
  const good = clamp(1 - (s.faults || 0) / (s.workAll || 1), 0.5, 1.5),
    l = w.roads[s.road],
    b = w.buildings[s.building] ?? w.buildings[w.plots[s.plot]?.building],
    about = { place: s.place, ...(l ? { road: l.id } : b ? { building: b.id } : {}) };
  if (l) {
    if (s.afresh) lay(w, l, s.afresh);
    sounds(l, good);
  } else if (b) sounds(b, Math.min(1, good)); // better than sound is only a house that needs nothing
  // What we were told beforehand, if it was far out
  if (s.said && Math.abs(s.paid / s.said - 1) > 0.1)
    news(
      w,
      `${(t => t[0].toUpperCase() + t.slice(1))(jobOf(w, s))} came to ${pounds(s.paid)}. ${s.by ?? 'The clerk'} had reckoned ${pounds(s.said)}`,
      about,
    );
}
// Bad work shows in winter: first a neglected look, then a bad roof. Nobody notices until then
function fails(w, b) {
  if (!WET.includes(date(w).month) || b.state.ruin >= (b.people ? 1 : 2)) return;
  if (unit(w, w.t, b.id, 'fails') > (1 - b.sound) * (b.state.vac ? 0.2 : 0.1)) return;
  R.alter(w, b.id, b.state.vac ? { ruin: Math.min(2, (b.state.ruin || 0) + 1) } : { vac: true }, 'it was badly built');
  tell(
    w,
    'fails ' + b.place,
    n =>
      `${n > 1 ? `${count(n)} of our buildings` : 'A building of ours'} in ${w.places[b.place].name} ${n > 1 ? 'need' : 'needs'} mending before ${n > 1 ? 'their' : 'its'} time. The work was not sound`,
    { place: b.place, building: b.id },
  );
}
