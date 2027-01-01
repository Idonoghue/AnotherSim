// Building parts for the 1904 homes and town buildings: walls with real openings, roofs, chimneys, doors, porches,
// signs.
// Walls are single skins with reveals, not boxes, so a cottage stays cheap. Anything thin is one quad, so the scene's
// `thin` setting drops it.
// Rule from the old kits: decay rolls use st.roll, never the form's own stream, or a building changes shape as it ages.
import { faces } from '../../buildings/core.mjs';
import { srgb } from '../../buildings/shade.mjs';
import { emptied } from '../../buildings/ruin.mjs';
import { Years } from './years.mjs';
import { setPane, leaf, knows, loadOf, SKIN } from './panes.mjs';
import { cos, hypot, sin } from '../core/sums.mjs';
export { faces, srgb };
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  lerp = (a, b, t) => a + (b - a) * t;

export const HEX = {
  brick: [0x8e5240, 0x9a5f48, 0x7d4a3c, 0x86604c, 0x94583c],
  buff: [0xb09468, 0xa88c64, 0xb49c78],
  stone: [0x9c9484, 0xa89a7c, 0x88867e, 0x948a76],
  render: [0xe2dccb, 0xd9cdb0, 0xd6c3a2, 0xcfb9a6, 0xc9cfc6, 0xe6e2d6],
  paint: [0xe2ddd0, 0xd8cca8, 0xa3ad94, 0x9aa7ab, 0xbd9f6a, 0xcabfa8, 0xb4a08c],
  bare: [0x8d877b, 0x7c6e5c, 0x938a78],
  tar: [0x34302d, 0x3c3733],
  slate: [0x4b5058, 0x565a60, 0x5a5560, 0x474c50],
  tile: [0x8a4f3a, 0x97583f, 0x74463a, 0x82523e],
  shingle: [0x6e6558, 0x5d5348, 0x7a7062],
  flag: [0x75705f, 0x6a675c],
  trim: [0xe0dac8, 0xd6ceb8, 0xcfcab8],
  dark: [0x3c4a3c, 0x4a2c26, 0x2e3a48, 0x4c3a2a],
  door: [0x3c5040, 0x6c2c24, 0x2c3c54, 0x5a4030, 0x3a3430, 0x7c6a40, 0x54646c],
};
// Years and neglect are different things. raise.mjs gives an age worked out from the date alone; a lived-in house is
// kept up, so only part of it counts as wear.
export function settle(st, tough = 1, care = 0.5) {
  st.trash = 0;
  st.tags = 0;
  st.buff = 0;
  const yrs = st.built != null && st.year != null ? Math.max(0, st.year - st.built) : 30,
    up = st.hist();
  st.years = new Years(st, Math.floor(up * 1e9)); // no plastic bags, sofas or paint
  if (st.empty > 0) Object.assign(st, emptied(st.empty, tough));
  else {
    const given = Math.min(0.9, Math.max(0.05, yrs / 80));
    if (st.age == null || (st.built != null && Math.abs(st.age - given) < 1e-6))
      st.age = clamp(0.1 + (0.06 + 0.3 * (1 - care)) * up + yrs * 0.0016, 0.06, 0.48);
    if (st.ruin > 0.05) {
      st.age = Math.max(st.age, 0.8);
      st.wild = 1;
      st.vac = 1;
      st.boarded ??= 0.4;
      st.occ ??= 0;
    }
  }
  st.old = clamp(yrs / 75);
  if (st.vac && !st.wild) st.wild = 0.5;
  st.wild ||= 0;
  st.boarded ||= 0;
  return st;
}
// A style from the table: the one asked for, or any that was built around that year.
export function pick(r, T, st, W) {
  const roll = r();
  if (T[st.style]) return st.style;
  const y = st.built,
    fit = n => !T[n].min || W >= T[n].min;
  let N = Object.keys(T).filter(n => fit(n) && (y == null || (y >= T[n].built[0] - 3 && y <= T[n].built[1] + 3)));
  if (!N.length) {
    const far = n => Math.max(T[n].built[0] - y, y - T[n].built[1]);
    N = Object.keys(T)
      .filter(fit)
      .sort((a, b) => far(a) - far(b))
      .slice(0, 1);
  }
  let t = roll * N.reduce((a, n) => a + (T[n].odds ?? 1), 0);
  for (const n of N) if ((t -= T[n].odds ?? 1) <= 0) return n;
  return N.at(-1);
}
export function paints(s, r, st, o = {}) {
  const age = st.age,
    M = (type, hex, x = {}) =>
      s.material({
        type,
        c: srgb(hex),
        age,
        old: st.old,
        real: 1,
        ...(type === 'plain' && !x.core ? { skin: SKIN.paint } : type === 'shingle' ? { tint: loadOf(st, hex) } : {}),
        ...x,
      }); // whatever is only `plain` is painted, unless it says otherwise
  const m = {
    M,
    wall: M(o.wall || 'brick', o.hex ?? r.pick(HEX.brick), {
      part: 'wall',
      ...(o.wall === 'plain' ? { skin: 2 } : {}),
    }),
    roof: M('shingle', o.roof ?? r.pick(HEX.slate), { dry: Math.min(1, st.ruin || 0) }),
    trim: M('plain', o.trim ?? r.pick(HEX.trim)),
    door: M('plain', o.door ?? r.pick(HEX.door), { hole: 1 }),
    stone: M('stone', o.stone ?? 0xa49c8a),
    plinth: M(o.plinth || 'brick', o.plinthHex ?? 0x74503f),
    glass: M('glass', 0x2a3036, { refl: 0.1, occ: st.occ ?? 1 }),
    dark: M('plain', 0x1c1a1a, { core: 1 }),
    iron: M('plain', 0x34332f, { skin: SKIN.iron }),
    wood: M('wood', 0x75624c),
    board: M('wood', 0x8d7558),
    stack: M('brick', o.stack ?? r.pick([0x87503e, 0x7a4a3a, 0x91604a])),
    pot: M('plain', r.pick([0xa8644a, 0xb59a70, 0x9a5a44])),
    ridge: M('plain', o.ridge ?? 0x6a4a3e, { skin: 0 }) /* part of the roof, and finished: no paint on it */,
  };
  m.sash = m.trim;
  m.step = m.stone;
  return m;
}
const uniq = L => [...new Set(L.map(v => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b);
// A flat skin from z0 to z1 with rectangular holes left out, in as few quads as it takes.
export function skin(f, z0, z1, mat, holes = [], d = 0, u0 = 0, u1 = f.W) {
  const H = holes.filter(h => h.v1 > z0 + 0.01 && h.v0 < z1 - 0.01 && h.u1 > u0 && h.u0 < u1),
    us = uniq([u0, u1, ...H.flatMap(h => [h.u0, h.u1])]).filter(u => u >= u0 - 1e-4 && u <= u1 + 1e-4),
    vs = uniq([z0, z1, ...H.flatMap(h => [h.v0, h.v1])]).filter(v => v >= z0 - 1e-4 && v <= z1 + 1e-4),
    open = new Map();
  const flush = (k, v) => {
    const [a, b, from] = open.get(k);
    f.quad([a, from, d], [b, from, d], [b, v, d], [a, v, d], mat);
    open.delete(k);
  };
  for (let j = 0; j < vs.length - 1; j++) {
    const v = (vs[j] + vs[j + 1]) / 2,
      runs = [];
    for (let i = 0; i < us.length - 1; i++) {
      const u = (us[i] + us[i + 1]) / 2;
      if (H.some(h => u > h.u0 && u < h.u1 && v > h.v0 && v < h.v1)) continue;
      const l = runs.at(-1);
      if (l && l[1] === us[i]) l[1] = us[i + 1];
      else runs.push([us[i], us[i + 1]]);
    }
    const now = new Set(runs.map(q => q.join()));
    for (const k of [...open.keys()]) if (!now.has(k)) flush(k, vs[j]);
    for (const q of runs) if (!open.has(q.join())) open.set(q.join(), [...q, vs[j]]);
  }
  for (const k of [...open.keys()]) flush(k, vs.at(-1));
}
// A thing standing off the wall: front, top and ends only.
export function ledge(f, u0, u1, v0, v1, d, mat, under) {
  f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], mat);
  f.quad([u0, v1, d], [u1, v1, d], [u1, v1, 0], [u0, v1, 0], mat);
  f.quad([u0, v0, 0], [u0, v0, d], [u0, v1, d], [u0, v1, 0], mat);
  f.quad([u1, v0, d], [u1, v0, 0], [u1, v1, 0], [u1, v1, d], mat);
  if (under) f.quad([u0, v0, 0], [u1, v0, 0], [u1, v0, d], [u0, v0, d], mat);
}
export const flat = (f, u0, u1, v0, v1, d, mat, seed) =>
  f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], mat, seed);
