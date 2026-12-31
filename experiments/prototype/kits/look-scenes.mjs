// Test scenes for look-land.mjs: { models, copies, ground, h, mid }. board() makes a plain place from streets, yards
// and fields.
import { Scene, rng } from '../../buildings/core.mjs';
import { dress, SURFACES } from './land-ground.mjs';
import * as L from './land.mjs';
const sh = (T, a) => {
    const s = new T(new SharedArrayBuffer(Math.max(16, a.length * T.BYTES_PER_ELEMENT)));
    s.set(a);
    return s;
  },
  CLS = { road: 0, main: 1, street: 2, lane: 3, steps: 4, path: 5 },
  EDGE = [-320, -300],
  NX = 176,
  NY = 156;
export const inPoly = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
export function board({
  W = 260,
  D = 220,
  h = () => 0,
  streets = [],
  yards = [],
  fields = [],
  month = 2,
  wood = 0,
  put,
  thingsAt = [],
}) {
  const ras = (x0, y0, c, nx, ny, f, T = Float32Array) => ({
      x0,
      y0,
      c,
      nx,
      ny,
      a: sh(
        T,
        Array.from({ length: nx * ny }, (_, k) => f(x0 + (k % nx) * c, y0 + Math.floor(k / nx) * c)),
      ),
    }),
    grid = { x0: EDGE[0], y0: EDGE[1], c: 8, nx: NX, ny: NY },
    cells = Array.from({ length: NX * NY }, () => []),
    seg = [];
  for (const e of streets) {
    let s = 0;
    const L = e.pts.reduce((l, p, i) => (i ? l + Math.hypot(p[0] - e.pts[i - 1][0], p[1] - e.pts[i - 1][1]) : 0), 0),
      walk = e.walk || 0;
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1],
        b = e.pts[i],
        id = seg.length / 14,
        r = e.w / 2 + walk + 3,
        at = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / 8)));
      seg.push(...a, ...b, e.w / 2, walk, CLS[e.cls || 'street'], s, L, e.mouth || 0, e.mouth || 0, 0, 0, 0);
      s += Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let y = at(Math.min(a[1], b[1]) - r, EDGE[1], NY); y <= at(Math.max(a[1], b[1]) + r, EDGE[1], NY); y++)
        for (let x = at(Math.min(a[0], b[0]) - r, EDGE[0], NX); x <= at(Math.max(a[0], b[0]) + r, EDGE[0], NX); x++)
          cells[y * NX + x].push(id);
    }
  }
  const start = [0],
    items = [];
  for (const c of cells) {
    items.push(...c);
    start.push(items.length);
  }
  const pal = [],
    names = [...new Set(yards.map(y => y.yard))].map(n => pal.push({ type: SURFACES[n].type, c: SURFACES[n].c }) && n),
    fx = W * 4,
    fy = D * 4,
    uses = new Uint8Array(fx * fy);
  for (const y of yards) {
    const X = y.poly.map(p => p[0]),
      Y = y.poly.map(p => p[1]);
    for (let j = Math.max(0, Math.floor(Math.min(...Y) * 4)); j < Math.min(fy, Math.max(...Y) * 4); j++)
      for (let i = Math.max(0, Math.floor(Math.min(...X) * 4)); i < Math.min(fx, Math.max(...X) * 4); i++)
        if (inPoly(y.poly, (i + 0.5) / 4, (j + 0.5) / 4)) uses[j * fx + i] = 20 + names.indexOf(y.yard);
  }
  const wide = f => ras(EDGE[0], EDGE[1], 10, 141, 125, f),
    ground = {
      z: ras(0, 0, 1, W + 1, D + 1, h),
      zo: wide(h),
      seg: sh(Float64Array, seg),
      start: sh(Int32Array, start),
      items: sh(Int32Array, items),
      grid,
      zone: { nx: W + 1, ny: D + 1, a: sh(Uint8Array, new Array((W + 1) * (D + 1)).fill(0)) },
      woodGrid: wide(() => wood),
      squares: [],
      brook: sh(Float64Array, [-9e3, -9e3, -9e3, -8e3]),
      culvert: false,
      secs: [null],
      ghost: null,
      open: 'rough',
      bio: {
        climate: 'temperate',
        wet: wide(() => 0.25),
        wood: wide(() => wood),
        town: wide(() => 60),
        uses: { nx: fx, ny: fy, q: 4, a: sh(Uint8Array, uses) },
        pal,
        foot: ras(0, 0, 1, W + 1, D + 1, () => 14),
        nx: W + 1,
        ny: D + 1,
        block: sh(Uint16Array, new Array((W + 1) * (D + 1)).fill(0)),
        turn: [0],
      },
    };
  dress(ground, { month, fields, street: e => streets[e.n] });
  const land = new Scene(),
    R = 4;
  land.material({ type: 'ground', c: [1, 1, 1] });
  for (let y = -100; y < D + 100; y += R)
    for (let x = -100; x < W + 100; x += R)
      land.quad([x, y, h(x, y)], [x + R, y, h(x + R, y)], [x + R, y + R, h(x + R, y + R)], [x, y + R, h(x, y + R)], 0);
  const models = [land],
    copies = [[0, 0, 0, 0, 0]],
    add = f => {
      const s = f instanceof Scene ? f : new Scene();
      if (s !== f) f(s, rng(7));
      models.push(s);
      return models.length - 1;
    };
  copies.push([
    add(s => s.box(-0.1, -0.1, 0, 0.1, 0.1, 1, s.material({ type: 'plain', c: [0.2, 0.2, 0.2] }))),
    -90,
    -90,
    h(-90, -90),
    0,
  ]); // the live renderer needs at least one thing
  put?.({ add, copies, h, ground, place: (m, x, y, a = 0) => copies.push([m, x, y, h(x, y), a]) });
  return { models, copies, ground, h, mid: [W / 2, D / 2, h(W / 2, D / 2)] };
}
const NAMES = ['dirt', 'gravel', 'setts', 'cobbles', 'brick', 'cinder'],
  line = (x0, y0, x1, y1) => [
    [x0, y0],
    [x1, y1],
  ];
