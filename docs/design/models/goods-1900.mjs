// What can be made in 1900, from what, and does the list hold up?   Run: node docs/design/models/goods-1900.mjs
//
// A study, and the source of the game's list. The game itself goes by experiments/prototype/packs/base-1904/goods.mjs,
// land.mjs and trades.mjs: a number changed here changes nothing in it.
//
// Prices are Outside, in pounds a tonne. Amounts are per tonne made. "Census" rows are the 1900 US Census of
// Manufactures,
// Volume VII, Table 1, in millions of dollars: value of products, materials, wages, then wage-earners and
// establishments.
// Amounts of material are from general knowledge, NOT looked up, except: flax yield, wheat yield, coal per kWh.
// Hands come from the census wage share, so only the MATERIALS share is an independent check.

export const WAGE = 5.4; // a month
// id: [price, how it travels, who uses it finally]. heavy = own price in every town. light = one price. local = can't
// leave town.
export const GOODS = {
  grain: [8, 'heavy'],
  hay: [3, 'heavy', 'horses'],
  milk: [4, 'local', 'people'],
  animals: [24, 'heavy'],
  beet: [1, 'heavy'],
  flax: [50, 'light'],
  wool: [45, 'light'],
  cotton: [50, 'light'],
  rubber: [300, 'light'],
  logs: [1.5, 'heavy'],
  firewood: [0.6, 'heavy', 'people'],
  coal: [1.25, 'heavy', 'people'],
  ore: [0.75, 'heavy'],
  clay: [0.1, 'heavy'],
  stone: [0.2, 'heavy', 'roads'],
  sand: [0.15, 'heavy'],
  salt: [1.5, 'heavy', 'people'],
  flour: [10.8, 'heavy'],
  bran: [5, 'heavy', 'horses'],
  bread: [13, 'local', 'people'],
  butter: [105, 'light', 'people'],
  sugar: [12, 'light', 'people'],
  meat: [50, 'light', 'people'],
  beer: [6, 'heavy', 'people'],
  ice: [0.9, 'local', 'people'],
  hides: [45, 'light'],
  fat: [25, 'light'],
  leather: [135, 'light'],
  boots: [260, 'light', 'people'],
  cloth: [140, 'light', 'people'],
  clothes: [300, 'light', 'people'],
  rope: [55, 'light', 'works'],
  planks: [5, 'heavy', 'building'],
  joinery: [11, 'heavy', 'building'],
  furniture: [18, 'light', 'people'],
  paper: [13, 'light'],
  print: [60, 'light', 'people'],
  brick: [1.5, 'heavy', 'building'],
  lime: [1.1, 'heavy', 'building'],
  cement: [2, 'heavy', 'building'],
  glass: [10.5, 'light', 'people'],
  coke: [2.3, 'heavy'],
  iron: [5, 'light'],
  steel: [8.5, 'light', 'building'],
  castings: [24, 'light', 'works'],
  machines: [55, 'light', 'works'],
  implements: [30, 'light', 'farms'],
  carts: [25, 'light', 'people'],
  cycles: [350, 'light', 'people'],
  copper: [73, 'light'],
  electrical: [120, 'light', 'works'],
  chemicals: [5, 'light'],
  soap: [22, 'light', 'people'],
  fertiliser: [4.5, 'heavy', 'farms'],
  gas: [7, 'local', 'people'],
  power: [10, 'local', 'works'], // gas per 1,000 cubic metres, power per 1,000 kWh
};
const only = 'Outside only';
export const OUTSIDE = ['cotton', 'rubber', 'copper', 'chemicals']; // never made here in 1900

// Off the land: a hectare in a year. [tonnes, months of work]
export const LAND = {
  grain: [1.97, 1.7],
  hay: [3.5, 0.6],
  milk: [2.2, 1.3],
  animals: [0.25, 0.4],
  wool: [0.025, 0.15],
  flax: [0.47, 2.4],
  beet: [25, 3],
  logs: [2.5, 0.3],
  firewood: [4, 0.7],
};
// From the ground: [months of work a tonne, what has to be there]
export const DIG = {
  coal: [0.085, 'a seam'],
  ore: [0.06, 'ore'],
  clay: [0.01, 'clay'],
  stone: [0.02, 'rock'],
  sand: [0.01, 'sand'],
  salt: [0.1, 'brine'],
};

