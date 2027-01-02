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
    us: { cash: 3200, debt: 52000, missed: 5 },
    owners: MARRABLE,
    rates: { here: 0.42, there: 0.37 },
    roads: { all: { wear: 0.62 }, 'marrable-gant': { wear: 0.78 }, 'marrable-holm': { wear: 0.7 } },
    streets: { wear: 0.7 },
    lately: [
      { ago: 14, slump: { deep: 0.2, left: 10 } },
      { ago: 11, shut: ['pallister'] },
      { ago: 5, shut: ['ockenden'] },
    ],
    heads: { staff: { mood: -0.3 }, finance: { mood: -0.3 }, works: { mood: -0.35 }, planning: { mood: -0.15 } },
    press: -0.4,
  },
};
