import { mix, survey } from './survey.mjs';
import { areaOf } from './lots.mjs';
import { dist, cross } from './geo.mjs';
import {
  length,
  point,
  rayHits,
  tangent,
  ringArea,
  segmentArea,
  intersections,
  contains,
  span,
  monotone,
  xAt,
  trim,
} from './arcs.mjs';
import { parameter } from './cubic.mjs';
import { atan2, cos, hypot, sin } from '../prototype/core/sums.mjs';

const poly = ring => ring.map(h => h.a);
const segment = (a, b, edge, other) => ({ ...trim(edge, a, b), edge, other });
const extraArea = h => segmentArea(h.a, h.b, h.arc, h.bezier);
const netArea = ring => ringArea(ring) + (ring.holes || []).reduce((s, h) => s + ringArea(h), 0);
function access(net, h) {
  if (h.other !== 'street' || h.edge.isolated) return false;
  const i = h.edge.street;
  return i < 0 || (!net.edges[i].bridge && net.edges[i].cls !== 'steps');
}

// Locate the first exit along an inward normal. Each proposal spans exactly
// one interval, even when the same line crosses the block many times.
function hit(ring, i, p, nx, ny) {
  let d = Infinity,
    j = -1,
    q;
  for (let k = 0; k < ring.length; k++) {
    if (ring[k].arc || ring[k].bezier) {
      for (const h of rayHits(p, [nx, ny], ring[k]))
        if (h.t > 1e-7 && h.t < d) {
          d = h.t;
          j = k;
          q = h.p;
        }
      continue;
    }
    if (k === i) continue;
    const { a, b } = ring[k],
      x = a[0] - p[0],
      y = a[1] - p[1],
      dx = b[0] - a[0],
      dy = b[1] - a[1];
    const den = nx * dy - ny * dx;
    // The ring runs counterclockwise. Ignore crossings back into the block.
    if (den <= 0) continue;
    const t = (x * ny - y * nx) / den;
    if (t < -1e-10 || t > 1 + 1e-10) continue;
    const l = (x * dy - y * dx) / den;
    if (l > 1e-8 && l < d) {
      d = l;
      j = k;
      q = mix(a, b, t);
    }
  }
  if (j < 0 || j === i || d < 4) return;
  const h = ring[j];
  if (Math.min(dist(q, h.a), dist(q, h.b)) < 0.65) return;
  const [tx, ty] = tangent(h, q);
  const cosine = Math.abs(nx * tx + ny * ty);
  if (cosine > 0.8) return;
  return { i, j, p, q, d, cosine };
}

// A straight cut already leaves p square. When it arrives obliquely at
// another street, turn it to that street's normal for the last few metres.
// Keep the first normal too if p fronts a street. Every leg must stay inside.
function turns(ring, cut, net) {
  const { i, j, p, q, d, cosine } = cut,
    end = ring[j];
  if (!access(net, end) || cosine < 0.035 || d < 9) return [];
  const lead = Math.min(6, d * 0.26),
    [tx, ty] = tangent(end, q);
  const b = [q[0] - ty * lead, q[1] + tx * lead];
  const route = access(net, ring[i]) ? [p, mix(p, q, lead / d), b, q] : [p, b, q];
  for (let k = 1; k < route.length; k++) {
    const u = route[k - 1],
      v = route[k],
      L = dist(u, v);
    if (L < 1 || !contains([ring], mix(u, v, 0.5))) return [];
    for (const h of ring) {
      if (h.arc || h.bezier) {
        if (intersections(h, { a: u, b: v }).some(x => dist(x, p) > 1e-7 && dist(x, q) > 1e-7)) return [];
        continue;
      }
      if ((u === p && h.edge === ring[i].edge) || (v === q && h.edge === end.edge)) continue;
      if (cross(u, v, h.a, h.b)) return [];
      const x = h.a[0] - u[0],
        y = h.a[1] - u[1],
        dx = v[0] - u[0],
        dy = v[1] - u[1];
      const t = (x * dx + y * dy) / (L * L);
      if (t >= 0 && t <= 1 && Math.abs(x * dy - y * dx) < 0.5 * L) return [];
    }
  }
  return route.slice(1, -1);
}

