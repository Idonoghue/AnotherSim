// Carts on the real roads. What moves is last month's goods, `econ.moved`: so many tonnes from here to there put so many carts on that road, loaded one way and empty the other.
// Each cart goes round for ever: loads at A, walks its road, unloads at B, walks home. So none has to appear or vanish. When trade changes, carts are added or taken off while nobody is looking.
// They move in steps of a fifth of a second: keep left, keep a length behind the one in front, pull out round one that stands, give way where ways cross, and make room in a narrow lane.
import { Line, back, mix, hashOf } from './roads.mjs'; import { ways } from '../sim/index.mjs'; import { HITCH, LOADS, COATS, DRESS } from './models.mjs';
export const PACE = 1.3, TRIPS = 3.2e-5; // PACE: a horse's walk, metres a second. TRIPS: carts a second for each tonne a month. Some thirty times the truth, or a road would show one cart an hour
const MOST = 420, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const MAKER = { coal: ['pit'], brick: ['kiln'], castings: ['foundry'], cloth: ['mill'], beer: ['brewery'], grain: ['farmyard'] }, TAKER = { coal: ['mill', 'kiln', 'foundry', 'brewery', 'shop'], grain: ['brewery', 'mill', 'shop'], beer: ['inn', 'shop'], flax: ['mill'], iron: ['foundry'], brick: ['site', 'kiln', 'shop'] };
const CARRY = { coal: [['cart', 1.25], ['waggon', .55]], grain: [['waggon', .75]], flax: [['waggon', 1.6]], cloth: [['van', 1.6]], brick: [['cart', 1.5]], iron: [['waggon', .9]], castings: [['waggon', 1]], beer: [['dray', 1.4]], goods: [['van', 2.4]] }; // what carries it, and how many carts that makes
export const lane = e => e.w < 3 ? 0 : Math.min(1.55, Math.max(.45, e.w / 2 - 1.2));
const speed = (e, up, ferry) => ferry ? .7 : PACE / (1 + 5.5 * Math.max(0, up) + 1.6 * Math.max(0, -up)) * (1 - .3 * Math.round(clamp(e.wear) * 4) / 4);

