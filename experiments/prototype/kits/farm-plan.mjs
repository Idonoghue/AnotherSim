// How a farmstead is laid out: which buildings, where, turned which way, round what sort of yard, inside what outline.
// A pure function of its sort, its seed and its size, so world/land.mjs can cut the plot from it and works-farm.mjs
// draw on it, and both agree.
//   farmPlan(sort, seed, W, D) -> { sort, W, D, outline: [[x, y], ...], pieces: [{ k, x, y, w, d, a, ... }], yard,
//   garden, orchard: [[x, y], ...], walls: [{ kind, pts, gaps, H }], way: [[x, y], ...], gate: [x, y] }
//   sizeOf(sort, seed, hectares) -> [W, D]     sortFor({ ha, high, near, old, h }) -> sort
// The frame: x along the lane, y away from it, the lane's edge at y = 0. outline is counter-clockwise and begins with
// its one straight side on the lane.
// A piece: x, y its middle; w along its front, d its depth; a which way the front runs, with the building on the left
// of it, as a house stands on its street: 0 looks at the lane, PI / 2 looks right, PI away from the lane, -PI / 2 left.
import { rng } from '../../buildings/core.mjs';
const PI = Math.PI,
  H = PI / 2;
// Sorts by what the farm is and how it grew. W, D: sizes in metres from the smallest to the biggest farm of the sort;
// ha: the land that carries it.
export const SORTS = {
  cot: { W: [28, 38], D: [30, 38], ha: [0, 20] }, // a few acres: a cottage, one byre, a sty and a rick
  long: { W: [54, 72], D: [27, 36], ha: [8, 45] }, // house, byre and barn under one line of roofs beside the lane
  ell: { W: [46, 58], D: [44, 54], ha: [16, 60] }, // barn across the back, byre down one side, the house by the lane
  // ranges put up one after the other round a yard, none quite square, the house apart in its garden
  court: { W: [60, 74], D: [54, 64], ha: [35, 200] },
  // built in one go for a landlord in the 1860s: a square of brick ranges with an arch
  model: { W: [78, 92], D: [62, 74], ha: [62, 400] },
  // two long cowhouses facing each other over setts, a dairy by the house
  dairy: { W: [56, 68], D: [46, 56], ha: [22, 110] },
  fold: { W: [50, 62], D: [48, 58], ha: [10, 120] }, // sheep: house and barn end to end on the hill, walled folds below
  pond: { W: [56, 68], D: [54, 64], ha: [24, 120] }, // old buildings gathered round the horse pond
  corner: { W: [54, 66], D: [50, 60], ha: [18, 80] }, // wedged into the corner of two hedges, its ranges along both
};
// What each sort is as a rule built of. Stone on the hill, brick in the valley and wherever it was built late, timber
// and cob where it is old.
export const SUITS = {
  cot: ['stone', 'brick', 'timber', 'cob'],
  long: ['stone', 'timber', 'cob'],
  ell: ['stone', 'brick', 'timber'],
  court: ['stone', 'brick', 'timber', 'cob'],
  model: ['brick'],
  dairy: ['brick', 'stone'],
  fold: ['stone'],
  pond: ['stone', 'timber', 'cob'],
  corner: ['stone', 'brick'],
};
export const wallsFor = (sort, { high = 0, old = 0.5, h }) =>
  SUITS[sort]
    .map((k, i) => [
      k,
      {
        stone: 0.35 + 1.3 * high,
        brick: 1 - 0.75 * old,
        timber: 0.35 + 0.6 * old - 0.8 * high,
        cob: 0.15 + 0.7 * old - 0.8 * high,
      }[k] +
        0.75 * h(20 + i),
    ])
    .sort((a, b) => b[1] - a[1])[0][0];
const half = v => Math.round(v * 2) / 2;
export function sizeOf(sort, seed, ha = 30) {
  const S = SORTS[sort],
    r = rng(seed * 13 + 5),
    t = Math.max(0, Math.min(1, (ha - S.ha[0]) / (Math.min(S.ha[1], S.ha[0] + 90) - S.ha[0]))) * 0.75 + 0.25 * r();
  return [half(S.W[0] + (S.W[1] - S.W[0]) * t), half(S.D[0] + (S.D[1] - S.D[0]) * (t * 0.6 + 0.4 * r()))];
}
// What sort of farm grows up on such land. ha: its size; high: 0 valley, 1 hill; old: 0 lately enclosed, 1 long ago;
// near: 0..1 how near a village; h(n): numbers from 0 to 1 of its own; near2: what the neighbours are, for nobody
// builds quite like next door.
export function sortFor({ ha, high = 0, near = 0, old = 0.5, h, near2 = [] }) {
  let best = null,
    i = 0;
  for (const [k, S] of Object.entries(SORTS)) {
    i++;
    if (ha < S.ha[0] * 0.8 || ha > S.ha[1]) continue;
    const s =
      {
        cot: ha < 16 ? 2 : 0.8,
        long: 0.7 + 0.8 * old,
        ell: 1,
        court: 0.7 + 0.5 * old,
        model: 1.4 - 1.3 * old + (ha > 90 ? 0.6 : 0),
        dairy: 0.5 + 0.9 * near - 0.6 * high,
        fold: 2.4 * high - 0.2,
        pond: 0.75 + 0.3 * old - 0.6 * high,
        corner: 0.85,
      }[k] +
      1.1 * h(i) -
      near2.filter(q => q === k).length * 0.7;
    if (!best || s > best.s) best = { s, k };
  }
  return best?.k ?? 'ell';
}

