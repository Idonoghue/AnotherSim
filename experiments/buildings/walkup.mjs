// Walk-up apartments, about 1890 to 1975. A building is a style plus separate choices for plan, roofline, front, base,
// windows and roof use.
// Two separate dials: st.old = years standing (0 to 1), which adds layers; st.age = neglect, which takes things away.
// st.hist rolls the additions.
// Styles only set the odds, so parts stay plausible together. Decay must use st.roll, never r (see parts.mjs).
import { srgb } from './shade.mjs';
import * as P from './parts.mjs';
import { grown, creeper, hedge } from './plants.mjs';
import { cos, hypot, pow, sin } from '../prototype/core/sums.mjs';
const { repeat, ground, gable, hip, chimney, clutter, shopfront, curb } = P;
// Style for a lot. st.built (year) keeps to styles of that time, or the nearest one; fashions come in and fade out at
// the ends of their dates.
export function pickStyle(r, table, st, W = 99, D = 99) {
  if (st.style) {
    r();
    return st.style;
  }
  let L = Object.entries(table)
    .filter(([, v]) => W >= (v.min ?? 0) && D >= (v.deep ?? 0))
    .map(([k, v]) => [k, v.w, v.built]);
  if (st.skip) {
    const q = L.filter(e => !st.skip.includes(e[0]));
    if (q.length) L = q;
  }
  if (st.built) {
    const y = st.built,
      off = ([, , [a, b]]) => Math.max(0, a - y, y - b),
      best = Math.min(...L.map(off));
    L = L.filter(e => off(e) <= best).map(([k, w, [a, b]]) => [
      k,
      w * Math.min(1, 0.25 + (Math.max(0, Math.min(y - a, b - y)) / Math.max(4, (b - a) * 0.2)) * 0.75),
    ]);
  }
  return pickW(r, Object.fromEntries(L.map(([k, w]) => [k, w])));
}
// How far through its long life, 0 to 1. Without a construction year, one is drawn from the style's own dates.
export const yearsOf = (st, range) => {
  if (st.stands != null) return Math.max(0, Math.min(1, st.stands / 80)); // the game says how long it has stood
  if (!st.year) return st.old;
  const b = st.built ?? st.hist.range(...range);
  return Math.max(0, Math.min(1, (st.year - b) / 80));
};
export const pickW = (r, o) => {
  const e = Object.entries(o);
  let t = r() * e.reduce((a, b) => a + b[1], 0);
  for (const [k, w] of e) if ((t -= w) <= 0) return k;
  return e[0][0];
};

// A wall between any two ground points, so footprints can have angled corners. Same interface as faces(). e0, e1: how
// far mouldings run past each end.
export function face(s, p, q, e0 = 1, e1 = 1, side = 0) {
  const W = hypot(q[0] - p[0], q[1] - p[1]),
    ux = (q[0] - p[0]) / W,
    uy = (q[1] - p[1]) / W,
    k = s.flat ? 0.02 : 1,
    at = (u, v, d) => [p[0] + ux * u + uy * d * k, p[1] + uy * u - ux * d * k, v];
  // Far zooms: a pier or floor band under s.thin wide still colours the wall, so what lies flat on the wall is kept
  // down to s.face of that. Dropping it bares the glass or the void behind.
  const T = s.thin,
    keep = (w, h) => Math.min(Math.abs(w), Math.abs(h)) >= T * s.face;
  const quad = (a, b, c, d, m, sd) => {
    if (T && a[2] === b[2] && b[2] === c[2]) {
      if (keep(c[0] - a[0], c[1] - a[1])) s.quad2(at(...a), at(...b), at(...c), at(...d), m, sd);
    } else s.quad(at(...a), at(...b), at(...c), at(...d), m, sd);
  };
  return {
    W,
    side,
    at,
    q: k,
    e0,
    e1,
    quad,
    tri: (a, b, c, m, sd) => s.tri(at(...a), at(...b), at(...c), m, sd),
    box(a, c, b, d, n, o, m, sd = 0, top = m) {
      if (a > b) [a, b] = [b, a];
      if (c > d) [c, d] = [d, c];
      if (n > o) [n, o] = [o, n];
      if (b - a < 0.01 || d - c < 0.01) return;
      if (T && (b - a < T) + (d - c < T) + (o - n < T) > 1)
        return quad([a, c, o], [b, c, o], [b, d, o], [a, d, o], m, sd);
      quad([a, c, o], [b, c, o], [b, d, o], [a, d, o], m, sd);
      quad([b, c, o], [b, c, n], [b, d, n], [b, d, o], m, sd);
      quad([a, c, n], [a, c, o], [a, d, o], [a, d, n], m, sd);
      quad([b, c, n], [a, c, n], [a, d, n], [b, d, n], m, sd);
      quad([a, d, o], [b, d, o], [b, d, n], [a, d, n], top, sd);
    },
  };
}
export const mold = (fs, z, h, d, m) => {
  for (const f of fs)
    f.box(
      -Math.min(d, f.c0 ?? 9) * f.e0,
      z,
      f.W + Math.min(d, f.c1 ?? 9) * f.e1,
      z + h,
      -0.1,
      Math.min(d, f.cap ?? 9),
      m,
    );
};

// ---- Windows. cols: [{u, w, k}] across, rows: [{z, h, arch}] up.
export function columns(W, lay, skip = []) {
  const e = lay.edge ?? 0.75,
    L = W - e * 2,
    out = [],
    put = (u, w, k) => out.push({ u, w, k }),
    even = (a, l, bay, w, k) => {
      const n = repeat(l, bay),
        b = l / n;
      for (let i = 0; i < n; i++) put(a + (i + 0.5) * b, Math.min(w, b - 0.45), k);
    };
  if (L < 0.8) return [];
  if (L < 3) put(W / 2, Math.min(lay.w, L));
  else if (lay.kind === 'aba' && L > 7) {
    put(e + 1.2, 2.3);
    put(W - e - 1.2, 2.3);
    even(e + 2.7, L - 5.4, lay.bay, Math.min(lay.w, 1.2));
  } else if (lay.kind === 'bab' && L > 7) {
    put(e + 0.7, 1.2);
    put(W - e - 0.7, 1.2);
    even(e + 1.8, L - 3.6, 4.4, 3.1);
  } else if (lay.kind === 'wide') even(e, L, 4.5, 3.2);
  else if (lay.kind === 'ribbon') {
    const n = repeat(L, 5.4);
    even(e - 0.3, L + 0.6, 5.4, (L + 0.6) / n - 0.45);
  } else if (lay.kind === 'pairs') even(e, L, 3.9, 2.3);
  else if (lay.kind === 'stair' && L > 6) {
    put(W / 2, 1.15, 'stair');
    const l = (L - 2.4) / 2;
    even(e, l, lay.bay, lay.w);
    even(W - e - l, l, lay.bay, lay.w);
  } else even(e, L, lay.bay, lay.w);
  if (lay.corner && L > 6) {
    const c = Math.min(...out.map(o => o.u - o.w / 2));
    if (c > 0)
      for (const o of out) {
        if (Math.abs(o.u - o.w / 2 - c) < 0.01) {
          const b = o.u + o.w / 2;
          o.w = b - 0.22;
          o.u = 0.22 + o.w / 2;
        }
      }
    const z = Math.max(...out.map(o => o.u + o.w / 2)),
      o = out.find(o => o.u + o.w / 2 === z),
      a = o.u - o.w / 2;
    o.w = W - 0.22 - a;
    o.u = a + o.w / 2;
  }
  return out
    .filter(c => c.w > 0.5 && skip.every(([a, b]) => c.u + c.w / 2 < a || c.u - c.w / 2 > b))
    .sort((a, b) => a.u - b.u);
}
function win(f, m, r, st, a, b, v0, v1, y, o, t) {
  const id = r(),
    ac = r(),
    w = b - a,
    O = st.old || 0,
    h0 = O ? st.hist() : 1,
    h1 = O ? st.hist() : 1,
    swap = h1 < 0.3 * O,
    fr = swap ? m.newframe : (o.frame ?? m.trim),
    W = 0.14,
    d0 = -t + 0.02,
    d1 = -t + 0.12,
    wall = o.wall ?? m.wall;
  const lost = st.roll.chance(st.boarded || 0);
  if (o.plainSide && h0 < 0.2 * O) {
    f.box(a, v0, b, v1, -t, -0.1, m.infill);
    f.box(a - 0.14, v0 - 0.16, b + 0.14, v0, 0, 0.15, m.trim);
    return;
  }
  if (h0 > 1 - 0.16 * O && w < 2) {
    f.box(a + w * 0.22, v0, a + w * 0.78, v0 + 0.55, 0, 0.5, m.metal);
    f.box(a + w * 0.3, v0 + 0.1, a + w * 0.7, v0 + 0.42, 0.5, 0.53, m.dkmetal);
  }
  if (lost) {
    f.box(a, v0, b, v1, -t, -0.08, m.board, id);
    f.box(a - 0.1, v0 + 0.4, b + 0.1, v0 + 0.65, -0.08, 0.06, m.board, id * 0.5);
  } else {
    f.quad([a, v0, d0], [b, v0, d0], [b, v1, d0], [a, v1, d0], m.glass, id);
    f.box(a, v0, a + W, v1, d0, d1, fr);
    f.box(b - W, v0, b, v1, d0, d1, fr);
    f.box(a, v1 - W, b, v1, d0, d1, fr);
    const n = Math.max(1, Math.round(w / (o.light ?? 1.15)));
    for (let i = 1; i < n; i++) f.box(a + (w * i) / n - 0.08, v0, a + (w * i) / n + 0.08, v1, d0, d1 + 0.03, fr);
    const h = v0 + (v1 - v0) * (o.rail ?? 0.5);
    if (o.rail !== 0 && !swap) f.box(a, h - 0.06, b, h + 0.06, d0, d1, fr);
  }
  if (y.arch) {
    // round-headed: fill the corners, then a raised ring
    const R = w / 2,
      H = Math.min(R, 0.95),
      c = (a + b) / 2,
      p = (i, k = 0) => {
        const q = (i / 8) * Math.PI;
        return [c - cos(q) * (R + k), v1 - H + sin(q) * (H + k)];
      };
    for (let i = 0; i < 8; i++) {
      const A = p(i),
        B = p(i + 1);
      f.tri([i < 4 ? a : b, v1 + 0.01, -0.01], [...A, -0.01], [...B, -0.01], wall);
      if (o.ring) f.quad([...A, 0.05], [...B, 0.05], [...p(i + 1, 0.26), 0.05], [...p(i, 0.26), 0.05], o.ring);
    }
  } else if (o.lintel === 'hood') {
    f.box(a - 0.2, v1, b + 0.2, v1 + 0.2, 0, 0.1, o.lin);
    f.box(a - 0.28, v1 + 0.2, b + 0.28, v1 + 0.36, 0, 0.26, o.lin);
  } else if (o.lintel === 'key') {
    f.box(a - 0.18, v1, b + 0.18, v1 + 0.26, 0, 0.06, o.lin);
    f.box((a + b) / 2 - 0.16, v1 - 0.06, (a + b) / 2 + 0.16, v1 + 0.4, 0, 0.13, o.lin);
  } else if (o.lintel === 'flat') f.box(a - 0.18, v1, b + 0.18, v1 + 0.26, 0, 0.07, o.lin);
  if (o.sill !== 0) f.box(a - 0.14, v0 - 0.16, b + 0.14, v0, 0, 0.15, o.lin ?? m.trim);
  if (o.shut) for (const e of [a - 0.52, b + 0.08]) f.box(e, v0, e + 0.44, v1, 0, 0.07, o.shut);
  if (o.box && id < 0.3 && w < 1.8) {
    f.box(a, v0 - 0.1, b, v0 + 0.2, 0.1, 0.42, m.dkmetal);
    if (!((st.boarded || 0) > 0.3)) f.box(a + 0.06, v0 + 0.2, b - 0.06, v0 + 0.48, 0.08, 0.46, m.leaf, ac);
  } else if (o.ac && ac < o.ac && w < 2 && !(st.year < 1950))
    f.box(a + w * 0.25, v0, a + w * 0.75, v0 + 0.5, 0, 0.42, m.metal);
}
export function wall(f, m, r, st, z0, z1, cols, rows, o = {}) {
  const t = o.t ?? 0.32,
    w = o.wall ?? m.wall;
  let x = 0;
  for (const c of cols) {
    f.box(x, z0, c.u - c.w / 2, z1, -t, 0, w);
    x = c.u + c.w / 2;
  }
  f.box(x, z0, f.W, z1, -t, 0, w);
  for (const c of cols) {
    const a = c.u - c.w / 2,
      b = a + c.w;
    let v = z0;
    if (c.k === 'loggia') {
      for (const y of rows) {
        const lo = y.z - y.sill;
        f.box(a, v, b, lo + 0.1, -t, 0, w);
        f.box(a, lo, b, lo + 0.08, -1.6, 0, m.concrete);
        f.box(a, lo, b, y.z + y.h, -1.75, -1.6, o.back ?? w);
        f.quad(
          [a + 0.4, lo + 0.1, -1.58],
          [b - 0.4, lo + 0.1, -1.58],
          [b - 0.4, y.z + y.h - 0.1, -1.58],
          [a + 0.4, y.z + y.h - 0.1, -1.58],
          m.glass,
          r(),
        );
        f.box(a, lo + 0.1, b, lo + 1.05, -0.22, -0.1, o.panel ?? m.trim);
        v = y.z + y.h;
      }
      f.box(a, v, b, z1, -t, 0, w);
      continue;
    }
    rows.forEach((y, i) => {
      const dz = c.k === 'stair' ? o.fh / 2 : 0,
        v0 = y.z + dz,
        v1 = v0 + y.h;
      if (v1 > z1 - 0.25 || v0 < v) return;
      f.box(a, v, b, v0, -t, i ? (o.spD ?? 0) : 0, i && o.spand != null ? o.spand : w);
      win(f, m, r, st, a, b, v0, v1, y, o, t);
      v = v1;
    });
    f.box(a, v, b, z1, -t, 0, w);
  }
}

