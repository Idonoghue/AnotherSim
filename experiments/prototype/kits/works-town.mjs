// Brickworks, foundry and brewery. The market is in market.mjs.
import {
  start,
  P,
  srgb,
  block,
  pitch,
  flat,
  arched,
  steps,
  hoist,
  stack,
  pots,
  cowl,
  heap,
  patch,
  stain,
  ruts,
  pond,
  hands,
  hand,
  beast,
  strut,
  wheel,
  poly,
  yard,
  worn,
  road,
  wall,
  gate,
  pales,
  cart,
  rails,
  tub,
  barrel,
  lying,
  bales,
  crates,
  pump,
  log,
  lampBracket,
  neglect,
  louvre,
  mold,
  rect,
  ring,
  circle,
  SLATE,
  TILE,
  BRICK,
  STONE,
  TRIM,
} from './works-parts.mjs';
import { irons, column, pipes, flatWheel, wheels, gratings, railings, flasks, pigs } from './castings.mjs';
import { face } from '../../buildings/walkup.mjs';
const side = c => f => (c.flip ? (f === 1 ? 3 : f === 3 ? 1 : f) : f);
// A round thing from its outline: [[height, radius], ...] from the ground up.
export function lathe(s, x, y, prof, n, mat, cap = mat) {
  if (s.thin) n = Math.min(n, 10);
  for (let k = 0; k < prof.length - 1; k++) {
    const [z0, r0] = prof[k],
      [z1, r1] = prof[k + 1],
      M = prof[k][2] ?? mat;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28318,
        b = ((i + 1) / n) * 6.28318,
        p = (t, r, z) => [x + Math.cos(t) * r, y + Math.sin(t) * r, z];
      if (r1 < 0.02) s.tri(p(a, r0, z0), p(b, r0, z0), [x, y, z1], M);
      else if (r0 < 0.02) s.tri([x, y, z0], p(b, r1, z1), p(a, r1, z1), M);
      else s.quad2(p(a, r0, z0), p(b, r0, z0), p(b, r1, z1), p(a, r1, z1), M);
    }
  }
  const [z, q] = prof.at(-1);
  if (q > 0.02)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28318,
        b = ((i + 1) / n) * 6.28318;
      s.tri(
        [x, y, z],
        [x + Math.cos(a) * q, y + Math.sin(a) * q, z],
        [x + Math.cos(b) * q, y + Math.sin(b) * q, z],
        cap,
      );
    }
}
// Dark arched openings round the foot of a kiln.
function mouths(c, x, y, R, n, w, h, a0 = 0, M) {
  const { s, m } = c;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.28318,
      d = [Math.cos(a), Math.sin(a)],
      p = [x + d[0] * R + d[1] * w, y + d[1] * R - d[0] * w],
      q = [x + d[0] * R - d[1] * w, y + d[1] * R + d[0] * w],
      f = face(s, q, p, 0, 0, 5);
    f.box(0, 0, f.W, h + 0.35, -0.5, 0.28, M ?? m.wall);
    f.quad([f.W * 0.2, 0, 0.3], [f.W * 0.8, 0, 0.3], [f.W * 0.8, h * 0.75, 0.3], [f.W * 0.2, h * 0.75, 0.3], m.soot);
    f.tri([f.W * 0.2, h * 0.75, 0.3], [f.W * 0.8, h * 0.75, 0.3], [f.W * 0.5, h, 0.3], m.soot);
  }
}
const bricks = (c, x0, y0, x1, y1, share = 0.9) => {
  const { s, q } = c,
    M = (c.bk ??= [0x9c5238, 0x8c4632, 0xa8603e, 0xb0704c].map(h => c.m.M('brick', h, { age: 0.1, old: 0 })));
  for (let x = x0; x + 2.1 <= x1; x += 2.7)
    for (let y = y0; y + 1.2 <= y1; y += 1.9)
      if (q.chance(share)) {
        const h = q.pick([0.9, 1.4, 1.4, 1.8]),
          mt = q.pick(M);
        s.box(x, y, 0, x + 2.1, y + 1.15, h, mt);
        if (q.chance(0.5)) s.box(x + 0.2, y + 0.1, h, x + q.range(1, 1.9), y + 1.05, h + 0.3, mt);
      }
};

