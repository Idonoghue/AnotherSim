import { dist, nearest, lerp, clamp } from './geo.mjs';

// The site has no water-level model. Use the surveyed bed at the crossing
// plus a trial flow depth. The deck is a separate surface above the ground.
export function deck(g, [a, b], width, H) {
  const L = dist(a, b),
    ux = (b[0] - a[0]) / L,
    uy = (b[1] - a[1]) / L;
  const start = g.h.at(...a),
    end = g.h.at(...b);
  const slope = clamp((end - start) / L, -H.deckGrade, H.deckGrade);
  const datum = (start + end - L * slope) / 2,
    depth = 0.65;
  let rise = 0,
    water = -Infinity,
    clearance = Infinity;
  const stream = [];
  const n = Math.ceil(L);
  for (let i = 0; i <= n; i++) {
    const s = (L * i) / n;
    for (const off of [-width / 2, 0, width / 2]) {
      const p = [a[0] + ux * s - uy * off, a[1] + uy * s + ux * off],
        z = g.h.at(...p);
      const wet = nearest(g.brook, ...p).d <= 2.5;
      if (wet) {
        water = Math.max(water, z + 0.45);
        stream.push(s);
      }
      rise = Math.max(rise, z + 0.12 - datum - slope * s);
    }
  }
  for (const s of stream) rise = Math.max(rise, water + H.bridgeClearance + depth - datum - slope * s);
  const z0 = datum + rise,
    z1 = z0 + L * slope;
  for (const s of stream) clearance = Math.min(clearance, z0 + s * slope - depth - water);
  return { span: L, width, grade: Math.abs(slope), z0, z1, depth, water, clearance, lift: [z0 - start, z1 - end] };
}

// Propagate the approach limits through junctions. Each station is shared
// by every street incident at that node. Work outward from the fixed deck.
export function approaches(E, nodes, limit) {
  const bridge = E.find(q => q.e.bridge);
  if (!bridge) return [];
  const { z0, z1 } = bridge.e.bridge;
  const graph = nodes.map(() => []),
    profiles = [];
  for (const q of E) {
    if (q.e.bridge || ['steps', 'path'].includes(q.e.cls)) continue;
    q.ids = q.p.map((_, i) => (i === 0 ? q.e.a : i === q.p.length - 1 ? q.e.b : graph.push([]) - 1));
    for (let i = 1; i < q.ids.length; i++) {
      const a = q.ids[i - 1],
        b = q.ids[i],
        d = dist(q.p[i - 1], q.p[i]);
      graph[a].push([b, d]);
      graph[b].push([a, d]);
    }
  }
  const z = Array(graph.length),
    d = Array(graph.length).fill(Infinity),
    queue = [];
  const source = (id, value) => {
    z[id] = value;
    d[id] = 0;
    queue.push(id);
  };
  source(bridge.e.a, z0);
  source(bridge.e.b, z1);
  while (queue.length) {
    queue.sort((a, b) => d[b] - d[a]);
    const i = queue.pop();
    for (const [j, l] of graph[i])
      if (d[i] + l < d[j]) {
        d[j] = d[i] + l;
        queue.push(j);
      }
  }
  const desired = [];
  for (const q of E)
    if (q.ids)
      q.ids.forEach((id, i) => {
        desired[id] = q.z[i];
      });
  // Bound every station by both abutments, including short alternate
  // routes between them. The lower envelope can also carry fill uphill.
  const lo = graph.map(() => -Infinity),
    hi = graph.map(() => Infinity);
  function constrain(k, h) {
    const stack = [[k, h, h]];
    while (stack.length) {
      const [id, a, b] = stack.pop();
      if (a <= lo[id] && b >= hi[id]) continue;
      lo[id] = Math.max(a, lo[id]);
      hi[id] = Math.min(b, hi[id]);
      for (const [j, l] of graph[id]) if (d[j] < 55) stack.push([j, a - limit * l, b + limit * l]);
    }
  }
  constrain(bridge.e.a, z0);
  constrain(bridge.e.b, z1);
  for (const i of graph.keys()) if (d[i] === 0 && hi[i] < lo[i] - 1e-6) throw Error('Incompatible bridge approaches');
  const order = [...graph.keys()].filter(i => d[i] > 0 && d[i] < 55).sort((a, b) => d[a] - d[b]);
  for (const id of order) {
    z[id] = clamp(desired[id], lo[id], hi[id]);
    constrain(id, z[id]);
  }
  for (const q of E) {
    if (q === bridge) {
      q.z = q.p.map((_, i) => lerp(z0, z1, i / (q.p.length - 1)));
    } else if (q.ids?.some(id => d[id] < 55)) {
      q.z = q.ids.map((id, i) => z[id] ?? q.z[i]);
      profiles.push({ edge: E.indexOf(q), stations: q.p.map((p, i) => [...p, q.z[i], d[q.ids[i]]]) });
    }
  }
  return profiles;
}
