// A vector overlay. Split all boundaries at their intersections, then keep just
// the spans separating unlike uses. Coordinates are local metres, +y north.
import { dist, inPoly, simplify, cross } from './geo.mjs';
import { angle, bounds, contains, intersections, point, ringArea, tangent, trim } from './arcs.mjs';
import { splineRing, parameter, curvature } from './cubic.mjs';
import { atan2, cos, sin, tan } from '../prototype/core/sums.mjs';

export const mix = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
const disk = ([x, y], r) =>
  Array.from({ length: Math.max(10, Math.ceil(r * 1.6)) }, (_, i, a) => {
    const t = (2 * Math.PI * i) / Math.max(10, Math.ceil(r * 1.6));
    return [x + r * cos(t), y + r * sin(t)];
  });

// Mitre gentle bends. At a tight reversal, end the two strips separately.
function ribbon(points, r, add) {
  const path = simplify(points, 0.18);
  const normal = (a, b) => {
    const d = dist(a, b) || 1;
    return [(a[1] - b[1]) / d, (b[0] - a[0]) / d];
  };
  const ends = (p, n) => [-r, r].map(s => [p[0] + s * n[0], p[1] + s * n[1]]);
  let prev;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      n = normal(a, b),
      A = prev || ends(a, n);
    let B = ends(b, n);
    prev = null;
    if (i + 1 < path.length) {
      const m = normal(b, path[i + 1]),
        k = 1 + n[0] * m[0] + n[1] * m[1];
      if (k > 1 && r * Math.sqrt((2 - k) / k) < 0.48 * Math.min(dist(a, b), dist(b, path[i + 1])))
        prev = B = ends(b, [(n[0] + m[0]) / k, (n[1] + m[1]) / k]);
      else add(disk(b, r));
    }
    add([A[0], B[0], B[1], A[1]]);
  }
  for (const p of [path[0], path.at(-1)]) add(disk(p, r));
}

