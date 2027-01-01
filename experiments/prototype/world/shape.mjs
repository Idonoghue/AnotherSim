// Shapes on a fine grid: how far every spot is from an edge, outlines traced back into polygons, and what is left of a
// block once the plots round its edge are taken out.
// Browser-safe, repeatable, and knows nothing of streets or markets.
import { dist, inPoly, toSeg, mixp, sub, unit, left, add, area } from '../../buildings/parcels.mjs';

export const boxOf = (P, pad = 0) => {
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  for (const [x, y] of P) {
    a = Math.min(a, x);
    b = Math.min(b, y);
    c = Math.max(c, x);
    d = Math.max(d, y);
  }
  return [a - pad, b - pad, c + pad, d + pad];
};
// A grid over a box: points every `c` metres. at(i, j) is where a point lies.
export function grid([x0, y0, x1, y1], c) {
  const nx = Math.ceil((x1 - x0) / c) + 1,
    ny = Math.ceil((y1 - y0) / c) + 1;
  return {
    x0,
    y0,
    c,
    nx,
    ny,
    n: nx * ny,
    at: k => [x0 + (k % nx) * c, y0 + Math.floor(k / nx) * c],
    cell: (x, y) => {
      const i = Math.round((x - x0) / c),
        j = Math.round((y - y0) / c);
      return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i;
    },
  };
}
// Marks the points inside a polygon, line by line, so a big shape costs little.
export function fill(g, P, a, v) {
  const [, y0, , y1] = boxOf(P),
    n = P.length;
  for (let j = Math.max(0, Math.ceil((y0 - g.y0) / g.c)); j < g.ny; j++) {
    const y = g.y0 + j * g.c + 1e-7;
    if (y > y1) break;
    const X = [];
    for (let i = 0, k = n - 1; i < n; k = i++)
      if (P[i][1] > y !== P[k][1] > y) X.push(((P[k][0] - P[i][0]) * (y - P[i][1])) / (P[k][1] - P[i][1]) + P[i][0]);
    X.sort((p, q) => p - q);
    for (let k = 1; k < X.length; k += 2)
      for (
        let i = Math.max(0, Math.ceil((X[k - 1] - g.x0) / g.c)),
          e = Math.min(g.nx - 1, Math.floor((X[k] - g.x0) / g.c));
        i <= e;
        i++
      )
        a[j * g.nx + i] = v;
  }
  return a;
}
// Metres from every point to the nearest one where on(k) is true. Exact.
export function far(g, on) {
  const { nx, ny, c } = g,
    INF = 1e12,
    d = new Float64Array(nx * ny),
    line = (f, n) => {
      const v = new Int32Array(n),
        z = new Float64Array(n + 1),
        o = new Float64Array(n);
      let k = 0;
      z[0] = -INF;
      z[1] = INF;
      for (let q = 1; q < n; q++) {
        let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
        while (s <= z[k]) {
          k--;
          s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
        }
        v[++k] = q;
        z[k] = s;
        z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < n; q++) {
        while (z[k + 1] < q) k++;
        o[q] = (q - v[k]) ** 2 + f[v[k]];
      }
      return o;
    };
  for (let k = 0; k < d.length; k++) d[k] = on(k) ? 0 : 1e9;
  for (let i = 0; i < nx; i++) {
    const f = new Float64Array(ny);
    for (let j = 0; j < ny; j++) f[j] = d[j * nx + i];
    line(f, ny).forEach((v, j) => (d[j * nx + i] = v));
  }
  for (let j = 0; j < ny; j++) line(d.slice(j * nx, j * nx + nx), nx).forEach((v, i) => (d[j * nx + i] = v));
  const o = new Float32Array(d.length);
  for (let k = 0; k < o.length; k++) o[k] = Math.sqrt(d[k]) * c;
  return o;
}
// Joined-up pieces of the points where on(k) is true: { of: piece per point or -1, list: [[points]] }
export function pieces(g, on) {
  const of = new Int32Array(g.n).fill(-1),
    list = [];
  for (let s = 0; s < g.n; s++) {
    if (of[s] >= 0 || !on(s)) continue;
    const L = [s],
      id = list.length;
    of[s] = id;
    for (let h = 0; h < L.length; h++) {
      const k = L[h],
        i = k % g.nx;
      for (const q of [i ? k - 1 : -1, i < g.nx - 1 ? k + 1 : -1, k - g.nx, k + g.nx])
        if (q >= 0 && q < g.n && of[q] < 0 && on(q)) {
          of[q] = id;
          L.push(q);
        }
    }
    list.push(L);
  }
  return { of, list };
}
// The lines where f crosses nothing, as closed loops with the inside on the left (outer loops counter-clockwise, holes
// clockwise).
export function trace(g, f) {
  const { nx, ny, c, x0, y0 } = g,
    next = new Map(),
    P = new Map(),
    cross = (k, q) => {
      const id = k < q ? k * 2 + (q - k === 1 ? 0 : 1) : q * 2 + (k - q === 1 ? 0 : 1);
      if (!P.has(id)) {
        const t = f[k] / (f[k] - f[q]),
          a = g.at(k),
          b = g.at(q);
        P.set(id, mixp(a, b, t));
      }
      return id;
    };
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const K = [j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i],
        S = K.map(k => f[k] > 0),
        out = [],
        into = [];
      for (let e = 0; e < 4; e++) {
        const a = S[e],
          b = S[(e + 1) & 3];
        if (a && !b) out.push(cross(K[e], K[(e + 1) & 3]));
        if (!a && b) into.push(cross(K[e], K[(e + 1) & 3]));
      }
      if (out.length === 1) next.set(out[0], into[0]);
      else if (out.length === 2) {
        /* two opposite corners in: keep them apart */ const e0 = S[0]
          ? [
              [0, 3],
              [2, 1],
            ]
          : [
              [1, 0],
              [3, 2],
            ];
        for (const [a, b] of e0) next.set(cross(K[a], K[(a + 1) & 3]), cross(K[b], K[(b + 1) & 3]));
      }
    }
  const loops = [];
  for (const s of [...next.keys()]) {
    if (!next.has(s)) continue;
    const L = [];
    let k = s;
    while (next.has(k)) {
      const q = next.get(k);
      next.delete(k);
      L.push(P.get(k));
      k = q;
    }
    if (L.length > 3) loops.push(L);
  }
  return loops;
}
// Fewer points along an open line, never further than tol from it.
export function thin(p, tol) {
  if (p.length < 3) return p;
  let k = 0,
    m = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = toSeg(p[i], p[0], p.at(-1));
    if (d > m) {
      m = d;
      k = i;
    }
  }
  return m <= tol ? [p[0], p.at(-1)] : [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin(p.slice(k), tol)];
}
// A shape a little bigger all round. For plots: few corners, none very sharp.
export function grow(P, r) {
  const sg = area(P) > 0 ? 1 : -1,
    n = P.length,
    Q = P.filter((p, i) => dist(p, P[(i + 1) % n]) > 0.02),
    m = Q.length;
  return Q.map((p, i) => {
    const a = unit(sub(p, Q[(i + m - 1) % m])),
      b = unit(sub(Q[(i + 1) % m], p)),
      na = left(a).map(v => -v * sg),
      nb = left(b).map(v => -v * sg),
      k = 1 + na[0] * nb[0] + na[1] * nb[1];
    return add(p, [na[0] + nb[0], na[1] + nb[1]], r / Math.max(0.6, k));
  });
}

