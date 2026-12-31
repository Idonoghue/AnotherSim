// What stands on a pitch: covers, tables, goods, carts, pens, lock-ups, and what is left when nobody comes. market.mjs
// says where; this file draws one at a time.
// Nothing here may look like a toy. Cloth sags and hangs unevenly, timber leans, round things are round, goods lie in
// heaps. Outlines are built, texture is the shader's job: triangles go where the edge of a thing shows.
// Everything is drawn from the stall's own chance `q`, so a stall never changes with its neighbours.
import { TYPES } from '../../buildings/glsl.mjs';
import { srgb } from './works-parts.mjs';

const TAU = Math.PI * 2,
  mix = (a, b, t) => a + (b - a) * t,
  HAS = Object.fromEntries(TYPES.map(k => [k, true])),
  blend = (a, b, t) => [16, 8, 0].reduce((v, n) => v | (Math.round(mix((a >> n) & 255, (b >> n) & 255, t)) << n), 0);

// ---- Materials, all of them. The names on the left of each `HAS` are Look's (README, "Nothing may look low-poly");
// what follows the colon is the nearest old one, until they are in.
const DYE = {
  red: 0x8a3c32,
  green: 0x44604f,
  blue: 0x48566e,
  ochre: 0xa08250,
  cream: 0xc6b996,
  white: 0xc6bfaa,
  faded: 0x7c8a84,
  rust: 0x8c5a42,
  tan: 0xb49a70,
  sail: 0xc6b893,
  tar: 0x5c5444,
  grey: 0x9c968a,
  brown: 0x7c6248,
  navy: 0x2f3a50,
  drab: 0x6c6656,
  black: 0x33302e,
  plaid: 0x7c4038,
  lilac: 0x8c7c98,
  rose: 0xb87c78,
  sky: 0x8ca0b0,
};
const WOOD = {
  pale: 0x9a835e,
  plank: 0x6e5c48,
  dark: 0x4c4034,
  paint: 0x40604e,
  redpaint: 0x7c3c30,
  bluepaint: 0x48586c,
};
// name: [colour, second colour, how big one of them is in metres, 0 round to 1 long, 0 to 1 leafy]
const HEAP = {
  cabbage: [0x4a6432, 0x7e965a, 0.24, 0, 1],
  greens: [0x3f5a2c, 0x68843f, 0.2, 0.4, 1],
  carrot: [0xb0642c, 0x8c4c24, 0.17, 1, 0],
  potato: [0x8a6e48, 0xa68c62, 0.09, 0.3, 0],
  turnip: [0xc4b6a6, 0x8a5870, 0.13, 0, 0.2],
  beet: [0x5c2438, 0x7c3848, 0.12, 0, 0.3],
  onion: [0xa87440, 0xc49a5c, 0.08, 0, 0],
  leek: [0xb8bc94, 0x4c6c38, 0.34, 1, 0.4],
  apple: [0x9a3226, 0xa89a3c, 0.085, 0, 0],
  pear: [0xa09c44, 0x8c7c34, 0.09, 0.3, 0],
  orange: [0xbc6c24, 0xc88434, 0.085, 0, 0],
  plum: [0x4c2c4c, 0x6c4058, 0.05, 0, 0],
  nut: [0x6c4c30, 0x86643c, 0.04, 0, 0],
  egg: [0xd8c8ac, 0xb89470, 0.06, 0.2, 0],
  bread: [0x9c6a38, 0xc4965a, 0.2, 0.5, 0],
  fish: [0x7c8a94, 0xb4bcbc, 0.26, 1, 0],
  ice: [0xb4c0c4, 0xdce2e0, 0.06, 0, 0],
  shell: [0x5c5c60, 0x8c887c, 0.06, 0, 0],
  straw: [0x9c8a58, 0xc2ae78, 0.22, 1, 0],
  coat: [0x4c4844, 0x746054, 0.5, 0.6, 0],
  rag: [0x7c5a50, 0x5c6478, 0.4, 0.6, 0],
  hen: [0x8c5c38, 0xc8b89c, 0.28, 0.4, 0],
  brush: [0x8c7448, 0x5c4830, 0.3, 1, 0],
};
export function stuff(c, dir = 0) {
  // dir: added to every direction. A material's own direction turns with the kit
  const { s, m } = c,
    kept = new Map(),
    once = (k, f) => {
      let v = kept.get(k);
      if (v === undefined) kept.set(k, (v = f()));
      return v;
    },
    M = (type, hex, x) => s.material({ type, c: srgb(hex), age: 0.3, ...x }),
    way = a => {
      const n = Math.round(((a + dir) / TAU) * 16) & 7;
      return [n, (n / 16) * TAU];
    };
  return {
    has: !!HAS.canvas,
    m,
    // One sheet of canvas. two: the other colour of its stripes, or nothing. a: along the front of the stall
    canvas: (one, two, a, age = 0.4) => {
      const C = {
        type: 'canvas',
        c: srgb(DYE[one] ?? one),
        c2: srgb(DYE[two || one] ?? two),
        stripe: two ? 0.34 + 0.1 * age : 0,
        dir: a + dir,
        age,
      };
      return HAS.canvas
        ? [s.material(C)]
        : (w =>
            once(`v${one},${two},${w}`, () =>
              [one, two || one].map(k => M('plain', DYE[k] ?? k, { age: 0.45 + w * 0.14, old: [0.03, 0.08, 0.16][w] })),
            ))(age < 0.45 ? 0 : age < 0.7 ? 1 : 2);
    }, // the old plain paint takes stains with its years
    // The wedges of an umbrella: every other one of the second colour
    gores: (one, two, a, age = 0.4) => {
      const G = k =>
        HAS.canvas
          ? s.material({ type: 'canvas', c: srgb(DYE[k]), c2: srgb(DYE[k]), stripe: 0, dir: a + dir, age })
          : M('plain', DYE[k], { age: 0.5, old: 0.06 });
      return two ? [G(one), G(two)] : [G(one)];
    },
    cloth: (k, a = 0) => {
      const [n, d] = way(a);
      return once(`c${k},${n}`, () =>
        HAS.cloth
          ? s.material({
              type: 'cloth',
              c: srgb(DYE[k] ?? 0x888070),
              c2: srgb(k === 'plaid' || k === 'sky' ? 0xc8bca0 : blend(DYE[k] ?? 0x888070, 0x201c18, 0.4)),
              check: { plaid: 0.16, sky: 0.09, drab: 0.11 }[k] ?? 0,
              fold: 0.15,
              dir: d,
              age: 0.45,
            })
          : M('plain', DYE[k] ?? 0x888070, { age: 0.5, old: 0.06 }),
      );
    },
    wood: (k, a = 0) => {
      const [n, d] = way(a);
      return once(`w${k},${n}`, () =>
        HAS.rough
          ? s.material({ type: 'rough', c: srgb(WOOD[k]), dir: d, age: 0.5 })
          : M('wood', WOOD[k], { age: 0.6, old: 0.1 }),
      );
    },
    heap: k =>
      once('h' + k, () => {
        const [a, b, size, long, leafy] = HEAP[k];
        return HAS.heap
          ? s.material({ type: 'heap', c: srgb(a), c2: srgb(b), size, long, leafy, age: 0.2 })
          : M('dirt', blend(a, b, 0.35));
      }),
    wicker: (k = 0) =>
      once('b' + k, () => {
        const h = [0x9c7c4c, 0x86663c, 0xb09460][k];
        return HAS.wicker ? s.material({ type: 'wicker', c: srgb(h), dir: 0, age: 0.3 }) : M('wood', h);
      }),
    sack: () =>
      once('s', () =>
        HAS.cloth
          ? s.material({ type: 'canvas', c: srgb(0x9a845c), c2: srgb(0x9a845c), stripe: 0, dir: 0, age: 0.7 })
          : M('dirt', 0x9a845c),
      ),
    pot: (a, b = a) =>
      once(`p${a},${b}`, () =>
        HAS.pots
          ? s.material({ type: 'pots', c: srgb(blend(a, b, 0.15)), c2: srgb(b), drip: 0, age: 0.2 })
          : M('plain', a),
      ),
    flat: k => once('f' + k, () => M('plain', k)),
    leaf: k => once('l' + k, () => s.material({ type: 'leaf', c: srgb(k), age: 0 })),
    stone: () => m.stone,
    iron: () => m.iron,
  };
}

// ---- A frame of its own for every single thing: turned, set down, and leaning a little. u along its front, v away
// from whoever looks at it.
export const LIFT = 0.1; // things are set this far into the ground when the place is drawn
export function spot(s, x, y, a, z0 = LIFT, lx = 0, ly = 0, tip = 0) {
  // tip: metres it rises for every metre back, for boards tilted to the lane
  const C = Math.cos(a),
    S = Math.sin(a),
    T = s.thin,
    p = (u, v, z) => {
      u += lx * z;
      v += ly * z;
      return [x + C * u - S * v, y + S * u + C * v, z + z0 + (z > 0 ? tip * v : 0)];
    };
  const t = {
    s,
    T,
    a,
    p,
    xy: (u, v) => [x + C * u - S * v, y + S * u + C * v],
    sub: (u, v, turn = 0, z = 0, lx = 0, ly = 0, tip = 0) => {
      const w = p(u, v, z);
      return spot(s, w[0], w[1], a + turn, w[2], lx, ly, tip);
    },
    quad: (a, b, c, d, m, k) => s.quad2(p(...a), p(...b), p(...c), p(...d), m, k),
    tri: (a, b, c, m, k) => s.tri(p(...a), p(...b), p(...c), m, k),
    // Lit as one round thing, if the scene knows how
    round: f => {
      const n = s.n;
      f();
      s.smooth?.(n);
    },
  };
  return t;
}
const FOOT = -LIFT; // the bottom of whatever stands on the ground

