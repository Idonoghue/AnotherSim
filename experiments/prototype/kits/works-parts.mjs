// Parts for 1850 to 1904 workplaces: roofs you can see the slates of, stacks, headgear timbers, wheels, yards and what
// stands about in them.
// Rules: r shapes the building, st.roll only decay and what is lying in the yard. Works in Node and the browser.
// Nothing here may leave 0..W by 0..D.
import { srgb } from '../../buildings/shade.mjs';
import * as P from '../../buildings/parts.mjs';
import { grown } from '../../buildings/plants.mjs';
import { begin, rect, ring, solid, skin, circle } from '../../buildings/blocks.mjs';
import { mold } from '../../buildings/walkup.mjs';
import { emptied } from '../../buildings/ruin.mjs';
import { SKIN, loadOf } from './panes.mjs';
import { wreck, crumble } from './works-ruin.mjs';
import { Years, note, drop, upTo, shrink, building, risen, warp, odds } from './years.mjs';
export { P, srgb, grown, rect, ring, circle, mold, skin, solid };

export const SLATE = [0x4a4e56, 0x545860, 0x4c4c52, 0x585c5c],
  TILE = [0x8a4c36, 0x945640, 0x7c4632],
  BRICK = [0x8c4c3a, 0x94543e, 0x7c4638, 0x9c5e44],
  STONE = [0xa09684, 0x948c80, 0xaca08a, 0x8c8272],
  TRIM = [0xbcb09c, 0xb0a48e, 0xc8bca4],
  IRON = 0x3a3c3e,
  COAL = 0x1e1d1e;

// Everything a kit needs. work: how much of the place is at work, 0 to 1, from state.work (all of it if nobody says;
// state.idle is the same as 0). busy: any work at all. kept: shut perhaps, but looked after.
// c.some(least, most): a share that grows with work. c.puff(x, y, z, how much): smoke, listed only while at work:
// s.info.smoke = [[x, y, z, amount], ...] in the kit's own frame.
export function start(s, r, W, D, st, table, tough = 1) {
  const sd = 1 + Math.floor(st.roll.fork()() * 99990),
    lamps = s.lamps.length;
  if (st.empty > 0) Object.assign(st, emptied(st.empty, tough));
  const hurt = st.ruin || 0;
  st.tags = 0;
  st.buff = 0;
  st.trash = 0; // no spray paint, plastic bags or sofas in 1904: neglect() below does its own
  const c = begin(s, r, W, D, st, table),
    empty = st.empty > 0 || c.vac || c.gone || hurt > 0;
  st.ruin = 0;
  c.work = empty || st.idle ? 0 : clamp(st.work ?? 1);
  c.busy = c.work > 0.02;
  c.some = (a, b) => a + (b - a) * c.work;
  c.kept = !empty;
  c.yr = st.empty || 0;
  c.smoke = [];
  c.life = [];
  if (s.info) {
    s.info.smoke = c.smoke;
    s.info.life = c.life;
    s.info.busy = c.busy;
    s.info.work = c.work;
  }
  c.m = c.mats();
  add(c.m, c);
  c.q = c.st.roll;
  c.puff = (x, y, z, k = 0.3) => {
    if (c.busy) c.smoke.push([x, y, z, k * (0.35 + 0.65 * c.work)]);
  };
  // Last of all: damage (works-ruin.mjs, so st.ruin is hidden from the shared pass), then whatever rolled over the
  // boundary stops at the boundary, and nothing hangs below the floor.
  if (!st.chart) {
    st.chart = 1;
    st.bend = (q, n, k0) => {
      if (hurt > 0) {
        wreck(q, n, k0, Math.min(1, hurt), sd);
        q.lamps.length = lamps;
        if (hurt > 1) crumble(q, n, k0, hurt - 1, sd, W, D);
      }
      const T = q.t,
        f = T.r;
      for (let i = n * 9 + 2; i < q.n * 9; i += 3) if (q.pos[i] < T.z) q.pos[i] = T.z;
      for (let i = n; i < q.n; i++) {
        if (q.mats[q.mat[i]].type === 'leaf') continue;
        for (let k = i * 9; k < i * 9 + 9; k += 3) {
          const dx = q.pos[k] - T.x,
            dy = q.pos[k + 1] - T.y;
          let x = f === 0 ? dx : f === 1 ? dy : f === 2 ? -dx : -dy,
            y = f === 0 ? dy : f === 1 ? -dx : f === 2 ? -dy : dx;
          if (x >= 0 && x <= W && y >= 0 && y <= D) continue;
          x = x < 0 ? 0 : x > W ? W : x;
          y = y < 0 ? 0 : y > D ? D : y;
          const p = q.xf(x, y, 0);
          q.pos[k] = p[0];
          q.pos[k + 1] = p[1];
        }
      }
    };
  }
  // What the works has gathered since it opened (years.mjs). A kit calls c.grow() to have it; one that doesn't stands
  // complete from the first day. const n = c.mark(); ...draw...; c.due('name', from, to, n) takes away what was drawn
  // if its year, somewhere from..to, hasn't come. up: the height of its eaves, for a building: it goes up in three
  // stages. c.grime: how black the ground has got. Kilns, sheds full of machines and the like are there from the start:
  // they were paid for. What comes later is what a works puts up out of its monthly upkeep.
  c.grime = 1;
  c.ghosts = [];
  c.grow = () => {
    c.T = new Years(st, sd);
    c.grime = clamp(0.2 + c.T.y / 12);
    return c;
  };
  c.mark = () => [...note(s), c.smoke.length, c.life.length];
  c.due = (key, from, to, n, soft, up) => {
    const T = c.T;
    const t = T && T.when([from, to], key);
    if (!T || (T.now(soft) >= t && !up)) return true;
    if (up && T.y >= t) {
      const k = building(T, t);
      if (k < 3) risen(s, n, k === 1 ? up * 0.35 : up);
      return true;
    }
    c.ghosts.push(...s.masses.slice(n[1]));
    drop(s, n);
    c.smoke.length = n[3];
    c.life.length = n[4];
    return false;
  };
  return c;
}
// What moves when life/ draws it. A scene with `leave: { wheels: 1, ... }` has these drawn as ever, so that all dice
// are thrown, and then taken out again; s.info.life says what stood where, in the kit's own frame:
// { what, at: [x, y, z], rot in quarter turns, cols: the colours it had, ... }. Without `leave` nothing changes.
// life/works.mjs is the only one that asks.
export function moving(c, what, [x, y, z = 0, rot = 0], o, draw) {
  const { s } = c,
    n = s.leave?.[what] && note(s),
    k = c.life?.length;
  const v = draw();
  if (!n) return v;
  const cols = new Map();
  for (let i = n[0]; i < s.n; i++) {
    const q = s.mats[s.mat[i]].c;
    cols.set(q.join(), q);
  }
  drop(s, n);
  if (c.life) {
    c.life.length = k;
    c.life.push({ what, at: s.xf(x, y, z), rot: (s.t.r + rot) & 3, cols: [...cols.values()], ...o });
  }
  return v;
}
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
// What is only one colour gets a finish by what it plainly is: dark and grey is iron, pale and warm is cut stone, the
// rest is paint. A wall is rendered.
const finish = c => {
  const [a, , b] = c,
    l = Math.max(...c);
  return l < 0.075 && a < b * 1.8 ? SKIN.iron : l > 0.28 && a < b * 2.4 ? SKIN.stone : SKIN.paint;
};
function add(m, c) {
  const { s, r } = c,
    M0 = m.M;
  for (const q of s.mats) if (q.type === 'plain' && !q.core && !q.skin) q.skin = finish(q.c);
  if (s.mats[m.door]?.type === 'plain') s.mats[m.door].skin = SKIN.paint;
  for (const q of s.mats) if (q.type === 'shingle') q.tint = loadOf(c.st, 0);
  if (s.mats[m.wall]?.type === 'plain') s.mats[m.wall].skin = SKIN.render;
  const M = (m.M = (type, hex, x = {}) =>
    M0(type, hex, type === 'plain' && !x.core ? { skin: finish(srgb(hex)), ...x } : x));
  m.iron = M('plain', IRON, { real: 1 });
  m.paint = M('plain', r.pick([0x3c5246, 0x4c3a32, 0x3a4854, 0x5a3430]));
  m.coal = M('heap', 0x1b1a1a, { plant: 1, c2: srgb(0x373534), size: 0.13, round: 80 });
  m.plank = M('wood', 0x6c5a46);
  m.pale = M('wood', 0x9c8664);
  m.tarred = M('wood', 0x3a332c);
  m.rust = M('plain', 0x5c4032, { skin: SKIN.iron, age: 0.7 });
  m.white = M('plain', 0xd0c8b4);
  m.ridge = M('plain', 0x4a4644, { skin: 0 });
  m.soot = M('plain', 0x2a2826);
  m.under = M('wood', 0x4a3e32);
  m.bank = s.material({ type: 'grass', c: srgb(0x55603a), age: 0.2, plant: 1 });
  m.earth = M('dirt', 0x77684f, { plant: 1 });
}

