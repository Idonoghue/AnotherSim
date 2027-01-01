// Ways that people have worn across open ground, rather than drawn. Each is the easiest walk from one place to another
// over ground that isn't even, and a way already trodden is easier than fresh ground,
// so ways run together at small angles, part again, keep off walls and round corners wide. Then each is eased into one
// smooth curve. Pure, repeatable, browser-safe.
import { rng } from '../../buildings/core.mjs';
import { dist, sub, add, unit, left, mixp, toSeg } from '../../buildings/parcels.mjs';
import { exp, hypot, pow, sin } from '../core/sums.mjs';

// Slow hills and hollows between -1 and 1, about L metres across.
export function hills(seed, L) {
  const at = (i, j, k) => rng(seed * 7919 + i * 374761 + j * 668265 + k * 97)() * 2 - 1,
    S = t => t * t * (3 - 2 * t),
    kept = new Map(),
    node = (i, j, k) => {
      const q = i + ',' + j + ',' + k;
      let v = kept.get(q);
      if (v === undefined) kept.set(q, (v = at(i + 500, j + 500, k)));
      return v;
    },
    one = (x, y, k) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = S(x - i),
        v = S(y - j);
      return (
        (node(i, j, k) * (1 - u) + node(i + 1, j, k) * u) * (1 - v) +
        (node(i, j + 1, k) * (1 - u) + node(i + 1, j + 1, k) * u) * v
      );
    };
  return (x, y) => one(x / L, y / L, 1) * 0.75 + one((x / L) * 2.1 + 9, (y / L) * 2.1, 2) * 0.35;
}

export const lengthOf = p => p.reduce((s, q, i) => (i ? s + dist(q, p[i - 1]) : 0), 0);
export const even = (p, step = 1) => {
  const L = lengthOf(p),
    n = Math.max(1, Math.round(L / step)),
    o = [p[0]];
  let i = 1,
    s = 0;
  for (let k = 1; k < n; k++) {
    const want = (L * k) / n;
    while (i < p.length - 1 && s + dist(p[i], p[i - 1]) < want) ((s += dist(p[i], p[i - 1])), i++);
    o.push(mixp(p[i - 1], p[i], (want - s) / (dist(p[i], p[i - 1]) || 1)));
  }
  o.push(p.at(-1));
  return o;
};
export const nearestOn = (p, line) => {
  let b = { d: 1e9 };
  for (let i = 1, s = 0; i < line.length; i++) {
    const a = line[i - 1],
      v = sub(line[i], a),
      l2 = v[0] * v[0] + v[1] * v[1] || 1e-9,
      t = Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / l2)),
      q = add(a, v, t),
      d = dist(p, q);
    if (d < b.d) b = { d, at: q, s: s + t * Math.sqrt(l2), i, t };
    s += Math.sqrt(l2);
  }
  return b;
};
// Which points of a curve are worth keeping: no straight piece leaves it by more than tol.
export const corners = (p, tol) => {
  const keep = new Set([0, p.length - 1]),
    go = (a, b) => {
      let m = 0,
        k = 0;
      for (let i = a + 1; i < b; i++) {
        const d = toSeg(p[i], p[a], p[b]);
        if (d > m) {
          m = d;
          k = i;
        }
      }
      if (m > tol) {
        keep.add(k);
        go(a, k);
        go(k, b);
      }
    };
  go(0, p.length - 1);
  return [...keep].sort((a, b) => a - b);
};