const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
export const KILN = {
  bottle: { w: 1, built: [1826, 1886], wall: 'brick', hex: BRICK, slate: TILE, trim: TRIM },
  hoffmann: { w: 1, built: [1866, 1914], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
  downdraught: { w: 1, built: [1872, 1914], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
};
export function kiln(s, r, W, D, st) {
  const c = start(s, r, W, D, st, KILN, 1.2),
    T = c.grow().T,
    dug = clamp01(T.y / 28),
    { m, name } = c,
    X = c.mx,
    R2 = c.R2,
    sd = side(c),
    blocks = [],
    n = 40;
  let H = 14;
  yard(c, 'dirt', 0x7e664f);
  worn(c, 6, [0x8c7254, 0x6c5644]);
  const put = (a, b, y0, y1, h, k, o = {}) => {
    const [p, q] = R2(a, b),
      B = block(c, p, y0, q, y1, h, k, { bay: 3, w: 1.2, h: 1.6, sill: 1, arch: 1, ...o });
    blocks.push(B);
    return B;
  };
  // The edge of the clay pit: a stepped face across the back, turf on top.
  const cl = [0x7d705c, 0x96714a, 0x86603f].map(h => m.M('dirt', h, { plant: 1 })),
    N = Math.round(W / (s.thin ? 3 : 1.3)),
    id = r() * 50,
    dep = x =>
      6.2 + 1.7 * Math.sin(x * 0.13 + id) + 0.8 * Math.sin(x * 0.31 + id * 2) + 0.35 * Math.sin(x * 0.9 + id * 3),
    P0 = i => {
      const x = Math.min(W - 0.05, Math.max(0.05, (i * W) / N)),
        d = dep(x),
        e =
          Math.max(0, Math.min(1, ((W / 2) * (0.35 + 0.65 * dug) - Math.abs(x - W / 2)) / 5)) *
          (0.3 + 0.7 * dug) /* the clay pit gets wider and deeper as it is dug */,
        k = 0.12 * Math.sin(x * 1.1 + id),
        h = [0.03, 1.25, 1.35, 2.5, 2.6, 3.4].map(z => z * e + 0.03);
      return [
        [x, D - d - 1.5 + k, 0.03],
        [x, D - d - 0.3 + k, h[1]],
        [x, D - d + 1.1 + k, h[2]],
        [x, D - d + 1.9 - k, h[3]],
        [x, D - d + 2.7, h[4]],
        [x, D - d + 3.2, h[5]],
        [x, D - 0.05, 3.6 * e + 0.03],
      ];
    }; // beds: grey-blue clay at the foot, yellow above it, brown under the turf
  for (let i = 0; i < N; i++) {
    const a = P0(i),
      b = P0(i + 1);
    for (let k = 0; k < 6; k++)
      s.quad2(
        a[k],
        b[k],
        b[k + 1],
        a[k + 1],
        k === 5 || (c.yr > 9 && (i * 7 + k * 3) % 5 < c.yr / 8) ? m.bank : cl[k < 2 ? 0 : k < 4 ? 1 : 2],
      );
  }
  for (const i of [0, N]) {
    const a = P0(i);
    poly(s, [...a, [a[6][0], a[6][1], 0.03]], cl[1]);
  }
  hands(c, 4, W * 0.25, D - 9.2, W * 0.75, D - 8.6);
  const ry = D - 10.2,
    [tx0, tx1] = R2(W * 0.2, W * 0.8);
  rails(c, tx0, ry, tx1, ry, 0.75, { every: 1.3 });
  if (c.busy)
    for (const t of [0.2, 0.32, 0.7].slice(0, Math.ceil(3 * c.work))) {
      tub(c, tx0 + (tx1 - tx0) * t, ry, 0.16, 'x', 0);
      s.box(tx0 + (tx1 - tx0) * t - 0.6, ry - 0.35, 1, tx0 + (tx1 - tx0) * t + 0.6, ry + 0.35, 1.35, cl[1]);
    }
  // Drying sheds: long, low, open at the sides, with the green bricks stacked on shelves inside.
  const sy1 = ry - 1.7,
    green = m.M('brick', 0xa8845c, { age: 0.1, old: 0 }),
    dry = (y0, a, b) => {
      const [p, q] = R2(a, b),
        k = Math.max(3, Math.round((q - p) / 2.6));
      for (let i = 0; i <= k; i++)
        for (const y of [y0 + 0.1, y0 + 4.5])
          s.box(p + ((q - p) * i) / k - 0.1, y - 0.1, 0, p + ((q - p) * i) / k + 0.1, y + 0.1, 2.1, m.plank);
      if (c.kept)
        for (let i = 0; i < k; i++)
          if (i % 5 < c.some(1, 5))
            for (const y of [y0 + 0.5, y0 + 2.5])
              s.box(
                p + ((q - p) * (i + 0.1)) / k,
                y,
                0.15,
                p + ((q - p) * (i + 0.9)) / k,
                y + 1.4,
                c.some(0.5, 1.5),
                green,
              );
      pitch(
        c,
        { x0: p, y0, x1: q, y1: y0 + 4.6, h: 2.1 },
        { axis: 'x', rise: 1.7, wall: m.plank, over: 0.5, mat: m.shingle },
      );
      s.mass(p + 0.5, y0 + 0.8, 0, q - 0.5, y0 + 3.6, 2.1);
    };
  const E0 = 2,
    E1 = 2 + Math.min(11, W * 0.19);
  dry(sy1 - 4.6, E1 + 2, W - 2);
  if (D > 44) {
    const n = c.mark();
    dry(sy1 - 10.4, E1 + 2, W * 0.72);
    c.due('second shed', 1.2, 7, n, 0, 2);
  }
  const yk = D > 44 ? sy1 - 11.4 : sy1 - 5.6; // free ground runs from the street to here
  // Pug mill and engine.
  const E = put(E0, E1, sy1 - 9.4, sy1 - 0.6, 6, 1, { h: 2.6, sill: 1.6, plinth: m.trim });
  pitch(c, E, { axis: 'y', rise: 2.6, vents: 1 });
  arched(E.F[sd(1)], m, 6.6, 2.2, 3, { arch: 1, open: c.busy });
  const gx0 = W * 0.8,
    gx1 = gx0 + 4.6,
    sh = sy1 - 12;
  if (name === 'bottle') {
    const k = W > 54 ? 3 : 2,
      R = Math.min(5.2, (gx0 - 4) / k / 2 - 0.9, yk / 2 - 1.4),
      cy = Math.max(R + 1.6, yk - R - 1.2);
    for (let i = 0; i < k; i++) {
      const x = X(2.6 + R + i * (R * 2 + 1.7)),
        h = R * r.range(3, 3.5),
        y = cy - (i % 2 ? 0 : Math.min(1, cy - R - 1.4));
      lathe(
        s,
        x,
        y,
        [
          [0, R],
          [h * 0.24, R * 0.99],
          [h * 0.4, R * 0.88],
          [h * 0.55, R * 0.68],
          [h * 0.7, R * 0.47],
          [h * 0.85, R * 0.35],
          [h * 0.97, R * 0.31],
          [h * 0.97, R * 0.38],
          [h, R * 0.38],
        ],
        20,
        m.wall,
        m.soot,
      );
      for (const [t, q] of [
        [0.12, 1],
        [0.24, 1],
        [0.36, 0.92],
      ])
        lathe(
          s,
          x,
          y,
          [
            [h * t, R * q + 0.05],
            [h * t + 0.18, R * q + 0.04],
          ],
          20,
          m.iron,
        );
      mouths(c, x, y, R - 0.1, 7, 0.75, 1.6, 0.3);
      const f = face(s, [x - 1.1, y - R * 0.985], [x + 1.1, y - R * 0.985], 0, 0, 0);
      f.box(0, 0, 2.2, 3, -0.4, 0.3, m.wall);
      f.box(0.4, 0, 1.8, 2.5, 0.3, 0.34, c.busy && i ? m.dark : m.wall);
      s.mass(x - R * 0.72, y - R * 0.72, 0, x + R * 0.72, y + R * 0.72, h * 0.5);
      s.mass(x - R * 0.3, y - R * 0.3, h * 0.5, x + R * 0.3, y + R * 0.3, h);
      if (i !== 1 && (i === 0 || c.work > 0.5)) c.puff(x, y, h + 0.3, 1);
      stain(c, x, y - R * 0.7, R * 1.5, R * 0.9, 0x4e4238);
      H = Math.max(H, h);
    }
    stack(c, X(E0 + 2), sy1 - 11, 15, 0.75, { kind: 'square', bands: 2 });
  } else if (name === 'downdraught') {
    const k = W > 54 ? 3 : 2,
      R = Math.min(5, (gx0 - 4) / k / 2 - 0.8, yk / 2 - 1.2),
      cy = Math.max(R + 1.6, yk - R - 2.4);
    for (let i = 0; i < k; i++) {
      const x = X(2.4 + R + i * (R * 2 + 1.6)),
        h = 3.1,
        prof = [
          [0, R],
          [h, R * 0.98],
        ];
      for (let j = 1; j <= 5; j++)
        prof.push([h + Math.sin((j / 5) * 1.45) * R * 0.42, R * 0.98 * Math.cos((j / 5) * 1.45)]);
      lathe(s, x, cy, prof, 22, m.wall);
      for (const z of [0.7, 1.6, 2.5])
        lathe(
          s,
          x,
          cy,
          [
            [z, R + 0.06],
            [z + 0.16, R + 0.05],
          ],
          22,
          m.iron,
        );
      mouths(c, x, cy, R - 0.05, 8, 0.7, 1.4, 0.39);
      s.cyl(x, cy, h + R * 0.4, 0.5, h + R * 0.4 + 0.7, 0.45, 8, m.iron, 0, m.soot);
      s.mass(x - R * 0.7, cy - R * 0.7, 0, x + R * 0.7, cy + R * 0.7, h + 1);
      s.box(x - 0.5, cy + R * 0.8, 0, x + 0.5, cy + R + 1.4, 0.7, m.wall);
    }
    const y = cy + R + 1.2,
      a = X(2.4 + R),
      b = X(2.4 + R + (k - 1) * (R * 2 + 1.6));
    s.box(Math.min(a, b), y - 0.4, 0, Math.max(a, b), y + 0.4, 0.8, m.wall);
    H = r.range(25, 30);
    stack(c, X(2.4 + R * 2 + 0.8), y + 0.2, H, 1.3, { kind: 'square', bands: 5 });
  } else {
    // Hoffmann: a ring of chambers fired in turn, so it never goes out. Firing floor on top, under a roof on posts
    const L = gx0 - 4.4,
      dp = Math.min(14.5, yk - 3.2),
      x0 = X(2.4) < X(2.4 + L) ? X(2.4) : X(2.4 + L),
      y0 = yk - dp - 0.4,
      R = dp / 2,
      h = 3.5,
      pts = [];
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI;
      pts.push([x0 + L - R + Math.cos(a) * R, y0 + R + Math.sin(a) * R]);
    }
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI / 2 + (i / 8) * Math.PI;
      pts.push([x0 + R + Math.cos(a) * R, y0 + R + Math.sin(a) * R]);
    }
    const g = (p, k) => [x0 + L / 2 + (p[0] - x0 - L / 2) * (1 - k / (L / 2)), y0 + R + (p[1] - y0 - R) * (1 - k / R)];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i],
        q = pts[(i + 1) % pts.length],
        a = g(p, 0.8),
        b = g(q, 0.8);
      s.quad2([...p, 0], [...q, 0], [...b, h], [...a, h], m.wall);
      s.quad2([...a, h], [...b, h], [...b, h + 0.5], [...a, h + 0.5], m.trim);
    }
    poly(
      s,
      pts.map(p => [...g(p, 0.8), h + 0.5]),
      m.roof,
    );
    const k = Math.max(4, Math.round((L - dp) / 3.1));
    for (let i = 0; i < k; i++)
      for (const e of [0, 1]) {
        const u = x0 + R + ((L - dp) * (i + 0.5)) / k,
          f = e
            ? face(s, [u + 1.3, y0 + dp - 0.35], [u - 1.3, y0 + dp - 0.35], 0, 0, 2)
            : face(s, [u - 1.3, y0 + 0.35], [u + 1.3, y0 + 0.35], 0, 0, 0),
          open = c.busy && (i + e * 3) % 5 === 1;
        f.box(0, 0, 2.6, 3, -0.4, 0.42, m.wall);
        f.quad([0.6, 0, 0.44], [2, 0, 0.44], [2, 1.7, 0.44], [0.6, 1.7, 0.44], open ? m.soot : m.trim);
        f.tri([0.6, 1.7, 0.44], [2, 1.7, 0.44], [1.3, 2.4, 0.44], open ? m.soot : m.trim);
      }
    for (const a of [0, Math.PI]) mouths(c, a ? x0 + R : x0 + L - R, y0 + R, R - 0.3, 1, 1.2, 2.2, a);
    const q0 = x0 + 3,
      q1 = x0 + L - 3,
      np = Math.round((q1 - q0) / 3.4);
    for (let i = 0; i <= np; i++)
      for (const y of [y0 + 1.6, y0 + dp - 1.6])
        s.box(
          q0 + ((q1 - q0) * i) / np - 0.12,
          y - 0.12,
          h + 0.5,
          q0 + ((q1 - q0) * i) / np + 0.12,
          y + 0.12,
          h + 3.1,
          m.plank,
        );
    pitch(
      c,
      { x0: q0, y0: y0 + 1.4, x1: q1, y1: y0 + dp - 1.4, h: h + 3.1 },
      { axis: 'x', rise: 2.8, hip: [1, 1], hipk: 0.9, over: 0.7, long: L > 26 ? 0.8 : 0 },
    );
    for (let i = 0; i < 16; i++)
      if (c.kept)
        s.box(
          q0 + 2 + ((q1 - q0 - 4) * (i % 8)) / 7,
          y0 + 4 + (i >> 3) * (dp - 8.6),
          h + 0.5,
          q0 + 2.4 + ((q1 - q0 - 4) * (i % 8)) / 7,
          y0 + 4.4 + (i >> 3) * (dp - 8.6),
          h + 0.8,
          m.iron,
        );
    s.mass(x0 + 1.4, y0 + 1, 0, x0 + L - 1.4, y0 + dp - 1, h + 0.5);
    H = r.range(32, 38);
    const cx = X(gx0 - 0.2),
      cyy = Math.min(yk + 1.4, y0 + dp + 1.4);
    stack(c, cx, cyy, H, 1.75, { head: r.chance(0.5) ? 'crown' : 'corbel', kind: r.pick(['round', 'oct']) });
    stain(c, x0 + L / 2, y0 - 1, L * 0.56, 3.4, 0x5c4a3c);
    s.box(Math.min(cx, X(gx0 - 6)), cyy - 1, 0, Math.max(cx, X(gx0 - 6)), cyy, 1.2, m.wall);
  }
  // Gate, office and stacks waiting for the carter.
  const [p, q] = R2(gx0, gx1);
  road(c, p - 0.3, 0, q + 0.3, 2, 0x7c6450);
  gate(c, p, q, 0.6, 1.9, { leaf: m.pale });
  pales(c, X(0.3), 0.5, X(gx0 - 1), 0.5, 1.3);
  pales(c, X(gx1 + 1), 0.5, X(W - 0.3), 0.5, 1.3);
  const oy = Math.min(9, yk - 8),
    O = W - gx1 > 6.4 ? put(gx1 + 0.9, W - 1, 1.4, 6.4, 3.2, 1, { bay: 2.4, w: 1, h: 1.4 }) : 0;
  if (O) {
    pitch(c, O, { axis: 'y', rise: 1.7 });
    steps(O.F[sd(3)], m, 2.5, 1, 2.1, 1);
    pots(c, (O.x0 + O.x1) / 2, 5.6, 4, 5.9, 0.6, 1);
    if (c.busy) c.puff((O.x0 + O.x1) / 2, 5.6, 6.6);
  }
  const [b0, b1] = R2(gx1 + 0.6, W - 0.8);
  if (c.kept) {
    bricks(c, b0, O ? 8 : 2, b1, yk - 0.4, c.some(0.12, 0.95));
    const [e0, e1] = R2(3, gx0 - 2);
    bricks(c, e0, 1.3, e1, 2.6, c.some(0, 0.5));
  }
  if (c.busy) {
    cart(c, X((gx0 + gx1) / 2), 8, 1, c.bk[2]);
    heap(c, X(E1 + 1.6), sy1 - 13, 1.8, 1.6, 1.1, m.coal);
  }
  // Hacks: new bricks set out to dry in long low rows under boards, as far as the open ground goes.
  {
    const top =
        Math.min(
          ...[...s.masses, ...c.ghosts]
            .filter(q => q[2] - s.t.z < 1 && s.t.r === 0)
            .map(q => q[1] - s.t.y)
            .filter(y => y > 6),
          yk,
        ) - 2.6,
      [a, b] = R2(4, gx0 - 3.4),
      rows = Math.min(5, Math.floor((top - 4.6) / 2.3));
    for (let j = 0; j < rows; j++) {
      const y = 4.8 + j * 2.3;
      let x = a;
      while (x < b - 5) {
        const l = Math.min(b - x, 5.4);
        if (c.kept && c.q.chance(c.some(0.12, 0.94))) {
          const h = c.q.pick([0.7, 0.95, 0.95]);
          s.box(x, y, 0, x + l - 0.7, y + 0.55, h, green, c.q());
          s.box(x - 0.1, y - 0.15, h, x + l - 0.6, y + 0.7, h + 0.1, m.pale, c.q());
        } else if (c.kept) s.box(x, y + 0.1, 0, x + l - 0.7, y + 0.5, 0.08, m.plank);
        x += l;
      }
    }
    if (rows > 0) hands(c, 3, a, 3.6, b, 4.2 + rows * 2.3);
  }
  ruts(c, [
    [X((gx0 + gx1) / 2), 0.4],
    [X((gx0 + gx1) / 2), yk * 0.5],
    [X(gx0 - 2), yk],
    [X(E1 + 6), yk + 0.6],
  ]);
  hands(c, 3, X(gx1 + 2) - 2, 8, X(gx1 + 2) + 2, yk);
  neglect(c, { blocks });
  return H;
}

