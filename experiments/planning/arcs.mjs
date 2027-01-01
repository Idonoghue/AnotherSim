// Lines, minor circular arcs and cubic Béziers share a signed edge table.
import {
  cubic,
  velocity,
  parameter,
  cubicLength,
  cubicArea,
  extrema,
  cubicX,
  cubicRay,
  cubicCircle,
  cubicPair,
  portion,
} from './cubic.mjs';
import { dist, cross } from './geo.mjs';
import { atan2, cos, hypot, sin } from '../prototype/core/sums.mjs';

export function trim(h, a, b) {
  if (!h.bezier) return { a, b, arc: h.arc };
  if (a === h.a && b === h.b) return { a, b, bezier: h.bezier };
  if (a === h.b && b === h.a) return { a, b, bezier: [h.bezier[1], h.bezier[0]] };
  return portion(h, a, b);
}

export const span = (map, ref) => {
  const e = map.edges[Math.abs(ref) - 1],
    v = map.vertices;
  return {
    a: v[ref > 0 ? e.a : e.b],
    b: v[ref > 0 ? e.b : e.a],
    arc: e.arc,
    bezier: ref > 0 ? e.bezier : e.bezier?.toReversed(),
  };
};
export function angle(a, b, c) {
  const x = a[0] - c[0],
    y = a[1] - c[1],
    u = b[0] - c[0],
    v = b[1] - c[1];
  return atan2(x * v - y * u, x * u + y * v);
}
export const length = ({ a, b, arc, bezier }) =>
  bezier ? cubicLength({ a, b, bezier }) : arc ? dist(a, arc) * Math.abs(angle(a, b, arc)) : dist(a, b);
export function segmentArea(a, b, c, bezier) {
  if (bezier) return cubicArea({ a, b, bezier });
  if (!c) return 0;
  const t = angle(a, b, c);
  return (dist(a, c) ** 2 * (t - sin(t))) / 2;
}
export const ringArea = ring =>
  ring.reduce((s, { a, b, arc, bezier }) => s + (a[0] * b[1] - a[1] * b[0]) / 2 + segmentArea(a, b, arc, bezier), 0);
export function point({ a, b, arc: c, bezier }, t) {
  if (bezier) return cubic({ a, b, bezier }, t);
  if (!c) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const theta = angle(a, b, c) * t,
    x = a[0] - c[0],
    y = a[1] - c[1];
  return [c[0] + x * cos(theta) - y * sin(theta), c[1] + x * sin(theta) + y * cos(theta)];
}
export function tangent({ a, b, arc: c, bezier }, p) {
  if (bezier) {
    const h = { a, b, bezier },
      [x, y] = velocity(h, parameter(h, p)),
      d = hypot(x, y);
    return [x / d, y / d];
  }
  if (!c) {
    const d = dist(a, b);
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  }
  const k = Math.sign(angle(a, b, c)) / dist(p, c);
  return [(c[1] - p[1]) * k, (p[0] - c[0]) * k];
}
function within({ a, b, arc: c }, p) {
  const f = angle(a, p, c) / angle(a, b, c);
  return f >= -1e-9 && f <= 1 + 1e-9;
}
export function rayHits(origin, n, h) {
  if (h.bezier) return cubicRay(origin, n, h);
  const c = h.arc,
    x = c[0] - origin[0],
    y = c[1] - origin[1];
  const u = x * n[0] + y * n[1],
    disc = dist(h.a, c) ** 2 - (x * n[1] - y * n[0]) ** 2;
  if (disc < -1e-9) return [];
  const d = Math.sqrt(Math.max(0, disc)),
    hits = [];
  for (const t of d < 1e-7 ? [u] : [u - d, u + d]) {
    const p = [origin[0] + n[0] * t, origin[1] + n[1] * t];
    if (within(h, p)) hits.push({ t, p });
  }
  return hits;
}
export function intersections(h, k) {
  if (k.bezier && !h.bezier) return intersections(k, h);
  if (h.bezier) {
    if (k.bezier) return cubicPair(h, k);
    if (k.arc) return cubicCircle(h, k.arc, dist(k.a, k.arc)).filter(p => within(k, p));
    const L = length(k);
    return cubicRay(k.a, tangent(k, k.a), h)
      .filter(q => q.t >= -1e-8 && q.t <= L + 1e-8)
      .map(q => q.p);
  }
  if (!h.arc && !k.arc) {
    const hit = cross(h.a, h.b, k.a, k.b);
    return hit ? [point(h, hit[0])] : [];
  }
  if (!h.arc) return intersections(k, h);
  if (!k.arc) {
    const L = length(k);
    return rayHits(k.a, tangent(k, k.a), h)
      .filter(q => q.t >= -1e-8 && q.t <= L + 1e-8)
      .map(q => q.p);
  }
  const c = h.arc,
    o = k.arc,
    r = dist(c, h.a),
    s = dist(o, k.a),
    d = dist(c, o);
  if (d < 1e-8) return Math.abs(r - s) < 1e-8 ? [h.a, h.b, k.a, k.b].filter(p => within(h, p) && within(k, p)) : [];
  if (d > r + s + 1e-8 || d < Math.abs(r - s) - 1e-8) return [];
  const x = (r * r - s * s + d * d) / (2 * d),
    y = Math.sqrt(Math.max(0, r * r - x * x)),
    u = (o[0] - c[0]) / d,
    v = (o[1] - c[1]) / d;
  return (y < 1e-7 ? [0] : [-y, y])
    .map(z => [c[0] + x * u - z * v, c[1] + x * v + z * u])
    .filter(p => within(h, p) && within(k, p));
}

