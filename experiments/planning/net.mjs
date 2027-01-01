// Street networks: lines that follow a direction field, and the clean-up that turns loose lines into junctions and
// streets.
import { dist, lengthOf, resample, nearest, cross, clamp } from './geo.mjs';
import { cos, hypot, sin } from '../prototype/core/sums.mjs';

class Near {
  constructor(c) {
    this.c = c;
    this.m = new Map();
  }
  key(x, y) {
    return Math.floor(x / this.c) * 4096 + Math.floor(y / this.c);
  }
  add(p, id) {
    const k = this.key(p[0], p[1]);
    let b = this.m.get(k);
    if (!b) this.m.set(k, (b = []));
    b.push([p[0], p[1], id]);
  }
  dist(x, y, skip) {
    let d = 1e9;
    const i = Math.floor(x / this.c),
      j = Math.floor(y / this.c);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const q of this.m.get((i + a) * 4096 + j + b) || [])
          if (q[2] !== skip) d = Math.min(d, hypot(q[0] - x, q[1] - y));
    return d;
  }
}

// Follow a field both ways from a seed. The field gives an angle; lines have no preferred direction.
export function trace(field, seed, ok, max = 900, step = 4) {
  const half = sign => {
    const o = [];
    let [x, y] = seed,
      a = field(x, y);
    let dx = cos(a) * sign,
      dy = sin(a) * sign;
    for (let l = 0; l < max; l += step) {
      const go = (px, py) => {
        const b = field(px, py);
        let u = cos(b),
          v = sin(b);
        if (u * dx + v * dy < 0) {
          u = -u;
          v = -v;
        }
        return [u, v];
      };
      const m = go(x, y),
        n = go(x + (m[0] * step) / 2, y + (m[1] * step) / 2);
      x += n[0] * step;
      y += n[1] * step;
      [dx, dy] = n;
      const why = ok(x, y, l, o);
      if (why) {
        if (why === 'loop') o.push(seed.slice());
        return [o, why];
      }
      o.push([x, y]);
    }
    return [o, 'max'];
  };
  const [f, wf] = half(1);
  if (wf === 'loop') return { pts: [seed.slice(), ...f], ends: ['loop', 'loop'] };
  const [b, wb] = half(-1);
  return { pts: [...b.reverse(), seed.slice(), ...f], ends: [wb, wf] };
}
// Evenly spaced lines through an area (after Jobard and Lefer). `old` lines are respected but not returned.
export function family(field, sep, seeds, inside, o = {}) {
  const near = new Near(sep),
    out = [],
    test = o.test ?? 0.6;
  let id = 0;
  for (const l of o.old || []) {
    for (const p of resample(l, 4)) near.add(p, id);
    id++;
  }
  const queue = seeds.map(s => [s, s.length < 3]);
  while (queue.length) {
    const [s, first] = queue.shift();
    if (!inside(s[0], s[1])) continue;
    if (near.dist(s[0], s[1]) < sep * (first ? 0.5 : 0.94)) continue;
    const L = trace(
      field,
      s,
      (x, y, l, pts) =>
        !inside(x, y)
          ? 'edge'
          : near.dist(x, y) < sep * test
            ? 'near'
            : l > 90 && hypot(x - s[0], y - s[1]) < 5
              ? 'loop'
              : null,
      o.max,
    );
    if (lengthOf(L.pts) < (o.min ?? sep * 0.7)) continue;
    for (const p of L.pts) near.add(p, id);
    id++;
    out.push(L);
    const q = resample(L.pts, sep * 0.5);
    for (let i = 0; i < q.length; i++) {
      const a = q[Math.max(0, i - 1)],
        b = q[Math.min(q.length - 1, i + 1)],
        l = dist(a, b) || 1,
        nx = -(b[1] - a[1]) / l,
        ny = (b[0] - a[0]) / l;
      for (const k of [1, -1]) queue.push([[q[i][0] + nx * sep * k, q[i][1] + ny * sep * k], false]);
    }
  }
  return out;
}
// Keep only the stretches of a line where fn is true.
export function clip(line, fn, min = 20) {
  const out = [];
  let cur = [];
  for (const p of resample(line.pts, 4)) {
    if (fn(p[0], p[1])) cur.push(p);
    else {
      if (cur.length > 1 && lengthOf(cur) > min) out.push({ ...line, pts: cur });
      cur = [];
    }
  }
  if (cur.length > 1 && lengthOf(cur) > min) out.push({ ...line, pts: cur });
  return out;
}

