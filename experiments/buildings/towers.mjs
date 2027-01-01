// Tall buildings in three kits: offices about 1885 to 1930, stepped towers 1922 to 1942, and modern blocks 1950 to
// 1992.
// Each style sets odds. Footprint and roofline do most of the work, because from this angle they are what you see.
import { srgb } from './shade.mjs';
import * as P from './parts.mjs';
import { face, mold, crest, steps, turret, balcony, entrance, pickW } from './walkup.mjs';
import {
  begin,
  rect,
  cham,
  round,
  circle,
  ring,
  shrink,
  inside,
  box4,
  solid,
  prism,
  cone,
  deck,
  corn,
  skin,
  curtain,
  letters,
  top,
  plant,
  barrel,
} from './blocks.mjs';
import { cos, sin } from '../prototype/core/sums.mjs';
const { gable, hip, curb, shopfront, tank } = P;
const pick2 = (r, a) => a[Math.floor(r() * a.length)];

// Draw a set of volumes. Each v: {p: footprint, z0, z1}. Walls hidden inside a taller neighbour are skipped.
function massing(c, m, V, draw) {
  const { s } = c;
  for (const v of V) {
    v.F = ring(s, v.p);
    solid(s, m, v.p, v.z0, v.z1, v.deep ?? 0.4);
  }
  for (const v of V)
    for (const f of v.F) {
      const hid = [0.4, f.W / 2, f.W - 0.4].every(u => {
        const [x, y] = f.at(u, 0, 0.3);
        return V.some(o => o !== v && o.z1 >= v.z1 - 0.2 && o.z0 <= v.z0 + 0.2 && inside(o.p, x, y));
      });
      if (!hid) draw(f, v);
    }
}
const roofOf = (c, m, v, hp, wall, cap, kind = 'plain', o = {}) => {
  deck(c.s, v.F, v.p, v.z1, hp, wall, cap, m.roof);
  const [a, b, d, e] = box4(v.p),
    k = v.p.length > 4 ? Math.min(d - a, e - b) * 0.14 : 0;
  if (!o.bare) top(c, m, a + 0.6 + k, b + 0.6 + k, d - 0.6 - k, e - 0.6 - k, v.z1, kind, o);
};

// ---------------------------------------------------------------- Offices before the war
const TERRA = [0xc8bca8, 0xd4ccbc, 0xbcb0a0, 0xc8b898],
  WARM = [0xa87c58, 0x946648, 0x9c6e50, 0xb08a5c, 0x8c5642, 0xac9078];
