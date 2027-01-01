// What the land wears at a time of year. Nothing here is baked: leaves come and go in the vertex shader, colours are
// worked out as a picture is drawn, and only
// the pattern of the fields (drills, corn, stubble, plough) is painted again, a few tiles at a time, when a month
// turns.
//   dressOf(month 0..12, any fraction) -> { show, turnTo, green, tint, bloom, bare }   for the uniforms of the same
//   names
import { SORTS, KIN } from '../../buildings/leaf.mjs';
import { srgb } from '../../buildings/shade.mjs';
import { CROPS, meanOf } from '../kits/land-ground.mjs';
const cl = x => (x < 0 ? 0 : x > 1 ? 1 : x),
  S = t => {
    t = cl(t);
    return t * t * (3 - 2 * t);
  },
  ramp = (m, a, b) => S((m - a) / (b - a)),
  mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Months count from the first of January, so 4.0 is the first of May. out: first leaf and full leaf. fall: first leaf
// down and last.
const LEAVES = {
  leaf: { out: [3.2, 4.35], fall: [9.6, 10.95] },
  early: { out: [3.4, 4.6], fall: [9.2, 10.4] },
  late: { out: [3.7, 4.8], fall: [9.9, 11.3] },
};
// How each kind turns: its colour, from when to when. held: what is left of that colour through the winter on leaves
// that stay on (hedges, bramble). most: how far it goes at the most. A creeper covers a whole wall, and turned to the
// last leaf it looked like red paint: boughs that are still half green, bronze and crimson beside each other don't.
const TURN = {
  oak: [0x64492e, 9.3, 10.6],
  elm: [0x806a35, 9.1, 10.4],
  beech: [0x7e4b2a, 9, 10.2],
  ash: [0x7a773f, 8.8, 9.9],
  willow: [0x7a7648, 9.1, 10.3],
  alder: [0x565434, 9.3, 10.6],
  thorn: [0x6e402c, 8.6, 9.9],
  fruit: [0x74613a, 8.8, 9.9],
  lime: [0x886d33, 8.2, 9.4],
  bramble: [0x563a30, 9, 11, 0.7],
  bracken: [0x60452e, 8.2, 9.4, 1],
  hedge: [0x5a5040, 9, 10.8, 1],
  creeper: [0x74302a, 8.4, 10, 0, 0.6],
  wisteria: [0x9c9250, 9.3, 10.2],
  garden: [0x7a6834, 9, 10.2],
  none: [0x6c6a40, 9.5, 11, 0.3],
};
// Open ground against how it looks in June: red, green and blue, month by month from January. The painter always paints
// June, and this does the rest.
const YEAR = {
  // turf, rough, moor, floor, lawn, beds, road
  1: [
    '1.17 .95 1.3',
    '1.18 .95 1.32',
    '1.12 .97 1.2',
    '1 1.01 .95',
    '.92 1.05 .82',
    '1 1 1',
    '1.1 1.03 1.04',
    '1.26 1.03 1.16',
    '1.12 .97 1.02',
    '1.1 .93 1.05',
    '1.13 .92 1.17',
    '1.17 .94 1.27',
  ],
  2: [
    '1.42 1.13 1.5',
    '1.44 1.13 1.52',
    '1.32 1.09 1.34',
    '1.2 1.1 1.15',
    '.96 1.08 .84',
    '1 1 1',
    '1.18 1.08 1.1',
    '1.46 1.16 1.26',
    '1.34 1.06 1.16',
    '1.3 1.02 1.18',
    '1.34 1.05 1.32',
    '1.4 1.11 1.44',
  ],
  3: [
    '1.12 .86 1.05',
    '1.14 .88 1.05',
    '1.1 .9 1',
    '1.02 .98 .95',
    '.95 1.05 .9',
    '1 1 1',
    '1.06 .98 1.15',
    '1.24 .9 1.6',
    '1.16 .88 1.35',
    '1.14 .85 1.05',
    '1.14 .82 1.02',
    '1.12 .84 1.05',
  ],
  4: [
    '1.22 1.05 1.12',
    '1.2 1.05 1.1',
    '1.25 1.4 1.05',
    '.9 1.6 .8',
    '.8 1.5 .75',
    '1 1 1',
    '1 1 1',
    '1.05 1 1',
    '1.35 1.1 .9',
    '1.35 1.06 .88',
    '1.4 1.06 .92',
    '1.28 1.05 1.05',
  ],
  5: [
    '1.22 .98 1.3',
    '1.22 .98 1.3',
    '1.12 1 1.15',
    '.98 1.06 .9',
    '.9 1.1 .78',
    '1 1 1',
    '1.04 1.02 1',
    '1.12 1.02 1.06',
    '1.05 1 1',
    '1.05 .96 1.02',
    '1.12 .95 1.15',
    '1.2 .97 1.25',
  ],
  6: [
    '.92 .87 1.02',
    '.92 .87 1.02',
    '.95 .9 1',
    '1 .95 1',
    '1.02 .98 .98',
    '1 1 1',
    '.98 1.03 .95',
    '1 1.02 .95',
    '1.05 .96 1',
    '1 .91 1',
    '1 .85 1',
    '1 .82 1.02',
  ],
  7: [
    '.66 .65 .68',
    '.67 .66 .69',
    '.74 .73 .75',
    '.86 .86 .86',
    '.96 .96 .96',
    '1 1 1',
    '1.1 1.09 1.07',
    '1.12 1.1 1.07',
    '1 1 1',
    '.84 .83 .84',
    '.7 .69 .71',
    '.66 .65 .67',
  ],
};
for (const k in YEAR) YEAR[k] = YEAR[k].map(q => q.split(' ').map(Number));
const FLOWERS = [0, 0, 0.1, 0.55, 1, 1, 0.9, 0.5, 0.25, 0.08, 0, 0];
const at = m => {
  const x = (((m - 0.5) % 12) + 12) % 12,
    i = Math.floor(x),
    f = x - i;
  return [i, (i + 1) % 12, S((f - 0.22) / 0.56)];
}; // the middle of a month is that month's own look, and the change is quick
const between = (T, m) => {
  const [i, j, t] = at(m);
  return Array.isArray(T[0]) ? mix(T[i], T[j], t) : T[i] + (T[j] - T[i]) * t;
};
const MEAN = CROPS.concat('spring').map(c => Array.from({ length: 12 }, (_, m) => meanOf(c, m)));

