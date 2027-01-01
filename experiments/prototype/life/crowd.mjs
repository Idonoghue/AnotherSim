// Life: everything that moves by itself, all of it read from the record and nothing written to it. Asked once for each
// drawn frame, through stage.movers.
// One clock: stage.now, which stands still in a pause. Carts and people go in steps of STEP seconds and are drawn
// between the last two, so the picture is smooth at any rate; beasts follow from the clock alone.
// Nobody is added or taken away in sight, except through a door. When the player moves the hour, or goes to another
// place, the whole crowd is set out afresh.
import { someone } from './folk.mjs';
import { Farms } from './farms.mjs';
import { Movers, tint, tone } from '../view/life-gl.mjs';
import { Net, hashOf } from './roads.mjs';
import { Carts } from './carts.mjs';
import { People } from './people.mjs';
import { Beasts } from './beasts.mjs';
import { Sites } from './sites.mjs';
import { Works } from './works.mjs';
import { Gangs } from './gangs.mjs';
import { Fields } from './fields.mjs';
import { Small } from './small.mjs';
import { skyAt } from '../view/sky.mjs';
import { Bench } from './bench.mjs';
import { date } from '../core/time.mjs';
import { way } from './doors.mjs';
import { rng } from '../../buildings/core.mjs';
export const STEP = 0.2,
  MORNING = 9;

export class Life {
  constructor(view, worldOf, { samples } = {}) {
    this.view = view;
    this.worldOf = worldOf;
    this.tint = tint;
    this.tone = tone;
    this.bench = new Bench();
    this.now = 0;
    this.done = 0;
    this.hour = MORNING;
    this.season = 5;
    this.dusk = 18;
    this.dawn = 6;
    this.dark = 0;
    this.stats = { step: 0, slow: 0 };
    this.doors = new Map();
    this.spots = new Map();
    this.box = null;
    this.begin(worldOf());
    this.boot = 0;
    this.sites.watch(view);
    this.movers = new Movers(view.gpu, seen => this.fill(seen), { samples });
    this.movers.onfault = () => this.works.giveBack(view.sites.get(view.here));
    this.movers.lights = () => view.sites.get(view.here);
    view.stage.movers = this.movers;
  }
  begin(world) {
    this.world = world;
    this.month = null;
    this.place = null;
    this.net = new Net(world);
    this.logged = world.log.length;
    this.r = rng(world.seed * 3 + 1);
    this.doors.clear();
    this.spots.clear();
    this.yards = new Map();
    this.carts = new Carts(this);
    this.people = new People(this);
    this.beasts = new Beasts(this);
    this.gangs = new Gangs(this);
    this.fields = new Fields(this);
    this.small = new Small(this);
    this.farms = new Farms(this);
    if (this.sites) {
      this.sites.life = this;
      this.sites.at.clear();
      this.sites.falls.clear();
      this.sites.read = world.log.length;
    } else {
      this.sites = new Sites(this);
      this.works = new Works(this);
    }
    this.works.reset();
    this.fresh = true;
  }
  close() {
    this.sites.close();
    this.bench.close();
    if (this.view.stage.movers === this.movers) this.view.stage.movers = null;
    try {
      this.movers.dispose();
    } catch {
      /* the card has gone, and everything on it */
    }
  }

