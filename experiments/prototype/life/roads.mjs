// One network of all the roads and streets in the record, and lines to walk or drive along it. Region metres, y north.
// Only reads the record.
//   const net = new Net(world); net.route(a, b, { via }) -> legs; new Line(net, legs, side) -> { L, at(s, out), z ... }
// A spot on the network is { e: edge, s: metres along it, x, y, side: 1 if it lies to the left of the edge's direction,
// else -1 }.
import * as G from '../world/region.mjs';
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  key = p => Math.round(p[0] * 5) + ',' + Math.round(p[1] * 5);

export class Net {
  constructor(world) {
    this.world = world;
    this.next = world.next;
    this.nodes = [];
    this.edges = [];
    this.byStreet = new Map();
    const ids = new Map(),
      use = new Map(),
      lines = [];
    const box = Object.values(world.places).map(p => [p.at[0], p.at[1], p.at[0] + p.W, p.at[1] + p.D]),
      inside = p => box.some(b => p[0] >= b[0] && p[1] >= b[1] && p[0] <= b[2] && p[1] <= b[3]);
    for (const s of Object.values(world.streets))
      if (s.gone == null && s.pts.length > 1)
        lines.push({
          pts: s.pts,
          w: s.w,
          walk: s.walk || 0,
          cls: s.cls,
          street: s.id,
          road: s.road,
          place: s.place,
          deck: !!s.bridge,
          surface: s.surface,
          wear: s.wear || 0,
        });
    // The country roads run outside the places. Their loose ends are tied to the nearest street.
    const ends = lines.flatMap(l => l.pts),
      tie = p => {
        let b = null,
          d = 45;
        for (const q of ends) {
          const e = dist(p, q);
          if (e < d) {
            d = e;
            b = q;
          }
        }
        return b;
      };
    for (const r of Object.values(world.roads)) {
      if (r.gone != null || r.mode === 'rail') continue;
      let run = [];
      const flush = last => {
        if (run.length > 1) {
          const a = run[0] !== r.pts[0] && tie(run[0]),
            b = last && tie(run.at(-1));
          if (a && dist(a, run[0]) > 0.1) run.unshift(a);
          if (b && dist(b, run.at(-1)) > 0.1) run.push(b);
          lines.push({
            pts: run,
            w: 7,
            walk: 1.6,
            cls: 'road',
            road: r.id,
            place: null,
            surface: r.surface,
            wear: r.wear || 0,
          });
        }
        run = [];
      };
      let out = false;
      for (const p of r.pts) {
        if (inside(p)) {
          if (out) {
            run.push(p);
            flush(true);
          }
          run = [p];
          out = false;
          continue;
        }
        run.push(p);
        out = true;
      }
      if (out) flush(false);
    } // between two points inside a place the road is a street already, and mustn't lie there twice
    // An end that lies on another line shares a point with it, whether or not the record says so: else a lane would
    // hang in the air beside its road.
    const has = new Map();
    lines.forEach(l => {
      l.pts = l.pts.slice();
      for (const p of l.pts) (has.get(key(p)) || has.set(key(p), new Set()).get(key(p))).add(l);
    });
    this.welds = 0;
    for (const l of lines)
      for (const p of [l.pts[0], l.pts.at(-1)]) {
        if (has.get(key(p)).size > 1) continue;
        let b = null;
        for (const m of lines) {
          if (m === l) continue;
          for (let i = 1; i < m.pts.length; i++) {
            const q = m.pts[i - 1],
              r = m.pts[i];
            if (
              Math.min(q[0], r[0]) - 1.5 > p[0] ||
              Math.max(q[0], r[0]) + 1.5 < p[0] ||
              Math.min(q[1], r[1]) - 1.5 > p[1] ||
              Math.max(q[1], r[1]) + 1.5 < p[1]
            )
              continue;
            const dx = r[0] - q[0],
              dy = r[1] - q[1],
              t = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / (dx * dx + dy * dy || 1))),
              d = Math.hypot(p[0] - q[0] - dx * t, p[1] - q[1] - dy * t);
            if (d < 1.5 && (!b || d < b.d)) b = { d, m, i };
          }
        }
        if (b) {
          b.m.pts.splice(b.i, 0, p);
          has.get(key(p)).add(b.m);
          this.welds++;
        }
      }
    for (const l of lines)
      l.pts.forEach((p, i) => {
        const k = key(p);
        use.set(k, (use.get(k) || 0) + (i === 0 || i === l.pts.length - 1 ? 2 : 1));
      });
    const node = p => {
      const k = key(p);
      if (!ids.has(k)) {
        ids.set(k, this.nodes.length);
        this.nodes.push({ x: p[0], y: p[1], out: [] });
      }
      return ids.get(k);
    };
    for (const l of lines) {
      let from = 0;
      for (let i = 1; i < l.pts.length; i++) {
        if (i < l.pts.length - 1 && use.get(key(l.pts[i])) < 2) continue;
        const pts = l.pts.slice(from, i + 1);
        from = i;
        const S = [0];
        for (let k = 1; k < pts.length; k++) S.push(S[k - 1] + dist(pts[k], pts[k - 1]));
        if (S.at(-1) < 0.3) continue;
        const e = { ...l, i: this.edges.length, pts, S, len: S.at(-1), a: node(pts[0]), b: node(pts.at(-1)) };
        this.edges.push(e);
        this.nodes[e.a].out.push([e, 1]);
        this.nodes[e.b].out.push([e, -1]);
        if (l.street) (this.byStreet.get(l.street) || this.byStreet.set(l.street, []).get(l.street)).push(e);
      }
    }
    // Bridges and the ferry on the country roads. Those in a place are streets of their own.
    this.spans = G.BRIDGES.filter(b => b.kind !== 'culvert').map(b => ({
      ...b,
      z: b.kind === 'ferry' ? G.water(b.a[0], b.a[1]) + 0.55 : Math.max(G.height(...b.a), G.height(...b.b)),
    }));
  }
  // The nearest spot of the network to a point. on: only this street.
  near(x, y, { on, place, foot } = {}) {
    let b = null,
      d = 1e9;
    for (const e of (on && this.byStreet.get(on)) || this.edges) {
      if ((place && e.place !== place) || (foot === false && (e.cls === 'steps' || e.cls === 'path' || e.w < 3)))
        continue;
      for (let i = 1; i < e.pts.length; i++) {
        const p = e.pts[i - 1],
          q = e.pts[i],
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          l = dx * dx + dy * dy || 1e-9,
          t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l)),
          X = p[0] + dx * t,
          Y = p[1] + dy * t,
          k = Math.hypot(x - X, y - Y);
        if (k < d) {
          d = k;
          b = {
            e,
            s: e.S[i - 1] + (e.S[i] - e.S[i - 1]) * t,
            x: X,
            y: Y,
            d: k,
            side: dx * (y - Y) - dy * (x - X) > 0 ? 1 : -1,
          };
        }
      }
    }
    return b;
  }
  // The shortest way from one spot to another: [[edge, from, to], ...], metres along each edge. via: the only country
  // roads allowed.
  route(a, b, { via, walk } = {}) {
    if (!a || !b) return null;
    if (a.e === b.e) return [[a.e, a.s, b.s]];
    const N = this.nodes.length,
      D = new Float64Array(N).fill(1e12),
      from = new Array(N),
      done = new Uint8Array(N),
      heap = [],
      ok = e =>
        (e.place || !via || via.includes(e.road)) && (walk || (e.cls !== 'steps' && e.cls !== 'path' && e.w >= 3)),
      cost = e => e.len * (walk ? 1 : e.cls === 'lane' ? 1.5 : e.cls === 'street' ? 1.15 : 1);
    const push = (d, n) => {
        heap.push([d, n]);
        let i = heap.length - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      pop = () => {
        const t = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          let i = 0;
          for (;;) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[c][0] >= heap[i][0]) break;
            [heap[c], heap[i]] = [heap[i], heap[c]];
            i = c;
          }
        }
        return t;
      };
    const k = cost(a.e) / a.e.len,
      q = cost(b.e) / b.e.len;
    for (const [n, d, dir] of [
      [a.e.a, a.s * k, -1],
      [a.e.b, (a.e.len - a.s) * k, 1],
    ])
      if (d < D[n]) {
        D[n] = d;
        from[n] = [null, a.e, dir];
        push(d, n);
      }
    let best = null,
      bd = 1e12;
    while (heap.length) {
      const [d, n] = pop();
      if (done[n]) continue;
      if (d >= bd) break;
      done[n] = 1;
      if (n === b.e.a && d + b.s * q < bd) {
        bd = d + b.s * q;
        best = [n, 1];
      }
      if (n === b.e.b && d + (b.e.len - b.s) * q < bd) {
        bd = d + (b.e.len - b.s) * q;
        best = [n, -1];
      }
      for (const [e, dir] of this.nodes[n].out) {
        if (!ok(e)) continue;
        const m = dir > 0 ? e.b : e.a,
          c = d + cost(e);
        if (c < D[m]) {
          D[m] = c;
          from[m] = [n, e, dir];
          push(c, m);
        }
      }
    }
    if (!best) return null;
    const legs = [[b.e, best[1] > 0 ? 0 : b.e.len, b.s]];
    for (let n = best[0]; ;) {
      const [p, e, dir] = from[n];
      if (p === null) {
        legs.unshift([e, a.s, dir > 0 ? e.len : 0]);
        break;
      }
      legs.unshift(dir > 0 ? [e, 0, e.len] : [e, e.len, 0]);
      n = p;
    }
    return legs.filter(l => Math.abs(l[1] - l[2]) > 0.01);
  }
}
export const back = legs =>
  legs
    .slice()
    .reverse()
    .map(([e, a, b]) => [e, b, a]);

