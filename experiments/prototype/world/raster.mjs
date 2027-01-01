// The land as a grid of 5 m squares: what lies on each, what divides it, and tools to cut a piece of it in two and to
// trace the pieces as polygons that share their corners.
// Used by land.mjs, which makes the farms and fields. Pure and browser-safe.
import * as G from './region.mjs';
export const C = 5,
  NX = Math.round(G.BOUNDS[2] / C),
  NY = Math.round(G.BOUNDS[3] / C),
  N = NX * NY,
  HA = (C * C) / 1e4;
export const OPEN = 0,
  WAY = 1,
  WATER = 2,
  RAIL = 3,
  PLOT = 4,
  WOOD = 5,
  MARSH = 6,
  POOR = 7,
  EDGE = 8;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  lerp = (a, b, t) => a + (b - a) * t,
  S = t => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
export const cellAt = (x, y) => clamp(Math.floor(y / C), 0, NY - 1) * NX + clamp(Math.floor(x / C), 0, NX - 1),
  xOf = k => ((k % NX) + 0.5) * C,
  yOf = k => (Math.floor(k / NX) + 0.5) * C;
export const noise = (x, y, s) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = S(x - i),
    v = S(y - j);
  return lerp(lerp(G.hash(i, j, s), G.hash(i + 1, j, s), u), lerp(G.hash(i, j + 1, s), G.hash(i + 1, j + 1, s), u), v);
};

// A slow function of the ground, read every c metres and drawn out straight between.
export function sheet(f, c = 25) {
  const nx = Math.ceil(G.BOUNDS[2] / c) + 2,
    ny = Math.ceil(G.BOUNDS[3] / c) + 2,
    a = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = f(i * c, j * c);
  return {
    a,
    nx,
    ny,
    c,
    at(x, y) {
      x = clamp(x / c, 0, nx - 1.001);
      y = clamp(y / c, 0, ny - 1.001);
      const i = x | 0,
        j = y | 0,
        u = x - i,
        v = y - j,
        k = j * nx + i;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + nx] * (1 - u) + a[k + nx + 1] * u) * v;
    },
  };
}

// Metres to the nearest square for which is(k) holds.
export function away(is) {
  const d = new Float32Array(N),
    q = C * Math.SQRT2;
  for (let k = 0; k < N; k++) d[k] = is(k) ? 0 : 1e6;
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      let v = d[k];
      if (!v) continue;
      if (i && d[k - 1] + C < v) v = d[k - 1] + C;
      if (j) {
        if (d[k - NX] + C < v) v = d[k - NX] + C;
        if (i && d[k - NX - 1] + q < v) v = d[k - NX - 1] + q;
        if (i < NX - 1 && d[k - NX + 1] + q < v) v = d[k - NX + 1] + q;
      }
      d[k] = v;
    }
  for (let j = NY - 1; j >= 0; j--)
    for (let i = NX - 1; i >= 0; i--) {
      const k = j * NX + i;
      let v = d[k];
      if (!v) continue;
      if (i < NX - 1 && d[k + 1] + C < v) v = d[k + 1] + C;
      if (j < NY - 1) {
        if (d[k + NX] + C < v) v = d[k + NX] + C;
        if (i && d[k + NX - 1] + q < v) v = d[k + NX - 1] + q;
        if (i < NX - 1 && d[k + NX + 1] + q < v) v = d[k + NX + 1] + q;
      }
      d[k] = v;
    }
  return d;
}
// The same inside a box of squares only, [x0, y0, x1, y1]; what lies outside the box counts as far away. Gives a
// function of the square.
export function awayIn(is, [x0, y0, x1, y1]) {
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1,
    d = new Float32Array(w * h),
    q = C * Math.SQRT2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = is((j + y0) * NX + i + x0) ? 0 : 1e6;
  const low = (k, i, j, a) => {
    let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + C);
    if (i < w - 1) v = Math.min(v, d[k + 1] + C);
    if (j > 0) {
      v = Math.min(v, d[k - w] + C);
      if (i > 0) v = Math.min(v, d[k - w - 1] + q);
      if (i < w - 1) v = Math.min(v, d[k - w + 1] + q);
    }
    if (j < h - 1) {
      v = Math.min(v, d[k + w] + C);
      if (i > 0) v = Math.min(v, d[k + w - 1] + q);
      if (i < w - 1) v = Math.min(v, d[k + w + 1] + q);
    }
    d[k] = v;
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) low(j * w + i, i, j);
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) low(j * w + i, i, j);
  return k => {
    const i = (k % NX) - x0,
      j = ((k / NX) | 0) - y0;
    return i < 0 || j < 0 || i >= w || j >= h ? 1e6 : d[j * w + i];
  };
}
// Connected pieces of the squares that have the same number above 0 in A: [Int32Array of squares, ...].
const queue = new Int32Array(N);
export function pieces(A, among) {
  const seen = new Uint8Array(N),
    out = [],
    from = k0 => {
      const v = A[k0];
      if (!v || seen[k0]) return;
      let n = 1,
        h = 0;
      queue[0] = k0;
      seen[k0] = 1;
      while (h < n) {
        const k = queue[h++],
          i = k % NX;
        let q = k - 1;
        if (i && !seen[q] && A[q] === v) {
          seen[q] = 1;
          queue[n++] = q;
        }
        q = k + 1;
        if (i < NX - 1 && !seen[q] && A[q] === v) {
          seen[q] = 1;
          queue[n++] = q;
        }
        q = k - NX;
        if (q >= 0 && !seen[q] && A[q] === v) {
          seen[q] = 1;
          queue[n++] = q;
        }
        q = k + NX;
        if (q < N && !seen[q] && A[q] === v) {
          seen[q] = 1;
          queue[n++] = q;
        }
      }
      out.push(queue.slice(0, n));
    };
  if (among) for (let i = 0; i < among.length; i++) from(among[i]);
  else for (let k = 0; k < N; k++) if (A[k] && !seen[k]) from(k);
  return out;
}
// The same for a cut: pieces of `cells`, whose squares carry marks nobody else has. Marks them done by negating them.
function split(M, cells) {
  const out = [];
  for (let c = 0; c < cells.length; c++) {
    const v = M[cells[c]];
    if (v < 0) continue;
    let n = 1,
      h = 0;
    queue[0] = cells[c];
    M[cells[c]] = -v;
    while (h < n) {
      const k = queue[h++],
        i = k % NX;
      let q = k - 1;
      if (i && M[q] === v) {
        M[q] = -v;
        queue[n++] = q;
      }
      q = k + 1;
      if (i < NX - 1 && M[q] === v) {
        M[q] = -v;
        queue[n++] = q;
      }
      q = k - NX;
      if (q >= 0 && M[q] === v) {
        M[q] = -v;
        queue[n++] = q;
      }
      q = k + NX;
      if (q < N && M[q] === v) {
        M[q] = -v;
        queue[n++] = q;
      }
    }
    out.push(queue.slice(0, n));
  }
  return out;
}

