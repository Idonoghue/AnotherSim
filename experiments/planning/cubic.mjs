// Cubic Bézier geometry. Only the two interior controls are stored on a
// directed edge. All cuts remain cubics, including after a second split.
import { dist } from './geo.mjs';
import { hypot, pow } from '../prototype/core/sums.mjs';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const det = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const offset = (a, u, t) => [a[0] + u[0] * t, a[1] + u[1] * t];
export function cubic({ a, b, bezier: [p, q] }, t) {
  const s = 1 - t;
  return [0, 1].map(i => a[i] * s * s * s + 3 * s * t * (s * p[i] + t * q[i]) + b[i] * t * t * t);
}
export function velocity({ a, b, bezier: [p, q] }, t) {
  const s = 1 - t;
  return [0, 1].map(i => 3 * (s * s * (p[i] - a[i]) + 2 * s * t * (q[i] - p[i]) + t * t * (b[i] - q[i])));
}
export function curvature(h) {
  const [p, q] = h.bezier;
  return (2 * det(sub(p, h.a), sub(q, p))) / (3 * pow(dist(p, h.a), 3));
}
function power({ a, b, bezier: [p, q] }, i) {
  const u = p[i] - a[i],
    v = q[i] - p[i],
    w = b[i] - q[i];
  return [a[i], 3 * u, 3 * (v - u), w - 2 * v + u];
}
const add = (p, q, k = 1) =>
  Array.from({ length: Math.max(p.length, q.length) }, (_, i) => (p[i] ?? 0) + k * (q[i] ?? 0));
function mul(p, q) {
  const r = Array(p.length + q.length - 1).fill(0);
  for (let i = 0; i < p.length; i++) for (let j = 0; j < q.length; j++) r[i + j] += p[i] * q[j];
  return r;
}
const derivative = p => p.slice(1).map((v, i) => v * (i + 1));
const value = (p, t) => p.reduceRight((r, v) => r * t + v, 0);

// Isolate roots on [0,1] between successive derivative zeros. Include
// stationary contacts (a tangent line has no sign change at the root).
function roots(p) {
  const scale = Math.max(...p.map(Math.abs));
  if (!scale) return [];
  while (p.length > 1 && Math.abs(p.at(-1)) <= scale * 1e-14) p.pop();
  if (p.length < 2) return [];
  if (p.length === 2) {
    const t = -p[0] / p[1];
    return t >= -1e-12 && t <= 1 + 1e-12 ? [Math.max(0, Math.min(1, t))] : [];
  }
  const ends = [0, ...roots(derivative(p)), 1],
    result = [];
  for (let i = 0; i < ends.length; i++) {
    let a = ends[i],
      b = ends[i + 1];
    const y = value(p, a);
    if (Math.abs(y) <= scale * 2e-13) result.push(a);
    else if (b !== undefined && y * value(p, b) < 0 && Math.abs(value(p, b)) > scale * 2e-13) {
      for (let j = 0; j < 50; j++) {
        const m = (a + b) / 2;
        if (y * value(p, m) > 0) a = m;
        else b = m;
      }
      result.push((a + b) / 2);
    }
  }
  return [...new Set(result)];
}
export function parameter(h, p) {
  if (h.a === p || dist(h.a, p) < 1e-9) return 0;
  if (h.b === p || dist(h.b, p) < 1e-9) return 1;
  const axis = Math.abs(h.a[0] - h.b[0]) > Math.abs(h.a[1] - h.b[1]) ? 0 : 1;
  let best = 0,
    d = Infinity;
  for (const i of [axis, 1 - axis]) {
    const poly = power(h, i);
    poly[0] -= p[i];
    for (const t of roots(poly)) {
      const e = dist(cubic(h, t), p);
      if (e < d) {
        best = t;
        d = e;
      }
    }
    if (d < 1e-8) break;
  }
  return best;
}
export function portion(h, a, b, s = parameter(h, a), t = parameter(h, b)) {
  const k = (t - s) / 3;
  return { a, b, bezier: [offset(a, velocity(h, s), k), offset(b, velocity(h, t), -k)] };
}
export function extrema(h) {
  const ts = [...roots(derivative(power(h, 0))), ...roots(derivative(power(h, 1)))].sort((a, b) => a - b);
  const parts = [];
  let s = 0,
    a = h.a;
  for (const t of [...ts, 1]) {
    if (t !== 1 && (t - s < 1e-10 || 1 - t < 1e-10)) continue;
    if (!s && t === 1) return [h];
    const b = t === 1 ? h.b : cubic(h, t);
    parts.push(portion(h, a, b, s, t));
    s = t;
    a = b;
  }
  return parts;
}
export function cubicX(h, y) {
  const p = power(h, 1);
  let a = 0,
    b = 1;
  for (let i = 0; i < 48; i++) {
    const t = (a + b) / 2;
    if (value(p, t) < y === h.a[1] < h.b[1]) a = t;
    else b = t;
  }
  return value(power(h, 0), (a + b) / 2);
}
// Signed area between the cubic and its chord. Translate to a local origin
// to avoid subtracting two large world-coordinate area integrals.
export function cubicArea(h) {
  const x = power(h, 0),
    y = power(h, 1);
  let sum = 0;
  for (let i = 1; i <= 3; i++)
    for (let j = i + 1; j <= 3; j++) sum += ((j - i) * (x[i] * y[j] - x[j] * y[i])) / (i + j);
  return sum / 2;
}
export function cubicLength(h) {
  const speed = t => hypot(...velocity(h, t));
  function integrate(a, b, x, y, z, e, depth) {
    const mid = (a + b) / 2,
      u = speed((a + mid) / 2),
      v = speed((mid + b) / 2);
    const coarse = ((b - a) * (x + 4 * y + z)) / 6,
      fine = ((b - a) * (x + 4 * u + 2 * y + 4 * v + z)) / 12;
    if (depth === 0 || Math.abs(fine - coarse) < 15 * e) return fine + (fine - coarse) / 15;
    return integrate(a, mid, x, u, y, e / 2, depth - 1) + integrate(mid, b, y, v, z, e / 2, depth - 1);
  }
  return integrate(0, 1, speed(0), speed(0.5), speed(1), 1e-8, 14);
}
export function cubicRay(o, n, h) {
  // Most candidate fences miss nearly every edge. If the convex hull
  // stays on one side of the line, there is no polynomial to solve.
  const side = p => (p[0] - o[0]) * n[1] - (p[1] - o[1]) * n[0];
  const a = side(h.a),
    b = side(h.b),
    c = side(h.bezier[0]),
    d = side(h.bezier[1]);
  if (Math.min(a, b, c, d) > 1e-9 || Math.max(a, b, c, d) < -1e-9) return [];
  const x = power(h, 0),
    y = power(h, 1);
  x[0] -= o[0];
  y[0] -= o[1];
  return roots(x.map((v, i) => v * n[1] - y[i] * n[0])).map(u => {
    const p = cubic(h, u);
    return { p, t: dot(sub(p, o), n) };
  });
}
export function cubicCircle(h, c, r) {
  const x = power(h, 0),
    y = power(h, 1);
  x[0] -= c[0];
  y[0] -= c[1];
  const p = add(mul(x, x), mul(y, y));
  p[0] -= r * r;
  return roots(p)
    .map(t => cubic(h, t))
    .filter(p => Math.abs(dist(p, c) - r) < 1e-7);
}

