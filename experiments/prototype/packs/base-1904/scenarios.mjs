// The beginnings there are: contracts/place.d.ts, Scenario. The first is the game as it has always begun, and the
// others change what they say. sim/beginning.mjs reads them on the first day, and the world of each region is made with
// the works of the first scenario that is played there (world/make.mjs).
// Who is who in the Marrable Country. Works of 1904 are older and need more hands a tonne than the census average; the
// pit's seam is thin. Their sizes are tonnes a month
/** @type {{ [id: string]: import('../../contracts').Owner }} */
const MARRABLE = {
  landlords: { name: 'Private landlords', age: 60, cash: 20000 },
  averill: { name: 'Averill', age: 71, cash: 3000 },
  pallister: {
    name: 'Pallister',
    kind: 'company',
    age: 58,
    works: { trade: 'linen mill', place: 'holm', size: 24, work: 11 },
  },
  broome: {
    name: 'Broome',
    kind: 'company',
    age: 51,
    works: { trade: 'coal', place: 'stennet', size: 750, work: 0.14 },
  },
  ockenden: {
    name: 'Ockenden',
    kind: 'company',
    age: 49,
    works: { trade: 'foundry', place: 'marrable', size: 18, work: 2.1 },
  },
  lorrimer: { name: 'Lorrimer', kind: 'company', age: 38, works: { trade: 'brickworks', place: 'lowmere', size: 150 } },
  tolley: {
    name: 'Tolley',
    kind: 'company',
    age: 55,
    works: { trade: 'brewery', place: 'marrable', size: 70, work: 0.45 },
  },
  'cray-farms': { name: 'Cray farms', kind: 'farm', age: 70, works: { trade: 'grain', place: 'cray', size: 80 } },
  'lowmere-farms': {
    name: 'Lowmere farms',
    kind: 'farm',
    age: 44,
    works: { trade: 'grain', place: 'lowmere', size: 50 },
  },
  'marrable-farms': {
    name: 'Marrable farms',
    kind: 'farm',
    age: 57,
    works: { trade: 'grain', place: 'marrable', size: 115 },
  },
  'holm-farms': { name: 'Holm farms', kind: 'farm', age: 62, works: { trade: 'grain', place: 'holm', size: 35 } },
  'stennet-farms': {
    name: 'Stennet farms',
    kind: 'farm',
    age: 53,
    works: { trade: 'grain', place: 'stennet', size: 8 },
  },
  'gant-farms': { name: "Gant's End farms", kind: 'farm', age: 66, works: { trade: 'grain', place: 'gant', size: 80 } },
};

/* * @type {(name: string, trade: string, place: string, size: number, more?: object) =>
 * import('../../contracts').Owner} */
const company = (name, trade, place, size, more) => ({ name, kind: 'company', works: { trade, place, size, ...more } });
// Some of them with other works than usual, in tonnes a month
const sized = sizes =>
  Object.fromEntries(
    Object.entries(sizes).map(([id, size]) => [
      id,
      { ...MARRABLE[id], works: { .../** @type {any} */ (MARRABLE[id].works), size } },
    ]),
  );

/** @type {import('../../contracts').Table<import('../../contracts').Scenario>} */
export default {
  1904: {
    name: 'The Marrable Country',
    about: 'Six towns that live by linen, coal and farming. Most people have work, and not much is spare.',
    region: 'marrable',
    starts: [1904, 3],
    ends: 1913,
    wage: 5,
    bank: 4,
    us: { cash: 14500, debt: 30000 },
    owners: MARRABLE,
  },
  // The same country after ten good years: the works have grown, a new one has come to Marrable, every house is lived
  // in
  // and there is money for the roads
  '1904-good': {
    name: 'The Marrable Country in good years',
    about: 'Every works is busy and every house is lived in, the roads are sound, and there is money to spend.',
    region: 'marrable',
    starts: [1904, 3],
    ends: 1913,
    wage: 5,
    bank: 4,
    us: { cash: 42000, debt: 12000 },
    owners: {
      ...MARRABLE,
      ...sized({ pallister: 32, ockenden: 24, tolley: 80 }),
      hesketh: { ...company('Hesketh', 'implement works', 'marrable', 20, { built: 1898 }), age: 44, cash: 4000 },
    },
    rates: { here: 0.3, there: 0.37 },
    roads: { all: { wear: 0.12 }, 'marrable-holm': { mode: 'metalled', wear: 0.05 } },
    streets: { wear: 0.15 },
    heads: { staff: { mood: 0.2 }, finance: { mood: 0.25 }, works: { mood: 0.2 }, planning: { mood: 0.2 } },
    press: 0.4,
  },
  // The same country after two bad years. The mill at Holm Weir and the foundry have closed, the rates no longer cover
  // what there is to pay, and nothing has been spent on the roads
  '1904-hard': {
    name: 'The Marrable Country in hard times',
    about: 'The linen mill has closed, houses stand empty, and the Administration is deep in debt.',
    region: 'marrable',
    starts: [1904, 3],
    ends: 1913,
    wage: 5,
    bank: 4,
    us: { cash: 7000, debt: 40000, missed: 2 },
    owners: MARRABLE,
    rates: { here: 0.42, there: 0.37 },
    roads: { all: { wear: 0.62 }, 'marrable-gant': { wear: 0.78 }, 'marrable-holm': { wear: 0.7 } },
    streets: { wear: 0.7 },
    lately: [
      { ago: 14, slump: { deep: 0.14, left: 5 } },
      { ago: 11, shut: ['pallister'] },
      { ago: 5, shut: ['ockenden'] },
    ],
    heads: { staff: { mood: -0.3 }, finance: { mood: -0.3 }, works: { mood: -0.35 }, planning: { mood: -0.15 } },
    press: -0.4,
  },
  // For trying out what the page, the picture and the month can bear. Its trade isn't balanced with any care
  '1904-large': {
    name: 'Test: a crowded country',
    about: 'Four times as many people on the same land, most of them in one dense town, to try how the game runs.',
    test: true,
    region: 'marrable-large',
    starts: [1904, 3],
    ends: 1913,
    wage: 5,
    bank: 4,
    us: { cash: 60000, debt: 110000 },
    owners: {
      ...MARRABLE,
      ...sized({ pallister: 50, broome: 1900, ockenden: 60, lorrimer: 400, tolley: 420 }),
      hesketh: company('Hesketh', 'implement works', 'marrable', 90),
      royle: company('Royle', 'cotton mill', 'marrable', 60),
      dunning: company('Dunning', 'boot works', 'marrable', 20),
      ferrand: company('Ferrand', 'machine works', 'marrable', 55),
      copley: company('Copley', 'cotton mill', 'marrable', 45),
      whitlam: company('Whitlam', 'clothing shed', 'marrable', 12),
      ives: company('Ives', 'tannery', 'marrable', 40),
      garland: company('Garland', 'cycle works', 'marrable', 8),
      'marrable-gas': company('The Marrable Gas Company', 'gasworks', 'marrable', 90),
      thewlis: company('Thewlis', 'woollen mill', 'holm', 40),
      'stennet-main': company('Stennet Main', 'coal', 'stennet', 900),
      cargill: company('Cargill', 'ropewalk', 'gant', 90),
      nordby: company('Nordby', 'furniture works', 'gant', 60),
      'cray-tannery': company('The Cray Tannery', 'tannery', 'cray', 20),
      'lowmere-boots': company('The Lowmere Boot Company', 'boot works', 'lowmere', 7),
    },
  },
};
