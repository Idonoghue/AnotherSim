// Shops about 1870 to 1985: main-street rows, single showpieces (bank, cinema), and the car-era kinds that sit back
// behind parking.
import { srgb } from './shade.mjs';
import * as P from './parts.mjs';
import { face, wall, columns, mold, crest, steps, curve, balcony } from './walkup.mjs';
import {
  begin,
  rect,
  round,
  ring,
  solid,
  deck,
  corn,
  skin,
  curtain,
  barrel,
  pylon,
  letters,
  truck,
  bin,
  top,
  prism,
} from './blocks.mjs';
import { cos, sin } from '../prototype/core/sums.mjs';
const { gable, hip, chimney, curb, shopfront, awning } = P;
const BRICK = [0x8c4636, 0x9c5a3e, 0x7a4438, 0xa07050, 0xb08a5c, 0x6a4238],
  PALE = [0xc4b8a4, 0xd0c4b0, 0xb4a894],
  IRON = [0x5a7a70, 0xc8bca0, 0x5c2c28, 0x463830, 0x4c5a48],
  NEON = [0xb83c30, 0x2c6c8c, 0xc88438, 0x3c7c50, 0x7c3c5c, 0x24443a];
export const SHOPS = {
  falsefront: {
    w: 1.2,
    built: [1870, 1904],
    wall: 'clap',
    hex: [0xd8c8a0, 0xa8b8b0, 0xc8a890, 0xe0d8c4, 0x9c7c5c, 0x7c8468, 0xb06a58],
    trim: [0xe4e0d4, 0xc8b088, 0x5c4a38],
  },
  mainstreet: {
    w: 5,
    built: [1878, 1914],
    wall: 'brick',
    hex: BRICK,
    trim: [0xc8baa0, 0xb4a894, 0xd8d0bc],
    vine: 0.12,
  },
  taxpayer: {
    w: 2.5,
    built: [1908, 1934],
    wall: 'brick',
    hex: [0xa86a50, 0xc4a878, 0x94604a, 0xb88458, 0xc8b494],
    trim: [0xd8ccb0, 0xc0b49c],
  },
  bank: { w: 1, built: [1902, 1930], wall: 'stone', hex: [0xc8c0b0, 0xbcb4a8, 0xd0c4b0], trim: [0xd0c8b8], min: 13 },
  cinema: {
    w: 1,
    built: [1914, 1948],
    wall: 'brick',
    hex: [0xa86a50, 0xc4a878, 0x8c4636, 0xb08c78],
    trim: [0xd8ccb0, 0xe0d8c4],
    min: 13,
  },
  arcade: {
    w: 1.2,
    built: [1920, 1938],
    wall: 'plain',
    hex: [0xd8c4a0, 0xe0d8c4, 0xd4a888],
    trim: [0xa07858, 0xd8c8b0],
    slate: [0xa05c40, 0x984e38],
    trees: ['palm'],
    vine: 0.4,
  },
  motor: {
    w: 1,
    built: [1912, 1938],
    wall: 'brick',
    hex: [0x94604a, 0xc4a878, 0xa86a50, 0x7a4438],
    trim: [0xd8ccb0, 0xc8baa0],
    min: 13,
  },
  streamline: {
    w: 1.4,
    built: [1932, 1952],
    wall: 'plain',
    hex: [0xe0dcd0, 0xc8d4c8, 0xd8c8a8, 0xb8ccd0],
    trim: [0x3c6870, 0x8c3c34, 0x3c3a3a, 0x4c7c5c],
  },
  diner: {
    w: 0.7,
    built: [1936, 1960],
    wall: 'plain',
    hex: [0xc4c8c8],
    trim: [0xb83c30, 0x2c6c8c, 0x3c7c50],
    min: 14.5,
  },
  filling: {
    w: 0.8,
    built: [1922, 1968],
    wall: 'plain',
    hex: [0xe4e0d8, 0xd8d0bc],
    trim: [0xb83c30, 0x2c6c8c, 0x3c7c50, 0xc88438],
    min: 14.5,
  },
  strip: {
    w: 1.1,
    built: [1954, 1984],
    wall: 'brick',
    hex: [0xc8b494, 0xa86a50, 0xb08c78, 0x9c9488],
    trim: [0xd0ccc0, 0x7c6450, 0x4c4038],
    slate: [0x6a5040, 0x5c5450],
    min: 15.5,
    deep: 21,
  },
  market: {
    w: 0.9,
    built: [1946, 1980],
    wall: 'brick',
    hex: [0xc8b494, 0xa86a50, 0xd4ccbc, 0x9c9488],
    trim: [0xe0dcd0, 0xc8c6bc],
    min: 15.5,
    deep: 21,
  },
  burger: {
    w: 0.6,
    built: [1952, 1978],
    wall: 'plain',
    hex: [0xe4e0d8, 0xd8c8a8],
    trim: [0xb83c30, 0xc88438, 0x2c6c8c],
    slate: [0xa04838, 0x6a5040, 0x3c6870],
    min: 14.5,
  },
};
// One building with party walls. o: {m, fl, g, fh, yb, top, bay, awn, lk, arch}
function store(c, x0, x1, o) {
  const { s, r, st, O, hist } = c,
    { m, fl, g, fh, yb } = o,
    z1 = g + fl * fh + 0.5,
    pts = rect(x0, 0.1, x1, yb),
    F = ring(s, pts),
    f = F[0],
    openL = x0 < 0.1 && st.first,
    openR = x1 > c.W - 0.1 && !st.mid;
  f.e0 = f.e1 = 0;
  solid(s, m, pts, 0, z1);
  const frame = r.pick([m.stone, m.trim, o.cor ?? m.trim, m.dkmetal]);
  shopfront(s, f, { ...m, stone: frame }, r, st, 0, g, { bay: r.pick([3.6, 4.6, 6]), awn: r.pick([0.2, 0.7, 1]) });
  const winH = Math.min(fh - 1.1, r.pick([1.8, 2.1])),
    sill = fh - winH - 0.55,
    lay = { kind: r.pick(['even', 'even', 'pairs', 'wide']), bay: r.pick([2, 2.4]), w: 1.1, edge: 0.5 },
    cols = columns(f.W, lay),
    rows = Array.from({ length: fl }, (_, i) => ({ z: g + i * fh + sill, h: winH, sill, arch: o.arch })),
    W = {
      lintel: o.lk ?? 0,
      lin: m.trim,
      ring: m.trim,
      frame: r.pick([m.trim, frame === m.stone ? m.trim : frame]),
      fh,
      sill: 1,
      ac: 0,
      box: 0,
      light: 1.15,
    };
  wall(f, m, r, st, g, z1, cols, rows, W);
  const slip = O > 0.3 && c.now > 1950 && fl > 0 && hist() < 0.16 * O,
    sh = hist();
  if (slip) {
    const p = m.M(sh < 0.5 ? 'corr' : 'plain', [0xa8b4b4, 0x5c8088, 0xc8b88c, 0xb0a8a0][Math.floor(sh * 4)], {
      old: 0,
    });
    f.box(0.1, g + 0.1, f.W - 0.1, z1 + 0.5, 0.02, 0.26, p);
    f.box(
      f.W * 0.18,
      g + fh * fl * 0.45,
      f.W * 0.82,
      g + fh * fl * 0.45 + 1.2,
      0.26,
      0.36,
      m.M('sign', NEON[Math.floor(sh * 6)], { old: 0 }),
      sh,
    );
  } // a 1950s metal front over the old one
  for (const q of [F[1], F[3]]) {
    const open = q.side === 1 ? openR : openL,
      cs = columns(q.W, { kind: 'even', bay: open ? 3 : 5, w: 1.1 }),
      show = open || (r.chance(0.35) && fl > 0);
    if (open) {
      q.box(0, 0, q.W, g, -0.32, 0, m.wall);
      q.box(0.2, 0.4, 4.6, g - 0.9, 0, 0.05, m.glass, 0.3);
      q.box(0, g - 0.9, 4.9, g, 0, 0.1, frame);
    } else q.box(0, 0, q.W, g, -0.32, 0, m.side);
    wall(
      q,
      m,
      r,
      st,
      g,
      z1,
      show ? cs : [],
      rows.map(y => ({ ...y, arch: 0 })),
      { ...W, wall: open ? m.wall : m.side, lintel: 0, plainSide: !open },
    );
    const ad = r.chance(0.3),
      ah = r.pick([0x8c5c4c, 0x5c7078, 0xa89868, 0x6c7860]);
    if (!show && ad && z1 > 7)
      q.box(q.W * 0.2, z1 - 4.4, q.W * 0.75, z1 - 1.3, 0, 0.03, m.M('sign', ah, { age: 0.8 }), 0.3);
    c.climb(q, z1, [], 0);
  }
  wall(
    F[2],
    m,
    r,
    st,
    0,
    z1,
    columns(F[2].W, { kind: 'even', bay: 2.8, w: 1.1 }),
    [{ z: 1.3, h: 1.6, sill: 1.3 }, ...rows.map(y => ({ ...y, arch: 0 }))],
    { ...W, wall: m.side, lintel: 0, plainSide: 1 },
  );
  F[2].box(F[2].W * 0.4, 0.1, F[2].W * 0.4 + 1.2, 2.4, 0, 0.1, m.door);
  deck(s, F, pts, z1, o.hp ?? 0.6, m.side, m.stone, m.roof);
  f.box(0, z1 - 0.3, f.W, z1 + (o.hp ?? 0.6), -0.35, 0.01, m.wall);
  top(
    c,
    m,
    x0 + 0.4,
    0.6,
    x1 - 0.4,
    yb - 0.4,
    z1,
    r.pick(fl ? ['plain', 'plain', 'laundry', 'deck', 'tank'] : ['plain']),
    { hut: fl ? 1 : 0, density: r.pick([0.4, 0.8, 1.3]), old: 0.6 },
  );
  if (fl)
    for (let i = 0; i < 2; i++) chimney(s, i ? x1 - 0.7 : x0 + 0.7, yb * r.range(0.35, 0.8), z1, z1 + 1.7, m, 0.8);
  return { f, z1, m, F };
}
function yardBehind(c, m, yb) {
  // service yard, bins, shed, a tree
  const { s, r, W, D } = c;
  if (D - yb < 2.2) return;
  c.pave(0, yb, W, D, r.pick(['conc', 'conc', 'dirt']));
  const k = r(),
    x = r.range(2, W - 2);
  bin(s, m, x, yb + 1);
  if (D - yb > 5) {
    if (k < 0.45) {
      s.box(W - 5, D - 4.4, 0, W - 0.6, D - 0.6, 2.6, m.side, 0, m.roof);
      curb(s, W - 5, D - 4.4, W - 0.6, D - 0.6, 2.6, 0.25, m.trim);
    } else if (k < 0.8) c.car(W * 0.7, D - 2.4);
    if (r.chance(0.5)) c.tree(r.range(1.6, W * 0.5), D - 1.8, 0.7, 11);
  }
  if (r.chance(0.6)) P.fence(s, 0.15, D - 0.2, W - 0.15, D - 0.2, m.wood, 1.6);
}
const lot = c => {
  const { s, W, D } = c,
    w = s.material({ type: 'plain', c: srgb(0xb8b4a8), age: 0.6 });
  c.pave(0, 0, W, D, 'road');
  return (x0, x1, y, len = 4.8) => {
    for (let x = x0; x <= x1 + 0.01; x += 2.7) {
      s.quad([x, y, 0.035], [x + 0.13, y, 0.035], [x + 0.13, y + len, 0.035], [x, y + len, 0.035], w);
      if (x + 2.7 <= x1 + 0.01) c.car(x + 1.4, y + len / 2, 1, 0.5);
    }
  };
};

