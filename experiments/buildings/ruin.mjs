// Damage: the far end of neglect. Runs on a finished building of any kit, so no kit has to know about it.
// It may only break what is there, never redraw it, and damage only grows: anything gone at ruin .4 is still gone at
// .8.
import { rng } from './core.mjs';
import { fbm, srgb } from './shade.mjs';
import { shrub } from './parts.mjs';
import { grown } from './plants.mjs';
import { cos, exp, hypot, pow, sin } from '../prototype/core/sums.mjs';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

// Each bite is a ragged cone pointing down into the building from its roofline.
export function bites(masses, ruin, seed, pitched = new Map()) {
  const r = rng(seed * 409 + 17),
    open = m =>
      !masses.some(
        q =>
          q !== m &&
          q[2] >= m[5] - 1.5 &&
          Math.min(q[3], m[3]) - Math.max(q[0], m[0]) > 0.4 * (m[3] - m[0]) &&
          Math.min(q[4], m[4]) - Math.max(q[1], m[1]) > 0.4 * (m[4] - m[1]),
      ),
    M = masses.filter(m => m[5] - m[2] > 2.5 && m[3] - m[0] > 3 && m[4] - m[1] > 3 && open(m));
  if (!M.length) return [];
  const area = m => (m[3] - m[0]) * (m[4] - m[1]),
    out = [],
    big = M.reduce((a, m) => (area(m) * m[5] > area(a) * a[5] ? m : a)),
    pick = () => {
      let t = r() * M.reduce((a, m) => a + area(m), 0);
      for (const m of M) if ((t -= area(m)) <= 0) return m;
      return M[0];
    };
  const add = (kind, m, x, y, at, Rh, Rv) => {
    const k = clamp((ruin - at) / (1 - at));
    out.push({
      kind,
      m,
      x,
      y,
      z: m[5],
      g: k > 0 ? 0.35 + 0.65 * pow(k, 0.7) : 0,
      Rh,
      Rv,
      up: pitched.has(m) ? 12 : 5,
      slope: 1 / Math.min(Rh, Rv, 5),
      id: out.length * 7.3,
    });
  };
  const N = Math.min(14, Math.round(3 + M.reduce((a, m) => a + m[3] - m[0] + m[4] - m[1], 0) / 20));
  for (let i = 0; i < N; i++) {
    const m = pick(),
      e = r.int(0, 3),
      t = r.range(0.12, 0.88),
      at = 0.02 + (i / N) * 0.65,
      R = r.range(1, 1.9);
    add(
      'edge',
      m,
      e === 1 ? m[3] : e === 3 ? m[0] : m[0] + (m[3] - m[0]) * t,
      e === 0 ? m[1] : e === 2 ? m[4] : m[1] + (m[4] - m[1]) * t,
      at,
      R,
      R * r.range(0.5, 0.9),
    );
  }
  for (let i = 0; i < 2; i++) {
    const m = i ? pick() : big,
      a = r.range(0.25, 0.75),
      b = r.range(0.25, 0.75),
      R = Math.min(r.range(1.8, 3), Math.min(m[3] - m[0], m[4] - m[1]) * 0.32);
    add('hole', m, m[0] + (m[3] - m[0]) * a, m[1] + (m[4] - m[1]) * b, i ? 0.55 : 0.22, R, 2.2);
  }
  const c = r.int(0, 3);
  for (const [i, at] of [
    [0, 0.5],
    [2, 0.75],
  ]) {
    const m = i ? pick() : big,
      q = (c + i) & 3,
      R = Math.min(r.range(3.4, 5), Math.min(m[3] - m[0], m[4] - m[1]) * 0.5) * (i ? 0.8 : 1),
      up = m[5] - m[2];
    add('corner', m, q === 0 || q === 3 ? m[0] : m[3], q < 2 ? m[1] : m[4], at, R, Math.min(up * 0.62, r.range(5, 8)));
  }
  return out;
}
// How deep inside a bite a point is: above 0 means gone. k < 1 shrinks the bite, so floors stick out past the walls.
export function depth(b, x, y, z, k = 1) {
  if (!b.g) return -9;
  const f = b.g * k - out(b, x, y, z);
  return f < -NOISE || f > NOISE ? f : f + clamp((fbm(x * 0.8 + b.id, y * 0.8, z * 0.85) - 0.5) * 0.95, -NOISE, NOISE);
}
const NOISE = 0.3;
const out = (b, x, y, z) =>
  Math.sqrt((x - b.x) ** 2 + (y - b.y) ** 2) / b.Rh + (z < b.z ? (b.z - z) / b.Rv : (z - b.z) / b.up);

