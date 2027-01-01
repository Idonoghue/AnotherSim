// The painted signs on gables: what they say, which building has which, and the letters they are painted with. The
// words are Words' (out/signs.md).
// signFor(world, building) -> the name of one of them, or null. By the shop's trade and the building's seed; never the
// same twice in a street; an owner's name only if that owner is in the region and has an open works.
// The shader sets the letters and knows no words: view/town.mjs puts letterRows() into the free end of its place table,
// texts first and then the letters.
import { rng } from '../../buildings/core.mjs';
import { G, enter } from '../core/game.mjs';
import { pick } from '../core/time.mjs';
import { tradeOf } from './homes-shop.mjs';
import { cos, hypot, pow, sin } from '../core/sums.mjs';
const S = (kind, text, owner) => ({ kind, lines: text.split(' / '), owner });
export const SIGNS = [
  S('inn', "TOLLEY'S / ALES", 'tolley'),
  S('inn', "TOLLEY'S / FINE ALES / & STOUT", 'tolley'),
  S('inn', 'GOOD / STABLING'),
  S('inn', 'WINES / & SPIRITS'),
  S('inn', 'LIVERY / AND BAIT / STABLES'),
  S('inn', 'DINNERS / & TEAS'),
  S('inn', 'WELL AIRED / BEDS'),
  S('inn', 'COMMERCIAL / HOTEL'),
  S('grocer', 'TEAS & / PROVISIONS'),
  S('grocer', 'FAMILY / GROCER'),
  S('grocer', 'TEA DEALER / & GROCER'),
  S('grocer', 'HAMS / & BACON'),
  S('grocer', 'COFFEE / ROASTED / DAILY'),
  S('butcher', 'FAMILY / BUTCHER'),
  S('butcher', 'PORK / BUTCHER'),
  S('baker', 'BREAD / & FLOUR'),
  S('baker', 'BAKER & / CORN DEALER'),
  S('draper', 'DRAPER / & HOSIER'),
  S('draper', 'MILLINERY / & MANTLES'),
  S('draper', 'FAMILY / MOURNING'),
  S('draper', 'PALLISTER / LINENS / HOLM WEIR', 'pallister'),
  S('ironmonger', 'FURNISHING / IRONMONGER'),
  S('ironmonger', 'LAMPS / OIL & PAINT'),
  S('ironmonger', 'TOOLS / & CUTLERY'),
  S('ironmonger', 'CYCLES / REPAIRED'),
  S('ironmonger', 'OCKENDEN / STOVES / & GRATES', 'ockenden'),
  S('chemist', 'CHEMIST / & DRUGGIST'),
  S('chemist', 'DISPENSING / CHEMIST'),
  S('chemist', 'HORSE / & CATTLE / MEDICINES'),
  S('boots', 'BOOT & SHOE / MAKER'),
  S('boots', 'BOOTS / REPAIRED'),
  S('boots', 'LEATHER / & GRINDERY'),
  S('general', 'GENERAL / STORES'),
  S('general', 'COAL & COKE'),
  S('general', 'TOBACCO / & SNUFF'),
  S('general', 'CROCKERY / & GLASS'),
  S('general', 'CORN / & SEEDS'),
  S('general', 'BROOME / COLLIERY / HOUSE COAL', 'broome'),
  // The works' own, from number 38 on: the shader keeps these fresher, so whatever is added goes before them, and the
  // 69 in marked() in ../../buildings/facing.mjs goes up by as many.
  S('brewery', 'TOLLEY / BREWER', 'tolley'),
  S('foundry', 'OCKENDEN / IRONFOUNDER', 'ockenden'),
  S('mill', 'PALLISTER / LINEN MILL', 'pallister'),
  S('pit', 'BROOME / COLLIERY', 'broome'),
  S('kiln', 'LORRIMER / BRICKMAKER', 'lorrimer'),
];
// The same as entries of the registry, by name: 'inn-good-stabling'. What is painted on a wall is written down by this
// name (made.sign.look); the shader knows it by its place in the list.
const nameOf = ({ kind, lines }) =>
  `${kind}-${lines
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')}`;
export const ENTRIES = Object.fromEntries(
  SIGNS.map(q => [nameOf(q), { for: [q.kind], lines: q.lines, ...(q.owner ? { owner: q.owner } : {}) }]),
);
enter('signs', ENTRIES);
const NUMBER = new Map(SIGNS.map((q, i) => [nameOf(q), i]));
// The number of the sign that a building has, or -1
export const signNo = look => NUMBER.get(look) ?? -1;
const kindOf = b => (b.kit === 'shop' ? tradeOf(b.seed) : b.kit);
// What is painted on the wall of a building that has just gone up, or null. Never what somebody in the street has
// already, and those that have gone still count; an owner's name only while they are here and have an open works. It is
// asked once: a sign that has been painted stays
export function signFor(w, b) {
  const kind = kindOf(b),
    works = p => !!w.parties?.[p] && Object.values(w.firms || {}).some(f => f.owner === p && f.open),
    can = Object.fromEntries(
      Object.entries(G.signs).filter(([, e]) => e.for.includes(kind) && (!e.owner || works(e.owner))),
    );
  if (!Object.keys(can).length) return null;
  const street = w.plots[b.plot]?.on,
    not = new Set();
  for (const q of Object.values(w.buildings))
    if (q.made?.sign && q !== b && q.place === b.place && (q.kit === 'shop' || q.kit === 'inn'))
      if (w.plots[q.plot]?.on === street) not.add(q.made.sign.look);
  return pick(G, w, can, `${kind} ${b.seed}`, { strand: 'building', throw: rng(b.seed * 13 + 5)(), not })?.id ?? null;
}
// Which ends of a shop or inn a neighbour stands against, as sides of the kit (1 right, 3 left): nobody can read a sign
// there. A neighbour who came later doesn't count, so that no sign moves from one wall to another. f: from fits() in
// raise.mjs.
const inside = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
export function hemmed(w, b, f) {
  if (b.kit !== 'shop' && b.kit !== 'inn') return [];
  const [ox, oy] = w.places[b.place].at,
    C = cos(f.a),
    N = sin(f.a),
    at = (u, v) => [f.at[0] + ox + u * C - v * N, f.at[1] + oy + u * N + v * C],
    rows = Object.values(w.buildings).filter(
      q =>
        q !== b &&
        q.place === b.place &&
        ['shop', 'inn', 'terrace'].includes(q.kit) &&
        q.built <= Math.max(b.built, 1904),
    );
  return [
    [1, f.W + 2.5],
    [3, -2.5],
  ]
    .filter(([, u]) => [3, 7].some(v => rows.some(q => w.plots[q.plot] && inside(w.plots[q.plot].poly, ...at(u, v)))))
    .map(q => q[0]);
}
// For a kit drawn by itself, without a region.
export const anySign = (kind, roll) => {
  const L = SIGNS.map((_, i) => i).filter(i => SIGNS[i].kind === kind && !SIGNS[i].owner);
  return L.length ? L[Math.floor(roll * L.length)] : -1;
};

