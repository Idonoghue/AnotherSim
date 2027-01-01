// Puts the period kits beside the old ones, without editing the old files. Import this before building anything.
import { KITS, TABLES, make as draw } from '../../buildings/kits.mjs';
import { rng } from '../../buildings/core.mjs';
import { G } from '../core/game.mjs';
import { dated, pick } from '../core/time.mjs';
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

// Which of its styles a building gets that goes up in w, by its seed and its room. The throw is the first that its
// drawing makes, as it always was. room() -> [W, D], asked only if a style needs so much. like: what it has to match
export const strandOf = kit => G.jobs[G.kits[kit]?.for]?.strand ?? 'building';
export function styleFor(w, { kit, seed, room, like }) {
  const styles = G.kits[kit]?.styles;
  if (!styles) return undefined;
  const fits = s => {
    const { front, deep } = styles[s];
    if (!front && !deep) return true;
    const [W, D] = room();
    return W >= (front ?? 0) && D >= (deep ?? 0);
  };
  const how = { strand: strandOf(kit), throw: rng(seed * 101 + kit.length * 7)(), fits, like };
  // Nothing for it: it is older than any of them
  return pick(G, w, styles, `${kit} ${seed}`, how)?.id ?? Object.keys(styles)[0];
}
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
