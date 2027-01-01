// What a horse pulls, and what is on it. Slot 2 is the paint, slot 1 the driver's coat, slot 3 the canvas or whatever
// the load's own colour is. The origin is on the ground under the middle of the axle, or of the two axles.
// A load is a model of its own ('cart:coal', 'waggon:sacks'), drawn in the same spot when there is one.
import { Model, M, T, unit } from './model.mjs';
import { driver } from './figures.mjs';
import { cos, pow, sin } from '../core/sums.mjs';
// from the origin forward to the middle of the horse
export const HITCH = { cart: 3.05, trap: 2.9, waggon: 4.4, van: 4.4, dray: 4.4, bicycle: 0, ridden: 0 };
const PLANK = 0x64523e,
  W = 0xffffff,
  IRON = 0x3c3a37;
const paint = m => m.tint(2, M.board),
  wood = m => m.tint(0, M.board),
  iron = m => m.tint(0, M.iron);
const shafts = (m, x, len, z = 1) => {
  wood(m);
  for (const e of [-0.42, 0.42])
    m.bone(
      [
        [x - 0.3, e * 1.05, z - 0.02, 0.045],
        [x + len * 0.5, e * 1.08, z + 0.02, 0.042],
        [x + len, e * 0.92, z + 0.13, 0.032],
      ],
      5,
      PLANK,
    );
};
// A side of boards between posts, each board a little out of line with the next, and iron along the top.
function side(m, x0, x1, y, z0, z1, lean, light, { boards = 3, posts = 4 } = {}) {
  const s = Math.sign(y),
    at = z => y + (s * lean * (z - z0)) / (z1 - z0),
    n = light ? 1 : boards;
  for (let i = 0; i < n; i++) {
    const a = z0 + ((z1 - z0) * i) / n,
      b = z0 + ((z1 - z0) * (i + 1)) / n - (light ? 0 : 0.012),
      j = light ? 0 : (m.r() - 0.5) * 0.014,
      k = light ? 0 : (m.r() - 0.5) * 0.05,
      q = [
        [x0 + k, at(a) + j, a],
        [x1 + k, at(a) + j, a],
        [x1 + k, at(b) + j, b],
        [x0 + k, at(b) + j, b],
      ],
      r = q.map(p => [p[0], p[1] - s * 0.035, p[2]]),
      L = 0.82 + 0.18 * m.r(),
      h = Math.round(L * 255) * 0x10101;
    paint(m);
    m.quad(...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), h, null, i ? null : [0.75, 0.75, 1, 1]);
    m.dark = 0.62;
    m.quad(...(s < 0 ? [r[1], r[0], r[3], r[2]] : r), h);
    m.dark = 1;
    m.quad(...(s < 0 ? [q[3], q[2], r[2], r[3]] : [r[3], r[2], q[2], q[3]]), h);
  }
  if (light) return;
  for (let i = 0; i < posts; i++) {
    const x = x0 + 0.1 + ((x1 - x0 - 0.2) * i) / (posts - 1);
    (i % 2 ? iron : paint)(m);
    m.bone(
      [
        [x, at(z0) + s * 0.03, z0 - 0.1, 0.028],
        [x, at(z1) + s * 0.03, z1 + 0.03, 0.024],
      ],
      4,
      i % 2 ? IRON : 0xd0d0d0,
    );
  }
  iron(m);
  m.bone(
    [
      [x0, at(z1) + s * 0.006, z1, 0.018],
      [x1, at(z1) + s * 0.006, z1, 0.018],
    ],
    4,
    IRON,
  );
}
const end = (m, x, w, z0, z1, light, s = 1, wt = w) => {
  paint(m);
  const n = light ? 1 : 3;
  for (let i = 0; i < n; i++) {
    const a = z0 + ((z1 - z0) * i) / n,
      b = z0 + ((z1 - z0) * (i + 1)) / n - (light ? 0 : 0.012),
      wa = w + ((wt - w) * i) / n,
      wb = w + ((wt - w) * (i + 1)) / n,
      h = Math.round((0.82 + 0.18 * m.r()) * 255) * 0x10101,
      q = [
        [x, -wa, a],
        [x, wa, a],
        [x, wb, b],
        [x, -wb, b],
      ],
      r = q.map(p => [p[0] - s * 0.04, p[1], p[2]]);
    m.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), h);
    m.quad(...(s > 0 ? [r[1], r[0], r[3], r[2]] : r), h, null, [0.6, 0.6, 0.7, 0.7]);
    m.quad(...(s > 0 ? [q[3], q[2], r[2], r[3]] : [r[3], r[2], q[2], q[3]]), h);
  }
};
const floor = (m, x0, x1, w, z, light) => {
  m.tint(0, M.board, 0.8);
  m.box(x0, -w, z - 0.1, x1, w, z, 0x5a4a38);
  if (!light)
    for (const e of [-0.5, 0.5])
      m.bone(
        [
          [x0 - 0.1, e, z - 0.14, 0.055],
          [x1 + 0.1, e, z - 0.14, 0.055],
        ],
        4,
        PLANK,
      );
};
const axle = (m, x, w, z) => {
    iron(m);
    m.bone(
      [
        [x, -w, z, 0.04],
        [x, w, z, 0.04],
      ],
      4,
      IRON,
    );
  },
  step = (m, x, y, light) => {
    if (light) return;
    iron(m);
    m.bone(
      [
        [x, y, 0.95, 0.012],
        [x + 0.04, y * 1.12, 0.62, 0.012],
      ],
      3,
      IRON,
    );
    m.box(x - 0.06, y * 1.12 - 0.08, 0.6, x + 0.14, y * 1.12 + 0.08, 0.62, IRON);
  };

