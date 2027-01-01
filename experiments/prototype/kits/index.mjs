// Puts the period kits beside the old ones, without editing the old files. Import this before building anything.
import { KITS, TABLES, make as draw } from '../../buildings/kits.mjs';
import { dated } from '../core/time.mjs';
import { styleFor } from '../core/looks.mjs';
import { ADD as homes } from './homes.mjs';
import { ADD as works } from './works.mjs';
import { ADD as land } from './land.mjs';
import '../packs/base-1904/index.mjs';
export const ADDED = {};
for (const [from, set] of Object.entries({ homes, works, land }))
  for (const [k, v] of Object.entries(set)) {
    if (KITS[k]) throw Error(`two kits are called ${k} (one from ${from})`);
    ADDED[k] = v;
    KITS[k] = [v.make, v.W, v.D];
    TABLES[k] = v.styles;
  }
export { KITS, TABLES };

// Draws a kit. Whoever has no building behind it, a sheet to look at, needn't say in which style
export const make = (s, kit, seed, state = {}, W, D) =>
  draw(
    s,
    kit,
    seed,
    state.style || !ADDED[kit]
      ? state
      : {
          ...state,
          style: styleFor(dated(state.built ?? 1904), {
            kit,
            seed,
            room: () => [W ?? KITS[kit][1], D ?? KITS[kit][2]],
          }),
        },
    W,
    D,
  );
