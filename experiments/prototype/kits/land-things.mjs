// What stands in streets, yards and fields in 1904: carts and horses instead of parked cars, beasts, gas lamps, pumps,
// gates, signs.
// thing(name, variant, { lod, month }) -> Scene, standing at 0, 0 on z = 0 and facing +x, to be placed many times.
// standing(streets, o) says what stands where along streets.
// Browser-safe. Carts, drays and railway wagons come from works-parts.mjs.
import { Scene, rng } from '../../buildings/core.mjs';
import { srgb } from '../../buildings/shade.mjs';
import { wheel, strut, heap2, barrel, crates, cart as tumbril, wagon as truck } from './works-parts.mjs';
import { along, lengthOf, dull } from './land-lines.mjs';
const T = Math.PI * 2;
// The palette works-parts.mjs expects, without the rest of a works.
function kit(s, r, o) {
  const M = (type, hex, x = {}) => s.material({ type, c: type === 'lit' ? srgb(hex) : dull(hex), age: 0.35, ...x }),
    paint = r.pick([0x34506a, 0x7a3428, 0x3c5a40, 0x6c5430, 0x54483c]);
  return {
    s,
    r,
    q: r.fork(),
    light: !!o.lod,
    month: o.month ?? 5,
    W: 9,
    D: 9,
    m: {
      M,
      iron: M('plain', 0x3a3c3e),
      plank: M('wood', 0x6c5a46),
      pale: M('wood', 0x9c8664),
      tarred: M('wood', 0x3a332c),
      dark: M('plain', 0x1c1a1a),
      coal: M('dirt', 0x1e1d1e),
      stone: M('stone', 0x9c9284),
      rust: M('plain', 0x6c4634),
      white: M('plain', 0xd0c8b4),
      paint: M('wood', paint),
      cartM: M('wood', paint),
      hay: M('grass', 0xa89458),
      leather: M('plain', 0x3c2a20),
    },
  };
}

