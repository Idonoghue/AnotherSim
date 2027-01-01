// What people call the goods, and what a way of working takes, as the sheets want it. The list itself is asked of the
// registries: sim/goods.mjs.
import { G, called } from '../core/game.mjs';
import { acre, lies, recipe } from '../sim/goods.mjs';
const NAME = {
  grain: 'Corn',
  power: 'Electricity',
  cycles: 'Bicycles',
  print: 'Newspapers',
  joinery: 'Doors, windows',
  ore: 'Iron ore',
  electrical: 'Wire, lamps',
  implements: 'Farm tools',
  beet: 'Sugar beet',
};
export const cap = s => s[0].toUpperCase() + s.slice(1),
  name = g => NAME[g] || cap(called(g)),
  low = g => name(g).toLowerCase().replace(', ', ' and '),
  hands = n => (n <= 1 ? 'one pair of hands' : `${Math.round(n)} hands`);
export const many = g =>
  [
    'animals',
    'logs',
    'planks',
    'boots',
    'clothes',
    'hides',
    'castings',
    'machines',
    'carts',
    'chemicals',
    'cycles',
    'implements',
    'print',
    'joinery',
    'electrical',
  ].includes(g); // "clothes are", "coal is"
export { unit, units } from '../page/units.mjs'; // how much of a good is spoken of at a time
export const worthAt = (o, p) => Object.entries(o || {}).reduce((a, [g, q]) => a + q * p(g), 0);
// Who buys it in the end, beside the works that use it, for the heads of the sheets
const BUYER = {
  people: ['firewood', 'coal', 'salt', 'cloth', 'carts', 'cycles'],
  building: ['planks', 'joinery', 'brick', 'lime', 'cement', 'steel'],
  works: ['rope', 'castings', 'machines', 'electrical', 'power'],
  farms: ['implements', 'fertiliser'],
  horses: ['hay', 'bran'],
  roads: ['stone'],
};
export const buyer = g =>
  Object.keys(BUYER).find(k => BUYER[k].includes(g)) ?? (G.goods[g].bought ? 'people' : undefined);
// What a way of working makes, uses and leaves over, and its months of work a tonne. Land and digging too. hands: a
// usual works has so many
export const wayOf = (w, way) => {
  const { kind, out, use, also, work, usual, value } = recipe(w, way);
  return {
    ...{ out, use, also, work, value, hands: kind === 'works' ? Math.round(usual) : 0 },
    ...(kind === 'farm' ? { land: acre(w, way).tonnes } : {}),
    ...(kind === 'dig' ? { dig: lies(way) } : {}),
  };
};
