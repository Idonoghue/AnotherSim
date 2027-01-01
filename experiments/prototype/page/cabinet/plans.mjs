// What the departments intend, in pencil: on the map and over the ground plan, before anything is paid for. Work under
// way is drawn by the layers and by the builders themselves; this is only lead: a thin broken outline, a ring, a word
// in the clerk's hand with a question mark.
//   intends(w)        [{ name, say, why, by, place, marks }] what is drawn, from two places:
//                       - what a department has in mind: notes.plans, as at the head of sim/departments/planning.mjs
//                       - what waits for our signature, each step of it, unless it is one of those plans
//                     marks: { poly } { road } { street, w } { near, homes }, and what they are of (plot, road, ...)
//   draw(o, w)        over the picture, as desk.draw() has it
//   at(w, h)          what is intended for the plot, field or road under the hand, if anything
import { middle } from '../words.mjs';
import { pencilled } from '../build/pencil.mjs';
import { office } from './read.mjs';
import { told } from './words.mjs';

const MOST = 12; // more than that is no plan to be read
let was = {};
export function intends(w) {
  if (!w.departments) return [];
  const D = office(w),
    at = [w.seed, w.t, w.log.length, D.proposals.map(p => p.id).join()].join('|');
  if (was.at === at && was.w === w) return was.L;
  const L = [],
    asked = new Set();
  for (const [by, d] of Object.entries(D.of))
    for (const q of Array.isArray(d.notes.plans) ? d.notes.plans : []) {
      if (q.proposal) asked.add(q.proposal);
      const marks = (q.marks ?? []).map(m => spot(w, m)).filter(Boolean),
        name = (q.say ?? q.what).replace(/^(an?|the) /i, '').split(/ at |, /)[0] + '?';
      L.push({ ...{ name, say: q.say, why: q.why, state: q.state, by, place: q.place }, marks });
    }
  for (const p of D.proposals)
    if (!asked.has(p.id))
      for (const { act, args } of p.args.steps ?? [p]) {
        const m = act === 'layOut' ? args.near && { near: args.near, homes: args.homes ?? 12 } : spot(w, args);
        if (m)
          L.push({
            name: word(w, act, args),
            say: told(w, act, args).do,
            why: p.why,
            by: p.dept,
            place: placeOf(w, args),
            marks: [m],
          });
      }
  // Ground that is kept for a firm from Outside, asked for or already asking
  for (const q of [...(w.econ.asked ?? []), ...(w.econ.callers ?? [])]) {
    const m = spot(w, { plot: q.plot });
    if (m && !L.some(i => i.marks.some(o => o.plot === q.plot)))
      L.push({
        name: `${q.way}?`,
        say: `A ${q.way} for ${q.name ?? 'a firm from Outside'}`,
        by: 'planning',
        place: q.place,
        marks: [m],
      });
  }
  was = { at, w, L: L.slice(0, MOST) };
  return was.L;
}
// Where a thing lies. Only what has a spot: a loan has none
function spot(w, a) {
  if (a.outline) return { poly: a.outline };
  if (a.street) return { street: a.street, w: a.w ?? 5 };
  if (a.road) return w.roads[a.road] && { road: a.road };
  const field = w.fields[a.field],
    plot = a.plot ?? w.buildings[a.building ?? w.firms[a.firm]?.building]?.plot,
    poly = field?.poly ?? w.plots[plot]?.poly;
  return poly ? { poly, ...(field ? { field: a.field } : { plot }) } : null;
}
const placeOf = (w, a) => a.place ?? w.plots[a.plot]?.place ?? w.fields[a.field]?.place ?? w.firms[a.firm]?.place,
  word = (w, act, args) =>
    ({ layOut: `${args.homes ?? 12} homes?`, buyLand: 'to buy?', relay: 'afresh?' })[act] ??
    (act === 'road'
      ? args.mode === 'road'
        ? 'gravel?'
        : 'hard stone?'
      : told(w, act, args)
          .do.replace(/^Build (an? )?/, '')
          .toLowerCase() + '?');

export function draw(o, w) {
  const notes = [],
    // From far off a town is a few dots: everything meant for one stands in one ring, with one note
    near = o.three || Math.hypot(...minus(o.at([1000, 0]), o.at([0, 0]))) > 300,
    towns = new Map();
  for (const i of intends(w)) {
    const roads = i.marks.filter(m => m.road),
      rest = i.marks.filter(m => !m.road);
    for (const m of roads) pencilled.road(o, w.roads[m.road].pts);
    if (roads.length) notes.push({ at: o.at(half(w.roads[roads[0].road].pts)), text: i.name });
    else if (!near && rest[0]?.field) {
      // A field may lie a mile from its town, and has a ring of its own
      const m = o.at(mid(rest[0]));
      pencilled.spot(o, mid(rest[0]), 0);
      notes.push({ at: m, text: i.name });
    } else if (!near) {
      const P = w.places[i.place];
      if (!P) continue;
      const at = rest[0] ? mid(rest[0]) : (P.centre ?? [P.at[0] + P.W / 2, P.at[1] + P.D / 2]);
      (towns.get(i.place) ?? towns.set(i.place, []).get(i.place)).push({ at, name: i.name });
    } else {
      for (const m of rest)
        m.poly
          ? pencilled.plot(o, m.poly)
          : m.street
            ? pencilled.street(o, m.street, m.w)
            : pencilled.spot(o, m.near, m.homes);
      if (rest[0]) notes.push({ at: o.at(mid(rest.find(m => m.poly) ?? rest[0])), text: i.name });
    }
  }
  for (const T of towns.values()) {
    const m = [0, 1].map(k => T.reduce((s, t) => s + t.at[k], 0) / T.length),
      N = [...new Set(T.map(t => t.name.replace(/\?$/, '')))];
    pencilled.spot(o, m, 0);
    notes.push({ at: o.at(m), text: (N.length > 2 ? `${N.slice(0, 2).join(', ')}, more` : N.join(', ')) + '?' });
  }
  pencilled.notes(o, notes);
}
const mid = m => (m.poly ? middle(m) : m.near ? m.near : half(m.street));
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
const half = P => {
  const D = P.map((p, i) => (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)),
    all = D.reduce((a, b) => a + b, 0);
  let s = 0;
  for (let i = 1; i < P.length; i++) {
    s += D[i];
    if (s >= all / 2) return P[i].slice(0, 2);
  }
  return P[0].slice(0, 2);
};
const STATE = { drawing: 'It is being drawn up.', saving: 'It waits for money.', waiting: 'It waits for its street.' };
export const at = (w, h) => {
  const i =
    h &&
    intends(w).find(i =>
      i.marks.some(
        m =>
          (h.road && m.road === h.road) ||
          (h.field && m.field === h.field) ||
          (m.plot && m.plot === (h.plot ?? w.buildings[h.building]?.plot)),
      ),
    );
  return i ? `Intended: ${i.say ?? i.name.replace(/\?$/, '')}. ${i.why ?? ''} ${STATE[i.state] ?? ''}`.trim() : '';
};