// out, uses, also makes, census name, note
export const WAYS = {
  'flour mill': ['flour', { grain: 1.38, coal: 0.05 }, { bran: 0.36 }, 'flour'],
  bakery: ['bread', { flour: 0.75, coal: 0.15 }],
  creamery: ['butter', { milk: 24, coal: 0.5 }, { milk: 2 }, 'dairy'],
  'sugar works': ['sugar', { beet: 8.5, coal: 1 }],
  slaughterhouse: ['meat', { animals: 1.9 }, { hides: 0.13, fat: 0.1 }],
  brewery: ['beer', { grain: 0.2, coal: 0.1 }, {}, 'beer'],
  'ice works': ['ice', { coal: 0.15 }, {}, 'ice'],
  tannery: ['leather', { hides: 2.2, logs: 2 }, {}, 'leather'],
  'boot works': ['boots', { leather: 0.9 }],
  'cotton mill': ['cloth', { cotton: 1.12, coal: 5 }, {}, 'cotton'],
  'linen mill': ['cloth', { flax: 1.15, coal: 5 }, {}, 'linen'],
  'woollen mill': ['cloth', { wool: 1.7, coal: 5 }],
  'clothing shed': ['clothes', { cloth: 1.1 }],
  ropewalk: ['rope', { flax: 0.75 }],
  sawmill: ['planks', { logs: 1.9 }, {}, 'lumber'],
  'joinery works': ['joinery', { planks: 1.25 }, {}, 'planing'],
  'furniture works': ['furniture', { planks: 1.4 }, {}, 'furniture'],
  'paper mill': ['paper', { logs: 2.6, coal: 1.7, chemicals: 0.2 }, {}, 'paper'],
  printworks: ['print', { paper: 1.1 }, {}, 'print'],
  brickworks: ['brick', { clay: 1.3, coal: 0.2 }, {}, 'brick'],
  'lime kiln': ['lime', { stone: 1.8, coal: 0.28 }],
  'cement works': ['cement', { stone: 1.5, clay: 0.3, coal: 0.5 }],
  glassworks: ['glass', { sand: 0.8, chemicals: 0.25, coal: 1.6 }, {}, 'glass'],
  'coke ovens': ['coke', { coal: 1.45 }],
  'blast furnace': ['iron', { ore: 2, coke: 1.15, stone: 0.5 }],
  'steel works': ['steel', { iron: 1.1, coal: 0.8 }, {}, 'steel'],
  foundry: ['castings', { iron: 1.1, coal: 2.5 }],
  'machine works': ['machines', { steel: 0.6, castings: 0.6, coal: 0.5 }],
  'implement works': ['implements', { steel: 0.8, castings: 0.2, planks: 0.3, coal: 0.5 }, {}, 'implements'],
  cartwright: ['carts', { planks: 0.8, steel: 0.3, leather: 0.02 }, {}, 'carts'],
  'cycle works': ['cycles', { steel: 1.2, rubber: 0.25, leather: 0.05 }, {}, 'cycles'],
  'electrical works': ['electrical', { copper: 0.6, rubber: 0.03 }],
  'soap works': ['soap', { fat: 0.6, chemicals: 0.3, coal: 0.2 }],
  'fertiliser works': ['fertiliser', { chemicals: 0.55 }, {}, 'fertiliser'],
  gasworks: ['gas', { coal: 3.45 }, { coke: 1.6 }, 'gas'],
  'steam power house': ['power', { coal: 3.2 }],
  'water power house': ['power', {}],
};
// value, materials, wages (all $m), hands, establishments
export const CENSUS = {
  flour: [560.719, 475.826, 17.703, 37073, 25258],
  dairy: [131.199, 109.151, 6.171, 12865, 9355],
  beer: [237.27, 51.675, 25.826, 39532, 1509],
  ice: [13.781, 3.312, 3.403, 6880, 775],
  leather: [204.038, 155, 22.591, 52109, 1306],
  cotton: [339.2, 176.552, 86.69, 302861, 1055],
  linen: [4.368, 2.551, 1.037, 3283, 18],
  lumber: [566.833, 317.924, 104.641, 283260, 33035],
  planing: [168.343, 99.928, 32.685, 73627, 4204],
  furniture: [153.169, null, 42.639, 100018, 7972],
  paper: [127.326, 70.53, 20.746, 49646, 763],
  print: [347.055, null, 84.249, 162992, 22312],
  brick: [51.27, 11.006, 21.883, 61979, 5423],
  glass: [56.54, 16.731, 27.084, 52818, 355],
  steel: [803.968, 522.399, 120.82, 222490, 668],
  implements: [101.207, 43.945, 22.451, 46582, 715],
  carts: [121.537, null, null, null, 7632],
  cycles: [31.916, 16.792, 8.19, 17525, 312],
  fertiliser: [44.657, 28.958, 4.185, 11581, 422],
  gas: [75.717, 20.605, 12.436, 22459, 877],
};
export const GUESS = {
  bakery: [0.16, 4],
  'sugar works': [0.12, 60],
  slaughterhouse: [0.05, 10],
  'boot works': [0.23, 90],
  'woollen mill': [0.22, 80],
  'clothing shed': [0.2, 40],
  ropewalk: [0.12, 60],
  'lime kiln': [0.25, 10],
  'cement works': [0.3, 60],
  'coke ovens': [0.14, 40],
  'blast furnace': [0.09, 150],
  foundry: [0.28, 38],
  'machine works': [0.3, 60],
  'electrical works': [0.22, 70],
  'soap works': [0.09, 20],
  'steam power house': [0.15, 8],
  'water power house': [0.1, 5],
  printworks: [0.24, 7],
  cartwright: [0.27, 8],
};

