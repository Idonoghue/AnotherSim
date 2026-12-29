// One place on the graphics card: its ground, buildings and plants, in the place's own frame. It draws them for the eye, the sun and the sky alike, and lets buildings come and go.
// Grew out of buildings/orbit-town.mjs. CHANGES TO MERGE:
//  1  Buildings are kept by record id, can be added and removed, and have three meshes: near (as made), far (no slivers, a third of the leaves) and block (hides the sky, and is what the cursor hits).
//     Only near meshes round the camera are on the card; see want().
//  2  Plants are sorted into 32 m squares, and whole squares are tested against the view instead of each plant. draw() takes any matrix and any part of it, so one function serves the eye, the sun and the sky.
//  3  The place table comes first in the material texture and the materials after it, with free rows, so both can change.
//  4  The ground is cut into 64 m squares at two steps, 1 m and 4 m. The Town class from town-gl.mjs isn't used.
//  5  townData() isn't used, only readPack(): it uploads every plant a second time.
import { readPack } from '../../buildings/town-data.mjs'; import { YARD } from '../../buildings/biome.mjs'; import { GW } from '../../buildings/ground-gl.mjs'; import { TYPES } from '../../buildings/glsl.mjs';
export const LAND = 0xffffff, TILE = 32, CELL = 64, MOST = 65535, TABLE = 65; // LAND: the material number that marks a pixel of ground. TABLE: rows for where things stand, 1020 to a row

// Does a box show in part of a projection? rect: x0, y0, x1, y1, where the whole is -1 to 1.
export const meets = ({ lo, hi }, M, r) => { for (let i = 0; i < 2; i++) { let a = M[12 + i], b = a; for (let j = 0; j < 3; j++) { const s = M[j * 4 + i], x = s * lo[j], y = s * hi[j]; if (x < y) { a += x; b += y; } else { a += y; b += x; } } if (a > r[i + 2] || b < r[i]) return false; } return true; };
export const spanOf = (boxes, M) => { const r = [1e9, 1e9, -1e9, -1e9]; for (const { lo, hi } of boxes) for (let i = 0; i < 2; i++) { let a = M[12 + i], b = a; for (let j = 0; j < 3; j++) { const x = M[j * 4 + i] * lo[j], y = M[j * 4 + i] * hi[j]; a += Math.min(x, y); b += Math.max(x, y); } r[i] = Math.min(r[i], a); r[i + 2] = Math.max(r[i + 2], b); } return r; };
export const ALL = [-1, -1, 1, 1], DRIFT = [85, 145]; // DRIFT: how far a full plume is blown, for leaving out those that can't show
const segs = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
export const within = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

export class Town {
  // made: what the worker's load() gave back. gone: is this building of the bake no longer in the record?
  // slowly: leave the work in this.filling, a generator that yields the bytes it has just sent, so a journey isn't held up.
  constructor(g, made, gone = () => false, slowly = false) { this.g = g; this.cells = []; this.plants = []; this.order = []; this.items = new Map(); this.geometryBytes = 0; const it = this.fill(made, gone); if (slowly) this.filling = it; else for (const _ of it); }
  *fill(made, gone) {
    const g = this.g, G = g.gl, { D, raw } = readPack(made.pack); Object.assign(this, { D, mid: D.mid, free: [], freeRows: [], version: 0 });
    const F = raw(D.ground.F, Float32Array), U = raw(D.ground.U, Uint32Array), M = raw(D.ground.M); this.ground = { ...D.ground, F, U, M }; this.maps = yield* g.groundMapsSlowly(this.ground);
    const { GI, GR } = D.ground, at = (r, x, y) => { const nx = GI[r * 3], ny = GI[r * 3 + 1], c = GR[r * 4 + 2], u = Math.max(0, Math.min(nx - 1.001, (x - GR[r * 4]) / c)), v = Math.max(0, Math.min(ny - 1.001, (y - GR[r * 4 + 1]) / c)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = GI[r * 3 + 2] + j * nx + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + nx] * (1 - a) + F[k + nx + 1] * a) * b; };
    this.height = (x, y) => at(x > 2 && y > 2 && x < GI[0] - 2 && y < GI[1] - 2 ? 0 : 1, x, y); // as townData() does it
    this.inner = [0, 0, GI[0] - 1, GI[1] - 1]; this.outer = [GR[4], GR[5], GR[4] + (GI[3] - 1) * GR[6], GR[5] + (GI[4] - 1) * GR[6]]; // the planned land, and the land round it

