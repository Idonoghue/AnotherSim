// A town as baked pictures: which picture each piece of land or building belongs to, and what has to be redone when something changes.
// Zooms 5 and 4: one picture per square of ground with its plants, one per building. Zooms 3 to 1: one picture per square with everything in it.
import { fit, dot } from './camera.mjs'; import { TILE } from './store.mjs'; import { WORK, sunFrustum } from './gpu.mjs';
const eight = (a, b) => Array.from({ length: 8 }, (_, i) => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]]), gap = (a, b) => Math.max(a.lo[0] - b.hi[0], b.lo[0] - a.hi[0], a.lo[1] - b.hi[1], b.lo[1] - a.hi[1]), mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), size = (a, b) => Math.hypot(...a.map((v, i) => b[i] - v)) / 2 + .5;
const SS = 2; // samples per pixel each way for ground close up; buildings get 3
// Buildings span several bins. Keep the narrow-phase test and the original draw
// order so a box across a boundary or a tie in the depth buffer works as before.
class Grid {
  constructor(span) { this.span = span; this.bins = new Map(); }
  visit(x0, y0, x1, y1, fn) {
    const s = this.span;
    for (let x = Math.floor(x0 / s); x <= Math.floor(x1 / s); x++)
      for (let y = Math.floor(y0 / s); y <= Math.floor(y1 / s); y++) fn(x + ',' + y);
  }
  add(x0, y0, x1, y1, id) {
    this.visit(x0, y0, x1, y1, k => {
      if (!this.bins.has(k)) this.bins.set(k, []);
      this.bins.get(k).push(id);
    });
  }
  find(x0, y0, x1, y1) {
    const ids = new Set();
    this.visit(x0, y0, x1, y1, k => {
      const bin = this.bins.get(k);
      if (bin) for (const id of bin) ids.add(id);
    });
    return [...ids].sort((a, b) => a - b);
  }
}
export class Town {
  // height(x, y): the land. buildings: { m, p, lo, hi, at, on }: mesh, plain stand-in, box, middle of the lot. plants: { full, low, at }.
  constructor(g, { zoom, cam, sun, maps, height, buildings, plants, org, trim }) {
    Object.assign(this, { g, zoom, cam, sun, maps, height, plants, org, trim, near: zoom > 3,
      S: [0, 512, 256, 128, 128, 64][zoom], step: zoom > 3 ? 1 : zoom === 3 ? 2 : 4, cells: new Map(), have: new Map() });
    this.B = buildings;
    this.world = new Grid(64);
    this.screen = new Grid(16); // tiles
    this.owners = new Map();
    buildings.forEach((b, i) => {
      b.id = 'b' + i;
      b.on ??= true;
      b.cell = Math.floor(b.at[0] / this.S) + ',' + Math.floor(b.at[1] / this.S);
      this.world.add(b.lo[0], b.lo[1], b.hi[0], b.hi[1], i);
      if (this.near) {
        b.box = this.tiles(eight(b.lo, b.hi));
        this.screen.add(...b.box, i);
      } else {
        if (!this.owners.has(b.cell)) this.owners.set(b.cell, []);
        this.owners.get(b.cell).push(b);
      }
    });
    this.green = new Grid(32);
    this.offsets = [];
    plants.forEach((p, model) => {
      for (let i = 0; i < p.at.length; i += 4) {
        const x = p.at[i], y = p.at[i + 1];
        this.green.add(x, y, x, y, this.offsets.length);
        this.offsets.push([model, i]);
      }
    });
  }
  around(box, radius) {
    const { lo, hi } = box;
    return this.world.find(lo[0] - radius, lo[1] - radius, hi[0] + radius, hi[1] + radius)
      .map(i => this.B[i]).filter(b => b.on && b !== box && gap(b, box) < radius);
  }
  get live() { return this.B.filter(b => b.on); }
  cell(i, j) { const k = i + ',' + j, { S } = this; let c = this.cells.get(k); if (!c) { let a = 1e9, b = -1e9; for (let q = 0; q <= 8; q++) for (let w = 0; w <= 8; w++) { const h = this.height((i + q / 8) * S, (j + w / 8) * S); a = Math.min(a, h); b = Math.max(b, h); } this.cells.set(k, c = { id: k, i, j, lo: [i * S, j * S, a - 2], hi: [i * S + S, j * S + S, b + 2] }); } return c; }
  own(c) { return this.near ? [] : (this.owners.get(c.id) || []).filter(b => b.on); }
  // The box a picture must cover, in the world and in tiles.
  extent(c, extra) { const own = this.own(c).concat(extra || []), lo = [...c.lo], hi = [...c.hi]; hi[2] = Math.max(c.hi[2] + 17, ...own.map(b => b.hi[2])); for (const b of own) for (const k of [0, 1]) { lo[k] = Math.min(lo[k], b.lo[k]); hi[k] = Math.max(hi[k], b.hi[k]); } return { lo, hi }; }
  tiles(points) { const f = fit(points, this.cam, 2), k = this.cam.ppm, x = Math.round((f.u0 - this.org.u) * k), y = Math.round((f.v1 - this.org.v) * k); return [Math.floor(x / TILE), Math.floor((y - f.h) / TILE), Math.ceil((x + f.w) / TILE), Math.ceil(y / TILE)]; }
  view([i0, j0, i1, j1]) { const k = this.cam.ppm; return { u0: this.org.u + i0 * TILE / k, v1: this.org.v + j1 * TILE / k, w: (i1 - i0) * TILE, h: (j1 - j0) * TILE }; }
  // Just the ground's corners, two triangles per step, reaching slightly over the edge.
  terrain(c) {
    const { S, step, height } = this, n = Math.round(S / step), p = new Float32Array((n + 1) ** 2 * 3);
    const at = q => q * step + (q === 0 ? -step / 2 : q === n ? step / 2 : 0);
    let i = 0;
    for (let w = 0; w <= n; w++) for (let q = 0; q <= n; q++) {
      const x = c.lo[0] + at(q), y = c.lo[1] + at(w);
      p[i++] = x; p[i++] = y; p[i++] = height(x, y);
    }
    return this.g.terrain(p, n, c.lo, c.hi);
  }
  sets(key, x0, y0, x1, y1) {
    const byModel = new Map();
    for (const id of this.green.find(x0, y0, x1, y1)) {
      const [model, i] = this.offsets[id], p = this.plants[model], L = p.at;
      if (L[i] < x0 || L[i] >= x1 || L[i + 1] < y0 || L[i + 1] >= y1) continue;
      if (!byModel.has(p)) byModel.set(p, []);
      byModel.get(p).push(L[i], L[i + 1], L[i + 2], L[i + 3]);
    }
    return Array.from(byModel, ([p, values]) => this.g.copies(p[key], new Float32Array(values)));
  }
  // One job per piece that fits the baker's workspace.
  parts(job, ss) { const [i0, j0, i1, j1] = job.box, w = Math.floor(WORK[0] / ss / TILE), h = Math.floor(WORK[1] / ss / TILE), nx = Math.ceil((i1 - i0) / w), ny = Math.ceil((j1 - j0) / h), cut = (a, b, n, k) => Math.round(a + (b - a) * k / n), out = []; for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) { const box = [cut(i0, i1, nx, x), cut(j0, j1, ny, y), cut(i0, i1, nx, x + 1), cut(j0, j1, ny, y + 1)]; out.push({ ...job, box, view: this.view(box), cam: this.cam, sun: this.sun }); } return out; }
  // Depth-only stand-ins have no materials or per-object uniforms. Combine
  // them in world space once per recipe, instead of a draw per neighbour
  // for every sky direction.
  blockers(list, temporary) {
    if (!list.length || !list.every(p => p.xyz)) return list;
    const xyz = new Float32Array(list.reduce((n, p) => n + p.xyz.length, 0));
    let at = 0;
    for (const p of list) { xyz.set(p.xyz, at); at += p.xyz.length; }
    const batch = this.g.positions(xyz);
    temporary.push(batch);
    return [batch];
  }
  // Recipe for one ground square. region: only these tiles of it.
  land(c, region, extra, draft, states) {
    const T = this, { near, zoom, g } = this, ss = draft ? 1 : near ? SS : 3, box = this.extent(c, extra), full = this.tiles(eight(box.lo, box.hi)), r = region ? [Math.max(full[0], region[0]), Math.max(full[1], region[1]), Math.min(full[2], region[2]), Math.min(full[3], region[3])] : full; if (r[0] >= r[2] || r[1] >= r[3]) return [];
    const d = dot([c.lo[0], c.lo[1], 0], this.cam.fwd), zr = near ? [d - 300, 600] : [d - 600, 1200]; return this.parts({ pic: { id: c.id, land: 1, d, zr }, box: r, *prep() {
      yield ['cpu', 2]; const { lo, hi } = T.extent(c), [x0, y0] = c.lo, [x1, y1] = c.hi, m = T.terrain(c), own = T.own(c).map(b => b.m); yield ['cpu', 2]; const draw = T.sets('full', x0, y0, x1, y1); yield ['cpu', 2]; const low = T.sets('low', x0 - 20, y0 - 20, x1 + 20, y1 + 20), M = mid(lo, hi), R = size(lo, hi), about = T.around({ lo, hi }, 140).filter(b => near || b.cell !== c.id), close = about.filter(b => gap(b, { lo, hi }) < 60);
      const casters = about.filter(sunFrustum(T.sun, M, R)), temporary = [];
      const blockers = draft ? [] : T.blockers(close.map(b => states?.get(b)?.p || b.p), temporary);
      const sun = near ? casters.map(b => states?.get(b)?.m || b.m) : T.blockers(casters.map(b => b.p), temporary);
      return { L0: [...own, ...draw], o: { mid: M, R, land: m, maps: T.maps, shade: [...own, ...low], extra: blockers, sunOnly: [...low, ...sun], reach: 150, ss, dirs: draft ? 0 : zoom > 2 ? 32 : 16, size: 512, sunSize: near && !draft ? 2048 : 1024 }, done() { g.drop(m); for (const x of temporary) g.drop(x); for (const x of [...draw, ...low]) g.uncopy(x); T.trim?.(); } }; } }, ss);
  }
  house(b, draft, states) { const T = this, { g } = this, box = this.tiles(eight(b.lo, b.hi)), M = mid(b.lo, b.hi), d = dot(M, this.cam.fwd); return this.parts({ pic: { id: b.id, land: 0, draft: !!draft, d, zr: [d - 300, 600] }, box, *prep() {
    yield ['cpu', 2]; const about = T.around(b, 120), R = size(b.lo, b.hi), close = about.filter(q => gap(q, b) < 40), green = T.sets('low', b.lo[0] - 14, b.lo[1] - 14, b.hi[0] + 14, b.hi[1] + 14);
    const state = states?.get(b), burn = state?.burn || b.burn, model = state?.m || b.m;
    const mesh = burn ? { ...model, burn } : model, proxy = q => states?.get(q)?.p || q.p, temporary = [];
    const blockers = draft ? [] : T.blockers(close.map(proxy), temporary);
    const casters = T.blockers(about.filter(sunFrustum(T.sun, M, R)).map(proxy), temporary);
    return { L0: [mesh], o: { ss: draft ? 1 : 3, dirs: draft ? 0 : 32, size: 512, sunSize: 1024, mid: M, R, shade: [mesh, ...green], extra: blockers, sunOnly: [...green, ...casters], reach: 130 }, done() { for (const x of temporary) g.drop(x); for (const x of green) g.uncopy(x); T.trim?.(); } }; } }, draft ? 1 : 3); }
  // The screen, in pixels from the grid's origin, and how much land around it to keep ready.
  look(x, y, w, h, margin = 256) { const at = [x, y, w, h, margin].map(v => Math.floor(v / 16)).join(); const o = this.rect || [x, y]; this.speed = Math.max((this.speed || 0) * .95, Math.hypot(x - o[0], y - o[1])); this.soon = Math.min(margin, 96 + this.speed * 20); this.rect = [x, y, x + w, y + h]; if (at !== this.at) { this.at = at; this.want = null; this.reach = margin; } this.margin = margin; }
  away(t) { const [x0, y0, x1, y1] = this.rect; return Math.max(x0 - t[2] * TILE, t[0] * TILE - x1, y0 - t[3] * TILE, t[1] * TILE - y1); }
  boxOf(id) { return (id[0] === 'b' ? this.B[+id.slice(1)] : this.cells.get(id)).box; }
  // Work together: the store forgets what is farthest away, and when it is full we stop asking for land that far out.
  join(atlas, baker) { atlas.distance = id => this.away(this.boxOf(id)); atlas.forgot = id => { this.have.delete(id); this.reach = Math.min(this.reach, Math.max(0, this.away(this.boxOf(id)) - 48)); }; baker.more = u => this.next(u); }
  // The next piece of land worth baking, nearest first. What is about to be seen and isn't there gets a quick draft; drafts are redone properly when nothing else is waiting.
  next(urgent) {
    const [x0, y0, x1, y1] = this.rect, m = this.margin, dist = t => this.away(t); this.want ||= this.missing([x0 - m, y0 - m, x1 + m, y1 + m]); let best = null, bd = 1e9; for (const w of this.want) if (!this.have.has(w.id)) { const d = dist(w.box); if (d < bd) { bd = d; best = w; } }
    if (bd > this.reach) best = null; if (best && (!urgent || bd < this.soon)) { const draft = bd < this.soon && !this.whole; this.have.set(best.id, draft ? 1 : 2); return { jobs: best.make(draft) }; } if (urgent) return null;
    for (const [id, q] of this.have) if (q === 1) { const b = id[0] === 'b' ? this.B[+id.slice(1)] : this.cells.get(id), d = dist(b.box); if (d < bd) { bd = d; best = b; } } if (!best || bd > m) return null; this.have.set(best.id, 2); return { jobs: best.id[0] === 'b' ? this.house(best) : this.land(best) };
  }
  // Everything that shows in a stretch of screen and isn't baked yet.
  missing([x0, y0, x1, y1]) {
    const k = this.cam.ppm, on = t => t[0] * TILE < x1 && t[2] * TILE > x0 && t[1] * TILE < y1 && t[3] * TILE > y0, { right: r, up: u } = this.cam, out = [], pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => { const a = this.org.u + x / k, b = this.org.v + y / k, D = r[0] * u[1] - r[1] * u[0]; return [(a * u[1] - b * r[1]) / D, (b * r[0] - a * u[0]) / D]; }), P = 160 / this.S + 1, lo = [0, 1].map(q => Math.floor(Math.min(...pts.map(p => p[q])) / this.S - P)), hi = [0, 1].map(q => Math.ceil(Math.max(...pts.map(p => p[q])) / this.S + P));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) { const c = this.cell(i, j); if (this.have.has(c.id)) continue; if (!c.box) { const e = this.extent(c); c.box = this.tiles(eight(e.lo, e.hi)); } if (on(c.box)) out.push({ id: c.id, box: c.box, make: d => this.land(c, null, null, d) }); }
    if (this.near) for (const i of this.screen.find(x0 / TILE, y0 / TILE, x1 / TILE, y1 / TILE)) {
      const b = this.B[i];
      if (b.on && !this.have.has(b.id) && on(b.box)) out.push({ id: b.id, box: b.box, make: d => this.house(b, d) });
    }
    return out;
  }
  // A building came or went. Returns one job per picture that its body, its shadow or its shade touches, limited to the tiles that can change.
  impact(b) { const h = Math.max(4, b.hi[2] - Math.min(b.lo[2], this.height(...b.at))), e = Math.min(30, h), s = this.sun, dx = -s[0] / s[2] * (h + 6), dy = -s[1] / s[2] * (h + 6), near = { lo: [b.lo[0] - e, b.lo[1] - e, b.lo[2] - 4], hi: [b.hi[0] + e, b.hi[1] + e, b.hi[2]] }, reach = { lo: [Math.min(near.lo[0], b.lo[0] + dx), Math.min(near.lo[1], b.lo[1] + dy)], hi: [Math.max(near.hi[0], b.hi[0] + dx), Math.max(near.hi[1], b.hi[1] + dy)] };
    const top = this.near ? Math.min(b.hi[2], b.lo[2] + 20) : b.hi[2], pts = [...eight([near.lo[0], near.lo[1], near.lo[2]], [near.hi[0], near.hi[1], top]), ...eight([b.lo[0] + dx, b.lo[1] + dy, near.lo[2] - 6], [b.hi[0] + dx, b.hi[1] + dy, near.lo[2] + 20]), ...(this.near ? [] : eight(b.lo, b.hi))], region = this.tiles(pts);
    return { b, reach, region };
  }
  change(b) { return this.changes([b]); }
  // One transaction for simultaneous changes. A neighbour can be reached by
  // many shadows. Cover the affected part of each land cell once, then split.
  changes(buildings, states) {
    const impacts = buildings.map(b => this.impact(b)), jobs = [];
    this.want = null;
    if (this.near) for (const b of buildings) {
      if (b.on && !this.have.has(b.id) && (!this.rect || this.away(b.box) <= this.margin)) this.have.set(b.id, 2);
    }
    for (const id of this.have.keys()) {
      if (id[0] === 'b') {
        const q = this.B[+id.slice(1)];
        if (q.on && impacts.some(({ b, reach }) => q === b || gap(q, reach) < 0)) jobs.push(...this.house(q, false, states));
        continue;
      }
      const c = this.cells.get(id), extra = [];
      let box;
      for (const { b, reach, region } of impacts) {
        if (gap(c, reach) >= (this.near ? 0 : 20)) continue;
        if (!this.near && b.cell === id) extra.push(b);
        if (!box) box = region.slice();
        else {
          box[0] = Math.min(box[0], region[0]);
          box[1] = Math.min(box[1], region[1]);
          box[2] = Math.max(box[2], region[2]);
          box[3] = Math.max(box[3], region[3]);
        }
      }
      if (box) {
        const e = this.extent(c, extra);
        c.box = this.tiles(eight(e.lo, e.hi));
        jobs.push(...this.land(c, box, extra, false, states));
      }
    }
    return jobs;
  }
}
