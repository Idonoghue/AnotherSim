// Farms: the farmstead with its house, barns, byres, yard, garden and ricks, and the barn on its own out in the fields.
// farm-plan.mjs says what stands where; this file draws it. Each building is drawn in a frame of its own, front along
// x, and then set down at whatever angle it was built (setAt), with the sag and lean of its age.
import { still } from '../life/still.mjs';
import { FACING } from '../../buildings/facing.mjs';
import {
  start,
  P,
  srgb,
  block,
  pitch,
  pots,
  stack,
  stain,
  hands,
  strut,
  wheel,
  log,
  yard,
  worn,
  wall,
  gate,
  pales,
  barrel,
  cart,
  crates,
  pump,
  neglect,
  louvre,
  mold,
  moving,
  SLATE,
  TILE,
  BRICK,
  STONE,
  TRIM,
} from './works-parts.mjs';
import { line as lineOf } from './land-lines.mjs';
import { clothe } from './weather.mjs';
import { farmPlan, SORTS, SUITS } from './farm-plan.mjs';
import { note, warp, odds } from './years.mjs';
import { card, garden } from '../../buildings/greenery.mjs';
import { leafSeed, KIN } from '../../buildings/leaf.mjs';
const TILES = [0x7c4a38, 0x84503e, 0x70443a, 0x78523e]; // old plain tiles, gone brown
const LIME = [0xc8c0ac, 0xbeb49c, 0xccc2a4],
  STRAW = [0x8a7a56, 0x7e7052, 0x94845e],
  T = Math.PI * 2;
// What the house and the old barns are walled with. thatch: chance of straw on roofs that were never changed.
const WALLS = {
  stone: { built: [1700, 1880], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM, barn: 'wall', thatch: 0, w: 1 },
  brick: {
    built: [1740, 1896],
    wall: 'brick',
    hex: BRICK,
    slate: [...TILES, ...SLATE],
    trim: TRIM,
    barn: 'wall',
    thatch: 0.1,
    w: 1,
  },
  timber: {
    built: [1680, 1868],
    wall: 'brick',
    hex: BRICK,
    slate: TILES,
    trim: TRIM,
    barn: 'tarred',
    thatch: 0.45,
    w: 0.8,
  },
  cob: { built: [1680, 1850], wall: 'plain', hex: LIME, slate: SLATE, trim: LIME, barn: 'wall', thatch: 0.85, w: 0.6 },
};
export const FARMYARD = Object.fromEntries(
  Object.entries(SUITS).flatMap(([k, L]) =>
    L.map(m => [
      `${k}-${m}`,
      { ...WALLS[m], sort: k, of: m, ...(k === 'model' ? { built: [1852, 1890], thatch: 0, slate: SLATE } : {}) },
    ]),
  ),
);
export const BARN = {
  timber: {
    w: 1.2,
    built: [1700, 1880],
    wall: 'wood',
    hex: [0x3a332c, 0x4a3f34, 0x5c5042],
    slate: TILES,
    trim: TRIM,
    thatch: 0.3,
  },
  stone: { w: 1, built: [1740, 1880], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM, thatch: 0 },
  brick: { w: 1, built: [1790, 1900], wall: 'brick', hex: BRICK, slate: [...TILES, ...SLATE], trim: TRIM, thatch: 0 },
  dutch: {
    w: 0.8,
    built: [1882, 1914],
    wall: 'corr',
    hex: [0x5c6058, 0x6a3c32, 0x707268],
    slate: SLATE,
    trim: TRIM,
    thatch: 0,
  },
};

// ---- Materials: straw, muck, old boards, iron, in Look's kinds.
const M = (c, k, o) => {
  const S = (c.stuffs ??= {});
  return (S[k] ??= c.s.material(o));
};
const straw = c =>
    M(c, 'straw', { type: 'heap', c: srgb(c.r.pick(STRAW)), c2: srgb(0x6a5e44), size: 0.055, long: 1, age: 0.5 }),
  hay = c =>
    (c.m.hayM ??= M(c, 'hay', {
      type: 'heap',
      c: srgb(0x8c8050),
      c2: srgb(0x6e6844),
      size: 0.065,
      long: 1,
      age: 0.4,
      plant: 1,
    })),
  muck = c =>
    M(c, 'muck', { type: 'heap', c: srgb(0x33271c), c2: srgb(0x54452e), size: 0.08, long: 0.8, age: 0.8, plant: 1 }),
  churn = c => M(c, 'churn', { type: 'pots', c: srgb(0x8c9294), c2: srgb(0x747a7e), drip: 0, age: 0.4 }),
  fleece = c => M(c, 'fleece', { type: 'hide', c: srgb(0xb8ae98), c2: srgb(0x968c78), wool: 1, round: 1, age: 0.4 }),
  bark = c => M(c, 'bark', { type: 'bark', c: srgb(0x6a5a48), ridge: 0.7, round: 1, axis: [1, 0, 0] }),
  sawn = c => M(c, 'sawn', { type: 'rough', c: srgb(0xa08a62), board: 0, age: 0.4 });
// Thatch, greyer than a new rick, and never two roofs the same.
const thatchOn = c =>
  c.s.material({
    type: 'heap',
    c: srgb([0x7e7054, 0x8a7a58, 0x746850][Math.floor(odds(c.s.mats.length, 'thatch') * 3)]),
    c2: srgb(0x5e5440),
    size: 0.055,
    long: 1,
    age: 0.7,
  });
const boards = (c, hex, dir = 0, board = 0.16) => c.s.material({ type: 'rough', c: srgb(hex), dir, board, age: 0.7 }),
  wet = c => (c.m.water ??= c.s.material({ type: 'water', c: [0.03, 0.04, 0.036], age: 0 }));

// The shared parts paint ridges, trim, doors and louvres in one flat colour. Here each is what it was made of: stone,
// clay, boards. Called straight after start(), before anything is drawn.
function made(c) {
  const { s, m, Y, r } = c,
    S = (type, hex, x = {}) =>
      s.material({
        type,
        c: typeof hex === 'number' ? srgb(hex) : hex,
        age: Math.max(0.35, c.st.age ?? 0.4),
        real: 1,
        ...x,
      }),
    was = k => s.mats[m[k]].c;
  const clay = ((Y.slate[0] >> 16) & 255) > 100;
  m.ridge = S(clay ? 'brick' : 'stone', clay ? 0x7a4636 : 0x625f5c);
  m.trim = S('stone', was('trim'));
  m.stone = S('stone', was('stone'));
  m.paint = S('rough', was('paint'), { dir: Math.PI / 2, board: 0.17 });
  m.white = S('rough', 0xb4ac98, { board: 0.12 });
  m.rust = S('rough', 0x5c4030, { board: 0 });
  m.plank = S('rough', 0x6c5a46, { board: 0.2 });
  m.pale = S('rough', 0x8a7a60, { board: 0.14 });
  m.stackM = Y.wall === 'plain' ? S('brick', r.pick(BRICK), { part: 'stack' }) : undefined;
  if (Y.wall === 'plain') {
    const w = s.mats[m.wall];
    m.wall = s.material({ ...w, type: 'dirt', age: 0.5, plant: 0 });
  }
  /* cob is earth under its limewash, and shows it */ return c;
}

// Field walls and rails, with a coping of real stone: the shared one is a flat colour.
const line = (s, ...a) => {
  const n = s.mats.length,
    v = lineOf(s, ...a);
  for (let i = n; i < s.mats.length; i++) {
    const m = s.mats[i];
    if (m.type === 'plain') {
      m.type = 'stone';
      m.real = 1;
    }
    m.plant = 1; /* settle() gives it no foundation of its own */
  }
  return v;
};

// Draw fn(w, d) with the front along x from 0 to w, then set it down so that its middle is at (p.x, p.y) and its front
// runs along p.a. sag: how far the ridge has gone down in the middle, lean: how far it is out of true at the eaves.
function setAt(c, p, fn, { sag = 0, lean = 0 } = {}) {
  const { s, st } = c,
    n = c.mark(),
    m0 = s.mats.length,
    was = [c.W, c.D, st.turn];
  c.W = c.D = 1e3;
  if (st.turn != null) st.turn += p.a;
  const v = fn(p.w, p.d);
  [c.W, c.D, st.turn] = was;
  const C = Math.cos(p.a),
    S = Math.sin(p.a),
    at = (x, y) => [p.x + (x - p.w / 2) * C - (y - p.d / 2) * S, p.y + (x - p.w / 2) * S + (y - p.d / 2) * C];
  warp(s, n, (x, y, z) => {
    const k = Math.max(0, Math.min(1, x / (p.w || 1))),
      q = z > 2 ? Math.sin(k * Math.PI) * sag * Math.min(1, (z - 2) / 4) : 0,
      [X, Y] = at(x + lean * z * 0.4, y + lean * z);
    return [X - x, Y - y, -q];
  });
  for (let i = m0; i < s.mats.length; i++) {
    const m = s.mats[i];
    if (m.dir != null) m.dir += p.a;
    if (m.axis) {
      const [x, y, z] = m.axis;
      m.axis = [x * C - y * S, x * S + y * C, z];
    }
    if (m.spot) {
      const [X, Y] = at(m.spot[0], m.spot[1]);
      m.spot = [X, Y, m.spot[2]];
    }
  }
  // Masses stay square to the kit, so a building at an angle becomes several smaller ones.
  const turned = Math.abs(Math.sin(2 * p.a)) > 0.12,
    L = s.masses.splice(n[1]);
  for (const [x0, y0, z0, x1, y1, z1] of L) {
    const w = x1 - x0,
      d = y1 - y0,
      k = turned ? Math.min(6, Math.max(1, Math.round(Math.max(w, d) / Math.min(w, d)))) : 1;
    for (let i = 0; i < k; i++) {
      const u0 = w > d ? x0 + (w * i) / k : x0,
        u1 = w > d ? x0 + (w * (i + 1)) / k : x1,
        v0 = w > d ? y0 : y0 + (d * i) / k,
        v1 = w > d ? y1 : y0 + (d * (i + 1)) / k,
        Q = [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ].map(q => at(...q)),
        X = Q.map(q => q[0]),
        Y = Q.map(q => q[1]),
        e = turned ? 0.16 : 0,
        bx = Math.max(...X) - Math.min(...X),
        by = Math.max(...Y) - Math.min(...Y);
      s.masses.push([
        Math.min(...X) + bx * e,
        Math.min(...Y) + by * e,
        z0,
        Math.max(...X) - bx * e,
        Math.max(...Y) - by * e,
        z1,
      ]);
    }
  }
  for (const L of [c.smoke])
    for (let i = n[3]; i < L.length; i++) {
      const [x, y] = at(L[i][0], L[i][1]);
      L[i][0] = x;
      L[i][1] = y;
    }
  for (let i = n[4]; i < c.life.length; i++) {
    const e = c.life[i],
      [x, y] = at(e.at[0], e.at[1]);
    e.at = [x, y, e.at[2]];
    e.rot = (e.rot + Math.round((p.a / Math.PI) * 2) + 8) & 3;
  }
  return { v, n, at };
}

