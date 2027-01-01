// Everything that moves, by name. People are in figures.mjs, beasts in hooves.mjs, carts and their loads in
// carriages.mjs; here is the rest: works, tools, field gear, small creatures, the train. Browser-safe, made when first
// seen.
import { Model, M, T, unit, LEG, SHIN, ARM, NECK, HEAD, WHEEL, TAIL, TRUNK, STRETCH, CLOTH, WING } from './model.mjs';
export { BYTES, LIMBS } from './model.mjs';
import { PEOPLE, driver, headOn, hatOn } from './figures.mjs';
import { BEASTS } from './hooves.mjs';
import { CARTS, HITCH, sackAt } from './carriages.mjs';
export { FREIGHT } from './carriages.mjs';
export { HITCH };
import {
  loco,
  tender,
  truck,
  goodsvan,
  coach,
  roller,
  pick,
  trestle,
  redlamp,
  hut,
  brazier,
  builders,
} from './railway.mjs';
const PLANK = 0x5e4c39,
  DARK = 0x26221f,
  BOOT = 0x2c2520;
function limbsOf(m, legsAt, top, w, of) {
  for (const [x, y, off] of legsAt) {
    m.tint(1, of, 0.85);
    m.limb(LEG, [x, top], [0, 0], off, (m.duty * m.stride) / 2 / top);
    m.bone(
      [
        [x, y, top + 0.05, w * 1.3],
        [x + 0.01, y, top * 0.5, w * 0.75],
        [x, y, 0.03, w * 0.8],
        [x + w * 0.6, y, 0.015, w * 0.6],
      ],
      5,
      0xd8d8d8,
    );
  }
  m.tint(0, M.plain);
}

// The chain ferry at Gant's End: a flat raft that carries a cart over.
function raft() {
  const m = new Model({ of: M.board });
  for (let i = 0; i < 9; i++)
    m.box(-6.3 + i * 1.4, -2.2, -0.35, -6.3 + i * 1.4 + 1.34, 2.2, 0.02, i % 2 ? 0x6b5943 : 0x75634b);
  for (const e of [-2.15, 2.1]) {
    for (let i = 0; i < 6; i++) m.box(-6.1 + i * 2.4, e, 0, -6 + i * 2.4, e + 0.07, 1, PLANK);
    m.box(-6.2, e, 0.92, 6.1, e + 0.06, 1, PLANK);
  }
  return m.done();
}

