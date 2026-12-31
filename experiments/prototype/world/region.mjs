// The region's ground: 11 x 8.25 km around Marrable in 1904. Pure and browser-safe: the same point always gives the
// same answer.
// Region metres, x east, y NORTH, z up. It comes from ../../playthrough/map-page.js, which drew y south. `N` below is
// the only flip.
// height(x, y)  river, brook: polylines, water runs along them  ROADS[id]: polyline from a to b (routed over this
// ground by route.mjs)  BRIDGES
// wet(x, y): metres of water, 0 on dry land  water(x, y): level of the river's surface there (leave y out if x is well
// clear of the weir)  marsh, woods: 0..1  fieldAt(x, y): { id, place, crop, ... } or null  fields(): every field with
// its corners
import { ROUTES } from './roads.mjs';
export const BOUNDS = [0, 0, 11000, 8250],
  RIVER_W = 44,
  WEIR_X = 1850;
const TOP = BOUNDS[3],
  N = ([x, y]) => [x, TOP - y];
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  lerp = (a, b, t) => a + (b - a) * t,
  S = t => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  },
  dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const hash = (x, y = 0, s = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, y, s = 0) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), a), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b);
};
const fbm = (x, y, s, n = 4) => {
  let v = 0,
    a = 0.5,
    t = 0;
  for (let i = 0; i < n; i++) {
    v += a * noise(x, y, s + i);
    t += a;
    a *= 0.5;
    x *= 2.03;
    y *= 2.03;
  }
  return v / t;
};
export const curve = (p, n = 4) => {
  for (let k = 0; k < n; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i],
        b = p[i + 1];
      q.push(
        [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
        [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
      );
    }
    q.push(p.at(-1));
    p = q;
  }
  return p;
};

// The middle of each place, where the old map has it.
export const CENTRES = Object.fromEntries(
  Object.entries({
    marrable: [5600, 4250],
    holm: [1900, 1600],
    stennet: [6100, 650],
    gant: [9500, 5850],
    cray: [1700, 6500],
    lowmere: [6700, 7450],
  }).map(([k, p]) => [k, N(p)]),
);
export const river = curve(
  [
    [-200, 250],
    [700, 700],
    [1300, 1500],
    [1950, 1780],
    [2800, 2050],
    [3500, 3000],
    [4300, 3750],
    [4900, 4420],
    [5600, 4640],
    [6400, 4700],
    [7000, 5450],
    [7300, 6500],
    [8300, 6950],
    [9500, 6850],
    [10300, 7300],
    [11300, 7500],
  ].map(N),
);
export const brook = curve(
  [
    [7600, -100],
    [7400, 900],
    [7000, 1900],
    [6900, 2900],
    [6500, 3700],
    [6420, 4500],
    [6415, 4715],
  ].map(N),
);
// The lines the old map drew. route.mjs keeps near them and bends them to the ground.
export const DRAWN = Object.fromEntries(
  Object.entries({
    'marrable-holm': [
      [5560, 4250],
      [5100, 3850],
      [4300, 3300],
      [3700, 2500],
      [2900, 1700],
      [2300, 1500],
      [1980, 1560],
    ],
    'marrable-stennet': [
      [5620, 4230],
      [5750, 3500],
      [5450, 2700],
      [5900, 1900],
      [5750, 1200],
      [6100, 700],
    ],
    'marrable-gant': [
      [5640, 4260],
      [6300, 4270],
      [6900, 4500],
      [7500, 4850],
      [8300, 5050],
      [8900, 5600],
      [9450, 5850],
    ],
    'marrable-cray': [
      [5600, 4260],
      [5600, 4900],
      [4900, 5400],
      [3900, 5500],
      [3000, 6200],
      [2200, 6250],
      [1720, 6480],
    ],
    'marrable-lowmere': [
      [5600, 4260],
      [5600, 4900],
      [5950, 5600],
      [6000, 6400],
      [6500, 6900],
      [6700, 7430],
    ],
    'lowmere-gant': [
      [6720, 7440],
      [7400, 7300],
      [8300, 7050],
      [8800, 6500],
      [9450, 5880],
    ],
    'holm-stennet': [
      [1950, 1560],
      [2600, 900],
      [3600, 850],
      [4500, 350],
      [5400, 500],
      [6080, 640],
    ],
  }).map(([k, p]) => [k, curve(p.map(N), 3)]),
);
export const RAIL = curve(
  [
    [9612, 2337],
    [9650, 2327.5],
    [9720, 2317],
    [10000, 2296],
    [10500, 2500],
    [11200, 2550],
  ],
  3,
); // the line to the Outside starts behind the station at Gant's End
export const ROADS = ROUTES;

