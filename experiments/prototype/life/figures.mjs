// People of 1904, a dozen and more sorts of them. At 9 pixels a metre a man is 16 pixels high, so what tells one from
// another is his outline, how he carries himself, and light against dark.
// Slot 1 is the upper half, 2 the lower, 3 whatever else has a colour of its own: a shawl, a waistcoat, an apron, a
// pinafore. Hair, hats and faces differ by themselves, from one person to the next.
import { Model, M, T, LEG, SHIN, ARM, SKIRT, TRUNK, WHEEL } from './model.mjs';
import { cos, pow, sin } from '../core/sums.mjs';
const SKIN = 0xb98c70,
  BOOT = 0x2c2520,
  HAIR = 0x5a4230,
  DARK = 0x26221f,
  W = 0xffffff;

// Trousers a little too long over heavy boots. knee: how far they are bent when he stands; wide: how loose.
function legs(m, hip, light, { wide = 1, breeches = 0, gait = 1 } = {}) {
  for (const [y, off] of [
    [-0.092, 0],
    [0.092, 0.5],
  ]) {
    const amp = ((m.duty * m.stride) / 2 / hip) * gait,
      k = hip * 0.52,
      w = (wide * hip) / 0.88;
    m.tint(2, M.wool, 0.82);
    m.limb(LEG, [0, hip], [0, 0], off, amp);
    if (light) {
      m.bone(
        [
          [0, y, hip + 0.02, 0.092 * w, 0.55],
          [0.015, y, k, 0.078 * w, 0.85],
          [-0.01, y, 0.06, 0.07 * w, 0.8],
        ],
        4,
        W,
        { first: 0, last: 0 },
      );
      m.tint(0, M.leather);
      m.ball([0.045, y, 0.05], [0.13, 0.055, 0.055], 4, 1, BOOT);
      continue;
    }
    m.bone(
      [
        [-0.005, y * 0.9, hip + 0.05, 0.098 * w, 0.5],
        [0.012, y, hip * 0.76, 0.088 * w, 0.8],
        [0.02, y, k - 0.02, 0.07 * w, 1],
      ],
      7,
      W,
      { first: 0, last: 0.3 },
    );
    m.limb(SHIN, [0, hip], [0, k], off, amp);
    if (breeches) {
      m.tint(0, M.wool);
      m.bone(
        [
          [0.015, y, k + 0.02, 0.062],
          [-0.012, y, k * 0.6, 0.056],
          [-0.005, y, 0.09, 0.04],
        ],
        6,
        0x3a3634,
        { first: 0, last: 0 },
      );
    } else
      m.bone(
        [
          [0.018, y, k + 0.03, 0.07 * w],
          [-0.01, y, k * 0.55, 0.064 * w],
          [0, y, 0.12, 0.072 * w, 0.8],
          [0.012, y, 0.075, 0.074 * w, 0.6],
        ],
        7,
        W,
        { first: 0.2, last: 0 },
      );
    m.tint(0, M.leather);
    m.bone(
      [
        [-0.075, y, 0.055, 0.048, 0.7],
        [0.02, y, 0.062, 0.056],
        [0.13, y * 1.12, 0.045, 0.05],
        [0.17, y * 1.14, 0.036, 0.03],
      ],
      6,
      BOOT,
      { first: 0.4, last: 0.4 },
    );
  }
  m.tint(0, M.plain);
}
// Two arms that hang a little bent. kind: 'sleeve' (coat or blouse), 'rolled' (bare from the elbow), 'puff' (full at
// the shoulder). hold: one is kept still, for what it carries.
function arms(m, z, w, light, { len = 0.58, kind = 'sleeve', thick = 1, hold = 0, both = 0 } = {}) {
  const trunk = m.at;
  for (const s of [-1, 1]) {
    const still = both || hold === s,
      y = s * w,
      S = [0, y, z],
      q = still
        ? both
          ? [
              [0.16, y * 0.98, z - len * 0.46],
              [0.42, y * 0.8, z - len * 0.62],
            ]
          : [
              [-0.06, y * 1.32, z - len * 0.42],
              [0.13, y * 1.26, z - len * 0.74],
            ]
        : [
            [-0.035, y * 1.17, z - len * 0.5],
            [0.05, y * 1.14, z - len * 0.96],
          ];
    if (still) m.on(trunk);
    else m.limb(ARM, [0, 0.9], [0, z], s < 0 ? 0.5 : 0, 0.42, s);
    const a = 0.058 * thick,
      up = kind === 'puff' ? 0.088 : a * 1.18;
    m.tint(1, M.wool, 1);
    if (light) {
      m.bone(
        [
          [...S, up, 0.9],
          [...q[0], a, 0.8],
          [...q[1], a * 0.85, 0.9],
        ],
        4,
        W,
      );
      continue;
    }
    m.bone(
      [
        [S[0], y * 0.92, z + 0.015, a * 0.9],
        [S[0] - 0.01, y * 1.06, z - len * 0.16, up],
        [...q[0], a, 0.85],
      ],
      7,
      W,
      { first: 0.5, last: 0.2 },
    );
    if (kind === 'rolled') {
      m.bone(
        [
          [q[0][0], q[0][1], q[0][2] + 0.03, a * 1.12],
          [q[0][0] + 0.01, q[0][1], q[0][2] - 0.02, a * 1.1],
        ],
        7,
        W,
      );
      m.tint(0, M.skin);
    }
    m.bone(
      [
        [...q[0], a * (kind === 'rolled' ? 0.82 : 1)],
        [...q[1], a * 0.78, 0.95],
      ],
      6,
      kind === 'rolled' ? SKIN : W,
      { first: 0.2, last: 0.1 },
    );
    m.tint(0, M.skin);
    m.ball([q[1][0] + 0.018, q[1][1], q[1][2] - 0.045], [0.036, 0.026, 0.055], 5, 2, SKIN);
  }
  m.on(trunk).tint(0, M.plain);
}
// A face under a brim lies in shade. back: hair behind and above; bun: gathered up.
function head(m, z, light, { x = 0, k = 1, shade = 0.75, beard = 0, bun = 0, hair = 1, long = 0 } = {}) {
  const c = [x + 0.012, 0, z];
  m.tint(0, M.skin);
  if (!light)
    m.bone(
      [
        [x - 0.012, 0, z - 0.2 * k, 0.055 * k, 0.6],
        [x, 0, z - 0.06 * k, 0.05 * k, 0.55],
      ],
      6,
      SKIN,
      { first: 0, last: 0 },
    );
  m.ball(c, [0.094 * k, 0.076 * k, 0.118 * k], light ? 5 : 9, light ? 2 : 5, SKIN, { ao: shade, low: 0.95 });
  if (!light)
    m.bone(
      [
        [c[0] + 0.085 * k, 0, z + 0.012 * k, 0.015 * k, 1],
        [c[0] + 0.108 * k, 0, z - 0.018 * k, 0.018 * k, 1],
      ],
      4,
      SKIN,
    );
  m.tint(0, M.hair);
  if (hair)
    m.ball([x - 0.026 * k, 0, z + 0.024 * k], [0.094 * k, 0.087 * k, 0.112 * k], light ? 5 : 8, light ? 2 : 4, HAIR, {
      ao: 1,
      low: 0.7,
    });
  if (beard) m.ball([x + 0.058, 0, z - 0.085], [0.062, 0.062, 0.085], light ? 4 : 7, 3, beard);
  if (bun) m.ball([x - 0.075, 0, z + 0.1], [0.07, 0.068, 0.055], light ? 4 : 7, 3, HAIR);
  if (long)
    m.bone(
      [
        [x - 0.06, 0, z + 0.02, 0.07],
        [x - 0.1, 0, z - 0.16, 0.075],
        [x - 0.1, 0, z - 0.3, 0.03],
      ],
      light ? 4 : 6,
      HAIR,
      { wide: 1.25 },
    );
}
const HATS = {
  cap(m, z, l, x) {
    m.tint(2, M.check, 0.8);
    m.turned(
      [
        [z + 0.055, x + 0.012, 0.104, 0.092, 0.7],
        [z + 0.082, x + 0.008, 0.138, 0.122],
        [z + 0.112, x - 0.006, 0.128, 0.118],
        [z + 0.132, x - 0.018, 0.06, 0.06],
      ],
      l ? 6 : 11,
      0xd8d8d8,
    );
    m.tint(0, M.leather);
    m.turned(
      [
        [z + 0.05, x + 0.055, 0.1, 0.083, 0.8],
        [z + 0.066, x + 0.035, 0.1, 0.083],
      ],
      l ? 5 : 9,
      0x2a2622,
    );
  },
  bowler(m, z, l, x) {
    m.tint(0, M.felt);
    m.turned(
      [
        [z + 0.052, x, 0.15, 0.122, 0.5],
        [z + 0.05, x, 0.163, 0.132],
        [z + 0.068, x, 0.158, 0.137],
        [z + 0.066, x, 0.108, 0.095, 0.75],
        [z + 0.15, x, 0.104, 0.092],
        [z + 0.19, x, 0.074, 0.066],
        [z + 0.205, x, 0.03, 0.028],
      ],
      l ? 7 : 13,
      0x74685a,
    );
  },
  topper(m, z, l, x) {
    m.tint(0, M.felt);
    m.turned(
      [
        [z + 0.052, x, 0.15, 0.122, 0.5],
        [z + 0.05, x, 0.16, 0.13],
        [z + 0.068, x, 0.155, 0.135],
        [z + 0.066, x, 0.1, 0.088, 0.75],
        [z + 0.2, x, 0.096, 0.085],
        [z + 0.285, x, 0.105, 0.094],
        [z + 0.29, x, 0.09, 0.08],
      ],
      l ? 7 : 13,
      0x1c1a1b,
    );
  },
  soft(m, z, l, x) {
    m.tint(0, M.felt);
    m.turned(
      [
        [z + 0.045, x + 0.01, 0.17, 0.15, 0.5],
        [z + 0.036, x + 0.01, 0.185, 0.162],
        [z + 0.06, x, 0.17, 0.155],
        [z + 0.066, x, 0.11, 0.098, 0.7],
        [z + 0.145, x - 0.005, 0.1, 0.082],
        [z + 0.165, x - 0.01, 0.055, 0.038],
      ],
      l ? 7 : 12,
      0x8a7858,
      { rag: 0.07 },
    );
  },
  straw(m, z, l, x) {
    m.tint(0, M.straw);
    m.turned(
      [
        [z + 0.042, x + 0.01, 0.2, 0.18, 0.5],
        [z + 0.03, x + 0.01, 0.218, 0.196],
        [z + 0.058, x, 0.2, 0.18],
        [z + 0.066, x, 0.112, 0.1, 0.75],
        [z + 0.15, x - 0.005, 0.098, 0.082],
        [z + 0.168, x - 0.01, 0.055, 0.045],
      ],
      l ? 7 : 13,
      0xb89c62,
      { rag: 0.06 },
    );
  },
  helmet(m, z, l, x) {
    m.tint(0, M.felt);
    m.turned(
      [
        [z + 0.035, x + 0.012, 0.14, 0.118, 0.6],
        [z + 0.05, x + 0.008, 0.13, 0.112],
        [z + 0.08, x, 0.112, 0.1],
        [z + 0.16, x, 0.1, 0.09],
        [z + 0.22, x, 0.06, 0.055],
        [z + 0.25, x, 0.022, 0.022],
      ],
      l ? 7 : 11,
      0x1f2430,
    );
  },
  boater(m, z, l, x) {
    m.tint(0, M.straw);
    m.turned(
      [
        [z + 0.078, x + 0.012, 0.195, 0.18, 0.5],
        [z + 0.076, x + 0.012, 0.205, 0.19],
        [z + 0.092, x + 0.012, 0.203, 0.188],
        [z + 0.094, x, 0.112, 0.102, 0.8],
        [z + 0.165, x, 0.108, 0.098],
        [z + 0.17, x, 0.09, 0.08],
      ],
      l ? 7 : 13,
      0xc2a76e,
    );
    if (!l) {
      m.tint(3, M.plain);
      m.turned(
        [
          [z + 0.096, x, 0.117, 0.107],
          [z + 0.132, x, 0.114, 0.104],
        ],
        12,
        0xb0b0b0,
        { top: 0 },
      );
    }
  },
  bonnet(m, z, l, x) {
    m.tint(3, M.wool, 0.9);
    m.ball([x - 0.03, 0, z + 0.03], [0.128, 0.122, 0.142], l ? 6 : 10, l ? 3 : 5, 0xbababa);
    m.turned(
      [
        [z - 0.07, x + 0.02, 0.07, 0.105, 0.7],
        [z + 0.07, x + 0.065, 0.1, 0.125],
        [z + 0.135, x + 0.03, 0.09, 0.1],
      ],
      l ? 6 : 10,
      0xa8a8a8,
    );
  },
};
// coat: 'jacket' | 'waistcoat' | 'long' | 'frock' | 'apron'. broad: 1 is anybody. bent: how far he stoops. load: 'sack'
// on the shoulder, 'stick', 'stickold'
export function man(
  light,
  {
    hat = 'cap',
    coat = 'jacket',
    broad = 1,
    belly = 0,
    bent = 0,
    beard = 0,
    load = '',
    arm = 'sleeve',
    scarf = 0,
    wide = 1,
    stride = 1.36,
  } = {},
) {
  const m = new Model({ stride }),
    hip = 0.87,
    n = light ? 6 : 12,
    stoop = p =>
      p[2] > 0.8 ? [p[0] + pow(p[2] - 0.8, 1.35) * bent, p[1], p[2] - pow(p[2] - 0.8, 1.6) * bent * 0.32] : p,
    b = broad;
  legs(m, hip, light, { wide, gait: bent ? 0.75 : 1 });
  m.limb(TRUNK, [0, 0.9]);
  const trunk = m.at;
  if (bent) m.warp = stoop;
  const waist = 0.13 + belly,
    long = coat === 'long' || coat === 'frock',
    hem = coat === 'frock' ? 0.5 : long ? 0.62 : coat === 'jacket' ? 0.74 : 0.82;
  m.tint(coat === 'waistcoat' || coat === 'apron' ? 3 : 1, coat === 'frock' ? M.felt : M.wool);
  const body = [
    [hem, -0.01, (long ? 0.18 : 0.158) * b, (long ? 0.222 : 0.198) * b, 0.72],
    [0.9, 0, 0.148 * b + belly * 0.5, 0.184 * b],
    [1.03, 0.008 + belly * 0.5, waist * b, 0.172 * b, 0.9],
    [1.2, 0.016, 0.148 * b, 0.202 * b],
    [1.33, 0.004, 0.132 * b, 0.212 * b],
    [1.41, -0.008, 0.098 * b, 0.168 * b],
    [1.462, -0.008, 0.062, 0.082, 0.8],
  ];
  m.turned(light ? [body[0], body[2], body[4], body[6]] : body, n, W, {
    fold: long ? [5, 0.05] : undefined,
    bottom: light ? 0 : -0.02,
  });
  if (coat === 'waistcoat' || coat === 'apron') {
    /* shirt at the shoulders and the neck */ m.tint(1, M.linen);
    m.turned(
      [
        [1.3, 0.003, 0.139 * b, 0.219 * b],
        [1.41, -0.008, 0.1 * b, 0.172 * b],
        [1.47, -0.008, 0.062, 0.08],
      ],
      n,
      W,
      { top: 0 },
    );
  }
  if (coat !== 'apron') {
    m.tint(0, M.linen);
    m.turned(
      [
        [1.438, 0.004, 0.074, 0.088, 0.9],
        [1.482, 0.002, 0.064, 0.07],
      ],
      light ? 5 : 10,
      0xc8bfab,
      { top: 0 },
    );
  } // a collar, which finds you the head
  if (!light) {
    // what shows down the front: shirt and collar, a waistcoat's edge, buttons
    const at = (z, y) => {
      const t = z > 1.4 ? 0.1 : z > 1.2 ? 0.152 : 0.15;
      return [t * b + (z < 1.15 ? belly : 0) - Math.abs(y) * 0.35 + 0.006, y, z];
    };
    m.tint(0, M.linen, 0.95);
    m.tri(at(1.18, 0), at(1.45, 0.055), at(1.45, -0.055), 0xb0a793, [0.9, 0, 0.4], [0.8, 0.4, 0.4], [0.8, -0.4, 0.4]);
    if (scarf) {
      m.tint(0, M.linen);
      m.bone(
        [
          [0.07, -0.06, 1.455, 0.03],
          [0.105, 0, 1.43, 0.036],
          [0.07, 0.06, 1.455, 0.03],
        ],
        5,
        scarf,
      );
      m.bone(
        [
          [0.105, 0, 1.43, 0.034],
          [0.15, 0.02, 1.33, 0.018],
        ],
        4,
        scarf,
      );
    } else {
      m.tint(0, M.felt);
      m.bone(
        [
          [0.105, 0, 1.43, 0.02],
          [0.158, 0, 1.24, 0.016],
        ],
        4,
        0x2a2630,
      );
    }
    if (coat === 'jacket' || long) {
      m.tint(1, M.wool, 0.7);
      for (const s of [-1, 1])
        m.bone(
          [
            [0.1 * b, s * 0.066, 1.43, 0.02],
            [0.158 * b, s * 0.034, 1.27, 0.026],
            [0.166 * b + belly, s * 0.008, 1.12, 0.012],
          ],
          4,
          0xe0e0e0,
          { wide: 1.4 },
        );
    }
  }
  if (coat === 'apron') {
    m.tint(0, M.linen);
    m.turned(
      [
        [0.36, 0, 0.22, 0.2, 0.75],
        [0.7, 0, 0.19, 0.2, 0.9],
        [0.98, 0, 0.158 * b + belly, 0.19 * b],
        [1.26, 0.012, 0.168 * b, 0.15],
      ],
      light ? 4 : 8,
      0xbdb39e,
      { arc: [-1.25, 1.25], top: 0, fold: [6, 0.06] },
    );
  }
  head(m, 1.595, light, { shade: hat ? 0.72 : 1, beard, hair: 1 });
  HATS[hat]?.(m, 1.6, light, 0);
  m.on(trunk);
  if (coat === 'waistcoat' || coat === 'apron') {
    /* sleeves of the shirt */
  }
  arms(m, 1.395, 0.205 * b, light, { kind: arm, thick: b, hold: load === 'sack' || load === 'hod' ? -1 : 0 });
  if (load === 'sack') {
    m.tint(0, M.sack);
    m.bone(
      [
        [-0.36, -0.1, 1.42, 0.05, 0.8],
        [-0.26, -0.13, 1.49, 0.155, 0.85],
        [0, -0.17, 1.585, 0.175],
        [0.24, -0.18, 1.57, 0.15],
        [0.36, -0.17, 1.52, 0.06],
      ],
      light ? 5 : 9,
      0xb8a888,
      { wide: 1.12 },
    );
  }
  // A hod: a trough on a pole, bricks in it.
  if (load === 'hod') {
    m.tint(0, M.board);
    m.bone(
      [
        [0.18, -0.2, 0.75, 0.022],
        [-0.02, -0.22, 1.62, 0.022],
      ],
      4,
      0x9a8260,
    );
    m.quad([-0.3, -0.42, 1.78], [0.22, -0.42, 1.72], [0.2, -0.22, 1.56], [-0.32, -0.22, 1.62], 0x9a8260, null, null);
    m.quad([-0.32, -0.22, 1.62], [0.2, -0.22, 1.56], [0.22, -0.02, 1.72], [-0.3, -0.02, 1.78], 0x8a7454);
    m.tint(0, M.brick);
    for (let i = 0; i < 3; i++)
      m.box(-0.27 + i * 0.16, -0.35, 1.66, -0.14 + i * 0.16, -0.09, 1.86 + 0.03 * (i % 2), 0x94503a);
  }
  if (load.startsWith('stick')) {
    const old = load === 'stickold';
    m.on(trunk);
    m.limb(ARM, [0, 0.9], [0, 1.395], 0.5, old ? 0.25 : 0.42, -1);
    m.tint(0, M.board);
    m.bone(
      [
        [0.06, -0.25, 0.85, 0.014],
        [old ? 0.24 : 0.1, -0.27, -0.02, 0.012],
      ],
      3,
      0x4a3424,
    );
    m.bone(
      [
        [0.06, -0.25, 0.85, 0.015],
        [0.02, -0.25, 0.875, 0.015],
      ],
      3,
      0x4a3424,
    );
  }
  m.warp = null;
  return m.done();
}
// A long skirt that swings, over boots that show at every step. shawl: 'shoulders' or 'head'. basket: on the hip. pram:
// pushed along.
export function woman(
  light,
  { hat = '', shawl = '', apron = 0, basket = 0, broad = 1, sleeve = 'sleeve', cape = 0, pram = 0, bent = 0 } = {},
) {
  const m = new Model({ stride: 1.16 }),
    n = light ? 7 : 14,
    b = broad,
    hip = 0.9,
    stoop = p =>
      p[2] > 0.8 ? [p[0] + pow(p[2] - 0.8, 1.35) * bent, p[1], p[2] - pow(p[2] - 0.8, 1.6) * bent * 0.3] : p;
  for (const [y, off] of [
    [-0.07, 0],
    [0.07, 0.5],
  ]) {
    m.tint(0, M.leather, 0.6);
    m.limb(LEG, [0, hip], [0, 0], off, (m.duty * m.stride) / 2 / hip);
    m.bone(
      [
        [-0.07, y, 0.06, 0.04],
        [0.05, y, 0.055, 0.045],
        [0.15, y, 0.035, 0.026],
      ],
      light ? 3 : 5,
      BOOT,
    );
  }
  m.limb(SKIRT, [0, 0.98], [0, 0.04], 0, 0.085);
  m.tint(2, M.skirt);
  const S = [
    [0.045, -0.035, 0.315 * b, 0.285 * b, 0.62],
    [0.14, -0.03, 0.285 * b, 0.265 * b, 0.8],
    [0.38, -0.022, 0.228 * b, 0.226 * b],
    [0.64, -0.014, 0.19 * b, 0.2 * b],
    [0.84, -0.01, 0.162 * b, 0.18 * b],
    [0.97, 0, 0.112 * b, 0.138 * b, 0.8],
    [1.02, 0, 0.098 * b, 0.124 * b, 0.7],
  ];
  m.turned(light ? [S[0], S[2], S[4], S[6]] : S, n, W, { top: 0, fold: [7, 0.085], bottom: light ? 0 : -0.01 });
  if (apron) {
    m.tint(apron === 2 ? 3 : 0, M.linen, 0.97);
    m.turned(
      [
        [0.2, -0.025, 0.286 * b, 0.27 * b, 0.8],
        [0.6, -0.012, 0.212 * b, 0.216 * b],
        [0.86, -0.004, 0.178 * b, 0.19 * b],
        [1.0, 0, 0.115 * b, 0.138 * b],
      ],
      light ? 4 : 8,
      apron === 2 ? 0xe8e8e8 : 0xc2b8a2,
      { arc: [-1.15, 1.15], top: 0, fold: [8, 0.05] },
    );
  }
  m.limb(TRUNK, [0, 0.95]);
  const trunk = m.at;
  if (bent) m.warp = stoop;
  m.tint(1, sleeve === 'puff' ? M.linen : M.wool);
  const B = [
    [0.985, 0, 0.1 * b, 0.127 * b, 0.7],
    [1.1, 0.014, 0.118 * b, 0.142 * b],
    [1.22, 0.034, 0.14 * b, 0.165 * b],
    [1.31, 0.012, 0.118 * b, 0.178 * b],
    [1.375, -0.004, 0.08 * b, 0.13 * b],
    [1.425, -0.006, 0.05, 0.056, 0.7],
  ];
  m.turned(light ? [B[0], B[2], B[3], B[5]] : B, n, W);
  if (shawl) {
    m.tint(3, M.check);
    m.turned(
      [
        [0.93, -0.075, 0.19 * b, 0.235 * b, 0.75],
        [1.08, -0.035, 0.195 * b, 0.262 * b],
        [1.24, -0.01, 0.182 * b, 0.25 * b],
        [1.36, -0.012, 0.125 * b, 0.18 * b],
        [1.425, -0.015, 0.075, 0.085, 0.8],
      ],
      light ? 7 : 13,
      W,
      { fold: [6, 0.11], rag: light ? 0 : 0.04, bottom: light ? 0 : -0.02 },
    );
    if (!light)
      m.card(
        [-0.27, -0.1, 0.98],
        [-0.27, 0.1, 0.98],
        [-0.2, 0.02, 0.68],
        [-0.2, -0.02, 0.68],
        0xe0e0e0,
        [-0.9, 0, 0.2],
        [1, 1, 0.8, 0.8],
      );
  }
  if (cape) {
    m.tint(1, M.wool);
    m.turned(
      [
        [0.8, -0.03, 0.215 * b, 0.275 * b, 0.75],
        [1.05, -0.01, 0.205 * b, 0.272 * b],
        [1.27, 0, 0.17 * b, 0.24 * b],
        [1.38, -0.006, 0.105 * b, 0.16 * b],
        [1.43, -0.008, 0.06, 0.07, 0.8],
      ],
      light ? 7 : 13,
      0xd8d8d8,
      { fold: [7, 0.07], bottom: light ? 0 : -0.02 },
    );
  }
  if (shawl === 'head') {
    head(m, 1.535, light, { shade: 0.55, hair: 0 });
    m.tint(3, M.check);
    m.ball([-0.036, 0, 1.56], [0.112, 0.108, 0.142], light ? 6 : 11, light ? 3 : 5, W, { low: 0.7 });
    m.turned(
      [
        [1.36, -0.03, 0.12, 0.17],
        [1.46, -0.045, 0.09, 0.115, 0.85],
        [1.56, -0.045, 0.105, 0.108],
      ],
      light ? 6 : 11,
      W,
      { top: 0 },
    );
  } else {
    head(m, 1.535, light, { shade: hat ? 0.72 : 1, bun: hat !== 'bonnet' });
    HATS[hat]?.(m, 1.535, light, 0);
  }
  m.on(trunk);
  arms(m, 1.345, (shawl || cape ? 0.2 : 0.182) * b, light, {
    len: 0.54,
    kind: sleeve,
    thick: b * 0.92,
    hold: basket ? 1 : 0,
    both: pram,
  });
  if (!light && !shawl && !cape) {
    m.tint(0, M.linen);
    m.bone(
      [
        [0.06, 0, 1.425, 0.026],
        [-0.05, 0.04, 1.44, 0.02],
        [-0.05, -0.04, 1.44, 0.02],
        [0.06, 0, 1.425, 0.026],
      ],
      4,
      0xb0a793,
    );
  }
  if (basket) {
    const y = 0.34 * b;
    m.on(trunk);
    m.tint(0, M.straw);
    m.turned(
      [
        [0.86, 0.1, 0.13, 0.1, 0.7, y],
        [0.93, 0.1, 0.165, 0.125, 0.9, y],
        [1.0, 0.1, 0.185, 0.14, 1, y],
        [1.005, 0.1, 0.15, 0.11, 0.45, y],
      ],
      light ? 6 : 11,
      0x9a7a4c,
      { top: 0 },
    );
    if (!light)
      m.bone(
        [
          [-0.07, y, 1, 0.012],
          [0.02, y, 1.16, 0.013],
          [0.18, y, 1.16, 0.013],
          [0.27, y, 1, 0.012],
        ],
        4,
        0x7c6040,
      );
    m.tint(0, M.linen);
    m.ball([0.1, y, 0.985], [0.145, 0.108, 0.055], light ? 5 : 8, 2, 0xa2977e, { rag: 0.1 });
  }
  if (pram) {
    m.warp = null;
    m.on(0);
    const X = 0.98,
      K = 0x25282c;
    m.tint(0, M.leather);
    m.turned(
      [
        [0.46, X, 0.3, 0.13, 0.6],
        [0.56, X, 0.42, 0.2, 0.9],
        [0.78, X, 0.46, 0.225],
        [0.79, X, 0.43, 0.2, 0.5],
      ],
      light ? 7 : 13,
      0x23303a,
      { top: 0 },
    );
    m.tint(0, M.linen);
    m.ball([X + 0.06, 0, 0.76], [0.34, 0.18, 0.07], light ? 5 : 8, 2, 0xaaa292);
    m.tint(0, M.leather);
    m.ball([X + 0.22, 0, 0.8], [0.24, 0.22, 0.3], light ? 6 : 10, light ? 2 : 4, K);
    m.bone(
      [
        [X - 0.42, -0.17, 0.76, 0.012],
        [0.5, -0.16, 0.96, 0.012],
        [0.5, 0.16, 0.96, 0.012],
        [X - 0.42, 0.17, 0.76, 0.012],
      ],
      3,
      K,
    );
    for (const [x, R] of [
      [X - 0.28, 0.24],
      [X + 0.3, 0.18],
    ])
      for (const e of [-0.2, 0.2]) m.wheel(x, e, R, true, 0x3a3a38, 0, 5);
  }
  m.warp = null;
  return m.done();
}
// Children are not small men: a bigger head, a round body, short legs. They stand 1.2 m high here; `size` makes them
// older or younger.
export function child(light, { girl = 0, hoop = 0 } = {}) {
  const m = new Model({ stride: 0.98 }),
    n = light ? 6 : 11;
  legs(m, 0.56, light, { breeches: 1, wide: 1.12 });
  if (hoop) {
    m.on(0);
    m.tint(0, M.iron);
    const R = 0.4,
      X = 0.78;
    m.limb(WHEEL, [X, R], [0, 0], 0, 1 / R);
    m.bone(
      Array.from({ length: 15 }, (_, i) => [X + cos((i / 14) * T) * R, -0.2, R + sin((i / 14) * T) * R, 0.018]),
      3,
      0x6a5840,
      { first: 0, last: 0 },
    );
    m.on(0);
  }
  if (girl) {
    m.limb(SKIRT, [0, 0.62], [0, 0.3], 0, 0.1);
    m.tint(2, M.skirt);
    m.turned(
      [
        [0.33, -0.015, 0.19, 0.185, 0.65],
        [0.46, -0.01, 0.155, 0.158],
        [0.62, 0, 0.098, 0.112],
      ],
      n,
      W,
      { top: 0, fold: [6, 0.1], bottom: light ? 0 : -0.01 },
    );
    m.limb(TRUNK, [0, 0.6]);
    const t = m.at;
    m.tint(1, M.wool);
    m.turned(
      [
        [0.6, 0, 0.1, 0.115, 0.8],
        [0.74, 0.008, 0.102, 0.125],
        [0.86, 0, 0.078, 0.118],
        [0.91, 0, 0.042, 0.05],
      ],
      n,
      W,
    );
    m.tint(3, M.linen);
    m.turned(
      [
        [0.36, -0.01, 0.192, 0.188, 0.8],
        [0.6, 0, 0.113, 0.125],
        [0.8, 0.008, 0.112, 0.12],
      ],
      n,
      W,
      { top: 0, fold: [7, 0.09] },
    );
    head(m, 1.03, light, { k: 0.93, long: 1, shade: 1 });
    m.on(t);
    arms(m, 0.845, 0.125, light, { len: 0.36, kind: 'sleeve', thick: 0.8 });
    m.tint(3, M.plain);
    if (!light)
      m.bone(
        [
          [-0.09, -0.05, 1.1, 0.02],
          [-0.1, 0.05, 1.1, 0.02],
        ],
        4,
        0xc0c0c0,
        { wide: 1.8 },
      );
    return m.done();
  }
  m.limb(TRUNK, [0, 0.58]);
  const t = m.at;
  m.tint(1, M.wool);
  m.turned(
    [
      [0.5, 0, 0.122, 0.142, 0.72],
      [0.64, 0.004, 0.108, 0.128],
      [0.78, 0.008, 0.108, 0.138],
      [0.87, 0, 0.08, 0.122],
      [0.915, 0, 0.045, 0.055, 0.8],
    ],
    n,
    W,
    { bottom: light ? 0 : -0.01 },
  );
  if (!light) {
    m.tint(0, M.linen);
    m.turned(
      [
        [0.87, 0.004, 0.088, 0.125],
        [0.92, 0, 0.058, 0.072],
      ],
      9,
      0xb0a793,
      { top: 0 },
    );
  }
  head(m, 1.03, light, { k: 0.93, shade: 0.72 });
  HATS.cap(m, 1.02, light, 0);
  m.on(t);
  arms(m, 0.84, 0.135, light, { len: 0.37, thick: 0.85 });
  return m.done();
}
// Whoever sits on a cart or in a trap: hands forward to the reins, a rug over the knees.
export function driver(m, x, z, light, { rug = 1 } = {}) {
  const n = light ? 6 : 11,
    X = x;
  m.tint(1, M.wool);
  m.turned(
    [
      [z - 0.04, 0, 0.165, 0.2, 0.7],
      [z + 0.14, 0.01, 0.14, 0.182],
      [z + 0.36, 0.03, 0.138, 0.206],
      [z + 0.48, 0.02, 0.09, 0.165],
      [z + 0.535, 0.02, 0.055, 0.075, 0.8],
    ],
    n,
    W,
    { x },
  );
  for (const s of [-1, 1])
    m.bone(
      [
        [X + 0.02, s * 0.2, z + 0.45, 0.064],
        [X + 0.1, s * 0.235, z + 0.2, 0.058, 0.85],
        [X + 0.4, s * 0.1, z + 0.2, 0.045],
      ],
      light ? 4 : 6,
      W,
    );
  m.tint(0, M.skin);
  if (!light) for (const s of [-1, 1]) m.ball([X + 0.43, s * 0.09, z + 0.2], [0.045, 0.035, 0.035], 5, 2, SKIN);
  m.tint(0, rug ? M.check : M.wool);
  m.bone(
    [
      [X - 0.02, 0, z + 0.02, 0.13, 0.8],
      [X + 0.3, 0, z + 0.06, 0.135],
      [X + 0.47, 0, z - 0.02, 0.115],
      [X + 0.5, 0, z - 0.34, 0.11, 0.8],
    ],
    light ? 5 : 9,
    0x4c4238,
    { wide: 1.7 },
  );
  m.tint(0, M.leather);
  for (const s of [-1, 1])
    m.bone(
      [
        [X + 0.48, s * 0.1, z - 0.42, 0.05],
        [X + 0.64, s * 0.11, z - 0.44, 0.04],
      ],
      light ? 3 : 5,
      BOOT,
    );
  head(m, z + 0.67, light, { x: X + 0.03, shade: 0.72 });
  m.dark = 1;
  HATS.cap2(m, z + 0.675, light, X + 0.03);
}
HATS.cap2 = (m, z, l, x) => {
  m.tint(0, M.check, 0.9);
  m.turned(
    [
      [z + 0.055, x + 0.012, 0.104, 0.092, 0.7],
      [z + 0.082, x + 0.008, 0.138, 0.122],
      [z + 0.112, x - 0.006, 0.128, 0.118],
      [z + 0.132, x - 0.018, 0.06, 0.06],
    ],
    l ? 6 : 11,
    0x4a4238,
  );
  m.tint(0, M.leather);
  m.turned(
    [
      [z + 0.05, x + 0.055, 0.1, 0.083, 0.8],
      [z + 0.066, x + 0.035, 0.1, 0.083],
    ],
    l ? 5 : 9,
    0x2a2622,
  );
};
export const hatOn = (m, hat, z, light, x) => HATS[hat](m, z, light, x),
  headOn = head;