// The pit's wheel and the mill's: rim, spokes and axle of 1 m half width, to be made any size. They turn by `dist`, in
// radians.
function pitwheel(light) {
  const m = new Model({ of: M.iron });
  m.tint(2);
  m.wheel(0, 0, 1, false, 0xffffff, 2);
  m.limb(WHEEL, [0, 1], [0, 0], 0, 1);
  m.tint(2);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * Math.PI,
      c = Math.cos(a) * 0.92,
      s = Math.sin(a) * 0.92;
    m.strut([-c, 0, 1 - s], [c, 0, 1 + s], 0.05, 0.055, 0xf0f0f0);
  }
  m.strut([0, -0.2, 1], [0, 0.2, 1], 0.16, 0.16, 0xe0e0e0);
  return m.done();
}
function waterwheel() {
  const m = new Model({ of: M.board }),
    n = 20,
    W = 0.33,
    B = 0x3a332c,
    P = (a, r, d) => [Math.cos(a) * r, d, 1 + Math.sin(a) * r];
  m.limb(WHEEL, [0, 1], [0, 0], 0, 1);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * T,
      b = ((i + 1) / n) * T;
    for (const d of [-W, W]) {
      m.quad(P(a, 1, d), P(b, 1, d), P(b, 0.86, d), P(a, 0.86, d), B);
    }
    m.quad(P(a, 0.86, -W), P(b, 0.86, -W), P(b, 0.86, W), P(a, 0.86, W), 0x54483a);
    m.quad(P(a, 0.83, -W), P(a, 1.01, -W), P(a, 1.01, W), P(a, 0.83, W), 0x6c5a46);
  }
  for (let i = 0; i < 4; i++)
    for (const d of [-W * 0.9, W * 0.9]) {
      const a = (i / 4) * Math.PI;
      m.strut(P(a, 0.86, d), P(a + Math.PI, 0.86, d), 0.06, 0.06, B);
    }
  m.strut([0, -W * 1.3, 1], [0, W * 1.3, 1], 0.12, 0.12, B);
  return m.done();
}
// A colliery wagon on its rails, a sack with its neck tied, a rope of 1 m, and a shovel that moves with the man who
// holds it.
function sack(light) {
  const m = new Model();
  m.tint(0, M.sack);
  m.turned(
    [
      [0, 0, 0.2, 0.24, 0.6],
      [0.12, 0, 0.27, 0.3, 0.85],
      [0.36, 0.02, 0.28, 0.31],
      [0.62, 0, 0.25, 0.28],
      [0.82, 0, 0.12, 0.13, 0.8],
      [0.88, 0, 0.07, 0.08, 0.7],
      [0.97, 0.01, 0.13, 0.15],
    ],
    light ? 6 : 11,
    0xb8a888,
    { rag: 0.08 },
  );
  return m.done();
}
function rope() {
  const m = new Model();
  m.limb(STRETCH);
  m.box(-0.035, -0.035, 0, 0.035, 0.035, 1, 0x3a3632);
  return m.done();
}
function shovel() {
  const m = new Model({ of: M.board });
  m.limb(ARM, [0, 0.9], [0, 1.4], 0, 0);
  m.bone(
    [
      [0.08, 0.06, 0.96, 0.018],
      [0.42, 0, -0.12, 0.02],
    ],
    5,
    0x9c8258,
  );
  m.tint(0, M.iron);
  m.box(0.34, -0.1, -0.36, 0.5, 0.1, -0.1, 0x6a6a6a);
  return m.done();
}

