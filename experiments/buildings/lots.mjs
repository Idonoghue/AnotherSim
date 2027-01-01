// Buildings on lots of any shape. A kit builds a straight building with the street along y = 0. In a row it is set down
// as it is, or eased a little where the street curves.
// On a corner it either stays a rectangle or turns the corner as an L with a proper mitre. Nothing is ever squeezed to
// a point: what doesn't fit becomes yard.
import { turnSeed } from './leaf.mjs';
import { Scene, rng } from './core.mjs';
import { make, KITS, TABLES } from './kits.mjs';
import * as P from './parts.mjs';
import { srgb } from './shade.mjs';
import { turret } from './walkup.mjs';
import { sub, add, len, unit, dist, crs, dt, mixp, left, area, inPoly, toSeg, meet, mean } from './parcels.mjs';
const holds = (p, q, tol = 0.2) => inPoly(p, q) || p.some((a, i) => toSeg(q, a, p[(i + 1) % p.length]) < tol),
  seg = (p, a, b, tol) => {
    const n = Math.ceil(dist(a, b) / 1.2);
    for (let i = 0; i <= n; i++) if (!holds(p, mixp(a, b, i / n), tol)) return false;
    return true;
  };

// What a lot looks like from its streets. poly: corners counter-clockwise. street[i]: edge i faces one. Returns runs of
// frontage, each split into legs at real corners.
export function read(poly, street) {
  const n = poly.length,
    runs = [];
  if (street.every(Boolean)) {
    const c = poly.map((p, i) => {
        const a = unit(sub(p, poly[(i + n - 1) % n])),
          b = unit(sub(poly[(i + 1) % n], p));
        return Math.atan2(crs(a, b), dt(a, b));
      }),
      k = c.indexOf(Math.max(...c));
    const pts = Array.from({ length: n + 1 }, (_, i) => poly[(k + i) % n]);
    runs.push({ pts, all: true });
  } else
    for (let i = 0; i < n; i++)
      if (street[i] && !street[(i + n - 1) % n]) {
        const pts = [poly[i]];
        let j = i;
        while (street[j % n]) pts.push(poly[++j % n]);
        runs.push({
          pts,
          inA: unit(sub(poly[(i + n - 1) % n], poly[i])),
          inB: unit(sub(poly[(j + 1) % n], poly[j % n])),
        });
      }
  for (const r of runs) {
    // a corner is a turn of 35 degrees or more within 6 m; gentler bends are a curved street
    const P0 = r.pts,
      turn = P0.map((p, i) =>
        i && i < P0.length - 1
          ? Math.atan2(crs(sub(p, P0[i - 1]), sub(P0[i + 1], p)), dt(sub(p, P0[i - 1]), sub(P0[i + 1], p)))
          : 0,
      );
    r.legs = [];
    let cur = [P0[0]],
      i = 1;
    while (i < P0.length) {
      let j = i,
        sum = turn[i],
        l = 0;
      while (j + 1 < P0.length - 1 && l + dist(P0[j], P0[j + 1]) < 6 && Math.abs(turn[j]) > 0.05) {
        l += dist(P0[j], P0[j + 1]);
        j++;
        sum += turn[j];
      }
      if (i < P0.length - 1 && sum > 0.6) {
        // cut or rounded corners are treated as one point where the two streets would meet
        const A = sub(P0[i], P0[i - 1]),
          B = sub(P0[Math.min(j + 1, P0.length - 1)], P0[j]),
          m = j > i ? meet(P0[i], unit(A), P0[j], unit(B)) : null,
          C = m && m[0] > -0.1 && m[0] < 9 ? m[2] : mixp(P0[i], P0[j], 0.5);
        cur.push(C);
        r.legs.push(cur);
        cur = [C];
        cur.cut = dist(P0[i], P0[j]);
        r.legs.at(-1).next = cur.cut;
        i = j + 1;
      } else {
        cur.push(P0[i]);
        i++;
      }
    }
    r.legs.push(cur);
    r.long = r.pts.reduce((s, p, i) => (i ? s + dist(p, r.pts[i - 1]) : 0), 0);
  }
  return runs.sort((a, b) => b.long - a.long);
}
const lenOf = l => l.reduce((s, p, i) => (i ? s + dist(p, l[i - 1]) : 0), 0);
const trimTo = (l, L) => {
  const o = [l[0]];
  let s = 0;
  for (let i = 1; i < l.length; i++) {
    const d = dist(l[i], l[i - 1]);
    if (s + d >= L) {
      o.push(mixp(l[i - 1], l[i], (L - s) / d));
      return o;
    }
    s += d;
    o.push(l[i]);
  }
  return o;
};
const thinOut = (l, gap) => {
  const o = [l[0]];
  for (let i = 1; i < l.length - 1; i++)
    if (dist(l[i], o.at(-1)) > gap && dist(l[i], l.at(-1)) > gap * 0.6) o.push(l[i]);
  o.push(l.at(-1));
  return o;
};