// ---- Beasts. A body is a tube swept along [forward, up, half-width, half-height].
function tube(s, P, n, mat, x = 0, y = 0) {
  const R = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(P.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      u = (b[0] - a[0]) / l,
      v = (b[1] - a[1]) / l;
    return Array.from({ length: n }, (_, k) => {
      const t = ((k + 0.5) / n) * T,
        w = Math.cos(t) * p[2],
        h = Math.sin(t) * p[3];
      return [x + p[0] - v * h, y + w, p[1] + u * h];
    });
  });
  for (let i = 1; i < R.length; i++)
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      s.quad2(R[i - 1][k], R[i][k], R[i][j], R[i - 1][j], mat, 0.4);
    }
  for (const q of [R[0], R.at(-1)]) for (let k = 2; k < n; k++) s.tri(q[0], q[k - 1], q[k], mat, 0.4);
}
function leg(s, x, y, top, w, mat, sock, step = 0, light) {
  const f = (z0, x0, w0, z1, x1, w1, m) => {
    const A = (X, z, w) =>
        light
          ? [
              [X - w, y, z],
              [X + w, y, z],
            ]
          : [
              [X - w, y - w * 0.8, z],
              [X + w, y - w * 0.8, z],
              [X + w, y + w * 0.8, z],
              [X - w, y + w * 0.8, z],
            ],
      a = A(x + x0, z0, w0),
      b = A(x + x1, z1, w1);
    for (let i = 0; i < (light ? 1 : 4); i++) {
      const j = (i + 1) % a.length;
      s.quad2(a[i], a[j], b[j], b[i], m, 0.3);
    }
  };
  f(top * 0.48, step * 0.5, w * 0.62, top, 0, w, mat);
  f(0, step, w * 0.8, top * 0.48, step * 0.5, w * 0.55, sock);
}
export function horse(c, x = 0, y = 0, o = {}) {
  const { s, r, light } = c,
    g = r.fork(),
    k = o.k ?? 1,
    hex = o.hex ?? g.pick([0x5a3a26, 0x6a4028, 0x4a3022, 0x2a2422, 0x7a5a40, 0x8a857c]),
    M = c.m.M('plain', hex, { age: 0.1 }),
    D = c.m.M('plain', hex === 0x8a857c ? 0x9c988e : 0x1e1a18, { age: 0.1 }),
    sock = g.chance(0.5) ? c.m.M('plain', 0xa89c8a, { age: 0.1 }) : D,
    n = light ? 4 : 7,
    Z = v => v * k,
    low = o.graze;
  const spine = [
    [-0.98, 1.24, 0.1, 0.16],
    [-0.86, 1.27, 0.28, 0.33],
    [-0.35, 1.17, 0.33, 0.36],
    [0.3, 1.16, 0.31, 0.37],
    [0.68, 1.24, 0.23, 0.35],
    ...(low
      ? [
          [0.98, 1.06, 0.13, 0.23],
          [1.26, 0.68, 0.1, 0.16],
          [1.38, 0.5, 0.1, 0.14],
          [1.5, 0.22, 0.06, 0.09],
        ]
      : [
          [0.98, 1.58, 0.13, 0.24],
          [1.2, 1.88, 0.1, 0.16],
          [1.32, 1.96, 0.1, 0.14],
          [1.62, 1.7, 0.08, 0.11],
          [1.78, 1.55, 0.06, 0.07],
        ]),
  ].map(p => p.map(Z));
  tube(s, light ? spine.filter((_, i) => i !== 2 && i !== 7) : spine, n, M, x, y);
  for (const [u, e, st] of [
    [-0.78, -0.19, -0.06],
    [-0.74, 0.19, 0.08],
    [0.52, -0.17, 0.03],
    [0.56, 0.17, -0.03],
  ])
    leg(s, x + Z(u), y + Z(e), Z(1.02), Z(0.12), M, sock, st, light);
  s.quad2(
    [x - Z(0.95), y - 0.05, Z(1.36)],
    [x - Z(0.95), y + 0.05, Z(1.36)],
    [x - Z(1.16), y + 0.07, Z(0.62)],
    [x - Z(1.16), y - 0.07, Z(0.62)],
    D,
  );
  if (light) return;
  const mane = low
    ? [
        [0.72, 1.58],
        [1.06, 1.24],
        [1.36, 0.72],
      ]
    : [
        [0.72, 1.6],
        [0.92, 1.84],
        [1.18, 2.06],
      ];
  for (let i = 1; i < 3; i++) {
    const [a, b] = [mane[i - 1], mane[i]].map(p => p.map(Z));
    s.quad2(
      [x + a[0], y - 0.02, a[1]],
      [x + b[0], y - 0.02, b[1]],
      [x + b[0] - 0.02, y + 0.13 * k, b[1] - Z(0.2)],
      [x + a[0] - 0.02, y + 0.16 * k, a[1] - Z(0.22)],
      D,
    );
  }
  if (!low)
    for (const e of [-0.07, 0.07])
      s.tri(
        [x + Z(1.2), y + Z(e) - 0.04, Z(2.04)],
        [x + Z(1.28), y + Z(e) + 0.04, Z(2.04)],
        [x + Z(1.25), y + Z(e), Z(2.2)],
        M,
      );
  if (o.harness) {
    tube(
      s,
      [
        [0.78, 1.36, 0.27, 0.43],
        [0.9, 1.42, 0.25, 0.41],
      ].map(p => p.map(Z)),
      8,
      c.m.leather,
      x,
      y,
    );
    s.box(x - 0.12, y - Z(0.34), Z(1.2), x + 0.16, y + Z(0.34), Z(1.57), c.m.leather);
    for (const e of [-1, 1])
      strut(s, [x + Z(0.8), y + e * Z(0.31), Z(1.15)], [x - Z(1.4), y + e * Z(0.38), Z(0.95)], 0.05, 0.05, c.m.leather);
  }
}
function cow(c) {
  const { s, r, light } = c,
    hex = r.pick([0x6a3626, 0x7a4430, 0x2a2624, 0x8a6a4a]),
    M = c.m.M('plain', hex, { age: 0.1 }),
    W = c.m.M('plain', 0xb4aa9a, { age: 0.1 }),
    low = r.chance(0.6);
  tube(
    s,
    [
      [-1.05, 1.18, 0.12, 0.16],
      [-0.95, 1.14, 0.3, 0.34],
      [-0.2, 1.02, 0.37, 0.4],
      [0.5, 1.04, 0.33, 0.38],
      [0.8, 1.12, 0.2, 0.28],
      ...(low
        ? [
            [1.1, 0.78, 0.13, 0.19],
            [1.32, 0.42, 0.12, 0.16],
            [1.45, 0.2, 0.08, 0.09],
          ]
        : [
            [1.08, 1.3, 0.14, 0.2],
            [1.24, 1.36, 0.13, 0.16],
            [1.55, 1.14, 0.08, 0.1],
          ]),
    ],
    light ? 4 : 7,
    M,
  );
  for (const [u, e] of [
    [-0.82, -0.2],
    [-0.76, 0.2],
    [0.55, -0.18],
    [0.6, 0.18],
  ])
    leg(s, u, e, 0.84, 0.1, M, r.chance(0.5) ? W : M, 0, light);
  if (!light) {
    s.box(-0.3, -0.33, 0.56, 0.3, 0.33, 0.7, W);
    const z = low ? 0.52 : 1.5,
      x = low ? 1.24 : 1.22;
    for (const e of [-1, 1]) strut(s, [x, e * 0.1, z], [x + 0.1, e * 0.3, z + 0.12], 0.05, 0.05, W);
  }
  s.quad2([-1.08, -0.03, 1.28], [-1.08, 0.04, 1.28], [-1.14, 0.04, 0.5], [-1.14, -0.03, 0.5], M);
}
function sheep(c) {
  const { s, r, light } = c,
    M = c.m.M('plain', r.pick([0xb0a690, 0xa89e88, 0xbab09a]), { age: 0.3 }),
    D = c.m.M('plain', r.pick([0x2e2824, 0x8c8272]), { age: 0.1 }),
    low = r.chance(0.7);
  tube(
    s,
    [
      [-0.55, 0.58, 0.12, 0.14],
      [-0.4, 0.6, 0.25, 0.27],
      [0.2, 0.58, 0.26, 0.28],
      [0.46, 0.62, 0.15, 0.19],
    ],
    light ? 4 : 6,
    M,
  );
  tube(
    s,
    low
      ? [
          [0.42, 0.62, 0.09, 0.12],
          [0.64, 0.34, 0.09, 0.1],
          [0.72, 0.14, 0.05, 0.05],
        ]
      : [
          [0.42, 0.68, 0.09, 0.12],
          [0.62, 0.84, 0.09, 0.1],
          [0.8, 0.74, 0.05, 0.06],
        ],
    4,
    D,
  );
  for (const [u, e] of [
    [-0.34, -0.14],
    [-0.3, 0.14],
    [0.28, -0.12],
    [0.32, 0.12],
  ])
    leg(s, u, e, 0.4, 0.05, D, D, 0, true);
}