function cart(light) {
  const m = new Model();
  floor(m, -1.3, 1.2, 0.72, 0.98, light);
  for (const y of [-0.74, 0.74]) side(m, -1.3, 1.2, y, 0.98, 1.5, 0.05, light);
  end(m, 1.22, 0.74, 0.98, 1.56, light);
  end(m, -1.32, 0.74, 0.98, 1.44, light, -1);
  for (const e of [-0.93, 0.93]) m.wheel(0, e, 0.72, light, 0xe0d8c8, 2, light ? 5 : 10);
  axle(m, 0, 0.93, 0.72);
  shafts(m, 1.2, 2.5);
  return m.done();
}
function trap(light) {
  const m = new Model(),
    S = [
      [0.86, 0.02, 0.5, 0.4, 0.7],
      [1.0, 0.02, 0.66, 0.5],
      [1.2, 0, 0.72, 0.56],
      [1.33, -0.01, 0.74, 0.58],
    ];
  m.tint(2, M.board);
  m.turned(S, light ? 7 : 14, W, { top: 0, bottom: -0.02 });
  m.tint(0, M.leather, 0.5);
  m.turned(
    [
      [1.05, 0, 0.64, 0.5],
      [1.33, -0.01, 0.71, 0.55],
    ].map(p => p),
    light ? 7 : 14,
    0x4a3224,
    { top: 0 },
  );
  m.dark = 0.55;
  m.turned(
    [
      [1.02, 0, 0.6, 0.46],
      [1.04, 0, 0.58, 0.44],
    ],
    light ? 6 : 11,
    0x3a2a20,
  );
  m.dark = 1;
  iron(m);
  m.bone(
    [
      [-0.76, -0.4, 1.35, 0.018],
      [-0.8, 0, 1.36, 0.018],
      [-0.76, 0.4, 1.35, 0.018],
    ],
    4,
    0x8a7440,
  );
  m.tint(0, M.leather);
  m.ball([-0.24, 0, 1.32], [0.24, 0.46, 0.09], light ? 6 : 10, 2, 0x4c2f22);
  m.tint(2, M.board);
  m.quad([0.62, -0.44, 1.05], [0.62, 0.44, 1.05], [0.88, 0.4, 1.55], [0.88, -0.4, 1.55], 0xb8b8b8);
  m.quad([0.88, -0.4, 1.55], [0.88, 0.4, 1.55], [0.62, 0.44, 1.05], [0.62, -0.44, 1.05], 0x909090);
  for (const e of [-0.76, 0.76]) m.wheel(0, e, 0.74, light, W, 2, light ? 5 : 11);
  axle(m, 0, 0.76, 0.74);
  if (!light)
    for (const e of [-0.5, 0.5])
      m.bone(
        [
          [-0.55, e, 0.84, 0.02],
          [0, e, 0.76, 0.026],
          [0.55, e, 0.84, 0.02],
        ],
        4,
        IRON,
      );
  step(m, 0.3, 0.56, light);
  driver(m, -0.28, 1.42, light);
  shafts(m, 0.6, 2.8);
  if (!light) {
    iron(m);
    for (const e of [-0.62, 0.62]) {
      m.box(0.42, e - 0.06, 1.36, 0.54, e + 0.06, 1.52, IRON);
      m.box(0.54, e - 0.045, 1.38, 0.56, e + 0.045, 1.49, 0xb09c60);
    }
  }
  return m.done();
}
function bed(m, light) {
  floor(m, -1.95, 1.95, 0.76, 1.08, light);
  for (const y of [-0.78, 0.78]) {
    side(m, -2.02, 2.02, y, 1.08, 1.66, 0.2, light, { posts: 6 });
    m.wheel(-1.25, y * 1.31, 0.74, light, 0xe0d8c8, 2, light ? 5 : 11);
    m.wheel(1.3, y * 1.24, 0.54, light, 0xe0d8c8, 2, light ? 5 : 9);
  }
  end(m, 2.0, 0.8, 1.08, 1.6, light, 1, 0.96);
  end(m, -2.02, 0.8, 1.08, 1.56, light, -1, 0.96);
  axle(m, -1.25, 1, 0.74);
  axle(m, 1.3, 0.95, 0.54);
  if (!light) {
    wood(m);
    m.bone(
      [
        [-1.25, 0, 0.82, 0.06],
        [1.3, 0, 0.82, 0.06],
      ],
      4,
      PLANK,
    );
    m.box(1.1, -0.3, 0.56, 1.5, 0.3, 0.98, PLANK);
  }
}
function waggon(light) {
  const m = new Model();
  bed(m, light);
  shafts(m, 1.95, 2.55);
  return m.done();
}
// Canvas over hoops: it sags between them, is laced down at the sides and gathered at the ends.
function van(light) {
  const m = new Model();
  bed(m, light);
  const h = light ? 3 : 9,
    n = light ? 6 : 12,
    R = Array.from({ length: h }, (_, i) => {
      const u = i / (h - 1),
        x = -2.1 + 3.6 * u,
        on = i % 2 === 0,
        s = on || light ? 1 : 0.955,
        e = 1 + (i === 0 || i === h - 1 ? 0.03 : 0);
      return Array.from({ length: n + 1 }, (_, k) => {
        const a = (k / n) * Math.PI,
          c = cos(a),
          q = sin(a),
          y = c * 1.03 * (q < 0.3 ? 1 : s) * e,
          z = 1.62 + (pow(q, 0.72) * 1.16 - 0.06 * (1 - q)) * s * e + (light ? 0 : (m.r() - 0.5) * 0.02);
        return [
          [x + (light ? 0 : (m.r() - 0.5) * 0.03), y, z],
          unit([on ? 0 : 0, c * 0.95, q + 0.06]),
          (q < 0.12 ? 0.8 : 1) * (on ? 1 : 0.93),
        ];
      });
    });
  m.tint(3, M.canvas);
  m.skin(
    R.map(r => r.slice().reverse()),
    W,
    { open: true },
  );
  const inside = m.v.length;
  for (const [r, f] of [
    [R[0], 0],
    [R[h - 1], 1],
  ]) {
    m.tint(0, M.sack, 0.42);
    for (let k = 0; k < n; k++) {
      const a = r[k][0],
        b = r[k + 1][0],
        c = [a[0], 0, 1.66];
      m.tri(...(f ? [c, a, b] : [c, b, a]), 0x6a5a48);
    }
    m.dark = 1;
  }
  if (!light) {
    m.tint(3, M.canvas, 0.8);
    for (const x of [-2.12, 1.52])
      for (const e of [-1, 1])
        m.bone(
          [
            [x, e * 0.98, 1.66, 0.05],
            [x, e * 0.9, 2.2, 0.06],
            [x, e * 0.4, 2.68, 0.05],
          ],
          5,
          0xd8d8d8,
        );
  }
  driver(m, 1.55, 1.62, light);
  wood(m);
  m.box(1.5, -0.8, 1.3, 1.85, 0.8, 1.38, PLANK);
  shafts(m, 1.95, 2.55);
  return m.done();
}
function dray(light) {
  const m = new Model();
  floor(m, -2.25, 2.05, 0.9, 0.98, light);
  paint(m);
  for (const e of [-0.92, 0.92]) {
    m.bone(
      [
        [-2.28, e, 0.95, 0.055],
        [2.08, e, 0.95, 0.055],
      ],
      5,
      W,
    );
    m.wheel(-1.45, e * 1.1, 0.62, light, W, 2, light ? 5 : 11);
    m.wheel(1.35, e * 1.03, 0.48, light, W, 2, light ? 5 : 9);
    if (!light) {
      iron(m);
      for (const u of [-2.05, -1.05, -0.05, 0.95])
        m.bone(
          [
            [u, e, 1, 0.018],
            [u + 0.03, e * 1.02, 1.34, 0.016],
          ],
          4,
          IRON,
        );
      m.bone(
        [
          [-2.05, e * 1.015, 1.32, 0.01],
          [-1.05, e * 1.02, 1.24, 0.01],
          [-0.05, e * 1.02, 1.3, 0.01],
          [0.95, e * 1.015, 1.32, 0.01],
        ],
        3,
        IRON,
      );
      paint(m);
    }
  }
  axle(m, -1.45, 1, 0.62);
  axle(m, 1.35, 0.95, 0.48);
  paint(m);
  m.box(1.3, -0.62, 1.1, 1.8, 0.62, 1.24, 0xd8d8d8);
  wood(m);
  m.box(1.72, -0.75, 1.0, 1.82, 0.75, 1.35, PLANK);
  driver(m, 1.45, 1.36, light);
  shafts(m, 2.05, 2.45, 0.95);
  return m.done();
}

