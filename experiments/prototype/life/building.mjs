// A house on its way up, or down: the very model that will stand there, cut at the height the work has reached. Runs in
// a worker (site-work.mjs) or in Node.
//   half(s, foot, plot, p, { down }) -> { s, stands, store, ladder }   s: the finished model from raise() in the
//   place's frame, floor at z = 0. p: 0 pegged out, 1 done
// In order: pegs and turned ground, footings, walls inside a scaffold, rafters, slates from the eaves up, then windows,
// ridge and doors. down: the same backwards, with rubble for stores.
import { Scene, rng } from '../../buildings/core.mjs';
import { dull } from '../kits/land-lines.mjs';
import { stacks as piles } from '../kits/stacks.mjs';
const ROOF = new Set(['shingle', 'thatch', 'corr', 'tile']),
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ease = (p, a, b) => clamp((p - a) / (b - a));
const inPoly = (P, x, y) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++)
      if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
        c = !c;
    return c;
  },
  area = P =>
    P.reduce((s, p, i) => {
      const q = P[(i + 1) % P.length];
      return s + p[0] * q[1] - p[1] * q[0];
    }, 0) / 2;
const seg = (x, y, a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1));
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
  },
  near = (F, x, y) => {
    let d = 1e9;
    for (const P of F) {
      if (inPoly(P, x, y)) return 0;
      P.forEach((a, i) => {
        d = Math.min(d, seg(x, y, a, P[(i + 1) % P.length]));
      });
    }
    return d;
  };
export const LIFT = 1.5,
  STEPS = 48; // LIFT: metres between the floors of a scaffold. STEPS: how many pictures a house goes through

// Leaves out whatever of the house touches nothing that stands on the ground: brackets under eaves that aren't there
// yet, a chimney breast that begins on the upper floor, a sill without its wall. It comes by itself as soon as the work
// reaches it.
// The house is put into cells of 14 cm, and what hangs together is followed from the ground up. own: materials below
// this number are the house's; joists and rafters are the builders' and stay.
function unhung(o, own) {
  const C = 0.14,
    P = o.pos,
    lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < o.n * 9; i++) {
    const v = P[i],
      a = i % 3;
    if (v < lo[a]) lo[a] = v;
    if (v > hi[a]) hi[a] = v;
  }
  const [nx, ny, nz] = lo.map((v, a) => Math.floor((hi[a] - v) / C) + 3),
    X = nx,
    Y = nx * ny;
  if (!(Y * nz < 3e7)) return;
  // 1: something there, 2: it stands
  const G = new Uint8Array(Y * nz),
    first = new Int32Array(o.n),
    at = (x, y, z) =>
      (Math.floor((z - lo[2]) / C) + 1) * Y + (Math.floor((y - lo[1]) / C) + 1) * X + Math.floor((x - lo[0]) / C) + 1;
  for (let i = 0; i < o.n; i++) {
    const q = i * 9,
      x = P[q],
      y = P[q + 1],
      z = P[q + 2],
      ux = P[q + 3] - x,
      uy = P[q + 4] - y,
      uz = P[q + 5] - z,
      vx = P[q + 6] - x,
      vy = P[q + 7] - y,
      vz = P[q + 8] - z,
      l = Math.sqrt(
        Math.max(
          ux * ux + uy * uy + uz * uz,
          vx * vx + vy * vy + vz * vz,
          (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2,
        ),
      ),
      n = Math.max(1, Math.ceil(l / (C * 0.85)));
    first[i] = at(x, y, z);
    for (let a = 0; a <= n; a++)
      for (let b = 0; b <= n - a; b++)
        G[at(x + (ux * a + vx * b) / n, y + (uy * a + vy * b) / n, z + (uz * a + vz * b) / n)] = 1;
  }
  const low = Math.min(nz, Math.floor((0.3 - lo[2]) / C) + 2),
    Q = [];
  for (let k = 0; k < low * Y; k++)
    if (G[k] === 1) {
      G[k] = 2;
      Q.push(k);
    }
  const near = [];
  for (const a of [-1, 0, 1])
    for (const b of [-X, 0, X]) for (const c of [-Y, 0, Y]) if (a || b || c) near.push(a + b + c);
  while (Q.length) {
    const k = Q.pop();
    for (const d of near)
      if (G[k + d] === 1) {
        G[k + d] = 2;
        Q.push(k + d);
      }
  }
  let n = 0;
  for (let i = 0; i < o.n; i++) {
    if (G[first[i]] !== 2 && o.mat[i] < own) continue;
    if (n !== i) {
      P.copyWithin(n * 9, i * 9, i * 9 + 9);
      o.mat[n] = o.mat[i];
      o.seed[n] = o.seed[i];
    }
    n++;
  }
  o.n = n;
}