function split(ring, { i, j, p, q, bends = [], leftHoles = [] }, log) {
  const path = [p, ...bends, q];
  const fence = path.slice(1).map((b, k) => ({ a: path[k], b }));
  for (const [k, x] of [
    [i, p],
    [j, q],
  ]) {
    const edge = ring[k].edge;
    (edge.cuts ||= []).push(x);
    log.push(edge);
  }
  const side = (i, j, p, q, reverse) => {
    const a = ring[i],
      b = ring[j],
      out = [segment(p, a.b, a.edge, a.other)];
    for (let k = (i + 1) % ring.length; k !== j; k = (k + 1) % ring.length) out.push(ring[k]);
    out.push(segment(b.a, q, b.edge, b.other));
    for (const e of reverse ? fence.slice().reverse() : fence)
      out.push(reverse ? segment(e.b, e.a, e, 'fence') : segment(e.a, e.b, e, 'fence'));
    return out;
  };
  const children = [side(i, j, p, q, true), side(j, i, q, p, false)];
  if (ring.holes?.length)
    children.forEach((r, k) => {
      r.holes = ring.holes.filter((_, index) => leftHoles.includes(index) === (k === 0));
    });
  return children;
}

// No seam through an exclusion. Test every leg, then assign each entire
// inner cycle to exactly one child. Cache indices rather than old geometry.
function assignHoles(ring, cut) {
  const { i, j, p, q, bends = [] } = cut,
    path = [p, ...bends, q],
    side = [];
  for (let k = i; k !== j; k = (k + 1) % ring.length) side.push(k === i ? trim(ring[k], p, ring[k].b) : ring[k]);
  side.push(trim(ring[j], ring[j].a, q));
  for (let k = path.length - 1; k > 0; k--) side.push({ a: path[k], b: path[k - 1] });
  cut.leftHoles = [];
  let delta = 0;
  for (const [index, hole] of ring.holes.entries()) {
    for (let k = 1; k < path.length; k++) {
      const leg = { a: path[k - 1], b: path[k] };
      if (hole.some(h => intersections(leg, h).length)) return null;
    }
    if (contains([side], hole[0].a)) {
      cut.leftHoles.push(index);
      delta += ringArea(hole);
    }
  }
  return delta;
}

