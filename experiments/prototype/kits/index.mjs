// Puts the period kits beside the old ones, without editing the old files. Import this before building anything.
import { KITS, TABLES } from '../../buildings/kits.mjs';
import { ADD as homes } from './homes.mjs';
import { ADD as works } from './works.mjs';
import { ADD as land } from './land.mjs';
export const ADDED = {};
for (const [from, set] of Object.entries({ homes, works, land }))
  for (const [k, v] of Object.entries(set)) {
    if (KITS[k]) throw Error(`two kits are called ${k} (one from ${from})`);
    ADDED[k] = v;
    KITS[k] = [v.make, v.W, v.D];
    TABLES[k] = v.styles;
  }
export { KITS, TABLES };
