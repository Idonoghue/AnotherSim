// The region of 1904. The ground stays code (its hills are three formulas and a shelf under Stennet): world/region.mjs.
import * as G from '../../../world/region.mjs';

const at = G.CENTRES;
/** @type {import('../../../contracts').Region} */
export default {
  name: 'The Marrable Country',
  size: [G.BOUNDS[2], G.BOUNDS[3]],
  river: { line: G.river, wide: G.RIVER_W, weir: G.WEIR_X },
  brook: G.brook,
  rail: G.RAIL,
  ground: { height: G.height, water: G.water, wet: G.wet, marsh: G.marsh, woods: G.woods },
  places: {
    marrable: {
      name: 'Marrable',
      at: at.marrable,
      homes: 402,
      shops: 170,
      town: { market: 169, rows: 165, villas: 68 },
      spare: ['kiln'],
    },
    holm: {
      name: 'Holm Weir',
      at: at.holm,
      homes: 208,
      shops: 95,
      mix: { terrace: 0.72, villa: 0.04 },
      spare: ['kiln'],
      hand: 'falk',
    },
    stennet: {
      name: 'Stennet',
      at: at.stennet,
      homes: 66,
      shops: 60,
      mix: { terrace: 0.78, villa: 0 },
      spare: [],
      hand: 'falk',
    },
    gant: {
      name: "Gant's End",
      at: at.gant,
      homes: 70,
      shops: 60,
      mix: { terrace: 0.4, villa: 0.06 },
      spare: ['foundry'],
      station: true,
      hand: 'amsel',
    },
    cray: {
      name: 'Cray',
      at: at.cray,
      homes: 58,
      shops: 55,
      mix: { terrace: 0.22, villa: 0.06 },
      spare: [],
      hand: 'amsel',
    },
    lowmere: {
      name: 'Lowmere',
      at: at.lowmere,
      homes: 38,
      shops: 55,
      mix: { terrace: 0.25, villa: 0.05 },
      spare: ['foundry'],
      hand: 'amsel',
    },
  },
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