// ---- Wheels
const rim = (c, x, y, R, hex) =>
  wheel(
    c.s,
    x,
    y,
    R,
    R,
    'y',
    c.m.cartM,
    c.light ? { n: 6, spokes: 0, w: 0.14, t: 0.2, hub: 0 } : { n: 12, spokes: 6, sw: 0.07, w: 0.09, t: 0.1, hub: 0.2 },
  );
const shafts = (c, x, len, z = 1.02) => {
  for (const e of [-0.4, 0.4]) strut(c.s, [x, e, z], [x + len, e, z + 0.08], 0.08, 0.08, c.m.plank);
};
// The body of a tip cart, level behind its horse. Loose carts, shafts down, are cart() in works-parts.mjs.
function tip(c, load, x = -1.7) {
  const { s, m } = c;
  s.box(x - 1.3, -0.72, 0.85, x + 1.2, 0.72, 1, m.cartM);
  for (const e of [-0.76, 0.7]) s.box(x - 1.3, e, 1, x + 1.2, e + 0.07, 1.5, m.cartM);
  s.box(x - 1.34, -0.72, 1, x - 1.27, 0.72, 1.45, m.cartM);
  s.box(x + 1.14, -0.72, 1, x + 1.2, 0.72, 1.5, m.cartM);
  for (const e of [-0.88, 0.88]) rim(c, x, e, 0.7);
  shafts(c, x + 1.2, 2.5);
  if (load) heap2(s, x - 1.2, -0.68, x + 1.1, 0.68, 1.35, 0.55, load);
}
function trap(c, x = -1.5) {
  const { s, m } = c;
  s.box(x - 0.6, -0.55, 0.95, x + 0.7, 0.55, 1.08, m.cartM);
  s.box(x - 0.6, -0.55, 1.08, x - 0.5, 0.55, 1.5, m.cartM);
  s.box(x - 0.55, -0.5, 1.3, x - 0.05, 0.5, 1.42, m.leather);
  for (const e of [-0.56, 0.52]) s.box(x - 0.5, e, 1.08, x + 0.35, e + 0.04, 1.36, m.cartM);
  s.quad2([x + 0.7, -0.5, 1.05], [x + 0.7, 0.5, 1.05], [x + 0.95, 0.5, 1.5], [x + 0.95, -0.5, 1.5], m.cartM);
  for (const e of [-0.7, 0.7]) rim(c, x, e, 0.72);
  shafts(c, x + 0.7, 2.7);
}
// Four wheels, a bowed body and raves over the wheels; with a canvas tilt it is the carrier's van.
function waggon(c, o = {}) {
  const { s, m } = c,
    x = -3;
  s.box(x - 1.9, -0.75, 0.95, x + 1.9, 0.75, 1.1, m.cartM);
  for (const e of [-1, 1]) {
    s.quad2(
      [x - 1.95, e * 0.78, 1.1],
      [x + 1.95, e * 0.78, 1.1],
      [x + 2.05, e * 1.02, 1.72],
      [x - 2.05, e * 1.02, 1.72],
      m.cartM,
      0.5,
    );
    if (!c.light) {
      strut(s, [x - 2.05, e * 1.04, 1.74], [x + 2.05, e * 1.04, 1.74], 0.1, 0.07, m.pale);
      for (const u of [-1.2, -0.4, 0.4, 1.2])
        strut(s, [x + u, e * 0.8, 1.05], [x + u, e * 1.03, 1.7], 0.07, 0.05, m.pale);
    }
    rim(c, x - 1.25, e * 0.98, 0.72);
    rim(c, x + 1.3, e * 0.92, 0.52);
  }
  for (const u of [-2, 2]) s.box(x + u - 0.04, -0.85, 1.1, x + u + 0.04, 0.85, 1.62, m.cartM);
  if (o.tilt) {
    const n = c.light ? 4 : 8,
      W = m.M('plain', o.tilt),
      P = j => {
        const a = (j / n) * Math.PI;
        return [Math.cos(a) * 1.02, 1.7 + Math.sin(a) ** 0.7 * 1.15];
      };
    for (let j = 0; j < n; j++) {
      const [a, b] = [P(j), P(j + 1)];
      s.quad2([x - 2.05, a[0], a[1]], [x + 1.9, a[0], a[1]], [x + 1.9, b[0], b[1]], [x - 2.05, b[0], b[1]], W, 0.4);
      for (const u of [x - 1.95, x + 1.5]) s.tri([u, 0, 1.7], [u, a[0], a[1]], [u, b[0], b[1]], m.dark);
    }
  }
  if (o.hay) {
    const y = 1.12,
      H = m.hay;
    s.box(x - 1.9, -0.95, 1.5, x + 1.9, 0.95, 2.2, H, 0.3);
    s.quad2([x - 2.3, -y, 2.2], [x + 2.3, -y, 2.2], [x + 2.2, -1.2, 2.9], [x - 2.2, -1.2, 2.9], H, 0.2);
    s.quad2([x - 2.3, y, 2.2], [x + 2.3, y, 2.2], [x + 2.2, 1.2, 2.9], [x - 2.2, 1.2, 2.9], H, 0.2);
    for (const u of [-1, 1])
      s.quad2([x + u * 2.3, -y, 2.2], [x + u * 2.3, y, 2.2], [x + u * 2.2, 1.2, 2.9], [x + u * 2.2, -1.2, 2.9], H, 0.3);
    heap2(s, x - 2.2, -1.2, x + 2.2, 1.2, 2.9, 0.7, H);
  }
  if (o.load) crates(Object.assign(Object.create(c), { q: c.q }), x - 1.7, -0.65, x + 1.6, 0.65, 0);
  if (o.sacks)
    for (let i = 0; i < 6; i++)
      s.box(
        x - 1.6 + (i % 3) * 0.95,
        -0.66 + (i > 2 ? 0.68 : 0),
        1.1,
        x - 0.8 + (i % 3) * 0.95,
        -0.06 + (i > 2 ? 0.68 : 0),
        1.62 + 0.1 * (i % 2),
        m.M('plain', 0xa8987a),
      );
  shafts(c, x + 1.9, 2.6);
}

