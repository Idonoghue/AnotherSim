// The land of the Marrable Country with four to five times as many people on it, most of them in one dense town. Made
// to see what the game can bear.
import marrable from './marrable.mjs';

const { places } = marrable;
/** @type {import('../../../contracts').Region} */
export default {
  ...marrable,
  name: 'The Marrable Country, crowded',
  places: {
    marrable: {
      ...places.marrable,
      homes: 3000,
      shops: 420,
      town: { market: 700, rows: [480, 440, 440, 400, 400], villas: 140 },
      spare: ['kiln', 'foundry', 'foundry'],
    },
    holm: { ...places.holm, homes: 520, shops: 150, mix: { terrace: 0.55, villa: 0.04 } },
    stennet: { ...places.stennet, homes: 220, shops: 80, mix: { terrace: 0.6, villa: 0 }, spare: ['foundry'] },
    gant: { ...places.gant, homes: 330, shops: 110, spare: ['foundry', 'kiln'] },
    cray: { ...places.cray, homes: 190, shops: 80, spare: ['foundry'] },
    lowmere: { ...places.lowmere, homes: 190, shops: 80 },
  },
};