// ---- Loads. bed: [from, to, half its width, its floor, its sides' height].
const BED = {
  cart: [-1.24, 1.14, 0.7, 0.98, 0.5],
  waggon: [-1.92, 1.92, 0.84, 1.08, 0.56],
  dray: [-2.15, 1.15, 0.84, 0.98, 0],
};
// A sack lying down, fat in the middle, its corners like ears.
export const sackAt = (m, x, y, z, a, light, hex = 0xb8a888, k = 1) => {
  const c = cos(a),
    s = sin(a),
    P = u => [x + c * u * k, y + s * u * k, z];
  m.tint(3, M.sack);
  if (light) {
    m.ball([x, y, z], Math.abs(s) > 0.7 ? [0.2 * k, 0.4 * k, 0.17 * k] : [0.4 * k, 0.2 * k, 0.17 * k], 5, 1, hex, {
      low: 0.7,
    });
    return;
  }
  m.bone(
    [
      [...P(-0.42), 0.06 * k, 0.8],
      [...P(-0.3), 0.15 * k],
      [...P(0), 0.185 * k],
      [...P(0.28), 0.155 * k],
      [...P(0.4), 0.05 * k, 0.85],
    ],
    light ? 5 : 8,
    hex,
    { wide: 1.45, first: 0.4, last: 0.4 },
  );
};
export const barrelAt = (m, x, y, z, light, { k = 1, lie = 0 } = {}) => {
  const R = [
    [0, 0.27],
    [0.1, 0.305],
    [0.36, 0.345],
    [0.62, 0.305],
    [0.72, 0.27],
  ].map(([h, r]) => [h * k * 1.18, r * k]);
  m.tint(0, M.board);
  if (lie)
    m.tube(
      R.map(([h, r]) => [x + h - 0.42 * k, z + 0.34 * k, r, r]),
      light ? 6 : 11,
      0x7c5c3a,
      { y, first: -0.02, last: -0.02 },
    );
  else
    m.turned(
      R.map(([h, r], i) => [z + h, x, r, r, i ? 1 : 0.6, y]),
      light ? 6 : 12,
      0x7c5c3a,
      { top: -0.02 },
    );
  if (light) return;
  m.tint(0, M.iron);
  for (const [h, r] of [
    [0.1, 0.292],
    [0.25, 0.337],
    [0.6, 0.337],
    [0.75, 0.288],
  ])
    lie
      ? m.tube(
          [
            [x + h * k - 0.42 * k, z + 0.34 * k, r * k + 0.008, r * k + 0.008],
            [x + h * k - 0.37 * k, z + 0.34 * k, r * k + 0.01, r * k + 0.01],
          ],
          11,
          0x4a4540,
          { y, first: 0, last: 0 },
        )
      : m.turned(
          [
            [z + h * k, x, r * k + 0.008, r * k + 0.008, 1, y],
            [z + (h + 0.05) * k, x, r * k + 0.008, r * k + 0.008, 1, y],
          ],
          12,
          0x4a4540,
          { top: 0 },
        );
};
const LOAD = {
  coal(m, [a, b, w, z, h], l) {
    m.tint(0, M.coal);
    m.heap(a, -w, b, w, z + h * 0.8, 0.42, 0x302d2c, l ? { nx: 4, ny: 3 } : { nx: 11, ny: 7, lump: 0.32 });
    if (!l)
      for (let i = 0; i < 26; i++) {
        const x = a + 0.2 + (b - a - 0.4) * m.r(),
          y = (m.r() * 2 - 1) * w * 0.7,
          u = ((x - a) / (b - a)) * 2 - 1,
          v = y / w;
        m.ball(
          [x, y, z + h * 0.8 + 0.4 * pow((1 - u * u) * (1 - v * v), 0.35)],
          [0.05 + 0.05 * m.r(), 0.05 + 0.04 * m.r(), 0.05 + 0.03 * m.r()],
          4,
          2,
          0x322f2e,
          { rag: 0.5 },
        );
      }
  },
  clay(m, B, l) {
    const [a, b, w, z, h] = B;
    m.tint(3, M.coal);
    m.heap(a, -w, b, w, z + h * 0.8, 0.34, W, l ? { nx: 4, ny: 3 } : { nx: 9, ny: 6, lump: 0.22 });
  },
  sacks(m, [a, b, w, z], l) {
    let i = 0;
    for (const [lv, zz, inn] of [
      [0, z + 0.17, 0.3],
      [1, z + 0.46, 0.34],
      [2, z + 0.73, 0.62],
    ])
      for (let x = a + inn; x < b - inn * 0.7; x += l ? 0.66 : 0.47)
        for (const y of lv === 2 ? [0] : [-w * 0.5, w * 0.5])
          sackAt(
            m,
            x + (m.r() - 0.5) * 0.06,
            y + (m.r() - 0.5) * 0.07,
            zz + (m.r() - 0.5) * 0.04,
            Math.PI / 2 + (m.r() - 0.5) * 0.35,
            l,
            [0xffffff, 0xe2e2e2, 0xf0f0f0, 0xcccccc][i++ % 4],
            0.96 + 0.1 * m.r(),
          );
  },
  barrels(m, [a, b, w, z], l) {
    const dy = w * 0.5;
    for (let x = a + 0.38; x < b - 0.25; x += 0.74)
      for (const y of [-dy, dy]) barrelAt(m, x, y, z, l, { k: 0.98 + 0.06 * m.r() });
    if (!l) for (let x = a + 0.8; x < b - 0.6; x += 0.92) barrelAt(m, x, 0, z + 0.84, l, { k: 0.82, lie: 1 });
  },
  // Hay goes up and out over the sides, and hangs down from them.
  hay(m, [a, b, w, z, h], l) {
    m.tint(0, M.hay);
    const n = l ? 8 : 18,
      c = (a + b) / 2,
      L = (b - a) / 2,
      q = v => Math.sign(v) * pow(Math.abs(v), 0.55),
      rows = [
        [0.7 * h, 0.98, 0.97, 0.6],
        [h + 0.02, 1.05, 1.12, 0.8],
        [h + 0.2, 1.17, 1.33],
        [h + 0.55, 1.15, 1.3],
        [h + 0.86, 1.08, 1.16],
        [h + 1.08, 0.8, 0.8],
        [h + 1.16, 0.4, 0.4],
      ],
      R = (l ? [rows[0], rows[2], rows[4], rows[5]] : rows).map(([zz, p, r, s = 1], i) =>
        Array.from({ length: n }, (_, k) => {
          const t = ((k + 0.5) / n) * T,
            C = cos(t),
            S = sin(t),
            g = 1 + (l ? 0.05 : 0.15) * (m.r() - 0.5);
          return [
            [c + q(C) * L * p * g, q(S) * w * r * g, z + zz + (l || !i ? 0 : (m.r() - 0.5) * 0.16)],
            unit([C, S, i < 2 ? -0.2 : i * 0.22]),
            s * (0.86 + 0.14 * m.r()),
          ];
        }),
      );
    m.skin(R, 0x9e8759, { last: 0.06 });
    if (l) return;
    // Tufts and wisps, everywhere it was forked on.
    for (let i = 0; i < 120; i++) {
      const t = m.r() * T,
        u = m.r(),
        C = cos(t),
        S = sin(t),
        top = u > 0.62,
        zz = z + h + (top ? 1.0 + 0.12 * m.r() : 0.08 + u * 1.5),
        k = top ? 0.85 * m.r() : 1,
        p = [c + q(C) * L * 1.17 * k, q(S) * w * 1.33 * k * (zz > z + h + 0.7 && !top ? 0.93 : 1), zz],
        d = 0.16 + 0.2 * m.r(),
        e = 0.05 + 0.07 * m.r(),
        o = 0.1 + 0.14 * m.r();
      m.card(
        [p[0] - S * e, p[1] + C * e, p[2]],
        [p[0] + S * e, p[1] - C * e, p[2]],
        [p[0] + C * o + S * e * 0.4, p[1] + S * o, p[2] - (top ? -0.06 : d)],
        [p[0] + C * o * 1.3 - S * e * 0.4, p[1] + S * o * 1.3, p[2] - (top ? -0.02 : d * 0.85)],
        [0xac9660, 0x8c7648, 0xb8a26c, 0x967e50][i % 4],
        unit([C, S, top ? 2 : 0.5]),
      );
    }
    m.tint(0, M.plain);
    for (const x of [c - L * 0.45, c + L * 0.45])
      m.bone(
        Array.from({ length: 9 }, (_, i) => {
          const g = (i / 8) * Math.PI;
          return [x, q(cos(g)) * w * 1.33, z + h + 0.1 + q(sin(g)) * 1.06, 0.014];
        }),
        3,
        0x4c3c28,
      );
  },
  bricks(m, [a, b, w, z], l) {
    m.tint(0, M.brick);
    for (let x = a + 0.04; x < b - 0.4; x += 0.8) {
      const h = 0.5 + 0.14 * Math.floor(m.r() * 2);
      m.box(x, -w * 0.92, z, x + 0.74, w * 0.92, z + h, 0x94503a, { low: 0.7 });
      if (!l) m.box(x + 0.1, -w * 0.5, z + h, x + 0.56, w * (0.1 + 0.4 * m.r()), z + h + 0.08, 0x9c5a42);
    }
  },
  timber(m, [a, b, w, z], l) {
    m.tint(0, M.board);
    const n = l ? 4 : 9;
    for (let i = 0; i < n; i++)
      for (let k = 0; k < (l ? 1 : 3); k++) {
        const y = -w + 0.1 + ((w * 2 - 0.2) * (i + 0.5)) / n,
          zz = z + 0.08 + (l ? 0.3 : k * 0.14),
          d = () => (m.r() - 0.5) * 0.3;
        m.box(
          a - 0.2 + d(),
          y - (w / n) * 0.9,
          zz - 0.06,
          b + 0.5 + d(),
          y + (w / n) * 0.9,
          zz + (l ? 0.25 : 0.06),
          [0xb39a6c, 0xa58b5e, 0xbca67c, 0x9c8258][(i + k * 3) % 4],
        );
      }
  },
  iron(m, [a, b, w, z], l) {
    m.tint(0, M.iron);
    for (let i = 0; i < (l ? 4 : 11); i++) {
      const y = -w * 0.8 + w * 1.6 * m.r(),
        zz = z + 0.06 + 0.3 * m.r();
      m.bone(
        [
          [a + 0.1, y, zz, 0.05],
          [b + 0.3, y + (m.r() - 0.5) * 0.3, zz + 0.04, 0.05],
        ],
        l ? 3 : 5,
        [0x55504b, 0x5e463a, 0x4a4744][i % 3],
      );
    }
    if (!l) {
      m.ball([a + 0.6, 0.1, z + 0.35], [0.3, 0.32, 0.2], 8, 3, 0x46423e);
      m.turned(
        [
          [z + 0.1, b - 0.6, 0.26, 0.26],
          [z + 0.5, b - 0.6, 0.24, 0.24],
          [z + 0.5, b - 0.6, 0.16, 0.16],
          [z + 0.2, b - 0.6, 0.15, 0.15],
        ],
        10,
        0x4e4844,
      );
    }
  },
  // Cases, hampers, a bale or two under half a sheet: whatever goes to a shop.
  goods(m, [a, b, w, z], l) {
    let i = 0;
    for (let x = a + 0.05; x < b - 0.45;) {
      const L = 0.5 + 0.35 * m.r();
      for (const s of [-1, 1]) {
        const h = 0.32 + 0.4 * m.r(),
          k = i++ % 4,
          y0 = s < 0 ? -w * 0.95 : 0.03,
          y1 = s < 0 ? -0.03 : w * 0.95;
        if (k === 2) {
          m.tint(0, M.straw);
          m.box(x, y0, z, x + L - 0.05, y1, z + h, 0x8c6c42, { tx: 1.05, ty: 1.05, low: 0.7 });
        } else if (k === 3) {
          m.tint(3, M.sack);
          m.ball(
            [x + L / 2, (y0 + y1) / 2, z + h * 0.5],
            [L * 0.52, (y1 - y0) * 0.5, h * 0.6],
            l ? 6 : 9,
            l ? 2 : 4,
            W,
            { low: 0.7 },
          );
        } else {
          m.tint(0, M.board);
          m.box(x, y0, z, x + L - 0.05, y1, z + h, k ? 0x9a835e : 0x6e5c48, { low: 0.7 });
          if (!l)
            for (const u of [0.12, L - 0.22])
              m.box(x + u, y0 - 0.012, z, x + u + 0.06, y1 + 0.012, z + h + 0.012, 0x6a5438);
        }
      }
      x += L;
    }
  },
  cloth(m, [a, b, w, z], l) {
    const C = [0xb0a48c, 0x5a6474, 0x8c5a4c, 0x9a9484, 0x54604e];
    let i = 0;
    for (const [zz, inn] of [
      [z + 0.16, 0],
      [z + 0.42, 0.2],
      [z + 0.66, 0.5],
    ])
      for (let x = a + 0.18 + inn; x < b - 0.1 - inn; x += 0.3) {
        m.tint(0, M.linen);
        m.bone(
          [
            [x, -w * 0.92 + inn * 0.4, zz, 0.145, 0.9],
            [x + 0.02, w * 0.92 - inn * 0.4, zz, 0.145],
          ],
          l ? 5 : 8,
          C[(i++ * 3) % 5],
        );
      }
  },
};
export const FREIGHT = {
  coal: 'coal',
  grain: 'sacks',
  flax: 'hay',
  cloth: 'cloth',
  brick: 'bricks',
  iron: 'iron',
  castings: 'iron',
  beer: 'barrels',
  timber: 'timber',
  clay: 'clay',
  hay: 'hay',
  goods: 'goods',
}; // what each good looks like on a cart
export const CARTS = { cart, trap, waggon, van, dray };
for (const v of ['cart', 'waggon', 'dray'])
  for (const k in LOAD)
    CARTS[v + ':' + k] = l => {
      const m = new Model();
      LOAD[k](m, BED[v], l);
      return m.done();
    };