// ---- Simple solids
// A square timber or iron bar between two points. Far away it is drawn thicker instead of being left out, because
// headgear and frames are the outline.
export function strut(s, a, b, w, h, mat) {
  const T = s.thin;
  if (T) {
    w = Math.max(w, T);
    h = Math.max(h, T);
  }
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d);
  if (l < 0.02) return;
  const n = d.map(v => v / l),
    q = Math.hypot(n[0], n[1]),
    e = q > 1e-3 ? [((n[1] / q) * w) / 2, ((-n[0] / q) * w) / 2, 0] : [w / 2, 0, 0],
    u = q > 1e-3 ? [(((-n[2] * n[0]) / q) * h) / 2, (((-n[2] * n[1]) / q) * h) / 2, (q * h) / 2] : [0, h / 2, 0];
  const R = p =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => [0, 1, 2].map(k => p[k] + e[k] * i + u[k] * j)),
    A = R(a),
    B = R(b);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) & 3;
    s.quad2(A[i], A[j], B[j], B[i], mat);
  }
  if (!T) {
    s.quad2(...A, mat);
    s.quad2(...B, mat);
  }
}
export function poly(s, pts, mat, seed = 0) {
  const q = pts.filter((p, i) => {
    const o = pts[(i + 1) % pts.length];
    return Math.abs(p[0] - o[0]) + Math.abs(p[1] - o[1]) + Math.abs(p[2] - o[2]) > 0.01;
  });
  for (let i = 1; i < q.length - 1; i++) s.tri(q[0], q[i], q[i + 1], mat, seed);
}
// Rim, hub and spokes standing upright. axis 'y': the disc faces the street. o: spokes, w (width of rim), t (depth of
// rim), paddles
export function wheel(s, x, y, z, R, axis, mat, o = {}) {
  const n = o.n ?? 16,
    w = Math.max(o.w ?? 0.3, s.thin),
    t = Math.max(o.t ?? 0.25, s.thin * 0.8),
    at = (a, q, d) =>
      axis === 'y'
        ? [x + Math.cos(a) * q, y + d, z + Math.sin(a) * q]
        : [x + d, y + Math.cos(a) * q, z + Math.sin(a) * q],
    T = 6.28318;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * T,
      b = ((i + 1) / n) * T;
    s.quad2(at(a, R, -w / 2), at(b, R, -w / 2), at(b, R, w / 2), at(a, R, w / 2), mat);
    s.quad2(at(a, R - t, -w / 2), at(b, R - t, -w / 2), at(b, R - t, w / 2), at(a, R - t, w / 2), mat);
    for (const d of [-w / 2, w / 2]) s.quad2(at(a, R - t, d), at(b, R - t, d), at(b, R, d), at(a, R, d), mat);
  }
  for (let i = 0, k = o.spokes ?? 6; i < k; i++) {
    const a = ((i + 0.25) / k) * T;
    strut(s, at(a, 0, 0), at(a, R - t * 0.5, 0), o.sw ?? 0.12, o.sw ?? 0.12, o.spoke ?? mat);
  }
  if (o.hub !== 0) strut(s, at(0, 0, -(o.hub ?? w) * 0.8), at(0, 0, (o.hub ?? w) * 0.8), R * 0.2, R * 0.2, mat);
}
// Things put down by hand: turned a little, sagging a little, no two alike. fn draws one of them, about (x, y).
const putDown = (s, x, y, fn, turn = 0.09, sag = 0.05) => {
  const n = note(s);
  fn();
  const a = (odds(x, y, 'turned') - 0.5) * 2 * turn,
    c = Math.cos(a),
    k = Math.sin(a),
    g = odds(x, y, 'sag');
  warp(s, n, (u, v, z) => {
    const p = u - x,
      q = v - y;
    return [p * c - q * k - p, p * k + q * c - q, z > 0.05 ? -sag * odds(Math.round(u * 5), Math.round(v * 5), g) : 0];
  });
};
// A round heap or a long one, with slumped sides. Coal, clay, sand, spoil.
export function heap(c, x, y, Rx, Ry, H, mat, top = mat) {
  const { s, r, W, D } = c,
    from = s.n,
    n = 12,
    g = r.fork(),
    K = [
      [1, 0],
      [0.72, 0.42],
      [0.36, 0.82],
    ],
    cl = (v, m) => Math.max(0.05, Math.min(m - 0.05, v)),
    J = Array.from({ length: n }, () => g.range(0.78, 1.12)),
    pt = (i, k) => {
      const a = (i / n) * 6.28318,
        [q, h] = K[k],
        j = J[i % n];
      return [
        cl(x + Math.cos(a) * Rx * q * j, W),
        cl(y + Math.sin(a) * Ry * q * j, D),
        k ? H * h * (0.8 + 0.22 * J[(i * 5 + k) % n]) : 0.03,
      ];
    };
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 2; k++)
      s.quad2(pt(i, k), pt((i + 1) % n, k), pt((i + 1) % n, k + 1), pt(i, k + 1), k ? top : mat);
    s.tri(pt(i, 2), pt((i + 1) % n, 2), [x, y, H], top);
  }
  s.smooth(from, 80);
  if (!s.thin)
    for (let i = 0; i < 12; i++) {
      const a = odds(x, y, i) * 6.28,
        q = 0.5 + 0.62 * odds(x, y, i, 'far'),
        e = 0.07 + 0.1 * odds(x, y, i, 'big'),
        X = cl(x + Math.cos(a) * Rx * q, W),
        Y = cl(y + Math.sin(a) * Ry * q, D),
        z = q > 1 ? 0.03 : H * Math.max(0.03, 0.9 - 0.9 * q);
      s.tri([X - e, Y - e, z], [X + e, Y - e * 0.5, z], [X, Y, z + e * 1.6], top, 0.3);
      s.tri([X + e, Y - e * 0.5, z], [X, Y + e, z], [X, Y, z + e * 1.6], top, 0.7);
    } // lumps that rolled
}
// Irregular patch of ground: worn earth, coal dust, weeds.
let lay = 0;
export function patch(c, x, y, R, type, hex, z = 0.045, o = {}) {
  const { s, W, D } = c,
    g = o.g ?? c.r.fork(),
    n = 11,
    M = typeof type === 'number' ? type : s.material({ type, c: srgb(hex), age: 0.2, ...o.x }),
    cl = (v, m) => Math.max(0.02, Math.min(m - 0.02, v)),
    Q = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 6.28318,
        q = g.range(o.lo ?? 0.7, 1.12);
      return [cl(x + Math.cos(a) * R * q, W), cl(y + Math.sin(a) * (o.Ry ?? R) * q, D), z];
    });
  for (let i = 0; i < n; i++) s.tri([cl(x, W), cl(y, D), z], Q[i], Q[(i + 1) % n], M);
}
export function log(s, x, y, z, L, R, axis, mat, n = 6, end = mat) {
  const f = axis === 'x' ? (a, u, v) => [x + a, y + u, z + v] : (a, u, v) => [x + u, y + a, z + v];
  if (s.thin > R * 2.6) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28318,
      b = ((i + 1) / n) * 6.28318,
      p = [Math.cos(a) * R, Math.sin(a) * R + R],
      q = [Math.cos(b) * R, Math.sin(b) * R + R];
    s.quad2(f(0, ...p), f(L, ...p), f(L, ...q), f(0, ...q), mat, i * 0.11);
    if (i > 0 && i < n - 1) for (const e of [0, L]) s.tri(f(e, R, R), f(e, ...p), f(e, ...q), end, 0.6);
  }
}