// Weather, as far as it lies on the ground: [how far into winter, hoar frost, snow, how wet]. It follows from the year,
// the month and the hour alone, so the same day always looks the same.
// Frost on clear mornings from November to March, gone by ten. Snow for a part of some months, mostly January and
// February.
const dice = (a, b) => {
  let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 5, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function weatherOf(year, month, hour) {
  const m = ((month % 12) + 12) % 12,
    i = Math.floor(m),
    part = m - i,
    cold = m > 6 ? ramp(m, 9.9, 11.4) : 1 - ramp(m, 2.2, 3.5),
    wet = m > 6 ? ramp(m, 9.2, 10.6) : 1 - ramp(m, 2.8, 4.1),
    odds = [0.75, 0.65, 0.15, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.35][i],
    from = 0.1 + 0.35 * dice(year, i + 40),
    long = 0.3 + 0.35 * dice(year, i + 80);
  const snow =
      dice(year, i) < odds
        ? S((part - from) / 0.06) * (1 - S((part - from - long) / 0.1)) * (0.6 + 0.4 * dice(year, i + 120))
        : 0,
    early = hour < 5 ? 1 : 1 - ramp(hour, 9, 12),
    late = ramp(hour, 21, 24),
    clear = dice(year, Math.floor(m * 4) + 200) < 0.6 ? 1 : 0.25;
  return [
    cold,
    cold * clear * Math.max(early, late) * (1 - Math.min(1, snow * 1.5)),
    snow,
    wet * (1 - Math.min(1, snow)),
  ];
}
export function dressOf(month) {
  const m = ((month % 12) + 12) % 12,
    show = new Float32Array(12).fill(1),
    on = {};
  for (const k in LEAVES) {
    const { out, fall } = LEAVES[k];
    on[k] = ramp(m, ...out) * (1 - ramp(m, ...fall));
    show[SORTS[k]] = on[k];
  }
  const bare = 1 - (on.leaf + on.early + on.late) / 3;
  show[SORTS.twig] = Math.min(on.leaf, on.early, on.late) > 0.97 ? 0 : 1;
  show[SORTS.may] = ramp(m, 3.55, 4.1) * (1 - ramp(m, 4.9, 5.35));
  show[SORTS.gorse] = 0.12 + 0.8 * ramp(m, 1.6, 3) * (1 - ramp(m, 5, 6.2));
  show[SORTS.berry] = ramp(m, 8.2, 9) * (1 - ramp(m, 11, 12));
  show[SORTS.frond] = m < 4.2 ? 0.72 - (0.3 * m) / 4.2 : ramp(m, 4.2, 5) * (1 - 0.28 * ramp(m, 10, 12));
  show[SORTS.cane] = m < 4 ? 0.45 + 0.55 * ramp(m, 2.8, 4) : 1 - 0.55 * ramp(m, 9.6, 11.8);
  const turnTo = new Float32Array(80);
  for (const [k, [hex, a, b, held = 0, most = 1]] of Object.entries(TURN)) {
    const i = KIN.indexOf(k) * 4,
      w =
        m > 6
          ? ramp(m, a, b) * (held ? 1 : 1)
          : held * (1 - ramp(m, k === 'bracken' ? 4.1 : 3, k === 'bracken' ? 4.5 : 4));
    turnTo.set(srgb(hex), i);
    turnTo[i + 3] = most * (held && m > 6 ? w * held + (1 - held) * 0 : w);
  }
  const fresh = ramp(m, 3, 4.2) * (1 - ramp(m, 4.8, 5.7)),
    tired = ramp(m, 6.3, 7.8) * (1 - ramp(m, 8.4, 9.4)),
    green = mix(mix([1, 1, 1], [1.08, 1.2, 0.78], fresh), [0.98, 0.9, 0.9], tired);
  // tint: 0 to 15 kinds of ground, then for every crop and the month it was painted in, what makes that into now.
  const tint = new Float32Array(112 * 3).fill(1);
  for (const k in YEAR) tint.set(between(YEAR[k], m), k * 3);
  MEAN.forEach((T, c) => {
    const now = between(T, m);
    for (let q = 0; q < 12; q++)
      tint.set(
        now.map((v, i) => v / T[q][i]),
        (16 + c * 12 + q) * 3,
      );
  });
  return {
    show,
    turnTo,
    green,
    tint,
    bloomNow: between(FLOWERS, m),
    bare,
    key: Math.round(on.leaf * 4) * 100 + Math.round(on.early * 4) * 10 + Math.round(on.late * 4),
    leafy: bare < 0.5,
  };
}