const P = g => GOODS[g][0],
  sum = a => a.reduce((x, y) => x + y, 0),
  worth = o => sum(Object.entries(o || {}).map(([g, q]) => q * P(g))),
  pc = x => Math.round(x * 100) + '%',
  pad = (s, n) => String(s).padEnd(n),
  num = (s, n) => String(s).padStart(n);
const wageShare = n => {
    const c = CENSUS[WAYS[n][3]];
    return GUESS[n]?.[0] ?? c[2] / c[0];
  },
  size = n => {
    const c = CENSUS[WAYS[n][3]];
    return GUESS[n]?.[1] ?? Math.round(c[3] / c[4]);
  };
const value = n => P(WAYS[n][0]) + worth(WAYS[n][2]),
  work = n => (wageShare(n) * value(n)) / WAGE; // months of work a tonne

// 5. Marrable, January 1914. What does being here save, or cost, against a rival Outside who sells here? This doesn't
// use my guess at profits.
export const HAUL = 0.85,
  PEOPLE = 14637,
  EATS = {
    bread: 0.16,
    butter: 0.008,
    sugar: 0.036,
    meat: 0.055,
    beer: 0.15,
    ice: 0.03,
    boots: 0.0022,
    clothes: 0.006,
    furniture: 0.006,
    print: 0.004,
    brick: 0.144,
    lime: 0.02,
    cement: 0.02,
    glass: 0.01,
    joinery: 0.012,
    planks: 0.05,
    soap: 0.008,
    gas: 0.06,
    carts: 0.004,
    implements: 0.003,
    fertiliser: 0.03,
    castings: 0.012,
    leather: 0.001,
    paper: 0.006,
    coke: 0.02,
    rope: 0.001,
    machines: 0.002,
    electrical: 0.0005,
    cycles: 0.0006,
    steel: 0.01,
    power: 0.02,
  }; // a head a year, from memory
const here = {
    grain: P('grain') - 0.3,
    coal: 1.6,
    logs: 1.5,
    firewood: 0.67,
    clay: 0.1,
    sand: 0.15,
    stone: 0.2,
    hay: 3,
    milk: 4,
    animals: 24 - HAUL,
    flour: P('flour') - 0.3,
    cloth: P('cloth') - HAUL,
    planks: 5,
    castings: 24 - HAUL,
    hides: 45,
    fat: 25,
  },
  inPrice = g => here[g] ?? P(g) + HAUL;