// ---- Buildings, each with its front along y = 0
// Threshing barn: high, dark, few openings, great doors in the middle under a porch. face: the side its doors look to,
// 0 to 3.
export function barnAt(c, x0, y0, x1, y1, h, face, o = {}) {
  const { s, m, r } = c,
    W = o.wall ?? m.wall,
    masonry = W === m.wall && ['brick', 'stone'].includes(c.Y.wall),
    ax = x1 - x0 >= y1 - y0 ? 'x' : 'y',
    span = ax === 'x' ? y1 - y0 : x1 - x0,
    B = block(c, x0, y0, x1, y1, h, 1, {
      wall: W,
      blank: 1,
      quoin: masonry ? m.trim : 0,
      plinth: W === m.wall ? 0 : m.stone,
    }),
    roof = pitch(c, B, {
      axis: ax,
      rise: o.rise ?? span * 0.46,
      wall: W,
      mat: o.mat,
      hip: o.hip,
      cope: masonry && o.cope ? m.trim : 0,
      th: o.th ?? (o.thatch ? 0.34 : 0.16),
      over: o.thatch ? 0.5 : 0.35,
      ridge: o.thatch ? o.mat : undefined,
      vents: o.vents,
      vs: 0.5,
    });
  // Slits to let the hay breathe, or battens on boarded walls.
  for (const f of B.F) {
    const n = Math.max(2, Math.round(f.W / 2.6));
    for (let i = 0; i < n; i++) {
      const u = (f.W * (i + 0.5)) / n;
      if (W === m.wall)
        for (const v of h > 4.6 ? [1.2, 3.1] : [1.5])
          f.quad(
            [u - 0.11, v, 0.03],
            [u + 0.11, v, 0.03],
            [u + 0.11, v + 0.95, 0.03],
            [u - 0.11, v + 0.95, 0.03],
            m.soot,
          );
      else f.box((f.W * i) / n - 0.05, 0.5, (f.W * i) / n + 0.07, h, 0, 0.05, W);
    }
  }
  const F = B.F[face],
    u = F.W * (o.at ?? 0.5),
    w = 3.4,
    H = Math.min(h - 0.3, 4);
  {
    // porch
    const d = o.porch ?? 1.9;
    F.box(u - w / 2 - 0.5, 0, u - w / 2, H + 0.35, 0, d, W);
    F.box(u + w / 2, 0, u + w / 2 + 0.5, H + 0.35, 0, d, W);
    F.box(u - w / 2, H, u + w / 2, H + 0.35, 0, d, W);
    const e = h + span * 0.3 - H - 0.35,
      k = Math.min(1.7, Math.max(0.8, e)),
      R = o.mat ?? m.shingle,
      back = -Math.min(span * 0.3, k / (roof.rise / roof.half));
    for (const g of [-1, 1])
      F.quad(
        [u + g * (w / 2 + 0.75), H + 0.2, d + 0.25],
        [u, H + 0.35 + k, d + 0.25],
        [u, H + 0.35 + k, back],
        [u + g * (w / 2 + 0.75), H + 0.2, back],
        R,
      );
    F.tri([u - w / 2 - 0.5, H + 0.35, d], [u + w / 2 + 0.5, H + 0.35, d], [u, H + 0.25 + k, d], W);
    const open = c.busy,
      L = o.leaf ?? m.paint;
    if (open) {
      F.quad([u - w / 2, 0, 0.06], [u + w / 2, 0, 0.06], [u + w / 2, H, 0.06], [u - w / 2, H, 0.06], m.dark);
      for (const g of [-1, 1]) F.box(u + (g * w) / 2, 0, u + g * (w / 2 - 0.12), H - 0.3, d, d + w / 2 - 0.2, L);
    } else {
      F.box(u - w / 2, 0, u + w / 2, H, d - 0.3, d - 0.18, L);
      F.box(u - 0.05, 0, u + 0.05, H, d - 0.18, d - 0.12, m.iron);
      for (const v of [0.2, 0.7]) F.box(u - w / 2, H * v, u + w / 2, H * v + 0.12, d - 0.18, d - 0.1, m.iron);
    }
  }
  if (o.pitching !== 0) {
    const G = B.F[(face + 1) & 3],
      a = G.W / 2;
    G.box(a - 0.8, h * 0.55, a + 0.8, h * 0.55 + 1.7, 0, 0.1, o.leaf ?? m.paint);
    G.box(a - 0.95, h * 0.55 - 0.15, a + 0.95, h * 0.55, 0, 0.14, m.trim);
  }
  return { ...B, roof };
}
// Low range with half doors or, open, posts and cribs. face: the yard side.
function range(c, x0, y0, x1, y1, h, face, o = {}) {
  const { s, m } = c,
    W = o.wall ?? m.wall,
    ax = x1 - x0 >= y1 - y0 ? 'x' : 'y',
    rise = o.rise ?? Math.min(x1 - x0, y1 - y0) * 0.4,
    mat = o.mat,
    R = {
      axis: ax,
      rise,
      wall: W,
      mat,
      th: o.thatch ? 0.3 : 0.16,
      over: o.thatch ? 0.45 : 0.3,
      ridge: o.thatch ? mat : undefined,
      hip: o.hip,
    },
    leaf = o.leaf ?? m.paint;
  if (o.open) {
    const L = x1 - x0,
      n = Math.max(2, Math.round(L / 3)),
      K = 0.34,
      post = c.s.material({ type: 'rough', c: srgb(0x5c4e3e), board: 0, axis: [0, 0, 1], age: 0.8 });
    s.box(x0, y1 - K, 0, x1, y1, h, W);
    s.box(x1 - K, y0 + 0.3, 0, x1, y1, h, W);
    s.box(x0, y0 + 0.3, 0, x0 + K, y1, h, W);
    for (let i = 0; i <= n; i++) {
      const x = x0 + 0.15 + ((L - 0.3) * i) / n,
        e = (odds(x, y0, 'post') - 0.5) * 0.14,
        q = 0.13 + 0.04 * odds(x, 'thick');
      strut(s, [x + e, y0 + 0.15, 0], [x, y0 + 0.15, h], q * 2, q * 2, post);
      s.cyl(x + e, y0 + 0.15, 0, 0.24, 0.25, 0.2, 6, m.stone);
    }
    s.box(x0, y0, h - 0.25, x1, y0 + 0.28, h, post);
    s.mass(x0, y0, 0, x1, y1, h);
    s.quad(
      [x0 + K, y1 - K - 0.02, 0],
      [x1 - K, y1 - K - 0.02, 0],
      [x1 - K, y1 - K - 0.02, h],
      [x0 + K, y1 - K - 0.02, h],
      m.dark,
    );
    pitch(c, { x0, y0, x1, y1, h }, R);
    return { x0, y0, x1, y1, h, F: [] };
  } // back and end walls, posts in front
  const B = block(c, x0, y0, x1, y1, h, 1, { wall: W, blank: 1 }),
    f = B.F[face],
    n = Math.max(2, Math.round(f.W / 3));
  pitch(c, B, { ...R, vents: o.vents ?? 0, vs: 0.4 });
  for (let i = 0; i < n; i++) {
    const u = (f.W * (i + 0.5)) / n;
    if (i % 2 === (o.off ?? 0)) {
      f.box(u - 0.75, 0, u + 0.75, 2.25, 0, 0.05, m.trim);
      f.box(u - 0.6, 0, u + 0.6, 1.1, 0.05, 0.12, leaf);
      f.box(u - 0.6, 1.15, u + 0.6, 2.12, 0.05, 0.1, c.busy ? m.dark : leaf);
      if (c.busy) f.box(u + 0.6, 1.15, u + 1.7, 2.1, 0.05, 0.12, leaf);
    } else {
      f.box(u - 0.55, 1.1, u + 0.55, 1.85, 0, 0.06, m.trim);
      f.quad([u - 0.42, 1.2, 0.08], [u + 0.42, 1.2, 0.08], [u + 0.42, 1.75, 0.08], [u - 0.42, 1.75, 0.08], m.dark);
    }
  }
  if (o.loft)
    for (const u of [f.W * 0.3, f.W * 0.72]) {
      f.box(u - 0.65, h - 1.05, u + 0.65, h + 0.5, 0, 0.16, leaf);
      f.quad(
        [u - 0.95, h + 0.45, 0.3],
        [u, h + 1.25, 0.3],
        [u, h + 1.25, -1.2],
        [u - 0.95, h + 0.45, -1.2],
        mat ?? m.shingle,
      );
      f.quad(
        [u + 0.95, h + 0.45, 0.3],
        [u, h + 1.25, 0.3],
        [u, h + 1.25, -1.2],
        [u + 0.95, h + 0.45, -1.2],
        mat ?? m.shingle,
      );
      f.tri([u - 0.65, h + 0.5, 0.16], [u + 0.65, h + 0.5, 0.16], [u, h + 1.12, 0.16], W);
    }
  return B;
}
function house(c, w, d, p, hm) {
  const { s, m, Y, r } = c,
    st = c.st,
    n0 = note(s),
    fl = p.floors ?? 2,
    fh = p.small ? 2.35 : p.low ? 2.45 : p.big ? 3.15 : 2.75,
    z = fl * fh,
    end = d > w,
    span = Math.min(w, d),
    rise = span * (hm ? 0.56 : p.big ? 0.36 : 0.45),
    B = block(c, 0, 0, w, d, z, fl, {
      bay: p.small ? 2.7 : 2.9,
      w: p.big ? 1.15 : 1,
      h: p.big ? 1.75 : p.small ? 1.05 : 1.4,
      sill: 0.85,
      div: 2,
      lintel: Y.of === 'cob' ? 0 : m.trim,
      quoin: Y.of === 'stone' || p.big ? m.trim : 0,
      eave: p.big ? m.trim : 0,
      on: end ? { 2: { blank: 1 } } : { 1: { blank: 1 }, 3: { blank: 1 } },
    });
  const roof = pitch(c, B, {
    axis: end ? 'y' : 'x',
    rise,
    mat: hm,
    ridge: hm,
    th: hm ? 0.36 : 0.16,
    over: hm ? 0.5 : 0.32,
    hip: p.big ? [1, 1] : hm && r.chance(0.6) ? [0.5, 0.5] : 0,
    cope: Y.of === 'stone' && !p.joined ? m.trim : 0,
  });
  {
    const f = B.F[0],
      a = f.W / 2,
      L = c.s.material({
        type: 'rough',
        c: srgb(r.pick([0x3c5246, 0x4a3a30, 0x35505c, 0x5a3430, 0x8a8470])),
        dir: Math.PI / 2,
        board: 0.14,
        age: 0.3,
      });
    f.box(a - 0.95, 0, a + 0.95, 2.35, 0, 0.9, m.trim);
    f.quad([a - 1.2, 2.25, 1.2], [a, 3, 1.2], [a, 3, 0], [a - 1.2, 2.25, 0], hm ?? m.shingle);
    f.quad([a + 1.2, 2.25, 1.2], [a, 3, 1.2], [a, 3, 0], [a + 1.2, 2.25, 0], hm ?? m.shingle);
    f.tri([a - 0.95, 2.35, 0.92], [a + 0.95, 2.35, 0.92], [a, 2.95, 0.92], m.trim);
    f.box(a - 0.5, 0.2, a + 0.5, 2.12, 0.9, 0.96, L);
    f.box(a - 0.7, 0, a + 0.7, 0.18, 0.9, 1.35, m.stone);
    if (p.big)
      for (const u of [f.W * 0.2, f.W * 0.8]) {
        f.box(u - 1.1, 0, u + 1.1, 2.75, 0, 0.75, m.trim);
        f.box(u - 0.9, 0.8, u + 0.9, 2.45, 0.75, 0.79, m.glass);
        f.box(u - 0.05, 0.8, u + 0.05, 2.45, 0.79, 0.84, m.white);
      }
  }
  const ends = p.ends === 0 ? [0] : p.small ? [1] : [0, 1];
  for (const e of ends) {
    const x = end ? w / 2 : p.big ? w * (e ? 0.7 : 0.3) : e ? w - 0.9 : 0.9,
      y = end ? (e ? d - 1 : 1) : d / 2,
      top = z + rise + (p.small ? 0.8 : 1.1);
    pots(c, x, y, z + rise * 0.55, top, 0.8, p.small ? 1 : 2, end ? 'x' : 'y');
    if (c.kept && e === ends[0]) c.smoke.push([x, y, top + 0.6, 0.25]);
  } // people live here whether or not there is work
  if (p.wing) {
    const x0 = w * 0.5,
      x1 = w - 0.4,
      D = 4.6,
      R = block(c, x0, d, x1, d + D, fh + 0.2, 1, { bay: 2.6, w: 0.9, h: 1.1 });
    pitch(c, R, { axis: 'y', rise: (x1 - x0) * 0.4, mat: hm, ridge: hm, th: hm ? 0.3 : 0.16 });
  } else if ((!p.joined && !p.small) || p.dairy) {
    const a = w * 0.45,
      b = w - 0.3,
      D = p.dairy ? 4.2 : 3.2,
      k = block(c, a, d, b, d + D, 2.4, 1, { bay: 2.6, w: 0.9, h: 1 }),
      q = p.dairy ? m.shingle : (hm ?? m.shingle);
    s.quad([a - 0.2, k.y1 + 0.3, 2.3], [b + 0.2, k.y1 + 0.3, 2.3], [b + 0.2, d, 4.3], [a - 0.2, d, 4.3], q);
    s.quad(
      [a - 0.2, k.y1 + 0.3, 2.16],
      [b + 0.2, k.y1 + 0.3, 2.16],
      [b + 0.2, k.y1 + 0.3, 2.3],
      [a - 0.2, k.y1 + 0.3, 2.3],
      m.under,
    );
    for (const x of [a, b]) s.tri([x, d, 2.4], [x, k.y1, 2.4], [x, d, 4.15], m.wall);
    if (p.dairy) louvre(c, (a + b) / 2, d + D * 0.5, 3.2, 0.5, 0.8, m.shingle);
  }
  if (c.T) {
    const years = st.years;
    st.years = c.T;
    st.walls = [
      {
        box: [0, 0, w, d],
        z,
        axis: end ? 'y' : 'x',
        rise,
        wall: Y.wall,
        kit: 'farmhouse',
        much: 1.2,
        ...(p.joined ? { sides: [0, 2, 3] } : {}),
      },
    ];
    clothe(s, n0[0], st, n0[1]);
    st.walls = null;
    st.years = years;
  }
  return { ...B, roof, top: z + rise };
}
// A hay barn or a covered yard: posts, bent ribs and purlins, and a round roof put up sheet by sheet as it was in life,
// each .66 m wide and some 2 m long, bent to the curve, lapped over the one below and over its neighbour.
// full: hay, 0 to 1; undefined for a covered yard. hex: what the iron was painted, or bare zinc. worn: 0 new and neat,
// 1 old: the bays have sunk between the ribs, sheets have lifted, slipped, been changed for others or are gone.
const noise1 = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    S1 = t => t * t * (3 - 2 * t),
    u = S1(x - i),
    v = S1(y - j);
  return (
    (odds(i, j) * (1 - u) + odds(i + 1, j) * u) * (1 - v) + (odds(i, j + 1) * (1 - u) + odds(i + 1, j + 1) * u) * v
  );
};
// the iron shader of ../buildings/facing.mjs knows a curve: then the sheets are lit round, and rust by their own laps
const BENT = FACING.includes('bentIron');
function iron(c, w, d, h, full, hex, worn = 0.5) {
  const { s, m } = c,
    far = s.thin > 0.1,
    key = Math.round(w * 13 + d * 7) + c.life.length,
    o = (...k) => odds(key, ...k),
    n = Math.max(3, Math.round(w / 4)),
    over = 0.42,
    half = d / 2 + over,
    rise = d * 0.27,
    R = (half * half + rise * rise) / 2 / rise,
    th = Math.asin(Math.min(1, half / R)),
    L = 2 * th * R,
    cz = h + rise - R,
    wood = (a, x = {}) =>
      s.material({
        type: 'rough',
        c: srgb(worn > 0.45 ? 0x54463a : 0x5a3a30),
        board: 0,
        axis: a,
        age: 0.5 + 0.4 * worn,
        real: 1,
        ...x,
      });
  // How far the roof has gone down at x: least at a rib, most in the middle of a bay, and more toward the crown; and a
  // long uneven wave over all of it.
  const drop = (x, v) => {
    const k = (x / w) * n,
      f = k - Math.floor(k),
      b = Math.max(0, Math.min(n - 1, Math.floor(k)));
    return (
      ((0.02 + 0.13 * worn * (0.4 + 0.9 * o(b, 'bay'))) * Math.sin(Math.PI * Math.max(0, Math.min(1, f))) +
        0.07 * worn * (Math.sin(x * 0.55 + key) * 0.5 + 0.5)) *
      (0.45 + 0.55 * Math.cos((v - 0.5) * Math.PI))
    );
  };
  // A point of the roof: x along it, v up the curve from the front eave (0) to the back one (1), out above it.
  const at = (x, v, out = 0) => {
    const t = (v - 0.5) * 2 * th;
    return [x, d / 2 + Math.sin(t) * (R + out), cz + Math.cos(t) * (R + out) - drop(x, v)];
  };
  const P1 = wood([0, 0, 1]),
    P2 = wood([1, 0, 0]),
    P3 = wood([0, 1, 0]);
  for (let i = 0; i <= n; i++) {
    const x = (w * i) / n;
    for (const [y, sd] of [
      [0.05, 1],
      [d - 0.05, -1],
    ]) {
      const e = (o(i, y, 'lean') - 0.5) * 0.14 * worn;
      strut(s, [x + e, y - e * 0.5, 0], [x, y, h + 0.06], 0.17, 0.17, P1);
      if (!far) {
        s.cyl(x + e, y - e * 0.5, 0, 0.24, 0.16, 0.2, 6, m.stone);
        if (i < n) strut(s, [x, y, h - 0.8], [x + 0.75, y, h - 0.04], 0.09, 0.09, P2);
        strut(s, [x, y, h - 0.75], [x, y + sd * 0.8, h + 0.3], 0.09, 0.09, P3);
      }
    }
    const N = far ? 5 : 10;
    for (let j = 0; j < N; j++)
      strut(s, at(x, 0.04 + (0.92 * j) / N, -0.19), at(x, 0.04 + (0.92 * (j + 1)) / N, -0.19), 0.09, 0.12, P3);
    if (!far) strut(s, [x, 0.1, h + 0.03], [x, d - 0.1, h - 0.03], 0.05, 0.05, m.iron);
  }
  const pur = far ? 3 : Math.max(5, Math.round(L / 1.5));
  for (let i = 0; i <= pur; i++) {
    const v = 0.03 + (0.94 * i) / pur;
    for (let b = 0; b < n; b++) {
      const a = (w * b) / n - (b ? 0 : 0.32),
        e = (w * (b + 1)) / n + (b < n - 1 ? 0 : 0.32),
        q = (a + e) / 2;
      strut(s, at(a, v, -0.09), at(q, v, -0.09), 0.08, 0.09, P2);
      strut(s, at(q, v, -0.09), at(e, v, -0.09), 0.08, 0.09, P2);
    }
  }
  // The iron. Colours: what it was painted, gone different ways; bare zinc for the sheets put on since.
  // A roof is calm: one load of iron, three close tones of it. Rust is the shader's work, from the laps and the nails
  // down. Only an old roof has had a sheet or two changed, or lost one.
  const x0 = -0.36,
    x1 = w + 0.36,
    wide = far ? 2.2 : 0.66,
    C = Math.round((x1 - x0) / wide),
    cw = (x1 - x0) / C,
    rows = far ? 3 : Math.max(3, Math.round(L / 2)),
    seg = far ? 2 : 3,
    q0 = s.n,
    every = L / rows,
    coat = (c, age, x = {}) =>
      s.material({
        type: 'corr',
        c,
        age,
        axis: [1, 0, 0],
        real: 1,
        ...(BENT ? { bend: R, laps: [(rows & 1 ? every / 2 : every) + 0.15, every], old: 0.5 * worn } : {}),
        ...x,
      });
  const aged = BENT ? 0.1 + 0.4 * worn : 0.06 + 0.2 * worn,
    paint = [1, 0.94, 1.05].map(f =>
      coat(
        srgb(hex).map(v => v * f),
        aged,
      ),
    ),
    zinc = coat(srgb(0x84888a), 0.1 + 0.2 * worn),
    rot = coat(srgb(0x6c5a4c), 0.5),
    below = s.material({ type: 'corr', c: srgb(0x4a4440), age: 0.3 + 0.3 * worn, real: 1 }),
    edge = s.material({ type: 'rough', c: srgb(0x3e342c), board: 0, axis: [1, 0, 0], age: 0.8, real: 1 }),
    grey = Math.abs(((hex >> 16) & 255) - (hex & 255)) < 30;
  const some = (name, n) => new Set(far ? [] : Array.from({ length: n }, (_, k) => Math.floor(o(name, k) * C * rows))),
    swapped = some('new', worn > 0.65 ? 2 : worn > 0.4 ? 1 : 0),
    lost = some('gone', worn > 0.7 ? 1 : 0),
    slid = some('slip', worn > 0.75 ? 2 : worn > 0.45 ? 1 : 0),
    loose = some('lift', worn > 0.75 ? 2 : worn > 0.45 ? 1 : 0);
  for (let i = 0; i < C; i++)
    for (let j = 0; j < rows; j++) {
      const k = i * rows + j,
        crown = Math.abs((j + 0.5) / rows - 0.5) < 0.5 / rows,
        up = (j + 0.5) / rows < 0.5 ? 1 : -1,
        out0 = far ? 0 : crown ? 0.05 : 0.012 + 0.012 * (i & 1),
        slip = slid.has(k) ? 0.08 + 0.16 * o(i, j, 'slip') : 0,
        lift = loose.has(k) ? 0.05 + 0.08 * o(i, j, 'lift') : 0,
        skew = far ? 0 : (o(i, j, 'skew') - 0.5) * (0.03 + 0.05 * worn) + slip * (o(i, j, 'way') - 0.5) * 0.2;
      if (lost.has(k)) continue;
      const tone = o(i, j, 'coat'),
        mat = swapped.has(k) ? (grey ? rot : zinc) : paint[tone < 0.62 ? 0 : tone < 0.84 ? 1 : 2],
        sd = o(i, j, 'sheet'),
        jag = far ? 0 : (o(i, j, 'jag') - 0.5) * (0.02 + 0.05 * worn);
      // Up the curve: v from its lower edge to its upper, the lower edge lapping .15 m over the sheet below (on the
      // eave: hanging out by a little more or less).
      const len = 1 / rows,
        lap = far ? 0 : 0.15 / L,
        low = up > 0 ? j * len : (j + 1) * len,
        v0 = low - up * (lap * (j === 0 || j === rows - 1 ? 0.3 : 1) + (jag + slip) / L) - (crown ? 0 : 0),
        v1 = crown ? low + up * (len + lap) : low + up * len,
        side = far ? 0 : 0.045,
        a = x0 + i * cw - side * (i ? 1 : 0) + (i ? 0 : (o(j, 'gable') - 0.5) * (0.06 + 0.16 * worn)),
        b = x0 + (i + 1) * cw + (i < C - 1 ? side * 0.4 : (o(j, 'gable', 2) - 0.5) * (0.06 + 0.16 * worn)),
        g = [];
      for (let t = 0; t <= seg; t++) {
        const f = t / seg,
          v = v0 + (v1 - v0) * f,
          e = out0 + (1 - f) * 0.022,
          q = lift * (1 - f) ** 2;
        g.push([
          at(a + skew * (1 - f), v, e + q * (o(i, j, 'corner') < 0.5 ? 1 : 0.15)),
          at(b + skew * (1 - f), v, e + q * (o(i, j, 'corner') < 0.5 ? 0.15 : 1)),
        ]);
      }
      for (let t = 0; t < seg; t++) {
        const [p, q] = g[t],
          [u, z] = g[t + 1];
        up > 0 ? s.quad2(p, q, z, u, mat, sd) : s.quad2(q, p, u, z, mat, sd);
      }
      if (!far && (j === 0 || j === rows - 1 || lift || slip)) {
        const [p, q] = g[0],
          z = v => [v[0], v[1], v[2] - 0.035];
        up > 0 ? s.quad2(z(p), z(q), q, p, edge, sd) : s.quad2(z(q), z(p), p, q, edge, sd);
      } // the cut edge, seen from below the eave
      if (!far && (i === 0 || i === C - 1))
        for (let t = 0; t < seg; t++) {
          const e = i ? 1 : 0,
            p = g[t][e],
            q = g[t + 1][e],
            z = v => [v[0], v[1], v[2] - 0.05];
          s.quad2(z(p), z(q), q, p, edge, sd);
        }
    }
  if (BENT) s.smooth(q0, 60);
  {
    const N = far ? 4 : rows * 2,
      K = far ? 1 : 4;
    for (let b = 0; b < n * K; b++)
      for (let j = 0; j < N; j++) {
        const a = b ? (w * b) / n / K : x0 + 0.06,
          e = b < n * K - 1 ? (w * (b + 1)) / n / K : x1 - 0.06,
          lo = 0.012,
          u = lo + ((1 - 2 * lo) * j) / N,
          z = lo + ((1 - 2 * lo) * (j + 1)) / N;
        if (lost.has(Math.floor(((a + e) / 2 - x0) / cw) * rows + Math.floor(((j + 0.5) / N) * rows))) continue;
        s.quad2(at(a, z, -0.045), at(e, z, -0.045), at(e, u, -0.045), at(a, u, -0.045), below);
      }
  } // the same iron from below: it goes down with the sheets, and has a hole where one is gone
  // A gable boarded with upright sheets against the weather, down to about head height, no two of a length.
  const side = paint
    .slice(0, 2)
    .map(k => s.material({ ...s.mats[k], axis: undefined, bend: undefined, laps: undefined }));
  if (full !== undefined)
    for (const x of o('gables') < 0.5 ? [0] : [0, w])
      for (let i = 0, N = Math.round(d / 0.66); i < N; i++) {
        if (o(i, x, 'gone') < 0.05 * worn) continue;
        const y0 = (d * i) / N - 0.02,
          y1 = (d * (i + 1)) / N + 0.02,
          v = y => 0.5 + Math.asin(Math.max(-1, Math.min(1, (y - d / 2) / R))) / th / 2,
          t0 = at(x, v(y0), -0.04)[2],
          t1 = at(x, v(y1), -0.04)[2],
          z = h - 0.5 - 0.5 * o(i, x, 'hang'),
          e = (x ? 1 : -1) * (0.03 + 0.02 * (i & 1)),
          M1 = side[+(o(i, x, 'coat') > 0.7)],
          Q = [
            [x + e, y0, z],
            [x + e, y1, z + (o(i, x) - 0.5) * 0.08],
            [x + e, y1, t1],
            [x + e, y0, t0],
          ];
        x ? s.quad2(...Q, M1, o(i, x, 's')) : s.quad2(Q[1], Q[0], Q[3], Q[2], M1, o(i, x, 's'));
      }
  // Hay, bay by bay, as it was forked in and as it is cut out again with a hay knife: a foot that spreads, sides that
  // belly out and hang over, a top that has sunk away from the roof, and in the bay being used a face cut down in
  // steps.
  if (full !== undefined) {
    const H = hay(c),
      old = M(c, 'hay old', {
        type: 'heap',
        c: srgb(0x7c724a),
        c2: srgb(0x5c563a),
        size: 0.065,
        long: 1,
        age: 0.8,
        plant: 1,
      }),
      X = far ? 2 : 6,
      F = far ? 2 : 6,
      V = far ? 2 : 5;
    for (let i = 0; i < n; i++) {
      const k = Math.max(0, Math.min(1, full * n - i));
      if (k < 0.1) continue;
      const q = s.n,
        a = (w * i) / n + 0.02,
        b = (w * (i + 1)) / n - 0.02,
        z = 0.8 + (h - 1.1) * k * (0.72 + 0.28 * o(i, 'high')),
        wob = (u, f, sd) =>
          0.34 * (noise1(u * 3.1 + i * 2 + sd * 5, f * 3.3) - 0.5) + 0.3 * (noise1(u * 7 + sd * 9 + i, f * 8) - 0.5),
        top = (u, v) =>
          z +
          0.55 * Math.sin(v * Math.PI) * (0.6 + 0.5 * noise1(u * 2 + i, v * 2)) +
          0.5 * (noise1(u * 4 + i * 3, v * 4 + key) - 0.5),
        cutIn = k < 1 ? 0.9 * (1 - k) : 0;
      // f: 0 at the ground, 1 at the top. How far the side stands in from the line of the posts.
      const inset = f => 0.5 - 0.42 * (1 - f) ** 3 - 0.2 * Math.sin(Math.min(1, f * 1.15) * Math.PI),
        side = (u, f, sd) => {
          const y = inset(f) - wob(u, f, sd) * (0.3 + 0.7 * Math.min(1, f * 3)),
            t = top(u, sd ? 1 : 0);
          return [a + (b - a) * u, sd ? d - Math.max(0.04, y) : Math.max(0.04, y), f ? f * t : -0.4];
        };
      for (const sd of [0, 1])
        for (let u = 0; u < X; u++)
          for (let f = 0; f < F; f++) {
            const P = [
              side(u / X, f / F, sd),
              side((u + 1) / X, f / F, sd),
              side((u + 1) / X, (f + 1) / F, sd),
              side(u / X, (f + 1) / F, sd),
            ];
            sd ? s.quad2(P[1], P[0], P[3], P[2], f < 2 ? old : H) : s.quad2(...P, f < 2 ? old : H);
          }
      for (const e of [0, 1]) {
        if ((e === 0 && i > 0) || (e === 1 && i < n - 1 && full * n - i - 1 >= 0.1)) continue;
        const g = (v, f) => {
          const p = side(e, f, 0),
            r = side(e, f, 1),
            step = e && cutIn ? ((cutIn * Math.floor(f * 3)) / 3) * (b - a) * 0.5 : 0;
          return [
            (e ? b : a) + (e ? -1 : 1) * (inset(f) * 0.7 - 0.5 * wob(v, f, 3) + step),
            p[1] + (r[1] - p[1]) * v,
            f ? f * top(e, v) : -0.4,
          ];
        };
        for (let v = 0; v < V; v++)
          for (let f = 0; f < F; f++) {
            const P = [g(v / V, f / F), g((v + 1) / V, f / F), g((v + 1) / V, (f + 1) / F), g(v / V, (f + 1) / F)];
            e ? s.quad2(...P, f < 2 ? old : H) : s.quad2(P[1], P[0], P[3], P[2], f < 2 ? old : H);
          }
      }
      const lid = (u, v) => {
        const p = side(u, 1, 0),
          r = side(u, 1, 1);
        return [p[0], p[1] + (r[1] - p[1]) * v, top(u, v)];
      };
      for (let u = 0; u < X; u++)
        for (let v = 0; v < V; v++)
          s.quad2(
            lid(u / X, v / V),
            lid((u + 1) / X, v / V),
            lid((u + 1) / X, (v + 1) / V),
            lid(u / X, (v + 1) / V),
            H,
          );
      s.smooth(q, 55);
      if (!far)
        for (let j = 0; j < 7; j++) {
          const sd = o(i, j, 'w') < 0.5 ? 0 : 1,
            x = a + (b - a) * o(i, j, 'wx'),
            y = sd ? d + 0.1 + 0.5 * o(i, j) : -0.1 - 0.5 * o(i, j),
            e = 0.16 + 0.22 * o(j, i),
            m0 = s.n;
          for (let t = 0; t < 6; t++) {
            const g = t => [
              x + Math.cos((t / 6) * T) * e * 1.5 * (0.7 + 0.6 * o(i, j, t % 6)),
              y + Math.sin((t / 6) * T) * e,
              0.02,
            ];
            s.tri(g(t), g(t + 1), [x, y, e * 0.45], H);
          }
          s.smooth(m0, 80);
        }
    }
  }
  // What keeps the roof stiff on uneven ground (turn() in lots.mjs makes a foundation of it) lies well inside, under a
  // bed of old litter.
  s.mass(0, 0.4, full === undefined ? h : 1.5, w, d - 0.4, h);
  if (full !== undefined) {
    s.mass(0.9, 0.9, 0, w - 0.9, d - 0.9, 0.1);
    const Z = M(c, 'floor', {
        type: 'heap',
        c: srgb(0x6e6446),
        c2: srgb(0x4a4030),
        size: 0.06,
        long: 1,
        age: 0.9,
        plant: 1,
      }),
      q = s.n,
      nx = far ? 3 : Math.round(w / 1.2),
      ny = far ? 2 : 7,
      e = (i, j) => Math.min(i, j, nx - i, ny - j),
      p = (i, j) => {
        const b = e(i, j) === 0,
          k = b ? 0.25 + 0.4 * o(i, j, 'litter') : 0;
        return [
          i === 0 ? k : i === nx ? w - k : 0.7 + ((w - 1.4) * (i - 1)) / (nx - 2),
          j === 0 ? k : j === ny ? d - k : 0.7 + ((d - 1.4) * (j - 1)) / (ny - 2),
          b ? -0.5 : 0.1 + 0.05 * o(i, j, 'high'),
        ];
      };
    if (nx > 3 && ny > 3) {
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) s.quad2(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), Z);
      s.smooth(q, 80);
    }
  }
  {
    const A = at(0, 0.25),
      B = at(w, 0.75),
      z = Math.min(A[2], B[2]);
    s.mass(0, Math.min(A[1], B[1]), h, w, Math.max(A[1], B[1]), z);
  }
  return h + rise;
}

