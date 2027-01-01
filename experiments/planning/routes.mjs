// Plan the public street before the survey divides private ground.
import { cross, dist, inPoly, lengthOf, nearest, resample, simplify } from './geo.mjs';
import { splineRing, portion } from './cubic.mjs';
import { length, point } from './arcs.mjs';
import { detours } from './detour.mjs';
import { deck } from './profiles.mjs';
import { hypot } from '../prototype/core/sums.mjs';

// Adaptive chords for clients that consume points. The whole control hull
// must be within 3 cm of the chord, including on an S-shaped span.
export function sample(spans) {
  const out = [spans[0].a];
  function visit(h) {
    if (h.bezier && h.bezier.some(p => nearest([h.a, h.b], ...p).d > 0.03)) {
      const m = point(h, 0.5);
      visit(portion(h, h.a, m, 0, 0.5));
      visit(portion(h, m, h.b, 0.5, 1));
    } else out.push(h.b);
  }
  spans.forEach(visit);
  return out;
}

export function centreline(e) {
  const pts = simplify(e.pts, 0.24);
  if (pts.length < 2 || (!dist(pts[0], pts.at(-1)) && pts.length === 2)) return;
  const tangents = pts.map((p, i) => {
    const a = pts[i - 1] || p,
      b = pts[i + 1] || p;
    const d = dist(a, b) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  });
  const handle = (p, i, s) => [p[0] + s * tangents[i][0], p[1] + s * tangents[i][1]];
  e.spans = pts.slice(1).map((b, i) => {
    const a = pts[i],
      s = dist(a, b) / 3;
    if (pts.length === 2) return { a, b };
    return { a, b, bezier: [handle(a, i, s), handle(b, i + 1, -s)] };
  });
  e.pts = sample(e.spans);
  e.len = e.spans.reduce((s, h) => s + length(h), 0);
}

export function clearance(reserves) {
  const tests = reserves.map(({ center, radius, polygon, spline }) => {
    if (center) return p => dist(p, center) - radius;
    const loop = spline ? sample(splineRing(spline)) : [...polygon, polygon[0]];
    return p => (inPoly(loop, ...p) ? 0 : nearest(loop, ...p).d - 0.03);
  });
  return p => tests.reduce((d, test) => Math.min(d, test(p)), Infinity);
}
const drive = e => !['path', 'steps'].includes(e.cls);
function segments(pts, allow) {
  const runs = [];
  let part = [];
  for (const p of pts) {
    if (allow(p)) part.push(p);
    else {
      if (part.length > 1) runs.push(part);
      part = [];
    }
  }
  if (part.length > 1) runs.push(part);
  return runs;
}
export function footways(paths, g, H) {
  const space = clearance(H.reserves);
  return paths
    .flatMap(path => segments(resample(path, 1), p => space(p) > 1.6 && nearest(g.brook, ...p).d > H.gully + 1.6))
    .filter(p => lengthOf(p) > 8);
}

// What the approaches would have to cut or fill. A short crossing at the foot
// of a steep bank can cost far more in earth than a longer, higher one.
function approachCost(edges, nodes, id, z, g, H) {
  const links = new Map(),
    far = new Map([[id, 0]]),
    queue = [id];
  for (const e of edges)
    if (drive(e))
      for (const [k, flip] of [
        [e.a, false],
        [e.b, true],
      ]) {
        if (!links.has(k)) links.set(k, []);
        links.get(k).push([e, flip]);
      }
  let cost = 0;
  const seen = new Set();
  while (queue.length) {
    const k = queue.shift(),
      d0 = far.get(k);
    for (const [e, flip] of links.get(k) || []) {
      if (seen.has(e)) continue;
      seen.add(e);
      const p = resample(e.pts, 4);
      if (flip) p.reverse();
      for (let i = 1; i < p.length; i++) {
        const d = d0 + (i * e.len) / (p.length - 1);
        if (d > 60) break;
        cost += Math.max(0, Math.abs(g.h.at(...p[i]) - z) - H.approachGrade * d) ** 2;
      }
      const end = flip ? e.a : e.b;
      if (d0 + e.len < 60 && !(far.get(end) <= d0 + e.len)) {
        far.set(end, d0 + e.len);
        queue.push(end);
      }
    }
  }
  return cost;
}