    const rows = D.buildings.concat(D.plants).reduce((n, m) => n + m.mats[1] / 16320, 0); this.next = TABLE; this.rows = TABLE + Math.ceil(rows * 1.3) + 160; this.mats = g.tex(1020, this.rows, G.RGBA32F); this.table = new Float32Array(TABLE * 4080); this.count = 0;
    // Plants: every copy in one table, sorted by square, model by model.
    const squares = new Map(); this.squares = squares;
    for (const [m, p] of D.plants.entries()) {
      const full = raw(p.at, Float32Array), n = full.length / 4, key = i => Math.floor(full[i * 4] / TILE) * 4096 + Math.floor(full[i * 4 + 1] / TILE), ids = Array.from({ length: n }, (_, i) => i).sort((a, b) => key(a) - key(b) || a - b), spots = new Float32Array(n * 4), base = this.count, R = Math.max(...[0, 1].map(k => Math.max(Math.abs(p.lo[k]), Math.abs(p.hi[k])))) * 1.42; if (base + n > MOST - 4096) throw Error('more plants in this place than the renderer can number');
      ids.forEach((q, i) => { spots.set(full.subarray(q * 4, q * 4 + 4), i * 4); const k = key(q), s = squares.get(k) || { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], runs: new Map() }, x = spots[i * 4], y = spots[i * 4 + 1], z = spots[i * 4 + 2]; squares.set(k, s); const run = s.runs.get(m); run ? run[1]++ : s.runs.set(m, [i, 1]); s.lo = [Math.min(s.lo[0], x - R), Math.min(s.lo[1], y - R), Math.min(s.lo[2], z + p.lo[2])]; s.hi = [Math.max(s.hi[0], x + R), Math.max(s.hi[1], y + R), Math.max(s.hi[2], z + p.hi[2])]; });
      this.count += n; this.table.set(spots, base * 4); const first = this.paint(raw(p.mats, Float32Array)), mesh = (buf, n) => { this.allocate(buf.byteLength); return this.herd(g.uploadPacked({ ...p, buf, n, mats: null }), n); };
      const { crown, canopy, far } = made.plants[m], before = this.geometryBytes; // both light copies were made by the worker
      this.plants.push({ crown: crown && mesh(crown, crown.length / 5), canopy: canopy && mesh(canopy, canopy.length / 5), paint: canopy && raw(p.mats, Float32Array), spots, base, first, n, size: Math.max(p.hi[2] - p.lo[2], R), near: mesh(raw(p.buf), p.n), far: mesh(far, far.length / 5), block: mesh(raw(p.low.buf), p.low.n) }); yield this.geometryBytes - before + n * 40;
    }
    this.plain = this.count; // building numbers start here
    for (const [i, b] of D.buildings.entries()) { if (!gone(b.id ?? 'bake' + i)) this.add(this.make(b.id ?? 'bake' + i, { buf: raw(b.buf), n: b.n, mats: raw(b.mats, Float32Array), lo: b.lo, hi: b.hi, F: b.F, ...made.buildings[i], smoke: b.smoke })); yield made.buildings[i].far.byteLength + made.buildings[i].block.byteLength; }
    G.bindTexture(G.TEXTURE_2D, this.mats.tex); G.texSubImage2D(G.TEXTURE_2D, 0, 0, 0, 1020, TABLE, G.RGBA, G.FLOAT, this.table);
    // The ground, in squares.
    const [x0, y0, x1, y1] = this.outer; for (let x = Math.floor(x0 / CELL) * CELL; x < x1; x += CELL, yield 4e5) for (let y = Math.floor(y0 / CELL) * CELL; y < y1; y += CELL) this.cells.push({ x, y, ...this.sheet(x, y, 4) });
    this.low = Math.min(...this.cells.map(c => c.lo[2])); this.top = () => Math.max(...this.cells.map(c => c.hi[2]), ...[...this.items.values()].map(b => b.hi[2]), ...[...squares.values()].map(s => s.hi[2]));
    G.vertexAttribI4ui(4, 0, 0, 0, 0); // the ground has no numbers of its own
  }
  allocate(n) { this.g.geometry(n); this.geometryBytes += n; }
  get bytes() {
    return this.geometryBytes + (this.country?.bytes || 0) + this.rows * 16320 +
      this.ground.F.byteLength + this.ground.U.byteLength + this.ground.M.byteLength;
  }

  // The page calls this before lighting a real place, and again when it changes to another record. The place is on show at
  // once by itself; the country joins it at the start of a frame, as soon as its worker is done. Keep outer local: it sizes
  // the fixed light. Only the camera uses the wider bounds.
  region(world, place) {
    if (!this.D.place || !world.places[place] || !world.roads) return;
    this.place = place; this.origin = world.places[place].at; const g = this.g;
    g.country ??= new Country(g); g.country.follow(world);
    if (g.country.data) this.join();
  }
  // Once a frame, drawn or not. Says whether there is something new to see.
  settle() { const c = this.origin && this.g.country; if (!c) return false; c.look(); if (c.data && c.data !== this.country) this.join(); if (!this.country || this.known === c.version) return false; this.census(); return true; }
  join() {
    const { g, origin } = this, gl = g.gl, again = !!this.country, country = this.country = g.country.data; if (again) { this.groves = null; this.known = -1; return; }
    this.groves = null; this.bounds = country.bounds.map((x, i) => x - origin[i % 2]); this.tiles = new Map(); this.distant = [];
    // Hand over to the country grid at a common row of vertices. Feather the
    // last 48 metres of baked heights into that grid on the way out.
    const box = this.countryBox = this.outer.map((v, i) => (i < 2 ? Math.ceil : Math.floor)(v / PATCH) * PATCH);
    const local = this.height;
    this.height = (x, y) => {
      const d = Math.min(x - box[0], y - box[1], box[2] - x, box[3] - y);
      if (d >= 48) return local(x, y);
      const h = country.height(x + origin[0], y + origin[1]);
      return d <= 0 ? h : h + (local(x, y) - h) * d / 48;
    };
    this.cells = this.cells.filter(c => {
      const d = Math.min(c.x - box[0], c.y - box[1], box[2] - c.x - CELL, box[3] - c.y - CELL);
      if (d >= 48) return true;
      for (const k of ['near', 'far']) if (c[k]) { gl.deleteVertexArray(c[k].vao); gl.deleteBuffer(c[k].vbo); this.allocate(-c[k].bytes); c[k] = null; }
      if (d < 0) return false;
      Object.assign(c, this.sheet(c.x, c.y, 4)); return true;
    });
  }
  // What stands outside this place, from the shared list. Meshes go to the card when they first show, and once for all places.
  census() {
    const { g, country, origin, place, countryBox: box } = this, gl = g.gl, was = new Map(this.distant.map(b => [b.m, b])); this.known = g.country.version;
    if (this.rows0 === undefined || country.count !== this.colours) { if (this.rows0 !== undefined) this.freeRows.push([this.rows0 / 340, this.painted]); this.rows0 = this.paint(country.mats); this.painted = country.mats.length / 4080; this.colours = country.count; for (const b of this.distant) b.first = this.rows0; }
    this.distant = []; for (const m of country.meshes) {
      if (m.place === place) continue; const old = was.get(m); if (old) { was.delete(m); this.distant.push(old); continue; }
      const pos = [m.offset[0] - origin[0], m.offset[1] - origin[1], m.offset[2], 0], shift = a => a.map((v, i) => v + pos[i]), lo = shift(m.lo), hi = shift(m.hi), out = (x, y) => x < box[0] || x > box[2] || y < box[1] || y > box[3]; let runs = null;
      if (m.parts) { if (!(out(lo[0], lo[1]) && out(hi[0], hi[1]) && (hi[0] < box[0] || lo[0] > box[2] || hi[1] < box[1] || lo[1] > box[3]))) { runs = []; for (const [first, n, x, y] of m.parts) if (out(x - origin[0], y - origin[1])) { const r = runs.at(-1); r && r[0] + r[1] === first ? r[1] += n : runs.push([first, n]); } if (!runs.length) continue; } }
      else if (!m.place && !out((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2)) continue;
      const no = this.free.pop() ?? this.count++; if (no >= MOST) throw Error('Too many objects for region');
      this.table.set(pos, no * 4); this.distant.push({ m, lo, hi, no, pos, runs, first: this.rows0, mesh: null });
    }
    for (const b of was.values()) { this.unhang(b); this.free.push(b.no); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mats.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1020, TABLE, gl.RGBA, gl.FLOAT, this.table);
  }
  hang(b) { const { g } = this, gl = g.gl, m = b.m; m.gpu ||= g.country.upload(m); const c = this.herd(m.gpu, m.gpu.n, true); gl.bindBuffer(gl.ARRAY_BUFFER, c.at); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.pos), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, c.ids); gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array([b.no]), gl.STATIC_DRAW); c.count = 1; return b.mesh = c; }
  unhang(b) { const c = b.mesh, gl = this.g.gl; if (!c) return; gl.deleteBuffer(c.at); gl.deleteBuffer(c.ids); gl.deleteVertexArray(c.vao); b.mesh = null; }

  // Outside the bake use 128 m patches. The cap is independent of distance
  // travelled. The light only needs terrain near its own volume.
  countryside(M, rect, p, around, ppm) {
    const { g, countryBox: box, bounds, tiles } = this, gl = g.gl;
    let tris = 0;
    const [x, y, r] = around;
    for (let X = Math.floor(Math.max(x - r, bounds[0]) / PATCH) * PATCH; X < Math.min(x + r, bounds[2]); X += PATCH)
      for (let Y = Math.floor(Math.max(y - r, bounds[1]) / PATCH) * PATCH; Y < Math.min(y + r, bounds[3]); Y += PATCH) {
        if (X >= box[0] && Y >= box[1] && X < box[2] && Y < box[3]) continue;
        const key = X * 32768 + Y;
        let m = tiles.get(key);
        if (!meets(m || { lo: [X - 1,Y - 1,-10], hi: [X + PATCH + 1,Y + PATCH + 1,400] }, M, rect)) continue;
        if (m) tiles.delete(key);
        else {
          m = this.sheet(X, Y, REG_STEP, PATCH).far;
          if (tiles.size >= 768) {
            const first = tiles.keys().next().value, old = tiles.get(first);
            gl.deleteBuffer(old.vbo); gl.deleteVertexArray(old.vao); this.allocate(-old.bytes); tiles.delete(first);
          }
        }
        tiles.set(key, m); g.draw(m); tris += m.n / 3;
      }
    for (const b of this.distant) if (b.hi[0] >= x - r && b.lo[0] <= x + r && b.hi[1] >= y - r && b.lo[1] <= y + r && meets(b, M, rect)) {
      if (p) gl.uniform1i(p.u.first.l, b.first); const c = b.mesh || this.hang(b);
      if (!b.runs) { g.draw(c); tris += c.n / 3; } else { gl.bindVertexArray(c.vao); for (const [first, n] of b.runs) { gl.drawArraysInstanced(gl.TRIANGLES, first, n, 1); tris += n / 3; } }
    }
    return tris + this.woods(M, rect, p, around, ppm);
  }
  // Woods beyond the place's own drawing: the country says where trees stand, and this place's own trees, in their lightest form, stand there. They need no numbers of their own, for nothing about a leaf depends on which tree it is on.
  woods(M, rect, p, [x, y, r], ppm) {
    const { g, country, origin, countryBox: box } = this, gl = g.gl; if (!country.woods?.length) return 0;
    const kinds = this.kinds ||= this.plants.filter(q => q.canopy).sort((a, b) => b.n - a.n).slice(0, WOODS); if (!kinds.length) return 0; if (this.still === undefined) { this.still = this.free.pop() ?? this.count++; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.mats.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, this.still % 1020, this.still / 1020 | 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); this.table.fill(0, this.still * 4, this.still * 4 + 4); }
    const groves = this.groves ||= new Map(), lists = kinds.map(() => []), sum = kinds.map(() => 0); let tris = 0;
    for (const w of country.woods) {
      const X = w.x - origin[0], Y = w.y - origin[1]; if (X > x + r || Y > y + r || X + HEDGE < x - r || Y + HEDGE < y - r || !meets({ lo: [X - 6, Y - 6, w.z0], hi: [X + HEDGE + 6, Y + HEDGE + 6, w.z1 + 16] }, M, rect)) continue;
      let v = groves.get(w); if (!v) { v = kinds.map((_, k) => { const a = w.at[k % w.at.length], o = new Float32Array(a.length); let n = 0; for (let i = 0; i < a.length; i += 4) { const u = a[i] - origin[0], q = a[i + 1] - origin[1]; if (u > box[0] && u < box[2] && q > box[1] && q < box[3]) continue; o[n] = u; o[n + 1] = q; o[n + 2] = a[i + 2]; o[n + 3] = a[i + 3]; n += 4; } return o.subarray(0, n); }); groves.set(w, v); }
      v.forEach((a, k) => { if (a.length) { lists[k].push(a); sum[k] += a.length; } });
    }
    kinds.forEach((q, k) => { if (!sum[k]) return; const at = new Float32Array(sum[k]), n = sum[k] / 4, m = p && ppm > 6.5 ? q.far : p && ppm > 2.2 ? q.block : q.canopy; let i = 0; for (const a of lists[k]) { at.set(a, i); i += a.length; }
      gl.bindBuffer(gl.ARRAY_BUFFER, m.at); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STREAM_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, m.ids); gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(n).fill(this.still), gl.STREAM_DRAW); m.count = n; if (p) gl.uniform1i(p.u.first.l, ppm < 1.7 ? q.dim ??= this.dimmed(q) : q.first); g.draw(m); tris += m.n / 3 * n; });
    return tris;
  }

  // From far off the woods lie beyond any stored light, so the shade the trees would give each other is in their colour.
  dimmed(q) { const a = q.paint.slice(); for (let i = 0; i < a.length; i += 12) for (let k = 0; k < 3; k++) a[i + k] *= [.5, .52, .58][k]; return this.paint(a); }

  sheet(x, y, step, width = CELL) { const n = width / step, p = new Float32Array((n + 1) ** 2 * 3), at = q => q * step + (q === 0 ? -.5 : q === n ? .5 : 0); let i = 0, a = 1e9, b = -1e9; for (let w = 0; w <= n; w++) for (let q = 0; q <= n; q++) { const X = x + at(q), Y = y + at(w), z = this.height(X, Y); p[i++] = X; p[i++] = Y; p[i++] = z; a = Math.min(a, z); b = Math.max(b, z); } const lo = [x - 1, y - 1, a - 1], hi = [x + width + 1, y + width + 1, b + 1], m = this.g.terrain(p, n, lo, hi); m.bytes = p.byteLength; this.allocate(p.byteLength); return step === 1 ? m : { lo, hi, far: m }; }

  // Materials: whole rows, handed out and taken back.
  paint(mats) { const G = this.g.gl, h = mats.length / 4080, k = this.freeRows.findIndex(r => r[1] === h); let row; if (k >= 0) row = this.freeRows.splice(k, 1)[0][0]; else { row = this.next; this.next += h; if (this.next > this.rows) this.stretch(); } G.activeTexture(G.TEXTURE0); G.bindTexture(G.TEXTURE_2D, this.mats.tex); G.texSubImage2D(G.TEXTURE_2D, 0, 0, row, 1020, h, G.RGBA, G.FLOAT, mats); return row * 340; }
  stretch() { const g = this.g, old = this.mats, was = this.rows; this.rows = Math.ceil(this.next * 1.4) + 100; this.mats = g.tex(1020, this.rows, g.gl.RGBA32F); g.blit(old, this.mats, [0, 0, 1020, was], [0, 0]); g.free(old); }
  // A mesh drawn many times at once: positions and numbers are filled in for each drawing.
  herd(m, n, shared) { const G = this.g.gl, c = this.g.copies(m, new Float32Array(4)); if (!shared) G.deleteVertexArray(m.vao); c.n = n; c.ids = G.createBuffer(); G.bindBuffer(G.ARRAY_BUFFER, c.ids); G.enableVertexAttribArray(4); G.vertexAttribIPointer(4, 1, G.UNSIGNED_INT, 4, 0); G.vertexAttribDivisor(4, 1); G.bindVertexArray(null); return c; }
  one(buf, item) { this.allocate(buf.byteLength); const n = buf.byteLength / 20, c = this.herd(this.g.uploadPacked({ buf, n, mats: null, lo: item.lo, hi: item.hi }), n), G = this.g.gl; G.bindBuffer(G.ARRAY_BUFFER, c.at); G.bufferData(G.ARRAY_BUFFER, new Float32Array(item.pos || [0, 0, item.F, 0]), G.STATIC_DRAW); G.bindBuffer(G.ARRAY_BUFFER, c.ids); G.bufferData(G.ARRAY_BUFFER, new Uint32Array([item.no]), G.STATIC_DRAW); c.count = 1; c.bytes = buf.byteLength; return c; }
  scrap(m) { const G = this.g.gl; G.deleteBuffer(m.vbo); G.deleteBuffer(m.at); G.deleteBuffer(m.ids); G.deleteVertexArray(m.vao); this.allocate(-(m.bytes || 0)); }

  // A building: made ready first, and only then put in or taken out, which costs nothing.
  make(id, m) { const no = this.free.pop() ?? this.count++; if (no >= MOST) throw Error('more buildings in this place than the renderer can number'); const b = { id, no, F: m.F, lo: [m.lo[0], m.lo[1], m.lo[2] + m.F], hi: [m.hi[0], m.hi[1], m.hi[2] + m.F], full: m.buf, tris: m.n / 3, shape: m.block, smoke: m.smoke || [], foot: m.foot, slabs: m.slabs, stand: m.stand, near: null, used: 0 }, p = [0, 0, m.F, 0], G = this.g.gl;
    b.first = this.paint(m.mats); b.rows = m.mats.length / 4080; this.table.set(p, no * 4); G.bindTexture(G.TEXTURE_2D, this.mats.tex); G.texSubImage2D(G.TEXTURE_2D, 0, no % 1020, no / 1020 | 0, 1, 1, G.RGBA, G.FLOAT, new Float32Array(p)); b.far = this.one(m.far, b); b.block = this.one(m.block, b); return b; }
  add(b) { this.items.set(b.id, b); this.order.push(b); this.version++; }
  remove(b) { this.items.delete(b.id); this.order.splice(this.order.indexOf(b), 1); this.version++; }
  drop(b) { for (const k of ['near', 'far', 'block']) if (b[k]) this.scrap(b[k]); this.free.push(b.no); this.freeRows.push([b.first / 340, b.rows]); }

  // Full detail within r metres of a point: put a few on the card each time, nearest first, and let go of the ones longest unused. Says whether all of it is there.
  want(x, y, r, most = 3, now = performance.now()) {
    // Reserve the closest full buildings first. Excess lots always have a
    // far mesh. Keep a small warm cache behind the camera within the same cap.
    const cap = 128 * 1024 * 1024;
    const wanted = [], cold = [];
    let used = 0, held = 0, ready = true;
    for (const b of this.order) {
      const d = Math.hypot(Math.max(b.lo[0] - x, 0, x - b.hi[0]), Math.max(b.lo[1] - y, 0, y - b.hi[1]));
      if (d <= r) { b.used = now; wanted.push([d, b]); }
      else if (b.near) cold.push(b);
      if (b.near) held += b.near.bytes;
    }
    wanted.sort((a,b) => a[0] - b[0]);
    const upload = [];
    for (const [, b] of wanted) {
      if (used + b.full.byteLength > cap) { if (b.near) cold.push(b); continue; }
      used += b.full.byteLength;
      if (!b.near) upload.push(b);
    }
    if (held + upload.reduce((n,b) => n + b.full.byteLength, 0) > cap) {
      for (const b of cold.sort((a,b) => a.used - b.used)) {
        this.scrap(b.near); b.near = null;
      }
    }
    for (const b of upload) {
      if (most-- <= 0) { ready = false; break; }
      if (b.full.byteLength + 64e6 < this.g.available) b.near = this.one(b.full, b);
    }
    for (const c of this.cells) {
      if (c.lo[0] < x+r && c.hi[0] > x-r && c.lo[1] < y+r && c.hi[1] > y-r) {
        c.used = now;
        if (!c.near) {
          if (most-- <= 0) { ready = false; break; }
          c.near = this.sheet(c.x, c.y, 1);
        }
      } else if (c.near && now - c.used > 3000) {
        this.g.gl.deleteVertexArray(c.near.vao); this.g.gl.deleteBuffer(c.near.vbo);
        this.allocate(-c.near.bytes); c.near = null;
      }
    }
    return ready;
  }
  // Draw all that shows in part of a projection. kind: near, far or block. p: a program that wants material numbers, or none for depth alone. swap: { out, put }, buildings to leave out or add, for light worked out before a change is made.
  draw(M, rect, kind, { p, swap, least = 0, only, around } = {}) {
    const g = this.g, G = g.gl, prog = p || g.depthP; G.useProgram(prog); G.uniformMatrix4fv(prog.u.M.l, false, M); let tris = 0, buildings = 0; const house = b => { const m = b[kind] || b.far; if (p) G.uniform1i(p.u.first.l, b.first); g.draw(m); tris += m.n / 3; buildings++; };
    if (only !== 'plants') { for (const b of this.order) if (!swap?.out?.includes(b) && meets(b, M, rect)) house(b); for (const b of swap?.put || []) if (meets(b, M, rect)) house(b); if (p) G.uniform1i(p.u.first.l, LAND); for (const c of this.cells) if (meets(c, M, rect)) { const m = kind === 'near' && c.near || c.far; g.draw(m); tris += m.n / 3; } }
    if (this.country && around && only !== 'plants') tris += this.countryside(M, rect, p, around, least ? 1.1 / least : 0);
    const seen = []; for (const s of this.squares.values()) if (meets(s, M, rect)) seen.push(s);
    this.plants.forEach((q, i) => { if (q.size < least) return; let n = 0; for (const s of seen) n += s.runs.get(i)?.[1] || 0; if (!n) return; const at = new Float32Array(n * 4), ids = p && new Uint32Array(n); n = 0; for (const s of seen) { const r = s.runs.get(i); if (!r) continue; at.set(q.spots.subarray(r[0] * 4, (r[0] + r[1]) * 4), n * 4); if (p) for (let k = 0; k < r[1]; k++) ids[n + k] = q.base + r[0] + k; n += r[1]; }
      const m = kind !== 'near' && q.crown || q[kind]; G.bindBuffer(G.ARRAY_BUFFER, m.at); G.bufferData(G.ARRAY_BUFFER, at, G.STREAM_DRAW); G.bindBuffer(G.ARRAY_BUFFER, m.ids); G.bufferData(G.ARRAY_BUFFER, ids || n * 4, G.STREAM_DRAW); m.count = n; if (p) G.uniform1i(p.u.first.l, q.first); g.draw(m); tris += m.n / 3 * n; });
    return { tris, buildings };
  }

  // Every chimney with smoke that shows in a projection, as x, y, z and how much, in this place's frame; less than nothing means steam. Far places keep theirs too.
  // A fifth number 1 in the record's list says steam. Without one, the lesser outlets of a works that has a stack are taken for it: engine houses, coppers, vents.
  chimneys(M) {
    const out = [], ask = (x, y, z, much, steam) => { if (much > .02 && meets({ lo: [x - 12, y - 12, z - 2], hi: [x + DRIFT[0] * much + 12, y + DRIFT[1] * much + 12, z + 30] }, M, ALL)) out.push(x, y, z, steam ? -much : much); };
    const all = (list, X, Y, Z) => { if (!list?.length) return; const top = Math.max(...list.map(q => q[3])); for (const [x, y, z, much, kind] of list) ask(x + X, y + Y, z + Z, much, kind ?? (top > .3 && much < top * .6 ? 1 : 0)); };
    for (const b of this.order) all(b.smoke, 0, 0, b.F); for (const b of this.distant || []) all(b.m.smoke, ...b.pos);
    return out;
  }

  // Hide or bring back the plants inside a shape: nobody builds round a hedge. They sink out of sight, so nothing has to be sorted again.
  clearPlants(poly, hide) { const G = this.g.gl; let n = 0; const X = poly.map(p => p[0]), Y = poly.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); for (const s of this.squares.values()) { if (s.lo[0] > x1 || s.hi[0] < x0 || s.lo[1] > y1 || s.hi[1] < y0) continue; for (const [m, [from, count]] of s.runs) { const q = this.plants[m]; for (let i = from; i < from + count; i++) { const x = q.spots[i * 4], y = q.spots[i * 4 + 1], z = q.spots[i * 4 + 2], down = z < -5000; if (down === hide || !within(poly, x, y)) continue; q.spots[i * 4 + 2] = z + (hide ? -1e4 : 1e4); n++; } } } if (n) this.version++; return n; }
  // Change what the ground is used for inside a plot: 25 cm uses, and the 1 m distance to the nearest wall. Returns the box that changed.
  plough(poly, { use, foot, slabs } = {}) {
    const { GI, GX, M, F, mw, mh } = this.ground, g = this.g, G = g.gl, X = poly.map(p => p[0]), Y = poly.map(p => p[1]), pad = foot ? 6 : 1, box = [Math.min(...X) - pad, Math.min(...Y) - pad, Math.max(...X) + pad, Math.max(...Y) + pad], q = GX[3];
    const x0 = Math.max(0, Math.floor(box[0] * q)), y0 = Math.max(0, Math.floor(box[1] * q)), x1 = Math.min(mw, Math.ceil(box[2] * q)), y1 = Math.min(mh, Math.ceil(box[3] * q)); if (x1 <= x0 || y1 <= y0) return null;
    const fill = (P, v) => { const a = Math.max(x0, Math.floor(Math.min(...P.map(p => p[0])) * q)), b = Math.min(x1, Math.ceil(Math.max(...P.map(p => p[0])) * q)), c = Math.max(y0, Math.floor(Math.min(...P.map(p => p[1])) * q)), d = Math.min(y1, Math.ceil(Math.max(...P.map(p => p[1])) * q)); for (let j = c; j < d; j++) for (let i = a; i < b; i++) if (within(P, (i + .5) / q, (j + .5) / q)) M[j * mw + i] = v; };
    if (use) fill(poly, YARD[use]); for (const s of slabs || []) { const v = this.shade(s); if (v >= 0) fill(s.p, 20 + v); }
    const w = x1 - x0, h = y1 - y0, part = new Uint8Array(w * h); for (let j = 0; j < h; j++) part.set(M.subarray((y0 + j) * mw + x0, (y0 + j) * mw + x1), j * w); G.activeTexture(G.TEXTURE0); G.pixelStorei(G.UNPACK_ALIGNMENT, 1); G.bindTexture(G.TEXTURE_2D, this.maps.GM.tex); G.texSubImage2D(G.TEXTURE_2D, 0, x0, y0, w, h, G.RED_INTEGER, G.UNSIGNED_BYTE, part); G.pixelStorei(G.UNPACK_ALIGNMENT, 4);
    const nx = GI[15], ny = GI[16], o = GI[17], a = Math.max(0, Math.floor(box[0])), b = Math.min(nx - 1, Math.ceil(box[2])), c = Math.max(0, Math.floor(box[1])), d = Math.min(ny - 1, Math.ceil(box[3])); G.bindTexture(G.TEXTURE_2D, this.maps.GF.tex);
    for (let j = c; j <= d; j++) { for (let i = a; i <= b; i++) { const k = o + j * nx + i; if (foot) { let m = 14; for (const f of foot) { if (within(f, i, j)) { m = 0; break; } f.forEach((p, n) => m = Math.min(m, segs([i, j], p, f[(n + 1) % f.length]))); } F[k] = Math.min(F[k], m); } else if (within(poly, i, j)) F[k] = 14; } for (let k = o + j * nx + a, end = o + j * nx + b + 1; k < end;) { const n = Math.min(end - k, GW - k % GW); G.texSubImage2D(G.TEXTURE_2D, 0, k % GW, k / GW | 0, n, 1, G.RED, G.FLOAT, F.subarray(k, k + n)); k += n; } } return box;
  }
  // The painter has a fixed list of paving colours. Find the nearest of the same kind.
  shade({ type, c }) { const { GI, F, M } = this.ground, T = TYPES.indexOf(type), o = GI[24], n = this.pal ??= (() => { let m = -1; for (let i = 0; i < M.length; i++) if (M[i] >= 20 && M[i] - 20 > m) m = M[i] - 20; return m + 1; })(); let best = -1, bd = 1e9; for (let i = 0; i < n; i++) { const k = o + i * 4, d = Math.hypot(F[k] - c[0], F[k + 1] - c[1], F[k + 2] - c[2]) + (Math.round(F[k + 3]) === T ? 0 : .5); if (d < bd) { bd = d; best = i; } } return best; }

  // Where a line of sight first meets a building or the ground. from, dir: metres in this place's frame, dir pointing away from the eye.
  hit(from, dir) {
    let best = { t: 1e9, id: null }; const inv = dir.map(v => 1 / (v || 1e-12));
    for (const b of this.order) { let a = -1e9, z = 1e9; for (let i = 0; i < 3; i++) { const p = (b.lo[i] - from[i]) * inv[i], q = (b.hi[i] - from[i]) * inv[i]; a = Math.max(a, Math.min(p, q)); z = Math.min(z, Math.max(p, q)); } if (a > z || a > best.t) continue;
      const f = b.shape, oz = from[2] - b.F; for (let i = 0; i < f.length; i += 15) { const ax = f[i + 5] - f[i], ay = f[i + 6] - f[i + 1], az = f[i + 7] - f[i + 2], bx = f[i + 10] - f[i], by = f[i + 11] - f[i + 1], bz = f[i + 12] - f[i + 2], px = dir[1] * bz - dir[2] * by, py = dir[2] * bx - dir[0] * bz, pz = dir[0] * by - dir[1] * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-9) continue; const sx = from[0] - f[i], sy = from[1] - f[i + 1], sz = oz - f[i + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) / det; if (v < 0 || u + v > 1) continue; const t = (bx * qx + by * qy + bz * qz) / det; if (t < best.t) best = { t, id: b.id }; } }
    const land = this.onLand(from, dir); if (best.t > land.t + .2) best = land; return { ...best, at: from.map((v, i) => v + dir[i] * best.t) };
  }
  onLand(from, dir) { const over = t => from[2] + dir[2] * t - this.height(from[0] + dir[0] * t, from[1] + dir[1] * t); let a = ((this.country ? 400 : this.high()) + 1 - from[2]) / dir[2]; const end = ((this.country ? -10 : this.low) - 1 - from[2]) / dir[2]; for (let t = a; t <= end + 2; t += 2) { if (over(t) <= 0) { let lo = a, hi = t; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; over(m) > 0 ? lo = m : hi = m; } return { t: hi, id: null }; } a = t; } return { t: end, id: null }; }
  high() { return this.peak ??= Math.max(...this.cells.map(c => c.hi[2])); }
  dispose() { if (this.disposed) return; this.disposed = true; const G = this.g.gl;
    for (const m of this.tiles?.values() || []) { G.deleteBuffer(m.vbo); G.deleteVertexArray(m.vao); }
    for (const b of this.distant || []) this.unhang(b);
    this.tiles?.clear(); this.distant = null; this.country = null;
    for (const b of this.order) for (const k of ['near', 'far', 'block']) if (b[k]) this.scrap(b[k]);
    for (const q of this.plants) for (const k of ['near', 'far', 'block', 'crown', 'canopy']) if (q[k]) this.scrap(q[k]);
    for (const c of this.cells) for (const m of [c.near, c.far]) if (m) { G.deleteBuffer(m.vbo); G.deleteVertexArray(m.vao); }
    this.g.free(this.mats, this.maps?.GF, this.maps?.GU, this.maps?.GM); this.allocate(-this.geometryBytes); this.order = []; this.items.clear();
  }
}