export function overlay(area, regions) {
  const shapes = [],
    lines = [],
    points = new Map(),
    buckets = new Map();
  const vertex = p => {
    const x = Math.round(p[0] * 1e7),
      y = Math.round(p[1] * 1e7);
    for (let i = x - 1; i <= x + 1; i++)
      for (let j = y - 1; j <= y + 1; j++) {
        const q = points.get(i + ',' + j);
        if (q && dist(p, q) < 2e-7) return q;
      }
    const q = Object.assign(p.slice(), { idx: points.size });
    points.set(x + ',' + y, q);
    return q;
  };
  for (const { poly, kind, street, arc, spline, protected: keep } of [{ poly: area, kind: 'land' }, ...regions]) {
    const p = poly.map(vertex),
      shape = { p, kind, street, arc, spline };
    if (kind === 'land') for (const q of p) q.fixed = true;
    if (keep) for (const q of p) q.protected = true;
    shapes.push(shape);
    const hull = spline ? p.concat(spline.flatMap(h => h.bezier || [])) : p;
    const X = hull.map(q => Math.floor(q[0] / 24)),
      Y = hull.map(q => Math.floor(q[1] / 24));
    const xmax = Math.max(...X),
      ymax = Math.max(...Y);
    for (let x = Math.min(...X); x <= xmax; x++)
      for (let y = Math.min(...Y); y <= ymax; y++) {
        const id = x * 4096 + y;
        if (!buckets.has(id)) buckets.set(id, []);
        buckets.get(id).push(shape);
      }
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      const bezier = spline?.[i].bezier;
      if (a !== b) lines.push({ a, b, street, arc, bezier, ...bounds({ a, b, arc, bezier }), cuts: [a, b] });
    });
  }
  // Include collinear end points too, e.g. two adjacent strips with a common cap.
  function touch(l, p) {
    const { a, b } = l;
    if (
      p !== a &&
      p !== b &&
      p[0] >= l.lo &&
      p[0] <= l.hi &&
      p[1] >= l.bottom &&
      p[1] <= l.top &&
      Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) < 1e-10
    )
      l.cuts.push(p);
  }
  lines.sort((a, b) => a.lo - b.lo);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    for (let j = i + 1; j < lines.length && lines[j].lo <= l.hi; j++) {
      const m = lines[j];
      if (m.top < l.bottom || l.top < m.bottom) continue;
      if (l.arc || m.arc || l.bezier || m.bezier) {
        for (const q of intersections(l, m)) {
          const p = vertex(q);
          l.cuts.push(p);
          m.cuts.push(p);
        }
        continue;
      }
      const t = cross(l.a, l.b, m.a, m.b);
      if (t) {
        const p = vertex(mix(l.a, l.b, t[0]));
        l.cuts.push(p);
        m.cuts.push(p);
      } else {
        touch(l, m.a);
        touch(l, m.b);
        touch(m, l.a);
        touch(m, l.b);
      }
    }
  }
  const outside = { kind: 'outside' },
    edges = [],
    used = new Set();
  for (const line of lines) {
    const { a, b, cuts, street, arc, bezier } = line;
    const k = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1;
    cuts.sort(
      bezier
        ? (p, q) => parameter(line, p) - parameter(line, q)
        : arc
          ? (p, q) => dist(a, p) - dist(a, q)
          : (p, q) => p[k] - q[k],
    );
    for (let i = 1; i < cuts.length; i++) {
      const u = cuts[i - 1],
        v = cuts[i];
      if (u === v) continue;
      const pair = Math.min(u.idx, v.idx) * 1e6 + Math.max(u.idx, v.idx);
      const part = trim(line, u, v);
      const key = bezier
        ? pair + 'B' + (u.idx < v.idx ? part.bezier : part.bezier.toReversed())
        : arc
          ? pair + '@' + arc
          : pair;
      if (used.has(key)) continue;
      used.add(key);
      edges.push({ ...part, street });
    }
  }
  // Classify each entire cycle once. At a near tangency, sampling every
  // tiny span separately could produce contradictory neighbours.
  for (const ring of cycles(edges)) {
    const h = ring.reduce((a, b) => (dist(a.a, a.b) > dist(b.a, b.b) ? a : b));
    const u = h.a,
      v = h.b,
      [x, y] = point(h, 0.5);
    const near = buckets.get(Math.floor(x / 24) * 4096 + Math.floor(y / 24));
    const [dx, dy] = tangent(h, [x, y]),
      f = Math.min(1e-7, dist(u, v) * 0.0001),
      X = x - dy * f,
      Y = y + dx * f;
    let region = outside;
    if (inPoly(area, X, Y)) {
      region = shapes[0];
      for (let j = near.length - 1; j >= 1; j--) {
        const { p, arc, spline } = near[j];
        if (spline ? contains([spline], [X, Y]) : arc ? dist(arc, [X, Y]) < dist(arc, p[0]) : inPoly(p, X, Y)) {
          region = near[j];
          break;
        }
      }
    }
    for (const { a, edge } of ring) {
      edge[a === edge.a ? 'l' : 'r'] = region.kind;
      if (region.street != null) edge.street ??= region.street;
    }
  }
  return edges.filter(e => e.l !== e.r);
}

// Remove short kinks on the shared line before either side uses it. Never
// move the site boundary or a junction, or sweep over a third vertex.
function clean(edges) {
  const adj = new Map();
  function insert(e) {
    for (const p of [e.a, e.b]) {
      if (!adj.has(p)) adj.set(p, new Set());
      adj.get(p).add(e);
    }
  }
  edges.forEach(insert);
  const all = new Set(edges);
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  for (const [p, pair] of adj) {
    if (pair.size !== 2) continue;
    const [u, v] = pair;
    if (u.arc || v.arc || u.bezier || v.bezier || p.protected) continue;
    if ([u.l, u.r].includes('outside') && p.fixed) continue;
    const a = u.a === p ? u.b : u.a,
      b = v.a === p ? v.b : v.a;
    const short = Math.min(dist(a, p), dist(b, p)),
      d = dist(a, b);
    if ([...adj.get(a)].some(e => e.a === b || e.b === b)) continue;
    if ([u.l, u.r].includes('outside')) {
      if (Math.abs(turn(a, p, b)) > 1e-8 * d) continue;
    } else if (d < 0.5 || short >= 0.68 || Math.abs(turn(a, p, b)) > 0.45 * d) continue;
    let safe = true;
    for (const q of adj.keys()) {
      if (q === a || q === b || q === p || !adj.get(q).size) continue;
      if (
        q[0] < Math.min(a[0], b[0], p[0]) ||
        q[0] > Math.max(a[0], b[0], p[0]) ||
        q[1] < Math.min(a[1], b[1], p[1]) ||
        q[1] > Math.max(a[1], b[1], p[1])
      )
        continue;
      const x = turn(a, p, q),
        y = turn(p, b, q),
        z = turn(b, a, q);
      if (Math.min(x, y, z) >= -1e-8 || Math.max(x, y, z) <= 1e-8) {
        safe = false;
        break;
      }
    }
    if (!safe) continue;
    for (const e of [u, v]) {
      all.delete(e);
      adj.get(e.a).delete(e);
      adj.get(e.b).delete(e);
    }
    const e = {
      a,
      b,
      l: u.a === a ? u.l : u.r,
      r: u.a === a ? u.r : u.l,
      street: dist(a, p) > dist(b, p) ? u.street : v.street,
    };
    all.add(e);
    insert(e);
  }
  return [...all];
}