// ---- Walls and roofs
// A building: window walls on four sides, dark inside. o goes to skin(); o.on = { side: {...} } changes one wall, false
// leaves it out. o.quoin: corner stones. o.belt: string course at each floor.
export function block(c, x0, y0, x1, y1, h, n = 1, o = {}) {
  const { s, r, st } = c,
    m = o.m ?? c.m,
    p = rect(x0, y0, x1, y1),
    F = ring(s, p),
    z0 = o.z0 ?? 0,
    fh = (h - z0) / n,
    wall = o.wall ?? m.wall;
  solid(s, m, p, z0, h);
  for (const f of F) {
    const x = o.on?.[f.side];
    if (x === false) {
      f.box(0, z0, f.W, h, -0.34, 0, wall);
      continue;
    }
    skin(f, m, r, st, z0, h, n, {
      bay: 3.2,
      w: 1.3,
      h: Math.min(2, fh - 1.4),
      sill: 1,
      div: 2,
      frame: m.white,
      sills: m.trim,
      ac: 0,
      ...o,
      wall,
      ...x,
    });
  }
  if (o.belt) for (let k = 1; k < n; k++) mold(F, z0 + k * fh - 0.12, 0.22, 0.1, o.belt);
  if (o.eave) mold(F, h - 0.34, 0.34, 0.22, o.eave);
  if (o.plinth) mold(F, z0, 0.55, 0.12, o.plinth);
  if (o.quoin) for (const f of F) for (const u of [0, f.W - 0.55]) f.box(u, z0, u + 0.55, h, -0.1, 0.07, o.quoin);
  for (const f of F) c.climb(f, h - 0.4);
  return { x0, y0, x1, y1, h, z0, p, F, n, fh };
}
// Pitched roof with thickness, eaves, ridge and real gable ends. o: axis, rise, mat, wall, over (eaves), verge, hip
// [k0, k1] (0 gable .. 1 full hip), cope (stone gable coping), z, ridge, lights (share of the slope glazed), vents
export function pitch(c, b, o = {}) {
  const { s, r } = c,
    m = o.m ?? c.m,
    z = o.z ?? b.h,
    ax = o.axis ?? (b.x1 - b.x0 >= b.y1 - b.y0 ? 'x' : 'y'),
    Q = ax === 'x' ? (a, d, h) => [a, d, h] : (a, d, h) => [d, a, h],
    [a0, a1, b0, b1] = ax === 'x' ? [b.x0, b.x1, b.y0, b.y1] : [b.y0, b.y1, b.x0, b.x1],
    half = (b1 - b0) / 2,
    mid = (b0 + b1) / 2,
    rise = o.rise ?? half * 0.75,
    ov = o.over ?? 0.35,
    th = o.th ?? 0.16,
    mat = o.mat ?? m.shingle,
    wall = o.wall ?? m.wall,
    [k0, k1] = o.hip || [0, 0],
    L = a1 - a0,
    i0 = Math.min(L * 0.49, k0 * half * (o.hipk ?? 0.9)),
    i1 = Math.min(L * 0.49, k1 * half * (o.hipk ?? 0.9)),
    ve = o.cope ? -0.3 : (o.verge ?? 0.22),
    e0 = k0 === 1 ? ov : ve,
    e1 = k1 === 1 ? ov : ve;
  const sl = rise / half,
    low = -ov / half,
    pt = (sg, a, v, d = 0) => Q(a, mid + sg * half * (1 - v), z + rise * v + d),
    top = z + rise;
  for (const sg of [-1, 1]) {
    const E = [
      [a0 - e0, low],
      [a1 + e1, low],
      [a1 + e1, 1 - k1],
      [a1 - i1 + (k1 ? 0 : e1), 1],
      [a0 + i0 - (k0 ? 0 : e0), 1],
      [a0 - e0, 1 - k0],
    ];
    if (k0 === 1) E[5] = E[0];
    if (k1 === 1) E[2] = E[1];
    const up = E.map(([a, v]) => pt(sg, a, v, th)),
      dn = E.map(([a, v]) => pt(sg, a, v));
    poly(s, up, mat);
    poly(s, dn, m.under);
    s.quad(dn[0], dn[1], up[1], up[0], o.fascia ?? m.under);
    if (k1 < 1) s.quad(dn[1], dn[2], up[2], up[1], o.fascia ?? m.under);
    if (k0 < 1) s.quad(dn[0], dn[5], up[5], up[0], o.fascia ?? m.under);
    if (k1 === 0) s.quad(dn[2], dn[3], up[3], up[2], m.under);
  }
  for (const [a, k, i, g, e] of [
    [a0, k0, i0, -1, e0],
    [a1, k1, i1, 1, e1],
  ]) {
    const v = 1 - k;
    if (k < 1 && o.open !== 1) poly(s, [Q(a, b0, z), Q(a, b1, z), pt(1, a, v), pt(-1, a, v)], wall);
    if (k) {
      const v2 = k === 1 ? low : v,
        A = pt(-1, a + g * e, v2, th),
        B = pt(1, a + g * e, v2, th),
        T = pt(1, a - g * i, 1, th);
      s.tri(A, B, T, mat);
      s.quad(
        A,
        B,
        B.map((x, j) => (j === 2 ? x - th : x)),
        A.map((x, j) => (j === 2 ? x - th : x)),
        m.under,
      );
      for (const q of [A, B]) strut(s, q, T, 0.24, 0.14, o.ridge ?? m.ridge);
    } else if (o.cope)
      for (const sg of [-1, 1]) {
        const w = 0.42,
          A = pt(sg, a - (g * w) / 2, low * 0.4, 0.2),
          B = pt(sg, a - (g * w) / 2, 1, 0.24);
        strut(s, A, B, w, 0.3, o.cope);
      }
  }
  if (rise > 0.3)
    strut(
      s,
      pt(1, a0 + i0 - (k0 ? 0 : Math.max(0, e0)), 1, th),
      pt(1, a1 - i1 + (k1 ? 0 : Math.max(0, e1)), 1, th),
      0.3,
      0.18,
      o.ridge ?? m.ridge,
    );
  const w = half * 0.36;
  {
    const A = Q(a0 + 1 + i0 * 0.7, mid - w, z),
      B = Q(a1 - 1 - i1 * 0.7, mid + w, z + rise * 0.62);
    if (L > 4 && rise > 1.2) s.mass(...A, ...B);
  }
  const R = {
    at: pt,
    a0,
    a1,
    mid,
    half,
    rise,
    z,
    top: top + th,
    ax,
    L,
    pane: (sg, u0, u1, v0, v1, fr = m.iron) => {
      s.quad(
        pt(sg, u0 - 0.1, v0 - 0.02, th + 0.04),
        pt(sg, u1 + 0.1, v0 - 0.02, th + 0.04),
        pt(sg, u1 + 0.1, v1 + 0.02, th + 0.04),
        pt(sg, u0 - 0.1, v1 + 0.02, th + 0.04),
        fr,
      );
      s.quad(
        pt(sg, u0, v0, th + 0.08),
        pt(sg, u1, v0, th + 0.08),
        pt(sg, u1, v1, th + 0.08),
        pt(sg, u0, v1, th + 0.08),
        m.glass,
        r(),
      );
    },
  };
  if (o.lights) {
    const n = Math.max(1, Math.round((L - 2) / (o.lights.every ?? 3.4))),
      g = (L - 2) / n;
    for (const sg of o.lights.sides ?? [-1, 1])
      for (let i = 0; i < n; i++)
        R.pane(
          sg,
          a0 + 1 + g * (i + 0.5) - (o.lights.w ?? 1.1) / 2,
          a0 + 1 + g * (i + 0.5) + (o.lights.w ?? 1.1) / 2,
          o.lights.v?.[0] ?? 0.35,
          o.lights.v?.[1] ?? 0.68,
        );
  }
  if (o.vents)
    for (let i = 0; i < o.vents; i++) {
      const u = a0 + (L * (i + 0.5)) / o.vents,
        q = o.vs ?? 0.7,
        A = Q(u, mid, 0);
      louvre(c, A[0], A[1], z + rise - 0.25, q, 1.1 + q * 0.5, mat);
    }
  if (o.long) {
    // ridge ventilator the length of the roof
    const q = o.long,
      A = Q(a0 + 1.5, mid - q, 0),
      B = Q(a1 - 1.5, mid + q, 0),
      z1 = top - q * sl * 0.6,
      u = 1.15;
    const x0 = A[0],
      y0 = A[1],
      x1 = B[0],
      y1 = B[1];
    s.box(x0, y0, z1 - 0.4, x1, y1, z1 + u, m.under);
    const N = Math.round((L - 3) / 1.5);
    for (const sg of [-1, 1])
      for (let i = 0; i < N; i++) {
        const u0 = a0 + 1.5 + ((L - 3) * (i + 0.12)) / N,
          u1 = a0 + 1.5 + ((L - 3) * (i + 0.88)) / N,
          y = mid + sg * (q + 0.04);
        s.quad(
          Q(u0, y, z1 + 0.3),
          Q(u1, y, z1 + 0.3),
          Q(u1, y, z1 + u - 0.15),
          Q(u0, y, z1 + u - 0.15),
          o.slats ?? m.white,
          0.3,
        );
      }
    pitch(
      c,
      { x0, y0, x1, y1, h: z1 + u },
      { m, axis: ax, rise: q * sl * 0.9, mat, wall: m.under, over: 0.3, th: 0.12, ridge: o.ridge },
    );
  }
  return R;
}
export function louvre(c, x, y, z, w, h, roofM) {
  const { s, m } = c;
  s.box(x - w, y - w, z - 0.3, x + w, y + w, z + h, m.under);
  for (let k = 0; k < 3; k++)
    s.box(
      x - w - 0.06,
      y - w - 0.06,
      z + 0.2 + (k * (h - 0.2)) / 3,
      x + w + 0.06,
      y + w + 0.06,
      z + 0.2 + ((k + 0.55) * (h - 0.2)) / 3,
      m.white,
    );
  const q = w + 0.25,
    t = z + h;
  for (let i = 0; i < 4; i++) {
    const K = rect(x - q, y - q, x + q, y + q),
      a = K[i],
      b = K[(i + 1) & 3];
    s.tri([...a, t], [...b, t], [x, y, t + w * 1.5], roofM);
  }
}
// Saw-tooth roof over a shed: slate on the long slope, glass on the short. face +1 or -1 says which way the glass looks
// along the cross axis.
export function northlight(c, b, k, rise, axis = 'x', face = 1, o = {}) {
  const { s, r } = c,
    m = o.m ?? c.m,
    Q = axis === 'x' ? (a, d, h) => [a, d, h] : (a, d, h) => [d, a, h],
    [a0, a1, b0, b1] = axis === 'x' ? [b.x0, b.x1, b.y0, b.y1] : [b.y0, b.y1, b.x0, b.x1],
    n = Math.max(2, Math.round((b1 - b0) / k)),
    d = (b1 - b0) / n,
    h = b.h,
    wall = o.wall ?? m.wall,
    g = d * 0.24,
    N = Math.max(2, Math.round((a1 - a0) / 2.4));
  const mat = o.mat ?? m.shingle;
  for (let i = 0; i < n; i++) {
    const e = face > 0 ? b0 + (i + 1) * d : b0 + i * d,
      l = face > 0 ? e - d : e + d,
      t = face > 0 ? e - g : e + g,
      top = h + rise; // l low edge, t ridge, e foot of the glass
    s.quad(Q(a0, l, h), Q(a1, l, h), Q(a1, t, top), Q(a0, t, top), mat);
    s.quad(Q(a0, e, h), Q(a1, e, h), Q(a1, t, top), Q(a0, t, top), m.white);
    for (let j = 0; j < N; j++) {
      const u = a0 + ((a1 - a0) * (j + 0.06)) / N,
        v = a0 + ((a1 - a0) * (j + 0.94)) / N,
        p = (a, q) => Q(a, e + (t - e) * q + face * 0.05, h + rise * q + 0.02);
      s.quad(p(u, 0.16), p(v, 0.16), p(v, 0.9), p(u, 0.9), m.glass, r());
    }
    strut(
      s,
      Q(a0, t, top + 0.04),
      Q(a1, t, top + 0.04),
      0.26,
      0.16,
      (m.crest ??= m.M('plain', 0x5b5854, { skin: SKIN.stone, age: 0.45 })),
    );
    /* a crest of short grey pieces, jointed and weathered like the slates */ strut(
      s,
      Q(a0, e, h + 0.08),
      Q(a1, e, h + 0.08),
      0.3,
      0.16,
      m.iron,
    ); // ridge and valley gutter
    for (const a of [a0, a1]) {
      s.tri(Q(a, l, h), Q(a, e, h), Q(a, t, top), wall);
      strut(s, Q(a, l, h + 0.06), Q(a, t, top + 0.06), 0.34, 0.16, m.trim);
    }
  }
  s.mass(b.x0 + 1, b.y0 + 1, h - 0.2, b.x1 - 1, b.y0 + (b.y1 - b.y0) * 0.38, h + rise * 0.5);
}
// Flat lead or gravel roof behind a parapet.
export function flat(c, b, hp = 0.8, o = {}) {
  const { s } = c,
    m = o.m ?? c.m,
    { x0, y0, x1, y1, h } = b,
    t = 0.34,
    w = o.wall ?? m.wall,
    cap = o.cap ?? m.trim;
  s.quad([x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h], o.roof ?? m.roof);
  for (const f of b.F) {
    f.box(0, h - 0.2, f.W, h + hp, -t, 0, w);
    f.box(-0.12 * f.e0, h + hp, f.W + 0.12 * f.e1, h + hp + 0.18, -t - 0.08, 0.12, cap);
  }
}
export function arched(f, m, u, w, h, o = {}) {
  // big double doors under a round or flat head
  const H = h - (o.arch ? w * 0.35 : 0),
    leaf = o.leaf ?? m.paint;
  f.box(u - w / 2 - 0.28, 0, u + w / 2 + 0.28, H, 0, 0.09, m.trim);
  if (o.arch) {
    const p = (j, q) => {
      const y = (j / 8) * Math.PI;
      return [u - Math.cos(y) * (w / 2 + q), H + Math.sin(y) * (w * 0.35 + q)];
    };
    for (let j = 0; j < 8; j++) {
      f.quad([...p(j, 0), 0.09], [...p(j + 1, 0), 0.09], [...p(j + 1, 0.28), 0.09], [...p(j, 0.28), 0.09], m.trim);
      f.tri([u, H, 0.11], [...p(j, 0), 0.11], [...p(j + 1, 0), 0.11], o.open ? m.dark : leaf);
    }
  } else f.box(u - w / 2 - 0.28, h, u + w / 2 + 0.28, h + 0.32, 0, 0.12, m.trim);
  f.box(u - w / 2, 0, u + w / 2, H, 0.05, 0.12, o.open ? m.dark : leaf);
  if (o.open) {
    for (const e of [-1, 1]) f.box(u + e * (w / 2 + 0.06), 0, u + e * (w * 0.98), H * 0.97, 0.1, 0.18, leaf);
  } else {
    f.box(u - 0.05, 0, u + 0.05, H, 0.12, 0.15, m.iron);
    for (const v of [0.18, 0.74]) f.box(u - w / 2, H * v, u + w / 2, H * v + 0.1, 0.12, 0.16, m.iron);
  }
}
export function steps(f, m, u, w = 1.1, h = 2.2, n = 2) {
  f.box(u - w / 2 - 0.16, 0, u + w / 2 + 0.16, h + 0.3, 0, 0.08, m.trim);
  f.box(u - w / 2, 0.3, u + w / 2, h, 0.08, 0.13, m.door);
  for (let i = 0; i < n; i++)
    f.box(u - w / 2 - 0.2, 0, u + w / 2 + 0.2, (0.3 * (n - i)) / n, 0, 0.35 * (i + 1), m.stone);
}
// Loading doors one above the other, under a gabled hoist box.
export function hoist(c, f, u, h, floors, fh, o = {}) {
  const { s, m } = c,
    z0 = o.z0 ?? 0;
  for (let k = o.from ?? 1; k < floors; k++) {
    const v = z0 + k * fh;
    f.box(u - 0.95, v, u + 0.95, v + 2.4, 0, 0.08, m.trim);
    f.box(u - 0.75, v + 0.1, u + 0.75, v + 2.25, 0.08, 0.13, c.busy && k === floors - 2 ? m.dark : m.paint);
    f.box(u - 0.9, v - 0.12, u + 0.9, v + 0.05, 0, 0.55, m.plank);
  }
  const t = h - 0.2,
    d = o.d ?? 1.5;
  f.box(u - 1.05, t, u + 1.05, t + 2.1, -0.6, d, o.mat ?? m.tarred);
  f.quad([u - 1.3, t + 2, d + 0.25], [u, t + 3.1, d + 0.25], [u, t + 3.1, -2.4], [u - 1.3, t + 2, -2.4], m.shingle);
  f.quad([u + 1.3, t + 2, d + 0.25], [u, t + 3.1, d + 0.25], [u, t + 3.1, -2.4], [u + 1.3, t + 2, -2.4], m.shingle);
  f.tri([u - 1.05, t + 2.1, d], [u + 1.05, t + 2.1, d], [u, t + 3, d], o.mat ?? m.tarred);
  f.box(u - 0.1, t - 0.15, u + 0.1, t + 0.05, 0, d + 0.3, m.iron);
  if (c.busy) {
    const y = h * 0.45;
    moving(c, 'hoists', f.at(u, z0, d + 0.14), { top: t - z0 }, () => {
      f.box(u - 0.04, y, u + 0.04, t, d + 0.1, d + 0.18, m.iron);
      f.box(u - 0.5, y - 0.9, u + 0.5, y, d - 0.3, d + 0.55, (m.sack ??= m.M('canvas', 0xb8a888, { age: 0.3 })));
    });
  }
}

