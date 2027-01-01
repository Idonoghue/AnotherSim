// People out of doors in the place on show. They come out of real homes and go to real work, shops, school, church, inn
// and station, and home again, by the footways.
// How many, and where to, follows the hour, `building.people`, `firm.hands` and how much work there is. Everybody
// appears and vanishes through a door.
// Steps of a fifth of a second, like the carts. They walk at about 1.3 m/s, keep left, step round each other, and wait
// at the kerb for a cart.
import { Line, mix } from './roads.mjs';
import { dress } from './folk.mjs';
import { DOGS } from './small.mjs';
import { Market } from './market.mjs';
import { rng } from '../../buildings/core.mjs';
const MOST = 230,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  pick = (r, L) => L[Math.floor(r() * L.length)];
const bump = (h, at, wide) => {
    let d = Math.abs(h - at);
    d = Math.min(d, 24 - d);
    return Math.max(0, 1 - d / wide);
  },
  between = (h, a, b, soft = 0.5) => clamp((h - a) / soft + 0.5) * clamp((b - h) / soft + 0.5);
// The share of a place's people on the street at an hour, by what they are about. work and home: to and from it.
// dusk: when the sun goes down. Shops shut then, or at half past six in summer; the inns fill, and empty again at
// closing time.
export const CLOSING = 22;
export const errands = (h, dusk = 18.5) => ({
  work: 0.11 * bump(h, 6, 1.1) + 0.02 * bump(h, 13, 0.7),
  home: 0.1 * bump(h, 18, 1.2) + 0.025 * bump(h, 12, 0.7),
  school: 0.075 * bump(h, 8.9, 0.7) + 0.02 * bump(h, 13.4, 0.4),
  schoolhome: 0.075 * bump(h, 16, 0.7) + 0.02 * bump(h, 12.1, 0.4),
  shop: 0.042 * between(h, 8.3, Math.min(18.5, dusk + 0.1), 1.2),
  stroll: 0.012 * between(h, 9, 20, 2) + 0.012 * bump(h, 19.5, 2),
  inn: 0.042 * between(h, Math.max(17.8, Math.min(19, dusk)), CLOSING - 0.3, 1),
  closing: 0.05 * bump(h, CLOSING + 0.25, 0.75),
  station: 0.004 * between(h, 7, 20, 1),
  late: 0.0025,
});
// Metres from the middle of the road: on the footway, clear of the lamps along its kerb and of the walls behind it, or
// along the edge of a lane.
const beat = e =>
    e.walk > 0.7 ? e.w / 2 + Math.min(e.walk - 0.62, Math.max(0.6, e.walk * 0.5)) : Math.max(0.5, e.w / 2 - 0.95),
  OUT = 0.1; // OUT: how much nearer the wall anybody may step

