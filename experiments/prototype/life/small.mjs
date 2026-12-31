// Small things on the same clock: washing that blows, hens that scratch about, dogs, children at play, rooks at dusk,
// somebody digging where a plot has just gained something, and the goods train at Gant's End.
// Washing and hens are in the models of the homes, standing still. Near to, Life asks its worker where they are and
// lays moving ones over them; nothing is taken out, so nothing is missing without Life.
import { mix, hashOf } from './roads.mjs';
import { Track, inPoly, middle } from './track.mjs';
import { slice, mark } from './bench.mjs';
import { planOf, corners } from './doors.mjs';
import { COATS, DRESS, LOADS } from './models.mjs';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ease = x => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  HENS = [0x9a5a34, 0xd8d0c0, 0x4a3a30, 0x7a4a30],
  DOGS = [0x2a2624, 0x6a5038, 0x8a7a60, 0x4a4440],
  NEAR = 6.2; // NEAR: pixels a metre from which washing and hens are worth the trouble
const HOMES = new Set(['cottage', 'terrace', 'villa', 'shop', 'inn', 'station']);

export class Small {
  constructor(life) {
    this.life = life;
    this.yards = new Map();
    this.jobs = new Map();
    this.read = life.world.log.length;
    this.games = [];
    this.stats = { yards: 0, washing: 0, hens: 0, play: 0, train: 0 };
  }
  enter() {
    const { life } = this,
      w = life.world;
    this.yards.clear();
    this.jobs.clear();
    this.steam = null;
    this.homes = Object.values(w.buildings).filter(b => b.place === life.place && HOMES.has(b.kit) && b.gone == null);
    this.plan();
    this.train_ = this.line();
  }
  plan() {
    const { life } = this,
      w = life.world,
      p = life.place;
    if (!p) return;
    this.homes = Object.values(w.buildings).filter(b => b.place === p && HOMES.has(b.kit) && b.gone == null);
    this.tonnes = Object.values(w.econ.brought || {})
      .concat(Object.values(w.econ.sent || {}))
      .reduce((a, b) => a + b, 0);
    // Children play on open ground between the houses: plots nobody has built on, and the school's yard at break.
    const old = this.games.filter(
        g => g.place === p && w.plots[g.plot]?.building == null && life.sees(g.x, g.y, 12) && !life.fresh,
      ),
      sites = new Set((w.econ.sites || []).map(s => s.plot)),
      free = Object.values(w.plots)
        .filter(
          q => q.place === p && !q.building && q.gone == null && !q.rough && !sites.has(q.id) && q.use !== 'works',
        )
        .map(q => ({ q, k: mix(hashOf(q.id), 3), m: middle(q.poly) }))
        .filter(o => inPoly(o.q.poly, ...o.m))
        .sort((a, b) => a.k - b.k),
      people = life.people.people || 0;
    this.games = old;
    for (const f of free) {
      if (this.games.length >= Math.min(6, 1 + people / 300)) break;
      if (this.games.some(g => g.plot === f.q.id) || (life.sees(...f.m, 10) && !life.fresh)) continue;
      const R = Math.min(
        ...f.q.poly.map((a, i, P) => {
          const b = P[(i + 1) % P.length],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return Math.abs((b[0] - a[0]) * (a[1] - f.m[1]) - (a[0] - f.m[0]) * (b[1] - a[1])) / l;
        }),
      );
      if (R > 4)
        this.games.push({ place: p, plot: f.q.id, x: f.m[0], y: f.m[1], R: Math.min(R - 1.2, 6), h: hashOf(f.q.id) });
    }
  }
  // A plot that has just gained a shed, a bed or a fence: somebody is still at it, for a month.
  watch() {
    const { life } = this,
      w = life.world,
      L = w.log;
    for (; this.read < L.length; this.read++) {
      const e = L[this.read];
      if (e.type !== 'altered') continue;
      const b = w.buildings[e.id];
      if (
        !b ||
        b.place !== life.place ||
        !HOMES.has(b.kit) ||
        !(b.people > 0) ||
        !(b.state.settled > 0) ||
        b.state.settled > 12
      )
        continue;
      if (!this.jobs.has(b.id)) this.jobs.set(b.id, { t: w.t, h: hashOf(b.id) });
      else this.jobs.get(b.id).t = w.t;
    }
    for (const [id, j] of this.jobs) if (w.t - j.t > 1 && !(j.x && life.sees(j.x, j.y, 5))) this.jobs.delete(id);
  }
  // One home at a time, the nearest in view.
  tend(s, ppm) {
    const { life } = this,
      w = life.world;
    if (ppm < NEAR || life.bench.busy || life.bench.dead) return;
    const now = performance.now();
    if (now < (this.next || 0)) return;
    this.next = now + 60;
    let pick = null,
      bd = 1e9;
    for (const b of this.homes) {
      const it = life.town.items.get(b.id);
      if (!it || it.F === undefined) continue;
      const x = (it.lo[0] + it.hi[0]) / 2 + life.ox,
        y = (it.lo[1] + it.hi[1]) / 2 + life.oy,
        d = Math.hypot(x - life.eye.x, y - life.eye.y);
      if (d > bd || !life.sees(x, y, 12)) continue;
      if (this.yards.get(b.id)?.mark === mark(b)) continue;
      bd = d;
      pick = b;
    }
    if (!pick) return;
    const b = pick,
      k = mark(b),
      place = life.place;
    life.bench.ask({ ...slice(w, s, b), notes: true }).then(
      d => {
        if (life.place === place)
          this.yards.set(b.id, { mark: k, ...d.yard, ox: s.at[0], oy: s.at[1], h: hashOf(b.id) });
      },
      () => this.yards.set(b.id, { mark: k, washing: [], hens: [], h: 0 }),
    );
    if (this.yards.size > 400) this.yards.clear();
  }
  draw(m, s, ppm, size) {
    const { life } = this,
      t = life.now,
      h = life.hour,
      S = this.stats;
    S.washing = S.hens = S.play = 0;
    this.watch();
    this.tend(s, ppm);
    const wet = h < 7 || h > 19.5;
    if (ppm > NEAR - 0.4)
      for (const [id, Y] of this.yards) {
        const it = life.town.items.get(id);
        if (!it || !life.sees((it.lo[0] + it.hi[0]) / 2 + Y.ox, (it.lo[1] + it.hi[1]) / 2 + Y.oy, 14)) continue;
        for (const [x, y, z, w, hi, a, c] of Y.washing) {
          life.put(
            m,
            'cloth',
            x + Y.ox,
            y + Y.oy,
            z - 0.02,
            a,
            w * 1.06,
            hi * 1.05,
            0,
            0,
            life.tone(c),
            undefined,
            undefined,
            1,
          );
          S.washing++;
        }
        if (!wet)
          for (const [x, y, n] of Y.hens) {
            this.hens(m, x + Y.ox, y + Y.oy, Math.min(5, n), 1.5, Y.h, t);
            S.hens += n;
          }
      }
    if (ppm > 3 && !wet)
      for (const [id, W] of life.works.have)
        if (W.b.kit === 'farmyard' && W.groups?.hands) {
          const e = W.groups.hands[0];
          if (life.sees(e.x, e.y, 8)) this.hens(m, e.x + 3, e.y + 1, 9, 3.4, hashOf(id), t);
        }
    // Children
    const free = (h > 16.1 && h < 20.3) || (h > 12 && h < 13.2),
      small = h > 9 && h < Math.min(20, life.dusk + 0.3);
    if (ppm > 2.2 && small)
      for (const g of this.games) if (life.sees(g.x, g.y, 9)) S.play += this.play(m, g, free ? 7 : 3, t, size);
    if (ppm > 3 && h > 8 && h < 19) for (const [id, j] of this.jobs) this.dig(m, id, j, t, size);
    {
      const set = life.dusk;
      if (h > set - 1.7 && h < set + 0.35) this.rooks(m, t, Math.max(1.35, Math.min(4, 9 / ppm)));
    }
    this.train(m, t, s);
  }
  // A few steps, a stop, a peck. Each keeps within r metres of the middle of the flock.
  hens(m, x, y, n, r, h, t) {
    const { life } = this;
    for (let i = 0; i < n; i++) {
      const q = k => mix(h, i, k),
        T = t / (3.4 + 2.6 * q(1)) + q(2) * 9,
        k = Math.floor(T),
        u = T - k,
        at = k => [x + (q(k * 2 + 11) - 0.5) * 2 * r, y + (q(k * 2 + 12) - 0.5) * 2 * r],
        [ax, ay] = at(k - 1),
        [bx, by] = at(k),
        d = Math.hypot(bx - ax, by - ay),
        f = ease(u * 1.9),
        go = u < 0.52,
        X = ax + (bx - ax) * f,
        Y = ay + (by - ay) * f;
      life.put(
        m,
        'hen',
        X,
        Y,
        life.height(X, Y),
        Math.atan2(by - ay, bx - ax),
        d * f + k * 0.7,
        go ? 1 : 0,
        0,
        go ? 0 : clamp(Math.sin(t * 5 + i * 2.3) * 2),
        life.tint(HENS[(h + i) & 3]),
        undefined,
        undefined,
        1.05,
      );
    }
  }
  // Tag, or a ring that goes round, turn about.
  play(m, g, n, t, size) {
    const { life } = this,
      ring = Math.floor(t / 70 + mix(g.h, 1) * 5) % 2 === 0 && n > 5;
    for (let i = 0; i < n; i++) {
      const q = k => mix(g.h, i, k),
        at = t => {
          if (ring) {
            const a = (i / n) * 6.283 + t * 0.55 * (Math.floor(t / 35) % 2 ? 1 : 1);
            return [g.x + Math.cos(a) * 1.7, g.y + Math.sin(a) * 1.7];
          }
          const w = 0.32 + 0.16 * q(1);
          return [
            g.x + g.R * 0.62 * Math.sin(t * w + q(2) * 6) + g.R * 0.3 * Math.sin(t * w * 2.3 + q(3) * 6),
            g.y + g.R * 0.62 * Math.cos(t * w * 0.87 + q(4) * 6) + g.R * 0.3 * Math.cos(t * w * 1.9 + q(5) * 6),
          ];
        },
        [x, y] = at(t),
        [x1, y1] = at(t + 0.12),
        v = Math.hypot(x1 - x, y1 - y) / 0.12,
        girl = q(6) < 0.5;
      life.man(
        m,
        girl ? 'girl' : ring ? 'boy' : 'child',
        g.h + i * 3,
        x,
        y,
        life.height(x, y),
        Math.atan2(y1 - y, x1 - x),
        t * (ring ? 0.94 : 1.35) + q(7) * 5,
        clamp(v / 0.8),
        0,
        0,
        size,
      );
    }
    return n;
  }
  // Somewhere clear behind the house, a man digs or drives a post, and somebody looks on now and then.
  dig(m, id, j, t, size) {
    const { life } = this,
      w = life.world,
      b = w.buildings[id],
      it = life.town.items.get(id);
    if (!b || b.gone != null || !(b.people > 0) || !it) return;
    if (j.x === undefined) {
      const P = w.plots[b.plot].poly.map(([x, y]) => [x - life.ox, y - life.oy]),
        M = planOf(corners(it.full), P),
        X = P.map(p => p[0]),
        Y = P.map(p => p[1]);
      j.x = null;
      let best = -1;
      for (let i = 0; i < 90; i++) {
        const x = Math.min(...X) + mix(j.h, i, 1) * (Math.max(...X) - Math.min(...X)),
          y = Math.min(...Y) + mix(j.h, i, 2) * (Math.max(...Y) - Math.min(...Y));
        if (!inPoly(P, x, y)) continue;
        let r = 0;
        while (
          r < 3 &&
          ![0, 1, 2, 3, 4, 5, 6, 7].some(k => {
            const X = x + Math.cos(k * 0.785) * (r + 0.3),
              Y = y + Math.sin(k * 0.785) * (r + 0.3);
            return M.at(X, Y) || !inPoly(P, X, Y);
          })
        )
          r += 0.3;
        if (r > best && r > 0.5) {
          best = r;
          j.x = x + life.ox;
          j.y = y + life.oy;
        }
      }
    }
    if (j.x === null || !life.sees(j.x, j.y, 4)) return;
    const u = (t / 28 + mix(j.h, 5)) % 1,
      busy = u < 0.8,
      a = mix(j.h, 6) * 6.28,
      k = t * 0.46,
      z = life.height(j.x, j.y);
    life.man(m, 'worker', j.h, j.x, j.y, z, a, busy ? k : 0, 0, 0, busy ? 1 : 0, size);
    if (busy) life.put(m, 'shovel', j.x, j.y, z, a, k, 0, 0, 1, undefined, undefined, undefined, size);
  }
  // Rooks come home: a loose flock in wide, slow rings that drift over the place.
  rooks(m, t, size) {
    // never less than some 8 pixels from wing to wing, or a flock at dusk is only dust
    const { life } = this,
      p = life.world.places[life.place];
    if (!p) return;
    const c = [p.at[0] + p.W / 2, p.at[1] + p.D / 2],
      ink = life.tint(0x1c1c20);
    for (let i = 0; i < 46; i++) {
      const q = k => mix(77, i, k),
        g = i < 28 ? 0 : 1,
        w = 0.052 - 0.008 * g,
        a = t * w + g * 2.6 + q(1) * 0.55,
        R = 135 + 60 * g + 34 * (q(2) - 0.5) + 22 * Math.sin(t * 0.07 + g * 2),
        x = c[0] + 90 * Math.sin(t * 0.011 + g) + Math.cos(a) * R * 1.35,
        y = c[1] + 70 * Math.cos(t * 0.013 + g) + Math.sin(a) * R;
      if (!life.sees(x, y, 45)) continue;
      life.put(
        m,
        'bird',
        x,
        y,
        life.height(x, y) + 30 + 13 * q(3) + 4 * Math.sin(t * 0.4 + i),
        Math.atan2(Math.cos(a) * R, -Math.sin(a) * R * 1.35),
        0,
        0,
        0,
        0,
        ink,
        undefined,
        undefined,
        size,
      );
    }
  }

