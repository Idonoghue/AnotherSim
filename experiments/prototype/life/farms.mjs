// Farms that stand out among their fields: labourers walk from their cottages to the yard and on to the farm's own
// fields, in by the gate; its cart goes the same way by lane and track, empty out and loaded home.
// All of it is read from the record (world.farms, plots marked far, field.gate). Where anybody is follows from the
// clock alone, and they only ever go to and fro, so nobody has to appear or vanish. A region without such farms has
// none of this.
import { Line, mix, hashOf } from './roads.mjs';
import { lane, stride, gait } from './carts.mjs';
import { HITCH, COATS, DRESS } from './models.mjs';
import { lookOf } from '../record.mjs';
const FAR = 2600,
  mid = P => P.reduce((s, q) => [s[0] + q[0] / P.length, s[1] + q[1] / P.length], [0, 0]),
  dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const inside = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])
      c = !c;
  return c;
};
// What comes home from a field on the cart, by crop and month (0 is January).
const HOME = (crop, mo) =>
  crop === 'hay'
    ? mo > 4 && mo < 8
      ? 'hay'
      : null
    : crop === 'grain'
      ? mo > 6 && mo < 9
        ? 'hay'
        : null
      : crop === 'roots'
        ? mo > 8 || mo < 2
          ? 'sacks'
          : null
        : null;