export function route(net, g, H) {
  const space = clearance(H.reserves),
    nodes = net.nodes,
    stubs = [],
    edges = [],
    conflicts = [];
  const bank = p => nearest(g.brook, ...p);
  detours(net, g, H, space);
  const banks = [0, 0],
    inside = p => inPoly(H.area, ...p);
  // Estimate usable hectares per bank at 10 m spacing.
  for (let x = 5; x < g.W; x += 10)
    for (let y = 5; y < g.D; y += 10) {
      const p = [x, y];
      if (!inside(p) || space(p) <= 0 || hypot(...g.broad.grad(x, y, 12)) > H.steep) continue;
      const n = bank(p);
      if (n.d > H.gully) banks[+(n.side > 0)]++;
    }
  for (const e of net.edges) {
    const margin = Math.max(e.row / 2, e.cul ? 10 : 0) + 1.5;
    const allow = p => space(p) > margin && bank(p).d > H.gully + margin;
    if (e.cls === 'road') {
      // The inherited valley road is infrastructure already on the map.
      if (resample(e.pts, 1).some(p => space(p) <= e.row / 2 + 0.6)) conflicts.push({ kind: 'existing road', road: e });
      edges.push(e);
      continue;
    }
    const pts = resample(e.pts, 1);
    for (const run of segments(pts, allow)) {
      const start = run[0] === pts[0],
        end = run.at(-1) === pts.at(-1);
      if ((!start && !end) || ((!start || !end) && lengthOf(run) < 5)) continue;
      const part = { ...e, pts: start && end ? e.pts : run, detour: e.detour && start && end };
      for (const [k, cut, p] of [
        ['a', !start, run[0]],
        ['b', !end, run.at(-1)],
      ])
        if (cut) {
          part[k] = nodes.push(p) - 1;
          const n = bank(p);
          if (drive(e) && inside(p) && n.d < H.gully + margin + 2) stubs.push({ id: part[k], p, n, e: part });
        }
      part.len = lengthOf(part.pts);
      if (H.streetSplines) {
        const smooth = { ...part };
        centreline(smooth);
        if (resample(smooth.pts, 1).every(allow)) Object.assign(part, smooth);
      }
      edges.push(part);
    }
  }
  const parent = nodes.map((_, i) => i),
    root = i => (i === parent[i] ? i : (parent[i] = root(parent[i])));
  for (const e of edges) if (drive(e)) parent[root(e.a)] = root(e.b);
  const sizes = new Map();
  for (const e of edges) if (drive(e)) sizes.set(root(e.a), (sizes.get(root(e.a)) || 0) + e.len);
  const road = edges.find(e => e.cls === 'road');
  const anchor = root(road.a);
  const needed = Math.min(...banks) > 0 && Math.min(...banks) >= H.bridgeMinHa * 100;
  const candidates = [];
  // Trees can end short of the water on both sides. Also try existing
  // junctions so a crossing does not require two previously cut roads.
  const ends = new Map(stubs.map(s => [s.id, s]));
  if (needed)
    for (const e of edges)
      if (drive(e) && e.cls !== 'road')
        for (const id of [e.a, e.b]) {
          if (ends.has(id)) continue;
          const p = nodes[id],
            n = bank(p);
          if (n.d < H.gully + 42 && n.d > H.gully + e.row / 2 && inside(p)) ends.set(id, { id, p, n, e });
        }
  if (needed)
    for (const a of ends.values())
      for (const b of ends.values()) {
        if (a.n.side !== 1 || b.n.side !== -1) continue;
        if (root(a.id) !== anchor && root(b.id) !== anchor) continue;
        const pts = [a.p, b.p],
          L = dist(...pts);
        if (L > 2 * H.gully + 72) continue;
        const section = a.e.row <= b.e.row ? a.e : b.e;
        const path = resample(pts, 1);
        if (path.some(p => !inside(p) || space(p) < section.row / 2 + 1.5)) continue;
        if (path.slice(1).filter((p, i) => bank(path[i]).side !== bank(p).side).length !== 1) continue;
        if (
          edges.some(e =>
            e.pts.some((p, i) => {
              if (!i) return false;
              const hit = cross(...pts, e.pts[i - 1], p);
              return hit && hit[0] > 1e-6 && hit[0] < 1 - 1e-6;
            }),
          )
        )
          continue;
        const profile = deck(g, pts, section.row, H);
        const cost =
          L +
          profile.grade * 220 +
          profile.lift.reduce((s, x) => s + Math.abs(x) * 6, 0) +
          Math.abs((a.p[1] + b.p[1]) / 2 - g.D / 2) * 0.13;
        const reach = (sizes.get(root(a.id)) || 0) + (root(a.id) === root(b.id) ? 0 : sizes.get(root(b.id)) || 0);
        const works = H.earthworks
          ? approachCost(edges, nodes, a.id, profile.z0, g, H) + approachCost(edges, nodes, b.id, profile.z1, g, H)
          : 0;
        candidates.push({
          a,
          b,
          section,
          L,
          profile,
          cost: cost - Math.min(150, reach * 0.04) + works - (H.earthworks ? reach * 0.4 : 0),
          pts,
        });
      }
  const best = candidates.sort((a, b) => a.cost - b.cost)[0];
  if (best) {
    const { a, b, section, L, profile, pts } = best;
    edges.push({
      ...section,
      a: a.id,
      b: b.id,
      pts,
      spans: [{ a: a.p, b: b.p }],
      len: L,
      tag: 'bridge',
      cul: false,
      bridge: profile,
    });
  } else if (needed) conflicts.push({ kind: 'no clear bridge site' });
  // Cutting a route may maroon an entire branch. Only give frontage to
  // streets that still lead back to the valley road after the bridge.
  for (const e of edges) parent[root(e.a)] = root(e.b);
  net.edges = edges.filter(e => root(e.a) === root(road.a));
  for (const c of conflicts)
    if (c.road) {
      c.edge = net.edges.indexOf(c.road);
      delete c.road;
    }
  net.degree = new Map();
  for (const e of net.edges) for (const id of [e.a, e.b]) net.degree.set(id, (net.degree.get(id) || 0) + 1);
  net.routing = {
    bankHa: banks.map(n => n / 100),
    needed,
    candidates: candidates.length,
    conflicts,
    disconnected: edges.length - net.edges.length,
  };
}