// Corner buildings in an L: how deep each arm is, and how the corner is cut (width, how often).
const WINGS = {
  walkup: [
    13,
    [
      [0, 3],
      [3, 2],
      [2.6, 1],
    ],
  ],
  shops: [
    13,
    [
      [3.4, 5],
      [0, 1],
      [5, 1],
    ],
  ],
  office: [
    15,
    [
      [0, 2],
      [3.6, 2],
      [5.5, 2],
    ],
  ],
};
// Least width each kit can stand, and styles that only work with a straight front of their own.
const LEAST = { office: 14, deco: 20, modern: 20, rowhouses: 6, walkup: 7, shops: 6.4 },
  SETPIECE = {
    shops: [
      'bank',
      'cinema',
      'motor',
      'diner',
      'filling',
      'strip',
      'market',
      'burger',
      'arcade',
      'falsefront',
      'mainstreet',
    ],
    walkup: ['decker', 'tudor'],
    office: ['gothic', 'hotel'],
    rowhouses: ['tudor', 'painted'],
  };
const along = l => {
  const S = [0];
  for (let i = 1; i < l.length; i++) S.push(S[i - 1] + dist(l[i], l[i - 1]));
  const L = S.at(-1);
  return {
    L,
    at: s => {
      s = Math.max(0, Math.min(L, s));
      let i = 1;
      while (i < l.length - 1 && S[i] < s) i++;
      return mixp(l[i - 1], l[i], (s - S[i - 1]) / (S[i] - S[i - 1] || 1));
    },
  };
};
const bowOf = l => Math.max(0, ...l.map(p => Math.abs(crs(unit(sub(l.at(-1), l[0])), sub(p, l[0])))));

