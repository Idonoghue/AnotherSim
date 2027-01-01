// The goods train at Gant's End, the Council's roller, and what road gangs and builders have about them. Slot 2 is a
// wagon's paint, slot 3 its load.
import { Model, M, T, WHEEL, unit } from './model.mjs';
import { man, driver } from './figures.mjs';
const K = 0x34383a,
  G = 0x37503c,
  R = 0x8a3a30,
  BRASS = 0xa88a4a,
  IRON = 0x45423e,
  ROOF = 0x66635c,
  DARKW = 0x43382e,
  W = 0xffffff;
const ring = (m, x, z, r, w, hex, n) =>
  m.tube(
    [
      [x - w, z, r, r],
      [x + w, z, r, r],
    ],
    n,
    hex,
    { first: 0, last: 0 },
  );
const buffers = (m, x, s, l) => {
  m.tint(0, M.iron);
  for (const e of [-0.82, 0.82]) {
    m.bone(
      [
        [x, e, 1.06, 0.1],
        [x + s * 0.28, e, 1.06, 0.075],
      ],
      l ? 4 : 7,
      K,
    );
    m.bone(
      [
        [x + s * 0.28, e, 1.06, 0.2],
        [x + s * 0.34, e, 1.06, 0.2],
      ],
      l ? 6 : 12,
      K,
      { first: 0.05, last: 0.15 },
    );
  }
  if (!l)
    m.bone(
      [
        [x, 0, 1.0, 0.03],
        [x + s * 0.2, 0, 0.82, 0.03],
        [x + s * 0.22, 0, 0.7, 0.03],
      ],
      4,
      K,
    );
};
const axles = (m, xs, r, l, hex = 0x4c4a46) => {
  for (const x of xs) for (const e of [-0.76, 0.76]) m.wheel(x, e, r, l, hex, 0, l ? 4 : 8);
  m.tint(0, M.iron);
  if (!l)
    for (const x of xs)
      for (const e of [-1, 1]) {
        m.box(x - 0.14, e * 0.98 - 0.07, r - 0.12, x + 0.14, e * 0.98 + 0.07, r + 0.16, 0x3a3734);
        m.bone(
          [
            [x - 0.5, e * 1, 0.98, 0.035],
            [x, e * 1, 0.8, 0.05],
            [x + 0.5, e * 1, 0.98, 0.035],
          ],
          4,
          0x3a3734,
        );
      }
};
// A rounded roof, a little sooty, that hangs over the sides. h: how much it rises.
const roof = (m, x0, x1, w, z, h, l, hex = ROOF) => {
  m.tint(0, M.canvas);
  const n = l ? 5 : 10,
    r = [x0, (x0 + x1) / 2, x1].map(x =>
      Array.from({ length: n + 1 }, (_, k) => {
        const u = (k / n) * 2 - 1;
        return [[x, -u * w, z + h * (1 - u * u)], unit([0, (-u * h * 2) / w, 1])];
      }),
    );
  m.skin(r, hex, { open: true });
  for (const [x, f] of [
    [x0, 0],
    [x1, 1],
  ])
    for (let k = 0; k < n; k++) {
      const a = r[f ? 2 : 0][k][0],
        b = r[f ? 2 : 0][k + 1][0];
      f ? m.tri([x, 0, z], a, b, 0x4a4238) : m.tri([x, 0, z], b, a, 0x4a4238);
    }
};
// Upright boards, with the gaps between them, and irons across.
const boards = (m, x0, x1, y, z0, z1, l, hex, slot, step = 0.32) => {
  const s = Math.sign(y),
    n = l ? 1 : Math.max(1, Math.round((x1 - x0) / step));
  m.tint(slot, M.board);
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n,
      b = x0 + ((x1 - x0) * (i + 1)) / n - (l ? 0 : 0.02),
      j = l ? 0 : 0.012 * (m.r() - 0.5),
      h = Math.round((0.8 + 0.2 * m.r()) * 255),
      c = ((((hex >> 16) * h) >> 8) << 16) | (((((hex >> 8) & 255) * h) >> 8) << 8) | (((hex & 255) * h) >> 8),
      q = [
        [a, y + j, z0],
        [b, y + j, z0],
        [b, y + j, z1],
        [a, y + j, z1],
      ];
    m.quad(...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), c, null, [0.75, 0.75, 1, 1]);
  }
};