// ---- What stands about. Round things are lit round, nothing is quite level.
// Ricks: hay or corn, bellied over a narrower foot, thatched against the winter with a fringe that hangs over. Stands
// about (0, 0), long along x. k: size.
function rick(c, round, k = 1, cut = 0) {
  const { s, m } = c,
    H = hay(c),
    S = straw(c),
    light = s.thin,
    n0 = s.n,
    key = (c.ricks = (c.ricks || 0) + 1),
    wob = (a, z) => 1 + 0.05 * Math.sin(a * 2 + key) + 0.035 * Math.sin(a * 5 + z * 2 + key * 3);
  const n = light ? 8 : round ? 14 : 18,
    R = round ? 2.2 * k : 0,
    A = 3.5 * k,
    B = 2 * k,
    at = (a, q, z) => {
      const c1 = Math.cos(a),
        s1 = Math.sin(a),
        v = q * wob(a, z);
      if (round) return [c1 * R * v, s1 * R * v, z];
      const e = 0.62,
        X = Math.sign(c1) * Math.abs(c1) ** e,
        Y = Math.sign(s1) * Math.abs(s1) ** e;
      return [X * A * (1 + (v - 1) * 0.6), Y * B * v, z];
    }; // a long rick is a rounded oblong
  const he = (round ? 2.7 : 2.5) * k,
    top = (round ? 5.4 : 4.7) * k,
    body = [
      [0.35, 0.84],
      [he * 0.5, 0.96],
      [he, 1.08],
    ],
    roof = round
      ? [
          [he - 0.16, 1.2],
          [he + 0.55 * k, 1.02],
          [he + 1.5 * k, 0.62],
          [top - 0.35 * k, 0.2],
        ]
      : [
          [he - 0.14, 1.2],
          [he + 0.6 * k, 0.98],
          [he + 1.4 * k, 0.56],
          [top, 0.14],
        ];
  const skin = (L, mat) => {
    const q = s.n;
    for (let j = 0; j < L.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * T,
          b = ((i + 1) / n) * T,
          [z0, q0] = L[j],
          [z1, q1] = L[j + 1],
          drop = (t, z, r0) => (j === 0 && mat === S ? z - 0.1 * odds(key, Math.round(t * 9)) : z);
        const f = (t, r0, z) => {
          const p = at(t, r0, z);
          if (!round && L === roof && r0 < 1.1) p[0] = Math.sign(p[0]) * Math.min(Math.abs(p[0]), A * (0.5 + 0.5 * r0));
          return p;
        };
        s.quad2(f(a, q0, drop(a, z0)), f(b, q0, drop(b % T, z0)), f(b, q1, z1), f(a, q1, z1), mat);
      }
    s.smooth(q, 80);
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * T,
      p = at(a, 0.72, 0);
    s.cyl(p[0], p[1], -0.3, 0.2, 0.8, 0.16, 6, m.stone);
  }
  skin(body, H);
  skin(roof, S);
  {
    const q = s.n,
      L = roof.at(-1);
    if (round) {
      for (let i = 0; i < n; i++)
        s.tri(at((i / n) * T, L[1], L[0]), at(((i + 1) / n) * T, L[1], L[0]), [0, 0, top + 0.12], S);
      s.cyl(0, 0, top, 0.1, top + 0.42, 0.16, 6, S);
    } else {
      const e = A * 0.56;
      s.quad2([-e, -0.3 * k, L[0]], [e, -0.3 * k, L[0]], [e, 0, L[0] + 0.2], [-e, 0, L[0] + 0.2], S);
      s.quad2([e, 0.3 * k, L[0]], [-e, 0.3 * k, L[0]], [-e, 0, L[0] + 0.2], [e, 0, L[0] + 0.2], S);
      for (const g of [-1, 1]) s.tri([g * e, -0.3 * k, L[0]], [g * e, 0.3 * k, L[0]], [g * e, 0, L[0] + 0.2], S);
    }
    s.smooth(q, 80);
  }
  if (!light) {
    const rope = M(c, 'rope', { type: 'plain', c: srgb(0x7a6840), age: 0.5 }),
      N = round ? 7 : 8;
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * T;
      let p = null;
      for (const [z, q] of roof) {
        const v = at(a, q + 0.02, z + 0.03);
        if (p) strut(s, p, v, 0.035, 0.035, rope);
        p = v;
      }
    }
    if (odds(key, 'ladder') < 0.45) {
      const a = round ? 0.6 : T * 0.78,
        f = at(a, 1.75, 0),
        g = at(a, 1.02, he + 0.5),
        t = [-Math.sin(a) * 0.22, Math.cos(a) * 0.22],
        L = boards(c, 0x9c8a68, 0, 0);
      for (const e of [-1, 1])
        strut(s, [f[0] + t[0] * e, f[1] + t[1] * e, 0], [g[0] + t[0] * e, g[1] + t[1] * e, g[2]], 0.06, 0.06, L);
      for (let i = 1; i < 9; i++) {
        const q = i / 9,
          x = f.map((v, j) => v + (g[j] - v) * q);
        strut(s, [x[0] - t[0], x[1] - t[1], x[2]], [x[0] + t[0], x[1] + t[1], x[2]], 0.04, 0.04, L);
      }
    }
  }
  {
    const a = round ? R : A,
      b = round ? R : B;
    s.mass(-a * 0.8, -b * 0.8, 1.5, a * 0.8, b * 0.8, he + 0.6);
    s.mass(-a * 0.42, -b * 0.42, 0, a * 0.42, b * 0.42, 0.3);
  }
  return n0; // the lower one is its foot, out of sight between the staddles
}
// The dung heap: thrown up with forks against its own steep sides, trodden on top, older and darker below, this week's
// straw on one shoulder, and forkfuls that fell short.
function mound(c, x, y, A, B, h, mat) {
  const { s, W, D } = c,
    far = s.thin > 0.1,
    n = far ? 9 : 22,
    k = odds(x, y, 'mound') * 9,
    cl = (v, m) => Math.max(0.05, Math.min(m - 0.05, v)),
    S = straw(c),
    fresh = M(c, 'litter', { type: 'heap', c: srgb(0x7c6a42), c2: srgb(0x4a3a26), size: 0.09, long: 1, age: 0.6 }),
    at = (i, r, z, l) => {
      const a = ((i % n) / n) * T,
        C = Math.cos(a),
        N = Math.sin(a),
        e =
          r *
          (1 +
            0.1 * Math.sin(a * 2 + k) +
            0.08 * Math.sin(a * 5 + k * 2) +
            (l ? 0.16 : 0.26) * (odds(i % n, k, l, 'out') - 0.5)),
        u = Math.sign(C) * Math.abs(C) ** 0.72,
        v = Math.sign(N) * Math.abs(N) ** 0.72;
      return [
        cl(x + u * A * e, W),
        cl(y + v * B * e, D),
        Math.max(0.02, z + (l ? 0.16 * h * (odds(i % n, k, l) - 0.5) : 0) + 0.16 * h * Math.cos(a - k)),
      ];
    };
  const L = far
      ? [
          [1.1, 0.02],
          [0.92, h * 0.6],
          [0.55, h],
        ]
      : [
          [1.2, 0.02],
          [1.04, h * 0.22],
          [0.95, h * 0.55],
          [0.8, h * 0.88],
          [0.52, h * 1.02],
          [0.24, h * 0.98],
        ],
    q = s.n,
    side = i => Math.cos((i / n) * T - k) > 0.35;
  for (let l = 0; l < L.length - 1; l++)
    for (let i = 0; i < n; i++)
      s.quad2(
        at(i, ...L[l], l),
        at(i + 1, ...L[l], l),
        at(i + 1, ...L[l + 1], l + 1),
        at(i, ...L[l + 1], l + 1),
        !far && l > 1 && side(i) ? fresh : mat,
      );
  const z = L.at(-1);
  for (let i = 0; i < n; i++)
    s.tri(at(i, ...z, L.length - 1), at(i + 1, ...z, L.length - 1), [x, y, h * 1.0], !far && side(i) ? fresh : mat);
  s.smooth(q, 62);
  if (far) return;
  for (let i = 0; i < 22; i++) {
    const a = T * odds(i, k, 'lump'),
      out = i < 14,
      r = out ? 1.12 + 0.5 * odds(k, i) ** 2 : 0.5 + 0.4 * odds(k, i),
      X = x + Math.cos(a) * A * r,
      Y = y + Math.sin(a) * B * r,
      e = 0.1 + 0.2 * odds(i, 'size', k),
      z0 = out ? 0.02 : h * (r < 0.8 ? 0.95 : 0.7),
      g = s.n;
    if (X < e * 1.6 || Y < e * 1.6 || X > W - e * 1.6 || Y > D - e * 1.6) continue;
    const p = (j, f, zz) => {
      const b = (j / 6) * T,
        w = e * f * (0.75 + 0.5 * odds(i, j % 6, k));
      return [X + Math.cos(b) * w * 1.3, Y + Math.sin(b) * w, z0 + zz];
    };
    for (let j = 0; j < 6; j++) {
      s.quad2(p(j, 1.15, 0), p(j + 1, 1.15, 0), p(j + 1, 0.7, e * 0.55), p(j, 0.7, e * 0.55), i % 3 ? mat : fresh);
      s.tri(p(j, 0.7, e * 0.55), p(j + 1, 0.7, e * 0.55), [X, Y, z0 + e * 0.75], i % 3 ? mat : fresh);
    }
    s.smooth(g, 75);
  }
  {
    const a = k * 1.7,
      p = [x + Math.cos(a) * A * 0.75, y + Math.sin(a) * B * 0.75],
      w = boards(c, 0x8a7456, 0, 0);
    strut(s, [...p, h * 0.75], [p[0] + 0.35, p[1] + 0.2, h * 0.75 + 1.35], 0.045, 0.045, w);
    for (const e of [-0.09, 0, 0.09])
      strut(
        s,
        [p[0] + e, p[1], h * 0.75 + 0.05],
        [p[0] + e - 0.03, p[1] - 0.02, h * 0.75 - 0.3],
        0.025,
        0.025,
        c.m.iron,
      );
    const b = a + 2.2,
      f = [x + Math.cos(b) * A * 1.45, y + Math.sin(b) * B * 1.45];
    if (f[0] > 1 && f[1] > 1 && f[0] < W - 1 && f[1] < D - 1)
      strut(s, [...f, 0.06], [x + Math.cos(b) * A * 0.72, y + Math.sin(b) * B * 0.72, h * 0.95], 0.26, 0.05, w);
  } // a fork left standing in it, and the plank for the barrow
}
// Beasts are Life's own models standing still, so the yard's cow is the one that walks in the live view. rot: quarter
// turns, as Life's notes have it; each stands a little askew.
const stand = (c, kind, x, y, a) =>
  still(c.s, kind, { x, y, a, seed: 1 + Math.floor(odds(x, y, kind) * 9999), level: c.s.thin > 0.2 ? 2 : 1 });
