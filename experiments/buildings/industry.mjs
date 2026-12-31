// Industry about 1870 to 1985. Each kind is a different arrangement of sheds, stacks, tanks and yards, not one shed in
// new colours.
import { srgb } from './shade.mjs';
import * as P from './parts.mjs';
import { face, mold, crest, steps, curve } from './walkup.mjs';
import {
  begin,
  rect,
  circle,
  ring,
  solid,
  deck,
  corn,
  skin,
  barrel,
  pylon,
  letters,
  truck,
  bin,
  top,
  prism,
} from './blocks.mjs';
const { gable, hip, curb, tank, beam, ground } = P;
const RED = [0x8c5040, 0x94604a, 0x7c5044, 0x9c6a4c],
  SHEET = [0x7a8078, 0x5a7060, 0x8c7c68, 0x74685c, 0x9ca4a4, 0x6c7c8c, 0x9c5c44];
export const FACTORY = {
  mill: { w: 2, built: [1868, 1912], wall: 'brick', hex: RED, vine: 0.35 },
  sawtooth: { w: 2, built: [1898, 1945], wall: 'brick', hex: RED, vine: 0.2 },
  daylight: { w: 2, built: [1908, 1938], wall: 'conc', hex: [0xc0b8a8, 0xb4aca0, 0xc8c0b0] },
  brewery: {
    w: 1.3,
    built: [1880, 1914],
    wall: 'brick',
    hex: [0x9c5a3e, 0xa86a50, 0x8c4636],
    vine: 0.3,
    slate: [0x5a7a70, 0x4a4e52],
  },
  power: { w: 1.3, built: [1900, 1948], wall: 'brick', hex: [...RED, 0xa87c58] },
  foundry: { w: 1.7, built: [1895, 1955], wall: 'corr', hex: SHEET },
  warehouse: { w: 1.6, built: [1885, 1930], wall: 'brick', hex: RED, vine: 0.2 },
  silos: { w: 0.7, built: [1905, 1965], wall: 'conc', hex: [0xc8c0b4, 0xb8b0a4, 0xd0c8b8] },
  chemical: { w: 1.5, built: [1925, 1982], wall: 'corr', hex: SHEET },
  tiltup: { w: 1.8, built: [1955, 1990], wall: 'conc', hex: [0xd0c8b8, 0xc0b8ac, 0xb8bcb8, 0xc8b8a0] },
  lumber: { w: 1, built: [1875, 1940], wall: 'clap', hex: [0x8c5040, 0x9c8464, 0x7c7060] },
  gasworks: { w: 0.9, built: [1870, 1930], wall: 'brick', hex: RED },
};
for (const [k, min, deep] of [
  ['gasworks', 27, 25],
  ['chemical', 27, 25],
  ['silos', 30, 24],
  ['sawtooth', 20, 25],
  ['tiltup', 30, 25],
  ['mill', 18, 22],
  ['warehouse', 16, 22],
])
  Object.assign(FACTORY[k], { min, deep }); // needs a big enough lot
for (const k of Object.values(FACTORY)) k.trim ??= [0xc0b4a0, 0xb0a490, 0xd0c8b4];

