// Carts on the real roads. What moves is last month's goods, `econ.moved`: so many tonnes from here to there put so
// many carts on that road, loaded one way and empty the other.
// Each cart goes round for ever: loads at A, walks its road, unloads at B, walks home. So none has to appear or vanish.
// When trade changes, carts are added or taken off while nobody is looking.
// They move in steps of a fifth of a second: keep left, keep a length behind the one in front, pull out round one that
// stands, give way where ways cross, and make room in a narrow lane.
import { Line, back, mix, hashOf } from './roads.mjs';
import { ways } from '../sim/index.mjs';
import { HITCH, LOADS, COATS, DRESS, FREIGHT } from './models.mjs';
// What each kind does on a good level road, metres a second. Traps, vans and tradesmen trot. A loaded waggon plods, but
// still faster than a man on foot; empty, everything jogs home.
// WALK: the pace the numbers on the roads were worked out for; they are kept, so faster carts don't leave the roads
// emptier. TRIPS: carts a second for each tonne a month. Some thirty times the truth, or a road would show one cart an
// hour
export const PACES = {
    trap: 3.8,
    van: 3.5,
    bicycle: 4.3,
    ridden: 3.4,
    round: 3.4,
    loaded: 1.8,
    dray: 1.95,
    empty: 2.6,
  },
  WALK = 1.3,
  TRIPS = 3.2e-5;
const MOST = 420,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const MAKER = {
    coal: ['pit'],
    brick: ['kiln'],
    castings: ['foundry'],
    cloth: ['mill'],
    beer: ['brewery'],
    grain: ['farmyard'],
  },
  TAKER = {
    coal: ['mill', 'kiln', 'foundry', 'brewery', 'shop'],
    grain: ['brewery', 'mill', 'shop'],
    beer: ['inn', 'shop'],
    flax: ['mill'],
    iron: ['foundry'],
    brick: ['site', 'kiln', 'shop'],
  };
const CARRY = {
  coal: [
    ['cart', 1.25],
    ['waggon', 0.55],
  ],
  grain: [['waggon', 0.75]],
  flax: [['waggon', 1.6]],
  cloth: [['van', 1.6]],
  brick: [['cart', 1.5]],
  iron: [['waggon', 0.9]],
  castings: [['waggon', 1]],
  beer: [['dray', 1.4]],
  goods: [['van', 2.4]],
}; // what carries it, and how many carts that makes
// metres there and back: a shorter errand is done with a barrow, and a cart would only turn round in the road all day
const SHORT = 150;
export const lane = e => (e.w < 3 ? 0 : Math.min(1.55, Math.max(0.45, e.w / 2 - 1.2)));
const speed = (e, up, ferry) =>
  ferry
    ? 1
    : (1 / (1 + 5.5 * Math.max(0, up) + 1.6 * Math.max(0, -up))) * (1 - (0.3 * Math.round(clamp(e.wear) * 4)) / 4);

// How a horse goes at a speed: 0 stands, up to 1 a walk, 1 to 2 a trot that lengthens. And how long its stride is then,
// exactly as the shader has it (view/life-gl.mjs).
export const gait = v =>
  v < 0.7 ? v / 0.7 : v < 1.95 ? 1 : v < 2.35 ? 1 + ((v - 1.95) / 0.4) * 0.5 : 1.5 + clamp((v - 2.35) / 1.5) * 0.5;
export const stride = g => {
  const t = clamp((g - 1) * 2),
    f = clamp((g - 1) * 2 - 1),
    a = 1.78 + (2.15 - 1.78) * t;
  return a + (2.9 - a) * f;
};