  // ---- What the others ask
  height(x, y) {
    return this.town.height(x - this.ox, y - this.oy);
  }
  // load: what is on a cart, a model of its own in the same spot.
  put(m, kind, x, y, z, a, dist, walk, slope, pose, A, B, C, size, load) {
    x -= this.ox;
    y -= this.oy;
    m.add(kind, x, y, z, a, dist, walk, slope, pose, A, B, C, size);
    if (load) m.add(kind + ':' + load, x, y, z, a, dist, walk, slope, pose, A, B, C, size);
  }
  // Somebody without a name: n says who. The same n is always the same person.
  man(m, who, n, x, y, z, a, dist, walk, slope, pose, size = 1) {
    const p = someone(this, who, n);
    this.put(m, p.kind, x, y, z, a, dist, walk, slope, pose, p.A, p.B, p.C, p.size * size + p.broad);
  }
  // A lantern carried or hung somewhere on a cart: a flame at so many metres ahead, to the left and up, and a little
  // light on the ground.
  light(m, x, y, z, a, u, v, h) {
    const X = x + Math.cos(a) * u - Math.sin(a) * v,
      Y = y + Math.sin(a) * u + Math.cos(a) * v;
    this.put(m, 'lantern', X, Y, z + h - 0.1, a, 0, 0, 0, 0);
    this.put(m, 'pool', X, Y, this.height(X, Y), a, 0, 0, 0, 0, undefined, undefined, undefined, 3);
  }
  // Sunset and sunrise at this time of year, and how dark it is now, 0 to 1. Everybody's evening follows from it.
  sun() {
    const k = Math.round(this.season * 4);
    if (this.sunOf !== k) {
      this.sunOf = k;
      const at = (a, b) => {
        for (let i = 0; i < 14; i++) {
          const m = (a + b) / 2;
          skyAt(m, this.season).up > 0 === skyAt(a, this.season).up > 0 ? (a = m) : (b = m);
        }
        return a;
      };
      this.dusk = at(12, 23.5);
      this.dawn = at(12, 0.5);
    }
    this.dark = Math.max(0, Math.min(1, 0.5 - skyAt(this.hour, this.season).up / 10));
  }
  // Is a point of land in the picture, or within pad metres of it? Region metres.
  sees(x, y, pad = 0) {
    const c = this.eye;
    if (!c) return false;
    const dx = x - c.x,
      dy = y - c.y,
      u = dx * c.rx + dy * c.ry;
    if (u > c.w + pad || u < -c.w - pad) return false;
    const v = dx * c.ux + dy * c.uy;
    if (v > c.h + pad + c.rise || v < -c.h - pad - c.rise) return false;
    if (Math.abs(v) < c.h - c.rise) return true;
    const q = v + (this.height(x, y) - c.z) * c.uz;
    return q < c.h + pad * 0.8 + 2 && q > -c.h - pad * 0.8 - 2;
  }
  // The street in front of a plot.
  spot(plot) {
    let s = this.spots.get(plot);
    if (s === undefined) {
      const p = this.world.plots[plot];
      s = null;
      if (p) {
        let b = 0,
          m = null;
        p.poly.forEach((a, i) => {
          if (!p.street[i]) return;
          const c = p.poly[(i + 1) % p.poly.length],
            l = Math.hypot(c[0] - a[0], c[1] - a[1]);
          if (l > b) {
            b = l;
            m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
          }
        });
        if (m) s = this.net.near(...m, { on: p.on, foot: false }) || null;
        if (s && s.d > 40) s = null;
      }
      this.spots.set(plot, s);
    }
    return s;
  }
  // A building's door and the way to it from the street, once its model is there.
  door(b) {
    const item = this.town.items.get(b.id),
      was = this.doors.get(b.id);
    if (was && was.item === item) return was.way;
    if (!item?.full) return null;
    const p = this.world.plots[b.plot],
      at = this.world.places[b.place].at;
    if (!p || b.place !== this.place) return null;
    let w = null;
    try {
      w = way(
        item,
        p.poly.map(([x, y]) => [x - at[0], y - at[1]]),
        p.street,
      );
    } catch {
      w = null;
    }
    if (w) {
      w.path = w.path.map(([x, y]) => [x + at[0], y + at[1]]);
      w.spot = this.net.near(w.path[0][0], w.path[0][1], { place: b.place });
      if (!w.spot || w.spot.d > 25) w = null;
    }
    this.doors.set(b.id, { item, way: w });
    return w;
  }

  // A works' yard has room for carts: y is the way in, round and out, from the worker, in the place's frame.
  enter(b, y) {
    const [ox, oy] = this.world.places[b.place].at;
    if (this.yards.has(b.plot)) return this.yards.get(b.plot);
    y &&= y.map(q => Object.assign([q[0] + ox, q[1] + oy], q.stop ? { stop: true } : {}));
    this.yards.set(b.plot, y || null);
    if (y) this.carts.relay(b.plot);
    return y;
  }

