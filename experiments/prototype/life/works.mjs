// Works at work: the pit's wheels wind, wagons are shunted under the screens, sacks go up to the lofts, the mill's
// wheel turns, and there are hands in the yard. All by state.work, and still at 0.
// The kits draw a works whole, standing still, and so does everybody else: the bake, the far view, a game without Life.
// Only for the place on show does Life raise each works once more with `leave` (kits/works-parts.mjs, moving())
// and put it in the works' place, in one frame, under the works' own id. From then on Life draws what was left out, at
// every zoom. If the record changes the works, the newest state wins; if Life stops, the still ones go back.
import { mix, hashOf } from './roads.mjs';
import { mark, slice } from './bench.mjs';
import { DRESS, COATS, LOADS, HITCH } from './models.mjs';
export const KITS = new Set(['pit', 'mill', 'kiln', 'foundry', 'brewery', 'farmyard', 'barn']),
  LEAVE = { wheels: 1, wagons: 1, hoists: 1, hands: 1, carts: 1, beasts: 1 };
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  ease = x => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };

// what stands loaded in a works' yard
const ON = { pit: 'coal', kiln: 'bricks', mill: 'cloth', foundry: 'iron', brewery: 'barrels', farmyard: 'hay' };
export class Works {
  constructor(life) {
    this.life = life;
    this.have = new Map();
    this.held = new Map();
    this.next = 0;
    this.stats = { works: 0, swaps: 0 };
    this.failed = new Set();
  }
  reset() {
    this.have.clear();
    this.held.clear();
    this.failed.clear();
    this.next = 0;
  }
  // Is the model on show the one without its moving parts?
  left(T, id) {
    let h = this.have.get(id);
    if (!h) return null;
    const full = T.items.get(id)?.full;
    if (h.next && full === h.next.buf) this.have.set(id, (h = h.next));
    return full === h.buf ? h : null;
  } // next: the one that waits in the queue. Until the view has put it in, the last one counts
  // Just before the view reads its log: a works we have changed is ours to change again. A name in the queue keeps the
  // view from raising the whole one, which would show everything twice for a moment.
  before(s, w, e, i) {
    if (e.type !== 'altered') {
      if (e.type === 'cleared' || e.type === 'built') {
        this.have.delete(e.id);
        this.held.delete(e.id);
      }
      return;
    }
    const b = w.buildings[e.id];
    if (
      !b ||
      !KITS.has(b.kit) ||
      b.gone != null ||
      !this.left(s.town, e.id) ||
      this.failed.has(e.id) ||
      this.life.bench.dead
    )
      return;
    const q = s.queue.get(e.id);
    if (q && q !== this.held.get(e.id)?.job) return;
    const want = mark(b);
    if (s.town.items.get(e.id).mark === want) {
      if (q) s.queue.delete(e.id);
      this.held.delete(e.id);
      return;
    }
    const job = { id: e.id, want };
    s.queue.set(e.id, job);
    this.held.set(e.id, { job, log: i, s });
  }
  // Give a works back to the view: it reads the log again from where the change was, and raises the whole one itself.
  release(id) {
    const h = this.held.get(id);
    this.held.delete(id);
    if (!h) return;
    if (h.s.queue.get(id) === h.job) h.s.queue.delete(id);
    h.s.read = Math.min(h.s.read, h.log);
    this.life.sites.follow(this.life.world);
  }
  tend(s, now = performance.now()) {
    const { life } = this,
      w = life.world,
      T = s.town;
    if (now < this.next || life.bench.busy || !life.movers.warm) return;
    let pick = null,
      n = 0;
    for (const id of this.list(w, s.id)) {
      const b = w.buildings[id],
        it = T.items.get(id);
      if (!it || b.gone != null) continue;
      n++;
      const held = this.held.get(id),
        h = this.left(T, id);
      if (this.failed.has(id) || (!held && (s.queue.has(id) || (h && it.mark === mark(b))))) continue;
      if (!held && it.mark !== mark(b)) continue;
      /* the view is about to change it: after that */ const c = [
          (it.lo[0] + it.hi[0]) / 2 + s.at[0],
          (it.lo[1] + it.hi[1]) / 2 + s.at[1],
        ],
        rank = (held ? 0 : 2) + (life.sees(...c, 60) ? 0 : 1);
      if (!pick || rank < pick.rank) pick = { rank, b, it, held, id };
    }
    this.stats.works = n;
    if (!pick) return;
    const { b, it, held, id } = pick,
      want = mark(b),
      same = it.mark === want;
    this.next = now + 500; // one at a time, and a breath between
    life.bench
      .ask({
        ...slice(w, s, b),
        whole: true,
        leave: LEAVE,
        box: same ? { lo: [it.lo[0], it.lo[1], it.lo[2] - it.F], hi: [it.hi[0], it.hi[1], it.hi[2] - it.F] } : null,
      })
      .then(
        d => this.got(d, s, id, want, held?.job),
        e => {
          console.warn(`Life, ${b.kit} ${id}: ${e.message}`);
          this.failed.add(id);
          if (held) this.release(id);
        },
      );
  }
  got(d, s, id, want, was) {
    const w = this.life.world,
      b = w.buildings[id];
    if (!s.live || !s.town?.items.has(id) || !b || b.gone != null || mark(b) !== want) return;
    /* newer news has come: tend() asks again */ const q = s.queue.get(id);
    if (q && q !== this.held.get(id)?.job) return;
    const old = s.town.items.get(id);
    if (!q && old.mark !== want) return;
    const job = { id, want, m: d.m, b: { ...b, state: { ...b.state } } };
    this.held.delete(id);
    const last = this.left(s.town, id),
      W = {
        buf: d.m.buf,
        life: d.life,
        way: d.yard?.map((p, i) => Object.assign(p, i === d.halt ? { stop: true } : {})),
        floor: d.m.F,
        at: s.at,
        b,
        seed: b.seed,
        wide: Math.max(old.hi[0] - old.lo[0], old.hi[1] - old.lo[1]) / 2,
        mid: [(old.lo[0] + old.hi[0]) / 2 + s.at[0], (old.lo[1] + old.hi[1]) / 2 + s.at[1]],
        groups: null,
      };
    if (last) {
      last.next = W;
    } else this.have.set(id, W);
    s.queue.set(id, job);
    s.ready.push(job);
    this.stats.swaps++;
  }
  list(w, place) {
    if (this.listed !== w.next + place) {
      this.listed = w.next + place;
      this.ids = Object.values(w.buildings)
        .filter(
          b => b.place === place && KITS.has(b.kit) && !w.plots[b.plot]?.far,
        ) /* a far farm is drawn with the country, not with the place */
        .map(b => b.id);
    }
    return this.ids;
  }
  // Life is stopping while the picture goes on: put the still ones back.
  giveBack(s) {
    if (!s?.live) return;
    const w = this.life.world;
    for (const id of [...this.held.keys()]) this.release(id);
    for (const [id] of this.have) {
      const b = w.buildings[id];
      if (!this.left(s.town, id) || !b || b.gone != null) continue;
      this.life.bench.ask({ ...slice(w, s, b), whole: true }).then(
        d => {
          if (!s.live || s.queue.has(id)) return;
          const job = { id, want: mark(b), m: d.m, b };
          s.queue.set(id, job);
          s.ready.push(job);
        },
        () => {},
      );
    }
    this.have.clear();
  }