// What is left of a block when the plots on it are taken out: the one piece that holds `core`, with a straight edge
// along each street and each back wall.
//   block: { poly, st: a flag per edge if it faces a street, on: that street's id }   plots: polygons   core: a spot
//   that must be inside
//   least: anything narrower than this is a sliver and is left out   gap: but a way in from a street between two plots
//   is kept if it is this wide   wall: how far to keep off the plots
// -> { poly (counter-clockwise), street: [1 or 0], on: [street id or null] } or null
export function remnant(block, plots, core, { least = 5.2, gap = 2.7, wall = 0.3, mouth = 9 } = {}) {
  const near = boxOf(block.poly, 2),
    walls = plots
      .filter(p => {
        const b = boxOf(p, 1);
        return b[0] < near[2] && b[1] < near[3] && b[2] > near[0] && b[3] > near[1];
      })
      .map(p => grow(p, wall)),
    g = grid(near, 0.5),
    M = fill(g, block.poly, new Uint8Array(g.n), 1);
  for (const p of [...(block.holes || []), ...walls]) fill(g, p, M, 0);
  const edges = [
      ...block.poly.map((a, i) => [a, block.poly[(i + 1) % block.poly.length], block.st[i] ? block.on[i] : null]),
      ...[...(block.holes || []), ...walls].flatMap(p => p.map((a, i) => [a, p[(i + 1) % p.length], null])),
    ],
    D = far(g, k => !M[k]),
    O = far(g, k => M[k]);
  // How deep inside each point lies, exact near an edge, which is all the tracing needs.
  const deep = new Float32Array(g.n);
  for (let k = 0; k < g.n; k++) {
    const c = M[k] ? D[k] : -O[k];
    if (Math.abs(c) > 1.6) {
      deep[k] = c;
      continue;
    }
    const p = g.at(k);
    let d = 1e9;
    for (const [a, b] of edges) {
      if (
        Math.min(a[0], b[0]) - p[0] > 2.4 ||
        p[0] - Math.max(a[0], b[0]) > 2.4 ||
        Math.min(a[1], b[1]) - p[1] > 2.4 ||
        p[1] - Math.max(a[1], b[1]) > 2.4
      )
        continue;
      d = Math.min(d, toSeg(p, a, b));
    }
    if (d > 1e8) d = Math.abs(c);
    deep[k] = M[k] ? d : -d;
  }
  // Open ground: whatever a round thing `w` across can reach, and the corners beyond it.
  const reach = w => {
      const r = w / 2,
        away = far(g, k => deep[k] >= r - 0.02);
      return Float32Array.from(away, d => r * 1.5 - d);
    },
    wide = reach(least),
    narrow = reach(gap),
    f = Float32Array.from(deep, (d, k) => Math.min(d, wide[k])),
    street = edges.filter(e => e[2] != null),
    touches = p => street.some(([a, b]) => toSeg(p, a, b) < 0.8);
  // Ways in: pieces too narrow to be ground of their own, that run from a street to the open ground.
  const ways = pieces(g, k => deep[k] > 0 && narrow[k] > 0 && f[k] <= 0);
  for (const L of ways.list) {
    let joins = false,
      front = 0;
    for (const k of L) {
      for (const q of [k - 1, k + 1, k - g.nx, k + g.nx]) if (f[q] > 0) joins = true;
      if (deep[k] < 0.55 && touches(g.at(k))) front += g.c;
    }
    if (joins && front > gap * 0.6 && front < mouth)
      for (const k of L)
        for (const q of [k, k - 1, k + 1, k - g.nx, k + g.nx]) f[q] = Math.max(f[q], Math.min(deep[q], narrow[q]));
  }
  const whole = pieces(g, k => f[k] > 0),
    home = whole.of[g.cell(...core)];
  if (!(home >= 0)) return null;
  for (let k = 0; k < g.n; k++) if (f[k] > 0 && whole.of[k] !== home) f[k] = -0.1;
  const loops = trace(g, f).filter(l => Math.abs(area(l)) > 6),
    outer = loops.filter(l => area(l) > 0).sort((a, b) => area(b) - area(a))[0];
  if (!outer) return null;
  // Back to straight lines: each stretch along one street or one wall by itself, corners put back where they were.
  const corners = edges.flatMap(e => [e[0]]),
    snap = p => {
      let b = null,
        d = 0.75;
      for (const c of corners) {
        const q = dist(c, p);
        if (q < d) {
          d = q;
          b = c;
        }
      }
      return b || p;
    },
    tidy = loop => {
      const on = loop.map((p, i) => {
          const m = mixp(p, loop[(i + 1) % loop.length], 0.5);
          let b = null,
            d = 0.12;
          for (const [a, c, id] of street) {
            const q = toSeg(m, a, c);
            if (q < d) {
              d = q;
              b = id;
            }
          }
          return b;
        }),
        n = loop.length;
      let s = on.findIndex((v, i) => v !== on[(i + n - 1) % n]);
      if (s < 0) s = 0;
      const poly = [],
        flag = [];
      for (let i = 0; i < n;) {
        let j = i;
        while (j < n && on[(s + j) % n] === on[(s + i) % n]) j++;
        let run = Array.from({ length: j - i + 1 }, (_, k) => loop[(s + i + k) % n]);
        if (j - i === n) {
          const h = n >> 1;
          run = [...thin(run.slice(0, h + 1), 0.14).slice(0, -1), ...thin(run.slice(h), 0.14)];
        } else run = thin(run, 0.14);
        for (const p of run.slice(0, -1)) {
          poly.push(p);
          flag.push(on[(s + i) % n]);
        }
        i = j;
      }
      const P = [],
        F = [];
      poly.forEach((p, i) => {
        const q = snap(p);
        if (P.length && dist(P.at(-1), q) < 0.45) {
          if (flag[i] != null || F.at(-1) == null) F[F.length - 1] = flag[i];
          return;
        }
        P.push(q);
        F.push(flag[i]);
      });
      if (dist(P[0], P.at(-1)) < 0.45) {
        P.pop();
        F.pop();
      }
      for (let i = P.length - 1; i >= 0 && P.length > 4; i--) {
        const n = P.length,
          a = (i + n - 1) % n,
          b = (i + 1) % n;
        if (F[a] === F[i] && toSeg(P[i], P[a], P[b]) < 0.06) {
          P.splice(i, 1);
          F.splice(i, 1);
        }
      }
      return [P, F];
    };
  // a plot standing by itself inside is cut out along a seam, so the outline stays one loop
  let [poly, on] = tidy(outer);
  for (const h of loops.filter(l => area(l) < 0 && inPoly(outer, l[0]))) {
    const [H] = tidy(h);
    let b = [1e9];
    poly.forEach((p, i) =>
      H.forEach((q, j) => {
        const d = dist(p, q);
        if (d < b[0]) b = [d, i, j];
      }),
    );
    const [, i, j] = b,
      ring = [...H.slice(j), ...H.slice(0, j + 1)];
    poly = [...poly.slice(0, i + 1), ...ring, poly[i], ...poly.slice(i + 1)];
    on = [...on.slice(0, i), ...ring.map(() => null), null, on[i], ...on.slice(i + 1)];
    on.length = poly.length;
  }
  return { poly, street: on.map(v => (v == null ? 0 : 1)), on };
}
