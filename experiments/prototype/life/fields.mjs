// Work on the land, by the month of view.sky() and by what the crop is at (YEAR in kits/land-ground.mjs): ploughing,
// drilling, hoeing, mowing, turning the hay and carting it, reaping, stooks, lifting roots.
// As many gangs as the farms have hands for. A gang works one field up and down its rows; where it is follows from the
// clock.
import { mix, hashOf } from './roads.mjs';
import { Track, inPoly, middle } from './track.mjs';
import { lookOf } from '../kits/land-ground.mjs';
import { h2 } from '../../buildings/biome.mjs';
import { DRESS, COATS, LOADS } from './models.mjs';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  HAY = 0xb9ac68,
  STRAW = 0xc4a350;
// What is done to a crop in a month, if anything. look: the crop's own name for its state.
export function task(crop, look, month) {
  if (look === 'bare')
    return [9, 10, 11, 0, 1, 2].includes(month) || (crop === 'plough' && month < 5)
      ? 'plough'
      : crop === 'plough'
        ? 'harrow'
        : null;
  if (look === 'drilled') return 'drill';
  if (look === 'seedling' || (look === 'leafy' && month === 6)) return 'hoe';
  if (look === 'hayRipe') return 'mow';
  if (look === 'mown') return 'hay';
  if (look === 'gold') return 'reap';
  if (look === 'stubble') return month === 8 || month === 9 ? (month === 9 ? 'plough' : 'cart') : null;
  if (look === 'lifted') return month === 10 || month === 11 ? 'lift' : null;
  return null;
}
const longest = p => {
  let bd = 0,
    a = 0;
  const k = Math.max(1, p.length >> 2);
  for (let i = 0; i < p.length; i += k) {
    const q = p[(i + k) % p.length],
      d = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]);
    if (d > bd) {
      bd = d;
      a = Math.atan2(q[1] - p[i][1], q[0] - p[i][0]);
    }
  }
  return a;
}; // the way the rows run, as in world/scape.mjs