// What divides the land. kind: what lies on a square. dir: which way the nearest boundary runs, on squares close to
// one. lines: the boundaries that hedges follow at a set distance.
export class Ground {
  constructor() {
    this.kind = new Uint8Array(N);
    this.dir = new Float32Array(N).fill(NaN);
    this.near = new Float32Array(N).fill(1e9);
    this.own = new Int16Array(N).fill(-1);
    this.lines = [];
  }
  stroke(pts, r, k, ref = {}) {
    pts = pts.map(p => [p[0], p[1]]).filter((p, i, L) => !i || dist(p, L[i - 1]) > 0.05);
    if (pts.length < 2) return -1;
    const id = this.lines.push({ L: G.line(pts), r, k, ref }) - 1,
      R = Math.max(r, C * 0.72);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1],
        [bx, by] = pts[i],
        dx = bx - ax,
        dy = by - ay,
        l = dx * dx + dy * dy || 1,
        a = Math.atan2(dy, dx),
        m = R + 10;
      for (
        let y = Math.max(0, Math.floor((Math.min(ay, by) - m) / C));
        y <= Math.min(NY - 1, (Math.max(ay, by) + m) / C);
        y++
      )
        for (
          let x = Math.max(0, Math.floor((Math.min(ax, bx) - m) / C));
          x <= Math.min(NX - 1, (Math.max(ax, bx) + m) / C);
          x++
        ) {
          const X = (x + 0.5) * C,
            Y = (y + 0.5) * C,
            t = clamp(((X - ax) * dx + (Y - ay) * dy) / l),
            d = Math.hypot(X - ax - dx * t, Y - ay - dy * t),
            q = y * NX + x;
          if (d < R) {
            if (this.kind[q] !== WAY || d - r < this.near[q]) this.own[q] = id;
            if (this.kind[q] !== WAY) this.kind[q] = k;
          }
          if (d < m && d - r < this.near[q]) {
            this.near[q] = d - r;
            this.dir[q] = a;
          }
        }
    }
    return id;
  }
  // A plot, and a strip r wide round it.
  fill(poly, r, k) {
    const id = this.lines.push({ L: G.line([...poly, poly[0]].map(p => [p[0], p[1]])), r, k, ref: {}, poly }) - 1;
    const X = poly.map(p => p[0]),
      Y = poly.map(p => p[1]),
      m = r + 10,
      E = poly.map((a, i) => {
        const b = poly[(i + 1) % poly.length];
        return [a, b, Math.atan2(b[1] - a[1], b[0] - a[0])];
      });
    for (
      let y = Math.max(0, Math.floor((Math.min(...Y) - m) / C));
      y <= Math.min(NY - 1, (Math.max(...Y) + m) / C);
      y++
    )
      for (
        let x = Math.max(0, Math.floor((Math.min(...X) - m) / C));
        x <= Math.min(NX - 1, (Math.max(...X) + m) / C);
        x++
      ) {
        const p = [(x + 0.5) * C, (y + 0.5) * C],
          q = y * NX + x;
        let d = 1e9,
          a = 0,
          c = false;
        for (const [u, v, t] of E) {
          const e = seg(p, u, v);
          if (e < d) {
            d = e;
            a = t;
          }
          if (u[1] > p[1] !== v[1] > p[1] && p[0] < ((v[0] - u[0]) * (p[1] - u[1])) / (v[1] - u[1]) + u[0]) c = !c;
        }
        if (c || d < Math.max(r, C * 0.72)) {
          if (this.kind[q] !== WAY) {
            this.kind[q] = k;
            if (this.own[q] < 0 || d - r < this.near[q]) this.own[q] = id;
          }
          if (d - r < this.near[q]) this.near[q] = d - r;
        } else if (d - r < this.near[q]) {
          this.near[q] = d - r;
          this.dir[q] = a;
        }
      }
  }
}
export const seg = (p, a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
};

