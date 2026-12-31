// The picture's feed (contracts/picture.d.ts) made from the world of today, and a world with nothing in it but the
// feed. If raise() draws the same out of the second, the feed is enough.
import { ways } from '../../sim/index.mjs';
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const all = (T, keys) => Object.fromEntries(Object.entries(T).map(([id, o]) => [id, pick(o, keys)]));

/** @returns {import('../../contracts').Feed} */
export const feed = (w, D = ways(w)) => ({
  ground: /** @type {any} */ (null), // the region's: see ground.mjs
  places: w.places,
  roads: w.roads,
  streets: w.streets,
  fields: w.fields,
  things: w.things,
  plots: all(w.plots, ['id', 'place', 'poly', 'street', 'floor', 'on', 'join', 'gone', 'far']),
  stands: all(w.buildings, ['id', 'plot', 'place', 'kit', 'seed', 'built', 'style', 'state', 'use', 'gone']),
  rising: w.econ.sites.map(s => ({
    ...pick(s, ['id', 'kind', 'plot', 'kit', 'road', 'seed']),
    part: 1 - s.work / (s.workAll || 1),
    hands: s.at || 0,
  })),
  trading: [
    ...new Set(
      Object.values(w.firms)
        .filter(f => f.open)
        .map(f => f.owner),
    ),
  ],
  carts: Object.entries(w.econ.moved).map(([k, tonnes]) => {
    const [from, to, good] = k.split('>');
    const at = p => (p === 'outside' ? w.econ.gate : p);
    return { from, to, good, tonnes, by: D[at(from)][at(to)].via };
  }),
  when: { year: 1904 + Math.floor((w.t + 2) / 12), month: ((w.t + 2) % 12) + 1 },
  since: n => w.log.slice(n),
});
export const stub = f => ({
  t: (f.when.year - 1904) * 12 + f.when.month - 3,
  places: f.places,
  plots: f.plots,
  buildings: f.stands,
  parties: Object.fromEntries(f.trading.map(id => [id, {}])),
  firms: Object.fromEntries(f.trading.map(id => [id, { owner: id, open: true }])),
});