// Approximate clear depth from a viable frontage before accepting a split.
// The final check still has to place a rectangle.
function hasDepth(ring, i, j, p, q, net, depth, width) {
  for (let k = i; ; k = (k + 1) % ring.length) {
    const h = ring[k],
      a = k === i ? p : h.a,
      b = k === j ? q : h.b;
    const L = dist(a, b);
    if (access(net, h) && L > 1) {
      const x = (b[0] - a[0]) / L,
        y = (b[1] - a[1]) / L;
      let deep = 0,
        lo = 0,
        hi = L;
      function measure(r) {
        const u = r[0] - a[0],
          v = r[1] - a[1],
          s = u * x + v * y;
        deep = Math.max(deep, v * x - u * y);
        lo = Math.min(lo, s);
        hi = Math.max(hi, s);
      }
      measure(p);
      measure(q);
      for (let z = i; z !== j; z = (z + 1) % ring.length) measure(ring[z].b);
      if (deep >= depth && hi - lo >= width) return true;
    }
    if (k === j) break;
  }
  return false;
}
function candidate(ring, area, goal, net, S) {
  const n = ring.length,
    areas = [0],
    front = [0],
    lengths = [0];
  for (const h of ring) {
    const { a, b } = h,
      L = length(h);
    areas.push(areas.at(-1) + (a[0] * b[1] - b[0] * a[1]) / 2 + extraArea(h));
    front.push(front.at(-1) + (access(net, h) ? L : 0));
    lengths.push(lengths.at(-1) + L);
  }
  const N = Math.max(2, Math.round(area / goal)),
    scale = Math.sqrt(goal);
  const span = (arr, i, j) => arr[j] - arr[i] + (j < i ? arr[n] : 0);
  const options = [];
  const tries = n > 22 ? 1 : N <= 3 ? 10 : N <= 5 ? 3 : 1;
  let score = Infinity;
  for (let i = 0; i < n; i++) {
    const h = ring[i],
      { a, b } = h,
      L = length(h);
    if (L < 1.4) continue;
    const steps = Math.max(2, Math.ceil(L / (n > 70 ? 7 : 2.8)));
    for (let m = 1; m < steps; m++) {
      const t = m / steps,
        p = point(h, t),
        [tx, ty] = tangent(h, p);
      const cut = hit(ring, i, p, -ty, tx);
      if (!cut) continue;
      const { q, j, d, cosine } = cut,
        u = ring[j].a;
      let A =
        span(areas, i, j) +
        ((p[0] - a[0]) * b[1] - (p[1] - a[1]) * b[0] + u[0] * q[1] - u[1] * q[0] + q[0] * p[1] - q[1] * p[0]) / 2;
      const end = trim(ring[j], u, q);
      A += extraArea(trim(h, p, b)) - extraArea(h) + extraArea(end);
      if (S.squareFronts) {
        cut.bends = turns(ring, cut, net);
        if (cut.bends.length) A -= areaOf([p, ...cut.bends, q]);
      }
      if (ring.holes?.length) {
        const delta = assignHoles(ring, cut);
        if (delta === null) continue;
        A += delta;
      }
      const B = area - A;
      if (Math.min(A, B) < S.minArea) continue;
      const z = length(end),
        consumed = h.bezier ? length(trim(h, a, p)) : L * t;
      const F = span(front, i, j) - (access(net, h) ? consumed : 0) + (access(net, ring[j]) ? z : 0),
        G = front[n] - F;
      if (Math.min(F, G) < (S.minFront ?? 5)) continue;
      const P = span(lengths, i, j) - consumed + z + d,
        Q = lengths[n] - P + 2 * d;
      // A short fence, a whole number of plots on either side, and enough
      // street for each. Penalise long thin fragments at either end.
      const f = A / area,
        units = Math.max(1, Math.min(N - 1, Math.round(f * N)));
      if (h.edge.cuts?.some(v => dist(v, p) < 0.65) || ring[j].edge.cuts?.some(v => dist(v, q) < 0.65)) continue;
      let cost =
        d / scale +
        1.6 * Math.abs(f - 0.5) +
        0.85 * Math.abs(f * N - units) +
        0.9 * cosine +
        0.65 * (Math.max(0, P / Math.sqrt(A) - 4.5) + Math.max(0, Q / Math.sqrt(B) - 4.5)) +
        0.4 * (Math.max(0, units - F / (scale * 0.58)) + Math.max(0, N - units - G / (scale * 0.58)));
      if (cost >= score) continue;
      const D = S.plotD[0] + 0.12,
        W = S.sizes.at(-1);
      if (A < 1.6 * goal && !hasDepth(ring, i, j, p, q, net, D, W)) cost += 4;
      if (B < 1.6 * goal && !hasDepth(ring, j, i, q, p, net, D, W)) cost += 4;
      if (cost < score) {
        cut.cost = cost;
        options.push(cut);
        options.sort((a, b) => a.cost - b.cost);
        if (options.length > tries) options.pop();
        if (options.length === tries) score = options.at(-1).cost;
      }
    }
  }
  return options;
}

// Sweep a rectangle along the frontage. Over its depth every boundary
// segment rules out an interval of x. Test the spaces between intervals.
function plot(ring, a, b, sizes, minD, maxD) {
  const L = dist(a, b),
    c = (b[0] - a[0]) / L,
    s = (b[1] - a[1]) / L;
  const local = ([x, y]) => [(x - a[0]) * c + (y - a[1]) * s, (y - a[1]) * c - (x - a[0]) * s];
  const loops = [ring, ...(ring.holes || [])].map(r =>
    r.map(h => ({ a: local(h.a), b: local(h.b), arc: h.arc && local(h.arc), bezier: h.bezier?.map(local) })),
  );
  const spans = loops.flat().flatMap(monotone);
  const low = sizes.at(-1);
  function space(v, D, at) {
    const bans = [];
    for (const h of spans) {
      let A = h.a,
        B = h.b;
      if (A[1] > B[1]) [A, B] = [B, A];
      if (B[1] <= v + 1e-8 || A[1] >= v + D - 1e-8) continue;
      const x = A[1] < v ? xAt(h, v) : A[0];
      const y = B[1] > v + D ? xAt(h, v + D) : B[0];
      bans.push([Math.min(x, y), Math.max(x, y)]);
    }
    bans.sort((a, b) => a[0] - b[0]);
    let u = -Infinity,
      best;
    for (const [x, y] of bans) {
      if (u !== -Infinity && x - u >= low && (!best || x - u > best.w) && contains(loops, [(x + u) / 2, v + D / 2])) {
        if (!at || (u <= at.x + 1e-8 && x >= at.x + at.w - 1e-8)) best = { x: u, w: x - u };
      }
      u = Math.max(u, y);
    }
    return best;
  }
  for (const v of [0, 0.5, 1, 2, 3.5, 5, 7, 10]) {
    const gap = space(v, minD);
    if (!gap) continue;
    const W = sizes.find(w => w <= gap.w),
      u = gap.x + (gap.w - W) / 2;
    let D = minD;
    while (D < maxD && space(v, D + 1, { x: u, w: W })) D++;
    return { x: a[0] + u * c - v * s, y: a[1] + u * s + v * c, a: atan2(s, c), W, D };
  }
}