// ---- Cutting
// ---------------------------------------------------------------------------------------------------------------
// How far a shape is from a good field: 0 for a rectangle of the proportions wanted, about 1 for a triangle or an L.
const shape = (M, step, plan) => {
  const [n, x, y, xx, xy, yy] = M;
  if (n < 3) return 9;
  const u = x / n,
    v = y / n,
    a = xx / n - u * u + 2,
    b = xy / n - u * v,
    c = yy / n - v * v + 2,
    det = Math.max(1, a * c - b * b),
    area = n * step * C * C,
    fill = area / (4 * Math.PI * Math.sqrt(det)),
    h = (a + c) / 2,
    g = Math.sqrt(Math.max(0, h * h - det));
  let long;
  if (plan.along !== undefined) {
    const p = Math.cos(plan.along),
      q = Math.sin(plan.along),
      l = a * p * p + 2 * b * p * q + c * q * q,
      w = a * q * q - 2 * b * p * q + c * p * p;
    long = Math.abs(Math.log(Math.sqrt(l / Math.max(1, w)) / plan.long));
  } else {
    long = Math.log(Math.sqrt((h + g) / Math.max(1, h - g)) / plan.long);
    long = long < 0 ? -0.4 * long : long;
  }
  return 8 * Math.max(0, 0.94 - fill) + 0.75 * long + 1.3 * Math.max(0, Math.log((0.6 * plan.area) / (area / 1e4)));
};
// The way the boundaries of a piece run, as one angle in a quarter turn, and how sure that is.
function grain(cells, dir) {
  let c = 0,
    s = 0,
    n = 0;
  for (const k of cells) {
    const a = dir[k];
    if (a === a) {
      c += Math.cos(4 * a);
      s += Math.sin(4 * a);
      n++;
    }
  }
  return [c, s, n];
}
// Cut a piece in two by the best line there is. plan: { area: hectares wanted, long: proportions, along?: which way the
// long side should run, bend: metres a hedge may wander, hill: 0..1 how far it follows the contours, through?: a point
// the line must pass, turn?: and its angle, salt }.
// Returns the parts, each in one piece, and marks the squares along the cut in dir. Changes nothing else.
const mark = new Int32Array(N);
let stamp = 1;
export function cut(cells, plan, dir, land) {
  const n = cells.length,
    step = Math.max(1, Math.ceil(n / 420)),
    X = [],
    Y = [];
  for (let i = 0; i < n; i += step) {
    X.push(xOf(cells[i]));
    Y.push(yOf(cells[i]));
  }
  const m = X.length,
    cx = X.reduce((a, b) => a + b, 0) / m,
    cy = Y.reduce((a, b) => a + b, 0) / m;
  const e = 30,
    gx = (land.at(cx + e, cy) - land.at(cx - e, cy)) / 60,
    gy = (land.at(cx, cy + e) - land.at(cx, cy - e)) / 60,
    slope = Math.hypot(gx, gy),
    up = Math.atan2(gy, gx),
    z0 = land.at(cx, cy);
  let [c4, s4, w4] = grain(cells, dir);
  if (plan.along !== undefined) {
    c4 = Math.cos(4 * plan.along);
    s4 = Math.sin(4 * plan.along);
    w4 = 1;
  } else {
    const k = plan.hill * S((slope - 0.025) / 0.05) * Math.max(20, w4) * 1.1;
    c4 += k * Math.cos(4 * up);
    s4 += k * Math.sin(4 * up);
    if (Math.hypot(c4, s4) < 0.12 * w4 || !w4) {
      let a = 0,
        b = 0,
        d = 0;
      for (let i = 0; i < m; i++) {
        a += (X[i] - cx) ** 2;
        b += (X[i] - cx) * (Y[i] - cy);
        d += (Y[i] - cy) ** 2;
      }
      const t = 0.5 * Math.atan2(2 * b, a - d);
      c4 += (w4 * 0.3 + 1) * Math.cos(4 * t);
      s4 += (w4 * 0.3 + 1) * Math.sin(4 * t);
    }
  }
  const base = Math.atan2(s4, c4) / 4,
    F = (a, salt) => {
      const p = Math.cos(a),
        q = Math.sin(a),
        on =
          slope > 0.03 && plan.hill > 0
            ? plan.hill *
              S((slope - 0.03) / 0.04) *
              S((Math.abs(Math.cos(a - up)) - 0.8) / 0.15) *
              Math.sign(Math.cos(a - up)) *
              0.75
            : 0,
        lim = 45;
      const bend = v => plan.bend * 2 * (noise(v / plan.wave + 50, salt * 0.37, 77) - 0.5),
        kon = Math.abs(on),
        sg = Math.sign(on),
        hill = (x, y, w) => {
          const h = ((land.at(x, y) - z0) / slope) * sg - w;
          return kon * (h < -lim ? -lim : h > lim ? lim : h);
        };
      // For one point; or, given squares and where to cut, for all of them at once, with the wandering read from a
      // table.
      return (x, y, one, two) => {
        if (one === undefined) {
          const u = x - cx,
            v = y - cy,
            w = u * p + v * q;
          return w + bend(v * p - u * q) + (on ? hill(x, y, w) : 0);
        }
        const cells = x,
          t = y,
          half = 1100,
          T = new Float32Array(2 * half + 1).fill(NaN);
        for (let i = 0; i < cells.length; i++) {
          const k = cells[i],
            c = k % NX,
            X = (c + 0.5) * C,
            Y = ((k - c) / NX + 0.5) * C,
            u = X - cx,
            v = Y - cy,
            w = u * p + v * q,
            s = Math.round((v * p - u * q) / 4) + half,
            e = s < 0 ? 0 : s > 2 * half ? 2 * half : s;
          let b = T[e];
          if (b !== b) b = T[e] = bend((e - half) * 4);
          mark[k] = w + b + (on ? hill(X, Y, w) : 0) < t ? one : two;
        }
      };
    };
  let best = null;
  const angles =
      plan.turn !== undefined
        ? [plan.turn, plan.turn + Math.PI / 2]
        : [0, 1].flatMap(k => [0, 0.12, -0.12, 0.26, -0.26].map(d => base + (k * Math.PI) / 2 + d)),
    U = new Float32Array(m);
  angles.forEach((a, ai) => {
    const salt = Math.floor(G.hash(Math.round(cx), Math.round(cy), plan.salt + ai) * 1e4),
      f = F(a, salt);
    for (let i = 0; i < m; i++) U[i] = f(X[i], Y[i]);
    let ts;
    if (plan.through) ts = [f(...plan.through)];
    else {
      const o = U.slice().sort(),
        parts = Math.max(2, Math.round((n * HA) / plan.area)),
        at =
          parts > 5
            ? [0.5, 0.4, 0.6, 0.32, 0.68]
            : [...new Set([Math.floor(parts / 2) / parts, Math.ceil(parts / 2) / parts, 0.5, 0.42, 0.58])];
      ts = at.map(q => o[Math.min(m - 1, Math.floor(q * m))]);
    }
    for (const t of ts) {
      const A = [0, 0, 0, 0, 0, 0],
        B = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < m; i++) {
        const M = U[i] < t ? A : B,
          x = X[i] - cx,
          y = Y[i] - cy;
        M[0]++;
        M[1] += x;
        M[2] += y;
        M[3] += x * x;
        M[4] += x * y;
        M[5] += y * y;
      }
      if (A[0] < 3 || B[0] < 3) continue;
      const big = n * HA > 3 * plan.area,
        P = big ? { ...plan, area: 0.01, along: undefined, long: 1.4 } : plan,
        s =
          shape(A, step, P) +
          shape(B, step, P) +
          0.25 * Math.abs(Math.sin(2 * (a - base))) * 2 +
          0.3 * G.hash(salt, Math.round(t), 5);
      if (!best || s < best.s) best = { s, a, t, f };
    }
  });
  if (!best) return null;
  const one = (stamp += 2),
    two = one + 1,
    { f, t, a } = best;
  f(cells, t, one, two);
  for (const k of cells) {
    const v = mark[k],
      o = v === one ? two : one;
    if (mark[k - 1] === o || mark[k + 1] === o || mark[k - NX] === o || mark[k + NX] === o) dir[k] = a;
  }
  const L = split(mark, cells);
  return { parts: L, score: best.s };
}
// Metres from each square to the nearest one marked in core, going only over land with its own number: a neighbour
// across the road doesn't count.
export function reach(lab, core) {
  const d = new Float32Array(N).fill(1e6);
  let n = 0,
    h = 0;
  for (let k = 0; k < N; k++)
    if (core[k]) {
      d[k] = 0;
      const v = lab[k];
      if (
        (lab[k - 1] === v && !core[k - 1]) ||
        (lab[k + 1] === v && !core[k + 1]) ||
        (lab[k - NX] === v && !core[k - NX]) ||
        (lab[k + NX] === v && !core[k + NX])
      )
        queue[n++] = k;
    }
  while (h < n) {
    const k = queue[h++],
      v = lab[k],
      e = d[k] + C * 0.85;
    if (e > 60) continue;
    for (const q of [k - 1, k + 1, k - NX, k + NX])
      if (q >= 0 && q < N && lab[q] === v && d[q] > e) {
        if (d[q] > 1e5) queue[n++] = q;
        d[q] = e;
      }
  }
  return d;
}
// Squares of other land wholly inside a piece: the biggest such patch, or null.
export function hole(cells) {
  const v = ++stamp;
  stamp++;
  let x0 = NX,
    y0 = NY,
    x1 = 0,
    y1 = 0,
    e = 0,
    f = 0;
  for (const k of cells) {
    mark[k] = v;
    const i = k % NX,
      j = (k / NX) | 0;
    if (i < x0) x0 = i;
    if (i > x1) x1 = i;
    if (j < y0) y0 = j;
    if (j > y1) y1 = j;
  }
  for (const k of cells) {
    const a = k % NX < NX - 1 && mark[k + 1] === v,
      b = mark[k + NX] === v;
    if (a) e++;
    if (b) e++;
    if (a && b && mark[k + NX + 1] === v) f++;
  }
  if (cells.length - e + f === 1) return null;
  const w = x1 - x0 + 3,
    h = y1 - y0 + 3,
    g = new Uint8Array(w * h),
    Q = [0];
  g[0] = 1;
  for (const k of cells) g[(((k / NX) | 0) - y0 + 1) * w + (k % NX) - x0 + 1] = 2;
  while (Q.length) {
    const q = Q.pop(),
      i = q % w,
      j = (q / w) | 0;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const x = i + a,
        y = j + b;
      if (x < 0 || y < 0 || x >= w || y >= h || g[y * w + x]) continue;
      g[y * w + x] = 1;
      Q.push(y * w + x);
    }
  }
  let best = null;
  for (let q = 0; q < g.length; q++)
    if (!g[q]) {
      const L = [q];
      g[q] = 3;
      for (let i = 0; i < L.length; i++)
        for (const d of [1, -1, w, -w])
          if (g[L[i] + d] === 0) {
            g[L[i] + d] = 3;
            L.push(L[i] + d);
          }
      if (!best || L.length > best.length) best = L;
    }
  return best && best.map(q => (((q / w) | 0) + y0 - 1) * NX + (q % w) + x0 - 1);
}

