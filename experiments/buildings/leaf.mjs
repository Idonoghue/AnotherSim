// Numbers a plant carries to the shaders in orbit-shaders.mjs. SIZES: how big, by the whole circles in its turn; the
// first two are 1.
export const SIZES = [1, 1, 0.62, 0.76, 0.88, 1.13, 1.27, 1.42],
  SORTS = {
    leaf: 0,
    evergreen: 1,
    twig: 2,
    may: 3,
    gorse: 4,
    berry: 5,
    early: 6,
    late: 7,
    frond: 8,
    cane: 9,
    needle: 10,
    round: 11,
  };
export const SOLID = 65536; // added to a seed: a plain piece, not a card of leaves (cluster.mjs)
// How a plant's leaves turn in autumn: see view/season.mjs. A leaf material carries the number as `dry`, which leaves
// have no other use for.
export const KIN = [
  'none',
  'oak',
  'elm',
  'beech',
  'ash',
  'willow',
  'alder',
  'thorn',
  'fruit',
  'lime',
  'bramble',
  'bracken',
  'evergreen',
  'hedge',
  'garden',
  'creeper',
  'wisteria',
];

// bright 0..1, n: a unit normal, sort: a name from SORTS.
// Turn that tilt with a model that is turned about z by (c, n). Whole and fraction of the brightness stay as they are.
export function turnSeed(sd, c, n) {
  const W = Math.floor(-sd),
    solid = W & SOLID,
    w = W & 65535,
    sort = w >> 12,
    f = -sd - W;
  let x = (((w >> 6) & 63) / 63) * 2 - 1,
    y = ((w & 63) / 63) * 2 - 1,
    z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  const X = c * x - n * y,
    Y = n * x + c * y;
  return leafSeed((f - 0.02) / 0.96, [X, Y, z], NAMES[sort]) - solid;
}
export function leafSeed(bright, n, sort = 'leaf') {
  const l = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) || 1;
  let x = n[0] / l,
    y = n[1] / l;
  if (n[2] < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  const q = v => Math.max(0, Math.min(63, Math.round((v * 0.5 + 0.5) * 63)));
  return -(SORTS[sort] * 4096 + q(x) * 64 + q(y) + 0.02 + 0.96 * Math.max(0, Math.min(1, bright)));
}
const NAMES = Object.keys(SORTS);
