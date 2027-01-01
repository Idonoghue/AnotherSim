// What the departments intend, in pencil: on the map and over the ground plan, before anything is paid for. Work under
// way is drawn by the layers and by the builders themselves; this is only lead: a thin broken outline, a ring, a word
// in the clerk's hand with a question mark.
//   intends(w)        [{ id, act, args, place, name, why, by, waits? }] what is drawn, from two places:
//                       - what waits for our signature (each step of a project by itself)
//                       - what a department has in mind: notes.intends, [{ act, args, why, when? }], if it keeps that
//   draw(o, w)        over the picture, as desk.draw() has it
//   at(w, h)          what is intended for the plot, field or road under the hand, if anything
import { middle } from '../words.mjs';
import { pencilled } from '../build/pencil.mjs';
import { office } from '../../sim/departments/index.mjs';
import { told } from './words.mjs';

const MOST = 12; // more than that is no plan to be read
let was = {};
export function intends(w) {
  if (!w.departments) return [];
  const D = office(w),
    at = [w.seed, w.t, w.log.length, D.proposals.map(p => p.id).join()].join('|');
  if (was.at === at && was.w === w) return was.L;
  const L = [],
    seen = new Set(),
    put = (act, args, more) => {
      const key = act + JSON.stringify(args);
      if (!args || seen.has(key) || !where(w, act, args)) return;
      seen.add(key);
      L.push({ id: key, act, args, name: word(w, act, args), ...more });
    };
  for (const p of D.proposals)
    for (const s of p.act === 'project' ? (p.args.steps ?? []) : [{ act: p.act, args: p.args }])
      put(s.act, s.args, { by: p.dept, why: p.why, waits: p.id });
  for (const [by, d] of Object.entries(D.of))
    for (const i of (Array.isArray(d.notes.intends) ? d.notes.intends : []).flatMap(i =>
      i.steps ? i.steps.map(s => ({ ...i, ...s })) : [i],
    ))
      put(i.act, i.args, { by, why: i.why });
  was = { at, w, L: L.slice(0, MOST) };
  return was.L;
}
// Only what has a spot: a loan has none
const where = (w, act, a) =>
  act === 'road'
    ? w.roads[a.road] && { road: w.roads[a.road] }
    : act === 'layOut' && a.near
      ? { near: a.near }
      : w.plots[a.plot]
        ? { poly: w.plots[a.plot].poly }
        : w.fields[a.field]
          ? { poly: w.fields[a.field].poly }
          : w.buildings[a.building]
            ? { poly: w.plots[w.buildings[a.building].plot]?.poly }
            : w.firms[a.firm]?.building
              ? { poly: w.plots[w.buildings[w.firms[a.firm].building]?.plot]?.poly }
              : null;
const word = (w, act, args) =>
  act === 'layOut'
    ? `${args.homes ?? 12} homes?`
    : act === 'road'
      ? args.mode === 'road'
        ? 'gravel?'
        : 'hard stone?'
      : act === 'buyLand'
        ? 'to buy?'
        : told(w, act, args)
            .do.replace(/^Build (an? )?/, '')
            .toLowerCase() + '?';

export function draw(o, w) {
  const L = intends(w),
    notes = [];
  // From far off a town is a few dots: everything meant for one stands in one ring, with one note
  const near = o.three || Math.hypot(...minus(o.at([1000, 0]), o.at([0, 0]))) > 300,
    towns = new Map();
  for (const i of L) {
    const q = where(w, i.act, i.args);
    if (!q) continue;
    const place = !near && !q.road && (i.args.place ?? w.plots[i.args.plot]?.place ?? w.fields[i.args.field]?.place);
    if (place) {
      const m = q.near ?? middle({ poly: q.poly });
      (towns.get(place) ?? towns.set(place, []).get(place)).push({ m, name: i.name });
      continue;
    }
    if (q.road) pencilled.road(o, q.road.pts);
    else if (q.near) pencilled.spot(o, q.near, i.args.homes ?? 12);
    else if (q.poly) pencilled.plot(o, q.poly);
    const m = q.road ? half(q.road.pts) : (q.near ?? middle({ poly: q.poly }));
    notes.push({ at: o.at(m), text: i.name });
  }
  for (const T of towns.values()) {
    const m = [0, 1].map(k => T.reduce((s, t) => s + t.m[k], 0) / T.length),
      N = [...new Set(T.map(t => t.name.replace(/\?$/, '')))];
    pencilled.spot(o, m, 0);
    notes.push({ at: o.at(m), text: (N.length > 2 ? `${N.slice(0, 2).join(', ')}, more` : N.join(', ')) + '?' });
  }
  pencilled.notes(o, notes);
}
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
export const at = (w, h) =>
  h &&
  intends(w).find(
    i =>
      (h.plot && i.args.plot === h.plot) ||
      (h.road && i.args.road === h.road) ||
      (h.field && i.args.field === h.field) ||
      (h.building && i.args.building === h.building),
  );