// A pole or a stick: two crossed strips, never quite upright.
const pole = (t, a, b, w, M, k = 0.3) => {
  if (t.T > 0.13) return;
  const e = w / 2;
  t.quad([a[0] - e, a[1], a[2]], [a[0] + e, a[1], a[2]], [b[0] + e, b[1], b[2]], [b[0] - e, b[1], b[2]], M, k);
  t.quad([a[0], a[1] - e, a[2]], [a[0], a[1] + e, a[2]], [b[0], b[1] + e, b[2]], [b[0], b[1] - e, b[2]], M, k + 0.3);
};
const rail = (t, a, b, w, M, k = 0.4) => {
  if (t.T > 0.13) return;
  const e = w / 2,
    n = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? [0, e] : [e, 0];
  t.quad([a[0], a[1], a[2] - e], [b[0], b[1], b[2] - e], [b[0], b[1], b[2] + e], [a[0], a[1], a[2] + e], M, k);
  t.quad(
    [a[0] - n[0], a[1] - n[1], a[2]],
    [b[0] - n[0], b[1] - n[1], b[2]],
    [b[0] + n[0], b[1] + n[1], b[2]],
    [a[0] + n[0], a[1] + n[1], a[2]],
    M,
    k + 0.2,
  );
};
// Boards nailed together: no corner quite where it should be.
function boards(t, w, d, z0, z1, M, q, o = {}) {
  const T = t.T;
  if (T > 1 || (T && (w < T) + (d < T) + (z1 - z0 < T) > 1)) return;
  const e = (o.off ?? 0.03) * (T ? 0 : 1),
    j = () => q.range(-e, e),
    b = z0 <= 0 ? FOOT : z0,
    f = o.flare ?? 0,
    A = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ],
    lo = A.map(([x, y]) => [x + j(), y + j(), b]),
    hi = A.map(([x, y]) => [x * (1 + f) + j(), y * (1 + f) + j(), z1 + j() * 0.7]),
    k = q();
  for (let i = 0; i < 4; i++) {
    if (T && i % 2 && !o.all) continue;
    const n = (i + 1) & 3;
    t.quad(lo[i], lo[n], hi[n], hi[i], i % 2 && o.end ? o.end : M, k + i * 0.13);
  }
  if (o.top !== 0) t.quad(...hi, o.top ?? M, k + 0.5);
  return hi;
}
// A mound of something. It bulges, slumps to one side and has no two edges alike.
function mound(t, w, d, z, h, M, q, o = {}) {
  if (t.T > 1) return;
  const n = t.T ? 5 : (o.n ?? (w < 0.7 ? 5 : 7)),
    l = q.range(-0.12, 0.12),
    g = q.range(-0.12, 0.12),
    J = Array.from({ length: n }, () => q.range(0.84, 1.1)),
    sq = o.square ?? 0.35,
    at = (i, k) => {
      const a = ((i + 0.5) / n) * TAU,
        c = Math.cos(a),
        s = Math.sin(a),
        r = 1 - sq + sq / Math.max(Math.abs(c), Math.abs(s)),
        f = [1, 0.66][k] * J[i % n];
      return [
        (c * r * f * w) / 2 + l * w * k,
        (s * r * f * d) / 2 + g * d * k,
        z + (k ? h * (0.62 + 0.22 * J[(i * 3 + 1) % n]) : z <= 0 ? FOOT : 0),
      ];
    },
    top = [l * w * 1.4, g * d * 1.4, z + h * 1.04];
  t.round(() => {
    for (let i = 0; i < n; i++) {
      const e = (i + 1) % n;
      if (!t.T) {
        t.quad(at(i, 0), at(e, 0), at(e, 1), at(i, 1), M, i * 0.07);
        t.tri(at(i, 1), at(e, 1), top, M, i * 0.07 + 0.4);
      } else t.tri(at(i, 0), at(e, 0), top, M, i * 0.07);
    }
  });
}
// Turned or coopered things: [[height, radius], ...] from the ground up, and what is in them.
function vessel(t, P, M, o = {}) {
  if (t.T && Math.max(...P.map(p => p[1])) * 2 < t.T) return;
  const n = t.T ? 5 : (o.n ?? 8);
  if (t.T) P = [P[0], P.at(-1)];
  const at = (i, k) => {
    const a = (i / n) * TAU + (o.turn ?? 0);
    return [Math.cos(a) * P[k][1], Math.sin(a) * P[k][1] * (o.oval ?? 1), P[k][0] <= 0 && !o.up ? FOOT : P[k][0]];
  };
  t.round(() => {
    for (let k = 1; k < P.length; k++)
      for (let i = 0; i < n; i++) t.quad(at(i, k - 1), at(i + 1, k - 1), at(i + 1, k), at(i, k), M, k * 0.2);
  });
  const [z, R] = P.at(-1);
  if (o.fill === 0) return;
  const top = [0, 0, z + (o.heap ?? -0.04)];
  if (o.heap)
    t.round(() => {
      for (let i = 0; i < n; i++) t.tri(at(i, P.length - 1), at(i + 1, P.length - 1), top, o.fill ?? M, i * 0.1);
    });
  else for (let i = 0; i < n; i++) t.tri(at(i, P.length - 1), at(i + 1, P.length - 1), top, o.fill ?? M, 0.3);
}

const basket = (t, K, R, h, what, q) =>
  vessel(
    t,
    [
      [0, R * 0.74],
      [h * 0.6, R * 1.02],
      [h, R * 0.97],
    ].slice(h > 0.3 && !t.T ? 0 : 1),
    K.wicker(q.int(0, 2)),
    { oval: q.range(0.78, 1), turn: q(), n: 7, fill: K.heap(what), heap: q.range(0.06, 0.16) },
  );
const barrel = (t, K, R, h, what, q) =>
  vessel(
    t,
    [
      [0, R * 0.84],
      [h * 0.5, R * 1.04],
      [h, R * 0.86],
    ],
    K.wood(q.pick(['plank', 'dark'])),
    { turn: q(), fill: what ? K.heap(what) : K.wood('dark'), heap: what ? 0.08 : 0 },
  );
// A sack with its neck rolled down, slumped on its own weight.
const sack = (t, K, what, q) => {
  const h = q.range(0.5, 0.68),
    f = t.sub(0, 0, q() * 6, 0, q.range(-0.16, 0.16), q.range(-0.16, 0.16));
  vessel(
    f,
    [
      [0, 0.22],
      [h * 0.42, 0.27],
      [h, 0.19],
    ],
    K.sack(),
    { n: 6, oval: 0.8, fill: K.heap(what), heap: 0.07 },
  );
};
const crate = (t, K, w, d, h, what, q, up = 0.12) => {
  const M = K.wood(q.pick(['pale', 'pale', 'plank']), t.a),
    hi = boards(t, w, d, 0, h, M, q, { top: what ? 0 : undefined, flare: 0.05 });
  if (!hi || !what) return;
  const top = [q.range(-0.06, 0.06), q.range(-0.06, 0.06), h + up * q.range(0.7, 1.3)];
  t.round(() => {
    for (let i = 0; i < 4; i++)
      t.tri(
        [hi[i][0] * 0.95, hi[i][1] * 0.95, h - 0.02],
        [hi[(i + 1) & 3][0] * 0.95, hi[(i + 1) & 3][1] * 0.95, h - 0.02],
        top,
        K.heap(what),
        i * 0.2,
      );
  });
};
const inCrate = (t, u, v, z, turn, tip = 0) => spot(t.s, ...t.xy(u, v), t.a + turn, LIFT + z, 0, 0, tip);