const cow = (c, x, y, rot) =>
    moving(c, 'beasts', [x, y, 0, rot], { kind: 'cow' }, () =>
      stand(c, 'cow', x, y, (rot * Math.PI) / 2 + (odds(y, x, 'askew') - 0.5) * 0.9),
    ),
  sheep = (c, x, y, a) => c.s.thin > 0.3 || stand(c, 'sheep', x, y, a);
// A loaded dray, with its horse in the shafts or without.
const dray = (c, x, y, rot, load, hex) => {
  const { s } = c,
    led = c.busy && c.q.chance(0.3 + 0.6 * c.work);
  return moving(c, 'carts', [x, y, 0, rot], { load: s.mats[load].c, dray: 1, led }, () => {
    cart(c, x, y, rot, load, { dray: 1, hex, horse: false });
    if (led) {
      s.push(x, y, 0, rot);
      stand(c, 'shire', 3.4, 0, 0);
      s.pop();
    }
  });
};
function pig(c, x, y, a) {
  const { s } = c;
  if (s.thin > 0.3) return;
  const F = M(c, 'pig', { type: 'hide', c: srgb(0xb08a78), c2: srgb(0x4c403a), patches: 0.25, round: 1 }),
    C = Math.cos(a),
    S = Math.sin(a),
    at = (u, v, z) => [x + u * C - v * S, y + u * S + v * C, z],
    L = [
      [-0.62, 0.08],
      [-0.5, 0.24],
      [0.1, 0.28],
      [0.42, 0.22],
      [0.66, 0.13],
      [0.8, 0.08],
    ],
    q = s.n;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 7; j++) {
      const p = (k, t) => at(L[k][0], Math.cos(t) * L[k][1], 0.42 + Math.sin(t) * L[k][1]),
        t0 = (j / 7) * T,
        t1 = ((j + 1) / 7) * T;
      s.quad2(p(i, t0), p(i + 1, t0), p(i + 1, t1), p(i, t1), F);
    }
  s.smooth(q, 85);
  for (const u of [-0.4, 0.34]) for (const e of [-0.13, 0.13]) strut(s, at(u, e, 0.3), at(u, e, 0), 0.08, 0.08, F);
}
function hens(c, x, y, n) {
  const { s, q } = c;
  if (s.thin) return;
  const K = (c.m.hens ??= [0xd8d0be, 0x7c4a2c, 0x4a3a30].map(h =>
    s.material({ type: 'hide', c: srgb(h), round: 1, age: 0.3 }),
  ));
  for (let i = 0; i < n; i++) {
    const X = x + q.range(-2.5, 2.5),
      Y = y + q.range(-2, 2),
      k = q.pick(K),
      a = q.range(0, T);
    if (X < 1 || Y < 1 || X > c.W - 1 || Y > c.D - 1) continue;
    const C = Math.cos(a),
      S = Math.sin(a),
      at = (u, v, z) => [X + u * C - v * S, Y + u * S + v * C, z],
      L = [
        [-0.22, 0.03, 0.34],
        [-0.1, 0.1, 0.27],
        [0.08, 0.1, 0.25],
        [0.17, 0.04, 0.34],
        [0.2, 0.05, 0.44],
      ],
      n0 = s.n;
    for (let j = 0; j < 4; j++)
      for (let e = 0; e < 5; e++) {
        const p = (g, t) => at(L[g][0], Math.cos(t) * L[g][1], L[g][2] + Math.sin(t) * L[g][1]),
          t0 = (e / 5) * T,
          t1 = ((e + 1) / 5) * T;
        s.quad2(p(j, t0), p(j + 1, t0), p(j + 1, t1), p(j, t1), k);
      }
    s.smooth(n0, 85);
  }
}
const THINGS = {
  // each stands about (0, 0)
  cart: c => {
    cart(c, 0, 0, 0, 0, { horse: false, hex: c.q.pick([0x3c5a6c, 0x7c5034, 0x8a4a34]) });
  },
  roller: c => {
    const { s, m } = c,
      q = s.n;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * T,
        b = ((i + 1) / 12) * T,
        p = (t, u) => [u, Math.cos(t) * 0.42, 0.42 + Math.sin(t) * 0.42];
      s.quad2(p(a, -0.95), p(a, 0.95), p(b, 0.95), p(b, -0.95), m.stone);
    }
    s.smooth(q);
    for (let i = 1; i < 11; i++)
      for (const u of [-0.95, 0.95])
        s.tri(
          [u, 0.42, 0.42],
          [u, Math.cos((i / 12) * T) * 0.42, 0.42 + Math.sin((i / 12) * T) * 0.42],
          [u, Math.cos(((i + 1) / 12) * T) * 0.42, 0.42 + Math.sin(((i + 1) / 12) * T) * 0.42],
          m.stone,
        );
    const w = boards(c, 0x6c5c48, 0, 0);
    for (const u of [-1.05, 1.05]) strut(s, [u, -0.5, 0.46], [u, 0.5, 0.46], 0.1, 0.12, w);
    for (const e of [-0.5, 0.5]) strut(s, [-1.1, e, 0.5], [1.1, e, 0.5], 0.1, 0.1, w);
    for (const u of [-0.35, 0.35]) strut(s, [u, 0.5, 0.5], [u * 1.1, 2.7, 0.1], 0.09, 0.09, w);
  },
  plough: c => {
    const { s, m } = c,
      w = boards(c, 0x6c4a34, 0, 0);
    strut(s, [-1.2, 0, 0.5], [0.9, 0, 0.42], 0.1, 0.12, w);
    for (const e of [-1, 1]) strut(s, [0.5, 0, 0.4], [1.9, e * 0.32, 0.85], 0.06, 0.07, w);
    s.tri([-0.2, -0.1, 0], [0.55, 0.28, 0.02], [0.2, 0.02, 0.5], m.rust);
    s.tri([-0.2, -0.1, 0], [0.2, 0.02, 0.5], [-0.1, -0.06, 0.42], m.rust);
    wheel(s, -1.1, 0.2, 0.26, 0.26, 'y', m.iron, { n: 10, spokes: 4, sw: 0.04, w: 0.05, t: 0.05, hub: 0.1 });
  },
  harrow: c => {
    const { s, m } = c,
      w = boards(c, 0x74624a, 0, 0);
    for (let i = 0; i < 4; i++) strut(s, [-0.9, -0.75 + i * 0.5, 0.16], [0.9, -0.6 + i * 0.5, 0.16], 0.09, 0.09, w);
    for (let i = 0; i < 4; i++) strut(s, [-0.8 + i * 0.52, -0.9, 0.22], [-0.65 + i * 0.52, 1.05, 0.22], 0.08, 0.07, w);
    if (!s.thin)
      for (let i = 0; i < 12; i++)
        strut(
          s,
          [-0.8 + (i % 4) * 0.52, -0.7 + (i >> 2) * 0.6, 0.14],
          [-0.8 + (i % 4) * 0.52, -0.7 + (i >> 2) * 0.6, 0],
          0.035,
          0.035,
          m.iron,
        );
  },
  logs: c => {
    const { s } = c,
      B = bark(c),
      E = sawn(c),
      q = s.n;
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 5 - k; i++) {
        const R = 0.15 + 0.05 * odds(k, i, 'log'),
          y = (i + k * 0.5 - 2) * 0.36,
          z = k * 0.29,
          l = 1.1 + 0.25 * odds(i, k),
          n = s.thin ? 5 : 7;
        for (let j = 0; j < n; j++) {
          const a = (j / n) * T,
            b = ((j + 1) / n) * T,
            p = (t, u) => [u, y + Math.cos(t) * R, z + R + Math.sin(t) * R];
          s.quad2(p(a, -l), p(a, l), p(b, l), p(b, -l), B);
          for (const u of [-l, l]) s.tri([u, y, z + R], p(a, u), p(b, u), E);
        }
      }
    s.smooth(q, 60);
  },
  trough: c => {
    const { s, m } = c,
      w = 1.1,
      d = 0.42,
      h = 0.55,
      t = 0.12;
    for (const [a, b, e, f] of [
      [-w, -d, w, -d + t],
      [-w, d - t, w, d],
      [-w, -d, -w + t, d],
      [w - t, -d, w, d],
    ])
      s.box(a, b, 0, e, f, h, m.stone);
    s.quad(
      [-w + t, -d + t, h - 0.12],
      [w - t, -d + t, h - 0.12],
      [w - t, d - t, h - 0.12],
      [-w + t, d - t, h - 0.12],
      wet(c),
    );
    const w2 = boards(c, 0x5c4e3c, 0, 0);
    strut(s, [w + 0.3, 0, 0], [w + 0.3, 0, 1.35], 0.16, 0.16, w2);
    strut(s, [w + 0.3, 0, 1.15], [w - 0.1, 0, 1], 0.06, 0.06, m.iron);
    strut(s, [w + 0.3, 0.02, 1.2], [w + 0.62, 0.3, 0.7], 0.05, 0.05, m.iron);
  },
  hurdles: c => {
    const { s } = c,
      w = s.material({ type: 'wicker', c: srgb(0x8c744c), row: 0.09, age: 0.7 }),
      p = boards(c, 0x7c6848, 0, 0);
    for (let i = 0; i < 4; i++) {
      const y = i * 0.16,
        l = 0.5 + i * 0.12,
        x = i * 0.22 - 0.3;
      s.quad2([x - 0.9, y, 0.1], [x + 0.9, y, 0.1], [x + 0.9, y + l, 1.05], [x - 0.9, y + l, 1.05], w);
      s.quad2(
        [x + 0.9, y + 0.03, 0.1],
        [x - 0.9, y + 0.03, 0.1],
        [x - 0.9, y + l + 0.03, 1.05],
        [x + 0.9, y + l + 0.03, 1.05],
        w,
      );
      for (const e of [-0.88, 0.88]) strut(s, [x + e, y, 0], [x + e, y + l * 1.12, 1.2], 0.06, 0.06, p);
    }
  },
  barrels: c => {
    const { s } = c;
    for (const [x, y, k] of [
      [-0.5, 0, 1],
      [0.45, 0.2, 0.92],
      [0, 0.85, 0.8],
    ]) {
      const q = s.n,
        w = s.material({ type: 'rough', c: srgb(0x7a6244), board: 0.1, axis: [0, 0, 1], age: 0.6, round: 1 });
      s.cyl(x, y, 0, 0.32 * k, 0.5 * k, 0.4 * k, 9, w);
      s.cyl(x, y, 0.5 * k, 0.4 * k, 1 * k, 0.33 * k, 9, w);
      if (!s.thin) for (const z of [0.14, 0.78]) s.cyl(x, y, z * k, 0.38 * k, (z + 0.07) * k, 0.385 * k, 9, c.m.iron);
      s.smooth(q);
    }
  },
  stones: c => {
    const { s, m } = c,
      g = c.q.fork();
    for (let i = 0; i < 11; i++) {
      const x = g.range(-1.2, 1.2),
        y = g.range(-0.8, 0.8),
        w = g.range(0.16, 0.36),
        h = g.range(0.16, 0.4),
        a = g.range(0, 3),
        C = Math.cos(a) * w,
        S = Math.sin(a) * w,
        k = 0.6;
      const lo = [
          [C, S],
          [-S, C],
          [-C, -S],
          [S, -C],
        ].map(([u, v]) => [x + u, y + v, 0]),
        hi = lo.map(p => [x + (p[0] - x) * k + 0.03, y + (p[1] - y) * k, h * g.range(0.8, 1.1)]);
      for (let j = 0; j < 4; j++) s.quad2(lo[j], lo[(j + 1) & 3], hi[(j + 1) & 3], hi[j], m.stone, g());
      s.quad2(...hi, m.stone, g());
    }
  },
  pump: c => pump(c, 0, 0),
};

