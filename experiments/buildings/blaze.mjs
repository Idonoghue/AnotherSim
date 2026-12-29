// Buildings burn, fall and smoulder. Decides when to rebake it, and what smoke, flame and dust to send up. Baking: store.mjs. Drawing: fx-gl.mjs.
import { rng } from './core.mjs';
// Fires starting together use one timeline and one atlas swap per stage.
export class Blaze {
  constructor(fx, town, atlas, baker, b, E, { base, burnFor = 17, night = 0, others = [] }) {
    fx.ember = night ? [.4, 7] : [1, 22];
    Object.assign(this, { fx, town, atlas, baker, burnFor, night, t: 0, stage: 0, log: [] });
    this.fires = [new Fire(fx, b, E, base, night), ...others.map(e => new Fire(fx, town.B[e.b], e, e.base, night))];
    this.breakAt = this.fires[0].breakAt;
    this.pending = [];
    this.plan = [.14, .3, .48, .68, .9];
  }
  // Keep pending damage out of ordinary town/scroll bakes until the swap.
  states(i) {
    const states = new Map();
    for (const { b, E, mid, half, from, most } of this.fires) {
      if (i === this.plan.length) {
        const m = E.stages[2];
        states.set(b, { m, p: m.p, burn: [mid[0], mid[1], 0, half * .55] });
      } else {
        const state = { burn: [...from, this.plan[i] * 1.3 * most] };
        if (i >= 3) state.m = E.stages[i - 3];
        states.set(b, state);
      }
    }
    return states;
  }
  prepare(i) {
    const states = this.states(i);
    if (i === this.plan.length) {
      const jobs = this.town.changes([...states.keys()], states);
      this.rubble = Object.assign(this.baker.add(jobs), { hold: true, at: this.t, states });
      this.rubbleJobs = jobs.length;
      return;
    }
    // The first three stages change the material only. Run them side by
    // side while the sun and accumulated skylight are still in the workspace.
    // Fall back to one at a time if we can't hold three sets of tiles.
    const room = this.atlas.free?.length ?? Infinity;
    const need = this.fires.reduce((n, f) => n + (this.atlas.pics.get(f.b.id)?.tiles.size || 0), 0);
    const variants = i === 0 && need && 3 * need <= room ? [states, this.states(1), this.states(2)] : [states];
    const jobs = [];
    for (const { b } of this.fires) for (const job of this.town.house(b, false, states)) {
      job.pic.sameCoverage = i < 3 && this.town.have.get(b.id) === 2;
      if (variants.length === 1) jobs.push(job);
      else variants.forEach((v, variant) => jobs.push({ ...job, variant, burn: v.get(b).burn }));
    }
    const c = this.busy = Object.assign(this.baker.add(jobs), { hold: true, at: this.t });
    variants.forEach((s, k) => this.pending.push({
      change: c, states: s, due: this.plan[i + k] * this.burnFor, variant: variants.length > 1 ? k : undefined,
    }));
    this.stage = i + variants.length;
  }
  release({ states, change, variant }) {
    for (const [b, state] of states) Object.assign(b, state);
    this.baker.release(change, variant);
  }
  collapse() {
    for (const f of this.fires) f.angle = f.r4() * 6.28;
    this.falling = -1;
    this.fx.turn(.8, true, () => {
      const byId = new Map(this.fires.map(f => [f.b.id, f])), c = this.rubble.ready;
      c.out = c.out.filter(r => {
        const fire = byId.get(r.pic.id);
        if (!fire) return true;
        (fire.heap ||= []).push(r);
        return false;
      });
      for (const f of this.fires) {
        const id = f.b.id;
        if (this.atlas.pics.get(id)?.tiles.size) f.drop(this.atlas.lift(id));
        this.atlas.drop(id);
      }
      this.release({ states: this.rubble.states, change: this.rubble });
      this.collapseAt = this.t;
      this.falling = 0;
    });
  }
  step(dt) {
    this.t += dt;
    const { fx, t, busy } = this;
    // Start both geometry changes after the last colour swap. Leave the
    // rest of the burn for the district update before the deadline.
    if (busy?.ready) {
      this.log.push(['char', +(t - busy.at).toFixed(2)]);
      this.busy = null;
    }
    const next = this.pending[0];
    if (next?.change.ready && !next.turning && t > next.due) {
      next.turning = true;
      fx.turn(1.1, false, () => { this.release(next); this.pending.shift(); });
    }
    if (this.rubble?.ready && !this.rubbleReady) {
      this.rubbleReady = true;
      this.log.push(['rubble (' + this.rubbleJobs + ' jobs)', +(t - this.rubble.at).toFixed(2)]);
    }
    if (!(this.falling >= 0)) {
      if (!this.busy && !this.rubble && (!next || this.stage >= 4)) this.prepare(this.stage);
      if (!next && this.rubbleReady && t > this.burnFor && this.falling === undefined) this.collapse();
      for (const f of this.fires) {
        f.r = f.most * 1.05 * Math.min(1, t / this.burnFor) ** .85;
        f.burn(dt);
      }
    } else {
      this.falling += dt;
      for (const f of this.fires) {
        f.crash(this.falling, dt);
        if (f.heap && this.falling > .9 * Math.sqrt(2 * f.breakAt / 6.2)) {
          for (const h of f.heap) this.atlas.commit(h);
          f.heap = null;
        }
      }
    }
    fx.lightFires(this.fires);
  }
}

