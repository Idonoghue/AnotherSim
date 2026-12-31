// What grows where, and what bare ground looks like. One set of rules drives both the colour of the ground and the
// plants on it.
// Six habitats blend into each other: streamside, damp hollow, meadow, dry slope, scrub and wood, plus rock where it is
// steep. A climate changes their colours and plants.
import { rng, Scene } from './core.mjs';
import { shade, srgb, noise, fbm } from './shade.mjs';
import { grown, hedge } from './plants.mjs';
import * as P from './parts.mjs';
const cl = x => (x < 0 ? 0 : x > 1 ? 1 : x),
  sm = t => {
    t = cl(t);
    return t * t * (3 - 2 * t);
  },
  h2 = (x, y, k = 0) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + 7, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
const C = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map(srgb) : srgb(v)]));
export const CLIMATES = {
  temperate: {
    name: 'Mild and wet',
    dry: 0,
    soil: C({
      lush: 0x435030,
      meadow: 0x5f613c,
      dry: 0x827850,
      scrub: 0x56592f,
      floor: 0x43371f,
      moss: 0x3d4829,
      mud: 0x4b3e2a,
      rock: 0x857f72,
      earth: 0x6b5539,
      flower: [0xd9c64a, 0xe6e2d4, 0x9a6cae, 0xc85a4a],
    }),
    trees: {
      wood: [
        ['round', 6, 8, 15, 0x4a5e32],
        ['vase', 3, 9, 16],
        ['conifer', 1.4, 9, 17],
      ],
      stream: [
        ['vase', 3, 7, 12, 0x7c8c46],
        ['round', 2, 6, 10],
      ],
      open: [
        ['round', 4, 6, 12, 0x53662f],
        ['vase', 2, 6, 11],
      ],
    },
    shrub: [0x4a6428, 0x3e5a2a, 0x5c7030],
    gorse: 0xb8a030,
    wood: 1,
  },
  dry: {
    name: 'Hot, dry summers',
    dry: 0.34,
    soil: C({
      lush: 0x5e6040,
      meadow: 0x83795a,
      dry: 0x9c8c68,
      scrub: 0x736a4c,
      floor: 0x755b36,
      moss: 0x625c3c,
      mud: 0x7a6242,
      rock: 0xb09a7c,
      earth: 0x977558,
      flower: [0xe08a30, 0xdcc848, 0xd8b0a0, 0xe0d8b8],
    }),
    trees: {
      wood: [
        ['round', 6, 5, 9, 0x56602f],
        ['column', 0.8, 7, 12],
        ['conifer', 0.8, 8, 13, 0x4c5a34],
      ],
      stream: [
        ['vase', 3, 7, 12, 0x6f7f3c],
        ['palm', 0.5, 7, 11],
      ],
      open: [
        ['round', 5, 4.5, 8, 0x59622f],
        ['column', 0.7, 6, 11],
      ],
    },
    shrub: [0x6a6c3a, 0x5a5f34, 0x7c7644],
    gorse: 0xc89838,
    wood: 0.62,
  },
  north: {
    name: 'Cool uplands',
    dry: -0.08,
    soil: C({
      lush: 0x3c4a33,
      meadow: 0x59603f,
      dry: 0x7d7650,
      scrub: 0x5f4348,
      floor: 0x382f20,
      moss: 0x48523a,
      mud: 0x352c22,
      rock: 0x75726a,
      earth: 0x50443a,
      flower: [0xa65c98, 0xe4e0d6, 0xd8c860, 0x8c6cb0],
    }),
    trees: {
      wood: [
        ['conifer', 8, 9, 18],
        ['column', 1.6, 7, 12, 0x7c8848],
      ],
      stream: [
        ['column', 3, 6, 11, 0x808c4c],
        ['conifer', 1, 7, 12],
      ],
      open: [
        ['conifer', 4, 6, 13],
        ['column', 2, 6, 10, 0x7c8848],
      ],
    },
    shrub: [0x46543a, 0x5c4448, 0x4e5c34],
    gorse: 0x8c5078,
    wood: 1.1,
  },
};
// B: { climate, wet, wood, town (rasters with x0, y0, c, nx, ny, a), codes }. Works the same in the tracer's workers
// and in the planter.
export function habitat(B) {
  const read = (r, x, y) => {
      x = (x - r.x0) / r.c;
      y = (y - r.y0) / r.c;
      x = x < 0 ? 0 : x > r.nx - 1.001 ? r.nx - 1.001 : x;
      y = y < 0 ? 0 : y > r.ny - 1.001 ? r.ny - 1.001 : y;
      const i = x | 0,
        j = y | 0,
        u = x - i,
        v = y - j,
        k = j * r.nx + i,
        a = r.a;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + r.nx] * (1 - u) + a[k + r.nx + 1] * u) * v;
    },
    K = CLIMATES[B.climate],
    H = { wet: 0, dry: 0, scrub: 0, wood: 0, rock: 0, bank: 0, worn: 0, flower: 0 };
  // gx, gy: slope of the ground. Ground that rises to the north faces the sun and dries out.
  return (x, y, gx, gy, bd) => {
    const big = fbm(x * 0.0065 + 11, y * 0.0065, 95),
      mid = fbm(x * 0.024, y * 0.024, 96),
      steep = Math.hypot(gx, gy),
      w0 = read(B.wet, x, y);
    H.wet = cl(w0 + (mid - 0.5) * 0.7 - K.dry);
    H.wood = cl((read(B.wood, x, y) * K.wood + (mid - 0.5) * 0.35 - 0.36) * 3);
    H.dry = cl(0.28 + K.dry + gy * 1.5 + (big - 0.5) * 2.4 + (mid - 0.5) * 0.9 - H.wet * 1.1 + steep * 0.5);
    H.scrub =
      cl((fbm(x * 0.017 + 60, y * 0.017, 97) - 0.5 + 0.16 * H.dry + 0.1 * steep) * 9) *
      (1 - H.wet * 0.8) *
      (1 - H.wood * 0.7);
    H.rock = cl((steep - 0.42 + (fbm(x * 0.07, y * 0.07, 98) - 0.5) * 0.7) * 3);
    H.bank = cl(1 - (bd - 1.4) / (2.2 + 3.4 * mid));
    H.worn = sm(1 - read(B.town, x, y) / 9) * cl(0.2 + mid);
    H.flower = cl((fbm(x * 0.035, y * 0.035, 99) - 0.56) * 9) * (1 - H.wood) * (1 - H.scrub * 0.6);
    return H;
  };
}
const lerp3 = (A, b, t) => {
    if (t <= 0) return;
    for (let k = 0; k < 3; k++) A[k] += (b[k] - A[k]) * t;
  },
  mat = (type, hex, x = {}) => ({ type, c: srgb(hex), org: [0, 0, 0], age: 0.2, ...x });