export function loco(l) {
  const m = new Model(),
    n = l ? 8 : 18;
  m.tint(0, M.enamel);
  m.box(-3.6, -1.2, 1.12, 3.65, 1.2, 1.24, K);
  m.box(-3.4, -0.72, 0.72, 3.5, 0.72, 1.12, 0x2a2c2e);
  m.tube(
    [
      [-1.3, 2.12, 0.7, 0.7],
      [2.1, 2.12, 0.68, 0.68],
    ],
    n,
    G,
    { first: 0, last: 0 },
  );
  m.tube(
    [
      [2.05, 2.12, 0.73, 0.73],
      [3.05, 2.12, 0.73, 0.73],
      [3.12, 2.12, 0.66, 0.66],
    ],
    n,
    K,
    { last: 0.06 },
  );
  m.tint(0, M.enamel, 0.7);
  m.box(2.15, -0.55, 1.24, 3.0, 0.55, 1.62, K);
  if (!l) {
    m.tint(0, M.iron);
    for (const x of [-0.9, -0.05, 0.8, 1.6]) ring(m, x, 2.12, 0.7, 0.025, BRASS, 18);
    m.ball([3.18, 0, 2.12], [0.05, 0.42, 0.42], 12, 3, 0x2a2c2e);
    for (const e of [-1, 1])
      m.bone(
        [
          [-1.2, e * 0.74, 2.42, 0.018],
          [2.9, e * 0.74, 2.42, 0.018],
        ],
        4,
        BRASS,
      );
  }
  m.tint(0, M.iron);
  m.turned(
    [
      [2.72, 2.62, 0.2, 0.2, 0.8],
      [2.86, 2.62, 0.155, 0.155],
      [3.55, 2.62, 0.175, 0.175],
      [3.62, 2.62, 0.24, 0.24],
      [3.74, 2.62, 0.23, 0.23],
      [3.72, 2.62, 0.15, 0.15, 0.3],
    ],
    l ? 7 : 13,
    0x2c2e30,
    { top: -0.05 },
  );
  m.tint(0, M.enamel);
  m.turned(
    [
      [2.7, 0.75, 0.34, 0.34],
      [2.82, 0.75, 0.29, 0.29],
      [3.08, 0.75, 0.28, 0.28],
      [3.22, 0.75, 0.19, 0.19],
      [3.28, 0.75, 0.07, 0.07],
    ],
    l ? 7 : 13,
    BRASS,
  );
  m.turned(
    [
      [2.7, -0.55, 0.14, 0.14],
      [3.0, -0.55, 0.1, 0.1],
      [3.08, -0.55, 0.05, 0.05],
    ],
    l ? 5 : 8,
    BRASS,
  );
  for (const e of [-1, 1]) {
    for (const [x, r] of [
      [-2.0, 0.82],
      [0, 0.82],
      [1.9, 0.82],
    ]) {
      m.tint(0, M.enamel);
      if (!l)
        m.skin(
          [-1, 1]
            .map(s =>
              Array.from({ length: 9 }, (_, k) => {
                const a = (k / 8) * Math.PI;
                return [
                  [x + Math.cos(a) * r * (s < 0 ? 1 : 1), e * 0.94 + s * 0.2 * 1, 0.74 + Math.sin(a) * r],
                  unit([Math.cos(a), 0, Math.sin(a)]),
                ];
              }),
            )
            .map(q => q.slice().reverse()),
          G,
          { open: true },
        );
      m.wheel(x, e * 0.8, 0.74, l, R, 0, l ? 5 : 11);
    }
    m.tint(0, M.iron);
    m.bone(
      [
        [-2.0, e * 0.96, 0.62, 0.05],
        [1.9, e * 0.96, 0.62, 0.05],
      ],
      4,
      0x77736b,
    );
    m.bone(
      [
        [1.9, e * 1.02, 0.66, 0.04],
        [2.75, e * 1.02, 0.85, 0.05],
      ],
      4,
      0x77736b,
    );
    m.tint(0, M.enamel);
    m.bone(
      [
        [2.5, e * 0.92, 0.88, 0.24],
        [3.35, e * 0.92, 0.88, 0.24],
      ],
      l ? 6 : 11,
      K,
      { first: 0.1, last: 0.1 },
    );
  }
  // The cab: side sheets cut away above, a bowed roof, two round windows, and the driver at the side.
  for (const e of [-1, 1]) {
    m.box(-3.4, e * 1.16 - 0.03, 1.24, -1.25, e * 1.16 + 0.03, 2.25, G);
    m.box(-1.75, e * 1.16 - 0.03, 2.25, -1.25, e * 1.16 + 0.03, 3.25, G);
    m.tint(0, M.iron);
    m.bone(
      [
        [-3.35, e * 1.14, 1.3, 0.03],
        [-3.35, e * 1.14, 3.25, 0.025],
      ],
      4,
      BRASS,
    );
    m.tint(0, M.enamel);
  }
  m.box(-1.32, -1.15, 1.24, -1.24, 1.15, 3.3, G);
  if (!l) {
    m.tint(0, M.glass);
    for (const e of [-0.62, 0.62]) m.ball([-1.22, e, 2.92], [0.03, 0.2, 0.2], 9, 2, 0x55666c);
  }
  m.tint(0, M.plain, 0.5);
  m.box(-1.5, -1.0, 1.3, -1.36, 1.0, 3.1, 0x3a2c22);
  m.dark = 1;
  roof(m, -3.55, -1.05, 1.28, 3.26, 0.26, l, 0x4e4e4c);
  driver(m, -2.55, 1.75, l, { rug: 0 });
  m.tint(0, M.enamel);
  m.box(3.62, -1.22, 0.86, 3.76, 1.22, 1.24, R);
  buffers(m, 3.76, 1, l);
  return m.done();
}
export function tender(l) {
  const m = new Model();
  m.tint(0, M.enamel);
  m.box(-2.35, -1.18, 0.98, 2.35, 1.18, 1.16, K);
  for (const e of [-1, 1]) {
    m.box(-2.2, e * 1.16 - 0.04, 1.16, 2.2, e * 1.16 + 0.04, 2.3, G);
    if (!l) {
      m.tint(0, M.iron);
      m.bone(
        [
          [-2.2, e * 1.17, 2.3, 0.035],
          [2.2, e * 1.17, 2.3, 0.035],
        ],
        5,
        BRASS,
      );
      m.tint(0, M.linen);
      m.box(-0.9, e * 1.21 - 0.004, 1.62, 0.9, e * 1.21 + 0.004, 1.68, 0xb8a468);
      m.tint(0, M.enamel);
    }
  }
  for (const x of [-2.2, 2.12]) m.box(x, -1.12, 1.16, x + 0.08, 1.12, 2.3, G);
  m.tint(0, M.coal);
  m.heap(-2.1, -1.08, 2.1, 1.08, 2.0, 0.75, 0x302d2c, l ? { nx: 4, ny: 3 } : { nx: 12, ny: 7 });
  axles(m, [-1.5, 0, 1.5], 0.55, l, 0x7a3830);
  buffers(m, -2.35, -1, l);
  return m.done();
}
export function truck(l) {
  const m = new Model();
  m.tint(0, M.board);
  m.box(-2.55, -1.1, 0.82, 2.55, 1.1, 1.05, DARKW);
  m.tint(2, M.board);
  const N = l ? 1 : 5;
  for (let i = 0; i < N; i++) {
    const a = 1.05 + (1.28 * i) / N,
      b = 1.05 + (1.28 * (i + 1)) / N - (l ? 0 : 0.02);
    for (const e of [-1, 1]) {
      const y = e * (1.2 + (l ? 0 : 0.012 * (m.r() - 0.5))),
        h = Math.round((0.8 + 0.2 * m.r()) * 255) * 0x10101,
        q = [
          [-2.45, y, a],
          [2.45, y, a],
          [2.45, y, b],
          [-2.45, y, b],
        ],
        r = q.map(p => [p[0], p[1] - e * 0.07, p[2]]);
      m.dark = 1;
      m.quad(...(e < 0 ? q : [q[1], q[0], q[3], q[2]]), h);
      m.dark = 0.55;
      m.quad(...(e < 0 ? [r[1], r[0], r[3], r[2]] : r), h);
      m.dark = 1;
      const x = e * 2.45,
        p = [
          [x, -1.2, a],
          [x, 1.2, a],
          [x, 1.2, b],
          [x, -1.2, b],
        ],
        s = p.map(v => [v[0] - e * 0.07, v[1], v[2]]);
      m.quad(...(e > 0 ? p : [p[1], p[0], p[3], p[2]]), h);
      m.dark = 0.55;
      m.quad(...(e > 0 ? [s[1], s[0], s[3], s[2]] : s), h);
      m.dark = 1;
    }
  }
  m.tint(0, M.board, 0.5);
  m.quad([-2.38, -1.13, 1.3], [2.38, -1.13, 1.3], [2.38, 1.13, 1.3], [-2.38, 1.13, 1.3], 0x3a322a);
  m.dark = 1;
  m.tint(0, M.iron);
  for (const e of [-1, 1]) {
    m.bone(
      [
        [-2.45, e * 1.17, 2.33, 0.03],
        [2.45, e * 1.17, 2.33, 0.03],
      ],
      4,
      IRON,
    );
    if (l) continue;
    for (const x of [-2.4, -0.62, 0.62, 2.4])
      m.box(x - 0.05, e * 1.225 - 0.02, 0.95, x + 0.05, e * 1.225 + 0.02, 2.36, IRON);
    for (const x of [-1.5, 1.5])
      m.bone(
        [
          [x - 0.8, e * 1.23, 1.1, 0.02],
          [x + 0.75, e * 1.23, 2.25, 0.02],
        ],
        3,
        IRON,
      );
    m.tint(0, M.linen);
    for (let i = 0, x = -0.46; i < 6; i++, x += 0.165)
      m.box(x, e * 1.222 - 0.008, 1.55, x + 0.1, e * 1.222 + 0.008, 1.55 + (i % 3 === 1 ? 0.2 : 0.3), 0xb8b0a0);
    m.tint(0, M.iron);
  }
  m.tint(3, M.coal);
  m.heap(-2.36, -1.12, 2.36, 1.12, 2.12, 0.55, W, l ? { nx: 5, ny: 3 } : { nx: 14, ny: 8 });
  axles(m, [-1.45, 1.45], 0.48, l);
  for (const s of [-1, 1]) buffers(m, s * 2.55, s, l);
  return m.done();
}
export function goodsvan(l) {
  const m = new Model();
  m.tint(0, M.board);
  m.box(-2.65, -1.1, 0.85, 2.65, 1.1, 1.08, DARKW);
  for (const e of [-1, 1]) {
    boards(m, -2.55, 2.55, e * 1.18, 1.08, 2.95, l, W, 2);
    m.tint(2, M.board);
    m.box(-0.72, e * 1.21 - 0.03, 1.14, 0.72, e * 1.21 + 0.03, 2.86, 0xd0d0d0);
    if (l) continue;
    m.tint(0, M.iron);
    for (const x of [-2.5, -0.76, 0.76, 2.5])
      m.box(x - 0.05, e * 1.2 - 0.035, 1.08, x + 0.05, e * 1.2 + 0.035, 2.95, IRON);
    for (const s of [-1, 1])
      m.bone(
        [
          [s * 2.45, e * 1.21, 1.12, 0.035],
          [s * 0.82, e * 1.21, 2.88, 0.035],
        ],
        4,
        IRON,
      );
    m.bone(
      [
        [-1.6, e * 1.27, 2.9, 0.025],
        [0.8, e * 1.27, 2.9, 0.025],
      ],
      4,
      IRON,
    );
    m.bone(
      [
        [-0.68, e * 1.25, 1.2, 0.025],
        [0.68, e * 1.25, 2.8, 0.025],
      ],
      4,
      IRON,
    );
  }
  for (const s of [-1, 1]) {
    const x = s * 2.55,
      q = [
        [x, -1.18, 1.08],
        [x, 1.18, 1.08],
        [x, 1.18, 2.95],
        [x, -1.18, 2.95],
      ];
    m.tint(2, M.board);
    m.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), 0xe0e0e0, null, [0.75, 0.75, 1, 1]);
    if (!l) {
      m.tint(0, M.iron);
      for (const y of [-0.6, 0.6]) m.box(x - 0.04, y - 0.05, 1.08, x + 0.04, y + 0.05, 2.95, IRON);
    }
  }
  roof(m, -2.68, 2.68, 1.3, 2.93, 0.34, l);
  axles(m, [-1.5, 1.5], 0.48, l);
  for (const s of [-1, 1]) buffers(m, s * 2.65, s, l);
  return m.done();
}
export function coach(l) {
  const m = new Model();
  m.tint(0, M.iron);
  m.box(-5.2, -1.12, 0.85, 5.2, 1.12, 1.06, 0x2e2c2a);
  for (const e of [-1, 1]) {
    m.box(-5.1, e * 1.3 - 0.1, 0.78, 5.1, e * 1.3 + 0.1, 0.84, DARKW);
    boards(m, -5.1, 5.1, e * 1.25, 1.06, 2.02, l, W, 2, 0.6);
    m.tint(0, M.enamel);
    m.box(-5.1, e * 1.25 - 0.012, 2.0, 5.1, e * 1.25 + 0.012, 2.95, 0x8a7c60);
    if (!l) {
      m.tint(0, M.iron);
      m.bone(
        [
          [-5.1, e * 1.265, 2.0, 0.025],
          [5.1, e * 1.265, 2.0, 0.025],
        ],
        4,
        BRASS,
      );
    }
    for (let i = 0; i < 6; i++) {
      const x = -4.95 + i * 1.68;
      for (const [a, b] of [
        [0.06, 0.46],
        [0.58, 1.02],
        [1.14, 1.54],
      ]) {
        m.tint(0, M.glass);
        m.box(x + a, e * 1.262 - 0.012, 2.14, x + b, e * 1.262 + 0.012, 2.76, i % 3 === 1 ? 0x6a6250 : 0x3c4a50);
      }
      if (l) continue;
      m.tint(2, M.board, 0.5);
      m.box(x + 0.53, e * 1.255 - 0.012, 1.1, x + 0.55, e * 1.255 + 0.012, 2.9, 0x707070);
      m.box(x + 1.06, e * 1.255 - 0.012, 1.1, x + 1.08, e * 1.255 + 0.012, 2.9, 0x707070);
      m.tint(0, M.iron);
      m.bone(
        [
          [x + 0.98, e * 1.29, 1.9, 0.02],
          [x + 0.98, e * 1.29, 1.78, 0.02],
        ],
        3,
        BRASS,
      );
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 5.1,
      q = [
        [x, -1.25, 1.06],
        [x, 1.25, 1.06],
        [x, 1.25, 2.95],
        [x, -1.25, 2.95],
      ];
    m.tint(2, M.board);
    m.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), 0xd8d8d8);
  }
  roof(m, -5.25, 5.25, 1.36, 2.93, 0.36, l);
  m.tint(0, M.iron);
  if (!l)
    for (let i = 0; i < 6; i++)
      m.turned(
        [
          [3.24, -4.1 + i * 1.68, 0.1, 0.1],
          [3.4, -4.1 + i * 1.68, 0.08, 0.08],
          [3.42, -4.1 + i * 1.68, 0.15, 0.15],
          [3.47, -4.1 + i * 1.68, 0.1, 0.1],
        ],
        7,
        0x3c3a36,
      );
  axles(m, [-3.6, 0, 3.6], 0.52, l);
  for (const s of [-1, 1]) buffers(m, s * 5.2, s, l);
  return m.done();
}
// The Council's steam roller: a wide roll in front, two great wheels behind, a boiler, a stack, an awning on four
// posts.
export function roller(l) {
  const m = new Model(),
    n = l ? 11 : 22,
    roll = (x, r, y0, y1) => {
      m.limb(WHEEL, [x, r], [0, 0], 0, 1 / r);
      m.tint(0, M.iron);
      const P = (i, y, q = r) => [x + Math.cos((i / n) * T) * q, y, r + Math.sin((i / n) * T) * q],
        N = i => [Math.cos((i / n) * T), 0, Math.sin((i / n) * T)];
      for (let i = 0; i < n; i++) {
        m.quad(P(i, y0), P(i + 1, y0), P(i + 1, y1), P(i, y1), 0x7c7a75, [N(i), N(i + 1), N(i + 1), N(i)]);
        for (const [y, s] of [
          [y0, -1],
          [y1, 1],
        ]) {
          const q = [P(i, y), P(i + 1, y), P(i + 1, y, r * 0.84), P(i, y, r * 0.84)];
          m.quad(...(s < 0 ? [q[3], q[2], q[1], q[0]] : q), 0x6a6660);
        }
      }
      m.tint(0, M.enamel);
      for (const y of [y0 + 0.04, y1 - 0.04])
        for (let i = 0; i < (l ? 5 : 9); i++) {
          const a = (i / (l ? 5 : 9)) * T;
          m.bone(
            [
              [x + Math.cos(a) * 0.1, y, r + Math.sin(a) * 0.1, 0.045],
              [x + Math.cos(a) * r * 0.88, y, r + Math.sin(a) * r * 0.88, 0.04],
            ],
            4,
            R,
            { first: 0, last: 0 },
          );
          m.bone(
            [
              [x, y - 0.05, r, r * 0.2],
              [x, y + 0.05, r, r * 0.2],
            ],
            7,
            R,
          );
        }
      m.on(0);
    };
  roll(1.8, 0.6, -0.64, 0.64);
  for (const e of [-1, 1]) roll(-0.85, 0.84, e * 1.0 - 0.22, e * 1.0 + 0.22);
  m.tint(0, M.enamel);
  m.tube(
    [
      [-0.75, 1.42, 0.4, 0.42],
      [1.3, 1.42, 0.4, 0.42],
    ],
    l ? 8 : 16,
    G,
    { first: 0, last: 0 },
  );
  m.tube(
    [
      [1.28, 1.42, 0.43, 0.45],
      [1.75, 1.42, 0.43, 0.45],
    ],
    l ? 8 : 16,
    K,
    { last: 0.06 },
  );
  m.tint(0, M.iron);
  if (!l) for (const x of [-0.4, 0.3, 0.95]) ring(m, x, 1.42, 0.42, 0.02, BRASS, 16);
  m.tint(0, M.enamel);
  m.box(-1.85, -0.66, 0.62, -0.72, 0.66, 1.05, G);
  for (const e of [-1, 1]) m.box(-1.85, e * 0.66 - 0.03, 1.05, -0.72, e * 0.66 + 0.03, 1.5, G);
  m.box(-1.88, -0.66, 1.05, -1.82, 0.66, 1.5, G);
  m.tint(0, M.coal);
  m.heap(-1.8, -0.6, -1.3, 0.6, 1.2, 0.2, 0x302d2c, { nx: 4, ny: 4 });
  m.tint(0, M.iron);
  m.turned(
    [
      [1.8, 1.52, 0.16, 0.16],
      [2.86, 1.52, 0.115, 0.115],
      [2.9, 1.52, 0.19, 0.19],
      [3.02, 1.52, 0.17, 0.17],
    ],
    l ? 6 : 12,
    0x2c2e30,
  );
  m.bone(
    [
      [0.5, 0.62, 1.7, 0.42],
      [0.5, 0.74, 1.7, 0.42],
    ],
    l ? 9 : 18,
    K,
    { first: 0.1, last: 0.1 },
  );
  for (const e of [-0.72, 0.72])
    m.bone(
      [
        [1.8, e, 0.6, 0.06],
        [1.62, e, 1.0, 0.06],
        [1.5, e * 0.5, 1.16, 0.06],
      ],
      4,
      K,
    );
  m.tint(0, M.canvas);
  m.dark = 1;
  roof(m, -2.0, 1.1, 1.05, 2.7, 0.16, l, 0x7c7260);
  if (!l) {
    m.tint(0, M.canvas);
    for (const e of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const x = -1.98 + i * 0.385;
        m.card(
          [x, e * 1.05, 2.72],
          [x + 0.37, e * 1.05, 2.72],
          [x + 0.3, e * 1.06, 2.56],
          [x + 0.07, e * 1.06, 2.56],
          0x8a7e68,
          [0, e, 0.2],
        );
      }
  }
  m.tint(0, M.iron);
  for (const x of [-1.9, 1.0])
    for (const y of [-0.95, 0.95])
      m.bone(
        [
          [x, y * (x > 0 ? 0.5 : 0.75), 1.3, 0.026],
          [x, y, 2.74, 0.024],
        ],
        4,
        K,
      );
  driver(m, -1.25, 1.3, l, { rug: 0 });
  return m.done();
}

