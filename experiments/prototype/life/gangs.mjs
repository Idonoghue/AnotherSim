// Men at work in the open: the gangs of Works above all, whom the player pays every month, each where it is. How many
// there are is what the books say: gangs, relief work, a road being made up, new streets, houses mended, works built on
// to.
// A gang has a stretch of road by the verge, with stone tipped beside it, and carts go round them. It moves on when the
// month does, if nobody is looking.
import { mix, hashOf } from './roads.mjs';
import { DRESS, LOADS } from './models.mjs';
const STONE = 0x8e887c,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

// How far a gang's things reach along the road, from its first trestle to its last.
const yard = g => ({ from: -9 - 2.3 * (g.making ? 4 : 2), to: 3 + g.men * 1.75 });
export class Gangs {
  constructor(life) {
    this.life = life;
    this.list = [];
    this.stats = { gangs: 0, men: 0 };
  }
  plan() {
    const { world: w, net } = this.life,
      E = w.econ,
      want = [],
      here = this.life.place,
      home = w.places[here],
      roads = Object.values(w.roads).filter(r => r.mode !== 'rail' && r.gone == null);
    if (!home) return;
    // The gangs of Works, each where it is this month (sim/gangs.mjs). Those at a job are drawn with the job, and one
    // that
    // leads relief work with that
    for (const g of E.gangs || []) {
      const r = g.at?.kind === 'road' && w.roads[g.at.road];
      if (r && r.gone == null)
        want.push({
          ...{ key: g.id, road: r, near: r.a === here || r.b === here ? here : null },
          ...{ reach: [260, 1100], men: g.men },
        });
      if (g.at?.kind === 'streets') {
        // In one street this month and in another the next, those first that want it most
        const L = Object.values(w.streets)
            .filter(s => s.place === g.at.place && s.gone == null && !s.far && s.pts.length > 1)
            .sort((a, b) => (b.wear || 0) - (a.wear || 0) || (a.id < b.id ? -1 : 1))
            .slice(0, 6),
          s = L[(w.t + hashOf(g.id)) % Math.max(1, L.length)];
        if (s) want.push({ key: g.id, street: s.id, part: 0.2 + 0.6 * mix(hashOf(g.id), w.t), men: g.men });
      }
    }
    // Relief: people without other work, mending the roads round their own place.
    for (const q of E.relief || [])
      if (q.at > 0.5) {
        const L = roads.filter(r => r.a === q.place || r.b === q.place);
        for (let i = 0; i < Math.min(5, Math.ceil(q.at / 7)); i++)
          want.push({
            key: `relief${q.place}${i}`,
            road: L[i % L.length],
            near: q.place,
            reach: [120, 700],
            men: Math.min(7, Math.round(q.at - i * 7)),
            relief: true,
          });
      }
    for (const s of E.sites || []) {
      if (!(s.at > 0.4)) continue;
      const k = 1 - s.work / (s.workAll || s.work || 1);
      if (s.kind === 'road' && w.roads[s.road])
        for (const [i, d] of [
          [0, 0],
          [1, 60],
        ])
          want.push({
            key: s.id + '/' + i,
            road: w.roads[s.road],
            part: clamp(k * 0.94 + 0.03),
            shift: d,
            men: Math.min(9, 3 + Math.round(s.at / 3)),
            roller: i === 0,
            making: true,
          });
      if (s.kind === 'streets') {
        const on = [...new Set((s.plots || []).map(p => w.plots[p]?.on))].filter(q => w.streets[q]);
        on.slice(0, 3).forEach((q, i) =>
          want.push({
            key: s.id + '/' + i,
            street: q,
            part: 0.2 + 0.6 * k,
            men: Math.min(6, 2 + Math.round(s.at / 2)),
            making: true,
          }),
        );
      }
    }
    const was = new Map(this.list.map(g => [g.key, g])),
      out = [];
    for (const q of want) {
      if (q.men < 1) continue;
      const old = was.get(q.key),
        g = this.spot(q);
      if (!g) {
        if (old) out.push(old);
        continue;
      }
      if (old && Math.hypot(old.x - g.x, old.y - g.y) < 4) {
        old.men = q.men;
        out.push(old);
        was.delete(q.key);
        continue;
      }
      if (old && this.life.sees(old.x, old.y, 25)) {
        old.men = q.men;
        out.push(old);
        was.delete(q.key);
        continue;
      }
      if (this.life.sees(g.x, g.y, 25) && !this.life.fresh) {
        if (old) {
          out.push(old);
          was.delete(q.key);
        } else this.later = true;
        continue;
      }
      out.push(g);
      was.delete(q.key);
    }
    for (const g of was.values())
      if (!this.life.fresh && this.life.sees(g.x, g.y, 25)) {
        g.last = true;
        out.push(g);
      }
    this.list = out;
    this.stats.gangs = out.length;
  }
  // Where this month's stretch is.
  spot(q) {
    const { life } = this,
      { world: w, net } = life,
      h = hashOf(q.key),
      t = w.t;
    let P,
      L = 0,
      S = [0];
    P = q.street ? w.streets[q.street].pts : q.road?.pts;
    if (!P || P.length < 2) return null;
    for (let i = 1; i < P.length; i++) S.push((L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])));
    let s = q.part !== undefined ? clamp(q.part * L + (q.shift || 0), 8, L - 8) : null;
    if (s === null) {
      if (q.near) {
        const c = q.reach[0] + (q.reach[1] - q.reach[0]) * mix(h, t);
        s = q.road.a === q.near ? c : L - c;
      } else s = L * (0.12 + 0.76 * mix(h, t));
      s = clamp(s, 20, L - 20);
    }
    let i = 1;
    while (i < P.length - 1 && S[i] < s) i++;
    const f = (s - S[i - 1]) / (S[i] - S[i - 1] || 1),
      x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f,
      y = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f,
      n = net.near(x, y, { foot: false });
    if (!n || n.e.deck) return null;
    for (const b of net.spans)
      if (Math.hypot((b.a[0] + b.b[0]) / 2 - n.x, (b.a[1] + b.b[1]) / 2 - n.y) < 48) return null;
    const e = n.e,
      k = Math.max(
        1,
        e.S.findIndex(v => v >= n.s),
      ),
      a = Math.atan2(e.pts[k][1] - e.pts[k - 1][1], e.pts[k][0] - e.pts[k - 1][0]) + (mix(h, t, 2) < 0.5 ? Math.PI : 0),
      side = e.w / 2 - 0.7;
    return { ...q, h, x: n.x, y: n.y, a, w: e.w, ox: n.x - Math.sin(a) * side, oy: n.y + Math.cos(a) * side };
  }
  // For the carts: something that stands at the side of the road.
  blocks() {
    return this.list.map(g => ({
      x: g.ox,
      y: g.oy,
      a: g.a,
      tail: 1 - yard(g).from,
      nose: yard(g).to + 1,
      v: 0,
      wait: 1,
      rank: -1,
      gang: true,
    }));
  }
  draw(m, size) {
    const { life } = this,
      t = life.now,
      h = life.hour;
    let men = 0;
    if (this.later && this.month !== life.world.t) {
      this.month = life.world.t;
    }
    if (this.list.some(g => g.last && !life.sees(g.x, g.y, 25)))
      this.list = this.list.filter(g => !g.last || life.sees(g.x, g.y, 25));
    const day = h > 6.2 && h < 18.2;
    for (const g of this.list) {
      if (!life.sees(g.x, g.y, 24)) continue;
      const c = Math.cos(g.a),
        s = Math.sin(g.a),
        at = (u, v) => [g.ox + c * u - s * v, g.oy + s * u + c * v],
        put = (k, u, v, a, o = {}) => {
          const [x, y] = at(u, v);
          life.put(
            m,
            k,
            x,
            y,
            life.height(x, y) + (o.up || 0),
            g.a + a,
            o.dist || 0,
            o.walk || 0,
            0,
            o.pose || 0,
            o.A,
            o.B,
            o.C,
            o.size ?? 1,
          );
        },
        man = (i, u, v, a, o) => {
          const [x, y] = at(u, v);
          life.man(m, 'navvy', g.h + i * 7, x, y, life.height(x, y), g.a + a, o.dist, o.walk || 0, 0, o.pose, size);
        },
        r = k => mix(g.h, k),
        stone = life.tint(STONE);
      for (let i = 0; i < (g.making ? 4 : 2); i++)
        put('stones', -6.5 - i * 2.3, 0.75 + 0.2 * r(i), r(i + 4) * 6, { A: stone, size: 0.8 + 0.35 * r(i + 8) });
      {
        const dark = life.dark > 0.3;
        const Y = yard(g);
        for (const [u, e] of [
          [Y.from, 0],
          [Y.to, 1],
        ]) {
          put('trestle', u, -0.5, 0);
          if (dark) put('redlamp', u, 0.6, 0, { up: 0.98 });
        }
        put('hut', Y.from + 1.7, 0.95, -1.57);
        if (dark || life.season < 3 || life.season > 10) {
          put('brazier', Y.from + 0.7, 0.1, 0);
          if (dark) put('pool', Y.from + 0.7, 0.1, 0, { size: 3.4 });
        }
        if (!day) man(9, Y.from + 1.6, 0.3, 3.6, {});
      }
      if (!day) {
        put('barrow', -4.4, 0.4, 0.3, { C: stone });
        continue;
      }
      for (let i = 0; i < g.men; i++) {
        const wheel = i === g.men - 1 && g.men > 2;
        men++;
        if (wheel) {
          const d = 6.5 + g.men * 0.9,
            T = d / 1.1,
            beat = 2 * T + 14,
            u = (t + r(20) * 60) % beat,
            full = u < T,
            q = u < T ? u * 1.1 : u < T + 6 ? d : u < 2 * T + 6 ? d - (u - T - 6) * 1.1 : 0,
            go = u < T || (u > T + 6 && u < 2 * T + 6),
            x = -5.6 + q,
            a = u < T + 5 || u > 2 * T + 7 ? 0 : Math.PI;
          put('barrow', x + (a ? -0.95 : 0.95), -1.15, a, { C: full ? stone : undefined });
          man(i, x + (a ? 0.35 : -0.35), -1.15, a, { dist: u * 1.1, walk: go ? 1 : 0, pose: 0.7 });
          continue;
        }
        const x = -1.5 + i * 1.75 + 0.5 * r(i + 30),
          v = -0.3 - (i % 2) * 1.05,
          beat = 17 + 9 * r(i + 40),
          u = (t / beat + r(i + 50)) % 1,
          busy = u < 0.78,
          a = (i % 2 ? 1.9 : -1.2) + (r(i + 60) - 0.5),
          k = t * (0.4 + 0.14 * r(i + 70)) + r(i);
        man(i, x, v, a, { dist: busy ? k : 0, pose: busy ? 1 : 0 });
        if (busy) put(['shovel', 'pick', 'rake'][(i + (g.h & 1)) % 3], x, v, a, { dist: k, pose: 1, size });
      }
      // The roller goes to and fro over what has been laid.
      if (g.roller) {
        const run = 34,
          v = 0.7,
          beat = (2 * run) / v + 8,
          u = t % beat,
          T = run / v,
          back = u > T + 4,
          q = back ? run - Math.min(run, (u - T - 4) * v) : Math.min(run, u * v);
        put('roller', 14 + q, -g.w / 2 + 0.2, 0, { dist: q });
      }
    }
    this.stats.men = men;
  }
}