function sound(ring) {
  return ring.every(({ a, b }, i) => {
    const [x, y] = tangent(ring[(i + ring.length - 1) % ring.length], a),
      [s, t] = tangent(ring[i], a);
    return length(ring[i]) >= 0.5 && (x * t < y * s || x * s + y * t >= -0.8660254);
  });
}
function develop(ring, g, H, net, S, shop, at) {
  const shape = poly(ring),
    area = netArea(ring);
  if (ring.holes?.some(r => !sound(r) || new Set(poly(r)).size !== r.length)) return;
  if (!sound(ring) || area < S.minArea || new Set(shape).size !== shape.length) return;
  if (!H.industrial && area > S.width() * S.depth[1] * 3.2) return;
  // A gate must fit along one vehicle street, never across separate
  // frontages or along steps. Adjacent chords of a bend count together.
  const eligible = new Set();
  if (H.industrial)
    for (let i = 0; i < ring.length; i++) {
      const id = ring[i].edge.street;
      if (!(id >= 0) || net.edges[id].cls === 'path') continue;
      let run = 0;
      for (let k = 0; k < ring.length && run < S.minFront; k++) {
        const h = ring[(i + k) % ring.length];
        if (!access(net, h) || h.edge.street !== id) break;
        run += length(h);
      }
      if (run >= S.minFront) eligible.add(ring[i]);
    }
  const sides = ring
    .filter(h => (H.industrial ? eligible.has(h) : access(net, h)))
    .sort((a, b) => length(b) - length(a));
  if (sides.reduce((s, h) => s + length(h), 0) < 4) return;
  for (const h of sides) {
    const { a, b } = h,
      i = h.edge.street,
      m = point(h, 0.5);
    const store =
      !H.industrial && S.name !== 'rowhouses' && ['main', 'road'].includes(net.edges[i]?.cls) && dist(m, g.anchor) < 84;
    for (const kit of store ? [shop, S] : [S]) {
      if (area < kit.minArea || length(h) < 1) continue;
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      if (
        !ring.some(e => e.arc || e.bezier) &&
        !shape.some(p => (p[1] - a[1]) * dx - (p[0] - a[0]) * dy >= length(h) * (kit.plotD[0] - 0.26))
      )
        continue;
      const rect = plot(ring, a, b, kit.sizes, ...kit.plotD);
      if (!rect) continue;
      const { x, y, W, a: angle } = rect,
        cs = cos(angle),
        sn = sin(angle);
      const offset = H.industrial ? rect.D / 2 : 10;
      const X = x + (cs * W) / 2 - sn * offset,
        Y = y + (sn * W) / 2 + cs * offset;
      if (hypot(...g.broad.grad(X, Y, 12)) > H.steep) continue;
      return {
        ...rect,
        front: [a, b],
        kit: kit.name,
        edge: i,
        seed: at(...m, 9),
        brook: g.brookDist.at(X, Y),
        units: kit.name === 'rowhouses' ? Math.max(2, Math.round(W / 6.2)) : 0,
      };
    }
  }
}