export function farmPlan(sort, seed, W, D) {
  W = half(W);
  D = half(D);
  const r = rng(seed * 101 + 17),
    L = [],
    walls = [],
    P = (k, x, y, w, d, a = 0, o = {}) => {
      const p = { k, x, y, w, d, a, ...o };
      L.push(p);
      return p;
    },
    j = q => r.range(-q, q),
    plan = { sort, W, D, pieces: L, walls, yard: null, garden: null, orchard: null, way: null };
  let out;
  const box = (x0, y0, x1, y1, q = 0.8) => [
      [x0 + j(q), y0],
      [x1 + j(q), y0],
      [x1 + j(q), y1 + j(q)],
      [x0 + j(q), y1 + j(q)],
    ],
    wall = (kind, pts, o = {}) => walls.push({ kind, pts, ...o });
  // Small things a yard collects. at: spots that are free.
  const clutter = at => {
    const K = ['cart', 'roller', 'plough', 'logs', 'trough', 'hurdles', 'barrels', 'harrow', 'stones', 'pump'];
    for (let i = K.length - 1; i > 0; i--) {
      const q = Math.floor(r() * (i + 1));
      [K[i], K[q]] = [K[q], K[i]];
    }
    if (!K.slice(0, at.length).includes('trough')) K[0] = 'trough';
    at.forEach(([x, y, a], i) => P(K[i], x + j(0.5), y + j(0.5), 0, 0, (a ?? r.range(0, 6.28)) + j(0.2)));
  };
  if (sort === 'cot') {
    const t = j(0.07),
      end = r.chance(0.5),
      hx = W * 0.27,
      hy = D * 0.3;
    P('house', hx, hy, end ? 5.4 : 8.6, end ? 8.4 : 5.4, t, { floors: r.chance(0.35) ? 1 : 2, small: 1 });
    const by = P('byre', W * 0.72, D * 0.6, r.range(7.5, 10), 4.6, -H + j(0.3), { h: 2.5 });
    P('sty', W * 0.76, D * 0.24, 5, 4.4, PI + j(0.25));
    P('rick', W * 0.42, D * 0.8, 2, 0, j(0.4), { round: r.chance(0.6) });
    if (r.chance(0.5)) P('shed', W * 0.2, D * 0.66, 4.6, 3, H + j(0.2), { h: 2.2 });
    P('midden', by.x - 5.2, by.y + 2.4, 2.4, 1.8);
    plan.garden = [
      [0.5, 0.4],
      [W * 0.5, 0.4],
      [W * 0.5, D * 0.46],
      [0.8, D * 0.5],
    ];
    plan.yard = [
      [W * 0.53, 0.2],
      [W * 0.7, 0.2],
      [W * 0.86, D * 0.36],
      [W * 0.84, D * 0.8],
      [W * 0.5, D * 0.84],
      [W * 0.4, D * 0.6],
      [W * 0.54, D * 0.42],
    ];
    plan.orchard = r.chance(0.6)
      ? [
          [1.4, D * 0.56],
          [W * 0.3, D * 0.56],
          [W * 0.3, D * 0.86],
          [2.6, D * 0.8],
        ]
      : null;
    plan.way = [
      [W * 0.61, 0.2],
      [W * 0.62, D * 0.3],
      [W * 0.58, D * 0.56],
    ];
    plan.beds = [[W * 0.08, D * 0.4, W * 0.2, D * 0.08]];
    wall(
      r.pick(['pales', 'stone', 'hedge']),
      [
        [W * 0.5, 0.6],
        [W * 0.5, D * 0.46],
      ],
      { H: 1 },
    );
    wall(
      'hedge',
      [
        [1, 0.7],
        [W * 0.5 - 1.2, 0.7],
      ],
      { H: 1.1, gaps: [[hx - 1.8, hx - 0.4]] },
    );
    clutter([
      [W * 0.5, D * 0.62],
      [W * 0.66, D * 0.84],
    ]);
    out = [
      [0, 0],
      [W * 0.82, 0],
      [W, D * 0.2],
      [W * 0.96, D * 0.82],
      [W * 0.62, D],
      [W * 0.22, D * 0.95],
      [0, D * 0.66],
    ];
  } else if (sort === 'long') {
    const b = r.range(8, 10.5),
      t = j(0.035),
      hw = r.range(10.5, 12.5),
      bw = r.range(10, 14),
      nw = r.range(14, 18),
      x0 = 3 + r() * 2,
      sw = Math.max(0, W - x0 - hw - bw - nw - 9),
      y = u => b + (u - W / 2) * Math.tan(t);
    let u = x0;
    const place = (k, w, d, o) => {
      const p = P(k, u + w / 2, y(u + w / 2) + d / 2, w, d, t, o);
      u += w - 0.1;
      return p;
    };
    place('house', hw, 6.6, { floors: 2, ends: 0 });
    const by = place('byre', bw, 6.2, { h: 3.2, joined: 1 });
    place('barn', nw, 7.6, { h: 4.9, joined: 1 });
    if (sw > 5.5) place('shed', Math.min(sw, 9), 5.2, { open: 1, h: 2.7, joined: 1 });
    P('sty', W - 4.2, 4.2, 5, 4.4, -H + j(0.2));
    P('midden', by.x + 1, b - 3.6, 2.8, 1.9);
    plan.garden = [
      [0.6, 0.4],
      [x0 + hw + 0.8, 0.4],
      [x0 + hw + 0.5, b + 0.4],
      [x0 + hw, b + 7.4],
      [x0 + hw - 1, D * 0.78],
      [1, D * 0.7],
    ];
    const k = r.chance(0.5);
    for (let i = 0; i < (W > 62 ? 3 : 2); i++)
      P('rick', W * (0.56 + 0.15 * i), b + 7.6 + (D - b - 7.6) * 0.52 + j(0.4), 2, 0, j(0.25), { round: k });
    plan.yard = [
      [x0 + hw + 1.6, 0.1],
      [W - 1.2, 0.1],
      [W - 1, b + 1],
      [W * 0.93, b + 8],
      [W * 0.5, b + 7],
      [x0 + hw + 1.4, b + 2],
    ];
    plan.orchard = [
      [2, D * 0.56],
      [W * 0.36, D * 0.6],
      [W * 0.34, D * 0.86],
      [W * 0.1, D * 0.82],
    ];
    plan.way = [
      [W * 0.62, 0.1],
      [W * 0.64, b * 0.5],
      [u - nw * 0.5, b - 0.4],
    ];
    plan.beds = [[1.6, b + 8.2, hw * 0.7, 2.8]];
    wall(
      r.pick(['stone', 'hedge', 'pales']),
      [
        [1, 0.7],
        [x0 + hw + 0.9, 0.7],
      ],
      { H: 1.05, gaps: [[x0 + hw * 0.5 - 1.6, x0 + hw * 0.5 - 0.4]] },
    );
    wall(
      'stone',
      [
        [x0 + hw + 0.9, 0.7],
        [x0 + hw + 0.7, b - 0.4],
      ],
      { H: 1.1 },
    );
    wall(
      'rails',
      [
        [W * 0.46, b + 8.6],
        [W * 0.47, D * 0.88],
        [W * 0.8, D * 0.9],
      ],
      {},
    );
    clutter([
      [W * 0.5, 3.2],
      [W - 9, b - 1.6],
      [W * 0.47, b + 7.6],
    ]);
    out = [
      [0, 0],
      [W, 0],
      [W * 0.99, D * 0.62],
      [W * 0.84, D * 0.97],
      [W * 0.46, D],
      [W * 0.22, D * 0.9],
      [0, D * 0.74],
    ];
  } else if (sort === 'ell') {
    const t = j(0.05),
      bw = r.range(17, 21),
      bx = W - 7.8 - bw / 2,
      by = D - 9.4;
    P('barn', bx, by, bw, 7.8, t, { h: 5 });
    const g = D * 0.5;
    P('byre', W - 5.2, by - 4.4 - g / 2, g, 5.8, -H + t + j(0.03), { h: 3 });
    const hw = r.range(10.5, 12.5),
      end = r.chance(0.4);
    P('house', 8.2, end ? 12.6 : 10.4, end ? 6.8 : hw, end ? 11 : 6.8, j(0.05), { floors: 2 });
    if (r.chance(0.75)) P('shed', W * 0.56, 3.6, 10, 4.8, PI + j(0.04), { open: 1, h: 2.6 });
    P('sty', 4.4, D * 0.52, 5, 4.4, H + j(0.15));
    P('midden', W * 0.62, D * 0.5, 3.4, 2.4);
    const k = r.chance(0.5);
    P('rick', W * 0.2, D * 0.8, 2, 0, j(0.3), { round: k });
    P('rick', W * 0.33, D * 0.87, 2, 0, j(0.3), { round: k });
    plan.garden = [
      [0.6, 0.4],
      [15.6, 0.4],
      [15.8, 20.4],
      [0.8, 20.8],
    ];
    plan.yard = [
      [W * 0.37, 0.1],
      [W * 0.37 + 7.6, 0.1],
      [W * 0.46, 7.6],
      [W - 8.6, 8],
      [W - 8.2, by - 4],
      [W * 0.3, by - 1],
      [W * 0.15, D * 0.6],
      [16.8, D * 0.42],
    ];
    plan.way = [
      [W * 0.37 + 3.6, 0.1],
      [W * 0.43, 10],
      [W * 0.55, D * 0.42],
      [bx, by - 5],
    ];
    plan.orchard = r.chance(0.5)
      ? [
          [1, D * 0.62],
          [6, D * 0.62],
          [7, D * 0.72],
          [2, D * 0.7],
        ]
      : null;
    plan.beds = [[2.2, 16, 9, 2.8]];
    wall(
      'stone',
      [
        [0.8, 0.7],
        [15.8, 0.7],
        [16, 20.6],
        [5, 21],
      ],
      {
        H: 1.15,
        gaps: [
          [7.4, 8.6],
          [33.4, 34.8],
        ],
      },
    );
    wall(
      'stone',
      [
        [W * 0.37 + 9.6, 0.8],
        [W - 1, 0.8],
        [W - 1, 8.4],
      ],
      { H: 1.25 },
    );
    wall(
      'rails',
      [
        [W * 0.1, D * 0.66],
        [W * 0.4, D * 0.72],
        [W * 0.42, by + 3],
      ],
      { gaps: [[4, 7.6]] },
    );
    clutter([
      [W * 0.3, D * 0.56],
      [W * 0.78, D * 0.3],
      [W * 0.45, D * 0.64],
      [W * 0.5, 8.6],
    ]);
    out = [
      [0, 0],
      [W, 0],
      [W, D * 0.93],
      [W * 0.8, D],
      [W * 0.3, D * 0.98],
      [W * 0.07, D * 0.84],
      [0, D * 0.6],
    ];
  } else if (sort === 'court') {
    const cx = W * 0.63,
      cy = D * 0.5,
      e = () => j(0.13),
      bw = r.range(19, 24);
    P('barn', cx - 1, D - 9.8, bw, 8.4, e() * 0.6, { h: 5.3, hip: 1 });
    const b2 = r.range(17, 21);
    P('byre', W - 6, cy - 1, b2, 6, -H + e(), { h: 3, vents: 2 });
    P('stable', cx - 15.4, cy + 3.4, r.range(11, 14), 5.8, H + e(), { h: 3.4, loft: 1 });
    P('shed', cx + 5, 6.8, r.range(10, 13), 5, PI + e(), { open: 1, h: 2.8 });
    if (r.chance(0.8)) P('granary', cx - 8.6, 9.4, 4.8, 4.8, PI + j(0.2));
    const hw = r.range(11.5, 13.5);
    P('house', 9.6, 12.4, hw, 7.4, j(0.08), { floors: 2, wing: r.chance(0.5) ? 1 : 0 });
    P('midden', cx + 2, cy + 1, 4, 3);
    P('sty', 4.6, D * 0.44, 6.4, 4.6, H + j(0.15));
    const k = r.chance(0.45);
    [
      [0.16, 0.84],
      [0.3, 0.9],
      [0.22, 0.66],
    ].forEach(([u, v], i) => {
      if (i < 2 || W > 66) P('rick', W * u, D * v, 2.1, 0, j(0.4), { round: k });
    });
    plan.garden = [
      [0.8, 0.4],
      [W * 0.33, 0.4],
      [W * 0.34, 23],
      [0.8, 24.6],
    ];
    plan.orchard = null;
    plan.yard = [
      [W * 0.4, 0.1],
      [W * 0.4 + 7, 0.1],
      [W * 0.5, 6],
      [W * 0.62, 9.8],
      [W * 0.82, 9.4],
      [W - 9.4, D * 0.3],
      [W - 9, D * 0.72],
      [cx + 7, D - 14.8],
      [cx - 11, D - 14.6],
      [cx - 12, D * 0.4],
      [W * 0.38, 12],
    ];
    plan.way = [
      [W * 0.4 + 3.4, 0.1],
      [W * 0.46, 9],
      [W * 0.55, D * 0.36],
      [cx - 1, D - 15],
    ];
    plan.beds = [[2.4, 18.4, 8, 3.4]];
    plan.trees = [
      [2.4, 3],
      [W * 0.29, 3.4],
      [2.6, 15],
    ];
    wall(
      'stone',
      [
        [0.9, 0.7],
        [W * 0.335, 0.7],
        [W * 0.345, 23.2],
        [3, 24.8],
      ],
      {
        H: 1.2,
        gaps: [
          [9.2, 10.6],
          [W * 0.335 + 12, W * 0.335 + 13.4],
        ],
      },
    );
    wall(
      'stone',
      [
        [W * 0.4 + 8.4, 0.8],
        [W - 2, 1],
        [W - 1.4, D * 0.2],
      ],
      { H: 1.4 },
    );
    wall(
      'rails',
      [
        [W * 0.07, D * 0.57],
        [W * 0.33, D * 0.6],
        [W * 0.38, D * 0.93],
      ],
      { gaps: [[6, 9.8]] },
    );
    clutter([
      [cx + 7, cy - 6],
      [cx - 9.6, cy - 5],
      [cx + 8, D - 16.4],
      [W * 0.37, 15],
      [cx - 8, D - 16.6],
    ]);
    out = [
      [0, 0],
      [W * 0.95, 0],
      [W, D * 0.1],
      [W, D * 0.82],
      [W * 0.88, D * 0.97],
      [W * 0.42, D],
      [W * 0.12, D * 0.97],
      [0.4, D * 0.76],
      [0, D * 0.4],
    ];
  } else if (sort === 'model') {
    const x0 = W * 0.36,
      x1 = W - 2,
      y0 = 5,
      y1 = D - 12,
      w = x1 - x0,
      d = y1 - y0,
      m = (x0 + x1) / 2;
    P('barn', m, D - 7.6, w * 0.7, 9.4, 0, { h: 6, brick: 1, vents: 3 });
    P('byre', x1 - 3.4, (y0 + y1) / 2 + 0.6, d - 2, 6.6, -H, { h: 3.4, vents: 4, brick: 1 });
    P('byre', x0 + 3.4, (y0 + y1) / 2 + 0.6, d - 2, 6.6, H, { h: 3.4, vents: 4, brick: 1, off: 1 });
    P('arch', m, y0 + 3, w, 6, 0, { h: 3.6, brick: 1 });
    if (r.chance(0.65)) P('cover', m, (y0 + y1) / 2 + 3, 13, d * 0.38, 0, { h: 4 });
    if (r.chance(0.45)) P('stack', x1 - 1.9, D - 9, 1, 1);
    P('house', W * 0.155, 14.6, 13.4, 9.6, 0, { floors: 2, big: 1 });
    P('dutch', W * 0.15, D - 13, 14, 7.4, 0);
    P('rick', W * 0.08, D - 25, 2.2, 0, 0, { round: false });
    P('rick', W * 0.22, D - 25, 2.2, 0, 0, { round: false });
    P('midden', m + w * 0.16, y0 + 12, 3.6, 3);
    plan.garden = [
      [0.8, 0.4],
      [W * 0.31, 0.4],
      [W * 0.315, 27],
      [0.8, 27],
    ];
    plan.yard = [
      [x0, 0.1],
      [x1, 0.1],
      [x1 + 0.8, y1 + 4],
      [x0 - 3, y1 + 5],
      [2, D - 7],
      [2, D - 21],
      [x0 - 4, D - 22],
      [x0 - 1.6, 9],
    ];
    plan.paved = [
      [x0 + 7, y0 + 6.4],
      [x1 - 7, y0 + 6.4],
      [x1 - 7, y1 - 0.6],
      [x0 + 7, y1 - 0.6],
    ];
    plan.way = [
      [m, 0.1],
      [m, 12],
      ...(L.some(p => p.k === 'cover')
        ? [
            [m - w * 0.2, y0 + 15],
            [m - w * 0.24, y1 - 9],
            [m - w * 0.1, y1 - 3.5],
          ]
        : [
            [m + w * 0.06, (y0 + y1) / 2],
            [m, y1 - 3],
          ]),
    ];
    plan.beds = [
      [2.2, 22, 9, 3.6],
      [13, 22, 8, 3.6],
    ];
    plan.trees = [
      [2.6, 3],
      [W * 0.28, 3],
      [2.4, 18],
      [W * 0.285, 19],
    ];
    wall(
      'brick',
      [
        [0.9, 0.7],
        [W * 0.31, 0.7],
        [W * 0.315, 27.4],
        [1, 27.4],
      ],
      {
        H: 1.5,
        gaps: [
          [W * 0.155 - 1, W * 0.155 + 0.7],
          [W * 0.31 + 20, W * 0.31 + 21.4],
        ],
      },
    );
    wall(
      'brick',
      [
        [W * 0.34, 0.8],
        [m - 4.4, 0.8],
      ],
      { H: 1.3 },
    );
    wall(
      'brick',
      [
        [m + 4.4, 0.8],
        [x1, 0.8],
      ],
      { H: 1.3 },
    );
    clutter([
      [m - w * 0.2, y0 + 10],
      [x0 - 5.6, D - 20],
      [x0 - 6, 31],
      [m - 5, y1 - 2],
    ]);
    out = [
      [0, 0],
      [W, 0],
      [W, D * 0.93],
      [W * 0.97, D],
      [W * 0.05, D],
      [0, D * 0.95],
    ];
  } else if (sort === 'dairy') {
    const l = r.range(0.52, 0.6) * D,
      gap = 9.6,
      x = W * 0.33,
      y = 5 + l / 2;
    P('byre', x - gap / 2 - 3.1, y, l, 6, H + j(0.02), { h: 3.1, vents: 3 });
    P('byre', x + gap / 2 + 3.1, y + 1.5, l - 3, 6, -H + j(0.02), { h: 3.1, vents: 2, off: 1 });
    if (r.chance(0.6)) P('dutch', x + 1, D - 8, 15, 7.4, j(0.04));
    else P('barn', x + 1, D - 7.8, 17, 7.6, j(0.05), { h: 4.9 });
    const hx = W * 0.77;
    P('house', hx, 11.4, 11.5, 7, j(0.06), { floors: 2, dairy: 1 });
    P('shed', W * 0.82, D * 0.56, 9, 4.8, H + PI + j(0.12), { open: 1, h: 2.6 });
    P('midden', x + 1, D * 0.69, 3.4, 2.2);
    P('churns', x + gap / 2 - 0.6, 2, 2.4, 1);
    const k = r.chance(0.5);
    P('rick', W * 0.62, D * 0.84, 2, 0, j(0.3), { round: k });
    if (W > 60) P('rick', W * 0.76, D * 0.8, 2, 0, j(0.3), { round: k });
    plan.garden = [
      [W * 0.62, 0.4],
      [W - 1, 0.4],
      [W - 1, 21],
      [W * 0.63, 21.4],
    ];
    plan.yard = [
      [1, 0.1],
      [W * 0.56, 0.1],
      [W * 0.6, 6],
      [W * 0.59, D * 0.6],
      [W * 0.74, D * 0.5],
      [W * 0.75, D * 0.72],
      [W * 0.55, D * 0.8],
      [x + 9, D - 12.4],
      [x - 9, D - 12],
      [2, D * 0.72],
    ];
    plan.paved = [
      [x - gap / 2, 1],
      [x + gap / 2, 1],
      [x + gap / 2, 5 + l],
      [x - gap / 2, 5 + l],
    ];
    plan.way = [
      [x, 0.1],
      [x, D * 0.4],
      [x + 2, D * 0.7],
    ];
    plan.beds = [[W * 0.66, 17, 8, 2.8]];
    wall(
      'hedge',
      [
        [W * 0.62, 0.7],
        [W - 1, 0.7],
      ],
      { H: 1.2, gaps: [[hx - W * 0.62 - 0.7, hx - W * 0.62 + 0.7]] },
    );
    wall(
      'stone',
      [
        [W * 0.62, 0.7],
        [W * 0.63, 21.6],
        [W - 1.2, 21.2],
      ],
      { H: 1.1, gaps: [[12, 13.4]] },
    );
    wall(
      'rails',
      [
        [x - gap / 2 - 5, 5 + l + 1.6],
        [x - 6, D * 0.78],
        [x - 8, D - 9],
      ],
      {},
    );
    clutter([
      [W * 0.57, D * 0.4],
      [W * 0.58, 3],
      [W * 0.7, D * 0.66],
      [3.6, D * 0.76],
    ]);
    out = [
      [0, 0],
      [W, 0],
      [W, D * 0.44],
      [W * 0.92, D * 0.88],
      [W * 0.66, D],
      [W * 0.1, D],
      [0, D * 0.8],
    ];
  } else if (sort === 'fold') {
    const t = j(0.09),
      hw = 10.4,
      nw = r.range(12, 15),
      y = D * 0.64,
      x = W * 0.28;
    P('house', x, y, hw, 6.6, t, { floors: 2, low: 1 });
    P('barn', x + hw / 2 + nw / 2 - 0.1, y + ((hw + nw) / 2) * Math.tan(t) + 0.3, nw, 7.2, t, { h: 4.6, joined: 1 });
    P('shed', W - 7.4, D * 0.72, 11, 4.6, -H + j(0.25), { open: 1, h: 2.4 });
    P('rick', W * 0.56, D * 0.87, 2, 0, j(0.3), { round: true });
    P('hurdles', W * 0.5, D * 0.5, 0, 0, j(0.5));
    P('stones', W * 0.12, D * 0.84, 0, 0, 0);
    P('trough', W * 0.46, D * 0.43, 0, 0, t + j(0.2));
    P('logs', x - 1, y + 5.4, 0, 0, t);
    const ring = (cx, cy, R, a0, sq = 1) =>
        Array.from({ length: 13 }, (_, i) => {
          const a = a0 + (i / 12) * 2 * PI,
            q = R * (1 + 0.1 * Math.sin(a * 2 + seed));
          return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * sq];
        }),
      R1 = W * 0.115,
      R2 = W * 0.1,
      f1 = [W * 0.2, D * 0.24],
      f2 = [W * 0.8, D * 0.2];
    const long = R => 2 * PI * R;
    wall('stone', ring(...f1, R1, 0.9), { H: 1.35, gaps: [[1.4, 3.2]] });
    wall('stone', ring(...f2, R2, 2.2, 0.85), { H: 1.35, gaps: [[1.2, 2.8]] });
    const a = [W * 0.36, D * 0.06],
      b = [W * 0.66, D * 0.05],
      c = [W * 0.67, D * 0.34],
      d = [W * 0.35, D * 0.38];
    wall('stone', [a, b, c, d, a], {
      H: 1.4,
      gaps: [
        [W * 0.36, W * 0.36 + 2.2],
        [W * 0.3 + D * 0.29 + W * 0.2, W * 0.3 + D * 0.29 + W * 0.2 + 2],
      ],
    });
    wall(
      'stone',
      [
        [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        [(c[0] + d[0]) / 2 + 1, (c[1] + d[1]) / 2],
      ],
      { H: 1.2, gaps: [[4, 5.8]] },
    );
    plan.flock = [
      [...f1, R1 * 0.7, 9],
      [W * 0.44, D * 0.21, W * 0.055, 8],
      [...f2, R2 * 0.6, 5],
    ];
    plan.garden = [
      [W * 0.04, D * 0.52],
      [x + hw / 2 + 0.6, D * 0.5],
      [x + hw / 2 + 0.4, y - 3.4],
      [W * 0.05, y - 3],
    ];
    plan.yard = [
      [W * 0.7, 0.1],
      [W * 0.78, 0.1],
      [W * 0.74, D * 0.2],
      [W * 0.74, D * 0.4],
      [W * 0.86, D * 0.56],
      [W * 0.84, D * 0.84],
      [W * 0.66, D * 0.7],
      [W * 0.44, D * 0.52],
      [W * 0.34, D * 0.5],
      [W * 0.36, D * 0.4],
      [W * 0.69, D * 0.38],
    ];
    plan.way = [
      [W * 0.725, 0.1],
      [W * 0.71, D * 0.3],
      [W * 0.62, D * 0.44],
      [W * 0.5, D * 0.53],
    ];
    plan.beds = [[W * 0.07, D * 0.53, 6, 2]];
    wall(
      'stone',
      [
        [W * 0.03, y - 3.6],
        [W * 0.035, D * 0.5],
        [x + hw / 2 + 0.7, D * 0.49],
        [x + hw / 2 + 0.6, y - 3.6],
      ],
      { H: 1.1, gaps: [[D * 0.14 + W * 0.22, D * 0.14 + W * 0.22 + 1.4]] },
    );
    clutter([
      [W * 0.82, D * 0.5],
      [W * 0.74, D * 0.86],
    ]);
    out = [
      [W * 0.06, 0],
      [W * 0.93, 0],
      [W, D * 0.18],
      [W, D * 0.74],
      [W * 0.86, D * 0.95],
      [W * 0.5, D],
      [W * 0.1, D * 0.95],
      [0, D * 0.7],
      [0, D * 0.16],
    ];
  } else if (sort === 'pond') {
    const px = W * 0.53,
      py = D * 0.5;
    P('pond', px, py, r.range(12, 15), r.range(9, 11.5), j(0.4));
    P('house', W * 0.19, D * 0.3, 11.5, 6.8, H + j(0.14), { floors: 2, wing: r.chance(0.5) ? 1 : 0 });
    P('barn', W * 0.5, D - 8.8, r.range(17, 20), 7.8, j(0.16), { h: 5, hip: 1 });
    P('byre', W - 7.6, D * 0.56, r.range(13, 16), 5.6, -H - r.range(0.05, 0.3), { h: 2.9 });
    P('shed', W * 0.74, 6.8, 11, 4.9, PI + r.range(0.08, 0.3), { open: 1, h: 2.6 });
    P('stable', W * 0.17, D * 0.72, 9.5, 5.4, H - r.range(0.25, 0.5), { h: 3.2, loft: 1 });
    P('midden', W * 0.76, D * 0.7, 3, 2.2);
    if (r.chance(0.6)) P('granary', W * 0.46, 7.4, 4.6, 4.6, PI + j(0.3));
    P('rick', W * 0.8, D * 0.86, 2, 0, j(0.4), { round: r.chance(0.6) });
    P('rick', W * 0.3, D * 0.9, 2, 0, j(0.4), { round: true });
    plan.garden = [
      [0.8, 0.8],
      [W * 0.34, 0.4],
      [W * 0.33, D * 0.09],
      [W * 0.13, D * 0.12],
      [W * 0.11, D * 0.5],
      [0.8, D * 0.52],
    ];
    plan.yard = [
      [W * 0.4, 0.1],
      [W * 0.53, 0.1],
      [W * 0.56, 9],
      [W * 0.84, 11],
      [W * 0.85, D * 0.4],
      [W * 0.84, D * 0.72],
      [W * 0.68, D * 0.78],
      [W * 0.34, D * 0.78],
      [W * 0.28, D * 0.6],
      [W * 0.28, D * 0.2],
    ];
    plan.way = [
      [W * 0.455, 0.1],
      [W * 0.4, D * 0.2],
      [W * 0.34, D * 0.46],
      [W * 0.38, D * 0.72],
      [W * 0.47, D - 14],
    ];
    plan.beds = [[W * 0.03, D * 0.2, 4, 8]];
    plan.trees = [
      [px + 9.6, py - 4, 1],
      [px - 1, py + 7.4, 1],
      [2.6, 3],
      [W * 0.05, D * 0.46],
    ];
    wall(
      'hedge',
      [
        [1, D * 0.53],
        [1, 1],
        [W * 0.34, 0.8],
      ],
      { H: 1.3 },
    );
    wall(
      'pales',
      [
        [W * 0.34, 0.8],
        [W * 0.33, D * 0.1],
      ],
      { H: 1 },
    );
    wall(
      'rails',
      [
        [px - 6, py - 7.6],
        [px + 3, py - 7.4],
        [px + 8, py - 5],
      ],
      { gaps: [[3.4, 7]] },
    );
    clutter([
      [W * 0.33, D * 0.36],
      [W * 0.66, 11.6],
      [W * 0.34, D * 0.82],
      [W * 0.7, D * 0.32],
    ]);
    out = [
      [W * 0.03, 0],
      [W * 0.88, 0],
      [W * 0.98, D * 0.14],
      [W, D * 0.7],
      [W * 0.9, D * 0.94],
      [W * 0.6, D],
      [W * 0.2, D * 0.98],
      [0.3, D * 0.8],
      [0, D * 0.1],
    ];
  } else {
    // corner: the lane, and a hedge that comes down to it at a slant
    const A = Math.atan2(D * 0.8, W * 0.72),
      n = [-Math.sin(A), Math.cos(A)],
      at = (s, e) => [W * 0.97 - Math.cos(A) * s - Math.sin(A) * e, D * 0.1 + Math.sin(A) * s - Math.cos(A) * e],
      bw = r.range(16, 19),
      b = at(12 + bw / 2, 5.4),
      a = -A;
    P('barn', ...b, bw, 7.4, PI - A + PI, { h: 4.9 });
    const c = at(13.4 + bw + 7, 4.6);
    P('byre', ...c, 13, 5.6, 2 * PI - A, { h: 3 });
    P('shed', 4.6, D * 0.56, r.range(9, 12), 4.8, H + j(0.04), { open: 1, h: 2.6 });
    const hw = 11;
    P('house', W * 0.22, 10.2, hw, 6.8, j(0.05), { floors: 2 });
    P('midden', W * 0.44, D * 0.42, 3.2, 2.2);
    P('sty', W * 0.76, 5, 5.4, 4.2, PI + j(0.08));
    P('rick', W * 0.15, D * 0.84, 2, 0, j(0.3), { round: r.chance(0.5) });
    if (r.chance(0.6)) P('rick', 4.2, D * 0.74, 1.8, 0, H, { round: true });
    plan.garden = [
      [0.6, 0.4],
      [W * 0.38, 0.4],
      [W * 0.38, 17.6],
      [0.8, 18.2],
    ];
    plan.yard = [
      [W * 0.44, 0.1],
      [W * 0.62, 0.1],
      [W * 0.66, 8],
      [W * 0.84, 9],
      [W * 0.74, D * 0.2],
      [W * 0.36, D * 0.6],
      [W * 0.2, D * 0.74],
      [W * 0.13, D * 0.7],
      [W * 0.14, D * 0.4],
      [W * 0.4, D * 0.36],
    ];
    plan.way = [
      [W * 0.53, 0.1],
      [W * 0.53, D * 0.2],
      [W * 0.46, D * 0.4],
    ];
    plan.beds = [[1.8, 14.4, 8, 2.6]];
    wall(
      'stone',
      [
        [0.8, 0.7],
        [W * 0.385, 0.7],
        [W * 0.385, 18],
        [2, 18.4],
      ],
      { H: 1.1, gaps: [[W * 0.22 - 1.4, W * 0.22]] },
    );
    wall('hedge', [at(1, 1), at(11, 1)], { H: 1.6 });
    clutter([
      [W * 0.3, D * 0.43],
      [W * 0.6, 10.4],
      [W * 0.2, D * 0.62],
    ]);
    out = [
      [0, 0],
      [W, 0],
      [W * 0.99, D * 0.13],
      [W * 0.2, D],
      [W * 0.04, D * 0.96],
      [0, D * 0.8],
    ];
  }
  if (r.chance(0.5)) {
    // the other way round
    const X = x => W - x,
      F = p => [X(p[0]), p[1], ...p.slice(2)];
    for (const p of L) {
      p.x = X(p.x);
      p.a = -p.a;
      if (p.off !== undefined) p.off = 1 - p.off;
    }
    for (const k of ['yard', 'garden', 'orchard', 'way', 'paved', 'trees', 'flock'])
      if (plan[k]) plan[k] = plan[k].map(F);
    if (plan.beds) plan.beds = plan.beds.map(([x, y, w, d]) => [W - x - w, y, w, d]);
    for (const q of walls) q.pts = q.pts.map(F);
    out = [F(out[1]), F(out[0]), ...out.slice(2).reverse().map(F)];
    plan.flip = true;
  }
  // Nobody set the boundary out with a line. It wavers, and turns in a curve wherever a plough or a cart had to get
  // round. Only the side on the lane is straight. If that would cut through a building it is done more gently.
  const whole = P => {
    const x0 = Math.min(...P.map(p => p[0])),
      x1 = Math.max(...P.map(p => p[0])),
      y1 = Math.max(...P.map(p => p[1]));
    return P.map(([x, y]) => [
      Math.round(((x - x0) / (x1 - x0)) * W * 100) / 100,
      Math.round((y / y1) * D * 100) / 100,
    ]);
  }; // the box round it must be W by D exactly, or the kit's frame would shift
  const q0 = r() * 9,
    bent = k => {
      const o = [out[0], out[1]],
        L = [...out.slice(1), out[0]];
      for (let i = 1; i < L.length; i++) {
        const a = L[i - 1],
          b = L[i],
          c = L[i + 1],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
          cut = Math.min(7 * k, l * 0.42),
          from = i === 1 ? 2 : Math.min(7 * k, l * 0.42),
          n = Math.max(1, Math.round((l - from - cut) / 6));
        for (let j = i === 1 ? 1 : 0; j <= n; j++) {
          const s = from + ((l - from - cut) * j) / n,
            e =
              k *
              (0.55 * Math.sin((a[0] + a[1] + s) * 0.21 + q0) +
                0.35 * Math.sin((a[0] - a[1] + s) * 0.53 + q0 * 2) +
                0.5);
          if (i === L.length - 1 && j === n) break;
          o.push([a[0] + u[0] * s - u[1] * e, a[1] + u[1] * s + u[0] * e]);
        }
        if (!c) break;
        const m = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1,
          v = [(c[0] - b[0]) / m, (c[1] - b[1]) / m],
          d = Math.min(7 * k, m * 0.42);
        for (const t of [0.25, 0.5, 0.75]) {
          const A = [b[0] - u[0] * cut, b[1] - u[1] * cut],
            B = [b[0] + v[0] * d, b[1] + v[1] * d];
          o.push(
            [0, 1].map(z => A[z] * (1 - t) ** 2 + 2 * b[z] * t * (1 - t) + B[z] * t * t + (z ? u[0] : -u[1]) * 0.4 * k),
          );
        }
      }
      return whole(o.map(([x, y]) => [x, Math.max(0, y)]));
    };
  const within = P =>
    L.every(p => !p.w || p.k === 'rick' || cornersOf({ ...p, w: p.w + 0.3, d: p.d + 0.3 }).every(q => holds(P, q))) &&
    P.every((p, i) => i < 2 || p[1] > 0.6);
  plan.outline = whole(out);
  for (const k of [1, 0.7, 0.45, 0.25]) {
    const P = bent(k);
    if (within(P)) {
      plan.outline = P;
      break;
    }
  }
  plan.gate = plan.way[0];
  // Ricks and loose things move over until they stand clear of the buildings and inside the plot. One that finds no
  // room isn't there.
  const inP = (P, x, y) => {
      let c = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const a = P[i],
          b = P[j];
        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
      }
      return c;
    },
    gone = new Set(),
    room = (p, x, y, R) => {
      for (let i = 0; i < 10; i++)
        if (!inP(plan.outline, x + Math.cos(i * 0.628) * (R + 0.5), y + Math.sin(i * 0.628) * (R + 0.5))) return false;
      for (const q of L) {
        if (q === p || gone.has(q)) continue;
        const e = reach(q),
          c = Math.cos(q.a),
          n = Math.sin(q.a),
          u = (x - q.x) * c + (y - q.y) * n,
          v = (y - q.y) * c - (x - q.x) * n;
        if (e) {
          if (L.indexOf(q) < L.indexOf(p) && Math.hypot(x - q.x, y - q.y) < R + e + 0.3) return false;
          continue;
        }
        if (Math.hypot(Math.max(0, Math.abs(u) - q.w / 2), Math.max(0, Math.abs(v) - q.d / 2)) < R + 0.3) return false;
      }
      if (
        R < 2 &&
        plan.way.some(
          (a, i) => i && Math.hypot(x - (a[0] + plan.way[i - 1][0]) / 2, y - (a[1] + plan.way[i - 1][1]) / 2) < 2.2,
        )
      )
        return false;
      return true;
    };
  for (const p of L) {
    const R = reach(p);
    if (!R) continue;
    let got = null;
    for (let i = 0; i < 60 && !got; i++) {
      const a = i * 2.39996,
        e = 1.05 * Math.sqrt(i),
        x = p.x + Math.cos(a) * e,
        y = p.y + Math.sin(a) * e;
      if (room(p, x, y, R)) got = [x, y];
    }
    if (got) [p.x, p.y] = got;
    else gone.add(p);
  }
  plan.pieces = L.filter(p => !gone.has(p));
  return plan;
}
const holds = (P, [x, y]) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i],
      b = P[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
// The trodden ground of the smaller things that stand alone by a lane, as a yard is for a farm.
export const TRODDEN = {
  barn: (W, D) => [
    [W * 0.1, 0],
    [W * 0.9, 0],
    [W * 0.95, D * 0.42],
    [W * 0.05, D * 0.42],
  ],
  common: (W, D) => [
    [W * 0.1, 0],
    [W * 0.9, 0],
    [W * 0.9, D * 0.8],
    [W * 0.1, D * 0.8],
  ],
};
// how much room round its middle a thing needs; 0 for buildings, which stay where they are
const reach = p => (p.k === 'rick' ? (p.round ? 2.7 : 4) * (p.w / 2) : p.w ? 0 : 1.5);
// The four corners of a piece.
export const cornersOf = p => {
  const c = Math.cos(p.a),
    s = Math.sin(p.a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const u = (i * p.w) / 2,
      v = (j * p.d) / 2;
    return [p.x + c * u - s * v, p.y + s * u + c * v];
  });
};
