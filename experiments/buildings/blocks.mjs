// Shared by shops, towers and industry: footprints with any corners, cheap window grids, roof edges, signs and yards.
import { srgb } from './shade.mjs';
import * as P from './parts.mjs';
import { grown, creeper } from './plants.mjs';
import { face, mold, pickW, pickStyle, yearsOf, roofLife } from './walkup.mjs';
import { cos, hypot, pow, sin } from '../prototype/core/sums.mjs';

// A style comes from the odds, or from the building's own date when st.built is set. Outside every range, the nearest
// style wins.
export { pickStyle, yearsOf };
export function begin(s, r, W, D, st0, table) {
  const name = pickStyle(r, table, st0, W, D),
    Y = table[name];
  s.lot = [W, D, st0.mid];
  if (s.info) s.info.name = name;
  const st = { ...st0, age: st0.age ?? st0.roll.range(0.2, 0.6), old: yearsOf(st0, Y.built) },
    O = st.old || 0,
    hist = st.hist.fork(),
    flip = r.chance(0.5);
  const c = {
    s,
    r,
    W,
    D,
    st,
    name,
    Y,
    O,
    hist,
    flip,
    vac: !!st.vac,
    gone: (st.boarded || 0) > 0.3,
    now: st.year ?? 1975,
    mx: x => (flip ? W - x : x),
    R2: (a, b) => (flip ? [W - b, W - a] : [a, b]),
  };
  c.mats = (hex, wall = Y.wall) => {
    const m = P.mats(s, r, st, {
      wall,
      hex: hex ?? r.pick(Y.hex),
      trim: r.pick(Y.trim),
      roof: r.pick(Y.slate ?? [0x5c5450, 0x4a4e52]),
    });
    m.infill = m.M('brick', 0xa88c74);
    m.newframe = m.M('plain', 0xd4d6d4, { old: 0, age: 0.1 });
    m.leaf = s.material({ type: 'leaf', c: srgb(0x50703a), age: 0 });
    m.side = Y.wall === 'brick' || Y.wall === 'stone' ? m.M('brick', r.pick([0x946450, 0x8c6c54, 0x9c7c60])) : m.wall;
    m.lit = s.material({ type: 'lit', c: srgb(0xe8d8a8), age: 0 });
    return m;
  };
  c.tree = (x, y, k, max, kinds = Y.trees ?? ['round', 'vase'], lean) => {
    const kind = kinds[Math.floor(hist() * kinds.length)],
      h = hist.range(0.75, 1.05);
    return st.old === undefined
      ? P.tree(s, r, x, y, k, st)
      : grown(s, r, x, y, 2.4 + (max * h - 2.4) * pow(O, 0.75), kind, { bare: st.bare, lean });
  };
  c.car = (x, y, rot = 0, odds = 0.6) => {
    if (st.roll.chance(st.cars === undefined ? odds : (st.cars * odds) / 0.6) && c.now > 1911)
      P.car(s, st.roll, x, y, rot);
  };
  c.lawn = (x0, y0, x1, y1, hex = 0x4c6638, z = 0.035) =>
    P.ground(s, x0, y0, x1, y1, 'grass', c.vac ? 0x5a5c38 : hex, z, { dry: c.vac ? 0.8 : 0 });
  c.pave = (x0, y0, x1, y1, kind = 'road', z = 0.03) =>
    P.ground(
      s,
      x0,
      y0,
      x1,
      y1,
      c.st.wild && kind === 'road' ? 'dirt' : kind,
      { road: 0x6c6660, conc: 0xa09a90, dirt: 0x8a7c68, walk: 0xa89c90 }[kind],
      z,
    );
  const vineOn = hist() < (Y.vine ?? 0),
    vineSide = hist.int(0, 3),
    vs = hist.fork();
  c.climb = (f, z1, holes = [], any) => {
    if (!vineOn || (O < 0.15 && !st.ruin) || (!any && f.side !== vineSide) || f.W < 3) return;
    creeper(s, f, vs, Math.min(z1, 15), holes, {
      grow: Math.min(1, 0.9 * pow(O, 0.7) + 0.3 * (st.ruin || 0)),
      age: st.age,
      bare: st.bare,
    });
  };
  c.weeds = (n = 14) => {
    if (st.wild) for (let i = 0; i < n; i++) P.shrub(s, st.roll, st.roll() * W, st.roll() * D, st.roll.range(0.4, 1.2));
  };
  return c;
}