export const YARD = {
  lawn: 10,
  earth: 11,
  paved: 12,
  beds: 13,
  asphalt: 14,
  allotment: 15,
  rough: 16,
  setts: 17,
  gravel: 18,
  planting: 19,
};
const G = {
  paved: mat('walk', 0x98908a, { age: 0.5 }),
  asphalt: mat('road', 0x5b5955),
  setts: mat('road', 0x6a6158),
  gravel: mat('dirt', 0x968a74),
  wall: mat('stone', 0x8d8272, { age: 0.5 }),
  line: srgb(0xa8a29a),
};
// The painter: fills A with the colour of any ground that isn't street, path or water.
// Edges are never ruled lines: which use a point belongs to is looked up a little to one side, by a wobble plus a fine
// scatter, so neighbours fray into each other.
// Lawns and soil mix over about a metre, paving over a hand's breadth.
const HARD = k => k === YARD.paved || k === YARD.asphalt || k === YARD.setts || k >= 20;
export function natural(g) {
  const B = g.bio,
    K = CLIMATES[B.climate],
    S = K.soil,
    hab = habitat(B),
    Z = B.uses,
    F = B.foot,
    tmp = new Float64Array(5),
    pal = B.pal.map(m => ({ type: m.type, c: m.c, org: [0, 0, 0], age: 0.35 })),
    use = (x, y) => {
      const i = Math.floor(x * Z.q),
        j = Math.floor(y * Z.q);
      return i < 0 || j < 0 || i >= Z.nx || j >= Z.ny ? 0 : Z.a[j * Z.nx + i];
    },
    green = (A, c, x, y, lo = 0.6) => {
      const k = lo + 0.55 * fbm(x * 0.9, y * 0.9, 3) + 0.34 * (h2(Math.floor(x * 5), Math.floor(y * 5), 2) - 0.4);
      for (let i = 0; i < 3; i++) A[i] = c[i] * k;
    };
  const wall = (x, y) => {
    if (x < 0 || y < 0 || x >= F.nx - 1 || y >= F.ny - 1) return 14;
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      k = j * F.nx + i;
    return (F.a[k] * (1 - u) + F.a[k + 1] * u) * (1 - v) + (F.a[k + F.nx] * (1 - u) + F.a[k + F.nx + 1] * u) * v;
  };
  const paint = (x, y, pz, n, bd, edge, O, A) => {
    const gx = -n[0] / n[2],
      gy = -n[1] / n[2],
      H = hab(x, y, gx, gy, bd),
      fa = h2(Math.floor(x * 9), Math.floor(y * 9), 63) - 0.5,
      fb = h2(Math.floor(x * 9), Math.floor(y * 9), 64) - 0.5,
      jx = (noise(x * 1.1, y * 1.1, 3) - 0.5) * 1.3 + fa * 0.9,
      jy = (noise(x * 1.1, y * 1.1, 7) - 0.5) * 1.3 + fb * 0.9;
    let k = use(x, y);
    const k1 = use(x + jx * 0.3, y + jy * 0.3);
    if (HARD(k1) !== HARD(k)) k = k1;
    else if (!HARD(k)) {
      const k2 = use(x + jx, y + jy);
      if (!HARD(k2)) k = k2;
    }
    const put = m => shade(m, x, y, 0, 0, 0, 1, 0, O, A),
      wd = wall(x, y),
      weeds = t => {
        if (t > 0) {
          green(tmp, S.moss, x, y, 0.55);
          lerp3(A, tmp, t);
        }
      },
      close = () => {
        if (HARD(k)) {
          if (!HARD(use(x + jx * 1.1, y + jy * 1.1))) weeds(0.5);
          const d = 1 - 0.24 * cl(1 - wd / 0.7);
          for (let i = 0; i < 3; i++) A[i] *= d;
          return;
        }
        lerp3(A, S.earth, 0.72 * cl((1.05 - wd) * 1.3 + fa * 0.5) * cl(0.35 + 1.1 * noise(x * 0.7, y * 0.7, 43)));
        lerp3(A, S.earth, 0.7 * cl(1 - edge / (0.35 + 1.1 * noise(x * 0.55, y * 0.55, 44)) + fb * 0.4));
      };
    if (k) {
      const lean = n[2] + fa * 0.12;
      if (lean < 0.6) {
        const q = Math.hypot(n[0], n[1]) || 1;
        shade(G.wall, x, y, pz, n[0] / q, n[1] / q, 0, 0, O, A);
        return;
      }
      if (lean < (HARD(k) ? 0.72 : 0.86)) {
        green(A, S.lush, x, y, 0.5);
        lerp3(A, S.scrub, cl((fbm(x * 0.5, y * 0.5, 41) - 0.4) * 5) * 0.8);
        lerp3(A, S.earth, cl((0.74 - n[2]) * 9));
        close();
        return;
      }
      const grow = cl((fbm(x * 0.8, y * 0.8, 21) - 0.62) * 8);
      if (k >= 20) {
        put(pal[k - 20]);
        weeds(0.6 * grow);
        close();
        return;
      }
      if (k === YARD.paved) {
        put(G.paved);
        weeds(0.7 * grow);
        close();
        return;
      }
      if (k === YARD.asphalt) {
        put(G.asphalt);
        lerp3(A, S.earth, 0.5 * cl((fbm(x * 0.3, y * 0.3, 22) - 0.6) * 6));
        close();
        return;
      }
      if (k === YARD.setts) {
        put(G.setts);
        weeds(0.5 * grow);
        close();
        return;
      }
      if (k === YARD.gravel) {
        put(G.gravel);
        lerp3(A, S.meadow, 0.75 * cl((fbm(x * 0.35, y * 0.35, 23) - 0.53) * 6));
        close();
        return;
      }
      const bi = Math.round(x),
        bj = Math.round(y),
        a = bi >= 0 && bj >= 0 && bi < B.nx && bj < B.ny ? B.turn[B.block[bj * B.nx + bi]] : 0,
        u = x * Math.cos(a) + y * Math.sin(a),
        v = y * Math.cos(a) - x * Math.sin(a),
        f = q => q - Math.floor(q);
      if (k === YARD.beds || k === YARD.allotment) {
        const plot =
            k === YARD.allotment
              ? h2(Math.floor(u / 7), Math.floor(v / 11), 5)
              : h2(Math.floor(u / 5), Math.floor(v / 6), 6),
          path = k === YARD.allotment && (f(u / 7) < 0.1 || f(v / 11) < 0.07);
        green(A, path ? S.meadow : S.earth, x, y, 0.55);
        if (!path && plot > 0.16) {
          const row = f(v / 1.1),
            c =
              plot > 0.8
                ? S.lush
                : plot > 0.6
                  ? S.meadow
                  : plot > 0.4
                    ? S.moss
                    : [S.lush[0] * 0.8, S.lush[1] * 1.25, S.lush[2] * 0.9];
          if (row < 0.55 && h2(Math.floor(u * 2.2), Math.floor(v / 1.1), 8) > 0.22) green(A, c, x, y, 0.7);
        }
        close();
        return;
      }
      if (k === YARD.earth) {
        green(A, S.earth, x, y, 0.6);
        lerp3(A, S.meadow, 0.8 * cl((fbm(x * 0.28, y * 0.28, 24) - 0.5) * 5));
        close();
        return;
      }
      green(A, S.lush, x, y);
      lerp3(A, S.meadow, (k === YARD.lawn ? 0.25 : 0.5) + 0.6 * (fbm(x * 0.06, y * 0.06, 25) - 0.5) + K.dry * 0.8);
      if (k === YARD.rough) {
        tmp.set(A);
        green(tmp, S.dry, x, y, 0.7);
        lerp3(A, tmp, 0.55 * cl((fbm(x * 0.14, y * 0.14, 26) - 0.42) * 4));
      }
      if (k === YARD.planting) {
        green(A, S.moss, x, y, 0.5);
      }
      lerp3(A, S.earth, 0.55 * cl((fbm(x * 0.22, y * 0.22, 27) - 0.64) * 9));
      close();
      return;
    }
    green(A, S.meadow, x, y);
    const tall = fbm(x * 0.03, y * 0.055, 42);
    for (let i = 0; i < 3; i++) A[i] *= 0.78 + 0.5 * tall;
    const blend = (c, t, lo) => {
      if (t <= 0.01) return;
      green(tmp, c, x, y, lo);
      lerp3(A, tmp, t);
    };
    blend(S.lush, sm(H.wet * 1.25));
    blend(S.dry, sm(H.dry * 1.15), 0.68);
    const clump = cl((fbm(x * 0.42, y * 0.42, 28) - 0.47) * 7);
    blend(S.scrub, H.scrub * (0.35 + 0.6 * clump), 0.45);
    blend(S.floor, H.wood * 0.9, 0.55);
    blend(S.moss, H.wood * cl((fbm(x * 0.2, y * 0.2, 29) - 0.52) * 6) * 0.85, 0.55);
    blend(S.earth, 0.75 * cl((fbm(x * 0.11 + 7, y * 0.11, 30) - 0.66 + 0.1 * H.dry) * 9) * (1 - H.wet), 0.65);
    if (H.flower > 0.05 && H.wet < 0.8) {
      const i = Math.floor(x * 1.9),
        j = Math.floor(y * 1.9),
        q = h2(i, j, 11);
      if (q < H.flower * 0.2)
        lerp3(A, S.flower[Math.floor(fbm(x * 0.02, y * 0.02, 31) * 3.99 + h2(i, j, 12) * 1.2) & 3], 0.48);
    }
    if (H.wet > 0.72 && Math.hypot(gx, gy) < 0.16) {
      const pool = cl((fbm(x * 0.16, y * 0.16, 32) - 0.63) * 12) * cl((H.wet - 0.72) * 6);
      lerp3(A, S.mud, pool * 0.8);
      if (pool > 0.7) A[4] = 0.05;
    }
    if (H.rock > 0.02) {
      const crack = fbm(x * 0.5, y * 0.5 + pz * 0.4, 33);
      tmp[0] = S.rock[0];
      tmp[1] = S.rock[1];
      tmp[2] = S.rock[2];
      const q = (0.5 + 0.75 * crack) * (Math.abs(noise(x * 0.7, y * 0.7 + pz, 34) - 0.5) < 0.03 ? 0.8 : 1);
      for (let i = 0; i < 3; i++) tmp[i] *= q;
      lerp3(A, tmp, cl(H.rock * 1.4 - 0.25 * h2(Math.floor(x * 2), Math.floor(y * 2), 35) + fa * 0.5));
    }
    blend(S.mud, H.bank * 0.9, 0.6);
    if (H.bank > 0.5) {
      const peb = h2(Math.floor(x * 2.4), Math.floor(y * 2.4), 36);
      if (peb > 0.72) lerp3(A, S.rock, 0.7);
    }
    blend(S.earth, H.worn * 0.75, 0.65);
    close();
  };
  paint.soft = (x, y) => !HARD(use(x, y));
  return paint;
}

