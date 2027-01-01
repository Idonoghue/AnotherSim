// The card of every kit. What a card has to hold lies in four places today: CARDS in kits/cards.mjs (for, homes,
// styles)
// and ADD beside the drawing (size, stretch), HOUSE in sim/index.mjs (cost), LAST in kits/years.mjs (settles), and the
// names of kits all over the game (is).
import { ADDED } from '../../kits/index.mjs';
import { CARDS } from '../../kits/cards.mjs';
import { HOUSE } from '../../sim/index.mjs';
import { LAST } from '../../kits/years.mjs';
const IS = { school: ['school'], church: ['church'], station: ['station'], market: ['market'], common: ['pump'] };

/** @type {import('../../contracts').Table<import('../../contracts').Card>} */
export default Object.fromEntries(
  Object.entries(CARDS).map(([id, card]) => {
    const h = HOUSE[id],
      k = ADDED[id];
    return [
      id,
      {
        size: [k.W, k.D],
        ...(k.stretch ? { stretch: k.stretch } : {}),
        ...(k.whole ? { whole: true } : {}),
        ...(IS[id] ? { is: IS[id] } : {}),
        .../** @type {any} */ (card),
        ...(h ? { cost: { work: h.work, brick: h.brick, other: h.other } } : {}),
        ...(LAST[id] != null ? { settles: LAST[id] } : {}),
      },
    ];
  }),
);