export function wreck(s, from, massFrom, ruin, seed) {
  const masses = s.masses.slice(massFrom),
    r = rng(seed * 811 + 3),
    n = s.n,
    pos = s.pos.slice(from * 9, n * 9),
    mat = s.mat.slice(from, n),
    sd = s.seed.slice(from, n),
    piv = s.piv?.slice(from, n),
    t = s.t;
  s.n = from;
  s.t = { r: 0, x: 0, y: 0, z: 0 };
  const org = [t.x, t.y, t.z],
    M = (type, hex, x) => s.material({ type, c: srgb(hex), age: 0.7, org, ...x }),
    plaster = [0xb4a88c, 0x98a898, 0xb89c88, 0xa09cac].map(h => M('plain', h)),
    floor = M('wood', 0x6c5440),
    joist = M('wood', 0x54402e),
    skip = q => (q.type === 'leaf' && q.org[2] - org[2] < 2) || q.type === 'grass' || q.type === 'lit';
  // Pitched roofs sag in the middle. Flat ones hold until they open up.
  const pitched = new Map();
  for (let i = 0; i < mat.length; i++)
    if (s.mats[mat[i]].type === 'shingle') {
      const o = i * 9,
        X = (pos[o] + pos[o + 3] + pos[o + 6]) / 3,
        Y = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3;
      const m = masses.find(m => X > m[0] + 1.2 && X < m[3] - 1.2 && Y > m[1] + 1.2 && Y < m[4] - 1.2);
      if (m) pitched.set(m, 1);
    }
  const B = bites(masses, ruin, seed, pitched).filter(b => b.g),
    P = [...pitched.keys()],
    hang = p => {
      for (const m of P) {
        if (p[2] < m[5] + 0.05 || p[0] <= m[0] || p[0] >= m[3] || p[1] <= m[1] || p[1] >= m[4]) continue;
        const u = (p[0] - m[0]) / (m[3] - m[0]),
          v = (p[1] - m[1]) / (m[4] - m[1]),
          w = Math.min(1, (p[2] - m[5]) / 1.5),
          dip =
            (0.45 + 0.55 * sin(u * 9.4 + seed) * sin(v * 7 + seed)) *
            pow(sin(u * Math.PI), 0.7) *
            pow(sin(v * Math.PI), 0.7);
        p[2] -= ruin * w * dip * Math.min(1.5, 0.09 * Math.max(m[3] - m[0], m[4] - m[1]));
      }
      return p;
    };
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    len = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
  // Keep a triangle, split it, or drop it. Splitting happens only near a bite, so most of the building is copied as is.
  // If nothing was lost after splitting, the pieces are swapped back for the whole triangle.
  let lost = 0;
  const cut = (a, b, c, m, q, k, sag, core, near = B) => {
    const ab = len(a, b),
      bc = len(b, c),
      ca = len(c, a),
      list = [],
      L = Math.max(ab, bc, ca),
      cx = (a[0] + b[0] + c[0]) / 3,
      cy = (a[1] + b[1] + c[1]) / 3,
      cz = (a[2] + b[2] + c[2]) / 3,
      rad = L * 0.6;
    let edge = 0,
      rim = 0;
    for (const e of near) {
      const f = e.g * k - out(e, cx, cy, cz),
        g = rad * e.slope;
      if (f > NOISE + g) {
        lost++;
        return;
      }
      if (f > -NOISE - g) {
        edge = 1;
        list.push(e);
      } else if (core && f > -1 - g) list.push(e);
      if (core && f > -1 - g) rim = 1;
    }
    const bend = sag && Math.max(a[2], b[2], c[2]) > sag,
      max = edge ? 0.5 : rim || bend ? 1.6 : 1e9;
    if (L > max) {
      const n0 = s.n,
        l0 = lost;
      if (L === ab) {
        const h = mid(a, b);
        cut(a, h, c, m, q, k, sag, core, list);
        cut(h, b, c, m, q, k, sag, core, list);
      } else if (L === bc) {
        const h = mid(b, c);
        cut(a, b, h, m, q, k, sag, core, list);
        cut(a, h, c, m, q, k, sag, core, list);
      } else {
        const h = mid(c, a);
        cut(a, b, h, m, q, k, sag, core, list);
        cut(h, b, c, m, q, k, sag, core, list);
      }
      if (lost === l0 && !bend && !core) {
        s.n = n0;
        s.tri(a, b, c, m, q);
      }
      return;
    }
    if (edge)
      for (const e of list)
        if (depth(e, cx, cy, cz, k) > 0) {
          lost++;
          return;
        }
    if (rim) m = plaster[1 + (Math.floor(cz / 3.2) & 1)];
    if (bend) {
      a = hang([...a]);
      b = hang([...b]);
      c = hang([...c]);
    }
    s.tri(a, b, c, m, q);
  };
  const sagZ = P.length ? Math.min(...P.map(m => m[5])) + 0.05 : 0;
  for (let i = 0; i < mat.length; i++) {
    if (piv) s.pin = piv[i];
    const o = i * 9,
      q = s.mats[mat[i]],
      a = [pos[o], pos[o + 1], pos[o + 2]],
      b = [pos[o + 3], pos[o + 4], pos[o + 5]],
      c = [pos[o + 6], pos[o + 7], pos[o + 8]];
    if (skip(q) || Math.max(a[2], b[2], c[2]) < org[2] + 0.6) {
      s.tri(a, b, c, mat[i], sd[i]);
      continue;
    }
    cut(a, b, c, mat[i], sd[i], 1, sagZ, q.core);
  }
  s.pin = 0;
  const slab = (a, b, c, d, m, k) => {
    cut(a, b, c, m, r(), k, 0, 0);
    cut(a, c, d, m, r(), k, 0, 0);
  };
  const brick = bricky(s, mat),
    heapM = s.material({ ...s.mats[brick], rubble: 1 });
  for (const b of B) {
    const m = b.m,
      i = 0.4,
      R = b.Rh * 1.5 + 1,
      x0 = Math.max(m[0] + i, b.x - R),
      x1 = Math.min(m[3] - i, b.x + R),
      y0 = Math.max(m[1] + i, b.y - R),
      y1 = Math.min(m[4] - i, b.y + R);
    if (b.kind !== 'edge' && x1 - x0 > 0.5 && y1 - y0 > 0.5) {
      // what was behind the wall: floors and painted rooms
      const lv = b.kind === 'corner' ? Math.ceil(b.Rv / 3.2) + 1 : 1;
      for (let l = 1; l <= lv; l++) {
        const z = m[5] - 0.35 - l * 3.1;
        if (z < org[2] + 0.3) break;
        slab([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], floor, 0.8);
        slab([x0, y0, z - 0.22], [x1, y0, z - 0.22], [x1, y1, z - 0.22], [x0, y1, z - 0.22], joist, 0.78);
      }
      if (b.kind === 'corner')
        for (let l = 0; l < lv; l++) {
          const z1 = m[5] - 0.5 - l * 3.1,
            z0 = Math.max(org[2] + 0.3, z1 - 2.8);
          if (z1 - z0 < 1) break;
          const X = m[0] + Math.round((b.x === m[0] ? 3.4 : m[3] - m[0] - 3.4) * 2) / 2,
            Y = m[1] + (b.y === m[1] ? 4 : m[4] - m[1] - 4);
          slab([X, y0, z0], [X, y1, z0], [X, y1, z1], [X, y0, z1], plaster[(l + 1) & 3], 0.86);
          slab([x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1], plaster[(l + 2) & 3], 0.86);
        }
      if (b.kind === 'hole' && !P.includes(m))
        for (let u = b.x - b.Rh; u < b.x + b.Rh; u += 0.8) {
          const z = m[5] - 0.3;
          for (const [p, q] of [[u, u + 0.16]]) {
            slab([p, y0, z], [q, y0, z], [q, y1, z], [p, y1, z], joist, 0.3 + 0.25 * r());
          }
        }
    }
    // Rubble where it fell: outside for edges and corners, on the floor below for holes.
    const N = Math.round((b.kind === 'corner' ? 260 : b.kind === 'edge' ? 16 : 40) * b.g),
      pile = b.kind === 'hole' ? joist : heapM;
    const ox = b.x <= m[0] ? -1 : b.x >= m[3] ? 1 : 0,
      oy = b.y <= m[1] ? -1 : b.y >= m[4] ? 1 : 0,
      fall = b.kind === 'corner' ? 2.3 : 0.9;
    for (let j = 0; j < N; j++) {
      const a = r() * 6.2832,
        d = Math.sqrt(r()),
        S = b.kind === 'hole' ? b.Rh * 0.7 : fall,
        x = b.x + cos(a) * d * S + ox * 0.4,
        y = b.y + sin(a) * d * S + oy * 0.4,
        h = b.kind === 'corner' ? 1.3 * (1 - d) : 0.12,
        z = (b.kind === 'hole' ? Math.max(org[2] + 0.04, m[5] - 3.4) : org[2] + 0.04) + h * r(),
        w = r.range(0.1, 0.34);
      s.box(
        x - w,
        y - w * r.range(0.4, 1),
        z,
        x + w,
        y + w * r.range(0.4, 1),
        z + w * r.range(0.5, 1.1),
        r.chance(0.75) ? pile : r.chance(0.5) ? joist : plaster[0],
        r(),
      );
    }
  }
  s.t = t;
  return B;
}
const bricky = (s, mat) => {
  const c = {};
  for (const i of mat) if (['brick', 'stone', 'clap', 'conc'].includes(s.mats[i].type)) c[i] = (c[i] || 0) + 1;
  const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return e ? +e[0] : mat[0];
};