// Factory chimney: plinth, tapering shaft with iron bands, corbelled head. kind: round, oct or square
export function stack(c, x, y, H, R, o = {}) {
  const { s, m } = c,
    n = o.kind === 'square' ? 4 : o.kind === 'oct' ? 8 : 14,
    M = o.mat ?? m.wall,
    T = o.trim ?? m.trim,
    k = R * (o.taper ?? 0.62),
    ph = o.plinth ?? H * 0.16,
    rot = o.kind === 'round' || !o.kind ? 0 : 0.5,
    at = z => R + ((k - R) * (z - ph)) / (H - ph),
    cone = (z0, r0, z1, r1, mt, cap) => {
      const F = Math.cos(Math.PI / n),
        q0 = r0 / (rot ? F : 1),
        q1 = r1 / (rot ? F : 1);
      for (let i = 0; i < n; i++) {
        const a = ((i + rot) / n) * 6.28318,
          b = ((i + 1 + rot) / n) * 6.28318,
          p = (t, q, z) => [x + Math.cos(t) * q, y + Math.sin(t) * q, z];
        s.quad2(p(a, q0, z0), p(b, q0, z0), p(b, q1, z1), p(a, q1, z1), mt);
        if (cap !== undefined) s.tri([x, y, z1], p(a, q1, z1), p(b, q1, z1), cap);
      }
    };
  if (ph) {
    const q = R * 1.28;
    s.box(x - q, y - q, 0, x + q, y + q, ph, o.base ?? M);
    s.box(x - q - 0.16, y - q - 0.16, ph, x + q + 0.16, y + q + 0.16, ph + 0.4, T);
    s.box(x - q - 0.12, y - q - 0.12, 0, x + q + 0.12, y + q + 0.12, 0.6, T);
  }
  cone(ph, R, H, k, M);
  if (o.bands !== 0)
    for (let i = 1; i <= (o.bands ?? 4); i++) {
      const z = ph + ((H - ph) * i) / ((o.bands ?? 4) + 1.4);
      cone(z, at(z) + 0.05, z + 0.16, at(z) + 0.05, o.band ?? m.iron);
    }
  const h = o.head ?? 'corbel';
  if (h === 'corbel') {
    cone(H - 2.2, at(H - 2.2) + 0.07, H - 1.7, at(H) + 0.1, T);
    cone(H - 0.9, k + 0.06, H - 0.3, k + 0.42, M);
    cone(H - 0.3, k + 0.46, H + 0.25, k + 0.46, T, T);
    cone(H + 0.25, k + 0.3, H + 0.8, k + 0.16, T, m.soot);
  } else if (h === 'crown') {
    cone(H - 3.4, at(H - 3.4) + 0.06, H - 2.9, at(H - 2.9) + 0.22, T);
    cone(H - 2.9, k + 0.28, H - 1, k + 0.3, o.alt ?? T);
    cone(H - 1, k + 0.3, H - 0.2, k + 0.8, M);
    cone(H - 0.2, k + 0.85, H + 0.35, k + 0.85, T, T);
    cone(H + 0.35, k + 0.6, H + 1.5, k + 0.2, T, m.soot);
  } else {
    cone(H - 0.5, k + 0.16, H, k + 0.16, T, m.soot);
  }
  s.mass(x - R * 0.75, y - R * 0.75, 0, x + R * 0.75, y + R * 0.75, H);
  if (o.smoke !== 0) c.puff(x, y, H + (h === 'crown' ? 1.6 : 0.9), o.smoke ?? 1);
  return H;
}
export function pots(c, x, y, z0, z1, w = 0.7, n = 2, along = 'x') {
  const { s, m } = c,
    a = along === 'x',
    L = 0.35 + n * 0.32;
  s.box(x - (a ? L : w / 2), y - (a ? w / 2 : L), z0, x + (a ? L : w / 2), y + (a ? w / 2 : L), z1, m.stackM ?? m.wall);
  s.box(
    x - (a ? L : w / 2) - 0.1,
    y - (a ? w / 2 : L) - 0.1,
    z1 - 0.25,
    x + (a ? L : w / 2) + 0.1,
    y + (a ? w / 2 : L) + 0.1,
    z1,
    m.trim,
  );
  for (let i = 0; i < n; i++) {
    const d = (i - (n - 1) / 2) * 0.62,
      X = x + (a ? d : 0),
      Y = y + (a ? 0 : d);
    s.cyl(X, Y, z1, 0.17, z1 + 0.6, 0.14, 6, (m.pot ??= m.M('plain', 0x9c6a4c)), 0, m.soot);
  }
}
// Kiln cowl: a cone that turns its back to the wind, the sign of a maltings.
export function cowl(c, x, y, z, R, H, mat, white) {
  const { s } = c,
    n = 12,
    a0 = 1;
  s.cyl(x, y, z, R, z + H, R * 0.3, n, mat);
  const k = R * 0.36,
    t = z + H - 0.15;
  for (let i = 0; i < 8; i++) {
    const a = a0 + (i / 11) * 6.28318,
      b = a0 + ((i + 1) / 11) * 6.28318,
      p = (q, e, h) => [x + Math.cos(q) * e, y + Math.sin(q) * e, h];
    s.quad2(p(a, k, t), p(b, k, t), p(b, k * 0.5, t + R * 1.05), p(a, k * 0.5, t + R * 1.05), white);
    s.tri(p(a, k * 0.5, t + R * 1.05), p(b, k * 0.5, t + R * 1.05), [x, y, t + R * 1.35], white);
  }
  s.cyl(x, y, t - 0.1, k + 0.05, t + 0.1, k + 0.05, n, white, 0, c.m.soot);
  strut(
    s,
    [x, y, t + R * 0.9],
    [x + Math.cos(a0 + 2.3) * R * 0.9, y + Math.sin(a0 + 2.3) * R * 0.9, t + R * 0.9],
    0.1,
    0.1,
    white,
  );
}

