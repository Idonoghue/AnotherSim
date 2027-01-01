// All trades and diggings. What a tonne takes of each good is general knowledge. How much work it takes isn't known for
// most, but the census says what part of the value of its goods a trade paid in wages, and how many hands a works had.
// So that part is given here, and the months of work follow from it, at 5.4 pounds a month.
//   [what it makes, what a tonne takes, what comes of it besides, the census or [part, hands] from memory, its kit, and
//   the kit for fewer than 16 hands]
import GOODS from './goods.mjs';

const WAGE = 5.4;
// Census of Manufactures, United States, 1900, Volume VII, Table 1: value of products and wages in millions of dollars,
// wage-earners, establishments
/** @type {{ [trade: string]: number[] }} */
const CENSUS = {
  flour: [560.719, 17.703, 37073, 25258],
  dairy: [131.199, 6.171, 12865, 9355],
  beer: [237.27, 25.826, 39532, 1509],
  ice: [13.781, 3.403, 6880, 775],
  leather: [204.038, 22.591, 52109, 1306],
  cotton: [339.2, 86.69, 302861, 1055],
  linen: [4.368, 1.037, 3283, 18],
  lumber: [566.833, 104.641, 283260, 33035],
  planing: [168.343, 32.685, 73627, 4204],
  furniture: [153.169, 42.639, 100018, 7972],
  paper: [127.326, 20.746, 49646, 763],
  brick: [51.27, 21.883, 61979, 5423],
  glass: [56.54, 27.084, 52818, 355],
  steel: [803.968, 120.82, 222490, 668],
  implements: [101.207, 22.451, 46582, 715],
  cycles: [31.916, 8.19, 17525, 312],
  fertiliser: [44.657, 4.185, 11581, 422],
  gas: [75.717, 12.436, 22459, 877],
};
/** @typedef {import('../../contracts').Goods} Goods */
/** @type {{ [trade: string]: [string, Goods, Goods, string | [number, number], string, string?] }} */
const WORKS = {
  'flour mill': ['flour', { grain: 1.38, coal: 0.05 }, { bran: 0.36 }, 'flour', 'brewery', 'barn'],
  bakery: ['bread', { flour: 0.75, coal: 0.15 }, {}, [0.16, 4], 'shop'],
  creamery: ['butter', { milk: 24, coal: 0.5 }, { milk: 2 }, 'dairy', 'brewery', 'barn'],
  'sugar works': ['sugar', { beet: 8.5, coal: 1 }, {}, [0.12, 60], 'foundry', 'barn'],
  slaughterhouse: ['meat', { animals: 1.9 }, { hides: 0.13, fat: 0.1 }, [0.05, 10], 'barn'],
  brewery: ['beer', { grain: 0.2, coal: 0.1 }, {}, 'beer', 'brewery'],
  'ice works': ['ice', { coal: 0.15 }, {}, 'ice', 'foundry', 'barn'],
  tannery: ['leather', { hides: 2.2, logs: 2 }, {}, 'leather', 'foundry', 'barn'],
  'boot works': ['boots', { leather: 0.9 }, {}, [0.23, 90], 'foundry', 'barn'],
  'cotton mill': ['cloth', { cotton: 1.12, coal: 5 }, {}, 'cotton', 'mill', 'barn'],
  'linen mill': ['cloth', { flax: 1.15, coal: 5 }, {}, 'linen', 'mill', 'barn'],
  'woollen mill': ['cloth', { wool: 1.7, coal: 5 }, {}, [0.22, 80], 'mill', 'barn'],
  'clothing shed': ['clothes', { cloth: 1.1 }, {}, [0.2, 40], 'mill', 'barn'],
  ropewalk: ['rope', { flax: 0.75 }, {}, [0.12, 60], 'foundry', 'barn'],
  sawmill: ['planks', { logs: 1.9 }, {}, 'lumber', 'mill', 'barn'],
  'joinery works': ['joinery', { planks: 1.25 }, {}, 'planing', 'foundry', 'barn'],
  'furniture works': ['furniture', { planks: 1.4 }, {}, 'furniture', 'foundry', 'barn'],
  'paper mill': ['paper', { logs: 2.6, coal: 1.7, chemicals: 0.2 }, {}, 'paper', 'mill', 'barn'],
  printworks: ['print', { paper: 1.1 }, {}, [0.24, 7], 'foundry', 'barn'],
  brickworks: ['brick', { clay: 1.3, coal: 0.2 }, {}, 'brick', 'kiln'],
  'lime kiln': ['lime', { stone: 1.8, coal: 0.28 }, {}, [0.25, 10], 'kiln'],
  'cement works': ['cement', { stone: 1.5, clay: 0.3, coal: 0.5 }, {}, [0.3, 60], 'kiln'],
  glassworks: ['glass', { sand: 0.8, chemicals: 0.25, coal: 1.6 }, {}, 'glass', 'foundry', 'barn'],
  'coke ovens': ['coke', { coal: 1.45 }, {}, [0.14, 40], 'foundry', 'barn'],
  'blast furnace': ['iron', { ore: 2, coke: 1.15, stone: 0.5 }, {}, [0.09, 150], 'foundry'],
  'steel works': ['steel', { iron: 1.1, coal: 0.8 }, {}, 'steel', 'foundry', 'barn'],
  foundry: ['castings', { iron: 1.1, coal: 2.5 }, {}, [0.28, 38], 'foundry'],
  'machine works': ['machines', { steel: 0.6, castings: 0.6, coal: 0.5 }, {}, [0.3, 60], 'foundry', 'barn'],
  'implement works': [
    'implements',
    { steel: 0.8, castings: 0.2, planks: 0.3, coal: 0.5 },
    {},
    'implements',
    'foundry',
    'barn',
  ],
  cartwright: ['carts', { planks: 0.8, steel: 0.3, leather: 0.02 }, {}, [0.27, 8], 'barn'],
  'cycle works': ['cycles', { steel: 1.2, rubber: 0.25, leather: 0.05 }, {}, 'cycles', 'foundry', 'barn'],
  'electrical works': ['electrical', { copper: 0.6, rubber: 0.03 }, {}, [0.22, 70], 'foundry', 'barn'],
  'soap works': ['soap', { fat: 0.6, chemicals: 0.3, coal: 0.2 }, {}, [0.09, 20], 'foundry', 'barn'],
  'fertiliser works': ['fertiliser', { chemicals: 0.55 }, {}, 'fertiliser', 'foundry', 'barn'],
  gasworks: ['gas', { coal: 3.45 }, { coke: 1.6 }, 'gas', 'foundry', 'barn'],
  'steam power house': ['power', { coal: 3.2 }, {}, [0.15, 8], 'foundry', 'barn'],
  'water power house': ['power', {}, {}, [0.1, 5], 'foundry', 'barn'],
};
// What kind of shop it looks like that stands in one
/** @type {{ [trade: string]: { front: string } }} */
const FRONT = { bakery: { front: 'baker' } };
// [months of work a tonne, what has to lie in the ground]. Sixty hands is a usual pit
/** @type {{ [good: string]: [number, string] }} */
const DIGGINGS = {
  coal: [0.085, 'a seam'],
  ore: [0.06, 'ore'],
  clay: [0.01, 'clay'],
  stone: [0.02, 'rock'],
  sand: [0.01, 'sand'],
  salt: [0.1, 'brine'],
};

const price = g => /** @type {number} */ (GOODS[g].price),
  fetches = also => Object.entries(also).reduce((s, [g, q]) => s + q * price(g), 0);
/** @type {import('../../contracts').Table<import('../../contracts').Trade>} */
export default {
  ...Object.fromEntries(
    Object.entries(WORKS).map(([id, [makes, uses, also, from, kit, small]]) => {
      const [value, wages, hands, works] = typeof from === 'string' ? CENSUS[from] : [],
        [part, usual] = typeof from === 'string' ? [wages / value, hands / works] : from,
        work = (part * (price(makes) + fetches(also))) / WAGE;
      return [id, { makes, uses, also, work, hands: usual, kit, ...(small ? { small } : {}), ...FRONT[id] }];
    }),
  ),
  ...Object.fromEntries(
    Object.entries(DIGGINGS).map(([id, [work, digs]]) => [
      id,
      { makes: id, work, hands: 60, digs, plant: 12 * price(id) * 0.9, kit: 'pit' },
    ]),
  ),
};
