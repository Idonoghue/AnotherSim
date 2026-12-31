// What roads, streets and yards are laid with. The rows are those that the shader's tables are made of today (STREET in
// buildings/shade.mjs), what each is for is from usual() in kits/land-ground.mjs and the act `road` in sim/acts.mjs,
// and
// the footways are from WALKS in world/scape.mjs.
import { STREET, RANK } from '../../../buildings/shade.mjs';
const FOR = {
    gravel: ['road', 'street'],
    setts: ['hard road', 'main'],
    dirt: ['lane'],
    flags: ['steps'],
    earth: ['path'],
  },
  WALK = {
    setts: ['flags', 'stone'],
    brick: ['flags', 'stone'],
    cobbles: ['flags', 'stone'],
    cinder: ['brick', 'stone'],
    gravel: ['gravel', 'none'],
    dirt: ['earth', 'none'],
  },
  // from linear light back to the colour as it is written
  hex = c =>
    '#' +
    c
      .map(v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
      .map(v =>
        Math.round(v * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');

/** @type {import('../../contracts').Table<import('../../contracts').Surface>} */
export default Object.fromEntries(
  Object.entries(STREET).map(([id, m], i) => [
    id,
    {
      for: FOR[id] ?? [],
      ...(id === 'setts' ? { wears: 0.4 } : {}),
      ...(WALK[id] ? { footway: WALK[id][0], kerb: /** @type {any} */ (WALK[id][1]) } : {}),
      look: { pattern: m.type, colour: hex(m.c), ...(m.rut ? { ruts: m.rut } : {}), rank: RANK[i] },
    },
  ]),
);
