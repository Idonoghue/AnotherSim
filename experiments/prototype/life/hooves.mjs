// Horses, cattle and sheep. Slot 1 is the coat; dark points, patches, dapple and fleece come from the material, by each
// beast's own number.
import { Model, M, LEG, SHIN, NECK, HEAD, TAIL, TRUNK } from './model.mjs';
import { man } from './figures.mjs';
const W = 0xffffff,
  DARK = 0x26201c,
  STRAP = 0x33241b;
// Legs with a knee and a hock, not posts. L: [x, y, place in the step, hind?]. thick, up: how stout, how high the body
// is over the ground. feather: long hair over the hooves.
function legs(m, light, L, up, thick, of, { feather = 0, hoof = 0x2a2622 } = {}) {
  for (const [x, y, off, hind] of L) {
    const amp = (m.duty * m.stride) / 2 / up,
      k = up * 0.5,
      t = thick;
    m.tint(1, of, 0.92);
    m.limb(LEG, [x, up], [0, 0], off, amp);
    if (light) {
      m.bone(
        [
          [x + (hind ? -0.02 : 0), y, up + 0.1, t * 1.7, 0.8],
          [x + (hind ? 0.05 : 0.01), y, k, t * 0.82, 0.9],
          [x - (hind ? 0.06 : 0), y, k * 0.72, t * 0.62],
          [x, y, 0.07, t * (feather ? 1.05 : 0.75)],
        ],
        4,
        W,
        { first: 0, last: 0 },
      );
      continue;
    }
    m.bone(
      hind
        ? [
            [x - 0.03, y * 0.8, up + 0.16, t * 2.1, 0.85],
            [x + 0.05, y * 0.95, up * 0.84, t * 1.75, 0.9],
            [x + 0.05, y, up * 0.64, t * 1.1],
            [x - 0.055, y, k, t * 0.82],
          ]
        : [
            [x - 0.02, y * 0.85, up + 0.14, t * 1.7, 0.8],
            [x, y * 0.97, up * 0.84, t * 1.25, 0.85],
            [x + 0.015, y, up * 0.62, t * 0.92],
            [x + 0.012, y, k, t * 0.8],
          ],
      7,
      W,
      { first: 0, last: 0.3, wide: 0.8 },
    );
    m.limb(SHIN, [x, up], [x, k], off, amp);
    const s = hind ? -0.055 : 0.012;
    m.bone(
      [
        [x + s, y, k + 0.03, t * 0.84],
        [x + s * 0.8, y, k * 0.8, t * 0.62],
        [x + s * 0.4, y, k * 0.42, t * 0.52],
        [x, y, 0.15, t * 0.66],
        [x + 0.015, y, 0.09, t * 0.62],
      ],
      6,
      W,
      { first: 0.2, last: 0, wide: 0.85 },
    );
    if (feather) {
      m.tint(0, M.hair);
      m.bone(
        [
          [x + s * 0.5, y, k * 0.56, t * 0.56],
          [x - 0.01, y, 0.17, t * 1.02, 0.95],
          [x + 0.01, y, 0.06, t * 1.22, 0.75],
        ],
        7,
        feather,
        { first: 0, last: 0 },
      );
    }
    m.tint(0, M.leather);
    m.bone(
      [
        [x + 0.012, y, 0.12, t * 0.68],
        [x + 0.035, y, 0.02, t * 0.95, 0.8],
      ],
      light ? 4 : 7,
      hoof,
      { first: 0, last: 0 },
    );
  }
}
const cards = (m, P, hex, len, light, side = 0) => {
  for (let i = 1; i < P.length; i++)
    for (const e of side ? [side] : [-1, 1]) {
      const [a, b] = [P[i - 1], P[i]],
        j = () => (m.r() - 0.5) * 0.05;
      m.card(
        [a[0], e * 0.012, a[1]],
        [b[0], e * 0.012, b[1]],
        [b[0] - 0.05 + j(), e * (b[2] + 0.015), b[1] - len * (0.8 + 0.4 * m.r())],
        [a[0] - 0.05 + j(), e * (a[2] + 0.015), a[1] - len * (0.8 + 0.4 * m.r())],
        hex,
        [0, e * 0.8, 0.6],
        [1, 1, 0.8, 0.8],
      );
    }
};
// heavy: a shire, broad, with feathered legs. harness: 'collar' for the road, 'saddle' for whoever rides.
export function horse(light, { heavy = 0, harness = '', rider = 0 } = {}) {
  const m = new Model({ stride: 1.78, duty: 0.64, belly: 0.62 }),
    n = light ? 6 : 12,
    k = 1.02,
    b = heavy ? 1.1 : 0.94,
    Z = P => P.map(p => p.map((v, i) => (i < 4 ? v * k * (i === 2 ? b : 1) : v))),
    H = M.horse;
  m.limb(TRUNK);
  const trunk = m.at;
  m.tint(1, H);
  const body = [
    [-1.06, 1.24, 0.09, 0.13],
    [-1.0, 1.27, 0.2, 0.25],
    [-0.84, 1.28, 0.285, 0.34],
    [-0.6, 1.25, 0.31, 0.36],
    [-0.3, 1.17, 0.31, 0.345],
    [0.02, 1.13, 0.325, 0.36],
    [0.32, 1.15, 0.315, 0.375],
    [0.55, 1.22, 0.28, 0.365],
    [0.74, 1.31, 0.2, 0.29],
    [0.86, 1.38, 0.11, 0.18],
  ];
  m.tube(Z(light ? body.filter((_, i) => i % 2 || i === 0 || i === 9) : body), n, W, { first: 0.03, last: 0.05 });
  legs(
    m,
    light,
    [
      [-0.76, -0.17, 0, 1],
      [0.55, -0.155, 0.25, 0],
      [-0.76, 0.17, 0.5, 1],
      [0.55, 0.155, 0.75, 0],
    ].map(([x, y, o, h]) => [x, y * b, o, h]),
    1.02,
    heavy ? 0.092 : 0.076,
    H,
    { feather: heavy ? 0xb0a690 : 0 },
  );
  m.limb(NECK, [0.64, 1.3], [0, 0], 0, 1.65);
  m.tint(1, H);
  const neck = [
    [0.46, 1.27, 0.16, 0.33],
    [0.66, 1.4, 0.165, 0.315],
    [0.86, 1.56, 0.13, 0.25],
    [1.02, 1.7, 0.105, 0.195],
    [1.13, 1.8, 0.09, 0.15],
  ];
  m.tube(Z(light ? [neck[0], neck[2], neck[4]] : neck), light ? 5 : 10, W, { last: 0.03 });
  m.tint(0, M.hair);
  const crest = [
    [0.47, 1.6, 0.17],
    [0.66, 1.75, 0.175],
    [0.85, 1.86, 0.15],
    [1.0, 1.93, 0.125],
    [1.13, 1.99, 0.1],
  ].map(p => p.map(v => v * k));
  cards(m, light ? [crest[0], crest[2], crest[4]] : crest, DARK, heavy ? 0.34 : 0.27, light);
  m.limb(HEAD, [0.64, 1.3], [1.13, 1.78], 0, 0.75);
  m.tint(1, H);
  const hd = [
    [1.02, 1.86, 0.075, 0.1],
    [1.1, 1.86, 0.1, 0.145],
    [1.24, 1.76, 0.1, 0.15],
    [1.38, 1.61, 0.08, 0.115],
    [1.52, 1.46, 0.066, 0.088],
    [1.62, 1.35, 0.066, 0.08],
    [1.67, 1.3, 0.045, 0.055],
  ];
  m.tube(Z(light ? [hd[0], hd[2], hd[4], hd[6]] : hd), light ? 5 : 9, W, { last: 0.02 });
  if (!light) {
    for (const e of [-1, 1])
      m.bone(
        [
          [1.07 * k, e * 0.062, 1.96 * k, 0.032],
          [1.075 * k, e * 0.078, 2.04 * k, 0.03],
          [1.1 * k, e * 0.078, 2.13 * k, 0.008],
        ],
        5,
        0xe0e0e0,
      );
    m.tint(0, M.hair);
    m.card([1.1, -0.04, 2.04], [1.1, 0.04, 2.04], [1.28, 0.025, 1.87], [1.28, -0.025, 1.87], DARK, [0.7, 0, 0.7]);
    m.tint(0, M.leather);
    for (const e of [-1, 1])
      if (harness) m.ball([1.22 * k, e * 0.105, 1.8 * k], [0.055, 0.014, 0.05], 5, 2, 0x1c1714);
      else m.ball([1.2 * k, e * 0.095, 1.81 * k], [0.02, 0.012, 0.018], 4, 1, 0x120e0c);
    if (harness) {
      for (const [x, z, r, h] of [
        [1.36, 1.63, 0.092, 0.128],
        [1.1, 1.87, 0.11, 0.155],
      ])
        m.tube(
          [
            [x, z, r, h],
            [x + 0.035, z - 0.035, r, h],
          ],
          9,
          STRAP,
          { first: 0, last: 0 },
        );
    }
  }
  m.limb(TAIL, [-1.0, 1.36], [0, 0], 0, 0.14);
  m.tint(0, M.hair);
  m.bone(
    [
      [-1.0, 0, 1.4, 0.035],
      [-1.1, 0, 1.3, 0.055],
      [-1.15, 0, 1.05, 0.078],
      [-1.13, 0, 0.78, 0.066],
      [-1.1, 0, heavy ? 0.7 : 0.55, 0.02],
    ],
    light ? 4 : 7,
    DARK,
    { wide: 0.8 },
  );
  if (harness === 'collar') {
    m.on(trunk);
    m.tint(0, M.leather);
    const C = (r, t, x, z) => {
      const R = Array.from({ length: light ? 9 : 16 }, (_, i, a = (i / (light ? 9 : 16)) * Math.PI * 2) => [
        x - sin(a) * r[1] * 0.42,
        cos(a) * r[0],
        z + sin(a) * r[1],
      ]);
      m.bone(
        [...R, R[0]].map(p => [...p, t]),
        light ? 4 : 6,
        STRAP,
        { first: 0, last: 0 },
      );
    };
    C([0.225 * b, 0.4], 0.062, 0.72, 1.4);
    if (!light) {
      m.tint(0, M.iron);
      for (const e of [-1, 1])
        m.bone(
          [
            [0.66, e * 0.2, 1.12, 0.018],
            [0.62, e * 0.275 * b, 1.4, 0.02],
            [0.5, e * 0.13, 1.76, 0.02],
            [0.47, e * 0.1, 1.88, 0.022],
          ],
          4,
          0x8a7440,
        );
    }
    m.tint(0, M.leather);
    m.tube(
      [
        [-0.16, 1.18, 0.34 * b, 0.375],
        [-0.02, 1.17, 0.345 * b, 0.385],
        [0.12, 1.17, 0.34 * b, 0.395],
      ],
      light ? 6 : 12,
      STRAP,
      { first: 0, last: 0 },
    );
    m.ball([-0.02, 0, 1.56], [0.16, 0.17, 0.07], light ? 5 : 8, 2, STRAP);
    if (!light) {
      m.tube(
        [
          [-0.8, 1.28, 0.3 * b, 0.36],
          [-0.74, 1.27, 0.305 * b, 0.365],
        ],
        11,
        STRAP,
        { first: 0, last: 0 },
      );
    }
    for (const e of [-1, 1]) {
      m.bone(
        [
          [0.68, e * 0.28 * b, 1.2, 0.022],
          [-0.1, e * 0.36 * b, 1.1, 0.02],
          [-1.35, e * 0.4, 0.98, 0.022],
        ],
        light ? 3 : 4,
        STRAP,
      );
      if (!light)
        m.bone(
          [
            [1.4, e * 0.09, 1.6, 0.008],
            [0.6, e * 0.16, 1.72, 0.009],
            [-0.02, e * 0.1, 1.63, 0.009],
            [-1.3, e * 0.1, 1.72, 0.009],
          ],
          3,
          STRAP,
        );
    }
  }
  if (rider) {
    m.on(trunk);
    m.tint(0, M.leather);
    m.turned(
      [
        [1.42, -0.04, 0.32, 0.33, 0.7],
        [1.5, -0.03, 0.3, 0.27],
        [1.56, -0.03, 0.27, 0.17],
        [1.62, -0.12, 0.13, 0.14],
      ],
      light ? 6 : 11,
      0x3c281c,
    );
    for (const e of [-1, 1]) {
      m.tint(2, M.wool);
      m.bone(
        [
          [-0.08, e * 0.1, 1.66, 0.1],
          [0.16, e * 0.3, 1.55, 0.092],
          [0.26, e * 0.37, 1.4, 0.075],
          [0.14, e * 0.4, 1.12, 0.058],
        ],
        light ? 4 : 7,
        W,
        { last: 0.1 },
      );
      m.tint(0, M.leather);
      m.bone(
        [
          [0.2, e * 0.39, 1.24, 0.066],
          [0.12, e * 0.4, 0.98, 0.056],
          [0.1, e * 0.4, 0.9, 0.05],
          [0.26, e * 0.41, 0.87, 0.035],
        ],
        light ? 4 : 6,
        0x2a201a,
      );
      m.tint(1, M.wool);
      m.bone(
        [
          [-0.05, e * 0.2, 2.13, 0.062],
          [-0.02, e * 0.28, 1.92, 0.058],
          [0.28, e * 0.09, 1.83, 0.044],
        ],
        light ? 4 : 6,
        W,
      );
    }
    m.turned(
      [
        [1.56, -0.12, 0.24, 0.24, 0.8],
        [1.68, -0.08, 0.165, 0.19],
        [1.85, -0.05, 0.135, 0.175],
        [2.03, -0.04, 0.145, 0.205],
        [2.15, -0.05, 0.1, 0.17],
        [2.2, -0.05, 0.06, 0.08],
      ],
      light ? 6 : 12,
      W,
    );
    hat(m, light);
  }
  return m.done();
}
import { headOn, hatOn } from './figures.mjs';
import { cos, sin } from '../core/sums.mjs';
const hat = (m, light) => {
  headOn(m, 2.335, light, { x: -0.04, shade: 0.72 });
  m.dark = 1;
  hatOn(m, 'bowler', 2.34, light, -0.04);
};

