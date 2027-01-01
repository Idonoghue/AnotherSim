// The light version of a finished model: the same thing with less in it, never another thing. It is cut down from the
// full model, so it has the same materials, colours, seeds and age, and stands in the same spot.
//   lighter(s, { px, off, leaves })   s: a Scene, set on its ground. px: metres to a pixel where the light one is
//   looked at. off: how far a surface may shift, at most. Changes s and returns it.
// What goes: loose pieces no bigger than a pixel or so, whole, never in part; the underside of a tin roof, which nobody
// sees from above and which would show through a roof of fewer corners; leaves, one in a few staying and grown to cover
// for the rest; corners of round and soft things that lie closer together than a pixel; and corners that aren't needed,
// because without them no surface shifts by more than `off`. The line between two materials and every open edge stay
// where they are, or there would be holes.
import { hypot, log2 } from '../core/sums.mjs';
const SOFT = { heap: 2, hide: 0.5, bark: 1, dirt: 2, wicker: 1, pots: 1, cloth: 1, canvas: 1 };
export function lighter(s, { px = 0.5, off = px * 0.25, leaves = 5 } = {}) {
  const n = s.n,
    P = s.pos,
    up = new Int32Array(n * 3),
    find = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
  // Corners that are one spot, to the centimetre, by a table of whole numbers: strings would take ten times as long.
  const table = 1 << Math.ceil(log2(n * 6 + 16)),
    head = new Int32Array(table).fill(-1),
    spot = new Int32Array(n * 3),
    K = new Int32Array(n * 9),
    first = new Int32Array(n * 3);
  let spots = 0;
  for (let i = 0; i < n * 9; i++) K[i] = Math.round(P[i] * 100);
  for (let i = 0; i < n * 3; i++) {
    const x = K[i * 3],
      y = K[i * 3 + 1],
      z = K[i * 3 + 2];
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (table - 1);
    for (; ; h = (h + 1) & (table - 1)) {
      const k = head[h];
      if (k < 0) {
        head[h] = spots;
        first[spots] = i;
        up[spots] = spots;
        spot[i] = spots++;
        break;
      }
      const f = first[k] * 3;
      if (K[f] === x && K[f + 1] === y && K[f + 2] === z) {
        spot[i] = k;
        break;
      }
    }
  }
  for (let t = 0; t < n; t++) {
    const a = find(spot[t * 3]);
    up[find(spot[t * 3 + 1])] = a;
    up[find(spot[t * 3 + 2])] = a;
  }
  // How large each joined piece is: its three sides, the longest first, and how much there is to see of it.
  const box = new Map();
  for (let t = 0; t < n; t++) {
    const c = find(spot[t * 3]);
    let b = box.get(c);
    if (!b) box.set(c, (b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0, 0, s.mats[s.mat[t]].type === 'hide']));
    {
      const j = t * 9,
        a = P[j + 3] - P[j],
        e = P[j + 4] - P[j + 1],
        f = P[j + 5] - P[j + 2],
        u = P[j + 6] - P[j],
        v = P[j + 7] - P[j + 1],
        w = P[j + 8] - P[j + 2];
      b[6] += hypot(e * w - f * v, f * u - a * w, a * v - e * u) / 2;
      b[7]++;
    }
    for (let q = 0; q < 9; q++) {
      const v = P[t * 9 + q],
        a = q % 3;
      if (v < b[a]) b[a] = v;
      if (v > b[a + 3]) b[a + 3] = v;
    }
  }
  const small = new Map();
  for (const [c, b] of box) {
    const d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((p, q) => q - p);
    small.set(
      c,
      b[8]
        ? d[0] < px * 1.1 /* beasts: bodies stay, legs go; a flock of white sheep is seen from far off */
        : d[0] < px * 1.6 ||
            (d[1] < px * 0.4 && d[0] < px * 9) ||
            (d[1] < px * 0.8 && d[0] < px * 5) ||
            (d[0] < px * 5 && b[6] / b[7] < px * px * 0.16) /* a lattice: a hurdle, a harrow, a rack */,
    );
  }
  // The inner skin of a round tin roof: flat iron of one material that lies wholly face down, as large as the bent
  // sheets above it. Which way a single slope faces says nothing: some kits lay one with its back to the sky.
  const faces = s.mats.map(() => [0, 0]);
  let bent = 0;
  if (s.mats.some(m => m.type === 'corr' && m.bend))
    for (let t = 0; t < n; t++) {
      const m = s.mats[s.mat[t]];
      if (m.type !== 'corr') continue;
      const j = t * 9,
        z = (P[j + 3] - P[j]) * (P[j + 7] - P[j + 1]) - (P[j + 4] - P[j + 1]) * (P[j + 6] - P[j]);
      if (m.bend) bent += Math.abs(z);
      else faces[s.mat[t]][z > 0 ? 0 : 1] += Math.abs(z);
    }
  const inner = faces.map(([a, b]) => bent > 0 && b > 10 && a < b * 0.02 && b > bent * 0.25);
  // Soft things: one corner to a cell, in the middle of those it stands for. A cell belongs to one material, so nothing
  // grows together that is different.
  const soft = s.mats.map(m => (m.type === 'corr' && m.bend ? px : (SOFT[m.type] || (m.round ? 1 : 0)) * px)),
    cells = new Map(),
    X = [],
    Y = [],
    Z = [],
    tri = [],
    mat = [],
    seed = [],
    pin = [],
    plain = new Int32Array(spots).fill(-1),
    leafy = [],
    had = new Set();
  let leaf = 0;
  for (let t = 0; t < n; t++) {
    const k = s.mat[t];
    if (s.mats[k].type === 'leaf') {
      if (leaf++ % leaves === 0) leafy.push(t);
      continue;
    }
    if (inner[k] || small.get(find(spot[t * 3]))) continue;
    const g = soft[k],
      v = [0, 0, 0];
    for (let q = 0; q < 3; q++) {
      const i = t * 3 + q,
        x = P[i * 3],
        y = P[i * 3 + 1],
        z = P[i * 3 + 2];
      if (!g) {
        const p = spot[i];
        if (plain[p] < 0) {
          plain[p] = X.length;
          X.push(x);
          Y.push(y);
          Z.push(z);
        }
        v[q] = plain[p];
        continue;
      }
      const key =
        (((Math.floor(x / g) + 2048) & 4095) * 4096 + ((Math.floor(y / g) + 2048) & 4095)) * 256 +
        ((Math.floor(z / g) + 16) & 255) +
        k * 4294967296;
      let c = cells.get(key);
      if (!c) {
        cells.set(key, (c = { n: 0, id: X.length }));
        X.push(0);
        Y.push(0);
        Z.push(0);
      }
      X[c.id] += x;
      Y[c.id] += y;
      Z[c.id] += z;
      c.n++;
      v[q] = c.id;
    }
    const [a, b, c] = v;
    if (a === b || b === c || a === c) continue;
    if (g) {
      const lo = Math.min(a, b, c),
        r = v.indexOf(lo),
        key = lo + ',' + v[(r + 1) % 3] + ',' + v[(r + 2) % 3];
      if (had.has(key)) continue;
      had.add(key);
    }
    tri.push(a, b, c);
    mat.push(k);
    seed.push(s.seed[t]);
    pin.push(s.piv ? s.piv[t] : 0);
  }
  for (const c of cells.values()) {
    X[c.id] /= c.n;
    Y[c.id] /= c.n;
    Z[c.id] /= c.n;
  }
  const live = merge(X, Y, Z, tri, mat, off * off);
  let o = 0;
  const put = (V, m, d, p) => {
    P.set(V, o * 9);
    s.mat[o] = m;
    s.seed[o] = d;
    if (s.piv) s.piv[o] = p;
    o++;
  };
  // Leaves are read before anything is written over them.
  const grow = Math.sqrt(leaves) * 0.95,
    L = leafy.map(t => {
      const V = new Float32Array(9);
      for (let a = 0; a < 3; a++) {
        const mid = (P[t * 9 + a] + P[t * 9 + a + 3] + P[t * 9 + a + 6]) / 3;
        for (let k = 0; k < 9; k += 3) V[k + a] = mid + (P[t * 9 + k + a] - mid) * grow;
      }
      return [V, s.mat[t], s.seed[t], s.piv ? s.piv[t] : 0];
    });
  for (let t = 0; t < mat.length; t++)
    if (live[t]) {
      const a = tri[t * 3],
        b = tri[t * 3 + 1],
        c = tri[t * 3 + 2];
      put([X[a], Y[a], Z[a], X[b], Y[b], Z[b], X[c], Y[c], Z[c]], mat[t], seed[t], pin[t]);
    }
  for (const l of L) put(...l);
  s.n = o;
  return s;
}
// Merges corners into a neighbour as long as the new spot lies within `most` (squared) of every surface and edge the
// old ones belonged to, all added up (quadrics, after Garland and Heckbert). Returns which triangles are left; tri is
// changed.
function merge(X, Y, Z, tri, mat, most) {
  const T = mat.length,
    N = X.length,
    Q = new Float64Array(N * 10),
    live = new Uint8Array(T).fill(1),
    at = Array.from({ length: N }, () => []),
    nx = new Float32Array(T),
    ny = new Float32Array(T),
    nz = new Float32Array(T),
    flat = (a, b, c) => {
      const ux = X[b] - X[a],
        uy = Y[b] - Y[a],
        uz = Z[b] - Z[a],
        vx = X[c] - X[a],
        vy = Y[c] - Y[a],
        vz = Z[c] - Z[a],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      return [x, y, z, hypot(x, y, z)];
    };
  const plane = (v, a, b, c, d) => {
    const o = v * 10;
    Q[o] += a * a;
    Q[o + 1] += a * b;
    Q[o + 2] += a * c;
    Q[o + 3] += a * d;
    Q[o + 4] += b * b;
    Q[o + 5] += b * c;
    Q[o + 6] += b * d;
    Q[o + 7] += c * c;
    Q[o + 8] += c * d;
    Q[o + 9] += d * d;
  };
  const edges = new Map();
  for (let t = 0; t < T; t++) {
    const V = [tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]],
      [x, y, z, l] = flat(...V);
    if (l < 1e-6) {
      live[t] = 0;
      continue;
    }
    nx[t] = x / l;
    ny[t] = y / l;
    nz[t] = z / l;
    const d = -(nx[t] * X[V[0]] + ny[t] * Y[V[0]] + nz[t] * Z[V[0]]);
    for (let k = 0; k < 3; k++) {
      const a = V[k],
        b = V[(k + 1) % 3],
        key = a < b ? a * N + b : b * N + a;
      at[a].push(t);
      plane(a, nx[t], ny[t], nz[t], d);
      const e = edges.get(key);
      e ? e.push(t) : edges.set(key, [t]);
    }
  }
  // An open edge, or one between two materials, holds its line: a wall of its own stands on it.
  for (const [key, L] of edges) {
    if (L.length === 2 && mat[L[0]] === mat[L[1]]) continue;
    const a = Math.floor(key / N),
      b = key % N;
    for (const t of L) {
      const ex = X[b] - X[a],
        ey = Y[b] - Y[a],
        ez = Z[b] - Z[a],
        x = ey * nz[t] - ez * ny[t],
        y = ez * nx[t] - ex * nz[t],
        z = ex * ny[t] - ey * nx[t],
        l = hypot(x, y, z) || 1,
        d = -(x * X[a] + y * Y[a] + z * Z[a]) / l;
      plane(a, x / l, y / l, z / l, d);
      plane(b, x / l, y / l, z / l, d);
    }
  }
  const cost = (a, b, v) => {
    const x = X[v],
      y = Y[v],
      z = Z[v];
    let s = 0;
    for (const o of [a * 10, b * 10])
      s +=
        Q[o] * x * x +
        2 * Q[o + 1] * x * y +
        2 * Q[o + 2] * x * z +
        2 * Q[o + 3] * x +
        Q[o + 4] * y * y +
        2 * Q[o + 5] * y * z +
        2 * Q[o + 6] * y +
        Q[o + 7] * z * z +
        2 * Q[o + 8] * z +
        Q[o + 9];
    return s;
  };
  // May `from` go to where `to` is? Not if a triangle would turn over or shrink to a line.
  const may = (from, to) => {
    for (const t of at[from]) {
      if (!live[t]) continue;
      const V = [tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]];
      if (V.includes(to)) continue;
      const [x, y, z, l] = flat(...V.map(v => (v === from ? to : v)));
      if (l < 1e-4 || (x * nx[t] + y * ny[t] + z * nz[t]) / l < 0.5) return false;
    }
    return true;
  };
  for (const part of [0.002, 0.05, 0.3, 1])
    for (let again = true, k = 0; again && k < 6; k++) {
      again = false;
      for (let t = 0; t < T; t++) {
        if (!live[t]) continue;
        for (let e = 0; e < 3 && live[t]; e++) {
          const a = tri[t * 3 + e],
            b = tri[t * 3 + ((e + 1) % 3)],
            ca = cost(a, b, a),
            cb = cost(a, b, b),
            way =
              ca < cb
                ? [
                    [b, a, ca],
                    [a, b, cb],
                  ]
                : [
                    [a, b, cb],
                    [b, a, ca],
                  ];
          for (const [from, to, c] of way) {
            if (c > most * part || !may(from, to)) continue;
            for (const q of at[from]) {
              if (!live[q]) continue;
              const o = q * 3;
              for (let i = 0; i < 3; i++) if (tri[o + i] === from) tri[o + i] = to;
              if (tri[o] === tri[o + 1] || tri[o + 1] === tri[o + 2] || tri[o] === tri[o + 2]) live[q] = 0;
              else {
                at[to].push(q);
                const [x, y, z, l] = flat(tri[o], tri[o + 1], tri[o + 2]);
                nx[q] = x / l;
                ny[q] = y / l;
                nz[q] = z / l;
              }
            }
            at[from] = [];
            for (let i = 0; i < 10; i++) Q[to * 10 + i] += Q[from * 10 + i];
            again = true;
            break;
          }
        }
      }
    }
  return live;
}
