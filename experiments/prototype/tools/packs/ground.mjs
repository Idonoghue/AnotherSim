// Ground from the few lines of a region (contracts/place.d.ts): what land/ will do for a region without code of its
// own. The valley, the noise and the river's level are those of world/region.mjs, the hills are the region's.
import { line, curve, hash } from '../../world/region.mjs';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  S = t => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
const noise = (x, y, s) => {
  const [i, j] = [Math.floor(x), Math.floor(y)],
    [a, b] = [S(x - i), S(y - j)];
  return (
    (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) +
    (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b
  );
};
const rough = (x, y, s) =>
  (noise(x, y, s) * 4 + noise(x * 2.03, y * 2.03, s + 1) * 2 + noise(x * 4.1, y * 4.1, s + 2)) / 7;
/** @param {import('../../contracts').Region} r @returns {import('../../contracts').Ground} */
export function ground(r) {
  if (r.ground) return r.ground;
  const half = (r.river?.wide ?? 44) / 2,
    river = r.river && line(curve(r.river.line)),
    brook = r.brook && line(curve(r.brook)),
    bump = (L, x, y, k) =>
      (L || []).reduce(
        (s, q) => s + (k ? q[2] : 1) * Math.exp(-(((x - q[0]) / q[2 + k]) ** 2) - ((y - q[1]) / q[3 + k]) ** 2),
        0,
      ),
    floor = x => 16 - 0.00115 * x,
    marsh = (x, y) => clamp(1.6 * bump(r.marsh, x, y, 0) - 0.4),
    water = x => floor(x) - 0.9;
  const height = (x, y) => {
    const d = river ? river.d(x, y) : 1e9,
      b = brook ? brook.d(x, y) : 1e9;
    if (d < half) return water(x) - 2.2 * (1 - (d / half) ** 2);
    const hills =
        bump(r.hills, x, y, 1) * (0.55 + 0.9 * rough(x / 1500, y / 1500, 3)) + 34 * rough(x / 420, y / 420, 9),
      z = floor(x) + hills * (0.08 + 0.92 * S(d / 1300)) * (0.62 + 0.38 * S(b / 900)) * (1 - 0.6 * marsh(x, y));
    return water(x) + (z - water(x)) * S((d - half) / 16);
  };
  const wet = (x, y) =>
    river && river.d(x, y) < half ? water(x) - height(x, y) : brook && brook.d(x, y) < 1.8 ? 0.4 : 0;
  return { height, water, wet, marsh, woods: (x, y) => clamp((rough(x / 700, y / 700, 31) - 0.55) * 5) };
}