function tools(c) {
  const { s, r, st, W, D } = c,
    m = c.mats(),
    sheet = m.M('corr', r.pick(SHEET)),
    rust = m.M('corr', r.pick([0x8c5c44, 0x7c6858, 0x94705c])),
    x = { m, sheet, rust };
  // A shed: walls with a window grid. o goes to skin(); roof is added by the caller.
  x.hall = (x0, y0, x1, y1, h, n = 1, o = {}) => {
    const p = rect(x0, y0, x1, y1),
      F = ring(s, p);
    solid(s, m, p, o.z0 ?? 0, h);
    for (const f of F) {
      if (o.hide?.includes(f.side)) {
        f.box(0, 0, f.W, h, -0.34, 0, o.wall ?? m.wall);
        continue;
      }
      skin(f, m, r, st, o.z0 ?? 0, h, n, {
        bay: 4.4,
        w: 3,
        h: h / n - 2.2,
        sill: 1.3,
        div: 4,
        rail: 0.6,
        frame: m.dkmetal,
        sills: m.trim,
        ac: 0,
        ...o,
      });
      c.climb(f, h);
    }
    return { p, F, x0, y0, x1, y1, h };
  };
  x.flat = (b, hp = 0.5, kind = 'plain', o = {}) => {
    deck(s, b.F, b.p, b.h, hp, o.wall ?? m.wall, m.trim, m.roof);
    top(c, m, b.x0 + 0.6, b.y0 + 0.6, b.x1 - 0.6, b.y1 - 0.6, b.h, kind, { density: 0.8, ac: 0.5, ...o });
  };
  x.door = (f, u, w = 3.6, h = 3.8) => {
    f.box(u - w / 2 - 0.2, 0, u + w / 2 + 0.2, h + 0.25, 0, 0.1, m.trim);
    f.box(u - w / 2, 0, u + w / 2, h, 0.1, 0.16, m.dkmetal);
  };
  x.stack = (X, Y, H, R = 1.3, kind = 'brick') => {
    const M =
      kind === 'brick'
        ? m.M('brick', r.pick(RED))
        : kind === 'steel'
          ? m.M('plain', r.pick([0x3c3a3a, 0x7c8488]))
          : m.concrete;
    if (kind === 'brick') {
      s.box(X - R * 1.3, Y - R * 1.3, 0, X + R * 1.3, Y + R * 1.3, 4, M);
      s.box(X - R * 1.4, Y - R * 1.4, 4, X + R * 1.4, Y + R * 1.4, 4.3, m.trim);
    }
    s.cyl(X, Y, kind === 'brick' ? 4.3 : 0, R, H, R * (kind === 'steel' ? 0.95 : 0.64), 14, M);
    if (kind === 'brick') s.cyl(X, Y, H, R * 0.84, H + 0.8, R * 0.84, 14, m.stone, 0, m.dark);
    else {
      s.cyl(X, Y, H, R * 0.8, H + 0.1, R * 0.8, 14, m.dark);
      if (kind === 'conc')
        for (let i = 0; i < 4; i++) {
          const z = H - 1.4 - i * 2.6,
            q = R * (1 - (0.36 * z) / H);
          s.cyl(X, Y, z, q + 0.03, z + 1.3, q + 0.01, 14, m.M('plain', i % 2 ? 0xd8d4c8 : 0xa84838));
        }
    }
    s.mass(X - R * 0.7, Y - R * 0.7, 0, X + R * 0.7, Y + R * 0.7, H);
  };
  x.drum = (X, Y, R, H, M = sheet, cap = 'cone', z = 0) => {
    s.cyl(X, Y, z, R, z + H, R, 18, M);
    if (cap === 'cone') s.cyl(X, Y, z + H, R + 0.1, z + H + R * 0.45, 0.2, 18, M);
    else if (cap === 'dome') {
      s.cyl(X, Y, z + H, R, z + H + R * 0.3, R * 0.8, 18, M);
      s.cyl(X, Y, z + H + R * 0.3, R * 0.8, z + H + R * 0.45, R * 0.2, 18, M, 0, M);
    } else s.cyl(X, Y, z + H, R + 0.06, z + H + 0.25, R + 0.06, 18, m.metal, 0, M);
    s.mass(X - R * 0.8, Y - R * 0.8, z, X + R * 0.8, Y + R * 0.8, z + H);
  };
  x.pipe = (pts, w = 0.4, M = m.metal) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        b = pts[i + 1];
      if (a[0] === b[0] && a[1] === b[1]) s.box(a[0] - w / 2, a[1] - w / 2, a[2], a[0] + w / 2, a[1] + w / 2, b[2], M);
      else beam(s, a, b, w, w, M);
    }
  };
  x.belt = (a, b, w = 1.8) => {
    beam(s, a, b, w, 1.9, sheet);
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7));
    for (let i = 1; i <= n; i++) {
      const t = (i - 0.3) / n,
        X = a[0] + (b[0] - a[0]) * t,
        Y = a[1] + (b[1] - a[1]) * t,
        z = a[2] + (b[2] - a[2]) * t;
      if (z > 2.5)
        for (const e of [-0.6, 0.6]) s.box(X + e - 0.12, Y - 0.12, 0, X + e + 0.12, Y + 0.12, z - 0.7, m.dkmetal);
    }
  };
  x.pile = (X, Y, R, H, hex) => {
    const M = m.M('dirt', hex),
      P1 = circle(X, Y, R, 11).map(([a, b]) => [a + r.range(-0.3, 0.3), b + r.range(-0.3, 0.3)]);
    P1.forEach((p, i) => {
      const q = P1[(i + 1) % 11];
      s.tri([...p, 0.03], [...q, 0.03], [X, Y, H], M);
    });
  };
  x.crates = (x0, y0, x1, y1, n) => {
    for (let i = 0; i < n; i++) {
      const a = r.range(x0, x1),
        b = r.range(y0, y1),
        q = r.range(0.6, 1.4),
        k = r.pick([m.wood, sheet, m.dkmetal, m.board, rust]);
      s.box(a, b, 0, a + q * 1.4, b + q, q, k);
    }
  };
  x.rail = (x0, x1, y) => {
    ground(s, x0, y - 1.5, x1, y + 1.5, 'dirt', 0x6c645c, 0.04);
    for (let u = x0 + 0.3; u < x1; u += 0.8) s.box(u, y - 1.2, 0.04, u + 0.3, y + 1.2, 0.1, m.wood);
    for (const e of [-0.75, 0.72]) s.box(x0, y + e, 0.1, x1, y + e + 0.1, 0.22, m.metal);
  };
  x.wagon = (X, Y, hex) => {
    const M = m.M('plain', hex ?? r.pick([0x7c3c30, 0x4c5a48, 0x3c4450, 0x8c7048])),
      up = r.chance(0.5);
    if (st.vac) return;
    s.box(X - 5, Y - 1.35, 0.7, X + 5, Y + 1.35, up ? 3.9 : 2.3, M, 0, up ? M : m.dark);
    for (const e of [-3.8, 3.8]) s.box(X + e - 0.9, Y - 1, 0.15, X + e + 0.9, Y + 1, 0.8, m.dark);
  };
  x.yard = (kind = 'dirt') => ground(s, 0, 0, W, D, kind, { dirt: 0x8a7c68, conc: 0x9c968c, road: 0x6c6660 }[kind]);
  x.wall = () => {
    const k = r.pick(['fence', 'fence', 'brick', 'none']);
    if (k === 'none') return;
    const g0 = c.R2(W - 7, W - 1.5),
      put = (a, b) => {
        if (b - a > 1)
          k === 'brick'
            ? s.box(a, 0.15, 0, b, 0.45, 1.9, m.wall, 0, m.trim)
            : P.fence(s, a, 0.3, b, 0.3, m.dkmetal, 1.8);
      };
    put(0.2, g0[0]);
    put(g0[1], W - 0.2);
  };
  return x;
}
// Saw-tooth roof: glass on the steep side.
const teeth = (c, t, b, k, rise = 3.2) => {
  const { s, r } = c,
    { m } = t,
    n = Math.max(2, Math.round((b.y1 - b.y0) / k)),
    d = (b.y1 - b.y0) / n,
    h = b.h;
  for (let i = 0; i < n; i++) {
    const a = b.y0 + i * d,
      e = a + d,
      z = h + rise;
    s.quad([b.x0, a + 0.1, z], [b.x1, a + 0.1, z], [b.x1, e, h], [b.x0, e, h], t.sheet);
    for (let j = 0, q = Math.round((b.x1 - b.x0) / 2.2); j < q; j++) {
      const u = b.x0 + ((b.x1 - b.x0) * j) / q,
        v = b.x0 + ((b.x1 - b.x0) * (j + 1)) / q;
      s.quad([u + 0.1, a, h + 0.7], [v - 0.1, a, h + 0.7], [v - 0.1, a, z - 0.3], [u + 0.1, a, z - 0.3], m.glass, r());
    }
    s.box(b.x0, a - 0.05, h, b.x1, a + 0.1, h + 0.7, m.wall);
    s.box(b.x0, a - 0.1, z - 0.3, b.x1, a + 0.15, z + 0.05, m.dkmetal);
    for (const x of [b.x0, b.x1]) s.tri([x, a, h], [x, e, h], [x, a, z], m.wall);
    s.mass(b.x0, a, h, b.x1, a + d * 0.5, z - 0.8);
  }
};
// Raised strip of windows along a ridge.
const monitor = (c, t, b, rise, w = 0.3, up = 2) => {
  const { s, r } = c,
    { m } = t,
    along = b.x1 - b.x0 >= b.y1 - b.y0,
    sp = along ? b.y1 - b.y0 : b.x1 - b.x0;
  gable(s, b.x0, b.y0, b.x1, b.y1, b.h, rise, along ? 'x' : 'y', t.sheet, t.wallM ?? m.wall, 0.3);
  const q = (sp * w) / 2,
    z = b.h + rise * (1 - w),
    cx = (b.x0 + b.x1) / 2,
    cy = (b.y0 + b.y1) / 2,
    [x0, y0, x1, y1] = along ? [b.x0 + 2, cy - q, b.x1 - 2, cy + q] : [cx - q, b.y0 + 2, cx + q, b.y1 - 2];
  s.box(x0, y0, z - 0.5, x1, y1, z + up, m.dark);
  for (const f of ring(s, rect(x0, y0, x1, y1))) {
    f.box(0, z - 0.3, f.W, z + 0.4, -0.1, 0.05, t.sheet);
    const n = Math.max(1, Math.round(f.W / 2));
    for (let i = 0; i < n; i++)
      f.quad(
        [(f.W * i) / n + 0.08, z + 0.4, 0.03],
        [(f.W * (i + 1)) / n - 0.08, z + 0.4, 0.03],
        [(f.W * (i + 1)) / n - 0.08, z + up - 0.2, 0.03],
        [(f.W * i) / n + 0.08, z + up - 0.2, 0.03],
        m.glass,
        r(),
      );
    f.box(0, z + up - 0.2, f.W, z + up, -0.1, 0.06, t.sheet);
  }
  gable(s, x0, y0, x1, y1, z + up, rise * w, along ? 'x' : 'y', t.sheet, t.sheet, 0.3);
  s.mass(b.x0 + 1, b.y0 + 1, b.h, b.x1 - 1, b.y1 - 1, b.h + rise * 0.5);
  s.mass(x0, y0, z - 0.5, x1, y1, z + up);
};