// ---- Footprints: convex rings of points, counter-clockwise from the front left.
export const rect = (x0, y0, x1, y1) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
export const cham = (x0, y0, x1, y1, c, [a, b, d, e] = [1, 1, 1, 1]) => [
  ...(a
    ? [
        [x0, y0 + c],
        [x0 + c, y0],
      ]
    : [[x0, y0]]),
  ...(b
    ? [
        [x1 - c, y0],
        [x1, y0 + c],
      ]
    : [[x1, y0]]),
  ...(d
    ? [
        [x1, y1 - c],
        [x1 - c, y1],
      ]
    : [[x1, y1]]),
  ...(e
    ? [
        [x0 + c, y1],
        [x0, y1 - c],
      ]
    : [[x0, y1]]),
];
export const round = (x0, y0, x1, y1, R, on = [1, 1, 1, 1], k = 4) => {
  const o = [],
    C = [
      [x0 + R, y0 + R, Math.PI],
      [x1 - R, y0 + R, 1.5 * Math.PI],
      [x1 - R, y1 - R, 0],
      [x0 + R, y1 - R, 0.5 * Math.PI],
    ],
    K = rect(x0, y0, x1, y1);
  C.forEach(([x, y, a], i) => {
    if (!on[i]) {
      o.push(K[i]);
      return;
    }
    for (let j = 0; j <= k; j++) {
      const t = a + ((j / k) * Math.PI) / 2;
      o.push([x + cos(t) * R, y + sin(t) * R]);
    }
  });
  return o;
};
export const circle = (x, y, R, n = 20) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((i - 0.5) / n) * 6.2832 - Math.PI / 2;
    return [x + cos(t) * R, y + sin(t) * R];
  });
const dirs = pts =>
  pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length],
      l = hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  });
export const shrink = (pts, d) => {
  const u = dirs(pts),
    n = pts.length;
  return pts.map((p, i) => {
    const a = u[(i + n - 1) % n],
      b = u[i],
      A = [a[1], -a[0]],
      B = [b[1], -b[0]],
      k = d / (1 + A[0] * B[0] + A[1] * B[1]);
    return [p[0] - (A[0] + B[0]) * k, p[1] - (A[1] + B[1]) * k];
  });
};
export const box4 = pts => [
  Math.min(...pts.map(p => p[0])),
  Math.min(...pts.map(p => p[1])),
  Math.max(...pts.map(p => p[0])),
  Math.max(...pts.map(p => p[1])),
];
export const inside = (pts, x, y) =>
  pts.every((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= 0;
  });
