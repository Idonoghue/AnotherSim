// Small 2D helpers. Points are [x, y] in metres; +x east, +y north.
import { hypot } from '../prototype/core/sums.mjs';
export const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const smooth = t => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
export const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
export const lengthOf = p => {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]);
  return l;
};
export function inPoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export function resample(p, step) {
  const L = lengthOf(p);
  if (L < 1e-6) return p.slice(0, 1);
  const n = Math.max(1, Math.round(L / step)),
    out = [p[0].slice()];
  let i = 1,
    at = 0;
  for (let k = 1; k < n; k++) {
    const s = (L * k) / n;
    while (at + dist(p[i - 1], p[i]) < s && i < p.length - 1) {
      at += dist(p[i - 1], p[i]);
      i++;
    }
    const d = dist(p[i - 1], p[i]) || 1,
      t = (s - at) / d;
    out.push([lerp(p[i - 1][0], p[i][0], t), lerp(p[i - 1][1], p[i][1], t)]);
  }
  out.push(p.at(-1).slice());
  return out;
}
export function chaikin(p, n = 2) {
  for (let k = 0; k < n && p.length > 2; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i],
        b = p[i + 1];
      if (i) q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (i < p.length - 2) q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p.at(-1));
    p = q;
  }
  return p;
}
// Take the shake out of a line but leave its ends where they are.
export function relax(p, n = 8) {
  for (let k = 0; k < n; k++)
    p = p.map((q, i) =>
      i && i < p.length - 1
        ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4]
        : q,
    );
  return p;
}
export function simplify(p, tol) {
  if (p.length < 3) return p;
  const a = p[0],
    b = p.at(-1),
    L = dist(a, b) || 1;
  let m = 0,
    k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L;
    if (d > m) {
      m = d;
      k = i;
    }
  }
  return m <= tol ? [a, b] : [...simplify(p.slice(0, k + 1), tol).slice(0, -1), ...simplify(p.slice(k), tol)];
}
// Nearest point on a polyline: distance, segment index, fraction, position, direction.
export function nearest(p, x, y) {
  let best = { d: 1e9 };
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = dx * dx + dy * dy || 1e-9,
      t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l),
      X = a[0] + dx * t,
      Y = a[1] + dy * t,
      d = hypot(x - X, y - Y);
    if (d < best.d) {
      const q = Math.sqrt(l);
      best = { d, i: i - 1, t, x: X, y: Y, tx: dx / q, ty: dy / q, side: Math.sign(dx * (y - a[1]) - dy * (x - a[0])) };
    }
  }
  return best;
}
export function cross(a, b, c, d) {
  // segment intersection as fractions along each
  const rx = b[0] - a[0],
    ry = b[1] - a[1],
    sx = d[0] - c[0],
    sy = d[1] - c[1],
    k = rx * sy - ry * sx;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k,
    u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
// A field of numbers over the site.
export class Raster {
  constructor(W, D, c, T = Float32Array) {
    this.W = W;
    this.D = D;
    this.c = c;
    this.nx = Math.ceil(W / c) + 1;
    this.ny = Math.ceil(D / c) + 1;
    this.a = new T(this.nx * this.ny);
  }
  fill(f) {
    for (let j = 0; j < this.ny; j++)
      for (let i = 0; i < this.nx; i++) this.a[j * this.nx + i] = f(i * this.c, j * this.c);
    return this;
  }
  i(x, y) {
    const i = clamp(Math.round(x / this.c), 0, this.nx - 1),
      j = clamp(Math.round(y / this.c), 0, this.ny - 1);
    return j * this.nx + i;
  }
  get(x, y) {
    return this.a[this.i(x, y)];
  }
  at(x, y) {
    x = clamp(x / this.c, 0, this.nx - 1.001);
    y = clamp(y / this.c, 0, this.ny - 1.001);
    const i = x | 0,
      j = y | 0,
      u = x - i,
      v = y - j,
      k = j * this.nx + i,
      a = this.a;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + this.nx] * (1 - u) + a[k + this.nx + 1] * u) * v;
  }
  grad(x, y, e = this.c) {
    return [(this.at(x + e, y) - this.at(x - e, y)) / (2 * e), (this.at(x, y + e) - this.at(x, y - e)) / (2 * e)];
  }
  blur(r) {
    const k = Math.max(1, Math.round(r / this.c)),
      o = new Raster(this.W, this.D, this.c);
    o.a.set(this.a);
    for (let pass = 0; pass < 2; pass++)
      for (const [n, m, sn, sm] of [
        [this.nx, this.ny, 1, this.nx],
        [this.ny, this.nx, this.nx, 1],
      ]) {
        const t = new Float32Array(n);
        for (let q = 0; q < m; q++) {
          let s = 0;
          const g = i => o.a[q * sm + clamp(i, 0, n - 1) * sn];
          for (let i = -k; i <= k; i++) s += g(i);
          for (let i = 0; i < n; i++) {
            t[i] = s / (2 * k + 1);
            s += g(i + k + 1) - g(i - k);
          }
          for (let i = 0; i < n; i++) o.a[q * sm + i * sn] = t[i];
        }
      }
    return o;
  }
}
