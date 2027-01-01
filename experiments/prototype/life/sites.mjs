// Building work in the place on show: econ.sites, each at the height its work has reached, and houses being pulled
// down. The men on the scaffold are here too.
// The half-built house stands in the settled picture like any building. It goes in through view/index.mjs's own queue
// of changes (site.queue, site.ready) under a name the record doesn't know, 'site:s12' or 'down:b7',
// so a click on it finds the plot. Names change hands, never models: when the record says a house is built, its
// half-built model takes the house's name just before the view looks, and the view swaps one for the other
// within a frame. A house that is pulled down keeps standing under its new name and comes down in stages.
import { mix, hashOf } from './roads.mjs';
import { DRESS } from './models.mjs';
import { STEPS } from './building.mjs';
import { mark, slice } from './bench.mjs';
import { date } from '../core/time.mjs';
const FALL = 75,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x); // FALL: seconds of running time a house takes to come down

export class Sites {
  constructor(life) {
    this.life = life;
    this.at = new Map();
    this.falls = new Map();
    this.busy = null;
    this.n = 0;
    this.stats = { sites: 0, made: 0, men: 0 };
  }
  close() {
    if (this.view?.follow === this.wrapped) this.view.follow = this.follow;
  }
  // Look at the log just before the view does.
  watch(view) {
    this.view = view;
    this.follow = view.follow;
    this.read = this.life.world.log.length;
    this.wrapped = view.follow = w => {
      try {
        this.before(w);
      } catch (e) {
        console.warn('Life, sites: ' + (e.stack || e));
      }
      return this.follow(w);
    };
  }
  town() {
    const s = this.view.sites.get(this.view.here);
    return s?.live && s.town ? s : null;
  }
  rename(T, from, to) {
    const it = T.items.get(from);
    if (!it || T.items.has(to)) return false;
    T.items.delete(from);
    it.id = to;
    T.items.set(to, it);
    return true;
  }
  before(w) {
    if (w !== this.life.world) {
      this.life.works.reset();
      this.read = w.log.length;
      this.at.clear();
      this.falls.clear();
      return;
    }
    const s = this.town(),
      L = w.log;
    for (; this.read < L.length; this.read++) {
      const e = L[this.read],
        b = w.buildings[e.id];
      if (!s || !b || b.place !== s.id) continue;
      this.life.works.before(s, w, e, this.read);
      if (e.type === 'built') {
        for (const [id, q] of this.at)
          if (q.plot === b.plot) {
            s.queue.delete('site:' + id);
            this.rename(s.town, 'site:' + id, b.id);
            this.at.delete(id);
          }
        for (const [id, q] of this.falls)
          if (q.plot === b.plot) {
            s.queue.delete('down:' + id);
            this.rename(s.town, 'down:' + id, b.id);
            this.falls.delete(id);
          }
      } else if (
        e.type === 'cleared' &&
        b.gone != null &&
        !s.queue.has(b.id) &&
        this.rename(s.town, b.id, 'down:' + b.id)
      )
        this.falls.set(b.id, { plot: b.plot, from: this.life.now, b: { ...b, state: { ...b.state } }, q: 0 });
    }
  }
  // What a site will be when it is done, as the record will have it.
  house(id, s) {
    const y = date(this.life.world).year;
    return {
      id,
      plot: s.plot,
      place: s.place,
      kit: s.kit,
      ...(s.made ? { made: s.made } : { style: s.style }),
      use: s.use,
      homes: s.homes || 0,
      people: 0,
      built: y,
      seed: s.seed ?? Math.abs(hashOf('site' + s.id + s.plot)) % 99991,
      state: { empty: s.homes ? 0.1 : 0, settled: 0 },
    };
  }
  // One request at a time: what is in view and furthest behind first.
  tend() {
    const { life } = this,
      w = life.world,
      s = this.town();
    if (!s || this.busy || life.bench.busy) return;
    const T = s.town,
      jobs = [];
    let count = 0;
    for (const q of w.econ.sites || []) {
      if (q.kind !== 'building' || q.place !== s.id || !w.plots[q.plot] || w.plots[q.plot].building) continue;
      count++;
      const p = clamp(1 - q.work / (q.workAll || q.work || 1), 0, 0.985),
        step = Math.floor(p * STEPS + 1e-6),
        id = 'site:' + q.id,
        have = this.at.get(q.id),
        there = T.items.has(id);
      if ((there && have?.step === step) || s.queue.has(id)) continue;
      const c = w.plots[q.plot].poly[0],
        seen = life.sees(c[0], c[1], 20);
      jobs.push({ id, key: q.id, plot: q.plot, b: this.house(id, q), p: step / STEPS, step, seen, d: there ? 1 : 0 });
    }
    // A house being mended or a works built on to stands there already: only a scaffold goes up against it.
    for (const q of w.econ.sites || []) {
      if ((q.kind !== 'mend' && q.kind !== 'grow') || q.place !== s.id) continue;
      const b = w.buildings[q.building || w.firms[q.firm]?.building],
        id = 'site:' + q.id;
      if (!b || b.gone != null) continue;
      count++;
      if ((T.items.has(id) && this.at.has(q.id)) || s.queue.has(id) || this.at.get(q.id)?.none) continue;
      const c = w.plots[b.plot].poly[0];
      jobs.push({
        id,
        key: q.id,
        plot: b.plot,
        b: { ...b, state: { ...b.state } },
        p: 0.94,
        step: 0,
        only: true,
        seen: life.sees(c[0], c[1], 20),
        d: 1,
      });
    }
    for (const [id, f] of this.falls) {
      const u = clamp((life.now - f.from) / FALL),
        step = Math.floor(u * 9),
        name = 'down:' + id;
      if (s.queue.has(name)) continue;
      if (u >= 1) {
        const o = s.at,
          job = { id: name, want: null, poly: w.plots[f.plot]?.poly.map(([x, y]) => [x - o[0], y - o[1]]) };
        this.falls.delete(id);
        s.queue.set(name, job);
        s.ready.push(job);
        continue;
      }
      if (step && f.q !== step)
        jobs.push({
          id: name,
          key: id,
          fall: f,
          plot: f.plot,
          b: { ...f.b, id: name, state: { ...f.b.state, settled: f.b.state.settled } },
          p: [1, 0.95, 0.88, 0.8, 0.7, 0.5, 0.34, 0.2, 0.08][step],
          step,
          down: true,
          seen: true,
          d: 0,
        });
    }
    this.stats.sites = count;
    for (const id of this.at.keys())
      if (!(w.econ.sites || []).some(q => q.id === id)) {
        this.at.delete(id);
        const name = 'site:' + id;
        if (T.items.has(name) && !s.queue.has(name)) {
          const job = { id: name, want: null, poly: null };
          s.queue.set(name, job);
          s.ready.push(job);
        }
      } // work given up
    const j = jobs.sort((a, b) => b.seen - a.seen || a.d - b.d)[0];
    if (j) this.ask(j, s);
  }
  ask(j, s) {
    const { bench } = this.life;
    if (bench.dead) return;
    const n = ++this.n,
      b = { ...j.b, id: j.id };
    this.busy = { ...j, n, town: s.town, s };
    bench.ask({ ...slice(this.life.world, s, b), p: j.p, down: !!j.down, only: !!j.only }).then(
      d => this.got({ ...d, n }),
      e => this.got({ n, error: e.message }),
    );
  }
  got(d) {
    const j = this.busy;
    this.busy = null;
    if (!j || d.n !== j.n) return;
    const { s } = j,
      w = this.life.world;
    if (d.error) {
      console.warn('Life, building work: ' + d.error);
      const q = j.fall || {};
      q.q = j.step;
      if (!j.fall) this.at.set(j.key, { plot: j.plot, step: j.step, none: true });
      return;
    }
    // the place has changed meanwhile, or the house is up
    if (!s.live || s.town !== j.town || !w.plots[j.plot] || (w.plots[j.plot].building && !j.only)) return;
    if (j.fall ? this.falls.get(j.key) !== j.fall : !(w.econ.sites || []).some(q => q.id === j.key)) return;
    const b = { ...j.b, state: { ...j.b.state, work: j.step + 1 } },
      job = { id: j.id, want: mark(b), m: d.m, b };
    if (j.fall) {
      j.fall.q = j.step;
      Object.assign(j.fall, { stands: d.stands });
    } else
      this.at.set(j.key, {
        plot: j.plot,
        step: j.step,
        p: j.p,
        stands: d.stands,
        store: d.store,
        ladder: d.ladder,
        floor: d.m.F,
        at: s.at,
      });
    s.queue.set(j.id, job);
    s.ready.push(job);
    this.stats.made++;
  }
  // ---- The men. As many as last month's work paid for, from six to six. Each has a stretch of wall for half a minute,
  // then moves along; one carries bricks from the stack to the ladder.
  draw(m, size) {
    const { life } = this,
      t = life.now,
      h = life.hour,
      w = life.world;
    let men = 0;
    if (h < 6.3 || h > 18) {
      this.stats.men = 0;
      return;
    }
    const put = (id, x, y, z, a, dist, walk, pose, load) => {
      life.man(m, load || 'worker', id, x, y, z, a, dist, walk, 0, pose, size);
      men++;
    };
    for (const q of w.econ.sites || []) {
      const S = this.at.get(q.id);
      if (
        !S?.stands?.length ||
        q.place !== life.place ||
        !(q.at > 0.4) ||
        !life.sees(S.stands[0][0] + life.ox, S.stands[0][1] + life.oy, 40)
      )
        continue;
      const N = S.stands.length,
        n = Math.min(8, N, 1 + Math.round(q.at / 1.2)),
        H = hashOf(q.id),
        base = S.floor;
      const g = (x, y, z) => (z > 0.5 ? base + z : life.height(x, y));
      for (let i = 0; i < n; i++) {
        const each = Math.floor(N / n),
          beat = 38 + 9 * mix(H, i),
          T = t / beat + mix(H, i, 2) * 9,
          k = Math.floor(T),
          u = (T - k) * beat,
          at = k => S.stands[(i * each + Math.floor(mix(H, i, k + 9) * each)) % N],
          A = at(k - 1),
          B = at(k),
          same = A[4] === B[4],
          d = Math.hypot(B[0] - A[0], B[1] - A[1]),
          s = same ? Math.min(d, u * 0.9) : d,
          f = d ? s / d : 1,
          going = s < d,
          x = A[0] + (B[0] - A[0]) * f + life.ox,
          y = A[1] + (B[1] - A[1]) * f + life.oy;
        put(
          i + (H & 7),
          x,
          y,
          g(x, y, B[2]),
          going ? Math.atan2(B[1] - A[1], B[0] - A[0]) : B[3] + 0.3 * Math.sin(k),
          going ? s : u * 0.55,
          going ? 1 : 0,
          going ? 0 : 1,
        );
      }
      if (S.store) {
        const C = S.ladder || S.stands[0],
          a = [S.store[0], S.store[1]],
          d0 = Math.hypot(C[0] - a[0], C[1] - a[1]),
          k = Math.max(0, d0 - 1.6),
          T = k / 1.15,
          cycle = 2 * T + 16,
          u = (t + (H % 50)) % cycle,
          dir = Math.atan2(C[1] - a[1], C[0] - a[0]),
          out = u < T + 8,
          s = out ? Math.min(k, u * 1.15) : Math.max(0, k - (u - T - 8) * 1.15),
          going = out ? u < T : u < 2 * T + 8,
          x = a[0] + ((C[0] - a[0]) * (s + 1.4)) / (d0 || 1) + life.ox,
          y = a[1] + ((C[1] - a[1]) * (s + 1.4)) / (d0 || 1) + life.oy;
        put(
          3 + (H & 3),
          x,
          y,
          life.height(x, y),
          going && !out ? dir + Math.PI : dir,
          u * 1.15,
          going ? 1 : 0,
          going ? 0 : 1,
          out && going ? 'hodman' : 'worker',
        );
        life.put(
          m,
          'builders',
          a[0] + life.ox - Math.cos(dir) * 1.2,
          a[1] + life.oy - Math.sin(dir) * 1.2,
          life.height(a[0] + life.ox, a[1] + life.oy),
          dir + 1.57,
          0,
          0,
          0,
          0,
        );
      }
    }
    for (const [id, f] of this.falls)
      if (f.stands?.length) {
        const N = f.stands.length;
        for (let i = 0; i < Math.min(5, N); i++) {
          const B = f.stands[Math.floor((i * N) / 5) % N],
            x = B[0] + life.ox,
            y = B[1] + life.oy;
          put(
            i,
            x,
            y,
            B[2] > 0.5 ? life.world.plots[f.plot].floor + B[2] : life.height(x, y),
            B[3],
            t * 0.6 + i * 0.3,
            0,
            1,
          );
        }
      }
    this.stats.men = men;
  }
}
