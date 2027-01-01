// What a building looks like: chosen on the day it goes up, and written down as `made` (record.mjs). Everything it
// takes is on the card of its kit and in the list of signs.
//   chosen(w, b)        { at, look } for one that goes up now
//   begun(w, b)         the same as `made`, with the front of a shop if somebody is going to follow a trade in it
//   remember(w, b?)     writes it down for whatever has nothing written, and paints the signs
//   repaint(w, b)       paints its wall anew, with what is usual by now, or paints it out
//   row(w, plot, kit)   { style } of the neighbour that it has to match, or {}
//   kindOf(b)           what is sold in it: a shop is one of the kinds on its card, by its front or else by its seed
import { rng } from '../../buildings/core.mjs';
import { G } from './game.mjs';
import { dated, made, pick, throwOf } from './time.mjs';
import { fits } from './room.mjs';
import { alter, neighbour } from '../record.mjs';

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
// A bakery has a baker's front, and so a baker's sign. Which that is stands with the trade (`front`). A shop in which
// nobody has a works of their own is whatever its seed says, and that isn't written down
const frontOf = (w, b, at) => {
  const look = G.trades[b.way ?? w.firms?.[b.firm]?.way]?.front;
  if (!look || !(look in (G.kits[b.kit]?.kinds ?? {}))) return {};
  return { front: at ? { at, look } : made(G, w, strandOf(b.kit), look) };
};
export const begun = (w, b) => ({ whole: chosen(w, b), ...frontOf(w, b) });
// For one that stands and has nothing written down, in an older save or just put in the record: what it has been drawn
// with up to now, which goes by the year it was built
const stood = (w, b) => ({ at: b.built, look: b.style ?? styleFor(dated(b.built), { ...b, room: roomOf(w, b) }) });
// The same for somebody who draws it and may not write
export const looksOf = (w, b) => b.made ?? { whole: stood(w, b), sign: { at: b.built, look: signFor(w, b) } };

export const row = (w, plot, kit) => {
  const style = G.kits[kit]?.homes?.each && neighbour(w, plot, kit);
  return style ? { style } : {};
};

// Are there signs for it at all?
let painted = {};
const signed = kind => {
  if (painted.of !== G.signs) painted = { of: G.signs, kinds: new Set(Object.values(G.signs).flatMap(e => e.for)) };
  return painted.kinds.has(kind);
};
export function kindOf({ kit, seed, made: m }) {
  if (m?.front) return m.front.look;
  const kinds = G.kits[kit]?.kinds;
  if (!kinds) return kit;
  const r = dice(kit, seed);
  r();
  let left = r() * Object.values(kinds).reduce((a, q) => a + q, 0);
  for (const k in kinds) if ((left -= kinds[k]) <= 0) return k;
  return Object.keys(kinds).at(-1);
}
// What is painted on a wall today, or null. Never what somebody else in the street has; an owner's name only while they
// are here and have an open works, and on the wall of a works only its own owner's while it is open. past: for an older
// save, in which
// those that have gone had theirs too. throw: another time it may be another
export function signFor(w, b, { past = false, throw: thrown = rng(b.seed * 13 + 5)() } = {}) {
  const kind = kindOf(b);
  if (!signed(kind)) return null; // nobody paints anything on a cottage
  const works = p => !!w.parties?.[p] && Object.values(w.firms || {}).some(f => f.owner === p && f.open),
    own = w.firms?.[b.firm],
    can = Object.fromEntries(
      Object.entries(G.signs).filter(
        ([, e]) => e.for.includes(kind) && (!e.owner || (own ? own.open && own.owner === e.owner : works(e.owner))),
      ),
    );
  if (!Object.keys(can).length) return null;
  const street = w.plots[b.plot]?.on,
    not = new Set();
  for (const q of Object.values(w.buildings))
    if (q.made?.sign?.look && q !== b && (past || q.gone == null) && q.place === b.place)
      if (w.plots[q.plot]?.on === street) not.add(q.made.sign.look);
  return pick(G, w, can, `${kind} ${b.seed}`, { strand: 'building', throw: thrown, not })?.id ?? null;
}
// Writes it down for every building that has nothing written, and paints the signs: the older house had its wall
// painted first. Or only for this one, which has just gone up
export function remember(w, only) {
  const L = only ? [only] : Object.values(w.buildings).filter(b => !b.made),
    when = b => (only ? made(G, w, strandOf(b.kit)).at : b.built);
  for (const b of L) {
    b.made ??= { whole: stood(w, b), ...frontOf(w, b, b.built) };
    // Not deleted: an object that loses a field is slow to read ever after. No save has it
    if (b.style !== undefined) b.style = undefined;
  }
  // Shops and inns before the works, which have names of their own
  const last = b => (b.kit === 'shop' || b.kit === 'inn' ? 0 : 1);
  for (const b of L.sort((p, q) => last(p) - last(q) || p.built - q.built || (p.id < q.id ? -1 : 1))) {
    const look = signFor(w, b, { past: !only });
    if (look) b.made.sign = { at: when(b), look };
  }
}
export function repaint(w, b) {
  // Another trade has moved in, or nobody had written down what its front was
  const { front } = frontOf(w, b);
  const turned = front && front.look !== b.made.front?.look;
  if (turned) b.made = { ...b.made, front };
  const was = b.made.sign?.look,
    look = signFor(w, b, { throw: throwOf(w.seed, 'paint', b.id, w.t) });
  // Nothing is written of a wall on which there never was anything
  if (look || b.made.sign) b.made = { ...b.made, sign: made(G, w, 'building', look) };
  if (turned || was !== b.made.sign?.look) alter(w, b.id, {}, 'the wall painted anew');
}
