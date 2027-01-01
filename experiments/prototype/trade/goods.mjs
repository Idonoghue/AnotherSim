// The goods list, safe in a browser, with the names people use.
import './shim.mjs';
import { GOODS, OUTSIDE, LAND, DIG, WAYS, CENSUS, GUESS, EATS, WAGE } from '../../../docs/design/models/goods-1900.mjs';
if (globalThis.process?.lent) delete globalThis.process;
export { GOODS, OUTSIDE, LAND, DIG, WAYS, EATS, WAGE };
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
  name = g => NAME[g] || cap(g),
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
export const worthAt = (o, p) => Object.entries(o || {}).reduce((a, [g, q]) => a + q * p(g), 0),
  listed = g => GOODS[g][0],
  value = n => listed(WAYS[n][0]) + worthAt(WAYS[n][2], listed);
export const payShare = n => GUESS[n]?.[0] ?? CENSUS[WAYS[n][3]][2] / CENSUS[WAYS[n][3]][0],
  usual = n => GUESS[n]?.[1] ?? Math.round(CENSUS[WAYS[n][3]][3] / CENSUS[WAYS[n][3]][4]);
// What a way of working makes, uses and leaves over, and its months of work a tonne. Land and digging too.
export const wayOf = n =>
  WAYS[n]
    ? {
        out: WAYS[n][0],
        use: WAYS[n][1],
        also: WAYS[n][2] || {},
        work: (payShare(n) * value(n)) / WAGE,
        hands: usual(n),
      }
    : LAND[n]
      ? { out: n, use: {}, also: {}, work: LAND[n][1] / LAND[n][0], hands: 0, land: LAND[n][0] }
      : DIG[n]
        ? { out: n, use: {}, also: {}, work: DIG[n][0], hands: 0, dig: DIG[n][1] }
        : null;