// Nearest point on a long line, quickly: each 100 m square remembers which pieces can be nearest to anything in it.
export function line(p) {
  const C = 100,
    bins = new Map(),
    n = p.length,
    X = Float64Array.from(p, q => q[0]),
    Y = Float64Array.from(p, q => q[1]),
    S0 = new Float64Array(n);
  for (let i = 1; i < n; i++) S0[i] = S0[i - 1] + dist(p[i], p[i - 1]);
  const away = (i, x, y) => {
    const ax = X[i - 1],
      ay = Y[i - 1],
      dx = X[i] - ax,
      dy = Y[i] - ay;
    let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const u = x - ax - dx * t,
      v = y - ay - dy * t;
    return u * u + v * v;
  };
  // Each square keeps its pieces and how near the line can come to any point of it. The last square asked for is kept
  // at hand: most questions come from next door.
  let last = -1,
    L = null;
  const D = new Float64Array(n),
    bin = (x, y) => {
      const i = Math.floor(x / C),
        j = Math.floor(y / C),
        k = i * 4096 + j;
      if (k === last) return L;
      let b = bins.get(k);
      if (!b) {
        let m = 1e9;
        const o = [];
        for (let q = 1; q < n; q++) {
          D[q] = Math.sqrt(away(q, (i + 0.5) * C, (j + 0.5) * C));
          if (D[q] < m) m = D[q];
        }
        for (let q = 1; q < n; q++) if (D[q] <= m + C * 1.4143) o.push(q);
        b = { of: Int32Array.from(o), least: m - C * 0.7072 };
        bins.set(k, b);
      }
      last = k;
      return (L = b);
    };
  const near = (x, y) => {
    const { of } = bin(x, y);
    let d = 1e18,
      i = 1;
    for (let q = 0; q < of.length; q++) {
      const e = away(of[q], x, y);
      if (e < d) {
        d = e;
        i = of[q];
      }
    }
    const ax = X[i - 1],
      ay = Y[i - 1],
      dx = X[i] - ax,
      dy = Y[i] - ay,
      t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
      l = S0[i] - S0[i - 1] || 1;
    return { d: Math.sqrt(d), s: S0[i - 1] + l * t, x: ax + dx * t, y: ay + dy * t, tx: dx / l, ty: dy / l };
  };
  const at = s => {
    s = clamp(s, 0, S0[n - 1]);
    let a = 1,
      b = n - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (S0[m] < s) a = m + 1;
      else b = m;
    }
    const l = S0[a] - S0[a - 1] || 1,
      t = (s - S0[a - 1]) / l;
    return [lerp(X[a - 1], X[a], t), lerp(Y[a - 1], Y[a], t), Math.atan2(Y[a] - Y[a - 1], X[a] - X[a - 1])];
  };
  // enough: whoever asks doesn't mind which number they get, as long as it is above this, when the line is farther off
  // than this.
  return {
    p,
    near,
    at,
    L: S0[n - 1],
    d: (x, y, enough = 1e9) => {
      const b = bin(x, y);
      if (b.least > enough) return b.least;
      let d = 1e18;
      for (let q = 0; q < b.of.length; q++) {
        const e = away(b.of[q], x, y);
        if (e < d) d = e;
      }
      return Math.sqrt(d);
    },
  };
}
export const RIVER = line(river),
  BROOK = line(brook),
  HALF = RIVER_W / 2;

