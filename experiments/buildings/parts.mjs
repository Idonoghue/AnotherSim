// Kit of parts. Everything is sized for about 7 px per metre: nothing meant to be seen is thinner than ~0.15 m.
// Rule: decay rolls use st.roll, never the form's own stream, or a building changes shape as it ages.
import { faces, split, repeat } from './core.mjs';
import { srgb } from './shade.mjs';
import { cos, hypot, sin } from '../prototype/core/sums.mjs';

export const PAL = {
  brick: [0x8c5642, 0x9a6c50, 0x7e4e40, 0xa6886a, 0x724a3c, 0x98785e, 0xac9a84],
  stone: [0xbcb0a4, 0xaca29a, 0xc6bcb0, 0x9c9290],
  paint: [0xe4dcc8, 0xd8c8a0, 0xa8b8b0, 0xc8a890, 0xd8d4cc, 0x98a888, 0xb06a58, 0x8898a8],
  trim: [0xc4baae, 0xb8aea2, 0xc0bcb6, 0xaaa096],
  roof: [0x5c5450, 0x6a5040, 0x4a4e52, 0x5a4a44, 0x4c5a50],
  awn: [0x6c302a, 0x30503e, 0x34465c, 0x86683a, 0x8c8474],
  copper: 0x5a7a70,
  tar: [0x9a948c, 0x5c5856, 0xb0a698, 0x84786c, 0x7c5c4c, 0x6c7468, 0xa89c94],
};
// Shared materials for one building. st: {age, snow, ivy, soot, boarded, lit}
export function mats(s, r, st, spec = {}) {
  const age = st.age ?? 0.45,
    M = (type, hex, x = {}) =>
      s.material({ type, c: srgb(hex), age, old: st.old || 0, ivy: st.ivy || 0, soot: st.soot || 0, ...x });
  const wallHex = spec.hex ?? r.pick(PAL[spec.pal || 'brick']);
  return {
    M,
    wall: M(spec.wall || 'brick', wallHex),
    trim: M('plain', spec.trim ?? r.pick(PAL.trim)),
    stone: M('stone', r.pick(PAL.stone)),
    roof: M('tar', r.pick(PAL.tar)),
    shingle: M('shingle', spec.roof ?? r.pick(PAL.roof), { dry: Math.min(1, st.ruin || 0) }),
    glass: M('glass', spec.glass ?? 0x2a3038, { refl: 0.1, occ: st.occ ?? 1 }),
    dark: M('plain', 0x1c1a1a, { core: 1 }),
    metal: M('plain', 0x8a8c8c, { fixed: 1 }),
    dkmetal: M('plain', 0x3c3a3a),
    wood: M('wood', 0x7a5c40, { fixed: 1 }),
    board: M('wood', 0x9a8060),
    door: M('plain', r.pick([0x5a3020, 0x2c3c34, 0x3a2c28, 0x6c2c24])),
    concrete: M('conc', 0xa8a298),
    copper: M('plain', PAL.copper),
    red: M('plain', 0x8c4636, { fixed: 1 }),
  };
}
export const mass4 = (s, x0, y0, x1, y1) => faces(s, x0, y0, x1, y1);