export const FOUNDRY = {
  stone: { w: 1, built: [1826, 1876], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM },
  brick: { w: 1.3, built: [1858, 1910], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
  iron: { w: 0.8, built: [1884, 1914], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
};
export function foundry(s, r, W, D, st) {
  const c = start(s, r, W, D, st, FOUNDRY, 1.2),
    T = c.grow().T,
    { m, name } = c,
    X = c.mx,
    R2 = c.R2,
    sd = side(c),
    blocks = [],
    iron = name === 'iron',
    sheet = iron ? m.M('corr', r.pick([0x6c6e68, 0x7a5c4c, 0x5c6862])) : 0;
  yard(c, 'dirt', 0x6c6154);
  worn(c, 5, [0x4e4740, 0x7c6c58]);
  const put = (a, b, y0, y1, h, k, o = {}) => {
    const [p, q] = R2(a, b),
      B = block(c, p, y0, q, y1, h, k, { bay: 3, w: 1.4, h: 1.8, sill: 1, arch: 1, ...o });
    blocks.push(B);
    return B;
  };
  // Casting hall: one tall room, a long ventilator on the ridge, a big round-headed window in the end wall.
  const hw = W * 0.64,
    y0 = D * 0.34,
    y1 = D - 2,
    h = iron ? 7.5 : 8,
    half = (y1 - y0) / 2,
    A = put(2, hw, y0, y1, h, 1, {
      bay: 3.8,
      w: 2,
      h: 4.4,
      sill: 2,
      div: 3,
      rail: 0.5,
      ring: m.trim,
      fin: { d: 0.3, w: 0.7, up: 0 },
      plinth: m.trim,
      wall: iron ? sheet : undefined,
      on: { 1: { blank: 1 }, 3: { blank: 1 } },
    }),
    roof = pitch(c, A, {
      axis: 'x',
      rise: half * 0.62,
      long: Math.min(1.7, half * 0.17),
      mat: iron ? sheet : m.shingle,
      cope: iron ? 0 : m.trim,
      lights: { every: 4.4, w: 1.6, v: [0.25, 0.5] },
    });
  mold([A.F[0], A.F[2]], h - 0.35, 0.35, 0.25, m.trim);
  for (const f of [A.F[1], A.F[3]]) {
    const u = f.W / 2,
      w = Math.min(4.6, f.W * 0.3);
    arched(f, m, u, w, 5.4, { arch: 1, open: c.busy && f.side === sd(1) });
    f.box(u - 1.5, h - 0.2, u + 1.5, h + 1.9, 0, 0.1, m.trim);
    f.quad(
      [u - 1.25, h, 0.12],
      [u + 1.25, h, 0.12],
      [u + 1.25, h + 1.7, 0.12],
      [u - 1.25, h + 1.7, 0.12],
      m.glass,
      r(),
    );
    for (const e of [-0.42, 0.42]) f.box(u + e - 0.06, h, u + e + 0.06, h + 1.7, 0.12, 0.16, m.iron);
  }
  // Cupolas: iron shafts lined with firebrick, charged from a stage at the back of the yard side.
  const ux = hw + 2.6,
    n = W > 44 ? 2 : 1,
    cy = y1 - 3.4,
    CH = h + half * 0.62 + 5;
  for (let i = 0; i < n; i++) {
    const x = X(ux),
      y = cy - i * 4.4;
    s.box(x - 1.5, y - 1.5, 0, x + 1.5, y + 1.5, 1.1, m.wall);
    lathe(
      s,
      x,
      y,
      [
        [1.1, 1.35],
        [6.2, 1.35],
        [7.6, 0.95],
        [CH - i * 1.4, 0.85],
        [CH - i * 1.4, 1.02],
        [CH - i * 1.4 + 0.3, 1.02],
      ],
      14,
      m.rust,
      m.soot,
    );
    for (const z of [2, 3.5, 5, 9.5])
      lathe(
        s,
        x,
        y,
        [
          [z, (z > 7 ? 0.95 : 1.38) + 0.06],
          [z + 0.16, (z > 7 ? 0.94 : 1.38) + 0.06],
        ],
        14,
        m.iron,
      );
    const t = CH - i * 1.4;
    for (const a of [0.5, 2.6, 4.7])
      strut(
        s,
        [x + Math.cos(a) * 0.85, y + Math.sin(a) * 0.85, t],
        [x + Math.cos(a) * 0.85, y + Math.sin(a) * 0.85, t + 1.1],
        0.1,
        0.1,
        m.iron,
      );
    s.cyl(x, y, t + 1, 1.35, t + 1.8, 0.15, 12, m.iron);
    s.mass(x - 1, y - 1, 0, x + 1, y + 1, 7);
    s.mass(x - 0.7, y - 0.7, 7, x + 0.7, y + 0.7, t);
    if (!i || c.busy) c.puff(x, y, t + 1.4);
  }
  {
    const [p, q] = R2(ux + 1.4, ux + 4.6),
      a = cy - (n - 1) * 4.4 - 1.6,
      b = y1 - 0.6;
    s.box(p, a, 5, q, b, 5.25, m.plank);
    for (const x of [p + 0.2, q - 0.2])
      for (const y of [a + 0.2, b - 0.2]) s.box(x - 0.15, y - 0.15, 0, x + 0.15, y + 0.15, 5, m.iron);
    for (const y of [a + 0.1, b - 0.1]) strut(s, [p, y, 6.1], [q, y, 6.1], 0.08, 0.08, m.iron);
    strut(s, [X(ux + 4.5), a, 6.1], [X(ux + 4.5), b, 6.1], 0.08, 0.08, m.iron);
    const f = [X(ux + 3), a, 5.1],
      g = [X(ux + 3), Math.max(3, a - 6.5), 0.1];
    strut(s, f, g, 1, 0.16, m.plank);
    pitch(
      c,
      { x0: p, y0: a, x1: q, y1: b, h: 7.8 },
      { axis: 'y', rise: 0.8, mat: iron ? sheet : m.shingle, wall: m.tarred, over: 0.2 },
    );
    for (const y of [a + 0.2, b - 0.2]) strut(s, [X(ux + 4.4), y, 5], [X(ux + 4.4), y, 7.8], 0.14, 0.14, m.iron);
  }
  // Pattern store on the street: timber patterns for everything they ever cast, so three floors and few windows.
  // Fitting shop and office beside it.
  const ps = Math.max(10, W * 0.26),
    ph = 9.6,
    B = put(1.4, ps, 1.5, y0 - 0.4 > 12 ? 12 : y0 - 0.2, ph, 3, {
      bay: 2.8,
      w: 1.1,
      h: 1.5,
      sill: 1,
      quoin: m.trim,
      plinth: m.trim,
      eave: m.trim,
      wall: m.wall,
    });
  pitch(c, B, { axis: 'y', rise: (B.x1 - B.x0) * 0.36, cope: iron ? 0 : m.trim, lights: { every: 3, w: 1.1 } });
  hoist(c, B.F[0], B.F[0].W / 2, ph, 3, 3.2, { from: 1 });
  arched(B.F[0], m, B.F[0].W / 2, 2, 2.5, {});
  const f1 = Math.min(hw - 1, W * 0.6),
    G = put(ps + 0.1, f1, 1.7, Math.min(9, y0 - 2.4), 4.6, 1, {
      bay: 3,
      w: 1.8,
      h: 2.3,
      sill: 1.1,
      div: 3,
      plinth: m.trim,
      on: { [sd(3)]: false },
    });
  pitch(c, G, { axis: 'x', rise: 2.2, lights: { every: 4, w: 1.4 } });
  steps(G.F[0], m, c.flip ? 1.4 : G.F[0].W - 1.4, 1.2, 2.3);
  G.F[0].box(G.F[0].W * 0.12, 3.75, G.F[0].W * 0.8, 4.45, 0, 0.1, m.M('sign', 0x3a3230, { age: 0.5 }), 0.3);
  {
    const [p, q] = R2(f1 - 3, f1);
    pots(c, (p + q) / 2, 5.4, 5.6, 8, 0.7, 2);
    if (c.busy) c.puff((p + q) / 2, 5.4, 8.6);
  }
  if (y0 - 2.4 > 9.4 || !iron)
    stack(c, X(ps + 2.4), y0 - 1.5, iron ? 20 : 22, 1.05, { kind: name === 'stone' ? 'square' : 'round', bands: 3 });
  // Yard: gate, derrick, sand, coke, pig iron, moulding boxes and finished castings.
  const g0 = f1 + 1.4,
    g1 = g0 + 4.4,
    [p, q] = R2(g0, g1);
  road(c, p - 0.3, 0, q + 0.3, cy - 6, 0x5e564c);
  gate(c, p, q, 0.6, 2.3);
  wall(c, X(g1 + 1), 0.6, X(W - 0.4), 0.6, 1.9);
  wall(c, X(W - 0.4), 0.6, X(W - 0.4), D - 0.5, 1.9);
  wall(c, X(W - 0.4), D - 0.5, X(hw + 0.4), D - 0.5, 1.9);
  const dx = X(hw + 4.6),
    dy = y0 + 1.2;
  if (!(c.st.ruin > 0.5)) {
    const n = c.mark();
    for (const [a, b] of [
      [1.25, 0.16],
      [0.16, 1.25],
    ])
      s.box(dx - a, dy - b, a > b ? 0 : 0.2, dx + a, dy + b, a > b ? 0.24 : 0.44, m.plank);
    s.box(dx - 0.34, dy - 0.34, 0.3, dx + 0.34, dy + 0.34, 0.56, irons(c).old);
    /* crossed baulks, and the shoe the mast turns in */ strut(s, [dx, dy, 0.3], [dx, dy, 7.6], 0.34, 0.34, m.pale);
    const jx = dx + (c.flip ? -1 : 1) * 4.4,
      jy = dy - 2.6;
    strut(s, [dx, dy, 1.2], [jx, jy, 6.8], 0.28, 0.28, m.pale);
    strut(s, [dx, dy, 7.4], [jx, jy, 6.8], 0.1, 0.1, m.iron);
    strut(s, [jx, jy, 6.7], [jx, jy, 3], 0.08, 0.08, m.iron);
    for (const [a, b] of [
      [3.4, 3],
      [-1.8, 4],
    ])
      if (dx + a > 1 && dx + a < W - 1) strut(s, [dx, dy, 7.4], [dx + a, dy + b, 0.1], 0.14, 0.14, m.pale);
    wheel(s, dx + 0.4, dy, 1.4, 0.5, 'y', m.iron, { n: 10, spokes: 4, w: 0.2 });
    if (c.busy) wheel(s, jx, jy, 2.35, 0.72, 'y', irons(c).fresh, { n: 14, spokes: 6, w: 0.22, t: 0.14, sw: 0.09 });
    c.due('derrick', 0.3, 4, n);
  }
  stain(c, X(hw + 4), cy - 4, 9, 9, 0x38332e);
  stain(c, X(W - 5), 9, 7, 8, 0x443d36);
  const pile = c.some(0.35, 1) * clamp01(0.45 + T.y / 5),
    x9 = W - 3.4;
  heap(c, X(x9), 4.6, 2.6, 2.2, 1.6 * pile, m.M('dirt', 0x7a6a50, { plant: 1 }));
  heap(c, X(x9), 10, 2.4, 2.4, 1.7 * pile, m.M('heap', 0x343232, { plant: 1, c2: srgb(0x54504d), size: 0.12 }));
  const cast = irons(c).old;
  if (c.kept)
    for (const e of [-1.25, 0.2]) pigs(c, X(x9) + e, 13.8 + (e > 0 ? 0.3 : 0), 1.1, c.busy ? (e > 0 ? 6 : 8) : 2);
  {
    const l0 = 17.5,
      l1 = D - 9,
      [p, q] = R2(W - 5.4, W - 0.7),
      xi = c.flip ? q : p,
      xo = c.flip ? p : q;
    if (l1 - l0 > 5 && W - 5.4 > ux + 5.2) {
      const n = c.mark(),
        k = Math.max(2, Math.round((l1 - l0) / 3));
      for (let i = 0; i <= k; i++)
        s.box(xi - 0.14, l0 + ((l1 - l0) * i) / k - 0.14, 0, xi + 0.14, l0 + ((l1 - l0) * i) / k + 0.14, 2.8, m.iron);
      for (const [d, M] of [
        [0, iron ? sheet : m.shingle],
        [-0.14, m.under],
      ])
        s.quad(
          [xo, l0 - 0.3, 4 + d],
          [xo, l1 + 0.3, 4 + d],
          [xi + (c.flip ? 0.4 : -0.4), l1 + 0.3, 2.7 + d],
          [xi + (c.flip ? 0.4 : -0.4), l0 - 0.3, 2.7 + d],
          M,
        );
      for (const y of [l0, l1]) {
        s.quad([xo, y, 0], [xi, y, 0], [xi, y, 2.7], [xo, y, 3.9], m.tarred);
      }
      s.mass(p + 0.6, l0 + 0.4, 0, q - 0.6, l1 - 0.4, 2.6);
      if (c.kept)
        for (let i = 0; i < Math.round(c.some(1, 7)); i++) {
          const y = l0 + 0.8 + i * 0.85;
          if (y < l1 - 1) {
            const k = c.q.int(2, 5);
            c.q();
            for (let u = p + 0.9; u < q - 1.3; u += 1.2)
              flasks(c, u, y, Math.max(1, k - (u > p + 1.5 ? 1 : 0)), 1, 0.62);
          }
        }
      c.due('box store', 0.8, 6, n, 0, 2.6);
    }
  } // open store for moulding boxes
  ruts(c, [
    [X((g0 + g1) / 2), 0.4],
    [X((g0 + g1) / 2), 12],
    [X(hw + 7), 18],
    [X(hw + 6), cy - 6],
  ]);
  hands(c, 6, X(hw + 5.5) - 4, 9, X(hw + 5.5) + 4, cy - 6);
  if (c.kept) {
    const px = Math.min(...R2(W - 11.4, W - 6.6)),
      N = Math.round(c.some(0, 3));
    for (let j = 0; j < N; j++)
      if (13 + j * 3.4 < cy - 8)
        pipes(c, px + 4.6 - j * 0.3, 10.4 + j * 3.4, 2.9, [0.3, 0.21, 0.15][j], [5, 7, 9][j], 1, j ? 3 : 2);
  } // cast pipes waiting for the carter
  if (c.busy) {
    const glow = s.material({ type: 'lit', c: srgb(0xd8702c), age: 0 }),
      f = A.F[sd(1)];
    const sand = s.material({ type: 'heap', c: srgb(0x3a2f27), c2: srgb(0x4a3b2e), size: 0.09, plant: 1 }),
      mid = f.W / 2;
    // the sand bed before the doors, with iron just run into it: one channel along the wall and the pigs side by side
    // off it, some already dull
    f.box(mid - 1.45, 0, mid + 1.45, 0.13, 0.1, 1.75, sand, 0.4);
    f.quad(
      [mid - 1.3, 0.14, 0.36],
      [mid + 1.2, 0.14, 0.33],
      [mid + 1.2, 0.14, 0.2],
      [mid - 1.3, 0.14, 0.22],
      glow,
      0.5,
    );
    const dull = s.material({ type: 'lit', c: srgb(0x7c2c16), age: 0 });
    for (let i = 0; i < 8; i++) {
      const u = mid - 1.2 + i * 0.32 + ((i * 7) % 3) * 0.02,
        e = 1.32 + ((i * 5) % 4) * 0.08;
      f.quad(
        [u, 0.14, e],
        [u + 0.13, 0.14, e - 0.02],
        [u + 0.13, 0.14, 0.3],
        [u, 0.14, 0.3],
        i % 3 === 1 || i > 5 ? dull : glow,
        0.5,
      );
    }
    const g = f.at(f.W / 2, 2, 2);
    s.lamp(g[0], g[1], g[2], 14, [1, 0.5, 0.18], 12);
  } // iron running inside
  if (c.busy) {
    const q1 = c.q;
    for (let i = 0; i < Math.round(9 * c.work); i++) {
      const x = X(hw + 2.2 + (i % 3) * 1.7),
        y = y0 + 3.8 + Math.floor(i / 3) * 1.5;
      if (y < cy - 9) {
        const k = q1.int(1, 4),
          what = 'fgfwfgwfg'[i];
        if (what === 'g') gratings(c, x - 0.58, y - 0.32, 3 + k);
        else if (what === 'w') wheels(c, x, y, 0.62, 1 + (k >> 1));
        else flasks(c, x - 0.52, y - 0.4, k);
      }
    }
    for (let i = 0; i < 5; i++) column(c, X(g0 - 1), 9.6 + i * 0.52, 3.1, 0.14, c.flip ? 0 : 2);
    railings(c, X(g0 - 7) - 0.8, y0 - 0.32, 3);
    wheel(s, X(g1 + 1.4), 3.2, 1.15, 1.1, 'x', cast, { n: 16, spokes: 6, w: 0.3 });
    wheel(s, X(g1 + 2), 4, 1.15, 1.1, 'x', cast, { n: 16, spokes: 6, w: 0.3 });
    cart(c, X((g0 + g1) / 2), 9, 1, cast, {
      dray: 1,
      pile: () => {
        for (const [e, z] of [
          [-0.5, 1.02],
          [0, 1.02],
          [0.5, 1.02],
        ])
          column(c, -2.1, e, 3.2, 0.15, 0, z);
        flatWheel(c, -1, 0, 0.6, 1.55);
      },
    });
  }
  neglect(c, { blocks });
  return CH + 2;
}

export const BREWERY = {
  tower: { w: 1.2, built: [1866, 1914], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
  malt: { w: 1, built: [1830, 1884], wall: 'stone', hex: STONE, slate: TILE, trim: TRIM },
  country: { w: 0.8, built: [1810, 1872], wall: 'brick', hex: [0x9c5e44, 0xa86c50, 0x8c5440], slate: TILE, trim: TRIM },
};
export function brewery(s, r, W, D, st) {
  const c = start(s, r, W, D, st, BREWERY, 1.2),
    { m, name } = c.grow(),
    X = c.mx,
    R2 = c.R2,
    sd = side(c),
    blocks = [],
    big = name === 'tower',
    malt = name === 'malt';
  yard(c, 'road', 0x7c7264);
  worn(c, 3, [0x6c6250]);
  stain(c, X(5), D * 0.5, 5, 5, 0x4c453c);
  const put = (a, b, y0, y1, h, k, o = {}) => {
    const [p, q] = R2(a, b),
      B = block(c, p, y0, q, y1, h, k, {
        bay: 2.8,
        w: 1.3,
        h: 1.9,
        sill: 1,
        arch: 1,
        plinth: m.trim,
        quoin: m.trim,
        ...o,
      });
    blocks.push(B);
    return B;
  };
  // Brewhouse: water at the top, beer at the bottom, so it stands tall. Louvres round the cooling floor.
  const a1 = Math.max(9, W * 0.29),
    y1 = 1.4 + Math.min(10.5, D * 0.33),
    n = big ? 5 : malt ? 3 : 4,
    fh = big ? 3.5 : 3.3,
    h = n * fh,
    B = put(1.6, a1, 1.4, y1, h, n, {
      ring: big ? m.trim : 0,
      belt: big ? m.trim : 0,
      eave: m.trim,
      on: { [sd(1)]: { blank: 0 } },
    }),
    cx = (B.x0 + B.x1) / 2,
    cy = (B.y0 + B.y1) / 2;
  {
    const lz = h,
      lh = 2.6,
      q = big ? 0.5 : 0.9;
    s.box(B.x0 + q, B.y0 + q, lz, B.x1 - q, B.y1 - q, lz + lh, m.under);
    const F = ring(s, rect(B.x0 + q, B.y0 + q, B.x1 - q, B.y1 - q));
    for (const f of F) {
      for (let k = 0; k < 5; k++)
        f.quad(
          [0.2, lz + 0.25 + k * 0.45, 0.2],
          [f.W - 0.2, lz + 0.25 + k * 0.45, 0.2],
          [f.W - 0.2, lz + 0.58 + k * 0.45, 0.02],
          [0.2, lz + 0.58 + k * 0.45, 0.02],
          m.white,
        );
      for (let i = 0; i <= 4; i++)
        f.box(Math.max(0, (f.W * i) / 4 - 0.15), lz, Math.min(f.W, (f.W * i) / 4 + 0.15), lz + lh, 0, 0.24, m.white);
    }
    flat(c, B, 0.3);
    const T = { x0: B.x0 + q, y0: B.y0 + q, x1: B.x1 - q, y1: B.y1 - q, h: lz + lh };
    if (big) {
      mold(F, lz + lh - 0.1, 0.3, 0.45, m.trim);
      pitch(c, T, { axis: 'x', rise: 4.2, hip: [1, 1], hipk: 0.72, over: 0.5 });
      for (const e of [-1, 1]) {
        const x = cx + e * (T.x1 - T.x0) * 0.13;
        strut(s, [x, cy, lz + lh + 4], [x, cy, lz + lh + 6.2], 0.1, 0.1, m.iron);
      }
      strut(s, [cx, cy, lz + lh + 4], [cx, cy, lz + lh + 9], 0.13, 0.13, m.white);
      s.box(cx, cy - 0.04, lz + lh + 7.7, cx + 1.9, cy + 0.04, lz + lh + 8.9, m.M('plain', 0x7c2c26));
    } else pitch(c, T, { axis: 'x', rise: 2.6, hip: [1, 1], over: 0.4, vents: 1, vs: 0.55 });
  }
  hoist(c, B.F[0], B.F[0].W / 2, h - 1, n, fh, { d: 1.2, from: 2 });
  steps(B.F[0], m, B.F[0].W / 2, 1.3, 2.4);
  if (big)
    for (const f of [B.F[0], B.F[sd(3)]])
      f.box(0.7, h - 0.55, f.W - 0.7, h + 0.25, 0, 0.22, m.M('sign', 0x2c4434, { age: 0.4 }), 0.2);
  if (c.busy) c.puff(cx, cy, h + 5);
  // Front range with the dray arch, then the yard behind it.
  const g1 = W - 2,
    hf = big ? 7 : 6,
    m0 = a1 + 0.05,
    F = put(m0, g1, 1.8, 8, hf, 2, { ring: 0, bay: 2.9, on: { [sd(3)]: false }, eave: m.trim }),
    f = F.F[0],
    fu = c.flip ? 0.3 : 0.7;
  pitch(c, F, {
    axis: 'x',
    rise: 2.4,
    hip: c.flip ? [0, 0] : [0, 0],
    cope: malt ? m.trim : 0,
    lights: { every: 5, sides: [1] },
  });
  arched(f, m, f.W * fu, 3.4, 4, { arch: 1, open: c.busy });
  arched(F.F[2], m, f.W * (1 - fu), 3.4, 4, { arch: 1, open: c.busy });
  if (s.info && c.busy) s.info.through = [f.at(f.W * fu, 0, 0), F.F[2].at(f.W * (1 - fu), 0, 0)];
  /* life/: a cart goes in at one arch and out at the other */ {
    const ku = f.W * fu;
    f.box(ku - 2.6, 4.9, ku + 2.6, 5.8, 0, 0.12, m.M('sign', big ? 0x2c4434 : 0x4c2c24, { age: 0.4 }), 0.7);
  }
  pots(c, X(g1 - 1.3), 4.9, hf + 1.4, hf + 4, 0.8, 3);
  if (c.busy) c.puff(X(g1 - 1.3), 4.9, hf + 4.8);
  // Maltings along the back: low floors, small windows, and the drying kiln with its cowl.
  const mh = malt ? 8 : 6.6,
    mn = malt ? 3 : 2,
    d0 = D - 1.8 - Math.min(8.6, D * 0.27),
    kw = D - 1.8 - d0,
    K = [],
    k2 = malt && W > 34 ? 2 : 1,
    ends = [
      [1.8, 1.8 + kw],
      [W - 1.8 - kw, W - 1.8],
    ].slice(0, k2),
    ma = ends[0][1] + 0.05,
    mb = k2 === 2 ? ends[1][0] - 0.05 : W - 1.8;
  const M = put(ma, mb, d0, D - 1.8, mh, mn, {
    bay: 2.4,
    w: 0.8,
    h: 0.95,
    sill: 0.95,
    div: 1,
    on: { [sd(3)]: false, ...(k2 === 2 ? { [sd(1)]: false } : {}) },
  });
  pitch(c, M, { axis: 'x', rise: kw * 0.42 });
  hoist(c, M.F[0], M.F[0].W * (c.flip ? 0.3 : 0.7), mh, mn, mh / mn, { from: 1, d: 1.1 });
  for (const [p, q] of ends) {
    const Kb = put(p, q, d0, D - 1.8, mh + 1.2, 2, { bay: 3.4, w: 0.8, h: 0.9, sill: 1.4, div: 1, eave: m.trim }),
      x = (Kb.x0 + Kb.x1) / 2,
      y = (Kb.y0 + Kb.y1) / 2,
      z = mh + 1.2,
      q0 = kw / 2 + 0.3,
      t = 1,
      rz = z + kw * 0.95;
    for (let i = 0; i < 4; i++) {
      const R = rect(x - q0, y - q0, x + q0, y + q0),
        S = rect(x - t, y - t, x + t, y + t),
        a = R[i],
        b = R[(i + 1) & 3],
        e = S[(i + 1) & 3],
        g = S[i];
      s.quad([...a, z], [...b, z], [...e, rz], [...g, rz], m.shingle);
      strut(s, [...a, z + 0.08], [...g, rz + 0.08], 0.24, 0.14, m.ridge);
    }
    s.box(x - q0, y - q0, z - 0.2, x + q0, y + q0, z, m.under);
    s.mass(x - 1.4, y - 1.4, z, x + 1.4, y + 1.4, rz);
    cowl(c, x, y, rz - 0.1, 1.15, 2.2, m.white, m.white);
    if (c.busy) c.puff(x, y, rz + 3.4);
  }
  // Boiler, copper stack, cooperage and casks.
  const sx = X(1.6 + 2.2),
    sy = (y1 + d0) / 2 + 0.6;
  stack(c, sx, sy, big ? r.range(24, 29) : malt ? 17 : 15, big ? 1.25 : 0.9, {
    kind: big ? r.pick(['round', 'oct']) : 'square',
    bands: 3,
    head: big && r.chance(0.5) ? 'crown' : 'corbel',
  });
  heap(c, X(6.6), sy + 0.6, 1.9, 1.4, c.busy ? 1 : 0.4, m.coal);
  const L0 = W - 6.6,
    ly0 = 8.8,
    ly1 = d0 - 1.4;
  if (ly1 - ly0 > 4) {
    const sn = c.mark(),
      [p, q] = R2(L0, W - 1.4);
    s.box(c.flip ? p : q - 0.3, ly0, 0, c.flip ? p + 0.3 : q, ly1, 3, m.wall);
    const kk = Math.max(2, Math.round((ly1 - ly0) / 2.6)),
      xi = c.flip ? q : p;
    for (let i = 0; i <= kk; i++)
      s.box(
        xi - 0.12,
        ly0 + ((ly1 - ly0) * i) / kk - 0.12,
        0,
        xi + 0.12,
        ly0 + ((ly1 - ly0) * i) / kk + 0.12,
        2.6,
        m.plank,
      );
    const a = c.flip ? p : q;
    s.quad(
      [a, ly0 - 0.2, 3.8],
      [a, ly1 + 0.2, 3.8],
      [xi + (c.flip ? 0.3 : -0.3), ly1 + 0.2, 2.6],
      [xi + (c.flip ? 0.3 : -0.3), ly0 - 0.2, 2.6],
      m.shingle,
    );
    s.quad(
      [a, ly0 - 0.2, 3.65],
      [a, ly1 + 0.2, 3.65],
      [xi + (c.flip ? 0.3 : -0.3), ly1 + 0.2, 2.45],
      [xi + (c.flip ? 0.3 : -0.3), ly0 - 0.2, 2.45],
      m.under,
    );
    s.mass(Math.min(a, xi) + 0.5, ly0 + 0.5, 0, Math.max(a, xi) - 0.5, ly1 - 0.5, 2.4);
    c.due('cask shed', 0.6, 6, sn, 0, 2.4);
  } // open cask shed
  if (c.kept) {
    const x0 = a1 + 1.6,
      x1 = L0 - 1.4,
      yb = d0 - 2.6;
    for (let i = 0; x0 + i * 1 < x1 - 3; i++)
      for (let k = 0; k < 2; k++)
        if (c.q.chance(c.some(0.15, 0.92))) {
          const n = c.mark();
          lying(c, X(x0 + i) - (c.flip ? 0.5 : 0), yb + k * 1.05, 0, 0.43, 'y');
          if (i % 2 && c.busy && !k) lying(c, X(x0 + i) - (c.flip ? 0 : 0.5), yb + 0.1, 0.74, 0.43, 'y');
          c.due('cask' + i + ',' + k, 0.03, 1.6, n);
        }
    if (c.busy) {
      hands(c, 5, X((x0 + x1) / 2) - 5, ly0 + 1, X((x0 + x1) / 2) + 5, yb - 1);
      for (let i = 0; i < Math.round(9 * c.work); i++)
        barrel(c, X(W - 3 - (i % 3)), ly0 + 1.2 + Math.floor(i / 3) * 1.05);
      for (let i = 0; i < Math.round(7 * c.work); i++) barrel(c, X(a1 + 1.1 + c.q() * 2.2), 9.4 + c.q() * 3);
      cart(c, X((x0 + x1) / 2 + 1.5), (ly0 + yb) / 2 - 0.4, c.flip ? 2 : 0, 'barrels', { dray: 1, hex: 0x6c2c24 });
      if (c.work > 0.5 && yb - ly0 > 6.4)
        cart(c, X((x0 + x1) / 2 - 1), (ly0 + yb) / 2 - 3, c.flip ? 2 : 0, 'barrels', { dray: 1, hex: 0x6c2c24 });
    }
  }
  wall(c, X(0.4), y1, X(0.4), D - 0.5, 2);
  wall(c, X(W - 0.4), 8, X(W - 0.4), D - 0.5, 2);
  wall(c, X(0.4), D - 0.4, X(W - 0.4), D - 0.4, 1.8);
  lampBracket(c, f, f.W * fu + 2.5, 3.6);
  neglect(c, { blocks });
  return h + 7;
}