// ---- Things that stick out of a wall
const inFace = (s, f, pts) =>
  pts.slice(1).map((q, i) => {
    const a = f.at(pts[i][0], 0, pts[i][1]),
      b = f.at(q[0], 0, q[1]);
    return face(s, a, b, 0.3, 0.3);
  });
export function bay(s, f, m, r, st, u, w, d, z0, z1, rows, shape, o) {
  const pts =
    shape === 'bow'
      ? Array.from({ length: 6 }, (_, i) => {
          const a = (i / 5) * Math.PI;
          return [u - (cos(a) * w) / 2, pow(sin(a), 0.8) * d];
        })
      : shape === 'cant'
        ? [
            [u - w / 2, 0],
            [u - w / 2 + d * 0.9, d],
            [u + w / 2 - d * 0.9, d],
            [u + w / 2, 0],
          ]
        : [
            [u - w / 2, 0],
            [u - w / 2, d],
            [u + w / 2, d],
            [u + w / 2, 0],
          ];
  const F = inFace(s, f, pts);
  for (const g of F)
    wall(g, m, r, st, z0, z1, g.W > 0.95 ? [{ u: g.W / 2, w: g.W - 0.5 }] : [], rows, {
      ...o,
      t: 0.2,
      lintel: 0,
      ac: 0,
      shut: 0,
      box: 0,
      sill: 0,
    });
  mold(F, z1 - 0.1, 0.35, 0.22, o.cap);
  mold(F, z0 - 0.15, 0.35, 0.14, o.cap);
  for (const y of rows.slice(1)) if (o.belts) mold(F, y.z - 0.4, 0.18, 0.08, o.cap);
  const top = o.capRoof ? 1.1 : 0.28;
  for (let i = 0; i < pts.length - 1; i++)
    f.tri(
      [pts[i][0], z1 + 0.25, pts[i][1] + 0.1],
      [pts[i + 1][0], z1 + 0.25, pts[i + 1][1] + 0.1],
      [u, z1 + top, 0],
      o.capRoof ?? o.cap,
    );
}
export function turret(...a) {
  const s = a[0],
    k = s.hold(a[4], a[5]),
    o = turret_(...a);
  s.release(k);
  return o;
}
function turret_(s, m, r, st, x, y, R, z0, z1, rows, o, kind) {
  const n = 10,
    p = i => [x + cos(((i + 0.5) / n) * 6.2832) * R, y + sin(((i + 0.5) / n) * 6.2832) * R],
    F = Array.from({ length: n }, (_, i) => face(s, p(i), p(i + 1), 0.33, 0.33));
  s.mass(x - R * 0.8, y - R * 0.8, z0, x + R * 0.8, y + R * 0.8, z1);
  F.forEach((g, i) =>
    wall(g, m, r, st, z0, z1, i % 2 ? [{ u: g.W / 2, w: g.W - 0.42 }] : [], rows, {
      ...o,
      t: 0.2,
      lintel: 0,
      ac: 0,
      shut: 0,
      sill: 0,
      box: 0,
    }),
  );
  mold(F, z1 - 0.15, 0.45, 0.3, o.cap);
  mold(F, z0 - 0.1, 0.35, 0.15, o.cap);
  if (kind === 'cone') {
    s.cyl(x, y, z1 + 0.28, R + 0.45, z1 + 0.5 + R * 2.1, 0, n, m.shingle);
    s.cyl(x, y, z1 + 0.3 + R * 2.1, 0.1, z1 + 1.5 + R * 2.1, 0.04, 5, m.dkmetal);
  } else if (kind === 'dome') {
    let a = R + 0.3,
      z = z1 + 0.28;
    for (const [q, h] of [
      [0.93, 0.5],
      [0.72, 0.55],
      [0.4, 0.4],
      [0, 0.22],
    ]) {
      s.cyl(x, y, z, a, z + h * R * 0.75, (R + 0.3) * q, n, o.dome);
      a = (R + 0.3) * q;
      z += h * R * 0.75;
    }
    s.cyl(x, y, z - 0.3, 0.16, z + 1.2, 0.05, 5, m.trim);
  } else {
    for (const g of F) {
      g.box(0, z1 + 0.2, g.W, z1 + 0.9, -0.25, 0, o.wall ?? m.wall);
      g.box(-0.05, z1 + 0.9, g.W + 0.05, z1 + 1.05, -0.3, 0.06, o.cap);
    }
    s.cyl(x, y, z1 - 0.3, R - 0.1, z1 + 0.3, R - 0.1, n, m.roof);
  }
}
export function balcony(f, m, u0, u1, z, d, rail, mat) {
  f.box(u0, z - 0.14, u1, z + 0.06, 0, d, m.concrete);
  const R = (a, b, c, e) => f.box(a, z + 0.06, b, z + 1, c, e, mat);
  if (rail === 'panel') {
    R(u0, u1, d - 0.1, d);
    R(u0, u0 + 0.1, 0, d);
    R(u1 - 0.1, u1, 0, d);
    return;
  }
  f.box(u0, z + 0.92, u1, z + 1.04, d - 0.1, d, mat);
  for (const e of [u0, u1 - 0.1]) f.box(e, z + 0.92, e + 0.1, z + 1.04, 0, d, mat);
  const n = Math.max(2, Math.round((u1 - u0) / 0.42));
  for (let i = 0; i <= n; i++) {
    const u = u0 + 0.04 + ((u1 - u0 - 0.08) * i) / n;
    f.box(u - 0.045, z, u + 0.045, z + 1, d - 0.09, d - 0.01, mat);
  }
  for (const e of [u0 + 0.04, u1 - 0.04]) f.box(e - 0.04, z, e + 0.04, z + 1, d / 2 - 0.04, d / 2 + 0.04, mat);
}
function porches(f, m, u0, u1, z0, fh, n, d, mat, top) {
  // stacked timber porches
  const posts = Math.max(2, Math.round((u1 - u0) / 3.2) + 1);
  for (let i = 0; i < n; i++) balcony(f, m, u0, u1, z0 + i * fh, d, 'rail', mat);
  const H = z0 + n * fh;
  for (let i = 0; i < posts; i++) {
    const u = u0 + 0.12 + ((u1 - u0 - 0.24) * i) / (posts - 1);
    f.box(u - 0.13, 0, u + 0.13, H, d - 0.26, d, mat);
  }
  f.box(u0 - 0.25, H - 0.25, u1 + 0.25, H + 0.05, 0, d + 0.3, mat);
  if (top === 'gable') {
    const c = (u0 + u1) / 2,
      h = (u1 - u0) * 0.28;
    f.quad([u0 - 0.3, H + 0.05, d + 0.3], [c, H + h, d + 0.3], [c, H + h, 0], [u0 - 0.3, H + 0.05, 0], m.shingle);
    f.quad([c, H + h, d + 0.3], [u1 + 0.3, H + 0.05, d + 0.3], [u1 + 0.3, H + 0.05, 0], [c, H + h, 0], m.shingle);
    f.tri([u0 - 0.1, H + 0.05, d + 0.1], [u1 + 0.1, H + 0.05, d + 0.1], [c, H + h - 0.1, d + 0.1], mat);
  } else f.box(u0 - 0.3, H + 0.05, u1 + 0.3, H + 0.2, 0, d + 0.35, m.roof);
}
// A shaped top edge on a wall: pediments, steps and curves are all just a list of [u, height] points.
export function crest(f, pts, z, d0, d1, mat, cap) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, h] = pts[i],
      [b, k] = pts[i + 1];
    if (b - a < 0.02) {
      f.box(a - 0.08, z + Math.min(h, k), a + 0.08, z + Math.max(h, k) + 0.1, d0 - 0.06, d1 + 0.08, cap);
      continue;
    }
    f.quad([a, z, d1], [b, z, d1], [b, z + k, d1], [a, z + h, d1], mat);
    f.quad([b, z, d0], [a, z, d0], [a, z + h, d0], [b, z + k, d0], mat);
    const o = d1 + 0.09,
      n = d0 - 0.07,
      c = 0.15;
    f.quad([a, z + h + c, o], [b, z + k + c, o], [b, z + k + c, n], [a, z + h + c, n], cap);
    f.quad([a, z + h, o], [b, z + k, o], [b, z + k + c, o], [a, z + h + c, o], cap);
    f.quad([b, z + k, n], [a, z + h, n], [a, z + h + c, n], [b, z + k + c, n], cap);
  }
  for (const [u, h] of [pts[0], pts.at(-1)]) if (h > 0.05) f.box(u - 0.04, z, u + 0.04, z + h, d0, d1, mat);
}
export const steps = (c, w, h, n) => {
  const o = [];
  for (let i = 0; i < n; i++)
    o.push([c - w / 2 + i * w * 0.16, (i * h) / n], [c - w / 2 + i * w * 0.16, ((i + 1) * h) / n]);
  return [...o, ...o.map(([u, k]) => [2 * c - u, k]).reverse()];
};
export const curve = (c, w, h) =>
  [
    [0, 0.25],
    [0.14, 0.3],
    [0.2, 0.55],
    [0.3, 0.62],
    [0.36, 0.85],
    [0.43, 0.97],
    [0.5, 1],
  ]
    .flatMap(([u, k], i, a) => [[c - w / 2 + u * w, k * h]])
    .concat(
      [
        [0.57, 0.97],
        [0.64, 0.85],
        [0.7, 0.62],
        [0.8, 0.55],
        [0.86, 0.3],
        [1, 0.25],
      ].map(([u, k]) => [c - w / 2 + u * w, k * h]),
    );