// Split at cardinal extremes for monotone scan conversion and rectangle tests.
export function monotone(h) {
  if (h.bezier) return extrema(h);
  const { a, b, arc: c } = h;
  if (!c) return [h];
  const r = dist(a, c),
    p = [a];
  for (const [x, y] of [
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ]) {
    const q = [c[0] + x, c[1] + y];
    if (within(h, q) && dist(q, a) > 1e-7 && dist(q, b) > 1e-7) p.push(q);
  }
  p.sort((u, v) => dist(a, u) - dist(a, v));
  p.push(b);
  return p.slice(1).map((b, i) => ({ a: p[i], b, arc: c }));
}
export function bounds(h) {
  const pts = [h.a, ...monotone(h).map(q => q.b)];
  const x = pts.map(p => p[0]),
    y = pts.map(p => p[1]);
  return { lo: Math.min(...x), hi: Math.max(...x), bottom: Math.min(...y), top: Math.max(...y) };
}
export function xAt({ a, b, arc: c, bezier }, y) {
  if (bezier) return cubicX({ a, b, bezier }, y);
  if (!c) return a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
  const sign = Math.sign(a[0] - c[0] + (b[0] - c[0]));
  return c[0] + sign * Math.sqrt(Math.max(0, dist(a, c) ** 2 - (y - c[1]) ** 2));
}
export function contains(rings, [x, y]) {
  let inside = false;
  for (const ring of rings)
    for (const h of ring) for (const e of monotone(h)) if (e.a[1] > y !== e.b[1] > y && xAt(e, y) > x) inside = !inside;
  return inside;
}
export function owns(map, face, p) {
  return contains(
    face.rings.map(r => r.map(j => span(map, j))),
    p,
  );
}

// SVG screen y points down. Use the same radii as the survey.
export function svgPath(map, face, xy) {
  return face.rings
    .map(r => {
      let d = 'M' + xy(span(map, r[0]).a);
      for (const j of r) {
        const { a, b, arc: c, bezier } = span(map, j);
        if (bezier) d += 'C' + xy(bezier[0]) + ' ' + xy(bezier[1]) + ' ';
        else if (c) {
          const radius = dist(a, c);
          d += 'A' + radius + ' ' + radius + ' 0 0 ' + (angle(a, b, c) > 0 ? 0 : 1) + ' ';
        } else d += 'L';
        d += xy(b);
      }
      return d + 'Z';
    })
    .join('');
}