const reveal = (f, h, t, mat) => {
  const { u0, u1, v0, v1 } = h;
  f.quad([u0, v0, -t], [u0, v0, 0], [u0, v1, 0], [u0, v1, -t], mat);
  f.quad([u1, v0, 0], [u1, v0, -t], [u1, v1, -t], [u1, v1, 0], mat);
  f.quad([u0, v1, 0], [u1, v1, 0], [u1, v1, -t], [u0, v1, -t], mat);
  f.quad([u0, v0, -t], [u1, v0, -t], [u1, v0, 0], [u0, v0, 0], mat);
};
// Windows by glazing: six (small panes), two (one bar each way), case (cottage casements), one (a single bar across),
// lat (small leaded lights).
const BARS = { six: [2, 3], two: [1, 1], case: [1, 2], one: [0, 1], lat: [3, 5], shop: [3, 1] };
export function light(f, m, r, st, h, o = {}) {
  const { u0, u1, v0, v1 } = h,
    t = o.t ?? 0.15,
    d = -t,
    w = u1 - u0,
    H = v1 - v0,
    id = r(),
    shut = st.roll(),
    tilt = st.roll(),
    gone = st.roll(),
    fw = Math.min(0.12, w * 0.12),
    sash = o.sash ?? m.sash;
  reveal(f, h, t, o.rev ?? m.wall);
  if (shut < st.boarded) {
    flat(f, u0, u1, v0, v1, d, m.dark);
    const n = Math.max(2, Math.round(H / 0.42));
    for (let i = 0; i < n; i++) {
      const a = v0 + (H * i) / n + 0.03,
        k = (tilt - 0.5) * 0.16 * (i % 2 ? 1 : -1);
      if (gone < 0.4 && i === n - 1) continue;
      f.quad(
        [u0 - 0.1, a, 0.03],
        [u1 + 0.1, a + k, 0.03],
        [u1 + 0.1, a + k + (H / n) * 0.8, 0.03],
        [u0 - 0.1, a + (H / n) * 0.8, 0.03],
        m.board,
        tilt,
      );
    }
  } else {
    const out = gone < (st.age - 0.6) * 1.6;
    if (!out && knows(f.s, m.glass))
      setPane(f.s, f, m.glass, u0, u1, v0, v1, d, id, { glaze: o.glaze || 'two', deep: t, sash });
    else {
      flat(f, u0, u1, v0, v1, d, out ? m.dark : m.glass, id);
      const e = d + 0.025;
      flat(f, u0, u0 + fw, v0, v1, e, sash);
      flat(f, u1 - fw, u1, v0, v1, e, sash);
      flat(f, u0, u1, v0, v0 + fw, e, sash);
      flat(f, u0, u1, v1 - fw, v1, e, sash);
      const [X, Y] = BARS[o.glaze || 'two'];
      for (let i = 1; i <= X; i++) {
        const u = u0 + (w * i) / (X + 1),
          k = o.glaze === 'case' ? 0.055 : 0.035;
        flat(f, u - k, u + k, v0, v1, e + 0.005, sash);
      }
      for (let i = 1; i <= Y; i++) {
        const v = v0 + (H * i) / (Y + 1),
          k = (Y + 1) / 2 === i ? 0.05 : 0.035;
        flat(f, u0, u1, v - k, v + k, e + 0.005, sash);
      }
    }
  }
  if (o.sill !== 0) ledge(f, u0 - 0.09, u1 + 0.09, v0 - 0.12, v0, 0.1, o.sillM ?? m.trim);
  if (o.head) {
    const x = o.head === 'hood' ? 0.18 : 0.1;
    if (o.head === 'hood') ledge(f, u0 - x, u1 + x, v1 + 0.1, v1 + 0.22, 0.13, o.headM ?? m.trim);
    else if (o.head === 'arch') {
      const c = (u0 + u1) / 2,
        k = 0.12;
      for (const [a, b, p, q] of [
        [u0 - 0.1, u0 + w * 0.25, 0, k],
        [u0 + w * 0.25, u1 - w * 0.25, k, k],
        [u1 - w * 0.25, u1 + 0.1, k, 0],
      ])
        f.quad(
          [a, v1 - 0.02 + p * 0.3, 0.02],
          [b, v1 - 0.02 + q * 0.3, 0.02],
          [b, v1 + 0.2 + q, 0.02],
          [a, v1 + 0.2 + p, 0.02],
          o.headM ?? m.trim,
        );
    } else flat(f, u0 - x, u1 + x, v1, v1 + 0.22, 0.02, o.headM ?? m.trim);
  }
  if (o.frame) {
    const k = 0.11,
      e = 0.035;
    flat(f, u0 - k, u0, v0 - 0.05, v1 + k, e, m.trim);
    flat(f, u1, u1 + k, v0 - 0.05, v1 + k, e, m.trim);
    flat(f, u0, u1, v1, v1 + k, e, m.trim);
  }
  if (o.shut) {
    const k = Math.min(0.42, w * 0.5),
      off = st.roll() < (st.age - 0.5) * 0.8;
    for (const a of off ? [u1 + 0.06] : [u0 - 0.06 - k, u1 + 0.06]) flat(f, a, a + k, v0, v1, 0.045, o.shut, 0.3);
  }
}
export function door(f, m, r, st, h, o = {}) {
  const { u0, u1, v0, v1 } = h,
    t = o.t ?? 0.15,
    w = u1 - u0,
    top = o.fan ? v1 - 0.42 : v1,
    shut = st.roll(),
    k = o.k ?? r.int(0, 2),
    D = o.door ?? m.door;
  reveal(f, h, t, o.rev ?? m.wall);
  leaf(f.s, f, D, u0, u1, v0, top, -t);
  if (o.fan) {
    if (knows(f.s, m.glass))
      setPane(f.s, f, m.glass, u0, u1, top, v1, -t, r(), { glaze: 'shop', deep: t, sash: m.trim });
    else flat(f, u0, u1, top, v1, -t, m.glass, r());
    flat(f, u0, u1, top - 0.05, top + 0.06, -t + 0.03, m.trim);
  }
  if (k && !leaf) {
    const p = (m.panel ||= m.M('plain', 0x2a2622)),
      H = top - v0;
    for (const [a, b] of k === 1
      ? [
          [0.12, 0.45],
          [0.55, 0.92],
        ]
      : [[0.1, 0.92]])
      for (const [x, y] of k === 1
        ? [
            [0.14, 0.46],
            [0.54, 0.86],
          ]
        : [
            [0.3, 0.34],
            [0.63, 0.67],
          ])
        flat(f, u0 + w * x, u0 + w * y, v0 + H * a, v0 + H * b, -t + 0.015, p);
  }
  if (shut < st.boarded)
    for (const a of [0.35, 0.62])
      f.quad(
        [u0 - 0.12, v0 + (top - v0) * a, 0.03],
        [u1 + 0.12, v0 + (top - v0) * (a + 0.05), 0.03],
        [u1 + 0.12, v0 + (top - v0) * (a + 0.15), 0.03],
        [u0 - 0.12, v0 + (top - v0) * (a + 0.1), 0.03],
        m.board,
        shut,
      );
  if (o.frame) {
    const e = 0.04,
      x = 0.13;
    flat(f, u0 - x, u0, v0, v1 + x, e, m.trim);
    flat(f, u1, u1 + x, v0, v1 + x, e, m.trim);
    flat(f, u0, u1, v1, v1 + x, e, m.trim);
  } else if (o.head) flat(f, u0 - 0.1, u1 + 0.1, v1, v1 + 0.22, 0.02, o.headM ?? m.trim);
  if (o.steps !== 0) {
    const n = Math.max(1, Math.round(v0 / 0.2));
    for (let i = 0; i < n; i++) ledge(f, u0 - 0.15, u1 + 0.15, 0, v0 - (i * v0) / n - 0.02, 0.3 + i * 0.28, m.step);
  }
}
// Openings along a wall. n across, w wide, from z up; door: which one is the door.
export const row = (W, n, w, z, h, o = {}) =>
  Array.from({ length: n }, (_, i) => {
    const e = o.edge ?? 0,
      u = e + ((W - 2 * e) * (i + 0.5)) / n + (o.at?.[i] ?? 0);
    return i === o.door
      ? { u0: u - 0.48, u1: u + 0.48, v0: o.g, v1: o.g + (o.dh ?? 2.05), door: 1 }
      : i === o.gap
        ? null
        : { u0: u - w / 2, u1: u + w / 2, v0: z, v1: z + h, ...o.x };
  }).filter(Boolean);