export const ring = (s, pts) => {
  const u = dirs(pts),
    n = pts.length,
    k = i => {
      const a = u[(i + n - 1) % n],
        b = u[i % n],
        c = a[0] * b[0] + a[1] * b[1];
      return Math.sqrt(Math.max(0, (1 - c) / (1 + c + 1e-6)));
    };
  const F = pts.map((p, i) => {
    const [x, y] = u[i];
    const f = face(
        s,
        p,
        pts[(i + 1) % n],
        Math.min(1, k(i)),
        Math.min(1, k(i + 1)),
        x > 0.75 ? 0 : y > 0.75 ? 1 : x < -0.75 ? 2 : y < -0.75 ? 3 : 5,
      ),
      L = s.lot;
    f.cap = !L
      ? 9
      : f.side === 1 && L[2]
        ? L[0] - p[0] + 0.5
        : f.side === 2
          ? L[1] - p[1] + 0.5
          : f.side === 3
            ? p[0] + 0.5
            : 9;
    return f;
  });
  F.forEach((f, i) => {
    if (f.side === 5) f.cap = Math.min(F[(i + n - 1) % n].cap, F[(i + 1) % n].cap) + 0.1;
  });
  F.forEach((f, i) => {
    f.c0 = F[(i + n - 1) % n].cap;
    f.c1 = F[(i + 1) % n].cap;
  });
  return F;
};
export const prism = (s, pts, z0, z1, mat, top = mat) => {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      q = pts[(i + 1) % pts.length];
    s.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], mat);
  }
  for (let i = 1; i < pts.length - 1; i++) s.tri([...pts[0], z1], [...pts[i], z1], [...pts[i + 1], z1], top);
};
export const cone = (s, pts, z0, z1, mat, k = 0) => {
  const n = pts.length,
    cx = pts.reduce((a, p) => a + p[0], 0) / n,
    cy = pts.reduce((a, p) => a + p[1], 0) / n,
    T = pts.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    k
      ? s.quad([...pts[i], z0], [...pts[j], z0], [...T[j], z1], [...T[i], z1], mat)
      : s.tri([...pts[i], z0], [...pts[j], z0], [cx, cy, z1], mat);
  }
  if (k) for (let i = 1; i < n - 1; i++) s.tri([...T[0], z1], [...T[i], z1], [...T[i + 1], z1], mat);
  return T;
};
// Dark inside, and the plain boxes that shadows, stains and damage work from.
export function solid(s, m, pts, z0, z1, inset = 0.4) {
  prism(s, shrink(pts, inset), z0, z1 - 0.3, m.dark);
  const [, a, , b] = box4(pts);
  let ys = [...new Set(pts.map(p => +p[1].toFixed(2)))].sort((p, q) => p - q);
  if (ys.length > 4) ys = [0, 0.12, 0.32, 0.68, 0.88, 1].map(t => a + (b - a) * t);
  for (let i = 0; i < ys.length - 1; i++) {
    const y = (ys[i] + ys[i + 1]) / 2,
      X = [];
    pts.forEach((p, j) => {
      const q = pts[(j + 1) % pts.length];
      if (p[1] > y !== q[1] > y) X.push(p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]));
    });
    if (X.length > 1) s.mass(Math.min(...X), ys[i], z0, Math.max(...X), ys[i + 1], z1);
  }
}
// Flat roof with a raised edge on every side.
export function deck(s, F, pts, z, hp, wall, cap, roof) {
  for (let i = 1; i < pts.length - 1; i++) s.tri([...pts[0], z], [...pts[i], z], [...pts[i + 1], z], roof);
  for (const f of F) {
    f.box(0, z - 0.3, f.W, z + hp, -0.35, 0, wall);
    if (cap !== undefined) f.box(-0.08 * f.e0, z + hp, f.W + 0.08 * f.e1, z + hp + 0.15, -0.43, 0.08, cap);
  }
}
export const corn = (F, z, sz, mat, den) => {
  mold(F, z, sz * 0.35, sz * 0.35, mat);
  mold(F, z + sz * 0.35, sz * 0.3, sz * 0.7, mat);
  mold(F, z + sz * 0.65, sz * 0.35, sz, mat);
  if (den)
    for (const f of F)
      for (let u = 0.2; u < f.W - 0.1; u += den)
        f.box(u, z - sz * 0.4, u + 0.3, z + 0.05, 0, Math.min(f.cap ?? 9, sz) * 0.6, mat);
};