export class Carts {
  constructor(life) { this.life = life; this.list = []; this.lines = new Map(); this.queue = []; this.want = new Map(); this.stats = { carts: 0, lines: 0 }; }
  // The month's traffic: circuits, and how many carts on each.
  plan() {
    const { world: w, net } = this.life, E = w.econ, D = ways(w), want = new Map(), gate = E.gate, by = {}; for (const b of Object.values(w.buildings)) if (b.gone == null) ((by[b.place] ||= {})[b.kit] ||= []).push(b); for (const s of E.sites || []) if (s.plot && s.work > 0) ((by[s.place] ||= {}).site ||= []).push({ id: s.id, plot: s.plot }); for (const p in by) for (const k in by[p]) by[p][k].sort((a, b) => hashOf(a.id) - hashOf(b.id));
    const at = (place, kits, k) => { for (const kit of kits) { const L = by[place]?.[kit]?.filter(b => kit !== 'shop' || !b.state.empty && !b.state.shut); if (L?.length) return L[k % L.length]; } return null; }, station = by[gate]?.station?.[0], sums = new Map();
    for (const [k, t] of Object.entries(E.moved || {})) { let [a, b, g] = k.split('>'); if (!MAKER[g] && !TAKER[g]) g = 'goods'; const q = `${a}>${b}>${g}`; sums.set(q, (sums.get(q) || 0) + t); }
    for (const [k, t] of sums) { const [a, b, g] = k.split('>'), A = a === 'outside' ? gate : a, B = b === 'outside' ? gate : b, via = A === B ? [] : D[A]?.[B]?.via; if (!via) continue;
      const kinds = CARRY[g] || CARRY.goods, heads = t * TRIPS, split = Math.min(3, Math.ceil(t / 40)); kinds.forEach(([kind, many], j) => { for (let i = 0; i < split; i++) { const from = a === 'outside' ? station : at(A, MAKER[g] || ['shop'], i), to = b === 'outside' ? station : at(B, TAKER[g] || ['shop'], i + j); if (!from || !to || from === to) continue; const id = `${from.plot}>${to.plot}`, key = `${id}>${g}>${kind}`; want.set(key, { key, id, from: from.plot, to: to.plot, via, good: g, kind, rate: heads * many / kinds.length / split + (want.get(key)?.rate || 0) }); } }); }
    // The town's own traffic: a tradesman's round from shop to houses and home again, in step with what the shops do.
    for (const p in w.places) { const shops = (by[p]?.shop || []).filter(b => !b.state.empty && !b.state.shut), homes = Object.values(w.buildings).filter(b => b.gone == null && b.place === p && b.people > 0 && b.use === 'home'), busy = clamp(E.at?.[p]?.work ?? 1, .15, 1); if (!shops.length || homes.length < 4) continue; const n = Math.max(1, Math.round(shops.length * .16 * busy)); for (let i = 0; i < n; i++) { const s = shops[i * 7 % shops.length], h = [0, 1, 2].map(k => homes[Math.floor(mix(hashOf(s.id), i, k) * homes.length)]), key = `round>${s.id}>${i}`; want.set(key, { key, id: key, from: s.plot, round: h.map(b => b.plot), via: null, good: 'goods', kind: ['trap', 'cart', 'van', 'cart', 'trap'][i % 5], load: ['goods', 'coal', 'canvas', 'timber', 'goods'][i % 5], many: 1 }); } }
    this.want = want; const hour = this.share(); let sum = 0; for (const q of want.values()) { q.n = 0; const L = this.lines.get(q.id); q.time = L?.L ? L.time : 2 * (D && q.via ? q.via.reduce((s, r) => s + (w.roads[r]?.km || 2) * 1000, 400) / 1.12 : 500); if (q.many) q.n = hour > .3 ? q.many : 0; else q.n = q.rate * q.time * hour; sum += q.n; }
    const k = Math.min(1, MOST / Math.max(1, sum)); for (const q of want.values()) { q.n = q.many ? q.n : Math.floor(q.n * k + .35 + .5 * mix(hashOf(q.key), 5)); if (q.n && !this.lines.has(q.id)) { this.lines.set(q.id, { asked: q }); this.queue.push(q); } }
  }
  // Carts keep the working day: from five, thickest in the morning, few after dark.
  share() { const h = this.life.hour; return h < 4 ? .03 : h < 6 ? .03 + (h - 4) * .3 : h < 7 ? .63 + (h - 6) * .37 : h < 17 ? 1 : h < 21 ? 1 - (h - 17) * .23 : .06; }
  // Draw one circuit's line: a few milliseconds, so one a turn.
  lay() {
    const q = this.queue.shift(); if (!q) return false; const { net } = this.life, stops = [q.from, ...(q.round || [q.to])].map(p => this.life.spot(p)), legs = [], marks = []; let ok = stops.every(Boolean); if (ok) for (let i = 0; i < stops.length; i++) { const a = stops[i], b = stops[(i + 1) % stops.length], r = i === 1 && !q.round ? back(legs.slice()) : net.route(a, b, { via: q.via }); if (!r?.length) { ok = false; break; } legs.push(...r); marks.push(legs.reduce((s, l) => s + Math.abs(l[1] - l[2]), 0)); }
    if (!ok) { this.lines.set(q.id, { none: true }); return true; }
    const yB = !q.round && this.life.yards.get(q.to), yA = !q.round && this.life.yards.get(q.from), l = new Line(net, legs, lane, { loop: true, speed, smooth: 6, ...(yA || yB ? { step: 1.25, yards: [yB], home: yA } : {}) }), old = this.lines.get(q.id), whole = marks.at(-1); l.stops = q.round ? marks.map((m, i) => ({ s: Math.max(9, m / whole * l.L - 11), wait: 14 + 22 * mix(hashOf(q.id), i) })) : [{ s: yB ? l.halts[0] : Math.max(6, (l.turns[0] ?? l.L / 2) - 8), wait: yB ? 48 : 34, yard: !!yB }, { s: yA ? l.halts.at(-1) : l.L - 13, wait: yA ? 44 : 30, yard: !!yA }]; let t = 0; for (let i = 0; i < l.n; i++) t += l.step / l.V[i]; l.time = t + 70; if (old?.L) for (const c of this.list) if (c.line === old) c.id = q.id; this.lines.set(q.id, l); this.stats.lines++; return true;
  }
  // A yard has been found: every circuit that ends there is laid again. Carts already out change over while nobody is looking.
  relay(plot) { for (const q of this.want.values()) if ((q.from === plot || q.to === plot) && this.lines.has(q.id) && !this.queue.includes(q)) this.queue.push(q); }
  over(c) { const l = this.lines.get(c.id); if (l === c.line || !l?.L) { c.id = null; return; } if (this.life.sees(c.x, c.y, 16)) return; c.s = c.was = c.s / c.line.L * l.L; c.line = l; c.id = null; c.u = c.uWas = 0; c.wait = 0; c.turned = false; const i = l.stops.findIndex(p => p.s > c.s); c.next = i < 0 ? 0 : i; const o = l.at(c.s, {}); c.x = o.x; c.y = o.y; c.a = o.a; c.at = o.i; }
  // Bring the number on each circuit to what the month wants. now: at once, for nobody has seen anything yet.
  settle(now) {
    const have = new Map(); for (const c of this.list) (have.get(c.key) || have.set(c.key, []).get(c.key)).push(c);
    for (const [key, L] of have) { const n = this.want.get(key)?.n || 0; L.sort((a, b) => a.i - b.i).forEach((c, i) => c.leaving = i >= n); }
    for (const q of this.want.values()) { const l = this.lines.get(q.id); if (!l?.L) continue; const L = have.get(q.key) || [], used = new Set(L.map(c => c.i)); for (let i = 0; i < q.n; i++) if (!used.has(i)) this.enter(q, l, i, now); }
    if (now) this.list = this.list.filter(c => !c.leaving);
  }
  enter(q, l, i, now) {
    const { life } = this, h = hashOf(q.key), r = k => mix(h, i, k), o = {}; for (let t = 0; t < 6; t++) { const s = ((i + .8 * mix(h, i, 20 + t)) / Math.max(1, q.n) + r(1)) % 1 * l.L; l.at(s, o); if (!now && life.sees(o.x, o.y, 12) || this.list.some(c => Math.abs(c.x - o.x) < 13 && Math.abs(c.y - o.y) < 13)) continue;
      const farm = q.good === 'grain', team = q.kind === 'waggon' && r(3) < .55 ? 2 : 1, paint = DRESS.paint[Math.floor(r(4) * DRESS.paint.length)]; let next = l.stops.findIndex(p => p.s > s); if (next < 0) next = 0;
      this.list.push({ key: q.key, i, line: l, kind: q.kind, team, s, v: PACE * .8, was: s, u: 0, uWas: 0, odo: r(5) * 50, x: o.x, y: o.y, a: o.a, next, wait: 0, held: 0, full: q.round ? true : s < l.stops[0].s, round: !!q.round, load: life.tint(q.kind === 'van' ? LOADS.canvas : LOADS[q.load || (farm ? 'grain' : q.good)] ?? LOADS.goods), paint: life.tint(paint), coats: [0, 1].map(k => life.tint(COATS.horse[Math.floor(r(6 + k) * COATS.horse.length)])), man: [life.tint(DRESS.coat[Math.floor(r(8) * DRESS.coat.length)]), life.tint(DRESS.trousers[Math.floor(r(9) * DRESS.trousers.length)])], tail: HITCH[q.kind] + (q.kind === 'cart' || q.kind === 'trap' ? 1.4 : 2.1), nose: 1.8 + (team - 1) * 3.05, rank: mix(h, i, 11) }); return; }
  }
  step(dt) {
    const { life } = this, L = this.list, grid = new Map(), o = this.o ||= {}; for (const c of L) { const k = Math.floor(c.x / 24) * 4096 + Math.floor(c.y / 24); (grid.get(k) || grid.set(k, []).get(k)).push(c); } for (const b of life.gangs?.blocks() || []) { const k = Math.floor(b.x / 24) * 4096 + Math.floor(b.y / 24); (grid.get(k) || grid.set(k, []).get(k)).push(b); } this.grid = grid;
    for (const c of L) {
      if (c.id) this.over(c); c.was = c.s; c.uWas = c.u; const l = c.line, stop = l.stops[c.next], ca = Math.cos(c.a), sa = Math.sin(c.a), e0 = l.E[c.at || 0], w = e0?.w ?? 7, park = Math.max(0, Math.min(1.35, w / 2 - .95 + (e0?.walk > .7 ? .5 : 0) - lane({ w }))); /* how far it draws in to stand: up to the kerb, a wheel over it, never into a fence */ let v = l.V[c.at || 0], u = 0, near = 1e9;
      const left = ((stop.s - c.s) % l.L + l.L) % l.L; if (c.wait > 0) { c.wait -= dt; v = 0; u = stop.yard ? 0 : park; if (c.wait < stop.wait / 2 && !c.turned) { c.turned = true; if (!c.round) c.full = c.next === 1; } if (c.wait <= 0) { c.next = (c.next + 1) % l.stops.length; c.turned = false; } }
      else if (left < 14) { u = stop.yard ? 0 : park * clamp((14 - left) / 9); if (left < .5 || left > l.L - 3) { c.wait = stop.wait * (.8 + .4 * c.rank); v = 0; } else v = Math.min(v, .25 + left * .35); }
      // Whoever is near.
      const gx = Math.floor(c.x / 24), gy = Math.floor(c.y / 24); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of grid.get((gx + i) * 4096 + gy + j) || []) { if (q === c) continue; const dx = q.x - c.x, dy = q.y - c.y, d = dx * ca + dy * sa, side = dy * ca - dx * sa; if (d < -9 || d > 24 || Math.abs(side) > 5) continue; const same = Math.cos(q.a - c.a);
        if (same > .4) { const free = d - q.tail - c.nose - .9; if (q.wait > 0 && c.wait <= 0 && left > 16) { if (d > -c.tail - 1.5 && free < 9) u = Math.min(u, Math.max(-1.25, .25 - lane({ w }) - .9)); if (d > 0 && free < 2.5 && c.u > u + .45) v = Math.min(v, .35); } else if (d > .3 && Math.abs(side) < 1.8) { near = Math.min(near, free); } }
        else if (same < -.4) { if (d > -7 && d < 17 && w < 5.2) u = Math.max(u, 1 - lane({ w })); }
        else if (d > 0 && d < 10 && Math.abs(side) < 4.4 && c.held < 5 && (q.v > .2 || q.wait > 0) && (q.rank < c.rank || d < 5)) near = Math.min(near, d - 6.5); }
      if (c.wait <= 0) for (const p of life.people?.near?.(c.x + ca * (c.nose + 1), c.y + sa * (c.nose + 1)) || []) { const dx = p.x - c.x, dy = p.y - c.y, d = dx * ca + dy * sa, side = dy * ca - dx * sa; if (d > .5 && d < c.nose + 2.2 && Math.abs(side - 0) < .95) near = Math.min(near, d - c.nose - .7); }
      if (near < 6) v = Math.min(v, Math.max(0, near * .7)); c.held = v < .1 && c.wait <= 0 ? c.held + dt : c.v > .5 ? Math.max(0, c.held - dt * 2) : c.held;
      c.v += clamp(v - c.v, -1.6 * dt, .7 * dt); if (c.v < .02) c.v = 0; c.s += c.v * dt; c.odo += c.v * dt; c.u += clamp(u - c.u, -.42 * Math.max(.0, c.v) * dt, .42 * Math.max(.0, c.v) * dt); if (c.s >= l.L) { c.s -= l.L; c.was -= l.L; } l.at(c.s, o); c.at = o.i; c.a = o.a; c.x = o.x - Math.sin(o.a) * c.u; c.y = o.y + Math.cos(o.a) * c.u;
      if (c.leaving && !life.sees(c.x, c.y, 14)) c.gone = true;
    }
    if (L.some(c => c.gone)) this.list = L.filter(c => !c.gone); this.stats.carts = this.list.length;
  }
  // Carts within some 24 m of a point.
  around(x, y) { const o = this.found ||= []; o.length = 0; if (!this.grid) return o; const gx = Math.floor(x / 24), gy = Math.floor(y / 24); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const L = this.grid.get((gx + i) * 4096 + gy + j); if (L) for (const c of L) if (Math.abs(c.x - x) < 16 && Math.abs(c.y - y) < 16) o.push(c); } return o; }
  // t: how far between the last two steps.
  draw(m, t, size, folk) {
    const { life } = this, p = this.p1 ||= {}, q = this.p2 ||= {}, spot = (c, s, o) => { c.line.at(s, o); const u = c.uWas + (c.u - c.uWas) * t; o.x -= Math.sin(o.a) * u; o.y += Math.cos(o.a) * u; o.g = Number.isNaN(o.z) ? life.height(o.x, o.y) : o.z; return o; }; let n = 0;
    for (const c of this.list) {
      if (!life.sees(c.x, c.y, 13)) continue; n++; const s = c.was + (c.s - c.was) * t, odo = c.odo - (c.s - c.was) * (1 - t), walk = clamp(c.v / .7), horse = (at, coat) => { spot(c, at + .9, p); spot(c, at - .9, q); const x = (p.x + q.x) / 2, y = (p.y + q.y) / 2; life.put(m, 'shire', x, y, (p.g + q.g) / 2, Math.atan2(p.y - q.y, p.x - q.x), odo + (at - s) * .37, walk, (p.g - q.g) / 1.8, c.wait > 8 && c.wait < 24 && !c.round ? .35 : 0, c.coats[coat], undefined, undefined, size); return [x, y]; };
      const [hx, hy] = horse(s, 0), ha = Math.atan2(p.y - q.y, p.x - q.x), hz = (p.g + q.g) / 2; if (c.team > 1) horse(s + 3.05, 1);
      // The vehicle hangs from its horse: its own wheels follow the line, and it points at the hitch.
      const H = HITCH[c.kind]; spot(c, s - H, q); const a = Math.atan2(hy - q.y, hx - q.x), four = H > 3.5, dx = Math.cos(a), dy = Math.sin(a), at = (d) => Number.isNaN(q.z) ? life.height(q.x + dx * d, q.y + dy * d) : q.z, g0 = at(four ? -1.3 : -.8), g1 = at(four ? 1.3 : .8); if (c.line.ferry && !Number.isNaN(q.z) && c.line.E[q.i].place == null && c.v < .75 && c.line.V[q.i] === .7) life.put(m, 'raft', q.x + dx * 2, q.y + dy * 2, q.g, a, 0, 0, 0, 0, undefined, undefined, undefined, 1);
      life.put(m, c.kind, q.x, q.y, (g0 + g1) / 2, a, odo, 0, (g1 - g0) / (four ? 2.6 : 1.6), 0, c.man[0], c.paint, c.full || c.kind === 'van' || c.kind === 'dray' ? c.load : undefined, size);
      if (folk && (c.kind === 'cart' || c.kind === 'waggon')) { const k = 1.02, x = hx - Math.sin(ha) * k + Math.cos(ha) * .5, y = hy + Math.cos(ha) * k + Math.sin(ha) * .5; life.put(m, 'man', x, y, Number.isNaN(q.z) ? life.height(x, y) : hz, ha, odo * 1.07 + 3, walk, 0, 0, c.man[0], c.man[1], undefined, 1); }
    } this.stats.shown = n;
  }
}