// Punched-window wall with real depth: piers and spandrels in front, glass set back.
// tiers of floors share one call. w = {bay, win:[w,h], sill, t, frame, sillMat, arch, mull, pierD, spand}
export function punched(f, m, r, st, z0, z1, floors, w) {
  const t = w.t ?? 0.32,
    n = w.n ?? repeat(f.W - (w.edge ?? 0.6) * 2, w.bay),
    edge = w.edge ?? 0.6,
    bw = (f.W - edge * 2) / n,
    fh = (z1 - z0) / floors,
    ww = Math.min(w.win[0], bw - 0.35),
    wh = Math.min(w.win[1], fh - 0.3),
    sill = w.sill ?? (fh - wh) * 0.55,
    wall = w.wall ?? m.wall,
    fr = w.frame ?? m.trim,
    W = w.fw ?? 0.15;
  const xs = [0];
  for (let i = 0; i < n; i++) {
    const c = edge + (i + 0.5) * bw;
    xs.push(c - ww / 2, c + ww / 2);
  }
  xs.push(f.W);
  for (let i = 0; i < xs.length; i += 2) f.box(xs[i], z0, xs[i + 1], z1, -t, w.pierD ?? 0, wall);
  for (let i = 0; i < n; i++) {
    const a = xs[i * 2 + 1],
      b = xs[i * 2 + 2];
    for (let k = 0; k < floors; k++) {
      const v = z0 + k * fh,
        v0 = v + sill,
        v1 = v0 + wh,
        id = r();
      f.box(a, v, b, v0, -t, w.spD ?? 0, w.spand ?? wall);
      f.box(a, v1, b, v + fh, -t, w.spD ?? 0, w.spand ?? wall);
      if (st.roll.chance(st.boarded || 0)) {
        f.box(a, v0, b, v1, -t, -0.08, m.board, id);
        f.box(a - 0.1, v0 + wh * 0.2, b + 0.1, v0 + wh * 0.35, -0.08, 0.06, m.board, id * 0.5);
      } else {
        f.quad([a, v0, -t + 0.02], [b, v0, -t + 0.02], [b, v1, -t + 0.02], [a, v1, -t + 0.02], m.glass, id);
        if (W) {
          const d0 = -t + 0.02,
            d1 = -t + 0.12;
          f.box(a, v0, a + W, v1, d0, d1, fr);
          f.box(b - W, v0, b, v1, d0, d1, fr);
          f.box(a, v1 - W, b, v1, d0, d1, fr);
          if (w.mull !== 0) f.box(a, v0 + wh / 2 - 0.07, b, v0 + wh / 2 + 0.07, d0, d1, fr);
          for (let q = 1; q < (w.div || 1); q++)
            f.box(a + ((b - a) * q) / w.div - 0.07, v0, a + ((b - a) * q) / w.div + 0.07, v1, d0, d1, fr);
        }
      }
      if (w.arch) {
        const ah = Math.min(ww * 0.4, wh * 0.3);
        f.tri([a, v1, -0.02], [a, v1 - ah, -0.02], [a + ww * 0.3, v1, -0.02], wall);
        f.tri([b, v1, -0.02], [b - ww * 0.3, v1, -0.02], [b, v1 - ah, -0.02], wall);
      }
      if (w.sillMat !== null) f.box(a - 0.15, v0 - 0.16, b + 0.15, v0, 0, 0.16, w.sillMat ?? m.trim);
      if (w.lintel) f.box(a - 0.15, v1, b + 0.15, v1 + 0.24, 0, 0.07, w.lintel);
      if (w.ac && r.chance(w.ac)) f.box(a + ww * 0.25, v0, a + ww * 0.75, v0 + 0.5, 0, 0.45, m.metal);
    }
  }
  return { xs, n, bw };
}
export const blank = (f, z0, z1, wall, t = 0.32) => f.box(0, z0, f.W, z1, -t, 0, wall);
export function band(fs, z, h, d, mat) {
  for (const f of fs) f.box(-d * f.q, z, f.W + d * f.q, z + h, -0.1, d, mat);
}
export function cornice(fs, z, size, mat, dentil = true) {
  band(fs, z, size * 0.35, size * 0.3, mat);
  band(fs, z + size * 0.35, size * 0.3, size * 0.65, mat);
  band(fs, z + size * 0.65, size * 0.35, size, mat);
  if (dentil)
    for (const f of fs)
      for (let u = 0.2; u < f.W; u += Math.max(0.7, size * 0.9))
        f.box(u, z - size * 0.3, u + size * 0.4, z + size * 0.05, 0, size * 0.55, mat);
}
export function parapet(s, x0, y0, x1, y1, z, h, wall, cap, roof) {
  s.box(x0 + 0.3, y0 + 0.3, z - 0.3, x1 - 0.3, y1 - 0.3, z, roof);
  const t = 0.35;
  s.box(x0, y0, z - 0.3, x1, y0 + t, z + h, wall);
  s.box(x0, y1 - t, z - 0.3, x1, y1, z + h, wall);
  s.box(x0, y0, z - 0.3, x0 + t, y1, z + h, wall);
  s.box(x1 - t, y0, z - 0.3, x1, y1, z + h, wall);
  const c = 0.08,
    k = 0.14;
  s.box(x0 - c, y0 - c, z + h, x1 + c, y0 + t + c, z + h + k, cap);
  s.box(x0 - c, y1 - t - c, z + h, x1 + c, y1 + c, z + h + k, cap);
  s.box(x0 - c, y0, z + h, x0 + t + c, y1, z + h + k, cap);
  s.box(x1 - t - c, y0, z + h, x1 + c, y1, z + h + k, cap);
}
// Square beam between any two points, used to cap the corners of mansard roofs.
export function beam(s, a, b, w, h, mat) {
  let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = hypot(...d);
  d = d.map(v => v / l);
  const q = hypot(d[0], d[1]) || 1,
    e = [((d[1] / q) * w) / 2, ((-d[0] / q) * w) / 2, 0],
    u = [(((-d[2] * d[0]) / q) * h) / 2, (((-d[2] * d[1]) / q) * h) / 2, (q * h) / 2];
  const P = (p, i, j) => [0, 1, 2].map(k => p[k] + e[k] * i + u[k] * j),
    R = p => [P(p, -1, -1), P(p, 1, -1), P(p, 1, 1), P(p, -1, 1)],
    A = R(a),
    B = R(b);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    s.quad(A[i], A[j], B[j], B[i], mat);
  }
  s.quad(...A, mat);
  s.quad(...B, mat);
}
// Raised curb around a flat top. Every flat roof needs one, or its edge reads as a paper cut-out.
export function curb(s, x0, y0, x1, y1, z, h, mat, t = 0.35, out = 0.12) {
  x0 -= out;
  y0 -= out;
  x1 += out;
  y1 += out;
  s.box(x0, y0, z - 0.15, x1, y0 + t, z + h, mat);
  s.box(x0, y1 - t, z - 0.15, x1, y1, z + h, mat);
  s.box(x0, y0 + t, z - 0.15, x0 + t, y1 - t, z + h, mat);
  s.box(x1 - t, y0 + t, z - 0.15, x1, y1 - t, z + h, mat);
}
export function gable(s, x0, y0, x1, y1, z, rise, axis, roofM, wallM, over = 0.5, th = 0.18) {
  // axis 'x': ridge runs along x.
  const P = axis === 'x' ? (a, b, c) => [a, b, c] : (a, b, c) => [b, a, c];
  const [a0, a1, b0, b1] = axis === 'x' ? [x0, x1, y0, y1] : [y0, y1, x0, x1],
    mid = (b0 + b1) / 2,
    sl = rise / ((b1 - b0) / 2),
    z0 = z - over * sl;
  for (const [e, sgn] of [
    [b0 - over, 1],
    [b1 + over, -1],
  ]) {
    const A = P(a0 - over, e, z0),
      B = P(a1 + over, e, z0),
      C = P(a1 + over, mid, z + rise),
      D = P(a0 - over, mid, z + rise),
      up = p => [p[0], p[1], p[2] + th];
    s.quad(up(A), up(B), up(C), up(D), roofM);
    s.quad(A, B, C, D, wallM);
    s.quad(A, B, up(B), up(A), wallM);
    s.quad(B, C, up(C), up(B), wallM);
    s.quad(D, A, up(A), up(D), wallM);
  }
  for (const a of [a0, a1]) s.tri(P(a, b0, z), P(a, b1, z), P(a, mid, z + rise), wallM);
}
export function hip(s, x0, y0, x1, y1, z, rise, inset, roofM, over = 0.4, under = roofM, o = {}) {
  x0 -= over;
  y0 -= over;
  x1 += over;
  y1 += over;
  const i = Math.min(inset, (x1 - x0) / 2, (y1 - y0) / 2),
    A = [x0, y0, z],
    B = [x1, y0, z],
    C = [x1, y1, z],
    D = [x0, y1, z],
    t = z + rise,
    a = [x0 + i, y0 + i, t],
    b = [x1 - i, y0 + i, t],
    c = [x1 - i, y1 - i, t],
    d = [x0 + i, y1 - i, t];
  s.quad(A, B, b, a, roofM);
  s.quad(B, C, c, b, roofM);
  s.quad(C, D, d, c, roofM);
  s.quad(D, A, a, d, roofM);
  s.quad(a, b, c, d, under);
  s.box(x0, y0, z - 0.22, x1, y1, z, o.trim ?? under);
  if (o.trim) {
    curb(s, x0, y0, x1, y1, z - 0.1, 0.28, o.trim, 0.3, 0.14);
    for (const [p, q] of [
      [A, a],
      [B, b],
      [C, c],
      [D, d],
    ])
      beam(s, p, q, 0.34, 0.24, o.cap ?? roofM);
    if (o.curb && i < Math.min(x1 - x0, y1 - y0) / 2 - 0.5) curb(s, a[0], a[1], c[0], c[1], t, o.curb, o.trim);
  }
}
export function chimney(...a) {
  const s = a[0],
    k = s.hold(a[1], a[2]),
    o = chimney_(...a);
  s.release(k);
  return o;
}
function chimney_(s, x, y, z0, z1, m, w = 0.8) {
  s.box(x - w / 2, y - w / 2, z0, x + w / 2, y + w / 2, z1, m.red);
  s.box(x - w / 2 - 0.1, y - w / 2 - 0.1, z1 - 0.3, x + w / 2 + 0.1, y + w / 2 + 0.1, z1 - 0.1, m.stone);
  s.box(x - 0.2, y - 0.2, z1, x + 0.2, y + 0.2, z1 + 0.4, m.dark);
}
export function tank(...a) {
  const s = a[0],
    k = s.hold(a[1], a[2]),
    o = tank_(...a);
  s.release(k);
  return o;
}
function tank_(s, x, y, z, m, k = 1) {
  const R = 1.5 * k,
    L = 2.4 * k,
    H = 3 * k;
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    s.box(
      x + a * R * 0.7 - 0.12,
      y + b * R * 0.7 - 0.12,
      z,
      x + a * R * 0.7 + 0.12,
      y + b * R * 0.7 + 0.12,
      z + L,
      m.dkmetal,
    );
  s.box(x - R * 0.85, y - R * 0.85, z + L * 0.5, x + R * 0.85, y + R * 0.85, z + L * 0.5 + 0.12, m.dkmetal);
  s.cyl(x, y, z + L, R, z + L + H, R * 0.94, 14, m.wood, 0.4);
  for (const q of [0.2, 0.5, 0.8]) s.cyl(x, y, z + L + H * q, R + 0.06, z + L + H * q + 0.13, R + 0.05, 14, m.dkmetal);
  s.cyl(x, y, z + L + H, R * 1.12, z + L + H + 1.1 * k, 0, 14, m.dkmetal);
}
// Rooftop clutter by rejection sampling. Density is a rule parameter, so eras can differ.
export function clutter(s, r, m, x0, y0, x1, y1, z, o = {}) {
  const A = (x1 - x0) * (y1 - y0),
    used = [...(o.used || [])];
  let hk = 0;
  const place = (w, d, pad = 0.5) => {
      s.release(hk);
      const p = place_(w, d, pad);
      hk = p ? s.hold(p[0] + w / 2, p[1] + d / 2) : 0;
      return p;
    },
    place_ = (w, d, pad) => {
      for (let i = 0; i < 24; i++) {
        const x = r.range(x0 + 1, x1 - 1 - w),
          y = r.range(y0 + 1, y1 - 1 - d);
        if (x < x0 || y < y0 || x + w > x1 || y + d > y1) continue;
        if (used.every(u => x + w + pad < u[0] || x > u[2] + pad || y + d + pad < u[1] || y > u[3] + pad)) {
          used.push([x, y, x + w, y + d]);
          return [x, y];
        }
      }
      return null;
    };
  const dens = o.density ?? 1;
  let p;
  if (o.tank && A > 90 && (p = place(3.6, 3.6))) tank(s, p[0] + 1.8, p[1] + 1.8, z, m, o.tankK ?? 1);
  if (A > 60 && o.bulkhead !== 0 && (p = place(3.2, 4.2))) {
    s.box(p[0], p[1], z, p[0] + 3.2, p[1] + 4.2, z + 2.7, m.wall, 0, m.roof);
    curb(s, p[0], p[1], p[0] + 3.2, p[1] + 4.2, z + 2.7, 0.3, m.trim, 0.28);
    s.box(p[0] + 1, p[1] - 0.05, z, p[0] + 2.1, p[1], z + 2.1, m.door);
  }
  for (let i = 0; i < (A / 90) * dens; i++)
    if ((p = place(2.4, 1.6))) {
      s.box(p[0], p[1], z, p[0] + 2.4, p[1] + 1.6, z + 0.35, m.trim);
      for (let q = 0; q < 3; q++)
        s.box(
          p[0] + 0.12 + q * 0.76,
          p[1] + 0.12,
          z + 0.35,
          p[0] + 0.72 + q * 0.76,
          p[1] + 1.48,
          z + 0.45,
          m.glass,
          r(),
        );
    }
  for (let i = 0; i < (A / 55) * dens * (o.ac ?? 0.6); i++)
    if ((p = place(1.7, 1.5))) {
      const h = r.range(0.9, 1.5);
      if (s.now < 1950) continue;
      s.box(p[0], p[1], z + 0.2, p[0] + 1.7, p[1] + 1.5, z + h, m.metal);
      s.cyl(p[0] + 0.85, p[1] + 0.75, z + h, 0.55, z + h + 0.12, 0.55, 8, m.dark);
    }
  for (let i = 0; i < (A / 28) * dens; i++)
    if ((p = place(0.5, 0.5, 0.3))) {
      const h = r.range(0.5, 1.3);
      s.cyl(p[0] + 0.25, p[1] + 0.25, z, 0.16, z + h, 0.16, 6, m.metal);
      s.cyl(p[0] + 0.25, p[1] + 0.25, z + h, 0.32, z + h + 0.22, 0.1, 6, m.metal);
    }
  if (o.duct && A > 150 && (p = place(Math.min(8, (x1 - x0) * 0.4), 0.9))) {
    const l = Math.min(8, (x1 - x0) * 0.4);
    s.box(p[0], p[1], z + 0.3, p[0] + l, p[1] + 0.8, z + 1, m.metal);
    s.box(p[0] + l - 0.8, p[1], z + 0.3, p[0] + l, p[1] + 2.6, z + 1, m.metal);
  }
  s.release(hk);
  return used;
}
export function awning(f, u0, u1, v, mat, d = 1.3, h = 0.8) {
  f.quad([u0, v - h, d], [u1, v - h, d], [u1, v, 0], [u0, v, 0], mat);
  f.quad([u0, v - h - 0.3, d], [u1, v - h - 0.3, d], [u1, v - h, d], [u0, v - h, d], mat);
  f.tri([u0, v, 0], [u0, v - h, 0], [u0, v - h, d], mat);
  f.tri([u1, v, 0], [u1, v - h, d], [u1, v - h, 0], mat);
}
export function shopfront(s, f, m, r, st, z0, h, o = {}) {
  const n = repeat(f.W, o.bay ?? 5.5),
    bw = f.W / n;
  f.box(0, z0 + h - 0.9, f.W, z0 + h, -0.4, 0.05, m.stone);
  for (let i = 0; i < n; i++) {
    const a = i * bw,
      b = a + bw,
      id = r(),
      shut = st.roll.chance(st.boarded || 0),
      awn = r.chance(o.awn ?? 0.6),
      hue = r.pick(PAL.awn);
    f.box(a, z0, a + 0.3, z0 + h, -0.4, 0.08, m.stone);
    f.box(b - 0.3, z0, b, z0 + h, -0.4, 0.08, m.stone);
    f.box(a + 0.3, z0, b - 0.3, z0 + 0.5, -0.4, 0, m.stone);
    if (shut) f.box(a + 0.3, z0 + 0.5, b - 0.3, z0 + h - 0.9, -0.4, -0.1, m.board, id);
    else {
      f.quad(
        [a + 0.3, z0 + 0.5, -0.35],
        [b - 0.3, z0 + 0.5, -0.35],
        [b - 0.3, z0 + h - 0.9, -0.35],
        [a + 0.3, z0 + h - 0.9, -0.35],
        m.glass,
        id * 0.5,
      );
      for (const q of [0.33, 0.66])
        f.box(a + bw * q - 0.08, z0, a + bw * q + 0.08, z0 + h - 0.9, -0.35, -0.2, m.dkmetal);
      f.box(a + 0.3, z0 + h - 1.6, b - 0.3, z0 + h - 1.48, -0.35, -0.2, m.dkmetal);
      f.box(a + bw * 0.36, z0, a + bw * 0.63, z0 + 2.3, -0.34, -0.26, m.door);
    }
    const sm = m.M('sign', r.pick([0x6c2420, 0x24443a, 0x283c5c, 0x705020, 0x3a3030]), { age: st.age });
    f.box(a + 0.35, z0 + h - 0.85, b - 0.35, z0 + h - 0.1, 0.05, 0.18, sm, id);
    const redo = st.old ? [st.hist(), st.hist()] : [1, 0];
    if (redo[0] < 0.45 * (st.old || 0)) {
      const u = redo[1],
        nm = m.M('sign', [0xc8a838, 0xb83c30, 0x2c6c8c, 0xe0dcd0, 0x3c7c50][Math.floor(u * 5)], { age: 0.1, old: 0 });
      f.box(a + 0.1, z0 + h - 1.25, b - 0.1, z0 + h + 0.1, 0.05, 0.34, nm, u);
      f.box(a + 0.3, z0 + h - 1.5, b - 0.3, z0 + h - 1.25, -0.3, 0.22, m.metal);
    } else if (awn && !shut)
      awning(f, a + 0.3, b - 0.3, z0 + h - 0.9, m.M('plain', o.hue ?? hue, { age: st.age, old: 0 }));
    if (st.boarded === undefined || !shut) {
      const p = f.at(a + bw / 2, z0 + 2.6, 1.1);
      s.lamp(p[0], p[1], p[2], 2.2, [1, 0.74, 0.42], 7);
    }
  }
}
export function fireEscape(f, m, u, z0, z1, fh) {
  for (let z = z0; z < z1 - 1; z += fh) {
    f.box(u, z, u + 3, z + 0.12, 0, 1.1, m.dkmetal);
    f.box(u, z + 0.95, u + 3, z + 1.05, 1.02, 1.1, m.dkmetal);
    for (let q = 0; q <= 3; q += 0.6) f.box(u + q - 0.04, z, u + q + 0.04, z + 1, 1.02, 1.1, m.dkmetal);
    if (z + fh < z1 - 1)
      for (let q = 0; q < 8; q++)
        f.box(u + 0.3 + q * 0.28, z + (q * fh) / 8, u + 0.62 + q * 0.28, z + (q * fh) / 8 + 0.12, 0.3, 0.9, m.dkmetal);
  }
}
// Site props
export function tree(...a) {
  const s = a[0],
    k = s.hold(a[2], a[3]),
    o = tree_(...a);
  s.release(k);
  return o;
}
function tree_(s, r, x, y, k = 1, o = {}) {
  r = r.fork();
  const h = r.range(6.5, 10.5) * k,
    R = h * r.range(0.34, 0.44),
    hex = r.pick([0x4e6430, 0x586a34, 0x465c34, 0x606c38]),
    tr = s.material({ type: 'plain', c: srgb(0x5a4838), age: 0.2 });
  s.cyl(x, y, 0, 0.2 * k, h * 0.5, 0.12 * k, 5, tr);
  if (o.bare) {
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28,
        z = h * r.range(0.35, 0.7),
        l = R * r.range(0.5, 1),
        w = 0.07;
      const p = [x, y, z],
        q = [x + cos(a) * l, y + sin(a) * l, z + l * r.range(0.5, 1.1)];
      s.tri([p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], q, tr);
      s.tri([p[0], p[1] - w, p[2]], [p[0], p[1] + w, p[2]], q, tr);
    }
    return;
  }
  const leaf = s.material({ type: 'leaf', c: srgb(hex), age: 0 }),
    blobs = Array.from({ length: 11 }, () => {
      const a = r() * 6.28,
        q = R * r.range(0.1, 0.68);
      return [x + cos(a) * q, y + sin(a) * q, h * r.range(0.45, 0.86), R * r.range(0.38, 0.62)];
    });
  for (const [bx, by, bz, br] of blobs)
    for (let i = 0; i < 230 * k; i++) {
      const a = r() * 6.28,
        c = r.range(-0.75, 1),
        q = Math.sqrt(1 - c * c),
        l = br * r.range(0.72, 1.05),
        X = bx + cos(a) * q * l,
        Y = by + sin(a) * q * l,
        Z = bz + c * l * 0.85,
        e = 0.36;
      s.tri(
        [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)],
        [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)],
        [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)],
        leaf,
        r() * (0.45 + (0.55 * (c + 1)) / 2),
      );
    }
}
export function shrub(...a) {
  const s = a[0],
    k = s.hold(a[2], a[3]),
    o = shrub_(...a);
  s.release(k);
  return o;
}
function shrub_(s, r, x, y, k = 1) {
  r = r.fork();
  const leaf = s.material({ type: 'leaf', c: srgb(r.pick([0x4a6428, 0x3e5a2a, 0x5c7030])), age: 0 });
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.28,
      q = 0.7 * k * Math.sqrt(r()),
      X = x + cos(a) * q,
      Y = y + sin(a) * q,
      Z = r.range(0.1, 1) * k,
      e = 0.25;
    s.tri(
      [X + r.range(-e, e), Y + r.range(-e, e), Z],
      [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)],
      [X, Y, Z + e],
      leaf,
      r(),
    );
  }
}
export function car(...a) {
  const s = a[0],
    k = s.hold(a[2], a[3]),
    o = car_(...a);
  s.release(k);
  return o;
}
function car_(s, r, x, y, rot = 0, hex) {
  r = r.fork();
  s.push(x, y, 0, rot);
  const b = s.material({
      type: 'plain',
      c: srgb(hex ?? r.pick([0x7c2820, 0x2c3c50, 0xc8c0b0, 0x3a3a3a, 0x3c5a48, 0xa89058, 0x8c9498])),
      age: 0.1,
    }),
    g = s.material({ type: 'plain', c: srgb(0x1c2228), age: 0 }),
    k = s.material({ type: 'plain', c: srgb(0x181818), age: 0 });
  s.box(-2.2, -0.85, 0.35, 2.2, 0.85, 0.95, b);
  s.box(-1.2, -0.72, 0.95, 1, 0.72, 1.42, g);
  s.box(-1.05, -0.7, 1.42, 0.8, 0.7, 1.52, b);
  for (const a of [-1.4, 1.4]) s.box(a - 0.35, -0.9, 0, a + 0.35, 0.9, 0.6, k);
  s.pop();
}
export function lampPost(...a) {
  const s = a[0],
    k = s.hold(a[1], a[2]),
    o = lampPost_(...a);
  s.release(k);
  return o;
}
function lampPost_(s, x, y, dx = 0, dy = -1) {
  const m = s.material({ type: 'plain', c: srgb(0x6c706c), age: 0.1 }),
    l = s.material({ type: 'lit', c: srgb(0xf0e8c8), age: 0 });
  s.cyl(x, y, 0, 0.13, 6.4, 0.08, 6, m);
  s.box(
    x - 0.07 + Math.min(0, dx * 1.6),
    y - 0.07 + Math.min(0, dy * 1.6),
    6.3,
    x + 0.07 + Math.max(0, dx * 1.6),
    y + 0.07 + Math.max(0, dy * 1.6),
    6.45,
    m,
  );
  s.box(x + dx * 1.6 - 0.25, y + dy * 1.6 - 0.25, 6.12, x + dx * 1.6 + 0.25, y + dy * 1.6 + 0.25, 6.32, l);
  s.lamp(x + dx * 1.6, y + dy * 1.6, 5.9, 30, [1, 0.6, 0.26], 17);
}
export function fence(s, x0, y0, x1, y1, mat, h = 0.95) {
  const L = hypot(x1 - x0, y1 - y0),
    n = Math.round(L / 0.42),
    ux = (x1 - x0) / L,
    uy = (y1 - y0) / L;
  for (let i = 0; i <= n; i++) {
    const X = x0 + (ux * i * L) / n,
      Y = y0 + (uy * i * L) / n;
    s.box(X - 0.08, Y - 0.08, 0, X + 0.08, Y + 0.08, h, mat);
  }
  s.box(x0 - 0.04, y0 - 0.04, h * 0.6, x1 + 0.04, y1 + 0.04, h * 0.75, mat);
  s.box(x0 - 0.04, y0 - 0.04, h * 0.2, x1 + 0.04, y1 + 0.04, h * 0.35, mat);
}
export const ground = (s, x0, y0, x1, y1, type, hex, z = 0.02, x = {}) =>
  s.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], s.material({ type, c: srgb(hex), age: 0.2, ...x }));
export { split, repeat };