export class Carts {
  constructor(life) {
    this.life = life;
    // In the whole place. ?carts=2000 tries out more: the crowded test country asks for some 2000
    this.most = +new URLSearchParams(globalThis.location?.search ?? '').get('carts') || MOST;
    this.list = [];
    this.lines = new Map();
    this.queue = [];
    this.want = new Map();
    this.stats = { carts: 0, lines: 0 };
    this.taken = new Map();
    this.asking = new Map();
    this.touches = new Map();
    this.clock = 0;
  }
  // The month's traffic: circuits, and how many carts on each.
  plan() {
    const { world: w, net } = this.life,
      E = w.econ,
      D = ways(w),
      want = new Map(),
      gate = E.gate,
      by = {};
    for (const b of Object.values(w.buildings)) if (b.gone == null) ((by[b.place] ||= {})[b.kit] ||= []).push(b);
    for (const s of E.sites || [])
      if (s.plot && s.work > 0) ((by[s.place] ||= {}).site ||= []).push({ id: s.id, plot: s.plot });
    for (const p in by) for (const k in by[p]) by[p][k].sort((a, b) => hashOf(a.id) - hashOf(b.id));
    const at = (place, kits, k) => {
        for (const kit of kits) {
          const L = by[place]?.[kit]?.filter(b => kit !== 'shop' || (!b.state.empty && !b.state.shut));
          if (L?.length) return L[k % L.length];
        }
        return null;
      },
      station = by[gate]?.station?.[0],
      sums = new Map();
    for (const [k, t] of Object.entries(E.moved || {})) {
      let [a, b, g] = k.split('>');
      if (!MAKER[g] && !TAKER[g]) g = 'goods';
      const q = `${a}>${b}>${g}`;
      sums.set(q, (sums.get(q) || 0) + t);
    }
    for (const [k, t] of sums) {
      const [a, b, g] = k.split('>'),
        A = a === 'outside' ? gate : a,
        B = b === 'outside' ? gate : b,
        via = A === B ? [] : D[A]?.[B]?.via;
      if (!via) continue;
      const kinds = CARRY[g] || CARRY.goods,
        heads = t * TRIPS,
        split = Math.min(3, Math.ceil(t / 40));
      kinds.forEach(([kind, many], j) => {
        for (let i = 0; i < split; i++) {
          const from = a === 'outside' ? station : at(A, MAKER[g] || ['shop'], i),
            to = b === 'outside' ? station : at(B, TAKER[g] || ['shop'], i + j);
          if (!from || !to || from === to) continue;
          const id = `${from.plot}>${to.plot}`,
            key = `${id}>${g}>${kind}`;
          want.set(key, {
            key,
            id,
            from: from.plot,
            to: to.plot,
            via,
            good: g,
            kind,
            rate: (heads * many) / kinds.length / split + (want.get(key)?.rate || 0),
          });
        }
      });
    }
    // The town's own traffic: a tradesman's round from shop to houses and home again, in step with what the shops do.
    for (const p in w.places) {
      const shops = (by[p]?.shop || []).filter(b => !b.state.empty && !b.state.shut),
        homes = Object.values(w.buildings).filter(
          b => b.gone == null && b.place === p && b.people > 0 && b.use === 'home',
        ),
        busy = clamp(E.at?.[p]?.work ?? 1, 0.15, 1);
      if (!shops.length || homes.length < 4) continue;
      const n = Math.max(1, Math.round(shops.length * 0.16 * busy));
      for (let i = 0; i < n; i++) {
        const s = shops[(i * 7) % shops.length],
          h = [0, 1, 2].map(k => homes[Math.floor(mix(hashOf(s.id), i, k) * homes.length)]),
          key = `round>${s.id}>${i}`;
        want.set(key, {
          key,
          id: key,
          from: s.plot,
          round: h.map(b => b.plot),
          via: null,
          good: 'goods',
          kind: ['trap', 'cart', 'van', 'cart', 'trap'][i % 5],
          load: ['goods', 'coal', 'canvas', 'timber', 'goods'][i % 5],
          many: 1,
        });
      }
      // A bicycle or two, and somebody on horseback: the doctor, a farmer, a telegraph boy.
      const all = homes.reduce((q, b) => q + b.people, 0),
        extra = [...Array(Math.min(5, Math.round(all / 330)))]
          .map((_, i) => ['bicycle', i])
          .concat([...Array(Math.min(3, 1 + Math.floor(all / 700)))].map((_, i) => ['ridden', i]));
      for (const [kind, i] of extra) {
        const h = [0, 1, 2, 3].map(k => homes[Math.floor(mix(hashOf(p + kind), i, k) * homes.length)]),
          key = `${kind}>${p}>${i}`;
        want.set(key, {
          key,
          id: key,
          from: h[0].plot,
          round: h.slice(1).map(b => b.plot),
          via: null,
          good: 'goods',
          kind,
          load: 'goods',
          many: 1,
        });
      }
    }
    this.want = want;
    const hour = this.share();
    let sum = 0;
    for (const q of want.values()) {
      q.n = 0;
      const L = this.lines.get(q.id);
      q.time = L?.L
        ? L.time
        : 2 * (D && q.via ? q.via.reduce((s, r) => s + (w.roads[r]?.km || 2) * 1000, 400) / 1.12 : 500);
      if (q.many) q.n = hour > 0.3 ? q.many : 0;
      else q.n = q.rate * q.time * hour;
      sum += q.n;
    }
    const k = Math.min(1, this.most / Math.max(1, sum));
    for (const q of want.values()) {
      q.n = q.many ? q.n : Math.floor(q.n * k + 0.35 + 0.5 * mix(hashOf(q.key), 5));
      if (q.n && !this.lines.has(q.id)) {
        this.lines.set(q.id, { asked: q });
        this.queue.push(q);
      }
    }
  }
  // Carts keep the working day: from five, thickest in the morning, few after dark.
  share() {
    const h = this.life.hour;
    return h < 4
      ? 0.03
      : h < 6
        ? 0.03 + (h - 4) * 0.3
        : h < 7
          ? 0.63 + (h - 6) * 0.37
          : h < 17
            ? 1
            : h < 21
              ? 1 - (h - 17) * 0.23
              : 0.06;
  }
  // Draw one circuit's line: a few milliseconds, so one a turn.
  lay() {
    const q = this.queue.shift();
    if (!q) return false;
    const { net } = this.life,
      stops = [q.from, ...(q.round || [q.to])].map(p => this.life.spot(p)),
      legs = [],
      marks = [];
    let ok = stops.every(Boolean);
    if (ok)
      for (let i = 0; i < stops.length; i++) {
        const a = stops[i],
          b = stops[(i + 1) % stops.length],
          r =
            i === 1 && !q.round
              ? back(legs.slice())
              : [net.route(a, b, { via: q.via }), q.via && net.route(a, b)].find(r => r?.length);
        /* by the roads its trade goes by; a farm on some other road gets there by whatever road there is */ if (
          !r?.length
        ) {
          ok = false;
          break;
        }
        legs.push(...r);
        marks.push(legs.reduce((s, l) => s + Math.abs(l[1] - l[2]), 0));
      }
    if (!ok) {
      this.lines.set(q.id, { none: true });
      return true;
    }
    const yB = !q.round && this.life.yards.get(q.to),
      yA = !q.round && this.life.yards.get(q.from),
      l = new Line(net, legs, lane, {
        loop: true,
        speed,
        smooth: 6,
        ...(yA || yB ? { step: 1.25, yards: [yB], home: yA } : {}),
      }),
      old = this.lines.get(q.id),
      whole = marks.at(-1);
    if (l.L < SHORT) {
      this.lines.set(q.id, { asked: q });
      return true;
    }
    /* next door: nobody harnesses a horse for that */ const straight = s => {
      /* nobody draws up on a corner, where the kerb is somebody's wall */ for (let t = 0; t < 45; t += 3) {
        let k = 9;
        for (let d = -7; d <= 7; d += 1.5)
          k = Math.min(k, l.K[Math.max(0, Math.min(l.n - 1, Math.round((s - t + d) / l.step)))]);
        if (k > 2.6 && s - t > 9 && !l.nodes.some(n => Math.abs(n.s - s + t) < n.R + 6)) return s - t;
      }
      /* nor where another way comes in */ return s;
    };
    l.stops = q.round
      ? marks.map((m, i) => ({
          s: straight(Math.max(9, (m / whole) * l.L - 11)),
          wait: 10 + 14 * mix(hashOf(q.id), i),
        }))
      : [
          { s: yB ? l.halts[0] : Math.max(6, (l.turns[0] ?? l.L / 2) - 8), wait: yB ? 15 : 17, yard: !!yB, bays: !yB },
          { s: yA ? l.halts.at(-1) : l.L - 13, wait: yA ? 15 : 17, yard: !!yA, bays: !yA },
        ];
    let t = 0;
    for (let i = 0; i < l.n; i++) t += l.step / l.V[i] / WALK;
    l.time = t + 70;
    if (old?.L) for (const c of this.list) if (c.line === old) c.id = q.id;
    this.lines.set(q.id, l);
    this.stats.lines++;
    return true;
  }
  // A yard has been found: every circuit that ends there is laid again. Carts already out change over while nobody is
  // looking.
  relay(plot) {
    for (const q of this.want.values())
      if ((q.from === plot || q.to === plot) && this.lines.has(q.id) && !this.queue.includes(q)) this.queue.push(q);
  }
  over(c) {
    const l = this.lines.get(c.id);
    if (l === c.line || !l?.L) {
      c.id = null;
      return;
    }
    if (this.life.sees(c.x, c.y, 16)) return;
    // Both go by the same roads but for their ends: it takes up the new one where that passes it, and doesn't stir
    const ca = Math.cos(c.a),
      sa = Math.sin(c.a);
    let to = -1,
      near = 2.5;
    for (let i = 0; i < l.n - 1; i++) {
      const dx = c.x - l.X[i],
        dy = c.y - l.Y[i],
        d = dx * dx + dy * dy;
      if (d > 25) continue;
      const ux = l.X[i + 1] - l.X[i],
        uy = l.Y[i + 1] - l.Y[i],
        long = Math.hypot(ux, uy) || 1,
        on = (dx * ux + dy * uy) / long,
        side = (dy * ux - dx * uy) / long;
      if (on < -0.1 || on > long + 0.1 || (ux * ca + uy * sa) / long < 0.9 || Math.abs(side) > near) continue;
      near = Math.abs(side);
      to = l.S[i] + on;
      c.u = side;
    }
    // It was in a yard that isn't there any more: set down where it would have got to, if nobody sees it or is there
    if (to < 0) {
      to = (c.s / c.line.L) * l.L;
      const p = l.at(to, (this.o8 ||= {}));
      if (this.life.sees(p.x, p.y, 16)) return;
      for (const q of this.list) if (q !== c && Math.abs(q.x - p.x) < 11 && Math.abs(q.y - p.y) < 11) return;
      c.u = 0;
    }
    c.s = c.was = to;
    c.line = l;
    c.id = null;
    c.uWas = c.u;
    c.wait = 0;
    c.turned = false;
    const i = l.stops.findIndex(p => p.s > c.s);
    c.next = i < 0 ? 0 : i;
    const o = l.at(c.s, {});
    c.x = o.x - Math.sin(o.a) * c.u;
    c.y = o.y + Math.cos(o.a) * c.u;
    c.a = o.a;
    c.ca = Math.cos(o.a);
    c.sa = Math.sin(o.a);
    c.at = o.i;
  }
  // Bring the number on each circuit to what the month wants. now: at once, for nobody has seen anything yet.
  settle(now) {
    const have = new Map();
    for (const c of this.list) (have.get(c.key) || have.set(c.key, []).get(c.key)).push(c);
    for (const [key, L] of have) {
      const n = this.want.get(key)?.n || 0;
      L.sort((a, b) => a.i - b.i).forEach((c, i) => (c.leaving = i >= n));
    }
    for (const q of this.want.values()) {
      const l = this.lines.get(q.id);
      if (!l?.L) continue;
      const L = have.get(q.key) || [],
        used = new Set(L.map(c => c.i));
      for (let i = 0; i < q.n; i++) if (!used.has(i)) this.enter(q, l, i, now);
    }
    if (now) this.list = this.list.filter(c => !c.leaving);
  }
  enter(q, l, i, now) {
    const { life } = this,
      h = hashOf(q.key),
      r = k => mix(h, i, k),
      o = {};
    for (let t = 0; t < 6; t++) {
      const s = (((i + 0.8 * mix(h, i, 20 + t)) / Math.max(1, q.n) + r(1)) % 1) * l.L;
      l.at(s, o);
      if (
        (!now && life.sees(o.x, o.y, 12)) ||
        this.list.some(c => Math.abs(c.x - o.x) < 13 && Math.abs(c.y - o.y) < 13)
      )
        continue;
      const farm = q.good === 'grain',
        team = q.kind === 'waggon' && r(3) < 0.55 ? 2 : 1,
        paint = DRESS.paint[Math.floor(r(4) * DRESS.paint.length)];
      let next = l.stops.findIndex(p => p.s > s);
      if (next < 0) next = 0;
      this.list.push({
        key: q.key,
        i,
        line: l,
        kind: q.kind,
        team,
        s,
        v: 1,
        pace: 0.94 + 0.12 * r(12),
        ph: r(13) * 4,
        phWas: 0,
        was: s,
        u: 0,
        uWas: 0,
        odo: r(5) * 50,
        x: o.x,
        y: o.y,
        a: o.a,
        ca: Math.cos(o.a),
        sa: Math.sin(o.a),
        next,
        wait: 0,
        held: 0,
        // All that it may come to have: the step is a quarter quicker when every cart is made alike
        ...{ at: 0, id: null, leaving: false, gone: false, aside: 0, ghost: 0, squeeze: 0, late: 0, swings: false },
        ...{ pass: null, passing: 0, holds: null, asked: null, nl: null, ni: 0, ns: 0 },
        full: q.round ? true : s < l.stops[0].s,
        round: !!q.round,
        freight: FREIGHT[q.load || (farm ? 'grain' : q.good)] || 'goods',
        load: life.tint(q.kind === 'van' ? LOADS.canvas : (LOADS[q.load || (farm ? 'grain' : q.good)] ?? LOADS.goods)),
        paint: life.tint(paint),
        single: q.kind === 'bicycle' || q.kind === 'ridden',
        coats: [0, 1].map(k => life.tint(COATS.horse[Math.floor(r(6 + k) * COATS.horse.length)])),
        man: [
          life.tint(DRESS.coat[Math.floor(r(8) * DRESS.coat.length)]),
          life.tint(DRESS.trousers[Math.floor(r(9) * DRESS.trousers.length)]),
        ],
        tail:
          q.kind === 'bicycle'
            ? 1
            : HITCH[q.kind] + (q.kind === 'cart' || q.kind === 'trap' || q.kind === 'ridden' ? 1.4 : 2.1),
        nose: q.kind === 'bicycle' ? 1 : 1.8 + (team - 1) * 3.05,
        rank: mix(h, i, 11),
        bay: Math.floor(5 * r(14)),
      });
      return;
    }
  }
  // What it would like to do here, with nobody in the way.
  wish(c) {
    const P = PACES,
      base =
        c.kind === 'cart' || c.kind === 'waggon' || c.kind === 'dray'
          ? c.round
            ? P.round
            : !c.full
              ? P.empty
              : c.kind === 'dray'
                ? P.dray
                : P.loaded
          : P[c.kind],
      l = c.line,
      i = c.at || 0,
      e = l.E[i];
    let v = base * c.pace * l.V[i];
    if (e?.place) v = Math.min(v, e.w < 5.2 ? 2.7 : 3.9);
    const ahead = Math.min(l.n - 1, i + Math.ceil((c.v * 1.6) / l.step));
    for (let k = i; k <= ahead; k++) v = Math.min(v, l.K[k]);
    return v;
  }
  // Is the other side of the road free for so many metres, straight enough to see along, and wide enough?
  // ---- Taking turns at a junction. The first to arrive takes it; whoever else's way would touch his stops a length
  // short of it, never with its horse inside.
  let_(c) {
    if (c.holds?.size) {
      for (const n of c.holds) this.taken.get(n)?.delete(c);
      c.holds.clear();
    }
  }
  // Do two ways through the same junction touch? Worked out once for each pair.
  touch(l1, n1, l2, n2) {
    if (n1.a === n2.a) return false;
    const key =
      n1.n +
      ':' +
      (n1.a + n1.b < n2.a + n2.b
        ? n1.a + '>' + n1.b + '|' + n2.a + '>' + n2.b
        : n2.a + '>' + n2.b + '|' + n1.a + '>' + n1.b);
    let v = this.touches.get(key);
    if (v !== undefined) return v;
    const pts = (l, n) => {
        const o = {},
          P = [];
        for (let d = -n.R - 1; d <= n.R + 1; d += 1.1) {
          l.at((((n.s + d) % l.L) + l.L) % l.L, o);
          P.push(o.x, o.y);
        }
        return P;
      },
      A = pts(l1, n1),
      B = pts(l2, n2);
    v = false;
    for (let i = 0; i < A.length && !v; i += 2)
      for (let j = 0; j < B.length; j += 2)
        if ((A[i] - B[j]) ** 2 + (A[i + 1] - B[j + 1]) ** 2 < 4.4) {
          v = true;
          break;
        }
    this.touches.set(key, v);
    return v;
  }
  // Is there room for the whole of it beyond a junction? Whoever goes in without it stands there with his tail in
  // everybody's way.
  roomAfter(c, n) {
    const l = c.line,
      o = (this.o6 ||= {}),
      need = c.tail + c.nose + 1.5,
      from = n.s + n.R;
    for (let d = 0; d < need + 7; d += 2.5) {
      l.at((from + d) % l.L, o);
      const gx = Math.floor(o.x / 24),
        gy = Math.floor(o.y / 24);
      for (let u = -1; u < 2; u++)
        for (let v = -1; v < 2; v++)
          for (const q of this.grid.get((gx + u) * 4096 + gy + v) || [])
            if (
              q !== c &&
              !q.gang &&
              q.v < 1.1 &&
              !(q.wait > 0) &&
              d - q.tail < need &&
              Math.abs(q.x - o.x) < 2.2 &&
              Math.abs(q.y - o.y) < 2.2 &&
              Math.cos(q.a - o.a) > 0.4
            )
              return false;
    }
    return true;
  }
  // How many metres it may still go before the junction ahead. 1e9: the way is its own.
  turn(c) {
    const l = c.line,
      N = l.nodes;
    if (!N?.length) return 1e9;
    if (c.nl !== l || c.s < c.ns - 5) {
      this.let_(c);
      c.nl = l;
      c.ni = 0;
      c.asked = null;
    }
    c.ns = c.s;
    const H = (c.holds ||= new Set());
    while (c.ni < N.length && N[c.ni].s + N[c.ni].R + c.tail < c.s) {
      const n = N[c.ni].n;
      if (H.delete(n)) this.taken.get(n)?.delete(c);
      c.ni++;
    }
    if (c.wait > 0) {
      this.let_(c);
      return 1e9;
    }
    let i = c.ni,
      last = null;
    const chain = [];
    for (; i < N.length && chain.length < 4; i++) {
      const n = N[i],
        gap = n.s - n.R - c.s - c.nose;
      if (!last && gap > 5 + c.v * c.v * 0.45) break;
      if (last && n.s - n.R - last.s - last.R > c.tail + c.nose + 1) break;
      chain.push(n);
      last = n;
    }
    if (!chain.length) {
      c.asked = null;
      return 1e9;
    }
    const now = this.clock;
    let stop = null;
    for (const n of chain) {
      if (H.has(n.n)) continue;
      const T = this.taken.get(n.n) || this.taken.set(n.n, new Map()).get(n.n);
      for (const [q, m] of T) {
        if (q === c) continue;
        if (q.gone || !q.holds?.has(n.n)) {
          T.delete(q);
          continue;
        }
        if (this.touch(l, n, q.line, m)) {
          stop = n;
          break;
        }
      }
      if (stop) break;
      const Q = this.asking.get(n.n);
      if (Q)
        for (const [q, a] of Q) {
          if (q === c) continue;
          if (q.gone || now - a.seen > 1) {
            Q.delete(q);
            continue;
          }
          if (a.m.a === n.a && (q.x - c.x) * Math.cos(c.a) + (q.y - c.y) * Math.sin(c.a) > 0) {
            stop = n;
            break;
          }
          /* he stands before us and waits for it himself */ if (
            a.t < (c.asked ?? now) - 6 &&
            this.touch(l, n, q.line, a.m)
          ) {
            stop = n;
            break;
          }
        }
      if (stop) break;
    }
    if (!stop && chain.some(n => !H.has(n.n)) && !this.roomAfter(c, last)) stop = chain.find(n => !H.has(n.n));
    if (!stop) {
      for (const n of chain)
        if (!H.has(n.n)) {
          this.taken.get(n.n).set(c, n);
          H.add(n.n);
        }
      c.asked = null;
      return 1e9;
    }
    c.asked ??= now;
    for (const n of chain)
      if (!H.has(n.n))
        (this.asking.get(n.n) || this.asking.set(n.n, new Map()).get(n.n)).set(c, { t: c.asked, seen: now, m: n });
    const open = chain.find(n => !H.has(n.n));
    return Math.max(
      open.s - open.R - c.s - c.nose - 0.8,
      open === chain[0] && open.s - open.R - c.s - c.nose < -2.5 ? 2 : -1,
    );
  }
  // Turning round in the road: look both ways first. How many metres it may still go before it swings out.
  round_(c) {
    const l = c.line;
    if (c.wait > 0 || c.held > 18) return 1e9;
    let t = 1e9;
    for (const s of l.swings) {
      const d = s - c.s - c.nose;
      if (d > -1.2 && d < t) t = d;
    }
    if (t > 4 + c.v * c.v * 0.45) return 1e9;
    const o = (this.o5 ||= {});
    l.at(Math.min(l.L - 0.1, c.s + c.nose + Math.max(0, t) + 5), o);
    const gx = Math.floor(o.x / 24),
      gy = Math.floor(o.y / 24);
    for (let u = -1; u < 2; u++)
      for (let v = -1; v < 2; v++)
        for (const q of this.grid.get((gx + u) * 4096 + gy + v) || []) {
          if (q === c || q.gang || q.wait > 0) continue;
          const dx = o.x - q.x,
            dy = o.y - q.y,
            d = dx * Math.cos(q.a) + dy * Math.sin(q.a),
            side = Math.abs(dy * Math.cos(q.a) - dx * Math.sin(q.a));
          if (side > 6) continue;
          const same = Math.cos(q.a - c.a);
          if (
            d > -(q.tail + 3) &&
            d < (same > 0.4 ? 4 : 7 + q.v * 8) &&
            !(same > 0.4 && (q.x - c.x) * Math.cos(c.a) + (q.y - c.y) * Math.sin(c.a) < 0) &&
            !(q.asked != null && c.held > q.held)
          )
            return Math.max(-1, t - 0.6);
        }
    return 1e9;
  }
  // Is anybody coming the other way within so many metres?
  meeting(c, far) {
    const l = c.line,
      o = (this.o3 ||= {});
    for (let d = 4; d <= far; d += 9) {
      l.at(Math.min(l.L - 0.1, c.s + d), o);
      const gx = Math.floor(o.x / 24),
        gy = Math.floor(o.y / 24);
      for (let u = -1; u < 2; u++)
        for (let v = -1; v < 2; v++)
          for (const q of this.grid.get((gx + u) * 4096 + gy + v) || [])
            if (
              q !== c &&
              !q.gang &&
              Math.hypot(q.x - o.x, q.y - o.y) < 7 &&
              Math.cos(q.a - o.a) < -0.4 &&
              !(q.wait > 0) &&
              q.held < 6
            )
              return true;
    }
    return false;
  }
  clear(c, far) {
    const l = c.line,
      o = (this.o3 ||= {}),
      i = c.at || 0;
    if ((l.E[i]?.w ?? 7) < 5.3 || c.s + far > l.L - 12 || c.s < 12) return false;
    const to = l.stops[c.next].s - c.s;
    if (to > 0 && to < far + 14) return false;
    for (let i = c.ni || 0; i < l.nodes.length && l.nodes[i].s < c.s + far + 16; i++)
      if (l.nodes[i].s + l.nodes[i].R > c.s) return false;
    /* not into a junction */ l.at(c.s + far * 0.5, o);
    if (Math.cos(o.a - c.a) < 0.93) return false;
    for (let d = 6; d <= far + 12; d += 12) {
      l.at(c.s + d, o);
      if (Math.cos(o.a - c.a) < 0.8) return false;
      const gx = Math.floor(o.x / 24),
        gy = Math.floor(o.y / 24);
      for (let u = -1; u < 2; u++)
        for (let v = -1; v < 2; v++)
          for (const q of this.grid.get((gx + u) * 4096 + gy + v) || [])
            if (q !== c && Math.hypot(q.x - o.x, q.y - o.y) < 9 && Math.cos(q.a - o.a) < 0.3) return false;
    }
    return true;
  }
  // Round a sharp bend whoever goes before us points elsewhere, and is no crossing for all that. How many metres ahead
  // on
  // our own way is somebody who goes the same way? 0: he doesn't.
  before(c, q) {
    const l = c.line;
    if (q.line === l) {
      const d = (((q.s - c.s) % l.L) + l.L) % l.L;
      if (d < 16) return d;
    }
    const o = (this.o7 ||= {});
    for (let d = 1.5; d < 14; d += 1.5) {
      l.at(c.s + d, o);
      if ((q.x - o.x) ** 2 + (q.y - o.y) ** 2 < 1.7 && Math.cos(q.a - o.a) > 0.6) return d;
    }
    return 0;
  }
  // Where on a line there is a sharp bend within twelve metres ahead. Worked out once for each
  bends(l) {
    const B = new Uint8Array(l.n),
      far = Math.ceil(12 / l.step);
    for (let i = 0, next = -1; i < l.n; i++) {
      if (next < i) for (next = i; next < l.n && !(l.K[next] < 3); next++);
      B[i] = next <= Math.min(l.n - 1, i + far) ? 1 : 0;
    }
    return B;
  }
  // Before it leaves the kerb: is anybody beside it, or about to go by? pressed: it has waited long enough for those
  // who
  // are still to come.
  passed(c, pressed) {
    const ca = Math.cos(c.a),
      sa = Math.sin(c.a),
      gx = Math.floor(c.x / 24),
      gy = Math.floor(c.y / 24);
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const q of this.grid.get((gx + i) * 4096 + gy + j) || []) {
          if (q === c || q.gang || q.wait > 0) continue;
          const dx = q.x - c.x,
            dy = q.y - c.y,
            d = dx * ca + dy * sa,
            side = dy * ca - dx * sa,
            back = d + c.tail + q.nose + 1; // below 0: he is still behind it
          if (side > -0.3 || side < -4.2 || d > q.tail + 1 || Math.cos(q.a - c.a) < 0.6) continue;
          // One who stands right behind it is waiting for it, and not going by
          if (back > 0 ? q.v > 0.3 || side < -1.9 : !pressed && q.v > 0.3 && back > -2.5 * q.v) return true;
        }
    return false;
  }
  step(dt) {
    this.clock += dt;
    const { life } = this,
      L = this.list,
      grid = new Map(),
      o = (this.o ||= {}),
      home = life.world.places[life.place];
    for (const c of L) {
      const k = Math.floor(c.x / 24) * 4096 + Math.floor(c.y / 24);
      (grid.get(k) || grid.set(k, []).get(k)).push(c);
    }
    for (const b of life.gangs?.blocks() || []) {
      const k = Math.floor(b.x / 24) * 4096 + Math.floor(b.y / 24);
      (grid.get(k) || grid.set(k, []).get(k)).push(b);
    }
    this.grid = grid;
    for (const c of L) {
      if (c.id) this.over(c);
      c.was = c.s;
      c.uWas = c.u;
      c.phWas = c.ph;
      const l = c.line,
        stop = l.stops[c.next],
        ca = (c.ca ??= Math.cos(c.a)),
        sa = (c.sa ??= Math.sin(c.a)),
        e0 = l.E[c.at || 0],
        w = e0?.w ?? 7,
        park =
          Math.max(0, Math.min(1.35, w / 2 - 0.95 + (e0?.walk > 0.7 ? 0.5 : 0) - lane({ w }))) *
          (l.K && l.K[c.at || 0] < 2.6 ? 0.3 : 1);
      /* how far it draws in to stand: up to the kerb, a wheel over it, never into a fence */ const wish = this.wish(c);
      let v = wish,
        u = c.kind === 'bicycle' ? Math.min(0.5, park) : 0,
        near = 1e9,
        slow = null,
        ahead = 1e9,
        beside = false,
        met = 1e9,
        past = 1e9;
      near = Math.min(near, this.turn(c), this.round_(c));
      const lined = (this.lined ||= []);
      lined.length = 0;
      c.aside = Math.max(0, (c.aside || 0) - dt);
      const left = ((((stop.bays ? Math.max(4, stop.s - c.bay * 11) : stop.s) - c.s) % l.L) + l.L) % l.L;
      if (c.wait > 0) {
        c.wait -= dt;
        v = 0;
        u = stop.yard ? 0 : park;
        if (c.wait < stop.wait / 2 && !c.turned) {
          c.turned = true;
          if (!c.round) c.full = c.next === 1;
        }
        if (c.wait <= 0 && c.u > 0.3 && this.passed(c, (c.late = (c.late || 0) + dt) > 12)) c.wait = 0.01;
        if (c.wait <= 0) {
          c.late = 0;
          c.next = (c.next + 1) % l.stops.length;
          c.turned = false;
        }
      } else if (left < 14) {
        u = stop.yard ? 0 : park * clamp((14 - left) / 9);
        const there = left < 0.5 || left > l.L - 3;
        if (there && c.u < -0.3) {
          // Somebody stands there already, and it is just going round him: a place further on, or another time round.
          // Never
          // in the second row
          if (stop.bays && c.bay > 0) c.bay--;
          else {
            if (!c.round) c.full = c.next === 1;
            c.next = (c.next + 1) % l.stops.length;
          }
        } else if (there) {
          c.wait = stop.wait * (0.8 + 0.4 * c.rank);
          v = 0;
        } else v = Math.min(v, 0.25 + left * 0.35);
      }
      // Whoever is near.
      c.swings = false;
      if (c.wait <= 0) for (const s of l.swings) if (c.s + c.nose > s && c.s < s + 14) c.swings = true;
      const bend = (l.bends ||= this.bends(l))[c.at || 0];
      let block = 1e9; // what stands across its way, for one that works its way out
      const gx = Math.floor(c.x / 24),
        gy = Math.floor(c.y / 24);
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const q of grid.get((gx + i) * 4096 + gy + j) || []) {
            if (q === c) continue;
            const dx = q.x - c.x,
              dy = q.y - c.y,
              d = dx * ca + dy * sa,
              side = dy * ca - dx * sa;
            if (d < (q.gang ? -30 : -11) || d > (q.gang ? 42 : 28) || Math.abs(side) > 5) continue;
            const same = Math.cos(q.a - c.a);
            if (bend && same <= 0.4 && !q.gang) {
              const on = this.before(c, q);
              if (on) {
                const free = on - q.tail - c.nose - 0.9;
                near = Math.min(near, free);
                block = Math.min(block, free);
                continue;
              }
            }
            // Somebody turns round before us, or comes out of his yard the wrong way round: he will stand in our way
            // with
            // all his length
            if (q.swings && !c.swings && same <= 0.4 && d > 0 && d < 24 && Math.abs(side) < 3.6)
              near = Math.min(near, d - q.tail - c.nose - 0.9);
            if (q.gang) {
              /* men at work on our side: out and round them if nobody comes, else wait till they are past */ if (
                same > 0.4 &&
                c.wait <= 0 &&
                left > 6 &&
                d > -(q.nose + c.tail)
              ) {
                const free = d - q.tail - c.nose - 1.5;
                if (free < 9 && (c.aside || free < 0 || !this.meeting(c, d + q.nose + 11))) {
                  c.aside = 1;
                  u = Math.max(-(w / 2 - 1.1), w / 2 - 3.75) - lane({ w });
                  if (free < 3 && free > 0 && c.u > u + 0.3) v = Math.min(v, 0.5);
                  else v = Math.min(v, 2.2);
                } else if (free < 9) near = Math.min(near, free);
              }
              continue;
            }
            if (same > 0.4) {
              const free = d - q.tail - c.nose - 0.9;
              // Who of the two is in front? Each measures along its own way, and where two ways come together each may
              // have
              // the other before it. So both go by the same: how much further one is for the other than the other for
              // it
              const gone = d + dx * q.ca + dy * q.sa,
                first = q.wait > 0 || (Math.abs(gone) > 0.2 ? gone > 0 : q.rank < c.rank);
              if (first && Math.abs(d) <= 0.3 && Math.abs(side) < 1.5 && q.wait <= 0 && q !== c.pass) near = 0;
              if (
                q.wait > 0 &&
                c.wait <= 0 &&
                (left > 16 ||
                  (free < 0 &&
                    Math.abs(side) >
                      1.1)) /* near its own stop it doesn't set out to pass, but once alongside it goes by */ &&
                (q.gang || c.u > 1.6 || lane({ w }) + w / 2 - 1.15 + park > 1.9)
              ) {
                /* it stands at the kerb, and there is width to go round it; else wait behind */ if (
                  d > -c.tail - 1.5 &&
                  free < 9
                )
                  u = Math.min(u, Math.max(-1.25, 0.25 - lane({ w }) - 0.9));
                if (d > 0 && free < 4 && c.u > u + 0.25) v = Math.min(v, free < 1.5 ? 0.15 : 0.5);
              } else {
                if (Math.abs(side) < 2) lined.push(d, q);
                /* out to go by somebody, and the next one before him: in time to come in between the two */ if (
                  c.pass &&
                  q !== c.pass &&
                  d > 0 &&
                  side > 0.8 &&
                  side < 3.4
                )
                  near = Math.min(near, free);
                if (q === c.pass) {
                  past = d;
                  if (d < -(c.tail + (q.nose || 2) + 1.2)) c.pass = null;
                  else beside = d < q.tail + c.nose + 1.5;
                }
                if (d > 0.3 && Math.abs(side) < (q.kind === 'bicycle' ? 1.35 : 1.8) && first) {
                  near = Math.min(near, free);
                  if (!slow || d < slow.d) slow = { q, d, free };
                  if (free > -1.5) ahead = Math.min(ahead, free);
                }
              }
            } else if (same < -0.4) {
              if (d > -7 && d < 17 && w < 5.2) u = Math.max(u, 1 - lane({ w }));
              /* where two roads meet at a sharp angle each keeps to the left of its own, and both are in one place: then
               * both in to the kerb, in good time. Not in a turn: whoever waits at the corner stands there */ if (
                same < -0.95 &&
                Math.abs(side) < 1.8 &&
                d > -4 &&
                d < 24 &&
                l.K[c.at || 0] > 8 &&
                c.wait <= 0 &&
                !c.pass &&
                !c.aside
              )
                u = Math.max(u, park);
              if (c.ghost > 0 && d > 0.5 && Math.abs(side) < 1.35)
                block = Math.min(block, d - c.nose - (q.nose || 2) - 0.3);
              /* somebody is on the wrong side of the road: hold back for them */ if (
                d > 0 &&
                Math.abs(side) < 1.9 &&
                (q.pass || c.pass || q.aside)
              ) {
                met = Math.min(met, d);
                near = Math.min(near, d - c.nose - (q.nose || 2) - 2);
              }
            } else if (d > -1 && c.wait <= 0 && !(c.holds?.size && q.asked != null)) {
              // A way that crosses ours. Is any of it in the way now? Or will it be there before us? Then let it by.
              const sn = Math.sin(q.a - c.a),
                end = side - sn * q.tail;
              if (c.ghost > 0 && Math.min(side, end) < 1.35 && Math.max(side, end) > -1.35)
                block = Math.min(block, d - c.nose - 1.5);
              if (Math.min(side, end) < 1.7 && Math.max(side, end) > -1.7) {
                if (c.held < (q.rank < c.rank ? 9 : 4) || q.v > 0.2) near = Math.min(near, d - c.nose - 2.2);
              } else if (side * sn < 0 && q.v > 0.3 && c.held < 9) {
                const tq = (Math.abs(side) - 1.7) / (q.v * Math.abs(sn) + 0.01),
                  tm = (d - c.nose - 1.5) / Math.max(1, c.v);
                if (tq < 5 && tq < tm + (q.rank < c.rank ? 0.7 : -0.7) && tm < tq + 5)
                  near = Math.min(near, d - c.nose - 3.4);
              }
            }
          }
      if (c.wait <= 0 && stop.bays && left < 62 && slow && slow.free < 16 && slow.q.wait > 0 && !slow.q.gang)
        u = Math.max(u, park); // a queue at the stopping places: in to the kerb in good time, so that others can go by
      // The stopping places are taken: it draws up where the queue ends and does its business there, instead of keeping
      // the road waiting for a place further on.
      if (
        c.wait <= 0 &&
        stop.bays &&
        left > 0.5 &&
        left < 62 &&
        slow &&
        slow.free > -0.5 &&
        slow.free < 2.5 &&
        slow.q.wait > 0 &&
        !slow.q.gang &&
        !c.holds?.size &&
        c.u > -0.3 &&
        c.v < 0.6
      ) {
        c.wait = stop.wait * (0.8 + 0.4 * c.rank);
        v = 0;
      }
      let crowd = 0;
      if (
        c.wait <= 0 &&
        home &&
        c.x > home.at[0] - 20 &&
        c.y > home.at[1] - 20 &&
        c.x < home.at[0] + home.W + 20 &&
        c.y < home.at[1] + home.D + 20
      )
        for (const p of life.people?.near?.(c.x + ca * (c.nose + 1), c.y + sa * (c.nose + 1)) || []) {
          const dx = p.x - c.x,
            dy = p.y - c.y,
            d = dx * ca + dy * sa,
            side = dy * ca - dx * sa;
          if (d > 0.5 && d < c.nose + 1.4 + c.v * 1.7 && Math.abs(side - 0) < 0.95)
            near = Math.min(near, d - c.nose - 0.7);
          if (Math.abs(d) < 7 && Math.abs(side) < 4) crowd++;
        }
      if (crowd > 2) v = Math.min(v, Math.max(1.5, wish * (1 - 0.07 * (crowd - 2))));
      // Room to come in again in front of the slow one?
      let room = true;
      if (slow)
        for (let i = 0; i < lined.length; i += 2) {
          const d = lined[i],
            q = lined[i + 1];
          if (q !== slow.q && d > slow.d && d - q.tail < slow.d + (slow.q.nose || 2) + c.tail + c.nose + 5)
            room = false;
        }
      // Overtaking: a slower one ahead, and the other side free for as long as it takes. Out, past, and in again when
      // well ahead.
      if (
        !c.pass &&
        slow &&
        slow.free > 0.5 &&
        slow.free < 13 &&
        !slow.q.gang &&
        slow.q.wait <= 0 &&
        !slow.q.pass &&
        wish > slow.q.v + 0.55 &&
        slow.q.v > 0.6 &&
        room &&
        c.wait <= 0 &&
        this.clear(c, 14 + ((slow.free + slow.q.tail + c.tail + 9) / (wish - slow.q.v)) * (wish + 3))
      ) {
        c.pass = slow.q;
        c.passing = 0;
      }
      if (c.pass) {
        c.passing += dt;
        const wide = c.kind === 'bicycle' || c.pass.kind === 'bicycle' ? 1.7 : 2.45;
        u = -Math.min(wide, lane({ w }) + w / 2 - 1.15);
        if (c.pass.gone || c.wait > 0 || (past > 90 && c.passing > 2)) c.pass = null;
        else if (met < 40 && past > -2.5) {
          /* somebody is coming: fall back behind again */ v = Math.min(v, Math.max(0, c.pass.v - 1));
          near = met < c.nose + 6 ? 0 : Math.max(near, 1.2);
          if (past - c.pass.tail - c.nose > 0.8) c.pass = null;
        } else if (!beside && c.passing < 2.5 && slow?.q === c.pass && c.passing > 1 && !this.clear(c, 30))
          c.pass = null;
      }
      if (c.wait <= 0) {
        const k = Math.min(l.n - 1, (c.at || 0) + Math.ceil(3.5 / l.step));
        if (l.K[k] < 1.7 || l.K[c.at || 0] < 1.7) {
          u = 0;
          c.pass = null;
        }
      } // keep to the line round a sharp turn
      // Nothing stands for ever. After less than half a minute it works its way out, past the junction and whoever
      // waits
      // there, but not into anybody. And if that doesn't help, for two who stand nose to nose can't either of them go,
      // it
      // squeezes by after all: better that than a street full of carts behind them
      if (c.held > 25) c.ghost = 4;
      if (c.held > 33) c.squeeze = 4;
      if (c.squeeze > 0) c.squeeze -= dt;
      if (c.ghost > 0) {
        c.ghost -= dt;
        near = Math.min(Math.max(near, 3), ahead, c.squeeze > 0 || block < -1.5 ? 1e9 : block);
      }
      if (near < 11) v = Math.min(v, Math.max(0, near * 0.7));
      c.held = v < 0.1 && c.wait <= 0 ? c.held + dt : c.v > 0.5 ? Math.max(0, c.held - dt * 2) : c.held;
      c.v += clamp(v - c.v, -2.1 * dt, 0.75 * dt);
      if (c.v < 0.02) c.v = 0;
      c.s += c.v * dt;
      c.odo += c.v * dt;
      c.ph += (c.v * dt) / stride(gait(c.v));
      {
        const m = Math.min(1.05, 0.42 * c.v) * dt;
        c.u += clamp(u - c.u, -m, m);
      }
      if (c.s >= l.L) {
        c.s -= l.L;
        c.was -= l.L;
      }
      l.at(c.s, o);
      c.at = o.i;
      c.a = o.a;
      c.ca = Math.cos(o.a);
      c.sa = Math.sin(o.a);
      c.x = o.x - c.sa * c.u;
      c.y = o.y + c.ca * c.u;
      if (c.leaving && !life.sees(c.x, c.y, 14)) c.gone = true;
    }
    if (L.some(c => c.gone)) this.list = L.filter(c => !c.gone);
    this.stats.carts = this.list.length;
  }
  // Carts within some 24 m of a point.
  around(x, y) {
    const o = (this.found ||= []);
    o.length = 0;
    if (!this.grid) return o;
    const gx = Math.floor(x / 24),
      gy = Math.floor(y / 24);
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) {
        const L = this.grid.get((gx + i) * 4096 + gy + j);
        if (L) for (const c of L) if (Math.abs(c.x - x) < 16 && Math.abs(c.y - y) < 16) o.push(c);
      }
    return o;
  }
  // t: how far between the last two steps.
  draw(m, t, size, folk) {
    const { life } = this,
      p = (this.p1 ||= {}),
      q = (this.p2 ||= {}),
      spot = (c, s, o) => {
        c.line.at(s, o);
        const u = c.uWas + (c.u - c.uWas) * t;
        o.x -= Math.sin(o.a) * u;
        o.y += Math.cos(o.a) * u;
        o.g = Number.isNaN(o.z) ? life.height(o.x, o.y) : o.z;
        return o;
      };
    let n = 0;
    for (const c of this.list) {
      if (!life.sees(c.x, c.y, 13)) continue;
      n++;
      const s = c.was + (c.s - c.was) * t,
        odo = c.odo - (c.s - c.was) * (1 - t),
        g = gait(c.v),
        walk = Math.min(1, g),
        step = (c.phWas + (c.ph - c.phWas) * t) * 1.78,
        dark = life.dark > 0.35,
        horse = (at, coat) => {
          spot(c, at + 0.9, p);
          spot(c, at - 0.9, q);
          const x = (p.x + q.x) / 2,
            y = (p.y + q.y) / 2;
          life.put(
            m,
            'shire',
            x,
            y,
            (p.g + q.g) / 2,
            Math.atan2(p.y - q.y, p.x - q.x),
            step + (at - s) * 0.37,
            g,
            (p.g - q.g) / 1.8,
            c.wait > 8 && c.wait < 24 && !c.round ? 0.35 : 0,
            c.coats[coat],
            c.man[coat],
            undefined,
            size,
          );
          return [x, y];
        };
      if (c.single) {
        spot(c, s + 0.6, p);
        spot(c, s - 0.6, q);
        const x = (p.x + q.x) / 2,
          y = (p.y + q.y) / 2,
          a = Math.atan2(p.y - q.y, p.x - q.x),
          z = (p.g + q.g) / 2;
        life.put(
          m,
          c.kind,
          x,
          y,
          z,
          a,
          c.kind === 'bicycle' ? odo : step,
          c.kind === 'bicycle' ? walk : g,
          (p.g - q.g) / 1.2,
          0,
          c.kind === 'bicycle' ? c.man[0] : c.coats[0],
          c.man[1],
          undefined,
          c.kind === 'bicycle' ? 1 : size,
        );
        if (dark && c.kind === 'bicycle') life.light(m, x, y, z, a, 0.75, 0, 0.85);
        continue;
      }
      const [hx, hy] = horse(s, 0),
        ha = Math.atan2(p.y - q.y, p.x - q.x),
        hz = (p.g + q.g) / 2;
      if (c.team > 1) horse(s + 3.05, 1);
      // The vehicle hangs from its horse: its own wheels follow the line, and it points at the hitch.
      const H = HITCH[c.kind];
      spot(c, s - H, q);
      const a = Math.atan2(hy - q.y, hx - q.x),
        four = H > 3.5,
        dx = Math.cos(a),
        dy = Math.sin(a),
        at = d => (Number.isNaN(q.z) ? life.height(q.x + dx * d, q.y + dy * d) : q.z),
        g0 = at(four ? -1.3 : -0.8),
        g1 = at(four ? 1.3 : 0.8);
      if (c.line.ferry && !Number.isNaN(q.z) && c.line.E[q.i].place == null && c.line.K[q.i] < 0.71)
        life.put(m, 'raft', q.x + dx * 2, q.y + dy * 2, q.g, a, 0, 0, 0, 0, undefined, undefined, undefined, 1);
      life.put(
        m,
        c.kind,
        q.x,
        q.y,
        (g0 + g1) / 2,
        a,
        odo,
        0,
        (g1 - g0) / (four ? 2.6 : 1.6),
        0,
        c.man[0],
        c.paint,
        c.full || c.kind === 'van' || c.kind === 'dray' ? c.load : undefined,
        size,
        c.kind === 'dray' ? 'barrels' : c.full && c.kind !== 'van' && c.kind !== 'trap' ? c.freight : undefined,
      );
      if (dark) life.light(m, q.x, q.y, (g0 + g1) / 2, a, four ? 1.9 : 1.1, 0.75, 1.25);
      if (folk && (!c.full || c.round) && (c.kind === 'cart' || c.kind === 'waggon'))
        life.put(
          m,
          c.kind === 'cart' ? 'cartman' : 'waggoner',
          q.x,
          q.y,
          (g0 + g1) / 2,
          a,
          0,
          0,
          (g1 - g0) / (four ? 2.6 : 1.6),
          0,
          c.man[0],
          undefined,
          undefined,
          1,
        ); // empty, he rides home
      else if (folk && (c.kind === 'cart' || c.kind === 'waggon')) {
        const k = 1.02,
          x = hx - Math.sin(ha) * k + Math.cos(ha) * 0.5,
          y = hy + Math.cos(ha) * k + Math.sin(ha) * 0.5;
        life.man(
          m,
          'worker',
          c.i * 5 + c.key.length * 3,
          x,
          y,
          Number.isNaN(q.z) ? life.height(x, y) : hz,
          ha,
          odo * 1.07 + 3,
          walk,
          0,
          0,
        );
      }
    }
    this.stats.shown = n;
  }
}