export function half(s, foot, plot, p, { down = false, seed = 1, only = false } = {}) {
  const o = new Scene(),
    r = rng(seed * 7 + 3),
    M = (type, hex, x = {}) => o.material({ type, c: dull(hex, 0.3), age: 0.2, ...x });
  o.mats = s.mats.slice();
  const pole = M('wood', 0x9c8258),
    board = M('wood', 0xb39a6c),
    joist = M('wood', 0xa98a58),
    soil = M('dirt', 0x64503a),
    string = M('plain', 0xd8d2c0),
    brickM = M('brick', 0x99523a),
    slateM = M('shingle', 0x4c505a),
    lime = M('dirt', 0xc4b99c),
    tip = (hex, c2, size, x) => M('heap', hex, { c2: dull(c2, 0.3), size, ...x }),
    spoil = tip(0x5a4632, 0x7c6549, 0.085, { long: 0.15 }),
    limes = tip(0xb0a68c, 0xcfc6ae, 0.05),
    rubble = tip(0x8a4c36, 0xa9917a, 0.2, { long: 0.5 });
  const mains = foot.filter(f => Math.abs(area(f)) > 11).map(f => (area(f) > 0 ? f : f.slice().reverse()));
  if (!mains.length) mains.push(foot.slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0]);
  const strut = (a, b, w, h, m) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d);
    if (l < 0.03) return;
    const n = d.map(v => v / l),
      q = Math.hypot(n[0], n[1]),
      e = q > 1e-3 ? [((n[1] / q) * w) / 2, ((-n[0] / q) * w) / 2, 0] : [w / 2, 0, 0],
      u = q > 1e-3 ? [(((-n[2] * n[0]) / q) * h) / 2, (((-n[2] * n[1]) / q) * h) / 2, (q * h) / 2] : [0, h / 2, 0],
      R = p =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([i, j]) => p.map((v, k) => v + e[k] * i + u[k] * j)),
      A = R(a),
      B = R(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3;
      o.quad2(A[i], A[j], B[j], B[i], m);
    }
    o.quad2(...A, m);
    o.quad2(...B, m);
  };
  // ---- What each triangle is.
  const N = s.n,
    P = s.pos,
    type = i => s.mats[s.mat[i]],
    kind = new Uint8Array(N),
    home = new Int8Array(N),
    roof = new Map(),
    C = 0.5,
    key = (x, y) => Math.floor(x / C) * 65536 + Math.floor(y / C),
    [YARD, WALL, SLOPE, TRIM, GLASS, DARK] = [1, 2, 3, 4, 5, 6];
  let top = 0,
    eaves = 99,
    ridge = 0;
  const normal = i => {
    const q = i * 9,
      a = [P[q + 3] - P[q], P[q + 4] - P[q + 1], P[q + 5] - P[q + 2]],
      b = [P[q + 6] - P[q], P[q + 7] - P[q + 1], P[q + 8] - P[q + 2]],
      n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      l = Math.hypot(...n) || 1;
    return n.map(v => v / l);
  };
  for (let i = 0; i < N; i++) {
    if (!ROOF.has(type(i).type)) continue;
    const q = i * 9,
      n = normal(i),
      x = [P[q], P[q + 3], P[q + 6]],
      y = [P[q + 1], P[q + 4], P[q + 7]],
      z = [P[q + 2], P[q + 5], P[q + 8]];
    if (Math.abs(n[2]) < 0.2 || near(mains, (x[0] + x[1] + x[2]) / 3, (y[0] + y[1] + y[2]) / 3) > 0.6) continue;
    kind[i] = SLOPE;
    eaves = Math.min(eaves, ...z);
    ridge = Math.max(ridge, ...z);
    const det = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2]);
    if (Math.abs(det) < 1e-6) continue;
    for (let u = Math.floor(Math.min(...x) / C); u <= Math.max(...x) / C; u++)
      for (let v = Math.floor(Math.min(...y) / C); v <= Math.max(...y) / C; v++) {
        const X = (u + 0.5) * C,
          Y = (v + 0.5) * C,
          a = ((y[1] - y[2]) * (X - x[2]) + (x[2] - x[1]) * (Y - y[2])) / det,
          b = ((y[2] - y[0]) * (X - x[2]) + (x[0] - x[2]) * (Y - y[2])) / det;
        if (a < -0.25 || b < -0.25 || a + b > 1.25) continue;
        const h = a * z[0] + b * z[1] + (1 - a - b) * z[2],
          k = u * 65536 + v;
        if (!(roof.get(k) >= h)) roof.set(k, h);
      }
  }
  const over = (x, y) => {
    let h = -1;
    for (const [a, b] of [
      [0, 0],
      [C, 0],
      [-C, 0],
      [0, C],
      [0, -C],
    ])
      h = Math.max(h, roof.get(key(x + a, y + b)) ?? -1);
    return h;
  };
  const eavesOf = mains.map(() => 99),
    nearestTo = (x, y) => {
      let b = 0,
        d = 1e9;
      mains.forEach((f, k) => {
        const e = near([f], x, y);
        if (e < d) {
          d = e;
          b = k;
        }
      });
      return b;
    }; // each part of a house has eaves of its own
  for (let i = 0; i < N; i++) {
    const q = i * 9,
      x = (P[q] + P[q + 3] + P[q + 6]) / 3,
      y = (P[q + 1] + P[q + 4] + P[q + 7]) / 3,
      z = (P[q + 2] + P[q + 5] + P[q + 8]) / 3,
      m = type(i);
    top = Math.max(top, P[q + 2], P[q + 5], P[q + 8]);
    if (kind[i]) {
      const k = (home[i] = nearestTo(x, y));
      eavesOf[k] = Math.min(eavesOf[k], P[q + 2], P[q + 5], P[q + 8]);
      continue;
    }
    if (near(mains, x, y) > 0.5) {
      kind[i] = YARD;
      continue;
    }
    home[i] = nearestTo(x, y);
    if (m.type === 'glass' || m.type === 'lit') kind[i] = GLASS;
    else if (Math.max(...m.c) < 0.012) kind[i] = DARK;
    else {
      const R = over(x, y);
      kind[i] =
        R > 1.5 &&
        z > R - 0.4 &&
        z < R + 0.35 &&
        (Math.abs(normal(i)[2]) > 0.15 || z > R - 0.2) &&
        m.type !== 'brick' &&
        m.type !== 'stone'
          ? TRIM
          : m.type === 'leaf' || (R > 1.5 && z > 1.6 && z < R && Math.abs(normal(i)[2]) > 0.9)
            ? TRIM
            : WALL;
    }
  } // a ceiling waits for its roof
  // Hips, ridges, valleys and barge boards run in the roof's own surface from end to end, whatever they are made of. A
  // piece counts as one if every corner of it does; a chimney only passes through. They come with the roof.
  {
    const up = new Map(),
      root = i => {
        while (link[i] !== i) i = link[i] = link[link[i]];
        return i;
      },
      link = new Int32Array(N).map((_, i) => i),
      off = new Uint8Array(N),
      k3 = v => Math.round(v * 50);
    for (let i = 0; i < N; i++)
      if (kind[i] === WALL)
        for (let k = 0; k < 3; k++) {
          const q = i * 9 + k * 3,
            key3 = k3(P[q]) + ',' + k3(P[q + 1]) + ',' + k3(P[q + 2]),
            j = up.get(key3);
          if (j === undefined) up.set(key3, i);
          else link[root(i)] = root(j);
        }
    // How many corners of each piece lie in the roof, and how low it reaches. What the walls themselves are made of,
    // most of it, never counts.
    const inRoof = new Int32Array(N),
      low = new Float32Array(N).fill(1e9),
      main = mains.map(() => new Map());
    for (let i = 0; i < N; i++)
      if (kind[i] === WALL) {
        const r = root(i),
          q = i * 9,
          a = Math.hypot(
            (P[q + 4] - P[q + 1]) * (P[q + 8] - P[q + 2]) - (P[q + 5] - P[q + 2]) * (P[q + 7] - P[q + 1]),
            (P[q + 5] - P[q + 2]) * (P[q + 6] - P[q]) - (P[q + 3] - P[q]) * (P[q + 8] - P[q + 2]),
          );
        main[home[i]].set(s.mat[i], (main[home[i]].get(s.mat[i]) || 0) + a);
        for (let k = 0; k < 3; k++) {
          const R = over(P[q + k * 3], P[q + k * 3 + 1]),
            z = P[q + k * 3 + 2];
          low[r] = Math.min(low[r], z);
          if (!(R > 1.5)) continue;
          if (z > R - 0.55 && z < R + 0.5) inRoof[r]++;
          else off[r] = 1;
        }
      }
    const wallOf = main.map(m => [...m].sort((a, b) => b[1] - a[1])[0]?.[0]);
    for (let i = 0; i < N; i++)
      if (kind[i] === WALL) {
        const r = root(i),
          e = eavesOf[home[i]];
        if (
          (!off[r] && inRoof[r] > 2) ||
          (e < 90 &&
            low[r] > e - 0.8 &&
            s.mat[i] !== wallOf[home[i]] &&
            type(i).type !== 'brick' &&
            type(i).type !== 'stone')
        )
          kind[i] = TRIM;
      }
  }
  // only: the house stands already and is being mended or built on to, so just the scaffold and the stores, round one
  // part of it.
  if (only) {
    kind.fill(0);
    const k = Math.floor(seed * 0.37) % mains.length,
      f = mains[k],
      e = eavesOf[k];
    mains.length = 0;
    mains.push(f);
    eavesOf.length = 0;
    eavesOf.push(e > 90 ? Math.max(2.8, Math.min(6, top * 0.6)) : e);
    if (ridge < 1) {
      ridge = top;
      eaves = eavesOf[0];
    }
  }
  if (ridge < 1) {
    ridge = top;
    eaves = top - 0.3;
  }
  mains.forEach((_, k) => {
    if (eavesOf[k] > 90) eavesOf[k] = Math.max(eaves, ridge * 0.7);
  });

  // ---- How far each part has got.
  const wall = p < 0.05 ? 0 : p < 0.15 ? 0.1 + 0.3 * ease(p, 0.05, 0.15) : 0.4 + (ridge - 0.3) * ease(p, 0.15, 0.66),
    stacks = p < 0.62 ? wall : ridge + (top - ridge + 0.1) * ease(p, 0.62, 0.8),
    rafters = ease(p, 0.64, 0.78),
    laid = ease(p, 0.78, 0.93),
    done = p >= 0.925,
    trimmed = p >= 0.955,
    row = mains.length > 2 && Math.abs(area(mains[0])) < 60,
    lag = k => (row && p < 0.66 ? Math.min(wall * 0.4, k * 0.42) : 0),
    cut = k => Math.max(0.1, stacks - lag(k));
  const push = (a, b, c, i) => o.tri(a, b, c, s.mat[i], s.seed[i]),
    at = (i, k) => [P[i * 9 + k * 3], P[i * 9 + k * 3 + 1], P[i * 9 + k * 3 + 2]],
    section = [];
  // A triangle, as far as it lies below h. Where a wall is cut its length is kept, for the bricks' top.
  const below = (i, h, keep) => {
    const T = [at(i, 0), at(i, 1), at(i, 2)],
      U = T.map(v => v[2] <= h);
    if (U.every(Boolean)) return push(...T, i);
    if (!U.some(Boolean)) return;
    const Q = [],
      S = [];
    for (let k = 0; k < 3; k++) {
      const a = T[k],
        b = T[(k + 1) % 3];
      if (U[k]) Q.push(a);
      if (U[k] !== U[(k + 1) % 3]) {
        const t = (h - a[2]) / (b[2] - a[2]),
          m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, h];
        Q.push(m);
        S.push(m);
      }
    }
    for (let k = 1; k < Q.length - 1; k++) push(Q[0], Q[k], Q[k + 1], i);
    if (keep && S.length === 2) section.push([S[0], S[1], s.mat[i], h]);
  };
  const planes = new Map();
  for (let i = 0; i < N; i++)
    switch (kind[i]) {
      case YARD: {
        const q = i * 9,
          hi = Math.max(P[q + 2], P[q + 5], P[q + 8]);
        if (
          hi < 0.12 ||
          p >= 0.9 ||
          (hi < 1.05 && near(mains, (P[q] + P[q + 3] + P[q + 6]) / 3, (P[q + 1] + P[q + 4] + P[q + 7]) / 3) > 2.2)
        )
          push(at(i, 0), at(i, 1), at(i, 2), i);
        break;
      } // steps, garden walls and the privy come last
      case WALL:
        if (p >= 0.05) {
          if (Math.max(at(i, 0)[2], at(i, 1)[2], at(i, 2)[2]) < 0.1) push(at(i, 0), at(i, 1), at(i, 2), i);
          else below(i, cut(home[i]), Math.abs(normal(i)[2]) < 0.2);
        }
        break;
      case SLOPE: {
        const n = normal(i);
        if (n[2] < 0) n.forEach((v, k) => (n[k] = -v));
        const d = n[0] * P[i * 9] + n[1] * P[i * 9 + 1] + n[2] * P[i * 9 + 2],
          k = n.map(v => Math.round(v * 20)).join() + ',' + Math.round(d * 4);
        (planes.get(k) || planes.set(k, { n, T: [], lo: 99, hi: 0 }).get(k)).T.push(i);
        break;
      }
      case TRIM:
        if (done) push(at(i, 0), at(i, 1), at(i, 2), i);
        break;
      case GLASS:
        if (trimmed) push(at(i, 0), at(i, 1), at(i, 2), i);
        break;
      case DARK:
        if (done) push(at(i, 0), at(i, 1), at(i, 2), i);
        break;
    }
  // The top of an unfinished wall is as thick as a wall, and its corners are carried up first.
  if (p >= 0.05 && !done)
    for (const [a, b, m, h] of section) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.12) continue;
      const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
        mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        sg =
          near(mains, mid[0] - u[1] * 0.3, mid[1] + u[0] * 0.3) <
            near(mains, mid[0] + u[1] * 0.3, mid[1] - u[0] * 0.3) ||
          inPoly(mains[0], mid[0] - u[1] * 0.15, mid[1] + u[0] * 0.15)
            ? 1
            : -1,
        w = 0.3,
        n = [-u[1] * w * sg, u[0] * w * sg],
        c = [b[0] + n[0], b[1] + n[1], h],
        d = [a[0] + n[0], a[1] + n[1], h];
      o.quad2(a, b, c, d, m, 0.5);
      o.quad2(d, c, [c[0], c[1], Math.max(0, h - 2.6)], [d[0], d[1], Math.max(0, h - 2.6)], m, 0.4);
    }
  // What most of the walls are made of, wherever they are cut. Window surrounds are not walls.
  const bricks = mains.map((_, k) => {
    const L = new Map();
    for (let i = 0; i < N; i++)
      if (kind[i] === WALL && home[i] === k && Math.abs(normal(i)[2]) < 0.2) {
        const A = at(i, 0),
          B = at(i, 1),
          D = at(i, 2),
          a = Math.hypot(
            (B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]),
            (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]),
          );
        L.set(s.mat[i], (L.get(s.mat[i]) || 0) + a);
      }
    return [...L].sort((a, b) => b[1] - a[1])[0]?.[0] ?? brickM;
  });
  if (p > 0.16 && p < 0.64)
    mains.forEach((f, k) =>
      f.forEach((c, i) => {
        const h = cut(k);
        /* only where a wall really stands and has further to go */ if (
          h > eavesOf[k] - 0.5 ||
          !section.some(([a, b, , z]) => Math.abs(z - h) < 0.01 && seg(c[0], c[1], a, b) < 0.45)
        )
          return;
        for (const e of [f[(i + 1) % f.length], f[(i + f.length - 1) % f.length]]) {
          const l = Math.hypot(e[0] - c[0], e[1] - c[1]);
          if (l < 2.4) continue;
          const u = [(e[0] - c[0]) / l, (e[1] - c[1]) / l],
            g = f.reduce((s, q) => [s[0] + q[0] / f.length, s[1] + q[1] / f.length], [0, 0]),
            sg = (g[0] - c[0]) * -u[1] + (g[1] - c[1]) * u[0] > 0 ? 1 : -1,
            n = [-u[1] * sg * 0.3, u[0] * sg * 0.3],
            m =
              section
                .filter(
                  ([a, b, , z]) =>
                    Math.abs(z - h) < 0.01 &&
                    seg(c[0], c[1], a, b) < 0.6 &&
                    Math.abs((b[0] - a[0]) * u[1] - (b[1] - a[1]) * u[0]) < 0.25 * Math.hypot(b[0] - a[0], b[1] - a[1]),
                )
                .sort(
                  (p, q) =>
                    Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]),
                )[0]?.[2] ?? bricks[k];
          /* of what the wall under it is made of */ for (const [len, z0, z1] of [
            [1.5, 0, 0.22],
            [0.8, 0.22, 0.45],
          ]) {
            const Q = [
              [c[0], c[1]],
              [c[0] + u[0] * len, c[1] + u[1] * len],
              [c[0] + u[0] * len + n[0], c[1] + u[1] * len + n[1]],
              [c[0] + n[0], c[1] + n[1]],
            ];
            for (let j = 0; j < 4; j++) {
              const a = Q[j],
                b = Q[(j + 1) % 4];
              o.quad2([...a, h + z0], [...b, h + z0], [...b, h + z1], [...a, h + z1], m, 0.5);
            }
            o.quad2(...Q.map(q => [...q, h + z1]), m, 0.5);
          }
        }
      }),
    );
  // Floors: joists from wall to wall at each storey that has been reached.
  // bare earth: over .12, or the ground's painter would lay grass there
  if (!done && !only)
    for (const f of mains)
      for (let i = 1; i < f.length - 1; i++) o.tri([...f[0], 0.13], [...f[i], 0.13], [...f[i + 1], 0.13], soil, 0.3);
  if (p > 0.15 && !done && !only)
    mains.forEach((f, k) => {
      if (f.length !== 4 || Math.abs(area(f)) < 14) return;
      const L = [0, 1].map(i => Math.hypot(f[i + 1][0] - f[i][0], f[i + 1][1] - f[i][1])),
        i = L[0] > L[1] ? 0 : 1,
        [a, b, c, d] = [f[i], f[(i + 1) % 4], f[(i + 2) % 4], f[(i + 3) % 4]],
        n = Math.round(L[i] / 0.55),
        lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      for (let z = 2.75; z < Math.min(cut(k) - 0.1, eavesOf[k] - 0.8); z += 2.75)
        for (let j = 1; j < n; j++) strut([...lerp(a, b, j / n), z], [...lerp(d, c, j / n), z], 0.07, 0.2, joist);
    });
  // ---- The roof: rafters along it as they go up, battens, and slates from the eaves.
  if (rafters > 0 && !(laid >= 1))
    for (const { n, T } of planes.values()) {
      const l = Math.hypot(n[0], n[1]);
      if (l < 0.1) {
        if (laid > 0) for (const i of T) push(at(i, 0), at(i, 1), at(i, 2), i);
        continue;
      }
      const t = [-n[1] / l, n[0] / l],
        along = v => v[0] * t[0] + v[1] * t[1];
      let a = 1e9,
        b = -1e9;
      for (const i of T)
        for (let k = 0; k < 3; k++) {
          const v = along(at(i, k));
          a = Math.min(a, v);
          b = Math.max(b, v);
        }
      const end = a + (b - a) * rafters,
        line = (get, k) => {
          let lo = null,
            hi = null;
          for (const i of T) {
            const V = [at(i, 0), at(i, 1), at(i, 2)];
            for (let q = 0; q < 3; q++) {
              const u = V[q],
                v = V[(q + 1) % 3],
                x = get(u) - k,
                y = get(v) - k;
              if (x > 0 === y > 0) continue;
              const f = x / (x - y),
                m = u.map((c, j) => c + (v[j] - c) * f),
                g = get === along ? m[2] : along(m);
              if (!lo || g < lo[3]) lo = [...m, g];
              if (!hi || g > hi[3]) hi = [...m, g];
            }
          }
          return lo && hi ? [lo.slice(0, 3), hi.slice(0, 3)] : null;
        };
      for (let k = a + 0.12; k < end; k += 0.5) {
        const q = line(along, k);
        if (q)
          strut(
            q[0].map((v, j) => v - n[j] * 0.1),
            q[1].map((v, j) => v - n[j] * 0.1),
            0.07,
            0.14,
            joist,
          );
      }
      if (rafters >= 1) {
        let lo = 99,
          hi = 0;
        for (const i of T)
          for (let k = 0; k < 3; k++) {
            const z = at(i, k)[2];
            lo = Math.min(lo, z);
            hi = Math.max(hi, z);
          }
        for (let z = lo + 0.25; z < hi - 0.1; z += 0.36) {
          const q = line(v => v[2], z);
          if (q) strut(q[0], q[1], 0.05, 0.04, joist);
        }
        const h = lo + (hi - lo) * laid;
        if (laid > 0.02) for (const i of T) below(i, h, false);
      }
    }
  else if (laid >= 1) for (const { T } of planes.values()) for (const i of T) push(at(i, 0), at(i, 1), at(i, 2), i);

  if (!only && p >= 0.05 && !done) unhung(o, s.mats.length);
  // ---- The scaffold: poles tied with rope, a floor every man's height, a ladder.
  const poly = plot.poly,
    stands = [],
    open = (x, y) =>
      inPoly(poly, x, y) || poly.some((a, i) => plot.street[i] && seg(x, y, a, poly[(i + 1) % poly.length]) < 1.3);
  let ladder = null;
  const up = p > 0.17 && p < 0.965,
    levels = mains.map((_, k) => Math.max(0, Math.floor((Math.min(eavesOf[k], cut(k)) - 0.7) / LIFT) * LIFT)),
    level = Math.max(...levels);
  if (p >= 0.05 && p < 0.965)
    mains.forEach((f, k) =>
      f.forEach((a, i) => {
        const level = levels[k],
          eaves = eavesOf[k],
          b = f[(i + 1) % f.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 2.2) return;
        const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
          n = [u[1], -u[0]],
          pt = (d, e) => [a[0] + u[0] * d + n[0] * e, a[1] + u[1] * d + n[1] * e],
          clear = (d, e) => {
            const q = pt(d, e);
            return (
              open(...q) &&
              near(
                mains.filter(m => m !== f),
                ...q,
              ) > 0.6
            );
          };
        const n0 = Math.max(1, Math.round(l / 2.4)),
          ok = Array.from({ length: n0 + 1 }, (_, j) => clear((l * j) / n0, 1.2));
        if (up)
          for (let j = 0; j <= n0; j++) {
            if (!ok[j]) continue;
            const q = pt((l * j) / n0, 1.2),
              h = Math.min(eaves + 1.1, level + 2.6 + r() * 0.5);
            strut([...q, 0], [...q, h], 0.11, 0.11, pole);
            for (let z = LIFT; z <= level + 0.01; z += LIFT)
              strut([...pt((l * j) / n0, 1.32), z - 0.08], [...pt((l * j) / n0, 0.02), z - 0.08], 0.08, 0.08, pole);
            if (j && ok[j - 1]) {
              for (let z = LIFT; z <= level + LIFT + 0.01 && z < h; z += LIFT)
                strut(
                  [...pt((l * (j - 1)) / n0 - 0.15, 1.2), z],
                  [...pt((l * j) / n0 + 0.15, 1.2), z],
                  0.09,
                  0.09,
                  pole,
                );
              if (level >= LIFT) {
                const [c, d] = [pt((l * (j - 1)) / n0, 0), pt((l * j) / n0, 0)];
                for (const [e0, e1] of [
                  [0.3, 0.66],
                  [0.7, 1.06],
                ]) {
                  const Q = [
                    pt((l * (j - 1)) / n0, e0),
                    pt((l * j) / n0, e0),
                    pt((l * j) / n0, e1),
                    pt((l * (j - 1)) / n0, e1),
                  ];
                  o.quad2(...Q.map(q => [...q, level + 0.02]), board, r());
                  o.quad2(
                    [...Q[2], level - 0.04],
                    [...Q[3], level - 0.04],
                    [...Q[3], level + 0.02],
                    [...Q[2], level + 0.02],
                    board,
                    0.2,
                  );
                }
              }
              if ((j + i) % 3 === 0)
                strut(
                  [...pt((l * (j - 1)) / n0, 1.28), 0.1],
                  [...pt((l * j) / n0, 1.28), Math.min(h, level + LIFT)],
                  0.07,
                  0.07,
                  pole,
                );
            }
          }
        for (let j = 1; j <= n0; j++)
          if (ok[j] && ok[j - 1])
            stands.push([
              ...pt((l * (j - 0.5)) / n0, up && level >= LIFT ? 0.72 : 0.8),
              up && level >= LIFT ? level + 0.03 : 0,
              Math.atan2(-n[1], -n[0]),
              k * 10 + i,
            ]);
        if (up && level >= LIFT && !ladder && n0 > 1) {
          const j = ok.findIndex((v, q) => v && ok[q + 1]);
          if (j >= 0 && clear((l * (j + 0.5)) / n0, 2.6)) {
            const d = (l * (j + 0.5)) / n0,
              A = [pt(d - 0.2, 1.2 + level * 0.28), pt(d + 0.2, 1.2 + level * 0.28)],
              B = [pt(d - 0.2, 1.15), pt(d + 0.2, 1.15)];
            for (const e of [0, 1]) strut([...A[e], 0], [...B[e], level + 0.9], 0.06, 0.07, pole);
            for (let z = 0.3; z < level + 0.8; z += 0.3) {
              const t = z / (level + 0.9),
                g = e => A[e].map((v, q) => v + (B[e][q] - v) * t);
              strut([...g(0), z], [...g(1), z], 0.04, 0.04, pole);
            }
            ladder = pt(d, 1.7 + level * 0.28);
          }
        }
      }),
    );
  // ---- Pegs and lines, trenches, heaps, and what is left of the bricks, timber and slates.
  if (p < 0.16 && !down)
    for (const f of mains)
      f.forEach((a, i) => {
        const b = f[(i + 1) % f.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
          n = [u[1], -u[0]];
        for (const [q, e] of [
          [a, -0.8],
          [b, 0.8],
        ])
          o.box(
            q[0] + u[0] * e - 0.04,
            q[1] + u[1] * e - 0.04,
            0,
            q[0] + u[0] * e + 0.04,
            q[1] + u[1] * e + 0.04,
            0.55,
            pole,
          );
        if (p < 0.1)
          strut(
            [a[0] - u[0] * 0.8, a[1] - u[1] * 0.8, 0.45],
            [b[0] + u[0] * 0.8, b[1] + u[1] * 0.8, 0.45],
            0.035,
            0.035,
            string,
          );
        if (p > 0.02) {
          const w = 0.38;
          o.quad2(
            [a[0] - n[0] * w, a[1] - n[1] * w, 0.05],
            [b[0] - n[0] * w, b[1] - n[1] * w, 0.05],
            [b[0] + n[0] * w, b[1] + n[1] * w, 0.05],
            [a[0] + n[0] * w, a[1] + n[1] * w, 0.05],
            soil,
            0.1,
          );
        }
      });
  const X = poly.map(q => q[0]),
    Y = poly.map(q => q[1]),
    taken = [],
    spot = R => {
      for (let t = 0; t < 160; t++) {
        const x = Math.min(...X) + r() * (Math.max(...X) - Math.min(...X)),
          y = Math.min(...Y) + r() * (Math.max(...Y) - Math.min(...Y)),
          d = near(mains, x, y);
        if (
          !inPoly(poly, x, y) ||
          poly.some((a, i) => seg(x, y, a, poly[(i + 1) % poly.length]) < R + 0.2) ||
          d < R + 1.9 ||
          d > 11 + t * 0.05 ||
          taken.some(q => Math.hypot(q[0] - x, q[1] - y) < R + q[2])
        )
          continue;
        taken.push([x, y, R]);
        return [x, y];
      }
      return null;
    },
    box = (c, w, d, z0, z1, m, a) => {
      const u = [Math.cos(a), Math.sin(a)],
        Q = [
          [-w, -d],
          [w, -d],
          [w, d],
          [-w, d],
        ].map(([i, j]) => [c[0] + u[0] * i - u[1] * j, c[1] + u[1] * i + u[0] * j]);
      for (let i = 0; i < 4; i++) {
        const [a, b] = [Q[i], Q[(i + 1) % 4]];
        o.quad2([...a, z0], [...b, z0], [...b, z1], [...a, z1], m, 0.3);
      }
      o.quad2(...Q.map(q => [...q, z1]), m, 0.6);
    },
    lay = piles(o, r);
  const a0 = Math.atan2(mains[0][1][1] - mains[0][0][1], mains[0][1][0] - mains[0][0][0]),
    big = Math.min(4, Math.max(1, Math.round(mains.reduce((q, f) => q + Math.abs(area(f)), 0) / 45)));
  let store = null;
  for (let i = 0; i < big; i++) {
    const c = spot(1.5);
    if (!c) continue;
    store ||= c;
    if (down) {
      if (p < 0.75) lay.heap(c, 1.7, 0.5 + (1 - p) * 0.9, i % 2 ? rubble : limes, 0.13);
      continue;
    }
    const left = clamp((p < 0.1 ? p * 10 : 1 - ease(p, 0.12, 0.66)) * big - i * 0.6);
    if (left > 0.05) lay.bricks(c, 1.9, 0.98, 0.16 + left * 1.05, a0 + (r() - 0.5) * 0.3);
  }
  if (!down) {
    const c = spot(1.6);
    if (c && p < 0.32) lay.heap(c, 1.8, 1.1 * clamp(p * 9) * (1 - 0.6 * ease(p, 0.16, 0.32)), spoil, 0.08);
    const t = spot(1.9);
    if (t && p > 0.4 && p < 0.76) lay.planks(t, 3.8, 6, 5 - Math.floor(rafters * 4), a0 + 0.06);
    const q = spot(1.2);
    if (q && p > 0.58 && p < 0.92)
      for (const e of [-0.42, 0.42])
        lay.slates(
          [q[0] - Math.sin(a0) * e, q[1] + Math.cos(a0) * e],
          Math.round(6 + 34 * (1 - laid)),
          a0 + 0.2 + e * 0.1,
        );
    const v = spot(0.8);
    if (v && p > 0.1 && p < 0.96) {
      box(v, 0.5, 0.4, 0, 0.12, board, a0);
      lay.heap(v, 0.38, 0.3, limes, 0.04);
    }
  }
  o.foot = foot;
  return { s: o, stands, store, ladder, level, eaves, top };
}
