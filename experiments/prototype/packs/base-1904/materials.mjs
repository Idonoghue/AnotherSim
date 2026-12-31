// The patterns that the shader has, each with the settings it takes and what they are if left out. A material of a mod
// is
// one of these with colours and sizes of its own. Which wall or roof a house has is still in the numbers of its style.
import { TYPES } from '../../../buildings/glsl.mjs';
import { SETTINGS } from '../../../buildings/stuff.mjs';

/** @type {import('../../contracts').Table<import('../../contracts').Material>} */
export default Object.fromEntries(
  TYPES.filter(t => !['none', 'ground', 'lit'].includes(t)).map(t => [
    t,
    { pattern: t, ...(SETTINGS[t] ? { settings: Object.fromEntries(SETTINGS[t]) } : {}) },
  ]),
);