export function entrance(s, f, m, r, kind, u, z, mat) {
  // z: floor level at the door
  const w = kind === 'arch' ? 1.5 : 1.2;
  if (z > 0.3)
    for (let i = 0; i < Math.round(z / 0.2); i++)
      f.box(u - w, 0, u + w, z - i * 0.2, 0.15 + i * 0.34, 0.5 + i * 0.34, m.concrete);
  f.box(u - w, 0, u + w, z + 2.9, 0, 0.22, mat);
  f.box(u - 0.7, z, u + 0.7, z + 2.35, 0.2, 0.27, m.door);
  f.quad(
    [u - 0.7, z + 2.4, 0.24],
    [u + 0.7, z + 2.4, 0.24],
    [u + 0.7, z + 2.75, 0.24],
    [u - 0.7, z + 2.75, 0.24],
    m.glass,
    0.2,
  );
  if (kind === 'portico') {
    for (const e of [-1.15, 1.15]) f.box(u + e - 0.17, z, u + e + 0.17, z + 2.8, 1.05, 1.4, mat);
    f.box(u - 1.5, z + 2.8, u + 1.5, z + 3.2, 0, 1.55, mat);
    crest(
      f,
      [
        [u - 1.6, 0],
        [u, 0.85],
        [u + 1.6, 0],
      ],
      z + 3.2,
      0.2,
      1.5,
      mat,
      mat,
    );
  } else if (kind === 'arch') {
    const c = z + 1.9,
      R = 1.75;
    for (let i = 0; i < 8; i++) {
      const p = (a, k) => [u - cos((a / 8) * Math.PI) * k, c + sin((a / 8) * Math.PI) * k, 0.3];
      f.quad(p(i, 1), p(i + 1, 1), p(i + 1, R), p(i, R), mat);
    }
    for (const e of [-1.38, 1.38]) f.box(u + e - 0.37, 0, u + e + 0.37, c, 0, 0.3, mat);
  } else if (kind === 'marquee') {
    const a = m.M('plain', r.pick(P.PAL.awn));
    f.box(u - 1.1, z + 2.7, u + 1.1, z + 3.05, 0, 2.6, a);
    for (const e of [-1, 1]) f.box(u + e - 0.06, 0, u + e + 0.06, z + 2.7, 2.4, 2.52, m.metal);
  } else f.box(u - 1.5, z + 2.8, u + 1.5, z + 3, 0, 1, mat);
  const p = f.at(u, z + 2.6, 1.2);
  s.lamp(p[0], p[1], p[2], 1.8, [1, 0.72, 0.42], 6);
}
// ---- What people do with a flat roof
export function roofLife(s, r, m, x0, y0, x1, y1, z, kind, o) {
  const used = [],
    q = r.fork(),
    spot = (w, d) => {
      if (x1 - x0 < w + 1.6 || y1 - y0 < d + 1.6) return null;
      const x = q.range(x0 + 0.8, x1 - 0.8 - w),
        y = q.range(y0 + 0.8, y1 - 0.8 - d);
      used.push([x, y, x + w, y + d]);
      return [x, y];
    };
  let p;
  if (kind === 'laundry' && (p = spot(5, 4.4)))
    for (let i = 0; i < 3; i++) {
      const y = p[1] + 0.4 + i * 1.8;
      for (const e of [0, 5]) s.box(p[0] + e - 0.07, y - 0.07, z, p[0] + e + 0.07, y + 0.07, z + 2, m.dkmetal);
      s.box(p[0], y - 0.03, z + 1.9, p[0] + 5, y + 0.03, z + 1.96, m.metal);
      for (let u = 0.3; u < 4.4;) {
        const w = q.range(0.6, 1.5),
          c = m.M('plain', q.pick([0xe4e0d4, 0xe4e0d4, 0xc8d0d8, 0xb06a58, 0x7088a0, 0xc8b070]), { age: 0.1 });
        if (q.chance(0.85) && !o.gone)
          s.box(p[0] + u, y - 0.04, z + 1.9 - q.range(0.8, 1.5), p[0] + Math.min(4.9, u + w), y + 0.04, z + 1.9, c);
        u += w + 0.25;
      }
    }
  if (kind === 'garden' && (p = spot(6, 5))) {
    s.box(p[0], p[1], z, p[0] + 6, p[1] + 5, z + 0.12, m.wood, 0.3);
    for (const [a, b, c, d] of [
      [0, 0, 6, 0.9],
      [0, 4.1, 6, 5],
      [0, 0.9, 0.9, 4.1],
    ]) {
      s.box(p[0] + a, p[1] + b, z, p[0] + c, p[1] + d, z + 0.6, m.board, q());
      const n = Math.round((c - a) * (d - b) * 1.6);
      for (let i = 0; i < n; i++) {
        s.push(0, 0, z + 0.4);
        P.shrub(s, q, p[0] + q.range(a + 0.3, c - 0.3), p[1] + q.range(b + 0.3, d - 0.3), q.range(0.6, 1));
        s.pop();
      }
    }
  }
  if (kind === 'deck' && (p = spot(5, 4.4))) {
    s.box(p[0], p[1], z, p[0] + 5, p[1] + 4.4, z + 0.16, m.wood, 0.6);
    const c = m.M('plain', q.pick([0xb04a3a, 0x3c6474, 0xc89a3c, 0xd8d0bc]), { age: 0.1 });
    for (const e of [1.4, 3.7]) {
      s.cyl(p[0] + e, p[1] + 2.2, z, 0.06, z + 2.2, 0.06, 5, m.metal);
      if (!o.gone) s.cyl(p[0] + e, p[1] + 2.2, z + 1.9, 1.25, z + 2.5, 0, 8, c);
      if (!o.gone) s.box(p[0] + e - 0.5, p[1] + 1.7, z + 0.5, p[0] + e + 0.5, p[1] + 2.7, z + 0.85, m.trim);
    }
  }
  if (kind === 'studio' && (p = spot(4.4, 6))) {
    const [x, y] = p,
      h = 3;
    s.box(x, y, z, x + 4.4, y + 6, z + 1.1, o.wall);
    for (const e of [0, 4.4]) s.tri([x + e, y, z + 1.1], [x + e, y + 6, z + 1.1], [x + e, y + 6, z + h], o.wall);
    s.quad([x, y, z + 1.1], [x + 4.4, y, z + 1.1], [x + 4.4, y + 6, z + h], [x, y + 6, z + h], m.glass, 0.4);
    s.box(x, y + 5.9, z, x + 4.4, y + 6, z + h, o.wall);
    for (let i = 0; i <= 4; i++)
      P.beam(s, [x + i * 1.1, y, z + 1.14], [x + i * 1.1, y + 6, z + h + 0.04], 0.16, 0.1, m.trim);
    for (const k of [0.33, 0.66])
      s.box(x, y + 6 * k - 0.07, z + 1.1 + (h - 1.1) * k, x + 4.4, y + 6 * k + 0.07, z + 1.2 + (h - 1.1) * k, m.trim);
  }
  if (kind === 'coop' && (p = spot(3.4, 2.4))) {
    s.box(p[0], p[1], z, p[0] + 3.4, p[1] + 2.4, z + 1.9, m.board, 0.7);
    s.quad(
      [p[0] - 0.2, p[1] - 0.2, z + 1.9],
      [p[0] + 3.6, p[1] - 0.2, z + 1.9],
      [p[0] + 3.6, p[1] + 2.6, z + 2.4],
      [p[0] - 0.2, p[1] + 2.6, z + 2.4],
      m.metal,
    );
    s.box(p[0] + 0.3, p[1] - 0.04, z + 0.7, p[0] + 2, p[1], z + 1.6, m.dark);
  }
  if (kind === 'billboard' && x1 - x0 > 7) {
    const w = Math.min(9, x1 - x0 - 1.4),
      x = (x0 + x1 - w) / 2,
      y = y0 + 1.1,
      b = m.M('sign', q.pick([0x7c2c24, 0x2c4460, 0x9c7c38, 0x2c5040, 0xc8b890]));
    s.box(x, y, z + 1.4, x + w, y + 0.22, z + 4.4, b, q());
    s.box(x - 0.12, y - 0.04, z + 4.4, x + w + 0.12, y + 0.26, z + 4.55, m.dkmetal);
    for (let u = 0.2; u <= w; u += (w - 0.4) / 4) {
      s.box(x + u - 0.08, y + 0.22, z, x + u + 0.08, y + 0.4, z + 4.3, m.dkmetal);
      P.beam(s, [x + u, y + 2.2, z + 0.1], [x + u, y + 0.4, z + 3.4], 0.12, 0.12, m.dkmetal);
    }
    used.push([x, y, x + w, y + 2.4]);
  }
  if (kind === 'aerials' && !(s.now < 1948))
    for (let i = 0; i < 4; i++) {
      const x = q.range(x0 + 0.6, x1 - 0.6),
        y = q.range(y0 + 0.6, y1 - 0.6),
        h = q.range(2, 3.4);
      s.box(x - 0.05, y - 0.05, z, x + 0.05, y + 0.05, z + h, m.metal);
      for (const k of [0, 0.35, 0.7])
        s.box(x - 0.7 + k * 0.4, y - 0.04, z + h - k - 0.08, x + 0.7 - k * 0.4, y + 0.04, z + h - k, m.metal);
    }
  const full = clutter(s, r, m, x0, y0, x1, y1, z, {
    used,
    bulkhead: o.bulkhead ?? 1,
    density: o.density ?? r.range(0.35, 1),
    ac: o.ac,
    tank: kind === 'tank',
  });
  if (o.old) {
    // decades of additions, fitted in around what was there
    const t = o.hist,
      put = (w, d, pad = 0.3) => {
        for (let i = 0; i < 30; i++) {
          const x = t.range(x0 + 0.3, x1 - 0.3 - w),
            y = t.range(y0 + 0.3, y1 - 0.3 - d);
          if (
            x > x0 &&
            y > y0 &&
            full.every(u => x + w + pad < u[0] || x > u[2] + pad || y + d + pad < u[1] || y > u[3] + pad)
          ) {
            full.push([x, y, x + w, y + d]);
            return [x, y];
          }
        }
      },
      n = o.old;
    for (let i = 0; i < 9 * n; i++) {
      const w = t.range(1.6, 5.5),
        d = t.range(1.2, 4),
        x = t.range(x0 + 0.2, x1 - w - 0.2),
        y = t.range(y0 + 0.2, y1 - d - 0.2),
        c = t.pick([0x4c4846, 0x6c6660, 0xb4aca0, 0x8c5c4a, 0x3c3a3a]);
      if (x > x0 && y > y0 && x + w < x1 && y + d < y1)
        s.quad(
          [x, y, z + 0.045],
          [x + w, y, z + 0.045],
          [x + w, y + d, z + 0.045],
          [x, y + d, z + 0.045],
          m.M('tar', c),
        );
    }
    if (t.chance(0.7 * n) && (p = put(3.4, 2.8))) {
      const c = m.M(t.pick(['corr', 'clap']), t.pick([0x9ca4a4, 0xa89878, 0x7c8c84]), { age: 0.2 });
      s.box(p[0], p[1], z, p[0] + 3.4, p[1] + 2.8, z + 2.3, c);
      s.quad(
        [p[0] - 0.2, p[1] - 0.3, z + 2.35],
        [p[0] + 3.6, p[1] - 0.3, z + 2.35],
        [p[0] + 3.6, p[1] + 3, z + 2.8],
        [p[0] - 0.2, p[1] + 3, z + 2.8],
        m.metal,
      );
      s.box(p[0], p[1] + 2.7, z + 2.3, p[0] + 3.4, p[1] + 2.8, z + 2.75, c);
      s.box(p[0] + 0.4, p[1] - 0.04, z, p[0] + 1.3, p[1], z + 1.9, m.door);
    }
    for (let i = 0; i < 3 * n; i++)
      if ((p = put(0.8, 0.8))) {
        const h = t.range(1.8, 3.2),
          x = p[0] + 0.4,
          y = p[1] + 0.4;
        s.box(x - 0.05, y - 0.05, z, x + 0.05, y + 0.05, z + h, m.metal);
        for (const k of [0, 0.35, 0.7])
          s.box(x - 0.7 + k * 0.4, y - 0.04, z + h - k - 0.08, x + 0.7 - k * 0.4, y + 0.04, z + h - k, m.metal);
      }
    if (t.chance(0.8 * n) && (p = put(Math.min(6, (x1 - x0) * 0.4), 0.6))) {
      const l = Math.min(6, (x1 - x0) * 0.4);
      s.box(p[0], p[1], z + 0.25, p[0] + l, p[1] + 0.5, z + 0.75, m.metal);
      s.box(p[0] + l - 0.5, p[1], z + 0.25, p[0] + l, p[1] + 0.5, z + 1.6, m.metal);
    }
  }
}