  // ---- The train. As often as the region's trade by rail asks for: every ton that came in or went out went through
  // this yard.
  line() {
    const { life } = this,
      w = life.world,
      q = Object.values(w.things || {}).find(q => q.kind === 'railway' && q.gone == null && q.place === life.place);
    if (!q) return null;
    const b = Object.values(w.buildings).find(b => b.kit === 'station' && b.place === life.place && b.gone == null);
    if (!b) return null;
    const P = q.pts,
      T = new Track(P, { step: 4, smooth: 1 }),
      m = middle(w.plots[b.plot].poly);
    let s0 = 0,
      d = 1e9;
    const o = {};
    for (let s = 0; s < T.L; s += 2) {
      T.at(s, o);
      const e = Math.hypot(o.x - m[0], o.y - m[1]);
      if (e < d) {
        d = e;
        s0 = s;
      }
    }
    return { T, stop: Math.max(4, s0 - 18), b, far: T.L };
  }
  train(m, t, s) {
    const R = this.train_,
      { life } = this;
    this.stats.train = 0;
    if (!R) return;
    const steam = on => {
      const it = life.town.items.get(R.b.id);
      if (!it?.smoke) return;
      if (this.steam && this.steam.it !== it) this.steam = null;
      if (on) {
        if (!this.steam) {
          this.steam = { it, e: [0, 0, 0, 0, 1] };
          it.smoke.push(this.steam.e);
        }
        this.steam.e.splice(0, 4, ...on);
      } else if (this.steam) {
        const k = it.smoke.indexOf(this.steam.e);
        if (k >= 0) it.smoke.splice(k, 1);
        this.steam = null;
      }
    };
    const stay = 75,
      V = 7.5,
      run = R.far - R.stop + 60,
      slow = 90,
      time = d => (d > slow ? (d - slow) / V + slow / (V * 0.5) : 0),
      go = run > slow ? (run - slow) / V + (2 * slow) / V : (2 * run) / V,
      beat = Math.max(2 * go + stay + 20, clamp(130000 / Math.max(40, this.tonnes || 0), 150, 1500)),
      u = (t + 40) % beat;
    if (!(this.tonnes > 1) || u > 2 * go + stay) return steam(null);
    // It comes in, slows down over the last 90 m, stands, and is pushed out the way it came.
    const left = x => {
        const c = (run - slow) / V;
        return x < c ? run - x * V : Math.max(0, slow * (1 - Math.min(1, (x - c) / ((2 * slow) / V))) ** 2);
      },
      back = u > go + stay,
      d = u < go ? left(u) : back ? left(2 * go + stay - u) : 0,
      at = R.stop + d,
      o = (this.o ||= {}),
      q = (this.q ||= {}),
      cars = 5 + Math.min(5, Math.round((this.tonnes || 0) / 220)),
      G = (this.kinds ||= Array.from({ length: 12 }, (_, i) => mix(life.world.seed, i, 4)));
    let e = 0;
    const put = (k, half, B, C, roll) => {
      const c = at + e + half;
      e += half * 2 + 0.7;
      if (c + half > R.far + 30) return;
      R.T.at(Math.min(R.far, c - half * 0.6), o);
      R.T.at(Math.min(R.far, c + half * 0.6), q);
      const x = (o.x + q.x) / 2,
        y = (o.y + q.y) / 2;
      if (c > R.far || !life.sees(x, y, 9)) return;
      const z = life.height(x, y) + 0.26,
        a = Math.atan2(o.y - q.y, o.x - q.x);
      life.put(m, k, x, y, z, a, -d, 0, 0, 0, undefined, B, C, 1);
      this.stats.train++;
      return [x, y, z, a];
    };
    const eng = put('loco', 3.9);
    put('tender', 2.4);
    for (let i = 0; i < cars; i++)
      G[i] < 0.55
        ? put(
            'truck',
            2.6,
            life.tint([0x6c3c30, 0x4c4a46, 0x54605a, 0x705a3c][i & 3]),
            G[i] < 0.3 ? life.tint(LOADS.coal) : G[i] < 0.4 ? life.tint(LOADS.grain) : undefined,
          )
        : put('goodsvan', 2.7, life.tint([0x6a4a38, 0x7a5a48, 0x5a5650][i % 3]));
    put('coach', 5.3, life.tint(0x5a2a24));
    const still = u > go - 2 && !back,
      much = still ? 0.55 * ease((u - go + 2) / 6) * ease((go + stay - u) / 6) : 0;
    steam(
      eng && much > 0.03
        ? [
            eng[0] + Math.cos(eng[3]) * 2.65 - life.ox,
            eng[1] + Math.sin(eng[3]) * 2.65 - life.oy,
            eng[2] + 3.8 - life.town.items.get(R.b.id).F,
            much,
          ]
        : null,
    );
  }
}
export { DOGS };