export class People {
  constructor(life) {
    this.life = life;
    this.list = [];
    this.idlers = [];
    this.r = rng(life.world.seed * 77 + 5);
    this.grid = new Map();
    this.homes = [];
    this.stats = { out: 0, shown: 0, waits: 0 };
    this.n = 0;
    this.market = new Market(life);
  }
  enter(place) {
    this.place = place;
    this.list = [];
    this.idlers = [];
    this.r = rng(this.life.world.seed * 77 + place.length * 13 + place.charCodeAt(0));
    this.market.enter(place);
    this.plan();
    this.fresh = true;
  }
  // Who lives where, and where they could be going. Made again each month.
  plan() {
    const { world: w } = this.life,
      p = this.place;
    if (!p) return;
    const B = Object.values(w.buildings).filter(
        b => b.place === p && b.gone == null && !w.plots[b.plot]?.far,
      ) /* whoever lives far out belongs to farms.mjs */,
      here = [];
    let all = 0;
    for (const b of B)
      if (b.people > 0) {
        all += b.people;
        here.push([all, b]);
      }
    this.homes = here;
    this.people = all;
    const E = w.econ.at?.[p] || {},
      open = b => !b.state.empty && !b.state.shut,
      work = [];
    let hands = 0;
    for (const f of Object.values(w.firms))
      if (f.open && f.place === p && f.building && w.buildings[f.building]) {
        const farm =
          w.buildings[f.building].kit === 'farmyard' ? B.filter(b => b.kit === 'farmyard') : [w.buildings[f.building]];
        for (const b of farm) work.push([(hands += (f.hands * (b.state.work ?? 1)) / farm.length), b]);
      }
    const shops = B.filter(b => b.kit === 'shop' && open(b));
    for (const b of shops) work.push([(hands += 1.2), b]);
    this.idle = clamp((E.idle || 0) / Math.max(1, E.want || all * 0.42));
    this.jobs = hands;
    const kind = k => B.filter(b => b.kit === k && open(b));
    this.to = {
      work,
      shop: shops,
      school: kind('school'),
      inn: kind('inn'),
      church: kind('church'),
      station: kind('station'),
      home: here,
    };
    this.work = clamp(hands / Math.max(1, all * 0.42));
    this.corners = null;
    this.market.fill();
  }
  // How many should be out just now.
  aim() {
    const e = errands(this.life.hour, this.life.dusk),
      o = {};
    let n = 0;
    for (const k in e) {
      let v = e[k] * this.people;
      if (k === 'work' || k === 'home') v *= 0.25 + 0.75 * this.work;
      if (k === 'shop' || k === 'inn' || k === 'closing') v *= 1 - 0.75 * this.idle;
      if (k === 'stroll') v *= 1 + 2 * this.idle;
      if (
        ((k === 'school' || k === 'schoolhome') && !this.to.school.length) ||
        ((k === 'inn' || k === 'closing') && !this.to.inn.length && !this.to.shop.length) ||
        (k === 'station' && !this.to.station.length)
      )
        v = 0;
      o[k] = v;
      n += v;
    }
    const k = Math.min(1, MOST / Math.max(1, n));
    return { o, n: n * k };
  }
  house() {
    const x = this.r() * this.people;
    return (this.homes.find(q => q[0] >= x) || this.homes[0])?.[1];
  }
  nearest(L, b, n = 3) {
    const w = this.life.world,
      at = q => w.plots[q.plot].poly[0],
      p = at(b);
    return pick(
      this.r,
      L.slice()
        .sort((x, y) => Math.hypot(at(x)[0] - p[0], at(x)[1] - p[1]) - Math.hypot(at(y)[0] - p[0], at(y)[1] - p[1]))
        .slice(0, n),
    );
  }
  // One more person sets out. early: put them somewhere along the way, for a street that is first looked at.
  send(early) {
    const { r, life, to } = this,
      { o } = this.want;
    if (!this.homes.length) return false;
    let sum = 0;
    for (const k in o) sum += o[k];
    let x = r() * sum,
      what = 'stroll';
    for (const k in o)
      if ((x -= o[k]) <= 0) {
        what = k;
        break;
      }
    const home = this.house(),
      job = () => {
        const L = to.work,
          y = r() * (L.at(-1)?.[0] || 0);
        return L.find(q => q[0] >= y)?.[1];
      };
    let a = home,
      b,
      who;
    if (what === 'work') {
      b = job();
      who = r() < 0.24 ? 'lady' : 'man';
    } else if (what === 'home') {
      a = job();
      b = home;
      who = r() < 0.24 ? 'lady' : 'man';
    } else if (what === 'school') {
      b = this.nearest(to.school, home, 1);
      who = r() < 0.5 ? 'girl' : 'boy';
    } else if (what === 'schoolhome') {
      a = this.nearest(to.school, home, 1);
      b = home;
      who = r() < 0.5 ? 'girl' : 'boy';
    } else if (what === 'shop') {
      b = to.shop.length ? (r() < 0.7 ? this.nearest(to.shop, home, 5) : pick(r, to.shop)) : null;
      who = r() < 0.72 ? 'woman' : r() < 0.5 ? 'gent' : 'old';
      if (r() < 0.45) [a, b] = [b, a];
    } else if (what === 'inn' || what === 'closing') {
      b = to.inn.length ? pick(r, to.inn) : pick(r, to.shop);
      who = r() < 0.85 ? 'man' : 'gent';
      if (what === 'closing' || r() < 0.15) [a, b] = [b, a];
    } else if (what === 'station') {
      b = pick(r, to.station);
      who = r() < 0.5 ? 'gent' : 'lady';
      if (r() < 0.5) [a, b] = [b, a];
    } else {
      b = this.house();
      who = pick(r, ['man', 'lady', 'gent', 'old', 'woman']);
    }
    if (!a || !b || a === b) return false;
    const A = life.door(a),
      B = life.door(b);
    if (!A || !B) return false;
    const line = this.path(A, B);
    if (!line || line.L > 1500) return false;
    const child = who === 'girl' || who === 'boy',
      old = who === 'old',
      women = who === 'woman' || who === 'lady' || who === 'girl',
      n = child && r() < 0.5 ? 2 : who === 'lady' && r() < 0.25 ? 2 : 1,
      s0 = early ? r() * line.L * 0.96 : 0;
    if (early) {
      const q = line.at(s0, {});
      if (this.near(q.x, q.y).some(p => Math.hypot(p.x - q.x, p.y - q.y) < 1.2)) return false;
    }
    for (let i = 0; i < n; i++) {
      this.list.push({
        id: ++this.n,
        tipsy: what === 'closing' ? 0.3 + 0.5 * r() : 0,
        line,
        mate: i ? this.list.at(-1) : null,
        s: Math.max(0, s0 - i * 0.66),
        was: Math.max(0, s0 - i * 0.66),
        u: 0,
        uWas: 0,
        v: 0,
        pace: (old ? 0.95 : child ? 1.3 : 1.3) * (0.93 + 0.14 * mix(this.n, 3)),
        child,
        ...dress(life, who, r),
        odo: r() * 9,
        side: (n > 1 ? (i ? 0.34 : -0.34) : 0) + 0.16 * (mix(this.n, 9) - 0.5),
        x: 0,
        y: 0,
        a: 0,
        held: 0,
      });
      const p = this.list.at(-1);
      this.place_(p);
    }
    return true;
  }
  // A shopper for the market: from home, round the stalls, and home. A few are out-of-town people who come and go by
  // the station road; they start from some other house all the same.
  shop(early) {
    const { r, life } = this,
      a = this.house(),
      b = r() < 0.85 ? a : this.house(),
      A = a && life.door(a),
      B = b && life.door(b);
    if (!A || !B) return false;
    const L = this.market.errand(r, A, B);
    if (!L) return false;
    const women = r() < 0.68,
      n = r() < 0.18 ? 2 : 1,
      line = L[0],
      s0 = early ? (r() < 0.8 ? line.lane + r() * (line.L - line.lane) : r() * line.lane) : 0;
    for (let i = 0; i < n; i++) {
      const child = i && r() < 0.7,
        w = women ? !(child && r() < 0.5) : child && r() < 0.5;
      this.list.push({
        id: ++this.n,
        buys: true,
        line,
        then: L[1],
        stop: line.stops.findIndex(q => q.s > s0),
        wait: 0,
        s: s0,
        was: s0,
        u: 0,
        uWas: 0,
        v: 0,
        pace: 1.2 * (0.9 + 0.2 * r()),
        child,
        ...dress(
          life,
          w
            ? child
              ? 'girl'
              : r() < 0.7
                ? 'woman'
                : 'lady'
            : child
              ? 'boy'
              : r() < 0.75
                ? 'man'
                : r() < 0.6
                  ? 'gent'
                  : 'old',
          r,
        ),
        odo: r() * 9,
        side: n > 1 ? (i ? 0.36 : -0.36) : (r() - 0.5) * 0.3,
        x: 0,
        y: 0,
        a: 0,
        held: 0,
      });
      this.place_(this.list.at(-1));
      if (this.list.at(-1).stop < 0) this.list.at(-1).stop = 99;
    }
    return true;
  }
  // Out of one door, along the footways, in at another. The side walked on is the side of the first door; the road is
  // crossed at the end if need be.
  path(A, B, smooth = 2) {
    const { net } = this.life,
      legs = net.route(A.spot, B.spot, { walk: true });
    if (!legs?.length || (legs.length < 2 && Math.abs(legs[0][2] - legs[0][1]) < 0.5)) return null;
    /* two doors on one spot: nothing to walk */ const [e, a, b] = legs[0],
      dir = b >= a ? 1 : -1,
      side = A.spot.side * dir;
    const l = new Line(net, legs, e => side * beat(e), {
        start: A.path.slice().reverse(),
        end: B.path,
        smooth,
        step: 0.6,
      }),
      long = P => P.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0), 0);
    l.side = side;
    l.from = long(A.path) + 1;
    l.to = l.L - long(B.path) - 1;
    return l;
  }
  place_(p) {
    const o = p.line.at(p.s, (this.o ||= {}));
    p.i = o.i;
    p.a = o.a;
    p.x = o.x - Math.sin(o.a) * p.u;
    p.y = o.y + Math.cos(o.a) * p.u;
    p.z = o.z;
    p.px ??= p.x;
    p.py ??= p.y;
  }
  near(x, y) {
    const o = (this.found ||= []);
    o.length = 0;
    const i = Math.floor(x / 4),
      j = Math.floor(y / 4);
    for (let u = -1; u < 2; u++)
      for (let v = -1; v < 2; v++) {
        const L = this.grid.get((i + u) * 8192 + j + v);
        if (L) for (const p of L) o.push(p);
      }
    return o;
  }
  // Bring the numbers up. A street that is looked at for the first time is filled a few at a time, frame by frame, also
  // in a pause.
  muster(early) {
    const { life } = this;
    if (!this.place) return 0;
    this.want = this.aim();
    const buyers = Math.round(this.market.aim(this.idle)),
      need = Math.round(this.want.n) + buyers;
    let buying = 0;
    for (const p of this.list) if (p.buys) buying++;
    const one = early =>
      buying < buyers * Math.min(1, (this.list.length + 1) / Math.max(1, need) + 0.1) && this.shop(early)
        ? (buying++, true)
        : this.send(early);
    if (early) {
      const t = performance.now();
      let k = 0;
      while (this.list.length < need && k++ < 600 && performance.now() - t < 4) one(true);
      this.tries = (this.tries || 0) + 1;
      if ((this.list.length >= need || this.tries > 240) && (!this.market.b || this.market.plan || this.tries > 240)) {
        this.fresh = false;
        this.tries = 0;
      }
    } else if (this.list.length < need && life.r() < 0.8) one(false);
    return need;
  }
  step(dt) {
    const { life } = this;
    if (!this.place) return;
    const need = this.muster(false);
    if (!this.corners) this.stand();
    if (this.atInn !== (life.hour > Math.max(17.8, life.dusk - 0.3) && life.hour < CLOSING + 0.3)) this.outside();
    const g = this.grid;
    g.clear();
    for (const p of this.list) {
      const k = Math.floor(p.x / 4) * 8192 + Math.floor(p.y / 4);
      (g.get(k) || g.set(k, []).get(k)).push(p);
    }
    for (const p of this.idlers) {
      const k = Math.floor(p.x / 4) * 8192 + Math.floor(p.y / 4);
      (g.get(k) || g.set(k, []).get(k)).push(p);
    }
    for (const p of this.light(life.now)) {
      const k = Math.floor(p.x / 4) * 8192 + Math.floor(p.y / 4);
      (g.get(k) || g.set(k, []).get(k)).push(p);
    }
    for (const p of this.list) {
      p.was = p.s;
      p.uWas = p.u;
      p.px = p.x;
      p.py = p.y;
      const ca = Math.cos(p.a),
        sa = Math.sin(p.a),
        end = Math.min(p.s, p.line.L - p.s),
        inLane = p.s > (p.line.lane ?? 1e9),
        free = inLane
          ? clamp((Math.min(p.s - p.line.lane, p.line.L - p.s) - 3) / 7)
          : clamp(Math.min(p.s - p.line.from, p.line.to - p.s) / 2);
      if (p.mate && (p.mate.gone || p.mate.line !== p.line)) p.mate = null;
      // from the inn, not quite straight
      let v =
          (p.mate
            ? clamp(
                p.mate.v + (p.mate.s - p.s - (free < 0.6 ? 0.66 : 0.06)) * 1.2,
                0,
                p.pace * 1.3,
              ) /* two together keep together: side by side in the street, one behind the other through a gate */
            : p.pace) *
          (1 - 0.3 * (p.tipsy || 0)),
        u = 0.14 + p.side + (p.tipsy ? p.tipsy * 0.5 * Math.sin(p.s * 0.55 + p.id) : 0);
      // keep left on the footway, in single file near a door
      for (const q of this.near(p.x, p.y)) {
        if (q === p) continue;
        const dx = q.x - p.x,
          dy = q.y - p.y,
          d = dx * ca + dy * sa,
          side = dy * ca - dx * sa;
        if (d < -0.5 || d > 3 || Math.abs(side) > 0.75) continue;
        const stands = q.v < 0.1 && !(q.wait > 0) && !q.still && q.held > 0 && Math.cos(q.a - p.a) > 0.3;
        /* he waits to cross: stand behind him or beside him, on the side of the road, never where he stands */ if (
          stands &&
          d > 0.05 &&
          d < 0.62 &&
          Math.abs(side) < 0.36 &&
          p.held < 20 &&
          !(-dx * Math.cos(q.a) - dy * Math.sin(q.a) > 0.05 && p.id < q.id)
        )
          v = 0;
        /* where each has the other before him, the one who set out first goes */ const away =
          stands && Math.abs(side) < 0.3 && !inLane ? -p.line.side : side > 0 ? -1 : 1;
        if (q.v > 0.1 && Math.cos(q.a - p.a) > 0.5) {
          if (d > 0.1 && d < 1.3 && Math.abs(side) < 0.45) v = Math.min(v, Math.max(0.35, q.v * 0.96));
        } else u += away * 0.55 * (1 - Math.abs(side) / 0.75) * (1 - Math.max(0, d) / 3);
      }
      // On the road, or about to step on to it, look out for carts.
      if (p.held < 14 && end > 0.8)
        for (const c of life.carts.around(p.x, p.y)) {
          const dx = p.x - c.x,
            dy = p.y - c.y,
            cc = Math.cos(c.a),
            cs = Math.sin(c.a),
            d = dx * cc + dy * cs,
            side = dy * cc - dx * cs,
            ahead = d > -c.tail - 1 && d < 4 + c.nose + c.v * 3.2;
          if (!ahead) continue;
          const step = (ca * -cs + sa * cc) * 1;
          if (
            Math.abs(side) > 1.25 &&
            Math.abs(side) < 2.6 &&
            Math.sign(step) === -Math.sign(side) &&
            Math.abs(step) > 0.3
          )
            v = 0;
        }
      p.held = v === 0 && !(p.wait > 0) ? p.held + dt : Math.max(0, p.held - dt);
      if (v === 0) this.stats.waits++;
      p.v += clamp(v - p.v, -3 * dt, 2 * dt);
      p.s += p.v * dt;
      p.odo += p.v * dt;
      const out = p.line.side * u;
      u = inLane
        ? free * this.market.spread(p, u - p.side, Math.cos(p.line.at(p.s + 1.5, (this.o2 ||= {})).a - p.a) < 0.75)
        : free * p.line.side * clamp(out, -0.95, OUT);
      const S = p.buys && p.line.stops?.[p.stop];
      if (p.wait > 0) {
        v = 0;
        p.wait -= dt;
        if (p.wait <= 0) p.stop++;
      } else if (S) {
        const left = S.s - p.s;
        if (
          left < 0.5 &&
          this.near(p.x, p.y).some(q => q !== p && q.wait > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 0.5)
        )
          p.stop++; /* somebody stands there already */
        else if (left < 0.12) {
          p.wait = S.wait;
          p.look1 = S.look;
          v = 0;
        } else if (left < 2.4) {
          v = Math.min(v, 0.25 + left * 0.8);
          u = 0;
        }
      }
      p.u += clamp(u - p.u, -0.5 * p.v * dt, 0.5 * p.v * dt);
      this.place_(p);
      {
        const dx = p.x - p.px,
          dy = p.y - p.py,
          k = Math.hypot(dx, dy),
          most = Math.max(p.v, 0.5) * dt * 1.3 + 0.015;
        if (k > most) {
          p.x = p.px + (dx * most) / k;
          p.y = p.py + (dy * most) / k;
        }
      }
      /* at a sharp turn the line swings round quicker than anybody can: they catch it up */ {
        const face = p.wait > 0 ? p.look1 : p.a;
        p.lookWas = p.look ?? face;
        let da = face - p.lookWas;
        da -= Math.round(da / 6.28318) * 6.28318;
        p.look = p.lookWas + da * 0.7;
      }
      if (p.s >= p.line.L - 0.02) {
        if (p.then) {
          p.line = p.then;
          p.then = null;
          p.s = p.was = 0;
          p.u = p.uWas = 0;
          this.place_(p);
        } else p.gone = true;
      }
    }
    // Too many out for the hour: those out of sight are the first to be let go.
    let over = this.list.length - need * 1.15;
    if (over > 0)
      for (const p of this.list)
        if (over > 0 && !life.sees(p.x, p.y, 4)) {
          p.gone = true;
          over--;
        }
    if (this.list.some(p => p.gone)) this.list = this.list.filter(p => !p.gone);
    this.stats.out = this.list.length;
  }
  // The lamplighter goes in the order in which the picture lights its lamps, and is to be found at the last one lit, on
  // his way to the next.
  light(t) {
    const { life } = this,
      h = life.hour,
      out = (this.lit ||= []);
    out.length = 0;
    const part = life.round;
    // part: how far the picture has got with lighting them
    if (!life.town?.lamps || !(part > 0 && part < 1) || h < 12) return out;
    const all = life.town.lamps(),
      k = Math.min(all.length - 1, Math.ceil(all.length * part)),
      key = life.town.place + k + '/' + all.length;
    if (all.length < 3) return out;
    if (this.lampsOf !== key) {
      this.lampsOf = key;
      const loop = [all[Math.max(0, k - 1)], all[Math.max(1, k)]].map(l => [l[0] + life.ox, l[1] + life.oy]),
        T = [0],
        d = Math.max(0, Math.hypot(loop[1][0] - loop[0][0], loop[1][1] - loop[0][1]) - 1.2) / 1.25;
      T.push(9 + d, 18 + 2 * d);
      this.rounds = d < 90 ? [{ loop, T }] : [];
    }
    this.rounds.forEach(({ loop, T }, q) => {
      const u = (t + 40 * q) % T.at(-1);
      let i = 0;
      while (T[i + 1] < u) i++;
      const a = loop[i],
        b = loop[(i + 1) % loop.length],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        e = [(b[0] - a[0]) / d, (b[1] - a[1]) / d],
        w = u - T[i] - 9,
        s = w < 0 ? 0.6 : Math.min(d - 0.6, 0.6 + w * 1.25);
      out.push({
        x: a[0] + e[0] * s,
        y: a[1] + e[1] * s,
        a: w < 0 ? Math.atan2(-e[1], -e[0]) : Math.atan2(e[1], e[0]),
        v: w < 0 ? 0 : 1.25,
        s,
        at: w < 0,
        q,
      });
    });
    return out;
  }
  // Men with nothing to do stand at corners. How many says how much work the place has lost.
  // Outside the inns of an evening a few stand talking with a glass, until closing.
  outside() {
    const { life } = this,
      on = (this.atInn = life.hour > Math.max(17.8, life.dusk - 0.3) && life.hour < CLOSING + 0.3);
    this.idlers = this.idlers.filter(p => !p.inn || on || (life.sees(p.x, p.y, 5) && !life.fresh));
    if (!on) return;
    const rr = rng(life.world.seed * 17 + 3);
    for (const b of this.to.inn) {
      const D = life.door(b);
      if (!D) {
        this.atInn = null;
        continue;
      }
      const q = D.path[1] || [D.path[0][0], D.path[0][1] + 1],
        a = Math.atan2(q[1] - D.path[0][1], q[0] - D.path[0][0]) + Math.PI / 2,
        x0 = D.path[0][0] + Math.sin(a) * 0.1,
        y0 = D.path[0][1] - Math.cos(a) * 0.1,
        n = 5 + Math.floor(rr() * 5 * (1 - this.idle));
      for (let i = 0; i < n; i++) {
        /* two rings, one each side of the door, off the way in */ const g = i % 2 ? 1 : -1,
          t = ((i >> 1) / Math.ceil(n / 2)) * 6.283 + rr() * 0.6,
          x = x0 + Math.cos(a) * g * 1.9 + Math.cos(t) * 0.6,
          y = y0 + Math.sin(a) * g * 1.9 + Math.sin(t) * 0.6;
        this.idlers.push({
          id: -500 - this.idlers.length,
          inn: true,
          still: true,
          x,
          y,
          a: t + Math.PI,
          v: 0,
          ...dress(life, rr() < 0.8 ? 'worker' : 'gent', rr),
        });
      }
    }
  }
  stand() {
    const { life, r } = this,
      { net } = life,
      L = (this.corners = []);
    const h = life.hour;
    for (const n of net.nodes)
      if (n.out.length > 2 && n.out.some(([e]) => e.place === this.place && e.walk > 0.9)) L.push(n);
    this.idlers = this.idlers.filter(p => life.sees(p.x, p.y, 5) || p.inn);
    if (!L.length) return;
    const many = Math.round((2 + this.idle * this.people * 0.16) * between(h, 8, 20, 2)),
      group = Math.max(1, Math.round(many / 3));
    const rr = rng(life.world.seed * 31 + this.place.length);
    for (let g = 0; g < Math.min(group, L.length) && this.idlers.length < Math.min(many, 40); g++) {
      const n = L.splice(Math.floor(rr() * L.length), 1)[0],
        out = n.out.filter(([e]) => e.walk > 0.9).slice(0, 2);
      if (!out.length) continue;
      const rr0 = rr() < 0.5,
        [e, dir] = out[0],
        s = dir > 0 ? Math.min(e.len * 0.5, 6.5) : e.len - Math.min(e.len * 0.5, 6.5),
        l = new Line(net, [[e, s, s + (dir > 0 ? 1 : -1)]], e => (rr0 ? 1 : -1) * beat(e), { smooth: 0 }),
        q = l.at(0.3, {});
      if (life.sees(q.x, q.y, 5) && !this.fresh) continue;
      const k = 2 + Math.floor(rr() * 2.4);
      for (let i = 0; i < k; i++) {
        const t = (i / k) * 6.283 + rr(),
          x = q.x + Math.cos(t) * 0.55,
          y = q.y + Math.sin(t) * 0.55;
        this.idlers.push({
          id: -g * 10 - i,
          still: true,
          x,
          y,
          a: t + Math.PI + (rr() - 0.5) * 0.8,
          v: 0,
          ...dress(life, rr() < 0.85 ? 'worker' : 'old', rr),
        });
      }
    }
  }
  draw(m, t, size) {
    this.market.draw(m, size);
    const { life } = this,
      o = (this.d ||= {});
    let n = 0;
    for (const p of this.list) {
      if (!life.sees(p.x, p.y, 3)) continue;
      o.a = p.a;
      o.z = p.z;
      const look = (p.lookWas ?? o.a) + ((p.look ?? o.a) - (p.lookWas ?? o.a)) * t,
        x = p.px + (p.x - p.px) * t,
        y = p.py + (p.y - p.py) * t;
      life.put(
        m,
        p.kind,
        x,
        y,
        Number.isNaN(o.z) ? life.height(x, y) : o.z,
        look,
        p.odo - (p.s - p.was) * (1 - t),
        clamp(p.v / 0.6),
        0,
        p.wait > 0 && Math.sin(life.now * 0.7 + p.id) > 0.3 ? 0.7 : 0,
        p.A,
        p.B,
        p.C,
        p.size * size + p.broad,
      );
      if (life.dark > 0.4 && !p.child && p.id % 4 === 0)
        life.light(m, x, y, Number.isNaN(o.z) ? life.height(x, y) : o.z, look, 0.12, -0.3, 0.62);
      if (p.kind === 'man' && !p.buys && !p.child && p.id % 9 === 0) {
        const c = Math.cos(look),
          q = Math.sin(look),
          X = x - c * 1.15 - q * 0.55,
          Y = y - q * 1.15 + c * 0.55;
        life.put(
          m,
          'dog',
          X,
          Y,
          life.height(X, Y),
          look + 0.25 * Math.sin(life.now * 0.8 + p.id),
          p.odo * 1.02,
          clamp(p.v / 0.5),
          0,
          0,
          life.tint(DOGS[(p.id >> 3) & 3]),
          undefined,
          undefined,
          1,
        );
      }
      n++;
    }
    for (const p of this.idlers)
      if (life.sees(p.x, p.y, 3)) {
        life.put(
          m,
          p.kind,
          p.x,
          p.y,
          life.height(p.x, p.y),
          p.a + 0.25 * Math.sin(life.now * 0.21 + p.id),
          0,
          0,
          0,
          0,
          p.A,
          p.B,
          p.C,
          p.size * size + p.broad,
        );
        n++;
      }
    for (const p of this.light(life.now))
      if (life.sees(p.x, p.y, 3)) {
        const z = life.height(p.x, p.y);
        life.put(
          m,
          'man',
          p.x,
          p.y,
          z,
          p.a,
          p.s,
          p.at ? 0 : 1,
          0,
          0.7,
          life.tint(0x3a3a3c),
          life.tint(0x3c3834),
          undefined,
          size,
        );
        life.put(m, 'pole', p.x, p.y, z, p.a, 0, 0, 0, 0.7, undefined, undefined, undefined, 1);
        n++;
      }
    this.stats.shown = n;
  }
}