// Hills first, then the valley the river cut through them.
const raw = (x, Y) => {
  const y = TOP - Y,
    n = fbm(x / 1500, y / 1500, 3),
    a =
      210 * Math.exp(-(((y + 300 - 0.06 * x) / 1500) ** 2)) +
      60 * Math.exp(-(((x - 5150) / 520) ** 2) - ((y - 3480) / 420) ** 2) +
      120 * Math.exp(-(((x + 200) / 1700) ** 2) - ((y - 4300) / 1500) ** 2) +
      70 * Math.exp(-(((x - 4300) / 900) ** 2) - ((y - 7700) / 700) ** 2) +
      60 * Math.exp(-(((x - 9900) / 900) ** 2) - ((y - 3000) / 1000) ** 2);
  return a * (0.55 + 0.9 * n) + 34 * fbm(x / 420, y / 420, 9);
};
// Stennet stands on a shelf of the northern hills: the slope there is a third of what lies above and below.
const SHELF = [...CENTRES.stennet, raw(...CENTRES.stennet)],
  hills = (x, y) => {
    const z = raw(x, y),
      d = Math.hypot(x - SHELF[0], y - SHELF[1]);
    return d > 1100 ? z : SHELF[2] + (z - SHELF[2]) * (0.3 + 0.7 * S((d - 260) / 840));
  };
const bank = x => 16 - 0.00115 * x; // the valley floor falls 13 m from west to east
export const WEIR_S = RIVER.near(
  WEIR_X,
  river.reduce((a, p) => (Math.abs(p[0] - WEIR_X) < Math.abs(a[0] - WEIR_X) ? p : a))[1],
).s; // how far along the river the weir stands
// held up behind the weir, 1.9 m lower below it
export const level = (x, below) =>
  bank(x) -
  0.9 +
  (below ? -1.4 * Math.exp(Math.min(0, WEIR_X - x) / 3000) : 0.5 * Math.exp(Math.min(0, x - WEIR_X) / 900));
export const water = (x, y) => level(x, y === undefined ? x >= WEIR_X : RIVER.near(x, y).s > WEIR_S);
export const marsh = (x, Y) => {
  const y = TOP - Y;
  return clamp(
    (clamp(1.25 - Math.hypot((x - 7750) / 1300, (y - 5650) / 760) + 0.5 * (fbm(x / 300, y / 300, 21) - 0.5)) *
      (y < 6900 ? 1 : 0.3) -
      0.15) *
      2.2,
  );
};
export function height(x, y) {
  const { d, s } = RIVER.near(x, y),
    b = BROOK.d(x, y, 900),
    k = (0.08 + 0.92 * S(d / 1300)) * (0.62 + 0.38 * S(b / 900)),
    w = level(x, s > WEIR_S),
    m = marsh(x, y);
  if (d < HALF) return w - 2.2 * (1 - (d / HALF) ** 2) - 0.05;
  let z = bank(x) + hills(x, y) * k;
  if (m) z = lerp(z, bank(x) + 0.25 * (z - bank(x)), m * 0.8); // the marsh lies flat
  const dry = S((d - HALF) / 30);
  z -= (2.2 * Math.exp(-((b / 8) ** 2)) + 0.9 * Math.exp(-((b / 2.4) ** 2))) * dry;
  // the bank comes down gently below the weir, though the water drops at once
  const q = s - WEIR_S,
    shore = q > 0 && q < 40 ? lerp(level(x, false), w, S((q - 10) / 30)) : w;
  return lerp(shore - 0.05, z, S((d - HALF) / 16));
}
export const wet = (x, y) => {
  const d = RIVER.d(x, y);
  return d < HALF ? water(x, y) - height(x, y) : BROOK.d(x, y) < 1.8 ? 0.4 : 0;
};
const towns = Object.entries(CENTRES),
  TURN = [0.35, 0.2, -0.15, 0.5, -0.4, 0.1];