// The country shared by every place: its rasters and the distant geometry, built
// in a worker. Only the current place needs a full bake. Coordinates in this
// pack are region metres, so changing active places doesn't move a road or field.
// The land and its hedges come first. Buildings, seen only from afar, follow in batches, and again when the record changes them.
const REG_STEP = 16, PATCH = 128, HEDGE = 256, WOODS = 3, APART = 8.6; // WOODS: how many kinds of tree. APART: metres between them, half as many as a place draws for itself
async function countryData(world, roadsOnly) {
  const [G, { dress, line, SURFACES }, { packGround }, { h2 }, { packMesh }, things, { raise }] = await Promise.all([
    import('../world/region.mjs'), import('../kits/land.mjs'), import('../../buildings/ground-gl.mjs'),
    import('../../buildings/biome.mjs'), import('../../buildings/gpu-worker.mjs'), import('../world/things.mjs'), import('../raise.mjs')
  ]);
  const [, , W, D] = G.BOUNDS;
  const raster = (c, sample) => {
    const nx = Math.ceil(W / c) + 1, ny = Math.ceil(D / c) + 1, a = new Float32Array(nx * ny);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) a[y * nx + x] = sample(x * c, y * c);
    return { x0: 0, y0: 0, c, nx, ny, a };
  };
  const zo = raster(REG_STEP, G.height), wood = raster(32, G.woods);
  const wet = raster(32, (x, y) => Math.min(1, .8 * G.marsh(x, y) + Math.exp(-Math.max(0, Math.min(G.RIVER.d(x, y) - G.HALF, G.BROOK.d(x, y))) / 34)));
  const flat = v => ({ x0: 0, y0: 0, c: W, nx: 2, ny: 2, a: new Float32Array(4).fill(v) });
  const grid = { x0: 0, y0: 0, c: 32, nx: Math.ceil(W / 32), ny: Math.ceil(D / 32) };
  const cells = Array.from({ length: grid.nx * grid.ny }, () => []), seg = [], roads = [];
  for (const r of [...Object.values(world.roads), ...Object.values(world.streets)]) {
    if (r.gone != null || r.bridge || !r.pts?.length) continue;
    const lengths = [0];
    for (let i = 1; i < r.pts.length; i++) lengths.push(lengths.at(-1) + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    if (!lengths.at(-1)) continue;
    roads.push(r);
    const radius = (r.w ?? 7) / 2, walk = r.walk ?? 1.6, pad = radius + walk + 3;
    for (let i = 1; i < r.pts.length; i++) {
      if (lengths[i] === lengths[i - 1]) continue;
      const [x, y] = r.pts[i - 1], [u, v] = r.pts[i], id = seg.length / 14;
      seg.push(x, y, u, v, radius, walk, 0, lengths[i - 1], lengths.at(-1), 0, 0, 0, 0, 0);
      for (let j = Math.max(0, Math.floor((Math.min(y, v) - pad) / grid.c)); j < grid.ny && j * grid.c <= Math.max(y, v) + pad; j++)
        for (let k = Math.max(0, Math.floor((Math.min(x, u) - pad) / grid.c)); k < grid.nx && k * grid.c <= Math.max(x, u) + pad; k++) cells[j * grid.nx + k].push(id);
    }
  }
  const start = [0], items = [];
  for (const c of cells) { items.push(...c); start.push(items.length); }
  const empty = { nx: 1, ny: 1, a: new Uint8Array(1) };
  const ground = { z: flat(0), zo, seg, grid, start, items, zone: empty, squares: [], brook: G.brook.flat(), secs: [null],
    bio: { climate: 'temperate', wood, wet, town: flat(60), foot: flat(14), uses: { ...empty, q: 4 }, pal: [], nx: 1, ny: 1, block: [0], turn: [0] } };
  const fields = Object.values(world.fields).filter(f => f.gone == null).map(f => {
    const P = f.poly, stride = Math.max(1, P.length >> 2);
    let d = 0, dir = 0;
    for (let i = 0; i < P.length; i += stride) {
      const a = P[i], b = P[(i + stride) % P.length], x = b[0] - a[0], y = b[1] - a[1];
      if (Math.hypot(x, y) > d) { d = Math.hypot(x, y); dir = Math.atan2(y, x); }
    }
    return { ...f, dir, seed: Math.floor(h2(Math.round(P[0][0]), Math.round(P[0][1]), 9) * 1e4) };
  });
  dress(ground, { fields, month: 5, street: e => ({ surface: SURFACES[roads[e.n]?.surface] ? roads[e.n].surface : 'gravel', wear: roads[e.n]?.wear ?? .3, pave: 'verge', kerb: 'none' }) });
  const pack = packGround(ground); if (roadsOnly) return { pack, bounds: G.BOUNDS };
  const meshes = [], add = (s, offset, more = {}) => { if (s.n) meshes.push({ ...thin(packMesh(s)), offset, ...more }); };
  for (const { s } of things.river({ E: G.BOUNDS, loc: p => p })) add(s, [0, 0, 0]);
  for (const b of G.BRIDGES) if (b.kind === 'bridge') {
    const { s, F } = things.bridge([b.a, b.b], { w: 7, walk: 1.6, surface: 'gravel' }, G.height, G.water);
    add(s, [0, 0, F]);
  }
  // Use the shared light hedges on the actual field boundaries, batched by
  // square. Each remembers where its edges lie, so a place can leave out those already in its own bake.
  const hedges = new Map(), seen = new Set();
  for (const f of fields) for (let i = 0; i < f.poly.length; i++) {
    const a = f.poly[i], b = f.poly[(i + 1) % f.poly.length];
    const key = [a, b].map(p => p.map(Math.round).join()).sort().join();
    if (seen.has(key)) continue;
    seen.add(key);
    const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, k = Math.floor(x / HEDGE) * 1024 + Math.floor(y / HEDGE), q = hedges.get(k) || { s: null, parts: [] }, from = q.s?.n || 0; hedges.set(k, q);
    q.s = line(q.s, 'hedge', [a, b], { h: G.height, seed: i + 1, lod: 1 }).s; q.parts.push([from * 3, (q.s.n - from) * 3, x, y]);
  }
  for (const { s, parts } of hedges.values()) add(s, [0, 0, 0], { parts });
  add(line(null, 'track', G.RAIL, { h: G.height, lod: 1 }).s, [0, 0, 0]);
  // Trees on a loose grid wherever the map has woods, clear of fields, roads, plots and water.
  const open = { c: 4, nx: Math.ceil(W / 4), ny: Math.ceil(D / 4) }, shut = new Uint8Array(open.nx * open.ny), close = (poly, pad) => { const X = poly.map(p => p[0]), Y = poly.map(p => p[1]); for (let j = Math.max(0, Math.floor((Math.min(...Y) - pad) / 4)); j <= Math.min(open.ny - 1, (Math.max(...Y) + pad) / 4); j++) { const y = j * 4 + 2, cuts = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((a[1] > y) !== (b[1] > y)) cuts.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } cuts.sort((a, b) => a - b); for (let q = 0; q + 1 < cuts.length; q += 2) for (let i = Math.max(0, Math.floor((cuts[q] - pad) / 4)); i <= Math.min(open.nx - 1, (cuts[q + 1] + pad) / 4); i++) shut[j * open.nx + i] = 1; } };
  for (const f of fields) close(f.poly, 2); for (const p of Object.values(world.plots)) if (p.gone == null) close(p.poly, 3);
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) { const [a, b] = [r.pts[i - 1], r.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l, h = (r.w ?? 7) / 2 + 4; close([[a[0] - v * h, a[1] + u * h], [b[0] - v * h, b[1] + u * h], [b[0] + v * h, b[1] - u * h], [a[0] + v * h, a[1] - u * h]], 1); }
  const look = (g, x, y) => { const u = Math.min(g.nx - 1.001, x / g.c), v = Math.min(g.ny - 1.001, y / g.c), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.nx + i; return (g.a[k] * (1 - a) + g.a[k + 1] * a) * (1 - b) + (g.a[k + g.nx] * (1 - a) + g.a[k + g.nx + 1] * a) * b; };
  const woods = new Map(); for (let j = 0; j * APART < D - 2; j++) for (let i = 0; i * APART < W - 2; i++) {
    const x = (i + .15 + .7 * h2(i, j, 21)) * APART, y = (j + .15 + .7 * h2(i, j, 22)) * APART, m = look(wood, x, y); if (m < .3 || h2(i, j, 23) > m * 1.6 - .2 || shut[(y / 4 | 0) * open.nx + (x / 4 | 0)] || G.RIVER.d(x, y) < G.HALF + 3 || G.BROOK.d(x, y) < 3) continue;
    const a = Math.floor(x / HEDGE), b = Math.floor(y / HEDGE), q = woods.get(a * 1024 + b) || { x: a * HEDGE, y: b * HEDGE, z0: 1e9, z1: -1e9, at: Array.from({ length: WOODS }, () => []) }, z = look(zo, x, y) - .1; woods.set(a * 1024 + b, q); q.z0 = Math.min(q.z0, z); q.z1 = Math.max(q.z1, z); q.at[Math.floor(h2(i, j, 24) * WOODS) % WOODS].push(x, y, z, h2(i, j, 25) * 6.283 + 1e-3);
  }
  return { pack, meshes, bounds: G.BOUNDS, woods: [...woods.values()].map(q => ({ ...q, at: q.at.map(a => new Float32Array(a)) })) };
}
// Materials as far as they are used: packMesh() fills whole rows of a texture.
function thin({ buf, mats, lo, hi }) { const u = new Uint32Array(buf); let n = 0; for (let i = 4; i < u.length; i += 5) if (u[i] >= n) n = u[i] + 1; return { buf, mats: mats.slice(0, n * 12), lo, hi }; }

