// Three pieces of ground. Everything a planner can see is here: height, brook, valley road, old footpaths, woods, a
// landmark.
import { fbm } from '../buildings/shade.mjs';
import { rng } from '../buildings/core.mjs';
import { Raster, smooth, clamp, nearest, resample, chaikin, simplify, relax, dist, lerp } from './geo.mjs';
const W = 760,
  D = 640,
  curve = (f, a, b, step = 10) => {
    const o = [];
    for (let t = a; t <= b; t += step) o.push(f(t));
    return o;
  };

const SITES = {
  // A steep hill with a gully down its east side. The planners' reference drawings use this one.
  north: {
    name: 'North Slope',
    road: curve(x => [x, 74 + 12 * Math.sin(x / 150)], -320, 1080),
    brook: curve(y => [506 + 34 * Math.sin(y / 95) + (y - 300) * 0.1, y], -300, 900).reverse(),
    brookDepth: 12,
    h: (x, y) =>
      4 +
      66 * smooth((y - 60) / 640) +
      9 * Math.cos((x - 210) / 105 + y / 260) * smooth((y - 90) / 260) +
      13 * (fbm(x / 150, y / 150, 3) - 0.5) * smooth((y - 60) / 200) +
      4 * (fbm(x / 48, y / 48, 8) - 0.5) * smooth((y - 60) / 120),
    anchor: 286,
    landmark: [352, 590],
    goals: [
      [352, 590],
      [640, 470],
      [130, 400],
    ],
    top: [
      [676, 210],
      [668, 420],
      [560, 520],
      [300, 536],
      [116, 440],
      [92, 240],
    ],
    ends: [96, 664],
    wood: [
      [150, 520, 120],
      [660, 520, 110],
      [40, 260, 70],
      [720, 180, 60],
    ],
  },
  // A knoll beside a road that comes in at an angle, with a brook behind it.
  knoll: {
    name: 'Quarry Knoll',
    road: curve(x => [x, 150 - x * 0.13 + 16 * Math.sin(x / 120 + 1)], -320, 1080),
    brook: curve(
      x => [x, 470 - 60 * smooth((x - 200) / 420) + 22 * Math.sin(x / 70) - 330 * smooth((x - 560) / 190)],
      -320,
      1080,
    ),
    brookDepth: 6,
    h: (x, y) =>
      5 +
      37 * Math.exp(-(((x - 300) / 190) ** 2 + ((y - 290) / 120) ** 2)) +
      12 * smooth((y - 440) / 200) +
      9 * (fbm(x / 130, y / 130, 21) - 0.5) +
      3 * (fbm(x / 44, y / 44, 28) - 0.5),
    anchor: 470,
    landmark: [286, 300],
    goals: [
      [286, 300],
      [120, 420],
      [600, 330],
    ],
    top: [
      [640, 190],
      [620, 372],
      [480, 408],
      [330, 452],
      [140, 440],
      [86, 300],
    ],
    ends: [84, 650],
    wood: [
      [90, 560, 120],
      [400, 590, 150],
      [700, 480, 90],
      [300, 300, 34],
    ],
  },
  // Nearly flat, so the ground says almost nothing.
  meadow: {
    name: 'Low Meadow',
    road: curve(x => [x, 66 + 5 * Math.sin(x / 200)], -320, 1080),
    brook: curve(x => [x, 372 + 46 * Math.sin(x / 96 + 0.6) + 14 * Math.sin(x / 37)], -320, 1080),
    brookDepth: 2.6,
    h: (x, y) => 4 + 0.009 * y + 2.6 * (fbm(x / 170, y / 170, 41) - 0.5) + 0.8 * (fbm(x / 50, y / 50, 45) - 0.5),
    anchor: 330,
    landmark: [430, 560],
    goals: [
      [430, 560],
      [170, 480],
      [640, 400],
    ],
    top: [
      [668, 220],
      [664, 480],
      [420, 520],
      [120, 500],
      [92, 260],
    ],
    ends: [92, 668],
    wood: [
      [60, 590, 80],
      [700, 580, 80],
      [250, 600, 60],
    ],
  },
};