// How good a point is for farming, above 0 where somebody farms it, and which place's farms work it. Low, dry, gently
// sloping land within reach of a place is farmed. Steep, wet and high ground is left as rough grass, and the old woods
// are left standing.
const REACH_ = { marrable: 1.25, lowmere: 1.35, cray: 0.92 },
  wooded = (x, y) => fbm(x / 700, y / 700, 31) + fbm(x / 160, y / 160, 33) * 0.22 - 0.72,
  nearest_ = (x, Y) => {
    let k = 0,
      b = 1e9;
    towns.forEach(([id, t], i) => {
      const d = Math.hypot(x - t[0], Y - t[1]) / (REACH_[id] || 1);
      if (d < b) {
        b = d;
        k = i;
      }
    });
    return [k, b];
  };
const worth = (x, Y) => {
  const y = TOP - Y,
    z = hills(x, Y),
    e = 25,
    steep = Math.hypot(hills(x + e, Y) - z, hills(x, Y + e) - z) / e,
    d = nearest_(x, Y)[1];
  return (
    0.57 -
    1.6 * clamp((z - 78) / 46) -
    1.5 * clamp((steep - 0.1) / 0.09) -
    1.4 * clamp((marsh(x, Y) - 0.12) * 3) -
    1.3 * clamp(wooded(x, y) * 7 + 0.3) * S((d - 420) / 500) -
    2.2 * Math.max(0, fbm(x / 420, y / 420, 77) - 0.52) -
    0.9 * clamp((d - 2000) / 1100)
  );
};
const NODE = 50,
  NW = Math.ceil(BOUNDS[2] / NODE) + 9,
  NH = Math.ceil(TOP / NODE) + 9,
  nodes = new Float32Array(NW * NH).fill(NaN),
  node = (i, j) => {
    i = clamp(i, 0, NW - 1);
    j = clamp(j, 0, NH - 1);
    const k = j * NW + i;
    return nodes[k] === nodes[k] ? nodes[k] : (nodes[k] = worth((i - 4) * NODE, (j - 4) * NODE));
  }; // worked out once every 50 m, the first time it is asked for
export const farm = (x, Y) => {
  const u = x / NODE + 4,
    v = Y / NODE + 4,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  return [lerp(lerp(node(i, j), node(i + 1, j), a), lerp(node(i, j + 1), node(i + 1, j + 1), a), b), nearest_(x, Y)[0]];
};
export const woods = (x, Y) => {
  const f = wooded(x, TOP - Y) + clamp(height(x, Y) / 600, 0, 0.12);
  return f <= 0 || farm(x, Y)[0] > 0 || marsh(x, Y) > 0.5 || wet(x, Y) ? 0 : clamp(0.35 + f * 6);
};

// Fields: each place has its own slightly bent chequer of strips. A field is whole or absent, so its corners and
// fieldAt always agree.
const CROP = ['grain', 'plough', 'pasture', 'roots', 'hay'],
  U = 190,
  V = 150;