const KIND = {
  mill(c, t) {
    // long brick mill, stair tower, engine house, chimney
    const { s, r, W, D } = c,
      { m } = t;
    t.yard();
    const n = r.int(3, 5),
      h = n * 3.7,
      dp = r.range(10.5, 13),
      y0 = r.range(1.5, 4),
      L = W * r.range(0.72, 0.9),
      [a, b] = c.R2(1, 1 + L),
      o = { bay: 2.8, w: 1.5, h: 2.2, sill: 0.9, div: 2, arch: r.chance(0.4) ? 1 : 0 },
      main = t.hall(a, y0, b, y0 + dp, h, n, { ...o, lintel: r.chance(0.5) ? m.trim : 0 }),
      k = r.pick(['gable', 'gable', 'monitor', 'flat']);
    if (k === 'flat') {
      t.flat(main, 0.6, 'tank');
      corn(main.F.slice(0, 2), h - 0.2, 0.6, m.trim, 0.9);
    } else if (k === 'gable') {
      gable(s, a, y0, b, y0 + dp, h, dp * 0.24, 'x', m.shingle, m.wall, 0.5);
      s.mass(a + 1, y0 + 2, h, b - 1, y0 + dp - 2, h + dp * 0.12);
    } else monitor(c, { ...t, sheet: m.shingle }, main, dp * 0.22, 0.34, 1.7);
    const tx = a + (b - a) * r.pick([0.12, 0.5, 0.85]),
      T = t.hall(tx - 2.6, y0 - 1.2, tx + 2.6, y0 + 3.4, h + r.range(3.4, 6), n + 1, { ...o, bay: 3, sills: 0 }),
      q = r.pick(['pyramid', 'mansard', 'belfry', 'flat']);
    corn(T.F, T.h - 0.4, 0.7, m.trim, 0.8);
    if (q === 'flat') t.flat(T, 0.8, 'plain', { hut: 0 });
    else if (q === 'belfry') {
      t.flat(T, 0.3, 'plain', { hut: 0, density: 0 });
      for (const [i, j] of rect(tx - 1.2, y0 - 0.1, tx + 1.2, y0 + 2.3))
        s.box(i - 0.15, j - 0.15, T.h, i + 0.15, j + 0.15, T.h + 2.4, m.trim);
      hip(s, tx - 1.4, y0 - 0.3, tx + 1.4, y0 + 2.5, T.h + 2.5, 2.2, 99, m.shingle, 0.3, m.trim);
    } else
      hip(
        s,
        T.x0,
        T.y0,
        T.x1,
        T.y1,
        T.h + 0.4,
        q === 'pyramid' ? 4 : 3,
        q === 'pyramid' ? 99 : 1.2,
        m.shingle,
        0.3,
        m.roof,
        { trim: m.trim },
      );
    t.door(T.F[0], 2.6, 1.8, 2.6);
    const e = c.R2(W * 0.2, W * 0.48),
      H = t.hall(e[0], y0 + dp + 1, e[1], D - 1.5, 5, 1, { bay: 3.4, w: 1.8 });
    gable(s, H.x0, H.y0, H.x1, H.y1, 5, 2, 'x', t.sheet, m.wall, 0.3);
    t.stack(c.mx(W * 0.58), D - 4, r.range(24, 36), 1.5);
    if (r.chance(0.5)) t.pile(c.mx(W * 0.78), D - 4, 3, 1.8, 0x34302e);
    else {
      t.rail(c.mx(W * 0.66) - 0, c.flip ? 0.5 : W - 0.5, D - 2.4);
    }
    t.crates(...c.R2(W * 0.66, W - 3).flatMap((v, i) => [v, [y0 + dp + 1, D - 5][i]]), 6);
    c.car(c.mx(W - 3), 4, 1);
    t.wall();
    return h + 10;
  },
  sawtooth(c, t) {
    const { s, r, W, D } = c,
      { m } = t;
    t.yard(r.pick(['dirt', 'conc']));
    const [a, b] = c.R2(1, W * r.range(0.6, 0.74)),
      h = r.range(6.5, 9),
      y0 = r.chance(0.5) ? 1.5 : 7,
      main = t.hall(a, y0, b, D - 2, h, 1, { h: h - 3.2, sill: 1.4, lintel: m.trim, fin: { d: 0.22, w: 0.7, up: 0 } });
    mold(main.F, h - 0.2, 0.5, 0.3, m.trim);
    s.box(a, y0, h - 0.2, b, D - 2, h + 0.1, m.roof);
    teeth(c, t, main, r.pick([5, 6.4, 8]), r.range(2.6, 3.6));
    if (y0 > 3) {
      const o = t.hall(a, 1.2, b, y0, r.pick([4.4, 8]), 1, { h: 2, w: 1.5, bay: 2.8, sill: 1.1, sills: m.trim });
      t.flat(o, 0.8);
      const f = o.F[0];
      crest(
        f,
        r.chance(0.5) ? steps(f.W / 2, f.W * 0.4, 1.6, 3) : curve(f.W / 2, f.W * 0.35, 1.8),
        o.h + 0.8,
        -0.35,
        0.03,
        m.wall,
        m.trim,
      );
      t.door(f, f.W / 2, 2, 2.8);
      f.box(
        f.W * 0.3,
        o.h - 0.9,
        f.W * 0.7,
        o.h,
        0,
        0.08,
        m.M('sign', r.pick([0xd0c8b4, 0x5c2c28, 0x24443a]), { age: c.st.age }),
        r(),
      );
    }
    const [p, q] = c.R2(W * 0.77, W - 1.2),
      sh = t.hall(p, D * 0.4, q, D * 0.66, 5.2, 1, { wall: t.sheet, w: 1.6, h: 1.4, sill: 2.2, sills: 0 });
    r.chance(0.5)
      ? t.flat(sh, 0.4, 'plain', { hut: 0, wall: t.sheet })
      : gable(s, sh.x0, sh.y0, sh.x1, sh.y1, 5.2, 1.8, 'x', t.rust, t.sheet, 0.3);
    t.door(sh.F[0], sh.F[0].W / 2);
    const n = r.int(1, 2);
    for (let i = 0; i < n; i++) t.stack((p + q) / 2 + (i - 0.5) * 4 * (n - 1), D - 3.8, r.range(22, 34));
    if (r.chance(0.6)) tank(s, (a + b) / 2, D - 6, h + 2, m, 1.4);
    t.crates(p, 1, q - 1.5, D * 0.26, 12);
    truck(c, m, (p + q) / 2, D * 0.33, 0, 5);
    t.wall();
    return 30;
  },
  daylight(c, t) {
    // concrete frame, almost all window
    const { s, r, W, D } = c,
      { m } = t;
    t.yard('conc');
    const n = r.int(3, 6),
      fh = 4,
      h = n * fh,
      pl = r.pick(['bar', 'L', 'U']),
      o = {
        bay: r.pick([4.8, 6]),
        h: 2.7,
        sill: 0.95,
        div: 6,
        spD: 0,
        spand: r.chance(0.6) ? m.M('brick', r.pick(RED)) : undefined,
        sills: 0,
        frame: m.M('plain', r.pick([0x3c4c44, 0x3c3a3a, 0x5c6c64])),
      };
    o.w = o.bay - 0.9;
    o.fin = { d: 0.14, w: 0.8, up: 0 };
    const dp = r.range(10, 13),
      wing = Math.min(12, W * 0.32),
      B = [t.hall(1, 1, W - (pl === 'bar' ? r.range(1, 8) : 1), 1 + dp, h, n, o)];
    if (pl !== 'bar') {
      const [a, b] = c.R2(1, 1 + wing);
      B.push(t.hall(a, 1 + dp, b, D - 1, h - (r.chance(0.4) ? fh : 0), n - (r.chance(0) ? 1 : 0), o));
      if (pl === 'U') {
        const [e, f] = c.R2(W - 1 - wing, W - 1);
        B.push(t.hall(e, 1 + dp, f, D - 1, h, n, o));
      }
    }
    const f = B[0].F[0],
      k = r.pick(['steps', 'curve', 'plain', 'tablets']);
    for (const b of B) {
      mold(b.F, b.h - 0.5, 0.3, 0.2, m.trim);
      t.flat(b, 0.9, r.pick(['plain', 'plain', 'tank', 'aerials']), { density: 0.9 });
    }
    if (k === 'steps') crest(f, steps(f.W / 2, f.W * 0.3, 2, 3), h + 0.9, -0.35, 0.05, m.wall, m.trim);
    if (k === 'curve') crest(f, curve(f.W / 2, f.W * 0.3, 2.2), h + 0.7, -0.35, 0.05, m.wall, m.trim);
    if (k === 'tablets')
      for (const u of [0.1, 0.5, 0.9]) f.box(f.W * u - 1.4, h, f.W * u + 1.4, h + 2, -0.35, 0.1, m.wall);
    const tx = c.mx(r.pick([4.5, W / 2])),
      tw = t.hall(tx - 2.6, 4, tx + 2.6, 9, h + r.range(4, 6.5), 1, {
        z0: h,
        bay: 2.5,
        w: 1.2,
        h: 1.6,
        sill: 1.2,
        sills: 0,
      });
    r.chance(0.6) ? tank(s, tx, 6.5, tw.h, m, 1.5) : t.flat(tw, 0.6, 'plain', { hut: 0 });
    deck(s, tw.F, tw.p, tw.h, 0.4, m.wall, m.trim, m.roof);
    if (r.chance(0.55)) letters(s, m, W * 0.3, W * 0.7, 1.9, h + 0.9, 2.4, r());
    const [y1, y2] = [D - 4.4, D - 1];
    for (let i = 0; i < 3; i++) truck(c, m, W * (0.4 + 0.16 * i), y1 - 0.5, 1, 5);
    if (pl === 'bar') t.stack(c.mx(W - 5), D - 5, r.range(20, 30), 1.2);
    t.door(face(s, [W * 0.75, 1], [W * 0.75 + 4, 1]), 2, 3, 3.4);
    return h + 12;
  },
  brewery(c, t) {
    // tall ornate brewhouse, lower wings, vats
    const { s, r, W, D } = c,
      { m } = t;
    t.yard('conc');
    const [a, b] = c.R2(2, W * 0.4),
      h = r.range(16, 20),
      y0 = 1.4,
      B = t.hall(a, y0, b, y0 + 12, h, 3, { bay: 3.6, w: 2, h: 3.6, sill: 1.2, arch: 1, ring: m.trim, div: 3 }),
      k = r.pick(['steps', 'tower', 'mansard']);
    corn(B.F, h - 0.6, 1, m.trim, 0.8);
    for (let z = 5; z < h; z += 5.2) mold(B.F, z, 0.3, 0.2, m.trim);
    if (k === 'mansard') {
      hip(s, a, y0, b, y0 + 12, h + 0.5, 3.4, 2, m.shingle, 0.1, m.roof, { trim: m.trim, curb: 0.5 });
      s.mass(a + 1, y0 + 1, h, b - 1, y0 + 11, h + 3);
    } else t.flat(B, 0.7, 'plain');
    if (k === 'steps')
      for (const f of [B.F[0], B.F[1], B.F[3]])
        crest(f, steps(f.W / 2, f.W * 0.7, 3.4, 4), h + 0.7, -0.35, 0.05, m.wall, m.trim);
    const tx = (a + b) / 2,
      z1 = h + (k === 'mansard' ? 4 : 0.6),
      R = r.range(1.7, 2.4);
    if (k !== 'steps') {
      s.cyl(tx, y0 + 6, z1, R, z1 + 3.4, R, 12, m.wall);
      for (let i = 0; i < 6; i++) {
        const q = (i / 6) * 6.28 + 0.3;
        s.box(
          tx + Math.cos(q) * R - 0.3,
          y0 + 6 + Math.sin(q) * R - 0.3,
          z1 + 0.8,
          tx + Math.cos(q) * R + 0.3,
          y0 + 6 + Math.sin(q) * R + 0.3,
          z1 + 2.6,
          m.glass,
          0.3,
        );
      }
      s.cyl(tx, y0 + 6, z1 + 3.4, R + 0.4, z1 + 6.4, 0.3, 12, m.shingle);
      s.mass(tx - R * 0.8, y0 + 6 - R * 0.8, z1, tx + R * 0.8, y0 + 6 + R * 0.8, z1 + 4);
    }
    const [p, q] = c.R2(W * 0.4, W - 1.5),
      w = t.hall(p, y0 + 1, q, y0 + 13, r.pick([8, 11]), 2, { bay: 3, w: 1.6, h: 2.4, sill: 1, arch: 1 });
    corn([w.F[0], w.F[1], w.F[3]], w.h - 0.3, 0.6, m.trim, 1);
    r.chance(0.5) ? t.flat(w, 0.7, r.pick(['tank', 'plain'])) : monitor(c, { ...t, sheet: m.shingle }, w, 3, 0.3, 1.6);
    w.F[0].box(
      w.F[0].W * 0.2,
      w.h - 1.6,
      w.F[0].W * 0.8,
      w.h - 0.6,
      0,
      0.08,
      m.M('sign', r.pick([0xd0c8b4, 0x24443a, 0x7c2c24]), { age: c.st.age }),
      r(),
    );
    for (let i = 0; i < r.int(1, 3); i++) t.door(w.F[0], w.F[0].W * (0.25 + 0.25 * i), 2.6, 3);
    const cu = r.chance(0.5) ? m.copper : m.metal,
      nt = r.int(3, 5);
    for (let i = 0; i < nt; i++) t.drum(c.mx(4 + i * 4.2), D - 4, 1.8, r.pick([6, 7.5]), cu, 'dome');
    t.stack(c.mx(W - 5), D - 5, r.range(24, 34), 1.4);
    truck(c, m, c.mx(W * 0.7), D - 8.4, 0, 5);
    return h + 10;
  },
  power(c, t) {
    // turbine hall with tall windows, boiler house, row of stacks
    const { s, r, W, D } = c,
      { m } = t;
    t.yard('conc');
    const h = r.range(13, 17),
      y0 = 1.6,
      L = W - r.range(4, 9),
      [a, b] = c.R2(1, 1 + L),
      A = t.hall(a, y0, b, y0 + 9, h, 1, {
        bay: r.pick([4.2, 5.4]),
        w: 2.6,
        h: h - 5,
        sill: 2.4,
        arch: r.chance(0.7) ? 1 : 0,
        ring: m.trim,
        div: 4,
        rail: 0.5,
        fin: { d: 0.3, w: 0.9, up: 0 },
      });
    corn(A.F, h - 0.7, 1, m.trim, r.pick([0, 1]));
    const k = r.pick(['flat', 'gable', 'parapet']);
    if (k === 'gable') monitor(c, t, A, 2.6, 0.34, 1.8);
    else {
      t.flat(A, k === 'parapet' ? 1.6 : 0.6, 'plain', { hut: 0, density: 1.4 });
      if (k === 'parapet')
        crest(
          A.F[0],
          [
            [L * 0.36, 0],
            [L / 2, 2.4],
            [L * 0.64, 0],
          ],
          h + 1.6,
          -0.35,
          0.06,
          m.wall,
          m.trim,
        );
    }
    const h2 = h + r.range(2, 6),
      B = t.hall(a + 1.5, y0 + 9, b - 1.5, D - 5, h2, 2, { bay: 5, w: 1.8, h: 2.6, sill: 2.6, sills: 0, hide: [0] });
    t.flat(B, 0.6, 'plain', { density: 1.6, ac: 1, hut: 0 });
    const n = r.int(2, 4),
      kind = r.pick(['brick', 'steel', 'steel', 'conc']),
      H = kind === 'steel' ? h2 + r.range(9, 14) : r.range(34, 44),
      row = r.chance(0.5);
    for (let i = 0; i < n; i++) {
      const x = a + 5 + (b - a - 10) * (n > 1 ? i / (n - 1) : 0.5);
      if (kind === 'steel') {
        t.stack(x, y0 + 14, H, 1.1, 'steel');
      } else t.stack(x, D - 2.8, H, 1.6, kind);
    }
    const cx = c.mx(W - 2.6);
    if (!row) {
      t.pile(c.mx(W - 4), D * 0.55, 3.4, 3, 0x2c2a2a);
      t.belt([c.mx(W - 4), D * 0.5, 1.5], [c.mx(W - 7), y0 + 13, h2 + 1]);
    }
    const sw = c.R2(W - 6, W - 1);
    P.fence(s, sw[0], 1.4, sw[1], 1.4, m.dkmetal, 1.6);
    for (let i = 0; i < 2; i++) {
      const x = sw[0] + 1.4 + i * 2.2;
      s.box(x - 0.7, 3, 0, x + 0.7, 4.6, 1.9, m.metal);
      for (const e of [-0.4, 0, 0.4]) s.cyl(x + e, 3.8, 1.9, 0.12, 2.9, 0.08, 5, m.trim);
    }
    return H;
  },
  foundry(c, t) {
    // steel sheds side by side with ridge monitors
    const { s, r, W, D } = c,
      { m, sheet, rust } = t;
    t.yard();
    const n = r.int(1, 3),
      along = n === 1 ? 'x' : 'y',
      x1 = W * r.range(0.7, 0.84);
    let H = 0;
    if (along === 'x') {
      const w = r.range(13, 16),
        h = r.range(9, 12),
        y0 = r.range(1.5, 4),
        [a, b] = c.R2(1, W - 2),
        A = t.hall(a, y0, b, y0 + w, h, 1, { bay: 5, w: 4, h: 2.6, sill: h - 4.4, sills: 0, div: 5, rail: 0.5 });
      t.wallM = m.wall;
      monitor(c, t, A, w * 0.22, 0.34, 2.4);
      for (let i = 0; i < 3; i++) t.door(A.F[0], A.F[0].W * (0.2 + 0.3 * i), 4, 4.4);
      H = h;
      const e = c.R2(3, W * 0.5),
        L = t.hall(e[0], y0 + w, e[1], D - 1.4, 5, 1, { wall: rust, bay: 4, w: 2, h: 1.4, sill: 2.4, sills: 0 });
      const z = 7;
      s.quad([L.x0, L.y0, z], [L.x1, L.y0, z], [L.x1, L.y1 + 0.4, 5], [L.x0, L.y1 + 0.4, 5], rust);
    } else {
      const w = (x1 - 1) / n;
      for (let i = 0; i < n; i++) {
        const [a, b] = c.R2(1 + i * w, 1 + (i + 1) * w),
          h = r.pick([8, 9.5, 11.5]),
          y0 = r.range(1.2, 4),
          A = t.hall(a, y0, b, D - r.range(1.5, 5), h, 1, {
            wall: i % 2 && r.chance(0.6) ? rust : m.wall,
            bay: 4.6,
            w: 3.4,
            h: 2.4,
            sill: h - 4,
            sills: 0,
            div: 4,
          }),
          q = r.pick(['mon', 'mon', 'barrel', 'gable']);
        t.wallM = m.wall;
        if (q === 'mon') monitor(c, t, A, w * 0.24, 0.36, 2);
        else if (q === 'barrel') {
          barrel(s, a, y0, b, A.y1, h, w * 0.2, 'y', r.chance(0.5) ? sheet : m.roof, m.wall, 0.2);
          s.mass(a + 1, y0, h, b - 1, A.y1, h + w * 0.14);
        } else gable(s, a, y0, b, A.y1, h, w * 0.26, 'y', sheet, m.wall, 0.3);
        t.door(A.F[0], A.F[0].W / 2, Math.min(4.6, w * 0.5), 5);
        H = Math.max(H, h);
      }
    }
    const kx = c.mx(W - 4);
    if (along === 'y') {
      s.cyl(kx, D * 0.4, 0, 1.7, 9, 1.7, 14, rust);
      s.cyl(kx, D * 0.4, 9, 1.7, 11, 0.7, 14, rust);
      s.cyl(kx, D * 0.4, 11, 0.7, 17, 0.6, 10, m.dkmetal);
      s.mass(kx - 1.4, D * 0.4 - 1.4, 0, kx + 1.4, D * 0.4 + 1.4, 12);
      t.pipe(
        [
          [kx, D * 0.4 + 1.7, 7],
          [kx, D - 6, 7],
          [kx, D - 6, 0],
        ],
        0.8,
        rust,
      );
      t.drum(kx, D - 4, 2, 5, m.metal, 'flat');
    }
    for (let i = 0; i < r.int(1, 3); i++) t.stack(c.mx(W * 0.22 + i * 5), D * 0.55, H + r.range(9, 15), 0.7, 'steel');
    t.pile(c.mx(W - 4), 4.4, 2.6, 1.6, r.pick([0x7c5844, 0x4c4644, 0x8c7c6c]));
    t.crates(...c.R2(W * 0.6, W - 4).flatMap((v, i) => [v, [D - 2.6, D - 1.6][i]]), 6);
    return H + 14;
  },
  warehouse(c, t) {
    // two or three brick lofts with docks
    const { s, r, W, D } = c,
      { m } = t;
    t.yard('road');
    const n = r.int(2, 3),
      yb = D - r.range(3, 7);
    let x = 0.4,
      H = 0;
    const y0 = r.pick([0.3, 3.6]);
    for (let i = 0; i < n; i++) {
      const w = ((W - 0.8) / n) * (i === n - 1 ? 1 : r.range(0.8, 1.15)),
        x1 = i === n - 1 ? W - 0.4 : x + w,
        m2 = i ? c.mats(r.pick(RED)) : m,
        fl = r.int(2, 6),
        h = 1.2 + fl * 3.8,
        B = t.hall(x, y0, x1, yb - r.range(0, 2), h, fl, {
          wall: m2.wall,
          bay: r.pick([2.9, 3.6]),
          w: 1.5,
          h: 1.9,
          sill: 1.3,
          div: 2,
          arch: r.chance(0.4) ? 1 : 0,
          sills: m.trim,
        }),
        f = B.F[0];
      t.flat(B, 0.7, r.pick(['tank', 'plain', 'billboard', 'plain']), { wall: m2.wall });
      const k = r.pick(['cornice', 'steps', 'gable', 'plain']);
      if (k === 'cornice') corn([f], h - 0.4, 0.8, m.trim, 0.8);
      if (k === 'steps') crest(f, steps(f.W / 2, f.W * 0.8, 2.2, 3), h + 0.7, -0.35, 0.04, m2.wall, m.trim);
      if (k === 'gable')
        crest(
          f,
          [
            [0, 0],
            [f.W / 2, 2.6],
            [f.W, 0],
          ],
          h + 0.7,
          -0.35,
          0.04,
          m2.wall,
          m.trim,
        );
      const nd = Math.max(1, Math.round(f.W / 5));
      for (let j = 0; j < nd; j++) {
        const u = (f.W * (j + 0.5)) / nd;
        f.box(u - 1.3, 1.1, u + 1.3, 3.7, 0, 0.12, r.chance(0.5) ? m.dkmetal : m.board);
      }
      f.box(0.3, 0, f.W - 0.3, 1.1, 0, y0 > 1 ? 1.8 : 0.5, m.concrete);
      if (y0 > 1) {
        f.quad([0.2, 3.9, 2.8], [f.W - 0.2, 3.9, 2.8], [f.W - 0.2, 4.7, 0.1], [0.2, 4.7, 0.1], t.sheet);
        f.box(0.2, 3.75, f.W - 0.2, 3.9, 2.6, 2.8, m.dkmetal);
      }
      for (const q of [B.F[1], B.F[3]])
        if (r.chance(0.5))
          q.box(
            q.W * 0.2,
            h - 4.4,
            q.W * 0.75,
            h - 1,
            0,
            0.06,
            m.M('sign', r.pick([0x8c5c4c, 0x5c7078, 0xa89868, 0xd0c8b0]), { age: 0.8 }),
            r(),
          );
      const hx = f.W / 2;
      f.box(hx - 0.15, h - 1.2, hx + 0.15, h - 0.9, 0, 1.4, m.dkmetal);
      x = x1;
      H = Math.max(H, h);
    }
    if (y0 > 1) for (let i = 0; i < 2; i++) truck(c, m, W * (0.3 + 0.4 * i), 1.5, 0, 5);
    t.rail(0.3, W - 0.3, D - 1.8);
    if (yb < D - 4.6) for (let i = 0; i < 2; i++) if (r.chance(0.6)) t.wagon(W * (0.25 + 0.45 * i), D - 1.8);
    return H + 5;
  },
  silos(c, t) {
    // grain elevator, flour mill or cement works
    const { s, r, W, D } = c,
      { m, sheet } = t;
    t.yard();
    const R = r.pick([2.6, 3.1, 3.5]),
      H = r.range(20, 29),
      nx = Math.floor((W * r.range(0.44, 0.6)) / (2 * R)),
      ny = 2,
      x0 = c.flip ? W - 1.6 - nx * 2 * R : 1.6,
      y0 = r.range(3, 6),
      steel = r.chance(0.3),
      M = steel ? sheet : m.wall;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const X = x0 + R + i * 2 * R,
          Y = y0 + R + j * 2 * R;
        s.cyl(X, Y, 0, R, H, R, 18, M, 0, m.roof);
        s.mass(X - R * 0.85, Y - R * 0.85, 0, X + R * 0.85, Y + R * 0.85, H);
        if (steel) for (let z = 2; z < H; z += 2.4) s.cyl(X, Y, z, R + 0.05, z + 0.15, R + 0.05, 18, m.metal);
      }
    const X = x0 + nx * 2 * R,
      gy = y0 + 2 * R;
    if (steel) {
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) s.cyl(x0 + R + i * 2 * R, y0 + R + j * 2 * R, H, R, H + R * 0.5, 0.4, 18, sheet);
      s.box(x0 + 0.6, gy - 0.8, H + 1.8, X, gy + 0.8, H + 3.8, sheet);
    } else {
      s.box(x0 - 0.2, y0 + 0.6, H, X + 0.2, gy + 2 * R - 0.6, H + 0.4, m.wall);
      const G = t.hall(x0 + 0.5, gy - 2.6, X - 0.5, gy + 2.6, H + 4, 1, {
        z0: H + 0.4,
        bay: 3,
        w: 1.6,
        h: 1.4,
        sill: 1,
        sills: 0,
      });
      r.chance(0.5)
        ? t.flat(G, 0.4, 'plain', { hut: 0, density: 0.5 })
        : gable(s, G.x0, G.y0, G.x1, G.y1, H + 4, 1.6, 'x', sheet, m.wall, 0.3);
    }
    const tx = c.flip ? x0 - 6.2 : X,
      T = t.hall(tx, gy - 4, tx + 6.2, gy + 4, H + r.range(7, 12), Math.round(H / 5), {
        bay: 3,
        w: 1.4,
        h: 1.6,
        sill: 1.6,
        sills: 0,
        div: 2,
      });
    r.chance(0.5)
      ? t.flat(T, 0.7, 'plain', { hut: 0 })
      : gable(s, T.x0, T.y0, T.x1, T.y1, T.h, 2.4, 'y', sheet, m.wall, 0.3);
    if (!steel && r.chance(0.6)) {
      const f = face(s, [x0, y0 - 0.02], [X, y0 - 0.02]);
      f.box(
        f.W * 0.12,
        H - 6,
        f.W * 0.88,
        H - 2.6,
        -0.4,
        0.1,
        m.M('sign', r.pick([0xd8d0bc, 0x7c2c24, 0x34506c]), { age: Math.max(0.5, c.st.age), old: 0 }),
        r(),
      );
    }
    const [p, q] = c.flip ? [1.2, Math.max(7, x0 - 7.4)] : [Math.min(W - 7, X + 7.4), W - 1.2];
    if (q - p > 4) {
      const B = t.hall(p, 2, q, D * 0.6, r.pick([6, 10]), 1, {
        w: 1.6,
        bay: 3,
        h: 2.4,
        wall: r.chance(0.5) ? sheet : m.wall,
      });
      gable(s, B.x0, B.y0, B.x1, B.y1, B.h, 2, 'y', sheet, sheet, 0.3);
      t.belt([(p + q) / 2, D * 0.5, B.h + 1], [tx + 3.1, gy, H - 2]);
    }
    t.rail(0.3, W - 0.3, D - 2);
    for (let i = 0; i < 3; i++) if (r.chance(0.6)) t.wagon(W * 0.2 + i * 11.5, D - 2);
    truck(c, m, W * 0.4, 1.8, 0, 5);
    if (r.chance(0.4)) t.pile(c.mx(W - 6), D * 0.74, 2.8, 2.2, 0xb8a888);
    return H + 12;
  },
  chemical(c, t) {
    // columns, tanks and pipes, few buildings
    const { s, r, W, D } = c,
      { m, sheet } = t;
    t.yard('conc');
    const white = m.M('plain', r.pick([0xd8d8d0, 0xc8ccc8, 0xc8b898, 0xa8b4b0])),
      al = m.M('plain', 0xa8b0b0),
      big = r.int(2, 4);
    let x = 2;
    const near = r.chance(0.5);
    for (let i = 0; i < big; i++) {
      const R = r.range(3, 4.8);
      if (x + 2 * R > W - 1) break;
      const X = c.mx(x + R),
        Y = near ? D - 1.5 - R : 1.8 + R;
      ground(s, X - R - 0.7, Y - R - 0.7, X + R + 0.7, Y + R + 0.7, 'dirt', 0x7c7060, 0.04);
      t.drum(X, Y, R, r.range(4.5, 8), r.chance(0.75) ? white : t.rust, r.pick(['cone', 'flat', 'dome']));
      for (let q = 0; q < 14; q++) {
        const a = q * 0.16 - 2.4,
          z = q * 0.42 + 0.3;
        s.box(
          X + Math.cos(a) * (R + 0.4) - 0.35,
          Y + Math.sin(a) * (R + 0.4) - 0.35,
          z,
          X + Math.cos(a) * (R + 0.4) + 0.35,
          Y + Math.sin(a) * (R + 0.4) + 0.35,
          z + 0.1,
          m.dkmetal,
        );
      }
      x += 2 * R + r.range(1.2, 2.4);
    }
    const y = near ? 5.4 : D - 6,
      n = r.int(3, 6);
    for (let i = 0; i < n; i++) {
      const X = c.mx(4 + i * r.range(3.2, 4)),
        H = r.range(11, 26),
        R = r.range(0.6, 1.3);
      s.cyl(X, y, 0, R, H, R, 12, r.chance(0.6) ? al : white);
      s.cyl(X, y, H, R, H + R * 0.7, R * 0.3, 12, al);
      s.mass(X - R * 0.8, y - R * 0.8, 0, X + R * 0.8, y + R * 0.8, H);
      for (let z = 4; z < H; z += 4.6) {
        s.cyl(X, y, z, R + 0.8, z + 0.12, R + 0.8, 10, m.dkmetal);
        s.cyl(X, y, z + 0.9, R + 0.8, z + 0.98, R + 0.8, 10, m.dkmetal, 0, m.dkmetal);
      }
      t.pipe(
        [
          [X + R + 0.3, y, H - 1],
          [X + R + 0.3, y, 5],
        ],
        0.3,
        al,
      );
    }
    for (const [dz, dy] of [
      [4.6, 0],
      [5.4, 0.3],
      [4.6, 1],
      [5.4, 1.3],
    ])
      s.box(1.5, y + 2.4 + dy, dz, W - 1.5, y + 2.7 + dy, dz + 0.3, r.pick([al, white, t.rust]));
    for (let u = 2; u < W - 1; u += 5) {
      for (const e of [2.2, 4]) s.box(u, y + e, 0, u + 0.25, y + e + 0.25, 5.4, m.dkmetal);
      s.box(u, y + 2.2, 4.35, u + 0.25, y + 4.25, 4.6, m.dkmetal);
    }
    const [a, b] = c.R2(W - 12, W - 1.4),
      B = t.hall(a, y - 3, b, y + 1.8, r.range(7, 11), 2, { w: 1.6, bay: 3, h: 1.6, sill: 1.2, sills: 0 });
    t.flat(B, 0.4, 'plain', { hut: 0, density: 1.8, ac: 1.2 });
    const ns = r.int(0, 3);
    for (let i = 0; i < ns; i++) {
      const X = c.mx(W * 0.5 + i * 3.8),
        Y = D / 2 + 1.2;
      for (let q = 0; q < 5; q++) {
        const a0 = -1.4 + q * 0.7,
          z = 3.1;
        s.cyl(
          X,
          Y,
          z + Math.sin(a0) * 1.6,
          Math.max(0.2, Math.cos(a0) * 1.6),
          z + Math.sin(a0 + 0.6) * 1.6,
          Math.max(0.15, Math.cos(a0 + 0.6) * 1.6),
          12,
          white,
        );
      }
      for (const e of [-1.2, 1.2]) s.box(X + e - 0.12, Y - 0.12, 0, X + e + 0.12, Y + 0.12, 2.6, m.metal);
      s.mass(X - 1.2, Y - 1.2, 1.6, X + 1.2, Y + 1.2, 4.4);
    }
    const fl = c.mx(W - 2);
    s.box(fl - 0.6, D / 2 - 0.6, 0, fl + 0.6, D / 2 + 0.6, 0.6, m.concrete);
    s.cyl(fl, D / 2, 0, 0.35, r.range(24, 34), 0.28, 8, m.dkmetal);
    truck(c, m, W * 0.3, D / 2 + 1, 0, 6);
    P.fence(s, 0.2, 0.3, W - 0.2, 0.3, m.dkmetal, 1.8);
    return 32;
  },
  tiltup(c, t) {
    // low box, docks, trucks, parking
    const { s, r, W, D } = c,
      { m } = t;
    t.yard('road');
    const h = r.range(6.5, 9),
      side = r.chance(0.5),
      y0 = side ? 2.4 : 9.5,
      yb = D - 1,
      [a, b] = side ? c.R2(1, W - 13) : [1, W - 1],
      B = t.hall(a, y0, b, yb, h, 1, { blank: 1 }),
      band = m.M('plain', r.pick([0xb06848, 0x3c6870, 0x8c3c34, 0x4c6c5c, 0x34506c, 0xc88438]));
    for (const f of B.F) {
      for (let u = 6; u < f.W - 1; u += 6) f.box(u - 0.05, 0, u + 0.05, h, 0, 0.03, m.concrete);
      f.box(0, h - 1.7, f.W, h - 1, 0, 0.04, band);
      if (r.chance(0.5)) f.box(0, 0.8, f.W, 1.1, 0, 0.04, band);
    }
    deck(s, B.F, B.p, h, 0.6, m.wall, m.trim, m.roof);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const x = a + ((b - a) * (i + 0.5)) / 3,
          y = y0 + ((yb - y0) * (j + 0.5)) / 2;
        s.box(x - 1.3, y - 0.8, h, x + 1.3, y + 0.8, h + 0.25, m.trim, 0, m.glass);
      }
    top(c, m, a + 1, y0 + 1, b - 1, yb - 1, h, 'plain', { density: 0.8, ac: 2, hut: 0 });
    const f = side ? B.F[c.flip ? 3 : 1] : B.F[0],
      n = Math.floor((f.W - (side ? 2 : 10)) / 4),
      off = side ? 0 : 4,
      dm = m.M('plain', 0xc8ccc8),
      k = !side && c.flip ? 8 : 0;
    for (let i = 0; i < n; i++) {
      const u = k + 2.6 + i * 4;
      f.box(u - 1.4, 1.1, u + 1.4, 4, 0, 0.1, dm);
      f.box(u - 1.6, 1, u - 1.4, 4.3, 0, 0.3, m.dark);
      f.box(u + 1.4, 1, u + 1.6, 4.3, 0, 0.3, m.dark);
      f.box(u - 1.6, 4.1, u + 1.6, 4.3, 0, 0.3, m.dark);
      if (r.chance(0.55)) {
        const [X, Y] = f.at(u, 0, 5);
        truck(c, m, X, Y, side ? (c.flip ? 2 : 0) : 3, 7);
      }
    }
    const F0 = B.F[0],
      ox = side ? F0.W * 0.2 : c.flip ? 3.6 : F0.W - 3.6;
    F0.box(ox - 3.2, 0, ox + 3.2, 4.6, 0, 1.4, m.M('brick', r.pick([0xa86a50, 0xc8b494])));
    F0.box(ox - 2.8, 0.5, ox + 2.8, 3.4, 1.4, 1.45, m.glass, 0.4);
    F0.box(ox - 3.4, 4.4, ox + 3.4, 4.8, 0, 1.9, band);
    F0.box(
      ox - 2.6,
      h - 0.9,
      ox + 2.6,
      h + 0.3,
      0.04,
      0.16,
      m.M('sign', r.pick([0xb83c30, 0x2c6c8c, 0x3c7c50, 0xe0dcd0]), { old: 0 }),
      r(),
    );
    if (side) {
      c.lawn(1, 0.3, W * 0.6, 1.9);
      for (let i = 0; i < 3; i++) c.car(c.mx(W - 3 - i * 3), 2.8, 1);
    } else for (let i = 0; i < 2; i++) c.car(c.flip ? 2 + i * 2.8 : W - 2 - i * 2.8, 3, 1);
    if (r.chance(0.4)) pylon(c, m, c.mx(W - 1.5), 1, 5, 2.4, 1.6, r.pick([0x2c6c8c, 0x3c7c50]), 'box');
    return h + 3;
  },
  lumber(c, t) {
    // timber sheds, stacks of boards, burner
    const { s, r, W, D } = c,
      { m, sheet, rust } = t;
    t.yard();
    const [a, b] = c.R2(1.2, W * 0.5),
      h = 6.5,
      B = t.hall(a, 2, b, 13, h, 1, { bay: 4, w: 1.4, h: 1.6, sill: 3, div: 2, sills: 0 });
    r.chance(0.5)
      ? ((t.wallM = m.wall), monitor(c, { ...t, sheet: r.chance(0.5) ? rust : m.shingle }, B, 3.4, 0.3, 1.5))
      : gable(s, a, 2, b, 13, h, 4, 'x', rust, m.wall, 0.6);
    t.door(B.F[0], B.F[0].W * 0.3, 4, 4.2);
    t.door(B.F[0], B.F[0].W * 0.75, 3, 3.4);
    const wd = [0xb89868, 0xc8a878, 0xa08058, 0x8c7050].map(h => m.M('wood', h)),
      stackAt = (X, Y, l, w, z) => {
        for (let i = 0; i < z; i++)
          s.box(
            X - l / 2,
            Y - w / 2,
            0.15 + i * 0.62,
            X + l / 2,
            Y + w / 2,
            0.65 + i * 0.62,
            wd[(i + Math.round(X)) & 3],
            i * 0.2,
          );
      };
    const [p, q] = c.R2(W * 0.55, W - 1.5);
    for (let y = 3; y < D * 0.52; y += 3)
      for (let x = p + 2.2; x < q - 1; x += 5.2) if (r.chance(0.85)) stackAt(x, y, 4.4, 1.9, r.int(2, 6));
    const oy = D * 0.62;
    for (let u = 0; u <= 5; u++)
      for (const y of [oy, D - 1.4])
        s.box(2 + (W * 0.55 * u) / 5 - 0.12, y - 0.12, 0, 2 + (W * 0.55 * u) / 5 + 0.12, y + 0.12, 4.6, m.wood);
    const sx = c.flip ? W - 4 - W * 0.55 : 0;
    s.push(sx, 0);
    gable(s, 1.6, oy - 0.3, 2.4 + W * 0.55, D - 1, 4.6, 2, 'x', sheet, m.wood, 0.4);
    for (let x = 5; x < W * 0.55; x += 5.4) stackAt(x, (oy + D) / 2 - 0.6, 4.6, 3.4, r.int(3, 5));
    s.pop();
    const X = c.mx(W - 6),
      Y = D - 5.4;
    s.cyl(X, Y, 0, 3.4, 7.5, 1.7, 16, rust);
    s.cyl(X, Y, 7.5, 1.7, 8.8, 0.5, 16, m.dkmetal);
    s.mass(X - 2, Y - 2, 0, X + 2, Y + 2, 7);
    t.belt([c.mx(W * 0.5), 9, 3], [X, Y, 7.4], 1.1);
    if (r.chance(0.6)) t.pile(c.mx(W * 0.66), D - 4, 2.6, 1.9, 0xc0a070);
    truck(c, m, W * 0.5, D * 0.56, 0, 5);
    t.wall();
    return 13;
  },
  gasworks(c, t) {
    // gasholders in iron frames
    const { s, r, W, D } = c,
      { m, rust } = t;
    t.yard();
    const n = r.int(1, 2),
      R = n === 1 ? r.range(9, 10.5) : r.range(7, 8.4);
    let x = 1.4;
    const iron = m.M('plain', r.pick([0x5c6c64, 0x7c5044, 0x4c5460, 0x8c8478]));
    for (let i = 0; i < n; i++) {
      const q = R * (i ? r.range(0.8, 1) : 1),
        X = c.mx(x + q),
        Y = i % 2 ? D - 1.6 - q : 1.6 + q,
        H = r.range(12, 18),
        f = r.range(0.4, 0.92);
      s.cyl(X, Y, 0, q, 1.2, q, 28, m.wall, 0, m.concrete);
      s.cyl(X, Y, 1.2, q - 0.7, H * f * 0.55, q - 0.7, 28, rust);
      s.cyl(X, Y, H * f * 0.55, q - 1, H * f, q - 1, 28, rust);
      s.cyl(X, Y, H * f, q - 1, H * f + 1.2, 0.4, 28, rust);
      s.mass(X - q * 0.72, Y - q * 0.72, 0, X + q * 0.72, Y + q * 0.72, H * f);
      const k = 12,
        P0 = j => [X + Math.cos((j / k) * 6.2832) * (q - 0.25), Y + Math.sin((j / k) * 6.2832) * (q - 0.25)];
      for (let j = 0; j < k; j++) {
        const a = P0(j),
          b = P0(j + 1);
        s.box(a[0] - 0.2, a[1] - 0.2, 0, a[0] + 0.2, a[1] + 0.2, H, iron);
        for (const z of [H * 0.5, H]) beam(s, [...a, z], [...b, z], 0.22, 0.35, iron);
        beam(s, [...a, H * 0.5], [...b, H], 0.1, 0.1, iron);
        beam(s, [...b, H * 0.5], [...a, H], 0.1, 0.1, iron);
      }
      x += 2 * q + 1;
    }
    const w = W - x - 1.4,
      [a, b] = c.R2(W - 1.4 - Math.max(9, Math.min(w, 17)), W - 1.4);
    if (w > 8) {
      const B = t.hall(a, 2, b, 11, 8, 1, { bay: 3.4, w: 1.8, h: 4, arch: 1, ring: m.trim });
      monitor(c, { ...t, sheet: m.shingle }, B, 3, 0.3, 1.6);
      t.stack((a + b) / 2, D - 5, r.range(22, 30), 1.5);
      for (let i = 0; i < 2; i++) t.drum(a + 2.4 + i * 3.4, 14.4, 1.4, r.range(5, 8), rust, 'dome');
      t.pile(b - 2.6, D - 4, 2.4, 1.8, 0x2c2a2a);
    } else t.stack(c.mx(W - 3), D - 3.4, 24, 1.3);
    t.wall();
    return 30;
  },
};
export function factory(s, r, W, D, st) {
  const c = begin(s, r, W, D, st, FACTORY),
    h = KIND[c.name](c, tools(c));
  c.weeds(18);
  return h;
}