// ---- Window grid. One pier per bay and two or three flat pieces per window, about a sixth of the triangles of
// punched().
// o: bay, w, h, sill, t, spD, spand, wall, frame, div, rail, sills, arch, fin {d, w, up, every, mat}
export function skin(f, m, r, st, z0, z1, n, o) {
  const t = o.t ?? 0.34,
    e = Math.min(o.edge ?? 0.5, f.W / 4),
    L = f.W - e * 2,
    wall = o.wall ?? m.wall,
    fh = (z1 - z0) / Math.max(1, n);
  if (z1 - z0 < 0.05) return { N: 0 };
  if (L < 1.1 || n < 1 || o.blank) {
    f.box(0, z0, f.W, z1, -t, 0, wall);
    return { N: 0 };
  }
  const N = o.n ?? Math.max(1, Math.round(L / o.bay)),
    bw = L / N,
    w = Math.min(o.w ?? bw * 0.55, bw - (o.gap ?? 0.35)),
    sill = o.sill ?? 0.9,
    h = Math.min(o.h ?? 1.9, fh - sill - 0.15),
    sp = o.spD ?? 0,
    sm = o.spand ?? wall,
    fr = o.frame ?? m.trim,
    gl = o.glass ?? m.glass,
    O = st.old || 0,
    A = i => e + bw * (i + 0.5) - w / 2,
    board = st.boarded || 0,
    H = O ? st.hist : null;
  let x = 0;
  for (let i = 0; i <= N; i++) {
    const b = i < N ? A(i) : f.W;
    f.box(x, z0, b, z1, -t, 0, wall);
    x = b + w;
  }
  for (let i = 0; i < N; i++) {
    const a = A(i),
      b = a + w;
    let v = z0;
    const q = (u0, u1, k) => f.quad([u0, z0, k], [u1, z0, k], [u1, z1, k], [u0, z1, k], fr);
    if (o.div !== 0) {
      q(a, a + 0.12, -t + 0.1);
      q(b - 0.12, b, -t + 0.1);
      for (let j = 1; j < (o.div ?? 1); j++) q(a + (w * j) / o.div - 0.07, a + (w * j) / o.div + 0.07, -t + 0.13);
    }
    for (let k = 0; k < n; k++) {
      const v0 = z0 + k * fh + sill,
        v1 = v0 + h,
        id = r(),
        lost = st.roll.chance(board);
      f.quad([a, v, sp], [b, v, sp], [b, v0, sp], [a, v0, sp], sm);
      f.quad([a, v0, sp], [b, v0, sp], [b, v0, -t], [a, v0, -t], sm);
      v = v1;
      const old = H ? H() : 1;
      if (old < 0.035 * O && f.side) {
        f.box(a, v0, b, v1, -t, -0.1, m.infill);
        continue;
      }
      if (lost)
        f.box(a, v0, b, v1, -t, -0.08, m.board, id); // boards go over the window, and everything around it stays
      else {
        f.quad([a, v0, -t + 0.02], [b, v0, -t + 0.02], [b, v1, -t + 0.02], [a, v1, -t + 0.02], gl, id);
        if (o.rail !== 0) {
          const y = v0 + h * (o.rail ?? 0.5);
          f.quad(
            [a, y - 0.06, -t + 0.12],
            [b, y - 0.06, -t + 0.12],
            [b, y + 0.06, -t + 0.12],
            [a, y + 0.06, -t + 0.12],
            fr,
          );
        }
      }
      if (o.ac !== 0 && old > 1 - 0.09 * O && w < 2.4)
        f.box(a + w * 0.25, v0, a + w * 0.75, v0 + 0.5, -0.1, 0.42, m.metal);
      if (o.sills) f.box(a - 0.14, v0 - 0.18, b + 0.14, v0, 0, 0.15, o.sills);
      if (o.lintel) f.box(a - 0.16, v1, b + 0.16, v1 + 0.26, 0, 0.07, o.lintel);
      if (o.arch && k === n - 1) {
        const R = w / 2,
          G = Math.min(R, h * 0.45),
          c = (a + b) / 2,
          p = (j, q = 0) => {
            const y = (j / 6) * Math.PI;
            return [c - cos(y) * (R + q), v1 - G + sin(y) * (G + q)];
          };
        for (let j = 0; j < 6; j++) {
          f.tri([j < 3 ? a : b, v1 + 0.01, sp - 0.01], [...p(j), sp - 0.01], [...p(j + 1), sp - 0.01], sm);
          if (o.ring)
            f.quad([...p(j), 0.05], [...p(j + 1), 0.05], [...p(j + 1, 0.26), 0.05], [...p(j, 0.26), 0.05], o.ring);
        }
      }
    }
    f.quad([a, v, sp], [b, v, sp], [b, z1, sp], [a, z1, sp], sm);
  }
  if (o.fin) {
    const k = o.fin;
    for (let i = 0; i <= N; i += k.every ?? 1) {
      const u = Math.max(k.w / 2, Math.min(f.W - k.w / 2, e + bw * i));
      f.box(
        u - k.w / 2,
        z0,
        u + k.w / 2,
        z1 + (typeof k.up === 'function' ? k.up(i, N) : (k.up ?? 0)),
        -0.1,
        k.d,
        k.mat ?? wall,
      );
    }
  }
  return {
    N,
    bw,
    e,
    A,
    w,
    holes: (z = 99) =>
      Array.from({ length: N }, (_, i) =>
        Array.from({ length: n }, (_, k) => [
          A(i) - 0.1,
          A(i) + w + 0.1,
          z0 + k * fh + sill - 0.1,
          z0 + k * fh + sill + h + 0.1,
        ]),
      )
        .flat()
        .filter(q => q[2] < z),
  };
}
// Glass wall: thin metal grid over glass and darker panels.
export function curtain(f, m, r, st, z0, z1, n, o) {
  const N = Math.max(1, Math.round(f.W / (o.bay ?? 1.6))),
    fh = (z1 - z0) / n,
    b = f.W / N,
    sp = o.sp ?? 1,
    D = o.fin ?? 0.14;
  for (let k = 0; k < n; k++) {
    const v = z0 + k * fh;
    for (let i = 0; i < N; i++) {
      const id = r();
      if (st.roll.chance((st.boarded || 0) * 0.5))
        f.quad(
          [b * i, v + sp, -0.12],
          [b * (i + 1), v + sp, -0.12],
          [b * (i + 1), v + fh, -0.12],
          [b * i, v + fh, -0.12],
          m.board,
          id,
        );
      else
        f.quad(
          [b * i, v + sp, -0.1],
          [b * (i + 1), v + sp, -0.1],
          [b * (i + 1), v + fh, -0.1],
          [b * i, v + fh, -0.1],
          o.glass,
          id,
        );
    }
    if (sp > 0.05) f.quad([0, v, -0.08], [f.W, v, -0.08], [f.W, v + sp, -0.08], [0, v + sp, -0.08], o.spand);
    if (o.bars !== 0) f.box(0, v + sp - 0.06, f.W, v + sp + 0.1, -0.1, 0.02, o.metal);
  }
  if (D > 0) for (let i = 0; i <= N; i++) f.box(b * i - 0.07, z0, b * i + 0.07, z1, -0.1, D, o.metal);
}