// ---- Styles: odds, not recipes. fl = floors above the street level.
const BRICK = [0x8c4636, 0x9c5a3e, 0x7a3a32, 0xa8764e, 0x6a4238, 0xb08a5c],
  IRON = [0x5a7a70, 0xc8bca0, 0x5c2c28, 0x463830, 0x8c8478, 0x4c5a48];
export const STYLES = {
  tenement: {
    w: 3,
    fl: [2, 4],
    wall: 'brick',
    hex: BRICK,
    trim: [0xc8baa0, 0xb4a894, 0x8c6450],
    cor: IRON,
    plan: { block: 2, well: 2, bell: 3, shallow: 1, pair: 5 },
    top: { cornice: 4, pediment: 3, tablet: 2, step: 1 },
    front: { flat: 2, escape: 5, bow: 1 },
    base: { shop: 6, stoop: 4 },
    lay: { even: 5, aba: 2 },
    lintel: ['hood', 'flat', 'arch', 'hood'],
    roof: { laundry: 3, coop: 2, tank: 2, plain: 2, billboard: 1 },
    twoTone: 0.5,
  },
  romanesque: {
    w: 2,
    fl: [2, 4],
    wall: 'stone',
    hex: [0x7c5444, 0x8a6a54, 0x9a8a78, 0x6c4a40],
    trim: [0x9a7864, 0xb0a08c, 0x6c5448],
    cor: [0x5a7a70, 0x6c5448, 0x463830],
    plan: { block: 3, shallow: 2, L: 2 },
    top: { gables: 4, cornice: 1, pediment: 1, hip: 2 },
    front: { turret: 6, cant: 2, flat: 1 },
    base: { stoop: 5, shop: 2 },
    lay: { pairs: 3, aba: 2, bab: 2 },
    lintel: ['arch', 'flat'],
    roof: { plain: 1 },
    slate: [0x4a4e52, 0x5a4a44, 0x7a4a3c],
  },
  parisian: {
    w: 2,
    fl: [2, 4],
    wall: 'stone',
    hex: [0xc4b8a4, 0xb4a894, 0xd0c4b0, 0xa89c90],
    trim: [0xc8bcac, 0xb4aca0],
    cor: [0xc0b4a4, 0x5a7a70],
    plan: { block: 3, well: 1, chamfer: 3, step: 1 },
    top: { mansard: 5, balustrade: 2, cornice: 1 },
    front: { iron: 4, bow: 3, turret: 2, flat: 1 },
    base: { shop: 6, stoop: 2 },
    lay: { even: 4, pairs: 1 },
    lintel: ['key', 'hood', 'arch'],
    roof: { plain: 2, garden: 1, studio: 2 },
    slate: [0x4a4e56, 0x4a4e52, 0x4c5a50, 0x5a4a44],
  },
  georgian: {
    w: 2,
    fl: [2, 4],
    wall: 'brick',
    hex: [0x8c4636, 0x7e4238, 0x98583e],
    trim: [0xe0dccc, 0xd4d0c4],
    cor: [0xe0dccc],
    plan: { court: 4, block: 2, H: 2, set: 2 },
    top: { hip: 4, balustrade: 2, pediment: 3 },
    front: { flat: 4, iron: 1 },
    base: { portico: 6, shop: 1 },
    lay: { even: 4, stair: 1, aba: 2 },
    lintel: ['key', 'flat'],
    roof: { plain: 2, deck: 1 },
    quoin: 0.6,
    shut: 0.45,
    slate: [0x4a4e52, 0x5c5450, 0x4c5a50],
  },
  spanish: {
    w: 2,
    fl: [2, 3],
    wall: 'plain',
    hex: [0xd8c4a0, 0xd4a888, 0xe0d8c4, 0xc89a78, 0xd8b870],
    trim: [0xa07858, 0xd8c8b0, 0x8c5c44],
    cor: [0x9c5a40],
    plan: { court: 4, L: 3, set: 2, shallow: 1 },
    top: { hip: 4, skirt: 4, curve: 4 },
    front: { iron: 3, flat: 2, tower: 4 },
    base: { arcade: 4, arch: 3, shop: 1 },
    lay: { even: 3, bab: 2, pairs: 2 },
    lintel: ['arch', 'none'],
    roof: { deck: 2, plain: 2, laundry: 1, garden: 1 },
    slate: [0xa05c40, 0x984e38, 0xac6c48],
    palms: 1,
  },
  tudor: {
    w: 2,
    fl: [2, 4],
    wall: 'brick',
    hex: [0x7a4438, 0x6c4238, 0x94604a, 0xa07c5c],
    trim: [0xb8aa94, 0xa89c88],
    cor: [0x4a382c],
    plan: { court: 4, set: 3, L: 2 },
    top: { gables: 1 },
    front: { cant: 3, flat: 3 },
    base: { arch: 6, shop: 2 },
    lay: { pairs: 4, wide: 1 },
    lintel: ['flat'],
    roof: { plain: 1 },
    timber: 0.75,
    slate: [0x5c5450, 0x6a5040, 0x4a4e52, 0x7a4a3c],
  },
  decker: {
    w: 2,
    fl: [2, 3],
    wall: 'clap',
    hex: [0xe0d8c0, 0xa8b8a8, 0x98a8b4, 0xd0b068, 0x9c5848, 0x748468, 0xc8b8a8],
    trim: [0xe8e4d8, 0xdcd4c0],
    cor: [0xe8e4d8, 0x6c5448],
    plan: { pair: 3, slim: 3, set: 1 },
    top: { eave: 5, gableY: 4, cornice: 1 },
    front: { porch: 7, cant: 3 },
    base: { plinth: 1 },
    lay: { even: 4 },
    lintel: ['flat'],
    roof: { laundry: 2, plain: 3, aerials: 1 },
    slate: [0x5c5450, 0x4a4e52, 0x6a5040],
  },
  deco: {
    w: 2,
    fl: [2, 4],
    wall: 'brick',
    hex: [0xc4a878, 0xd0bc98, 0xb88458, 0xa85e40, 0xc8b8a0],
    trim: [0xd8ccb0, 0x6c4a3c, 0xc0b49c],
    cor: [0xd8ccb0],
    plan: { block: 2, chamfer: 3, court: 3, H: 1, step: 1 },
    top: { step: 5, piers: 4, tablet: 2 },
    front: { flat: 5, cant: 1 },
    base: { shop: 3, marquee: 5 },
    lay: { pairs: 3, stair: 2, wide: 2 },
    lintel: ['none'],
    roof: { tank: 3, deck: 1, plain: 2, aerials: 1 },
    corner: 0.6,
    twoTone: 0.9,
    dark: [0x6c3c30, 0x4a3a38, 0x8c5840],
    bands: 0.5,
    frame: [0x3c3a3a, 0x6c4a3c, 0xd8ccb0],
  },
  postwar: {
    w: 2.5,
    fl: [2, 4],
    wall: 'brick',
    hex: [0xc8b494, 0xa86a50, 0xd4ccbc, 0xb08c78, 0x9c9488, 0xd8b8a0],
    trim: [0xc8c6bc, 0xb6b4aa],
    cor: [0xc8c6bc, 0x4c5450],
    plan: { set: 4, H: 2, slim: 2, L: 2 },
    top: { slab: 6, plainwall: 2 },
    front: { balcony: 5, loggia: 4, flat: 1 },
    base: { carport: 4, slabdoor: 5 },
    lay: { ribbon: 4, wide: 3, stair: 1 },
    lintel: ['none'],
    roof: { aerials: 3, plain: 3, deck: 1 },
    accent: [0x3c8088, 0xc88438, 0xb04c3c, 0x5c7c50, 0xe0dcd0, 0x4c6890],
    spandrel: 0.5,
    frame: [0xc4c8c8, 0x4c4c4c],
  },
};

// Planting by style: how often a climber was planted, and which trees suit the yard.
const PLANT = {
  tenement: [0.22, ['round']],
  romanesque: [0.6, ['vase', 'round']],
  parisian: [0.3, ['vase', 'column']],
  georgian: [0.65, ['round', 'vase']],
  spanish: [0.6, ['palm', 'palm', 'column']],
  tudor: [0.75, ['conifer', 'round']],
  decker: [0.2, ['round', 'vase']],
  deco: [0.2, ['column', 'round']],
  postwar: [0.15, ['conifer', 'round']],
};
// When each style went up. With st.year set, a building's years follow from its own date.
export const BUILT = {
  tenement: [1890, 1912],
  romanesque: [1888, 1900],
  parisian: [1895, 1915],
  georgian: [1910, 1932],
  spanish: [1920, 1932],
  tudor: [1920, 1935],
  decker: [1890, 1925],
  deco: [1929, 1945],
  postwar: [1950, 1975],
};
for (const k in BUILT) STYLES[k].built = BUILT[k];