// ---- Cloth
// A sheet over poles. at(u, v) -> [u, v, z] for u and v from 0 to 1, v from the front edge to the back one. It is drawn
// in nu by nv pieces, which is what lets it sag.
function sheet(t, at, nu, nv, M, K, q) {
  if (K && !t.T)
    for (let n = q.chance(0.45) ? q.int(1, 2) : 0; n > 0; n--) {
      /* patched with whatever there was, a little askew */ const u = q.range(0.1, 0.75),
        v = q.pick([0.08, 0.3, 0.58, 0.78]),
        a = q.range(0.14, 0.26),
        b = q.range(0.12, 0.2),
        e = q.range(-0.035, 0.035),
        P = K.canvas(q.pick(['tan', 'grey', 'brown', 'sail', 'faded', 'tan']), null, t.a, 0.95)[0],
        up = (x, y) => {
          const p = at(x, y);
          return [p[0], p[1], p[2] + 0.035];
        };
      t.quad(up(u, v + e), up(u + a, v - e), up(u + a + e, v + b), up(u - e, v + b + e), P, q());
    }
  t.round(() => {
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++)
        t.quad(
          at(i / nu, j / nv),
          at((i + 1) / nu, j / nv),
          at((i + 1) / nu, (j + 1) / nv),
          at(i / nu, (j + 1) / nv),
          M[i % M.length],
          0.1 + 0.37 * ((i * 3 + j) % 3),
        );
  });
}
// The hem that hangs from an edge: in scallops, or just torn.
function hem(t, edge, n, drop, M, q, torn = 0) {
  if (t.T) return;
  const L = Array.from(
    { length: n * 2 + 1 },
    (_, i) => drop * (i % 2 ? 1 : 0.62) * (torn ? q.range(0.35, 1.25) : q.range(0.93, 1.08)),
  );
  for (let i = 0; i < n * 2; i++) {
    const a = edge(i / n / 2),
      b = edge((i + 1) / n / 2);
    t.quad([a[0], a[1], a[2] - L[i]], [b[0], b[1], b[2] - L[i + 1]], b, a, M[Math.floor(i / 2) % M.length], 0.55);
  }
}
const PAIRS = [
    ['red', 'cream'],
    ['green', 'cream'],
    ['blue', 'cream'],
    ['ochre', 'cream'],
    ['red', 'white'],
    ['green', 'white'],
    ['navy', 'white'],
    ['rust', 'cream'],
  ],
  PLAIN = ['sail', 'cream', 'tan', 'tar', 'grey', 'white', 'sail', 'brown', 'faded', 'rust', 'sail'];
const bow = x => Math.sin(Math.PI * Math.max(0, Math.min(1, x)));
// Each gives back how high its underside is at a depth v, for hanging things from.
const COVER = {
  ridge(t, K, w, d, M, q) {
    // a tilt: one length of canvas thrown over a ridge pole
    const h = q.range(2.05, 2.35),
      top = h + q.range(0.42, 0.66),
      sag = q.range(0.06, 0.17),
      e = w / 2 + q.range(0.08, 0.2),
      f = d / 2 + q.range(-0.12, 0.04),
      k = [0, 1, 2, 3].map(() => q.range(-0.09, 0.09)),
      off = q.range(-0.12, 0.12),
      at = (u, v) => {
        const r = 1 - Math.abs(v * 2 - 1),
          x = mix(-e, e, u),
          z =
            mix(h, top, r) +
            mix(mix(k[0], k[1], u), mix(k[2], k[3], u), v) * (1 - r) -
            sag * bow(u) * (0.6 + 0.4 * r) -
            0.09 * bow(r);
        return [x, mix(-f, f, v) + off * r, z];
      };
    for (const i of [0, 1]) {
      const x = (i ? 1 : -1) * (w / 2 - 0.06);
      for (const v of [0, 1])
        pole(
          t,
          [x + q.range(-0.05, 0.05), (v ? 1 : -1) * (d / 2 - 0.08), FOOT],
          [x, (v ? 1 : -1) * (d / 2 - 0.02), h + 0.02],
          0.1,
          K.wood('pale'),
        );
    }
    sheet(t, at, t.T ? 1 : M.length > 1 ? 5 : 3, t.T ? 2 : 4, M, K, q);
    for (const v of [0, 1]) hem(t, u => at(u, v), M.length > 1 ? 5 : 4, q.range(0.14, 0.22), M, q, q.chance(0.3));
    if (!t.T)
      for (const u of [0, 1])
        t.tri(at(u, 0), at(u, 1), [...at(u, 0.5).slice(0, 2), at(u, 0.5)[2] - 0.05], M.at(-1), 0.8);
    return v => h + (top - h) * Math.max(0, 1 - Math.abs(v) / f) - sag - 0.16;
  },
  lean(t, K, w, d, M, q) {
    // held high in front, tied low behind
    const h = q.range(2.4, 2.75),
      low = h - q.range(0.65, 1),
      sag = q.range(0.08, 0.2),
      e = w / 2 + q.range(0.06, 0.16),
      f = d / 2 + q.range(-0.25, 0.02),
      k = q.range(-0.1, 0.1),
      at = (u, v) => [
        mix(-e, e, u) + 0.05 * k * v,
        mix(-f, d / 2, v),
        mix(h, low, v) + k * (u - 0.5) * 2 - sag * bow(u) * (0.45 + 0.55 * bow(v)) - 0.07 * bow(v),
      ];
    for (const i of [-1, 1]) {
      const x = i * (w / 2 - 0.06);
      pole(t, [x + q.range(-0.07, 0.07), -d / 2 + 0.08, FOOT], [x, -d / 2 + 0.02, h - 0.02], 0.1, K.wood('pale'));
      pole(t, [x, d / 2 - 0.1, FOOT], [x + q.range(-0.05, 0.05), d / 2 - 0.06, low], 0.09, K.wood('pale'));
    }
    sheet(t, at, t.T ? 1 : M.length > 1 ? 5 : 4, t.T ? 1 : 3, M, K, q);
    hem(t, u => at(u, 0), M.length > 1 ? 6 : 4, q.range(0.14, 0.22), M, q, q.chance(0.25));
    return v => mix(h, low, (v + f) / (d / 2 + f)) - sag - 0.14;
  },
  sail(t, K, w, d, M, q) {
    // whatever came to hand, tied by its corners
    const C = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => [
        i * (w / 2 + q.range(-0.1, 0.25)),
        j * (d / 2 + (j < 0 ? q.range(-0.3, 0.02) : q.range(-0.1, 0.3))),
        j < 0 ? q.range(2.15, 2.6) : q.range(1.7, 2.1),
      ]),
      sag = q.range(0.16, 0.34),
      at = (u, v) =>
        [0, 1, 2].map(
          k =>
            mix(mix(C[0][k], C[1][k], u), mix(C[3][k], C[2][k], u), v) -
            (k === 2
              ? sag * bow(u) * bow(v) + 0.07 * bow(u) + 0.07 * bow(v)
              : k
                ? (v - 0.5) * 0.3 * bow(u)
                : (u - 0.5) * 0.3 * bow(v)),
        ); // the edges draw in between the corners
    for (const [x, y, z] of C)
      pole(t, [x * 0.86 + q.range(-0.1, 0.1), y * 0.84, FOOT], [x * 0.98, y * 0.98, z + 0.12], 0.09, K.wood('pale'));
    sheet(t, at, t.T ? 1 : 3, t.T ? 1 : 3, M.slice(0, 1), K, q);
    if (q.chance(0.5)) hem(t, u => at(u, 0), 3, 0.16, M, q, 1);
    return () => Math.min(...C.map(c => c[2])) - sag - 0.1;
  },
  shade(t, K, w, d, M, q) {
    // a great umbrella: the cloth tight along its ribs and slack between them
    const R = Math.min(w, d + 0.8) / 2 + 0.2,
      h = q.range(1.95, 2.1),
      n = 8,
      lx = q.range(-0.07, 0.07),
      f = t.sub(0, 0, q(), 0, lx, q.range(-0.07, 0.07)),
      rib = (i, r) => {
        const a = ((i / n) * TAU) / 2,
          slack = i % 2;
        return [
          Math.cos(a) * R * r * (slack ? 0.93 : 1),
          Math.sin(a) * R * r * (slack ? 0.93 : 1),
          mix(2.62, h, r ** 1.25) - (slack ? 0.06 * r : 0),
        ];
      };
    pole(f, [0, 0, FOOT], [0, 0, 2.74], 0.09, K.wood('plank'));
    f.round(() => {
      for (let i = 0; i < n; i++) {
        const m = M[i % M.length];
        f.tri(rib(i * 2, 0.5), rib(i * 2 + 2, 0.5), [0, 0, 2.62], m, i * 0.1);
        if (!t.T) {
          f.tri(rib(i * 2, 0.5), rib(i * 2, 1), rib(i * 2 + 1, 1), m, i * 0.1);
          f.tri(rib(i * 2, 0.5), rib(i * 2 + 1, 1), rib(i * 2 + 2, 0.5), m, i * 0.1);
          f.tri(rib(i * 2 + 2, 0.5), rib(i * 2 + 1, 1), rib(i * 2 + 2, 1), m, i * 0.1);
        } else f.quad(rib(i * 2, 0.5), rib(i * 2, 1), rib(i * 2 + 2, 1), rib(i * 2 + 2, 0.5), m, i * 0.1);
      }
    });
    if (!t.T)
      for (let i = 0; i < n * 2; i++) {
        const a = rib(i, 1),
          b = rib(i + 1, 1);
        f.quad(
          [a[0], a[1], a[2] - (i % 2 ? 0.17 : 0.1)],
          [b[0], b[1], b[2] - (i % 2 ? 0.1 : 0.17)],
          b,
          a,
          M[(i >> 1) % M.length],
          0.7,
        );
      }
    return 0;
  },
};
function cover(t, K, w, d, q, kinds, striped = 0.5) {
  const kind = q.pick(kinds);
  if (!kind) return 0;
  const two = q.chance(kind === 'sail' ? 0.06 : striped) ? q.pick(PAIRS) : null,
    one = q.pick(PLAIN),
    M =
      kind === 'shade'
        ? K.gores(two ? two[0] : one, two?.[1], t.a, q.range(0.3, 0.9))
        : two
          ? K.canvas(...two, t.a, q.range(0.25, 0.9))
          : K.canvas(one, null, t.a, q.range(0.3, 0.95)).slice(0, 1),
    z = COVER[kind](t.sub(0, 0, 0, 0, q.range(-0.025, 0.025), q.range(-0.02, 0.02)), K, w, d, M, q);
  return z;
}
// Something hung over a line: coats, shirts, lengths of stuff. kind: length | shirt | trews | gown
function hung(t, K, u, v, z, w, l, k, q, kind = 'length') {
  const M = K.cloth(k, t.a),
    y = () => v + q.range(-0.07, 0.07),
    e = w / 2,
    sd = q();
  if (t.T) return t.quad([u - e, v, z - l], [u + e, v, z - l], [u + e, v, z], [u - e, v, z], M, sd);
  t.round(() => {
    if (kind === 'shirt') {
      const b = l * 0.55;
      t.quad(
        [u - e * 0.55, y(), z - b * 1.6],
        [u + e * 0.6, y(), z - b * 1.55],
        [u + e * 0.5, v, z],
        [u - e * 0.5, v, z],
        M,
        sd,
      );
      for (const i of [-1, 1])
        t.tri(
          [u + i * e * 0.5, v, z],
          [u + i * e * 1.15, y(), z - b * q.range(0.75, 1.1)],
          [u + i * e * 0.5, y(), z - b * 0.42],
          M,
          sd + 0.1,
        );
    } else if (kind === 'trews') {
      for (const i of [-1, 1])
        t.quad(
          [u + i * e * 0.24 - 0.1, y(), z - l],
          [u + i * e * 0.3 + 0.09, y(), z - l * 0.97],
          [u + i * 0.02 + (i > 0 ? e * 0.5 : 0), v, z],
          [u + i * 0.02 - (i > 0 ? 0 : e * 0.5), v, z],
          M,
          sd + i * 0.05,
        );
    } else {
      const n = kind === 'gown' ? 2 : 3,
        f = kind === 'gown' ? 1.25 : 1,
        B = Array.from({ length: n + 1 }, (_, i) => [
          u + mix(-e, e, i / n) * f,
          v + (i % 2 ? 0.07 : -0.05) + q.range(-0.03, 0.03),
          z - l * q.range(0.9, 1.06),
        ]),
        A = Array.from({ length: n + 1 }, (_, i) => [
          u + mix(-e, e, i / n) * (kind === 'gown' ? 0.5 : 1),
          v,
          z - 0.03 * bow(i / n),
        ]);
      for (let i = 0; i < n; i++) t.quad(B[i], B[i + 1], A[i + 1], A[i], M, sd + i * 0.12);
    }
  });
}
function line(t, K, w, z, v, tops, q, l, kinds = ['length'], gap = 0.42) {
  if (!z) return;
  rail(t, [-w / 2, v, z + 0.02], [w / 2, v, z + q.range(-0.05, 0.05)], 0.05, K.wood('pale'));
  let u = -w / 2 + 0.1;
  while (u < w / 2 - 0.2) {
    const e = q.range(0.75, 1.25) * gap * (t.T ? 2.2 : 1);
    if (q.chance(0.9)) hung(t, K, u + e / 2, v, z, e * 0.95, l * q.range(0.72, 1.1), q.pick(tops), q, q.pick(kinds));
    u += e;
  }
}