// ---- Bits and pieces
export function barrel(s, x0, y0, x1, y1, z, rise, axis, roof, wall, over = 0.2, n = 10) {
  const Q = axis === 'x' ? (a, b, c) => [a, b, c] : (a, b, c) => [b, a, c],
    [a0, a1, b0, b1] = axis === 'x' ? [x0, x1, y0, y1] : [y0, y1, x0, x1],
    c = (b0 + b1) / 2,
    R = (b1 - b0) / 2,
    p = i => {
      const t = (i / n) * 2 - 1;
      return [c + t * (R + over), z + rise * (1 - t * t)];
    };
  for (let i = 0; i < n; i++) {
    const [b, h] = p(i),
      [d, g] = p(i + 1);
    s.quad(
      Q(a0 - over, b, h + 0.1),
      Q(a1 + over, b, h + 0.1),
      Q(a1 + over, d, g + 0.1),
      Q(a0 - over, d, g + 0.1),
      roof,
    );
    for (const a of [a0, a1]) s.quad(Q(a, b, z), Q(a, d, z), Q(a, d, g), Q(a, b, h), wall);
    for (const a of [a0 - over, a1 + over])
      s.quad(Q(a, b, h - 0.15), Q(a, d, g - 0.15), Q(a, d, g + 0.1), Q(a, b, h + 0.1), wall);
  }
}
// Sign on a pole. The panel is lit at night.
export function pylon(...a) {
  const s = a[0].s,
    k = s.hold(a[2], a[3]),
    o = pylon_(...a);
  s.release(k);
  return o;
}
function pylon_(c, m, x, y, h, w, ph, hex, kind = 'box') {
  const { s, r } = c,
    id = r(),
    b = m.M('sign', hex, { age: Math.min(0.7, c.st.age), old: 0 });
  s.box(x - 0.14, y - 0.14, 0, x + 0.14, y + 0.14, h, m.metal);
  if (kind === 'disc') {
    s.push(x, y, h + w / 2);
    const f = face(s, [0, 0], [1, 0]),
      P0 = circle(0, 0, w / 2, 14);
    for (const d of [0.16, -0.16])
      for (let i = 1; i < 13; i++)
        f.tri([P0[0][0], P0[0][1], d], [P0[i][0], P0[i][1], d], [P0[i + 1][0], P0[i + 1][1], d], b, id);
    s.pop();
  } else {
    s.box(x - w / 2, y - 0.18, h, x + w / 2, y + 0.18, h + ph, b, id);
    s.box(x - w / 2 - 0.08, y - 0.22, h + ph, x + w / 2 + 0.08, y + 0.22, h + ph + 0.12, m.metal);
    if (kind === 'two')
      s.box(
        x - w * 0.35,
        y - 0.16,
        h - ph * 0.7,
        x + w * 0.35,
        y + 0.16,
        h - 0.15,
        m.M('sign', 0xe0dcd0, { old: 0 }),
        id * 0.7,
      );
    if (kind === 'arrow') s.box(x + w / 2 - 0.5, y - 0.14, h - 1.4, x + w / 2, y + 0.14, h, b, id);
  }
  s.lamp(x, y - 1, h + 0.5, 2, [1, 0.8, 0.5], 7);
}
export function letters(s, m, x0, x1, y, z, h, seed) {
  // a word on a roof frame, too small to read
  const w = x1 - x0,
    n = Math.max(4, Math.round(w / (h * 0.8))),
    b = w / n;
  for (let i = 0; i <= n; i += 2) {
    const x = x0 + b * i;
    s.box(x - 0.07, y + 0.1, z, x + 0.07, y + 0.24, z + 1.2 + h, m.dkmetal);
    P.beam(s, [x, y + 1.7, z], [x, y + 0.2, z + 1 + h * 0.7], 0.1, 0.1, m.dkmetal);
  }
  s.box(x0 - 0.1, y + 0.08, z + 1.05, x1 + 0.1, y + 0.2, z + 1.17, m.dkmetal);
  for (let i = 0; i < n; i++) {
    const a = x0 + b * i + b * 0.14,
      e = a + b * 0.72,
      k = Math.floor(seed * 97 + i * 31) % 5,
      z0 = z + 1.2,
      z1 = z0 + h,
      t = Math.min(0.32, h * 0.22),
      B = (p, q, u, v) => s.box(p, y - 0.1, q, u, y + 0.06, v, m.lit);
    B(a, z0, a + t, z1);
    if (k !== 2) B(e - t, k === 3 ? z0 + h * 0.5 : z0, e, z1);
    if (k !== 1) B(a, z1 - t, e, z1);
    if (k === 0 || k === 2 || k === 4) B(a, z0, e, z0 + t);
    if (k === 1 || k === 3) B(a, z0 + h * 0.45, e, z0 + h * 0.45 + t);
  }
}
export function truck(...a) {
  const s = a[0].s,
    k = s.hold(a[2], a[3]),
    o = truck_(...a);
  s.release(k);
  return o;
}
function truck_(c, m, x, y, rot, long = 7) {
  const { s, st } = c,
    k = st.roll.fork();
  if (!st.roll.chance(st.cars ?? 0.6) || c.now < 1912) return;
  const M = h => m.M('plain', h, { age: 0.15, old: 0 }),
    box = M(k.pick([0xd8d8d4, 0xc8ccd0, 0x9c4c3c, 0x3c5c7c, 0xb8a878])),
    cab = M(k.pick([0x9c3428, 0x34506c, 0xd0ccc0, 0x3c5c44]));
  s.push(x, y, 0, rot);
  s.box(-long / 2, -1.25, 0.95, long / 2 - 0.3, 1.25, 3.7, box);
  s.box(long / 2, -1.15, 0.5, long / 2 + 1.9, 1.15, 2.6, cab);
  s.box(long / 2 + 1.1, -1.05, 1.6, long / 2 + 1.93, 1.05, 2.4, m.glass);
  for (const u of [-long / 2 + 0.9, -long / 2 + 2, long / 2 + 1]) s.box(u - 0.45, -1.2, 0, u + 0.45, 1.2, 0.9, m.dark);
  s.pop();
}
export const bin = (s, m, x, y, rot = 0) => {
  const k = s.hold(x, y);
  s.push(x, y, 0, rot);
  s.box(-0.9, -0.6, 0.1, 0.9, 0.6, 1.25, (m.dkgreen ??= m.M('plain', 0x34503c)));
  s.box(-0.95, -0.65, 1.25, 0.95, 0.65, 1.38, m.dark);
  s.pop();
  s.release(k);
};
export function top(c, m, x0, y0, x1, y1, z, kind = 'plain', o = {}) {
  if (x1 - x0 < 2 || y1 - y0 < 2) return;
  roofLife(c.s, c.r, m, x0, y0, x1, y1, z, kind, {
    wall: m.side,
    old: c.O * (o.old ?? 1),
    gone: c.gone,
    hist: c.st.hist,
    density: o.density,
    ac: o.ac ?? 0.3,
    bulkhead: o.hut ?? 1,
  });
}
export function plant(c, m, x0, y0, x1, y1, z, h, wall, trim) {
  const { s } = c;
  s.box(x0, y0, z, x1, y1, z + h, wall, 0, m.roof);
  P.curb(s, x0, y0, x1, y1, z + h, 0.4, trim ?? wall, 0.3, 0.05);
  s.mass(x0, y0, z, x1, y1, z + h);
} // lift and machine room