// Ground nobody tuned anything for: 'r1', 'r2', ... Used to find failures and for blind tests.
function wild(n) {
  const r = rng(n * 53 + 11),
    hills = Array.from({ length: r.int(1, 3) }, () => [
      r.range(80, 680),
      r.range(200, 600),
      r.range(90, 230),
      r.range(8, 46),
    ]),
    tilt = r.range(-0.06, 0.06),
    base = r.range(66, 100),
    bend = r.range(6, 16),
    tall = r.range(0.01, 0.09),
    ph = r.range(0, 6),
    down = r.chance(0.6),
    bx = r.range(180, 600),
    by = r.range(280, 460),
    wig = r.range(18, 48),
    wl = r.range(60, 110),
    road = x => base + (x - 380) * tilt + bend * Math.sin(x / 140 + ph),
    up = [
      [660, 0],
      [r.range(600, 680), r.range(330, 440)],
      [r.range(380, 520), r.range(440, 530)],
      [r.range(150, 300), r.range(430, 540)],
      [r.range(80, 120), r.range(250, 360)],
    ];
  return {
    name: 'Ground ' + n,
    road: curve(x => [x, road(x)], -320, 1080),
    brook: down
      ? curve(y => [bx + wig * Math.sin(y / wl + ph), y], -300, 900)
      : curve(x => [x, by + wig * Math.sin(x / wl + ph)], -320, 1080),
    brookDepth: r.range(2.5, 11),
    h: (x, y) =>
      4 +
      Math.max(0, y - 60) * tall +
      hills.reduce((z, [cx, cy, s, a]) => z + a * Math.exp(-(((x - cx) / s) ** 2 + ((y - cy) / s) ** 2)), 0) +
      9 * (fbm(x / 140, y / 140, n * 7) - 0.5) +
      3 * (fbm(x / 46, y / 46, n * 7 + 3) - 0.5),
    anchor: r.range(220, 540),
    landmark: r.chance(0.4) ? [r.range(260, 520), r.range(240, 360)] : [r.range(200, 560), r.range(540, 600)],
    goals: [],
    top: up.slice(1),
    ends: [90, 662],
    wood: Array.from({ length: 3 }, () => [r.range(40, 720), r.range(430, 620), r.range(50, 120)]),
  };
}
export function site(id) {
  const S = SITES[id] || wild(+id.slice(1));
  if (!S.goals.length)
    S.goals = [S.landmark, [S.landmark[0] > 380 ? 150 : 610, 420], [S.landmark[0] > 380 ? 630 : 130, 300]];
  const g = { id, ...S, W, D };
  g.brook = chaikin(S.brook, 1);
  const near = new Raster(W, D, 4).fill((x, y) => nearest(g.brook, x, y).d);
  g.brookDist = near;
  g.z = (x, y, d = nearest(g.brook, x, y).d) => {
    const r = nearest(g.road, x, y);
    let z = S.h(x, y);
    z -=
      S.brookDepth *
      Math.exp(-((d / (S.brookDepth * 1.9 + 4)) ** 2)) *
      smooth((y - 90) / 150 + (id === 'north' ? 0 : 1));
    z -= 1.3 * Math.exp(-((d / 3.2) ** 2));
    const zr = S.h(r.x, r.y);
    return lerp(zr, z, smooth((r.d - 5) / 26));
  };
  g.h = new Raster(W, D, 2).fill((x, y) => g.z(x, y, near.at(x, y)));
  g.soft = g.h.blur(16);
  g.broad = g.h.blur(44); // what a planner reads: slope without the bumps
  const a = nearest(g.road, S.anchor, 100);
  g.anchor = [a.x, a.y];
  const [e0, e1] = S.ends,
    edge = g.road.filter(p => p[0] > e0 && p[0] < e1);
  g.area = [...edge.map(p => [p[0], p[1]]), ...S.top];
  g.woods = (x, y) => {
    let k = 0;
    for (const [cx, cy, r] of S.wood) k = Math.max(k, 1.25 - Math.hypot(x - cx, y - cy) / r);
    return clamp(k + (fbm(x / 60, y / 60, 71) - 0.5) * 1.6);
  };
  const seen = [];
  g.trails = S.goals.map((t, i) => {
    const p = walk(g, i ? [nearest(g.road, i === 1 ? 560 : 200, 100)].map(q => [q.x, q.y])[0] : g.anchor, t, {
      steep: 9,
      used: seen,
    }); // A path that meets an older one joins it.
    let q = p;
    if (i) {
      const r = p.slice().reverse(),
        k = r.findIndex((v, n) => n > 3 && seen.some(s => nearest(s, ...v).d < 13));
      if (k > 0) {
        const m = seen.map(s => nearest(s, ...r[k])).sort((a, b) => a.d - b.d)[0];
        q = relax([...r.slice(0, k), [m.x, m.y]], 4).reverse();
      }
    }
    seen.push(q);
    return q;
  });
  return g;
}

