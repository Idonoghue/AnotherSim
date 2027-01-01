// The card of every kit. What a card has to hold lies in four places today: ADD beside the drawing (size, stretch,
// homes), HOUSE in sim/index.mjs (cost), LAST in kits/years.mjs (settles) and the names of kits all over the game (is).
import { ADD as homes } from '../../kits/homes.mjs';
import { ADD as works } from '../../kits/works.mjs';
import { HOUSE } from '../../sim/index.mjs';
import { LAST } from '../../kits/years.mjs';
const IS = { school: ['school'], church: ['church'], station: ['station'], market: ['market'], common: ['pump'] },
  HOMES = new Set(Object.keys(homes)),
  // Which look a building gets is worked out from its year each time it is drawn, and in two ways: pick() in
  // kits/homes-parts.mjs takes any whose years are within three of it, pickStyle() in buildings/walkup.mjs lets
  // fashions come and go. As windows they are these. It should be chosen once, and written down
  years = (id, [a, b], nth) => {
    // Once all of them are over, pick() takes the first in the list of those that ended last. Hence the thousandths
    if (HOMES.has(id)) {
      const end = b + 3 + (9 - nth) / 1000;
      return { from: a - 3, usual: a - 3, fading: end, until: end };
    }
    const soft = Math.max(4, (b - a) * 0.2);
    return { from: a, usual: a + soft, fading: b - soft, until: b, seldom: 0.25 };
  };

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
        styles: Object.fromEntries(
          Object.entries(k.styles).map(([n, q], i) => [
            n,
            {
              years: years(id, q.built, i),
              often: q.odds ?? q.w ?? 1,
              ...(q.min ? { front: q.min } : {}),
              ...(q.deep && !HOMES.has(id) ? { deep: q.deep } : {}),
            },
          ]),
        ),
        ...(LAST[id] != null ? { settles: LAST[id] } : {}),
      },
    ];
  }),
);