// ---- Yards
export function yard(c, type = 'dirt', hex = 0x857862) {
  c.floor = [type, hex];
  P.ground(c.s, 0, 0, c.W, c.D, c.yr > 14 ? 'grass' : type, c.yr > 14 ? 0x525a38 : hex, 0.02, { dry: 0.25 });
}
const blend = (a, b, k) =>
  [16, 8, 0].reduce((v, n) => v | (Math.round(((a >> n) & 255) * (1 - k) + ((b >> n) & 255) * k) << n), 0);
// A stain with a soft edge: rings of the same ragged shape, each nearer the yard's own colour. Coal dust, ash, clay,
// trodden earth.
export function stain(c, x, y, Rx, Ry, hex, o = {}) {
  const { s, W, D } = c,
    g = o.g ?? c.r.fork(),
    n = 16,
    [type, base] = c.floor,
    k = s.thin ? 2 : 5,
    J = Array.from({ length: k }, () => Array.from({ length: n }, () => g.range(0.8, 1.12))),
    z = o.z ?? 0.022 + (c.lay = ((c.lay || 0) + 1) % 5) * 0.001,
    cl = (v, m) => Math.max(0.02, Math.min(m - 0.02, v)),
    at = (i, l) => {
      const a = ((i + (l & 1) * 0.5) / n) * 6.28318,
        q = (1 - (l * 0.8) / k) * J[l][i % n];
      return [cl(x + Math.cos(a) * Rx * q, W), cl(y + Math.sin(a) * Ry * q, D), z + l * 0.003];
    };
  if (c.yr > 14) return;
  for (let l = 0; l < k; l++) {
    const M = s.material({ type, c: srgb(blend(base, hex, ((l + 1) / k) * (o.k ?? 0.8) * c.grime)), age: 0.2 });
    for (let i = 0; i < n; i++) s.tri([cl(x, W), cl(y, D), z + l * 0.003], at(i, l), at(i + 1, l), M);
  }
}
export function worn(c, n = 6, hexes = [0x6c6250, 0x978a70]) {
  const g = c.r.fork();
  for (let i = 0; i < n; i++)
    stain(c, g.range(3, c.W - 3), g.range(3, c.D - 3), g.range(3, 7), g.range(2.4, 5.5), g.pick(hexes), { g, k: 0.55 });
}
// Wheel tracks along a line of points, rounded at the corners.
export function ruts(c, pts, hex, w = 1.5) {
  const { s, W, D } = c;
  if (s.thin > 0.3 || c.yr > 14) return;
  let p = pts;
  for (let k = 0; k < 2; k++) {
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
  const M = s.material({ type: c.floor[0], c: srgb(hex ?? blend(c.floor[1], 0x3c342a, 0.4)), age: 0.3 }),
    N = p.map((_, i) => {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(p.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    }),
    at = (i, d) => [
      Math.max(0.02, Math.min(W - 0.02, p[i][0] + N[i][0] * d)),
      Math.max(0.02, Math.min(D - 0.02, p[i][1] + N[i][1] * d)),
      0.046,
    ];
  for (const e of [-w / 2, w / 2])
    for (let i = 0; i < p.length - 1; i++)
      s.quad2(at(i, e - 0.16), at(i + 1, e - 0.16), at(i + 1, e + 0.16), at(i, e + 0.16), M);
}
// Still water with a stone or earth rim: reservoirs, mill lodges, duck ponds.
export function pond(c, x0, y0, x1, y1, o = {}) {
  const { s, m } = c,
    W1 = s.material({ type: 'water', c: [0.03, 0.04, 0.036], age: 0 }),
    g = c.r.fork();
  if (o.round) {
    const n = 18,
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      J = Array.from({ length: n }, () => g.range(0.8, 1)),
      at = (i, k, z) => {
        const a = (i / n) * 6.28318;
        return [
          cx + ((Math.cos(a) * (x1 - x0)) / 2) * J[i % n] * k,
          cy + ((Math.sin(a) * (y1 - y0)) / 2) * J[i % n] * k,
          z,
        ];
      };
    for (let i = 0; i < n; i++) {
      s.tri([cx, cy, 0.07], at(i, 0.86, 0.07), at(i + 1, 0.86, 0.07), W1);
      s.quad2(at(i, 0.85, 0.06), at(i + 1, 0.85, 0.06), at(i + 1, 0.95, 0.16), at(i, 0.95, 0.16), m.earth);
      s.quad2(at(i, 0.95, 0.16), at(i + 1, 0.95, 0.16), at(i + 1, 1, 0.03), at(i, 1, 0.03), m.bank);
    }
    return;
  }
  s.quad([x0, y0, 0.16], [x1, y0, 0.16], [x1, y1, 0.16], [x0, y1, 0.16], W1);
  const R = o.rim ?? m.stone,
    h = o.h ?? 0.5;
  for (const [a, b, d, e] of [
    [x0 - 0.5, y0 - 0.5, x1 + 0.5, y0],
    [x0 - 0.5, y1, x1 + 0.5, y1 + 0.5],
    [x0 - 0.5, y0, x0, y1],
    [x1, y0, x1 + 0.5, y1],
  ])
    s.box(a, b, 0, d, e, h, R);
}
export function road(c, x0, y0, x1, y1, hex = 0x776d5e, z = 0.042) {
  P.ground(c.s, x0, y0, x1, y1, 'road', hex, z);
}
// Boundary wall with a coping and piers. Runs along x or y.
function wall0(c, x0, y0, x1, y1, h = 1.9, mat, cap, pier = 6) {
  const { s, m } = c;
  mat ??= m.wall;
  cap ??= m.trim;
  if (Math.hypot(x1 - x0, y1 - y0) < 0.5) return;
  const X = Math.abs(x1 - x0) > Math.abs(y1 - y0),
    t = 0.18;
  const [a, b] = X ? [Math.min(x0, x1), Math.max(x0, x1)] : [Math.min(y0, y1), Math.max(y0, y1)],
    q = X ? y0 : x0,
    bx = (u, d, z0, v, e, z1, M) => (X ? s.box(u, q + d, z0, v, q + e, z1, M) : s.box(q + d, u, z0, q + e, v, z1, M));
  bx(a, -t, 0, b, t, h, mat);
  bx(a, -t - 0.08, h, b, t + 0.08, h + 0.16, cap);
  if (pier && c.s.thin < 0.4) {
    const n = Math.max(1, Math.round((b - a) / pier));
    for (let i = 1; i < n; i++) {
      const u = a + ((b - a) * i) / n;
      bx(u - 0.24, -t - 0.1, 0, u + 0.24, t + 0.1, h + 0.1, mat);
    }
  }
}
// A length of wall or paling goes up from one end. Until there is money for the wall, a paling does.
const run = (c, x0, y0, x1, y1, g) => n => {
  const X = Math.abs(x1 - x0) > Math.abs(y1 - y0),
    a = X ? Math.min(x0, x1) : Math.min(y0, y1);
  if (g <= 0) drop(c.s, n);
  else if (g < 1) upTo(c.s, n, X ? 'x' : 'y', a, 1, Math.abs(X ? x1 - x0 : y1 - y0) * g);
};
export function wall(c, x0, y0, x1, y1, h, mat, cap, pier) {
  const n = note(c.s),
    T = c.T;
  wall0(c, x0, y0, x1, y1, h, mat, cap, pier);
  if (!T) return;
  const L = Math.hypot(x1 - x0, y1 - y0),
    g = T.part(T.when([0.8, 6], 'wall', x0, y0, x1, y1), clamp(L / 25, 0.3, 2.5));
  if (g >= 1) return;
  run(c, x0, y0, x1, y1, g)(n);
  const m = note(c.s),
    q = T.part(T.when([0.05, 0.6], 'paling', x0, y0, x1, y1), 0.4);
  if (g <= 0 && q > 0) {
    pales0(c, x0, y0, x1, y1, 1.15, c.m.plank);
    run(c, x0, y0, x1, y1, q)(m);
  }
}
export function pales(c, x0, y0, x1, y1, h, mat) {
  const n = note(c.s),
    T = c.T;
  pales0(c, x0, y0, x1, y1, h, mat);
  if (T) run(c, x0, y0, x1, y1, T.part(T.when([0.1, 2.5], 'pales', x0, y0, x1, y1), 0.5))(n);
}
export function gate(c, x0, x1, y, h = 2.3, o = {}) {
  const { s, m } = c,
    w = (x1 - x0) / 2,
    open = c.busy,
    M = o.leaf ?? m.paint;
  for (const x of [x0 - 0.3, x1 + 0.3]) {
    s.box(x - 0.34, y - 0.34, 0, x + 0.34, y + 0.34, h + 0.5, o.pier ?? m.wall);
    s.box(x - 0.46, y - 0.46, h + 0.5, x + 0.46, y + 0.46, h + 0.72, m.trim);
    s.cyl(x, y, h + 0.72, 0.26, h + 1.15, 0.12, 6, m.trim);
  }
  if (c.gone && c.yr > 6) return;
  for (const [x, d] of [
    [x0, 1],
    [x1, -1],
  ]) {
    const B = (a, b, z0, z1, e = 0.06) =>
      open
        ? s.box(x - e, y + a, z0, x + e, y + b, z1, M)
        : s.box(Math.min(x + d * a, x + d * b), y - e, z0, Math.max(x + d * a, x + d * b), y + e, z1, M);
    if (c.s.thin > 0.3) {
      B(0, w - 0.05, 0.1, h * 0.8);
      continue;
    }
    B(0, w - 0.05, 0.15, h * 0.45);
    B(0, w - 0.05, h - 0.25, h - 0.05, 0.09);
    B(0, w - 0.05, h * 0.45, h * 0.53, 0.09);
    const n = Math.max(2, Math.round(w / 0.42));
    for (let i = 0; i <= n; i++) B(((w - 0.15) * i) / n, ((w - 0.15) * i) / n + 0.1, 0.1, h);
  }
}
function pales0(c, x0, y0, x1, y1, h = 1.3, mat) {
  const { s, m } = c,
    L = Math.hypot(x1 - x0, y1 - y0);
  if (L < 1) return;
  const n = Math.max(1, Math.round(L / 2.2)),
    M = mat ?? m.pale,
    p = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  for (let i = 0; i <= n; i++) {
    const [x, y] = p(i / n);
    s.box(x - 0.09, y - 0.09, 0, x + 0.09, y + 0.09, h, M);
  }
  for (const z of [0.3, 0.62, 0.94]) {
    const a = p(0),
      b = p(1);
    s.box(
      Math.min(a[0], b[0]) - 0.04,
      Math.min(a[1], b[1]) - 0.04,
      h * z - 0.08,
      Math.max(a[0], b[0]) + 0.04,
      Math.max(a[1], b[1]) + 0.04,
      h * z + 0.06,
      M,
    );
  }
}
export function rails(c, x0, y0, x1, y1, g = 1.45, o = {}) {
  const { s, m } = c,
    X = Math.abs(x1 - x0) > Math.abs(y1 - y0),
    z = o.z ?? 0.05,
    L = X ? x1 - x0 : y1 - y0,
    k = g * 0.82;
  const B = (a, d, b, e, h, M, sd) =>
    X
      ? s.quad([x0 + a, y0 + d, h], [x0 + b, y0 + d, h], [x0 + b, y0 + e, h], [x0 + a, y0 + e, h], M, sd)
      : s.quad([x0 + d, y0 + a, h], [x0 + e, y0 + a, h], [x0 + e, y0 + b, h], [x0 + d, y0 + b, h], M, sd);
  if (!o.bare)
    P.ground(
      s,
      ...(X ? [x0, y0 - k - 0.3, x1, y0 + k + 0.3] : [x0 - k - 0.3, y0, x0 + k + 0.3, y1]),
      'dirt',
      0x5e574e,
      z,
    );
  for (let u = 0.2; u < L - 0.3; u += o.every ?? 0.95) B(u, -k, u + 0.3, k, z + 0.03, m.tarred, u);
  for (const e of [-g / 2, g / 2])
    X
      ? s.box(x0, y0 + e - 0.05, z + 0.02, x1, y0 + e + 0.05, z + 0.16, (m.rail ??= m.M('plain', 0x7c7670)))
      : s.box(x0 + e - 0.05, y0, z + 0.02, x0 + e + 0.05, y1, z + 0.16, (m.rail ??= m.M('plain', 0x7c7670)));
  if (s.thin > 0.1) for (const e of [-g / 2, g / 2]) B(0, e - s.thin * 0.4, L, e + s.thin * 0.4, z + 0.1, m.rail, 0);
}

// ---- Things that stand about. All drawn from c.q, so the building never changes with them.
export const wagon = (c, x, y, axis = 'x', full = 1, hex) =>
  moving(c, 'wagons', [x, y, 0, axis === 'x' ? 0 : 1], { full: full ? 1 : 0 }, () => wagon0(c, x, y, axis, full, hex));
function wagon0(c, x, y, axis = 'x', full = 1, hex) {
  const { s, m, q } = c,
    M = m.M('rough', hex ?? q.pick([0x6c3c30, 0x4c4a46, 0x54605a, 0x705a3c]), { age: 0.6, board: 0.22, dir: 0 });
  s.push(x, y, 0, axis === 'x' ? 0 : 1);
  s.box(-2.5, -1.15, 0.75, 2.5, 1.15, 1.05, m.tarred);
  s.box(-2.4, -1.2, 1.05, 2.4, 1.2, 2.35, M, q() * 0.4, full ? m.coal : m.dark);
  for (const u of [-2.4, -0.75, 0.75, 2.4])
    for (const e of [-1.24, 1.24]) s.box(u - 0.07, e - 0.04, 0.95, u + 0.07, e + 0.04, 2.4, m.iron);
  for (const u of [-1.45, 1.45])
    for (const e of [-0.75, 0.75])
      wheel(s, u, e, 0.5, 0.46, 'y', m.iron, { n: 8, spokes: 0, w: 0.14, t: 0.42, hub: 0 });
  if (full) heap2(s, -2.2, -1, 2.2, 1, 2.3, 0.5, m.coal);
  s.pop();
}
const heap2 = (s, x0, y0, x1, y1, z, h, M) => {
  h *= 0.85 + 0.4 * odds(x0, y1, z);
  const a = [x0, y0, z],
    b = [x1, y0, z],
    d = [x1, y1, z],
    e = [x0, y1, z],
    k = (y1 - y0) / 2,
    p = [x0 + k, (y0 + y1) / 2, z + h],
    q = [x1 - k, (y0 + y1) / 2, z + h * 0.8];
  s.quad2(a, b, q, p, M);
  s.quad2(d, e, p, q, M);
  s.tri(b, d, q, M);
  s.tri(e, a, p, M);
};
export { heap2 };
export function tub(c, x, y, z = 0.1, axis = 'x', full = 1) {
  const { s, m } = c;
  s.push(x, y, z, axis === 'x' ? 0 : 1);
  s.box(
    -0.75,
    -0.45,
    0.3,
    0.75,
    0.45,
    1,
    (m.tubM ??= m.M('rough', 0x54402f, { age: 0.7, board: 0.2, dir: 0 })),
    0,
    full ? m.coal : m.dark,
  );
  for (const u of [-0.45, 0.45]) s.box(u - 0.2, -0.42, 0, u + 0.2, 0.42, 0.38, m.iron);
  if (full) heap2(s, -0.7, -0.4, 0.7, 0.4, 1, 0.22, m.coal);
  s.pop();
}
export function barrel(c, x, y, z = 0, R = 0.42, mat) {
  const { s, m } = c,
    from = s.n,
    M = mat ?? (m.cask ??= m.M('rough', 0x957d5b, { age: 0.45, board: 0.12, axis: [0, 0, 1] }));
  s.cyl(x, y, z, R * 0.86, z + R * 1.2, R, 8, M, 0.3);
  s.cyl(x, y, z + R * 1.2, R, z + R * 2.4, R * 0.84, 8, M, 0.3);
  s.smooth(from);
  if (!s.thin)
    for (const [h, k] of [
      [0.35, 0.95],
      [1.95, 0.95],
    ])
      s.cyl(x, y, z + R * h, R * k + 0.02, z + R * h + 0.09, R * k + 0.03, 8, m.iron);
}
export function lying(c, x, y, z, R = 0.42, axis = 'x', mat) {
  const { s, m } = c,
    from = s.n;
  log(
    s,
    x,
    y,
    z,
    R * 2.3,
    R,
    axis,
    mat ??
      (m['cask' + axis] ??= m.M('rough', 0x957d5b, {
        age: 0.45,
        board: 0.12,
        axis: axis === 'x' ? [1, 0, 0] : [0, 1, 0],
      })),
    8,
  );
  s.smooth(from);
  const k = 0.05;
  for (const e of s.thin ? [] : [0.35, 1.85])
    log(s, axis === 'x' ? x + R * e : x, axis === 'x' ? y : y + R * e, z - k, 0.1, R + k, axis, m.iron, 8);
}
export function crates(c, x0, y0, x1, y1, n, mats) {
  const { s, m, q } = c,
    L =
      mats ?? (m.boxes ??= [0x9c8664, 0x7c6a50, 0x8a7454].map(h => m.M('rough', h, { age: 0.45, board: 0.2, dir: 0 })));
  for (let i = 0; i < n; i++) {
    const w = q.range(0.5, 0.95),
      d = q.range(0.45, 0.8),
      h = q.range(0.5, 0.9),
      x = q.range(x0, Math.max(x0, x1 - 2 * w)),
      y = q.range(y0, Math.max(y0, y1 - 2 * d)),
      M = q.pick(L),
      sd = q();
    putDown(
      s,
      x + w,
      y + d,
      () => {
        s.box(x, y, 0, x + 2 * w, y + 2 * d, h, M, sd);
        if (!s.thin)
          for (const v of [0.12, 0.8])
            for (const e of [y - 0.03, y + 2 * d + 0.03])
              s.quad(
                [x, e, h * v],
                [x + 2 * w, e, h * v],
                [x + 2 * w, e, h * v + 0.1],
                [x, e, h * v + 0.1],
                M,
                sd * 0.4,
              );
      },
      0.16,
      0.03,
    );
    if (q.chance(0.35)) {
      const u = q();
      putDown(
        s,
        x + w - 0.05,
        y + d - 0.02,
        () => s.box(x + 0.2, y + 0.15, h - 0.02, x + 2 * w - 0.3, y + 2 * d - 0.2, h + 0.55, M, u),
        0.3,
        0.03,
      );
    }
  }
}
export function bales(c, x, y, nx, ny, nz, M, o = {}) {
  const { s, q } = c,
    w = o.w ?? 1.1,
    d = o.d ?? 0.8,
    h = o.h ?? 0.7;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0, K = Math.max(1, nz - (q.chance(0.4) ? 1 : 0)); k < K; k++) {
        const u = q();
        putDown(
          s,
          x + (i + 0.5) * w + 0.01 * k,
          y + (j + 0.5) * d,
          () =>
            s.box(
              x + i * w + 0.04,
              y + j * d + 0.04,
              k * h,
              x + (i + 1) * w - 0.04,
              y + (j + 1) * d - 0.04,
              (k + 1) * h - 0.05,
              M,
              u,
            ),
          0.07,
          0.08,
        );
      }
}
// A person standing or bent to work. About 36 triangles. rot is quarter turns.
export const hand = (c, x, y, rot = 0, z = 0) => moving(c, 'hands', [x, y, z, rot], {}, () => hand0(c, x, y, rot, z));
function hand0(c, x, y, rot = 0, z = 0) {
  const { s, m, q } = c,
    C = (m.coats ??= [0x4a4640, 0x5c5244, 0x3c424a, 0x6a5a46].map(h => m.M('plain', h, { old: 0 }))),
    skin = (m.skin ??= m.M('plain', 0xb08a6c, { old: 0 })),
    lean = q.chance(0.35) ? 0.3 : 0;
  if (s.thin > 0.3) return;
  s.push(x, y, z, rot);
  s.box(-0.13, -0.2, 0, 0.13, 0.2, 0.82, C[(q() * 4) | 0]);
  strut(s, [0, 0, 0.78], [lean, 0, 1.45], 0.44, 0.28, C[(q() * 4) | 0]);
  s.box(lean - 0.12 + lean * 0.2, -0.11, 1.46, lean + 0.12 + lean * 0.2, 0.11, 1.68, skin);
  s.box(lean - 0.16 + lean * 0.2, -0.15, 1.66, lean + 0.18 + lean * 0.2, 0.15, 1.76, m.soot);
  if (lean) strut(s, [lean, 0, 1.2], [lean + 0.9, 0, 0.1], 0.07, 0.07, m.pale);
  s.pop();
}
export function hands(c, n, x0, y0, x1, y1) {
  for (let i = 0; i < Math.round(n * c.work); i++) hand(c, c.q.range(x0, x1), c.q.range(y0, y1), c.q.int(0, 3));
}
// Horse or cow facing +x, about 100 triangles.
export const beast = (c, x, y, rot = 0, kind = 'horse') =>
  moving(c, 'beasts', [x, y, 0, rot], { kind }, () => beast0(c, x, y, rot, kind));
function beast0(c, x, y, rot = 0, kind = 'horse') {
  const { s, m, q } = c,
    cow = kind === 'cow',
    H = (m[cow ? 'cows' : 'horses'] ??= (
      cow ? [0x7c4a30, 0x6a3c28, 0x3a322c, 0xb8a88c] : [0x4c3626, 0x5e4028, 0x2e2822, 0x7c7468]
    ).map(h => m.M('plain', h, { old: 0 }))),
    M = q.pick(H),
    z = cow ? 0.66 : 0.82,
    R = cow ? 0.36 : 0.34;
  s.push(x, y, 0, rot);
  if (s.thin > 0.2) {
    s.box(-0.9, -0.35, 0.5, 0.9, 0.35, 1.5, M);
    s.pop();
    return;
  }
  log(s, -0.85, 0, z, 1.65, R, 'x', M, 6);
  strut(
    s,
    [0.68, 0, z + R * 1.3],
    cow ? [1.12, 0, z + R * 1.9] : [1.22, 0, z + 1.12],
    cow ? 0.24 : 0.26,
    cow ? 0.3 : 0.36,
    M,
  );
  strut(
    s,
    cow ? [1.02, 0, z + R * 2] : [1.14, 0, z + 1.14],
    cow ? [1.52, 0, z + R * 1.2] : [1.62, 0, z + 0.82],
    0.2,
    0.22,
    M,
  );
  for (const u of [-0.68, 0.62])
    for (const e of [-0.2, 0.2]) s.box(u - 0.08, e - 0.08, 0, u + 0.08, e + 0.08, z + R * 0.8, M);
  strut(s, [-0.85, 0, z + R * 1.6], [-1.02, 0, z - 0.15], 0.1, 0.1, cow ? M : H[2]);
  if (cow)
    for (const e of [-0.16, 0.16]) strut(s, [1.06, e, z + R * 2.2], [1.1, e * 2, z + R * 2.75], 0.06, 0.06, m.pale);
  else s.box(0.5, -0.24, z + R * 0.5, 0.68, 0.24, z + R * 2.15, m.soot);
  s.pop();
}
// Small trees with fewer, larger leaves: a yard has better uses for its triangles.
export function tree(c, x, y, h, form = 'round') {
  const { s } = c,
    k = s.leaves,
    n = note(s),
    g = c.T ? c.T.part(c.T.when([0.6, 5], 'tree', x, y), 20) : 1;
  s.leaves = Math.max(k, 3);
  grown(s, c.r, x, y, h * (0.55 + 0.45 * (c.O || 0) ** 0.5), form, { bare: c.st.bare });
  s.leaves = k;
  if (g <= 0) drop(s, n);
  else if (g < 1) shrink(s, n, x, y, 0.15 + 0.85 * g, 0.15 + 0.85 * g, 0.3 + 0.7 * g, 0.2 + 0.8 * g, -1, 0.3);
}
// Two-wheeled cart with the shafts down, or a four-wheeled dray with a load.
export const cart = (c, x, y, rot = 0, load, o = {}) =>
  moving(
    c,
    'carts',
    [x, y, 0, rot],
    { load: load === 'barrels' ? load : load ? c.s.mats[load].c : 0, dray: o.dray, led: o.horse },
    () => cart0(c, x, y, rot, load, o),
  );
function cart0(c, x, y, rot = 0, load, o = {}) {
  const { s, m, q } = c,
    M = o.hex
      ? m.M('rough', o.hex, { age: 0.5, board: 0.2, dir: 0 })
      : (m.cartM ??= m.M('rough', 0x5c6470, { age: 0.55, board: 0.2, dir: 0 }));
  const led = o.horse ?? (c.busy && q.chance(0.3 + 0.6 * c.work));
  s.push(x, y, 0, rot);
  if (led) beast(c, o.dray ? 3.5 : 2.55, 0);
  if (o.dray) {
    s.box(-2.3, -0.85, 0.85, 2.1, 0.85, 1.02, m.pale);
    for (const [u, R] of [
      [-1.5, 0.55],
      [1.4, 0.45],
    ])
      for (const e of [-0.95, 0.95])
        wheel(s, u, e, R, R, 'y', M, { n: 10, spokes: 5, sw: 0.08, w: 0.1, t: 0.12, hub: 0.2 });
    for (const e of led ? [-0.42, 0.42] : [0]) strut(s, [2.1, e, 0.8], [4, e, led ? 1.05 : 0.55], 0.1, 0.1, m.plank);
    s.box(1.5, -0.5, 1.5, 1.95, 0.5, 1.62, m.plank);
    if (load === 'barrels') {
      for (let i = 0; i < 4; i++) for (const e of [-0.42, 0.42]) barrel(c, -1.9 + i * 0.9, e, 1.02, 0.38);
    } else if (o.pile) o.pile();
    else if (load) {
      s.box(-2, -0.7, 1.02, 0.9, 0.7, 1.75, load, q());
      s.box(-1.7, -0.6, 1.75, 0.3, 0.6, 2.3, load, q());
    }
  } else {
    s.box(-1.3, -0.72, 0.85, 1.2, 0.72, 1, M);
    for (const e of [-0.76, 0.7]) s.box(-1.3, e, 1, 1.2, e + 0.07, 1.5, M);
    s.box(-1.34, -0.72, 1, -1.27, 0.72, 1.45, M);
    s.box(1.14, -0.72, 1, 1.2, 0.72, 1.5, M);
    for (const e of [-0.88, 0.88])
      wheel(s, 0, e, 0.7, 0.7, 'y', M, { n: 12, spokes: 6, sw: 0.08, w: 0.1, t: 0.12, hub: 0.2 });
    for (const e of [-0.4, 0.4]) strut(s, [1.2, e, 0.95], [3.1, e, led ? 1.05 : 0.3], 0.09, 0.09, m.plank);
    if (load) heap2(s, -1.2, -0.68, 1.1, 0.68, 1.35, 0.6, load);
  }
  s.pop();
}
export function props(c, x, y, L, nx, nz, axis = 'y', hex = 0x8a7452) {
  const { s, m } = c,
    M = (m['prop' + axis] ??= m.M('bark', hex, {
      age: 0.4,
      ridge: 0.45,
      moss: 0.1,
      axis: axis === 'y' ? [0, 1, 0] : [1, 0, 0],
      round: 70,
    })),
    E = (m.propE ??= m.M('rough', 0xa58d68, { age: 0.3, board: 0 })),
    R = 0.16;
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx - k; i++) {
      const u = (i + k * 0.5) * R * 2.05 + R,
        z = k * R * 1.8;
      if (k < nz - 1 && i > 0 && i < nx - k - 1) {
        if (!s.thin)
          for (const e of [(odds(x, y, i, k) - 0.5) * 0.2, L + (odds(x, y, k, i) - 0.5) * 0.2]) {
            const at = (p, v) => (axis === 'y' ? [x + p, y + e, z + v] : [x + e, y + p, z + v]);
            s.quad(at(u - R, 0), at(u + R, 0), at(u + R, R * 2), at(u - R, R * 2), E, 0.6 + 0.3 * (i & 1));
          }
        continue;
      }
      const w = (odds(x, y, i, k) - 0.5) * 0.24,
        g = R * (0.86 + 0.24 * odds(x, y, k, i));
      axis === 'y'
        ? log(s, x + u, y + w, z, L - w * 0.5, g, 'y', M, 5, E)
        : log(s, x + w, y + u, z, L - w * 0.5, g, 'x', M, 5, E);
    }
  if (s.thin > R * 2.6) {
    const w = nx * R * 2;
    axis === 'y' ? s.box(x, y, 0, x + w, y + L, nz * R * 1.5, M) : s.box(x, y, 0, x + L, y + w, nz * R * 1.5, M);
  }
}
export function pump(c, x, y) {
  const { s, m } = c;
  s.box(x - 0.16, y - 0.16, 0, x + 0.16, y + 0.16, 1.5, m.paint);
  strut(s, [x, y, 1.35], [x + 0.75, y, 0.8], 0.08, 0.08, m.iron);
  s.box(
    x - 0.7,
    y - 0.75,
    0,
    x + 0.7,
    y - 0.25,
    0.5,
    m.stone,
    0,
    (m.water ??= s.material({ type: 'plain', c: srgb(0x3a4a4c), age: 0 })),
  );
}
export function lampBracket(c, f, u, v) {
  const { m } = c;
  f.box(u - 0.04, v, u + 0.04, v + 0.08, 0, 0.9, m.iron);
  f.box(u - 0.16, v - 0.45, u + 0.16, v, 0.74, 1.04, m.lit);
  const p = f.at(u, v - 0.3, 1.2);
  c.s.lamp(p[0], p[1], p[2], 5, [1, 0.7, 0.36], 10);
}