export function walkup(s, r, W, D, st) {
  const age = st.roll.range(0.2, 0.6),
    name = pickStyle(r, STYLES, st, W, D),
    Y = STYLES[name],
    S = { ...st, age: st.age ?? age, plants: PLANT[name] },
    plan0 = pickW(r, Y.plan),
    plan = st.chart?.corner && ['court', 'H', 'pair'].includes(plan0) ? 'block' : plan0;
  ground(s, 0, 0, W, D, 'walk', 0x948c84);
  if (s.info) Object.assign(s.info, { name });
  if (st.year) S.old = yearsOf(st, Y.built);
  if (plan === 'pair' && W > 30) {
    const n = Math.round(W / 12.5),
      w = W / n;
    let H = 0;
    for (let i = 0; i < n; i++) {
      s.push(i * w, 0);
      H = Math.max(H, one(s, r, w, D, S, Y, 'narrow', 0, 0));
      s.pop();
    }
    return H;
  } // only on odd lots, which can have a very long front
  if (plan === 'pair' && W > 13) {
    const a = W * r.range(0.44, 0.56),
      H = one(s, r, a, D, S, Y, 'narrow', st.first, 0);
    s.push(a, 0);
    const K = one(s, r, W - a, D, S, Y, 'narrow', 0, !st.mid);
    s.pop();
    return Math.max(H, K);
  }
  return one(s, r, W, D, S, Y, plan === 'pair' ? 'shallow' : plan, st.first, !st.mid);
}
// One building on a strip W wide. openL, openR: that side faces a street.
function one(s, r, W, D, st, Y, plan, openL, openR) {
  const hex = r.pick(Y.hex),
    m = P.mats(s, r, st, { wall: Y.wall, hex, trim: r.pick(Y.trim), roof: r.pick(Y.slate ?? [0x5c5450]) }),
    M = m.M,
    corHex = r.pick(Y.cor),
    cor = M('plain', st.old !== undefined && corHex === 0x5a7a70 && st.old < 0.3 ? 0x84583c : corHex),
    common = Y.wall === 'clap' || Y.wall === 'plain' ? m.wall : M('brick', r.pick([0x946450, 0x8c6c54, 0x9c7c60])),
    acc = Y.accent ? M('plain', r.pick(Y.accent)) : m.trim,
    dark = M('brick', r.pick(Y.dark ?? [0x5c3830, 0xc4aa80, 0x6c5044]));
  m.infill = M('brick', 0xa88c74);
  m.newframe = M('plain', 0xd4d6d4, { old: 0, age: 0.1 });
  m.leaf = s.material({ type: 'leaf', c: srgb(0x50703a), age: 0 });
  const side = Y.wall === 'brick' || Y.wall === 'stone' ? (r.chance(0.6) ? common : m.wall) : m.wall,
    base = pickW(r, Y.base),
    topK = pickW(r, Y.top),
    frontK = pickW(r, Y.front),
    layK = pickW(r, Y.lay),
    use = pickW(r, Y.roof),
    O = st.old || 0,
    narrow = W < 11,
    fl = r.int(...Y.fl),
    fh = r.pick([3, 3.2, 3.4]);
  // Climbers: one roll for whether this building has one, one for which wall it started on.
  const V = st.hist.fork(),
    vine = V() < st.plants[0],
    where = V(),
    vineSeed = V.fork(),
    climb = (f, z1, cols, rows, front, skip = []) => {
      if (
        !vine ||
        (O < 0.15 && !st.ruin) ||
        !(front ? where > 0.3 : where < 0.75) ||
        (front && (shop || open)) ||
        f.W < 3
      )
        return;
      const H = cols.flatMap(c =>
        c.k === 'loggia'
          ? [[c.u - c.w / 2, c.u + c.w / 2, 0, 99]]
          : rows.map(y => {
              const z = y.z + (c.k === 'stair' ? fh / 2 : 0);
              return [c.u - c.w / 2 - 0.12, c.u + c.w / 2 + 0.12, z - 0.1, z + y.h + 0.15];
            }),
      );
      for (const [a, b] of skip) H.push([a, b, 0, 99]);
      creeper(s, f, vineSeed, z1, H, {
        grow: Math.min(1, pow(O, 0.7) + 0.3 * (st.ruin || 0)),
        age: st.age,
        bare: st.bare,
        bloom: Y.wall === 'plain',
        edge: front,
      });
    };
  const shop = base === 'shop',
    open = base === 'carport' || base === 'arcade',
    g = shop
      ? r.pick([4, 4.3, 4.6])
      : open
        ? r.pick([3, 3.6])
        : base === 'stoop'
          ? 1.3
          : base === 'portico' || base === 'plinth'
            ? 0.8
            : 0.5,
    n = fl + (shop || open ? 0 : 1),
    h = g + n * fh,
    yard = shop
      ? 0
      : ({
          set: r.range(3, 4.5),
          court: r.range(0, 1.5),
          H: r.range(1.5, 3),
          slim: r.range(2, 3.5),
          L: r.range(1, 3),
          narrow: Y.wall === 'clap' ? r.range(2.4, 3.2) : 0,
        }[plan] ?? 0),
    y0 =
      0.1 +
      Math.max(yard, plan === 'court' ? 0 : ({ stoop: 2.4, portico: 1.8, arch: 1, slabdoor: 1 }[base] ?? 0)) +
      (frontK === 'porch' ? 1.6 : 0),
    Y1 = Math.min(D - 1, y0 + ({ shallow: 12, narrow: 15, slim: 15, set: 14, L: 17 }[plan] ?? 0) + r.range(0, 3)),
    Yd = ['shallow', 'narrow', 'slim', 'set', 'L'].includes(plan) ? Y1 : Math.min(D - 1, r.range(19, 23) + yard * 0.4);
  if (s.info) s.info.b = [s.info.b, plan, topK, frontK, base].filter(Boolean).join('/');
  // Massing: [x0, y0, x1, y1, floors]. x stays inside the lot; a gap to the lot line makes that side open.
  const free = !shop && ['set', 'H', 'court', 'L'].includes(plan) && W > 14 && r.chance(0.6),
    a = plan === 'slim' ? 0.3 : free ? 1 : 0,
    gap = plan === 'slim' ? r.range(2.8, 4) : 0,
    X = W - (gap || a),
    w = X - a,
    cx = (a + X) / 2;
  let parts;
  const cw = Math.max(4.4, w * r.range(0.3, 0.38)),
    cd = r.range(7, 10),
    flip = r.chance(0.5);
  if (plan === 'well')
    parts = [
      [a, y0, X, y0 + 8, n],
      [a, y0 + 8, a + w * 0.36, Yd, n],
      [X - w * 0.36, y0 + 8, X, Yd, n],
    ];
  else if (plan === 'court' && w > 12)
    parts = [
      [a, y0, a + (w - cw) / 2, y0 + cd, n],
      [X - (w - cw) / 2, y0, X, y0 + cd, n],
      [a, y0 + cd, X, Yd, n],
    ];
  else if (plan === 'bell')
    parts = [
      [a, y0, X, y0 + 7, n],
      [a + 1.7, y0 + 7, X - 1.7, Yd - 6, n],
      [a, Yd - 6, X, Yd, n],
    ];
  else if (plan === 'H')
    parts = [
      [a, y0, a + w * 0.3, Yd, n],
      [X - w * 0.3, y0, X, Yd, n],
      [a + w * 0.3, y0 + 2.4, X - w * 0.3, Yd - 3, n],
    ];
  else if (plan === 'L')
    parts = flip
      ? [
          [a, y0, a + w * 0.45, Yd, n],
          [a + w * 0.45, y0 + 5, X, Yd, Math.max(1, n - (r.chance(0.5) ? 1 : 0))],
        ]
      : [
          [a, y0 + 5, X - w * 0.45, Yd, Math.max(1, n - (r.chance(0.5) ? 1 : 0))],
          [X - w * 0.45, y0, X, Yd, n],
        ];
  else if (plan === 'step')
    parts = flip
      ? [
          [a, y0, a + w * 0.55, Yd, n + 1],
          [a + w * 0.55, y0, X, Yd, n],
        ]
      : [
          [a, y0, a + w * 0.45, Yd, n],
          [a + w * 0.45, y0, X, Yd, n + 1],
        ];
  else parts = [[a, y0, X, Yd, n]];
  const cut = plan === 'chamfer' && openR ? 2.6 : 0,
    inset = frontK === 'loggia' ? 1.9 : 0.34,
    partyL = a < 0.5 && !openL,
    partyR = X > W - 0.5 && !openR,
    top = z => z;
  const lay = {
      kind: layK,
      bay: r.pick([2.2, 2.6, 3.1]),
      w: r.pick([1.1, 1.3, 1.5]),
      corner: Y.corner && r.chance(Y.corner),
    },
    lk = r.pick(Y.lintel),
    winH = Math.min(fh - 0.95, r.pick([1.7, 1.9, 2.1])),
    sill = fh - winH - (Y.accent ? 0.5 : 0.62);
  const spand = Y.spandrel && r.chance(Y.spandrel) ? acc : Y.twoTone && Y.dark && r.chance(0.6) ? dark : null,
    frame = Y.frame ? M('plain', r.pick(Y.frame)) : Y.timber ? M('plain', 0x4a382c) : m.trim,
    lin = lk === 'none' ? m.trim : r.chance(0.7) ? m.trim : m.stone,
    bands = r.chance(Y.bands ?? (Y.twoTone ? 0.3 : 0.12)),
    quoin = r.chance(Y.quoin ?? 0.08),
    shut = r.chance(Y.shut ?? 0) ? M('plain', r.pick([0x2c4434, 0x2c3444, 0x3a2c28])) : 0,
    topArch = lk !== 'none' && !Y.timber && r.chance(0.35),
    belts = r.chance(0.45),
    timber = r.chance(Y.timber ?? 0),
    stucco = Y.timber ? M('plain', r.pick([0xd8ccb0, 0xccb898])) : null,
    brown = Y.timber ? M('plain', 0x4a382c) : null,
    bayM = r.pick([m.wall, m.trim, cor, m.stone]),
    flower = r.chance(0.25),
    ac = r.chance(0.5) ? 0.12 : 0;
  const o = {
    lintel: lk === 'arch' ? (lk === 'arch' && Y.wall !== 'plain' ? 'flat' : 0) : lk === 'none' ? 0 : lk,
    lin,
    ring: lin,
    fh,
    frame,
    spand,
    spD: spand != null ? -0.06 : 0,
    shut,
    ac,
    box: flower,
    rail: Y.accent ? 0 : Y.timber || Y.wall === 'plain' ? 0.72 : 0.5,
    light: Y.accent ? 1.7 : 1.15,
    panel: acc,
    sill: Y.accent || Y.dark ? 0 : 1,
  };
  const rowsOf = (z, k, arch) =>
    Array.from({ length: k }, (_, i) => ({
      z: z + i * fh + sill,
      h: winH,
      sill,
      arch: arch && (lk === 'arch' || (topArch && i === k - 1)),
    }));
  let H = 0;
  const fronts = parts.filter(p => p[1] === y0),
    wide = fronts.reduce((q, p) => (p[2] - p[0] > q[2] - q[0] ? p : q)),
    tz = z => z;

  parts.forEach((p, pi) => {
    const [x0, yy, x1, y1, k] = p,
      z1 = g + k * fh + (['hip', 'gables', 'mansard', 'gableY', 'eave', 'slab'].includes(topK) ? 0.15 : 0.45),
      isF = yy === y0,
      c = cut && isF ? cut : 0;
    H = Math.max(H, z1);
    const F = c
      ? [
          face(s, [x0, yy], [x1 - c, yy], partyL ? 0 : 1, 0.41, 0),
          face(s, [x1 - c, yy], [x1, yy + c], 0.41, 0.41, 5),
          face(s, [x1, yy + c], [x1, y1], 0.41, 1, 1),
          face(s, [x1, y1], [x0, y1], 1, 1, 2),
          face(s, [x0, y1], [x0, yy], 1, 1, 3),
        ]
      : [
          face(s, [x0, yy], [x1, yy], partyL && x0 === a ? 0 : 1, partyR && x1 === X ? 0 : 1, 0),
          face(s, [x1, yy], [x1, y1], 1, 1, 1),
          face(s, [x1, y1], [x0, y1], 1, 1, 2),
          face(s, [x0, y1], [x0, yy], 1, 1, 3),
        ];
    const party = f => (f.side === 1 && x1 === X && partyR) || (f.side === 3 && x0 === a && partyL),
      dress = f => !party(f) && f.side !== 2,
      z0 = shop || open ? g : 0;
    const buried = f =>
      parts.some((q, j) => {
        if (j === pi) return 0;
        const t = f.at(f.W / 2, 0, 0.3),
          u = f.at(0.4, 0, 0.3),
          v = f.at(f.W - 0.4, 0, 0.3),
          inn = e => e[0] > q[0] && e[0] < q[2] && e[1] > q[1] && e[1] < q[3];
        return inn(t) && inn(u) && inn(v) && q[4] >= k;
      });
    s.box(x0 + inset, yy + inset + c, z0, x1 - inset, y1 - inset, z1 - 0.35, m.dark);
    if (c) s.box(x0 + inset, yy + inset, z0, x1 - c - 0.1, yy + c + inset, z1 - 0.35, m.dark);
    s.mass(x0, yy + c, 0, x1, y1, z1);
    if (c) s.mass(x0, yy, 0, x1 - c, yy + c, z1);
    if (shop || open) {
      const back = base === 'carport' && isF ? 5 : base === 'arcade' && isF ? 1.7 : 0;
      for (const f of F) {
        if (buried(f)) continue;
        const st0 =
          isF &&
          (f.side === 0 || f.side === 5 || (f.side === 1 && openR && x1 === X) || (f.side === 3 && openL && x0 === a));
        if (shop && st0) {
          const mm = { ...m, stone: r.chance(0.3) ? m.stone : r.chance(0.5) ? m.trim : frame };
          shopfront(s, f, mm, r, st, 0, g, {
            bay: r.pick([4, 5.5, 7]),
            awn: Y.dark ? 0.3 : r.pick([0.25, 0.6, 0.9]),
            hue: r.chance(0.5) ? r.pick(P.PAL.awn) : undefined,
          });
        } else if (!back) {
          if (dress(f))
            wall(f, m, r, st, 0, g, columns(f.W, { ...lay, corner: 0 }), [{ z: g - winH - 0.7, h: winH, sill: 0.6 }], {
              ...o,
              spand: null,
              spD: 0,
            });
          else f.box(0, 0, f.W, g, -0.32, 0, side);
        }
      }
      if (back) {
        s.box(x0 + 0.34, yy + back + 0.34, 0, x1 - 0.34, y1 - 0.34, g - 0.1, m.dark);
        const b = face(s, [x0, yy + back], [x1, yy + back]);
        wall(b, m, r, st, 0, g, columns(b.W, { kind: 'even', bay: 3.4, w: 1.6 }), [{ z: 0.6, h: g - 1.4, sill: 0.6 }], {
          ...o,
          wall: side,
          lintel: 0,
        });
        for (const f of [face(s, [x1, yy + back], [x1, y1]), face(s, [x0, y1], [x0, yy + back])])
          f.box(0, 0, f.W, g, -0.32, 0, side);
        face(s, [x1, y1], [x0, y1]).box(0, 0, x1 - x0, g, -0.32, 0, side);
        const f = F[0],
          q = repeat(f.W, base === 'arcade' ? 3 : 4.6);
        for (let i = 0; i <= q; i++) {
          const u = 0.2 + ((f.W - 0.4) * i) / q;
          f.box(u - 0.2, 0, u + 0.2, g, -0.42, 0, base === 'arcade' ? m.wall : m.concrete);
        }
        if (base === 'arcade')
          for (let i = 0; i < q; i++) {
            const u0 = 0.4 + ((f.W - 0.4) * i) / q,
              u1 = ((f.W - 0.4) * (i + 1)) / q,
              R = (u1 - u0) / 2,
              hh = Math.min(R, 1.1);
            f.box(u0, g - 0.35, u1, g, -0.42, 0, m.wall);
            for (let e = 0; e < 8; e++) {
              const A = (e / 8) * Math.PI,
                B = ((e + 1) / 8) * Math.PI,
                pt = t => [(u0 + u1) / 2 - cos(t) * R, g - 0.35 - hh + sin(t) * hh, 0];
              f.tri([e < 4 ? u0 : u1, g - 0.34, 0], pt(A), pt(B), m.wall);
            }
          }
        else {
          s.quad([x0, yy, 0.04], [x1, yy, 0.04], [x1, yy + back, 0.04], [x0, yy + back, 0.04], m.concrete);
          for (let u = x0 + 1.9; u < x1 - 1.5; u += 2.7)
            if (st.roll.chance(st.cars ?? 0.6)) P.car(s, st.roll, u, yy + 2.6, 1);
        }
        s.box(x0, yy, g - 0.12, x1, yy + back + 0.1, g, m.concrete);
      }
      mold(
        F.filter(f => dress(f) && isF && !buried(f)),
        g - 0.06,
        0.3,
        0.16,
        shop ? cor : m.trim,
      );
      s.box(x0 + 0.3, yy + c + 0.3, g - 0.1, x1 - 0.3, y1 - 0.3, g + 0.05, m.roof);
    }
    // Fronts first: decide what sticks out, then leave room for it in the window columns.
    const rows = rowsOf(g, k, 1),
      last = rows.at(-1),
      solo = p === wide;
    for (const f of F) {
      if (buried(f)) continue;
      const front = isF && f.side === 0,
        d = dress(f);
      if (!shop && !open) f.box(-0.06, 0, f.W + 0.06, g, -0.32, 0.08, base === 'plinth' || !d ? m.concrete : m.stone);
      if (!d) {
        const party_ = party(f),
          cs = party_
            ? r.chance(0.35)
              ? columns(f.W, { kind: 'even', bay: 6, w: 1 })
              : []
            : columns(f.W, { kind: 'even', bay: 3.4, w: 1.2 });
        wall(
          f,
          m,
          r,
          st,
          g,
          z1,
          cs,
          rows.map(y => ({ ...y, arch: 0 })),
          { ...o, wall: side, spand: null, spD: 0, lintel: 0, shut: 0, sill: 1, lin: m.trim, plainSide: 1 },
        );
        if (!party_) climb(f, z1, cs, rows, false);
        if (O > 0.35)
          for (let q = 1; q < k; q++)
            for (let u = 1.4; u < f.W - 0.6; u += 3.4) {
              f.box(u - 0.22, g + q * fh - 0.06, u + 0.22, g + q * fh + 0.06, 0, 0.05, m.dkmetal);
              f.box(u - 0.06, g + q * fh - 0.22, u + 0.06, g + q * fh + 0.22, 0, 0.05, m.dkmetal);
            }
        const adW = r.range(5, 8),
          adY = r.chance(0.25),
          adC = r.pick([0x8c5c4c, 0x5c7078, 0xa89868, 0x6c7860]);
        if (party_ && adY && k > 2 && f.W > 10)
          f.box(f.W * 0.3, z1 - 5.4, f.W * 0.3 + adW, z1 - 1.6, 0, 0.03, M('sign', adC, { age: 0.8 }), 0.3);
        continue;
      }
      const skip = [],
        add = [];
      let U = f.W / 2;
      if (front && solo && f.W > 3.6) {
        const many = f.W > 11,
          bw = Math.min(3.2, f.W * 0.42),
          at = many ? [f.W * 0.22, f.W * 0.78] : [f.W * (f.W > 5.5 ? 0.3 : 0.5)],
          bz = shop || open ? g + 0.35 : 0;
        if (many) U = f.W / 2;
        else U = f.W - 1.5;
        if (['cant', 'bow', 'boxbay'].includes(frontK))
          for (const u of at) {
            skip.push([u - bw / 2 - 0.1, u + bw / 2 + 0.1]);
            const full = !shop && !open;
            add.push(() =>
              bay(
                s,
                f,
                m,
                r,
                st,
                u,
                bw,
                frontK === 'bow' ? 1.15 : 1,
                full ? 0.02 : bz,
                last.z + winH + 0.35,
                rows,
                frontK,
                {
                  ...o,
                  wall: full || bayM === m.wall ? m.wall : bayM,
                  frame,
                  spand: null,
                  cap: bayM === m.wall ? m.trim : cor,
                  belts: 1,
                  capRoof: r.chance(0.5) ? m.shingle : null,
                },
              ),
            );
          }
        if (frontK === 'tower') {
          const u = flip ? f.W - 2.2 : 2.2;
          skip.push([u - 2.1, u + 2.1]);
          U = flip ? f.W * 0.35 : f.W * 0.65;
        }
        if (frontK === 'turret') U = f.W * 0.4;
        if (frontK === 'loggia') skip.push(...(many ? [[f.W * 0.5 - 1.9, f.W * 0.5 + 1.9]] : []));
      }
      const cols = columns(f.W, lay, skip);
      if (front && solo && frontK === 'loggia' && f.W > 11) {
        cols.push({ u: f.W / 2, w: 3.4, k: 'loggia' });
        cols.sort((a, b) => a.u - b.u);
      }
      const zT = timber ? g + (k - 1) * fh - 0.1 : z1;
      wall(f, m, r, st, g, zT, cols, timber ? rows.slice(0, -1) : rows, o);
      climb(f, timber ? zT : z1, cols, rows, front, [...skip, ...(front && solo ? [[U - 1.9, U + 1.9]] : [])]);
      if (timber) {
        wall(f, m, r, st, zT, z1, cols, [last], { ...o, wall: stucco, lintel: 0 });
        f.box(0, zT - 0.15, f.W, zT + 0.15, 0, 0.14, brown);
        f.box(0, z1 - 0.25, f.W, z1, 0, 0.1, brown);
        for (let u = 0.1; u < f.W; u += 1.05)
          if (cols.every(c => u + 0.16 < c.u - c.w / 2 || u > c.u + c.w / 2))
            f.box(u, zT, u + 0.17, z1, 0, 0.08, brown);
      }
      if (O > 0.35 && front)
        for (const u of f.W > 9 ? [0.32, f.W - 0.32] : [f.W - 0.32]) {
          f.box(u - 0.09, shop || open ? g : 0.1, u + 0.09, z1 - 0.3, 0, 0.18, m.dkmetal);
          f.box(u - 0.2, z1 - 0.75, u + 0.2, z1 - 0.35, 0, 0.3, m.dkmetal);
        }
      add.forEach(q => q());
      if (bands)
        for (let q = 0; q < k; q++) {
          const zb = g + q * fh;
          for (const e of Y.dark ? [0.25, 0.6, 0.95] : [0.1])
            for (const [u0, u1] of gaps(f.W, cols, skip))
              f.box(
                u0,
                zb + sill + (Y.dark ? e : -0.5),
                u1,
                zb + sill + (Y.dark ? e + 0.17 : -0.16),
                0,
                0.03,
                Y.dark ? dark : m.trim,
              );
        }
      if (belts && !timber)
        for (const [u0, u1] of gaps(f.W, [], skip))
          f.box(
            u0 - (u0 ? 0 : 0.12 * f.e0),
            g + fh * (k > 2 ? 1 : 0) - 0.1 + (k > 2 ? 0.1 : 0.1),
            u1,
            g + fh * (k > 2 ? 1 : 0) + 0.28,
            0,
            0.13,
            m.trim,
          );
      if (quoin)
        for (let z = g; z < z1 - 0.7; z += 0.95)
          for (const [u0, u1] of [
            [-0.08 * f.e0, 0.62],
            [f.W - 0.62, f.W + 0.08 * f.e1],
          ])
            f.box(u0, z, u1, z + 0.52, 0, 0.08, m.trim);
      if (topK === 'piers' && f.W > 3) {
        const c = columns(f.W, lay, skip),
          us = [0.3, ...c.slice(1).map((q, i) => (q.u - q.w / 2 + c[i].u + c[i].w / 2) / 2), f.W - 0.3];
        us.forEach((u, i) => {
          const e = i % 2 ? 1.2 : 1.8;
          f.box(u - 0.24, g + 0.3, u + 0.24, z1 + e, -0.3, 0.2, m.wall);
          f.box(u - 0.3, z1 + e, u + 0.3, z1 + e + 0.25, -0.36, 0.27, m.trim);
        });
      }
      if (front && solo) {
        const D0 = r(),
          D1 = r();
        if (frontK === 'escape') {
          const u = Math.max(0.6, Math.min(f.W - 3.8, f.W * (0.2 + D0 * 0.5) - 1.5));
          P.fireEscape(f, m, u, g + (shop || open ? 0.3 : fh + 0.1), g + k * fh, fh);
        }
        if (frontK === 'iron') {
          const long = D0 < 0.4,
            c = cols.length ? cols : [{ u: f.W / 2, w: 1.4 }];
          for (let q = shop || open ? 0 : 1; q < k; q++) {
            if (D1 < 0.4 && q !== (shop || open ? 0 : 1) && q !== k - 1) continue;
            if (long) balcony(f, m, 0.5, f.W - 0.5, g + q * fh + 0.1, 0.85, 'rail', m.dkmetal);
            else
              c.forEach((e, i) => {
                if (D1 < 0.7 || i % 2 === 0)
                  balcony(
                    f,
                    m,
                    e.u - e.w / 2 - 0.3,
                    e.u + e.w / 2 + 0.3,
                    g + q * fh + sill * 0.5,
                    0.75,
                    'rail',
                    m.dkmetal,
                  );
              });
          }
        }
        if (frontK === 'balcony') {
          const c = cols.filter((_, i) => D0 < 0.5 || i % 2 === (D1 < 0.5 ? 0 : 1));
          for (let q = shop || open ? 0 : 1; q < k; q++)
            for (const e of c.length ? c : cols)
              balcony(
                f,
                m,
                e.u - e.w / 2 - 0.15,
                e.u + e.w / 2 + 0.15,
                g + q * fh + 0.1,
                1.35,
                D1 < 0.65 ? 'panel' : 'rail',
                D1 < 0.65 ? acc : m.dkmetal,
              );
        }
        if (frontK === 'porch') {
          const w0 = f.W > 9 ? f.W * 0.55 : f.W - 0.5,
            u = D0 < 0.5 ? 0.25 : f.W - 0.25 - w0;
          porches(f, m, u, u + w0, g, fh, k, 2.1, m.trim, topK === 'gableY' || D1 < 0.4 ? 'gable' : 'flat');
        }
        if (frontK === 'loggia' && f.W <= 11)
          for (let q = 1; q < k; q++) balcony(f, m, 0.6, f.W * 0.55, g + q * fh + 0.1, 1.3, 'panel', acc);
        if (frontK === 'tower') {
          const u = flip ? f.W - 2.2 : 2.2,
            q = f.at(u, 0, 0),
            T = [
              [q[0] - 2.1, q[1] - 0.7],
              [q[0] + 2.1, q[1] - 0.7],
              [q[0] + 2.1, q[1] + 3.6],
              [q[0] - 2.1, q[1] + 3.6],
            ],
            zt = z1 + fh * 0.95;
          T.forEach((e, i) => {
            const t = face(s, e, T[(i + 1) % 4]);
            wall(
              t,
              m,
              r,
              st,
              0,
              zt,
              [{ u: t.W / 2, w: 1.3 }],
              [
                ...(shop || open ? [{ z: 0.15, h: 2.6, sill: 0.1, arch: 1 }] : []),
                ...rows,
                { z: g + k * fh + 1, h: 1.6, sill: 1, arch: 1 },
              ].filter(y => (i < 2 && (i === 0 || y.z > g)) || y.z > z1),
              { ...o, lintel: 0 },
            );
          });
          s.box(T[0][0] + 0.4, T[0][1] + 0.4, 0, T[2][0] - 0.4, T[2][1] - 0.4, zt - 0.1, m.dark);
          s.mass(T[0][0], T[0][1], 0, T[2][0], T[2][1], zt);
          hip(s, T[0][0], T[0][1], T[2][0], T[2][1], zt + 0.2, 1.5, 99, m.shingle, 0.5, m.trim);
        }
        if (!shop) {
          const e = {
            stoop: r.pick(['plain', 'arch', 'portico']),
            portico: 'portico',
            arch: 'arch',
            arcade: null,
            plinth: 'plain',
            marquee: 'marquee',
            slabdoor: 'plain',
            carport: null,
          }[base];
          if (e)
            entrance(
              s,
              plan === 'court' && parts.length > 2
                ? face(s, [parts[2][0], parts[2][1]], [parts[2][2], parts[2][1]])
                : f,
              m,
              r,
              e,
              plan === 'court' && parts.length > 2
                ? cx - a
                : frontK === 'porch'
                  ? D0 < 0.5
                    ? f.W * 0.75
                    : f.W * 0.25
                  : U,
              g > 1 ? g : g,
              m.trim,
            );
        }
      }
    }
    const tR = Math.min(2.2, (x1 - x0) * 0.2);
    if (frontK === 'turret' && solo)
      turret(
        s,
        m,
        r,
        st,
        st.chart?.corner && (st.chart.turret = 1)
          ? Math.max(x0 + 1, Math.min(x1 - 1, st.chart.S[st.chart.nose[0]] / 2 + st.chart.S[st.chart.nose[1]] / 2))
          : x1 - (openR || x1 < W - 2 ? 1 : tR + 0.3),
        yy + 0.9 + (c ? 1 : 0),
        tR,
        shop ? g : 0,
        z1 + 1.2,
        rows,
        { ...o, wall: m.wall, spand: null, cap: m.trim, dome: cor },
        Y.slate ? (r.chance(0.7) ? 'cone' : 'dome') : 'dome',
      );
    crown(p, F, z1, { isF, solo, party, buried, c, k, rows });
  });
  // Yard, side gap and back lot. With years set, trees start as saplings and end up as tall as the kind and the space
  // allow.
  const tree = (x, y, k, max, lean) =>
    st.old === undefined
      ? P.tree(s, r, x, y, k, st)
      : grown(s, r, x, y, 2.6 + (max * V.range(0.8, 1.05) - 2.6) * pow(O, 0.8), V.pick(st.plants[1]), {
          bare: st.bare,
          lean,
        });
  const back = D - Yd;
  if (yard > 1 && !open) {
    ground(s, 0, 0, W, y0, 'grass', 0x4c6638, 0.03, { dry: st.vac ? 0.8 : 0 });
    ground(s, cx - 0.8, 0, cx + 0.8, y0, 'walk', 0xb0a698, 0.04);
    const e = r();
    if (e < 0.4) {
      const grownUp = O > 0.3;
      for (let x = 0.6; x < W - 0.3; x += 0.9)
        if (Math.abs(x - cx) > 1.4) grownUp ? r.fork() : P.shrub(s, r, x, 0.6, 0.8);
      if (grownUp) {
        const H = 0.7 + 0.7 * O;
        hedge(s, V, 0.2, 0.15, cx - 1.1, 1.1, H);
        hedge(s, V, cx + 1.1, 0.15, W - 0.2, 1.1, H);
      }
    } else if (e < 0.75) {
      P.fence(s, 0.2, 0.2, cx - 1.1, 0.2, Y.wall === 'clap' ? m.trim : m.dkmetal);
      P.fence(s, cx + 1.1, 0.2, W - 0.2, 0.2, Y.wall === 'clap' ? m.trim : m.dkmetal);
    }
    if (yard > 2.6 && r.chance(0.6)) tree(r.chance(0.5) ? 2 : W - 2, 1.6, 0.6, Math.min(11, h * 0.9), [0, -0.7]);
  }
  if (plan === 'court' && parts.length > 2) {
    const x0 = parts[0][2],
      x1 = parts[1][0];
    ground(s, x0, 0, x1, y0 + cd, 'grass', 0x4c6638, 0.035, { dry: st.vac ? 0.8 : 0 });
    ground(s, cx - 0.7, 0, cx + 0.7, y0 + cd, 'walk', 0xb8ac98, 0.045);
    for (let y = 1; y < y0 + cd - 1; y += 1.3) for (const e of [cx - 1.3, cx + 1.3]) P.shrub(s, r, e, y, 0.6);
    if (r.chance(0.7)) tree(r.chance(0.5) ? x0 + 1.1 : x1 - 1.1, y0 + cd * 0.5, 0.5, Math.min(10, h * 0.8));
    if (r.chance(0.4)) {
      for (const e of [x0 + 0.3, x1 - 0.3]) s.box(e - 0.35, 0.1, 0, e + 0.35, 0.8, 2.6, m.stone);
      face(s, [x0, 0.4], [x1, 0.4]).box(0, 2.6, x1 - x0, 3, -0.2, 0.2, m.stone);
    }
  }
  if (gap) {
    ground(s, X, 0, W, D, 'road', 0x7c766e, 0.035);
    if (st.roll.chance(st.cars ?? 0.6)) P.car(s, st.roll, (X + W) / 2, y0 + 3, 1);
  }
  if (back > 3) {
    ground(s, 0, Yd, W, D, r.chance(0.5) ? 'grass' : 'conc', r.chance(0.5) ? 0x4c6638 : 0x8c867c, 0.03);
    P.fence(s, 0.15, D - 0.3, W - 0.15, D - 0.3, m.wood, 1.5);
    if (r.chance(0.6)) tree(r.range(2, W - 2), Yd + back * 0.55, r.range(0.55, 0.85), 14.5, [0, 0.4]);
    if (r.chance(0.4) && back > 5) {
      s.box(W - 4.2, D - 5, 0, W - 0.6, D - 0.8, 2.5, side, 0, m.roof);
      curb(s, W - 4.2, D - 5, W - 0.6, D - 0.8, 2.5, 0.25, m.trim);
    }
  }
  if (st.wild)
    for (let i = 0; i < 8; i++)
      P.shrub(
        s,
        st.roll,
        st.roll() * W,
        st.roll.chance(0.5) && yard > 1 ? st.roll() * yard : D - st.roll() * Math.max(0.6, back),
        1,
      );
  return H + 4;

  function crown([x0, yy, x1, y1], F, z, { isF, solo, party, buried, c, k, rows }) {
    const f = F[0],
      w = x1 - x0,
      d = y1 - yy,
      C = f.W / 2,
      seen = F.filter(
        q =>
          !party(q) &&
          q.side !== 2 &&
          !buried(q) &&
          !(
            (plan === 'well' || plan === 'bell') &&
            !isF &&
            (q.side === 0 || (q.side === 1 ? x1 < X - 0.1 : x0 > a + 0.1))
          ),
      ),
      size = r.pick([0.6, 0.85, 1.15]);
    const flat = (hp, capM = m.stone, wm) => {
        // roof deck, low wall on every edge, then roof life
        const v = [
          [x0, yy],
          ...(c
            ? [
                [x1 - c, yy],
                [x1, yy + c],
              ]
            : [[x1, yy]]),
          [x1, y1],
          [x0, y1],
        ];
        for (let i = 1; i < v.length - 1; i++)
          s.tri([...v[0], z + 0.02], [...v[i], z + 0.02], [...v[i + 1], z + 0.02], m.roof);
        s.box(x0 + 0.1, yy + c + 0.1, z - 0.4, x1 - 0.1, y1 - 0.1, z, m.roof);
        for (const q of F) {
          q.box(0, z - 0.02, q.W, z + hp, -0.35, 0, wm ?? (dressed(q) ? m.wall : side));
          q.box(-0.08, z + hp, q.W + 0.08, z + hp + 0.15, -0.43, 0.08, capM);
        }
        const main = d * w > 60;
        if (main)
          roofLife(
            s,
            r,
            m,
            x0 + 0.4,
            yy + 0.5 + c,
            x1 - 0.4,
            y1 - 0.4,
            z,
            solo || parts.length === 1 || pi0(yy) ? use : 'plain',
            {
              wall: side,
              old: O,
              gone: (st.boarded || 0) > 0.3,
              hist: st.hist,
              ac: Y.accent || Y.dark ? 0.8 : r.pick([0.1, 0.4]),
            },
          );
        else clutter(s, r, m, x0 + 0.4, yy + 0.5, x1 - 0.4, y1 - 0.4, z, { bulkhead: 0, density: 0.7, ac: 0.3 });
        if (!Y.accent && r.chance(0.7))
          for (let i = 0; i < 2; i++)
            chimney(s, i ? x1 - 0.9 : x0 + 0.9, yy + d * r.range(0.3, 0.8), z, z + hp + r.range(0.9, 1.7), m, 0.9);
      },
      dressed = q => !party(q) && q.side !== 2,
      pi0 = y => plan === 'court' && y > y0;
    const corn = (sz, den) => {
      mold(seen, z - 0.35, sz * 0.35, sz * 0.35, cor);
      mold(seen, z - 0.35 + sz * 0.35, sz * 0.3, sz * 0.7, cor);
      mold(seen, z - 0.35 + sz * 0.65, sz * 0.35, sz, cor);
      if (den)
        for (const q of seen)
          for (let u = 0.2; u < q.W - 0.1; u += den) q.box(u, z - 0.35 - sz * 0.7, u + 0.24, z - 0.3, 0, sz * 0.6, cor);
    };
    if (topK === 'cornice' || topK === 'pediment' || topK === 'tablet' || topK === 'balustrade') {
      corn(size, r.pick([0, 0.8, 1.5]));
      if (topK === 'balustrade') {
        flat(0.15);
        for (const q of seen) {
          for (let u = 0.2; u < q.W; u += 0.55) q.box(u - 0.11, z + 0.3, u + 0.11, z + 1.1, -0.3, -0.08, m.trim);
          q.box(0, z + 1.1, q.W, z + 1.3, -0.38, 0, m.trim);
          for (let i = 0, n = repeat(q.W, 4.5); i <= n; i++)
            q.box(((q.W - 0.5) * i) / n, z + 0.15, ((q.W - 0.5) * i) / n + 0.5, z + 1.5, -0.42, 0.04, m.trim);
        }
      } else flat(r.pick([0.45, 0.7, 0.95]));
      if (isF && solo && topK === 'pediment') {
        const pw = Math.min(f.W * 0.5, r.range(3.5, 6));
        crest(
          f,
          [
            [C - pw / 2, 0],
            [C, pw * 0.32],
            [C + pw / 2, 0],
          ],
          z + size * 0.6,
          -0.4,
          size * 0.7,
          cor,
          cor,
        );
        f.box(C - 0.5, z + size * 0.6 + 0.2, C + 0.5, z + size * 0.6 + 0.7, size * 0.7, size * 0.7 + 0.06, m.stone);
      }
      if (isF && solo && topK === 'tablet') {
        const pw = Math.min(f.W * 0.5, r.range(3, 5));
        f.box(C - pw / 2, z + 0.3, C + pw / 2, z + 2.1, -0.4, 0.08, m.wall);
        f.box(C - pw / 2 - 0.15, z + 2.1, C + pw / 2 + 0.15, z + 2.3, -0.46, 0.2, cor);
        f.box(C - pw / 2 + 0.4, z + 0.85, C + pw / 2 - 0.4, z + 1.7, 0.06, 0.14, m.trim);
      }
    } else if (topK === 'step' || topK === 'curve' || topK === 'piers' || topK === 'plainwall') {
      flat(r.pick([0.7, 0.95]), Y.wall === 'plain' ? m.shingle : m.stone);
      const hp = 0.85;
      if (isF && topK === 'step') {
        const pw = f.W * r.pick([0.45, 0.7, 0.96]);
        crest(f, steps(C, pw, r.range(1.4, 2.4), 3), z + hp, -0.35, 0.02, m.wall, m.trim);
        f.box(C - 0.5, z + hp - 0.3, C + 0.5, z + hp + 0.9, 0.02, 0.1, Y.dark ? dark : m.trim);
      }
      if (isF && topK === 'curve') {
        const pw = f.W * (f.W > 9 ? 0.55 : 0.95);
        crest(f, curve(C, pw, 2.5), z + 0.5, -0.35, 0.03, m.wall, m.trim);
        f.box(C - 0.45, z + 1.2, C + 0.45, z + 2.1, 0.03, 0.1, m.dark);
      }
      if (topK !== 'plainwall') mold(seen, z - 0.3, 0.22, 0.14, Y.wall === 'plain' ? m.shingle : m.trim);
    } else if (topK === 'skirt') {
      // tiled skirt along the street sides, flat behind
      flat(0.75, m.stone);
      for (const q of seen) {
        const n = q.W;
        q.quad(
          [-1 * q.e0, z - 0.5, 1],
          [n + 1 * q.e1, z - 0.5, 1],
          [n, z + 0.95, -0.1],
          [0, z + 0.95, -0.1],
          m.shingle,
        );
        q.quad(
          [-1 * q.e0, z - 0.65, 1],
          [n + 1 * q.e1, z - 0.65, 1],
          [n + 1 * q.e1, z - 0.5, 1],
          [-1 * q.e0, z - 0.5, 1],
          m.wood,
        );
        for (const [u, e] of [
          [0, q.e0],
          [n, q.e1],
        ])
          if (!e) q.tri([u, z - 0.5, 0], [u, z - 0.5, 1], [u, z + 0.95, 0], m.wall);
        for (let u = 0.3; u < n; u += 1.1) q.box(u, z - 0.85, u + 0.18, z - 0.6, 0, 0.85, m.wood);
      }
    } else if (topK === 'eave' || topK === 'slab') {
      const e = topK === 'eave' ? 1 : r.pick([0.25, 0.7]),
        th = 0.32,
        A = [
          x0 - (partyL && x0 === a ? 0 : e),
          yy - (isF || plan === 'court' ? e : 0),
          x1 + (partyR && x1 === X ? 0 : e),
          y1,
        ];
      s.box(A[0], A[1], z - 0.1, A[2], A[3], z + th, topK === 'eave' ? cor : m.trim);
      if (topK === 'eave')
        for (const q of seen) for (let u = 0.2; u < q.W; u += 1.3) q.box(u, z - 0.55, u + 0.2, z - 0.1, 0, 0.8, cor);
      s.box(A[0] + 0.3, A[1] + 0.3, z + th, A[2] - 0.3, A[3] - 0.3, z + th + 0.04, m.roof);
      curb(s, A[0], A[1], A[2], A[3], z + th, topK === 'eave' ? 0.22 : 0.35, topK === 'eave' ? cor : m.trim, 0.3, 0);
      if (w * d > 55)
        roofLife(s, r, m, x0 + 0.5, yy + 0.5, x1 - 0.5, y1 - 0.5, z + th, isF || pi0(yy) ? use : 'plain', {
          wall: side,
          old: O,
          gone: (st.boarded || 0) > 0.3,
          hist: st.hist,
          ac: Y.accent ? 1 : 0.1,
        });
      if (Y.wall === 'clap') chimney(s, x0 + w * 0.3, yy + d * 0.55, z, z + 2.2, m, 0.8);
    } else if (topK === 'mansard') {
      corn(0.8, 1.2);
      const mh = r.pick([2.8, 3.4]);
      hip(s, x0, yy + c, x1, y1, z + 0.4, mh, 1.4, m.shingle, 0.05, m.roof, { trim: m.trim, curb: 0.55 });
      if (c) hip(s, x0, yy, x1 - c, yy + c + 3, z + 0.4, mh, 1.4, m.shingle, 0.05, m.roof, { trim: m.trim });
      for (const q of seen) {
        if (q.side === 5) continue;
        const n = Math.max(1, Math.round(q.W / 3.6)),
          rd = r.chance(0.5);
        for (let i = 0; i < n; i++) {
          const u = (q.W * (i + 0.5)) / n;
          q.box(u - 0.75, z + 0.6, u + 0.75, z + 2.5, -1.5, 0.08, m.trim);
          q.quad(
            [u - 0.48, z + 0.85, 0.1],
            [u + 0.48, z + 0.85, 0.1],
            [u + 0.48, z + 2.25, 0.1],
            [u - 0.48, z + 2.25, 0.1],
            m.glass,
            r(),
          );
          if (rd)
            crest(
              q,
              [
                [u - 0.95, 0],
                [u, 0.7],
                [u + 0.95, 0],
              ],
              z + 2.5,
              -1.4,
              0.12,
              m.trim,
              m.shingle,
            );
          else q.box(u - 0.9, z + 2.5, u + 0.9, z + 2.72, -1.6, 0.16, m.shingle);
        }
      }
      if (w > 7) {
        roofLife(s, r, m, x0 + 1.8, yy + c + 1.8, x1 - 1.8, y1 - 1.8, z + mh + 0.42, use, {
          wall: side,
          old: O,
          gone: (st.boarded || 0) > 0.3,
          hist: st.hist,
          ac: 0.1,
        });
        for (let i = 0; i < 2; i++)
          chimney(s, i ? x1 - 1.3 : x0 + 1.3, yy + d * r.range(0.35, 0.8), z + 1.5, z + mh + 2, m, 1);
      }
    } else if (topK === 'hip') {
      mold(seen, z - 0.3, 0.3, 0.3, m.trim);
      const i = Math.min(w, d) / 2;
      hip(
        s,
        x0,
        yy,
        x1,
        y1,
        z + 0.2,
        Math.min(3.6, i * (Y.wall === 'plain' ? 0.42 : 0.55)),
        99,
        m.shingle,
        0.5,
        m.trim,
      );
      if (solo && w * d > 90) {
        for (let j = 0; j < 2; j++)
          chimney(s, x0 + w * (j ? 0.8 : 0.2), yy + d * r.range(0.45, 0.6), z, z + i * 0.6 + 1.6, m, 1);
      }
      if (Y.quoin && isF && w > 6) {
        const n = Math.round(w / 5);
        for (let j = 0; j < n; j++) {
          const u = (w * (j + 0.5)) / n;
          f.box(u - 0.7, z + 0.3, u + 0.7, z + 1.9, -2.6, -0.35, m.trim);
          f.quad(
            [u - 0.45, z + 0.75, -0.33],
            [u + 0.45, z + 0.75, -0.33],
            [u + 0.45, z + 1.7, -0.33],
            [u - 0.45, z + 1.7, -0.33],
            m.glass,
            r(),
          );
          crest(
            f,
            [
              [u - 0.9, 0],
              [u, 0.65],
              [u + 0.9, 0],
            ],
            z + 1.9,
            -2.6,
            -0.3,
            m.trim,
            m.shingle,
          );
        }
      }
    } else if (topK === 'gableY') {
      gable(s, x0, yy, x1, y1, z, w * r.pick([0.32, 0.42]), 'y', m.shingle, m.wall, 0.5);
      chimney(s, x0 + w * 0.35, yy + d * 0.55, z, z + w * 0.35 + 1.6, m, 0.8);
      if (w > 5) {
        f.quad(
          [C - 0.6, z + 0.6, 0.06],
          [C + 0.6, z + 0.6, 0.06],
          [C + 0.6, z + 1.9, 0.06],
          [C - 0.6, z + 1.9, 0.06],
          m.glass,
          r(),
        );
        f.box(C - 0.75, z + 1.9, C + 0.75, z + 2.05, 0, 0.12, m.trim);
      }
    } else if (topK === 'gables') {
      // steep roof with one or two gables on the front
      const along = w >= d ? 'x' : 'y',
        half = Math.min(w, d) / 2,
        rise = Math.min(5.2, half * 0.85);
      gable(s, x0, yy, x1, y1, z, rise, along, m.shingle, timber ? stucco : m.wall, 0.35);
      if ((isF && along === 'x') || (isF && w > 9)) {
        const n = w > 13 && r.chance(0.6) ? 2 : 1,
          gw = Math.min(n > 1 ? w * 0.34 : w * 0.5, 6.5),
          us = n > 1 ? [w * 0.22, w * 0.78] : [w * r.pick([0.3, 0.5, 0.7])];
        for (const u of us) {
          const gr = gw * 0.6;
          gable(
            s,
            x0 + u - gw / 2,
            yy - 0.15,
            x0 + u + gw / 2,
            yy + Math.min(d * 0.5, 6),
            z,
            gr,
            'y',
            m.shingle,
            timber ? stucco : m.wall,
            0.3,
          );
          gableFace(f, u, gw, z, gr, 0.15);
        }
      } else if (isF) gableFace(f, C, w, z, rise, 0);
      for (let i = 0; i < 2; i++) chimney(s, x0 + w * (i ? 0.85 : 0.15), yy + d * 0.5, z, z + rise + 1.7, m, 1.2);
    }
  }
  function gableFace(f, u, gw, z, gr, d) {
    f.quad(
      [u - 0.55, z + 0.4, d + 0.08],
      [u + 0.55, z + 0.4, d + 0.08],
      [u + 0.55, z + 1.7, d + 0.08],
      [u - 0.55, z + 1.7, d + 0.08],
      m.glass,
      r(),
    );
    f.box(u - 0.7, z + 1.7, u + 0.7, z + 1.9, d, d + 0.14, brown ?? m.trim);
    if (!timber) return;
    f.box(u - gw / 2, z - 0.12, u + gw / 2, z + 0.12, d, d + 0.1, brown);
    for (let q = -gw / 2 + 0.5; q < gw / 2; q += 0.95) {
      const t = gr * (1 - Math.abs(q) / (gw / 2)) - 0.1;
      if (t > 0.3 && Math.abs(q) > 0.6) f.box(u + q - 0.08, z, u + q + 0.08, z + t, d, d + 0.07, brown);
    }
  }
}
export const gaps = (W, cols, skip) => {
  const b = [...cols.map(c => [c.u - c.w / 2, c.u + c.w / 2]), ...skip].sort((a, b) => a[0] - b[0]),
    o = [];
  let x = 0;
  for (const [p, q] of b) {
    if (p > x + 0.05) o.push([x, p]);
    x = Math.max(x, q);
  }
  if (W > x + 0.05) o.push([x, W]);
  return o;
};