// ---- What a gang has about it.
export function pick(l) {
  const m = new Model({ of: M.board });
  m.limb(3, [0, 0.9], [0, 1.4], 0, 0);
  m.bone(
    [
      [0.08, 0.06, 0.96, 0.02],
      [0.4, 0, -0.05, 0.02],
    ],
    5,
    0xa08a62,
  );
  m.tint(0, M.iron);
  m.bone(
    [
      [0.16, 0, -0.2, 0.012],
      [0.38, 0, -0.03, 0.034],
      [0.62, 0, 0.02, 0.012],
    ],
    5,
    0x66645f,
  );
  return m.done();
}
// A trestle across the closed half of the road, with a red lamp that burns at night (slot 4 shines by itself, so it is
// drawn apart).
export function trestle(l) {
  const m = new Model({ of: M.board });
  for (const y of [-0.95, 0.95])
    for (const s of [-1, 1])
      m.bone(
        [
          [s * 0.3, y + s * 0.04, 0, 0.035],
          [0, y, 1.02, 0.032],
        ],
        4,
        0x8a7a60,
      );
  m.box(-0.03, -1.3, 0.8, 0.03, 1.28, 0.98, 0xb0a890);
  if (!l) for (let i = 0; i < 4; i++) m.box(-0.036, -1.1 + i * 0.62, 0.8, 0.036, -0.82 + i * 0.62, 0.985, 0x8c3a30);
  return m.done();
}
export function redlamp() {
  const m = new Model();
  m.tint(4);
  m.ball([0, 0, 0.09], [0.055, 0.055, 0.075], 6, 2, 0xd0402a);
  m.tint(0, M.iron);
  m.turned(
    [
      [0, 0, 0.07, 0.07],
      [0.02, 0, 0.06, 0.06],
    ],
    6,
    0x2a2826,
  );
  m.turned(
    [
      [0.16, 0, 0.07, 0.07],
      [0.2, 0, 0.03, 0.03],
      [0.3, 0, 0.01, 0.01],
    ],
    6,
    0x2a2826,
  );
  return m.done();
}
// The watchman's hut, his brazier, the gang's tools and dinner cans.
export function hut(l) {
  const m = new Model({ of: M.board });
  for (const e of [-1, 1]) boards(m, -0.6, 0.6, e * 0.7, 0, 1.75, l, 0x6e5c48, 0, 0.2);
  m.tint(0, M.board);
  m.box(-0.64, -0.7, 0, -0.58, 0.7, 1.75, 0x5e4e3e);
  m.dark = 0.5;
  m.box(-0.5, -0.62, 0.4, -0.15, 0.62, 0.46, 0x7a6850);
  m.dark = 1;
  m.tint(0, M.canvas);
  m.skin(
    [-0.72, 0.72].map(x =>
      [
        [1, 0.78, 1.72],
        [0, 0, 2.12],
        [-1, -0.78, 1.72],
      ].map(([s, y, z]) => [[x, y, z], unit([0, s * 0.5, 1])]),
    ),
    0x5c564c,
    { open: true },
  );
  m.tint(0, M.plain);
  return m.done();
}
export function brazier(l) {
  const m = new Model({ of: M.iron });
  m.turned(
    [
      [0.3, 0, 0.16, 0.16],
      [0.62, 0, 0.22, 0.22],
    ],
    l ? 6 : 10,
    0x3a3430,
    { top: 0 },
  );
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094;
    m.bone(
      [
        [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, 0.015],
        [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.34, 0.015],
      ],
      3,
      0x3a3430,
    );
  }
  m.tint(4);
  m.ball([0, 0, 0.6], [0.18, 0.18, 0.07], 7, 2, 0xe07830, { rag: 0.3 });
  return m.done();
}
// Bricks in a stack, lime in a tub, planks, a sieve: beside a house that is going up.
export function builders(l) {
  const m = new Model();
  m.tint(0, M.brick);
  m.box(-1.1, -0.5, 0, 0.1, 0.5, 0.62, 0x94503a, { low: 0.6 });
  m.box(-0.9, -0.4, 0.62, -0.2, 0.35, 0.8, 0x9c5a42);
  m.tint(0, M.board);
  m.turned(
    [
      [0, 0.75, 0.34, 0.34, 0.6],
      [0.38, 0.75, 0.38, 0.38],
    ],
    l ? 7 : 13,
    0x7a6448,
    { top: 0 },
  );
  m.tint(0, M.linen);
  m.turned(
    [
      [0.3, 0.75, 0.35, 0.35],
      [0.33, 0.75, 0.3, 0.3],
    ],
    l ? 7 : 11,
    0xb8b2a4,
    { top: 0.03 },
  );
  m.tint(0, M.board);
  for (let i = 0; i < 4; i++)
    m.box(
      -1.3 + 0.06 * i,
      0.7 + i * 0.16,
      0.04 + 0.05 * (i % 2),
      1.5 + 0.1 * i,
      0.84 + i * 0.16,
      0.1 + 0.05 * (i % 2),
      [0xa8906a, 0x9a8260, 0xb09a74, 0x8e785a][i],
    );
  return m.done();
}