const RANK = { road: 5, main: 4, street: 3, lane: 2, steps: 1, path: 1 };
// Loose lines in, junctions and edges out. Lines may carry join: how far an end may reach to meet another line.
export function weld(lines, { merge = 7, stub = 26 } = {}) {
  const L = lines.map(l => ({ ...l, pts: resample(l.pts, 5) }));
  const hash = () => {
    const m = new Map();
    L.forEach((l, i) => {
      for (let k = 1; k < l.pts.length; k++) {
        const a = l.pts[k - 1],
          b = l.pts[k];
        for (let x = Math.floor(Math.min(a[0], b[0]) / 10); x <= Math.floor(Math.max(a[0], b[0]) / 10); x++)
          for (let y = Math.floor(Math.min(a[1], b[1]) / 10); y <= Math.floor(Math.max(a[1], b[1]) / 10); y++) {
            const q = x * 4096 + y;
            let c = m.get(q);
            if (!c) m.set(q, (c = []));
            c.push([i, k]);
          }
      }
    });
    return m;
  };
  const tees = L.map(() => []);
  L.forEach((l, i) => {
    for (const e of [0, 1]) {
      const T = Array.isArray(l.join) ? l.join[e] : (l.join ?? 0);
      if (!T || l.loop) continue;
      const p = e ? l.pts.at(-1) : l.pts[0],
        q = e ? l.pts.at(-2) : l.pts[1],
        d = dist(p, q) || 1,
        far = [p[0] + ((p[0] - q[0]) / d) * T, p[1] + ((p[1] - q[1]) / d) * T];
      let hit = null;
      for (let j = 0; j < L.length; j++) {
        if (j === i) continue;
        const P = L[j].pts;
        for (let k = 1; k < P.length; k++) {
          const c = cross(p, far, P[k - 1], P[k]);
          if (c && (!hit || c[0] < hit[0])) hit = [c[0], j];
        }
      }
      let to = null,
        j = -1;
      if (hit) {
        to = [p[0] + (far[0] - p[0]) * hit[0], p[1] + (far[1] - p[1]) * hit[0]];
        j = hit[1];
      } else {
        let b = { d: T * 0.8 };
        for (let q = 0; q < L.length; q++) {
          if (q === i) continue;
          const n = nearest(L[q].pts, p[0], p[1]);
          if (n.d < b.d) {
            b = n;
            j = q;
          }
        }
        if (j >= 0) to = [b.x, b.y];
      }
      if (to) {
        if (dist(to, p) > 0.5) e ? l.pts.push(to) : l.pts.unshift(to);
        tees[j].push(to);
      }
    }
  });
  const cuts = L.map((l, i) =>
      tees[i].map(t => {
        const n = nearest(l.pts, t[0], t[1]);
        return [n.i + n.t, t];
      }),
    ),
    m = hash(),
    seen = new Set();
  for (const c of m.values())
    for (let a = 0; a < c.length; a++)
      for (let b = a + 1; b < c.length; b++) {
        const [i, k] = c[a],
          [j, q] = c[b];
        if (i === j) continue;
        const id = i * 1e9 + k * 1e6 + j * 1e3 + q;
        if (seen.has(id)) continue;
        seen.add(id);
        const P = L[i].pts,
          Q = L[j].pts,
          x = cross(P[k - 1], P[k], Q[q - 1], Q[q]);
        if (x) {
          const pt = [P[k - 1][0] + (P[k][0] - P[k - 1][0]) * x[0], P[k - 1][1] + (P[k][1] - P[k - 1][1]) * x[0]];
          cuts[i].push([k - 1 + x[0], pt]);
          cuts[j].push([q - 1 + x[1], pt]);
        }
      }
  const nodes = [],
    node = p => {
      let b = -1,
        d = merge;
      for (let i = 0; i < nodes.length; i++) {
        const e = dist(nodes[i], p);
        if (e < d) {
          d = e;
          b = i;
        }
      }
      if (b >= 0) return b;
      nodes.push(p.slice());
      return nodes.length - 1;
    };
  cuts.forEach(c => c.sort((a, b) => a[0] - b[0]));
  for (const c of cuts) for (const q of c) node(q[1]);
  let edges = [];
  L.forEach((l, i) => {
    const c = [[0, l.pts[0]], ...cuts[i], [l.pts.length - 1, l.pts.at(-1)]];
    for (let k = 1; k < c.length; k++) {
      const [s, p] = c[k - 1],
        [t, q] = c[k],
        a = node(p),
        b = node(q);
      if (a === b && !(l.loop && t - s > 10)) continue;
      const pts = [
        nodes[a],
        ...l.pts.slice(Math.floor(s) + 1, Math.ceil(t)).filter(v => dist(v, nodes[a]) > 2.5 && dist(v, nodes[b]) > 2.5),
        nodes[b],
      ];
      edges.push({
        a,
        b,
        pts,
        cls: l.cls,
        w: l.w,
        walk: l.walk,
        cul: l.cul && (k === c.length - 1 || k === 1),
        len: lengthOf(pts),
        age: l.age ?? i,
        tag: l.tag,
      });
    }
  });
  const best = new Map();
  for (const e of edges) {
    const k = Math.min(e.a, e.b) * 1e5 + Math.max(e.a, e.b),
      mid = e.pts[e.pts.length >> 1],
      o = (best.get(k) || []).find(f => dist(f.pts[f.pts.length >> 1], mid) < 12);
    if (o) {
      if (RANK[e.cls] > RANK[o.cls]) Object.assign(o, e);
      continue;
    }
    best.set(k, [...(best.get(k) || []), e]);
  }
  edges = [...best.values()].flat();
  const degree = () => {
    const d = new Map();
    for (const e of edges) for (const n of [e.a, e.b]) d.set(n, (d.get(n) || 0) + 1);
    return d;
  };
  for (let k = 0; k < 6; k++) {
    const d = degree(),
      n = edges.length;
    edges = edges.filter(
      e =>
        e.cls === 'road' ||
        !((d.get(e.a) === 1 || d.get(e.b) === 1) && !e.cul && e.len < (e.cls === 'steps' ? 60 : stub)),
    );
    if (edges.length === n) break;
  }
  const reach = new Set([edges.find(e => e.cls === 'road')?.a]);
  for (let grew = true; grew;) {
    grew = false;
    for (const e of edges)
      if (reach.has(e.a) !== reach.has(e.b)) {
        reach.add(e.a);
        reach.add(e.b);
        grew = true;
      }
  }
  edges = edges.filter(e => reach.has(e.a));
  return { nodes, edges, degree: degree() };
}