// The points of an edge between two distances, in the order travelled.
function cut(e, a, b) {
  const fwd = b >= a,
    lo = Math.min(a, b),
    hi = Math.max(a, b),
    at = s => {
      let i = 1;
      while (i < e.S.length - 1 && e.S[i] < s) i++;
      const t = (s - e.S[i - 1]) / (e.S[i] - e.S[i - 1] || 1),
        p = e.pts[i - 1],
        q = e.pts[i];
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, (p[2] ?? 0) + ((q[2] ?? 0) - (p[2] ?? 0)) * t];
    },
    o = [at(lo)];
  e.S.forEach((s, i) => {
    if (s > lo + 0.05 && s < hi - 0.05) o.push(e.pts[i]);
  });
  o.push(at(hi));
  return fwd ? o : o.reverse();
}

const STEP = 2.5; // metres between the points of a line
// A line beside the middle of the road: off(edge) metres to the left of the way it goes. Corners are rounded. ends:
// points to begin and finish at, off the road (a door, a yard).
export class Line {
  constructor(
    net,
    legs,
    off,
    { start = [], end = [], smooth = 5, speed, loop = false, step = STEP, yards, home } = {},
  ) {
    const P = [];
    legs.forEach(([e, a, b]) => {
      const C = cut(e, a, b);
      for (let i = 0; i < C.length; i++) {
        const q = { x: C[i][0], y: C[i][1], z: C[i][2], e, o: off(e, b >= a ? 1 : -1) },
          l = P.at(-1);
        if (l && Math.hypot(l.x - q.x, l.y - q.y) < 0.05) {
          l.next = e;
          l.o2 = q.o;
          l.to = b >= a ? e.i : '-' + e.i;
          continue;
        }
        P.push(q);
      }
      const z = P.at(-1);
      z.node = b >= a ? e.b : e.a;
      z.from = b >= a ? e.i : '-' + e.i;
    });
    if (P.length < 2) P.push({ ...P[0], x: P[0].x + 0.3 }); // a way of no length
    // Move each point sideways: along the line that halves the corner, and from one width to the next where the street
    // changes.
    let turn = 0;
    const all = P.flatMap((p, i) => {
      const a = P[i - 1],
        b = P[i + 1],
        u = a ? unit(p.x - a.x, p.y - a.y) : unit(b.x - p.x, b.y - p.y),
        v = b ? unit(b.x - p.x, b.y - p.y) : u,
        o = p.o2 !== undefined ? (p.o + p.o2) / 2 : p.o,
        dot = u[0] * v[0] + u[1] * v[1],
        k = Math.max(0.45, 1 + dot),
        n = [-(u[1] + v[1]) / k, (u[0] + v[0]) / k];
      const w = (x, y) => Object.assign([x, y], { p });
      if (dot >= -0.8) return [w(p.x + n[0] * o, p.y + n[1] * o)];
      const q = p.o2 ?? p.o,
        r = Math.max(1.6, Math.abs(p.o + q) * 0.5),
        Y = yards?.[turn++];
      p.turn = 1;
      if (Y)
        return [
          w(p.x - u[1] * p.o, p.y + u[0] * p.o),
          ...Y.map(v => Object.assign(w(v[0], v[1]), { stop: v.stop })),
          w(p.x + u[1] * q, p.y - u[0] * q),
        ];
      return [
        w(p.x - u[1] * p.o, p.y + u[0] * p.o),
        w(p.x + u[0] * r - u[1] * p.o * 0.75, p.y + u[1] * r + u[0] * p.o * 0.75),
        w(p.x + u[0] * r * 1.25, p.y + u[1] * r * 1.25),
        w(p.x + u[0] * r + u[1] * q * 0.75, p.y + u[1] * r - u[0] * q * 0.75),
        w(p.x + u[1] * q, p.y - u[0] * q),
      ];
    });
    if (start.length) all.unshift(...start.map(q => Object.assign([...q], { p: P[0] })));
    if (end.length) all.push(...end.map(q => Object.assign([...q], { p: P.at(-1) })));
    if (loop) {
      const p = P[0],
        q = P.at(-1),
        u = unit(P[1].x - p.x, P[1].y - p.y),
        r = Math.max(1.6, (p.o + q.o) * 0.5),
        w = (x, y) => Object.assign([x, y], { p });
      if (home) all.push(...home.map(v => Object.assign(w(v[0], v[1]), { stop: v.stop })), w(...all[0]));
      else
        all.push(
          w(p.x - u[0] * r + u[1] * q.o * 0.75, p.y - u[1] * r - u[0] * q.o * 0.75),
          w(p.x - u[0] * r * 1.25, p.y - u[1] * r * 1.25),
          w(p.x - u[0] * r - u[1] * p.o * 0.75, p.y - u[1] * r + u[0] * p.o * 0.75),
          w(...all[0]),
        );
    }
    // Even steps, then the corners eased.
    const S = [0];
    for (let i = 1; i < all.length; i++) S.push(S[i - 1] + dist(all[i], all[i - 1]));
    const L0 = S.at(-1),
      n = Math.max(2, Math.ceil(L0 / step) + 1);
    let X = new Float32Array(n),
      Y = new Float32Array(n),
      Z = new Float32Array(n).fill(NaN),
      E = new Array(n),
      k = 1;
    for (let i = 0; i < n; i++) {
      const s = (L0 * i) / (n - 1);
      while (k < all.length - 1 && S[k] < s) k++;
      const t = Math.min(1, Math.max(0, (s - S[k - 1]) / (S[k] - S[k - 1] || 1))),
        a = all[k - 1],
        b = all[k],
        p = b.p,
        q = a.p;
      X[i] = a[0] + (b[0] - a[0]) * t;
      Y[i] = a[1] + (b[1] - a[1]) * t;
      const e = (E[i] = q.next || p.e);
      if (e.deck) Z[i] = q.z + (p.z - q.z) * t;
      else if (!e.place)
        for (const w of net.spans) {
          const l = dist(w.a, w.b),
            u = ((X[i] - w.a[0]) * (w.b[0] - w.a[0]) + (Y[i] - w.a[1]) * (w.b[1] - w.a[1])) / l / l;
          if (
            u > -0.02 &&
            u < 1.02 &&
            Math.abs((X[i] - w.a[0]) * (w.b[1] - w.a[1]) - (Y[i] - w.a[1]) * (w.b[0] - w.a[0])) / l < 5
          ) {
            Z[i] = w.z;
            if (w.kind === 'ferry') this.ferry = [i, this.ferry?.[1] ?? i, w];
          }
        }
    }
    for (let r = 0; r < smooth; r++) {
      const A = X.slice(),
        B = Y.slice();
      for (let i = 1; i < n - 1; i++) {
        X[i] = (A[i - 1] + 2 * A[i] + A[i + 1]) / 4;
        Y[i] = (B[i - 1] + 2 * B[i] + B[i + 1]) / 4;
      }
    }
    this.turns = [];
    this.halts = [];
    all.forEach((q, i) => {
      if (q.stop) this.halts.push(S[i] / L0);
      if (q.p.turn && all[i - 1]?.p !== q.p) this.turns.push(S[i] / L0);
    });
    Object.assign(this, { X, Y, Z, E, n, loop });
    const C = (this.S = new Float32Array(n));
    for (let i = 1; i < n; i++) C[i] = C[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
    this.L = C[n - 1];
    this.step = this.L / (n - 1);
    /* Easing the corners shortens a line, and not evenly: where something is along it goes by its place among the
     * points, never by its share of the length. */
    const along = t => {
      const u = t * (n - 1),
        i = Math.min(n - 2, Math.floor(u));
      return C[i] + (C[i + 1] - C[i]) * (u - i);
    };
    this.turns = this.turns.map(along);
    this.halts = this.halts.map(along);
    this.swings = loop ? [...this.turns, this.L - (home ? 14 : 10)] : []; // where it turns round in the road
    // The junctions on the way: where, which, how wide, in by what and out by what. Carts take turns there.
    this.nodes = [];
    if (loop) {
      const seen = new Set();
      all.forEach((q, i) => {
        const p = q.p;
        if (p.next && p.node !== undefined && !seen.has(p) && net.nodes[p.node]?.out.length > 2) {
          seen.add(p);
          this.nodes.push({
            s: along(S[i] / L0),
            n: p.node,
            R: Math.max(...net.nodes[p.node].out.map(([e]) => e.w)) / 2 + 0.6,
            a: String(p.from),
            b: String(p.to ?? ''),
          });
        }
      });
    }
    if (speed) {
      const V = (this.V = new Float32Array(n));
      for (let i = 0; i < n; i += 4) {
        const a = Math.max(0, i - 2),
          b = Math.min(n - 1, i + 2),
          z = j => (Number.isNaN(Z[j]) ? G.height(X[j], Y[j]) : Z[j]),
          v = speed(
            E[i],
            (z(b) - z(a)) / Math.max(1, C[b] - C[a]),
            this.ferry &&
              i >= Math.min(this.ferry[0], this.ferry[1]) - 1 &&
              i <= Math.max(this.ferry[0], this.ferry[1]) + 1,
          );
        V.fill(v, i, i + 4);
      }
      // K: the most anybody can do there: round a corner no faster than keeps the wheels on the road, and on the ferry
      // its own pace.
      const K = (this.K = new Float32Array(n));
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 2),
          b = Math.min(n - 1, i + 2),
          d1 = Math.atan2(Y[i] - Y[a], X[i] - X[a]),
          d2 = Math.atan2(Y[b] - Y[i], X[b] - X[i]);
        let t = d2 - d1;
        t -= Math.round(t / 6.28318) * 6.28318;
        const R = (C[b] - C[a]) / 2 / Math.max(1e-3, Math.abs(t));
        K[i] = i && i < n - 1 ? Math.max(1.05, Math.sqrt(1.15 * R)) : 1.2;
      }
      if (this.ferry)
        for (
          let i = Math.max(0, Math.min(this.ferry[0], this.ferry[1]) - 1);
          i <= Math.min(n - 1, Math.max(this.ferry[0], this.ferry[1]) + 1);
          i++
        )
          K[i] = 0.7;
    }
  }
  // Where s metres along is: fills o with x, y, a (which way), z (a deck's height, or NaN for the ground's), i.
  at(s, o) {
    if (this.loop) s = ((s % this.L) + this.L) % this.L;
    s = Math.max(0, Math.min(this.L - 0.001, s));
    const { S, X, Y, Z } = this;
    let i = Math.min(this.n - 2, Math.floor(s / this.step));
    while (i > 0 && S[i] > s) i--;
    while (i < this.n - 2 && S[i + 1] < s) i++;
    const t = (s - S[i]) / (S[i + 1] - S[i] || 1);
    o.x = X[i] + (X[i + 1] - X[i]) * t;
    o.y = Y[i] + (Y[i + 1] - Y[i]) * t;
    o.a = Math.atan2(Y[i + 1] - Y[i], X[i + 1] - X[i]);
    o.z = Z[i] + (Z[i + 1] - Z[i]) * t;
    o.i = i;
    return o;
  }
}
const unit = (x, y) => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
// A stream of numbers of its own for each cart, person and beast.
export const mix = (a, b = 0, c = 0) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const hashOf = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
};
