// All goods, from today's list. As data, a line each, they would read
//   "beer": { "price": 6, "travels": "heavy", "bought": 0.15, "swings": 0.3 }
import { GOODS, EATS } from '../../../../docs/design/models/goods-1900.mjs';
// What people buy in shops stands in sim/index.mjs (BASKET, TOWNONLY, EXTRA, bread), and how a price follows the times
// too (CYCLE). Neither can be got at from outside, so they are written down again here
const SHOPS = 'butter sugar meat beer boots clothes furniture print glass soap ice gas bread'.split(' '),
  MORE = { milk: 0.08 },
  SWINGS = {
    cloth: 1,
    clothes: 0.8,
    flax: 0.7,
    cotton: 0.7,
    wool: 0.7,
    castings: 1.1,
    iron: 1.2,
    steel: 1.2,
    coal: 0.8,
    brick: 0.8,
    machines: 1.1,
    planks: 0.8,
    grain: 0.25,
    bread: 0.2,
    beer: 0.3,
  };

/** @type {import('../../contracts').Table<import('../../contracts').Good>} */
export default Object.fromEntries(
  Object.entries(/** @type {any} */ (GOODS)).map(([id, [price, travels]]) => {
    const bought = MORE[id] ?? (SHOPS.includes(id) ? EATS[id] : undefined);
    return [id, { price, travels, ...(bought ? { bought } : {}), ...(SWINGS[id] ? { swings: SWINGS[id] } : {}) }];
  }),
);