// ---- The letters: how far each spot of a small grid is from the edge of the brush stroke, in heights of a letter,
// less than nothing inside it. Between the spots the shader mixes, which keeps edges and bends clean at any size.
export const LETTERS = " ABCDEFGHIJKLMNOPRSTUVWY&'QXZ",
  COLS = 8,
  ROWS = 11,
  ACROSS = 0.74,
  TEXTS = 147; // TEXTS: rows for the words, three to a sign. ACROSS: a letter's width for its height
const arc = (x, y, rx, ry, a, b, n = 10) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [x + cos(t) * rx, y + sin(t) * ry];
  });
const l = 0.1,
  r = 0.64,
  m = 0.37,
  T = 0.92,
  B = 0.08,
  h = 0.5,
  bowl = (y0, y1, x = r) => [
    [l, y1],
    [x - 0.2, y1],
    ...arc(x - 0.2, (y0 + y1) / 2, 0.2, (y1 - y0) / 2, 90, -90),
    [l, y0],
  ];
const DRAW = {
  A: [
    [
      [0.05, B],
      [m, T],
      [0.69, B],
    ],
    [
      [0.17, 0.33],
      [0.57, 0.33],
    ],
  ],
  B: [
    [
      [l, B],
      [l, T],
    ],
    bowl(h, T, 0.6),
    bowl(B, h),
  ],
  C: [arc(m, h, 0.27, 0.42, 48, 312, 18)],
  D: [
    [
      [l, B],
      [l, T],
    ],
    [[l, T], [0.34, T], ...arc(0.34, h, 0.3, 0.42, 90, -90, 14), [l, B]],
  ],
  E: [
    [
      [r, T],
      [l, T],
      [l, B],
      [r, B],
    ],
    [
      [l, h],
      [0.54, h],
    ],
  ],
  F: [
    [
      [r, T],
      [l, T],
      [l, B],
    ],
    [
      [l, h],
      [0.54, h],
    ],
  ],
  G: [
    arc(m, h, 0.27, 0.42, 48, 340, 18),
    [
      [0.42, 0.44],
      [0.63, 0.44],
      [0.63, 0.12],
    ],
  ],
  H: [
    [
      [l, B],
      [l, T],
    ],
    [
      [r, B],
      [r, T],
    ],
    [
      [l, h],
      [r, h],
    ],
  ],
  I: [
    [
      [m, B],
      [m, T],
    ],
  ],
  J: [[[0.54, T], [0.54, 0.3], ...arc(0.33, 0.3, 0.21, 0.22, 0, -170)]],
  K: [
    [
      [l, B],
      [l, T],
    ],
    [
      [r, T],
      [l, 0.4],
    ],
    [
      [0.28, 0.56],
      [0.66, B],
    ],
  ],
  L: [
    [
      [l, T],
      [l, B],
      [r, B],
    ],
  ],
  M: [
    [
      [0.07, B],
      [0.07, T],
      [m, 0.3],
      [0.67, T],
      [0.67, B],
    ],
  ],
  N: [
    [
      [l, B],
      [l, T],
      [r, B],
      [r, T],
    ],
  ],
  O: [arc(m, h, 0.28, 0.42, 0, 360, 24)],
  P: [
    [
      [l, B],
      [l, T],
    ],
    bowl(0.44, T),
  ],
  R: [
    [
      [l, B],
      [l, T],
    ],
    bowl(0.46, T),
    [
      [0.36, 0.46],
      [0.66, B],
    ],
  ],
  S: [[...arc(m, 0.715, 0.25, 0.205, 30, 270, 12), ...arc(m, 0.295, 0.26, 0.215, 90, -150, 12)]],
  T: [
    [
      [0.05, T],
      [0.69, T],
    ],
    [
      [m, T],
      [m, B],
    ],
  ],
  U: [[[l, T], [l, 0.34], ...arc(m, 0.34, 0.27, 0.26, 180, 360, 14), [r, T]]],
  V: [
    [
      [0.05, T],
      [m, B],
      [0.69, T],
    ],
  ],
  W: [
    [
      [0.03, T],
      [0.2, B],
      [m, 0.74],
      [0.54, B],
      [0.71, T],
    ],
  ],
  Y: [
    [
      [0.05, T],
      [m, 0.46],
      [0.69, T],
    ],
    [
      [m, 0.46],
      [m, B],
    ],
  ],
  '&': [
    [
      [0.68, B],
      [0.24, 0.62],
      ...arc(0.35, 0.75, 0.14, 0.17, 200, -40, 12),
      [0.2, 0.47],
      ...arc(0.31, 0.28, 0.21, 0.2, 130, 325, 12),
      [0.66, 0.46],
    ],
  ],
  "'": [
    [
      [m, T],
      [m - 0.03, 0.72],
    ],
  ],
  Q: [
    arc(m, h, 0.28, 0.42, 0, 360, 24),
    [
      [0.42, 0.28],
      [0.68, 0.04],
    ],
  ],
  X: [
    [
      [0.08, T],
      [0.66, B],
    ],
    [
      [0.66, T],
      [0.08, B],
    ],
  ],
  Z: [
    [
      [l, T],
      [r, T],
      [l, B],
      [r, B],
    ],
  ],
};
const off = (x, y, [a, b], [c, d]) => {
  const u = c - a,
    v = d - b,
    t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1)));
  return hypot(x - a - u * t, y - b - v * t);
};
// Three rows of four numbers for each sign: twelve letters to a line, four in a number, then how many there are; the
// first line also says how many lines. After TEXTS rows the letters, COLS x ROWS each, four spots in a row.
export function letterRows() {
  const cell = (COLS * ROWS) / 4,
    out = new Float32Array((TEXTS + (LETTERS.length - 1) * cell) * 4);
  if (SIGNS.length * 3 > TEXTS) throw Error('more signs than there is room for');
  SIGNS.forEach((q, i) =>
    q.lines.forEach((t, k) => {
      const o = (i * 3 + k) * 4;
      if (t.length > 12) throw Error('too long for a line: ' + t);
      [...t].forEach((c, j) => {
        const n = LETTERS.indexOf(c);
        if (n < 0) throw Error('no letter ' + c);
        out[o + (j >> 2)] += n * pow(32, j & 3);
      });
      out[o + 3] = t.length + (k ? 0 : 32 * q.lines.length);
    }),
  );
  [...LETTERS].slice(1).forEach((c, n) => {
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const x = (i / (COLS - 1)) * ACROSS,
          y = j / (ROWS - 1);
        let d = 9;
        for (const L of DRAW[c]) for (let k = 1; k < L.length; k++) d = Math.min(d, off(x, y, L[k - 1], L[k]));
        out[(TEXTS + n * cell) * 4 + j * COLS + i] = d - 0.082;
      }
  });
  return out;
}
