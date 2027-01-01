// What is made anew, and when: docs/design/35-time.md, "How a thing changes". Once a month, last of all. Nothing else
// gives a wall another sign or a road another surface, and whatever does it chooses what is usual by then
// (core/time.mjs), so that the years show where something was renewed and nowhere else.
//   a sign    after its life, when the building has changed hands, and when a works has shut or opened
//   a road    between two towns, when as much of it has been mended as there is of it
import * as R from '../record.mjs';
import { G } from '../core/game.mjs';
import { choose, life, made } from '../core/time.mjs';
import { repaint } from '../core/looks.mjs';

const lives = new WeakMap(); // only a memory: months that a sign lasts
// A sign is painted so many months after the last time, and if nobody wrote down when that was, as if it had always
// been
const worn = (w, b) => {
  const s = b.made.sign;
  let lasts = lives.get(s);
  if (!lasts) lives.set(s, (lasts = Math.round(12 * life(G, w, 'sign', b.id, s.at))));
  const [year, month] = w.starts ?? [1904, 3],
    age = year * 12 + month - 1 + w.t - Math.round(s.at * 12);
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
  }
}
export const NEW_KEEPER = 'taken by a new keeper';

// So much of what is wrong with a road has been put back this month. What it is laid with changes only when that comes
// to
// the whole of it, and then in the country, and in the towns where it was laid with the same
const JOB = { metalled: 'hard road', track: 'lane' };
export function mended(w, l, part, still) {
  l.mended = (l.mended ?? 0) + part;
  if (l.mended < 1) return;
  l.mended -= 1;
  if (still) return; // the years before the first day: whatever lies there has been laid by then
  const was = l.surface,
    got = choose(G, w, JOB[l.mode] ?? 'road', l.id);
  if (!got) return; // nothing can be had to lay it with: it goes on being mended with what there is
  l.surface = got.id;
  l.made = made(G, w, 'streets', got.id);
  for (const s of Object.values(w.streets))
    if (s.road === l.id && s.gone == null && s.surface === was) Object.assign(s, { surface: got.id, made: l.made });
}