// What years without anyone do to a yard before the walls start to go: weeds in patches, elder and brambles against
// walls, then young trees. Each has a fixed place and its own year.
export function neglect(c, o = {}) {
  const { s, st, W, D, q } = c,
    g = q.fork(),
    y = c.yr || (st.wild ? 3 : c.vac ? 2 : 0) + (c.st.ruin || 0) * 20;
  if (!y) {
    if (!c.busy)
      for (let i = 0; i < (W * D) / 260; i++)
        patch(c, g.range(1, W - 1), g.range(1, D - 1), g.range(0.5, 1.5), 'grass', 0x5c6838, 0.06, {
          g,
          x: { dry: 0.3 },
        });
    return;
  }
  const M = s.material({ type: 'grass', c: srgb(0x4c5333), age: 0.2, dry: 0.12 }),
    N = Math.round((W * D) / 34);
  for (let i = 0; i < N; i++) {
    const at = (12 * i) / N,
      x = g.range(0.5, W - 0.5),
      v = g.range(0.5, D - 0.5),
      R = g.range(1.2, 3.2),
      f = g.fork();
    if (at < y)
      patch(c, x, v, R * Math.min(1, 0.35 + (y - at) / 8), M, 0, 0.062 + (i % 9) * 0.0015, {
        g: f,
        Ry: R * f.range(0.35, 0.9) * Math.min(1, 0.35 + (y - at) / 8),
        lo: 0.45,
      });
  }
  const leaves = s.leaves;
  s.leaves = Math.max(leaves, 2);
  if (s.thin < 0.4)
    for (let i = 0; i < (W * D) / 75; i++) {
      const at = 1 + (11 * i) / ((W * D) / 75),
        x = g.range(0.9, W - 0.9),
        v = g.range(0.9, D - 0.9),
        k = g.range(0.5, 1.2),
        f = g.fork();
      if (at < y && !hit(o.keep, x, v)) P.shrub(s, f, x, v, Math.min(k, 0.3 + (y - at) * 0.12));
    }
  if (!(st.ruin > 1))
    for (let i = 0; i < (W * D) / 420; i++) {
      const at = 5 + 2.6 * i,
        x = g.range(2, W - 2),
        v = g.range(2, D - 2),
        f = g.fork();
      if (
        at < y &&
        !hit(
          s.masses.map(m => [m[0] - s.t.x - 0.6, m[1] - s.t.y - 0.6, m[3] - s.t.x + 0.6, m[4] - s.t.y + 0.6]),
          x,
          v,
        )
      )
        grown(s, f, x, v, Math.min(6.5, 1.4 + (y - at) * 0.4), 'round', { bare: st.bare });
    }
  s.leaves = leaves; // Slates, bricks and planks that have come down along the foot of the walls.
  const R = [c.m.shingle, c.m.wall, c.m.plank];
  for (const b of o.blocks ?? []) {
    const L = 2 * (b.x1 - b.x0 + b.y1 - b.y0),
      n = Math.round(L / 2.4);
    for (let i = 0; i < n; i++) {
      const at = 1.5 + (14 * i) / n,
        e = g.int(0, 3),
        t = g(),
        d = g.range(0.3, 1.3),
        w = g.range(0.15, 0.4),
        M2 = g.pick(R),
        x = e === 0 || e === 2 ? b.x0 + (b.x1 - b.x0) * t : e === 1 ? b.x1 + d : b.x0 - d,
        v = e === 0 ? b.y0 - d : e === 2 ? b.y1 + d : b.y0 + (b.y1 - b.y0) * t;
      if (at < y && x > 0.6 && x < W - 0.6 && v > 0.6 && v < D - 0.6)
        s.box(x - w, v - w * 0.6, 0, x + w, v + w * 0.6, 0.1 + w * 0.3, M2, g());
    }
  }
}
const hit = (L, x, y) => !!L?.some(b => x > b[0] && x < b[2] && y > b[1] && y < b[3]);