export const LONG = (() => {
  const [x, y, w, h, a] = [6640, 4080, 330, 190, 0.12],
    c = Math.cos(a),
    s = Math.sin(a);
  return [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ].map(([u, v]) => N([x + ((u * w) / 2) * c - ((v * h) / 2) * s, y + ((u * w) / 2) * s + ((v * h) / 2) * c]));
})(); // Averill's Long Field, east of the town
const inPoly = (p, x, y) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i],
      b = p[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
const strip = (fi, k) => [0.75 + 1.1 * hash(fi, k, 21), hash(fi, k, 22)];
const cellOf = (x, Y, k) => {
  const y = TOP - Y,
    a = TURN[k],
    u = (x * Math.cos(a) + y * Math.sin(a)) / U + 0.5 * noise(x / 420, y / 420, 8),
    v0 = (y * Math.cos(a) - x * Math.sin(a)) / V + 0.5 * noise(x / 420, y / 420, 12),
    fi = Math.floor(u),
    [size, off] = strip(fi, k);
  return [fi, Math.floor(v0 / size + off), u, v0 / size + off];
};
const unbend = (u, v, fi, k) => {
  const [size, off] = strip(fi, k),
    a = TURN[k],
    c = Math.cos(a),
    s = Math.sin(a),
    w = (v - off) * size;
  let x = 0,
    y = 0;
  for (let n = 0; n < 24; n++) {
    const p = (u - (n ? 0.5 * noise(x / 420, y / 420, 8) : 0.25)) * U,
      q = (w - (n ? 0.5 * noise(x / 420, y / 420, 12) : 0.25)) * V;
    x = p * c - q * s;
    y = p * s + q * c;
  }
  return [x, TOP - y];
};
const known = new Map();
function field(fi, fj, k) {
  const id = `f${k}_${fi}_${fj}`;
  if (known.has(id)) return known.get(id);
  const P = [];
  for (const [a, b] of [
    [
      [0, 0],
      [1, 0],
    ],
    [
      [1, 0],
      [1, 1],
    ],
    [
      [1, 1],
      [0, 1],
    ],
    [
      [0, 1],
      [0, 0],
    ],
  ])
    for (let t = 0; t < 4; t++)
      P.push(unbend(fi + a[0] + ((b[0] - a[0]) * t) / 4, fj + a[1] + ((b[1] - a[1]) * t) / 4, fi, k));
  P.reverse();
  const mid = unbend(fi + 0.5, fj + 0.5, fi, k),
    all = [mid, ...P],
    ok =
      all.every(([x, y]) => {
        const [f, q] = farm(x, y);
        return (
          q === k &&
          f > -0.12 &&
          RIVER.d(x, y) > HALF + 8 &&
          BROOK.d(x, y) > 6 &&
          marsh(x, y) < 0.4 &&
          !inPoly(LONG, x, y)
        );
      }) &&
      farm(...mid)[0] + 0.3 * (hash(fi, fj, 23) - 0.5) > 0.06 &&
      !LONG.some(q => inPoly(P, ...q));
  const f = ok ? { id, place: towns[k][0], crop: CROP[Math.floor(hash(fi, fj, 4) * CROP.length)], poly: P, mid } : null;
  known.set(id, f);
  return f;
}
const longField = {
  id: 'longfield',
  place: 'marrable',
  crop: 'pasture',
  poly: LONG,
  mid: N([6640, 4080]),
  name: 'Long Field',
};
export const fieldAt = (x, y) => {
  if (inPoly(LONG, x, y)) return longField;
  const k = farm(x, y)[1],
    c = cellOf(x, y, k);
  return field(c[0], c[1], k);
};
export function fields() {
  const o = new Map([['longfield', longField]]);
  for (let y = 30; y < TOP; y += 60)
    for (let x = 30; x < BOUNDS[2]; x += 60) {
      const f = fieldAt(x, y);
      if (f) o.set(f.id, f);
    }
  return [...o.values()];
}

// Where a road meets water. kind: 'bridge' over the river, 'ferry' for the track to Gant's End, 'culvert' over the
// brook.
export const BRIDGES = Object.entries(ROADS).flatMap(([road, p]) => {
  const o = [],
    L = line(p),
    step = 2;
  for (const [w, over, r] of [
    [RIVER, 'bridge', HALF + 3],
    [BROOK, 'culvert', 4],
  ]) {
    let from = null;
    for (let s = 0; s <= L.L; s += step) {
      const [x, y] = L.at(s),
        hit = w.d(x, y) < r;
      if (hit && from === null) from = s;
      if (!hit && from !== null) {
        const a = L.at(from),
          b = L.at(s);
        o.push({
          id: `${road}-${o.length}`,
          road,
          kind: over === 'bridge' && road === 'lowmere-gant' ? 'ferry' : over,
          a: a.slice(0, 2),
          b: b.slice(0, 2),
          span: dist(a, b),
        });
        from = null;
      }
    }
  }
  return o;
});