// ---- Tables: trestles under loose boards, a cloth in front of some
function table(t, K, w, d, h, q, cloth) {
  const f = t.sub(0, 0, q.range(-0.03, 0.03), 0),
    W = K.wood('pale', t.a);
  boards({ ...f, T: f.T }, w, d, h - 0.07, h, W, q, { off: 0.035 });
  if (cloth && !t.T) {
    const n = 4,
      M = K.cloth(cloth, t.a),
      e = Array.from({ length: n + 1 }, (_, i) => [
        mix(-w / 2, w / 2, i / n),
        -d / 2 - 0.03 - (i % 2 ? 0.05 : 0),
        q.range(0.05, 0.22),
      ]);
    t.round(() => {
      for (let i = 0; i < n; i++)
        t.quad(
          e[i],
          e[i + 1],
          [e[i + 1][0], -d / 2 - 0.02, h + 0.005],
          [e[i][0], -d / 2 - 0.02, h + 0.005],
          M,
          i * 0.1,
        );
    });
  } else if (!t.T)
    for (const u of [-w / 2 + 0.32, w / 2 - 0.32])
      for (const v of [-1, 1])
        pole(t, [u + q.range(-0.08, 0.08), v * (d / 2 - 0.02), FOOT], [u, v * 0.1, h - 0.06], 0.08, K.wood('plank'));
  return h;
}
// Goods along a table or a bench, spilling a little out of line. n places across; each draws itself
const along = (w, n, q, f) => {
  for (let i = 0; i < n; i++) f(mix(-w / 2, w / 2, (i + 0.5) / n) + q.range(-0.05, 0.05), i, w / n);
};

const ROOTS = ['potato', 'carrot', 'turnip', 'beet', 'onion', 'potato'],
  LEAFY = ['cabbage', 'cabbage', 'greens', 'leek'],
  FRUIT = ['apple', 'pear', 'orange', 'plum', 'apple', 'nut'],
  WEAR = ['navy', 'drab', 'black', 'brown', 'plaid', 'grey', 'drab'],
  STUFF = ['rose', 'sky', 'navy', 'cream', 'plaid', 'lilac', 'green', 'ochre', 'white', 'red'];
const barrow = (t, K, w, q, load) => {
  const h = 0.74,
    B = K.wood(q.pick(['paint', 'redpaint', 'bluepaint', 'plank']), t.a);
  boards(t, w * 0.84, 1, h - 0.18, h, B, q, { all: true });
  for (const v of [-0.57, 0.57]) wheel(t.sub(-w * 0.06, v), K, 0.47, 0);
  for (const v of [-0.42, 0.42]) pole(t, [w * 0.4, v, h - 0.1], [w * 0.4 + 0.7, v, h + 0.04], 0.07, K.wood('plank'));
  pole(t, [w * 0.34, 0, FOOT], [w * 0.34, 0, h - 0.1], 0.09, K.wood('plank'));
  load?.(h);
  return h;
};
function wheel(t, K, R, across, M = K.wood('plank')) {
  if (t.T > R) return;
  const n = t.T ? 6 : 10,
    f = (a, r) => (across ? [0, Math.cos(a) * r, R + Math.sin(a) * r] : [Math.cos(a) * r, 0, R + Math.sin(a) * r]);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU;
    t.quad(f(a, R), f(b, R), f(b, R * 0.8), f(a, R * 0.8), M);
  }
  if (!t.T)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      t.tri(f(a - 0.07, R * 0.85), f(a + 0.07, R * 0.85), [0, 0, R], M);
    }
}