// Eliminate the parameter of k with the Bézout determinant of its two
// coordinate equations. Verify every real root on the finite second span.
export function cubicPair(h, k) {
  const x = power(k, 0),
    y = power(k, 1);
  const X = add([x[0]], power(h, 0), -1),
    Y = add([y[0]], power(h, 1), -1);
  const entry = (i, j) => (j ? [x[i] * y[j] - y[i] * x[j]] : Y.map((v, l) => x[i] * v - y[i] * X[l]));
  const a = entry(1, 0),
    b = entry(2, 0),
    c = entry(3, 0),
    d = entry(2, 1),
    e = entry(3, 1),
    f = entry(3, 2);
  const minor = (a, b, c, d) => add(mul(a, d), mul(b, c), -1);
  let eq;
  if (hypot(x[3], y[3]) < 1e-10) eq = hypot(x[2], y[2]) < 1e-10 ? a : minor(a, b, b, d);
  else {
    const m = add(c, d);
    eq = add(add(mul(a, minor(m, e, e, f)), mul(b, minor(b, e, c, f)), -1), mul(c, minor(b, m, c, e)));
  }
  const out = [];
  function push(p, q) {
    if (dist(cubic(q, parameter(q, p)), p) < 1e-7 && !out.some(x => dist(p, x) < 1e-7)) out.push(p);
  }
  for (const t of roots(eq)) push(cubic(h, t), k);
  for (const p of [h.a, h.b]) push(p, k);
  for (const p of [k.a, k.b]) push(p, h);
  return out;
}

// Closed sequence [start, handle, handle, end, handle, handle, end, ...].
// Split spans which turn back along their own chord before the overlay.
export function splineRing(points) {
  if (
    !Array.isArray(points) ||
    points.length < 4 ||
    points.length % 3 !== 1 ||
    points.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) ||
    dist(points[0], points.at(-1)) > 1e-8
  )
    throw Error('Expected a closed cubic spline');
  const ring = [];
  for (let i = 0; i < points.length - 1; i += 3) {
    const [a, p, q, b] = points.slice(i, i + 4);
    if (dist(a, p) < 1e-7 || dist(q, b) < 1e-7) throw Error('Zero spline handle');
    const h = { a, b, bezier: [p, q] },
      v = sub(b, a);
    if (dist(a, b) > 1e-7 && [sub(p, a), sub(q, p), sub(b, q)].every(d => dot(v, d) >= 0)) {
      if (Math.abs(det(v, sub(p, a))) + Math.abs(det(v, sub(q, b))) < 1e-10) ring.push({ a, b });
      else ring.push(h);
    } else ring.push(...extrema(h));
  }
  if (ring.some(h => dist(h.a, h.b) < 1e-7)) throw Error('Degenerate spline span');
  return ring;
}