// Each cut is inserted into the reverse side as well. Face rings in the
// published map are signed references into one edge table (one-based).
function publish(parts, net) {
  const index = new Map(),
    vertices = [],
    edges = [],
    faces = [],
    lots = [];
  function v(p) {
    if (!index.has(p)) {
      index.set(p, vertices.length);
      vertices.push([p[0], p[1]]);
    }
    return index.get(p);
  }
  const byPair = new Map();
  function trace(ring, id) {
    const refs = [];
    for (const h of ring) {
      // Chord distance increases monotonically along a minor arc. Compare
      // like distances here or the next lot's cut can leak past this end.
      const { a, b, edge } = h,
        L = dist(a, b),
        points = [a];
      if (edge.bezier && edge.cuts?.size) {
        const s = parameter(edge, a),
          t = parameter(edge, b);
        const at = p => (parameter(edge, p) - s) / (t - s);
        for (const p of edge.cuts) if (p !== a && p !== b && at(p) > 0 && at(p) < 1) points.push(p);
        points.sort((p, q) => at(p) - at(q));
      } else {
        for (const p of edge.cuts || []) if (p !== a && p !== b && dist(a, p) < L && dist(b, p) < L) points.push(p);
        if (points.length > 1) points.sort((p, q) => dist(a, p) - dist(a, q));
      }
      points.push(b);
      for (let i = 1; i < points.length; i++) {
        const x = v(points[i - 1]),
          y = v(points[i]),
          pair = Math.min(x, y) * 1e6 + Math.max(x, y);
        // A bowed pair can share both endpoints. Match by the survey
        // edge as well, without rounding the child control coordinates.
        const k = edge.bezier ? pair + 'B' + edge.bezier : edge.arc ? pair + '@' + edge.arc : pair;
        if (!byPair.has(k)) {
          edges.push({
            a: x,
            b: y,
            left: id,
            right: null,
            street: edge.isolated ? undefined : edge.street,
            arc: edge.arc?.slice(),
            bezier: edge.bezier && trim(edge, points[i - 1], points[i]).bezier.map(p => p.slice()),
          });
          byPair.set(k, edges.length);
          refs.push(edges.length);
        } else {
          const j = byPair.get(k),
            e = edges[j - 1];
          if (e.a !== y || e.b !== x || e.right !== null) throw Error('Duplicate edge');
          e.right = id;
          refs.push(-j);
        }
      }
    }
    return refs;
  }
  for (const { kind, ring, holes = [], lot } of parts) {
    const rings = [ring, ...holes].map(r => trace(r, faces.length));
    const path = r => r.map(j => vertices[edges[Math.abs(j) - 1][j > 0 ? 'a' : 'b']]);
    const area = rings.reduce((s, r) => s + ringArea(r.map(j => span({ vertices, edges }, j))), 0);
    const face = { kind, rings, area };
    if (lot) {
      const p = path(rings[0]);
      const key = r =>
        r
          .map(h => [...h.a, ...(h.arc || []), ...(h.bezier?.flat() || [])].map(x => x.toFixed(6)).join(','))
          .sort()
          .join('/');
      const id = [key(ring), ...holes.map(key).sort()].join('|');
      face.id = id;
      lots.push({ ...lot, id, face: faces.length, poly: p, holes: rings.slice(1).map(path), area });
    }
    faces.push(face);
  }
  for (const l of lots) {
    const frontage = [],
      neighbours = new Set();
    for (const ref of faces[l.face].rings.flat()) {
      const e = edges[Math.abs(ref) - 1],
        k = ref > 0 ? e.right : e.left;
      if (faces[k]?.id) neighbours.add(faces[k].id);
      if (
        faces[k]?.kind === 'street' &&
        e.street != null &&
        (e.street < 0 || (!net.edges[e.street].bridge && net.edges[e.street].cls !== 'steps'))
      )
        frontage.push({
          ref,
          street: e.street,
          access: e.street < 0 || net.edges[e.street].cls === 'path' ? 'foot' : 'street',
        });
    }
    l.frontage = frontage;
    l.neighbours = [...neighbours];
    l.corner = frontage.some(({ ref: i, street: a }) =>
      frontage.some(({ ref: j, street: b }) => {
        if (a === b) return false;
        const A = edges[Math.abs(i) - 1],
          B = edges[Math.abs(j) - 1];
        const u = vertices[A.a],
          v = vertices[A.b],
          x = vertices[B.a],
          y = vertices[B.b];
        return Math.abs((u[0] - v[0]) * (x[0] - y[0]) + (u[1] - v[1]) * (x[1] - y[1])) < 0.82 * dist(u, v) * dist(x, y);
      }),
    );
  }
  return { lots, map: { vertices, edges, faces } };
}