export const OFFICE = {
  chicago: {
    w: 2,
    built: [1886, 1912],
    wall: 'brick',
    hex: [...WARM, 0xc4b498],
    trim: [0xc8baa0, 0xb49c80],
    cor: [0x5a7a70, 0xb49c80, 0x6c5848],
    fl: [8, 14],
    plan: { block: 3, rear: 3, cut: 2, front: 1 },
    base: 2,
    cap: [1, 2],
  },
  classical: {
    w: 2.5,
    built: [1898, 1928],
    wall: 'stone',
    hex: [0xb8aa98, 0xac9c8c, 0xc4b8a8, 0xac9078],
    trim: [0xc8bcac, 0xb8ac9c],
    cor: [0xc0b4a4, 0x5a7a70],
    fl: [9, 15],
    plan: { block: 2, rear: 3, front: 2, cut: 1, tower: 1 },
    base: 2,
    cap: [2, 3],
  },
  beauxarts: {
    w: 2,
    built: [1895, 1915],
    wall: 'stone',
    hex: TERRA,
    trim: [0xd0c4b0, 0xbcb0a0],
    cor: [0x5a7a70, 0xc0b4a4],
    fl: [6, 11],
    plan: { block: 3, cut: 3, front: 2 },
    base: 1,
    cap: [1, 1],
    slate: [0x5a7a70, 0x4a4e52, 0x4c5a50],
  },
  gothic: {
    w: 2,
    built: [1908, 1930],
    wall: 'conc',
    hex: [0xd4ccbc, 0xc8c0b0, 0xd8d4c8, 0xb8aa98],
    trim: [0xdcd4c4, 0xc8c0b0],
    cor: [0xdcd4c4],
    fl: [10, 16],
    plan: { tower: 4, block: 2, rear: 2, H: 1 },
    base: 2,
    cap: [2, 3],
    slate: [0x5a7a70, 0x4a4e52],
  },
  romanesque: {
    w: 1.2,
    built: [1885, 1900],
    wall: 'stone',
    hex: [0x7c5444, 0x8a6a54, 0x9a7864, 0x6c4a40],
    trim: [0x9a7864, 0xb0a08c],
    cor: [0x6c5448],
    fl: [4, 7],
    plan: { block: 3, cut: 1, slim: 1 },
    base: 1,
    cap: [1, 1],
    slate: [0x5a4a44, 0x4a4e52, 0x7a4a3c],
    vine: 0.2,
  },
  loft: {
    w: 2.2,
    built: [1888, 1926],
    wall: 'brick',
    hex: [0x8c4636, 0x9c5a3e, 0xa8764e, 0x7a4438, 0xb08a5c],
    trim: [0xb4a894, 0xc8baa0],
    cor: [0x5c2c28, 0x4c5a48, 0x463830],
    fl: [5, 9],
    plan: { block: 3, pair: 4, slim: 1 },
    base: 0,
    cap: [0, 0],
    vine: 0.15,
  },
  hotel: {
    w: 1.8,
    built: [1904, 1931],
    wall: 'brick',
    hex: [0x9c5a3e, 0xa86a50, 0x8c4636, 0xb88c68],
    trim: [0xd8d0bc, 0xc8baa0],
    cor: [0xd0c4b0, 0x5a7a70],
    fl: [8, 14],
    plan: { front: 5, H: 3, tower: 1, L: 1 },
    base: 1,
    cap: [1, 2],
    slate: [0xa05c40, 0x5a7a70, 0x5c5450],
  },
  palazzo: {
    w: 1.4,
    built: [1900, 1929],
    wall: 'stone',
    hex: [0xc4b498, 0xb4a48c, 0xccc0ac],
    trim: [0xd0c4b0, 0xb8a88c],
    cor: [0xb8a88c],
    fl: [5, 9],
    plan: { block: 4, rear: 1, cut: 1 },
    base: 1,
    cap: [1, 1],
    slate: [0xa05c40, 0x984e38],
  },
};
export function office(s, r, W, D, st) {
  const c = begin(s, r, W, D, st, OFFICE),
    { name, Y, O } = c;
  st = c.st;
  const m = c.mats(),
    M = m.M,
    cor = M('plain', r.pick(Y.cor)),
    N = r.int(...Y.fl),
    fh = r.pick([3.4, 3.6, 3.8]),
    g = r.pick([4.8, 5.4]),
    x0 = 0.3,
    X = W - 0.3,
    y0 = 0.3,
    Y1 = D - 0.3,
    w = X - x0,
    d = Y1 - y0,
    capN = r.int(...Y.cap),
    plan0 = pickW(r, Y.plan),
    plan = st.chart?.corner ? 'block' : plan0,
    baseM = Y.base ? (r.chance(0.7) ? m.stone : m.trim) : m.wall,
    capM = r.chance(0.45) ? m.trim : m.wall;
  P.ground(s, 0, 0, W, D, 'walk', 0x9c9288);
  // Volumes. b: top of the shared base, h: main roof.
  const b = g + Y.base * fh * 1.05,
    h = b + N * fh,
    V = [],
    add = (p, z0, z1, k = {}) => {
      V.push({ p, z0, z1, ...k });
      return V.at(-1);
    },
    cw = w * r.range(0.26, 0.36),
    cd = d * r.range(0.42, 0.58);
  if (plan === 'rear' || plan === 'front') {
    add(rect(x0, y0, X, Y1), 0, b, { base: 1 });
    const q = plan === 'front';
    add(q ? rect(x0, y0 + cd, X, Y1) : rect(x0, y0, X, Y1 - cd), b, h, { main: 1 });
    const [a, e] = q ? [y0, y0 + cd] : [Y1 - cd, Y1];
    add(rect(x0, a, x0 + (w - cw) / 2, e), b, h, q ? { main: 1 } : {});
    add(rect(X - (w - cw) / 2, a, X, e), b, h, q ? { main: 1 } : {});
  } else if (plan === 'cut') {
    const k = r.range(3, 5.5),
      left = c.flip;
    add(cham(x0, y0, X, Y1, k, left ? [1, 0, 0, 0] : [0, 1, 0, 0]), 0, h, { main: 1, cut: k, left });
  } else if (plan === 'tower') {
    const lo = b + Math.round(N * r.range(0.25, 0.45)) * fh,
      ix = w * r.range(0.12, 0.22),
      iy = d * r.range(0.12, 0.2);
    add(rect(x0, y0, X, Y1), 0, lo, { main: 1, low: 1 });
    add(
      r.chance(0.5) ? rect(x0 + ix, y0 + iy, X - ix, Y1 - iy) : rect(x0 + ix, y0, X - ix, Y1 - iy * 2),
      lo,
      h + 3 * fh,
      { main: 1, up: 1 },
    );
  } else if (plan === 'H') {
    const a = d * 0.36;
    add(rect(x0, y0, X, y0 + a), 0, h, { main: 1 });
    add(rect(x0, Y1 - a, X, Y1), 0, h);
    add(rect(x0 + w * 0.22, y0 + a, X - w * 0.22, Y1 - a), 0, h - fh);
  } else if (plan === 'L') {
    const [a, e] = c.R2(0.3, 0.3 + w * 0.45),
      [k, l] = c.R2(0.3 + w * 0.45, W - 0.3);
    add(rect(a, y0, e, Y1), 0, h, { main: 1 });
    add(rect(k, y0, l, y0 + d * 0.5), 0, h - Math.round(N * 0.4) * fh, { main: 1 });
    add(rect(k, y0 + d * 0.5, l, Y1), 0, g, { base: 1 });
  } else if (plan === 'pair') {
    const e = x0 + w * r.range(0.42, 0.58),
      up = r.int(-3, 3) || 2;
    add(rect(x0, y0, e, Y1 - r.range(0, 4)), 0, h, { main: 1 });
    add(rect(e, y0, X, Y1 - r.range(0, 4)), 0, g + Math.max(3, N + up) * fh, { main: 1, alt: 1 });
  } else if (plan === 'slim') {
    const [a, e] = c.R2(0.3, W - r.range(4, 6));
    add(rect(a, y0, e, Y1 - 3), 0, h, { main: 1 });
    const [k, l] = c.R2(W - 4, W);
    c.pave(k, 0, l, D, 'road');
    c.car((k + l) / 2, 5, 1);
  } else add(rect(x0, y0, X, Y1), 0, h, { main: 1 });
  const m2 = name === 'loft' ? c.mats(r.pick(Y.hex)) : m,
    wide = r.chance(0.5),
    K = {
      // the window grid of each style
      chicago: {
        bay: 4.7,
        w: 3.7,
        h: 2.2,
        sill: 0.75,
        div: 3,
        rail: 0,
        spD: -0.08,
        sills: m.trim,
        fin: wide ? { d: 0.16, w: 0.8 } : null,
      },
      classical: wide
        ? { bay: 4.2, w: 2.9, h: 2.1, sill: 0.8, div: 2, sills: m.trim, spD: -0.1 }
        : { bay: 2.7, w: 1.45, h: 2.1, sill: 0.8, sills: m.trim },
      beauxarts: { bay: 3.1, w: 1.6, h: 2.35, sill: 0.6, div: 2, rail: 0.7, sills: m.trim, lintel: m.trim },
      gothic: {
        bay: 2.3,
        w: 1.3,
        h: 2.1,
        sill: 0.8,
        spD: -0.2,
        spand: r.chance(0.5) ? M('plain', r.pick([0xa89c88, 0x8c8478, 0xb0a890])) : null,
        fin: { d: 0.3, w: 0.5, up: i => (i % 2 ? 0.6 : 2) },
      },
      romanesque: { bay: 3.3, w: 2, h: 2.2, sill: 0.8, div: 2, spD: -0.12, rail: 0.6 },
      loft: { bay: 4.4, w: 3.5, h: 2.5, sill: 0.6, div: 4, spD: -0.1, frame: m.dkmetal, sills: m.trim },
      hotel: { bay: 2.5, w: 1.15, h: 1.8, sill: 0.8, sills: m.trim, lintel: wide ? m.trim : 0 },
      palazzo: { bay: 3.5, w: 1.6, h: 2.2, sill: 0.7, sills: m.trim, arch: 1, ring: m.trim, div: 2 },
    }[name];
  if (K.spand === null) delete K.spand;
  const arched = name === 'classical' || (name === 'chicago' && wide) || name === 'romanesque';
  massing(c, m, V, (f, v) => {
    const mm = v.alt ? m2 : m,
      back = f.side === 2,
      court = !v.z0 && !v.main,
      z1 = v.z1,
      W0 = mm === m ? K : { ...K, wall: mm.wall };
    let z = v.z0;
    const street = !z && f.at(f.W / 2, 0, 0)[1] < D * 0.9;
    if (!z) {
      if (street && !back)
        shopfront(s, f, { ...mm, stone: name === 'loft' ? cor : baseM }, r, st, 0, g, {
          bay: r.pick([4.2, 5.2, 6]),
          awn: f.cap < 1 ? 0 : name === 'hotel' ? 0.7 : 0.25,
        });
      else skin(f, mm, r, st, 0, g, 1, { bay: 5, w: 2.2, h: 2, sill: 1.6, wall: baseM });
      z = g;
      if (Y.base && z1 >= b - 0.1) {
        skin(f, mm, r, st, g, b, Y.base, {
          ...K,
          fin: null,
          bay: Math.max(K.bay, 4.4),
          w: Math.max(K.w, 2.8),
          h: 2.4,
          sill: 0.7,
          div: 3,
          arch: Y.base === 1 && arched,
          wall: baseM,
          spD: -0.1,
        });
        z = b;
        mold([f], b - 0.3, 0.5, 0.4, baseM);
      }
      if (g) mold([f], g - 0.15, 0.3, 0.25, name === 'loft' ? cor : baseM);
    }
    if (v.base) return;
    const n = Math.round((z1 - z) / fh);
    if (n < 1) {
      f.box(0, z, f.W, z1, -0.34, 0, mm.wall);
      return;
    }
    const k = v.low ? 0 : Math.min(capN, n - 1),
      zc = z1 - k * fh,
      plain = back && name !== 'gothic';
    if (name === 'romanesque' && !back && n > 2) {
      const q = Math.ceil(n * 0.6);
      skin(f, mm, r, st, z, z + q * fh, q, { ...W0, arch: 1, ring: m.trim });
      mold([f], z + q * fh, 0.3, 0.2, m.trim);
      skin(f, mm, r, st, z + q * fh, z1, n - q, { ...W0, bay: 1.9, w: 1.05, arch: 1 });
    } else {
      skin(f, mm, r, st, z, zc, n - k, {
        ...W0,
        ...(name === 'palazzo' ? {} : { arch: 0 }),
        ...(plain ? { fin: null, sills: 0, lintel: 0 } : {}),
        ...(k ? { fin: K.fin && { ...K.fin, up: 0 } } : {}),
      });
      if (k) {
        skin(f, mm, r, st, zc, z1, k, {
          ...W0,
          wall: v.alt ? mm.wall : capM,
          arch: arched || name === 'palazzo',
          ring: arched ? m.trim : 0,
          spand: undefined,
        });
        if (!plain) mold([f], zc - 0.15, 0.4, 0.3, m.trim);
      }
    }
    if (name === 'beauxarts' && !back)
      for (const q of [1, n - 1]) {
        const e = Math.max(1, Math.round((f.W - 1) / 3.1));
        if (q < n && f.W > 5) balcony(f, m, 0.8, f.W - 0.8, z + q * fh + 0.1, 0.8, 'rail', m.dkmetal);
      }
    if (name === 'hotel' && !back)
      for (let y = z; y < z1 - 0.7; y += 1.1)
        for (const u of [0, f.W - 0.7]) f.box(u, y, u + 0.7, y + 0.6, 0, 0.08, m.trim);
    if (name === 'palazzo' && !back) mold([f], z + fh * Math.max(1, n - 2) - 0.1, 0.35, 0.25, m.trim);
    if (name === 'loft') {
      if (f.side === 0 && f.W > 8 && r.chance(0.7)) P.fireEscape(f, m, f.W * 0.5 - 1.5, g + 0.3, z1 - 0.5, fh);
      if ((f.side === 1 || f.side === 3) && r.chance(0.6))
        f.box(
          f.W * 0.25,
          z1 - 7.5,
          f.W * 0.75,
          z1 - 1.4,
          0,
          0.05,
          M('sign', r.pick([0x8c5c4c, 0x5c7078, 0xa89868, 0xd0c8b0]), { age: 0.8 }),
          r(),
        );
    }
    if (!v.z0) c.climb(f, z1);
  });
  // Rooflines
  let H = h;
  for (const v of V) {
    const [a, e, q, t] = box4(v.p),
      seen = v.F.filter(f => f.side !== 2),
      z = v.z1;
    H = Math.max(H, z);
    if (v.base) {
      deck(s, v.F, v.p, z, 0.5, baseM, m.trim, m.roof);
      continue;
    }
    if (name === 'gothic') {
      deck(s, v.F, v.p, z, 0.7, m.wall, m.trim, m.roof);
      if (v.up || (plan !== 'tower' && v.main))
        for (const f of seen) {
          const n = Math.max(1, Math.round(f.W / 7));
          for (let i = 0; i < n; i++) {
            const u = (f.W * (i + 0.5)) / n;
            crest(
              f,
              [
                [u - 1.6, 0],
                [u, 2.6],
                [u + 1.6, 0],
              ],
              z + 0.7,
              -0.35,
              0.15,
              m.wall,
              m.trim,
            );
          }
        }
      for (const [x, y] of v.p) {
        s.box(x - 0.55, y - 0.55, z - 3, x + 0.55, y + 0.55, z + 2, m.trim);
        s.cyl(x, y, z + 2, 0.7, z + 5, 0, 6, m.trim);
      }
      if (v.up && r.chance(0.7)) {
        const p = shrink(v.p, 1.6),
          k = r.range(5, 9);
        prism(s, p, z, z + 2.5, m.wall, m.roof);
        solid(s, m, p, z, z + 2.5);
        const [i, j, y, u] = box4(p);
        hip(s, i, j, y, u, z + 2.5, k, 99, m.shingle, 0.2, m.trim);
        H = z + k;
      } else top(c, m, a + 1.2, e + 1.2, q - 1.2, t - 1.2, z, 'tank');
      continue;
    }
    if ((name === 'beauxarts' || name === 'romanesque') && !v.low) {
      corn(seen, z - 0.3, name === 'beauxarts' ? 1.1 : 0.7, m.trim, 0.9);
      const mh = name === 'beauxarts' ? r.range(3.2, 5) : r.range(3.4, 4.6),
        lo = v.p.length > 4 ? cone(s, v.p, z + 0.4, z + 0.4 + mh, m.shingle, 0.8) : null;
      if (!lo)
        hip(s, a, e, q, t, z + 0.4, mh, name === 'beauxarts' ? 1.6 : 4, m.shingle, 0.05, m.roof, {
          trim: m.trim,
          curb: 0.6,
        });
      else {
        solid(s, m, shrink(v.p, 2.5), z, z + mh);
      }
      for (const f of seen) {
        const n = Math.max(1, Math.round(f.W / 4.6));
        for (let i = 0; i < n; i++) {
          const u = (f.W * (i + 0.5)) / n,
            big = i === n >> 1 && n % 2;
          f.box(u - 0.85, z + 0.5, u + 0.85, z + 2.8, -2.2, 0.1, m.trim);
          f.quad(
            [u - 0.55, z + 0.8, 0.12],
            [u + 0.55, z + 0.8, 0.12],
            [u + 0.55, z + 2.5, 0.12],
            [u - 0.55, z + 2.5, 0.12],
            m.glass,
            r(),
          );
          crest(
            f,
            [
              [u - 1.05, 0],
              [u, big ? 1.4 : 0.8],
              [u + 1.05, 0],
            ],
            z + 2.8,
            -1.8,
            0.18,
            m.trim,
            m.shingle,
          );
        }
      }
      const k = 3 + (name === 'beauxarts' ? 0 : 2);
      if (q - a > 2 * k + 4) top(c, m, a + k, e + k, q - k, t - k, z + mh + 0.4, 'plain', { density: 0.7 });
      H = z + mh + 2;
    } else if (name === 'palazzo') {
      corn(seen, z - 0.5, 1.6, m.trim, 0.7);
      if (r.chance(0.6))
        hip(s, a, e, q, t - 0.4, z + 0.7, 2.4, 4.5, m.shingle, 0.85, m.roof, { trim: m.trim, curb: 0.5 });
      else {
        deck(s, v.F, v.p, z + 0.6, 0.5, m.wall, m.trim, m.roof);
        top(c, m, a + 1, e + 1, q - 1, t - 1, z + 0.6, r.pick(['plain', 'garden']));
      }
    } else {
      const sz = { chicago: r.pick([1.3, 1.9]), classical: r.pick([1.1, 1.6]), loft: r.pick([0.7, 1]), hotel: 0.9 }[
        name
      ];
      if (!v.low) corn(seen, z - 0.4, sz, cor, r.pick([0.9, 1.4]));
      else mold(seen, z - 0.2, 0.4, 0.3, m.trim);
      const hp = r.pick([0.6, 0.9]);
      deck(s, v.F, v.p, z + 0.3, hp, v.alt ? m2.wall : m.wall, m.trim, m.roof);
      if (v.low) {
        top(c, m, a + 0.6, e + 0.6, q - 0.6, t - 0.6, z + 0.3, 'plain', { density: 0.3, hut: 0 });
        continue;
      }
      if (name === 'loft' && v.main && r.chance(0.5)) {
        const f = v.F[0],
          k = Math.min(f.W * 0.7, 9);
        crest(
          f,
          r.chance(0.5)
            ? steps(f.W / 2, k, 2, 3)
            : [
                [f.W / 2 - k / 2, 0],
                [f.W / 2, 1.8],
                [f.W / 2 + k / 2, 0],
              ],
          z + 0.3 + hp,
          -0.35,
          0.05,
          m.wall,
          m.trim,
        );
      }
      const big = (q - a) * (t - e) > 130;
      if (name === 'hotel' && big && r.chance(0.4)) {
        hip(s, a, e, q, t, z + 0.6, 3, 99, m.shingle, 0.5, m.trim);
        H = z + 4;
      } else {
        if (big && name !== 'loft') {
          const i = (q - a) * 0.3,
            j = (t - e) * 0.3;
          plant(c, m, a + i, e + j, q - i, t - j, z + 0.3, r.range(3, 4.6), m.wall, m.trim);
          top(c, m, a + 0.6, e + 0.6, q - 0.6, e + j - 0.2, z + 0.3, 'plain', { density: 1, hut: 0 });
          if (r.chance(0.6)) tank(s, a + i * 0.5, t - 3, z + 0.3, m);
        } else
          top(
            c,
            m,
            a + 0.6,
            e + 0.6,
            q - 0.6,
            t - 0.6,
            z + 0.3,
            name === 'loft' ? r.pick(['tank', 'billboard', 'tank', 'plain']) : 'plain',
            { density: 1 },
          );
        H = z + 5;
      }
    }
  }
  const M0 = V.find(v => v.cut);
  if (M0) {
    const x = M0.left ? x0 + M0.cut * 0.5 + 0.6 : X - M0.cut * 0.5 - 0.6,
      y = y0 + M0.cut * 0.5 + 0.6,
      z = M0.z1,
      R = 2.3;
    s.cyl(x, y, z, R, z + 2.6, R, 12, m.trim);
    s.mass(x - R * 0.8, y - R * 0.8, z, x + R * 0.8, y + R * 0.8, z + 3);
    let a = R + 0.3,
      q = z + 2.6;
    for (const [k, t] of [
      [0.93, 0.9],
      [0.72, 1],
      [0.4, 0.8],
      [0.1, 0.4],
    ]) {
      s.cyl(x, y, q, a, q + t, (R + 0.3) * k, 12, cor);
      a = (R + 0.3) * k;
      q += t;
    }
    s.cyl(x, y, q, 0.2, q + 2, 0.04, 5, m.trim);
    H = q + 2;
  } // corner dome
  const f0 = face(s, [x0, y0], [X, y0]);
  if (name === 'romanesque' && plan === 'block' && r.chance(0.75))
    turret(
      s,
      m,
      r,
      st,
      c.flip ? 2 : W - 2,
      2,
      2.1,
      g,
      h + 1.2,
      Array.from({ length: N + Y.base }, (_, i) => ({ z: g + i * fh + 0.9, h: 2, sill: 0.9 })).filter(q => q.z + 2 < h),
      { wall: m.wall, spand: null, cap: m.trim, dome: cor, fh, frame: m.trim },
      'cone',
    );
  if (name === 'hotel') {
    const u = (plan === 'L' ? 0.3 : 0.5) * w;
    f0.box(u - 2.2, 3.4, u + 2.2, 4.1, 0, 1.8, M('plain', r.pick(P.PAL.awn)));
    if (r.chance(0.7)) {
      const v = V.filter(q => q.main && !q.base).sort(
          (p, q) => q.z1 - p.z1 || q.p[1][0] - q.p[0][0] - (p.p[1][0] - p.p[0][0]),
        )[0],
        [a, e, q] = box4(v.p);
      if (q - a > 8) letters(s, m, a + (q - a) * 0.2, q - (q - a) * 0.2, e + 1.2, v.z1 + 0.4, 2.2, r());
    }
  }
  if (O > 0.4 && c.now > 1960) {
    const h1 = c.hist(),
      v = V.find(q => q.main && !q.low) ?? V[0],
      [a, e, q, t] = box4(v.p);
    if (h1 < 0.35 * O && name !== 'beauxarts' && name !== 'romanesque') {
      const x = a + (q - a) * 0.2,
        y = t - 2,
        z = v.z1;
      for (const k of [-0.5, 0.5]) s.box(x + k - 0.06, y - 0.06, z, x + k + 0.06, y + 0.06, z + 9, m.metal);
      for (let u = 1; u < 9; u += 1) s.box(x - 0.5, y - 0.04, z + u, x + 0.5, y + 0.04, z + u + 0.08, m.metal);
      s.box(x - 0.04, y - 0.04, z + 9, x + 0.04, y + 0.04, z + 13, m.metal);
    }
  }
  c.weeds(8);
  return H + 4;
}

