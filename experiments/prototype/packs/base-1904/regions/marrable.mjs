// The region of 1904. The ground stays code (its hills are three formulas and a shelf under Stennet), and the rest is
// what world/region.mjs, world/sites.mjs and world/make.mjs are told today.
import * as G from '../../../world/region.mjs';
import { GIVEN } from '../../../world/sites.mjs';

/** @type {import('../../../contracts').Region} */
export default {
  name: 'The Marrable Country',
  size: [G.BOUNDS[2], G.BOUNDS[3]],
  river: { line: G.river, wide: G.RIVER_W, weir: G.WEIR_X },
  brook: G.brook,
  rail: G.RAIL,
  ground: { height: G.height, water: G.water, wet: G.wet, marsh: G.marsh, woods: G.woods },
  places: Object.fromEntries(
    Object.entries(GIVEN).map(([id, { name, homes, shops, town, mix, station }]) => [
      id,
      { name, at: G.CENTRES[id], homes, shops, town, mix, station },
    ]),
  ),
  roads: [
    ['marrable', 'holm', 'road'],
    ['marrable', 'stennet', 'road'],
    ['marrable', 'gant', 'marsh'],
    ['marrable', 'cray', 'road'],
    ['marrable', 'lowmere', 'road'],
    ['lowmere', 'gant', 'track'],
    ['holm', 'stennet', 'track'],
  ],
};