// ---- Plants: a small set of models per climate, set out by the same habitat rules.
let detail = {};
const model = f => {
  const s = Object.assign(new Scene(), detail);
  f(s, rng(7));
  return s;
};
const blades = (s, r, n, R, h, hex, w = 0.05) => {
  const m = s.material({ type: 'leaf', c: srgb(hex), age: 0 });
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28,
      d = R * Math.sqrt(r()),
      x = Math.cos(a) * d,
      y = Math.sin(a) * d,
      b = r() * 6.28,
      l = h * r.range(0.6, 1.1),
      e = l * 0.35;
    s.tri(
      [x - Math.cos(b) * w, y - Math.sin(b) * w, 0],
      [x + Math.cos(b) * w, y + Math.sin(b) * w, 0],
      [x + r.range(-e, e), y + r.range(-e, e), l],
      m,
      r.range(0.3, 1),
    );
  }
};
const bush = (s, r, R, hex, tip) => {
  const m = s.material({ type: 'leaf', c: srgb(hex), age: 0 }),
    q = tip ? s.material({ type: 'leaf', c: srgb(tip), age: 0 }) : m,
    n = Math.round(90 * R * R + 50);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28,
      c = r.range(-0.1, 1),
      k = Math.sqrt(1 - c * c) * R * r.range(0.7, 1.05),
      e = 0.24,
      X = Math.cos(a) * k,
      Y = Math.sin(a) * k,
      Z = 0.1 + c * R * 0.85;
    const v = () => [X + r.range(-e, e), Y + r.range(-e, e), Z + r.range(-e, e)];
    s.tri(v(), v(), v(), tip && r() < 0.35 ? q : m, r() * (0.4 + 0.6 * cl(c)));
  }
};
const boulder = (s, r, R, c) => {
  const m = s.material({ type: 'conc', c, age: 0.7 }),
    n = 7,
    ring = (z, k) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.283 + r() * 0.5,
          d = R * k * r.range(0.75, 1.15);
        return [Math.cos(a) * d, Math.sin(a) * d * 0.8, z * R * r.range(0.85, 1.15)];
      }),
    A = ring(-0.2, 1),
    B = ring(0.38, 0.95),
    D = ring(0.72, 0.5),
    t = [0, 0, R * 0.8];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    s.quad(A[i], A[j], B[j], B[i], m);
    s.quad(B[i], B[j], D[j], D[i], m);
    s.tri(D[i], D[j], t, m);
  }
};
export function plantBook(climate, lod = {}) {
  detail = lod;
  const K = CLIMATES[climate],
    book = {},
    add = (k, f) => (book[k] ||= []).push(model(f)),
    tint = (s, hex) => {
      if (hex)
        for (const m of s.mats) if (m.type === 'leaf') m.c = srgb(hex).map((v, i) => v * (0.85 + 0.3 * h2(s.n, i, 3)));
    };
  for (const [place, L] of Object.entries(K.trees))
    for (const [form, share, lo, hi, hex] of L) {
      const n = share > 2 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const s = model((s, r) => {
          const q = rng(i * 37 + form.length * 5 + place.length);
          grown(s, q, 0, 0, lo + ((hi - lo) * (i + 0.5)) / n, form);
        });
        tint(s, hex);
        (book[place] ||= []).push(s);
        (book[place].share ||= []).push(share / n);
      }
    }
  for (let i = 0; i < 6; i++) add('shrub', s => bush(s, rng(i + 60), 0.6 + i * 0.17, K.shrub[i % 3]));
  for (let i = 0; i < 3; i++) add('scrub', s => bush(s, rng(i + 70), 0.5 + i * 0.16, K.shrub[(i + 1) % 3], K.gorse));
  for (let i = 0; i < 3; i++) {
    add('tuft', s =>
      blades(s, rng(i + 80), 34, 0.5, 0.7, climate === 'dry' ? 0xb8a05c : [0x77803c, 0x8c8a4c, 0x68763a][i]),
    );
    add('reed', s => blades(s, rng(i + 90), 46, 0.7, 1.9, [0x7c7c40, 0x8c7c48, 0x66743a][i], 0.06));
    add('fern', s => blades(s, rng(i + 100), 40, 0.7, 0.6, climate === 'dry' ? 0x7c7040 : 0x4a6a2c, 0.13));
    add('rock', s => boulder(s, rng(i + 110), 0.5 + i * 0.55, K.soil.rock));
  }
  add('log', s => {
    const r = rng(5),
      m = s.material({ type: 'wood', c: srgb(0x5a4a38), age: 0.8 });
    s.box(-2.4, -0.2, 0, 2.2, 0.2, 0.42, m);
    s.box(-0.4, 0.1, 0.1, -0.1, 1.3, 0.35, m);
  });
  return book;
}
// Calls put(kind, x, y, scaleless model index, angle) for everything that grows. free(x, y, r): is there room of radius
// r here?
export function plantOut(B, area, slope, brookAt, free, put, density = 1) {
  const hab = habitat(B),
    r = rng(4242),
    [x0, y0, x1, y1] = area,
    st = 3.1;
  let n = 0;
  const go = (k, x, y, rad) => {
    if (free(x, y, rad)) {
      put(k, x, y, r(), r() * 6.283);
      n++;
    }
  };
  for (let y = y0; y < y1; y += st)
    for (let x = x0; x < x1; x += st) {
      const X = x + r() * st,
        Y = y + r() * st,
        a = r(),
        b = r(),
        [gx, gy] = slope(X, Y),
        bd = brookAt(X, Y);
      if (bd < 1.7) continue;
      const H = hab(X, Y, gx, gy, bd),
        D = density;
      if (H.wood > 0.25 && a < 0.26 * H.wood * D * (1 - H.rock * 0.8)) {
        go('wood', X, Y, 2.3);
        continue;
      }
      if (bd < 13 && a < 0.09 * D) {
        go('stream', X, Y, 2.2);
        continue;
      }
      if (a > 0.9965 - 0.006 * (1 - H.dry) * D) {
        go('open', X, Y, 3);
        continue;
      }
      const t = (a * 7.3) % 1;
      if (H.rock > 0.45 && t < 0.28) go('rock', X, Y, 0.8);
      else if (H.bank > 0.1 && t < 0.55) go(b < 0.8 ? 'reed' : 'rock', X, Y, 0.5);
      else if (H.wet > 0.62 && H.wood < 0.5 && t < 0.3) go(b < 0.55 ? 'reed' : b < 0.8 ? 'tuft' : 'shrub', X, Y, 0.5);
      else if (H.scrub > 0.3 && t < 0.5 * H.scrub) go(b < 0.62 ? 'scrub' : 'shrub', X, Y, 0.8);
      else if (H.wood > 0.35 && t < 0.3)
        go(b < 0.6 ? 'fern' : b < 0.93 ? 'shrub' : b < 0.97 ? 'log' : 'rock', X, Y, 0.7);
      else if (H.dry > 0.5 && t < 0.17) go(b < 0.8 ? 'tuft' : 'shrub', X, Y, 0.5);
      else if (t < 0.16 * cl((fbm(X * 0.05, Y * 0.05, 51) - 0.5) * 6))
        go(b < 0.6 ? 'shrub' : b < 0.93 ? 'tuft' : 'rock', X, Y, 0.6);
    }
  return n;
}
export { hedge, P, cl, sm, h2 };
