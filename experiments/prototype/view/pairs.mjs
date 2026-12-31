// The lightest trees of all, for the widest view: there a tree is 180 to 270 triangles on some 60 pixels, and fetching
// those is what a frame waits for. Every two cards of leaves become one bigger card, and every two
// dark cores in a crown become one. It knows nothing of the shape of a tree, so it goes on working when that changes.
// Wood, bare twigs and round pieces stay as they are. The user chose this by pictures (SPEED-REPORT.md, 12).
// f: five numbers a corner (place, seed, material), three corners a triangle, as greenery.mjs makes them. Gives back
// the same kind of list.
import { SOLID, SORTS } from '../../buildings/leaf.mjs';

const middle = (g, q) => g.reduce((a, o) => a + o.p[q], 0) / g.length,
  AXES = [0, 1, 2];
// Highest first, each with its nearest neighbour.
const paired = L => {
  const left = [...L].sort((a, b) => b.p[2] - a.p[2]),
    out = [];
  while (left.length) {
    const a = left.shift();
    let b = -1,
      d = 1e9;
    left.forEach((o, i) => {
      const e = Math.hypot(...AXES.map(q => o.p[q] - a.p[q]));
      if (e < d) {
        d = e;
        b = i;
      }
    });
    out.push(b < 0 ? [a] : [a, left.splice(b, 1)[0]]);
  }
  return out;
};

export function pairs(f) {
  const u = new Uint32Array(f.buffer, f.byteOffset, f.length),
    n = f.length / 15,
    cards = new Map(),
    solid = [],
    out = [],
    same = t => {
      for (let o = t * 15; o < t * 15 + 15; o += 5) out.push([f[o], f[o + 1], f[o + 2], f[o + 3], u[o + 4]]);
    };
  for (let t = 0; t < n; t++) {
    const s = f[t * 15 + 3],
      c = s >= 0 ? -1 : Math.floor(-s),
      sort = (c >> 12) & 15;
    if (c < 0 || sort === SORTS.round || sort === SORTS.twig) {
      same(t);
      continue;
    }
    if (c & SOLID) {
      solid.push(t);
      continue;
    }
    if (!cards.has(sort)) cards.set(sort, []);
    cards.get(sort).push({ t, p: AXES.map(q => (f[t * 15 + q] + f[t * 15 + 5 + q] + f[t * 15 + 10 + q]) / 3) });
  }
  // Two cards of one sort: the way the upper one lies and its colour, in the middle between them, with the area of
  // both.
  for (const L of cards.values())
    for (const g of paired(L)) {
      const [{ t, p }] = g,
        k = Math.sqrt(g.length),
        W = Math.floor(-f[t * 15 + 3]),
        seed = -(
          W +
          g.reduce((n, o) => n - f[o.t * 15 + 3] - Math.floor(-f[o.t * 15 + 3]), 0) / g.length
        ); /* as bright as the two were on average: the upper one alone would be too bright */
      for (let o = t * 15; o < t * 15 + 15; o += 5)
        out.push([...AXES.map(q => middle(g, q) + (f[o + q] - p[q]) * k), seed, u[t * 15 + 4]]);
    }
  // Cores: what hangs together by its corners is one. Two of them become one with eight sides and their bulk, each side
  // in the colour of the old one that faced most nearly that way.
  const at = new Map(),
    up = solid.map((_, i) => i),
    root = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    lumps = new Map();
  solid.forEach((t, i) => {
    for (let o = t * 15; o < t * 15 + 15; o += 5) {
      const key = AXES.map(q => f[o + q].toFixed(2)).join();
      at.has(key) ? (up[root(i)] = root(at.get(key))) : at.set(key, i);
    }
  });
  solid.forEach((t, i) => {
    const r = root(i);
    if (!lumps.has(r)) lumps.set(r, []);
    lumps.get(r).push(t);
  });
  const cores = [...lumps.values()].map(T => {
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const t of T)
      for (let o = t * 15; o < t * 15 + 15; o += 5)
        for (const q of AXES) {
          lo[q] = Math.min(lo[q], f[o + q]);
          hi[q] = Math.max(hi[q], f[o + q]);
        }
    return { T, p: AXES.map(q => (lo[q] + hi[q]) / 2), r: AXES.map(q => (hi[q] - lo[q]) / 2) };
  });
  const faces = t => {
    const c = Math.floor(-f[t * 15 + 3]) & 4095,
      x = ((c >> 6) / 63) * 2 - 1,
      y = ((c & 63) / 63) * 2 - 1,
      z = 1 - Math.abs(x) - Math.abs(y);
    return z < 0 ? [(1 - Math.abs(y)) * Math.sign(x), (1 - Math.abs(x)) * Math.sign(y), z] : [x, y, z];
  };
  for (const g of paired(cores)) {
    const T = g.flatMap(o => o.T);
    if (g.length < 2 || T.length <= 8) {
      T.forEach(same);
      continue;
    }
    const c = AXES.map(q => middle(g, q)),
      r = AXES.map(q =>
        Math.min(
          (Math.max(...g.map(o => o.p[q] + o.r[q])) - Math.min(...g.map(o => o.p[q] - o.r[q]))) / 2,
          ((g[0].r[q] + g[1].r[q]) / 2) * Math.cbrt(2) * 1.08,
        ),
      ),
      a0 = g[0].p[0] * 7.3,
      ring = i => [
        c[0] + Math.cos(a0 + (i * Math.PI) / 2) * r[0] * 1.15,
        c[1] + Math.sin(a0 + (i * Math.PI) / 2) * r[1] * 1.15,
        c[2],
      ];
    for (const e of [1, -1])
      for (let i = 0; i < 4; i++) {
        const A = ring(i),
          B = ring(i + 1),
          way = [(A[0] + B[0]) / 2 - c[0], (A[1] + B[1]) / 2 - c[1], e * r[2] * 0.6];
        let best = T[0],
          most = -1e9;
        for (const t of T) {
          const m = faces(t),
            s = (m[0] * way[0] + m[1] * way[1] + m[2] * way[2]) / Math.hypot(...m);
          if (s > most) {
            most = s;
            best = t;
          }
        }
        for (const p of [...(e > 0 ? [A, B] : [B, A]), [c[0], c[1], c[2] + e * r[2]]])
          out.push([...p, f[best * 15 + 3], u[best * 15 + 4]]);
      }
  }
  const F = new Float32Array(out.length * 5),
    U = new Uint32Array(F.buffer);
  out.forEach((o, i) => {
    F.set(o.slice(0, 4), i * 5);
    U[i * 5 + 4] = o[4];
  });
  return F;
}
