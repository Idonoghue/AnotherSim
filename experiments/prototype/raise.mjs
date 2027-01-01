// From the record to a model. The baker and the live view both call this, so a building looks the same however it got
// there.
// Browser-safe and repeatable: the same record gives the same triangles.
import { Scene } from '../buildings/core.mjs';
import { read, turn } from '../buildings/lots.mjs';
import { KITS, ADDED, make, strandOf, styleFor } from './kits/index.mjs';
import { date } from './record.mjs';
import { G } from './core/game.mjs';
import { dated, made } from './core/time.mjs';
import { sub, add, unit, left, mixp, dist, inPoly, toSeg } from '../buildings/parcels.mjs';
import { facing } from './kits/market-plan.mjs';
import { setting } from './kits/weather.mjs';
import { glazeAll } from './kits/panes.mjs';
import { worksSign } from './kits/blank.mjs';
import { signFor, signNo, hemmed } from './kits/signs.mjs';
import { atan2, cos, sin } from './core/sums.mjs';

// Old kits that stand in until the period one exists. raise() says so in `stand`, so nobody mistakes one for the real
// thing.
export const STAND = {
  cottage: 'house',
  villa: 'house',
  terrace: 'rowhouses',
  shop: 'shops',
  inn: 'walkup',
  church: 'walkup',
  school: 'walkup',
  station: 'factory',
  mill: 'factory',
  pit: 'factory',
  kiln: 'factory',
  foundry: 'factory',
  brewery: 'factory',
  farmyard: 'house',
  barn: 'factory',
  market: 'park',
};
// How big the period kit will be, street side first, so plots cut before it exists still suit it.
export const PLAN = {
  cottage: [12, 26],
  villa: [18, 30],
  terrace: [24, 25],
  shop: [10, 24],
  inn: [18, 28],
  church: [32, 46],
  school: [36, 40],
  station: [60, 24],
  mill: [80, 55],
  pit: [110, 80],
  kiln: [60, 50],
  foundry: [50, 40],
  brewery: [38, 34],
  farmyard: [60, 54],
  barn: [24, 20],
  common: [8, 10],
  market: [45, 45],
};
export const kitFor = kit => (KITS[kit] ? kit : STAND[kit]);

// How many homes a building of this kit and size holds. The kit says, if it knows.
export const homesIn = (kit, W, D) =>
  ADDED[kit]?.homes
    ? Math.round(ADDED[kit].homes(W, D, {}))
    : { cottage: 1, villa: 1, shop: 1, terrace: Math.max(2, Math.round(W / 4.9)) }[kit] || 0;

const inside = (poly, a, b, tol) => {
  const n = Math.ceil(dist(a, b) / 1.5);
  for (let i = 0; i <= n; i++) {
    const q = mixp(a, b, i / n);
    if (!inPoly(poly, q) && !poly.some((p, j) => toSeg(q, p, poly[(j + 1) % poly.length]) < tol)) return false;
  }
  return true;
};
// For a kit that spreads over the whole of its plot (whole): the box round the plot, squared to its longest street
// front or turned as the kit says.
const round = (poly, a) => {
  const c = cos(a),
    n = sin(a),
    X = poly.map(([x, y]) => x * c + y * n),
    Y = poly.map(([x, y]) => y * c - x * n),
    x0 = Math.min(...X),
    y0 = Math.min(...Y),
    W = Math.max(...X) - x0,
    D = Math.max(...Y) - y0,
    at = (u, v) => [(x0 + u) * c - (y0 + v) * n, (x0 + u) * n + (y0 + v) * c];
  return { at: at(0, 0), a, W, D, Q: [at(0, 0), at(W, 0), at(W, D), at(0, D)] };
};
// The biggest rectangle for this kit that faces a street and stays inside the plot, or null. poly: counter-clockwise,
// any frame. Use it before choosing a kit for a plot.
export function fits(kit, poly, street) {
  const k = kitFor(kit);
  if (!k) throw Error(`no kit called ${kit}`);
  if (ADDED[k]?.whole)
    return round(poly, typeof ADDED[k].whole === 'function' ? ADDED[k].whole(poly, street) : facing(poly, street));
  const [KW, KD] = (k !== kit && PLAN[kit]) || KITS[k].slice(1),
    [least, most] = ADDED[k] ? ADDED[k].stretch || [0.75, 1.25] : k !== kit ? [0.75, 1.25] : [0.5, 1.25];
  let best = null;
  for (const run of read(poly, street))
    for (const l of run.legs) {
      const L = dist(l[0], l.at(-1));
      if (L < KW * least) continue;
      const d = unit(sub(l.at(-1), l[0])),
        n = left(d),
        back = p => (p[0] - l[0][0]) * n[0] + (p[1] - l[0][1]) * n[1],
        bow = Math.max(0, ...l.map(back)),
        deep = Math.max(...poly.map(back)) + 0.11 - bow; // beyond it there is nothing of the plot
      for (let D = KD * most; D >= KD * least; D -= 0.5) {
        if (D > deep) continue;
        for (let W = Math.min(L, KW * most); W >= KW * least; W -= 0.5) {
          if (best && W * D <= best.W * best.D) break;
          for (let t = 0; t <= L - W + 0.01; t += Math.max(0.5, (L - W) / 8)) {
            const p = add(add(l[0], d, t), n, bow),
              e = add(p, d, W),
              Q = [p, e, add(e, n, D), add(p, n, D)];
            if (
              Q.every(q => inPoly(poly, q) || poly.some((p, j) => toSeg(q, p, poly[(j + 1) % poly.length]) < 0.1)) &&
              Q.every((q, i) => inside(poly, q, Q[(i + 1) % 4], 0.1))
            ) {
              best = { at: p, a: atan2(d[1], d[0]), W, D, Q };
              break;
            }
          }
        }
      }
    }
  return best;
}