// Where a line crosses itself, the knot is cut off.
const crosses = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
function unknot(P) {
  for (let i = 0; i < P.length - 3; i++)
    for (let j = Math.min(P.length - 2, i + 6); j >= i + 2; j--)
      if (crosses(P[i], P[i + 1], P[j], P[j + 1])) {
        P.splice(i + 1, j - i);
        break;
      }
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1],
      b = P[i],
      c = P[i + 1],
      u = dist(a, b),
      v = dist(b, c);
    if (Math.min(u, v) < 15 && ((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / (u * v || 1) > 0.8) {
      P.splice(i, 1);
      i = Math.max(0, i - 2);
    }
  }
} // and a spike is blunted
// Leaves out the points of a line that stray less than tol from the straight way between their neighbours. tight(x, y):
// never cut a corner across such a spot.
function thin(P, tol, tight) {
  const keep = new Uint8Array(P.length);
  keep[0] = keep[P.length - 1] = 1;
  const go = (a, b) => {
    if (b - a < 2) return;
    const p = P[a],
      q = P[b],
      dx = q[0] - p[0],
      dy = q[1] - p[1],
      l = Math.hypot(dx, dy);
    let m = -1,
      d = -1;
    for (let i = a + 1; i < b; i++) {
      const e = l < 0.01 ? dist(P[i], p) : Math.abs((P[i][0] - p[0]) * dy - (P[i][1] - p[1]) * dx) / l;
      if (e > d) {
        d = e;
        m = i;
      }
    }
    let cut = d > tol;
    if (!cut && tight && d > 0.25)
      for (let s = 3; s < l && !cut; s += 3) cut = tight(p[0] + (dx * s) / l, p[1] + (dy * s) / l);
    if (cut) {
      keep[m] = 1;
      go(a, m);
      go(m, b);
    }
  };
  go(0, P.length - 1);
  return P.filter((_, i) => keep[i]);
}
// ---- Tracing
// ---------------------------------------------------------------------------------------------------------------
// lab: a number for each square, 0 for land that is nobody's. Gives { rings: Map of number -> [[x, y], ...]
// counter-clockwise, chains: [{ a, b, left, right, pts, line }] }. A hedge between two pieces is one chain, so both
// have the very same corners.
export function trace(lab, ground) {
  const W = NX + 1,
    at = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NY ? 0 : lab[j * NX + i]);
  // Two squares of one piece that touch only at a corner would make its outline cross itself.
  for (let r = 0; r < 4; r++) {
    let n = 0;
    for (let j = 1; j < NY; j++)
      for (let i = 1; i < NX; i++) {
        const k = j * NX + i,
          a = lab[k - NX - 1],
          b = lab[k - NX],
          c = lab[k - 1],
          d = lab[k];
        if (a === d && a !== b && a !== c && (a || b === c)) {
          if (a) {
            lab[b ? k - 1 : k - NX] = a;
          } else lab[k] = b;
          n++;
        } else if (b === c && b !== a && b !== d && b) {
          lab[a ? k : k - NX - 1] = b;
          n++;
        }
      }
    if (!n) break;
  }
  // Lattice point (i, j) is the lower left corner of square (i, j). Four ways out: 0 east, 1 north, 2 west, 3 south;
  // edge(i, j, d) says what lies left and right of it, or null.
  const sides = (i, j, d) =>
      d === 0
        ? [at(i, j), at(i, j - 1)]
        : d === 1
          ? [at(i - 1, j), at(i, j)]
          : d === 2
            ? [at(i - 1, j - 1), at(i - 1, j)]
            : [at(i, j - 1), at(i - 1, j - 1)],
    DX = [1, 0, -1, 0],
    DY = [0, 1, 0, -1],
    deg = new Uint8Array(W * (NY + 1)),
    done = new Uint8Array(W * (NY + 1)),
    nodes = new Map(),
    chains = [];
  for (let j = 0; j <= NY; j++)
    for (let i = 0; i <= NX; i++) {
      const a = at(i - 1, j - 1),
        b = at(i, j - 1),
        c = at(i - 1, j),
        d = at(i, j);
      if (a === b && b === c && c === d) continue;
      deg[j * W + i] = (d !== b) + (c !== d) + (a !== c) + (b !== a);
    }
  const walk = (i, j, d) => {
    const [left, right] = sides(i, j, d),
      from = j * W + i,
      pts = [[i * C, j * C]];
    for (;;) {
      done[j * W + i] |= 1 << d;
      i += DX[d];
      j += DY[d];
      done[j * W + i] |= 1 << ((d + 2) & 3);
      pts.push([i * C, j * C]);
      const k = j * W + i;
      if (deg[k] !== 2 || k === from) {
        chains.push({ a: from, b: k, left, right, pts });
        return;
      }
      for (let e = 0; e < 4; e++)
        if (e !== ((d + 2) & 3)) {
          const [l, r] = sides(i, j, e);
          if (l !== r) {
            d = e;
            break;
          }
        }
    }
  };
  for (let k = 0; k < deg.length; k++)
    if (deg[k] > 2) {
      const i = k % W,
        j = (k / W) | 0;
      nodes.set(k, { x: i * C, y: j * C });
    }
  for (const k of nodes.keys())
    for (let d = 0; d < 4; d++) {
      const i = k % W,
        j = (k / W) | 0,
        [l, r] = sides(i, j, d);
      if (l !== r && !(done[k] & (1 << d))) walk(i, j, d);
    }
  for (let k = 0; k < deg.length; k++)
    if (deg[k] === 2 && !done[k])
      for (let d = 0; d < 4; d++) {
        const i = k % W,
          j = (k / W) | 0,
          [l, r] = sides(i, j, d);
        if (l !== r && !(done[k] & (1 << d))) {
          nodes.set(k, { x: i * C, y: j * C });
          walk(i, j, d);
          break;
        }
      }
  // Where three hedges meet, the two that run on make one line.
  const by = new Map();
  for (const c of chains)
    for (const [n, p] of [
      [c.a, c.pts],
      [c.b, c.pts.slice().reverse()],
    ])
      (by.get(n) || by.set(n, []).get(n)).push([c, p]);
  const round = (x, y, m) => {
      const o = [];
      for (let v = -m; v <= m; v++)
        for (let u = -m; u <= m; u++) {
          const id = ground.own[cellAt(x + u * C, y + v * C)];
          if (id >= 0 && !o.includes(id)) o.push(id);
        }
      return o;
    },
    out = (x, y, id) => {
      const q = ground.lines[id],
        n = q.L.near(x, y),
        s = q.poly && inside(q.poly, x, y) ? -1 : 1;
      return {
        d: n.d * s,
        to:
          n.d < 0.02
            ? [n.x - n.ty * q.r, n.y + n.tx * q.r]
            : [n.x + ((x - n.x) / n.d) * q.r * s, n.y + ((y - n.y) / n.d) * q.r * s],
        r: q.r,
      };
    };
  // Set a point on the line hedges follow beside a road, a stream or a garden; and move one that lies too near any of
  // them clear of it.
  const snap = (x, y, reach = 9) => {
      let b = null;
      for (const id of round(x, y, 1)) {
        const q = out(x, y, id),
          e = Math.abs(q.d - q.r);
        if (e < reach && (!b || e < b.e)) b = { id, e, q };
      }
      return b && [...b.q.to, b.id];
    },
    clear = (x, y) => {
      for (let i = 0; i < 4; i++) {
        let w = null;
        for (const id of round(x, y, 2)) {
          const q = out(x, y, id);
          if (q.d < q.r - 0.05 && (!w || q.d - q.r < w.d - w.r)) w = q;
        }
        if (!w) break;
        [x, y] = w.to;
      }
      return [x, y];
    },
    tight = (x, y, by = 0.9) =>
      round(x, y, 1).some(id => {
        const q = out(x, y, id);
        return q.d < q.r - by;
      });
  // Never to the other side of a road, whatever the crowd of lines at a corner says.
  const across = (x, y, u, v) =>
      round(x, y, 2).some(id => {
        const q = ground.lines[id];
        if (q.poly) return false;
        const a = q.L.near(x, y),
          b = q.L.near(u, v);
        return (
          ((x - a.x) * a.ty - (y - a.y) * a.tx) * ((u - b.x) * b.ty - (v - b.y) * b.tx) < 0 &&
          a.d > 0.5 &&
          Math.abs(a.s - b.s) < 25
        );
      }),
    settle = (x, y, X, Y) => {
      const ok = q => Math.hypot(q[0] - X, q[1] - Y) < 13 && !across(X, Y, q[0], q[1]),
        s = snap(x, y),
        a = s && clear(s[0], s[1]);
      if (a && ok(a)) return [a[0], a[1], s[2]];
      const b = clear(x, y);
      if (ok(b)) return b;
      const c = clear(X, Y);
      return ok(c) ? c : [X, Y];
    }; // X, Y: where the squares have it
  for (const [k, L] of by) {
    const q = nodes.get(k),
      X0 = q.x,
      Y0 = q.y;
    if (L.length === 3) {
      const P = L.map(([, p]) => p[Math.min(p.length - 1, 7)]),
        u = P.map(p => {
          const l = Math.hypot(p[0] - q.x, p[1] - q.y) || 1;
          return [(p[0] - q.x) / l, (p[1] - q.y) / l];
        });
      let b = 0,
        bd = 9;
      for (let i = 0; i < 3; i++) {
        const v = u[(i + 1) % 3],
          w = u[(i + 2) % 3],
          d = v[0] * w[0] + v[1] * w[1];
        if (d < bd) {
          bd = d;
          b = i;
        }
      }
      if (bd < -0.7) {
        const v = P[(b + 1) % 3],
          w = P[(b + 2) % 3],
          dx = w[0] - v[0],
          dy = w[1] - v[1],
          l = dx * dx + dy * dy || 1,
          t = clamp(((q.x - v[0]) * dx + (q.y - v[1]) * dy) / l);
        const X = v[0] + dx * t,
          Y = v[1] + dy * t;
        if (Math.hypot(X - q.x, Y - q.y) < 6) {
          q.x = X;
          q.y = Y;
        }
      }
    }
    if (L.some(([c]) => !c.left || !c.right)) {
      [q.x, q.y] = settle(q.x, q.y, X0, Y0);
    }
    q.x = clamp(q.x, 0, G.BOUNDS[2]);
    q.y = clamp(q.y, 0, G.BOUNDS[3]);
  }
  for (let r = 0; r < 3; r++)
    for (const c of chains) {
      const A = nodes.get(c.a),
        B = nodes.get(c.b);
      if (c.a !== c.b && c.pts.length < 8 && Math.hypot(A.x - B.x, A.y - B.y) < 4.5) {
        B.x = A.x;
        B.y = A.y;
      }
    } // two posts so near each other are one
  for (const c of chains) {
    const A = nodes.get(c.a),
      B = nodes.get(c.b),
      n = c.pts.length,
      loop = c.a === c.b,
      free = !c.left || !c.right,
      r = 3,
      raw = c.pts;
    let p = raw.map((v, i) => {
        const h = loop ? r : Math.min(r, i, n - 1 - i);
        let x = 0,
          y = 0;
        for (let d = -h; d <= h; d++) {
          const q = raw[loop ? (((i + d) % (n - 1)) + n - 1) % (n - 1) : i + d];
          x += q[0];
          y += q[1];
        }
        return [x / (2 * h + 1), y / (2 * h + 1)];
      }),
      held = 0;
    if (!loop) {
      p[0] = [A.x, A.y];
      p[n - 1] = [B.x, B.y];
      for (let i = 1; i < Math.min(4, n - 1); i++) {
        const t = i / 4;
        p[i] = [lerp(raw[i][0] + A.x - raw[0][0], p[i][0], t), lerp(raw[i][1] + A.y - raw[0][1], p[i][1], t)];
      }
    }
    if (free) {
      p = p.map((v, i) => {
        if (!loop && (i === 0 || i === n - 1)) return v;
        const s = settle(...v, ...raw[i]);
        if (s.length > 2) {
          held++;
          c.line = s[2];
        }
        return [s[0], s[1]];
      });
      if (loop) p[n - 1] = p[0];
    }
    const tol = free && held > n * 0.4 ? 1.1 : free ? 3 : 2.4;
    let o;
    const simplify = (P, tol) => thin(P, tol, free ? tight : null);
    if (loop) {
      let far = 0,
        d = 0;
      p.forEach((v, i) => {
        const e = dist(v, p[0]);
        if (e > d) {
          d = e;
          far = i;
        }
      });
      o = [...simplify(p.slice(0, far + 1), tol), ...simplify(p.slice(far), tol).slice(1)];
    } else o = simplify(p, tol);
    c.pts = o
      .filter(
        (v, i) =>
          i === 0 ||
          i === o.length - 1 ||
          (free
            ? dist(v, o[0]) > 2.5 && dist(v, o.at(-1)) > 2.5
            : dist(v, o[0]) > 6 && dist(v, o.at(-1)) > 6 && dist(v, o[i - 1]) > 4),
      )
      .map(v => [Math.round(clamp(v[0], 0, G.BOUNDS[2]) * 10) / 10, Math.round(clamp(v[1], 0, G.BOUNDS[3]) * 10) / 10]);
    if (loop) c.pts[c.pts.length - 1] = c.pts[0];
    unknot(c.pts);
    if (free)
      for (let i = 1; i < c.pts.length - 1; i++) {
        const [a, b, d] = [c.pts[i - 1], c.pts[i], c.pts[i + 1]],
          area = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) / 2,
          l = dist(a, d);
        if (area > 30 || (dist(a, b) > 14 && dist(b, d) > 14 && area > 8)) continue;
        let ok = true;
        for (let t = 0; t <= l && ok; t += 2)
          ok = !tight(a[0] + ((d[0] - a[0]) * t) / (l || 1), a[1] + ((d[1] - a[1]) * t) / (l || 1), 1.5);
        if (ok) {
          c.pts.splice(i, 1);
          i = Math.max(0, i - 2);
        }
      }
  }
  // Two hedges that set out from one post and cross soon after are parted: the first corners of both go.
  for (const [k, L] of by)
    for (let r = 0; r < 3; r++) {
      let hit = false;
      for (let a = 0; a < L.length && !hit; a++)
        for (let b = a + 1; b < L.length && !hit; b++) {
          const c = L[a][0],
            d = L[b][0];
          if (c === d) continue;
          const P = c.a === k ? c.pts : c.pts.slice().reverse(),
            Q = d.a === k ? d.pts : d.pts.slice().reverse();
          for (let i = 0; i < Math.min(5, P.length - 1) && !hit; i++)
            for (let j = 0; j < Math.min(5, Q.length - 1); j++)
              if ((i || j) && crosses(P[i], P[i + 1], Q[j], Q[j + 1])) {
                P.splice(1, i);
                Q.splice(1, j);
                c.pts = c.a === k ? P : P.reverse();
                d.pts = d.a === k ? Q : Q.reverse();
                hit = true;
                break;
              }
        }
      if (!hit) break;
    }
  // A street that ends in the open keeps its end clear: a hedge that would cross it goes round.
  {
    const ends = ground.lines
      .flatMap(l =>
        l.k !== WAY || l.poly
          ? []
          : [
              [0, Math.PI],
              [l.L.L, 0],
            ].map(([s, t]) => {
              const [x, y, a] = l.L.at(s);
              return { x, y, r: l.r, u: [Math.cos(a + t), Math.sin(a + t)] };
            }),
      )
      .filter(
        e =>
          !ground.lines.some(
            l =>
              l.k === WAY &&
              Math.abs(l.r - e.r) >= 0 &&
              (q => q.d < 1.5 && q.s > 3 && q.s < l.L.L - 3)(l.L.near(e.x, e.y)),
          ),
      );
    for (const c of chains) {
      if (c.left && c.right) continue;
      const X = c.pts.map(p => p[0]),
        Y = c.pts.map(p => p[1]),
        x0 = Math.min(...X) - 9,
        x1 = Math.max(...X) + 9,
        y0 = Math.min(...Y) - 9,
        y1 = Math.max(...Y) + 9;
      for (const e of ends) {
        if (e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1) continue;
        for (let i = 1; i < c.pts.length; i++) {
          if (seg([e.x, e.y], c.pts[i - 1], c.pts[i]) > e.r - 1.4) continue;
          const n = [-e.u[1], e.u[0]],
            f = (a, b) => [
              Math.round((e.x + e.u[0] * a + n[0] * b) * 10) / 10,
              Math.round((e.y + e.u[1] * a + n[1] * b) * 10) / 10,
            ],
            d = (c.pts[i][0] - c.pts[i - 1][0]) * n[0] + (c.pts[i][1] - c.pts[i - 1][1]) * n[1] > 0 ? 1 : -1,
            w = e.r * 0.75,
            was = c.pts,
            now = [...was.slice(0, i), f(w, -d * w), f(e.r, 0), f(w, d * w), ...was.slice(i)],
            kin = chains.filter(q => q !== c && [q.a, q.b].some(n => n === c.a || n === c.b));
          let bad = false;
          for (let k = i; k < i + 4 && !bad; k++) {
            for (let m = 1; m < now.length && !bad; m++)
              bad = Math.abs(m - k) > 1 && crosses(now[k - 1], now[k], now[m - 1], now[m]);
            for (const q of kin)
              for (let m = 1; m < q.pts.length && !bad; m++) bad = crosses(now[k - 1], now[k], q.pts[m - 1], q.pts[m]);
          }
          if (!bad) c.pts = now;
          break;
        }
      }
    }
  }
  const of = new Map();
  chains.forEach(c => {
    if (c.left) (of.get(c.left) || of.set(c.left, []).get(c.left)).push({ c, a: c.a, b: c.b, pts: c.pts });
    if (c.right)
      (of.get(c.right) || of.set(c.right, []).get(c.right)).push({ c, a: c.b, b: c.a, pts: c.pts.slice().reverse() });
  });
  const rings = new Map();
  for (const [id, L] of of) {
    const left = new Set(L),
      R = [];
    for (const s of L) {
      if (!left.has(s)) continue;
      left.delete(s);
      const ring = [...s.pts];
      let end = s.b;
      while (end !== s.a) {
        const q = [...left].find(e => e.a === end);
        if (!q) break;
        left.delete(q);
        ring.push(...q.pts.slice(1));
        end = q.b;
      }
      ring.pop();
      const seen = ring.filter((p, i) => dist(p, ring[(i + 1) % ring.length]) > 0.05);
      if (seen.length > 2) R.push(seen);
    }
    R.sort((a, b) => Math.abs(areaOf(b)) - Math.abs(areaOf(a)));
    rings.set(id, R);
  }
  return { rings, chains };
}
export const areaOf = P => {
  let s = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
};
export const inside = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i],
      b = P[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