export function divide(g, H, net, c, places, school, S, shop, at, R) {
  const blocks = survey(g, H, net, c, places, school);
  const parts = [],
    goal = H.industrial ? H.industrialArea : S.width() * S.depth[1] * (S.name === 'house' ? (H.loose ? 1 : 0.93) : 1);
  S = { ...S, squareFronts: H.squareFronts };
  const log = [],
    stats = { cut: 0, reused: 0 };
  const rollback = n => {
    while (log.length > n) log.pop().cuts.pop();
  };
  function leaf(ring) {
    const lot = develop(ring, g, H, net, S, shop, at);
    return { pieces: [{ kind: lot ? 'lot' : 'open', ring, holes: ring.holes, lot }], tree: null };
  }
  function replay(ring, tree) {
    if (!tree) return leaf(ring);
    const children = split(ring, tree, log);
    return { tree, pieces: children.flatMap((r, k) => replay(r, tree.children[k]).pieces) };
  }
  function cut(ring) {
    const area = netArea(ring);
    let best,
      count = 0,
      waste = Infinity;
    if (!H.wholeBlock && area > goal * 1.48) {
      for (const trial of candidate(ring, area, goal, net, S)) {
        const start = log.length;
        const children = split(ring, trial, log).map(cut);
        const pieces = children.flatMap(q => q.pieces);
        const n = pieces.filter(q => q.lot).length;
        const lost = pieces.reduce((s, q) => s + (q.lot ? 0 : netArea(q.ring)), 0);
        const tree = { ...trial, children: children.map(q => q.tree) };
        if (!lost) return { pieces, tree };
        if (n > count || (n === count && lost < waste)) {
          best = tree;
          count = n;
          waste = lost;
        }
        rollback(start);
      }
    }
    if (count > 1) return replay(ring, best);
    const single = leaf(ring);
    if (!single.pieces[0].lot && count) return replay(ring, best);
    return single;
  }
  // Cache cut decisions only. Rebind them to this plan's boundary and
  // street references. The caller owns the cache for one immutable terrain.
  const cache = c.cache,
    next = new Map();
  const config = cache && JSON.stringify([{ ...H, area: undefined }, c.dense, S.name]);
  if (cache && (cache.g !== g || cache.config !== config)) {
    cache.g = g;
    cache.config = config;
    cache.trees = new Map();
  }
  for (const block of blocks) {
    if (block.kind === 'land') {
      const ring = block.ring;
      ring.holes = block.holes;
      const key =
        cache &&
        JSON.stringify(
          [ring, ...block.holes].map(r =>
            r.map(h => [h.a, h.arc, h.bezier, h.other, net.edges[h.edge.street]?.cls, h.edge.isolated]),
          ),
        );
      const cached = cache?.trees.has(key);
      const choice = cached ? replay(ring, cache.trees.get(key)) : cut(ring);
      stats[cached ? 'reused' : 'cut']++;
      if (cache) next.set(key, choice.tree);
      parts.push(...choice.pieces);
    } else {
      const keep =
        block.kind === 'school' &&
        !block.holes.length &&
        block.ring.some(h => access(net, h)) &&
        block.area > 1000 &&
        sound(block.ring);
      parts.push({ ...block, kind: block.kind === 'school' && !keep ? 'open' : block.kind, lot: keep ? school : null });
    }
  }
  if (cache) cache.trees = next;
  // Collect only vertices from the chosen subdivision.
  for (const { ring } of parts) for (const h of ring) h.edge.cuts = null;
  for (const { ring } of parts)
    for (const { a, b, edge } of ring) {
      if (!edge.cuts) edge.cuts = new Set();
      if (a !== edge.a && a !== edge.b) edge.cuts.add(a);
      if (b !== edge.a && b !== edge.b) edge.cuts.add(b);
    }
  const result = publish(parts, net);
  for (const l of result.lots) {
    const heights = r => r.map(([x, y]) => g.h.at(x, y));
    l.heights = heights(l.poly);
    l.holeHeights = l.holes.map(heights);
  }
  if (R) paint(result.map, R);
  return { ...result, stats };
}

// Compatibility output for the existing use and terrain tools. No ownership
// decisions read this image. Horizontal scan lines include holes by parity.
function paint({ edges, vertices, faces }, R) {
  R.a.fill(5);
  const codes = { lot: 2, school: 2, street: 1, green: 3, square: 4, open: 0 };
  for (const f of faces) {
    const rows = new Map();
    for (const ring of f.rings)
      for (const ref of ring)
        for (const h of monotone(span({ edges, vertices }, ref))) {
          let { a, b } = h;
          if (a[1] > b[1]) [a, b] = [b, a];
          for (let y = Math.max(0, Math.ceil(a[1])); y < b[1] && y < R.ny; y++) {
            if (!rows.has(y)) rows.set(y, []);
            rows.get(y).push(xAt(h, y));
          }
        }
    for (const [y, list] of rows) {
      list.sort((a, b) => a - b);
      for (let i = 1; i < list.length; i += 2)
        R.a.fill(
          codes[f.kind],
          y * R.nx + Math.max(0, Math.ceil(list[i - 1])),
          y * R.nx + Math.min(R.nx, Math.ceil(list[i])),
        );
    }
  }
}