export class Farms {
  constructor(life) {
    this.life = life;
    this.list = [];
    this.o = {};
    this.q = {};
    this.stats = { farms: 0, folk: 0, carts: 0 };
  }
  // The farms round the place on show. Their ways are worked out one at a time, when somebody first looks that way.
  enter() {
    const { life } = this,
      w = life.world,
      home = w.places[life.place];
    this.list = [];
    if (!home || !w.farms) return;
    const c = [home.at[0] + home.W / 2, home.at[1] + home.D / 2],
      fields = new Map(),
      homes = new Map();
    for (const f of Object.values(w.fields))
      if (f.gone == null && f.farm && f.gate) (fields.get(f.farm) || fields.set(f.farm, []).get(f.farm)).push(f);
    for (const b of Object.values(w.buildings)) {
      const p = w.plots[b.plot];
      if (b.gone == null && p?.farm && b.people > 0) (homes.get(p.farm) || homes.set(p.farm, []).get(p.farm)).push(b);
    }
    for (const f of Object.values(w.farms)) {
      const b = w.buildings[f.building],
        p = w.plots[f.yard];
      if (!p?.far || !b || b.gone != null || b.state.shut) continue;
      const m = mid(p.poly);
      if (dist(m, c) < FAR)
        this.list.push({
          id: f.id,
          h: hashOf(f.id),
          b,
          p,
          m,
          ha: f.ha,
          fields: fields.get(f.id) || [],
          homes: homes.get(f.id) || [],
          jobs: null,
        });
    }
    this.stats.farms = this.list.length;
    const ask = this.list.filter(f => !f.way);
    if (ask.length)
      life.bench
        .ask({
          farms: ask.map(f => ({ id: f.id, poly: f.p.poly, street: f.p.street, style: lookOf(f.b), seed: f.b.seed })),
        })
        .then(
          d => {
            for (const f of this.list) ((f.way = d.ways[f.id] || null), (f.told = true));
          },
          () => {
            for (const f of this.list) f.told = true;
          },
        );
  }
  // From the lane into a plot: the yard's own cart way if it is known, else straight in by the middle of its front.
  into(p, way, deep = 5) {
    if (way?.length > 1) return way;
    let b = null;
    p.poly.forEach((a, i) => {
      if (!p.street[i]) return;
      const c = p.poly[(i + 1) % p.poly.length],
        l = dist(a, c);
      if (!b || l > b.l)
        b = { l, m: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], n: [-(c[1] - a[1]) / l, (c[0] - a[0]) / l] };
    });
    return b ? [b.m, [b.m[0] + b.n[0] * deep, b.m[1] + b.n[1] * deep]] : null;
  }
  gateOf(f) {
    const [x, y, a] = f.gate,
      s = inside(f.poly, x + Math.cos(a) * 3, y + Math.sin(a) * 3) ? 1 : -1;
    return [
      [x, y],
      [x + Math.cos(a) * 9 * s, y + Math.sin(a) * 9 * s],
    ];
  }
  // One way at a time (it yields after each), so that no frame has to wait.
  *plan(F) {
    const { life } = this,
      { net } = life,
      r = (i, k = 0) => mix(F.h, i, k),
      J = (F.jobs = []),
      yard = this.into(F.p, F.way),
      at = yard && net.near(...yard[0], { on: F.p.on });
    if (!at || at.d > 40) return;
    yield;
    const mo = Math.floor(life.season) % 12;
    const foot = (A, a, B, b, x) => {
      const legs = net.route(a, b, { walk: true });
      if (!legs) return;
      const L = new Line(net, legs, e => (r(J.length, 7) < 0.5 ? 1 : -1) * Math.max(0.35, e.w / 2 - 0.9), {
        start: A.slice().reverse(),
        end: B,
        smooth: 3,
        step: 0.8,
      });
      if (L.L < 12 || L.L > 1300) return;
      const v = 1.18 + 0.16 * r(J.length, 3),
        stay = 50 + 90 * r(J.length, 4),
        rest = 25 + 60 * r(J.length, 5);
      J.push({
        L,
        v,
        stay,
        rest,
        T: (2 * L.L) / v + stay + rest,
        ph: r(J.length, 6) * 4000,
        n: F.h + J.length * 11,
        ...x,
      });
    };
    // The nearest of its fields that a lane or a track leads to.
    const near = [];
    for (const f of F.fields
      .slice()
      .sort(
        (a, b) =>
          Math.hypot(a.gate[0] - F.m[0], a.gate[1] - F.m[1]) - Math.hypot(b.gate[0] - F.m[0], b.gate[1] - F.m[1]),
      )
      .slice(0, 9)) {
      if (near.length > 3) break;
      const g = this.gateOf(f),
        s = net.near(...g[0], {});
      if (s && s.d < 14) near.push({ f, g, s });
      yield;
    }
    let i = 0;
    for (const { f, g, s } of near) {
      foot(yard, at, g, s, {
        who: 'worker',
        work: f.crop !== 'pasture',
        tool: f.crop === 'hay' ? 'rake' : 'shovel',
        dog: f.crop === 'pasture',
      });
      if (i < 1 && F.ha > 45)
        foot(yard, at, g, s, { who: r(9) < 0.5 ? 'fieldwoman' : 'worker', work: f.crop !== 'pasture', tool: 'rake' });
      i++;
      yield;
    }
    i = 0;
    for (const b of F.homes.slice(0, 3)) {
      const p = life.world.plots[b.plot],
        A = this.into(p, null, 3),
        a = A && net.near(...A[0], { on: p.on });
      if (a && a.d < 40) {
        foot(A, a, yard, at, { who: ['worker', 'woman', 'old'][Math.floor(r(i, 21) * 3)] });
        if (r(i, 22) < 0.45) foot(A, a, yard, at, { who: r(i, 23) < 0.5 ? 'girl' : 'boy' });
      }
      i++;
      yield;
    }
    // One cart, on lanes and tracks only: the high road has its own traffic.
    yield;
    const to =
      F.ha > 30 &&
      near.find(q => {
        const legs = net.route(at, q.s, { walk: false });
        return (
          legs?.length &&
          legs.every(([e]) => e.cls === 'lane' && e.w < 5.5) &&
          legs.reduce((s, [, a, b]) => s + Math.abs(b - a), 0) > 50
        );
      });
    if (!to) return;
    const out = net.route(at, to.s, {}),
      back = out
        .slice()
        .reverse()
        .map(([e, a, b]) => [e, b, a]);
    const L = new Line(net, [...out, ...back], lane, { loop: true, smooth: 6 });
    F.cart = {
      L,
      half: L.turns[0] ?? L.L / 2,
      v: 1.7,
      stay: 45,
      T: L.L / 1.7 + 90,
      ph: r(31) * 3000,
      kind: r(32) < 0.5 ? 'cart' : 'waggon',
      load: HOME(to.f.crop, mo),
      paint: DRESS.paint[Math.floor(r(33) * DRESS.paint.length)],
      coat: COATS.horse[Math.floor(r(34) * COATS.horse.length)],
    };
  }
  draw(m, size) {
    const { life, o, q } = this,
      t = life.now,
      h = life.hour,
      day = h > 5.4 && h < Math.max(18.4, life.dusk + 0.2);
    let folk = 0,
      carts = 0,
      made = 0;
    if (!day) {
      this.stats.folk = this.stats.carts = 0;
      return;
    }
    const mo = Math.floor(life.season);
    if (this.month !== mo) {
      this.month = mo;
      for (const F of this.list) F.jobs = F.cart = F.doing = null;
    }
    for (const F of this.list) {
      if (!F.told || !life.sees(F.m[0], F.m[1], 700)) continue;
      if (!F.jobs) F.doing = this.plan(F);
      if (F.doing && !made++ && F.doing.next().done) F.doing = null;
      if (!F.jobs) continue;
      for (const j of F.jobs) {
        const u = (t + j.ph) % j.T,
          go = j.L.L / j.v,
          out = u < go,
          there = u >= go && u < go + j.stay,
          back = u >= go + j.stay && u < 2 * go + j.stay,
          s = out ? u * j.v : there ? j.L.L : back ? j.L.L - (u - go - j.stay) * j.v : 0;
        j.L.at(s, o);
        if (!life.sees(o.x, o.y, 3)) continue;
        const walk = out || back,
          busy = there && j.work,
          z = life.height(o.x, o.y),
          a = busy
            ? o.a + 0.8 * Math.sin(Math.floor((t + j.ph) / 23) * 2.1)
            : back
              ? o.a + Math.PI
              : walk || there
                ? o.a
                : o.a + Math.PI,
          k = (t + j.ph) * 0.46;
        life.man(m, j.who, j.n, o.x, o.y, z, a, busy ? k : u * j.v, walk ? 1 : 0, 0, busy ? 1 : 0, size);
        folk++;
        if (busy) life.put(m, j.tool, o.x, o.y, z, a, k, 0, 0, 1, undefined, undefined, undefined, size);
        if (j.dog && walk) {
          const X = o.x + Math.cos(a) * 1.6 - Math.sin(a) * 0.8,
            Y = o.y + Math.sin(a) * 1.6 + Math.cos(a) * 0.8;
          life.put(
            m,
            'dog',
            X,
            Y,
            life.height(X, Y),
            a,
            u * j.v * 1.02,
            1,
            0,
            0,
            life.tint(0x3a322c),
            0xff000000 | ((j.n * 7919) & 0xffffff),
            undefined,
            1,
          );
        }
      }
      const c = F.cart;
      if (!c) continue;
      const u = (t + c.ph) % c.T,
        a1 = c.half / c.v,
        s = u < a1 ? u * c.v : u < a1 + c.stay ? c.half : Math.min(c.L.L, c.half + (u - a1 - c.stay) * c.v),
        moves = u < a1 || (u > a1 + c.stay && s < c.L.L),
        H = HITCH[c.kind];
      c.L.at(s, o);
      if (!life.sees(o.x, o.y, 9)) continue;
      c.L.at(s - H, q);
      const hz = life.height(o.x, o.y),
        gz = life.height(q.x, q.y),
        a = Math.atan2(o.y - q.y, o.x - q.x),
        up = (hz - gz) / H,
        load = u > a1 + c.stay * 0.5 ? c.load : null;
      life.put(
        m,
        'shire',
        o.x,
        o.y,
        hz,
        o.a,
        s,
        moves ? gait(c.v) : 0,
        0,
        moves ? 0 : 0.3 * clamp(Math.sin(t * 0.3) * 2),
        life.tint(c.coat),
        0xff000000 | (F.h & 0xffffff),
        undefined,
        1,
      );
      life.put(
        m,
        c.kind,
        q.x,
        q.y,
        gz,
        a,
        s,
        0,
        up,
        0,
        undefined,
        life.tint(c.paint),
        load ? life.tint(0xb09c74) : undefined,
        1,
        load || undefined,
      );
      life.man(
        m,
        'worker',
        F.h + 3,
        o.x - Math.sin(o.a) * 1.05,
        o.y + Math.cos(o.a) * 1.05,
        hz,
        o.a,
        s,
        moves ? 1 : 0,
        0,
        0,
        size,
      );
      carts++;
    }
    this.stats.folk = folk;
    this.stats.carts = carts;
  }
}