const KIND = {
  falsefront(c) {
    const { s, r, W, D, st } = c;
    let x = 0;
    const n = W > 17 ? r.int(2, 3) : 2;
    P.ground(s, 0, 0, W, 2.1, 'wood', 0x7a6850, 0.16);
    let last;
    for (let i = 0; i < n; i++) {
      const w = i === n - 1 ? W - x : (W / n) * r.range(0.85, 1.15),
        m = c.mats(),
        gap = r.chance(0.3) ? 0.9 : 0,
        a = x,
        b = x + w - gap,
        two = r.chance(0.45),
        g = 3.4,
        h = g + (two ? 2.9 : 0.3),
        y0 = 2.2,
        yb = r.range(11, Math.min(17, D - 4)),
        pts = rect(a, y0, b, yb),
        F = ring(s, pts);
      solid(s, m, pts, 0, h);
      shopfront(s, F[0], { ...m, stone: m.trim }, r, st, 0, g, { bay: r.pick([3.2, 5]), awn: 0 });
      const rows = [{ z: g + 0.8, h: 1.6, sill: 0.8 }],
        O = { lintel: 'hood', lin: m.trim, frame: m.trim, fh: 2.9, box: 0, ac: 0 };
      wall(F[0], m, r, st, g, h, two ? columns(F[0].W, { kind: 'even', bay: 2.2, w: 1 }) : [], rows, O);
      for (const q of F.slice(1))
        wall(
          q,
          m,
          r,
          st,
          0,
          h,
          columns(q.W, { kind: 'even', bay: 4, w: 0.9 }),
          [{ z: 1.1, h: 1.5, sill: 1.1 }, ...(two ? rows : [])],
          { ...O, lintel: 0, plainSide: 1 },
        );
      const fw = F[0].W,
        up = r.range(1.6, 2.6),
        k = r.pick(['flat', 'step', 'curve', 'gable']);
      gable(s, a, y0 + 0.1, b, yb, h, (b - a) * 0.3, 'y', m.shingle, m.wall, 0.02, 0.14);
      const H = Math.max(up, (b - a) * 0.3 + 0.5);
      F[0].box(0, h - 0.05, fw, h + H * 0.72, -0.12, 0.06, m.wall);
      if (k === 'step') crest(F[0], steps(fw / 2, fw * 0.8, H * 0.5, 2), h + H * 0.72, -0.12, 0.06, m.wall, m.trim);
      else if (k === 'curve') crest(F[0], curve(fw / 2, fw * 0.7, H * 0.5), h + H * 0.72, -0.12, 0.06, m.wall, m.trim);
      else if (k === 'gable')
        crest(
          F[0],
          [
            [fw * 0.1, 0],
            [fw / 2, H * 0.5],
            [fw * 0.9, 0],
          ],
          h + H * 0.72,
          -0.12,
          0.06,
          m.wall,
          m.trim,
        );
      corn([F[0]], h + H * 0.72 - 0.1, 0.4, m.trim, 0.7);
      const sg = m.M('sign', r.pick([0xd8d0bc, 0x5c2c28, 0x24443a, 0x34445c]), { age: st.age });
      F[0].box(fw * 0.12, h + 0.25, fw * 0.88, h + 1.05, 0.06, 0.12, sg, r());
      const roofM = r.chance(0.5) ? m.shingle : m.wood,
        z = g - 0.35;
      s.quad([a, 0.25, z - 0.5], [b, 0.25, z - 0.5], [b, y0, z], [a, y0, z], roofM);
      s.box(a, 0.2, z - 0.68, b, 0.35, z - 0.48, m.trim);
      for (let u = a + 0.2; u <= b; u += (b - a - 0.4) / 3) s.box(u - 0.08, 0.3, 0.1, u + 0.08, 0.46, z - 0.5, m.trim);
      if (r.chance(0.4) && two) balcony(face(s, [a, y0], [b, y0]), m, 0.1, fw - 0.1, z + 0.1, 1.7, 'rail', m.trim);
      chimney(s, a + 1, yb * 0.7, h, h + (b - a) * 0.3 + 1.2, m, 0.7);
      x += w;
      last = m;
      if (yb < D - 5 && r.chance(0.6)) s.box(a + 1, D - 3, 0, a + 3.2, D - 1, 2.1, m.wood, 0, m.shingle);
    }
    c.lawn(0, 17, W, D, 0x5c6638);
    c.tree(W * r.range(0.2, 0.8), D - 2, 0.8, 13);
    return 11;
  },
  mainstreet(c) {
    const { s, r, W, D } = c,
      bw = r.pick([5.4, 6.8, 8.6, 10]),
      n = Math.max(1, Math.round(W / bw));
    let x = 0,
      m,
      back = 0;
    const ends = Array.from({ length: n }, () => r.range(0.85, 1.15)),
      sum = ends.reduce((a, b) => a + b, 0),
      same = r.chance(0.3),
      hex0 = r.pick(c.Y.hex),
      fl0 = r.int(1, 2),
      g0 = r.range(3.9, 4.5);
    for (let i = 0; i < n; i++) {
      const w = (W * ends[i]) / sum,
        hx = r.pick([...c.Y.hex, ...PALE, 0xd8c8a0, 0x98a888]),
        stone = r.chance(0.15);
      m = c.mats(same ? hex0 : hx, stone ? 'stone' : 'brick');
      const cor = m.M('plain', r.pick(IRON)),
        fl = same ? fl0 : r.pick([0, 1, 1, 1, 2, 2]),
        yb = r.range(D * 0.55, D - 4);
      back = Math.max(back, yb);
      const u = store(c, x, x + w, {
          m,
          cor,
          fl,
          g: same ? g0 : r.range(3.9, 4.5),
          fh: r.pick([3.2, 3.5]),
          yb,
          lk: r.pick(['hood', 'flat', 'key', 0]),
          arch: r.chance(0.45),
          hp: r.pick([0.5, 0.8]),
        }),
        z = u.z1,
        f = u.f,
        k = r.pick(['cornice', 'cornice', 'cornice', 'pediment', 'tablet', 'step', 'plain']),
        sz = r.pick([0.6, 0.85, 1.1]);
      if (k === 'step') {
        crest(f, steps(f.W / 2, f.W * 0.9, 1.3, 2), z + 0.6, -0.35, 0.02, m.wall, m.trim);
        f.box(f.W * 0.3, z - 0.4, f.W * 0.7, z + 0.3, 0, 0.08, m.trim);
      } else if (k !== 'plain') {
        corn([f], z - 0.4, sz, cor, r.pick([0, 0.8, 1.3]));
        for (const e of [0, f.W - 0.35]) f.box(e, z - 0.9, e + 0.35, z + sz * 0.7, 0, sz * 0.9, cor);
        if (k === 'pediment') {
          crest(
            f,
            [
              [f.W * 0.25, 0],
              [f.W / 2, f.W * 0.14],
              [f.W * 0.75, 0],
            ],
            z + sz * 0.6,
            -0.3,
            sz * 0.7,
            cor,
            cor,
          );
        }
        if (k === 'tablet') {
          f.box(f.W * 0.3, z + sz * 0.5, f.W * 0.7, z + 1.9, -0.3, 0.1, m.wall);
          f.box(f.W * 0.27, z + 1.9, f.W * 0.73, z + 2.1, -0.36, 0.25, cor);
          f.box(f.W * 0.36, z + 1, f.W * 0.64, z + 1.6, 0.1, 0.16, m.trim);
        }
      } else f.box(0, z + 0.1, f.W, z + 0.35, 0, 0.12, m.trim);
      x += w;
    }
    yardBehind(c, m, back);
    return 16;
  },
  taxpayer(c) {
    // one storey, one owner, many shops
    const { s, r, W, D } = c,
      m = c.mats(),
      n = Math.max(2, Math.round(W / r.pick([4.4, 6]))),
      g = r.range(4.2, 4.8),
      z = g + r.range(0.7, 1.3),
      yb = r.range(D * 0.6, D - 4),
      pts = rect(0, 0.1, W, yb),
      F = ring(s, pts),
      f = F[0];
    solid(s, m, pts, 0, z);
    shopfront(s, f, { ...m, stone: r.chance(0.5) ? m.trim : m.wall }, r, c.st, 0, g, {
      n,
      bay: W / n,
      awn: r.pick([0.2, 0.9]),
    });
    f.box(0, g, W, z, -0.35, 0, m.wall);
    for (const q of F.slice(1))
      skin(q, m, r, c.st, 0, z, 1, { bay: 5, w: 1.2, h: 1.5, sill: 1.6, wall: m.side, blank: q.side !== 2 });
    deck(s, F, pts, z, 0.5, m.wall, m.trim, m.roof);
    const k = r.pick(['steps', 'many', 'tile', 'curve', 'piers']),
      acc = m.M('plain', r.pick([0x3c6870, 0x8c3c34, 0x4c5a48, 0xc88438]));
    if (k === 'steps') crest(f, steps(W / 2, W * 0.5, 1.6, 3), z + 0.5, -0.35, 0.03, m.wall, m.trim);
    if (k === 'curve') crest(f, curve(W / 2, W * 0.5, 1.9), z + 0.4, -0.35, 0.03, m.wall, m.trim);
    if (k === 'many' || k === 'piers')
      for (let i = 0; i <= n; i++) {
        const u = Math.max(0.35, Math.min(W - 0.35, (W * i) / n));
        f.box(u - 0.35, g, u + 0.35, z + 1.4, -0.4, 0.14, m.wall);
        f.box(u - 0.42, z + 1.4, u + 0.42, z + 1.6, -0.46, 0.2, m.trim);
      }
    if (k === 'many')
      for (let i = 0; i < n; i++)
        crest(
          f,
          [
            [(W * (i + 0.25)) / n, 0],
            [(W * (i + 0.5)) / n, 0.9],
            [(W * (i + 0.75)) / n, 0],
          ],
          z + 0.5,
          -0.35,
          0.03,
          m.wall,
          m.trim,
        );
    if (k === 'tile') {
      const t = m.M('shingle', 0xa05c40);
      f.quad([0, z - 0.4, 1], [W, z - 0.4, 1], [W, z + 0.8, 0.02], [0, z + 0.8, 0.02], t);
      f.quad([0, z - 0.55, 1], [W, z - 0.55, 1], [W, z - 0.4, 1], [0, z - 0.4, 1], m.wood);
    }
    for (let i = 0; i < n; i++) f.box((W * (i + 0.3)) / n, g + 0.25, (W * (i + 0.7)) / n, g + 0.55, 0, 0.05, acc);
    mold([f], g + 0.02, 0.16, 0.1, m.trim);
    top(c, m, 0.4, 0.6, W - 0.4, yb - 0.4, z, 'plain', { hut: 0, density: 1.2, ac: 0.8, old: 0.8 });
    yardBehind(c, m, yb);
    return z + 3;
  },
  bank(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      x0 = r.range(0.3, 1.6),
      X = W - x0,
      k = r.pick(['temple', 'antis', 'arch']),
      y0 = 2.6,
      h = r.range(7.6, 9.4),
      yb = Math.min(D - 3, 18),
      pts = rect(x0, y0, X, yb),
      F = ring(s, pts),
      f = F[0],
      w = X - x0;
    solid(s, m, pts, 0, h);
    P.ground(s, 0, 0, W, D, 'walk', 0xa89c90);
    const big = {
      bay: 4,
      w: 2.1,
      h: h - 3.6,
      sill: 1.6,
      div: 3,
      rail: 0.66,
      frame: m.dkmetal,
      arch: k !== 'temple',
      ring: m.trim,
      sills: m.trim,
      spD: 0,
    };
    skin(f, m, r, st, 0, h, 1, {
      ...big,
      n: k === 'arch' ? 1 : 3,
      w: k === 'arch' ? w * 0.42 : 1.9,
      div: k === 'arch' ? 5 : 2,
    });
    for (const q of F.slice(1)) skin(q, m, r, st, 0, h, 1, { ...big, blank: q.side === 2 });
    for (const q of F) q.box(-0.1, 0, q.W + 0.1, 1, 0, 0.14, m.stone);
    for (const q of [F[1], F[3]]) for (let u = 0.3; u < q.W; u += 4) q.box(u - 0.3, 1, u + 0.3, h, 0, 0.16, m.trim);
    for (let i = 0; i < 4; i++)
      s.box(x0 + w * 0.15 - i * 0.12, y0 - 0.5 - i * 0.4, 0, X - w * 0.15 + i * 0.12, y0, 0.9 - i * 0.22, m.concrete);
    f.box(w / 2 - 0.9, 0.9, w / 2 + 0.9, 4, 0, 0.2, m.trim);
    f.box(w / 2 - 0.6, 0.9, w / 2 + 0.6, 3.5, 0.2, 0.26, m.door);
    if (k !== 'arch') {
      const n = k === 'temple' ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const u = x0 + w * (k === 'temple' ? 0.12 + (0.76 * i) / 3 : i ? 0.7 : 0.3);
        s.cyl(u, y0 - 0.9, 0.9, 0.46, h - 0.5, 0.38, 12, m.trim);
        s.box(u - 0.6, y0 - 1.5, h - 0.5, u + 0.6, y0 - 0.3, h - 0.05, m.trim);
        s.box(u - 0.6, y0 - 1.5, 0, u + 0.6, y0 - 0.3, 0.9, m.stone);
      }
      s.box(x0, y0 - 1.5, h - 0.05, X, y0 + 0.1, h + 1, m.trim);
    } else for (const e of [0.5, w - 0.5]) f.box(e - 0.5, 0, e + 0.5, h, 0, 0.4, m.trim);
    corn(F, h + 0.7, 0.7, m.trim, 0.6);
    deck(s, F, pts, h + 1.2, 0.5, m.wall, m.trim, m.roof);
    if (k === 'temple') {
      gable(s, x0, y0 - 1.5, X, yb - 0.2, h + 1.4, w * 0.17, 'y', m.M('plain', 0x7c8c84), m.trim, 0.3, 0.25);
    } else {
      f.box(w * 0.2, h + 1.6, w * 0.8, h + 2.7, -0.6, 0.1, m.wall);
      f.box(w * 0.18, h + 2.7, w * 0.82, h + 2.95, -0.66, 0.2, m.trim);
      f.box(w * 0.4, h + 1.8, w * 0.6, h + 2.55, 0.1, 0.16, m.M('sign', 0xb8b0a0), 0.3);
      top(c, m, x0 + 1, y0 + 1.5, X - 1, yb - 1, h + 1.2, 'plain', { hut: 0, density: 0.8 });
      s.box(x0 + w * 0.3, y0 + 5, h + 1.2, X - w * 0.3, yb - 3, h + 2, m.trim, 0, m.glass);
    }
    s.lamp(W / 2, 1, 3, 2.4, [1, 0.75, 0.45], 8);
    c.lawn(0.1, yb + 0.4, W, D);
    c.tree(W * 0.25, D - 1.6, 0.7, 11);
    return h + 4;
  },
  cinema(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      acc = m.M('plain', r.pick([0xb83c30, 0x2c6c8c, 0xc88438, 0x3c7c50])),
      dk = m.M('plain', r.pick([0x5c2c28, 0x34445c, 0x3c3a3a])),
      z = r.range(9, 12.5),
      g = 4.4,
      h2 = z - r.range(-1, 1.6),
      yb = D - 1.2,
      deco = r.chance(0.55),
      pts = rect(0.2, 0.1, W - 0.2, 6.5),
      F = ring(s, pts),
      f = F[0],
      w = f.W;
    solid(s, m, pts, 0, z);
    const b = rect(0.2, 6.5, W - 0.2, yb),
      B = ring(s, b);
    solid(s, m, b, 0, h2);
    shopfront(s, f, { ...m, stone: deco ? acc : m.trim }, r, st, 0, g, { bay: 4.6, awn: 0 });
    f.box(0, g, w, z, -0.34, 0, m.wall);
    for (const q of [F[1], F[3], F[2]]) q.box(0, 0, q.W, z, -0.34, 0, m.wall);
    for (const q of B)
      if (q.side) {
        q.box(0, 0, q.W, h2, -0.34, 0, m.side);
        for (let u = 2; u < q.W - 1; u += 4) q.box(u - 0.3, 0, u + 0.3, h2, 0, 0.16, m.side);
      }
    deck(s, F, pts, z, 0.6, m.wall, m.trim, m.roof);
    if (r.chance(0.5)) {
      barrel(s, 0.5, 6.6, W - 0.5, yb, h2, W * 0.13, 'y', m.roof, m.side, 0.1);
    } else {
      deck(s, B, b, h2, 0.5, m.side, m.stone, m.roof);
      top(c, m, 0.8, 7, W - 0.8, yb - 0.5, h2, 'plain', { hut: 0, density: 1.2, ac: 1.2 });
    }
    if (deco) {
      for (const [k, up] of [
        [0.5, 2.6],
        [0.38, 1.6],
        [0.62, 1.6],
        [0.26, 0.7],
        [0.74, 0.7],
      ]) {
        f.box(w * k - 0.55, g + 1, w * k + 0.55, z + up, -0.2, 0.3 - Math.abs(k - 0.5) * 0.6, k === 0.5 ? acc : m.trim);
      }
      for (let y = g + 2; y < z; y += 0.9)
        for (const [a, e] of [
          [0.3, w * 0.2],
          [w * 0.8, w - 0.3],
        ])
          f.box(a, y, e, y + 0.2, 0, 0.08, acc);
    } else {
      f.box(w * 0.2, g + 1, w * 0.8, z - 1.2, 0, 0.1, m.trim);
      f.box(w * 0.24, g + 1.3, w * 0.76, z - 1.6, 0.02, 0.13, m.side);
      skin(face(s, [0.2 + w * 0.28, -0.05], [0.2 + w * 0.72, -0.05]), m, r, st, g + 1.6, z - 1.8, 1, {
        n: 3,
        bay: 2,
        w: 1.4,
        h: 2.6,
        sill: 0.2,
        arch: 1,
        ring: m.trim,
        t: 0.1,
        wall: m.trim,
      });
      corn([f], z - 0.5, 0.8, m.trim, 0.8);
      crest(f, curve(w / 2, w * 0.6, 1.8), z + 0.5, -0.3, 0.1, m.wall, m.trim);
    }
    f.box(w * 0.14, g - 0.5, w * 0.86, g + 0.75, 0, 1.75, m.M('sign', 0xe8e0cc, { age: 0.2, old: 0 }), 0.4);
    f.box(w * 0.12, g + 0.75, w * 0.88, g + 0.95, 0, 1.8, acc);
    f.box(w * 0.12, g - 0.68, w * 0.88, g - 0.5, 0, 1.8, m.lit);
    const vx = r.pick([0.5, 0.12, 0.88]) * w,
      vh = z + r.range(-0.5, 2.6);
    f.box(vx - 0.28, g + 1.6, vx + 0.28, vh, 0.3, 1.65, dk, 0.2);
    for (let y = g + 2.1, i = 0; y < vh - 0.7; y += 0.95, i++)
      for (const e of [vx - 0.3, vx + 0.28]) f.box(e, y, e + 0.02, y + 0.65, 0.5, 1.45, m.lit);
    f.box(vx - 0.33, vh, vx + 0.33, vh + 0.2, 0.25, 1.7, acc);
    for (let i = 0; i < 3; i++) s.lamp(W * (0.25 + 0.25 * i), 1.2, g - 0.9, 1.6, [1, 0.8, 0.5], 9);
    c.pave(0, yb, W, D, 'conc');
    return z + 3;
  },
  arcade(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      tile = m.shingle,
      two = r.chance(0.65),
      g = 4,
      z = g + (two ? 3.3 : 0.4),
      dp = 2.4,
      yb = r.range(D * 0.6, D - 4.5),
      tow = r.chance(0.6),
      pts = rect(0.2, 0.1, W - 0.2, yb),
      F = ring(s, pts),
      f = F[0],
      w = f.W;
    solid(s, m, rect(0.2, dp, W - 0.2, yb), 0, g);
    if (two) solid(s, m, pts, g - 0.1, z);
    shopfront(s, face(s, [0.2, dp], [W - 0.2, dp]), { ...m, stone: m.trim }, r, st, 0, g, { bay: 4.4, awn: 0 });
    const n = Math.max(3, Math.round(w / 3.3)),
      b = w / n;
    for (let i = 0; i <= n; i++) f.box(Math.max(0, b * i - 0.3), 0, Math.min(w, b * i + 0.3), g, -0.5, 0, m.wall);
    for (let i = 0; i < n; i++) {
      const a = b * i + 0.3,
        e = b * (i + 1) - 0.3,
        R = (e - a) / 2,
        c0 = (a + e) / 2,
        H = Math.min(R, 1.2),
        p = t => [c0 - cos((t / 8) * Math.PI) * R, g - 0.5 - H + sin((t / 8) * Math.PI) * H, 0];
      f.box(a, g - 0.5, e, g, -0.5, 0, m.wall);
      for (let t = 0; t < 8; t++) f.tri([t < 4 ? a : e, g - 0.49, 0], p(t), p(t + 1), m.wall);
    }
    P.ground(s, 0.2, 0.1, W - 0.2, dp, 'walk', 0xa8806c, 0.05);
    s.box(0.4, 0.3, g - 0.1, W - 0.4, yb - 0.3, g, m.roof);
    for (const q of [F[1], F[2], F[3]]) q.box(0, 0, q.side === 1 ? q.W : q.W, g, -0.34, 0, m.wall);
    const wo = { lintel: 0, lin: m.trim, fh: 3.3, frame: m.M('wood', 0x7a5c40), ring: 0 };
    for (const q of F) {
      const cs = two ? columns(q.W, { kind: q.side ? 'even' : 'pairs', bay: 2.7, w: 1.1 }) : [];
      wall(q, m, r, st, g, z, cs, [{ z: g + 0.8, h: 1.7, sill: 0.8, arch: !q.side }], wo);
      if (q.side) c.climb(q, z, []);
    }
    if (two && r.chance(0.6)) balcony(f, m, w * 0.3, w * 0.7, g + 0.1, 1, 'rail', m.wood);
    const k = r.pick(['skirt', 'hip', 'curve']);
    if (k === 'hip') hip(s, 0.2, 0.1, W - 0.2, yb, z + 0.1, 2.6, 99, tile, 0.4, m.wood);
    else {
      deck(s, F, pts, z, 0.7, m.wall, tile, m.roof);
      top(c, m, 0.8, 1, W - 0.8, yb - 0.5, z, 'plain', { hut: 0, density: 0.8 });
      if (k === 'skirt') {
        f.quad([-0.2, z - 0.4, 0.9], [w + 0.2, z - 0.4, 0.9], [w, z + 0.9, 0], [0, z + 0.9, 0], tile);
        f.quad([-0.2, z - 0.55, 0.9], [w + 0.2, z - 0.55, 0.9], [w + 0.2, z - 0.4, 0.9], [-0.2, z - 0.4, 0.9], m.wood);
      } else crest(f, curve(w / 2, w * 0.4, 2), z + 0.5, -0.35, 0.02, m.wall, m.trim);
    }
    if (tow) {
      const x = c.flip ? 2.4 : W - 2.4,
        T = rect(x - 2.1, 0.02, x + 2.1, 4.2),
        zt = z + r.range(2.6, 4.4),
        G = ring(s, T);
      solid(s, m, T, g, zt);
      for (const q of G)
        skin(q, m, r, st, g, zt, 1, {
          bay: 3,
          w: 1.2,
          h: 2,
          sill: zt - g - 2.6,
          arch: 1,
          frame: wo.frame,
          wall: m.wall,
        });
      hip(s, x - 2.1, 0.02, x + 2.1, 4.2, zt + 0.1, 1.5, 99, tile, 0.4, m.wood);
    }
    yardBehind(c, m, yb);
    c.tree(c.flip ? W - 1.6 : 1.6, D - 1.8, 0.7, 11);
    return z + 5;
  },
  motor(c) {
    // car showroom and repair: big doors, curved roof behind a shaped front
    const { s, r, W, D, st } = c,
      m = c.mats(),
      g = r.range(4.6, 5.6),
      yb = D - r.range(1, 5),
      pts = rect(0.2, 0.1, W - 0.2, yb),
      F = ring(s, pts),
      f = F[0],
      w = f.W,
      z = g + 0.8,
      k = r.pick(['curve', 'steps', 'gable']),
      rise = w * 0.16;
    solid(s, m, pts, 0, z);
    const dw = 3.4,
      du = c.flip ? 1 : w - 1 - dw;
    const dm = m.M('plain', r.pick([0x4c5a48, 0x5c2c28, 0x7c7468, 0x34445c]));
    f.box(0, 0, 0.6, z, -0.4, 0.1, m.wall);
    f.box(w - 0.6, 0, w, z, -0.4, 0.1, m.wall);
    f.box(du, 0, du + dw, 3.7, -0.3, -0.15, dm);
    for (let y = 0.6; y < 3.6; y += 0.6) f.box(du, y, du + dw, y + 0.07, -0.15, -0.08, m.dark);
    f.box(0.6, 3.7, w - 0.6, z, -0.4, 0, m.wall);
    const a = c.flip ? du + dw : 0.6,
      e = c.flip ? w - 0.6 : du;
    f.box(c.flip ? a : e - 0.5, 0, c.flip ? a + 0.5 : e, 3.7, -0.4, 0, m.wall);
    f.quad([a, 0.5, -0.3], [e, 0.5, -0.3], [e, 3.7, -0.3], [a, 3.7, -0.3], m.glass, r());
    f.box(a, 0, e, 0.5, -0.4, 0, m.stone);
    for (let u = a + 1.7; u < e - 0.5; u += 1.7) f.box(u - 0.06, 0.5, u + 0.06, 3.7, -0.3, -0.18, m.dkmetal);
    f.box(a, 2.8, e, 2.92, -0.3, -0.18, m.dkmetal);
    barrel(s, 0.5, 0.4, W - 0.5, yb - 0.1, z, rise, 'y', m.roof, m.wall, 0);
    const H = rise + 0.7,
      pts2 =
        k === 'curve'
          ? Array.from({ length: 11 }, (_, i) => {
              const t = i / 5 - 1;
              return [w / 2 + (t * w) / 2, H * (1 - t * t)];
            })
          : k === 'steps'
            ? steps(w / 2, w, H, 3)
            : [
                [0, 0.3],
                [w / 2, H + 0.4],
                [w, 0.3],
              ];
    crest(f, pts2, z, -0.4, 0.02, m.wall, m.trim);
    f.box(w * 0.18, z - 0.5, w * 0.82, z + 0.5, 0, 0.1, m.M('sign', r.pick(NEON), { age: st.age }), r());
    for (const u of [0.3, w - 0.3]) f.box(u - 0.35, 0, u + 0.35, z + 1.2, -0.4, 0.16, m.wall);
    for (const q of F.slice(1))
      skin(q, m, r, st, 0, z, 1, {
        bay: 4.4,
        w: 2.6,
        h: 2,
        sill: 1.8,
        div: 4,
        rail: 0.5,
        frame: m.dkmetal,
        wall: q.side === 2 ? m.side : m.wall,
      });
    if (r.chance(0.6)) {
      const x = W / 2;
      for (const e of [-0.9, 0.9]) {
        s.box(x + e - 0.25, -0.0, 0, x + e + 0.25, 0.1, 0.1, m.concrete);
      }
    }
    c.car(c.flip ? 2.6 : W - 2.6, 1.8, 1, 0.3);
    for (let i = 0; i < 3; i++) c.car(W * (0.2 + 0.3 * i), D - 1.6, 0, D - yb > 3.6 ? 0.6 : 0);
    c.pave(0, 0, W, D, 'conc', 0.02);
    return z + rise + 2;
  },
  streamline(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      two = r.chance(0.6),
      g = 4.2,
      z = g + (two ? 3.6 : 1.6),
      R = r.range(2.2, 3.6),
      yb = r.range(D * 0.6, D - 4),
      on = st.mid ? (c.flip ? [1, 0, 0, 0] : [0, 1, 0, 0]) : [0, 1, 0, 0],
      pts = round(0.1, 0.1, W - 0.1, yb, R, on, 5),
      F = ring(s, pts),
      seen = F.filter(f => f.side === 0 || f.side === 5),
      base = m.M('plain', r.pick([0x2c3438, 0x5c2c28, 0x3c6870]));
    solid(s, m, pts, 0, z);
    for (const f of F) {
      const v = seen.includes(f);
      if (v && f.W > 3) shopfront(s, f, { ...m, stone: base }, r, st, 0, g, { bay: 4.6, awn: 0 });
      else if (v) {
        f.box(0, 0, f.W, 0.5, -0.4, 0, base);
        f.quad([0, 0.5, -0.3], [f.W, 0.5, -0.3], [f.W, 3.3, -0.3], [0, 3.3, -0.3], m.glass, 0.3);
        f.box(0, 3.3, f.W, g, -0.4, 0.05, base);
      } else f.box(0, 0, f.W, g, -0.34, 0, m.side);
      if (two && v) {
        f.box(0, g, f.W, g + 1.1, -0.34, 0, m.wall);
        f.quad([0, g + 1.1, -0.2], [f.W, g + 1.1, -0.2], [f.W, g + 2.6, -0.2], [0, g + 2.6, -0.2], m.glass, r());
        for (let u = 0; u <= f.W; u += Math.max(0.9, f.W / Math.max(1, Math.round(f.W / 1.4))))
          f.box(u - 0.05, g + 1.1, u + 0.05, g + 2.6, -0.2, -0.08, m.dkmetal);
        f.box(0, g + 2.6, f.W, z, -0.34, 0, m.wall);
      } else if (two)
        skin(f, m, r, st, g, z, 1, { bay: 3, w: 1.3, h: 1.5, sill: 1.1, wall: f.side === 2 ? m.side : m.wall });
      else f.box(0, g, f.W, z, -0.34, 0, v ? m.wall : m.side);
    }
    for (const y of [0.08, 0.3, 0.52]) mold(seen, g + y, 0.1, 0.08, m.trim);
    mold(seen, z - 0.2, 0.12, 0.08, m.trim);
    mold(seen, g - 0.12, 0.16, 0.9, m.trim);
    deck(s, F, pts, z, 0.6, m.wall, m.trim, m.roof);
    const x = on[1] ? W - R - 1 : R + 1,
      up = r.range(2, 4.2),
      fin = m.M('plain', r.pick([0xb83c30, 0x2c6c8c, 0x3c7c50, 0xc88438]), { old: 0 });
    if (r.chance(0.75)) {
      s.box(x - 0.3, 0.02, g + 0.4, x + 0.3, 2.8, z + up, fin);
      for (let y = g + 1; y < z + up - 0.8; y += 1)
        for (const e of [x - 0.32, x + 0.3]) s.box(e, 0.5, y, e + 0.02, 2.2, y + 0.6, m.lit);
      s.mass(x - 0.3, 0.1, z, x + 0.3, 2.8, z + up);
    } else {
      const f = F.find(q => q.side === 0);
      f.box(f.W * 0.2, z + 0.2, f.W * 0.8, z + 1.4, -0.2, 0.1, m.M('sign', r.pick(NEON), { old: 0 }), r());
    }
    top(c, m, 0.6, 3.4, W - 0.6, yb - 0.5, z, 'plain', { hut: 0, density: 1, ac: 1 });
    yardBehind(c, m, yb);
    return z + up;
  },
  diner(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      stripes = lot(c),
      steel = m.M('plain', r.pick([0xc8cccc, 0xd8d8d0, 0xb8c4c8])),
      red = m.trim,
      L = Math.min(W - 2.4, 14),
      x0 = (W - L) / 2,
      y0 = 3.4,
      d = 4.6,
      z = 3.3;
    c.lawn(0.2, 0.2, W - 0.2, 1.6);
    const pts = round(x0, y0, x0 + L, y0 + d, 1.3, [1, 1, 1, 1], 3),
      F = ring(s, pts);
    solid(s, m, pts, 0, z);
    for (const f of F) {
      f.box(0, 0, f.W, 1.2, -0.3, 0, steel);
      for (const y of [0.35, 0.7]) f.box(0, y, f.W, y + 0.12, 0, 0.04, red);
      f.quad([0, 1.2, -0.14], [f.W, 1.2, -0.14], [f.W, 2.4, -0.14], [0, 2.4, -0.14], m.glass, r());
      const n = Math.max(1, Math.round(f.W / 1.3));
      for (let i = 0; i <= n; i++) f.box((f.W * i) / n - 0.09, 1.2, (f.W * i) / n + 0.09, 2.4, -0.2, 0, steel);
      f.box(0, 2.4, f.W, z, -0.3, 0.04, steel);
      f.box(0, 2.7, f.W, 2.95, 0.04, 0.1, red);
    }
    barrel(s, x0 + 0.3, y0 + 0.1, x0 + L - 0.3, y0 + d - 0.1, z, 0.9, 'x', steel, steel, 0.15, 8);
    s.box(x0 + L / 2 - 1, y0 - 1.3, 0, x0 + L / 2 + 1, y0 + 0.2, 2.7, steel, 0, red);
    s.box(x0 + L / 2 - 0.6, y0 - 1.34, 0.2, x0 + L / 2 + 0.6, y0 - 1.3, 2.3, m.glass, 0.3);
    const sg = m.M('sign', r.pick(NEON), { old: 0, age: 0.1 });
    s.box(x0 + L * 0.25, y0 + d / 2 - 0.15, z + 0.8, x0 + L * 0.75, y0 + d / 2 + 0.15, z + 2.1, sg, r());
    s.box(x0 + 1, y0 + d, 0, x0 + L - 1, y0 + d + 4.4, 3.4, m.M('plain', 0xb8b0a0), 0, m.roof);
    s.mass(x0 + 1, y0 + d, 0, x0 + L - 1, y0 + d + 4.4, 3.4);
    curb(s, x0 + 1, y0 + d, x0 + L - 1, y0 + d + 4.4, 3.4, 0.3, m.metal);
    top(c, m, x0 + 1.4, y0 + d + 0.2, x0 + L - 1.4, y0 + d + 4.2, 3.4, 'plain', { hut: 0, density: 1.6, ac: 1.2 });
    stripes(1, W - 1, D - 6);
    pylon(
      c,
      m,
      c.flip ? 1.5 : W - 1.5,
      1.4,
      r.range(4.5, 6.5),
      2.4,
      1.6,
      r.pick(NEON),
      r.pick(['two', 'arrow', 'disc']),
    );
    c.tree(c.flip ? W - 1.4 : 1.4, D - 1.2, 0.6, 9);
    return 9;
  },
  filling(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      old = (st.built ?? r.range(1922, 1968)) < 1943,
      stripes = lot(c),
      red = m.trim,
      x0 = W * 0.14,
      X = W * 0.86,
      y0 = D * 0.46,
      yb = Math.min(D - 3.5, y0 + 8.4),
      z = 3.7,
      cx = W / 2;
    const pump = (x, y) => {
      s.box(x - 0.3, y - 0.22, 0.15, x + 0.3, y + 0.22, 1.6, red);
      s.box(x - 0.24, y - 0.24, 0.95, x + 0.24, y + 0.24, 1.4, m.glass, 0.3);
      if (old) s.cyl(x, y, 1.6, 0.3, 2.1, 0.2, 8, m.lit);
    };
    const py = D * 0.2;
    s.box(cx - 3, py - 0.5, 0, cx + 3, py + 0.5, 0.15, m.concrete);
    for (const e of [-1.8, 0, 1.8]) pump(cx + e, py);
    const pts = rect(x0, y0, X, yb),
      F = ring(s, pts),
      w = X - x0,
      off = c.flip ? w * 0.62 : 0;
    solid(s, m, pts, 0, z);
    F[0].box(0, 0, w, z, -0.34, 0, m.wall);
    F[0].box(off + 0.3, 0.6, off + w * 0.38 - 0.3, 2.8, 0, 0.04, m.glass, 0.4);
    F[0].box(off + 0.2, 2.8, off + w * 0.38 - 0.2, 2.95, 0, 0.12, red);
    const n = Math.max(1, Math.floor((w * 0.58) / 3.3));
    for (let i = 0; i < n; i++) {
      const u = (c.flip ? 0.3 : w * 0.4) + i * 3.4;
      F[0].box(u, 0, u + 2.9, 2.9, 0, 0.05, m.M('plain', 0xc8ccc8));
      for (const y of [0.7, 1.4, 2.1]) F[0].box(u, y, u + 2.9, y + 0.07, 0.05, 0.09, m.metal);
      F[0].box(u + 0.2, 1.5, u + 2.7, 2, 0.05, 0.1, m.glass, 0.2);
    }
    for (const f of F.slice(1)) skin(f, m, r, st, 0, z, 1, { bay: 4, w: 1.3, h: 0.9, sill: 2, rail: 0 });
    if (old) {
      hip(s, x0, y0, X, yb, z + 0.1, 2.4, 99, m.M('shingle', r.pick([0x9c4a38, 0x4c6c5c, 0x5c5450])), 0.5, m.trim);
      s.box(cx - 2.6, py - 1.6, 3.2, cx + 2.6, y0 + 0.2, 3.45, m.trim);
      hip(s, cx - 2.6, py - 1.6, cx + 2.6, y0 + 1.6, 3.5, 1.3, 99, m.M('shingle', 0x5c5450), 0.1, m.trim);
      for (const e of [-2.3, 2.3]) s.box(cx + e - 0.2, py - 1.4, 0, cx + e + 0.2, py - 1, 3.2, m.wall);
    } else {
      deck(s, F, pts, z, 0.4, m.wall, red, m.roof);
      mold([F[0], F[1], F[3]], z - 0.5, 0.3, 0.07, red);
      mold([F[0], F[1], F[3]], z - 0.15, 0.12, 0.07, red);
      const k = r.pick(['slab', 'wing', 'none']);
      if (k !== 'none') {
        const up = k === 'wing' ? 1.6 : 0,
          A = [
            [cx - 4, py - 2.4],
            [cx + 4, py - 2.4],
            [cx + 4, y0],
            [cx - 4, y0],
          ],
          Z = [4.2 + up, 4.2 + up, 4.2, 4.2],
          T = A.map((p, i) => [...p, Z[i] + 0.35]),
          B = A.map((p, i) => [...p, Z[i]]);
        s.quad(...T, m.wall);
        s.quad(...B, m.wall);
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          s.quad(B[i], B[j], T[j], T[i], red);
        }
        for (const e of [-1, 1])
          s.box(cx + e * 2.7 - 0.1, py - 0.1, 0, cx + e * 2.7 + 0.1, py + 0.1, 4.3 + up * 0.75, m.metal);
        s.lamp(cx, py, 3.6, 3, [1, 0.9, 0.7], 9);
      }
      top(c, m, x0 + 0.4, y0 + 0.6, X - 0.4, yb - 0.4, z, 'plain', { hut: 0, density: 0.8, ac: 1 });
    }
    pylon(c, m, c.flip ? 1.4 : W - 1.4, 1.2, r.range(4.6, 7), 1.9, 1.7, r.pick(NEON), r.pick(['disc', 'disc', 'box']));
    c.car(cx + 1, py - 1.6, 0, 0.4);
    c.car(W * 0.2, D * 0.36, 1, 0.4);
    for (let i = 0; i < 5; i++) {
      const x = W * 0.3 + i * 0.7;
      s.cyl(x, D - 2, 0, 0.4, 0.5 + 0.22 * (i % 3), 0.4, 8, m.dark);
    }
    c.lawn(0.1, D - 1, W, D);
    return 8;
  },
  strip(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      stripes = lot(c),
      y0 = D * r.range(0.44, 0.5),
      yb = D - 1.6,
      z = r.range(4.4, 5),
      n = Math.max(3, Math.round(W / r.pick([4.5, 5.6]))),
      k = r.pick(['slab', 'shake', 'gables', 'folded']),
      pts = rect(0.2, y0, W - 0.2, yb),
      F = ring(s, pts),
      f = F[0],
      w = f.W;
    solid(s, m, pts, 0, z);
    shopfront(s, f, { ...m, stone: m.wall }, r, st, 0, 3.6, { bay: w / n, awn: 0 });
    f.box(0, 3.6, w, z, -0.35, 0, m.wall);
    for (const q of F.slice(1))
      skin(q, m, r, st, 0, z, 1, {
        bay: 5,
        w: 1.1,
        h: 2.1,
        sill: 0.1,
        glass: m.door,
        rail: 0,
        div: 0,
        blank: q.side !== 2,
      });
    deck(s, F, pts, z, 0.5, m.wall, m.metal, m.roof);
    const dp = 2.2;
    f.box(0, 3.3, w, 3.6, 0, dp, m.trim);
    for (let i = 0; i <= n; i++) {
      const u = Math.max(0.12, Math.min(w - 0.12, (w * i) / n));
      f.box(u - 0.11, 0, u + 0.11, 3.3, dp - 0.3, dp - 0.08, m.trim);
    }
    if (k === 'shake') {
      f.quad([0, 3.6, dp], [w, 3.6, dp], [w, z + 1.4, 0.1], [0, z + 1.4, 0.1], m.shingle);
      for (const u of [0, w]) f.tri([u, 3.6, dp], [u, 3.6, 0.1], [u, z + 1.4, 0.1], m.trim);
      f.box(0, z + 0.4, w, z + 1.4, -0.1, 0.1, m.trim);
    } else {
      f.box(0, 3.6, w, z + 0.9, dp - 0.4, dp, k === 'folded' ? m.wall : m.trim);
      for (let i = 0; i < n; i++) {
        const hx = r.pick(NEON),
          id = r();
        f.box(
          (w * i) / n + 0.4,
          3.8,
          (w * (i + 1)) / n - 0.4,
          z + 0.4,
          dp,
          dp + 0.1,
          m.M('sign', hx, { old: 0, age: st.age * 0.7 }),
          id,
        );
      }
      f.box(0, 3.6, w, 3.7, 0, dp, m.roof);
      if (k === 'folded')
        for (let i = 0; i < n; i++)
          crest(
            f,
            [
              [(w * i) / n, 0],
              [(w * (i + 0.5)) / n, 1.4],
              [(w * (i + 1)) / n, 0],
            ],
            z + 0.9,
            dp - 0.4,
            dp,
            m.wall,
            m.trim,
          );
      if (k === 'gables')
        crest(
          f,
          [
            [w * 0.3, 0],
            [w / 2, 2],
            [w * 0.7, 0],
          ],
          z + 0.9,
          dp - 0.5,
          dp,
          m.trim,
          m.metal,
        );
    }
    if (r.chance(0.4)) {
      const x = c.flip ? 0 : W - 5.6,
        t = z + r.range(1, 2.4);
      s.box(x + 0.2, y0 - 1, 0, x + 5.4, yb - 0.3, t, m.wall, 0, m.roof);
      curb(s, x + 0.2, y0 - 1, x + 5.4, yb - 0.3, t, 0.3, m.metal, 0.3, 0);
      s.mass(x + 0.2, y0 - 1, 0, x + 5.4, yb - 0.3, t);
      s.box(x + 1, y0 - 1.05, 0.3, x + 4.6, y0 - 1, 2.9, m.glass, 0.4);
      s.box(x + 1, y0 - 1.15, 3.4, x + 4.6, y0 - 1, 4.4, m.M('sign', r.pick(NEON), { old: 0 }), 0.7);
    }
    top(c, m, 0.6, y0 + 1, W - 0.6, yb - 0.4, z, 'plain', { hut: 0, density: 1.8, ac: 1.6 });
    stripes(1, W - 1, 0.9);
    pylon(c, m, c.flip ? W - 2 : 2, 0.9, r.range(5, 7.5), 3, 1.9, r.pick(NEON), r.pick(['two', 'box', 'two']));
    return 10;
  },
  market(c) {
    // supermarket: one big room, glass front, large sign
    const { s, r, W, D, st } = c,
      m = c.mats(),
      stripes = lot(c),
      k = r.pick(['arch', 'fin', 'zigzag', 'plain']),
      y0 = D * r.range(0.34, 0.42),
      yb = D - 1.4,
      z = r.range(5.6, 6.8),
      pts = rect(0.2, y0, W - 0.2, yb),
      F = ring(s, pts),
      f = F[0],
      w = f.W;
    solid(s, m, pts, 0, z);
    for (const q of F.slice(1)) {
      q.box(0, 0, q.W, z, -0.34, 0, m.wall);
      for (let u = 2; u < q.W; u += 4) q.box(u - 0.25, 0, u + 0.25, z, 0, 0.1, m.wall);
    }
    const sk = r.pick(NEON),
      sm = m.M('sign', sk, { old: 0, age: st.age * 0.6 });
    curtain(f, m, r, st, 0, z - 1.5, 2, {
      bay: 1.8,
      sp: 0.25,
      glass: m.glass,
      spand: m.trim,
      metal: m.metal,
      fin: 0.1,
    });
    f.box(0, z - 1.5, w, z, -0.34, k === 'arch' ? 0 : 1.6, m.trim);
    f.box(0, 0, 1.2, z, -0.3, 0.2, m.wall);
    f.box(w - 1.2, 0, w, z, -0.3, 0.2, m.wall);
    if (k === 'arch') {
      barrel(s, 0.4, y0 - 1.4, W - 0.4, yb, z, W * 0.17, 'y', m.roof, m.trim, 0.1, 12);
      f.box(w * 0.28, z - 1.1, w * 0.72, z + 0.9, 1.42, 1.6, sm, r());
    } else {
      deck(s, F, pts, z, 0.5, m.wall, m.metal, m.roof);
      if (k === 'plain') f.box(w * 0.15, z - 1.3, w * 0.85, z - 0.2, 1.6, 1.72, sm, r());
      if (k === 'zigzag') {
        const n = Math.round(w / 2.6);
        for (let i = 0; i < n; i++)
          crest(
            f,
            [
              [(w * i) / n, 0],
              [(w * (i + 0.5)) / n, 1.5],
              [(w * (i + 1)) / n, 0],
            ],
            z,
            -0.4,
            1.6,
            m.trim,
            m.metal,
          );
        f.box(w * 0.3, z - 1.3, w * 0.7, z - 0.2, 1.6, 1.72, sm, r());
      }
      if (k === 'fin') {
        const u = w * (c.flip ? 0.22 : 0.78);
        f.box(u - 0.3, 0, u + 0.3, z + 5, -1.6, 1.7, m.M('plain', sk, { old: 0 }));
        s.mass(0.2 + u - 0.3, y0 - 1.6, 0, 0.2 + u + 0.3, y0 + 1.6, z + 5);
        f.box(c.flip ? u + 0.8 : w * 0.1, z + 0.3, c.flip ? w * 0.9 : u - 0.8, z + 1.9, 0.3, 0.55, sm, r());
      }
      top(c, m, 0.8, y0 + 1, W - 0.8, yb - 0.4, z, 'plain', { hut: 0, density: 1.4, ac: 2 });
    }
    stripes(1, W - 1, 0.7);
    s.lamp(W / 2, y0 - 2, 3.4, 5, [1, 0.92, 0.75], 10);
    if (r.chance(0.6)) pylon(c, m, c.flip ? W - 1.6 : 1.6, 0.8, r.range(5.5, 8), 2.6, 2.2, sk, r.pick(['disc', 'box']));
    return z + 5;
  },
  burger(c) {
    const { s, r, W, D, st } = c,
      m = c.mats(),
      stripes = lot(c),
      k = r.pick(['aframe', 'flying', 'mansard']),
      w = Math.min(10, W - 5),
      x0 = (W - w) / 2,
      X = x0 + w,
      y0 = D * 0.3,
      yb = y0 + 8,
      z = 3.5,
      pts = rect(x0, y0, X, yb),
      F = ring(s, pts),
      red = m.trim;
    s.box(x0 - 1.3, y0 - 1.3, 0, X + 1.3, yb + 0.6, 0.12, m.concrete);
    solid(s, m, pts, 0, z);
    for (const f of F) {
      if (f.side === 2) {
        f.box(0, 0, f.W, z, -0.3, 0, m.wall);
        continue;
      }
      f.box(0, 0, f.W, 0.9, -0.3, 0, m.wall);
      f.quad([0.2, 0.9, -0.12], [f.W - 0.2, 0.9, -0.12], [f.W - 0.2, 2.9, -0.12], [0.2, 2.9, -0.12], m.glass, r());
      for (let u = 0; u <= f.W + 0.01; u += f.W / Math.round(f.W / 1.7))
        f.box(Math.max(0, u - 0.08), 0.9, Math.min(f.W, u + 0.08), 2.9, -0.2, 0.02, m.metal);
      f.box(0, 2.9, f.W, z, -0.3, 0.04, red);
    }
    if (k === 'aframe') {
      gable(s, x0 - 0.6, y0 - 1, X + 0.6, yb + 0.3, z * 0.45, 6.4, 'y', m.shingle, m.glass, 0.7, 0.3);
    } else if (k === 'flying') {
      const T = [
          [x0 - 1.6, y0 - 2.2, 5.6],
          [X + 1.6, y0 - 2.2, 5.6],
          [X + 1, yb + 0.4, 3.6],
          [x0 - 1, yb + 0.4, 3.6],
        ],
        U = T.map(p => [p[0], p[1], p[2] + 0.4]);
      s.quad(...U, m.roof);
      s.quad(...T, m.wall);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        s.quad(T[i], T[j], U[j], U[i], red);
      }
      s.box(x0, y0, z, X, y0 + 0.2, 4.9, m.glass, 0.4);
      for (const x of [x0 - 0.4, X + 0.4])
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI,
            b = ((i + 1) / 10) * Math.PI,
            q = t => [x, y0 + 3.6 - cos(t) * 4.4, sin(t) * 7.4];
          P.beam(s, q(a), q(b), 0.4, 0.4, m.M('plain', 0xd8a838, { old: 0 }));
        }
    } else {
      hip(s, x0, y0, X, yb, z, 1.9, 1.3, m.shingle, 0.7, m.roof, { trim: red, curb: 0.3 });
      top(c, m, x0 + 1.5, y0 + 1.5, X - 1.5, yb - 1.5, z + 2, 'plain', { hut: 0, density: 2, ac: 2 });
      const f = F[0];
      f.box(w * 0.25, z + 0.3, w * 0.75, z + 1.5, 0.1, 0.3, m.M('sign', r.pick(NEON), { old: 0 }), r());
    }
    s.mass(x0, y0, z, X, yb, z + 2);
    stripes(1, W - 1, D - 6);
    pylon(
      c,
      m,
      c.flip ? 1.5 : W - 1.5,
      1.3,
      r.range(5, 8),
      2.6,
      1.8,
      r.pick(NEON),
      r.pick(['two', 'disc', 'arrow', 'box']),
    );
    c.lawn(0.2, 0.2, W * 0.4, 1.2);
    c.car(W * 0.5, y0 - 3, 0, 0.4);
    for (let i = 0; i < 4; i++) P.shrub(s, r, x0 + (i * w) / 3, y0 - 0.9, 0.5);
    bin(s, m, X + 0.8, yb + 1.4, 1);
    return 11;
  },
};
export function shops(s, r, W, D, st) {
  P.ground(s, 0, 0, W, D, 'walk', 0x8c847c);
  const c = begin(s, r, W, D, st, SHOPS),
    h = KIND[c.name](c);
  c.weeds();
  return h;
}