// Walk with the face on the left. A clockwise ring bounds a hole.
function cycles(edges) {
  const out = new Map(),
    half = [];
  function add(a, b, kind, other, edge) {
    const h = { ...trim(edge, a, b), kind, other, edge };
    const [x, y] = tangent(h, a);
    // At a tangency the outgoing rays agree. Just beyond the vertex the
    // arc with greater signed curvature lies further counterclockwise.
    h.angle = atan2(y, x);
    if (h.angle < -1e-10) h.angle += 2 * Math.PI;
    h.curvature = h.bezier ? curvature(h) : h.arc ? Math.sign(angle(a, b, h.arc)) / dist(a, h.arc) : 0;
    if (!out.has(a)) out.set(a, []);
    out.get(a).push(h);
    half.push(h);
  }
  for (const e of edges) {
    add(e.a, e.b, e.l, e.r, e);
    add(e.b, e.a, e.r, e.l, e);
  }
  for (const q of out.values())
    q.sort((a, b) => (Math.abs(a.angle - b.angle) < 1e-10 ? a.curvature - b.curvature : a.angle - b.angle));
  const all = [];
  for (const start of half) {
    if (start.done) continue;
    const ring = [];
    let h = start;
    do {
      if (h.done || h.kind !== start.kind) throw Error('Open boundary at ' + h.a + ' ' + start.kind + ' / ' + h.kind);
      ring.push(h);
      h.done = true;
      const q = out.get(h.b),
        i = q.findIndex(x => x.edge === h.edge);
      h = q[(i + q.length - 1) % q.length];
    } while (h !== start);
    all.push(ring);
  }
  return all;
}
export function rings(edges) {
  const all = cycles(edges)
    .filter(r => r[0].kind !== 'outside')
    .map(ring => ({ kind: ring[0].kind, ring, area: ringArea(ring), holes: [] }));
  const faces = all.filter(f => f.area > 0);
  for (const f of all)
    if (f.area < 0) {
      const parent = faces
        .filter(g => g.kind === f.kind && contains([g.ring], f.ring[0].a))
        .sort((a, b) => a.area - b.area)[0];
      if (!parent) throw Error('Unassigned hole ' + f.kind);
      parent.holes.push(f.ring);
    }
  return faces;
}

// Replace a bend between two spans of the same frontage with a tangent
// arc or cubic. The edit stays inside an empty triangle. Never move a junction.
function roundFronts(edges, splines) {
  const adj = new Map(),
    extra = [];
  for (const e of edges)
    for (const p of [e.a, e.b]) {
      if (!adj.has(p)) adj.set(p, []);
      adj.get(p).push(e);
    }
  const boxes = edges.map(bounds);
  for (const [p, pair] of adj) {
    if (pair.length !== 2) continue;
    const [e, f] = pair;
    if (
      e.arc ||
      f.arc ||
      e.bezier ||
      f.bezier ||
      p.protected ||
      e.street == null ||
      e.street !== f.street ||
      ![e.l, e.r].includes('land') ||
      ![e.l, e.r].includes('street')
    )
      continue;
    const a = e.a === p ? e.b : e.a,
      b = f.a === p ? f.b : f.a;
    const [x, y] = tangent({ a, b: p }, p),
      [u, v] = tangent({ a: p, b }, p);
    const t = atan2(x * v - y * u, x * u + y * v);
    if (Math.abs(t) < 0.012 || Math.abs(t) > 1.25) continue;
    const trim = Math.min(0.44 * Math.min(dist(a, p), dist(b, p)), 0.38 / tan(Math.abs(t) / 4));
    if (trim < 0.65) continue;
    const A = [p[0] - x * trim, p[1] - y * trim],
      B = [p[0] + u * trim, p[1] + v * trim];
    const radius = trim / tan(t / 2),
      arc = [A[0] - y * radius, A[1] + x * radius];
    const triangle = [A, p, B],
      chord = { a: A, b: B };
    const lo = Math.min(A[0], B[0], p[0]),
      hi = Math.max(A[0], B[0], p[0]);
    const bot = Math.min(A[1], B[1], p[1]),
      top = Math.max(A[1], B[1], p[1]);
    if (
      boxes.some((box, i) => {
        if (box.lo > hi || box.hi < lo || box.top < bot || box.bottom > top) return false;
        const k = edges[i] || extra[i - edges.length];
        return (
          k !== e && k !== f && (inPoly(triangle, ...k.a) || inPoly(triangle, ...k.b) || intersections(chord, k).length)
        );
      })
    )
      continue;
    const next = { a: A, b: B, l: e.b === p ? e.l : e.r, r: e.b === p ? e.r : e.l, street: e.street };
    if (splines) {
      // Both handles stay in the empty triangle, with the longer
      // approach taking a little more of the bend.
      const bias = (0.15 * (dist(a, p) - dist(p, b))) / (dist(a, p) + dist(p, b));
      next.bezier = [mix(A, p, 0.62 + bias), mix(B, p, 0.62 - bias)];
    } else next.arc = arc;
    e[e.a === p ? 'a' : 'b'] = A;
    f[f.a === p ? 'a' : 'b'] = B;
    extra.push(next);
    boxes.push(bounds(next));
  }
  return edges.concat(extra);
}