export const MADE = ['flour', 'cloth', 'clothes', 'brick', 'castings', 'beer', 'planks', 'joinery', 'power', 'bread'];
export function edge(n) {
  const [out, use] = WAYS[n],
    v = value(n),
    extra = sum(Object.entries(use).map(([g, q]) => q * (inPrice(g) - P(g)))),
    local = GOODS[out][1] === 'local',
    year = (12 * size(n)) / work(n),
    need = PEOPLE * (EATS[out] || 0);
  return { n, out, hands: size(n), home: (local ? 0 : HAUL) - extra, away: -HAUL - extra, v, cover: need / year };
}

if (process.argv[1]?.endsWith('goods-1900.mjs')) {
  const names = Object.keys(WAYS),
    made = new Set([
      ...names.flatMap(n => [WAYS[n][0], ...Object.keys(WAYS[n][2] || {})]),
      ...Object.keys(LAND),
      ...Object.keys(DIG),
    ]),
    used = new Set(names.flatMap(n => Object.keys(WAYS[n][1])));
  const by = k => Object.values(GOODS).filter(g => g[1] === k).length;
  console.log(
    `1. ${Object.keys(GOODS).length} goods (${by('heavy')} heavy, ${by('light')} light, ${by('local')} local), ${names.length} works, ${Object.keys(LAND).length} uses of land, ${Object.keys(DIG).length} things to dig`,
  );
  console.log(
    '   no source:',
    Object.keys(GOODS)
      .filter(g => !made.has(g) && !OUTSIDE.includes(g))
      .join(', ') || 'none',
    '| no use:',
    Object.keys(GOODS)
      .filter(g => !used.has(g) && !GOODS[g][2])
      .join(', ') || 'none',
    '| unknown name:',
    [...used].filter(g => !GOODS[g]).join(', ') || 'none',
  );

  console.log('\n2. Materials as a share of value: this list against the 1900 census');
  const gaps = [];
  for (const n of names) {
    const c = CENSUS[WAYS[n][3]];
    if (!c?.[1]) continue;
    const me = worth(WAYS[n][1]) / value(n),
      it = c[1] / c[0];
    gaps.push([n, me - it]);
    console.log('  ', pad(n, 18), num(pc(me), 5), num(pc(it), 5), Math.abs(me - it) > 0.1 ? '  <-- off' : '');
  }
  console.log(
    `   ${gaps.length} compared, average gap ${pc(sum(gaps.map(g => Math.abs(g[1]))) / gaps.length)}, more than 10 points off: ${gaps.filter(g => Math.abs(g[1]) > 0.1).length}`,
  );

  console.log('\n3. Left after materials and wages, as a share of value, at Outside prices');
  const left = names.map(n => [n, 1 - worth(WAYS[n][1]) / value(n) - wageShare(n)]).sort((a, b) => a[1] - b[1]);
  console.log(
    '   thinnest:',
    left
      .slice(0, 6)
      .map(x => x[0] + ' ' + pc(x[1]))
      .join(', '),
  );
  console.log(
    '   fattest: ',
    left
      .slice(-6)
      .map(x => x[0] + ' ' + pc(x[1]))
      .join(', '),
  );

  console.log('\n4. A hectare for a year, after wages, before rent, seed and horses');
  for (const [g, [t, w]] of Object.entries(LAND))
    console.log(
      '  ',
      pad(g, 10),
      num((t * P(g)).toFixed(0), 5),
      'sold',
      num((t * P(g) - w * WAGE).toFixed(0), 5),
      'left',
      num(w.toFixed(1), 5),
      'months of work',
    );

  const rows = names.filter(n => !MADE.includes(WAYS[n][0])).map(edge);
  console.log('\n5. Marrable in January 1914: works it does not have');
  console.log('  ', pad('', 18), 'usual hands', ' edge selling here', ' edge selling Outside', ' local buyers take');
  for (const r of rows.sort((a, b) => b.home / b.v - a.home / a.v))
    console.log(
      '  ',
      pad(r.n, 18),
      num(r.hands, 11),
      num(((r.home / r.v) * 100).toFixed(1) + '%', 18),
      num(GOODS[r.out][1] === 'local' ? 'cannot' : ((r.away / r.v) * 100).toFixed(1) + '%', 21),
      num(r.cover > 9 ? 'all' : pc(Math.min(1, r.cover)), 18),
    );
}
