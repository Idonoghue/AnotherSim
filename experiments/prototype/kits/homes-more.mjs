// What the larger homes and town buildings share beyond homes-parts.mjs: paved yards, copings, quoins, louvres, pointed
// windows, and the rule that nothing leaves the plot.
import * as P from './homes-parts.mjs';
import { yard as laid } from './land-ground.mjs';
import { clothe } from './weather.mjs';
import { pane, knows, WHERE } from './panes.mjs';
const { flat, ledge, clamp } = P;

// Wraps a kit. After the damage pass, rubble that rolled over the boundary stops at the boundary. st.raw leaves it
// alone, so the check can still see a kit that builds too wide.
export const within = make => (s, r, W, D, st) => {
  const T = s.t,
    n0 = s.n,
    m0 = s.masses.length,
    h = make(s, r, W, D, st);
  clothe(s, n0, st, m0);
  if (st.chart || st.raw) return h;
  const f = T.r;
  st.chart = 1;
  st.bend = (q, n) => {
    for (let i = n; i < q.n; i++) {
      const t = q.mats[q.mat[i]];
      // the lettering on a board, or a mark on a wall (panes.mjs) lies a centimetre before what bears it: pressed back
      // into a wall on the edge of the plot the two would flicker
      if (t.type === 'leaf' || t.type === 'sign' || t.plant || t.skin > 7) continue;
      for (let k = i * 9; k < i * 9 + 9; k += 3) {
        const dx = q.pos[k] - T.x,
          dy = q.pos[k + 1] - T.y;
        let x = f === 0 ? dx : f === 1 ? dy : f === 2 ? -dx : -dy,
          y = f === 0 ? dy : f === 1 ? -dx : f === 2 ? -dy : dx;
        if (x >= 0 && x <= W && y >= 0 && y <= D) continue;
        x = clamp(x, 0, W);
        y = clamp(y, 0, D);
        q.pos[k] = (f === 0 ? x : f === 1 ? -y : f === 2 ? -x : y) + T.x;
        q.pos[k + 1] = (f === 0 ? y : f === 1 ? x : f === 2 ? -y : -x) + T.y;
      }
    }
  };
  return h;
};
export const paved = (s, name, x = {}) => s.material(laid(name, x));
// Raised stones along the slope of a gable or a party wall. x: middle of the wall.
export function cope(s, x, y0, y1, z, rise, mat, wall = mat, o = {}) {
  const w = o.w ?? 0.16,
    up = o.up ?? 0.34,
    mid = (y0 + y1) / 2 + (o.off || 0),
    e = o.eave ?? 0.12,
    foot = o.foot ?? 0;
  for (const [a, k] of [
    [y0, -1],
    [y1, 1],
  ]) {
    const b = a + k * e,
      za = z - foot,
      t = [
        [x - w, b, za + up],
        [x + w, b, za + up],
        [x + w, mid, z + rise + up],
        [x - w, mid, z + rise + up],
      ];
    s.quad(...(k < 0 ? t : [t[1], t[0], t[3], t[2]]), mat);
    for (const q of [-w, w])
      s.quad(
        [x + q, b, za - 0.1],
        [x + q, mid, z + rise - 0.1],
        [x + q, mid, z + rise + up],
        [x + q, b, za + up],
        wall,
      );
    s.quad([x - w, b, za - 0.25], [x + w, b, za - 0.25], [x + w, b, za + up], [x - w, b, za + up], mat);
  }
}
// Long and short stones at both ends of a wall.
export function quoins(f, z0, z1, mat, o = {}) {
  const n = Math.max(3, Math.round((z1 - z0) / 0.62)),
    h = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const w = i % 2 ? 0.28 : 0.5;
    if (o.left !== 0) flat(f, 0, w, z0 + i * h + 0.02, z0 + (i + 1) * h - 0.02, 0.035, mat);
    if (o.right !== 0) flat(f, f.W - w, f.W, z0 + i * h + 0.02, z0 + (i + 1) * h - 0.02, 0.035, mat);
  }
}
// A pointed or round-headed window on the face of a wall, for walls that have no hole there (gables, towers, naves).
// kind: 'point', 'round' or 'square'. bars: how many lights side by side.
export function lancet(f, m, u, v, w, h, o = {}) {
  const kind = o.kind ?? 'point',
    rise =
      kind === 'square'
        ? 0
        : Math.min(
            w * (kind === 'point' ? 0.85 : 0.5),
            h * 0.72,
          ) /* a low window under an aisle roof: a flatter head, not one that folds down below the sill */,
    k = o.edge ?? 0.16,
    N = kind === 'round' ? 3 : 2,
    half = (W, R) =>
      Array.from({ length: N + 1 }, (_, i) => {
        const t = i / N;
        return kind === 'round'
          ? [Math.cos((t * Math.PI) / 2) * W, Math.sin((t * Math.PI) / 2) * R]
          : [W * (1 - t ** 1.6), R * t];
      }),
    glass = o.glass ?? m.glass,
    id = o.seed ?? 0.4,
    zs = v + h - rise;
  const fill = (W, z0, zq, R, d, mt, sd) => {
    f.quad([u - W, z0, d], [u + W, z0, d], [u + W, zq, d], [u - W, zq, d], mt, sd);
    if (!R) return;
    const p = half(W, R);
    for (let i = 0; i < N; i++) {
      const [a, b] = p[i],
        [c, e] = p[i + 1];
      f.quad([u - a, zq + b, d], [u + a, zq + b, d], [u + c, zq + e, d], [u - c, zq + e, d], mt, sd);
    }
  };
  fill(w / 2 + k, v - k * 0.8, zs, rise ? rise + k * 1.3 : 0, 0.03, o.frame ?? m.stone);
  if (!rise) flat(f, u - w / 2 - k, u + w / 2 + k, zs, zs + k, 0.03, o.frame ?? m.stone);
  fill(
    w / 2,
    v,
    zs,
    rise,
    0.05,
    knows(f.s, glass)
      ? pane(f.s, f, glass, u - w / 2, u + w / 2, v, v + h, 0.05, id, {
          ...(o.glass ? { glaze: 'none', kind: 'church' } : { glaze: 'mill', kind: 'works', trade: WHERE.school }),
          deep: 0.1,
          sash: o.glass ? (o.frame ?? m.stone) : (m.sash ?? m.trim),
        })
      : glass,
    id,
  );
  const n = o.bars ?? 1;
  for (let i = 1; i < n; i++) {
    const x = u - w / 2 + (w * i) / n;
    flat(f, x - 0.06, x + 0.06, v, zs + rise * (n === 2 ? 0.8 : 0.55), 0.065, o.bar ?? o.frame ?? m.stone);
  }
  if (o.cross)
    for (let i = 1; i <= o.cross; i++) {
      const z = v + ((zs - v) * i) / (o.cross + (rise ? 0.4 : 1));
      flat(f, u - w / 2, u + w / 2, z - 0.045, z + 0.045, 0.065, o.bar ?? o.frame ?? m.stone);
    }
  if (o.boards) {
    const c = Math.max(2, Math.round(h / 0.6));
    for (let i = 0; i < c; i++)
      flat(
        f,
        u - w / 2 - 0.1,
        u + w / 2 + 0.1,
        v + ((h - rise * 0.4) * i) / c,
        v + ((h - rise * 0.4) * (i + 0.8)) / c,
        0.08,
        m.board,
        i * 0.13,
      );
  }
}
// Slats in a belfry opening or a roof vent.
export function louvres(f, m, u, v, w, h, mat) {
  flat(f, u - w / 2 - 0.1, u + w / 2 + 0.1, v - 0.1, v + h + 0.1, 0.03, m.trim);
  flat(f, u - w / 2, u + w / 2, v, v + h, 0.045, m.dark);
  const n = Math.max(3, Math.round(h / 0.32));
  for (let i = 0; i < n; i++)
    f.quad(
      [u - w / 2, v + (h * i) / n, 0.1],
      [u + w / 2, v + (h * i) / n, 0.1],
      [u + w / 2, v + (h * (i + 0.7)) / n, 0.05],
      [u - w / 2, v + (h * (i + 0.7)) / n, 0.05],
      mat ?? m.wood,
      0.3,
    );
}
// Four-sided spire on a square (o.broach keeps it square; 8 gives eight sides).
export function spire(s, x, y, z, half, h, mat, o = {}) {
  const e = o.eave ?? 0.2,
    R = half + e,
    tip = [x, y, z + h],
    n = o.sides ?? 8;
  if (n === 4) {
    const P4 = [
      [x - R, y - R, z],
      [x + R, y - R, z],
      [x + R, y + R, z],
      [x - R, y + R, z],
    ];
    for (let i = 0; i < 4; i++) s.tri(P4[i], P4[(i + 1) % 4], tip, mat);
  } else {
    const t = R * 0.414,
      zb = z + h * (o.skirt ?? 0.14),
      k = 1 - (o.skirt ?? 0.14) * 0.9,
      O = [
        [-t, -R],
        [t, -R],
        [R, -t],
        [R, t],
        [t, R],
        [-t, R],
        [-R, t],
        [-R, -t],
      ].map(([a, b]) => [x + a * k * 0.9, y + b * k * 0.9, zb]),
      C = [
        [-R, -R],
        [R, -R],
        [R, R],
        [-R, R],
      ].map(([a, b]) => [x + a, y + b, z]);
    for (let i = 0; i < 8; i++) s.tri(O[i], O[(i + 1) % 8], tip, mat);
    for (let i = 0; i < 4; i++) {
      const a = O[i * 2],
        b = O[i * 2 + 1],
        c = O[(i * 2 + 2) % 8];
      s.quad(C[i], C[(i + 1) % 4], b, a, mat);
      s.tri(C[(i + 1) % 4], c, b, mat);
    }
  }
  if (o.under) s.box(x - R, y - R, z - 0.22, x + R, y + R, z, o.under);
  if (o.top) {
    s.box(x - 0.04, y - 0.04, z + h - 0.3, x + 0.04, y + 0.04, z + h + 1.1, o.top);
    if (o.top2 !== 0)
      s.quad(
        [x - 0.32, y, z + h + 0.55],
        [x + 0.32, y, z + h + 0.55],
        [x + 0.32, y, z + h + 0.7],
        [x - 0.32, y, z + h + 0.7],
        o.top,
      );
  }
}
// A stretch of wall along the front with an opening, and gate piers: villas, schools, churches.
export function piers(s, m, xs, y, h, w, mat, cap) {
  for (const x of xs) {
    s.box(x - w / 2, y, 0, x + w / 2, y + w, h, mat);
    s.box(x - w / 2 - 0.07, y - 0.0, h, x + w / 2 + 0.07, y + w + 0.07, h + 0.14, cap ?? m.stone);
  }
}
export { ledge, flat };
export function disc(f, u, v, R, d, mat, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832;
    f.tri(
      [u, v, d],
      [u + Math.cos(a) * R, v + Math.sin(a) * R, d],
      [u + Math.cos(b) * R, v + Math.sin(b) * R, d],
      mat,
      0.3,
    );
  }
}
// Clock: a pale face, a dark rim, two hands.
export function clock(f, m, u, v, R) {
  disc(f, u, v, R * 1.14, 0.05, m.trim, 12);
  disc(f, u, v, R, 0.07, (m.face ||= m.M('plain', 0xe8e2d0, { old: 0 })), 12);
  f.quad(
    [u - 0.05, v, 0.09],
    [u + 0.05, v, 0.09],
    [u + 0.04, v + R * 0.85, 0.09],
    [u - 0.04, v + R * 0.85, 0.09],
    m.dark,
  );
  f.quad(
    [u, v - 0.05, 0.09],
    [u + R * 0.6, v + R * 0.2, 0.09],
    [u + R * 0.6, v + R * 0.2 + 0.08, 0.09],
    [u, v + 0.05, 0.09],
    m.dark,
  );
}
// Stone prop against a wall, with a sloping top.
export function buttress(f, u, z, d, mat, w = 0.5) {
  const a = u - w / 2,
    b = u + w / 2,
    k = z - d * 1.1;
  f.quad([a, 0, d], [b, 0, d], [b, k, d], [a, k, d], mat);
  f.quad([a, k, d], [b, k, d], [b, z, 0], [a, z, 0], mat);
  f.quad([a, 0, 0], [a, 0, d], [a, k, d], [a, z, 0], mat);
  f.quad([b, 0, d], [b, 0, 0], [b, z, 0], [b, k, d], mat);
}
// Toothed parapet round a tower.
export function battlements(s, x0, y0, x1, y1, z, mat, floor, h = 0.7) {
  const t = 0.32;
  s.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], floor);
  for (const [a, b, c, d] of [
    [x0, y0, x1, y0 + t],
    [x0, y1 - t, x1, y1],
    [x0, y0 + t, x0 + t, y1 - t],
    [x1 - t, y0 + t, x1, y1 - t],
  ]) {
    s.box(a, b, z - 0.1, c, d, z + h, mat);
    const L = Math.max(c - a, d - b),
      n = Math.max(2, Math.round(L / 1.15)),
      along = c - a > d - b;
    for (let i = 0; i < n; i++) {
      const p = (L * (i + 0.22)) / n,
        q = (L * (i + 0.78)) / n;
      along ? s.box(a + p, b, z + h, a + q, d, z + h + 0.55, mat) : s.box(a, b + p, z + h, c, b + q, z + h + 0.55, mat);
    }
  }
}