// The same kits as close by, with their own distant settings, and without the very small
// faces from details a kit always adds, even in its lightest version.
async function distantBuildings(world, ids, say) {
  const [{ raise }, { packMesh }, G] = await Promise.all([import('../raise.mjs'), import('../../buildings/gpu-worker.mjs'), import('../world/region.mjs')]); let out = [];
  for (const id of ids) {
    const b = world.buildings[id], p = world.plots[b.plot], at = world.places[b.place].at; let s, got;
    try { got = raise(world, id, { thin: 1.25, leaves: 64 }); s = got.s; } catch (error) { console.warn('Distant building', id, error.message); continue; }
    // Its smoke, moved as work.mjs does it.
    const cs = Math.cos(got.a), sn = Math.sin(got.a), smoke = (s.info?.smoke || []).map(([u, v, z, much]) => [got.at[0] + cs * u - sn * v, got.at[1] + sn * u + cs * v, z, much]);
    let n = 0;
    for (let i = 0; i < s.n; i++) {
      const f = s.pos, j = i * 9, a = f[j+3]-f[j], c = f[j+4]-f[j+1], e = f[j+5]-f[j+2], u = f[j+6]-f[j], v = f[j+7]-f[j+1], w = f[j+8]-f[j+2];
      if (Math.hypot(c*w-e*v, e*u-a*w, a*v-c*u) < .8) continue;
      f.copyWithin(n * 9, j, j + 9); s.mat[n] = s.mat[i]; s.seed[n++] = s.seed[i];
    }
    s.n = n; if (!n) continue;
    out.push({ ...thin(packMesh(s)), offset: [...at, p.floor ?? G.height(...p.poly[0])], place: b.place, id, mark: marked(b), smoke: smoke.length ? smoke : null });
    if (out.length >= 40) { say(out); out = []; }
  }
  say(out);
}