// ---- The ground of a farm. Mud where hooves go, thinning out to grass with no line between: the plot's own edge is
// never drawn.
const areaOf = Q =>
  Q.reduce((t, a, i) => {
    const b = Q[(i + 1) % Q.length];
    return t + a[0] * b[1] - b[0] * a[1];
  }, 0) / 2;
function fill(s, Q, z, mat) {
  // ears cut off one by one
  if (areaOf(Q) < 0) Q = Q.slice().reverse();
  const L = Q.map((_, i) => i),
    X = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  for (let guard = 0; L.length > 3 && guard < 900; guard++) {
    let cut = false;
    for (let i = 0; i < L.length && !cut; i++) {
      const a = Q[L[(i + L.length - 1) % L.length]],
        b = Q[L[i]],
        d = Q[L[(i + 1) % L.length]];
      if (X(a, b, d) <= 1e-9) continue;
      if (
        L.some(k => {
          const p = Q[k];
          return p !== a && p !== b && p !== d && X(a, b, p) >= 0 && X(b, d, p) >= 0 && X(d, a, p) >= 0;
        })
      )
        continue;
      s.tri([...a, z], [...b, z], [...d, z], mat);
      L.splice(i, 1);
      cut = true;
    }
    if (!cut) break;
  }
  if (L.length === 3) s.tri(...L.map(k => [...Q[k], z]), mat);
}
// A ragged copy of an outline, grown by e metres.
function ragged(c, Q, e, k = 0.7, step = 2.4) {
  const { W, D } = c,
    sg = areaOf(Q) > 0 ? 1 : -1,
    o = [];
  Q.forEach((a, i) => {
    const b = Q[(i + 1) % Q.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      n = Math.max(1, Math.round(l / step)),
      nx = ((b[1] - a[1]) / l) * sg,
      ny = (-(b[0] - a[0]) / l) * sg;
    for (let j = 0; j < n; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / n,
        y = a[1] + ((b[1] - a[1]) * j) / n,
        q = e + (odds(x, y, 'rag', e) - 0.5) * 2 * k;
      o.push([Math.max(0.02, Math.min(W - 0.02, x + nx * q)), Math.max(0.02, Math.min(D - 0.02, y + ny * q))]);
    }
  });
  return o;
}
// Where carts go: in from the lane, a swing round in the open and back to the barn. The two wheel tracks are deep at
// the gate and thin out, broken here and there, until they are lost in the yard. free(x, y, R): is there room?
function wheels(c, way, hex, from, free = () => true, loop = true) {
  const { s, W, D } = c;
  if (s.thin > 0.3 || c.yr > 14) return;
  let p = way;
  for (let k = 0; k < 3; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]];
      q.push(
        [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25],
        [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75],
      );
    }
    q.push(p.at(-1));
    p = q;
  }
  const runs = [[p, 1]],
    [b, a] = [p.at(-1), p.at(-3) ?? p[0]],
    g = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (loop)
    for (const sd of odds(b[0], 'turn') < 0.5 ? [1, -1] : [-1, 1]) {
      const R = 4.6,
        k0 = Math.max(1, Math.round(p.length * 0.55)),
        e = p[k0],
        f = p[k0 - 1],
        h = Math.atan2(e[1] - f[1], e[0] - f[0]),
        O = [e[0] - Math.sin(h) * R * sd, e[1] + Math.cos(h) * R * sd],
        arc = Array.from({ length: 15 }, (_, i) => {
          const t = h - (sd * Math.PI) / 2 + ((sd * i) / 14) * 4.4,
            q = R * (1 + (0.16 * i) / 14);
          return [O[0] + Math.cos(t) * q, O[1] + Math.sin(t) * q];
        });
      if (arc.every(([x, y]) => x > 1.5 && y > 3 && x < W - 1.5 && y < D - 1.5 && free(x, y, 1.1))) {
        runs.push([arc, 0.55]);
        break;
      }
    }
  const shades = [0.18, 0.36, 0.56, 0.78, 1].map(t =>
    s.material({ type: c.floor[0], c: srgb(mixHex(from, hex, t)), age: 0.3 }),
  );
  runs.forEach(([P, much], n) => {
    const Q = [];
    let L = 0;
    for (let i = 0; i < P.length; i++) {
      const l = i ? Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) : 0,
        m = Math.max(1, Math.round(l / 1.1));
      for (let j = i ? 1 : m; j <= m; j++) {
        const t = j / m,
          q = i ? [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t] : P[0];
        Q.push([
          q[0] + 0.3 * Math.sin((L + l * t) * 0.55 + n * 2),
          q[1] + 0.24 * Math.sin((L + l * t) * 0.7 + 1),
          L + l * t,
        ]);
      }
      L += l;
    }
    const N = Q.map((_, i) => {
        const a = Q[Math.max(0, i - 1)],
          b = Q[Math.min(Q.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      }),
      at = (i, d) => [
        Math.max(0.02, Math.min(W - 0.02, Q[i][0] + N[i][0] * d)),
        Math.max(0.02, Math.min(D - 0.02, Q[i][1] + N[i][1] * d)),
        0.046,
      ];
    for (const e of [-0.72, 0.72])
      for (let i = 1; i < Q.length; i++) {
        const t = Q[i][2] / L,
          deep = much * (n ? 1 - Math.abs(2 * t - 1) ** 1.5 : 1 - t ** 1.2) * (0.5 + 0.75 * odds(i >> 1, e, n, 'rut'));
        if (deep < 0.1) continue;
        const w = 0.08 + 0.1 * deep;
        s.quad2(
          at(i - 1, e - w),
          at(i, e - w),
          at(i, e + w),
          at(i - 1, e + w),
          shades[Math.min(4, Math.floor(deep * 5))],
        );
      }
  });
}
// A field gate between two posts, standing open or shut. (x, y) the hinge, a which way it is hung, open: how far it has
// swung.
function fieldGate(c, x, y, a, open = 0, w = 3) {
  const { s } = c,
    B = boards(c, 0x8a7c66, 0, 0),
    P = c.s.material({ type: 'rough', c: srgb(0x6a5c4a), board: 0, axis: [0, 0, 1], age: 0.8 }),
    g = a + open,
    C = Math.cos(g),
    S = Math.sin(g),
    at = (u, z) => [x + C * u, y + S * u, z];
  for (const [u, v] of [
    [0, 1.45],
    [w + 0.15, 1.3],
  ]) {
    const e = [x + Math.cos(a) * u, y + Math.sin(a) * u];
    strut(s, [...e, 0], [e[0] + 0.03, e[1], v], 0.19, 0.19, P);
  }
  for (const [z, t] of [
    [0.25, 0.09],
    [0.48, 0.08],
    [0.7, 0.08],
    [0.92, 0.08],
    [1.16, 0.1],
  ])
    strut(s, at(0.12, z), at(w, z - 0.05), 0.05, t, B);
  for (const u of [0.14, w - 0.04]) strut(s, at(u, 0.16), at(u, 1.24), 0.07, 0.07, B);
  strut(s, at(0.14, 0.22), at(w - 0.1, 1.1), 0.05, 0.07, B);
}
const mixHex = (a, b, t) =>
  [16, 8, 0].reduce((v, n) => v | (Math.round(((a >> n) & 255) * (1 - t) + ((b >> n) & 255) * t) << n), 0);