export const SCENES = {
  // Six surfaces up the picture, wear 0, half and 1 along it.
  streets: ({ month }) =>
    board({
      month,
      W: 200,
      D: 130,
      streets: NAMES.flatMap((surface, j) =>
        [0, 0.5, 1].map((wear, i) => ({
          pts: line(10 + i * 60, 12 + j * 20, 70 + i * 60, 12 + j * 20),
          w: 7.5,
          walk: 2.4,
          cls: 'street',
          surface,
          wear,
          pave: ['verge', 'gravel', 'flags', 'flags', 'brick', 'planks'][j],
          kerb: ['none', 'none', 'stone', 'stone', 'stone', 'timber'][j],
        })),
      ),
    }),
  // Streets of different kinds meeting: a paved road that turns to gravel, a dirt lane and a cinder street off it, an
  // equal crossing, and a bend.
  joins: ({ month }) =>
    board({
      month,
      W: 160,
      D: 110,
      streets: [
        {
          pts: line(0, 50, 40, 51),
          w: 7,
          walk: 1.6,
          cls: 'road',
          surface: 'gravel',
          wear: 0.5,
          pave: 'verge',
          kerb: 'none',
        },
        {
          pts: line(40, 51, 80, 52),
          w: 7,
          walk: 1.6,
          cls: 'road',
          surface: 'setts',
          wear: 0.4,
          pave: 'flags',
          kerb: 'stone',
        },
        {
          pts: line(80, 52, 120, 50),
          w: 7,
          walk: 1.6,
          cls: 'road',
          surface: 'setts',
          wear: 0.4,
          pave: 'flags',
          kerb: 'stone',
        },
        {
          pts: [
            [120, 50],
            [140, 46],
            [165, 36],
          ],
          w: 7,
          walk: 1.6,
          cls: 'road',
          surface: 'gravel',
          wear: 0.5,
          pave: 'verge',
          kerb: 'none',
        },
        { pts: line(80, 52, 78, 100), w: 4.6, cls: 'lane', surface: 'dirt', wear: 0.5 },
        {
          pts: line(120, 50, 122, 100),
          w: 5.4,
          walk: 1.2,
          cls: 'street',
          surface: 'cinder',
          wear: 0.3,
          pave: 'brick',
          kerb: 'stone',
        },
        {
          pts: line(80, 52, 84, 0),
          w: 5.4,
          walk: 1.2,
          cls: 'street',
          surface: 'gravel',
          wear: 0.3,
          pave: 'brick',
          kerb: 'stone',
        },
        { pts: line(20, 50.5, 24, 100), w: 4.6, cls: 'lane', surface: 'dirt', wear: 0.8 },
      ],
    }),
  // Every thing there is, two of each, on a gravel yard. LOD=1 shows the light ones.
  things: ({ month }) =>
    board({
      month,
      W: 84,
      D: 44,
      yards: [
        {
          yard: 'gravel',
          poly: [
            [0, 0],
            [84, 0],
            [84, 44],
            [0, 44],
          ],
        },
      ],
      put: ({ add, place }) =>
        Object.keys(L.THINGS).forEach((k, i) => {
          for (const v of [0, 1])
            place(
              add(L.thing(k, v * 3 + (i % 2), { lod: +process.env.LOD || 0, month })),
              9 + (i % 5) * 15 + v * 0,
              4 + Math.floor(i / 5) * 9 + v * 4.2,
              0,
            );
        }),
    }),
  // Every line, near version in front and light version behind, over a bump.
  lines: ({ month }) => {
    const h = (x, y) => 2 * Math.sin(x * 0.06);
    return board({
      month,
      W: 100,
      D: 80,
      h,
      put: ({ add, copies, ground }) =>
        Object.keys(L.LINES).forEach((k, i) => {
          for (const lod of [0, 1]) {
            if (k === 'track')
              L.pave(
                ground,
                'cinder',
                [
                  [6 + lod * 46, 5 + i * 9],
                  [26 + lod * 46, 7 + i * 9],
                  [44 + lod * 46, 4 + i * 9],
                ],
                6,
              );
            copies.push([
              add(
                L.line(
                  null,
                  k,
                  [
                    [6 + lod * 46, 5 + i * 9],
                    [26 + lod * 46, 7 + i * 9],
                    [44 + lod * 46, 4 + i * 9],
                  ],
                  { h, lod, month, seed: i + 1, gaps: i < 7 ? [[18, 21.2]] : [] },
                ).s,
              ),
              0,
              0,
              0,
              0,
            ]);
          }
        }),
    });
  },
  // Four bridges over a dug channel: long stone, one stone arch, timber, and iron with a railway.
  bridges: ({ month }) => {
    const B = [
        [-20, 34, 'stone', 7.2, 'setts'],
        [16, 9, 'stone', 5.4, 'gravel'],
        [46, 24, 'timber', 4.4, 'planks'],
        [78, 40, 'iron', 5, 'setts', 1],
      ],
      half = y => {
        for (let i = 0; i < 3; i++) {
          const a = B[i],
            b = B[i + 1];
          if (y < b[0]) {
            const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
            return (a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t)) / 2;
          }
        }
        return B[3][1] / 2;
      },
      h = (x, y) => {
        const d = Math.abs(x - 50) - half(y) + 2.5;
        return -4.6 * (1 - Math.max(0, Math.min(1, (d + 2.5) / 5)));
      };
    return board({
      month,
      W: 100,
      D: 100,
      h,
      streets: B.filter(b => b[2] !== 'iron').flatMap(([y, span, , w, surface]) =>
        [
          [-20, 50 - span / 2 - 2],
          [50 + span / 2 + 2, 120],
        ].map(([a, b]) => ({
          pts: line(a, y, b, y),
          w: w - 1.6,
          walk: 0.8,
          cls: 'road',
          surface: surface === 'planks' ? 'dirt' : surface,
          wear: 0.5,
          pave: 'verge',
        })),
      ),
      put: ({ add, copies }) => {
        const pond = add(s => {
          const m = s.material({ type: 'plain', c: [0.03, 0.05, 0.055], refl: 0.08, age: 0 });
          s.quad2([25, -45, -3], [75, -45, -3], [75, 105, -3], [25, 105, -3], m);
        });
        copies.push([pond, 0, 0, 0, 0]);
        B.forEach(([y, span, kind, width, surface, rail], i) => {
          copies.push([
            add(
              L.bridge({
                kind,
                span,
                width,
                surface,
                rail,
                water: 3,
                bed: x => h(50 + x, y) - 0.2,
                seed: i + 1,
                lod: +process.env.LOD || 0,
              }),
            ),
            50,
            y,
            0,
            0,
          ]);
          if (rail)
            for (const [a, b] of [
              [-20, 50 - span / 2 - 3],
              [50 + span / 2 + 3, 120],
            ])
              copies.push([
                add(
                  L.line(
                    null,
                    'track',
                    [
                      [a, y],
                      [b, y],
                    ],
                    { h: (x, y) => h(x, y) - 0.34 },
                  ).s,
                ),
                0,
                0,
                0,
                0,
              ]);
        });
      },
    });
  },
  // Paving patterns used on upright faces: straight, and turned a little.
  upright: ({ month }) =>
    board({
      month,
      W: 40,
      D: 30,
      put: ({ add, copies }) =>
        ['cobbles', 'setts', 'flags', 'brick', 'stone', 'paviour'].forEach((type, i) => {
          const m = add(s => {
            s.box(-4, -0.2, 0, 4, 0.2, 2.4, s.material({ type, c: SURFACES.setts.c, age: 0.3 }), 0.4);
            const M = s.material({ type, c: SURFACES.setts.c, age: 0.3 });
            s.quad2([5, 0, 0], [11, 2, 0], [11, 2, 2.4], [5, 0, 2.4], M, 0.4);
          });
          copies.push([m, 8, 2 + i * 5, 0, 0]);
        }),
    }),
  // The country between places: a gravel road through hedged fields, over a brook by a stone bridge and into a village
  // street; a dirt lane off it, a farm track, a railway behind. LOD=1 draws every line and thing in its light version.
  country: ({ month }) => {
    const lod = +process.env.LOD || 0,
      W = 420,
      D = 300,
      bx = 250,
      h0 = (x, y) => 3.2 * Math.sin(x * 0.011 + 1) + 2.4 * Math.cos(y * 0.015),
      road = [
        [-90, 128],
        [0, 134],
        [60, 143],
        [130, 146],
        [190, 141],
        [bx - 7, 137],
      ],
      deck = h0(bx, 136) + 0.5,
      h = (x, y) => {
        const d = Math.abs(x - bx - 5 * Math.sin(y * 0.02) + 5 * Math.sin(136 * 0.02)),
          z = h0(x, y),
          near = Math.max(0, 1 - Math.abs(y - 136.5) / 9) * Math.max(0, Math.min(1, 1.6 - Math.abs(x - bx) / 34));
        return z + (deck - z) * near - 2.6 * Math.max(0, 1 - Math.max(0, d - 1.6) / 3.6);
      };
    const streets = [
      { pts: road, w: 6, walk: 1.6, cls: 'road', surface: 'gravel', wear: 0.5, pave: 'verge' },
      {
        pts: [
          [bx + 7, 136],
          [310, 134],
        ],
        w: 6,
        walk: 1.6,
        cls: 'road',
        surface: 'gravel',
        wear: 0.5,
        pave: 'verge',
      },
      {
        pts: [
          [310, 134],
          [370, 132],
          [430, 131],
        ],
        w: 6.4,
        walk: 1.6,
        cls: 'main',
        surface: 'setts',
        wear: 0.4,
        pave: 'flags',
        kerb: 'stone',
      },
      {
        pts: [
          [130, 146],
          [138, 200],
          [130, 260],
          [134, 330],
        ],
        w: 4.6,
        cls: 'lane',
        surface: 'dirt',
        wear: 0.6,
      },
      {
        pts: [
          [60, 143],
          [66, 90],
          [58, 20],
          [60, -60],
        ],
        w: 3,
        cls: 'path',
        surface: 'track',
        wear: 0.5,
      },
      {
        pts: [
          [340, 133],
          [346, 200],
        ],
        w: 4.6,
        cls: 'lane',
        surface: 'dirt',
        wear: 0.4,
      },
    ];
    const F = [
        [
          'grain',
          1.5,
          [
            [-60, 151],
            [0, 148],
            [58, 156],
            [124, 159],
            [131, 200],
            [124, 256],
            [60, 250],
            [-60, 246],
          ],
        ],
        [
          'pasture',
          0,
          [
            [142, 158],
            [190, 153],
            [238, 149],
            [236, 200],
            [242, 250],
            [138, 256],
            [146, 200],
          ],
        ],
        [
          'roots',
          0.1,
          [
            [72, 131],
            [130, 134],
            [190, 129],
            [236, 126],
            [234, 80],
            [232, 30],
            [66, 24],
            [73, 90],
          ],
        ],
        [
          'plough',
          1.55,
          [
            [-60, 118],
            [0, 122],
            [55, 130],
            [58, 90],
            [50, 24],
            [-60, 20],
          ],
        ],
      ],
      rail = [
        [-80, 284],
        [100, 288],
        [260, 284],
        [440, 272],
      ];
    return board({
      month,
      W,
      D,
      h,
      streets,
      fields: F.map(([crop, dir, poly], i) => ({ crop, dir, poly, seed: i + 2 })),
      put: ({ add, copies, ground, place }) => {
        L.pave(ground, 'cinder', rail, 6);
        const put = (k, pts, o) => {
          const q = L.line(null, k, pts, { h, month, lod, ...o });
          copies.push([add(q.s), 0, 0, 0, 0]);
          return q;
        };
        let m = 0,
          t = 0;
        F.forEach(([, , poly], i) => {
          const P = [...poly, poly[0]],
            g = 24 + i * 9,
            q = put(i === 1 ? 'stone' : 'hedge', P, { seed: i + 1, wild: 0.2 + 0.15 * i, gaps: [[g, g + 3.4]] });
          m += q.length;
          t += q.tris;
          const [x, y, a] = L.along(P, g + 1.7);
          place(add(L.thing(i % 2 ? 'gateopen' : 'gate', i, { lod })), x, y, a + Math.PI / 2);
          L.pave(
            ground,
            'mud',
            [
              [x, y],
              [x + 0.1, y],
            ],
            5,
          );
        });
        console.log('field edges:', Math.round(m), 'm,', t, 'triangles');
        put('track', rail, { seed: 4 });
        put(
          'rails',
          rail.map(([x, y]) => [x, y - 6]),
          { seed: 5 },
        );
        const B = L.bridge({
          kind: 'stone',
          span: 11,
          width: 7.6,
          water: 2.4,
          bed: x => -2.6 * Math.max(0, 1 - Math.max(0, Math.abs(x) - 1.6) / 3.6) - 0.5,
          surface: 'gravel',
          seed: 3,
          lod,
        });
        copies.push([add(B), bx, 136.5, deck, Math.atan2(-1, 14)]);
        const seen = new Map(),
          at = q => {
            const k = q.thing + q.variant;
            if (!seen.has(k)) seen.set(k, add(L.thing(q.thing, q.variant, { lod })));
            place(seen.get(k), q.x, q.y, q.a);
          };
        L.standing(
          streets.map((e, n) => ({ ...e, n })),
          { seed: 5, busy: x => (x > 300 ? 0.9 : 0.25) },
        ).forEach(at);
        L.grazing(F[1][2], 'cow', 9, 3).forEach(at);
        at({ thing: 'milestone', variant: 0, x: 40, y: 135.6, a: 1.6 });
        at({ thing: 'fingerpost', variant: 1, x: 125.5, y: 150.5, a: 0.4 });
        at({ thing: 'trough', variant: 0, x: 318, y: 129, a: 0 });
        at({ thing: 'truck', variant: 1, x: 200, y: 285.5, a: -0.02 });
      },
    });
  },
  yards: ({ month }) =>
    board({
      month,
      W: 130,
      D: 80,
      yards: ['cinder', 'mud', 'setts', 'brick', 'cobbles', 'flags', 'planks', 'gravel', 'earth', 'soil', 'bleach'].map(
        (yard, i) => {
          const x = 8 + (i % 4) * 28,
            y = 8 + Math.floor(i / 4) * 22;
          return {
            yard,
            poly: [
              [x, y],
              [x + 24, y],
              [x + 24, y + 18],
              [x, y + 18],
            ],
          };
        },
      ),
    }),
  // All seven crops as real fields on rolling ground, with a cart track between.
  farm: ({ month }) => {
    const h = (x, y) => 5 * Math.sin(x * 0.013) + 4 * Math.cos(y * 0.017 + 1),
      P = [
        [0, 0, 118, 92, 'plough'],
        [126, 0, 250, 92, 'grain'],
        [258, 0, 380, 92, 'roots'],
        [0, 100, 88, 196, 'pasture'],
        [96, 100, 210, 196, 'hay'],
        [218, 100, 300, 196, 'grain'],
        [308, 100, 380, 196, 'stubble'],
        [0, 204, 150, 300, 'grain'],
        [158, 204, 270, 300, 'fallow'],
        [278, 204, 380, 300, 'plough'],
      ];
    return board({
      month,
      W: 380,
      D: 300,
      h,
      streets: [
        {
          pts: [
            [-10, 96],
            [60, 95],
            [140, 97],
            [250, 95],
            [390, 96],
          ],
          w: 3.4,
          cls: 'path',
          surface: 'track',
          wear: 0.4,
        },
        {
          pts: [
            [254, -10],
            [255, 90],
            [254, 98],
          ],
          w: 3.4,
          cls: 'path',
          surface: 'track',
          wear: 0.7,
        },
      ],
      fields: P.map(([a, b, c, d, crop], i) => ({
        crop,
        seed: i,
        dir: [0.05, 1.5, 0.1, 0, 0.3, 1.55, 1.6, 0.12, 0, 1.4][i],
        poly: [
          [a + (i % 3) * 2, b],
          [c, b + (i % 2) * 5],
          [c - 3, d],
          [a, d - (i % 4)],
        ],
      })),
    });
  },
};