// ---- Lights. Slot 4 shines by itself; slot 5 is a pool on the ground, as strong as its red says.
function lantern() {
  const m = new Model();
  m.box(-0.055, -0.055, 0, 0.055, 0.055, 0.03, 0x2a2826);
  m.tint(4);
  m.box(-0.045, -0.045, 0.03, 0.045, 0.045, 0.15, 0xffcf80);
  m.tint(0);
  m.box(-0.06, -0.06, 0.15, 0.06, 0.06, 0.19, 0x2a2826);
  m.box(-0.012, -0.012, 0.19, 0.012, 0.012, 0.3, 0x2a2826);
  return m.done();
}
function pool() {
  const m = new Model(),
    n = 14,
    P = (i, r) => [Math.cos((i / n) * T) * r, Math.sin((i / n) * T) * r, 0.03];
  m.tint(5);
  for (let i = 0; i < n; i++) {
    m.tri([0, 0, 0.03], P(i, 0.45), P(i + 1, 0.45), 0xffffff);
    m.shade(3, [1, 0.55, 0.55]);
    m.quad(P(i, 0.45), P(i, 1), P(i + 1, 1), P(i + 1, 0.45), 0xffffff);
    m.shade(6, [0.55, 0, 0, 0.55, 0, 0.55]);
  }
  return m.done();
}
function pole() {
  const m = new Model();
  m.strut([0.3, -0.22, 0.45], [0.62, -0.18, 3.1], 0.05, 0.05, 0xa08a62);
  m.box(0.57, -0.23, 3.08, 0.69, -0.11, 3.16, 0x5a4a30);
  m.tint(4);
  m.box(0.585, -0.215, 3.16, 0.675, -0.125, 3.28, 0xffcf80);
  return m.done(); /* held upright before him, its flame at the height of a lamp */
}
// ---- Faster things on the road
function sitter(x, z) {
  return light => {
    const m = new Model();
    driver(m, x, z, light);
    return m.done();
  };
}
function bicycle(light) {
  const m = new Model({ stride: 4.4, duty: 0.5, of: M.iron }),
    K = 0x26282a,
    R = 0.36;
  m.tint(0);
  for (const x of [-0.55, 0.52]) m.wheel(x, 0, R, true, 0x3a3a38, 0);
  const b = (a, c) => m.strut([a[0], 0, a[1]], [c[0], 0, c[1]], 0.04, 0.04, K);
  b([-0.55, R], [-0.05, 0.3]);
  b([-0.55, R], [-0.18, 0.82]);
  b([-0.05, 0.3], [-0.2, 0.9]);
  b([-0.05, 0.3], [0.36, 0.82]);
  b([-0.18, 0.8], [0.36, 0.84]);
  b([0.52, R], [0.34, 0.98]);
  m.strut([0.36, -0.24, 1.02], [0.36, 0.24, 1.02], 0.04, 0.04, K);
  m.box(-0.32, -0.09, 0.9, -0.06, 0.09, 0.96, 0x3a2a20);
  for (const [y, off] of [
    [-0.1, 0],
    [0.1, 0.5],
  ]) {
    m.tint(2, M.wool);
    m.limb(LEG, [-0.16, 0.96], [0, 0], off, 0.55);
    m.bone(
      [
        [-0.18, y, 1, 0.09, 0.8],
        [0.14, y, 0.66, 0.068],
      ],
      light ? 4 : 7,
      0xffffff,
    );
    m.limb(SHIN, [-0.16, 0.96], [0.14, 0.66], off, 0.55);
    m.bone(
      [
        [0.14, y, 0.68, 0.066],
        [0.02, y, 0.32, 0.05],
      ],
      light ? 4 : 6,
      0xf0f0f0,
    );
    m.tint(0, M.leather);
    m.bone(
      [
        [-0.05, y, 0.29, 0.042],
        [0.17, y, 0.27, 0.03],
      ],
      light ? 3 : 5,
      BOOT,
    );
  }
  m.on(0);
  m.tint(1, M.wool);
  m.turned(
    [
      [0.9, 0, 0.15, 0.185, 0.75],
      [1.04, 0.02, 0.135, 0.172],
      [1.22, 0.09, 0.14, 0.2],
      [1.36, 0.15, 0.105, 0.19],
      [1.43, 0.17, 0.05, 0.07, 0.8],
    ],
    light ? 6 : 12,
    0xffffff,
    { x: -0.16 },
  );
  for (const e of [-1, 1])
    m.bone(
      [
        [0, e * 0.19, 1.36, 0.062],
        [0.15, e * 0.25, 1.18, 0.056],
        [0.36, e * 0.22, 1.05, 0.044],
      ],
      light ? 4 : 6,
      0xf4f4f4,
    );
  headOn(m, 1.555, light, { x: 0.03, shade: 0.72 });
  m.dark = 1;
  hatOn(m, 'cap2', 1.555, light, 0.03);
  return m.done();
}