// Easiest way between two points on foot or by cart, counting slope. Dijkstra over an 8 m lattice with 16 directions.
const MOVES = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
  [2, 1],
  [1, 2],
  [-1, 2],
  [-2, 1],
  [-2, -1],
  [-1, -2],
  [1, -2],
  [2, -1],
];
export function walk(g, from, to, o = {}) {
  const c = 8,
    nx = Math.ceil(W / c) + 1,
    ny = Math.ceil(D / c) + 1,
    N = nx * ny,
    cost = new Float64Array(N).fill(1e18),
    prev = new Int32Array(N).fill(-1),
    z = o.z || (o.z = Float32Array.from({ length: N }, (_, k) => g.soft.at((k % nx) * c, Math.floor(k / nx) * c)));
  const cheap = new Uint8Array(N);
  for (const p of o.used || [])
    for (const q of resample(p, 5)) {
      const k = Math.round(q[1] / c) * nx + Math.round(q[0] / c);
      if (k >= 0 && k < N) cheap[k] = 1;
    }
  const id = p => clamp(Math.round(p[1] / c), 0, ny - 1) * nx + clamp(Math.round(p[0] / c), 0, nx - 1),
    goal = to && id(to),
    heap = [],
    push = (k, d) => {
      heap.push([d, k]);
      let i = heap.length - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    },
    pop = () => {
      const r = heap[0],
        l = heap.pop();
      if (heap.length) {
        heap[0] = l;
        let i = 0;
        for (;;) {
          let m = i,
            a = 2 * i + 1;
          if (a < heap.length && heap[a][0] < heap[m][0]) m = a;
          if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return r;
    };
  const starts = Array.isArray(from[0]) ? from : [from];
  for (const s of starts) {
    const k = id(s);
    cost[k] = 0;
    push(k, 0);
  }
  let end = -1;
  while (heap.length) {
    const [d, k] = pop();
    if (d > cost[k]) continue;
    if (k === goal || o.stop?.(k, nx, c)) {
      end = k;
      break;
    }
    const i = k % nx,
      j = (k / nx) | 0;
    for (const [dx, dy] of MOVES) {
      const a = i + dx,
        b = j + dy;
      if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const q = b * nx + a,
        x = a * c,
        y = b * c;
      if (o.allow && q !== goal && !o.allow(x, y)) continue;
      const l = Math.hypot(dx, dy) * c,
        gr = Math.abs(z[q] - z[k]) / l;
      const over = o.cap ? Math.max(0, gr - o.cap) * 160 : 0;
      const wet = Math.max(0, 1 - g.brookDist.at(x, y) / 9) * (o.wet ?? 5);
      const w = d + l * (1 + (o.steep ?? 6) * gr * gr * 30 + over + wet) * (cheap[q] ? 0.55 : 1);
      if (w < cost[q]) {
        cost[q] = w;
        prev[q] = k;
        push(q, w);
      }
    }
  }
  if (end < 0) return null;
  const p = [];
  for (let k = end; k >= 0; k = prev[k]) p.push([(k % nx) * c, Math.floor(k / nx) * c]);
  p.reverse();
  if (to && !o.stop) p[p.length - 1] = to.slice();
  if (!Array.isArray(from[0])) p[0] = from.slice();
  return relax(resample(chaikin(simplify(p, o.tol ?? 5), 2), 5), o.ease ?? 14);
}
