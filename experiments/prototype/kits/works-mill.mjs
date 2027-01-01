// Linen mill. Spinning block at the back, weaving sheds under north lights in front of it, engine and boiler house with
// the chimney at one end, gate and office on the street, and a bleaching green where there is room.
import {
  start,
  P,
  srgb,
  rect,
  block,
  pitch,
  northlight,
  flat,
  arched,
  steps,
  hoist,
  stack,
  pots,
  heap,
  stain,
  ruts,
  pond,
  hands,
  strut,
  wheel,
  moving,
  yard,
  worn,
  road,
  wall,
  gate,
  pales,
  bales,
  cart,
  crates,
  barrel,
  lampBracket,
  neglect,
  louvre,
  mold,
  SLATE,
  BRICK,
  STONE,
  TRIM,
} from './works-parts.mjs';
import { cos, sin } from '../core/sums.mjs';
export const MILL = {
  stone: { w: 1, built: [1822, 1864], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM },
  fireproof: { w: 1.2, built: [1846, 1888], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
  italian: {
    w: 1,
    built: [1872, 1914],
    wall: 'brick',
    hex: [0xa0583e, 0x94503a, 0xa8674a],
    slate: SLATE,
    trim: [0xd0c4a4, 0xc4b490],
  },
  sheds: { w: 0.8, built: [1860, 1912], wall: 'brick', hex: BRICK, slate: SLATE, trim: TRIM },
};
export function mill(s, r, W, D, st) {
  const c = start(s, r, W, D, st, MILL, 1.2),
    { m, name } = c.grow(),
    X = x => c.mx(x),
    R2 = c.R2,
    water = name === 'stone',
    ital = name === 'italian',
    low = name === 'sheds',
    blocks = [];
  yard(c, 'dirt', 0x7a6e5c);
  worn(c, 7);
  const n = low ? 2 : name === 'stone' ? 4 : r.int(4, 5),
    fh = ital ? 3.9 : 3.5,
    h = n * fh + 0.4,
    dp = low ? 11 : r.range(12.5, 14.5),
    yb = D - (water ? 1.6 : 2.2),
    ya = yb - dp,
    xa = water ? 5 : 2,
    xb = Math.round(W * (low ? 0.5 : 0.62)),
    lane = ya - 6.2,
    brick2 = m.M('brick', r.pick([0x5c5450, 0x84685a, 0xb09a78]));
  const win = {
    stone: { bay: 3, w: 1.25, h: 1.75, sill: 0.95, div: 2 },
    fireproof: { bay: 2.9, w: 1.4, h: 2, sill: 0.9, div: 3, arch: 1 },
    italian: { bay: 3.3, w: 2, h: 2.5, sill: 0.85, div: 3, arch: 1, ring: m.trim, fin: { d: 0.16, w: 0.55, up: 0 } },
    sheds: { bay: 3, w: 1.3, h: 1.9, sill: 1, div: 2, arch: 1 },
  }[name];
  const put = (a, b, y0, y1, H, k, o) => {
      const [p, q] = R2(a, b),
        B = block(c, p, y0, q, y1, H, k, o);
      blocks.push(B);
      return B;
    },
    side = f => (c.flip ? (f === 1 ? 3 : f === 3 ? 1 : f) : f);
  // Spinning block, with its stair tower towards the yard.
  const A = put(xa, xb, ya, yb, h, n, {
      ...win,
      plinth: m.trim,
      belt: ital || (name === 'fireproof' && r.chance(0.5)) ? m.trim : 0,
      quoin: water ? m.trim : 0,
      eave: m.trim,
    }),
    half = dp / 2;
  let roof;
  if (ital) {
    mold(A.F, h - 0.9, 0.35, 0.3, m.trim);
    mold(A.F, h - 0.2, 0.3, 0.6, m.trim);
    for (const f of A.F)
      for (let u = 0.3; u < f.W - 0.3; u += 1.1) f.box(u, h - 0.55, u + 0.35, h - 0.2, 0, 0.45, m.trim);
    flat(c, A, 1.1);
    const [p, q] = R2(xa + 1.2, xb - 1.2);
    pitch(
      c,
      { x0: p, y0: ya + 1.2, x1: q, y1: yb - 1.2, h: h + 0.1 },
      { rise: 2.4, hip: [1, 1], hipk: 1, lights: { every: 5, w: 1.6 } },
    );
  } // hipped slates behind a parapet
  else
    roof = pitch(c, A, {
      axis: 'x',
      rise: half * (water ? 0.78 : 0.62),
      cope: water ? m.trim : 0,
      lights: { every: 5.4, w: 1.2, v: [0.3, 0.55] },
      vents: low ? 2 : 0,
    });
  const tx = xa + (xb - xa) * r.pick(low ? [0.5] : [0.2, 0.5, 0.8]),
    tw = 2.7,
    th = h + (low ? 3 : ital ? 5.4 : r.range(3.4, 5)),
    T = put(tx - tw, tx + tw, ya - 2.4, ya + 3, th, n + 1, {
      ...win,
      bay: 3.6,
      w: 1.3,
      div: 2,
      h: Math.min(win.h, 2.1),
      fin: 0,
      on: { 2: false, 1: { blank: 1 }, 3: { blank: 1 } },
      quoin: m.trim,
      plinth: m.trim,
    }),
    [cx, cy] = [(T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2];
  steps(T.F[0], m, tw, 1.5, 2.4, 2);
  if (ital) {
    mold(T.F, th - 0.5, 0.5, 0.5, m.trim);
    for (const f of T.F) {
      f.box(0.5, th - 4.2, f.W - 0.5, th - 3.9, 0, 0.2, m.trim);
      for (const u of [0.32, 0.5, 0.68])
        f.box(f.W * u - 0.32, th - 3.7, f.W * u + 0.32, th - 1.1, -0.05, 0.06, m.under);
    }
    pitch(c, T, { axis: 'x', rise: 2.3, hip: [1, 1], hipk: 1, over: 0.9 });
    strut(s, [cx, cy, th + 2.2], [cx, cy, th + 5], 0.12, 0.12, m.iron);
    s.box(cx, cy - 0.04, th + 4.2, cx + 1.1, cy + 0.04, th + 4.8, m.white);
  } else if (name === 'fireproof') {
    mold(T.F, th - 0.4, 0.4, 0.35, m.trim);
    pitch(c, T, { axis: 'x', rise: 4, hip: [1, 1], hipk: 1, over: 0.4 });
    s.cyl(cx, cy, th + 3.8, 0.1, th + 6, 0.05, 5, m.iron);
  } else {
    mold(T.F, th - 0.3, 0.3, 0.25, m.trim);
    if (water) {
      const f = T.F[0],
        q = 1.05;
      f.box(tw - q, th - 2.8, tw + q, th - 0.7, 0, 0.1, m.trim);
      f.box(tw - q + 0.2, th - 2.6, tw + q - 0.2, th - 0.9, 0.1, 0.14, m.white);
      f.box(tw - 0.06, th - 1.75, tw + 0.06, th - 1.05, 0.14, 0.18, m.iron);
      f.box(tw - 0.06, th - 1.8, tw + 0.5, th - 1.68, 0.14, 0.18, m.iron);
    }
    pitch(c, T, { axis: 'x', rise: 1.6, hip: [1, 1], hipk: 0.5, over: 0.35 });
    const z = th + 1.5;
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      s.box(cx + i * 0.8 - 0.13, cy + j * 0.8 - 0.13, z, cx + i * 0.8 + 0.13, cy + j * 0.8 + 0.13, z + 2, m.white);
    s.cyl(cx, cy, z + 0.7, 0.5, z + 1.5, 0.22, 8, m.iron);
    pitch(
      c,
      { x0: cx - 1, y0: cy - 1, x1: cx + 1, y1: cy + 1, h: z + 2 },
      { rise: 1.5, hip: [1, 1], hipk: 1, over: 0.3 },
    );
  }
  {
    const f = A.F[side(0)] ?? A.F[0],
      u = (tx < (xa + xb) / 2 ? 0.82 : 0.16) * (xb - xa),
      g = A.F[0];
    hoist(c, g, c.flip ? g.W - u : u, h, n, fh, { mat: m.tarred });
  } // stores door over the yard
  for (const t of water ? [0.3] : [0.25, 0.7]) {
    const u = xa + (xb - xa) * t;
    if (D - yb > 2) {
      const Pq = put(u, u + 2.6, yb - 0.1, yb + 1.7, h - 1, n, {
        bay: 3,
        w: 0.5,
        h: 0.8,
        sill: 1.4,
        div: 1,
        on: { 0: false },
        wall: m.wall,
      });
      pitch(c, Pq, { axis: 'x', rise: 0.5, hip: [1, 1] });
    }
  } // privies, stacked up the river side
  // Engine house, boiler house and chimney.
  const e0 = xb + 0.1,
    e1 = Math.min(xb + 8, W - 13),
    eh = low ? 7.4 : 9,
    E = put(e0, e1, ya + 1.4, yb - 0.6, eh, 1, {
      bay: 3.4,
      w: 1.7,
      h: 5.4,
      sill: 1.6,
      div: 2,
      rail: 0.55,
      arch: 1,
      ring: m.trim,
      plinth: m.trim,
      quoin: m.trim,
      eave: m.trim,
      on: { [side(3)]: false },
    });
  pitch(c, E, { axis: 'y', hip: [1, 0], rise: 2.6, vents: 1 });
  const b0 = e1 + 0.1,
    b1 = W - 2,
    bh = 5,
    Bh = put(b0, b1, ya + 4, yb - 1, bh, 1, {
      bay: 3.6,
      w: 1.5,
      h: 1.8,
      sill: 2.2,
      div: 2,
      on: { [side(3)]: false, 0: { blank: 1 } },
    }),
    pr = pitch(c, Bh, { axis: 'x', rise: 2.4, long: 0.9 });
  {
    const f = Bh.F[0],
      N = Math.max(2, Math.round(f.W / 3.8));
    for (let i = 0; i < N; i++) arched(f, m, (f.W * (i + 0.5)) / N, 2.3, 3.2, { arch: 1, open: c.busy, leaf: m.iron });
  }
  const H = low ? r.range(27, 32) : r.range(33, 41),
    sx = X(b1 - 2.6),
    sy = ya + 0.6;
  stack(c, sx, sy, H, low ? 1.5 : 1.8, {
    kind: water ? 'square' : ital ? 'oct' : 'round',
    head: ital ? 'crown' : 'corbel',
    alt: ital ? brick2 : undefined,
    trim: m.trim,
  });
  heap(c, X(b0 + 3.2), ya + 0.4, 3.3, 2, c.some(0.5, 1.7), m.coal);
  stain(c, X(b0 + 4), ya, 9, 6, 0x35312d);
  // Weaving sheds.
  const sh = 4.4,
    y0 = 1.5,
    s1 = low ? W * 0.66 : W * 0.55,
    S = put(xa, s1, y0, lane, sh, 1, {
      bay: 3.4,
      w: 1.5,
      h: 1.6,
      sill: 1.6,
      div: 2,
      arch: 1,
      fin: { d: 0.16, w: 0.6, up: 0 },
      plinth: m.trim,
      on: { 2: { blank: 1 } },
    }),
    ax = r.pick(['y', 'x']);
  northlight(c, S, r.range(3.7, 4.3), 1.9, ax, r.pick([1, -1]));
  mold(S.F, sh - 0.22, 0.3, 0.16, m.trim);
  if (ax === 'y') {
    arched(S.F[side(1)], m, 3, 2.6, 3);
  } else arched(S.F[side(1)], m, S.F[1].W * 0.5, 2.6, 3);
  {
    const u = xa + (xb - xa) * 0.55,
      [p, q] = R2(u, u + 2.4);
    if (lane + 1 < ya) {
      const z = fh + 0.3;
      s.box(p, lane - 2.5, z, q, ya + 0.1, z + 2.4, m.tarred);
      for (const y of [lane + 1.6, ya - 1.6])
        for (const x of [p - 0.02, q + 0.02]) s.box(x - 0.02, y - 0.5, z + 0.8, x + 0.02, y + 0.5, z + 1.8, m.white);
      pitch(
        c,
        { x0: p, y0: lane - 2.5, x1: q, y1: ya, h: z + 2.4 },
        { axis: 'y', rise: 0.9, wall: m.tarred, over: 0.15 },
      );
      for (const x of [p + 0.15, q - 0.15]) strut(s, [x, lane + 3, 0], [x, lane + 3, z], 0.2, 0.2, m.iron);
    }
  } // bridge from the spinning rooms to the looms
  // Street side: gate, office, green.
  const g0 = s1 + 1.6,
    g1 = g0 + 4.4,
    o1 = Math.min(W - 1.6, g1 + 9.4),
    O = put(g1 + 1, o1, 1.4, 7.6, 6.6, 2, {
      bay: 2.5,
      w: 1.1,
      h: 1.7,
      sill: 0.9,
      div: 2,
      lintel: m.trim,
      quoin: m.trim,
      plinth: m.trim,
      eave: m.trim,
      belt: ital ? m.trim : 0,
    }),
    or = pitch(c, O, { axis: 'x', rise: 2, hip: ital ? [1, 1] : [0, 0] }),
    of = O.F[0];
  steps(of, m, of.W * 0.5, 1.2, 2.3);
  pots(c, (O.x0 + O.x1) / 2 + (c.flip ? 1 : -1) * 2.2, 4.5, 8, 9.7, 0.7, 3);
  if (c.busy) c.puff((O.x0 + O.x1) / 2, 4.5, 10);
  lampBracket(c, O.F[side(3)], 2, 3.2);
  {
    const [p, q] = R2(g0, g1);
    road(c, p - 0.3, 0, q + 0.3, lane + 0.8, 0x6e6558);
    gate(c, p, q, 0.6, 2.4);
  }
  {
    const [p, q] = R2(g0 - 1.5, W - 1);
    road(c, p, lane + 0.8, q, ya - 0.2, 0x70685a, 0.038);
  }
  if (o1 < W - 2) wall(c, X(o1), 0.6, X(W - 0.4), 0.6, 1.9);
  wall(c, X(W - 0.4), 0.6, X(W - 0.4), D - 0.5, 1.9);
  wall(c, X(W - 0.4), D - 0.5, X(xb + 1), D - 0.5, 1.9);
  if (!water) wall(c, X(0.5), 1, X(0.5), D - 0.5, 1.9);
  const gy = 9.2,
    gt = ya - 4.6,
    gl = g1 + 1.2;
  const lodge = !water && r.chance(0.42);
  if (gt - gy > 6 && lodge) {
    const n = c.mark(); // the lodge: a pond that feeds and cools the engine
    const [p, q] = R2(gl + 1, W - 2);
    pond(c, p, Math.max(gy + 1, gt - 19), q, gt - 1, { rim: m.stone, h: 0.7 });
    s.box((p + q) / 2 - 0.5, gt - 3, 0, (p + q) / 2 + 0.5, gt - 1, 1, m.plank);
    pales(c, p, gy, q, gy, 1.1);
    c.due('lodge', 0.1, 2, n);
  } else if (gt - gy > 6) {
    const n = c.mark(); // bleaching green: webs of linen pegged out in strips
    const [p, q] = R2(gl, W - 1.2);
    P.ground(s, p, gy, q, gt, 'grass', c.kept ? 0x566640 : 0x525a38, 0.05, { dry: c.kept ? 0 : 0.3 });
    pales(c, p, gy, q, gy, 1.1);
    pales(c, p, gt, q, gt, 1.1);
    const lin = s.material({ type: 'canvas', c: srgb(0xd8d2c0), age: 0.25, dir: 0 }),
      raw = s.material({ type: 'canvas', c: srgb(0xb8a884), age: 0.4, dir: 0 });
    if (c.busy)
      for (let y = gy + 1.1, i = 0; y < gt - 1; y += 1.75, i++) {
        const a = c.q.range(0.8, 2.4),
          M = i % 4 === 3 ? raw : lin;
        if (c.q.chance(c.some(0.1, 0.9))) s.box(p + a, y, 0.01, q - c.q.range(0.8, 2.6), y + 0.95, 0.17, M);
      }
    c.due('green', 0.3, 3, n);
  }
  {
    const u0 = o1 + 1.4,
      u1 = W - 1.2;
    if (u1 - u0 > 6) {
      const n = c.mark(),
        B = put(u0, Math.min(u1, u0 + 14), 1.4, 6.8, 3.2, 1, { h: 1.2, w: 1 }),
        f = B.F[2];
      pitch(c, B, { axis: 'x', rise: 1.8, vents: 1, vs: 0.45 });
      for (let i = 0, k = Math.max(1, Math.round(f.W / 4)); i < k; i++)
        arched(f, m, (f.W * (i + 0.5)) / k, 2.2, 2.5, { open: c.busy && i % 2 === 0 });
      c.due('cart shed', 1, 8, n, 0, 3);
    }
  } // cart shed and stable, doors to the yard
  ruts(c, [
    [X((g0 + g1) / 2), 0.4],
    [X((g0 + g1) / 2), lane - 2],
    [X((g0 + g1) / 2 + 5), lane + 3.4],
    [X(b0 + 2), ya - 2],
  ]);
  hands(c, 5, X(g1) - 4, lane + 1, X(g1) + 6, ya - 1);
  hands(c, 3, X(tx) - 4, lane + 1.2, X(tx) + 4, ya - 3);
  if (c.busy) {
    const M = [m.M('canvas', 0xa89668, { age: 0.4 }), m.M('canvas', 0xb8a878, { age: 0.35 })],
      bx = X((g0 + g1) / 2 + 5.5);
    bales(c, bx - 2, lane + 1.2, 3, 2, 2, M[0]);
    bales(c, X(xb - 5) - 2, ya - 3.6, 3, 1, 2, M[1]);
    cart(c, X((g0 + g1) / 2), ya - 9, 1, M[1], { dray: 1 });
    crates(c, S.x0 + 4, lane + 0.6, S.x0 + 12, lane + 2.2, 4);
  }
  if (water) {
    // the leat runs down the side of the plot to a breast wheel on the gable
    const [p, q] = R2(0.7, 3.7),
      z = 0.16,
      W1 = s.material({ type: 'water', c: [0.03, 0.04, 0.036], age: 0 }),
      foam = m.M('plain', 0xa8b0ac, { old: 0, age: 0 }),
      wy = (ya + yb) / 2 + 1;
    s.quad([p, 0, z], [q, 0, z], [q, wy, z], [p, wy, z], W1);
    const up = 1.9;
    s.box(p, wy, 0, q, D - 0.05, up, m.stone, 0, W1);
    for (const x of [p - 0.25, q]) {
      s.box(x, 0, 0, x + 0.3, wy, 0.75, m.stone);
      s.box(x, wy - 0.2, 0, x + 0.3, D - 0.05, up + 0.35, m.stone);
    }
    s.quad(
      [p + 0.3, wy - 0.9, 0.3],
      [q - 0.3, wy - 0.9, 0.3],
      [q - 0.3, wy - 0.02, up],
      [p + 0.3, wy - 0.02, up],
      foam,
    );
    const wx = (p + q) / 2,
      R = 2.9;
    moving(c, 'wheels', [wx, wy - 2.5, R + 0.1], { R, axis: 'x', water: 1 }, () => {
      wheel(s, wx, wy - 2.5, R + 0.1, R, 'x', m.tarred, { n: 20, w: 1.9, t: 0.42, spokes: 8, sw: 0.18, hub: 2.6 });
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * 6.2832;
        s.box(
          wx - 0.95,
          wy - 2.5 + cos(a) * R - 0.05,
          R + 0.1 + sin(a) * R - 0.05,
          wx + 0.95,
          wy - 2.5 + cos(a) * (R - 0.5) + 0.05,
          R + 0.1 + sin(a) * (R - 0.5) + 0.05,
          m.plank,
        );
      }
    });
    s.box(p - 0.3, 0, 0.7, q + 0.3, 1.1, 1.05, m.stone);
    if (s.info) s.info.leat = { x: wx, y: D, z: up, w: q - p };
  } else {
    const [p, q] = R2(xa + (xb - xa) * 0.42, xa + (xb - xa) * 0.56);
    s.box(p, yb, 0, q, D - 0.1, 2.6, m.stone);
    s.quad([p - 0.2, yb, 3.7], [q + 0.2, yb, 3.7], [q + 0.2, D - 0.02, 2.6], [p - 0.2, D - 0.02, 2.6], m.shingle);
    s.box((p + q) / 2 - 1.1, D - 0.12, 0, (p + q) / 2 + 1.1, D - 0.02, 1.5, m.dark);
    if (s.info) s.info.leat = { x: (p + q) / 2, y: D, z: 1, w: 2.2 };
  } // turbine house on the river side
  neglect(c, { blocks });
  return H;
}