export function farmyard(s, r, W, D, st) {
  if (!(st.empty > 0) && !st.vac) st.age = Math.min(st.age ?? 0.4, 0.38 + (0.2 * ((st.site?.seed ?? 3) % 7)) / 7);
  /* somebody lives by it: slates are put back */ const c = made(start(s, r, W, D, st, FARMYARD, 1));
  c.grow();
  c.flip = false;
  c.mx = x => x;
  c.R2 = (a, b) => [a, b];
  const { m, Y, q } = c;
  let sort = Y.sort;
  {
    const R = SORTS[sort],
      off = (v, [a, b]) => Math.max(0, a - v, v - b);
    if (off(W, R.W) + off(D, R.D) > 7)
      sort = Object.keys(SORTS).reduce(
        (b, k) => (off(W, SORTS[k].W) + off(D, SORTS[k].D) < off(W, SORTS[b].W) + off(D, SORTS[b].D) ? k : b),
        sort,
      );
  }
  const plan = farmPlan(sort, st.site?.seed ?? r.int(1, 99999), W, D),
    L = plan.pieces,
    tar = Y.barn === 'tarred',
    blocks = [],
    old = sort !== 'model';
  // What each building is made of. The house is the oldest or the newest; barns keep the walls of the place; what was
  // put up last has an iron roof.
  const dark = tar
      ? s.material({
          type: 'rough',
          c: srgb(r.pick([0x38312b, 0x463c33, 0x4e463c])),
          dir: Math.PI / 2,
          board: 0.22,
          age: 0.7,
        })
      : 0,
    thatched = r.chance(Y.thatch),
    S = thatched ? straw(c) : undefined,
    rust = s.material({ type: 'corr', c: srgb(r.pick([0x6c5a50, 0x747876, 0x6a4236])), age: 0.7 }),
    paint = s.material({
      type: 'rough',
      c: srgb(r.pick([0x3c5246, 0x4c3a32, 0x3a4854, 0x5a3430, 0x6c6a58])),
      dir: Math.PI / 2,
      board: 0.17,
      age: 0.6,
    });
  c.floor = ['dirt', r.pick([0x71634f, 0x6a5c48, 0x7a6c58])];
  const G = 0x5c6640,
    mud = c.floor[1],
    gm = hex => s.material({ type: 'dirt', c: srgb(hex), age: 0.25 }),
    over = c.yr > 14;
  if (!over && plan.yard) {
    fill(s, ragged(c, plan.yard, 1.5, 1), 0.02, gm(mixHex(mud, G, 0.55)));
    fill(s, ragged(c, plan.yard, 0.5, 0.6), 0.026, gm(mixHex(mud, G, 0.22)));
    fill(s, ragged(c, plan.yard, -0.5, 0.5), 0.032, gm(mud));
  }
  if (plan.garden)
    fill(
      s,
      ragged(c, plan.garden, -0.1, 0.15, 4),
      0.036,
      s.material({ type: 'grass', c: srgb(c.kept ? 0x4e6838 : 0x525a38), age: 0.2, dry: c.kept ? 0 : 0.5 }),
    );
  if (plan.paved && !over) {
    fill(
      s,
      ragged(c, plan.paved, 0.1, 0.35, 1.6),
      0.04,
      s.material({ type: sort === 'model' ? 'setts' : 'cobbles', c: srgb(0x857d70), age: 0.5 }),
    );
  }
  const byName = k => L.filter(p => p.k === k),
    put = (p, name, from, to, eaves, fn, o) => {
      const { v, n } = setAt(c, p, fn, o);
      if (from !== undefined) c.due(name, from, to, n, 0, eaves);
      const C = Math.cos(p.a),
        N = Math.sin(p.a),
        e = Math.abs((p.w / 2) * C) + Math.abs((p.d / 2) * N),
        f = Math.abs((p.w / 2) * N) + Math.abs((p.d / 2) * C);
      if (Math.abs(Math.sin(2 * p.a)) < 0.5) blocks.push({ x0: p.x - e, y0: p.y - f, x1: p.x + e, y1: p.y + f });
      return v;
    },
    sagOf = p =>
      old ? { sag: 0.06 + 0.2 * odds(p.x, 'sag') * Math.min(1, p.w / 16), lean: (odds(p.y, 'lean') - 0.5) * 0.03 } : {};
  let high = 6;
  L.forEach((p, i) => {
    const id = p.k + i,
      wallM = p.brick ? m.wall : dark || m.wall,
      wornOf = k => Math.min(1, c.kept ? 0.15 + 0.75 * odds(st.site?.seed ?? 1, k, 'iron') : 0.8 + 0.02 * c.yr),
      late = !p.joined && !p.brick && odds(st.site?.seed ?? 1, i, 'late') < 0.3;
    if (p.k === 'house') {
      high = Math.max(
        high,
        put(
          p,
          id,
          undefined,
          0,
          0,
          (w, d) => house(c, w, d, p, S && (Y.of === 'cob' || odds(i, 'hm') < 0.5) ? thatchOn(c) : undefined),
          p.big ? {} : { sag: 0.1 },
        ).top,
      );
    } else if (p.k === 'barn') {
      const B = put(
        p,
        id,
        undefined,
        0,
        0,
        (w, d) =>
          barnAt(c, 0, 0, w, d, p.h, 0, {
            wall: wallM,
            leaf: paint,
            mat: S && thatchOn(c),
            thatch: !!S,
            hip: p.hip && (S || tar) ? [0.55, 0.55] : 0,
            cope: Y.of === 'stone' && !p.joined,
            vents: p.vents,
            porch: p.joined ? 1.2 : 1.9,
            at: [0.5, 0.42, 0.6][i % 3],
          }),
        sagOf(p),
      );
      high = Math.max(high, B.roof.top);
    } else if (p.k === 'byre' || p.k === 'stable')
      put(
        p,
        id,
        p.joined || p.brick ? undefined : 0.6,
        5,
        p.h,
        (w, d) =>
          range(c, 0, 0, w, d, p.h, 0, {
            wall: wallM,
            leaf: paint,
            mat: late && !S ? rust : S && thatchOn(c),
            thatch: !!S,
            vents: p.vents,
            off: p.off,
            loft: p.loft,
          }),
        sagOf(p),
      );
    else if (p.k === 'shed')
      put(
        p,
        id,
        1,
        8,
        p.h,
        (w, d) => {
          range(c, 0, 0, w, d, p.h, 0, {
            open: 1,
            wall: wallM,
            mat: late ? rust : S && thatchOn(c),
            thatch: !!S && !late,
            rise: late ? 0.9 : undefined,
          });
          if (c.kept && w > 8) {
            cart(c, w * 0.3, d * 0.5, 1, 0, { horse: false, hex: 0x3c5a6c });
            cart(c, w * 0.64, d * 0.52, 1, 0, { horse: false, hex: 0x7c5034 });
          }
        },
        sagOf(p),
      );
    else if (p.k === 'granary')
      put(p, id, 2, 13, 3.5, (w, d) => {
        const S1 = S && thatchOn(c);
        for (const x of [0.4, w / 2, w - 0.4])
          for (const y of [0.4, d - 0.4]) {
            const n = s.n;
            s.cyl(x, y, 0, 0.22, 0.7, 0.14, 8, m.stone);
            s.cyl(x, y, 0.7, 0.4, 0.85, 0.34, 9, m.stone);
            s.smooth(n);
          }
        const g = block(c, 0, 0, w, d, 3.5, 1, { z0: 0.9, wall: dark || m.wall, blank: 1 });
        pitch(c, g, { rise: 2, hip: [1, 1], hipk: 1, mat: S1, th: S ? 0.3 : 0.16, ridge: S1 });
        const f = g.F[0];
        f.box(f.W / 2 - 0.5, 0.95, f.W / 2 + 0.5, 2.9, 0, 0.08, paint);
        for (let j = 0; j < 4; j++)
          f.box(f.W / 2 - 0.6, 0, f.W / 2 + 0.6, 0.22 * (4 - j), 0.3 * j, 0.3 * j + 0.3, m.stone);
      }); // on staddle stones, out of reach of rats
    else if (p.k === 'sty')
      put(p, id, 0.8, 5, 1.7, (w, d) => {
        const h = d * 0.45;
        range(c, 0, d - h, w, d, 1.75, 0, {
          wall: m.wall,
          mat: S ? thatchOn(c) : late ? rust : undefined,
          rise: 0.8,
          thatch: !!S,
          leaf: paint,
        });
        line(
          s,
          Y.wall === 'brick' ? 'brick' : 'stone',
          [
            [0.2, d - h],
            [0.2, 0.2],
            [w - 0.2, 0.2],
            [w - 0.2, d - h],
          ],
          { H: 1, lod: s.thin > 0.1 ? 1 : 0, seed: i, gaps: [[d - h + 1, d - h + 1.9]] },
        );
        if (c.busy) {
          pig(c, w * 0.3, 1.2, 0.5 + i);
          pig(c, w * 0.66, 1.5, 2.6);
        }
      });
    else if (p.k === 'dutch') {
      const t = r.chance(0.5) ? 0x7c8082 : 0x74443a;
      put(p, id, 1.5, 9, 4.6, (w, d) => iron(c, w, d, 5, c.kept ? c.some(0.3, 1) : 0.15, t, wornOf(i)));
    } else if (p.k === 'cover')
      put(p, id, 2, 12, 4, (w, d) =>
        iron(c, w, d, p.h + 0.4, undefined, [0x74443a, 0x7c8082, 0x4e4a46][i % 3], wornOf(i)),
      );
    else if (p.k === 'arch') {
      put(p, id, undefined, 0, 0, (w, d) => {
        const a = w / 2 - 2.6,
          b = w / 2 + 2.6,
          A = range(c, 0, 0, a, d, p.h, 2, { wall: m.wall, leaf: paint }),
          B = range(c, b, 0, w, d, p.h, 2, { wall: m.wall, leaf: paint, off: 1 }),
          z0 = 3.7,
          z1 = 6.6;
        for (const x of [a, b - 0.6]) s.box(x, -0.25, 0, x + 0.6, d + 0.25, z0, m.wall);
        s.box(a, -0.25, z0 - 0.1, b, d + 0.25, z1, m.wall);
        for (const y of [-0.27, d + 0.27])
          for (let j = 0; j < 8; j++) {
            const f = t => [
                a + 0.6 + ((b - a - 1.2) * (1 - Math.cos((t * Math.PI) / 8))) / 2,
                y,
                2.5 + Math.sin((t * Math.PI) / 8) * 1.2,
              ],
              u = f(j),
              v = f(j + 1);
            s.quad([u[0], y, u[2]], [v[0], y, v[2]], [v[0], y, z0], [u[0], y, z0], m.wall);
            strut(s, u, v, 0.3, 0.22, m.trim);
          }
        s.box(a - 0.1, -0.35, z1 - 0.1, b + 0.1, d + 0.35, z1 + 0.12, m.trim);
        s.mass(a, 0, z0, b, d, z1);
        pitch(c, { x0: a, y0: -0.25, x1: b, y1: d + 0.25, h: z1 }, { axis: 'y', rise: 2 });
        const n = s.n;
        s.cyl(w / 2, -0.36, 5.05, 0.01, 5.06, 0.01, 3, m.white);
        for (let j = 0; j < 14; j++) {
          const t = k => [w / 2 + Math.cos((k / 14) * T) * 0.6, -0.3, 5.3 + Math.sin((k / 14) * T) * 0.6];
          s.tri([w / 2, -0.3, 5.3], t(j + 1), t(j), m.white);
        }
        strut(s, [w / 2, -0.33, 5.3], [w / 2 + 0.1, -0.33, 5.75], 0.05, 0.05, m.soot);
        strut(s, [w / 2, -0.33, 5.3], [w / 2 + 0.34, -0.33, 5.2], 0.06, 0.05, m.soot);
        louvre(c, w / 2, d / 2, z1 + 1.7, 0.75, 1.5, m.shingle);
      });
      high = Math.max(high, 11);
    } else if (p.k === 'stack') {
      stack(c, p.x, p.y, 13, 0.8, { kind: 'square', smoke: 0.5 });
      high = Math.max(high, 14);
    } else if (p.k === 'rick') {
      if (!c.kept) return;
      const j = byName('rick').indexOf(p),
        n = c.mark();
      if (j / Math.max(1, byName('rick').length) < c.some(0.4, 1.01))
        setAt(c, { ...p, w: 0, d: 0 }, () => rick(c, p.round, (p.w / 2) * (0.9 + 0.2 * odds(j, p.x))));
      c.due(id, 0.3 + j * 0.8, 1.2 + j * 1.6, n);
    } else if (p.k === 'midden') {
      if (over) return;
      stain(c, p.x, p.y, p.w * 2, p.d * 2, 0x463a2c);
      if (c.kept) {
        const g = Math.min(1, c.T.y / 5);
        mound(
          c,
          p.x,
          p.y,
          p.w * (0.35 + 0.45 * g),
          p.d * (0.35 + 0.45 * g),
          (1 + 0.55 * odds(p.x, 'heap')) * c.some(0.5, 1) * (0.3 + 0.7 * g),
          muck(c),
        );
      }
    } else if (p.k === 'pond') pondAt(c, p);
    else if (p.k === 'churns') {
      if (c.busy)
        setAt(c, { ...p, w: 0, d: 0 }, () => {
          s.box(-1.4, -0.45, 0, 1.4, 0.45, 0.62, m.stone);
          const n = s.n;
          for (let j = 0; j < 5; j++) {
            const x = -1.05 + j * 0.52,
              y = (odds(j, 'ch') - 0.5) * 0.3;
            s.cyl(x, y, 0.62, 0.21, 1.2, 0.19, 9, churn(c));
            s.cyl(x, y, 1.2, 0.19, 1.36, 0.11, 9, churn(c));
            s.cyl(x, y, 1.36, 0.15, 1.44, 0.15, 9, churn(c));
          }
          s.smooth(n);
        });
    } else if (THINGS[p.k]) {
      if (!c.kept && p.k !== 'trough' && p.k !== 'stones') return;
      const n = c.mark();
      setAt(c, { ...p, w: 0, d: 0 }, () => THINGS[p.k](c));
      c.due(id, 0.2, 4, n);
    }
  });
  // Walls, hedges and rails.
  plan.walls.forEach((w, i) => {
    if (w.kind === 'hedge' && c.st.bare) return;
    const n = c.mark();
    line(s, w.kind, w.pts, {
      H: w.H,
      gaps: w.gaps,
      seed: i * 7 + 3,
      lod: s.thin > 0.1 ? 1 : 0,
      ...(w.kind === 'hedge' ? { wild: 0.15, leaves: 16 } : {}),
    });
    if (w.kind === 'hedge')
      for (let t = n[0]; t < s.n; t++) if (s.mats[s.mat[t]].type === 'leaf') s.mats[s.mat[t]].keep = 1;
    c.due('wall' + i, 0.2, 3 + i, n);
  });
  // The garden: a path to the door, beds, fruit trees.
  const Hs = byName('house')[0];
  if (Hs) {
    const g = plan.garden,
      C = Math.cos(Hs.a),
      N = Math.sin(Hs.a),
      dr = [Hs.x + N * (Hs.d / 2 + 1.4), Hs.y - C * (Hs.d / 2 + 1.4)],
      out = Math.abs(C) > 0.5 ? [dr[0], 0.5] : [dr[0] + N * 3, dr[1]],
      l = Math.hypot(out[0] - dr[0], out[1] - dr[1]);
    if (l > 0.8 && sort !== 'fold') {
      const u = [(out[0] - dr[0]) / l, (out[1] - dr[1]) / l],
        f = (a, b) => [dr[0] + u[0] * a - u[1] * b, dr[1] + u[1] * a + u[0] * b];
      fill(
        s,
        ragged(c, [f(0, -0.6), f(l, -0.6), f(l, 0.6), f(0, 0.6)], 0, 0.12, 1),
        0.05,
        s.material({ type: 'flags', c: srgb(0x8c8476), age: 0.5 }),
      );
    }
  }
  const greens = (m.greens ??= [0x5a7438, 0x4a6434, 0x6a8244].map(h =>
      s.material({ type: 'leaf', c: srgb(h), age: 0, dry: KIN.indexOf('garden') }),
    )),
    g = c.q.fork();
  for (const [x, y, w, d] of plan.beds || []) {
    const n = c.mark();
    fill(
      s,
      ragged(
        c,
        [
          [x, y],
          [x + w, y],
          [x + w, y + d],
          [x, y + d],
        ],
        0,
        0.15,
        1.4,
      ),
      0.045,
      s.material({ type: 'dirt', c: srgb(over ? 0x545a36 : 0x4c3e2e), age: 0.2, plant: 1 }),
    );
    if (c.kept && !s.thin) {
      const along = w > d,
        L1 = along ? w : d,
        rows = Math.max(1, Math.round((along ? d : w) / 0.75));
      for (let i = 0; i < rows; i++) {
        const e = g.range(0.15, 0.27),
          M1 = greens[i % 3],
          sp = e * 2.1;
        for (let u = 0.35; u < L1 - 0.3; u += sp) {
          const v = ((i + 0.5) / rows) * (along ? d : w),
            px = along ? x + u : x + v,
            py = along ? y + v : y + u;
          card(
            s,
            g,
            [px, py, e * 0.7],
            [g.range(-0.4, 0.4), g.range(-0.4, 0.4), 1],
            e,
            M1,
            leafSeed(g.range(0.35, 0.75), [0, 0, 1], 'leaf'),
            { tip: 0.4 },
          );
        }
      }
    }
    c.due('beds', 0.1, 1, n, 1);
  }
  {
    const T1 = (plan.trees || []).map(([x, y, w]) => [x, y, w ? 9 : 6]);
    if (plan.orchard) {
      const Q = plan.orchard,
        x0 = Math.min(...Q.map(p => p[0])),
        x1 = Math.max(...Q.map(p => p[0])),
        y0 = Math.min(...Q.map(p => p[1])),
        y1 = Math.max(...Q.map(p => p[1])),
        nx = Math.max(1, Math.round((x1 - x0) / 5.4)),
        ny = Math.max(1, Math.round((y1 - y0) / 5));
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++)
          if (T1.length < 9)
            T1.push([
              x0 + ((i + 0.5) * (x1 - x0)) / nx + (odds(i, j, x0) - 0.5) * 1.6,
              y0 + ((j + 0.5) * (y1 - y0)) / ny + (odds(j, i, y0) - 0.5) * 1.4,
              3.6 + 1.2 * odds(i, j),
            ]);
    } else if (plan.garden && !plan.trees) {
      const Q = plan.garden;
      T1.push([Q[0][0] + 2, Q[0][1] + 3, 4.4]);
    }
    for (const [x, y, h] of T1) {
      const e = h * 0.32;
      if (
        x < e ||
        y < e ||
        x > W - e ||
        y > D - e ||
        L.some(
          p =>
            p.w &&
            p.k !== 'pond' &&
            Math.hypot(
              Math.max(0, Math.abs((x - p.x) * Math.cos(p.a) + (y - p.y) * Math.sin(p.a)) - p.w / 2),
              Math.max(0, Math.abs((y - p.y) * Math.cos(p.a) - (x - p.x) * Math.sin(p.a)) - p.d / 2),
            ) <
              e * 0.8,
        )
      )
        continue;
      const n = c.mark();
      garden(s, c.r.fork(), x, y, h, {
        kind: h > 7 ? ['ash', 'elm', 'oak'][Math.floor(3 * odds(x, y, 'kind'))] : 'fruit',
        shared: (c.crowns ??= {}),
        bark: bark(c),
        bare: c.st.bare,
        few: h > 7 ? 1 : 0.7,
      });
      c.due('tree' + Math.round(x), 0.5, 6, n);
    }
  }
  // Traffic: ruts from the lane to the barn, stains where beasts stand, and whoever is about.
  if (!over) {
    const Y0 = plan.yard,
      cx = Y0.reduce((t, p) => t + p[0], 0) / Y0.length,
      cy = Y0.reduce((t, p) => t + p[1], 0) / Y0.length;
    if (!s.thin)
      for (const p of L)
        if (p.k === 'byre' || p.k === 'stable') {
          const e = p.d / 2 + 1.8;
          stain(
            c,
            p.x + Math.sin(p.a) * e,
            p.y - Math.cos(p.a) * e,
            2 + p.w * 0.3 * Math.abs(Math.cos(p.a)),
            2 + p.w * 0.3 * Math.abs(Math.sin(p.a)),
            0x4a3d2e,
            { k: 0.6 },
          );
        }
    const way = plan.way,
      mid = way[Math.max(1, way.length - 2)],
      free = (x, y, R) =>
        !L.some(
          p =>
            p.w &&
            Math.hypot(
              Math.max(0, Math.abs((x - p.x) * Math.cos(p.a) + (y - p.y) * Math.sin(p.a)) - p.w / 2),
              Math.max(0, Math.abs((y - p.y) * Math.cos(p.a) - (x - p.x) * Math.sin(p.a)) - p.d / 2),
            ) < R,
        );
    wheels(
      c,
      way,
      sort === 'model' ? 0x5c554b : mixHex(mud, 0x30281f, 0.5),
      sort === 'model' ? 0x837b6e : mud,
      free,
      sort !== 'cot' && sort !== 'dairy',
    );
    if (c.busy && sort !== 'cot') {
      dray(
        c,
        mid[0],
        mid[1],
        Math.abs(way.at(-1)[0] - mid[0]) > Math.abs(way.at(-1)[1] - mid[1]) ? 0 : 1,
        hay(c),
        q.pick([0x3c5a6c, 0x8a5a34, 0x5c3a34]),
      );
    }
    const kind = sort === 'fold' ? 0 : sort === 'dairy' ? 7 : sort === 'cot' ? 2 : 5;
    for (let i = 0, n = 0; i < 40 && n < Math.round(kind * c.work); i++) {
      const p = q.pick(Y0),
        t = q.range(0.2, 0.75),
        x = cx + (p[0] - cx) * t,
        y = cy + (p[1] - cy) * t;
      if (!free(x, y, 1.5) || Math.hypot(x - mid[0], y - mid[1]) < 4.5 || y < 4) continue;
      cow(c, x, y, q.int(0, 3));
      n++;
    }
    if (c.busy) hands(c, sort === 'cot' ? 1 : 3, cx - 4, cy - 3, cx + 4, cy + 3);
    if (c.kept) hens(c, cx + 2, cy - 2, Math.round(c.some(2, 8)));
  }
  if (c.busy && plan.flock)
    for (const [x, y, R, n] of plan.flock)
      for (let i = 0; i < Math.round(n * c.work); i++) {
        const a = i * 2.4 + x,
          e = R * Math.sqrt((i + 0.3) / n);
        sheep(c, x + Math.cos(a) * e, y + Math.sin(a) * e * 0.9, a * 1.7);
      }
  neglect(c, { blocks });
  return high + 0.6;
}
// A horse pond: still water in a trodden rim, sedge on the side the beasts don't use.
function pondAt(c, p) {
  // The edge is where the ground goes under: no bank, but mud, dark and wet by the water and paler further out, wide
  // and poached where the beasts come down (toward -y), narrow under the sedge.
  const { s } = c,
    thin = s.thin > 0.1,
    n = thin ? 16 : 44,
    C = Math.cos(p.a),
    S = Math.sin(p.a),
    key = p.x * 3 + p.y,
    rag = (i, k) => (noise1(((i % n) / n) * 11 + key, k * 7) - 0.5) * 0.16 + (odds(i % n, k, key) - 0.5) * 0.07,
    at = (i, k, z) => {
      const a = (i / n) * T,
        q = k * (0.86 + 0.12 * Math.sin(a * 2 + p.x) + 0.06 * Math.sin(a * 5 + p.y)),
        u = ((Math.cos(a) * p.w) / 2) * q,
        v = ((Math.sin(a) * p.d) / 2) * q;
      return [p.x + u * C - v * S, p.y + u * S + v * C, z];
    },
    down = i => 0.5 - 0.5 * Math.sin(((i % n) / n) * T),
    mud = [0x3a3024, 0x51452f, 0x665a42].map(h => s.material({ type: 'dirt', c: srgb(h), age: 0.5, plant: 1 }));
  const R = [
      i => 0.84 + rag(i, 1),
      i => 0.93 + 0.05 * down(i) + rag(i, 2),
      i => 1.0 + 0.14 * down(i) + rag(i, 3) * 1.4,
    ],
    Z = [0.075, 0.085, 0.06, 0.02],
    ring = [i => 0.78 + rag(i, 1), ...R];
  for (let i = 0; i < n; i++) {
    const e = (k, q, z) => at(q, ring[k](q), z);
    s.tri([p.x, p.y, 0.07], e(1, i, 0.07), e(1, i + 1, 0.07), wet(c));
    for (let k = 0; k < 3; k++)
      s.quad2(
        e(k, i, k ? Z[k] : 0.05),
        e(k, i + 1, k ? Z[k] : 0.05),
        e(k + 1, i + 1, Z[k + 1]),
        e(k + 1, i, Z[k + 1]),
        mud[k],
      );
  }
  if (!s.thin) {
    const L = s.material({ type: 'leaf', c: srgb(0x5e7038), age: 0, dry: 0 }),
      g = c.r.fork();
    for (let i = 0; i < 26; i++) {
      const a = n * (0.52 + 0.3 * g()),
        q = at(a, 0.88 + 0.1 * g(), 0.35);
      card(
        s,
        g,
        q,
        [g.range(-1, 1), g.range(-1, 1), 0.4],
        g.range(0.3, 0.5),
        L,
        leafSeed(g.range(0.3, 0.6), [0, 0, 1], 'leaf'),
        { tip: 0.3 },
      );
    }
    const M1 = s.material({ type: 'hide', c: srgb(0xc8c2b0), round: 1 });
    if (c.kept)
      for (let i = 0; i < 4; i++) {
        const q = at(n * odds(i, 'duck'), 0.4, 0.07),
          k = s.n;
        s.cyl(q[0], q[1], 0.05, 0.1, 0.2, 0.13, 7, M1);
        s.cyl(q[0], q[1], 0.2, 0.13, 0.3, 0.03, 7, M1);
        s.cyl(q[0] + 0.13, q[1], 0.2, 0.05, 0.42, 0.05, 6, M1);
        s.smooth(k, 80);
      }
  }
}

