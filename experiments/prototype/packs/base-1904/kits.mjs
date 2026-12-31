// The card of every kit. What a card has to hold lies in four places today: ADD beside the drawing (size, stretch,
// homes), HOUSE in sim/index.mjs (cost), LAST in kits/years.mjs (settles) and the names of kits all over the game (is).
import { ADD as homes } from '../../kits/homes.mjs';
import { ADD as works } from '../../kits/works.mjs';
import { HOUSE } from '../../sim/index.mjs';
import { LAST } from '../../kits/years.mjs';
const IS = { school: ['school'], church: ['church'], station: ['station'], market: ['market'], common: ['pump'] },
  STYLES = ['terrace']; // the only one that stands in rows

/** @type {import('../../contracts').Table<import('../../contracts').Card>} */
export default Object.fromEntries(
  Object.entries({ ...homes, ...works }).map(([id, k]) => {
    const h = HOUSE[id];
    return [
      id,
      {
        size: [k.W, k.D],
        ...(k.stretch ? { stretch: k.stretch } : {}),
        ...(k.whole ? { whole: true } : {}),
        for: /** @type {any} */ (k.uses[0]),
        ...(IS[id] ? { is: IS[id] } : {}),
        ...(k.homes ? { homes: id === 'terrace' ? { each: 4.9 } : 1 } : {}),
        ...(h ? { cost: { work: h.work, brick: h.brick, other: h.other } } : {}),
        ...(STYLES.includes(id)
          ? { styles: Object.fromEntries(Object.entries(k.styles).map(([n, s]) => [n, s.built])) }
          : {}),
        ...(LAST[id] != null ? { settles: LAST[id] } : {}),
      },
    ];
  }),
);