// What grew on a roof goes with the roof; what is rooted in the ground stays.
// After collapse. u runs from 0 (a broken building) through 1 (a shell of stumps and rubble) to 2 (bumps under trees).
// Each point of wall has a fixed strength; the wall there stands up to a height that only ever comes down. Roofs,
// floors and fittings go first, corners last.
// fresh: it came down just now, so the mound is higher, bare and full of broken pieces, and nothing has grown.
export function crumble(s, from, massFrom, u, seed, W, D, fresh = 0) {
  const t = s.t,
    org = t.z,
    all = s.masses.splice(massFrom),
    n = s.n,
    pos = s.pos.slice(from * 9, n * 9),
    mat = s.mat.slice(from, n),
    sd = s.seed.slice(from, n),
    piv = s.piv?.slice(from, n),
    main = bricky(s, mat),
    id = seed % 97,
    HARD = new Set(['brick', 'stone', 'conc', 'clap']);
  const lining = s.material({ type: 'brick', c: srgb(0x82695c), age: 0.7, old: 1, org: [t.x, t.y, t.z] });
  s.n = from;
  s.t = { r: 0, x: 0, y: 0, z: 0 };
  const topAt = (x, y) => {
    let h = 3,
      c = 0;
    for (const m of all)
      if (x > m[0] - 1 && x < m[3] + 1 && y > m[1] - 1 && y < m[4] + 1 && m[5] - org > h) {
        h = m[5] - org;
        c = Math.max(0, 1 - hypot(Math.min(x - m[0], m[3] - x), Math.min(y - m[1], m[4] - y)) / 3);
      }
    return [h, c];
  };
  const strength = (x, y) => fbm(x * 0.2 + id, y * 0.2, 71),
    rawHeight = (x, y, kind) => {
      const [T, c] = topAt(x, y),
        q = strength(x, y),
        V = Math.min(T, 15);
      if (kind === 2)
        return Math.max(
          T * (1.35 - 2.7 * u) + V * 1.1 * (q - 0.5),
          T > 20 ? T * (1.3 - 1.25 * u) - 5 + V * (q - 0.5) : -9,
        ); // tall frames come down floor by floor, so raggedness stops growing with height
      const soft = kind === 1 ? 0.45 * u : 0;
      return Math.max(
        T * (1.32 - 1.25 * u - soft) + V * (1.5 * (q - 0.5) + 0.22 * c),
        Math.max(0, 0.95 - 0.42 * u) * (0.15 + 1.3 * fbm(x * 0.7, y * 0.7 + id, 72)),
      );
    };
  // Heights are looked up on a 0.3 m grid, worked out once per cell. tallest skips the noise altogether for anything
  // clearly above the ruin.
  const GX = Math.min(...all.map(m => m[0]), t.x) - W - 8,
    GY = Math.min(...all.map(m => m[1]), t.y) - D - 8,
    GN = Math.ceil((Math.max(...all.map(m => m[3]), t.x) + W + 8 - GX) / 0.3),
    GM = Math.ceil((Math.max(...all.map(m => m[4]), t.y) + D + 8 - GY) / 0.3),
    grid = [0, 1, 2].map(() => new Float32Array(GN * GM).fill(-1e6));
  const height = (x, y, kind) => {
    const i = Math.min(GN - 1, Math.max(0, Math.floor((x - GX) / 0.3))),
      j = Math.min(GM - 1, Math.max(0, Math.floor((y - GY) / 0.3))),
      G = grid[kind],
      q = j * GN + i;
    return G[q] > -1e6 ? G[q] : (G[q] = rawHeight(GX + (i + 0.5) * 0.3, GY + (j + 0.5) * 0.3, kind));
  };
  const Tmax = Math.max(3, ...all.map(m => m[5] - org)),
    tallest = kind =>
      kind === 2
        ? Math.max(Tmax * (1.9 - 2.7 * u), Tmax > 20 ? Tmax * (1.3 - 1.25 * u) + 3 : 0)
        : Math.max(Tmax * (2.29 - 1.25 * u - (kind === 1 ? 0.45 * u : 0)), 1.4),
    highest = [0, 1, 2].map(tallest);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    len = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const cut = (a, b, c, m, q, kind) => {
    const zs = Math.max(a[2], b[2], c[2]) - org,
      zl = Math.min(a[2], b[2], c[2]) - org;
    if (zl > highest[kind]) return;
    const h0 = height(a[0], a[1], kind),
      h1 = height(b[0], b[1], kind),
      h2 = height(c[0], c[1], kind),
      h3 = height((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, kind),
      hl = Math.min(h0, h1, h2, h3),
      hh = Math.max(h0, h1, h2, h3),
      ab = len(a, b),
      bc = len(b, c),
      ca = len(c, a),
      L = Math.max(ab, bc, ca),
      slack = L > 4 ? 3 : L > 1 ? 1 : 0.4;
    if (zs < hl - slack && L < 7) {
      s.tri(a, b, c, m, q);
      return;
    }
    if (zl > hh + slack && L < 7) return;
    if (L > 0.36) {
      if (L === ab) {
        const e = mid(a, b);
        cut(a, e, c, m, q, kind);
        cut(e, b, c, m, q, kind);
      } else if (L === bc) {
        const e = mid(b, c);
        cut(a, b, e, m, q, kind);
        cut(a, e, c, m, q, kind);
      } else {
        const e = mid(c, a);
        cut(a, b, e, m, q, kind);
        cut(e, b, c, m, q, kind);
      }
      return;
    }
    if ((a[2] + b[2] + c[2]) / 3 - org < h3) s.tri(a, b, c, m, q);
  };
  for (let i = 0; i < mat.length; i++) {
    if (piv) s.pin = piv[i];
    const o = i * 9,
      y = s.mats[mat[i]],
      a = [pos[o], pos[o + 1], pos[o + 2]],
      b = [pos[o + 3], pos[o + 4], pos[o + 5]],
      c = [pos[o + 6], pos[o + 7], pos[o + 8]],
      top = Math.max(a[2], b[2], c[2]) - org,
      flat = Math.abs(a[2] - b[2]) + Math.abs(b[2] - c[2]) < 0.01;
    if ((((y.type === 'leaf' && !y.climb) || y.plant) && y.org[2] - org < 2) || top < 0.12) {
      s.tri(a, b, c, mat[i], sd[i]);
      continue;
    }
    if (y.rubble) {
      if (sd[i] < 1.15 - 0.75 * u) s.tri(a, b, c, mat[i], sd[i]);
      continue;
    }
    const kind =
      y.climb || y.wall
        ? 0
        : y.core
          ? flat
            ? 2
            : 0
          : HARD.has(y.type) || mat[i] === main
            ? y.type === 'clap'
              ? 1
              : 0
            : 2;
    cut(a, b, c, y.core && !flat ? lining : mat[i], sd[i], kind);
  }
  s.pin = 0; // Floors showing in the broken top of a tall frame.
  const slabM = s.material({ type: 'conc', c: srgb(0x8c857a), age: 0.9, org: [t.x, t.y, t.z] });
  for (const m of all) {
    const T = m[5] - org;
    if (T < 20 || m[2] - org > T * 0.6) continue;
    const h = T * (1.32 - 1.25 * u);
    for (let z = m[2] + 3.5; z < m[5] - 1; z += 3.6) {
      if (z - org < h - 11 || z - org > h + 9) continue;
      const step = 2.4;
      for (let x = m[0] + 0.4; x < m[3] - 0.4; x += step)
        for (let y = m[1] + 0.4; y < m[4] - 0.4; y += step) {
          const X = Math.min(m[3] - 0.4, x + step),
            Y = Math.min(m[4] - 0.4, y + step);
          for (const d of [1.2, 1.5]) {
            const P = [
              [x, y, z + d],
              [X, y, z + d],
              [X, Y, z + d],
              [x, Y, z + d],
            ];
            cut(...P.slice(0, 3), slabM, 0, 0);
            cut(P[0], P[2], P[3], slabM, 0, 0);
          }
        }
    }
  }
  // Rubble mound over the footprint: swells as the walls come down, then settles and turns green.
  const r = rng(seed * 733 + 41),
    M = (type, hex, x) => s.material({ type, c: srgb(hex), age: 0.6, org: [t.x, t.y, t.z], ...x }),
    dirt = s.material({
      type: 'dirt',
      c: s.mats[main].c.map((c, i) => c * 0.3 + (fresh ? [0.24, 0.21, 0.175] : [0.12, 0.1, 0.075])[i] * 0.7),
      age: 0.5,
    }),
    grass = M('grass', 0x4c5e30, { dry: 0.25 }),
    wood = M('wood', 0x54402e);
  const A = Math.min(1, u / 0.55) * (u < 1 ? 1 : 1 - 0.62 * (u - 1)) * (fresh ? 1.55 : 1),
    low = all.filter(m => m[2] - org < 1.5),
    heap = (x, y) => {
      let h = 0;
      for (const m of low) {
        const e = Math.min(x - m[0], m[3] - x, y - m[1], m[4] - y) + 1.3;
        if (e > 0) h = Math.max(h, Math.min(1, e / 3.4) * Math.min(m[5] - org, 22) * 0.13);
      }
      return h * A * (0.35 + 1.3 * fbm(x * 0.33 + id, y * 0.33, 73));
    };
  const x0 = Math.min(...low.map(m => m[0])) - 1.5,
    x1 = Math.max(...low.map(m => m[3])) + 1.5,
    y0 = Math.min(...low.map(m => m[1])) - 1.5,
    y1 = Math.max(...low.map(m => m[4])) + 1.5,
    step = 0.6;
  if (low.length)
    for (let x = x0; x < x1; x += step) {
      let e0, e1;
      for (let y = y0; y < y1; y += step) {
        const at = (a, b) => [a, b, org + 0.03 + heap(a, b)],
          P = [e0 || at(x, y), e1 || at(x + step, y), at(x + step, y + step), at(x, y + step)];
        e0 = P[3];
        e1 = P[2];
        if (P.every(p => p[2] < org + 0.06)) continue;
        const g = 0.75 * fbm(x * 0.3 + id, y * 0.3, 74) + 0.25 * fbm(x * 1.9, y * 1.9, 76) < 0.14 + 0.5 * u;
        s.quad(...P, g && !fresh ? grass : dirt);
      }
    }
  if (low.length)
    for (let i = 0; i < 260; i++) {
      const m = low[i % low.length],
        x = r.range(m[0] - 0.9, m[3] + 0.9),
        y = r.range(m[1] - 0.9, m[4] + 0.9),
        w = r.range(0.12, 0.4),
        k = r(),
        q = r();
      if (k * 2.1 < u || u < 0.05) continue;
      const z = org + heap(x, y);
      s.box(x - w, y - w * 0.6, z - 0.1, x + w, y + w * 0.6, z + w * 0.8, q < 0.8 ? main : wood, 0);
    }
  if (fresh) {
    if (low.length) {
      const dusty = [main, main, main, slabM, slabM, lining, wood, wood].map((m, i) =>
        s.material({
          ...s.mats[m],
          c: s.mats[m].c.map((c, k) => {
            const q = [0.3, 0.72, 0.5, 0.2, 0.5, 0.45, 0.3, 0.55][i];
            return c * (1 - q) + [0.27, 0.24, 0.205][k] * q;
          }),
          age: 0.3,
        }),
      );
      debris(s, low, heap, org, dusty, seed);
    }
    s.t = t;
    for (const m of low) s.masses.push([m[0], m[1], m[2], m[3], m[4], org + 3]);
    return;
  }
  // Weeds, then trees, each with its own arrival time. Paving breaks up into grass.
  s.t = t;
  const back = p => {
    const dx = p[0] - t.x,
      dy = p[1] - t.y;
    return t.r === 0 ? [dx, dy] : t.r === 1 ? [dy, -dx] : t.r === 2 ? [-dx, -dy] : [-dy, dx];
  };
  for (let x = 0; x < W; x += 0.5)
    for (let y = 0; y < D; y += 0.5)
      if (0.75 * fbm(x * 0.35 + id, y * 0.35, 75) + 0.25 * fbm(x * 1.9, y * 1.9, 77) < 0.16 + 0.42 * u)
        s.quad(
          [x, y, 0.055],
          [Math.min(W, x + 0.5), y, 0.055],
          [Math.min(W, x + 0.5), Math.min(D, y + 0.5), 0.055],
          [x, Math.min(D, y + 0.5), 0.055],
          grass,
        );
  const lift = (x, y) => {
    const p = s.xf(x, y, 0);
    return Math.max(0, heap(p[0], p[1]) - 0.1);
  };
  for (let i = 0, N = Math.round((W * D) / 9); i < N; i++) {
    const x = r.range(0.6, W - 0.6),
      y = r.range(0.6, D - 0.6),
      when = r.range(0, 1.6),
      q = r.fork();
    if (u < when) continue;
    s.push(0, 0, lift(x, y));
    shrub(s, q, x, y, Math.min(1.5, 0.5 + (u - when) * 1.2));
    s.pop();
  }
  for (let i = 0, N = Math.max(3, Math.round((W * D) / 48)); i < N; i++) {
    const x = r.range(1.2, W - 1.2),
      y = r.range(1.2, D - 1.2),
      when = 0.12 + 1.1 * r(),
      q = r.fork(),
      form = r.pick(['round', 'vase', 'round', 'column']);
    if (u < when) continue;
    s.push(0, 0, lift(x, y));
    grown(s, q, x, y, 1.6 + Math.min(10, (u - when) * 7.5), form);
    s.pop();
  }
  for (const m of all) {
    const h = (m[5] - org) * (1.05 - 1.15 * u);
    if (h > 1.2 && org + h > m[2] + 0.5) s.masses.push([m[0], m[1], m[2], m[3], m[4], Math.min(m[5], org + h)]);
  }
}
// Broken slabs, beams and lumps of wall lying at all angles: thick on the mound, thinning out over the ground around
// it.
function debris(s, low, heap, org, M, seed) {
  const r = rng(seed * 1237 + 9),
    total = low.reduce((a, m) => a + (m[3] - m[0]) * (m[4] - m[1]), 0),
    tall = Math.max(...low.map(m => m[5] - org));
  for (const m of low) {
    const N = Math.min(2600, Math.round((m[3] - m[0]) * (m[4] - m[1]) * (1.4 + tall * 0.06)));
    for (let i = 0; i < N; i++) {
      const spill = r() < 0.3,
        far = spill ? 1 + pow(r(), 2.2) * Math.min(9, 2 + tall * 0.2) : 0,
        x = r.range(m[0] - far, m[3] + far),
        y = r.range(m[1] - far, m[4] + far),
        z = org + heap(x, y),
        k = r(),
        beam = k > 0.72,
        big = !spill && k < 0.2,
        L = beam ? r.range(1, 3.4) : big ? r.range(0.8, 1.7) : r.range(0.2, 0.75),
        w = beam ? r.range(0.09, 0.17) : L * r.range(0.5, 0.95),
        h = beam ? w : big ? r.range(0.1, 0.22) : L * r.range(0.3, 0.8),
        a = r() * 6.283,
        tip = (r() - 0.5) * (spill ? 0.3 : 1.3),
        c = cos(a),
        n = sin(a),
        p = cos(tip),
        q = sin(tip),
        at = (u, v, e) => {
          const X = u * p - e * q,
            Z = u * q + e * p;
          return [x + X * c - v * n, y + X * n + v * c, z + h * 0.3 + Z];
        };
      const hold = s.hold(x, y),
        P = [0, 1, 2, 3, 4, 5, 6, 7].map(b =>
          at((b & 1 ? 0.5 : -0.5) * L, (b & 2 ? 0.5 : -0.5) * w, (b & 4 ? 0.5 : -0.5) * h),
        ),
        t = beam ? M[6 + r.int(0, 1)] : r.pick(M),
        e = r();
      for (const f of [
        [4, 5, 7, 6],
        [0, 1, 5, 4],
        [1, 3, 7, 5],
        [3, 2, 6, 7],
        [2, 0, 4, 6],
      ])
        s.quad(...f.map(b => P[b]), t, e);
      s.release(hold);
    }
  }
}
// One number, years since the last tenant left, sets everything. tough: about .6 for timber, 1 for brick, 1.7 for steel
// frames.
export function emptied(years, tough = 1) {
  // Brick is a shell after about 30 years and bumps in the grass after about 110.
  const y = years,
    k = years / tough,
    e = t => 1 - exp(-y / t);
  return {
    age: 0.35 + 0.65 * e(7),
    boarded: 0.65 * e(4),
    wild: y > 2 ? 1 : 0,
    vac: y > 1 ? 1 : 0,
    cars: 0,
    occ: 0,
    ruin: k < 4 ? 0 : k < 28 ? pow((k - 4) / 24, 0.8) : Math.min(3, 1 + 2 * pow((k - 28) / 82, 0.75)),
  };
}
