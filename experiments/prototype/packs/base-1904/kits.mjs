// The card of every kit: all that rules, land and the core know of it. Size, stretch and what it is for stand beside
// its
// drawing (ADD in kits/homes.mjs and works.mjs), and so do its styles; what it costs stands here.
import { ADD as homes } from '../../kits/homes.mjs';
import { ADD as works } from '../../kits/works.mjs';
import { KINDS } from '../../kits/homes-shop.mjs';
import { LAST } from '../../kits/years.mjs';

const IS = { school: ['school'], church: ['church'], station: ['station'], market: ['market'], common: ['pump'] };
// Months of work, tonnes of brick, pounds of timber, slate and glass from Outside. A works' follows from its trade
const COST = {
  cottage: { work: 24, brick: 30, other: 25 },
  villa: { work: 70, brick: 85, other: 110 },
  terrace: { work: 84, brick: 105, other: 85, homes: 4 },
  shop: { work: 34, brick: 40, other: 40 },
  inn: { work: 60, brick: 75, other: 80 },
  church: { work: 300, brick: 400, other: 300 },
  school: { work: 220, brick: 280, other: 200 },
};
// A style's years stand in its table as `built: [from, to]`. Two tables mean two things by it, as those who wrote them
// chose: a house may come three years sooner or later and all are equally likely meanwhile; a works' style comes and
// goes, a quarter as likely at both ends. As windows (Years in contracts/time.d.ts) they are these.
const years = (id, [a, b], nth) => {
  // Once all of them are over, the first in the list of those that ended last comes back. Hence the thousandths
  if (homes[id]) {
    const end = b + 3 + (9 - nth) / 1000;
    return { from: a - 3, usual: a - 3, fading: end, until: end };
  }
  const soft = Math.max(4, (b - a) * 0.2);
  return { from: a, usual: a + soft, fading: b - soft, until: b, seldom: 0.25 };
};

/** @type {import('../../contracts').Table<import('../../contracts').Card>} */
export default Object.fromEntries(
  Object.entries({ ...homes, ...works }).map(([id, k]) => [
    id,
    {
      size: [k.W, k.D],
      ...(k.stretch ? { stretch: k.stretch } : {}),
      ...(k.whole ? { whole: true } : {}),
      for: /** @type {any} */ (k.uses[0]),
      ...(IS[id] ? { is: IS[id] } : {}),
      ...(k.homes ? { homes: id === 'terrace' ? { each: 4.9 } : 1 } : {}),
      ...(COST[id] ? { cost: COST[id] } : {}),
      ...(id === 'shop' ? { kinds: KINDS } : {}),
      styles: Object.fromEntries(
        Object.entries(k.styles).map(([n, q], i) => [
          n,
          {
            years: years(id, q.built, i),
            often: q.odds ?? q.w ?? 1,
            ...(q.min ? { front: q.min } : {}),
            // in a house's table `deep` is how deep the house is, and not what it needs
            ...(q.deep && !homes[id] ? { deep: q.deep } : {}),
          },
        ]),
      ),
      ...(LAST[id] != null ? { settles: LAST[id] } : {}),
    },
  ]),
);