// One house or terrace in a row. The front is straight unless the street really curves; then it turns a little at a
// time.
function rowChart(lot, kit) {
  const f = lot.front,
    A = along(f),
    bow = bowOf(f),
    n = bow < 0.45 ? 1 : Math.max(2, Math.round(A.L / (kit === 'rowhouses' ? 6.2 : 7))),
    F = Array.from({ length: n + 1 }, (_, i) => A.at((A.L * i) / n)),
    dir = i => unit(sub(F[Math.min(n, i + 1)], F[Math.max(0, i - 1)])),
    p = lot.poly,
    k = p.findIndex(q => dist(q, F[n]) < 0.1),
    sideOf = (at, d, other) => {
      const N = left(d);
      if (!other || dist(at, other) < 5) return N;
      const v = unit(sub(other, at));
      return dt(v, N) > 0.985 ? v : N;
    };
  if (A.L < LEAST[kit]) return null;
  const V = F.map((_, i) => left(dir(i)));
  V[0] = sideOf(F[0], n > 1 ? unit(sub(F[1], F[0])) : dir(0), lot.cutBack ? null : p.at(-1));
  V[n] = sideOf(F[n], n > 1 ? unit(sub(F[n], F[n - 1])) : dir(n), lot.cutBack || k < 0 ? null : p[(k + 1) % p.length]);
  if (bow >= 0.3 && n === 1) {
    const mid = A.at(A.L / 2),
      s = crs(unit(sub(F[1], F[0])), sub(mid, F[0]));
    if (s > 0) for (let i = 0; i < 2; i++) F[i] = add(F[i], V[i], s);
  }
  let D = lot.D;
  const B = () => F.map((q, i) => add(q, V[i], D));
  while (D > 11 && !(seg(p, F[0], B()[0], 0.4) && seg(p, F[n], B()[n], 0.4) && seg(p, B()[0], B()[n], 0.5))) D -= 0.5;
  const Q = B(),
    taper = dist(Q[0], Q[n]) / dist(F[0], F[n]);
  if (
    D < 10.5 ||
    taper < 0.74 ||
    taper > 1.32 ||
    !sound(F, Q) ||
    F.some((q, i) => i < n && !seg(p, add(q, V[i], 0.8), add(F[i + 1], V[i + 1], 0.8), 0.7)) ||
    F.some((q, i) => !holds(p, mixp(q, Q[i], 0.5), 0.6) || !holds(p, Q[i], 0.7))
  )
    return null;
  return done(F, Q, { corner: 0 });
}
// An L round a corner. Outside the corner square both arms are plain straight buildings; only the square itself is
// mitred.
function cornerChart(lot, kit, r) {
  const [deep, cuts] = WINGS[kit] || [],
    a = along(lot.a),
    b = along(lot.b),
    deg = lot.inner * 57.2958;
  if (!deep || deg < 83 || deg > 152 || bowOf(lot.a) > 0.8 || bowOf(lot.b) > 0.8) return null;
  const C = lot.a.at(-1),
    da = unit(sub(C, lot.a[0])),
    db = unit(sub(lot.b.at(-1), C)),
    inner = Math.PI - Math.atan2(crs(da, db), dt(da, db));
  let k = r() * cuts.reduce((s, q) => s + q[1], 0),
    cut = cuts[0][0];
  for (const [w, o] of cuts)
    if ((k -= o) <= 0) {
      cut = w;
      break;
    }
  if (lot.bite > 1) cut = Math.max(cut, lot.bite + 0.3);
  if (deg > 126) cut = lot.bite > 1 ? lot.bite + 0.3 : 0;
  const q = cut / (2 * Math.sin(inner / 2)),
    roundIt = cut > 2.5 && r.chance(0.35);
  for (let w = deep; w >= 9.5; w -= 0.5) {
    const t = w / Math.tan(inner / 2);
    if (q > t * 0.8 || a.L - t < 2.5 || b.L - t < 2.5) continue;
    const na = left(da),
      nb = left(db),
      M = add(add(C, da, -t), na, w),
      Fa = [lot.a[0], add(C, da, -t)],
      Fb = [add(C, db, t), lot.b.at(-1)],
      p0 = add(C, da, -q),
      p1 = add(C, db, q),
      nose = !cut
        ? [C]
        : roundIt
          ? [0, 0.25, 0.5, 0.75, 1].map(u => {
              const e = 1 - u;
              return [
                p0[0] * e * e + 2 * C[0] * u * e + p1[0] * u * u,
                p0[1] * e * e + 2 * C[1] * u * e + p1[1] * u * u,
              ];
            })
          : [p0, p1],
      F = [...Fa, ...nose, ...Fb],
      B = [add(Fa[0], na, w), M, ...nose.map(() => M), M, add(Fb[1], nb, w)];
    if (
      !seg(lot.poly, F[0], B[0], 0.4) ||
      !seg(lot.poly, F.at(-1), B.at(-1), 0.4) ||
      !seg(lot.poly, B[0], M, 0.4) ||
      !seg(lot.poly, M, B.at(-1), 0.4) ||
      !sound(F, B)
    )
      continue;
    return done(F, B, { corner: 1, kind: 'wings', nose: [2, 1 + nose.length], cut, inner, wing: w });
  }
  return null;
}
// Every strip between front and back has to stay the right way round, or walls would fold over each other.
function sound(F, B) {
  for (let i = 0; i < F.length - 1; i++) {
    const f = sub(F[i + 1], F[i]),
      b = sub(B[i + 1], B[i]);
    if (
      len(f) < 0.3 ||
      crs(f, sub(B[i], F[i])) < 0.8 * len(f) ||
      crs(f, sub(B[i + 1], F[i + 1])) < 0.8 * len(f) ||
      dt(b, f) < -0.01
    )
      return false;
  }
  return true;
}
function done(F, B, o) {
  const n = F.length - 1,
    S = [0],
    dirs = [];
  for (let i = 1; i <= n; i++) {
    S.push(S[i - 1] + dist(F[i], F[i - 1]));
    dirs.push(unit(sub(F[i], F[i - 1])));
  }
  const N = F.map((_, i) => {
    const a = left(dirs[Math.max(0, i - 1)]),
      b = left(dirs[Math.min(n - 1, i)]),
      k = 1 / Math.max(0.35, 1 + dt(a, b));
    return [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
  });
  const deep = F.map((p, i) => dist(p, B[i])),
    D = deep.reduce((s, d, i) => s + d * ((S[Math.min(n, i + 1)] - S[Math.max(0, i - 1)]) / 2), 0) / S[n];
  return { F, B, N, S, W: S[n], D, foot: Math.abs(area([...F, ...B.slice().reverse()])), ...o };
}

// Move the finished model. Bends are slid a little along the front so that they fall between windows.
export function bend(s, from, massFrom, c) {
  const n = s.n,
    W = c.W,
    D = c.kitD,
    m = c.F.length - 1,
    glass = [],
    pos = s.pos.slice(from * 9, n * 9),
    mat = s.mat.slice(from, n),
    sd = s.seed.slice(from, n),
    piv = s.piv.slice(from, n);
  for (let i = 0; i < mat.length; i++) {
    if (s.mats[mat[i]].type !== 'glass') continue;
    const o = i * 9,
      y0 = Math.min(pos[o + 1], pos[o + 4], pos[o + 7]),
      y1 = Math.max(pos[o + 1], pos[o + 4], pos[o + 7]);
    if (y1 - y0 < 0.05 && y1 < 5)
      glass.push([Math.min(pos[o], pos[o + 3], pos[o + 6]), Math.max(pos[o], pos[o + 3], pos[o + 6])]);
  }
  glass.sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let x = 0;
  for (const [a, b] of glass) {
    if (a - x > 0.25) gaps.push([x, a]);
    x = Math.max(x, b);
  }
  const U = c.S.slice(),
    sharp = i => {
      const d = unit(sub(c.F[i], c.F[i - 1])),
        e = unit(sub(c.F[i + 1], c.F[i]));
      return Math.abs(Math.atan2(crs(d, e), dt(d, e)));
    };
  for (let i = 1; i < m; i++) {
    if (sharp(i) < 0.12) continue;
    let b = null;
    for (const [p, q] of gaps) {
      const g = Math.max(p + 0.12, Math.min(q - 0.12, c.S[i]));
      if (!b || Math.abs(g - c.S[i]) < Math.abs(b - c.S[i])) b = g;
    }
    if (b !== null && Math.abs(b - c.S[i]) < 1.7) U[i] = b;
  }
  for (let i = 1; i < m; i++) U[i] = Math.max(U[i - 1] + 0.4, U[i]);
  U[m] = W;
  for (let i = m - 1; i > 0; i--) U[i] = Math.min(U[i + 1] - 0.4, U[i]);
  c.U = U;
  const cell = u => {
      let i = 0;
      while (i < m - 1 && u > U[i + 1]) i++;
      return i;
    },
    map = (i, u, v) => {
      const t = (u - U[i]) / (U[i + 1] - U[i]),
        F = mixp(c.F[i], c.F[i + 1], t);
      if (v <= 0) return add(F, mixp(c.N[i], c.N[i + 1], t), v);
      const B = mixp(c.B[i], c.B[i + 1], t),
        d = sub(B, F);
      return v <= D ? add(F, d, v / D) : add(B, unit(d), v - D);
    };
  c.map = (u, v) => map(cell(u), u, v);
  // Pinned pieces turn to face the way the ground under them now faces. Where the land is squeezed to nothing there is
  // no room, so they go.
  const pins = s.pins.map(([u, v]) => {
    const i = cell(u),
      p = map(i, u, v),
      a = map(i, u + 0.1, v),
      b = map(i, u, v + 0.1),
      room = crs(sub(a, p), sub(b, p)) * 100,
      d = unit(sub(a, p));
    return { u, v, p, d, off: v > 2 && room < 0.25 + 0.7 * (Math.abs(Math.sin(u * 12.9 + v * 78.2) * 43758.5) % 1) };
  });
  const HARD = new Set(['brick', 'stone', 'clap', 'plain', 'conc']),
    tally = {};
  for (let k = 0; k < mat.length; k++)
    if (HARD.has(s.mats[mat[k]].type) && !s.mats[mat[k]].core && pos[k * 9 + 1] < 2.5 && pos[k * 9 + 2] > 4)
      tally[mat[k]] =
        (tally[mat[k]] || 0) + Math.abs(pos[k * 9 + 3] - pos[k * 9]) + Math.abs(pos[k * 9 + 5] - pos[k * 9 + 2]);
  c.wall = +(Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0] ?? mat[0]);
  if (c.nose) {
    const u = (U[c.nose[0]] + U[c.nose[1]]) / 2,
      near = s.masses.slice(massFrom).filter(q => q[0] < u + 0.5 && q[3] > u - 0.5 && q[1] < 5);
    c.top = Math.max(0, ...near.map(q => q[5]));
    c.front = Math.min(4, ...near.map(q => q[1]));
  }
  s.n = from;
  s.pin = 0;
  const put = (P, i, k) => {
    const o = s.n;
    s.tri(P[0], P[1], P[2], mat[k], sd[k]);
    for (let q = 0; q < 3; q++) {
      const w = map(i, P[q][0], P[q][1]);
      s.pos[o * 9 + q * 3] = w[0];
      s.pos[o * 9 + q * 3 + 1] = w[1];
    }
  };
  for (let k = 0; k < mat.length; k++) {
    const o = k * 9,
      P = [0, 3, 6].map(q => [
        Math.max(-0.4, Math.min(W + 0.4, pos[o + q])),
        Math.min(D + 0.5, pos[o + q + 1]),
        pos[o + q + 2],
      ]); // mouldings and fire escapes stop at the neighbour's wall
    if (piv[k]) {
      const g = pins[piv[k]];
      if (g.off) continue;
      s.pin = piv[k];
      s.tri(
        ...P.map(p => {
          const x = p[0] - g.u,
            y = p[1] - g.v;
          return [g.p[0] + g.d[0] * x - g.d[1] * y, g.p[1] + g.d[1] * x + g.d[0] * y, p[2]];
        }),
        mat[k],
        sd[k],
      );
      s.pin = 0;
      continue;
    }
    const lo = Math.min(P[0][0], P[1][0], P[2][0]),
      hi = Math.max(P[0][0], P[1][0], P[2][0]),
      i0 = cell(lo + 1e-4),
      i1 = cell(hi - 1e-4);
    if (i0 >= i1) {
      put(P, i0, k);
      continue;
    }
    let rest = P; // cut along each bend it crosses
    for (let i = i0; i <= i1; i++) {
      let part = rest;
      if (i < i1) {
        const x = U[i + 1],
          A = [],
          B = [];
        for (let q = 0; q < rest.length; q++) {
          const a = rest[q],
            b = rest[(q + 1) % rest.length];
          (a[0] <= x ? A : B).push(a);
          if (a[0] <= x !== b[0] <= x) {
            const t = (x - a[0]) / (b[0] - a[0]),
              e = [x, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
            A.push(e);
            B.push(e);
          }
        }
        part = A;
        rest = B;
      }
      for (let q = 1; q < part.length - 1; q++) put([part[0], part[q], part[q + 1]], i, k);
    }
  }
  s.pins = pins.map(g => g.p);
  for (const l of s.lamps) {
    const p = c.map(l.p[0], l.p[1]);
    l.p[0] = p[0];
    l.p[1] = p[1];
  }
  const M = s.masses.splice(massFrom);
  s.foot = [];
  s.prisms = [];
  for (const q of M) {
    const E = [q[0], ...U.filter(u => u > q[0] + 0.1 && u < q[3] - 0.1), q[3]];
    for (let i = 0; i < E.length - 1; i++) {
      const k = cell((E[i] + E[i + 1]) / 2),
        Q = [
          [E[i], q[1]],
          [E[i + 1], q[1]],
          [E[i + 1], q[4]],
          [E[i], q[4]],
        ].map(([u, v]) => map(k, u, v));
      s.masses.push(...slabs(Q, q[2], q[5]));
      s.prisms.push([Q, q[2], q[5]]);
      if (q[2] < 1.5) s.foot.push(Q);
    }
  }
}
// A four-sided block as a few plain boxes, for shadows at a distance.
function slabs(Q, z0, z1) {
  const y = Q.map(p => p[1]),
    a = Math.min(...y),
    b = Math.max(...y),
    n = Math.max(1, Math.min(5, Math.round((b - a) / 4))),
    o = [];
  for (let i = 0; i < n; i++) {
    const v = a + ((b - a) * (i + 0.5)) / n,
      X = [];
    Q.forEach((p, j) => {
      const q = Q[(j + 1) % 4];
      if (p[1] > v !== q[1] > v) X.push(p[0] + ((q[0] - p[0]) * (v - p[1])) / (q[1] - p[1]));
    });
    if (X.length > 1)
      o.push([Math.min(...X), a + ((b - a) * i) / n, z0, Math.max(...X), a + ((b - a) * (i + 1)) / n, z1]);
  }
  return o;
}

// The biggest rectangle that fits, facing a street and close to the corner if there is one.
const SQUARE = {
  house: [[9, 17], [17, 26], 1],
  factory: [[24, 64], [25, 46], 2],
  deco: [[22, 40], [22, 34], 2],
  modern: [[22, 42], [22, 34], 2],
  office: [[14, 34], [15, 28], 2],
  walkup: [[8, 22], [13, 25], 1],
  shops: [[7, 24], [12, 23], 1],
  rowhouses: [[7, 30], [15, 24], 1],
};
export function square(lot, kit) {
  const [[w0, w1], [d0, d1]] = SQUARE[kit],
    poly = lot.poly,
    C = lot.kind === 'corner' ? lot.a.at(-1) : null,
    fronts = lot.kind === 'corner' ? [lot.a, lot.b] : [lot.front];
  let best = null;
  for (const l of fronts) {
    const L = dist(l[0], l.at(-1)),
      d = unit(sub(l.at(-1), l[0])),
      n = left(d),
      bow = Math.max(0, ...l.map(q => dt(sub(q, l[0]), n)));
    if (L < 5) continue;
    for (const back of [0, 0.8, 2])
      for (let D = d1; D >= d0; D -= 1)
        for (let W = Math.min(w1, L + 6); W >= w0; W -= 1) {
          if (best && W * D <= best.score) break;
          for (let t = Math.min(0, L - W); t <= Math.max(0, L - W) + 0.01; t += 0.5) {
            const p = add(add(l[0], d, t), n, back + bow),
              e = add(p, d, W),
              gap = C ? Math.min(dist(p, C), dist(e, C)) : 0,
              score = W * D * (1 - back * 0.03 - gap * 0.012);
            if (best && score <= best.score) continue;
            const Q = [p, e, add(e, n, D), add(p, n, D)];
            if ([0, 1, 2, 3].every(i => seg(poly, Q[i], Q[(i + 1) % 4], 0.15)))
              best = { at: p, a: Math.atan2(d[1], d[0]), W, D, Q, area: W * D, score };
          }
        }
  }
  if (best) {
    const E = poly.map((a, i) => [a, poly[(i + 1) % poly.length], lot.street[i]]).filter(e => e[2]),
      open = (a, b) => {
        const m = mixp(a, b, 0.3),
          v = unit(sub(b, a));
        return E.some(([x, y]) => toSeg(m, x, y) < 7 && Math.abs(crs(v, unit(sub(y, x)))) < 0.75);
      };
    best.left = open(best.Q[0], best.Q[3]);
    best.right = open(best.Q[1], best.Q[2]);
  }
  return best;
}
// lot: from parcels.mjs. Returns the finished model in place, or null if this kind of building doesn't suit the lot.
export function build(kit, seed, lot, st = {}, lod) {
  const r = rng(seed * 313 + 7),
    s = new Scene(),
    alone = kit === 'house' || kit === 'factory' || kit === 'deco' || kit === 'modern';
  if (lod) Object.assign(s, lod);
  s.info = {};
  s.bendable();
  let c = null;
  if (!alone)
    c =
      lot.kind === 'row'
        ? rowChart(lot, kit)
        : lot.kind === 'corner' && kit !== 'rowhouses'
          ? cornerChart(lot, kit, r)
          : null;
  if (kit === 'rowhouses' && !c) return null;
  const skip =
    c && (c.corner || c.F.length > 2)
      ? c.corner
        ? SETPIECE[kit]
        : SETPIECE[kit]?.filter(k => k !== 'mainstreet')
      : undefined;
  if (
    skip &&
    st.built &&
    !Object.entries(TABLES[kit]).some(
      ([k, v]) => !skip.includes(k) && st.built >= v.built[0] - 6 && st.built <= v.built[1] + 8,
    )
  )
    c = null;
  const q = c ? null : square(lot, kit);
  if (!c && !q) return null;
  if (c) {
    c.kitD = c.corner ? Math.max(14, c.D) : c.D;
    make(
      s,
      kit,
      seed,
      {
        ...st,
        mid: c.corner ? true : (lot.next?.[1] ?? true),
        first: c.corner ? false : !(lot.next?.[0] ?? true),
        chart: c,
        bend,
        skip,
      },
      c.W,
      c.kitD,
    );
    corner(s, kit, seed, c, st);
  } else {
    make(
      s,
      kit,
      seed,
      {
        ...st,
        mid: !q.right && lot.kind !== 'tip' && kit !== 'house',
        first: q.left || lot.kind === 'tip' || kit === 'house',
      },
      q.W,
      q.D,
    );
    turn(s, q.at, q.a);
  }
  return {
    s,
    way: c ? (c.corner ? 'L' : c.F.length > 2 ? 'curved' : 'row') : 'square',
    c,
    q,
    style: s.info.name,
    area: Math.abs(area(lot.poly)),
    built: c ? c.foot : q.area,
    lot,
  };
}
// For trying single shapes: a lot from corners and a list of which edges face a street.
export function lotFrom(poly, street) {
  const R = read(poly, street)[0];
  if (!R) return null;
  const [a, b] = R.legs,
    back = (l, v) => {
      let k = 34;
      while (k > 8 && !seg(poly, l, add(l, v, k), 0.3)) k -= 0.5;
      return k;
    };
  if (!b) {
    const d = unit(sub(a.at(-1), a[0])),
      n = left(d);
    return {
      kind: 'row',
      poly: [...a, ...poly.filter(p => !a.some(q => dist(p, q) < 0.1))],
      street,
      front: a,
      D: Math.min(26, back(a[0], n), back(a.at(-1), n)),
      next: [true, true],
      cutBack: 1,
    };
  }
  const da = unit(sub(a.at(-1), a.at(-2))),
    db = unit(sub(b[1], b[0]));
  return {
    kind: 'corner',
    poly,
    street,
    a,
    b,
    inner: Math.PI - Math.atan2(crs(da, db), dt(da, db)),
    bite: a.next || 0,
  };
}
// The turret older corner buildings put where two streets meet. It hangs from the first floor, over the cut.
function corner(s, kit, seed, c, st) {
  const r = rng(seed * 419 + 5);
  if (
    !c.corner ||
    c.turret ||
    c.cut < 2.3 ||
    c.cut > 4.2 ||
    c.inner > 2.2 ||
    c.top < 9 ||
    st.ruin > 0 ||
    st.empty > 0 ||
    !['walkup', 'shops', 'office'].includes(kit) ||
    (st.built ?? 1905) > 1931 ||
    !r.chance(0.5)
  )
    return;
  s.pin = 0;
  const a = c.map((c.U[c.nose[0]] + c.U[c.nose[1]]) / 2, (c.front > 1.2 ? c.front : 0) + 0.5),
    m = P.mats(
      s,
      r,
      { ...st, old: st.old, hist: rng(3), roll: rng(4) },
      { roof: r.pick([0x4a4e52, 0x5c4a44, 0x3c4a50]) },
    ),
    q = { ...st, roll: rng(seed), hist: rng(seed + 1) };
  m.wall = c.wall;
  m.infill = m.newframe = m.trim;
  const R = Math.min(2.3, c.cut * 0.62),
    z0 = 4.2,
    z1 = c.top + r.range(0.8, 2),
    n = Math.max(1, Math.round((z1 - z0) / 3.3)),
    fh = (z1 - z0) / n,
    rows = Array.from({ length: n }, (_, i) => ({ z: z0 + i * fh + 0.95, h: fh - 1.5, sill: 0.95 }));
  s.cyl(a[0], a[1], z0 - 1.5, 0.5, z0, R - 0.05, 10, m.trim);
  turret(
    s,
    m,
    r,
    q,
    a[0],
    a[1],
    R,
    z0,
    z1,
    rows,
    { fh, wall: m.wall, spand: null, cap: m.trim, dome: r.chance(0.6) ? m.copper : m.shingle },
    r.pick(['cone', 'cone', 'dome']),
  );
}
// Set a finished model down at any angle.
export function turn(s, [x, y], a) {
  const c = Math.cos(a),
    n = Math.sin(a),
    M = s.masses,
    at = ([u, v]) => [x + c * u - n * v, y + n * u + c * v];
  s.prisms = M.map(q => [
    [
      [q[0], q[1]],
      [q[3], q[1]],
      [q[3], q[4]],
      [q[0], q[4]],
    ].map(at),
    q[2],
    q[5],
  ]);
  s.foot = M.filter(q => q[2] < 1.5).map(q =>
    [
      [q[0], q[1]],
      [q[3], q[1]],
      [q[3], q[4]],
      [q[0], q[4]],
    ].map(at),
  );
  if (s.pins) s.pins = s.pins.map(at);
  for (let i = 0; i < s.n * 3; i++) {
    const u = s.pos[i * 3],
      v = s.pos[i * 3 + 1];
    s.pos[i * 3] = x + c * u - n * v;
    s.pos[i * 3 + 1] = y + n * u + c * v;
  }
  for (let i = 0; i < s.n; i++) if (s.seed[i] < 0) s.seed[i] = turnSeed(s.seed[i], c, n);
  for (const m of s.mats) {
    if (m.spot) m.spot = [...at(m.spot), m.spot[2]];
    if (m.dir != null) m.dir += a;
    if (m.axis) m.axis = [c * m.axis[0] - n * m.axis[1], n * m.axis[0] + c * m.axis[1], m.axis[2]];
  }
  for (const l of s.lamps) {
    const [u, v] = l.p;
    l.p[0] = x + c * u - n * v;
    l.p[1] = y + n * u + c * v;
  }
  s.masses = M.flatMap(q =>
    slabs(
      [
        [q[0], q[1]],
        [q[3], q[1]],
        [q[3], q[4]],
        [q[0], q[4]],
      ].map(([u, v]) => [x + c * u - n * v, y + n * u + c * v]),
      q[2],
      q[5],
    ),
  );
  return s;
}
export { TABLES, KITS, P, srgb, lenOf };