// ---------------------------------------------------------------- Stepped towers between the wars
export const DECO = {
  setback: {
    w: 3,
    built: [1924, 1938],
    wall: 'conc',
    hex: [0xc0b4a4, 0xb8aea8, 0xa48e7e, 0xbcb6b0, 0xc4a884],
    fl: [18, 30],
  },
  brickstep: { w: 2, built: [1924, 1936], wall: 'brick', hex: [0xa8764e, 0x94604a, 0xb88c60, 0x9c6e50], fl: [14, 24] },
  spire: { w: 0.7, built: [1927, 1933], wall: 'conc', hex: [0xc8c0b4, 0xb8b4b0, 0xd0c8b8], fl: [24, 32] },
  copperhat: {
    w: 1.8,
    built: [1922, 1932],
    wall: 'stone',
    hex: [0xc4b498, 0xb8a890, 0xc8bca8],
    fl: [18, 28],
    slate: [0x5a8a78, 0x5a7a70, 0x4c5a50],
  },
  slab: { w: 1.6, built: [1930, 1941], wall: 'conc', hex: [0xc8c0b0, 0xc0b8ac, 0xd0c4ac], fl: [22, 32] },
  civic: {
    w: 1.2,
    built: [1926, 1942],
    wall: 'stone',
    hex: [0xd0c8b8, 0xc4bcac, 0xc8bca0],
    fl: [12, 19],
    slate: [0x5a7a70, 0xa05c40, 0x5c5450],
  },
  twins: { w: 0.6, built: [1928, 1933], wall: 'brick', hex: [0xc4a878, 0xd0bc98, 0xb88c60, 0xa8764e], fl: [18, 25] },
  streamline: { w: 1.4, built: [1933, 1948], wall: 'plain', hex: [0xd8d4c8, 0xd0c8b0, 0xc8ccc4], fl: [9, 16] },
};
for (const k of Object.values(DECO)) k.trim = [0xc8c0b0, 0xb8b0a0, 0xd0c8b4];
export function deco(s, r, W, D, st) {
  const c = begin(s, r, W, D, st, DECO),
    { name, Y } = c;
  st = c.st;
  const m = c.mats(),
    M = m.M,
    dk = M('plain', r.pick([0x5a4c44, 0x4c4440, 0x6a4a3c, 0x4c5450])),
    acc = M('plain', r.pick([0x8a7040, 0x5f8a78, 0xa8a49c, 0xa86848])),
    fh = 3.5,
    g = r.pick([5, 6]),
    N = r.int(...Y.fl),
    x0 = 0.3,
    X = W - 0.3,
    y0 = 0.3,
    Y1 = D - 0.3,
    w = X - x0,
    d = Y1 - y0,
    cx = W / 2,
    cy = D / 2,
    V = [],
    add = (p, z0, n, k = {}) => {
      const v = { p, z0, z1: z0 + (z0 ? 0 : g) + n * fh, ...k };
      V.push(v);
      return v.z1;
    };
  P.ground(s, 0, 0, W, D, 'walk', 0xa09688);
  let z;
  const chamf = r.chance(0.45) ? r.range(1.2, 2.6) : 0,
    shape = (a, b, e, f, k = chamf) =>
      k ? cham(a, b, e, f, Math.min(k, (e - a) * 0.2, (f - b) * 0.2)) : rect(a, b, e, f);
  if (name === 'streamline') {
    const R = r.range(3, 5.5),
      on = [c.flip ? 1 : 0, c.flip ? 0 : 1, 0, 0];
    if (r.chance(0.4)) on[0] = on[1] = 1;
    z = add(round(x0, y0, X, Y1 - r.range(0, 5), R, on, 5), 0, N);
    if (r.chance(0.6)) z = add(round(x0 + w * 0.2, y0 + 3, X - w * 0.2, Y1 - 7, R * 0.7, on, 4), z, 2);
  } else if (name === 'slab') {
    const t = d * r.range(0.36, 0.44),
      y = y0 + (d - t) * r.range(0.3, 0.6),
      lo = Math.round(N * 0.22);
    add(rect(x0, y0, X, Y1), 0, lo);
    const q = g + lo * fh;
    z = add(rect(x0 + w * 0.16, y, X - w * 0.16, y + t), q, N - lo);
    add(rect(x0 + w * 0.05, y + 1, x0 + w * 0.16, y + t - 1), q, Math.round((N - lo) * r.range(0.55, 0.8)));
    add(rect(X - w * 0.16, y + 1, X - w * 0.05, y + t - 1), q, Math.round((N - lo) * r.range(0.55, 0.8)));
    add(rect(x0 + w * 0.28, y - 2.4, X - w * 0.28, y), q, Math.round((N - lo) * r.range(0.6, 0.9)));
    if (r.chance(0.5)) add(rect(x0 + w * 0.28, y + t, X - w * 0.28, y + t + 2.4), q, Math.round((N - lo) * 0.7));
  } else if (name === 'civic') {
    const lo = r.int(3, 5);
    add(rect(x0, y0 + 2, X, Y1), 0, lo);
    const q = g + lo * fh,
      a = w * r.range(0.26, 0.32),
      mid = q + 3 * fh;
    add(rect(cx - a, cy - a * 0.9, cx + a, cy + a * 0.9), q, 3);
    const e = a * 0.74;
    z = add(shape(cx - e, cy - e, cx + e, cy + e), mid, N - lo - 3);
  } else if (name === 'twins') {
    const lo = Math.round(N * 0.5),
      t = w * r.range(0.27, 0.33);
    add(rect(x0, y0, X, Y1), 0, lo);
    const q = g + lo * fh,
      a = add(rect(x0 + 1.6, y0 + 1.6, X - 1.6, Y1 - 3), q, 2);
    for (const e of [0, 1]) {
      const l = e ? X - 1.8 - t : x0 + 1.8;
      z = add(shape(l, y0 + 2.4, l + t, y0 + 2.4 + t * 1.1, 1.3), a, N - lo - 2, { crown: 1 });
    }
  } else {
    const T = { setback: r.int(3, 5), brickstep: r.int(3, 6), spire: 3, copperhat: r.int(2, 3) }[name];
    let a = x0,
      b = y0,
      e = X,
      f = Y1,
      left = N;
    z = 0;
    const ox = r.pick([0.5, 0.5, 0.2, 0.8]),
      oy = r.pick([0.5, 0.3, 0.7]);
    for (let i = 0; i < T; i++) {
      const n =
        i === T - 1
          ? left
          : Math.max(2, Math.round(left * (name === 'spire' ? 0.2 : r.range(i ? 0.3 : 0.22, i ? 0.5 : 0.4))));
      left -= n;
      z = add(i || name === 'spire' ? shape(a, b, e, f, i ? chamf : 0) : rect(a, b, e, f), z, n);
      const k = name === 'spire' ? 0.3 : r.range(0.2, 0.34),
        ix = (e - a) * k,
        iy = (f - b) * k;
      if (left <= 1) break;
      a += ix * ox;
      e -= ix * (1 - ox);
      b += iy * oy;
      f -= iy * (1 - oy);
    }
  }
  const wide = r.chance(0.35),
    G = {
      bay: wide ? 3.6 : 2.5,
      w: wide ? 2.5 : 1.4,
      h: 2.15,
      sill: 0.7,
      div: wide ? 2 : 1,
      spD: -0.2,
      spand: name === 'copperhat' || name === 'civic' ? (r.chance(0.5) ? dk : undefined) : dk,
      frame: m.dkmetal,
      edge: 0.7,
      fin: { d: 0.24, w: 0.6, up: i => (i % 2 ? 0.5 : 1.5) },
    },
    band = name === 'brickstep' ? r.pick(['none', 'band', 'band']) : 'none',
    top0 = Math.max(...V.map(v => v.z1));
  massing(c, m, V, (f, v) => {
    let q = v.z0;
    if (!q) {
      shopfront(s, f, { ...m, stone: r.chance(0.5) ? m.trim : m.stone }, r, st, 0, g, { awn: 0, bay: 4.6 });
      mold([f], g - 0.2, 0.4, 0.25, acc);
      q = g;
    }
    const n = Math.round((v.z1 - q) / fh);
    if (name === 'streamline') {
      for (let i = 0; i < n; i++) {
        const y = q + i * fh;
        f.box(0, y, f.W, y + 1.15, -0.3, 0, m.wall);
        f.quad([0, y + 1.15, -0.18], [f.W, y + 1.15, -0.18], [f.W, y + 2.9, -0.18], [0, y + 2.9, -0.18], m.glass, r());
        const k = Math.max(1, Math.round(f.W / 1.8));
        for (let j = 0; j <= k; j++)
          f.box(
            Math.max(0, (f.W * j) / k - 0.06),
            y + 1.15,
            Math.min(f.W, (f.W * j) / k + 0.06),
            y + 2.9,
            -0.18,
            -0.06,
            m.dkmetal,
          );
        f.box(0, y + 2.9, f.W, y + fh, -0.3, 0, m.wall);
        mold([f], y + 1.05, 0.1, 0.07, acc);
        if (st.roll.chance((st.boarded || 0) * 0.6))
          f.box(f.W * 0.2, y + 1.15, f.W * 0.8, y + 2.9, -0.17, -0.04, m.board, 0.4);
      }
      return;
    }
    if (name === 'twins' || name === 'brickstep')
      skin(f, m, r, st, q, v.z1, n, {
        bay: 2.6,
        w: 1.3,
        h: 1.9,
        sill: 0.8,
        sills: m.trim,
        spD: name === 'twins' ? 0 : -0.1,
        spand: name === 'brickstep' && !wide ? dk : undefined,
        fin: name === 'brickstep' ? { d: 0.16, w: 0.5, every: 2, up: 1 } : null,
      });
    else skin(f, m, r, st, q, v.z1, n, G);
    if (band === 'band') for (const y of [v.z1 - 0.5, v.z1 - 1.1]) f.box(0, y, f.W, y + 0.25, 0, 0.06, dk);
    f.box(0, v.z1 - 0.5, f.W, v.z1 + 0.3, -0.3, 0.1, m.wall);
    const k = Math.max(1, Math.round(f.W / 2.5));
    for (let i = 0; i < k; i++) {
      const u = (f.W * (i + 0.5)) / k;
      f.box(u - 0.45, v.z1 - 0.45, u + 0.45, v.z1 + 0.15, 0.1, 0.18, acc);
    }
  });
  for (const v of V) {
    deck(s, v.F, v.p, v.z1, 0.5, m.wall, m.trim, m.roof);
    const on = V.filter(o => o !== v && Math.abs(o.z0 - v.z1) < 0.1),
      [a, b, e, f] = box4(v.p);
    if (on.length) {
      const [, y] = box4(on[0].p);
      if (y - b > 2.6) top(c, m, a + 0.5, b + 0.5, e - 0.5, y - 0.3, v.z1, 'plain', { density: 0.5, hut: 0 });
    } else if (v.z1 < top0 - 1) top(c, m, a + 0.5, b + 0.5, e - 0.5, f - 0.5, v.z1, 'plain', { density: 0.5, hut: 0 });
  }
  // Crowns
  let H = z;
  for (const v of V.filter(q => q.z1 > top0 - 0.1)) {
    const [a, b, e, f] = box4(v.p),
      x = (a + e) / 2,
      y = (b + f) / 2,
      q = Math.min(e - a, f - b) / 2;
    H = v.z1;
    const stack = (n, k0, dh, k = 0.74) => {
        let R = q * k0;
        for (let i = 0; i < n; i++) {
          const p =
              chamf || name === 'spire' || name === 'twins'
                ? cham(x - R, y - R, x + R, y + R, R * 0.4)
                : rect(x - R, y - R, x + R, y + R),
            F = ring(s, p);
          solid(s, m, p, H, H + dh);
          for (const u of F) {
            u.box(0, H, u.W, H + dh, -0.4, 0, m.wall);
            const l = Math.max(1, Math.round(u.W / 1.3));
            for (let j = 0; j < l; j++)
              u.box((u.W * (j + 0.3)) / l, H + 0.4, (u.W * (j + 0.7)) / l, H + dh - 0.5, 0, 0.07, i % 2 ? acc : dk);
          }
          deck(s, F, p, H + dh, 0.2, m.wall, acc, m.roof);
          H += dh;
          R *= k;
        }
        return R;
      },
      mast = l => {
        s.cyl(x, y, H, 0.6, H + l * 0.4, 0.3, 8, acc);
        s.cyl(x, y, H + l * 0.4, 0.16, H + l, 0.05, 5, m.metal);
        H += l;
      };
    if (name === 'spire') {
      let p = shrink(v.p, 0.5),
        i = 0;
      const steel = M('plain', r.pick([0xb8c0c0, 0x8ca898, 0xc8b078])),
        n = 6;
      for (; i < n; i++) {
        const k = 1 - 0.13 - i * 0.02,
          dh = 3 - i * 0.15,
          F = ring(s, p);
        solid(s, m, p, H, H + dh, 0.6);
        for (const u of F) {
          u.quad([0, H, 0], [u.W, H, 0], [u.W, H + dh * 0.5, 0], [0, H + dh * 0.5, 0], steel);
          const l = Math.max(1, Math.round(u.W / 2.4));
          for (let j = 0; j < l; j++) {
            const A = (u.W * j) / l,
              B = (u.W * (j + 1)) / l;
            u.tri([A, H + dh * 0.5, 0], [B, H + dh * 0.5, 0], [(A + B) / 2, H + dh, 0], steel);
            u.tri(
              [A + (B - A) * 0.2, H + 0.5, 0.05],
              [B - (B - A) * 0.2, H + 0.5, 0.05],
              [(A + B) / 2, H + dh * 0.85, 0.05],
              j % 2 ? m.lit : m.glass,
              r(),
            );
          }
        }
        const nx = cone(s, p, H + dh * 0.55, H + dh, steel, k);
        p = nx;
        H += dh;
      }
      cone(s, p, H, H + r.range(9, 15), steel, 0);
      H += 8;
      mast(9);
    } else if (name === 'copperhat' || name === 'civic') {
      const p =
          v.p.length > 4
            ? cham(x - q * 0.82, y - q * 0.82, x + q * 0.82, y + q * 0.82, q * 0.3)
            : rect(x - q * 0.82, y - q * 0.82, x + q * 0.82, y + q * 0.82),
        F = ring(s, p),
        h1 = r.range(3.4, 5);
      solid(s, m, p, H, H + h1);
      for (const u of F)
        skin(u, m, r, st, H, H + h1, 1, { bay: 2.2, w: 1.2, h: h1 - 1.2, sill: 0.4, arch: 1, ring: m.trim, rail: 0 });
      corn(F, H + h1 - 0.3, 0.7, m.trim, 0);
      H += h1 + 0.1;
      const k = r.pick(['pyramid', 'pyramid', 'step', 'dome']),
        P2 = shrink(p, -0.4),
        hh = q * r.range(1.4, 2.2);
      for (const [i, j] of v.p.length > 4 ? [] : v.p) {
        s.box(i - 0.7, j - 0.7, v.z1, i + 0.7, j + 0.7, v.z1 + 2.4, m.trim);
        s.cyl(i, j, v.z1 + 2.4, 0.8, v.z1 + 4.6, 0, 6, m.shingle);
      }
      if (k === 'step') {
        for (let i = 0; i < 6; i++) {
          const o = P2.map(([a, b]) => [x + (a - x) * (1 - 0.15 * i), y + (b - y) * (1 - 0.15 * i)]);
          prism(s, o, H, H + hh / 7, m.trim, m.trim);
          solid(s, m, o, H, H + hh / 7);
          H += hh / 7;
        }
      } else if (k === 'dome') {
        let R = q * 0.85;
        for (const [t, l] of [
          [0.96, 0.22],
          [0.82, 0.3],
          [0.56, 0.26],
          [0.2, 0.16],
        ]) {
          s.cyl(x, y, H, R, H + q * l * 1.3, q * 0.85 * t, 14, m.shingle, 0, m.trim);
          R = q * 0.85 * t;
          H += q * l * 1.3;
        }
      } else {
        const T = cone(s, P2, H, H + hh, m.shingle, 0.14);
        prism(s, T, H + hh, H + hh + 1.4, m.trim);
        H += hh + 1.4;
      }
      s.mass(x - q * 0.5, y - q * 0.5, v.z1, x + q * 0.5, y + q * 0.5, H - hh * 0.3);
      mast(r.range(3, 7));
    } else if (name === 'twins') {
      const R = stack(2, 0.74, 3.4, 0.72);
      const k = r.pick(['dome', 'cone', 'mast']);
      if (k === 'mast') mast(6);
      else {
        s.cyl(x, y, H, R * 1.25, H + 2.2, R * 1.2, 10, m.trim);
        s.cyl(x, y, H + 2.2, R * 1.4, H + (k === 'cone' ? 6 : 4), k === 'cone' ? 0 : R * 0.5, 10, m.copper);
        H += 6;
      }
    } else if (name === 'streamline') {
      top(c, m, a + 2, b + 2, e - 2, f - 1, H, 'aerials', { density: 0.8, ac: 0.8 });
      if (r.chance(0.6)) {
        const [u, t] = [c.flip ? a + 4 : e - 4, b + 3];
        s.box(u - 0.4, t - 2, g, u + 0.4, t + 1.5, H + 5, acc);
        for (let i = 0; i < 4; i++)
          for (const k of [-0.42, 0.4])
            s.box(u + k, t - 1.6, H + 0.4 + i * 1.1, u + k + 0.02, t + 1.1, H + 1.1 + i * 1.1, m.lit);
        H += 5;
      } else if (e - a > 12) letters(s, m, a + (e - a) * 0.25, e - (e - a) * 0.25, b + 2, H, 1.8, r());
    } else if (name === 'slab') {
      plant(c, m, x - q * 0.9, y - q * 0.55, x + q * 0.9, y + q * 0.55, H, 3.6, m.wall, acc);
      H += 4;
      if (r.chance(0.4)) mast(8);
    } else {
      const k = r.pick(['stack', 'stack', 'tank', 'hat']);
      if (k === 'stack') {
        stack(r.int(2, 4), 0.62, r.range(2.6, 3.6));
        if (r.chance(0.65)) mast(r.range(7, 13));
      } else if (k === 'hat') {
        stack(1, 0.8, 3.4);
        const p = shrink(cham(x - q * 0.8, y - q * 0.8, x + q * 0.8, y + q * 0.8, q * 0.3), -0.1);
        cone(s, p, H, H + q * 1.3, m.copper, 0.1);
        H += q * 1.3;
        mast(4);
      } else {
        stack(1, 0.75, 4.2);
        tank(s, x, y, H, m, 1.1);
        H += 7;
      }
    }
  }
  c.weeds(8);
  return H;
}