// ---- Street and roadside furniture
function lamp(c) {
  const { s, m } = c,
    I = m.M('plain', 0x2c3a34, { age: 0.2 }),
    L = m.M('lit', 0xf0dca8, { age: 0 }),
    n = c.light ? 4 : 8;
  if (!c.light) {
    s.cyl(0, 0, 0, 0.19, 0.5, 0.14, n, I);
    s.cyl(0, 0, 0.5, 0.1, 0.62, 0.1, n, I);
  }
  s.cyl(0, 0, c.light ? 0 : 0.6, c.light ? 0.12 : 0.075, 3.05, 0.05, c.light ? 4 : 6, I);
  if (!c.light) {
    s.box(-0.42, -0.03, 2.72, 0.42, 0.03, 2.78, I);
    s.box(-0.12, -0.12, 3.02, 0.12, 0.12, 3.08, I);
  }
  const q = (a, z0, b, z1, M) => {
    const R = (w, z) => [
        [-w, -w, z],
        [w, -w, z],
        [w, w, z],
        [-w, w, z],
      ],
      A = R(a, z0),
      B = R(b, z1);
    for (let i = 0; i < 4; i++) s.quad2(A[i], A[(i + 1) & 3], B[(i + 1) & 3], B[i], M, 0.5);
  };
  q(0.12, 3.08, 0.2, 3.52, L);
  q(0.25, 3.52, 0.07, 3.72, I);
  if (!c.light) {
    s.cyl(0, 0, 3.72, 0.06, 3.86, 0.03, 6, I);
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      strut(s, [i * 0.12, j * 0.12, 3.08], [i * 0.2, j * 0.2, 3.52], 0.035, 0.035, I);
  }
  s.lamp(0, 0, 3.3, 9, [1, 0.72, 0.38], 11);
}
function pump(c) {
  const { s, m } = c,
    I = m.M('plain', c.r.pick([0x2e4438, 0x5a2c24, 0x2c3440]), { age: 0.2 }),
    W = m.M('plain', 0x34464a, { age: 0, refl: 0.06 }),
    n = c.light ? 5 : 8;
  s.box(-0.9, -0.75, 0, 0.9, 0.75, 0.14, m.stone);
  s.cyl(0, 0, 0.14, 0.17, 1.35, 0.13, n, I);
  s.cyl(0, 0, 1.35, 0.19, 1.5, 0.19, n, I);
  s.cyl(0, 0, 1.5, 0.16, 1.78, 0.02, n, I);
  strut(s, [0.1, 0, 1.12], [0.5, 0, 1.02], 0.08, 0.08, I);
  strut(s, [-0.08, 0, 1.38], [-0.6, 0, 0.72], 0.05, 0.05, I);
  s.box(0.28, -0.42, 0.14, 0.85, 0.42, 0.56, m.stone, 0, W);
}
function trough(c) {
  const { s, m } = c,
    W = m.M('plain', 0x34464a, { age: 0, refl: 0.06 });
  s.box(-1.3, -0.38, 0.16, 1.3, 0.38, 0.72, m.stone);
  s.quad2([-1.18, -0.27, 0.725], [1.18, -0.27, 0.725], [1.18, 0.27, 0.725], [-1.18, 0.27, 0.725], W);
  for (const u of [-0.85, 0.85]) s.box(u - 0.16, -0.32, 0, u + 0.16, 0.32, 0.16, m.stone);
}
function milestone(c) {
  const { s, m } = c;
  s.box(-0.13, -0.24, 0, 0.13, 0.24, 0.62, m.stone);
  s.tri([-0.13, -0.24, 0.62], [-0.13, 0.24, 0.62], [-0.13, 0, 0.82], m.stone);
  s.tri([0.13, -0.24, 0.62], [0.13, 0.24, 0.62], [0.13, 0, 0.82], m.stone);
  s.quad2([-0.13, -0.24, 0.62], [0.13, -0.24, 0.62], [0.13, 0, 0.82], [-0.13, 0, 0.82], m.stone);
  s.quad2([-0.13, 0.24, 0.62], [0.13, 0.24, 0.62], [0.13, 0, 0.82], [-0.13, 0, 0.82], m.stone);
  s.quad2([0.135, -0.17, 0.22], [0.135, 0.17, 0.22], [0.135, 0.17, 0.56], [0.135, -0.17, 0.56], m.white);
}
function finger(c) {
  const { s, m, r } = c;
  s.box(-0.07, -0.07, 0, 0.07, 0.07, 2.7, m.white);
  for (let i = 0, n = r.int(2, 3); i < n; i++) {
    const a = (i / n) * T + r() * 0.5,
      u = Math.cos(a),
      v = Math.sin(a),
      z = 2.55 - i * 0.26;
    s.quad2([0, 0, z - 0.2], [u * 1.15, v * 1.15, z - 0.2], [u * 1.15, v * 1.15, z], [0, 0, z], m.white);
    s.quad2(
      [u * 0.15 - v * 0.01, v * 0.15 + u * 0.01, z - 0.13],
      [u * 1 - v * 0.01, v * 1 + u * 0.01, z - 0.13],
      [u * 1 - v * 0.01, v * 1 + u * 0.01, z - 0.07],
      [u * 0.15 - v * 0.01, v * 0.15 + u * 0.01, z - 0.07],
      m.dark,
    );
  }
}
// Five bars and a brace between posts 3.2 m apart, along y so that it closes a road running along x.
function gate(c, o = {}) {
  const { s } = c,
    M = c.m.M('wood', c.r.pick([0x8a7e6a, 0xa89c88, 0x766a58])),
    W = 1.6,
    a = o.open ? 1.35 : 0,
    u = Math.sin(a),
    v = Math.cos(a),
    P = (d, z) => [u * d, -W + 0.1 + v * d, z],
    L = 2 * W - 0.25;
  for (const e of [-W, W]) s.box(-0.1, e - 0.1, -0.3, 0.1, e + 0.1, 1.45, M);
  const b = (d0, z0, d1, z1, w) => strut(s, P(d0, z0), P(d1, z1), 0.06, w, M);
  for (const z of c.light ? [0.45, 1.05] : [0.25, 0.47, 0.69, 0.92, 1.18]) b(0, z, L, z, c.light ? 0.2 : 0.09);
  b(0.03, 0.15, 0.03, 1.3, 0.1);
  b(L, 0.18, L, 1.22, 0.1);
  if (!c.light) b(0.05, 0.25, L * 0.62, 1.18, 0.08);
}
function stile(c) {
  const { s, m } = c,
    M = c.m.M('wood', 0x7e7260);
  for (const e of [-0.55, 0.55]) s.box(-0.07, e - 0.07, -0.2, 0.07, e + 0.07, 1.25, M);
  for (const z of [0.5, 0.95]) s.box(-0.04, -0.55, z, 0.04, 0.55, z + 0.12, M);
  s.box(-0.5, -0.14, 0.32, 0.5, 0.14, 0.4, M);
}
function buffers(c) {
  const { s, m } = c,
    R = m.M('plain', 0x8c2c22);
  for (const e of [-0.75, 0.75]) {
    strut(s, [-1.6, e, 0.1], [0, e, 1.15], 0.16, 0.16, m.tarred);
    s.box(-0.12, e - 0.12, 0, 0.12, e + 0.12, 1.35, m.tarred);
    s.cyl(0.3, e, 0.9, 0.2, 1.1, 0.2, 6, m.iron);
  }
  s.box(-0.02, -1.3, 0.88, 0.2, 1.3, 1.2, R);
  s.box(0.2, -0.25, 0.92, 0.22, 0.25, 1.16, m.white);
}
function signal(c) {
  const { s, m, r } = c,
    R = m.M('plain', 0x9c2c20),
    H = 6.4,
    d = r.chance(0.5) ? 0.5 : 0;
  s.box(-0.11, -0.11, 0, 0.11, 0.11, H, m.white);
  s.box(-0.14, -0.14, 0, 0.14, 0.14, 1.4, m.dark);
  strut(s, [0, 0.1, H - 0.45], [0, 1.6 * Math.cos(d), H - 0.45 - 1.6 * Math.sin(d)], 0.06, 0.28, R);
  s.cyl(0, 0, H, 0.13, H + 0.4, 0.02, 6, m.tarred);
  if (!c.light) for (const e of [-0.16, 0.16]) strut(s, [-0.3, e, 0], [-0.14, e, H - 0.9], 0.04, 0.04, m.iron);
}
function handcart(c) {
  const { s, m } = c;
  s.box(-0.75, -0.42, 0.62, 0.7, 0.42, 0.7, m.cartM);
  for (const e of [-0.44, 0.4]) s.box(-0.75, e, 0.7, 0.7, e + 0.04, 0.95, m.cartM);
  for (const e of [-0.52, 0.52]) rim(c, -0.1, e, 0.45);
  for (const e of [-0.3, 0.3]) strut(s, [0.7, e, 0.66], [1.5, e, 0.8], 0.05, 0.05, m.plank);
  s.box(-0.05 + 0.5, -0.03, 0, 0.5, 0.03, 0.62, m.plank);
  if (c.r.chance(0.6)) heap2(s, -0.7, -0.38, 0.65, 0.38, 0.9, 0.3, c.r.pick([m.hay, m.pale, m.coal]));
}

