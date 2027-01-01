// Finished street levels. Stations every 4 m along the network share heights at
// junctions. No link is steeper than its limit, and the inherited road and the
// bridge deck stay put.
import { dist, resample, clamp } from './geo.mjs';

export const drive = e => !['path', 'steps'].includes(e.cls);
const TABLE = 0.05; // gradient across a junction
const REACH = 55; // bridge approaches, metres of street

export class Heap {
  constructor() {
    this.k = [];
    this.v = [];
  }
  get size() {
    return this.k.length;
  }
  push(key, val) {
    const { k, v } = this;
    let i = k.length;
    while (i) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p];
      v[i] = v[p];
      i = p;
    }
    k[i] = key;
    v[i] = val;
  }
  pop() {
    const { k, v } = this,
      out = [k[0], v[0]],
      key = k.pop(),
      val = v.pop(),
      n = k.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= key) break;
        k[i] = k[c];
        v[i] = v[c];
        i = c;
      }
      k[i] = key;
      v[i] = val;
    }
    return out;
  }
}

export function stations(net, g) {
  const nodes = net.nodes,
    ground = nodes.map(p => g.h.at(...p)),
    links = nodes.map(() => []),
    pins = new Map(),
    road = new Set();
  // A side street stays level with the main one until it is clear of it.
  const table = (id, e) =>
    Math.max(
      0,
      ...net.edges
        .filter(f => f !== e && drive(f) && !f.bridge && (f.a === id || f.b === id))
        .map(f => f.w / 2 + f.walk + 1),
    );
  const E = net.edges.map((e, edge) => {
    const p = resample(e.pts, 4),
      q = { e, edge, p, n: p.map(v => g.h.at(...v)) };
    q.z = q.n.slice();
    if (!drive(e)) return q;
    if (e.bridge) {
      pins.set(e.a, e.bridge.z0);
      pins.set(e.b, e.bridge.z1);
      return q;
    }
    q.ids = p.map((_, i) => (i === 0 ? e.a : i === p.length - 1 ? e.b : ground.push(q.n[i]) - 1));
    for (let i = links.length; i < ground.length; i++) links.push([]);
    const step = e.len / (p.length - 1),
      A = table(e.a, e),
      B = table(e.b, e);
    for (let i = 1; i < p.length; i++) {
      const a = q.ids[i - 1],
        b = q.ids[i],
        l = dist(p[i - 1], p[i]);
      if (a === b) continue;
      const flat = e.cls !== 'road' && ((i - 0.5) * step < A || (p.length - i - 0.5) * step < B);
      links[a].push([b, l, edge, flat]);
      links[b].push([a, l, edge, flat]);
    }
    if (e.cls === 'road') q.ids.forEach(i => road.add(i));
    return q;
  });
  const near = Array(ground.length).fill(Infinity),
    heap = new Heap();
  for (const i of pins.keys()) {
    near[i] = 0;
    heap.push(0, i);
  }
  while (heap.size) {
    const [d, i] = heap.pop();
    if (d > near[i]) continue;
    for (const [j, l] of links[i])
      if (d + l < near[j]) {
        near[j] = d + l;
        heap.push(d + l, j);
      }
  }
  const deck = new Set(pins.keys());
  // Beyond the approaches the old road keeps its own level.
  for (const i of road) if (near[i] >= REACH) pins.set(i, ground[i]);
  return { E, ground, links, pins, near, deck, road };
}

// Smallest value reachable from any station when each link may climb by w.
function envelope(start, links, w, sign = 1) {
  const v = start.map(x => x * sign),
    heap = new Heap();
  v.forEach((x, i) => {
    if (x < Infinity) heap.push(x, i);
  });
  while (heap.size) {
    const [d, i] = heap.pop();
    if (d > v[i]) continue;
    for (const link of links[i]) {
      const j = link[0],
        c = d + w(i, link);
      if (c < v[j] - 1e-9) {
        v[j] = c;
        heap.push(c, j);
      }
    }
  }
  return v.map(x => x * sign);
}

// `limit` and `follow` are per street. The midpoint of the upper and lower
// envelopes is as close to the wanted line as any line within the limits.
export function solve(S, { limit, follow, approach = 0.08 }) {
  const { E, ground, links, pins, near } = S,
    z = ground.slice(),
    hug = new Float64Array(z.length),
    n = new Float64Array(z.length);
  for (const q of E)
    if (q.ids)
      for (const i of q.ids) {
        hug[i] += follow[q.edge];
        n[i]++;
      }
  for (const [i, h] of pins) z[i] = h;
  for (let k = 0; k < 160; k++)
    for (let i = 0; i < z.length; i++) {
      if (pins.has(i) || !links[i].length) continue;
      let s = 0,
        t = 0;
      for (const [j, l] of links[i]) {
        s += z[j] / l;
        t += 1 / l;
      }
      const a = hug[i] / n[i];
      z[i] = a * ground[i] + ((1 - a) * s) / t;
    }
  const ease = E.map(() => 1),
    w = (i, [j, l, e, flat]) =>
      ease[e] * l * (flat ? TABLE : Math.min(near[i], near[j]) < REACH ? Math.min(approach, limit[e]) : limit[e]);
  const fixed = s =>
    envelope(
      z.map((_, i) => (pins.has(i) ? pins.get(i) : s * Infinity)),
      links,
      w,
      s,
    );
  // A deck and a road can stand too far apart for the slope wanted between them.
  // Neither can move, so the street between them is steeper, and says so.
  let hi = fixed(1),
    lo = fixed(-1);
  for (let k = 0; k < 24; k++) {
    const late = E.filter(q => q.ids?.some(i => lo[i] > hi[i] + 1e-6)).map(q => q.edge);
    if (!late.length) break;
    for (const e of late) ease[e] *= 1.1;
    hi = fixed(1);
    lo = fixed(-1);
  }
  const top = envelope(z, links, w),
    low = envelope(z, links, w, -1),
    out = z.map((_, i) => {
      if (!links[i].length && !pins.has(i)) return ground[i];
      return lo[i] > hi[i] ? (lo[i] + hi[i]) / 2 : clamp((top[i] + low[i]) / 2, lo[i], hi[i]);
    });
  const profiles = [];
  for (const q of E)
    if (q.ids) {
      q.z = q.ids.map(i => out[i]);
      if (q.ids.some(i => near[i] < REACH))
        profiles.push({ edge: q.edge, stations: q.p.map((p, i) => [...p, q.z[i], near[q.ids[i]]]) });
    } else if (q.e.bridge)
      q.z = q.p.map((_, i) => q.e.bridge.z0 + ((q.e.bridge.z1 - q.e.bridge.z0) * i) / (q.p.length - 1));
  return { z: out, profiles };
}
