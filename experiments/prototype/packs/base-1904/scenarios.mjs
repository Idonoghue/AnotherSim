// How 1904 begins. Three lists in three files say it today: FIRMS in fake.mjs, AGE in sim/owners.mjs, and OLD in
// sim/index.mjs, the works that need more hands than the list of trades has.
import { FIRMS } from '../../fake.mjs';
const AGE = {
    pallister: 58,
    broome: 51,
    ockenden: 49,
    tolley: 55,
    lorrimer: 38,
    averill: 71,
    landlords: 60,
    'cray-farms': 70,
    'holm-farms': 62,
    'marrable-farms': 57,
    'lowmere-farms': 44,
    'gant-farms': 66,
    'stennet-farms': 53,
  },
  OLD = { 'linen mill': 11, foundry: 2.1, brewery: 0.45, coal: 0.14 },
  FARMS = [
    ['stennet-farms', 'Stennet farms', 'grain', 'stennet', 'farmyard', 8],
    ['gant-farms', "Gant's End farms", 'grain', 'gant', 'farmyard', 80],
  ];

/** @type {import('../../contracts').Table<import('../../contracts').Scenario>} */
export default {
  1904: {
    name: 'The Marrable Country, 1904',
    region: 'marrable',
    starts: [1904, 3],
    ends: 1913,
    wage: 5,
    bank: 4,
    us: { cash: 14500, debt: 30000 },
    owners: {
      landlords: { name: 'Private landlords', age: AGE.landlords, cash: 20000 },
      averill: { name: 'Averill', age: AGE.averill, cash: 3000 },
      ...Object.fromEntries(
        [...FIRMS, ...FARMS].map(([id, name, trade, place, kit, size]) => [
          id,
          {
            name: String(name),
            kind: kit === 'farmyard' ? 'farm' : 'company',
            age: AGE[id],
            works: { trade, place, size, ...(OLD[trade] ? { work: OLD[trade] } : {}) },
          },
        ]),
      ),
    },
  },
};