  // ---- Every frame
  fill({ stage, town, cam }) {
    const { view } = this,
      world = this.worldOf(),
      here = view.here,
      s = view.sites.get(here);
    if (!s?.town || s.town !== town) return;
    if (world !== this.world) this.begin(world);
    this.town = town;
    this.round = stage.L?.round ?? 1;
    [this.ox, this.oy] = s.at;
    const { right: R, up: U, ppm, mid } = cam;
    this.eye = {
      x: mid[0] + this.ox,
      y: mid[1] + this.oy,
      z: mid[2],
      rx: R[0],
      ry: R[1],
      ux: U[0],
      uy: U[1],
      uz: U[2],
      w: stage.w / 2 / ppm + 1,
      h: stage.h / 2 / ppm + 1,
      rise: 60 * Math.abs(U[2]),
    };
    const sky = view.sky?.(),
      hour = sky?.hour ?? MORNING,
      m = this.movers;
    if (Math.abs(hour - this.hour) > 0.3) {
      this.hour = hour;
      this.fresh = true;
      this.month = null;
    } else this.hour = hour;
    const season = sky?.month ?? date(world).month + 0.5;
    if (Math.floor(season) !== Math.floor(this.season)) {
      this.season = season;
      this.fields.plan();
    } else this.season = season;
    this.sun();
    if (this.logged !== world.log.length) {
      for (let i = this.logged; i < world.log.length; i++) if (/^street/.test(world.log[i].type)) this.stale = true;
      this.logged = world.log.length;
    }
    // The very first frames, when nobody is out yet: one part of the setting out in each, so that none is held up.
    if (this.boot !== null) {
      const k = this.boot++;
      if (k === 0) {
        this.month = world.t;
        this.carts.plan();
      } else if (k === 1) {
        this.beasts.plan();
        this.place = here;
        this.people.enter(here);
      } else {
        this.gangs.plan();
        this.fields.plan();
        this.small.enter();
        this.farms.enter();
        this.works.reset();
        this.carts.settle(true);
        this.fresh = false;
        this.early = 90;
        this.boot = null;
      }
      return;
    }
    if (this.month !== world.t || !this.carts.want.size) {
      this.month = world.t;
      if (this.stale) {
        this.stale = false;
        this.net = new Net(world);
        this.spots.clear();
        this.doors.clear();
      }
      this.carts.plan();
      this.beasts.plan();
      if (this.place) {
        this.people.plan();
        this.gangs.plan();
        this.fields.plan();
        this.small.plan();
      }
      this.carts.settle(this.fresh);
    }
    if (here !== this.place || this.fresh) {
      if (this.place !== here) this.works.reset();
      this.place = here;
      this.people.enter(here);
      this.gangs.plan();
      this.fields.plan();
      this.small.enter();
      this.farms.enter();
      this.carts.settle(true);
      this.fresh = false;
      this.early = 90;
    }
    this.sites.tend();
    if (s.live) this.works.tend(s);
    if (this.carts.lay()) this.carts.settle(this.early-- > 0 && this.done < 2);
    if (this.people.fresh) this.people.muster(true);
    // Time. A long gap is not caught up with: life goes on from where it was.
    const now = (this.now = stage.now);
    if (now < this.done - STEP || now > this.done + 3) this.done = now;
    const t0 = performance.now();
    let n = 0;
    while (this.done + STEP <= now && n++ < 4) {
      this.done += STEP;
      this.carts.step(STEP);
      this.people.step(STEP);
    }
    if (n > 4) this.done = now;
    if (n) this.stats.step = performance.now() - t0;
    if (!this.started) {
      this.started = true;
      this.carts.step(0);
      this.people.step(0);
    }
    // seen from far off, carts are drawn a little large, or the roads would look empty
    const part = Math.max(0, Math.min(1, (now - this.done) / STEP)),
      k = Math.max(0, Math.min(1, (2.6 - ppm) / 1.6));
    this.carts.draw(m, part, 1 + 0.55 * k, ppm > 2);
    this.works.draw(m, town, 1 + 0.18 * Math.max(0, Math.min(1, (3.4 - ppm) / 1.4)), ppm > 1.9);
    if (ppm > 1.9) {
      const big = 1 + 0.18 * Math.max(0, Math.min(1, (3.4 - ppm) / 1.4));
      this.people.draw(m, part, big);
      this.sites.draw(m, big);
    }
    if (ppm > 0.95) this.beasts.draw(m, 1 + 0.25 * k);
    {
      const big = 1 + 0.18 * Math.max(0, Math.min(1, (3.4 - ppm) / 1.4)),
        folk = ppm > 1.9;
      if (ppm > 1.1) this.fields.draw(m, big, folk, ppm);
      if (ppm > 1.9) this.farms.draw(m, big);
      if (ppm > 1.5) this.gangs.draw(m, big);
      this.small.draw(m, s, ppm, big);
    }
  }
}

let live_ = null;
// Start life in a view. After a lost graphics card it is called again with the new one.
// o.samples: samples a pixel for what moves, 2 unless told, 4 for a strong card, 0 for a very weak one.
export function live(view, worldOf, o) {
  live_?.close();
  live_ = new Life(view, worldOf, o);
  globalThis.life = live_;
  return live_;
}