export class Fields {
  constructor(life) {
    this.life = life;
    this.list = [];
    this.ready = new Map();
    this.stats = { gangs: 0, shown: 0 };
  }
  plan() {
    const { world: w, place, season } = this.life,
      mo = Math.floor(season) % 12,
      home = w.places[place];
    this.list = [];
    if (!home) return;
    let hands = 0;
    for (const f of Object.values(w.firms))
      if (f.open && w.buildings[f.building]?.kit === 'farmyard' && f.place === place) hands += f.hands;
    const c = [home.at[0] + home.W / 2, home.at[1] + home.D / 2],
      jobs = [];
    for (const f of Object.values(w.fields)) {
      if (f.gone != null || f.crop === 'pasture') continue;
      const P = f.poly,
        m = middle(P);
      if (Math.hypot(m[0] - c[0], m[1] - c[1]) > 2600) continue;
      const seed = Math.floor(h2(Math.round(P[0][0]), Math.round(P[0][1]), 9) * 1e4),
        look = lookOf(f.crop, mo, seed),
        k = task(f.crop, look, mo);
      if (k || (look === 'stubble' && mo === 7) || look === 'mown')
        jobs.push({
          f,
          m,
          k: k || 'stand',
          look,
          h: hashOf(f.id),
          d: Math.hypot(m[0] - c[0], m[1] - c[1]) * (0.7 + 0.6 * mix(hashOf(f.id), mo)),
        });
    }
    jobs.sort((a, b) => a.d - b.d);
    const n = Math.max(2, Math.round(hands / 7));
    jobs.forEach((j, i) => {
      if (i < n) this.list.push(j);
      else if (j.look === 'mown' || j.look === 'stubble') this.list.push({ ...j, k: 'stand' });
    });
    this.stats.gangs = Math.min(n, jobs.length);
  }
  // The rows of a field and a round of them: up the even ones, back down the odd ones. gap: metres between rows; wide:
  // rows round which a team turns.
  rows(j) {
    const key = j.f.id + j.k + j.f.ha; /* a field may be divided */
    let R = this.ready.get(key);
    if (R) return R;
    const P = j.f.poly,
      a = longest(P),
      c = Math.cos(a),
      s = Math.sin(a),
      [mx, my] = j.m,
      gap = { plough: 2.6, harrow: 3, drill: 2.8, mow: 1.9, reap: 2, hay: 5.2, hoe: 9, lift: 6 }[j.k] || 5;
    let v0 = 1e9,
      v1 = -1e9;
    for (const p of P) {
      const v = -(p[0] - mx) * s + (p[1] - my) * c;
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const L = [],
      cut = v => {
        const X = [];
        for (let i = 0, k = P.length - 1; i < P.length; k = i++) {
          const A = P[k],
            B = P[i],
            a1 = -(A[0] - mx) * s + (A[1] - my) * c - v,
            b1 = -(B[0] - mx) * s + (B[1] - my) * c - v;
          if (a1 > 0 !== b1 > 0) {
            const t = a1 / (a1 - b1),
              x = A[0] + (B[0] - A[0]) * t,
              y = A[1] + (B[1] - A[1]) * t;
            X.push((x - mx) * c + (y - my) * s);
          }
        }
        X.sort((p, q) => p - q);
        return X.length > 1 && X.at(-1) - X[0] > 44 ? [X[0] + 13, X.at(-1) - 13] : null;
      },
      at = (u, v) => [mx + c * u - s * v, my + s * u + c * v];
    const many = 18,
      from = v0 + 12 + (v1 - v0 - 24 - many * gap) * mix(j.h, Math.floor(this.life.season));
    for (let i = 0; i < many; i++) {
      const v = from + i * gap;
      if (v < v0 + 10 || v > v1 - 10) continue;
      const q = cut(v);
      if (q) L.push([v, q]);
    }
    if (L.length < 4) {
      this.ready.set(key, (R = { none: true }));
      return R;
    }
    const pts = [],
      up = L.filter((_, i) => i % 2 === 0),
      down = L.filter((_, i) => i % 2).reverse();
    let way = 1;
    for (const [v, [u0, u1]] of [...up, ...down]) {
      pts.push(...(way > 0 ? [at(u0, v), at(u1, v)] : [at(u1, v), at(u0, v)]));
      way = -way;
    }
    if ((up.length + down.length) % 2) pts.push(at(L[0][1][0] - 0, (L[0][0] + (down.at(-1)?.[0] ?? L[0][0])) / 2));
    const marks = [];
    for (let v = v0 + 8; v < v1 - 8; v += j.look === 'mown' ? 13 : 11) {
      const q = cut(v);
      if (q)
        for (let u = q[0]; u < q[1]; u += j.look === 'mown' ? 14 : 12)
          marks.push([...at(u + 3 * mix(j.h, u | 0, v | 0), v + 2 * mix(j.h, v | 0, u | 0)), mix(j.h, u | 0, v | 0)]);
    }
    R = { track: new Track(pts, { loop: true, step: 1.6, smooth: 3 }), a, c, s, marks, at };
    this.ready.set(key, R);
    if (this.ready.size > 40) this.ready.delete(this.ready.keys().next().value);
    return R;
  }
  draw(m, size, folk, ppm) {
    const { life } = this,
      t = life.now,
      h = life.hour,
      day = h > 5.9 && h < 18.6;
    let shown = 0,
      made = 0;
    for (const j of this.list) {
      if (!life.sees(...j.m, 150)) continue;
      if (!this.ready.has(j.f.id + j.k) && made++) continue;
      const R = this.rows(j);
      if (R.none) continue;
      shown++;
      // Haycocks and stooks, until they are carted.
      if (ppm > 1.4 && (j.look === 'mown' || (j.look === 'stubble' && Math.floor(life.season) < 9)))
        for (const [x, y, q] of R.marks)
          if (q > 0.16 && life.sees(x, y, 2))
            life.put(
              m,
              j.look === 'mown' ? 'haycock' : 'stook',
              x,
              y,
              life.height(x, y),
              q * 6.28,
              0,
              0,
              0,
              0,
              life.tint(j.look === 'mown' ? HAY : STRAW),
              undefined,
              undefined,
              0.85 + 0.3 * q,
            );
      if (!day) continue;
      this[j.k]?.(m, j, R, t, size, folk);
    }
    this.stats.shown = shown;
  }
  // Something drawn by horses along the rows: n horses abreast (or in a line), what they draw, who walks behind.
  team(m, j, R, s, { horses, pull, hitch, behind, paint = 0x7a3428, driver = 0, roll = 1 }) {
    const { life } = this,
      o = (this.o ||= {}),
      q = (this.q ||= {});
    R.track.at(s + hitch + 1.4, o);
    if (!life.sees(o.x, o.y, 14)) return null;
    for (let i = 0; i < horses; i++) {
      const e = (i - (horses - 1) / 2) * 1.05,
        x = o.x - Math.sin(o.a) * e,
        y = o.y + Math.cos(o.a) * e;
      life.put(
        m,
        'shire',
        x,
        y,
        life.height(x, y),
        o.a,
        s + i * 0.4,
        1,
        0,
        0,
        life.tint(COATS.horse[((j.h + i * 3) & 15) % COATS.horse.length]),
        undefined,
        undefined,
        1,
      );
    }
    R.track.at(s, q);
    const a = Math.atan2(o.y - q.y, o.x - q.x);
    if (pull)
      life.put(
        m,
        pull,
        q.x,
        q.y,
        life.height(q.x, q.y),
        a,
        s * roll,
        0,
        0,
        0,
        life.tint(DRESS.coat[j.h & 7]),
        life.tint(paint),
        undefined,
        1,
      );
    if (behind) {
      R.track.at(s - behind, q);
      life.man(m, 'worker', j.h >> 3, q.x, q.y, life.height(q.x, q.y), q.a, s * 1.05, 1, 0, 0.7);
    }
    return q;
  }
  plough(m, j, R, t) {
    const n = 1 + (j.h & 1);
    for (let i = 0; i < n; i++) {
      const s = t * 0.92 + R.track.L * (i / n + mix(j.h, 1)),
        q = this.team(m, j, R, s, { horses: 2, pull: 'plough', hitch: 1.9, behind: 1.75 });
      if (q) this.gulls(m, R, s, j, t);
    }
  }
  // Birds go down on the fresh furrow and up again.
  gulls(m, R, s, j, t) {
    const { life } = this,
      o = (this.b ||= {});
    for (let i = 0; i < 11; i++) {
      const r = k => mix(j.h, i, k),
        T = t / (6 + 5 * r(1)) + r(2),
        k = Math.floor(T),
        u = T - k,
        fly = u < 0.4,
        q = k => R.track.at(s - 7 - 16 * mix(j.h, i, k + 9), {});
      R.track.at(s - 6 - 15 * r(3), o);
      const x = o.x + 3.2 * Math.sin(t * 0.31 + i * 2.1) * (fly ? 1.6 : 1),
        y = o.y + 3.2 * Math.cos(t * 0.23 + i * 1.7) * (fly ? 1.6 : 1),
        z = fly ? Math.sin((u / 0.4) * Math.PI) * (2.4 + 2 * r(5)) : 0.1;
      life.put(
        m,
        'bird',
        x,
        y,
        life.height(x, y) + z,
        t * 0.3 + i,
        0,
        0,
        0,
        0,
        life.tint(i % 3 ? 0xd8d6d0 : 0x26262a),
        undefined,
        undefined,
        1.15,
      );
    }
  }
  harrow(m, j, R, t) {
    this.team(m, j, R, t * 0.95 + R.track.L * mix(j.h, 1), {
      horses: 2,
      pull: 'drill',
      hitch: 2,
      behind: 2,
      paint: 0x5a4a3a,
    });
  }
  drill(m, j, R, t) {
    this.team(m, j, R, t * 0.95 + R.track.L * mix(j.h, 1), { horses: 2, pull: 'drill', hitch: 2, behind: 1.9 });
  }
  mow(m, j, R, t) {
    for (const i of [0, 0.5])
      this.team(m, j, R, t * 1.05 + R.track.L * (i + mix(j.h, 1)), {
        horses: 2,
        pull: 'mower',
        hitch: 2.1,
        paint: 0x8a3a2c,
      });
  }
  reap(m, j, R, t, size, folk) {
    const s = t * 1.05 + R.track.L * mix(j.h, 1);
    this.team(m, j, R, s, { horses: 3, pull: 'binder', hitch: 2.2, paint: 0x3c5a40 });
    if (folk) this.line(m, j, R, s - 24, 6, 2.6, 0.25, t, size);
  }
  // People in a line across the rows, working slowly forward.
  line(m, j, R, s, n, gap, pace, t, size, tool = null) {
    const { life } = this,
      o = (this.l ||= {});
    R.track.at(s, o);
    if (!life.sees(o.x, o.y, 16)) return;
    for (let i = 0; i < n; i++) {
      const e = (i - (n - 1) / 2) * gap,
        r = k => mix(j.h, i, k),
        x = o.x - Math.sin(o.a) * e + Math.cos(o.a) * 1.6 * (r(1) - 0.5),
        y = o.y + Math.cos(o.a) * e + Math.sin(o.a) * 1.6 * (r(1) - 0.5),
        w = r(2) < 0.45,
        busy = (t / (15 + 9 * r(3)) + r(4)) % 1 < 0.82,
        k = t * (0.42 + 0.14 * r(5)) + r(6),
        z = life.height(x, y),
        a = o.a + (r(7) - 0.5) * 0.7;
      life.man(m, w ? 'fieldwoman' : 'worker', j.h + i * 5, x, y, z, a, busy ? k : 0, 0, 0, busy ? 1 : 0, size);
      if (busy && tool) life.put(m, tool, x, y, z, a, k, 0, 0, 1, undefined, undefined, undefined, size);
    }
  }
  hoe(m, j, R, t, size, folk) {
    if (folk) this.line(m, j, R, t * 0.12 + R.track.L * mix(j.h, 1), 8, 1.7, 0.12, t, size, 'shovel');
  }
  // Turning and cocking the hay, and a waggon being loaded.
  hay(m, j, R, t, size, folk) {
    if (folk) this.line(m, j, R, t * 0.2 + R.track.L * mix(j.h, 1), 7, 2.2, 0.2, t, size, 'rake');
    this.load(m, j, R, t, size, folk, HAY);
  }
  cart(m, j, R, t, size, folk) {
    this.load(m, j, R, t, size, folk, STRAW);
  }
  lift(m, j, R, t, size, folk) {
    if (folk) this.line(m, j, R, t * 0.1 + R.track.L * mix(j.h, 1), 7, 1.8, 0.1, t, size, 'shovel');
    this.load(m, j, R, t, size, 0, 0x8a6a4a);
  }
  // A waggon goes a little way, stands while it is loaded, and goes on.
  load(m, j, R, t, size, folk, hex) {
    const { life } = this,
      beat = 46,
      T = t / beat + mix(j.h, 5) * 9,
      k = Math.floor(T),
      u = (T - k) * beat,
      go = 15 / 0.9,
      s = R.track.L * mix(j.h, 6) + k * 15 + Math.min(15, u * 0.9),
      o = (this.w ||= {}),
      q = (this.e ||= {}),
      walk = u < go ? 1 : 0;
    R.track.at(s, o);
    if (!life.sees(o.x, o.y, 16)) return;
    R.track.at(s + 4.4, q);
    const a = Math.atan2(q.y - o.y, q.x - o.x);
    life.put(
      m,
      'waggon',
      o.x,
      o.y,
      life.height(o.x, o.y),
      a,
      s,
      0,
      0,
      0,
      undefined,
      life.tint(0x34506a),
      life.tint(hex),
      1,
      'hay',
    );
    life.put(
      m,
      'shire',
      q.x,
      q.y,
      life.height(q.x, q.y),
      q.a,
      s,
      walk,
      0,
      walk ? 0 : 0.3 * clamp(Math.sin(t * 0.3) * 2),
      life.tint(COATS.horse[j.h & 3]),
      undefined,
      undefined,
      1,
    );
    if (!folk) return;
    for (let i = 0; i < 4; i++) {
      const e = i % 2 ? 2 : -2,
        f = i < 2 ? -1.1 : 1,
        x = o.x + Math.cos(a) * f - Math.sin(a) * e,
        y = o.y + Math.sin(a) * f + Math.cos(a) * e,
        b = t * 0.4 + i * 0.3;
      life.man(
        m,
        'worker',
        i + j.h,
        x,
        y,
        life.height(x, y),
        walk ? a : a + (e > 0 ? -1.57 : 1.57),
        walk ? s : b,
        walk,
        0,
        walk ? 0 : 1,
        size,
      );
      if (!walk)
        life.put(
          m,
          'rake',
          x,
          y,
          life.height(x, y),
          a + (e > 0 ? -1.57 : 1.57),
          b,
          0,
          0,
          1,
          undefined,
          undefined,
          undefined,
          size,
        );
    }
  }
}