// ---- Tools and what gangs leave about
function barrow() {
  const m = new Model({ of: M.board }),
    w = 0x6c5a46;
  m.box(-0.35, -0.3, 0.32, 0.4, 0.3, 0.38, w);
  for (const e of [-0.32, 0.28]) m.box(-0.35, e, 0.36, 0.42, e + 0.04, 0.62, w);
  m.box(0.38, -0.3, 0.36, 0.43, 0.3, 0.66, w);
  m.box(-0.38, -0.3, 0.36, -0.34, 0.3, 0.56, w);
  m.wheel(0.68, 0, 0.22, true, 0x5a4a3a, 0);
  for (const e of [-0.24, 0.24]) {
    m.strut([0.68, e * 0.3, 0.24], [-0.95, e * 1.1, 0.56], 0.05, 0.05, w);
    m.box(-0.28, e - 0.03, 0, -0.23, e + 0.03, 0.34, w);
  }
  m.tint(3, M.coal);
  m.heap(-0.33, -0.27, 0.38, 0.27, 0.5, 0.24, 0xffffff, { nx: 5, ny: 4 });
  return m.done();
}
function stones(light) {
  const m = new Model();
  m.tint(1, M.coal);
  m.turned(
    [
      [0, 0, 1.3, 1.05, 0.6],
      [0.16, 0.02, 1.12, 0.92],
      [0.36, -0.03, 0.78, 0.66],
      [0.52, 0.03, 0.4, 0.34],
      [0.6, 0, 0.14, 0.12],
    ],
    light ? 8 : 16,
    0xffffff,
    { rag: 0.2 },
  );
  if (!light)
    for (let i = 0; i < 22; i++) {
      const t = m.r() * T,
        r = 0.55 + 0.75 * m.r();
      m.ball(
        [Math.cos(t) * r * 1.15, Math.sin(t) * r, r > 0.95 ? 0.04 : 0.3 * (1.1 - r) + 0.1],
        [0.1, 0.08, 0.07],
        5,
        2,
        0xe0e0e0,
        { rag: 0.4 },
      );
    }
  return m.done();
}
// ---- Field work. What a team draws hangs behind it, its hitch at x = 2.
function plough() {
  const m = new Model({ of: M.board }),
    I = 0x3a3c3e,
    W = 0x7a4a38;
  m.strut([-0.2, 0, 0.42], [1.7, 0, 0.5], 0.08, 0.1, W);
  for (const e of [-0.22, 0.22]) m.strut([-0.1, e * 0.4, 0.4], [-1.35, e, 0.98], 0.05, 0.06, W);
  m.quad([-0.5, 0.02, 0.02], [0.35, 0, 0.02], [0.2, 0.04, 0.42], [-0.55, 0.3, 0.4], I);
  m.quad([0.35, 0, 0.02], [-0.5, 0.02, 0.02], [-0.55, 0.3, 0.4], [0.2, 0.04, 0.42], I);
  for (const e of [-0.18, 0.2]) m.wheel(1.05, e, 0.22, true, 0x55534f, 0);
  return m.done();
}
function drill(light) {
  const m = new Model({ of: M.board });
  m.tint(2);
  m.box(-0.35, -1.15, 0.82, 0.35, 1.15, 1.25, 0xffffff, { tx: 1.25 });
  for (const e of [-1.28, 1.28]) m.wheel(0, e, 0.62, light);
  m.tint(0);
  for (let y = -1; y <= 1; y += 0.25) m.strut([0, y, 0.8], [-0.45, y, 0.04], 0.035, 0.035, 0x3a3c3e);
  m.strut([0.3, 0, 0.8], [2, 0, 0.9], 0.08, 0.08, PLANK);
  return m.done();
}
function mower(light) {
  const m = new Model({ of: M.board });
  m.tint(2);
  m.box(-0.4, -0.3, 0.5, 0.5, 0.3, 0.68, 0xffffff);
  for (const e of [-0.5, 0.5]) m.wheel(0, e, 0.42, light);
  m.tint(0);
  m.box(0.1, -1.95, 0.06, 0.24, -0.5, 0.12, 0x6a6c6e);
  for (let y = -1.9; y < -0.5; y += 0.16) m.box(0.24, y, 0.06, 0.42, y + 0.04, 0.09, 0x6a6c6e, { tx: 0.4 });
  m.strut([0.4, 0, 0.6], [2.1, 0, 0.9], 0.08, 0.08, PLANK);
  driver(m, -0.35, 0.98, light);
  m.strut([-0.3, 0, 0.6], [-0.35, 0, 0.95], 0.06, 0.06, 0x3a3c3e);
  return m.done();
}
// Reaper and binder: a platform to the right with sails turning over it.
function binder(light) {
  const m = new Model({ of: M.board });
  m.tint(2);
  m.box(-0.6, -0.35, 0.55, 0.8, 0.5, 1.25, 0xffffff, { tx: 0.7 });
  m.wheel(0, 0.1, 0.5, light);
  m.tint(0);
  m.box(-0.15, -2.2, 0.16, 0.95, -0.35, 0.22, 0xb9a77c);
  m.box(0.95, -2.2, 0.12, 1.05, -0.35, 0.2, 0x5a5c5e);
  m.limb(WHEEL, [0.75, 1.05], [0, 0], 0, 1.3);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * T,
      x = 0.75 + Math.cos(a) * 0.72,
      z = 1.05 + Math.sin(a) * 0.72;
    m.box(x - 0.06, -2.15, z - 0.02, x + 0.06, -0.45, z + 0.02, 0xc4b088);
    m.strut([0.75, -0.45, 1.05], [x, -0.45, z], 0.04, 0.04, PLANK);
    m.strut([0.75, -2.1, 1.05], [x, -2.1, z], 0.04, 0.04, PLANK);
  }
  m.on(0);
  m.strut([0.6, 0.1, 0.8], [2.2, 0.1, 0.9], 0.08, 0.08, PLANK);
  driver(m, -0.55, 1.35, light);
  return m.done();
}
function stook() {
  const m = new Model();
  m.tint(1, M.hay);
  for (const x of [-0.55, 0, 0.55])
    for (const e of [-1, 1]) {
      m.bone(
        [
          [x, e * 0.34, 0, 0.17, 0.6],
          [x, e * 0.2, 0.5, 0.13],
          [x, e * 0.1, 0.82, 0.1, 0.8],
          [x, e * 0.07, 0.98, 0.15],
          [x + 0.03, e * 0.05, 1.2, 0.12],
        ],
        7,
        0xffffff,
      );
      for (let i = 0; i < 7; i++) {
        const t = m.r() * T;
        m.card(
          [x + Math.cos(t) * 0.06, e * 0.06 + Math.sin(t) * 0.06, 1.02],
          [x + Math.cos(t) * 0.1, e * 0.06 + Math.sin(t) * 0.1, 1.02],
          [x + Math.cos(t) * 0.24, e * 0.06 + Math.sin(t) * 0.24, 1.28 - 0.2 * m.r()],
          [x + Math.cos(t) * 0.2, e * 0.06 + Math.sin(t) * 0.2, 1.3 - 0.2 * m.r()],
          0xf0e8cc,
          unit([Math.cos(t), Math.sin(t), 1]),
        );
      }
    }
  return m.done();
}
function haycock(light) {
  const m = new Model();
  m.tint(1, M.hay);
  m.turned(
    [
      [0, 0, 0.98, 0.92, 0.6],
      [0.3, 0.02, 0.98, 0.9],
      [0.62, 0, 0.8, 0.78],
      [0.95, 0.03, 0.5, 0.52],
      [1.18, 0.02, 0.2, 0.2],
    ],
    light ? 7 : 13,
    0xffffff,
    { rag: 0.16 },
  );
  if (!light)
    for (let i = 0; i < 46; i++) {
      const t = m.r() * T,
        z = 1.1 * m.r(),
        r = 1 - 0.72 * (z / 1.2) ** 1.5,
        C = Math.cos(t),
        S = Math.sin(t),
        e = 0.06;
      m.card(
        [C * r - S * e, S * r + C * e, z + 0.1],
        [C * r + S * e, S * r - C * e, z + 0.1],
        [C * (r + 0.13), S * (r + 0.13), Math.max(0.01, z - 0.12)],
        [C * (r + 0.1) - S * e, S * (r + 0.1) + C * e, Math.max(0.01, z - 0.1)],
        [0xffffff, 0xd8d0b8, 0xf0e8d0][i % 3],
        unit([C, S, 0.6]),
      );
    }
  return m.done();
}
function rake() {
  const m = new Model({ of: M.board });
  m.limb(ARM, [0, 0.9], [0, 1.4], 0, 0);
  m.strut([0.05, 0.06, 0.95], [1.15, 0, -0.72], 0.04, 0.04, 0xb09a70);
  m.strut([1.15, -0.38, -0.7], [1.15, 0.38, -0.7], 0.05, 0.05, 0xb09a70);
  return m.done();
}
// ---- Small creatures
function hen() {
  const m = new Model({ of: M.fleece, stride: 0.3, duty: 0.6, belly: 0.06 });
  m.limb(TRUNK);
  m.tint(1);
  m.tube(
    [
      [-0.24, 0.36, 0.02, 0.06],
      [-0.17, 0.29, 0.05, 0.08],
      [-0.1, 0.22, 0.09, 0.095],
      [0.03, 0.19, 0.1, 0.1],
      [0.13, 0.23, 0.06, 0.085],
    ],
    8,
    0xffffff,
  );
  m.limb(NECK, [0.1, 0.24], [0, 0], 0, 1.9);
  m.tube(
    [
      [0.1, 0.24, 0.045, 0.05],
      [0.16, 0.36, 0.035, 0.035],
    ],
    4,
    0xf4f4f4,
  );
  m.tint(0);
  m.box(0.13, -0.03, 0.35, 0.21, 0.03, 0.42, 0xa03a2c);
  m.box(0.21, -0.012, 0.36, 0.25, 0.012, 0.385, 0xc89a4a);
  for (const e of [-0.04, 0.04]) m.box(0, e - 0.01, 0, 0.02, e + 0.01, 0.12, 0xb08a4a);
  return m.done();
}
function dog(light) {
  const m = new Model({ stride: 0.82, duty: 0.58, belly: 0.16 }),
    n = light ? 5 : 9,
    C = M.cattle;
  m.limb(TRUNK);
  m.tint(1, C);
  m.tube(
    [
      [-0.35, 0.45, 0.05, 0.07],
      [-0.28, 0.44, 0.095, 0.12],
      [-0.08, 0.43, 0.09, 0.11],
      [0.1, 0.41, 0.115, 0.15],
      [0.24, 0.45, 0.085, 0.13],
    ],
    n,
    0xffffff,
  );
  limbsOf(
    m,
    [
      [-0.27, -0.075, 0],
      [0.17, -0.075, 0.5],
      [-0.27, 0.075, 0.5],
      [0.17, 0.075, 0],
    ],
    0.36,
    0.034,
    C,
  );
  m.limb(NECK, [0.24, 0.5], [0, 0], 0, 0.9);
  m.tint(1, C);
  m.tube(
    [
      [0.18, 0.48, 0.075, 0.1],
      [0.33, 0.62, 0.055, 0.07],
    ],
    light ? 4 : 7,
    0xf0f0f0,
  );
  m.tube(
    [
      [0.27, 0.67, 0.05, 0.055],
      [0.36, 0.665, 0.065, 0.068],
      [0.45, 0.625, 0.04, 0.045],
      [0.55, 0.595, 0.028, 0.03],
    ],
    light ? 5 : 8,
    0xe6e6e6,
  );
  if (!light)
    for (const e of [-1, 1])
      m.bone(
        [
          [0.31, e * 0.045, 0.715, 0.024],
          [0.29, e * 0.075, 0.69, 0.028],
          [0.3, e * 0.085, 0.63, 0.01],
        ],
        4,
        0xb8b8b8,
        { wide: 0.5 },
      );
  m.limb(TAIL, [-0.33, 0.48], [0, 0], 0, 0.5);
  m.bone(
    [
      [-0.32, 0, 0.47, 0.026],
      [-0.46, 0, 0.54, 0.022],
      [-0.56, 0, 0.66, 0.01],
    ],
    light ? 3 : 5,
    0xe0e0e0,
  );
  return m.done();
}
// A rook: a wedge of a tail, broad wings bent at the wrist, fingers at the ends.
function bird() {
  const m = new Model({ of: M.leather });
  m.tint(1, M.leather);
  m.tube(
    [
      [-0.24, 0.005, 0.06, 0.012],
      [-0.12, 0.01, 0.04, 0.035],
      [0.02, 0.01, 0.055, 0.055],
      [0.13, 0.015, 0.04, 0.042],
      [0.19, 0.015, 0.03, 0.03],
      [0.27, 0, 0.008, 0.008],
    ],
    6,
    0xffffff,
  );
  m.limb(WING, [0, 0], [0, 0], 0, 1);
  for (const e of [-1, 1]) {
    const P = [
        [-0.1, e * 0.04, 0.02],
        [0.09, e * 0.04, 0.02],
        [0.13, e * 0.22, 0.03],
        [-0.07, e * 0.24, 0.02],
        [0.07, e * 0.42, 0.02],
        [-0.09, e * 0.4, 0.015],
        [0, e * 0.5, 0.015],
        [-0.06, e * 0.48, 0.012],
      ],
      n = [0, 0, 1];
    m.card(P[0], P[1], P[2], P[3], 0xf0f0f0, n);
    m.card(P[3], P[2], P[4], P[5], 0xe0e0e0, n);
    m.card(P[5], P[4], P[6], P[7], 0xc8c8c8, n);
  }
  return m.done();
}
function cloth() {
  const m = new Model({ of: M.linen }),
    n = 6;
  m.limb(CLOTH);
  m.tint(1);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 2; k++) {
      const P = (u, v) => [u / n - 0.5, 0, v / 2];
      m.quad(P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1), 0xffffff);
    }
  return m.done();
}
export const KINDS = {
  lantern,
  pool,
  pole,
  bicycle,
  cartman: sitter(0.62, 1.5),
  waggoner: sitter(1.55, 1.66),
  ...PEOPLE,
  ...BEASTS,
  ...CARTS,
  raft,
  pitwheel,
  waterwheel,
  truck,
  sack,
  rope,
  shovel,
  barrow,
  stones,
  roller,
  plough,
  drill,
  mower,
  binder,
  stook,
  haycock,
  rake,
  hen,
  dog,
  bird,
  cloth,
  loco,
  tender,
  goodsvan,
  coach,
  pick,
  trestle,
  redlamp,
  hut,
  brazier,
  builders,
};
export const COATS = {
  horse: [0x5a3a26, 0x6e452c, 0x46301f, 0x2c2522, 0x7d5c40, 0x8f8a82, 0x643b22],
  cow: [0x7a3f28, 0x8a4c32, 0x3a302a, 0x9a7650, 0xa89c8c],
  sheep: [0xbcb29c, 0xb2a892, 0xc6bca6],
};
// Working clothes: brown, grey, black, moleskin, now and then something better. Women's blouses and shawls, then
// skirts.
export const DRESS = {
  coat: [0x4a4238, 0x55493c, 0x3a3a3c, 0x5e5344, 0x443c36, 0x6a5e4c, 0x34383e, 0x4e4a44, 0x5b4636],
  trousers: [0x4c463e, 0x3c3834, 0x5c5446, 0x46423e, 0x6e6552, 0x383a3e],
  blouse: [0xc9c0ae, 0xb8ae9e, 0x8c7668, 0x6a5560, 0x55606a, 0xa89a86, 0x7a4a40, 0x4a4844, 0xbab4a6],
  skirt: [0x3a3634, 0x4a3f38, 0x34404c, 0x54403c, 0x46483c, 0x5c5048, 0x2e2c2e, 0x4c3a48],
  paint: [0x7a3428, 0x34506a, 0x3c5a40, 0x6c5430, 0x54483c, 0x5a6468],
  pinafore: [0xc9c2b2, 0xb8b4a8, 0x8a8f96, 0x9c7c74],
};
export const LOADS = {
  coal: 0x201e1f,
  grain: 0xb09c74,
  flax: 0xa8965c,
  cloth: 0xcfc6b0,
  brick: 0x9a5238,
  iron: 0x4a4644,
  castings: 0x3e3c3c,
  beer: 0x7c5c3a,
  timber: 0x9c8258,
  clay: 0x8a6444,
  hay: 0xa9935a,
  goods: 0x8c7a5c,
  canvas: 0xc2b592,
};
// level: 0 as it is, 1 with fewer sides, 2 for far away and for shadows.
export const make = (kind, level) => {
  Model.far = level > 1;
  try {
    return KINDS[kind](level > 0);
  } finally {
    Model.far = false;
  }
};