export function cow(light) {
  const m = new Model({ stride: 1.5, duty: 0.66, belly: 0.5 }),
    n = light ? 6 : 12,
    C = M.cattle;
  m.limb(TRUNK);
  m.tint(1, C);
  const B = [
    [-1.05, 1.14, 0.1, 0.13],
    [-1.0, 1.16, 0.22, 0.24],
    [-0.86, 1.14, 0.295, 0.315],
    [-0.6, 1.06, 0.3, 0.355],
    [-0.25, 0.99, 0.345, 0.4],
    [0.08, 0.98, 0.35, 0.4],
    [0.38, 1.02, 0.3, 0.375],
    [0.6, 1.07, 0.235, 0.33],
    [0.74, 1.1, 0.16, 0.25],
  ];
  m.tube(light ? [B[0], B[2], B[4], B[6], B[8]] : B, n, W);
  if (!light) {
    for (const e of [-1, 1]) m.ball([-0.93, e * 0.2, 1.36], [0.09, 0.06, 0.05], 5, 2, W);
    m.tint(0, M.skin);
    m.ball([-0.52, 0, 0.66], [0.19, 0.14, 0.13], 8, 3, 0xb08a7c, { low: 0.7 });
    for (const x of [-0.6, -0.46])
      for (const e of [-0.07, 0.07])
        m.bone(
          [
            [x, e, 0.57, 0.022],
            [x, e, 0.49, 0.014],
          ],
          4,
          0xa87c70,
        );
  }
  legs(
    m,
    light,
    [
      [-0.8, -0.18, 0, 1],
      [0.48, -0.16, 0.25, 0],
      [-0.8, 0.18, 0.5, 1],
      [0.48, 0.16, 0.75, 0],
    ],
    0.84,
    0.072,
    C,
  );
  m.limb(NECK, [0.62, 1.12], [0, 0], 0, 1.05);
  m.tint(1, C);
  const N = [
    [0.5, 1.06, 0.2, 0.3],
    [0.74, 1.1, 0.17, 0.265],
    [0.92, 1.17, 0.14, 0.205],
    [1.05, 1.23, 0.12, 0.155],
  ];
  m.tube(light ? [N[0], N[3]] : N, light ? 5 : 9, W);
  if (!light)
    m.bone(
      [
        [0.62, 0, 0.8, 0.05],
        [0.86, 0, 0.92, 0.035],
        [1, 0, 1.05, 0.02],
      ],
      4,
      W,
      { wide: 0.4 },
    );
  m.limb(HEAD, [0.62, 1.12], [1.04, 1.22], 0, 0.1);
  m.tint(1, C);
  m.tube(
    [
      [0.97, 1.3, 0.085, 0.09],
      [1.06, 1.29, 0.118, 0.125],
      [1.18, 1.19, 0.1, 0.115],
      [1.3, 1.08, 0.078, 0.09],
      [1.38, 1.01, 0.075, 0.078],
    ],
    light ? 5 : 9,
    W,
    { last: 0.02 },
  );
  if (!light) {
    m.tint(0, M.skin);
    m.ball([1.385, 0, 1.0], [0.045, 0.07, 0.055], 7, 3, 0x7a6058);
    for (const e of [-1, 1]) {
      m.tint(0, M.plain);
      m.bone(
        [
          [1.04, e * 0.08, 1.39, 0.028],
          [1.06, e * 0.19, 1.42, 0.024],
          [1.14, e * 0.25, 1.49, 0.008],
        ],
        5,
        0xc0b498,
      );
      m.tint(1, C);
      m.bone(
        [
          [1.0, e * 0.1, 1.33, 0.03],
          [0.98, e * 0.2, 1.31, 0.042],
          [0.97, e * 0.28, 1.27, 0.012],
        ],
        5,
        0xd8d8d8,
        { wide: 0.5 },
      );
    }
  }
  m.limb(TAIL, [-1.04, 1.26], [0, 0], 0, 0.2);
  m.tint(1, C);
  m.bone(
    [
      [-1.03, 0, 1.3, 0.032],
      [-1.1, 0, 1.18, 0.024],
      [-1.11, 0, 0.74, 0.016],
    ],
    light ? 3 : 5,
    0xc8c8c8,
  );
  m.tint(0, M.hair);
  m.bone(
    [
      [-1.11, 0, 0.76, 0.02],
      [-1.11, 0, 0.6, 0.042],
      [-1.1, 0, 0.46, 0.01],
    ],
    light ? 3 : 5,
    0x4a3a2c,
  );
  return m.done();
}
// A round of wool on thin legs. The fleece is ragged, so no two sides of it are the same.
export function sheep(light) {
  const m = new Model({ stride: 0.8, duty: 0.64, belly: 0.24 }),
    n = light ? 6 : 13,
    F = 0x352e28;
  m.limb(TRUNK);
  m.tint(1, M.fleece);
  const B = [
    [-0.55, 0.6, 0.1, 0.11],
    [-0.5, 0.61, 0.19, 0.2],
    [-0.36, 0.6, 0.25, 0.255],
    [-0.12, 0.58, 0.275, 0.28],
    [0.12, 0.59, 0.265, 0.275],
    [0.3, 0.62, 0.215, 0.235],
    [0.42, 0.66, 0.13, 0.16],
  ];
  m.tube(light ? [B[0], B[2], B[4], B[6]] : B, n, W, { rag: light ? 0.08 : 0.14 });
  legs(
    m,
    light,
    [
      [-0.33, -0.125, 0, 1],
      [0.24, -0.115, 0.25, 0],
      [-0.33, 0.125, 0.5, 1],
      [0.24, 0.115, 0.75, 0],
    ],
    0.4,
    0.036,
    M.fleece,
  );
  m.limb(NECK, [0.34, 0.62], [0, 0], 0, 1);
  m.tint(1, M.fleece);
  m.tube(
    [
      [0.26, 0.62, 0.14, 0.17],
      [0.4, 0.72, 0.12, 0.14],
      [0.5, 0.8, 0.085, 0.1],
    ],
    light ? 5 : 9,
    W,
    { rag: 0.12 },
  );
  m.limb(HEAD, [0.34, 0.62], [0.5, 0.78], 0, 0.1);
  m.tint(0, M.plain);
  m.tube(
    [
      [0.45, 0.87, 0.05, 0.06],
      [0.52, 0.85, 0.068, 0.078],
      [0.63, 0.77, 0.055, 0.065],
      [0.73, 0.68, 0.042, 0.046],
    ],
    light ? 5 : 8,
    F,
  );
  if (!light)
    for (const e of [-1, 1])
      m.bone(
        [
          [0.5, e * 0.05, 0.88, 0.018],
          [0.49, e * 0.12, 0.87, 0.026],
          [0.48, e * 0.17, 0.84, 0.008],
        ],
        4,
        F,
        { wide: 0.5 },
      );
  m.tint(1, M.fleece);
  m.bone(
    [
      [-0.53, 0, 0.66, 0.035],
      [-0.58, 0, 0.5, 0.03],
    ],
    light ? 3 : 5,
    W,
  );
  return m.done();
}
export const BEASTS = {
  horse: l => horse(l),
  shire: l => horse(l, { heavy: 1, harness: 'collar' }),
  cob: l => horse(l, { harness: 'collar' }),
  ridden: l => horse(l, { rider: 1 }),
  cow,
  sheep,
};