// One block of building: plinth, four skins with their windows and doors, dark inside, and the bulk that the damage
// pass needs. holes: per side, street first, then right, back, left. joined: sides with a neighbour against them.
export function block(s, m, r, st, b) {
  const { x0, y0, x1, y1, z1 } = b,
    z0 = b.z0 ?? 0,
    g = b.g ?? 0.3,
    F = faces(s, x0, y0, x1, y1),
    W = b.wall ?? m.wall,
    o = b.o || {};
  s.box(x0 + 0.28, y0 + 0.28, z0, x1 - 0.28, y1 - 0.28, z1 - 0.04, m.dark);
  s.mass(x0, y0, z0, x1, y1, z1);
  F.forEach((f, i) => {
    if (b.skip?.includes(i)) return;
    const H = (b.holes?.[i] || []).filter(h => h.u0 > 0.08 && h.u1 < f.W - 0.08 && h.v1 < z1 - 0.05),
      cut = H.filter(h => h.door);
    skin(f, z0 ? z0 : g, z1, b.walls?.[i] ?? W, H);
    if (!z0) {
      skin(f, 0, g, b.plinth ?? m.plinth, cut, 0.05);
      f.quad([0, g, 0.05], [f.W, g, 0.05], [f.W, g, 0], [0, g, 0], b.plinth ?? m.plinth);
    }
    for (const h of H)
      if (h.door) door(f, m, r, st, h, { ...o, ...b.d, ...h.o });
      else light(f, m, r, st, h, { ...o, ...h.o });
    if (b.corner)
      for (const [a, c] of [
        [0, 0.16],
        [f.W - 0.16, f.W],
      ])
        flat(f, a, c, z0 || g, z1, 0.03, b.corner);
    if (b.band) for (const v of b.band) ledge(f, 0, f.W, v, v + 0.16, 0.05, b.bandM ?? m.trim);
  });
  return F;
}
// One slab of roof between an eave (a, b) and a ridge (c, d), with its underside and edges.
export function slab(s, a, b, c, d, mat, edge, th = 0.13) {
  const up = p => [p[0], p[1], p[2] + th];
  s.quad(up(a), up(b), up(c), up(d), mat);
  s.quad(a, b, c, d, edge);
  for (const [p, q] of [
    [a, b],
    [b, c],
    [d, a],
  ])
    s.quad(p, q, up(q), up(p), edge);
}
// The underside of the slates is bare boarding: nobody sees it but from below, and while the house is going up.
// Pitched roof. axis: which way the ridge runs. eave: overhang at the foot, ends: overhang at each gable, clip: 0..1
// how much of each gable is hipped back, sag: metres the ridge has dropped.
export function gable(s, m, x0, y0, x1, y1, z, rise, axis, o = {}) {
  const Q = axis === 'x' ? (a, b, c) => [a, b, c] : (a, b, c) => [b, a, c],
    [a0, a1, b0, b1] = axis === 'x' ? [x0, x1, y0, y1] : [y0, y1, x0, x1],
    mid = (b0 + b1) / 2 + (o.off || 0),
    roof = o.roof ?? m.roof,
    wall = o.wall ?? m.wall,
    edge = o.edge ?? m.trim,
    eave = o.eave ?? 0.28,
    [e0, e1] = o.ends ?? [0.22, 0.22],
    th = 0.13,
    A0 = a0 - e0,
    A1 = a1 + e1,
    top = z + rise,
    clip = o.clip || 0,
    hc = clip * rise,
    back = clip * (b1 - b0) * 0.32;
  const n = o.sag ? 4 : 1,
    zr = t => top - (o.sag || 0) * sin(t * Math.PI),
    up = p => [p[0], p[1], p[2] + th],
    R0 = A0 + back,
    R1 = A1 - back;
  for (const [b, k] of [
    [b0, -1],
    [b1, 1],
  ]) {
    const run = Math.abs(mid - b),
      sl = rise / run,
      be = b + k * eave,
      ze = z - eave * sl,
      bh = mid + k * run * clip,
      zh = top - hc;
    for (let i = 0; i < n; i++) {
      const t0 = i / n,
        t1 = (i + 1) / n,
        E0 = Q(lerp(A0, A1, t0), be, ze),
        E1 = Q(lerp(A0, A1, t1), be, ze),
        T0 = Q(lerp(R0, R1, t0), mid, zr(t0)),
        T1 = Q(lerp(R0, R1, t1), mid, zr(t1));
      s.quad(up(E0), up(E1), up(T1), up(T0), roof);
      s.quad(E0, E1, T1, T0, (m.under ||= m.M('wood', 0x8a7656)));
      s.quad(E0, E1, up(E1), up(E0), o.gutter ?? edge);
      if (clip) {
        if (!i) s.tri(up(E0), up(T0), up(Q(A0, bh, zh)), roof);
        if (i === n - 1) s.tri(up(E1), up(Q(A1, bh, zh)), up(T1), roof);
      }
    }
    for (const A of [A0, A1]) {
      if (o.bare?.includes(A === A0 ? 0 : 1)) continue;
      const E = Q(A, be, ze),
        T = clip ? Q(A, bh, zh) : Q(A, mid, top),
        dz = o.barge || 0;
      s.quad([E[0], E[1], E[2] - dz], [T[0], T[1], T[2] - dz], up(T), up(E), edge);
    }
  }
  if (clip)
    for (const [A, R] of [
      [A0, R0],
      [A1, R1],
    ]) {
      const p = Q(A, mid - Math.abs(mid - b0) * clip, top - hc),
        q = Q(A, mid + Math.abs(b1 - mid) * clip, top - hc),
        t = Q(R, mid, top);
      s.tri(up(p), up(q), up(t), roof);
      s.quad(p, q, up(q), up(p), edge);
    }
  [a0, a1].forEach((a, i) => {
    if (o.gables && !o.gables[i]) return;
    const gw = o.walls?.[i] ?? wall;
    if (!clip) s.tri(Q(a, b0, z), Q(a, b1, z), Q(a, mid, top), gw);
    else {
      const p = Q(a, mid - Math.abs(mid - b0) * clip, top - hc),
        q = Q(a, mid + Math.abs(b1 - mid) * clip, top - hc);
      s.quad(Q(a, b0, z), Q(a, b1, z), q, p, gw);
    }
  });
  if (o.ridge !== 0)
    for (const k of [-1, 1])
      for (let i = 0; i < n; i++) {
        const t0 = i / n,
          t1 = (i + 1) / n,
          a = lerp(R0, R1, t0),
          b = lerp(R0, R1, t1),
          w = 0.17;
        s.quad(
          Q(a, mid, zr(t0) + th + 0.09),
          Q(b, mid, zr(t1) + th + 0.09),
          Q(b, mid + k * w, zr(t1) + th - 0.06),
          Q(a, mid + k * w, zr(t0) + th - 0.06),
          m.ridge,
        );
      }
}
// Hipped roof, ridge along the longer side.
export function hip(s, m, x0, y0, x1, y1, z, rise, o = {}) {
  const e = o.eave ?? 0.4,
    roof = o.roof ?? m.roof,
    X0 = x0 - e,
    X1 = x1 + e,
    Y0 = y0 - e,
    Y1 = y1 + e,
    i = Math.min(X1 - X0, Y1 - Y0) / 2,
    k = o.top ? clamp(1 - o.top / i, 0.2, 1) : 1,
    j = i * k,
    t = z + rise,
    A = [X0, Y0, z],
    B = [X1, Y0, z],
    C = [X1, Y1, z],
    D = [X0, Y1, z],
    a = [X0 + j, Y0 + j, t],
    b = [X1 - j, Y0 + j, t],
    c = [X1 - j, Y1 - j, t],
    d = [X0 + j, Y1 - j, t];
  s.quad(A, B, b, a, roof);
  s.quad(B, C, c, b, roof);
  s.quad(C, D, d, c, roof);
  s.quad(D, A, a, d, roof);
  if (k < 1) s.quad(a, b, c, d, (m.lead ||= m.M('tar', 0x6c6e70)));
  s.box(X0, Y0, z - 0.16, X1, Y1, z, o.edge ?? m.trim);
  const cap = (p, q) => {
    const w = 0.13,
      L = hypot(q[0] - p[0], q[1] - p[1]) || 1,
      nx = (-(q[1] - p[1]) / L) * w,
      ny = ((q[0] - p[0]) / L) * w;
    for (const g of [-1, 1])
      s.quad(
        [p[0], p[1], p[2] + 0.09],
        [q[0], q[1], q[2] + 0.09],
        [q[0] + nx * g, q[1] + ny * g, q[2] + 0.0],
        [p[0] + nx * g, p[1] + ny * g, p[2] + 0.0],
        m.ridge,
      );
  };
  for (const [p, q] of [
    [A, a],
    [B, b],
    [C, c],
    [D, d],
  ])
    cap(p, q);
  if (k === 1 && hypot(a[0] - c[0], a[1] - c[1]) > 0.1) cap(X1 - X0 > Y1 - Y0 ? a : a, X1 - X0 > Y1 - Y0 ? b : d);
}
// Lean-to: a small block whose roof falls away from the building. side: where its low edge faces (0 street, 1 right, 2
// back, 3 left).
export function lean(s, m, r, st, x0, y0, x1, y1, z, rise, side, o = {}) {
  const e = 0.18,
    roof = o.roof ?? m.roof,
    wall = o.wall ?? m.wall,
    F = block(s, m, r, st, {
      x0,
      y0,
      x1,
      y1,
      z1: z,
      g: o.g ?? 0.15,
      holes: o.holes,
      wall,
      skip: [(side + 2) % 4],
      o: o.o,
      d: o.d,
      corner: o.corner,
      plinth: o.plinth,
    }),
    P = side % 2 ? (b, a, c) => [a, b, c] : (a, b, c) => [a, b, c],
    [a0, a1, lo, hi] =
      side === 0 ? [x0, x1, y0, y1] : side === 2 ? [x0, x1, y1, y0] : side === 1 ? [y0, y1, x1, x0] : [y0, y1, x0, x1],
    k = Math.sign(lo - hi),
    sl = rise / Math.abs(hi - lo);
  slab(
    s,
    P(a0 - e, lo + k * e, z - sl * e),
    P(a1 + e, lo + k * e, z - sl * e),
    P(a1 + e, hi, z + rise),
    P(a0 - e, hi, z + rise),
    roof,
    o.edge ?? m.trim,
    0.1,
  );
  for (const a of [a0, a1]) s.tri(P(a, lo, z), P(a, hi, z), P(a, hi, z + rise), wall);
  return F;
}
export function chimney(s, m, r, x, y, z0, z1, n = 2, along = 'x', o = {}) {
  const L = 0.34 + n * 0.24,
    w = 0.27,
    [dx, dy] = along === 'x' ? [L / 2 + 0.04, w] : [w, L / 2 + 0.04],
    b = o.mat ?? m.stack;
  if (b !== m.wall) s.mats[b].part = 'stack';
  (s.stacks ||= []).push([x, y, z0, z1, along]);
  s.box(x - dx, y - dy, z0, x + dx, y + dy, z1, b);
  s.box(x - dx - 0.07, y - dy - 0.07, z1 - 0.28, x + dx + 0.07, y + dy + 0.07, z1 - 0.1, b);
  const h = o.pot ?? 0.42;
  for (let i = 0; i < n; i++) {
    const t = (i - (n - 1) / 2) * 0.3,
      tall = h * (1 + 0.25 * (((i * 7 + n) % 3) - 1) * (o.odd ?? 1));
    s.cyl(x + (along === 'x' ? t : 0), y + (along === 'x' ? 0 : t), z1, 0.13, z1 + tall, 0.1, 6, m.pot, 0, m.dark);
  }
}
// Attic window on a gable, set in front of the wall because gable ends are one triangle.
export function attic(f, m, r, u, v, w, h, o = {}) {
  flat(f, u - w / 2 - 0.1, u + w / 2 + 0.1, v - 0.1, v + h + 0.1, 0.025, o.frame ?? m.trim);
  if (knows(f.s, m.glass)) {
    setPane(f.s, f, m.glass, u - w / 2, u + w / 2, v, v + h, 0.04, r(), { glaze: 'two', deep: 0.06, sash: m.sash });
    return;
  }
  flat(f, u - w / 2, u + w / 2, v, v + h, 0.04, m.glass, r());
  flat(f, u - 0.035, u + 0.035, v, v + h, 0.05, m.sash);
  flat(f, u - w / 2, u + w / 2, v + h * 0.5 - 0.035, v + h * 0.5 + 0.035, 0.05, m.sash);
}
// Dormer through an eave or on a slope. side as in lean().
export function dormer(s, m, r, st, x, y, z, w, h, dp, side, o = {}) {
  s.push(x, y, 0, side);
  const q = o.wall ?? m.wall,
    F = faces(s, -w / 2, 0, w / 2, dp),
    H = { u0: 0.2, u1: w - 0.2, v0: z + 0.2, v1: z + h - 0.1 };
  skin(F[0], z, z + h, q, [H]);
  light(F[0], m, r, st, H, { sill: 0, ...o.o, t: 0.06 });
  {
    const c = o.cheek ?? q;
    flat(F[1], 0, dp, z, z + h, 0, c);
    flat(F[3], 0, dp, z, z + h, 0, c);
  } // cheek: the sides, slate-hung on a slate roof
  if (o.kind === 'shed')
    slab(
      s,
      [-w / 2 - 0.15, -0.2, z + h],
      [w / 2 + 0.15, -0.2, z + h],
      [w / 2 + 0.15, dp, z + h + dp * 0.25],
      [-w / 2 - 0.15, dp, z + h + dp * 0.25],
      o.roof ?? m.roof,
      m.trim,
      0.1,
    );
  else
    gable(s, m, -w / 2, 0, w / 2, dp, z + h, w * (o.pitch ?? 0.42), 'y', {
      ends: [0.2, 0],
      eave: 0.16,
      gables: [1, 1],
      walls: [undefined, o.roof ?? m.roof],
      wall: o.gw ?? q,
      roof: o.roof,
      bare: [1],
      edge: o.edge,
      barge: 0.06,
    });
  s.pop(); // closed behind with roof, or where the ridge stops short of the slope its pale underside shows
}
// Porches: hood (two brackets), post (open on posts), box (closed in), veranda along a wall.
export function porch(s, m, r, st, kind, x, y, g, o = {}) {
  const w = o.w ?? 1.7,
    d = o.d ?? 1.1,
    zt = g + 2.25;
  if (kind === 'hood') {
    for (const a of [-w / 2 + 0.1, w / 2 - 0.1])
      s.quad([x + a, y, zt - 0.45], [x + a, y - 0.1, zt - 0.45], [x + a, y - 0.55, zt], [x + a, y, zt], m.trim);
    gable(s, m, x - w / 2, y - 0.6, x + w / 2, y, zt, 0.55, 'y', {
      ends: [0.08, 0],
      eave: 0.1,
      gables: [1, 0],
      wall: m.trim,
      bare: [1],
      barge: 0.05,
    });
    return;
  }
  if (kind === 'flat') {
    for (const a of [-w / 2 + 0.1, w / 2 - 0.22]) s.box(x + a, y - 0.4, zt - 0.5, x + a + 0.12, y, zt, m.trim);
    s.box(x - w / 2, y - 0.55, zt, x + w / 2, y, zt + 0.14, m.trim, 0, (m.lead ||= m.M('tar', 0x6c6e70)));
    return;
  }
  if (kind === 'post') {
    for (const a of [-w / 2, w / 2 - 0.1]) s.box(x + a, y - d, 0, x + a + 0.1, y - d + 0.1, zt, m.trim);
    s.box(x - w / 2, y - d, 0, x + w / 2, y, g - 0.05, m.step);
    gable(s, m, x - w / 2, y - d, x + w / 2, y, zt, w * (o.pitch ?? 0.36), 'y', {
      ends: [0.15, 0],
      eave: 0.14,
      gables: [1, 0],
      wall: o.fill ?? m.trim,
      bare: [1],
      barge: 0.08,
    });
    return;
  }
  if (kind === 'box') {
    const q = o.wall ?? m.wall;
    block(s, m, r, st, {
      x0: x - w / 2,
      y0: y - d,
      x1: x + w / 2,
      y1: y,
      z1: zt,
      g,
      skip: [2],
      wall: q,
      corner: o.corner,
      holes: [[{ u0: w / 2 - 0.45, u1: w / 2 + 0.45, v0: g, v1: g + 2.02, door: 1 }], [], [], []],
      o: { t: 0.08 },
      d: o.door,
    });
    gable(s, m, x - w / 2, y - d, x + w / 2, y, zt, w * (o.pitch ?? 0.42), 'y', {
      ends: [0.14, 0],
      eave: 0.14,
      gables: [1, 0],
      wall: q,
      bare: [1],
      barge: 0.06,
    });
    return;
  }
  const x0 = o.x0,
    x1 = o.x1,
    zf = Math.max(0.12, g - 0.06),
    ze = zf + 2.35,
    n = Math.max(2, Math.round((x1 - x0) / 2.1));
  s.box(x0, y - d, 0, x1, y, zf, m.wood);
  slab(
    s,
    [x0 - 0.15, y - d - 0.2, ze],
    [x1 + 0.15, y - d - 0.2, ze],
    [x1 + 0.15, y, ze + d * 0.36],
    [x0 - 0.15, y, ze + d * 0.36],
    o.roof ?? m.roof,
    m.trim,
    0.08,
  );
  s.box(x0, y - d, ze - 0.16, x1, y - d + 0.1, ze + 0.02, m.trim);
  for (let i = 0; i <= n; i++) {
    const a = x0 + ((x1 - x0 - 0.1) * i) / n;
    s.box(a, y - d, zf, a + 0.1, y - d + 0.1, ze - 0.1, m.trim);
    if (o.lace && i < n) {
      const b = x0 + ((x1 - x0 - 0.1) * (i + 1)) / n;
      for (const [u, v] of [
        [a + 0.1, a + 0.55],
        [b, b - 0.45],
      ])
        s.tri([u, y - d + 0.05, ze - 0.16], [v, y - d + 0.05, ze - 0.16], [u, y - d + 0.05, ze - 0.62], m.trim);
    }
    if (o.rail && i < n) {
      const b = x0 + ((x1 - x0 - 0.1) * (i + 1)) / n;
      if (!(o.gate > a - 0.4 && o.gate < b + 0.4))
        for (const v of [0.42, 0.84])
          s.quad(
            [a, y - d + 0.05, zf + v],
            [b, y - d + 0.05, zf + v],
            [b, y - d + 0.05, zf + v + 0.08],
            [a, y - d + 0.05, zf + v + 0.08],
            m.trim,
          );
    }
  }
}
// Canted bay window, n storeys. Sits on a street wall at y.
export function bay(s, m, r, st, x, y, w, g, z1, floors, o = {}) {
  const d = o.d ?? 0.75,
    k = o.k ?? 0.5,
    P = [
      [x - w / 2, y],
      [x - w / 2 + k, y - d],
      [x + w / 2 - k, y - d],
      [x + w / 2, y],
    ],
    q = o.wall ?? m.wall;
  for (let i = 0; i < 3; i++) {
    const [a, b] = [P[i], P[i + 1]],
      L = hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / L,
      uy = (b[1] - a[1]) / L,
      nx = uy,
      ny = -ux,
      at = (u, v, e) => [a[0] + ux * u + nx * e, a[1] + uy * u + ny * e, v],
      f = {
        s,
        W: L,
        at,
        quad: (A, B, C, D, mt, sd) => s.quad(at(...A), at(...B), at(...C), at(...D), mt, sd),
        tri: (A, B, C, mt, sd) => s.tri(at(...A), at(...B), at(...C), mt, sd),
      };
    const H = floors.map(([v, h]) => ({ u0: i === 1 ? 0.14 : 0.1, u1: L - (i === 1 ? 0.14 : 0.1), v0: v, v1: v + h }));
    skin(f, 0, z1, q, H);
    for (const h of H)
      light(f, m, r, st, h, { t: 0.07, glaze: i === 1 ? o.glaze : 'one', sash: o.sash, sillM: o.sillM });
    for (const v of o.band || []) flat(f, 0, L, v, v + 0.16, 0.04, o.bandM ?? m.trim);
  }
  const e = 0.16,
    E = [
      [x - w / 2 - e, y],
      [x - w / 2 + k - e * 0.5, y - d - e],
      [x + w / 2 - k + e * 0.5, y - d - e],
      [x + w / 2 + e, y],
    ];
  const rise = o.rise ?? 0.6,
    T = [
      [x - w / 2 + k * 0.9, y, z1 + rise],
      [x + w / 2 - k * 0.9, y, z1 + rise],
    ],
    z = p => [p[0], p[1], z1 + 0.02],
    lo = p => [p[0], p[1], z1 - 0.14];
  if (o.flat) {
    s.quad(z(E[0]), z(E[1]), z(E[2]), z(E[3]), (m.lead ||= m.M('tar', 0x6c6e70)));
  } else {
    s.tri(z(E[0]), z(E[1]), T[0], o.roof ?? m.roof);
    s.quad(z(E[1]), z(E[2]), T[1], T[0], o.roof ?? m.roof);
    s.tri(z(E[2]), z(E[3]), T[1], o.roof ?? m.roof);
  }
  for (let i = 0; i < 3; i++) s.quad(lo(E[i]), lo(E[i + 1]), z(E[i + 1]), z(E[i]), m.trim);
}
// Sign boards with no readable words. The shared `sign` pattern puts its line of letters .46 m above the material's
// base, so each board gets its own base.
export const signM = (m, s, hex, v0, v1, o = {}) =>
  s.material({
    type: 'sign',
    c: srgb(hex),
    age: m.age ?? 0.2,
    old: 0,
    org: [0, 0, s.t.z + (v0 + v1) / 2 - 0.46],
    ...o,
  });
