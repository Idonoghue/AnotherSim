// The market's crowd: a stallholder at every stall that is taken, beasts in the pens that are let, and shoppers who
// come from home, go round the lanes from stall to stall, and walk home again.
// Lanes, stalls and which of them are taken come from kits/market-plan.mjs, the number from state.filled, so a poor
// market is a thin one. Region metres here; the plan is in the place's frame.
import { takenOf } from '../kits/market-plan.mjs';
import { Line, mix } from './roads.mjs';
import { COATS } from './models.mjs';
import { dress } from './folk.mjs';
import { groundOf, reader } from './ground.mjs';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  between = (h, a, b, soft) => clamp((h - a) / soft + 0.5) * clamp((b - h) / soft + 0.5);
// how busy the lanes are at an hour
export const open = (h, dusk = 18) =>
  between(h, 7.6, Math.min(17.2, dusk - 0.3), 1.2) * (0.55 + 0.45 * between(h, 9.5, 14.5, 2));

export class Market {
  constructor(life) {
    this.life = life;
    this.stats = { stalls: 0, pens: 0 };
    this.plan = null;
  }
  enter(place) {
    const { world: w } = this.life;
    this.plan = null;
    this.free = null;
    this.holders = [];
    this.pens = [];
    const b = Object.values(w.buildings).find(b => b.kit === 'market' && b.place === place && b.gone == null);
    this.b = b;
    this.was = null;
    if (!b) return;
    const p = w.plots[b.plot],
      at = w.places[place].at;
    [this.ox, this.oy] = at;
    // The plan takes a tenth of a second to work out, so the worker does it.
    this.life.bench
      .ask({ market: { outline: p.poly.map(([x, y]) => [x - at[0], y - at[1]]), street: p.street, seed: b.seed } })
      .then(
        d => {
          if (this.b === b && this.life.place === place) this.lay(d.plan, place, d.ground);
        },
        e => console.warn('Life, market: ' + e.message),
      );
  }
  lay(plan, place, ground) {
    this.plan = plan;
    const free = reader(ground);
    this.free = (x, y) => free(x - this.ox, y - this.oy);
    this.clear = (a, b) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3);
      for (let k = 0; k <= n; k++)
        if (free(a[0] + ((b[0] - a[0]) * k) / (n || 1), a[1] + ((b[1] - a[1]) * k) / (n || 1)) < 0.3) return false;
      return true;
    };
    // The lanes as a net of spots 2 m apart at most. Lanes meet where they share a point, or where spots of two of them
    // lie close with nothing between.
    const N = (this.nodes = []),
      D = (this.links = []);
    const cr = plan.cross,
      round = cr && {
        w: 2,
        pts: Array.from({ length: 13 }, (_, i) => [
          cr[0] + 2.25 * Math.cos(i * 0.5236),
          cr[1] + 2.25 * Math.sin(i * 0.5236),
        ]),
      };
    for (const l of round ? [...plan.lanes, round] : plan.lanes) {
      /* the old ways meet at the cross itself: people go round it */ let last = -1;
      const P = l.pts;
      for (let i = 1; i < P.length; i++) {
        const [a, b] = [P[i - 1], P[i]],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.max(1, Math.ceil(L / 2));
        for (let k = i > 1 ? 1 : 0; k <= n; k++) {
          const j = N.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, l.w]) - 1;
          D.push([]);
          if (last >= 0) {
            D[last].push(j);
            D[j].push(last);
          }
          last = j;
        }
      }
    }
    for (let i = 0; i < N.length; i++)
      for (let j = i + 1; j < N.length; j++)
        if (
          !D[i].includes(j) &&
          Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]) < (N[i][2] === 2 ? 2 : 1.35) &&
          this.clear(N[i], N[j])
        ) {
          D[i].push(j);
          D[j].push(i);
        }
    for (let i = 0; i < N.length; i++)
      if (free(N[i][0], N[i][1]) < 0.3) {
        for (const j of D[i]) D[j] = D[j].filter(k => k !== i);
        D[i] = [];
      }
    // Only what hangs together counts: the biggest piece.
    const seen = new Int32Array(N.length).fill(-1);
    let best = -1,
      most = 0;
    for (let i = 0; i < N.length; i++) {
      if (seen[i] >= 0) continue;
      const Q = [i];
      seen[i] = i;
      for (let h = 0; h < Q.length; h++)
        for (const j of D[Q[h]])
          if (seen[j] < 0) {
            seen[j] = i;
            Q.push(j);
          }
      if (Q.length > most) {
        most = Q.length;
        best = i;
      }
    }
    this.joined = i => seen[i] === best;
    this.gates = this.plan.entrances
      .map(e => ({ e, n: this.near(e.x, e.y), spot: this.life.net.near(e.x + this.ox, e.y + this.oy, { place }) }))
      .filter(g => g.n >= 0 && g.spot && g.spot.d < 16 && Math.hypot(N[g.n][0] - g.e.x, N[g.n][1] - g.e.y) < 9);
    this.talk = ground.talk.map(([x, y, r]) => ({ x, y, r, n: this.by([x, y]) })).filter(q => q.n >= 0);
    this.fill();
  }
  near(x, y) {
    let b = -1,
      d = 1e9;
    this.nodes.forEach((p, i) => {
      const e = Math.hypot(p[0] - x, p[1] - y);
      if (e < d && this.joined(i)) {
        d = e;
        b = i;
      }
    });
    return b;
  }
  // The nearest spot of the net that can be walked to straight from here.
  by(p) {
    let b = -1,
      d = 4;
    this.nodes.forEach((q, i) => {
      const e = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (e < d && this.joined(i) && this.clear(p, q)) {
        d = e;
        b = i;
      }
    });
    return b;
  }
  // Who is there: made again when the month has changed the number of stalls.
  fill() {
    if (!this.plan) return;
    const { b, plan, life } = this,
      taken = (this.taken = takenOf(plan, b.state));
    if (this.was === taken + b.id) return;
    this.was = taken + b.id;
    this.holders = [];
    this.pens = [];
    this.buy = [];
    plan.pitches.forEach((p, i) => {
      if (p.rank >= taken) return;
      const s = Math.sin(p.a),
        c = Math.cos(p.a),
        r = k => mix(b.seed, i, k),
        at = (u, v) => [p.x + c * u - s * v + this.ox, p.y + s * u + c * v + this.oy];
      if (p.trade === 'beasts') {
        const kind = r(1) < 0.6 ? 'sheep' : 'cow',
          n = kind === 'cow' ? 2 : 5;
        for (let k = 0; k < n; k++) {
          const q = at(((k + 0.5) / n) * p.w * 0.8 - p.w * 0.4, (r(k + 5) - 0.5) * p.d * 0.35);
          this.pens.push({
            x: q[0],
            y: q[1],
            kind,
            a: r(k + 9) * 6.283,
            size: kind === 'cow' ? 0.72 : 0.95,
            coat: life.tint(COATS[kind][Math.floor(r(k + 20) * COATS[kind].length)]),
            k: i * 7 + k,
          });
        }
      }
      const v = at((r(2) - 0.5) * p.w * 0.4, p.trade === 'beasts' ? -p.d * 0.5 - 0.5 : p.d * 0.3),
        w = ['butter', 'fruit', 'plants', 'baskets', 'cloth', 'clothes', 'crockery'].includes(p.trade)
          ? r(3) < 0.62
          : r(3) < 0.22;
      if (p.trade !== 'shed')
        this.holders.push({
          x: v[0],
          y: v[1],
          a: p.a - Math.PI / 2,
          ...dress(
            life,
            w ? 'trader' : ['meat', 'fish', 'bread', 'butter'].includes(p.trade) ? 'keeper' : 'worker',
            (
              q => () =>
                r(q++)
            )(40),
          ),
          k: i,
        });
      for (const off of [1.1, 0.9, 0.75]) {
        /* closer only where the lane is narrow */ const at0 = this.front(p, 0, off),
          n = this.by(at0);
        if (n >= 0) {
          this.buy.push({ p, i, n, off, at: at0 });
          break;
        }
      }
    });
    this.stats.stalls = this.holders.length;
    this.stats.pens = this.pens.length;
  }
  // side: how far along its front, from the middle.
  front(p, side = 0, off = 1.1) {
    return [
      p.x + Math.sin(p.a) * (p.d / 2 + off) + Math.cos(p.a) * side,
      p.y - Math.cos(p.a) * (p.d / 2 + off) + Math.sin(p.a) * side,
    ];
  }
  // How many shoppers there should be, on the way and in the lanes together.
  aim(idle) {
    return this.plan && this.gates.length
      ? Math.min(200, this.taken * 1.25 * open(this.life.hour, this.life.dusk) * (1 - 0.5 * idle))
      : 0;
  }
  // The shortest way through the lanes, as points.
  walk(a, b) {
    const { nodes: N, links: D } = this,
      from = new Int32Array(N.length).fill(-2),
      Q = [a],
      cost = new Float64Array(N.length).fill(1e9);
    from[a] = -1;
    cost[a] = 0;
    const H = [[0, a]];
    while (H.length) {
      let k = 0;
      for (let i = 1; i < H.length; i++) if (H[i][0] < H[k][0]) k = i;
      const [d, i] = H[k];
      H[k] = H.at(-1);
      H.pop();
      if (i === b) break;
      if (d > cost[i]) continue;
      for (const j of D[i]) {
        const e = d + Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]) + 0.02;
        if (e < cost[j]) {
          cost[j] = e;
          from[j] = i;
          H.push([e, j]);
        }
      }
    }
    if (from[b] === -2) return null;
    const o = [];
    for (let i = b; i >= 0; i = from[i]) o.push([N[i][0], N[i][1]]);
    return o.reverse();
  }
  // One round: in at a gate, along the lanes to some stalls, out at another gate. { pts, stops: [[point's number, which
  // way to look]] }, region metres.
  round(r, g0, g1) {
    if (!this.buy.length) return null;
    const pts = [[g0.e.x, g0.e.y]],
      stops = [];
    let at = g0.n,
      last = null;
    const n = 2 + Math.floor(r() * 4),
      chat = this.talk.length && r() < 0.7 ? Math.floor(r() * n) : -1;
    for (let k = 0; k < n; k++) {
      let b = null,
        d = 1e9;
      for (let t = 0; t < (k ? 3 : 1); t++) {
        const q = this.buy[Math.floor(r() * this.buy.length)],
          e = Math.hypot(q.at[0] - this.nodes[at][0], q.at[1] - this.nodes[at][1]);
        if (q !== last && e > 2 && e < d) {
          d = e;
          b = q;
        }
      }
      if (!b) continue;
      const w = this.walk(at, b.n);
      if (!w) continue;
      pts.push(...w);
      let q = this.front(b.p, (r() - 0.5) * Math.max(0, b.p.w - 0.8), b.off);
      if (!this.clear(this.nodes[b.n], q)) q = b.at;
      stops.push([pts.push(q) - 1, b.p.a + Math.PI / 2, 6 + 22 * r()]);
      at = b.n;
      last = b;
      // Somebody they know: they stop in the nearest open place, in a ring of up to five.
      if (k === chat) {
        let t = null,
          e = 80;
        for (const q of this.talk) {
          const f = Math.hypot(q.x - this.nodes[at][0], q.y - this.nodes[at][1]) + 12 * r();
          if (f < e) {
            e = f;
            t = q;
          }
        }
        const w = t && this.walk(at, t.n);
        if (!w) continue;
        const a = Math.floor(r() * 5) * 1.2566 + t.x,
          q = [t.x + Math.cos(a) * t.r, t.y + Math.sin(a) * t.r];
        if (!this.clear(this.nodes[t.n], q)) continue;
        pts.push(...w);
        stops.push([pts.push(q) - 1, a + Math.PI, 25 + 50 * r()]);
        at = t.n;
      }
    }
    const w = this.walk(at, g1.n);
    if (!w || !stops.length) return null;
    pts.push(...w, [g1.e.x, g1.e.y]);
    return { pts: pts.map(([x, y]) => [x + this.ox, y + this.oy]), stops };
  }
  // How far beside the middle of the lane somebody walks: each keeps to a part of its width, so where it widens they
  // spread out, and nobody is pushed into a stall.
  spread(p, dodge, turn) {
    const { free } = this;
    if (!free) return 0;
    const s = Math.sin(p.a),
      c = Math.cos(p.a),
      x = p.x + s * p.u,
      y = p.y - c * p.u,
      part = p.line.part,
      wide = clamp(free(x, y) - 0.4, 0.1, 2.2);
    let u = turn ? 0 : part * wide + p.side + dodge;
    for (
      let k = 0;
      k < 4 && Math.min(free(x - s * u, y + c * u), free(x - s * u + c * 1.3, y + c * u + s * 1.3)) < 0.55;
      k++
    )
      u *= k < 3 ? 0.55 : 0;
    return u;
  }
  // A shopper's whole errand in two lines: from home round the stalls, and home.
  errand(r, A, B) {
    if (!this.plan || !this.gates.length) return null;
    const { life } = this,
      near = (h, not) =>
        this.gates
          .filter(g => g !== not || this.gates.length < 2)
          .sort(
            (a, b) =>
              Math.hypot(a.spot.x - h.spot.x, a.spot.y - h.spot.y) -
              Math.hypot(b.spot.x - h.spot.x, b.spot.y - h.spot.y),
          )[r() < 0.8 ? 0 : Math.floor(r() * (this.gates.length - 1))] || this.gates[0],
      g0 = near(A),
      g1 = near(B, r() < 0.5 ? g0 : null),
      q = this.round(r, g0, g1);
    if (!q) return null;
    const gate = (g, path) => ({ spot: g.spot, path }),
      a = life.people.path(A, gate(g0, q.pts), 4),
      b = life.people.path(gate(g1, [q.pts.at(-1)]), B);
    if (!a || !b) return null;
    // Where along the line the lanes begin, and where the stops are: counted back from its end.
    let s = 0;
    const back = new Array(q.pts.length).fill(0);
    for (let i = q.pts.length - 2; i >= 0; i--)
      back[i] = s += Math.hypot(q.pts[i + 1][0] - q.pts[i][0], q.pts[i + 1][1] - q.pts[i][1]);
    const k = 1;
    a.lane = Math.max(0, a.L - s * k);
    a.to = Math.min(a.to, a.lane - 1);
    a.part = r() * 1.7 - 0.75;
    a.stops = q.stops.map(([i, look, wait]) => ({ s: Math.max(0, a.L - back[i] * k), look, wait }));
    return [a, b];
  }
  draw(m, size) {
    const { life } = this;
    if (!this.plan || life.hour < 6.8 || life.hour > Math.min(18.2, life.dusk + 0.1)) return;
    const t = life.now;
    for (const h of this.holders)
      if (life.sees(h.x, h.y, 2)) {
        const w = Math.sin(t * 0.13 + h.k * 1.7),
          busy = Math.sin(t * 0.31 + h.k * 2.3) > 0.55;
        life.put(
          m,
          h.kind,
          h.x,
          h.y,
          life.height(h.x, h.y),
          h.a + 0.5 * w,
          t * 0.5 + h.k,
          0,
          0,
          busy ? 0.7 : 0,
          h.A,
          h.B,
          h.C,
          h.size * size + h.broad,
        );
      }
    for (const b of this.pens)
      if (life.sees(b.x, b.y, 2))
        life.put(
          m,
          b.kind,
          b.x,
          b.y,
          life.height(b.x, b.y),
          b.a + 0.4 * Math.sin(t * 0.05 + b.k),
          0,
          0,
          0,
          clamp(Math.sin(t * 0.09 + b.k * 3) * 2),
          b.coat,
          0xff000000 | (b.k * 2654435),
          undefined,
          b.size * size,
        );
  }
}