export const PEOPLE = {
  man: l => man(l),
  muffled: l => man(l, { coat: 'long', scarf: 0x9a5a44 }),
  mower: l => man(l, { hat: 'straw', coat: 'waistcoat', arm: 'rolled', scarf: 0x9a3e30, wide: 1.1 }),
  boater: l => man(l, { hat: 'boater' }),
  hand: l => man(l, { hat: 'soft', coat: 'waistcoat', arm: 'rolled', scarf: 0x7a3a30, wide: 1.1 }),
  stout: l => man(l, { broad: 1.13, belly: 0.055, hat: 'bowler' }),
  gent: l => man(l, { hat: 'bowler', coat: 'long', load: 'stick' }),
  squire: l => man(l, { hat: 'topper', coat: 'frock', load: 'stick', broad: 0.97 }),
  old: l => man(l, { coat: 'long', bent: 0.42, beard: 0xa8a094, load: 'stickold', hat: 'soft', stride: 1 }),
  keeper: l => man(l, { hat: '', coat: 'apron', arm: 'rolled', broad: 1.05, belly: 0.03 }),
  porter: l => man(l, { load: 'sack', coat: 'waistcoat', arm: 'rolled', bent: 0.16, hat: 'cap' }),
  bobby: l => man(l, { hat: 'helmet', coat: 'long', broad: 1.06 }),
  boy: l => child(l),
  hoopboy: l => child(l, { hoop: 1 }),
  navvy: l => man(l, { hat: 'soft', coat: 'waistcoat', arm: 'rolled', scarf: 0x8a3a2e, wide: 1.18, broad: 1.08 }),
  hodman: l => man(l, { load: 'hod', coat: 'waistcoat', arm: 'rolled' }),
  woman: l => woman(l, { shawl: 'shoulders', apron: 1, basket: 1 }),
  lady: l => woman(l, { hat: 'boater', sleeve: 'puff' }),
  mill: l => woman(l, { shawl: 'head', apron: 2 }),
  matron: l => woman(l, { hat: 'bonnet', cape: 1, broad: 1.16 }),
  granny: l => woman(l, { hat: 'bonnet', shawl: 'shoulders', bent: 0.4, broad: 1.05 }),
  maid: l => woman(l, { apron: 1 }),
  pram: l => woman(l, { hat: 'boater', pram: 1 }),
  girl: l => child(l, { girl: 1 }),
};
