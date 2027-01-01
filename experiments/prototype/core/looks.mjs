// What a building looks like: chosen on the day it goes up, and written down as `made` (record.mjs). Everything it
// takes is on the card of its kit and in the list of signs.
//   chosen(w, b)        { at, look } for one that goes up now
//   remember(w, b?)     writes it down for whatever has nothing written, and paints the signs
//   row(w, plot, kit)   { style } of the neighbour that it has to match, or {}
//   kindOf(b)           what is sold in it: a shop is one of the kinds on its card, by its seed
import { rng } from '../../buildings/core.mjs';
import { G } from './game.mjs';
import { dated, made, pick } from './time.mjs';
import { fits } from './room.mjs';
import { neighbour } from '../record.mjs';

const strandOf = kit => G.jobs[G.kits[kit]?.for]?.strand ?? 'building';
// The first throw a drawing makes is for its style, and the second for what a shop sells. They still make them, so that
// all that comes after falls as it always has
const dice = (kit, seed) => rng(seed * 101 + kit.length * 7);

// Which of its styles a building gets that goes up in w, by its seed and its room. room() -> [W, D], asked only if a
// style needs so much. like: what it has to match
export function styleFor(w, { kit, seed, room, like }) {
  const styles = G.kits[kit]?.styles;
  if (!styles) return undefined;
  const wants = s => {
    const { front, deep } = styles[s];
    if (!front && !deep) return true;
    const [W, D] = room();
    return W >= (front ?? 0) && D >= (deep ?? 0);
  };
  const how = { strand: strandOf(kit), throw: dice(kit, seed)(), fits: wants, like };
  // Nothing for it: it is older than any of them
  return pick(G, w, styles, `${kit} ${seed}`, how)?.id ?? Object.keys(styles)[0];
}
const roomOf = (w, b) => () => {
  const p = w.plots[b.plot],
    [x0, y0] = w.places[p.place].at,
    f = fits(
      b.kit,
      p.poly.map(([x, y]) => [x - x0, y - y0]),
      p.street,
    );
  return f ? [f.W, f.D] : [Infinity, Infinity];
};
// What is usual by now, or `style` if that can still be made
export const chosen = (w, b) => made(G, w, strandOf(b.kit), styleFor(w, { ...b, room: roomOf(w, b), like: b.style }));
// For one that stands and has nothing written down, in an older save or just put in the record: what it has been drawn
// with up to now, which goes by the year it was built
const stood = (w, b) => ({ at: b.built, look: b.style ?? styleFor(dated(b.built), { ...b, room: roomOf(w, b) }) });
// The same for somebody who draws it and may not write
export const looksOf = (w, b) => b.made ?? { whole: stood(w, b), sign: { at: b.built, look: signFor(w, b) } };

export const row = (w, plot, kit) => {
  const style = G.kits[kit]?.homes?.each && neighbour(w, plot, kit);
  return style ? { style } : {};
};

export function kindOf({ kit, seed }) {
  const kinds = G.kits[kit]?.kinds;
  if (!kinds) return kit;
  const r = dice(kit, seed);
  r();
  let left = r() * Object.values(kinds).reduce((a, q) => a + q, 0);
  for (const k in kinds) if ((left -= kinds[k]) <= 0) return k;
  return Object.keys(kinds).at(-1);
}
// What is painted on the wall of a building that has just gone up, or null. Never what somebody in the street has
// already, and those that have gone still count; an owner's name only while they are here and have an open works. It is
// asked once: a sign that has been painted stays
export function signFor(w, b) {
  const kind = kindOf(b),
    works = p => !!w.parties?.[p] && Object.values(w.firms || {}).some(f => f.owner === p && f.open),
    can = Object.fromEntries(
      Object.entries(G.signs).filter(([, e]) => e.for.includes(kind) && (!e.owner || works(e.owner))),
    );
  if (!Object.keys(can).length) return null;
  const street = w.plots[b.plot]?.on,
    not = new Set();
  for (const q of Object.values(w.buildings))
    if (q.made?.sign && q !== b && q.place === b.place && (q.kit === 'shop' || q.kit === 'inn'))
      if (w.plots[q.plot]?.on === street) not.add(q.made.sign.look);
  return pick(G, w, can, `${kind} ${b.seed}`, { strand: 'building', throw: rng(b.seed * 13 + 5)(), not })?.id ?? null;
}
// Writes it down for every building that has nothing written, and paints the signs: the older house had its wall
// painted first. Or only for this one, which has just gone up
export function remember(w, only) {
  const L = only ? [only] : Object.values(w.buildings).filter(b => !b.made),
    when = b => (only ? made(G, w, strandOf(b.kit)).at : b.built);
  for (const b of L) {
    b.made ??= { whole: stood(w, b) };
    // Not deleted: an object that loses a field is slow to read ever after. No save has it
    if (b.style !== undefined) b.style = undefined;
  }
  // Shops and inns before the works, which have names of their own
  const last = b => (b.kit === 'shop' || b.kit === 'inn' ? 0 : 1);
  for (const b of L.sort((p, q) => last(p) - last(q) || p.built - q.built || (p.id < q.id ? -1 : 1))) {
    const look = signFor(w, b);
    if (look) b.made.sign = { at: when(b), look };
  }
}