export const SELL = {
  veg(t, K, w, d, q) {
    // cabbages piled like shot, roots in crates tipped to the lane, a sack or two
    cover(t, K, w, d, q, ['ridge', 'lean', 'lean', 'sail', 'ridge'], 0.5);
    const n = q.int(3, 4);
    along(w - 0.1, n, q, (u, i, e) =>
      crate(
        t.sub(u, -d / 2 + 0.06, q.range(-0.08, 0.08), 0, 0, 0, 0.34),
        K,
        e * 0.94,
        0.68,
        q.range(0.3, 0.42),
        q.pick(i % 3 === 1 ? [...LEAFY, 'turnip'] : ROOTS),
        q,
        0.16,
      ),
    );
    mound(t.sub(-w * 0.22, 0.02, q.range(-0.2, 0.2)), w * 0.54, 0.9, 0, q.range(0.68, 0.95), K.heap(q.pick(LEAFY)), q);
    if (q.chance(0.55))
      mound(t.sub(w * 0.27, 0.02), w * 0.44, 0.85, 0, q.range(0.6, 0.82), K.heap(q.pick([...LEAFY, 'turnip'])), q);
    else sack(t.sub(w * 0.26, 0.3), K, q.pick(ROOTS), q);
    if (q.chance(0.45)) basket(t.sub(q.pick([-1, 1]) * (w / 2 - 0.22), -d / 2 - 0.34), K, 0.25, 0.3, q.pick(ROOTS), q);
  },
  fruit(t, K, w, d, q) {
    const F = () => K.heap(q.pick(FRUIT));
    if (q.chance(0.45)) {
      barrow(t, K, w, q, h => {
        along(w * 0.8, 3, q, (u, i, e) =>
          mound(t.sub(u, q.range(-0.05, 0.05), 0), e * 1.02, 0.95, h, q.range(0.16, 0.32), F(), q, {
            square: 0.7,
            n: 6,
          }),
        );
      });
      basket(t.sub(-w / 2 + 0.35, d / 2 - 0.4), K, 0.3, 0.4, q.pick(FRUIT), q);
      if (q.chance(0.4)) COVER.shade(t.sub(0.1, 0.35), K, w, d, K.gores(...q.pick(PAIRS), t.a, 0.5), q);
      return;
    }
    cover(t, K, w, d, q, ['lean', 'ridge', 'shade'], 0.8);
    const T2 = t.sub(0, -0.48, 0, 0, 0, 0, 0.3),
      h = table(T2, K, w - 0.15, 0.9, 0.62, q, 'green');
    along(w - 0.2, 4, q, (u, i, e) =>
      crate(
        inCrate(T2, u, q.range(-0.04, 0.04), h, q.range(-0.07, 0.07), 0.3),
        K,
        e * 0.94,
        0.82,
        0.13,
        q.pick(FRUIT),
        q,
        0.17,
      ),
    );
    for (const u of [-w / 2 + 0.3, w / 2 - 0.3])
      if (q.chance(0.6)) basket(t.sub(u, -d / 2 - 0.3), K, 0.25, 0.32, q.pick(FRUIT), q);
  },
  butter(t, K, w, d, q) {
    // whoever has come in from a farm: eggs, butter under a cloth, cheeses, and hens in a crate
    cover(t, K, w, d, q, ['shade', 'shade', 'ridge', 'sail', null], 0.35);
    t = t.sub(0, -0.42);
    const h = table(t, K, w - 0.3, 0.75, 0.68, q, q.chance(0.7) ? 'white' : 0);
    along(w - 0.6, 4, q, (u, i) => {
      const f = t.sub(u, q.range(-0.14, 0.14), 0, h);
      if (q.chance(0.42)) {
        const R = q.range(0.12, 0.19);
        vessel(
          f,
          [
            [0.001, R],
            [0.16, R],
          ],
          K.pot(q.pick([0xb08c48, 0xc4a468, 0x9c7438]), 0x7c5c34),
          { up: 1, n: 7, heap: 0.01 },
        );
      } else
        vessel(
          f,
          [
            [0.001, 0.15],
            [0.17, 0.2],
          ],
          K.wicker(1),
          { up: 1, n: 6, fill: q.chance(0.5) ? K.heap('egg') : K.cloth('white', t.a), heap: 0.07 },
        );
    });
    if (q.chance(0.5)) hens(t.sub(q.pick([-1, 1]) * (w / 2 - 0.4), -0.72, q.range(-0.3, 0.3)), K, q);
    for (let i = q.int(1, 2); i > 0; i--)
      basket(t.sub(q.range(-w / 2 + 0.3, w / 2 - 0.3), 0.75), K, 0.27, 0.32, q.pick(['egg', 'egg', 'straw']), q);
  },
  meat(t, K, w, d, q) {
    const z = cover(t, K, w, d, q, ['ridge', 'lean'], 0.7),
      F = t.sub(0, -0.45),
      h = table(F, K, w - 0.2, 0.8, 0.76, q, 'white'),
      J = [0x7c2c28, 0x8c3a32, 0x9c5a4c];
    along(w - 0.4, 4, q, (u, i, e) =>
      mound(
        F.sub(u, q.range(-0.08, 0.08), q.range(-0.5, 0.5)),
        e * 0.82,
        0.4,
        h,
        q.range(0.1, 0.2),
        K.pot(q.pick(J), 0xc4988c),
        q,
        { n: 5 },
      ),
    );
    if (z) {
      const y = z(0.1);
      rail(t, [-w / 2 + 0.1, 0.1, y], [w / 2 - 0.1, 0.1, y], 0.06, K.iron());
      along(w - 0.3, 6, q, u => {
        if (t.T && q.chance(0.5)) return;
        const side = q.chance(0.45),
          l = side ? q.range(0.75, 1.05) : q.range(0.4, 0.55),
          e = side ? 0.2 : 0.085,
          M = side ? K.pot(q.pick(J), 0xc8a498) : q.chance(0.5) ? K.cloth('brown', t.a) : K.pot(0x8c4a40, 0xb88c80),
          y1 = 0.1 + q.range(-0.05, 0.05),
          D = [
            [-0.35, 0],
            [0.35, 0],
            [1, -0.62],
            [0.45, -1],
            [-0.5, -0.96],
            [-0.9, -0.55],
          ].map(([a, b]) => [u + a * e, y1 + a * 0.05, y - 0.04 + b * l]);
        t.round(() => {
          for (let i = 1; i < 5; i++) t.tri(D[0], D[i], D[i + 1], M, u);
        });
      });
    }
    vessel(
      t.sub(w / 2 - 0.4, d / 2 - 0.4),
      [
        [0, 0.27],
        [0.72, 0.25],
      ],
      K.wood('pale'),
      { n: 7 },
    );
  },
  fish(t, K, w, d, q) {
    // wet slate on boxes, tipped to the lane, straw and ice under the fish
    cover(t, K, w, d, q, ['lean', 'sail', 'ridge'], 0.5);
    const h = 0.6,
      f = t.sub(0, -0.5, 0, 0, 0, 0, 0.28);
    boards(f, w - 0.3, 0.9, h - 0.16, h, K.wood('dark', t.a), q, { all: true, top: K.pot(0x50585c, 0x7c8488) });
    for (const u of [-w / 2 + 0.4, w / 2 - 0.4])
      boards(t.sub(u, -0.46), 0.4, 0.7, 0, h - 0.16, K.wood('plank', t.a), q);
    mound(f, w - 0.5, 0.78, h, 0.06, K.heap('ice'), q, { square: 0.9 });
    along(w - 0.5, 4, q, (u, i, e) =>
      mound(
        f.sub(u, q.range(-0.05, 0.05), q.range(-0.25, 0.25), h + 0.02, 0, 0, 0.28),
        e * 0.88,
        0.7,
        0.001,
        q.range(0.09, 0.15),
        K.heap(q.chance(0.8) ? 'fish' : 'shell'),
        q,
        { n: 5 },
      ),
    );
    barrel(t.sub(-w / 2 + 0.38, d / 2 - 0.4), K, 0.27, 0.62, q.pick(['fish', 'ice']), q);
    if (q.chance(0.6)) basket(t.sub(w / 2 - 0.42, d / 2 - 0.4), K, 0.3, 0.3, 'shell', q);
  },
  bread(t, K, w, d, q) {
    cover(t, K, w, d, q, ['ridge', 'lean'], 0.6);
    t = t.sub(0, -0.42);
    const h = table(t, K, w - 0.2, 0.85, 0.74, q, q.pick(['white', 'cream', 'blue']));
    along(w - 0.3, 4, q, (u, i, e) =>
      q.chance(0.65)
        ? mound(
            t.sub(u, q.range(-0.06, 0.06), q.range(-0.2, 0.2)),
            e * 0.92,
            0.68,
            h,
            q.range(0.14, 0.28),
            K.heap('bread'),
            q,
            { n: 5, square: 0.6 },
          )
        : basket(t.sub(u, 0, 0, h + LIFT), K, 0.26, 0.16, 'bread', q),
    );
    basket(t.sub(w / 2 - 0.42, 0.85), K, 0.33, 0.5, 'bread', q);
    if (q.chance(0.5)) basket(t.sub(-w / 2 + 0.4, -0.78), K, 0.28, 0.34, 'bread', q);
  },
  cloth(t, K, w, d, q) {
    // bolts on end, folded lengths in stacks, and stuff hung up behind to catch the eye
    const z = cover(t, K, w, d, q, ['lean', 'ridge', 'sail'], 0.3),
      F = t.sub(0, -0.45),
      h = table(F, K, w - 0.2, 0.85, 0.72, q, q.pick(STUFF));
    along(w - 0.3, 5, q, (u, i, e) => {
      const f = F.sub(u, q.range(-0.08, 0.08), q.range(-0.14, 0.14));
      let y = h;
      for (let k = q.int(1, 2); k > 0; k--) {
        const l = q.range(0.09, 0.17);
        boards(f, e * 0.86, 0.6, y, y + l, K.cloth(q.pick(STUFF), t.a), q, { off: 0.035 });
        y += l;
      }
    });
    line(t, K, w - 0.1, z ? z(d / 2 - 0.28) : 0, d / 2 - 0.28, STUFF, q, 1.3, ['length'], 0.6);
  },
  clothes(t, K, w, d, q) {
    // old coats and gowns on a line, and the rest in a heap
    if (q.chance(0.35)) cover(t, K, w, d, q, ['sail', 'lean'], 0.1);
    const z = q.range(1.65, 1.85);
    for (const u of [-w / 2 + 0.12, w / 2 - 0.12])
      pole(t, [u + q.range(-0.08, 0.08), 0.2, FOOT], [u, 0.2, z + 0.1], 0.09, K.wood('pale'));
    line(t, K, w - 0.24, z, 0.2, WEAR, q, 1.05, ['shirt', 'shirt', 'trews', 'gown', 'length'], 0.46);
    if (q.chance(0.4)) line(t, K, w - 0.3, z - 0.12, d / 2 - 0.18, WEAR, q, 1.1, ['gown', 'trews', 'shirt'], 0.52);
    if (q.chance(0.6))
      mound(
        t.sub(-w * 0.08, -d / 2 + 0.5, q.range(-0.15, 0.15)),
        w * 0.78,
        0.85,
        0,
        q.range(0.28, 0.5),
        K.heap(q.pick(['coat', 'rag'])),
        q,
      );
    else {
      table(t.sub(0, -0.45), K, w - 0.6, 0.6, 0.58, q);
      mound(t.sub(0, -0.45), w - 0.9, 0.55, 0.58, 0.25, K.heap(q.pick(['coat', 'rag'])), q);
    }
    if (q.chance(0.4))
      boards(t.sub(w / 2 - 0.5, -d / 2 + 0.1, q.range(-0.4, 0.4)), 0.7, 0.45, 0, 0.42, K.wood('plank', t.a), q);
  },
  boots(t, K, w, d, q) {
    const z = q.chance(0.6) ? cover(t, K, w, d, q, ['sail', 'lean', 'ridge'], 0.3) : 0,
      F = t.sub(0, -0.45, 0, 0, 0, 0, 0.25),
      h = table(F, K, w - 0.25, 0.85, 0.56, q),
      B = [K.pot(0x2c2622, 0x4c423a), K.pot(0x5c4030, 0x7c5c44)];
    along(w - 0.4, t.T ? 3 : 5, q, u => {
      for (const v of [-0.24, 0.16])
        if (q.chance(0.88)) {
          const f = F.sub(u, v, q.range(-0.3, 0.3), h),
            m = q.pick(B);
          for (const e of t.T ? [0] : [-0.075, 0.075]) {
            f.quad([e - 0.05, -0.13, 0], [e + 0.05, -0.13, 0], [e + 0.05, 0.02, 0.1], [e - 0.05, 0.02, 0.1], m, 0.2);
            f.quad(
              [e - 0.05, 0.02, 0.1],
              [e + 0.05, 0.02, 0.1],
              [e + 0.05, 0.05, 0.27],
              [e - 0.05, 0.05, 0.27],
              m,
              0.3,
            );
          }
        }
    });
    if (z)
      along(w - 0.5, 5, q, u => {
        if (!t.T) hung(t, K, u, 0.4, z(0.4), 0.16, 0.34, q.pick(['black', 'brown']), q, 'trews');
      });
    crate(t.sub(-w / 2 + 0.45, d / 2 - 0.4, q.range(-0.3, 0.3)), K, 0.75, 0.5, 0.45, q.chance(0.5) ? 'straw' : null, q);
  },
  pots(t, K, w, d, q) {
    // tin, iron and copper, and brushes and brooms
    const z = q.chance(0.6) ? cover(t, K, w, d, q, ['sail', 'lean'], 0.25) : 0,
      F = t.sub(0, -0.38),
      h = table(F, K, w - 0.3, 0.75, 0.58, q),
      P = [K.pot(0x9ca0a0, 0xd4d8d4), K.pot(0x3c3c40, 0x606468), K.pot(0xa0603c, 0xd49468)],
      pan = (f, R, H, m) =>
        vessel(
          f,
          [
            [0.001, R * 0.86],
            [H, R],
          ],
          m,
          { up: 1, n: 6, fill: K.flat(0x2a2624), heap: -0.04 },
        );
    along(w - 0.5, 5, q, u =>
      pan(F.sub(u, q.range(-0.16, 0.18), 0, h), q.range(0.11, 0.19), q.range(0.12, 0.3), q.pick(P)),
    );
    along(w - 0.5, 3, q, u => {
      const f = t.sub(u, -d / 2 - 0.06);
      let y = 0;
      for (let k = q.int(1, 2); k > 0; k--) {
        pan(f.sub(q.range(-0.04, 0.04), 0, 0, y), 0.2, 0.22, q.pick(P));
        y += 0.19;
      }
    });
    if (z)
      along(w - 0.5, 6, q, u => {
        if (t.T) return;
        const R = q.range(0.1, 0.16),
          y = z(-0.1) - q.range(0.08, 0.22),
          m = q.pick(P);
        t.round(() => {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU,
              b = ((i + 1) / 6) * TAU;
            t.tri(
              [u, -0.16, y],
              [u + Math.cos(a) * R, -0.1, y + Math.sin(a) * R],
              [u + Math.cos(b) * R, -0.1, y + Math.sin(b) * R],
              m,
              u,
            );
          }
        });
      });
    if (q.chance(0.6)) {
      const f = t.sub(w / 2 - 0.4, d / 2 - 0.35, 0, 0, q.range(-0.1, 0.1), 0.1);
      for (let i = 0; i < 4; i++) pole(f, [i * 0.1 - 0.15, 0, FOOT], [i * 0.13 - 0.2, 0, 1.15], 0.04, K.wood('pale'));
      mound(f, 0.55, 0.3, 1.1, 0.3, K.heap('brush'), q, { n: 5 });
    }
  },
  crockery(t, K, w, d, q) {
    // set out on straw: stacks of plates, jugs, basins, a hamper half unpacked
    mound(t.sub(0, -0.25), w - 0.05, d - 0.55, 0, 0.04, K.heap('straw'), q, { square: 0.8, n: 8 });
    const P = [
        K.pot(0xd4d0c4, 0xf0ece0),
        K.pot(0xc8c8c0, 0x4c6c94),
        K.pot(0x8c5038, 0xb07850),
        K.pot(0xc4b088, 0x7c5c3c),
      ],
      n = Math.round(w / 0.52);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < n; i++) {
        if ((t.T && (i + j) % 2) || !q.chance(0.88)) continue;
        const f = t.sub(
            -w / 2 + 0.32 + (i * (w - 0.64)) / (n - 1) + q.range(-0.07, 0.07),
            -d / 2 + 0.3 + j * 0.46 + q.range(-0.06, 0.06),
            0,
            -0.02,
          ),
          m = q.pick(P),
          R = q.range(0.1, 0.17),
          k = q();
        vessel(
          f,
          k < 0.5
            ? [
                [0.001, R * 0.7],
                [q.range(0.08, 0.2), R * 1.05],
              ]
            : k < 0.75
              ? [
                  [0.001, R * 0.95],
                  [q.range(0.24, 0.32), R * 0.5],
                ]
              : [
                  [0.001, R * 0.55],
                  [0.1, R * 1.25],
                ],
          m,
          { up: 1, n: 5, turn: q(), heap: -0.03 },
        );
      }
    for (const u of [-w / 2 + 0.5, w / 2 - 0.5])
      if (q.chance(0.85)) crate(t.sub(u, d / 2 - 0.3, q.range(-0.2, 0.2)), K, 0.85, 0.5, 0.5, 'straw', q, 0.14);
  },
  baskets(t, K, w, d, q) {
    for (let i = 0; i < 6; i++) {
      const f = t.sub(
          -w / 2 + 0.36 + ((i % 3) * (w - 0.72)) / 2 + q.range(-0.06, 0.06),
          i < 3 ? -d / 2 + 0.38 : 0.22,
          q() * 6,
        ),
        n = q.int(1, 3),
        R = q.range(0.24, 0.37),
        k = q.int(0, 2);
      for (let j = 0; j < n; j++) {
        const e = f.sub(q.range(-0.03, 0.03) * j, q.range(-0.03, 0.03) * j, j, j * 0.2);
        vessel(
          e,
          [
            [j ? 0.001 : 0, R * 0.76],
            [0.29, R * 1.02],
          ],
          K.wicker(k),
          { up: j, n: 7, oval: q.range(0.8, 1), fill: j === n - 1 ? K.wood('dark') : 0, heap: -0.18 },
        );
      }
    }
    const f = t.sub(-w / 2 + 0.7, d / 2 - 0.32, 0, 0, 0, 0.12);
    for (let i = 0; i < 5; i++) pole(f, [i * 0.15 - 0.35, 0, FOOT], [i * 0.17 - 0.42, 0, 1.2], 0.04, K.wood('pale'));
    mound(f, 1, 0.34, 1.12, 0.34, K.heap('brush'), q, { n: 6 });
    if (q.chance(0.5)) {
      const g = t.sub(w / 2 - 0.4, d / 2 - 0.4);
      vessel(
        g,
        [
          [0, 0.3],
          [0.5, 0.36],
          [0.62, 0.3],
        ],
        K.wicker(0),
        { n: 7, fill: K.wicker(1), heap: 0.06 },
      );
    }
  },
  plants(t, K, w, d, q) {
    if (q.chance(0.4)) cover(t, K, w, d, q, ['shade', 'lean', 'sail'], 0.7);
    const G = [0x3c5a2c, 0x4c6c34, 0x5c7c40],
      C = [0xa83c4c, 0xc07c8c, 0xc09a3c, 0xd0c8b8, 0x6c5c94, 0xb85434];
    for (let j = 0; j < 3; j++) {
      boards(
        t.sub(0, -d / 2 + 0.34 + j * 0.5, q.range(-0.02, 0.02)),
        w - 0.2,
        0.46,
        0,
        0.12 + j * 0.2,
        K.wood(j % 2 ? 'plank' : 'pale', t.a),
        q,
      );
      along(w - 0.3, 5, q, u => {
        if (t.T && q.chance(0.5)) return;
        const x = u,
          y = -d / 2 + 0.34 + j * 0.5,
          z = 0.12 + j * 0.2,
          h = q.range(0.2, 0.36),
          g = K.leaf(q.pick(G)),
          f = K.leaf(q.pick(C));
        for (let i = 0; i < 9; i++) {
          const a = q() * TAU,
            r = q.range(0.03, 0.15),
            v = z + h * q.range(0.35, 1),
            e = q.range(0.05, 0.1),
            b = q() * TAU,
            p = [x + Math.cos(a) * r, y + Math.sin(a) * r, v];
          t.tri(
            [p[0] + Math.cos(b) * e, p[1] + Math.sin(b) * e, p[2] - 0.03],
            [p[0] - Math.cos(b) * e, p[1] - Math.sin(b) * e, p[2]],
            [p[0] - Math.sin(b) * e, p[1] + Math.cos(b) * e, p[2] + e],
            i % 3 ? g : f,
            q.range(0.45, 0.95),
          );
        }
      });
    }
  },
};
// What falls off a stall in a morning: leaves, straw, a sheet of newspaper
export function litter(t, K, trade, w, d, q) {
  if (t.T) return;
  const n =
      { veg: 5, fruit: 3, plants: 4, crockery: 5, baskets: 4, butter: 3, beasts: 5, carts: 5, fish: 3 }[trade] ?? 1,
    G = ['veg', 'plants', 'fruit', 'carts'].includes(trade);
  for (let i = 0; i < n; i++) {
    const f = t.sub(q.range(-w / 2, w / 2), -d / 2 - q.range(0.05, 0.9), q() * TAU, 0.03),
      e = q.range(0.07, 0.16);
    if (G && q.chance(0.7))
      f.tri(
        [-e, 0, 0.02],
        [e * 0.7, -e * 0.7, 0.03],
        [e * 0.5, e * 0.8, 0.06],
        K.leaf(q.pick([0x55703a, 0x6c8244, 0x7c7c40])),
        q.range(0.4, 0.9),
      );
    else if (q.chance(0.75)) f.tri([-e * 1.6, -0.02, 0.02], [e * 1.6, 0, 0.04], [e, 0.06, 0.03], K.heap('straw'), q());
    else
      f.quad(
        [-0.17, -0.12, 0.02],
        [0.15, -0.13, 0.03],
        [0.18, 0.12, 0.07],
        [-0.14, 0.13, 0.02],
        K.cloth('white', f.a),
        q(),
      );
  }
}
// Two or three hens behind the slats of a crate
function hens(t, K, q) {
  const w = 0.8,
    d = 0.5,
    h = 0.45,
    M = K.wood('pale', t.a);
  boards(t, w, d, 0, 0.1, M, q, { top: K.heap('straw') });
  if (t.T) return boards(t, w, d, 0.1, h, K.heap('hen'), q);
  for (let i = 0; i < 2; i++)
    mound(t.sub(i * 0.32 - 0.17, q.range(-0.05, 0.05), q()), 0.3, 0.26, 0.08, 0.24, K.heap('hen'), q, {
      n: 5,
      square: 0,
    });
  for (const v of [-d / 2, d / 2])
    for (let i = 0; i < 5; i++)
      t.quad(
        [mix(-w / 2, w / 2, i / 4) - 0.025, v, 0.08],
        [mix(-w / 2, w / 2, i / 4) + 0.025, v, 0.08],
        [mix(-w / 2, w / 2, i / 4) + 0.025, v, h],
        [mix(-w / 2, w / 2, i / 4) - 0.025, v, h],
        M,
        i * 0.1,
      );
  for (const v of [-0.18, 0, 0.18])
    t.quad(
      [-w / 2, v - 0.035, h],
      [w / 2, v - 0.035, h],
      [w / 2, v + 0.035, h + 0.01],
      [-w / 2, v + 0.035, h + 0.01],
      M,
      v,
    );
}