// ---- What a building looks like: chosen on the day it goes up, and written down (`made` in record.mjs)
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
// For one that goes up now: what is usual by now, or `style` if that can still be made
export const chosen = (w, b) => made(G, w, strandOf(b.kit), styleFor(w, { ...b, room: roomOf(w, b), like: b.style }));
// For one that stands and has nothing written down, in an older save or just put in the record: what it has been drawn
// with up to now, which goes by the year it was built
const stood = (w, b) => ({ at: b.built, look: b.style ?? styleFor(dated(b.built), { ...b, room: roomOf(w, b) }) });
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
// A kit marked poly: true in ADD also gets the plot's true outline: st.site = { poly, street, at, a } in the place's
// frame, and st.outline = the same corners in the kit's own frame, where parts of it may lie outside 0..W by 0..D
// unless the kit is marked whole.
// { s, kit, stand, height, ...fits }. The model is in the PLACE's own frame (region minus place.at), with z = 0 at the
// plot's floor. lod: { leaves, thin } as in core.mjs.
export function raise(w, id, lod) {
  const b = w.buildings[id];
  if (!b) throw Error(`no building called ${id}`);
  const p = w.plots[b.plot],
    [ox, oy] = w.places[b.place].at,
    kit = kitFor(b.kit);
  if (!kit) throw Error(`no kit called ${b.kit}`);
  const poly = p.poly.map(([x, y]) => [x - ox, y - oy]),
    f = fits(b.kit, poly, p.street);
  if (!f) throw Error(`${b.kit} does not fit ${b.plot}`);
  const own = ADDED[kit]?.poly && {
      site: { poly, street: p.street, at: f.at, a: f.a, seed: b.seed },
      outline: poly.map(([x, y]) => {
        const c = cos(f.a),
          n = sin(f.a),
          u = x - f.at[0],
          v = y - f.at[1];
        return [u * c + v * n, v * c - u * n];
      }),
    },
    s = Object.assign(new Scene(), lod);
  s.info = {};
  // p.join: does a wall touch the neighbour's, left and right as seen from the street
  // It is told when it was made and how long it has stood, never today's year: or it would change overnight with the
  // year
  const stands = Math.max(0, date(w).year - b.built),
    look = b.made ?? { whole: stood(w, b), sign: { look: signFor(w, b) } },
    sign = signNo(look.sign?.look),
    [l, r] = p.join || [false, false];
  const height = make(
    s,
    kit,
    b.seed,
    {
      age: Math.min(0.9, Math.max(0.05, stands / 80)),
      ...b.state,
      year: b.built,
      built: b.built,
      stands,
      style: look.whole.look,
      made: look,
      mid: l && r,
      first: !l,
      sign,
      hemmed: hemmed(w, b, f),
      ...setting(p.poly, f.a) /* which way it faces, how damp and sooty the spot is: kits/weather.mjs */,
      ...own,
    },
    f.W,
    f.D,
  );
  if (['mill', 'pit', 'kiln', 'foundry', 'brewery'].includes(b.kit)) worksSign(s, sign, f.a);
  glazeAll(s, kit);
  turn(s, f.at, f.a);
  return { s, kit, stand: kit !== b.kit, height, ...f };
}
