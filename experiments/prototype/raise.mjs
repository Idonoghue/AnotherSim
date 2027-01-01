// From the record to a model. The baker and the live view both call this, so a building looks the same however it got
// there.
// Browser-safe and repeatable: the same record gives the same triangles.
import { Scene } from '../buildings/core.mjs';
import { read, turn } from '../buildings/lots.mjs';
import { KITS, ADDED, make } from './kits/index.mjs';
import { date } from './record.mjs';
import { looksOf } from './core/looks.mjs';
import { fits } from './core/room.mjs';
import { sub, add, unit, left, mixp, dist, inPoly, toSeg } from '../buildings/parcels.mjs';
import { setting } from './kits/weather.mjs';
import { glazeAll } from './kits/panes.mjs';
import { worksSign } from './kits/blank.mjs';
import { signNo, hemmed } from './kits/signs.mjs';
import { atan2, cos, sin } from './core/sums.mjs';
export { join } from './kits/index.mjs'; // for workers

// A kit marked poly: true in ADD also gets the plot's true outline: st.site = { poly, street, at, a } in the place's
// frame, and st.outline = the same corners in the kit's own frame, where parts of it may lie outside 0..W by 0..D
// unless the kit is marked whole.
// { s, kit, height, ...fits }. The model is in the PLACE's own frame (region minus place.at), with z = 0 at the
// plot's floor. lod: { leaves, thin } as in core.mjs.
export function raise(w, id, lod) {
  const b = w.buildings[id];
  if (!b) throw Error(`no building called ${id}`);
  const p = w.plots[b.plot],
    [ox, oy] = w.places[b.place].at,
    kit = b.kit,
    turned = ADDED[kit]?.whole;
  if (!KITS[kit]) throw Error(`no kit called ${kit}`);
  const poly = p.poly.map(([x, y]) => [x - ox, y - oy]),
    f = fits(kit, poly, p.street, typeof turned === 'function' ? turned(poly, p.street) : undefined);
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
    look = looksOf(w, b),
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
  return { s, kit, height, ...f };
}