// A cart backed up to the lane and sold from its tail, shafts on the ground, sometimes with a tilt over hoops or a
// cloth thrown over the load
export function tail(t, K, w, d, q) {
  const paint = q.pick(['paint', 'bluepaint', 'redpaint', 'plank']),
    M = K.wood(paint, t.a + Math.PI / 2),
    a = -d / 2 + 0.5,
    b = a + 2.4,
    h = 0.95,
    mid = t.sub(0, (a + b) / 2, 0, 0, 0, 0.03),
    load = q.pick(['potato', 'turnip', 'cabbage', 'straw', 'apple', 'cabbage']);
  boards(mid, 1.36, 2.4, h - 0.14, h, M, q, { all: true });
  for (const u of [-0.7, 0.7])
    t.quad([u, a + 0.1, h], [u, b, h], [u * 1.09, b, h + 0.46], [u * 1.09, a + 0.1, h + 0.4], M, 0.3);
  t.quad([-0.7, b, h], [0.7, b, h], [0.74, b + 0.06, h + 0.5], [-0.74, b + 0.06, h + 0.5], M, 0.5);
  t.quad([-0.66, a, h - 0.05], [0.66, a, h - 0.05], [0.64, a - 0.34, h - 0.5], [-0.64, a - 0.32, h - 0.52], M, 0.8);
  for (const u of [-0.86, 0.86]) wheel(t.sub(u, a + 1.25), K, 0.67, 1, K.wood(paint));
  for (const u of [-0.42, 0.42])
    pole(t, [u, b, h - 0.1], [u * 1.1, Math.min(d / 2 - 0.1, b + 1.7), 0.06], 0.09, K.wood('plank'));
  mound(t.sub(0, (a + b) / 2 + 0.1), 1.3, 1.95, h, q.range(0.35, 0.7), K.heap(load), q, { square: 0.8 });
  const k = q();
  if (k < 0.4) {
    const C = K.canvas(q.pick(['sail', 'grey', 'tan']), null, t.a + Math.PI / 2, 0.8).slice(0, 1),
      top = q.range(1.05, 1.3);
    sheet(
      t,
      (u, v) => {
        const c = Math.PI * u,
          sag = 0.07 * bow((v * 3) % 1);
        return [Math.cos(c) * -0.78, mix(a + 0.55, b + 0.1, v), 1.35 + Math.sin(c) * (top - sag)];
      },
      t.T ? 3 : 5,
      t.T ? 1 : 3,
      C,
    );
  } else if (k < 0.6)
    sheet(
      t,
      (u, v) => [
        mix(-0.95, 0.95, u),
        mix(a + 0.9, b + 0.2, v),
        h + 0.75 - 0.62 * Math.abs(u * 2 - 1) ** 2.2 - 0.1 * bow((v * 2) % 1) + q.range(-0.02, 0.02),
      ],
      t.T ? 2 : 4,
      t.T ? 1 : 3,
      K.canvas(q.pick(['tar', 'brown', 'grey']), null, t.a, 0.9).slice(0, 1),
    );
  for (const u of [-w / 2 + 0.32, w / 2 - 0.32])
    q.chance(0.6) ? sack(t.sub(u, a - 0.05), K, load, q) : basket(t.sub(u, a - 0.05), K, 0.28, 0.34, load, q);
}
// Pens of split hurdles for a few sheep, pigs or calves, on straw
const hurdle = (t, K, a, b, q) => {
  const M = K.wood('pale'),
    f = (k, z) => [mix(a[0], b[0], k), mix(a[1], b[1], k), z],
    h = 1;
  if (t.T > 0.3) return t.quad(f(0, 0.2), f(1, 0.2), f(1, 0.8), f(0, 0.8), M);
  for (const z of t.T ? [0.45, 0.85] : [0.24, 0.48, 0.72, 0.95]) {
    const e = q.range(-0.05, 0.05),
      w = q.range(0.03, 0.05);
    t.quad(f(0, z - w - e), f(1, z - w + e), f(1, z + w + e), f(0, z + w - e), M, z);
  }
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.3));
  for (let i = 0; i <= n; i++) {
    const p = f(i / n, 0);
    pole(
      t,
      [p[0], p[1], FOOT],
      [p[0] + q.range(-0.05, 0.05), p[1] + q.range(-0.05, 0.05), h + q.range(0.02, 0.16)],
      0.09,
      K.wood('plank'),
    );
  }
};
export function pens(t, K, w, d, q, on) {
  const e = w / 2 - 0.1,
    f = d / 2 - 0.12;
  if (!on) {
    for (const u of [-e, 0, e])
      for (const v of [-f, f]) pole(t, [u, v, FOOT], [u + q.range(-0.06, 0.06), v, 1], 0.1, K.wood('plank'));
    for (let k = 0; k < 4; k++) {
      const g = t.sub(-0.2, f - 0.3 - k * 0.1, 0, 0, 0, 0.15);
      hurdle(g, K, [-e + 0.3, 0], [e - 0.2, 0], q);
    }
    return;
  }
  for (const [a, b] of [
    [
      [-e, -f],
      [e, -f],
    ],
    [
      [e, -f],
      [e, f],
    ],
    [
      [e, f],
      [-e, f],
    ],
    [
      [-e, f],
      [-e, -f],
    ],
    [
      [0, -f],
      [0, f],
    ],
  ])
    hurdle(t, K, a, b, q);
  for (const s of [-1, 1]) {
    mound(t.sub((s * e) / 2, 0), e * 0.85, f * 1.7, 0, 0.03, K.heap('straw'), q, { square: 0.8 });
    boards(t.sub((s * e) / 2, f - 0.35, q.range(-0.08, 0.08)), 1.2, 0.34, 0, 0.36, K.wood('plank', t.a), q, {
      top: K.heap(q.pick(['straw', 'turnip'])),
    });
  }
}
// A lock-up: boarded, under slates, with a flap that lifts over the counter when somebody is there
export function shed(t, K, c, w, d, q, on) {
  const e = w / 2 - 0.06,
    f = d / 2 - 0.06,
    h = q.range(2, 2.15),
    M = K.wood(q.pick(['paint', 'plank', 'dark', 'redpaint', 'bluepaint']), t.a + Math.PI / 2),
    g = t.sub(0, 0, 0, 0, q.range(-0.02, 0.02), 0);
  boards(g, w - 0.12, d - 0.12, 0, h, M, q, { all: true, top: 0 });
  const z = h + q.range(0.45, 0.6),
    sag = 0.05;
  for (const j of [-1, 1]) {
    g.quad(
      [-e - 0.14, j * (f + 0.16), h - 0.07],
      [0, j * (f + 0.16), h - 0.09],
      [0, 0, z - sag],
      [-e - 0.14, 0, z],
      c.m.shingle,
      0.3,
    );
    g.quad(
      [0, j * (f + 0.16), h - 0.09],
      [e + 0.14, j * (f + 0.16), h - 0.07],
      [e + 0.14, 0, z],
      [0, 0, z - sag],
      c.m.shingle,
      0.3,
    );
  }
  for (const i of [-1, 1]) g.tri([i * e, -f, h], [i * e, f, h], [i * e, 0, z - 0.03], M, 0.5);
  rail(g, [-e - 0.15, 0, z + 0.02], [e + 0.15, 0, z + 0.02], 0.12, c.m.ridge);
  const y = -f - 0.03;
  if (!on) {
    g.quad(
      [-e + 0.25, y, 0.85],
      [e - 0.25, y, 0.85],
      [e - 0.25, y, 1.85],
      [-e + 0.25, y, 1.85],
      K.wood('dark', t.a + Math.PI / 2),
      0.2,
    );
    rail(g, [-e + 0.2, y - 0.03, 1.35], [e - 0.2, y - 0.03, 1.35], 0.06, K.iron());
    return;
  }
  g.quad(
    [-e + 0.25, y, 0.85],
    [e - 0.25, y, 0.85],
    [e - 0.25, y, 1.85],
    [-e + 0.25, y, 1.85],
    K.wood('dark', t.a),
    0.2,
  );
  g.quad(
    [-e + 0.25, y, 1.87],
    [e - 0.25, y, 1.87],
    [e - 0.25, y - 0.75, 2.02],
    [-e + 0.25, y - 0.72, 2.06],
    K.wood('pale', t.a),
    0.3,
  );
  for (const i of [-1, 1]) pole(g, [i * (e - 0.3), y, 1.3], [i * (e - 0.3), y - 0.7, 2.02], 0.05, K.wood('plank'));
  boards(t.sub(0, y - 0.18), w - 0.5, 0.38, 0.78, 0.86, K.wood('pale', t.a), q);
  const sells = q.pick(['bread', 'nut', 'cloth', 'pots', 'egg']);
  along(w - 0.7, 4, q, (u, i, k) => {
    const p = t.sub(u, y - 0.18, q.range(-0.1, 0.1));
    if (sells === 'cloth') boards(p, k * 0.8, 0.26, 0.86, 0.86 + q.range(0.08, 0.22), K.cloth(q.pick(STUFF), t.a), q);
    else if (sells === 'pots')
      vessel(
        p.sub(0, 0, 0, 0.86),
        [
          [0.001, 0.08],
          [0.2, 0.11],
        ],
        K.pot(q.pick([0x9ca0a0, 0xa0603c, 0xc8c8c0]), 0xd4d8d4),
        { up: 1, n: 6 },
      );
    else mound(p, k * 0.85, 0.3, 0.86, q.range(0.09, 0.18), K.heap(sells), q, { n: 5, square: 0.5 });
  });
}
// Nobody here today: a peg with the pitch's number, and at some the trestles and poles left stacked under a sheet
export function bare(t, K, w, d, q) {
  const l = q.range(-0.12, 0.12);
  pole(t, [-w / 2 + 0.1, -d / 2 + 0.1, FOOT], [-w / 2 + 0.1 + l, -d / 2 + 0.1, 0.62], 0.09, K.wood('pale'));
  if (!(t.T > 0.13))
    t.quad(
      [-w / 2 - 0.04 + l, -d / 2 + 0.04, 0.42],
      [-w / 2 + 0.24 + l, -d / 2 + 0.05, 0.43],
      [-w / 2 + 0.23 + l, -d / 2 + 0.04, 0.65],
      [-w / 2 - 0.04 + l, -d / 2 + 0.04, 0.63],
      K.cloth('white'),
      0.1,
    );
  const k = q(),
    f = t.sub(0, d / 2 - 0.55, q.range(-0.12, 0.12));
  if (k < 0.2) planks(f, K, w - 0.7, q);
  else if (k < 0.3)
    for (let i = 0; i < 4; i++)
      rail(
        f,
        [-w / 2 + 0.3, i * 0.1 - 0.2, 0.06 + (i % 2) * 0.08],
        [w / 2 - 0.3 + q.range(-0.3, 0.2), i * 0.1 - 0.2 + q.range(-0.1, 0.1), 0.06 + (i % 2) * 0.08],
        0.09,
        K.wood('pale'),
      );
  else if (k < 0.36) mound(f, 1.3, 0.6, 0, 0.45, K.canvas('tar', null, t.a, 0.9)[0], q, { square: 0.7 });
}
const planks = (t, K, w, q) => {
  for (let i = 0, n = q.int(2, 4); i < n; i++)
    boards(
      t.sub(q.range(-0.08, 0.08), q.range(-0.05, 0.05), q.range(-0.07, 0.07)),
      w * q.range(0.85, 1),
      0.55,
      0.1 + i * 0.09,
      0.17 + i * 0.09,
      K.wood(i % 2 ? 'pale' : 'plank', t.a),
      q,
    );
};
// Open corners: what a market leaves lying about
export function tackle(t, K, R, q) {
  const kind = q.pick(['crates', 'crates', 'barrow', 'planks', 'barrels', 'baskets', 'heap', 'sacks']);
  if (kind === 'crates') {
    for (let i = 0; i < 3 + R; i++) {
      const f = t.sub(q.range(-R * 0.5, R * 0.5), q.range(-R * 0.5, R * 0.5), q() * 3);
      crate(f, K, q.range(0.6, 0.8), 0.48, q.range(0.32, 0.48), q.chance(0.35) ? 'straw' : null, q);
      if (q.chance(0.35)) crate(inCrate(f, 0, 0, 0.46, 0.3), K, 0.62, 0.44, 0.32, null, q);
    }
  } else if (kind === 'barrow')
    barrow(
      t,
      K,
      2.3,
      q,
      h => q.chance(0.5) && mound(t, 1.7, 0.9, h, 0.25, K.heap(q.pick(['straw', 'cabbage', 'coat'])), q),
    );
  else if (kind === 'planks') planks(t, K, 2, q);
  else if (kind === 'barrels')
    for (let i = 0; i < 3 + R; i++) {
      const a = i * 2.1,
        r = i ? 0.56 : 0;
      barrel(t.sub(Math.cos(a) * r, Math.sin(a) * r), K, 0.28, q.range(0.74, 0.86), q.chance(0.3) ? 'apple' : null, q);
    }
  else if (kind === 'baskets')
    for (let i = 0; i < 4; i++)
      basket(
        t.sub(q.range(-R * 0.5, R * 0.5), q.range(-R * 0.5, R * 0.5)),
        K,
        q.range(0.24, 0.32),
        q.range(0.25, 0.45),
        q.pick(['straw', 'greens', 'potato']),
        q,
      );
  else if (kind === 'sacks')
    for (let i = 0; i < 4; i++) sack(t.sub(q.range(-0.5, 0.5), q.range(-0.4, 0.4)), K, q.pick(ROOTS), q);
  else {
    mound(t, R * 1.1, R * 0.95, 0, 0.3 + R * 0.12, K.heap('straw'), q, { n: 8 });
    mound(t.sub(R * 0.3, -R * 0.35), R * 0.6, R * 0.5, 0, 0.22, K.heap('greens'), q);
  }
}
// A bench under the hall's roof, where the butter women sit: always there, whoever comes
export function hallBench(t, K, w, q) {
  boards(t, w, 0.8, 0.62, 0.7, K.wood('pale', t.a), q, { all: true });
  for (const u of [-w / 2 + 0.2, w / 2 - 0.2]) boards(t.sub(u, 0), 0.12, 0.7, 0, 0.62, K.wood('plank', t.a), q);
  if (t.T) return;
  for (const u of [-0.8, 0.75])
    if (q.chance(0.7))
      q.chance(0.5)
        ? basket(t.sub(u, 0, 0, 0.7 + LIFT), K, 0.25, 0.24, q.pick(['egg', 'straw', 'greens']), q)
        : crate(t.sub(u, -0.7, q.range(-0.4, 0.4)), K, 0.7, 0.46, 0.36, q.pick(['straw', 'cabbage', null]), q);
}