  // ---- What moves
  draw(m, T, size, folk) {
    const { life } = this,
      h = life.hour,
      day = h > 5.6 && h < 18.4;
    for (const id of this.have.keys()) {
      const W = this.left(T, id);
      if (!W || !life.sees(...W.mid, W.wide + 6)) continue;
      const b = life.world.buildings[id],
        work = b.state.empty > 0 || b.state.idle ? 0 : clamp(b.state.work ?? 1);
      if (!W.groups) {
        W.groups = this.sort(W);
        W.yard = life.enter(b, W.way);
      }
      this.seed = hashOf(id);
      for (const k in W.groups) this[k]?.(m, W.groups[k], W, work, day, size, folk);
    }
  }
  sort(W) {
    const o = {};
    for (const e of W.life) {
      const [x, y, z] = e.at;
      (o[e.what] ||= []).push({ ...e, x: x + W.at[0], y: y + W.at[1], z: z + W.floor, low: z < 0.3 });
    }
    return o;
  }
  ground(e) {
    return e.low ? this.life.height(e.x, e.y) : e.z;
  }
  // The winding engine: a run of some 30 seconds, one cage up and the other down, then a rest while tubs are changed,
  // longer the less there is to wind.
  wheels(m, L, W, work, day) {
    const { life } = this,
      t = life.now,
      run = 30,
      rest = work > 0.02 ? 11 / work : 1,
      beat = run + rest,
      T = t / beat + mix(this.seed, 1) * 7,
      k = Math.floor(T),
      u = Math.min(1, ((T - k) * beat) / run),
      far = 62,
      d = far * ease(u),
      way = k % 2 ? far - d : d; // metres of rope
    for (const e of L) {
      if (e.water) {
        life.put(
          m,
          'waterwheel',
          e.x,
          e.y,
          e.z - e.R,
          e.a + Math.PI / 2,
          0,
          0,
          0,
          0,
          undefined,
          undefined,
          undefined,
          e.R,
        );
        const l = m.lists.get('waterwheel');
        l.f[(l.n - 1) * 12 + 4] = t * 0.75 * (work > 0.02 ? 1 : 0);
        continue;
      }
      const small = e.R < 1.8,
        roll = work > 0.02 ? (small ? 0 : (e.pair > 0 ? way : -way) / e.R) : 0;
      life.put(
        m,
        'pitwheel',
        e.x,
        e.y,
        e.z - e.R,
        e.a,
        roll,
        0,
        0,
        0,
        undefined,
        life.tint(e.R < 1.8 ? 0x3a3632 : 0x34302c),
        undefined,
        e.R,
      );
    }
  }
  // Wagons stand where the kit had them. On each road one at a time is drawn along to the next gap by a horse, waits to
  // be filled, and is let back.
  wagons(m, L, W, work, day, size, folk) {
    const { life } = this,
      t = life.now;
    W.roads ||= (() => {
      const R = new Map();
      for (const e of L) {
        const c = Math.cos(e.a),
          s = Math.sin(e.a),
          along = e.x * c + e.y * s,
          over = Math.round((e.y * c - e.x * s) * 2);
        (R.get(over) || R.set(over, []).get(over)).push({ e, along, c, s });
      }
      return [...R.values()].map(r => {
        r.sort((a, b) => a.along - b.along);
        const moves = [];
        r.forEach((q, i) => {
          const gap = i < r.length - 1 ? r[i + 1].along - q.along - 5.9 : 0;
          if (gap > 3.4) moves.push([i, Math.min(gap, 15), 1]);
          const g2 = i ? q.along - r[i - 1].along - 5.9 : 0;
          if (g2 > 3.4) moves.push([i, Math.min(g2, 15), -1]);
        });
        return { r, moves };
      });
    })();
    W.roads.forEach(({ r, moves }, n) => {
      const beat = 95,
        T = t / beat + mix(this.seed, n) * 5,
        k = Math.floor(T),
        mv =
          moves.length && work > 0.02 && mix(this.seed, n, k) < 0.35 + 0.65 * work
            ? moves[Math.floor(mix(this.seed, n, k + 50) * moves.length)]
            : null,
        u = (T - k) * beat,
        pace = 0.85;
      r.forEach(({ e, c, s }, i) => {
        let d = 0,
          v = 0,
          dir = 1;
        if (mv?.[0] === i) {
          const time = mv[1] / pace,
            back = beat - time - 4;
          dir = mv[2];
          d = u < time ? u * pace : u < back ? mv[1] : Math.max(0, mv[1] - (u - back) * pace);
          v = u < time ? 1 : u > back && d > 0 ? -1 : 0;
        }
        const x = e.x + c * d * dir,
          y = e.y + s * d * dir,
          g = this.ground(e) + 0.06;
        life.put(
          m,
          'truck',
          x,
          y,
          g,
          e.a,
          d * dir,
          0,
          0,
          0,
          undefined,
          this.colour(e, 1),
          e.full ? life.tint(LOADS.coal) : undefined,
          1,
        );
        if (v > 0 && d > 0.05) {
          const a = e.a + (dir < 0 ? Math.PI : 0),
            q = 4.6;
          life.put(
            m,
            'shire',
            x + c * q * dir - s * 1.7,
            y + s * q * dir + c * 1.7,
            life.height(x, y),
            a,
            d,
            1,
            0,
            0,
            life.tint(COATS.horse[(n + k) % COATS.horse.length]),
            undefined,
            undefined,
            1,
          );
          if (folk)
            life.man(
              m,
              'worker',
              k * 3 + n,
              x + c * (q + 1) * dir - s * 2.7,
              y + s * (q + 1) * dir + c * 2.7,
              life.height(x, y),
              a,
              d,
              1,
              0,
              0,
              size,
            );
        }
      });
    });
  }
  colour(e, i) {
    const q = e.cols[Math.min(i, e.cols.length - 1)];
    return q ? this.life.tone(q) : undefined;
  }
  // The sack chain: up full, a pause at the loft door, down empty.
  hoists(m, L, W, work, day) {
    const { life } = this,
      t = life.now;
    L.forEach((e, i) => {
      const H = e.top - 0.4,
        base = e.z,
        beat = 34 + 30 * (1 - work),
        u = (t + 20 * mix(this.seed, i, 7)) % beat,
        up = work > 0.02 && day ? (u < 14 ? ease(u / 14) : u < 19 ? 1 : u < 27 ? 1 - ease((u - 19) / 8) : 0) : 0.45,
        z = base + up * (H - 1.1);
      life.put(m, 'rope', e.x, e.y, z + 1, e.a, Math.max(0.05, base + H - z - 1), 0, 0, 0);
      if (!(work > 0.02 && day) || u < 17 || u > 27) life.put(m, 'sack', e.x, e.y, z, e.a, 0, 0, 0, 0);
    });
  }
  // Hands in the yard, where the kit had them: at it with a shovel, a rest on the handle, a word with the next man.
  hands(m, L, W, work, day, size, folk) {
    if (!folk || !(work > 0) || (!day && W.b.kit !== 'pit')) return;
    const { life } = this,
      t = life.now;
    L.forEach((e, i) => {
      if (!day && i % 3) return;
      const r = k => mix(this.seed, i, k),
        u = (t / (23 + 14 * r(1)) + r(2)) % 1,
        busy = u < 0.72,
        a = e.a + (r(3) - 0.5) * 1.2 + (busy ? 0 : 1.1 * Math.sin((u - 0.72) * 11));
      life.man(
        m,
        'worker',
        this.seed + i * 3,
        e.x,
        e.y,
        this.ground(e),
        a,
        busy ? t * (0.42 + 0.12 * r(4)) + r(5) : 0,
        0,
        0,
        busy ? 1 : 0,
        size,
      );
      if (busy)
        life.put(
          m,
          'shovel',
          e.x,
          e.y,
          this.ground(e),
          a,
          t * (0.42 + 0.12 * r(4)) + r(5),
          0,
          0,
          1,
          undefined,
          undefined,
          undefined,
          size,
        );
    });
  }
  beasts(m, L, W, work, day, size) {
    const { life } = this,
      t = life.now;
    L.forEach((e, i) => {
      const cow = e.kind === 'cow',
        g = clamp(Math.sin(t * 0.1 + i * 2.1) * 2.5);
      life.put(
        m,
        cow ? 'cow' : 'horse',
        e.x,
        e.y,
        this.ground(e),
        e.a,
        0,
        0,
        0,
        g * 0.9,
        life.tint(COATS[cow ? 'cow' : 'horse'][(i + (this.seed & 7)) % COATS[cow ? 'cow' : 'horse'].length]),
        0xff000000 | ((i + 1) * 2654435),
        undefined,
        1,
      );
    });
  }
  // A cart left standing in the yard. Where the carts of the roads come in themselves, theirs are enough.
  carts(m, L, W) {
    const { life } = this,
      t = life.now;
    L.forEach((e, i) => {
      if (W.yard) return;
      const kind = e.dray ? 'dray' : 'cart',
        c = Math.cos(e.a),
        s = Math.sin(e.a),
        led = e.led !== false && mix(this.seed, i, 3) < 0.75,
        g = this.ground(e),
        load = e.load ? (e.load === 'barrels' ? life.tint(LOADS.beer) : life.tone(e.load)) : undefined;
      life.put(
        m,
        kind === 'dray' && e.load !== 'barrels' ? 'waggon' : kind,
        e.x,
        e.y,
        g,
        e.a,
        0,
        0,
        0,
        0,
        life.tint(DRESS.coat[i % 9]),
        this.colour(e, 0),
        load,
        1,
        load && (e.load === 'barrels' ? 'barrels' : ON[W.b.kit] || 'goods'),
      );
      if (led) {
        const H = HITCH[kind === 'dray' && e.load !== 'barrels' ? 'waggon' : kind];
        life.put(
          m,
          'shire',
          e.x + c * H,
          e.y + s * H,
          life.height(e.x + c * H, e.y + s * H),
          e.a,
          0,
          0,
          0,
          clamp(Math.sin(t * 0.12 + i) * 3 - 1.6) * 0.5,
          life.tint(COATS.horse[((this.seed + i) & 7) % COATS.horse.length]),
          undefined,
          undefined,
          1,
        );
      }
    });
  }
}