export function barn(s, r, W, D, st) {
  if (!(st.empty > 0) && !st.vac) st.age = Math.min(st.age ?? 0.4, 0.36 + 0.28 * odds(W, D, 'kept'));
  const c = made(start(s, r, W, D, st, BARN, 0.9));
  c.grow();
  const { m, name, Y } = c,
    X = c.mx,
    R2 = c.R2,
    blocks = [],
    mud = 0x71634f,
    Q = [
      [W * 0.08, 0],
      [W * 0.92, 0],
      [W * 0.95, D * 0.5],
      [W * 0.86, D * 0.94],
      [W * 0.1, D * 0.9],
      [W * 0.03, D * 0.4],
    ];
  c.floor = ['dirt', mud];
  const gm = hex => s.material({ type: 'dirt', c: srgb(hex), age: 0.25 });
  if (c.yr <= 14) {
    fill(s, ragged(c, Q, -0.3, 0.9), 0.02, gm(mixHex(mud, 0x5c6640, 0.5)));
    fill(s, ragged(c, Q, -1.6, 0.8), 0.028, gm(mud));
  }
  const round = r.chance(0.5);
  let H;
  if (name === 'dutch') {
    const w = W * 0.66,
      d = 8.4;
    const { v } = setAt(c, { x: X(W * 0.47), y: D * 0.3 + d / 2, w, d, a: (r() - 0.5) * 0.08 }, () =>
      iron(
        c,
        w,
        d,
        5.2,
        c.kept || c.yr < 6 ? c.some(0.25, 1) : 0,
        Y.hex[Math.floor(3 * odds(W, D, 'coat'))],
        Math.min(1, c.kept ? 0.2 + 0.7 * odds(W, D, 'iron') : 0.8 + 0.02 * c.yr),
      ),
    );
    H = v;
    blocks.push({ x0: W * 0.14, y0: D * 0.3, x1: W * 0.8, y1: D * 0.3 + d });
  } else {
    const x0 = W * 0.1,
      x1 = W * (r.chance(0.5) ? 0.9 : 0.8),
      y0 = Math.max(4.6, D * 0.3),
      y1 = Math.min(D - 1.6, y0 + Math.min(8.8, D * 0.46)),
      th = r.chance(Y.thatch),
      mat = th ? straw(c) : undefined,
      [p, q] = R2(x0, x1),
      h = r.range(4.4, 5.2),
      wood =
        name === 'timber'
          ? s.material({
              type: 'rough',
              c: srgb(r.pick([0x3a332c, 0x4a3f34, 0x5c5042])),
              dir: Math.PI / 2,
              board: 0.22,
              age: 0.7,
            })
          : undefined,
      w = q - p,
      d = y1 - y0;
    const { v: B } = setAt(
      c,
      { x: (p + q) / 2, y: (y0 + y1) / 2, w, d, a: (r() - 0.5) * 0.07 },
      () => {
        const B = barnAt(c, 0, 0, w, d, h, 0, {
          mat: mat && thatchOn(c),
          thatch: th,
          wall: wood,
          hip: mat || (name === 'timber' && r.chance(0.6)) ? [0.55, 0.55] : 0,
          at: r.pick([0.5, 0.5, 0.33, 0.67]),
          cope: name === 'stone',
        });
        return B;
      },
      { sag: 0.22 },
    );
    H = B.roof.top;
    blocks.push({ x0: p, y0, x1: q, y1 });
  }
  if (c.kept) {
    if (W * 0.2 > 4.4 || name === 'dutch') {
      const n = c.mark();
      setAt(c, { x: X(W - 3.3), y: D - 3.5, w: 0, d: 0, a: 1 }, () => rick(c, true, 0.8));
      c.due('rick', 0.2, 2, n);
    }
    if (c.busy) {
      dray(c, X(W * 0.3), 2.4, c.flip ? 2 : 0, hay(c), c.q.pick([0x3c5a6c, 0x8a5a34, 0x5c3a34]));
      hands(c, 2, X(W * 0.7) - 2, 1.4, X(W * 0.7) + 2, 3.4);
    }
    hens(c, X(W * 0.75), 2.6, Math.round(c.some(0, 5)));
  }
  const gx = W * 0.22;
  wheels(
    c,
    [
      [X(gx + 1.5), 0.1],
      [X(gx + 2), 2.4],
      [X(W * 0.5), D * 0.3 - 2.4],
    ],
    mixHex(mud, 0x30281f, 0.5),
    mud,
    undefined,
    false,
  );
  line(
    s,
    'rails',
    [
      [X(0.4), 0.5],
      [X(gx - 0.1), 0.45],
    ],
    { seed: 6, lod: s.thin > 0.1 ? 1 : 0, H: 1.1 },
  );
  line(
    s,
    'rails',
    [
      [X(gx + 3.2), 0.5],
      [X(W - 0.4), 0.4],
    ],
    { seed: 7, lod: s.thin > 0.1 ? 1 : 0, H: 1.1 },
  );
  fieldGate(c, X(gx), 0.5, c.flip ? Math.PI : 0, c.busy ? (c.flip ? -1.3 : 1.3) : 0);
  stain(c, X(W * 0.5), D * 0.2, 6, 2.6, 0x5a4c3a);
  const n = c.mark();
  line(
    s,
    'rails',
    [
      [0.4, D * 0.4],
      [0.5, D - 0.4],
      [W - 0.4, D - 0.5],
      [W - 0.5, D * 0.45],
    ],
    { seed: 5, lod: s.thin > 0.1 ? 1 : 0, H: 1.1 },
  );
  c.due('rails', 0.1, 2.5, n);
  neglect(c, { blocks });
  return H + 0.3;
}