const STEPS = [
  [1, 0],
  [1, 1],
  [2, 1],
  [1, 2],
].flatMap(([a, b]) => [
  [a, b],
  [-b, a],
  [-a, -b],
  [b, -a],
]);
// box: the ground's box. clear(p): metres from p to the nearest wall or edge.
export function walker([x0, y0, x1, y1], clear, seed) {
  const nx = Math.ceil(x1 - x0) + 1,
    ny = Math.ceil(y1 - y0) + 1,
    N = nx * ny,
    at = k => [x0 + (k % nx), y0 + Math.floor(k / nx)],
    cell = ([x, y]) => {
      const i = Math.round(x - x0),
        j = Math.round(y - y0);
      return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i;
    },
    hill = hills(seed, 13),
    room = new Float32Array(N),
    rough = new Float32Array(N),
    trod = new Float32Array(N).fill(1),
    near = new Float32Array(N).fill(99); // near: metres to the nearest way there is so far
  for (let k = 0; k < N; k++) {
    const p = at(k),
      c = (room[k] = clear(p));
    rough[k] = exp(1.25 * hill(...p)) + 5 * exp(-Math.max(0, c - 1.3) / 1.1);
  }
  // The easiest walk. to(k, p): is this where it is going? extra(k): more trouble in some spots. It may start or end
  // right at the edge
  function route(from, to, extra = () => 0, limit = 1e9, tight = 1.3) {
    const s = cell(from);
    if (s < 0) return null;
    const best = new Float64Array(N).fill(1e18),
      was = new Int32Array(N).fill(-1),
      H = [[0, s]];
    best[s] = 0;
    const up = i => {
        const v = H[i];
        while (i) {
          const q = (i - 1) >> 1;
          if (H[q][0] <= v[0]) break;
          H[i] = H[q];
          i = q;
        }
        H[i] = v;
      },
      down = () => {
        const v = H[0];
        let i = 0;
        for (;;) {
          let q = 2 * i + 1;
          if (q >= H.length) break;
          if (q + 1 < H.length && H[q + 1][0] < H[q][0]) q++;
          if (H[q][0] >= v[0]) break;
          H[i] = H[q];
          i = q;
        }
        H[i] = v;
      };
    while (H.length) {
      const [c, k] = H[0],
        last = H.pop();
      if (H.length) {
        H[0] = last;
        down();
      }
      if (c > best[k]) continue;
      if (c > limit) return null;
      const p = at(k);
      if (k !== s && to(k, p)) {
        const o = [];
        for (let q = k; q >= 0; q = was[q]) o.push(at(q));
        o.reverse();
        o[0] = from;
        return o;
      }
      const i = k % nx,
        j = Math.floor(k / nx);
      for (const [a, b] of STEPS) {
        const u = i + a,
          v = j + b;
        if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
        const q = v * nx + u,
          near = hypot(u + x0 - from[0], v + y0 - from[1]);
        if (room[q] < Math.min(tight, 0.25 + near * 0.55)) continue;
        const n = c + hypot(a, b) * (((rough[q] + rough[k]) / 2) * trod[q] + extra(q));
        if (n < best[q]) {
          best[q] = n;
          was[q] = k;
          H.push([n, q]);
          up(H.length - 1);
        }
      }
    }
    return null;
  }
  // One smooth curve through a rough line. Its two ends stay; the rest is drawn taut, but never closer to a wall than
  // `keep`.
  // hold: a spot it should pass close by.
  function ease(pts, keep = 1.5, turns = 34, hold = null) {
    const p = even(pts, 1).map(q => q.slice()),
      n = p.length,
      push = (i, k) => {
        const c = clear(p[i]),
          ends = Math.min(i, n - 1 - i),
          want = Math.min(keep, 0.2 + ends * 0.7);
        if (c >= want) return;
        const e = 0.7,
          gx = clear([p[i][0] + e, p[i][1]]) - clear([p[i][0] - e, p[i][1]]),
          gy = clear([p[i][0], p[i][1] + e]) - clear([p[i][0], p[i][1] - e]),
          l = hypot(gx, gy);
        if (l < 1e-3) return;
        p[i] = [p[i][0] + (gx / l) * (want - c) * k, p[i][1] + (gy / l) * (want - c) * k];
      };
    let h = -1;
    if (hold) {
      h = 0;
      for (let i = 1; i < n; i++) if (dist(p[i], hold) < dist(p[h], hold)) h = i;
    }
    for (let go = 0; go < turns; go++) {
      const o = p.map(q => q.slice());
      if (h > 2 && h < n - 3)
        for (let i = -3; i <= 3; i++) {
          const k = 0.32 * (1 - Math.abs(i) / 4);
          o[h + i] = add(o[h + i], sub(hold, o[h]), k);
        }
      for (let i = 1; i < n - 1; i++) {
        p[i] = [
          o[i][0] + 0.5 * ((o[i - 1][0] + o[i + 1][0]) / 2 - o[i][0]),
          o[i][1] + 0.5 * ((o[i - 1][1] + o[i + 1][1]) / 2 - o[i][1]),
        ];
        push(i, 0.7);
      }
    }
    return even(p, 1);
  }
  // Once people walk somewhere, the next find it easier
  const tread = (line, w = 1.3, f = 0.36) => {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]],
        R = 13,
        i0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - R - x0)),
        i1 = Math.min(nx - 1, Math.ceil(Math.max(a[0], b[0]) + R - x0)),
        j0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - R - y0)),
        j1 = Math.min(ny - 1, Math.ceil(Math.max(a[1], b[1]) + R - y0));
      for (let j = j0; j <= j1; j++)
        for (let q = i0; q <= i1; q++) {
          const k = j * nx + q,
            d = toSeg([x0 + q, y0 + j], a, b);
          if (d < near[k]) near[k] = d;
          if (d < w && trod[k] > f) trod[k] = f;
        }
    }
  };
  return { route, ease, tread, cell, at, room, near, N };
}
// A way that parts round something and comes together again: the two sides of it, or null if the line is too short
// there.
export function parted(line, s, long, wide) {
  const p = even(line, 1),
    i0 = Math.round(s - long / 2),
    i1 = Math.round(s + long / 2);
  if (i0 < 2 || i1 > p.length - 3) return null;
  const side = j =>
    p.map((q, i) => {
      if (i <= i0 || i >= i1) return q;
      const t = (i - i0) / (i1 - i0),
        a = p[i - 1],
        b = p[i + 1],
        n = left(unit(sub(b, a)));
      return add(q, n, j * wide * pow(sin(Math.PI * t), 1.5));
    });
  const A = side(1),
    B = side(-1).slice(Math.max(0, i0 - 1), i1 + 2);
  return { A, B, mid: p[Math.round(s)] };
}
