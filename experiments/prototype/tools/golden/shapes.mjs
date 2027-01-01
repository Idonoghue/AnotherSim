// raise() for every kit: several of its kind, in several years and states, and as the light models are made.   node
// tools/golden/shapes.mjs <0 to 5>, a sixth of the kits each
// Also what a building goes through while it is going up and coming down (life/building.mjs).
import { load } from '../../world/make.mjs';
import { raise } from '../../raise.mjs';
import { lookOf } from '../../record.mjs';
import { half } from '../../life/building.mjs';
import { packMesh } from '../../../buildings/gpu-worker.mjs';
import * as land from '../../../buildings/land.mjs';
import { copy, hash, say, done } from './common.mjs';

const sixth = +(process.argv[2] || 0);
const w = copy(await load(1));
const kits = {};
for (const b of Object.values(w.buildings)) (kits[b.kit] ||= []).push(b);
const packed = s => {
  const m = packMesh(s);
  return hash(new Uint8Array(m.buf), m.mats, m.lo, m.hi, s.masses ?? null, s.lamps ?? null, s.info ?? null);
};

// name: [month of the game, what is written into the state, years its walls stand already, and how light it is made]
const HOUSE = {
  new: [0, { settled: 0 }, 0],
  'five years on': [60, { settled: 5 }, 5],
  old: [120, { settled: 60 }, 60],
  'as it is': [0, {}],
  empty: [0, { empty: 1 }],
  neglected: [24, { empty: 4, vac: true }],
  'in bad repair': [36, { empty: 8, vac: true, ruin: 1 }],
  'falling down': [60, { empty: 12, vac: true, ruin: 2 }],
  light: [0, {}, null, { thin: 0.25, leaves: 0.3 }],
};
const WORKS = { ...HOUSE, idle: [0, { work: 0 }], 'half at work': [0, { work: 0.5 }] };
const MORE = {
  shop: { shut: [0, { shut: true }] },
  school: { shut: [0, { shut: true }] },
  church: { 'with a window': [0, { window: 1905 }] },
  market: { empty: [0, { filled: 0 }], half: [0, { filled: 0.5 }], full: [0, { filled: 1 }] },
};
// A row, a farm and a cottage out in the fields match what is beside them (world/make.mjs, land.mjs)
const given = b => ['terrace', 'farmyard', 'common'].includes(b.kit) || (b.kit === 'cottage' && !!w.plots[b.plot].far);
const AT_WORK = new Set(['mill', 'pit', 'kiln', 'foundry', 'brewery', 'farmyard', 'barn']);

for (const [n, kit] of Object.keys(kits).sort().entries()) {
  if (n % 6 !== sixth) continue;
  const L = kits[kit];
  // The first, one from the middle and the last; and the first with another seed, for the kits there is only one of
  const some = [...new Set([L[0], L[L.length >> 1], L.at(-1)])];
  for (const [i, b] of [...some.map(b => [b.id, b]), ['another', { ...copy(L[0]), seed: L[0].seed + 1234 }]]) {
    const was = w.buildings[b.id];
    const looks = Object.entries({ ...(AT_WORK.has(kit) ? WORKS : HOUSE), ...MORE[kit] });
    for (const [name, [t, state, age, lod]] of looks) {
      // every look for one of them, the plain ones for all
      if (i !== L[0].id && ['five years on', 'neglected', 'half at work', 'empty'].includes(name)) continue;
      w.t = t;
      w.buildings[b.id] = {
        ...copy(b),
        state: { ...b.state, ...state },
        ...(age != null ? { built: 1904 + Math.floor((t + 2) / 12) - age } : {}),
        // built in another year, or by another seed, it was made with another look, unless somebody gave it one
        ...(age != null || i === 'another' ? { made: undefined, style: given(b) ? lookOf(b) : undefined } : {}),
      };
      try {
        const r = raise(w, b.id, lod);
        say(
          `${kit} ${i} ${name}`,
          r.s.n,
          'triangles',
          packed(r.s),
          hash([r.height, r.at, r.a, r.W, r.D, r.Q]),
          r.stand ? 'a stand-in' : '',
        );
        // common: nobody ever builds one, and half() never comes to an end with it
        if (name !== 'new' || i !== L[0].id || kit === 'common') continue;
        const p = w.plots[b.plot];
        const at = w.places[b.place].at;
        const plot = { poly: p.poly.map(([x, y]) => [x - at[0], y - at[1]]), street: p.street };
        const foot = land.footing(r.s);
        for (const part of [0.02, 0.15, 0.4, 0.7, 0.95])
          for (const down of [false, true])
            say(
              `${kit} ${i} ${down ? 'coming down' : 'going up'} ${part}`,
              packed(half(r.s, foot, plot, part, { seed: b.seed, down }).s),
            );
      } catch (e) {
        say(`${kit} ${i} ${name}`, 'ERROR', e.message);
      }
    }
    w.buildings[b.id] = was;
  }
}
done();