export function survey(g, H, net, c, places, school) {
  const regions = [];
  function boundary(kind, points, street) {
    const spline = splineRing(points);
    regions.push({ kind, street, spline, poly: spline.map(h => h.a), protected: true });
  }
  function add(kind, street) {
    return poly => regions.push({ poly, kind, street });
  }
  function circle(kind, center, r, street) {
    const [x, y] = center;
    if (![x, y, r].every(Number.isFinite) || r <= 0) throw Error('Invalid circular reserve');
    regions.push({
      kind,
      street,
      arc: [x, y],
      poly: [
        [x + r, y],
        [x, y + r],
        [x - r, y],
        [x, y - r],
      ],
    });
  }
  if (H.gully) ribbon(g.brook, H.gully, add('green'));
  for (const [p, r] of c.circles) add('square')(disk(p, r - 7));
  for (const [p, r] of places) if (r === 14) add('square')(disk(p, r));
  if (c.plaza) add('square')(c.plaza);
  for (const [i, p] of (net.foot || []).entries()) ribbon(p, 0.6, add('street', -1 - i));
  if (school) {
    const p = school.poly.map(q => q.slice());
    for (const a of p.slice(0, 2)) {
      a[0] += 3 * sin(school.a);
      a[1] -= 3 * cos(school.a);
    }
    add('school')(p);
  }
  for (const reserve of H.reserves || []) {
    if (reserve.center) circle('green', reserve.center, reserve.radius);
    else if (reserve.spline) boundary('green', reserve.spline);
    else if (reserve.polygon?.length >= 3) regions.push({ kind: 'green', poly: reserve.polygon, protected: true });
    else throw Error('A reserve needs a circle, polygon or closed spline');
  }
  for (const [i, e] of net.edges.entries()) {
    // A surveyed right of way may have variable width. Its boundary is
    // independent of the centreline used to draw the pavement.
    if (e.boundary) boundary('street', e.boundary, i);
    else ribbon(e.pts, e.row / 2, add('street', i));
  }
  // Public ground widens to carry a wall and its footing.
  for (const { street, inner, outer } of net.works?.strips || [])
    for (let i = 1; i < outer.length; i++) add('street', street)([inner[i - 1], inner[i], outer[i], outer[i - 1]]);
  for (const [p] of net.turns || []) {
    const i = net.edges.findIndex(e => net.nodes[e.a] === p || net.nodes[e.b] === p);
    if (H.curves || H.splines) circle('street', p, 10, i);
    else add('street', i)(disk(p, 10));
  }
  const edges = clean(overlay(c.area, regions));
  const blocks = rings(H.curves || H.splines ? roundFronts(edges, H.splines) : edges);
  for (const b of blocks)
    if (b.kind === 'land' && c.squarePoint && contains([b.ring, ...b.holes], c.squarePoint)) b.kind = 'square';
  // A detached footpath is not a right of way. Only a continuous street
  // face including an actual road can serve adjoining sites.
  for (const b of blocks)
    if (b.kind === 'street') {
      const edges = [b.ring, ...b.holes].flat().map(h => h.edge);
      if (!edges.some(e => e.street >= 0 && !['path', 'steps'].includes(net.edges[e.street].cls)))
        for (const e of edges) e.isolated = true;
    }
  return blocks;
}
