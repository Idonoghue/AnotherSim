// Coal pit. Headgear over the shaft with its ropes running to the winding house, screens on legs over the sidings,
// boilers and chimney, a second shaft for air, timber yard, land sale by the gate, and the tip at the back.
import { fbm } from '../../buildings/shade.mjs';
import { lathe } from './works-town.mjs';
import {
  start,
  P,
  block,
  pitch,
  arched,
  steps,
  stack,
  pots,
  heap,
  stain,
  ruts,
  pond,
  hands,
  hand,
  beast,
  poly,
  strut,
  wheel,
  moving,
  yard,
  worn,
  road,
  wall,
  gate,
  pales,
  cart,
  props,
  rails,
  wagon,
  tub,
  crates,
  pump,
  lampBracket,
  neglect,
  louvre,
  mold,
  SLATE,
  TILE,
  BRICK,
  STONE,
  TRIM,
} from './works-parts.mjs';
import { cos, hypot, pow, sin } from '../core/sums.mjs';
export const PIT = {
  timber: { w: 1, built: [1834, 1884], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM },
  tower: { w: 0.7, built: [1852, 1880], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
  iron: { w: 1.2, built: [1876, 1914], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
};
// Winding frame. dir: which way along x the winding house stands. The two wheels show their full discs to the street.
function headgear(c, x, y, H, dir, L, o) {
  const { s, m } = c,
    F = o.mat,
    w = o.iron ? 0.26 : 0.42,
    bx = o.b ?? 2.5,
    by = bx * 1.05,
    tx = bx * 0.62,
    ty = by * 0.66,
    R = o.R ?? 2.3,
    z0 = o.z0 ?? 0,
    at = (i, j, z) => {
      const t = (z - z0) / (H - z0);
      return [x + i * (bx + (tx - bx) * t), y + j * (by + (ty - by) * t), z];
    },
    C = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ],
    n = o.iron ? 5 : 3;
  for (const [i, j] of C) strut(s, at(i, j, z0), at(i, j, H), w, w, F);
  for (let k = 0; k <= n; k++) {
    const z = z0 + ((H - z0) * k) / n;
    if (k) for (let e = 0; e < 4; e++) strut(s, at(...C[e], z), at(...C[(e + 1) & 3], z), w * 0.75, w * 0.75, F);
    if (k < n)
      for (let e = 0; e < 4; e++) {
        const a = C[e],
          b = C[(e + 1) & 3],
          z1 = z0 + ((H - z0) * (k + 1)) / n;
        if (k === 0 && e % 2 === 0 && !o.iron) {
          strut(s, at(...a, z), at(...b, z1), w * 0.5, w * 0.5, F);
          continue;
        }
        strut(s, at(...a, z), at(...b, z1), w * 0.5, w * 0.5, F);
        if (o.iron || e % 2) strut(s, at(...b, z), at(...a, z1), w * 0.5, w * 0.5, F);
      }
  }
  if (!o.tower) {
    const foot = H * (o.rake ?? 0.62),
      S = (j, t) => [x + dir * (tx + (foot - tx) * t), y + j * (ty + (by * 1.35 - ty) * t), H - 0.2 - (H - 0.2) * t];
    for (const j of [-1, 1]) {
      strut(s, S(j, 0), S(j, 1), w * 1.25, w * 1.25, F);
      const g = S(j, 1);
      s.box(g[0] - 0.7, g[1] - 0.7, 0, g[0] + 0.7, g[1] + 0.7, 0.7, m.stone);
      strut(s, S(j, 0.38), at(dir, j, H * 0.42 + z0 * 0.3), w * 0.7, w * 0.7, F);
    }
    for (const t of [0.3, 0.58, 0.82]) strut(s, S(-1, t), S(1, t), w * 0.8, w * 0.8, F);
    strut(s, S(-1, 0.3), S(1, 0.58), w * 0.5, w * 0.5, F);
    strut(s, S(1, 0.3), S(-1, 0.58), w * 0.5, w * 0.5, F);
  }
  // Platform, rail and the wheels in their bearings.
  const q = 0.9,
    zt = H + 0.12;
  s.box(x - tx - q, y - ty - q, H, x + tx + q, y + ty + q, zt, m.plank);
  if (!s.thin)
    for (const [a, b] of [
      [-1, -1],
      [1, 1],
    ].map(([i, j]) => [x + i * (tx + q), y + j * (ty + q)]))
      for (const z of [0.55, 1.05]) {
        strut(s, [x - tx - q, b, zt + z], [x + tx + q, b, zt + z], 0.07, 0.07, F);
        strut(s, [a, y - ty - q, zt + z], [a, y + ty + q, zt + z], 0.07, 0.07, F);
      }
  const wz = zt + R * 0.78,
    W2 = o.iron ? m.iron : m.soot;
  for (const j of o.single ? [0] : [-1, 1]) {
    const Y = y + j * ty * 0.52;
    moving(c, 'wheels', [x, Y, wz], { R, axis: 'y', pair: j, dir }, () =>
      wheel(s, x, Y, wz, R, 'y', o.wheel ?? W2, { n: 20, spokes: 8, w: 0.3, t: 0.3, sw: 0.13, hub: 0.5 }),
    );
    for (const e of [-0.45, 0.45])
      for (const i of [-1, 1]) strut(s, [x + i * R * 0.72, Y + e, zt], [x, Y + e, wz + 0.15], w * 0.6, w * 0.6, F);
    strut(s, [x + dir * R * 0.25, Y, wz + R * 0.97], [x + dir * L, Y, o.rope ?? 6.4], 0.1, 0.1, m.soot);
    if (!s.thin) strut(s, [x - dir * R * 0.98, Y, wz], [x - dir * R * 0.98 * 0.5, Y, z0 + 1], 0.08, 0.08, m.soot);
  }
  if (o.roof) {
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        strut(
          s,
          [x + i * (R + 0.5), y + j * (ty + 0.4), H],
          [x + i * (R + 0.5), y + j * (ty + 0.4), wz + R + 0.5],
          w * 0.7,
          w * 0.7,
          F,
        );
    pitch(
      c,
      { x0: x - R - 0.8, x1: x + R + 0.8, y0: y - ty - 0.7, y1: y + ty + 0.7, h: wz + R + 0.5 },
      { axis: 'x', rise: 1.3, wall: m.tarred, mat: m.tarred, over: 0.2 },
    );
  } // a little roof over the wheels
  const top = Math.min(19.5, H),
    z = z0 > 5 ? z0 : 0;
  s.mass(x - bx, y - by, z, x, y + by, top);
  s.mass(x, y - by, z, x + bx, y + by, top);
  if (!o.tower) s.mass(x + dir * H * 0.2, y - 1.4, 0, x + dir * H * 0.5, y + 1.4, H * 0.4);
  return wz + R;
}
// The tip: spoil run out along a ridge and emptied over the end, so its sides are long runs of loose stone at the angle
// they came to rest. The old end is low and grassed over, the new end high and bare.
// It is made of what came up the shaft: its size goes by the coal raised, which is what a pit's settled years count, so
// it goes on growing as long as the pit does.
function tip(c, x0, y0, x1, y1, H, dir) {
  const { s, r, m } = c,
    f = c.T ? Math.max(0.24, pow(Math.min(c.T.y, 90) / 30, 0.36)) : 1;
  {
    const k = Math.min(1, f),
      mid = (y0 + y1) / 2,
      w = ((y1 - y0) / 2) * k;
    if (dir > 0) x1 = x0 + (x1 - x0) * k;
    else x0 = x1 - (x1 - x0) * k;
    y0 = mid - w;
    y1 = mid + w;
    H *= f;
  }
  const id = r() * 90,
    R = Math.min((y1 - y0) / 2, (x1 - x0) * 0.42),
    my = (y0 + y1) / 2,
    a0 = x0 + R,
    a1 = x1 - R,
    L = a1 - a0,
    nh = s.thin ? 10 : 20,
    ns = Math.max(2, Math.round(L / (s.thin ? 4 : 2))),
    K = s.thin ? 3 : 7,
    crest = 1.7,
    S = [];
  for (let i = 0; i < ns; i++) S.push([a0 + (L * i) / ns, 0, -1]);
  for (let i = 0; i < nh; i++) {
    const a = -Math.PI / 2 + (i / nh) * Math.PI;
    S.push([a1, cos(a), sin(a)]);
  }
  for (let i = 0; i < ns; i++) S.push([a1 - (L * i) / ns, 0, 1]);
  for (let i = 0; i < nh; i++) {
    const a = Math.PI / 2 + (i / nh) * Math.PI;
    S.push([a0, cos(a), sin(a)]);
  }
  const n = S.length,
    along = x => {
      const u = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
      return dir > 0 ? u : 1 - u;
    },
    top = x => H * (0.42 + 0.58 * Math.min(1, along(x) * 1.25)),
    P = S.map(([px, nx, ny], i) => {
      const gully = fbm(i * 0.9 + id, 3, 5) - 0.5,
        foot = R * (0.9 + 0.16 * gully) - 0.1,
        z1 = top(px + nx * crest);
      return Array.from({ length: K + 1 }, (_, k) => {
        const f = k / K,
          d = foot + (crest - foot) * f,
          w = sin(f * Math.PI);
        return [
          Math.min(x1, Math.max(x0, px + nx * d)),
          Math.min(y1, Math.max(y0, my + ny * d)),
          k ? z1 * (f - 0.07 * w) + gully * 1.1 * w : 0.03,
        ];
      });
    });
  const grey = [0x514c47, 0x534e48, 0x4f4a46, 0x544f49].map(h => m.M('dirt', h, { plant: 1 })),
    burnt = m.M('dirt', 0x544b45, { plant: 1 }),
    fresh = m.M('dirt', 0x48433f, { plant: 1 }),
    turf = m.M('dirt', 0x484c33, { plant: 1 }),
    over = Math.min(1, c.yr / 40);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      q = along(P[i][0][0]),
      t = fbm(i * 0.42 + id, 8, 11),
      run =
        c.busy && q > 0.8 && fbm(i * 0.8 + id, 1, 3) > 0.5
          ? fresh
          : t > 0.6
            ? burnt
            : grey[Math.floor(fbm(i * 0.7 + id, 5, 7) * 9) & 3];
    for (let k = 0; k < K; k++) {
      const g =
        1.05 - q * 1.5 + over * 1.1 + (fbm(i * 0.5 + id, k * 0.55, 9) - 0.5) * 1.1 - (k / K) * 0.35 * (1 - over) > 0.5;
      s.quad2(P[i][k], P[j][k], P[j][k + 1], P[i][k + 1], g ? turf : run);
    }
  }
  const mid = [(a0 + a1) / 2, my, top((a0 + a1) / 2)];
  for (let i = 0; i < n; i++) s.tri(mid, P[i][K], P[(i + 1) % n][K], along(P[i][K][0]) < 0.35 + over ? turf : grey[0]);
  const xe = dir > 0 ? a1 : a0;
  return { x: xe, y: my, z: top(xe), back: dir > 0 ? a0 : a1, top, foot: R };
}
export function pit(s, r, W, D, st) {
  const c = start(s, r, W, D, st, PIT, 1.2),
    T = c.grow().T,
    { m, name } = c,
    X = c.mx,
    R2 = c.R2,
    dir = c.flip ? 1 : -1,
    blocks = [],
    iron = name === 'iron',
    tower = name === 'tower',
    side = f => (c.flip ? (f === 1 ? 3 : f === 3 ? 1 : f) : f);
  yard(c, 'dirt', 0x625a4d);
  worn(c, 8, [0x4c4640, 0x58504a, 0x7a705e]);
  const frame = iron ? m.M('plain', r.pick([0x6a3a30, 0x4a5450, 0x54483e])) : m.M('wood', r.pick([0x6a563e, 0x5c4a38])),
    black = m.tarred;
  const put = (a, b, y0, y1, H, k, o = {}) => {
    const [p, q] = R2(a, b),
      B = block(c, p, y0, q, y1, H, k, { bay: 3.2, w: 1.3, h: 1.8, sill: 1, arch: 1, ...o });
    blocks.push(B);
    return B;
  };
  const U = W * 0.47,
    sy = D * 0.47,
    sx = X(U),
    L = Math.min(24, U - 13),
    H = tower ? 21 : iron ? r.range(20, 24) : r.range(16, 18.5);
  // Winding house, set back along the line of the ropes.
  const wh = 8.6,
    wx1 = U - L,
    wx0 = wx1 - 9.5,
    E = put(wx0, wx1, sy - 4.6, sy + 4.6, wh, 1, {
      bay: 3.2,
      w: 1.6,
      h: 5,
      sill: 1.8,
      ring: m.trim,
      plinth: m.trim,
      quoin: m.trim,
      eave: m.trim,
      rail: 0.5,
      on: { [side(1)]: { blank: 1 } },
    }),
    er = pitch(c, E, { axis: 'x', rise: 3.4, cope: m.trim, vents: 1 });
  {
    const f = E.F[side(1)];
    f.box(f.W / 2 - 1.6, 5.4, f.W / 2 + 1.6, 7, 0, 0.05, m.dark);
    f.box(f.W / 2 - 1.8, 7, f.W / 2 + 1.8, 7.3, 0, 0.12, m.trim);
  }
  steps(E.F[0], m, 1.4, 1.2, 2.3);
  if (c.busy) c.puff(X(wx0 + 2), sy + 3, wh + 4, 0.5);
  stain(c, sx, sy, 17, 13, 0x34302d);
  stain(c, X(U + 5), 9.5, 24, 8, 0x2c2927);
  stain(c, X(W * 0.22), 9.5, 24, 6, 0x37332f);
  stain(c, X(W * 0.8), Math.min(sy - 1, 26), 13, 10, 0x35312e);
  // Heapstead: the raised bank the cages come up to, and the headgear over it.
  const bz = 4.4,
    [hx0, hx1] = R2(U - 6, U + 7);
  if (tower) {
    // a masonry tower stands in for the frame, with the wheels on top
    const T = put(U - 4.3, U + 4.3, sy - 4.3, sy + 4.3, H - 5, 3, {
      bay: 3,
      w: 1.1,
      h: 2.4,
      sill: 1.4,
      ring: m.trim,
      quoin: m.trim,
      plinth: m.trim,
      belt: m.trim,
    });
    for (const f of T.F) {
      for (const u of [0.6, f.W - 0.6]) {
        f.box(u - 0.8, 0, u + 0.8, H * 0.3, 0, 1, m.wall);
        f.quad(
          [u - 0.8, H * 0.3, 1],
          [u + 0.8, H * 0.3, 1],
          [u + 0.8, H * 0.3 + 1.5, 0],
          [u - 0.8, H * 0.3 + 1.5, 0],
          m.trim,
        );
      }
      mold([f], T.h - 0.5, 0.5, 0.55, m.trim);
      for (let u = 0.3; u < f.W; u += 0.95) f.box(u, T.h - 1.1, u + 0.4, T.h - 0.5, 0, 0.45, m.trim);
    }
    s.quad([T.x0, T.y0, T.h], [T.x1, T.y0, T.h], [T.x1, T.y1, T.h], [T.x0, T.y1, T.h], m.roof);
    for (const f of T.F) f.box(0, T.h, f.W, T.h + 1, -0.35, 0, m.wall);
    headgear(c, sx, sy, H, dir, L, { mat: frame, b: 2.9, z0: T.h, tower: 1, R: 2.3, rope: 6.4 });
  } else
    headgear(c, sx, sy, H, dir, L, {
      mat: frame,
      iron,
      R: iron ? 2.5 : 2.3,
      roof: name === 'timber' && r.chance(0.45),
      b: iron ? 2.6 : 2.9,
    });
  for (const x of [hx0 + 0.4, sx - 3.2, sx + 3.2, hx1 - 0.4])
    for (const y of [sy - 4.8, sy + 4.8]) s.box(x - 0.22, y - 0.22, 0, x + 0.22, y + 0.22, bz, frame);
  const deckM = m.plank;
  for (const [a, b, d, e] of [
    [hx0, sy - 5.2, hx1, sy - 2.9],
    [hx0, sy + 2.9, hx1, sy + 5.2],
    [hx0, sy - 2.9, sx - 2.8, sy + 2.9],
    [sx + 2.8, sy - 2.9, hx1, sy + 2.9],
  ])
    s.box(a, b, bz - 0.3, d, e, bz, deckM);
  pales2(c, hx0, sy + 5.1, hx1, sy + 5.1, bz);
  {
    const a = c.flip ? hx0 : hx1;
    pales2(c, a, sy - 5.1, a, sy + 5.1, bz);
  }
  if (!tower) {
    const [p, q] = R2(U + 2.2, U + 6.6);
    s.box(p, sy - 4.6, bz, q, sy + 4.6, bz + 3, black);
    s.mass(p + 0.3, sy - 4, 0, q - 0.3, sy + 4, bz + 3);
    pitch(
      c,
      { x0: p, y0: sy - 4.6, x1: q, y1: sy + 4.6, h: bz + 3 },
      { axis: 'y', rise: 1.2, wall: black, mat: m.shingle },
    );
    for (let i = 0; i < 3; i++) {
      const y = sy - 3 + i * 3;
      for (const x of [p - 0.03, q + 0.03]) s.box(x - 0.02, y - 0.6, bz + 1.1, x + 0.02, y + 0.6, bz + 2.2, m.white);
    }
  }
  // Screens: a long tarred shed on legs, with the wagons run in underneath.
  const t1 = 7.6,
    t2 = 11.4,
    z1 = bz,
    z2 = bz + 4.4,
    a0 = U - 4,
    a1 = U + 14,
    [p0, p1] = R2(a0, a1),
    f0 = 5.4,
    f1 = 13.4;
  for (let i = 0; i <= 4; i++)
    for (const y of [f0, 9.5, f1])
      s.box(
        p0 + ((p1 - p0) * i) / 4 - (i === 4 ? 0.35 : 0),
        y - 0.16,
        0,
        p0 + ((p1 - p0) * i) / 4 + (i === 4 ? 0 : 0.35),
        y + 0.16,
        z1,
        frame,
      );
  {
    const B = put(a0, a1, f0, f1, z2, 1, {
      z0: z1,
      wall: iron ? m.M('corr', 0x5c5a54) : black,
      bay: 2.6,
      w: 1.5,
      h: 1.3,
      sill: 1.6,
      div: 3,
      arch: 0,
      sills: 0,
    });
    blocks.pop();
    pitch(c, B, {
      axis: 'x',
      rise: 2.4,
      mat: iron ? m.M('corr', 0x6a6862) : m.shingle,
      wall: black,
      long: 0.7,
      slats: m.plank,
    });
    s.box(p0, f0, z1 - 0.35, p1, f1, z1, frame);
    for (let i = 0; i < 3; i++)
      for (const y of [t1, t2]) {
        const x = p0 + (p1 - p0) * (0.2 + 0.3 * i);
        s.box(x - 0.8, y - 0.7, z1 - 1.3, x + 0.8, y + 0.7, z1 - 0.3, m.rust);
      }
  }
  {
    const [p, q] = R2(U + 3.2, U + 5.8);
    s.box(p, f1, bz - 0.25, q, sy - 5, bz, deckM);
    pales2(c, p, f1, p, sy - 5, bz);
    pales2(c, q, f1, q, sy - 5, bz);
    for (let y = f1 + 3; y < sy - 5; y += 4)
      for (const x of [p + 0.2, q - 0.2]) s.box(x - 0.16, y - 0.16, 0, x + 0.16, y + 0.16, bz, frame);
    rails(c, (p + q) / 2, f1, (p + q) / 2, sy - 4, 0.7, { z: bz, bare: 1, every: 1.6 });
    if (c.busy)
      for (let i = 0; i < c.some(1, 3); i++)
        if (f1 + 2 + i * 2 < sy - 6) tub(c, (p + q) / 2, f1 + 2 + i * 1.9, bz + 0.1, 'y', i !== 1);
  }
  const [rx0, rx1] = R2(2.2, W * 0.74);
  for (const y of [t1, t2]) {
    const n = c.mark();
    rails(c, rx0, y, rx1, y);
    for (const x of [rx0 + 0.5, rx1 - 0.5]) {
      s.box(x - 0.15, y - 1.1, 0.1, x + 0.15, y + 1.1, 1.3, m.tarred);
      for (const e of [-0.7, 0.7]) s.box(x - 0.3, y + e - 0.15, 0.6, x + 0.3, y + e + 0.15, 1.1, m.iron);
    }
    if (y === t2) c.due('siding', 0.8, 5, n);
  }
  if (!c.gone)
    for (const [y, L0] of [
      [t1, [0.12, 0.245, 0.37, 0.6, 0.78]],
      [t2, [0.2, 0.32, 0.52, 0.7]],
    ])
      for (const t of L0)
        if (c.q.chance(c.some(0.2, 0.88)) && !(y === t2 && T.y < T.when([0.8, 5], 'siding')))
          wagon(
            c,
            rx0 + (rx1 - rx0) * (c.flip ? 1 - t : t),
            y,
            'x',
            c.busy && (Math.abs(rx0 + (rx1 - rx0) * (c.flip ? 1 - t : t) - sx) < 40 ? c.q.chance(0.75) : 0),
          );
  // Boilers and the chimney.
  const by0 = sy + 8.6,
    by1 = Math.min(D - 2, by0 + 8.4),
    bw = Math.min(17, U - 7),
    B = put(3, 3 + bw, by0, by1, 5, 1, { h: 1.8, sill: 2, on: { 0: { blank: 1 } } });
  pitch(c, B, { axis: 'x', rise: 2.5, long: 0.9 });
  {
    const f = B.F[0],
      N = Math.max(2, Math.round(f.W / 3.4));
    for (let i = 0; i < N; i++) arched(f, m, (f.W * (i + 0.5)) / N, 2.1, 3, { arch: 1, open: c.busy, leaf: m.iron });
  }
  stack(c, X(3 + bw + 3), by0 + 3.4, r.range(28, 34), 1.7, {
    kind: name === 'timber' ? 'square' : name === 'tower' ? 'oct' : 'round',
  });
  heap(c, X(9), by0 - 2.4, 4.6, 1.9, c.some(0.5, 1.6), m.coal);
  stain(c, X(11), by0 - 2, 12, 5, 0x3a3633);
  // The second shaft: air and a way out. Smaller frame, and a fan house with a round drum.
  const u2 = Math.min(U + 17, W - 33),
    y2 = sy + 7;
  if (u2 > U + 9) {
    const x2 = X(u2);
    headgear(c, x2, y2, iron ? 11 : 9.5, -dir, 8.4, {
      mat: frame,
      iron,
      R: 1.35,
      b: 1.6,
      single: 1,
      rope: 3.6,
      rake: 0.55,
    });
    s.box(x2 - 2.4, y2 - 2.4, 0, x2 + 2.4, y2 + 2.4, 1.2, m.wall);
    const F = put(u2 + 8.6, u2 + 13.6, y2 - 2.6, y2 + 2.8, 4, 1, { h: 1.6, w: 1.1 });
    pitch(c, F, { axis: 'x', rise: 1.7 });
    const dx = X(u2 - 1),
      dy = Math.min(D - 4, y2 + 7.4);
    s.cyl(dx, dy, 0, 2.6, 3.6, 2.6, 16, m.wall, 0, m.roof);
    s.cyl(dx, dy, 3.6, 2.8, 3.95, 2.8, 16, m.trim, 0, m.roof);
    s.cyl(dx, dy, 3.95, 1.2, 7, 1.5, 12, m.rust, 0, m.soot);
    s.box(dx - 0.8, y2 + 2, 0, dx + 0.8, dy - 2, 2, m.wall);
    s.mass(dx - 2, dy - 2, 0, dx + 2, dy + 2, 3.6);
  }
  // The tip, and the tramway up to it.
  const [q0, q1] = R2(W * 0.62, W - 0.8),
    ty0 = Math.max(D * 0.56, sy + 10),
    th = Math.min(12.5, (D - 0.6 - ty0) * 0.36) * r.range(0.88, 1),
    Tp = tip(c, q0, ty0, q1, D - 0.6, th, c.flip ? -1 : 1),
    fx = X(U + 6.6),
    out = c.flip ? -1 : 1,
    bx = Tp.back - out * Tp.foot * 0.28,
    bz0 = Tp.top(Tp.back) * 0.92;
  stain(c, (q0 + q1) / 2, (ty0 + D) / 2, (q1 - q0) * 0.62, (D - ty0) * 0.66, 0x4e4945);
  const run = (A, B, posts) => {
    for (let i = 1; i < posts; i++) {
      const a = i / posts,
        x = A[0] + (B[0] - A[0]) * a,
        y = A[1] + (B[1] - A[1]) * a,
        z = A[2] + (B[2] - A[2]) * a;
      for (const e of [-0.6, 0.6]) s.box(x - 0.14, y + e - 0.14, 0, x + 0.14, y + e + 0.14, z, frame);
    }
    strut(s, A, B, 1.5, 0.2, deckM);
    if (!s.thin) {
      const l = hypot(B[0] - A[0], B[1] - A[1]),
        nx = (-(B[1] - A[1]) / l) * 0.35,
        ny = ((B[0] - A[0]) / l) * 0.35;
      for (const e of [-1, 1])
        strut(
          s,
          [A[0] + nx * e, A[1] + ny * e, A[2] + 0.16],
          [B[0] + nx * e, B[1] + ny * e, B[2] + 0.16],
          0.08,
          0.1,
          m.rust,
        );
    }
  };
  {
    const A = [fx, sy + 3.6, bz],
      B = [bx, Tp.y, bz0 + 0.3],
      E = [Tp.x + out * 1.2, Tp.y, Tp.z + 0.35];
    run(A, B, 6);
    run(B, E, 0);
    if (!c.gone) {
      s.push(0, 0, 0);
      tub(c, E[0] - out * 0.6, E[1], E[2] + 0.1, 'x', c.busy);
      s.pop();
      if (c.busy) {
        const at = (P, Q, t) => P.map((v, i) => v + (Q[i] - v) * t);
        for (const [P, Q, t] of [
          [A, B, 0.25],
          [A, B, 0.7],
          [B, E, 0.45],
        ].slice(0, Math.ceil(3 * c.work))) {
          const g = at(P, Q, t);
          tub(c, g[0], g[1], g[2] + 0.15, 'x', 1);
        }
        hand(c, E[0] - out * 2, E[1] + 0.9, c.flip ? 2 : 0, E[2] - 0.3);
      }
    }
  }
  // Gate, offices, lamp room, smithy, timber yard and land sale.
  const g1 = W - 13.5,
    g0 = g1 - 4.6,
    O = put(W - 12, W - 1.6, 1.6, 7.6, 6.2, 2, { bay: 2.6, w: 1.1, h: 1.6, sill: 0.9, quoin: m.trim, plinth: m.trim });
  pitch(c, O, { axis: 'x', rise: 2 });
  pots(c, X(W - 4), 4.6, 7.4, 9.4, 0.7, 3);
  if (c.busy) c.puff(X(W - 4), 4.6, 9.9);
  steps(O.F[0], m, O.F[0].W / 2, 1.2, 2.3);
  lampBracket(c, O.F[side(3)], 2, 3.2);
  const ln = c.mark(),
    Lm = put(W - 9, W - 1.6, 12.5, Math.min(24, ty0 - 7), 3.6, 1, { h: 1.5, on: { [side(3)]: { bay: 2.6 } } });
  pitch(c, Lm, { axis: 'y', rise: 1.9, vents: 1 });
  arched(Lm.F[side(3)], m, 2, 1.6, 2.4, {});
  pots(c, X(W - 5.3), 14, 4.6, 6.6, 0.7, 2, 'y');
  c.due('lamp room', 0.6, 5, ln, 0, 3.4);
  {
    const [p, q] = R2(g0, g1);
    road(c, p - 0.3, 0, q + 0.3, 2.2, 0x5e574e);
    gate(c, p, q, 0.6, 2.4);
  }
  wall(c, X(0.4), 0.6, X(g0 - 1), 0.6, 1.9);
  wall(c, X(0.4), 0.6, X(0.4), D - 0.5, 1.9);
  wall(c, X(0.4), D - 0.5, X(W * 0.64), D - 0.5, 1.9);
  const py = f1 + 3.4,
    px = W * 0.77 - 1;
  if (!c.gone || c.yr < 8) {
    const [p] = R2(px - 13, px);
    for (let i = 0; i < (c.busy ? 3 : 1); i++) props(c, p + i * 4.1, py + 1, 2.7, 11, c.busy ? 5 - i : 2);
    if (c.busy) props(c, p + 1, py + 5.6, 4.6, 14, 3);
  }
  heap(c, X(W * 0.8), Math.min(sy - 1, py + 9), 3.8, 2.8, c.busy ? 2 : 0.5, m.coal);
  if (c.busy) {
    cart(c, X(W * 0.8 - 5.5), Math.min(sy, py + 10), c.flip ? 2 : 0, m.coal);
    cart(c, X((g0 + g1) / 2), 10, 1, m.coal);
    crates(c, X(W * 0.56) - 2, py + 1, X(W * 0.56) + 3, py + 4, 4);
  }
  pump(c, X(wx1 + 4), sy - 9);
  // The rest of the bank: what stands along the back wall, and what lies between the winding house and the sidings. Two
  // of three, by seed.
  const bk0 = 3 + bw + 7,
    bk1 = W * 0.58,
    by = D - 8.6,
    kind = r.pick(['ovens', 'shops', 'shops']),
    fy0 = f1 + 3.2,
    fy1 = sy - 6.4;
  const bn = c.mark();
  if (bk1 - bk0 > 13) {
    if (kind === 'ovens') {
      // beehive coke ovens in one long bank, drawn by hand from the front
      const [p, q] = R2(bk0, bk1),
        n = Math.round((q - p) / 4.2),
        w = (q - p) / n;
      s.box(p, by, 0, q, D - 1.6, 2.5, m.wall, 0, m.earth);
      s.box(p - 0.1, by - 0.1, 2.5, q + 0.1, by + 0.5, 2.8, m.trim);
      for (let i = 0; i < n; i++) {
        const x = p + w * (i + 0.5),
          hot = c.busy && (i * 7 + 3) % 5 < 5 * c.work;
        lathe(
          s,
          x,
          by + 3.6,
          [
            [2.5, 1.5],
            [3, 1.25],
            [3.3, 0.7],
            [3.4, 0.35],
          ],
          10,
          m.wall,
          m.soot,
        );
        s.box(x - 1, by - 0.08, 0.3, x + 1, by, 2.1, m.trim);
        s.box(x - 0.75, by - 0.14, 0.3, x + 0.75, by - 0.06, 1.85, hot ? m.soot : m.wall);
        if (hot) c.puff(x, by + 3.6, 3.6, 0.25);
      }
      const coke = m.M('heap', 0x4a4745, { plant: 1, size: 0.12 });
      for (let i = 0; i < Math.round(c.some(1, 4)); i++)
        heap(c, p + 3 + ((q - p - 6) * (i + 0.5)) / 4, by - 3.4, 2.6, 1.7, 1.2, coke);
      stain(c, (p + q) / 2, by - 3, (q - p) * 0.55, 5, 0x3e3b39);
      hands(c, 4, p + 2, by - 2, q - 2, by - 1);
    } else {
      // smithy, carpenter, stable, one behind the other under one roof
      const B = put(bk0, bk1, by, D - 1.8, 3.9, 1, { h: 1.5, w: 1.2 }),
        f = B.F[0];
      pitch(c, B, { axis: 'x', rise: 2.3, vents: 2 });
      const k = Math.max(2, Math.round(f.W / 8));
      for (let i = 0; i < k; i++)
        arched(f, m, (f.W * (i + 0.5)) / k, 2.4, 2.7, { open: c.busy && i < k * c.work, leaf: m.paint });
      pots(c, B.x0 + 2.4, D - 5.2, 5.4, 7.6, 0.9, 2);
      pots(c, B.x1 - 4, D - 5.2, 5.4, 7.2, 0.7, 1);
      c.puff(B.x0 + 2.4, D - 5.2, 8.2, 0.4);
      for (let i = 0; i < 3; i++) if (c.kept) tub(c, B.x0 + 5 + i * 1.8, by - 1.6, 0, 'x', 0);
      crates(c, B.x1 - 8, by - 2.4, B.x1 - 1, by - 0.4, Math.round(c.some(2, 6)));
      hands(c, 3, B.x0 + 1, by - 3, B.x1 - 1, by - 1);
      if (c.work > 0.5) beast(c, B.x1 - 5, by - 3.6, c.q.int(0, 1) * 2);
    }
  }
  c.due('bank', 1.5, 10, bn, 0, 2.4);
  {
    const lx0 = 3,
      lx1 = wx0 - 1.5,
      w = U - 9 - 21;
    if (fy1 - fy0 > 6) {
      // boiler reservoir on the left, pitwood in the middle with rails to the shaft
      if (lx1 > 12 && sy - 6 - fy0 > 5) {
        const [p, q] = R2(lx0, Math.min(lx1 + 4, 19)),
          n = c.mark();
        pond(c, p, fy0, q, sy - 6.4, { rim: m.stone });
        c.due('reservoir', 0.5, 4, n);
      }
      const p0 = 23,
        n = Math.floor((U - 10 - p0) / 4.4),
        rows = Math.floor((fy1 - fy0) / 3.6);
      if (!c.gone || c.yr < 8)
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < n; i++)
            if (c.q.chance(c.some(0.25, 0.95))) {
              const [p] = R2(p0 + i * 4.4, p0 + i * 4.4 + 3.7),
                n = c.mark();
              props(c, p, fy0 + j * 3.6, 2.8, 11, Math.round(c.some(1, c.q.range(3, 6))));
              c.due('pitwood' + j + ',' + i, 0.05, 2.5, n);
            }
      if (n > 1) {
        const [p, q] = R2(p0, U - 6.2),
          y = fy1 + 1.2;
        rails(c, p, y, q, y, 0.7, { every: 1.5 });
        if (c.busy) {
          tub(c, p + (q - p) * 0.3, y, 0.16, 'x', 0);
          props(c, p + (q - p) * 0.6, y - 0.5, 1.8, 4, 2, 'x');
          hands(c, 3, p, fy0 + 1, q, fy1);
        }
      }
    }
  }
  ruts(c, [
    [X((g0 + g1) / 2), 0.5],
    [X((g0 + g1) / 2), 12],
    [X(W * 0.8), Math.min(sy - 3, py + 5)],
    [X(W * 0.74), py + 7],
  ]);
  ruts(c, [
    [X((g0 + g1) / 2), 6],
    [X(W * 0.8), py + 2],
    [X(U + 10), sy - 8],
    [X(U - 9), sy + 9],
    [X(bk0 + 5), by - 3],
  ]);
  hands(c, 5, X(W * 0.72) - 6, py - 1, X(W * 0.72) + 6, py + 8);
  hands(c, 4, sx - 8, sy - 9, sx + 8, sy - 6);
  neglect(c, { blocks });
  return H + 4;
}
// Handrail along a raised deck.
function pales2(c, x0, y0, x1, y1, z) {
  const { s, m } = c;
  if (s.thin > 0.2) return;
  const L = hypot(x1 - x0, y1 - y0),
    n = Math.max(1, Math.round(L / 2));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n,
      y = y0 + ((y1 - y0) * i) / n;
    s.box(x - 0.06, y - 0.06, z, x + 0.06, y + 0.06, z + 1.05, m.plank);
  }
  for (const h of [0.55, 1.02]) strut(s, [x0, y0, z + h], [x1, y1, z + h], 0.08, 0.08, m.plank);
}