if (typeof WorkerGlobalScope !== 'undefined' && new URL(import.meta.url).searchParams.has('country')) {
  const move = meshes => meshes.flatMap(m => [m.buf, m.mats.buffer]);
  // gpu-worker.mjs sets its own onmessage when it is imported, so this one listens beside it and takes that off again.
  addEventListener('message', async ({ data: { world, ids, roadsOnly } }) => {
    try {
      await import('../../buildings/gpu-worker.mjs'); onmessage = null;
      if (ids) { await distantBuildings(world, ids, meshes => postMessage({ meshes }, move(meshes))); return postMessage({ done: true }); }
      const r = await countryData(world, roadsOnly);
      postMessage({ data: r }, [r.pack.F.buffer, r.pack.M.buffer, r.pack.U.buffer, ...move(r.meshes || []), ...(r.woods || []).flatMap(w => w.at.map(a => a.buffer))]); postMessage({ done: true });
    } catch (e) { postMessage({ error: e.stack || String(e) }); }
  });
}
const marked = b => JSON.stringify([b.kit, b.style, b.seed, b.built, b.state]);

class Country {
  constructor(g) { Object.assign(this, { g, world: null, read: 0, data: null, version: 0, jobs: [], worker: null, have: new Map(), asked: new Map(), kinds: new Map(), stale: 0, trouble: null }); g.landscape = new Promise(yes => this.landed = yes); }
  // One thing at a time, in a worker that is let go when there is nothing left to do.
  ask(job) { this.jobs.push(job); if (!this.busy) this.next(); }
  next() {
    const job = this.jobs[0]; if (!job) { this.idle = setTimeout(() => { this.worker?.terminate(); this.worker = null; }, 4000); return; } clearTimeout(this.idle);
    const w = this.worker ||= new Worker(new URL('./town.mjs?country', import.meta.url), { type: 'module' }), over = () => { this.busy = false; this.jobs.shift(); this.next(); }; this.busy = true;
    w.onerror = e => { this.trouble = e.message || 'the country worker stopped'; console.warn(this.trouble); this.worker = null; over(); };
    w.onmessage = ({ data: d }) => { if (d.error) { this.trouble = d.error; console.warn('The country:', d.error); over(); } else if (d.done) over(); else if (d.data) this.land(d.data); else this.stand(d.meshes); };
    const { places, fields, streets, roads, buildings, plots, t } = this.world; w.postMessage(job.ids ? { ids: job.ids.filter(id => buildings[id] && buildings[id].gone == null), world: { t, places, plots, buildings } } : { roadsOnly: job.roadsOnly, world: { places, fields, streets, roads, t, buildings: {}, plots } });
  }
  land({ pack, meshes, bounds, woods }) {
    const { F, GI } = pack, nx = GI[3], ny = GI[4], heights = F.slice(GI[5], GI[5] + nx * ny), height = (x, y) => {
      const u = Math.max(0, Math.min(nx - 1.001, x / REG_STEP)), v = Math.max(0, Math.min(ny - 1.001, y / REG_STEP)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
      return (heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) + (heights[k + nx] * (1 - a) + heights[k + nx + 1] * a) * b; };
    // The list of materials only grows, because meshes on the card hold numbers into it.
    const old = this.data, d = this.data = { bounds, woods: woods || old?.woods, height, meshes: old?.meshes || [], mats: old?.mats || new Float32Array(4080), count: old?.count || 0, maps: this.g.groundMaps(pack), bytes: pack.F.byteLength + pack.U.byteLength + pack.M.byteLength };
    if (old) { const { g } = this; g.free(old.maps.GF, old.maps.GU, old.maps.GM, ...Object.values(old.far || {}), old.rough?.f); if (meshes) { for (const m of old.meshes) if (!m.id) this.discard(m); d.meshes = old.meshes.filter(m => m.id); } }
    this.put(meshes || []); this.landed(d);
  }
  // Every distant mesh shares one list of materials. Few differ, so it stays a few rows long.
  recolour(m) { const d = this.data, u = new Uint32Array(m.buf), map = []; for (let i = 0; i < m.mats.length; i += 12) { const row = m.mats.subarray(i, i + 12), key = row.join(); let k = this.kinds.get(key); if (k === undefined) { k = d.count++; this.kinds.set(key, k); if (d.count * 12 > d.mats.length) { const n = new Float32Array(d.mats.length * 2); n.set(d.mats); d.mats = n; } d.mats.set(row, k * 12); } map.push(k); } for (let i = 4; i < u.length; i += 5) u[i] = map[u[i]]; }
  put(meshes) { for (const m of meshes) { this.recolour(m); this.data.meshes.push(m); if (m.id) this.have.set(m.id, m); } this.data.stamp = ++this.version; }
  stand(meshes) { if (!this.data) return; const gone = new Set(); for (const m of meshes) { const old = this.have.get(m.id); if (old) gone.add(old); } if (gone.size) this.data.meshes = this.data.meshes.filter(m => !gone.has(m)); for (const m of gone) this.discard(m); this.put(meshes); }
  remove(id) { const m = this.have.get(id); if (!m) return; this.have.delete(id); this.data.meshes.splice(this.data.meshes.indexOf(m), 1); this.discard(m); this.version++; }
  upload(m) { const { g } = this, n = m.buf.byteLength / 20; g.geometry(m.buf.byteLength); m.bytes = m.buf.byteLength; const up = g.uploadPacked({ buf: m.buf, n, mats: null, lo: m.lo, hi: m.hi }); m.buf = m.mats = null; return up; }
  discard(m) { if (!m.gpu) return; const { gl } = this.g; gl.deleteBuffer(m.gpu.vbo); gl.deleteVertexArray(m.gpu.vao); this.g.geometry(-m.bytes); m.gpu = null; }

  // The record: a first look at all of it, then only what its log names.
  follow(world) { if (this.world === world) return; const fresh = this.world; this.world = world; this.read = world.log.length; if (!fresh) this.ask({}); else { this.stale = performance.now(); this.fields = true; } this.compare(Object.keys(world.buildings).concat([...this.have.keys()])); }
  look() {
    const w = this.world, log = w.log; if (this.read < log.length) { const ids = new Set(); for (; this.read < log.length; this.read++) { const e = log[this.read]; if (e.type === 'built' || e.type === 'altered' || e.type === 'cleared') ids.add(e.id); else if (/^field/.test(e.type)) { this.stale = performance.now(); this.fields = true; } else if (/^(street|road)/.test(e.type)) this.stale = performance.now(); } if (ids.size) this.compare([...ids]); }
    // Roads wear a little every month, and nobody logs it. Look when the month turns, and count only steps a player could see.
    if (w.t !== this.month) { this.month = w.t; const worn = Object.values(w.roads).map(r => r.id + Math.round((r.wear || 0) * 4) + r.surface).join(); if (this.worn && worn !== this.worn) this.stale = performance.now(); this.worn = worn; }
    // Fields or roads have changed: draw the country again in the background, when they have stopped changing for a while.
    if (this.stale && this.data && !this.busy && performance.now() - this.stale > 2500) { this.stale = 0; this.ask({ roadsOnly: !this.fields }); this.fields = false; this.redrawn = (this.redrawn || 0) + 1; }
  }
  compare(ids) { const { buildings } = this.world, want = []; for (const id of new Set(ids)) { const b = buildings[id], mark = b && b.gone == null ? marked(b) : null; if (!mark) { this.asked.delete(id); if (this.data) this.remove(id); } else if (this.asked.get(id) !== mark) { this.asked.set(id, mark); want.push(id); } } if (want.length) this.ask({ ids: want }); }
  close() { clearTimeout(this.idle); this.worker?.terminate(); this.worker = null; this.jobs = []; }
}

// Start on the country before any place has arrived. The place on show will join it when it is ready.
export function prepare(g, world) { if (!world.roads) return; g.country ??= new Country(g); g.country.follow(world); }