// Between labourers' cottages: a pump with its trough, a pair of sties, a woodpile and a bit of trodden ground that is
// everybody's.
export const COMMON = {
  stone: { built: [1830, 1900], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM, w: 1 },
  brick: { built: [1840, 1905], wall: 'brick', hex: BRICK, slate: [...TILES, ...SLATE], trim: TRIM, w: 1 },
};
export function common(s, r, W, D, st) {
  const c = made(start(s, r, W, D, st, COMMON, 0.9));
  c.grow();
  const { m } = c,
    mud = 0x74664f;
  c.floor = ['dirt', mud];
  const gm = hex => s.material({ type: 'dirt', c: srgb(hex), age: 0.25 }),
    Q = [
      [W * 0.2, 0],
      [W * 0.8, 0],
      [W * 0.92, D * 0.5],
      [W * 0.8, D * 0.92],
      [W * 0.2, D * 0.9],
      [W * 0.08, D * 0.45],
    ];
  if (c.yr <= 14) {
    fill(s, ragged(c, Q, 0.2, 0.5, 1.4), 0.022, gm(mixHex(mud, 0x5c6640, 0.5)));
    fill(s, ragged(c, Q, -0.7, 0.5, 1.4), 0.03, gm(mud));
  }
  const sw = Math.min(6.4, W - 1.2),
    n = c.mark(),
    e = r.range(-0.06, 0.06);
  setAt(c, { x: W / 2, y: D - 2.6, w: sw, d: 4, a: e }, (w, d) => {
    range(c, 0, d - 1.7, w, d, 1.6, 0, { wall: m.wall, rise: 0.65 });
    for (const [a, b] of [
      [0.15, w / 2],
      [w / 2, w - 0.15],
    ])
      line(
        s,
        c.Y.wall === 'brick' ? 'brick' : 'stone',
        [[a, d - 1.7], [a, 0.15], [b, 0.15], ...(b > w / 2 + 0.1 ? [[b, d - 1.7]] : [])],
        { H: 0.95, lod: s.thin > 0.1 ? 1 : 0, seed: 4, gaps: [[d - 1.2, d - 0.5]] },
      );
    if (c.kept) {
      pig(c, w * 0.25, 1.1, 0.8);
      if (r.chance(0.6)) pig(c, w * 0.74, 1.2, 2.4);
    }
  });
  c.due('sties', 0.2, 3, n);
  setAt(c, { x: W * 0.34, y: D * 0.26, w: 0, d: 0, a: r.range(-0.3, 0.3) }, () => THINGS.trough(c));
  if (c.kept) {
    const k = c.mark();
    setAt(c, { x: W * 0.78, y: D * 0.36, w: 0, d: 0, a: 1.4 + r.range(-0.2, 0.2) }, () => THINGS.logs(c));
    c.due('logs', 0.1, 1, k, 1);
    hens(c, W * 0.5, D * 0.4, 4);
  }
  neglect(c, { blocks: [] });
  return 2.6;
}