// name: [variants, how it is made, half-length it needs along the street, where it belongs]
export const THINGS = {
  cart: [
    5,
    (c, v) => {
      const load = [null, c.m.coal, c.m.hay, null, c.m.M('dirt', 0x5a4a38)][v];
      c.light ? tip(c, load, 0) : tumbril(c, 0, 0, 0, load);
    },
    2.2,
    'yard street',
  ],
  dray: [4, (c, v) => tumbril(c, 0, 0, 0, v % 2 ? 'barrels' : c.m.pale, { dray: 1 }), 3.2, 'yard street'],
  horsecart: [
    6,
    (c, v) => {
      tip(c, [null, c.m.coal, c.m.M('dirt', 0x5a4a38), c.m.hay, null, c.m.M('dirt', 0x9a8a70)][v]);
      horse(c, 1.35, 0, { harness: 1, k: 1.02 });
    },
    3.4,
    'street yard road',
  ],
  trap: [
    4,
    c => {
      trap(c);
      horse(c, 1.35, 0, { harness: 1, k: 0.92 });
    },
    3,
    'street road',
  ],
  van: [
    4,
    (c, v) => {
      waggon(c, { tilt: [0xb8ae98, 0x6c7458, 0xa89c80, 0x8c8678][v] });
      horse(c, 1.35, 0, { harness: 1 });
    },
    5.2,
    'street road',
  ],
  waggon: [
    5,
    (c, v) => {
      waggon(c, [{ hay: 1 }, { sacks: 1 }, {}, { hay: 1 }, { sacks: 1 }][v]);
      horse(c, 1.35, 0, { harness: 1, k: 1.06 });
      if (v < 3) {
        horse(c, 4.4, 0, { harness: 1, k: 1.06 });
      }
    },
    6,
    'road yard',
  ],
  handcart: [4, c => handcart(c), 1.2, 'street yard'],
  horse: [6, (c, v) => horse(c, 0, 0, { graze: v > 2, k: v % 3 ? 1 : 1.08 }), 1.4, 'yard field'],
  cow: [6, cow, 1.4, 'field yard'],
  sheep: [6, sheep, 0.8, 'field'],
  truck: [4, (c, v) => truck(c, 0, 0, 'x', v % 2), 2.8, 'track'],
  lamp: [1, lamp, 0.3, 'street'],
  pump: [3, pump, 0.9, 'street yard'],
  trough: [1, trough, 1.3, 'street yard'],
  milestone: [1, milestone, 0.3, 'road'],
  fingerpost: [3, finger, 0.3, 'road'],
  gate: [3, c => gate(c), 0.2, 'line'],
  gateopen: [3, c => gate(c, { open: 1 }), 1.6, 'line'],
  stile: [1, stile, 0.5, 'line'],
  buffers: [1, buffers, 1.6, 'track'],
  signal: [2, signal, 0.3, 'track'],
};
export function thing(name, variant = 0, o = {}) {
  const K = THINGS[name];
  if (!K) throw Error(`nothing called ${name}`);
  const s = new Scene(),
    v = ((variant % K[0]) + K[0]) % K[0],
    r = rng(name.length * 1009 + name.charCodeAt(0) * 31 + v * 7919 + 5),
    c = kit(s, r, o);
  if (o.lod) s.thin = 0.16;
  K[1](c, v);
  s.thin = 0;
  return s;
}