export class Fire {
  constructor(fx, b, E, base, night, seed = 4711) {
    Object.assign(this, { fx, b, E, base, night, r4: rng(seed), lamps: [] });
    const { cam } = fx; const H = b.hi[2] - base; this.H = H; const see = w => w[3] * cam.fwd[0] + w[4] * cam.fwd[1] < -.1; this.see = see;
    const goal = H * .3, start = E.windows.filter(see).sort((p, q) => Math.abs(p[2] - goal) - Math.abs(q[2] - goal)).slice(0, 12), s = start[start.length >> 1] || [...b.at, goal, 0, 0]; this.from = s.slice(0, 3); const far = (x, y, z) => { const dz = z - s[2]; return Math.hypot(x - s[0], y - s[1], dz * (dz > 0 ? .5 : 1.5)); }; this.W = E.windows.map(w => ({ w, d: far(...w), see: see(w), f: this.r4() })); this.R = E.roof.map(p => ({ p, d: far(...p) + 2, f: this.r4() }));
    this.sources = this.W.concat(this.R); this.most = Math.max(0, ...this.sources.map(w => w.d)); this.poly = E.foot.reduce((a, q) => Math.abs(size(q)) > Math.abs(size(a)) ? q : a); this.mid = this.poly.reduce((a, p) => [a[0] + p[0] / this.poly.length, a[1] + p[1] / this.poly.length], [0, 0]); this.half = Math.max(...this.poly.map(p => Math.hypot(p[0] - this.mid[0], p[1] - this.mid[1])));
    this.breakAt = Math.max(3, Math.min(H * .42, s[2] + 2));
  }
  get rim() { const P = this.poly, i = Math.floor(this.r4() * P.length), a = P[i], b = P[(i + 1) % P.length], t = this.r4(), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (this.r4() * this.half * 2 > L) return this.rim; const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, dx = x - this.mid[0], dy = y - this.mid[1]; let n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; if (n[0] * dx + n[1] * dy < 0) n = [-n[0], -n[1]]; return [x, y, ...n]; }
  drop(pic) {
    const { fx, E, mid, half, H, angle: a } = this, f = fx.cam.fwd, l = Math.hypot(f[0], f[1]);
    fx.drop(E.fall, pic, { base: this.base, burn: this.b.burn, frame: [...mid, half, 0],
      how: [this.breakAt, H, -f[0] / l * .8 + Math.cos(a) * .6, -f[1] / l * .8 + Math.sin(a) * .6],
      mid: [...mid, this.base + H * .45], R: Math.hypot(half + 14, H * .55), lasts: 8 });
  }
  times(rate, dt) { const n = rate * dt; return Math.floor(n) + (this.r4() < n % 1 ? 1 : 0); }
  flame(x, y, z, nx, ny, k) { const { fx, r4: r, base } = this; fx.add(fx.fire, x + nx * .3 + (r() - .5) * .9, y + ny * .3 + (r() - .5) * .9, base + z + (r() - .5) * .9, fx.time, nx * .7 + (r() - .5) * .5, ny * .7 + (r() - .5) * .5, 2.2 + r() * 1.6, .45 + r() * .55, .55 * k, (.9 + r() * .6) * k, 2, r(), r(), 1, 0, 1.6); }
  puff(x, y, z, vx, vy, vz, life, a, b, kind, dirt, strong, heat, drag) { const { fx, r4: r } = this; fx.add(fx.smoke, x, y, this.base + z, fx.time, vx, vy, vz, life, a, b, kind, r(), dirt, strong, heat, drag); }
  burn(dt) {
    const { fx, r4: r, base } = this, hot = [], heat = q => Math.max(0, Math.min(1, (this.r - q.d) / 4)), all = this.sources, lit = all.filter(q => heat(q) > 0), n = lit.length, few = Math.min(1, 100 / Math.max(1, lit.filter(q => q.w && q.see).length));
    for (const q of lit) { const h = heat(q), P = q.w || q.p, nx = q.w ? P[3] : 0, ny = q.w ? P[4] : 0; if (q.see || q.p) { for (let i = this.times((q.p ? 3 : 4.2) * (.25 + 1.5 * q.f * q.f) * h * (q.w ? few : 1), dt); i--;) this.flame(P[0], P[1], P[2], nx, ny, q.p ? .6 + q.f : .35 + .3 * h + .9 * q.f * q.f * h); if (q.w && r() < 2.2 * dt * h * few) fx.add(fx.fire, P[0] + nx * .3, P[1] + ny * .3, base + P[2], fx.time, 0, 0, 0, .9, 3, 3.6, 4, r(), 0, (this.night ? .13 : .2) * h, 0, 1); if (r() < .5 * dt) fx.add(fx.fire, P[0], P[1], base + P[2], fx.time, nx * 2 + (r() - .5) * 3, ny * 2 + (r() - .5) * 3, 5 + r() * 5, 1.2 + r(), .16, .1, 3, r(), 0, 1, 0, .8); hot.push([h * (.3 + q.f), P[0] + nx * 2.2, P[1] + ny * 2.2, base + P[2] + .5, h * (.75 + .25 * Math.sin(fx.time * (9 + q.f * 7) + q.f * 40))]); } }
    if (n) for (let i = this.times(Math.min(46, 5 + n * .5), dt); i--;) { const q = lit[Math.floor(r() * n)], P = q.w || q.p, w = !!q.w, front = w && q.see, s = front ? .55 : 1; this.puff(P[0] + (w ? P[3] : 0) * .6, P[1] + (w ? P[4] : 0) * .6, P[2] + (w ? .8 : .4), (w ? P[3] * 1.6 : 0) + (r() - .5), (w ? P[4] * 1.6 : 0) + (r() - .5), 3.2 + r() * 2.2, (front ? 2 : 6) + r() * (front ? 2 : 5), .6 + r() * .4, (3.4 + r() * 4) * s, 0, r() * r() * .4, front ? .3 : .8, heat(q) * .8, .55); }
    hot.sort((a, b) => b[0] - a[0]); const k = (this.night ? 1.5 : 1.1) * Math.min(1, .3 + this.H / 56); this.lamps = hot.slice(0, 200).filter((_, i, L) => i % Math.max(1, Math.ceil(Math.min(200, L.length) / 16)) === 0).map(a => [a[1], a[2], a[3], a[4] * k]);
  }
  crash(t, dt) {
    const { fx, r4: r, H, breakAt: zb } = this, A = 6.2, z = zb - .5 * A * t * t, hit = Math.sqrt(2 * zb / A), end = Math.sqrt(2 * H / A) + .5, big = Math.min(1.3, .6 + H / 60); this.lamps = (this.lastLamps ||= this.lamps).map(l => [l[0], l[1], l[2] - (l[2] - this.base > zb ? .5 * A * t * t : 0), l[3] * Math.max(0, 1 - t / 1.6)]).filter(l => l[3] > 0 && l[2] > this.base); for (const q of this.W) if (q.see && q.d < this.r && t < end && r() < 1.6 * dt) { const up = q.w[2] > zb, y = q.w[2] - (up ? .5 * A * t * t : 0); if (up ? y > 1 : y < z) this.flame(q.w[0], q.w[1], y, q.w[3], q.w[4], .9); }
    if (t < hit && t > .08) for (let i = this.times(150, dt); i--;) { const [x, y, nx, ny] = this.rim, v = 2 + r() * 6; this.puff(x - nx, y - ny, z + r() * 3, nx * v, ny * v, r() * 1.5, 3 + r() * 3, 1, 4 + r() * 3, 1, .75 + r() * .25, .5, 0, 1.1); }
    if (t > hit * .75 && t < end + .4) for (let i = this.times(230, dt); i--;) { const [x, y, nx, ny] = this.rim, v = (4 + r() * 13) * big, s = (r() - .5) * 5; this.puff(x - nx, y - ny, .8 + r() * 3, nx * v - ny * s, ny * v + nx * s, .4 + r() * 2.4, 5 + r() * 6, 1.8, (5 + r() * 6) * big, 1, .8 + r() * .2, .55, 0, .95); }
    if (t > hit && t < end + 1.6) for (let i = this.times(60, dt); i--;) { const a = r() * 6.28, d = Math.sqrt(r()) * this.half * .8; this.puff(this.mid[0] + Math.cos(a) * d, this.mid[1] + Math.sin(a) * d, 2 + Math.max(0, H - .5 * A * t * t) * r(), (r() - .5) * 3, (r() - .5) * 3, 2 + r() * 5, 6 + r() * 6, 2.5, (7 + r() * 6) * big, 1, .55 + r() * .4, .55, 0, .7); }
    if (t > 1.5) { const k = Math.min(1, (t - 1.5) / 3) * Math.max(.35, 1 - t / 60); for (let i = this.times(9 * k, dt); i--;) { const a = r() * 6.28, d = Math.sqrt(r()) * this.half * .6; this.puff(this.mid[0] + Math.cos(a) * d, this.mid[1] + Math.sin(a) * d, 2.5, (r() - .5) * .6, (r() - .5) * .6, 1.4 + r(), 7 + r() * 5, .8, 4 + r() * 3, 0, .1 + r() * .25, .4, .25, .55); }
      for (const q of [0, 1, 2, 3, 4]) { const a = q * 2.4 + 1, d = this.half * (.15 + .09 * q), x = this.mid[0] + Math.cos(a) * d, y = this.mid[1] + Math.sin(a) * d; for (let i = this.times(6 * k, dt); i--;) this.flame(x, y, 2.9, 0, 0, .9); this.lamps.push([x, y, this.base + 4.5, .5 * k * (.7 + .3 * Math.sin(fx.time * (8 + q)))]); } }
  }
}
const size = q => q.reduce((a, p, i) => { const n = q[(i + 1) % q.length]; return a + p[0] * n[1] - p[1] * n[0]; }, 0) / 2;