// ---------------------------------------------------------------- After 1950
const PALE = [0xc8c2ba, 0xd4d0c4, 0xb4aeaa, 0xc0b8a8],
  TINT = [0x1c3a50, 0x24485c, 0x2c4a48, 0x3a3028, 0x20282c, 0x34503c];
export const MODERN = {
  curtain: { min: 18, w: 2.2, built: [1952, 1974], hex: PALE, fl: [11, 22] },
  ribbon: { w: 2, built: [1949, 1968], hex: PALE, fl: [8, 18] },
  podium: { min: 18, w: 1.6, built: [1952, 1972], hex: PALE, fl: [10, 20] },
  piers: { w: 1.6, built: [1962, 1978], hex: [0xd8d4c8, 0xc8c2b4, 0xb8a890], fl: [12, 24] },
  brutal: { w: 1.7, built: [1964, 1980], hex: [0xa8a298, 0x9c948a, 0xb0a494, 0x94908a], fl: [7, 16] },
  drum: { w: 1.1, built: [1960, 1978], hex: PALE, fl: [11, 20] },
  mirror: { min: 21, w: 1.6, built: [1973, 1992], hex: PALE, fl: [11, 22] },
  pomo: { w: 1.6, built: [1982, 1996], wall: 'stone', hex: [0xc0a08c, 0xb89c88, 0xc8b8a0, 0xa89490], fl: [12, 22] },
  campus: { w: 1.4, built: [1955, 1986], wall: 'brick', hex: [0xa86a50, 0xc8b494, 0xb08c78], fl: [2, 5] },
};
for (const k of Object.values(MODERN)) {
  k.trim = [0xc8c6bc, 0xb6b4aa];
  k.wall ??= 'conc';
}
export function modern(s, r, W, D, st) {
  const c = begin(s, r, W, D, st, MODERN),
    { name, Y } = c;
  st = c.st;
  const m = c.mats(),
    M = m.M,
    tint = r.pick(name === 'mirror' ? [0x3c6c80, 0x4c7c80, 0x806040, 0x506870, 0x486c58] : TINT),
    gl = M('glass', tint, { refl: name === 'mirror' ? 0.5 : 0.32, occ: st.occ ?? 1 }),
    sp = M(
      'plain',
      r.pick([((tint >> 1) & 0x7f7f7f) + 0x101010, ((tint >> 1) & 0x7f7f7f) + 0x101010, 0x3c7c84, 0xb8c4c0, 0xb06848]),
    ),
    fin = M('plain', r.pick([0xb8bcbc, 0x54504c, 0xd0d0cc, 0x3c3834])),
    N = r.int(...Y.fl),
    fh = 3.6;
  P.ground(s, 0, 0, W, D, 'walk', r.pick([0xb0a898, 0xa89c94, 0xb8b0a8]));
  const pil = (F, z, sz = 0.7, mat = m.wall, bay = 5) => {
      for (const f of F) {
        const n = Math.max(1, Math.round(f.W / bay));
        for (let i = 0; i <= n; i++) {
          const u = Math.max(0, Math.min(f.W - sz, (f.W * i) / n - sz / 2));
          f.box(u, 0, u + sz, z, -sz, 0, mat);
        }
      }
    },
    lobby = (p, z) => {
      const q = shrink(p, 1.8),
        F = ring(s, q);
      solid(s, m, q, 0, z);
      for (const f of F)
        curtain(f, m, r, st, 0, z, 1, { bay: 2.4, sp: 0.1, glass: m.glass, spand: m.stone, metal: fin, fin: 0.06 });
    };
  const V = [],
    add = (p, z0, z1, k = {}) => {
      const v = { p, z0, z1, ...k };
      V.push(v);
      return v;
    },
    g = r.pick([4.8, 5.4, 6]);
  let H = 0,
    green = 1,
    x = W * r.range(0.07, 0.14),
    X = W - W * r.range(0.07, 0.14),
    y = D * r.range(0.1, 0.24),
    Yb = D * r.range(0.82, 0.93);
  const roof = (v, cap = fin, o = {}) => {
    deck(s, v.F, v.p, v.z1, 0.8, o.wall ?? m.wall, cap, m.roof);
    const [a, b, d, e] = box4(v.p),
      i = (d - a) * r.range(0.2, 0.3),
      j = (e - b) * r.range(0.2, 0.32),
      h = r.range(3, 5);
    H = Math.max(H, v.z1 + h);
    if (o.bare) return;
    plant(c, m, a + i, b + j, d - i, e - j, v.z1, h, o.box ?? m.wall, cap);
    for (let u = a + i + 0.5; u < d - i - 0.5; u += 0.9)
      s.box(u, b + j - 0.08, v.z1 + 0.7, u + 0.5, b + j, v.z1 + h - 0.6, m.dkmetal);
    const k = v.p.length > 4 ? 2 : 0.6;
    top(c, m, a + k, b + k, a + i - 0.2, e - k, v.z1, 'plain', { density: 1.6, ac: 1.8, hut: 0 });
    top(c, m, d - i + 0.2, b + k, d - k, e - k, v.z1, 'plain', { density: 1.6, ac: 1.8, hut: 0 });
    const q = r();
    if (q < 0.25) {
      s.cyl((a + d) / 2, (b + e) / 2, v.z1 + h, 0.3, v.z1 + h + 9, 0.06, 6, m.metal);
      H += 9;
    } else if (q < 0.4 && d - a > 14) letters(s, m, a + (d - a) * 0.3, d - (d - a) * 0.3, b + 1, v.z1 + 0.2, 1.8, q);
    else if (q < 0.55)
      for (let t = 0; t < 2; t++) {
        const u = a + i + 2 + t * 3.4;
        s.cyl(u, (b + e) / 2, v.z1 + h, 1.4, v.z1 + h + 1.8, 1.2, 12, m.metal, 0, m.dark);
      }
  };
  if (name === 'curtain' || name === 'podium') {
    const pod = name === 'podium',
      two = !pod && r.chance(0.25);
    let z = g;
    if (pod) {
      z = g + r.int(1, 2) * fh;
      const q = rect(0.3, 0.3, W - 0.3, D - 0.3),
        Fq = ring(s, q);
      if (r.chance(0.5)) {
        lobby(q, g);
        pil(Fq, g);
      } else {
        solid(s, m, q, 0, g);
        for (const f of Fq) shopfront(s, f, m, r, st, 0, g, { bay: 5, awn: 0 });
      }
      const v = add(q, g, z, { pod: 1 });
      green = 0;
      if (r.chance(0.5)) {
        const [a, b] = c.R2(W * 0.06, W * 0.4);
        x = a;
        X = b;
        y = D * 0.12;
        Yb = D * 0.9;
      } else {
        x = W * 0.14;
        X = W * 0.86;
        y = D * 0.3;
        Yb = D * 0.72;
      }
    } else {
      if (r.chance(0.45)) Yb = y + (Yb - y) * 0.72;
      const q = rect(x, y, X, Yb);
      lobby(q, g);
      pil(ring(s, q), g);
    }
    const lift = pod ? r.pick([0, 2.6]) : 0,
      zz = z + lift;
    if (lift) {
      solid(s, m, rect(x + 2, y + 2, X - 2, Yb - 2), z, zz);
      prism(s, rect(x + 1.6, y + 1.6, X - 1.6, Yb - 1.6), z, zz, m.glass);
      for (const [a, b] of rect(x + 0.4, y + 0.4, X - 0.4, Yb - 0.4))
        s.box(a - 0.35, b - 0.35, z, a + 0.35, b + 0.35, zz, m.wall);
    }
    if (two) {
      const e = (x + X) / 2;
      add(rect(x, y, e - 1.2, Yb - 3), g, g + N * fh);
      add(rect(e + 1.2, y + 3, X, Yb), g, g + Math.round(N * r.range(0.6, 0.9)) * fh);
      s.box(e - 1.3, y + 5, g, e + 1.3, Yb - 5, g + N * 0.55 * fh, m.wall);
    } else add(rect(x, y, X, Yb), zz, zz + N * fh);
    const blankEnd = r.chance(0.4),
      mech = N > 12 && r.chance(0.5) ? Math.round(N * 0.55) : -1,
      o = {
        bay: r.pick([1.5, 1.8, 2.4]),
        sp: r.pick([0.9, 1.1, 0.5]),
        glass: gl,
        spand: sp,
        metal: fin,
        fin: r.pick([0.1, 0.2, 0.3]),
      };
    massing(c, m, V, (f, v) => {
      const n = Math.round((v.z1 - v.z0) / fh);
      if (blankEnd && !v.pod && f.side % 2 && f.side < 4) {
        f.box(0, v.z0, f.W, v.z1, -0.3, 0, m.wall);
        for (let k = 1; k < n; k++) f.box(0, v.z0 + k * fh, f.W, v.z0 + k * fh + 0.1, 0, 0.03, m.concrete);
        return;
      }
      curtain(f, m, r, st, v.z0, v.z1, n, o);
      if (mech > 0 && !v.pod) f.box(0, v.z0 + mech * fh, f.W, v.z0 + (mech + 1) * fh, -0.1, 0.16, m.dkmetal);
      f.box(0, v.z0 - 0.35, f.W, v.z0 + 0.2, -0.3, 0.1, fin);
      f.box(0, v.z1 - 0.3, f.W, v.z1 + 0.1, -0.3, 0.12, fin);
    });
    for (const v of V)
      if (v.pod) {
        deck(s, v.F, v.p, v.z1, 0.6, m.wall, fin, m.roof);
        if (r.chance(0.6)) {
          const [a, b] = X < W * 0.5 ? [X + 1.5, W - 1.5] : x > W * 0.5 ? [1.5, x - 1.5] : [1.5, x - 0.5];
          if (b - a > 3) {
            P.ground(s, a, D * 0.15, b, D * 0.85, 'grass', 0x4c6a30, v.z1 + 0.05);
            for (let i = 0; i < 9; i++) {
              s.push(0, 0, v.z1);
              P.shrub(s, r, r.range(a + 0.5, b - 0.5), D * r.range(0.2, 0.8), r.range(0.7, 1.1));
              s.pop();
            }
          }
        } else if (X < W * 0.5) top(c, m, X + 1, 1.2, W - 1.2, D - 1.2, v.z1, 'plain', { density: 1, ac: 1 });
      } else roof(v, fin);
  } else if (name === 'ribbon') {
    const L = r.chance(0.45),
      p = L
        ? (() => {
            const [a, b] = c.R2(0.5, W * 0.44);
            return rect(a, 0.5, b, D - 0.5);
          })()
        : rect(x, y, X, y + (Yb - y) * r.range(0.62, 1)),
      v = add(p, 0, g + N * fh);
    if (L) {
      const [a, b] = c.R2(W * 0.44, W - 0.5);
      add(rect(a, D * 0.4, b, D - 0.5), 0, g + r.int(2, 4) * fh);
    }
    const wallEnd = r.chance(0.6),
      brise = r.chance(0.35),
      t = r.pick([0.02, 0.16]),
      core = M(r.pick(['brick', 'conc', 'plain']), r.pick([0x9c6450, 0xa8a49c, 0x3c6870, 0xb89468]));
    massing(c, m, V, (f, q) => {
      const n = Math.round((q.z1 - g) / fh);
      if (f.side % 2 && wallEnd) {
        f.box(0, 0, f.W, q.z1, -0.35, 0.02, core);
        return;
      }
      if (f.side === 0) shopfront(s, f, { ...m, stone: core }, r, st, 0, g, { bay: 5.5, awn: 0 });
      else skin(f, m, r, st, 0, g, 1, { bay: 4, w: 2.6, h: 2.2, sill: 1.6 });
      skin(f, m, r, st, g, q.z1, n, {
        bay: 1.75,
        gap: 0.16,
        w: 9,
        h: 1.8,
        sill: 1.05,
        edge: 0.25,
        spD: 0,
        frame: fin,
        div: 1,
        rail: 0,
        ac: 1,
      });
      for (let k = 0; k <= n; k++) f.box(0, g + k * fh - 0.1, f.W, g + k * fh + 0.14, 0, brise ? 0.9 : t, m.trim);
      if (brise)
        for (let u = 0; u <= f.W; u += f.W / Math.round(f.W / 5))
          f.box(Math.max(0, u - 0.1), g, Math.min(f.W, u + 0.1), q.z1, 0, 0.88, m.trim);
    });
    for (const q of V)
      if (q === v) roof(q, m.trim, { box: core });
      else {
        deck(s, q.F, q.p, q.z1, 0.6, m.wall, m.trim, m.roof);
        const [a, b, d, e] = box4(q.p);
        top(c, m, a + 0.6, b + 0.6, d - 0.6, e - 0.6, q.z1, r.pick(['plain', 'garden']), { density: 1, ac: 1, hut: 0 });
      }
  } else if (name === 'piers') {
    const p = r.chance(0.4) ? cham(x, y, X, Yb, 2.2) : rect(x, y, X, Yb),
      gg = g + 2,
      v = add(p, gg, gg + N * fh, { deep: 0.7 }),
      pw = r.pick([0.55, 0.75]),
      bay = r.pick([1.6, 2, 2.6]);
    lobby(p, gg);
    massing(c, m, V, f => {
      const o = {
          bay,
          w: bay - pw,
          gap: pw,
          h: 2.7,
          sill: 0.45,
          spD: -0.3,
          t: 0.45,
          edge: 0.3,
          spand: sp,
          glass: gl,
          div: 0,
          rail: 0,
          ac: 0,
          fin: { d: 0.3, w: pw, up: 0.8 },
        },
        { N: n, bw, e } = skin(f, m, r, st, gg, v.z1 - 1.4, N, o);
      f.box(0, v.z1 - 1.4, f.W, v.z1, -0.3, 0.3, m.wall);
      const k = Math.max(1, Math.round(n / 3));
      if (n)
        for (let i = 0; i <= k; i++) {
          const u = Math.max(0.35, Math.min(f.W - 0.35, (f.W * i) / k));
          f.box(u - 0.35, 0, u + 0.35, gg, -0.7, 0.3, m.wall);
          if (i < k) {
            const u1 = Math.min(f.W - 0.35, (f.W * (i + 1)) / k),
              a = u + 0.35,
              b = u1 - 0.35,
              c0 = (a + b) / 2,
              R = (b - a) / 2,
              HH = Math.min(R, 1.8),
              q = t => [c0 - cos((t / 6) * Math.PI) * R, gg - 0.1 - HH + sin((t / 6) * Math.PI) * HH, 0.2];
            for (let t = 0; t < 6; t++) f.tri([t < 3 ? a : b, gg, 0.2], q(t), q(t + 1), m.wall);
          }
        }
    });
    roof(v, m.trim);
  } else if (name === 'brutal') {
    const p = rect(x + 1.5, y + 1.5, X - 1.5, Yb - 1),
      up = r.chance(0.5),
      v = add(p, g, g + N * fh),
      deep = r.pick([0.8, 1.1]),
      bay = r.pick([3, 3.8, 4.6]);
    lobby(shrink(p, -0.8), g);
    const cores = r.pick([
      [
        [0, 0.3],
        [1, 0.6],
      ],
      [[1, 0.25]],
      [
        [0, 0.55],
        [1, 0.2],
      ],
    ]);
    massing(c, m, V, f => {
      f.box(0, g - 0.2, f.W, g + 0.2, -0.3, deep, m.wall);
      if (!v.first) pil(v.F, g, 1.1, m.wall, 6);
      v.first = 1;
      for (let k = 0; k < N; k++) {
        const q = g + k * fh;
        f.box(0, q, f.W, q + (k % 4 === 3 ? 1.4 : 0.95), -0.3, deep, m.wall);
        f.quad([0, q + 0.95, -0.2], [f.W, q + 0.95, -0.2], [f.W, q + fh, -0.2], [0, q + fh, -0.2], m.glass, r());
        if (st.roll.chance(st.boarded || 0)) f.box(f.W * 0.3, q + 1, f.W * 0.7, q + fh, -0.2, -0.1, m.board, 0.5);
      }
      const n = Math.max(1, Math.round(f.W / bay));
      for (let i = 0; i <= n; i++) {
        const u = Math.max(0.25, Math.min(f.W - 0.25, (f.W * i) / n));
        f.box(u - 0.25, g, u + 0.25, v.z1, -0.3, deep + 0.1, m.wall);
      }
      f.box(0, v.z1 - 0.2, f.W, v.z1 + (up ? 3.4 : 1), -0.3, deep + (up ? 0.7 : 0.15), m.wall);
    });
    const zt = v.z1 + (up ? 3.4 : 1);
    prism(s, shrink(p, 0.2), v.z1 - 0.2, zt - 0.7, m.dark, m.roof);
    {
      const [a, b, d, e] = box4(p);
      top(c, m, a + 1, b + 1, d - 1, e - 1, zt - 0.7, 'plain', { density: 1, ac: 1.6 });
    }
    for (const [q, t] of cores) {
      const a = q ? X - 2 : x - 0.9,
        y1 = y + (Yb - y) * t,
        zz = zt + r.range(1.5, 4);
      s.box(a, y1, 0, a + 2.9, y1 + 5, zz, m.wall, 0, m.roof);
      curb(s, a, y1, a + 2.9, y1 + 5, zz, 0.3, m.wall, 0.3, 0);
      s.mass(a, y1, 0, a + 2.9, y1 + 5, zz);
      for (let z = 6; z < zz - 2; z += fh) s.box(a + 1.2, y1 - 0.04, z, a + 1.7, y1, z + 2.2, m.dark);
      H = Math.max(H, zz);
    }
    if (r.chance(0.6)) {
      const bx = c.flip ? x : X - 7;
      s.box(bx, 0.6, 0, bx + 7, y + 2, 3.6, m.wall, 0, m.roof);
      curb(s, bx, 0.6, bx + 7, y + 2, 3.6, 0.4, m.wall, 0.3, 0);
      s.box(bx + 0.8, 0.55, 0.6, bx + 6.2, 0.6, 2.8, m.glass, 0.4);
      s.mass(bx, 0.6, 0, bx + 7, y + 2, 3.6);
    }
  } else if (name === 'drum') {
    const R = Math.min(W, D) / 2 - r.range(1.6, 3.4),
      cx = W / 2,
      cy = D / 2 + 0.5,
      k = r.pick(['bands', 'fins', 'petals']),
      n = 24,
      p = circle(cx, cy, R, n),
      v = add(p, g, g + N * fh);
    {
      const q = circle(cx, cy, R * 0.72, 16);
      solid(s, m, q, 0, g);
      prism(s, q, 0, g, m.glass);
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * 6.2832;
        s.cyl(cx + cos(t) * (R - 0.7), cy + sin(t) * (R - 0.7), 0, 0.4, g, 0.4, 7, m.wall);
      }
    }
    massing(c, m, V, f => {
      for (let i = 0; i < N; i++) {
        const q = g + i * fh;
        f.box(-0.02, q, f.W + 0.02, q + 1.05, -0.3, k === 'bands' ? 0.12 : 0, m.wall);
        f.quad(
          [0, q + 1.05, -0.15],
          [f.W, q + 1.05, -0.15],
          [f.W, q + fh, -0.15],
          [0, q + fh, -0.15],
          st.roll.chance((st.boarded || 0) * 0.7) ? m.board : gl,
          r(),
        );
      }
      f.box(0, v.z1 - 0.4, f.W, v.z1 + 0.1, -0.3, 0.1, m.wall);
      if (k === 'fins') f.box(-0.14, g, 0.14, v.z1 + 1, -0.2, 0.5, m.wall);
      else f.box(-0.06, g, 0.06, v.z1, -0.2, 0.02, fin);
    });
    if (k === 'petals')
      for (let i = 0; i < 12; i++) {
        const t = ((i + 0.5) / 12) * 6.2832,
          bx = cx + cos(t) * R,
          by = cy + sin(t) * R;
        for (let j = 0; j < N; j++) {
          s.cyl(bx, by, g + j * fh - 0.1, 1.75, g + j * fh + 0.12, 1.75, 9, m.wall);
          s.cyl(bx, by, g + j * fh + 0.12, 1.75, g + j * fh + 0.95, 1.75, 9, m.trim, 0, m.concrete);
        }
      }
    deck(s, v.F, p, v.z1, 0.8, m.wall, fin, m.roof);
    const h = r.range(3, 5);
    prism(s, circle(cx, cy, R * 0.5, 14), v.z1, v.z1 + h, m.wall, m.roof);
    s.mass(cx - R * 0.4, cy - R * 0.4, v.z1, cx + R * 0.4, cy + R * 0.4, v.z1 + h);
    if (r.chance(0.4)) {
      s.cyl(cx, cy, v.z1 + h, R * 0.8, v.z1 + h + 1.6, R * 0.8, 18, gl, 0.4, m.roof);
    }
    H = v.z1 + h + 2;
  } else if (name === 'mirror') {
    const k = r.pick(['cham', 'step', 'slope', 'notch', 'round']),
      cut = r.range(4, 7),
      z0 = 0,
      h = 4 + N * fh,
      p =
        k === 'cham'
          ? cham(x, y, X, Yb, cut)
          : k === 'round'
            ? round(x, y, X, Yb, cut, c.flip ? [1, 0, 1, 0] : [0, 1, 0, 1], 5)
            : rect(x, y, X, Yb);
    if (k === 'step') {
      const w = X - x;
      for (let i = 0; i < 3; i++) {
        const [a, b] = c.R2(x + (w * i) / 3, x + (w * (i + 1)) / 3);
        add(rect(a, y + i * 2.2, b, Yb), 0, h - Math.round(N * 0.22 * (2 - i)) * fh);
      }
    } else if (k === 'notch') {
      const e = 4;
      add(rect(x + e, y, X - e, Yb), 0, h);
      add(rect(x, y + e, x + e, Yb - e), 0, h - 2 * fh);
      add(rect(X - e, y + e, X, Yb - e), 0, h - 2 * fh);
    } else add(p, 0, h);
    const o = { bay: 1.7, sp: 0.06, glass: gl, spand: gl, metal: fin, fin: 0.03, bars: r.chance(0.5) ? 1 : 0 },
      band = r.chance(0.4);
    massing(c, m, V, (f, v) => {
      const n = Math.round(v.z1 / fh);
      curtain(f, m, r, st, 0, v.z1, n, o);
      if (band)
        for (let q = 1; q < n; q++) f.box(0, (q * v.z1) / n - 0.45, f.W, (q * v.z1) / n + 0.45, -0.1, 0.05, m.trim);
      f.box(0, 0, f.W, 0.5, -0.2, 0.1, m.stone);
      if (f.side === 0) f.box(f.W / 2 - 2.2, 0, f.W / 2 + 2.2, 4, 0, 0.3, fin);
    });
    if (k === 'slope') {
      const v = V[0],
        up = r.range(6, 11),
        F2 = [
          [x, y, h],
          [X, y, h],
          [X, Yb, h + up],
          [x, Yb, h + up],
        ];
      s.quad(...F2, gl, 0.3);
      for (let i = 1; i < 9; i++)
        P.beam(s, [x + ((X - x) * i) / 9, y, h + 0.05], [x + ((X - x) * i) / 9, Yb, h + up + 0.05], 0.14, 0.1, fin);
      for (const u of [x, X]) s.tri([u, y, h], [u, Yb, h], [u, Yb, h + up], gl, 0.5);
      s.quad([X, Yb, h], [x, Yb, h], [x, Yb, h + up], [X, Yb, h + up], gl, 0.6);
      s.mass(x, y + (Yb - y) * 0.5, h, X, Yb, h + up * 0.5);
      H = h + up;
    } else
      for (const v of V) {
        const [a, b, d, e] = box4(v.p);
        if ((d - a) * (e - b) > 90) roof(v, fin);
        else {
          deck(s, v.F, v.p, v.z1, 0.8, gl, fin, m.roof);
          top(c, m, a + 0.5, b + 0.5, d - 0.5, e - 0.5, v.z1, 'plain', { density: 1, ac: 1.5, hut: 0 });
        }
      }
  } else if (name === 'pomo') {
    const b0 = r.int(2, 4),
      zb = g + b0 * fh,
      h = zb + N * fh,
      two = M('stone', r.pick([0x8c6c60, 0x6c7470, 0x7c5c54, 0xd0c4b0])),
      k = r.pick(['pediment', 'barrel', 'pyramid', 'notch']),
      rh = r.pick([0x5c8c80, 0xb8604c, 0x3c5c78]),
      rose = M('plain', rh),
      seam = M('corr', rh, { age: Math.min(0.45, st.age), old: 0 });
    add(rect(0.4, 0.4, W - 0.4, D - 0.4), 0, zb, { low: 1 });
    x = W * 0.16;
    X = W * 0.84;
    y = D * 0.1;
    Yb = D * 0.84;
    const v = add(k === 'notch' ? cham(x, y, X, Yb, 3) : rect(x, y, X, Yb), zb, h, { deep: 1 });
    massing(c, m, V, (f, q) => {
      let z = q.z0;
      if (!z) {
        shopfront(s, f, { ...m, stone: two }, r, st, 0, g, { bay: 6, awn: 0 });
        z = g;
      }
      const n = Math.round((q.z1 - z) / fh),
        w = f.W;
      if (q.low)
        skin(f, m, r, st, z, q.z1, n, { bay: 3, w: 1.6, h: 1.6, sill: 1, wall: two, rail: 0.5, div: 2, frame: rose });
      else {
        const e = Math.min(5, w * 0.24);
        f.box(0, z, 0.01, q.z1, -0.3, 0, m.wall);
        const S = face(s, f.at(0, 0, 0).slice(0, 2), f.at(e, 0, 0).slice(0, 2), 0, 0, f.side),
          C = face(s, f.at(e, 0, -0.4).slice(0, 2), f.at(w - e, 0, -0.4).slice(0, 2), 0, 0, f.side),
          T = face(s, f.at(w - e, 0, 0).slice(0, 2), f.at(w, 0, 0).slice(0, 2), 0, 0, f.side);
        if (w < 9) skin(f, m, r, st, z, q.z1, n, { bay: 2.2, w: 1.3, h: 1.5, sill: 1, rail: 0.5 });
        else {
          for (const u of [S, T])
            skin(u, m, r, st, z, q.z1, n, { bay: 2.2, w: 1.3, h: 1.5, sill: 1, rail: 0.5, div: 2, frame: rose });
          curtain(C, m, r, st, z, q.z1 - 1.2, n, { bay: 1.8, sp: 0.9, glass: gl, spand: two, metal: rose, fin: 0.1 });
          f.box(e, q.z1 - 1.2, w - e, q.z1, -0.7, 0, m.wall);
          for (const u of [e, w - e]) f.box(u - 0.3, z, u + 0.3, q.z1, -0.6, 0.12, two);
        }
      }
      mold([f], q.z1 - 0.3, 0.5, 0.3, two);
    });
    deck(s, V[0].F, V[0].p, zb, 0.6, two, m.trim, m.roof);
    deck(s, v.F, v.p, h, 0.8, m.wall, two, m.roof);
    const w = X - x,
      up = r.range(4, 6.5);
    H = h + up;
    if (k === 'pediment') {
      gable(s, x + 1, y + 0.4, X - 1, Yb - 0.4, h + 0.5, up, 'y', seam, m.wall, 0.3, 0.3);
      s.cyl(W / 2, y + 0.1, h + up * 0.4, 1.1, h + up * 0.4 + 0.01, 1.1, 12, m.glass);
      const f = face(s, [x, y + 0.4], [X, y + 0.4]);
      f.box(w / 2 - 1.1, h + 0.8, w / 2 + 1.1, h + up * 0.62, 0, 0.1, m.glass, 0.4);
      s.mass(x + 1, y, h, X - 1, Yb, h + up * 0.5);
    } else if (k === 'barrel') {
      barrel(s, x + 1.5, y + 0.6, X - 1.5, Yb - 0.6, h + 0.4, up, 'y', seam, two, 0.2, 12);
      s.mass(x + 2, y, h, X - 2, Yb, h + up * 0.6);
    } else {
      const p = shrink(v.p, 2.2),
        F = ring(s, p);
      solid(s, m, p, h, h + fh);
      for (const f of F) skin(f, m, r, st, h, h + fh, 1, { bay: 2.4, w: 1.5, h: 2.2, sill: 0.7, wall: two });
      deck(s, F, p, h + fh, 0.3, two, m.trim, m.roof);
      cone(s, shrink(p, k === 'notch' ? 1 : -0.2), h + fh + 0.3, h + fh + up + 3, seam, 0.06);
      H = h + fh + up + 3;
    }
  } else {
    // campus: low offices among lawns and parking
    green = 0;
    c.lawn(0, 0, W, D, 0x4c6a34, 0.025);
    const U = r.pick(['bar', 'L', 'court']),
      z = N * fh + 0.6,
      dp = Math.min(D * 0.5, 12),
      pave = P.ground;
    if (U === 'court') {
      add(rect(1, 3, W - 1, 3 + dp * 0.7), 0, z);
      add(rect(1, 3 + dp * 0.7, 1 + dp * 0.7, D - 1.5), 0, z - (N > 2 ? fh : 0));
      add(rect(W - 1 - dp * 0.7, 3 + dp * 0.7, W - 1, D - 1.5), 0, z);
    } else {
      add(rect(1.2, 3.4, W - 1.2, 3.4 + dp), 0, z);
      if (U === 'L') {
        const [a, b] = c.R2(1.2, W * 0.42);
        add(rect(a, 3.4 + dp, b, D - 1), 0, Math.max(fh + 0.6, z - fh));
      }
    }
    const strips = r.chance(0.5),
      core = M(r.pick(['conc', 'plain']), r.pick([0xc8c2ba, 0x3c6870, 0xb89468]));
    massing(c, m, V, (f, v) => {
      const n = Math.max(1, Math.round(v.z1 / fh));
      skin(
        f,
        m,
        r,
        st,
        0,
        v.z1,
        n,
        strips
          ? { bay: 1.8, gap: 0.2, w: 9, h: 1.6, sill: 1, edge: 0.3, frame: fin, rail: 0 }
          : {
              bay: 3,
              w: 1.9,
              h: 1.8,
              sill: 0.9,
              spD: -0.2,
              spand: sp,
              frame: fin,
              rail: 0,
              div: 2,
              fin: { d: 0.3, w: 0.5, mat: core },
            },
      );
      f.box(0, v.z1 - 0.4, f.W, v.z1 + 0.1, 0, 0.14, m.trim);
      c.climb(f, v.z1);
    });
    for (const v of V) {
      deck(s, v.F, v.p, v.z1, 0.6, m.wall, m.trim, m.roof);
      const [a, b, d, e] = box4(v.p);
      top(c, m, a + 0.5, b + 0.5, d - 0.5, e - 0.5, v.z1, r.pick(['plain', 'plain', 'garden']), {
        density: 1.4,
        ac: 1.5,
        hut: 0,
      });
    }
    const u = W * r.range(0.3, 0.7);
    s.box(u - 2.4, 1.2, 0, u + 2.4, 3.6, 0.1, m.concrete);
    s.box(u - 2.4, 0.8, 3, u + 2.4, 3.6, 3.35, core);
    for (const e of [-2.1, 2.1]) s.box(u + e - 0.12, 1, 0, u + e + 0.12, 1.24, 3, m.metal);
    s.box(u - 2.6, 3.1, 0, u + 2.6, U === 'court' ? 5 : 6, z + 2.4, core, 0, m.roof);
    s.mass(u - 2.6, 3.1, 0, u + 2.6, 6, z + 2.4);
    s.box(u - 1.6, 3.05, 0.1, u + 1.6, 3.1, z + 1.2, gl, 0.4);
    P.ground(s, u - 1.2, 0, u + 1.2, 3, 'walk', 0xb0a898, 0.04);
    if (U !== 'court') {
      const [a, b] = U === 'L' ? c.R2(W * 0.42 + 0.6, W - 0.6) : [1, W - 1];
      c.pave(a, 3.9 + dp, b, D - 0.4, 'road', 0.04);
      for (let q = a + 1.6; q < b - 1; q += 2.7) c.car(q, D - 3, 1);
    }
    for (let i = 0; i < 4; i++) c.tree(2 + (i * (W - 4)) / 3, 1.3, 0.55, 8, ['round', 'column'], [0, -0.4]);
    if (U === 'court') {
      c.tree(W / 2, D * 0.72, 0.9, 12);
      c.tree(W / 2 - 3, D * 0.85, 0.7, 11);
    }
    H = z + 3;
  }
  if (green && y > 3) {
    // plaza: lawn, pool or trees in a grid
    const k = r.pick(['lawn', 'pool', 'grove', 'art']),
      y1 = Math.max(1.6, y - 1.2);
    if (k === 'lawn') {
      c.lawn(1.5, 1, W * 0.42, y1, 0x4c6a30, 0.06);
      for (let i = 0; i < 6; i++) P.shrub(s, r, 2 + r() * W * 0.35, y1 - 0.5, 0.8);
    }
    if (k === 'pool') {
      s.box(W * 0.58, 1, 0, W - 1.6, y1, 0.4, m.stone);
      s.quad(
        [W * 0.58 + 0.3, 1.3, 0.42],
        [W - 1.9, 1.3, 0.42],
        [W - 1.9, y1 - 0.3, 0.42],
        [W * 0.58 + 0.3, y1 - 0.3, 0.42],
        c.vac ? M('dirt', 0x5a5444) : M('glass', 0x3c6c78, { refl: 0.3 }),
        0.1,
      );
    }
    if (k === 'art') {
      const a = M('plain', r.pick([0xb83c30, 0xd8a838, 0x3c3a3a]));
      P.beam(s, [W * 0.2, y1 * 0.6, 0], [W * 0.2 + 2.4, y1 * 0.6, 4.6], 0.7, 0.7, a);
      P.beam(s, [W * 0.2 + 3.4, y1 * 0.6, 0], [W * 0.2 + 1.4, y1 * 0.6, 5.4], 0.6, 0.6, a);
    }
    for (let i = 0; i < (k === 'grove' ? 6 : 3); i++)
      c.tree(2.5 + i * W * (k === 'grove' ? 0.15 : 0.12), y1 * 0.5, 0.55, 8, ['round', 'vase'], [0, -0.4]);
  }
  if (r.chance(0.3) && green && y > 2) {
    const f = [W * 0.5, 1];
    for (const e of [-2, 0, 2]) s.cyl(f[0] + e, f[1], 0, 0.07, 8, 0.04, 5, m.metal);
  }
  c.weeds(12);
  return H + 4;
}