// What stands along the streets on an ordinary working day. streets: what dress() returned, or { cls, w, walk, len, pts
// }. o: { seed, busy(x, y) 0..1 (shops near), lamps(e) true for lit streets, free(x, y, r) -> bool }.
// Returns [{ thing, variant, x, y, a, on }]. Carts keep to the left and stand close to the kerb; one road in ten or so
// has something moving along it.
export function standing(streets, o = {}) {
  const out = [],
    busy = o.busy || (() => 0.4),
    free = o.free || (() => true);
  for (const e of streets) {
    if (e.turn || e.cls === 'path' || e.cls === 'steps' || !e.pts || e.pts.length < 2) continue;
    const L = e.len ?? lengthOf(e.pts),
      r = rng((o.seed || 1) * 131 + Math.round(e.pts[0][0] * 7 + e.pts[0][1] * 13 + L)),
      put = (name, d, side, back = 0, off = 0) => {
        const [x, y, a] = along(e.pts, d),
          X = x - Math.sin(a) * side,
          Y = y + Math.cos(a) * side;
        if (free(X, Y, 1.2))
          out.push({
            thing: name,
            variant: r.int(0, THINGS[name][0] - 1),
            x: X,
            y: Y,
            a: a + (back ? Math.PI : 0) + off,
            on: e.n,
          });
      };
    const pave = e.look?.pave ?? e.pave,
      lit = o.lamps
        ? o.lamps(e)
        : (e.walk || 0) > 0.9 && e.cls !== 'lane' && !['verge', 'gravel', 'earth', 'cinder'].includes(pave);
    if (lit)
      for (let d = 9, k = 0; d < L - 7; d += 32, k++)
        put('lamp', d, (k % 2 ? 1 : -1) * (e.w / 2 + 0.45), 0, Math.PI / 2);
    if (e.w < 4.2) continue;
    const names =
      e.cls === 'road'
        ? ['horsecart', 'horsecart', 'waggon', 'van', 'trap']
        : e.cls === 'main'
          ? ['horsecart', 'van', 'trap', 'dray', 'horsecart', 'handcart']
          : ['horsecart', 'cart', 'handcart', 'cart', 'trap'];
    for (let d = r.range(6, 22); d < L - 7;) {
      const [x, y] = along(e.pts, d),
        b = busy(x, y),
        name = r.pick(names),
        need = THINGS[name][2],
        left = r.chance(0.5),
        k = (e.cls === 'lane' ? 0.16 : e.cls === 'road' || e.cls === 'main' ? 0.62 : 0.3) * (0.25 + 1.2 * b);
      if (r.chance(k) && d + need < L - 5) {
        put(name, d, (left ? 1 : -1) * Math.max(0.6, e.w / 2 - 1.25), !left, r.range(-0.05, 0.05));
        d += need * 2;
      }
      d += r.range(7, 24);
    }
  }
  return out;
}
// Beasts at grass: horses, cows or sheep loosely together. inside(x, y) says where they may be.
export function grazing(poly, kind, n, seed = 1) {
  const r = rng(seed * 53 + 11),
    X = poly.map(p => p[0]),
    Y = poly.map(p => p[1]),
    hit = (x, y) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
        if (
          poly[i][1] > y !== poly[j][1] > y &&
          x < ((poly[j][0] - poly[i][0]) * (y - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]
        )
          c = !c;
      return c;
    },
    out = [],
    x0 = Math.min(...X),
    x1 = Math.max(...X),
    y0 = Math.min(...Y),
    y1 = Math.max(...Y);
  let at = null;
  for (let t = 0; t < n * 30 && out.length < n; t++) {
    const x = at && r.chance(0.8) ? at[0] + r.range(-24, 24) : r.range(x0, x1),
      y = at && r.chance(0.8) ? at[1] + r.range(-24, 24) : r.range(y0, y1);
    if (
      ![
        [0, 0],
        [3, 0],
        [-3, 0],
        [0, 3],
        [0, -3],
      ].every(([a, b]) => hit(x + a, y + b)) ||
      out.some(q => Math.hypot(q.x - x, q.y - y) < 2.6)
    )
      continue;
    at = [x, y];
    out.push({ thing: kind, variant: r.int(0, THINGS[kind][0] - 1), x, y, a: r() * T });
  }
  return out;
}