export function board(s, m, f, u0, u1, v0, v1, hex, seed, d = 0.1) {
  const q = signM(m, s, hex, v0, v1);
  ledge(f, u0, u1, v0, v1, d, m.trim);
  flat(f, u0 + 0.06, u1 - 0.06, v0 + 0.06, v1 - 0.06, d + 0.015, q, seed);
}
// Hanging sign on a bracket, square to the wall: a painted device, not a word.
export function hanging(s, m, r, x, y, z, hex, dev, o = {}) {
  const d = o.d ?? 1,
    w = o.w ?? 0.75,
    h = o.h ?? 0.95,
    y1 = y - d + w * 0.5 + 0.02,
    c = m.M('plain', hex, { old: 0 }),
    e = m.M('plain', dev, { old: 0 });
  s.box(x - 0.03, y - d - 0.08, z, x + 0.03, y, z + 0.07, m.iron);
  s.quad([x, y, z - 0.5], [x, y - 0.07, z - 0.5], [x, y - 0.6, z], [x, y - 0.52, z], m.iron);
  const Y0 = y - d,
    Y1 = Y0 + w;
  s.box(x - 0.035, Y0, z - h - 0.08, x + 0.035, Y1, z - 0.06, m.trim);
  for (const k of [-1, 1]) {
    const X = x + k * 0.045,
      zz = z - h;
    s.quad([X, Y0 + 0.07, zz], [X, Y1 - 0.07, zz], [X, Y1 - 0.07, z - 0.14], [X, Y0 + 0.07, z - 0.14], c);
    const cy = (Y0 + Y1) / 2,
      cz = z - h / 2 - 0.08,
      R = w * 0.24,
      X2 = x + k * 0.055;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.2832,
        b = ((i + 1) / 6) * 6.2832;
      s.tri(
        [X2, cy, cz],
        [X2, cy + cos(a) * R, cz + sin(a) * R * 1.2],
        [X2, cy + cos(b) * R, cz + sin(b) * R * 1.2],
        e,
      );
    }
  }
}
