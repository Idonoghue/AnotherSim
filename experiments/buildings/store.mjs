// Where baked pictures live, and who bakes them when.
// Atlas: every picture is cut into 32-pixel tiles on one screen-wide grid. Empty tiles are never stored, a pixel takes 8 bytes, and everything on screen is one draw call.
// Baker: does a few small baking steps per frame, never more than its time allowance. New pictures appear only when all the pictures of one change are ready.
import { SKYTINT } from './glsl.mjs';
export const TILE = 32; const PAGE = 1024, SIDE = PAGE / TILE, PER = SIDE * SIDE, key = (i, j) => (i + 32768) * 65536 + j + 32768, unkey = k => [Math.floor(k / 65536) - 32768, k % 65536 - 32768];
const V = '#version 300 es\nprecision highp float; precision highp int;\n', F = V + 'precision highp sampler2D; precision highp usampler2DArray;\n' + SKYTINT + 'const vec3 GLASS = vec3(.5, .68, .92);\n';
export class Atlas {
  constructor(g, { layers = 2, max = 16 } = {}) {
    this.g = g; this.max = max; this.n = 0; this.free = []; this.pics = new Map(); this.version = 0; this.clock = 0; this.grow(layers); const gl = g.gl;
    this.put = g.prog(V + 'layout(location=0) in vec4 a; flat out vec2 off; void main() { off = a.zw - a.xy; gl_Position = vec4((a.xy + vec2(gl_VertexID & 1, gl_VertexID >> 1) * 32.) / 1024. * 2. - 1., 0., 1.); }', F + 'flat in vec2 off; uniform highp usampler2D t; out uvec2 o; void main() { o = texelFetch(t, ivec2(gl_FragCoord.xy + off), 0).xy; }');
    this.show = g.prog(this.showV = V + 'layout(location=0) in vec4 a; layout(location=1) in vec2 z; uniform vec2 view, origin; out vec2 T; flat out float layer, solid; flat out vec2 zr; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 32.; float s = mod(a.z, 1024.); layer = floor(a.z / 1024.); T = vec2(mod(s, 32.), floor(s / 32.)) * 32. + q; solid = a.w; zr = z; gl_Position = vec4((a.xy - origin + q) / view * 2. - 1., 0., 1.); }', F + `in vec2 T; flat in float layer, solid; flat in vec2 zr; uniform usampler2DArray atlas; uniform float midT; uniform vec3 Lsun, Lsky; uniform vec4 Lx; out vec4 o;
      void main() { uvec2 u = texelFetch(atlas, ivec3(ivec2(T), int(layer)), 0).xy; float w = float(u.x >> 16 & 7u) / 7.; if (w < (solid > 0. ? .3 : .08)) discard; vec3 C = vec3(u.y & 127u, u.y >> 7 & 127u, u.y >> 14 & 127u) / 127.; C *= C; float s = float((u.y >> 26) << 1 | u.x >> 31) / 127., r = float(u.y >> 21 & 31u) / 31.;
        gl_FragDepth = clamp((zr.x + float(u.x & 65535u) / 65535. * zr.y - midT) / 8000. + .5, 0., 1.); o = vec4(C * (s * s * Lsun + skyTint(float(u.x >> 25 & 63u) / 63.) * Lsky) + r * r * GLASS * Lx.x, solid > 0. ? 1. : w); }`);
    this.liftP = g.prog(this.showV, F + 'in vec2 T; flat in float layer; uniform usampler2DArray atlas; out uvec2 o; void main() { o = texelFetch(atlas, ivec3(ivec2(T), int(layer)), 0).xy; }');
    this.maskP = g.prog(V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }', F + 'uniform highp usampler2D t; out vec4 o; void main() { ivec2 b = ivec2(gl_FragCoord.xy) * 32; o = vec4(0.); for (int i = 0; i < 512; i++) if (texelFetch(t, b + ivec2((i & 15) * 2 + (i >> 4 & 1), i >> 4), 0).x != 0u) { o = vec4(1.); return; } }');
    const vao = n => { const a = { vao: gl.createVertexArray(), buf: gl.createBuffer() }, k = n > 1 ? 24 : 16; gl.bindVertexArray(a.vao); gl.bindBuffer(gl.ARRAY_BUFFER, a.buf); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, i ? 2 : 4, gl.FLOAT, false, k, i * 16); gl.vertexAttribDivisor(i, 1); } return a; }; this.in = vao(1); this.out = vao(2);
  }
  grow(k) { const gl = this.g.gl, n = Math.min(this.max, this.n + k); if (n === this.n) return false; const t = { tex: gl.createTexture(), target: gl.TEXTURE_2D_ARRAY }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(t.target, t.tex); gl.texStorage3D(t.target, 1, gl.RG32UI, PAGE, PAGE, n); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(t.target, p, gl.NEAREST);
    const f = Array.from({ length: n }, (_, i) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t.tex, 0, i); return f; }); for (let i = 0; i < this.n; i++) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.f[i]); gl.copyTexSubImage3D(t.target, 0, 0, 0, i, 0, 0, PAGE, PAGE); } if (this.t) { this.f.forEach(x => gl.deleteFramebuffer(x)); gl.deleteTexture(this.t.tex); }
    for (let s = n * PER - 1; s >= this.n * PER; s--) this.free.push(s); this.t = t; this.f = f; this.n = n; return true; }
  get mb() { return { held: this.n * PAGE * PAGE * 8 / 1e6, used: (this.n * PER - this.free.length) * TILE * TILE * 8 / 1e6 }; }
  // Layers that hold a screen with this much spare land around it. piece: how wide one picture is; they stick out over the edge.
  static layers(w, h, piece, margin = 256) { return Math.ceil((w + 2 * margin + piece) * (h + 2 * margin + piece) * 2.1 / PAGE / PAGE); }
  // Room for more tiles: forget the pictures farthest from the screen, never one on it. Growing is the last resort, because it holds up a frame.
  take(n) { if (this.free.length < n) for (const p of [...this.pics.values()].filter(p => p.seen < this.clock).map(p => [this.distance ? this.distance(p.id) : -p.seen, p]).sort((a, b) => b[0] - a[0]).map(a => a[1])) { this.drop(p.id); this.dropped = (this.dropped || 0) + 1; this.forgot?.(p.id); if (this.free.length >= n) break; } if (this.free.length < n) { this.grown = (this.grown || 0) + 1; this.grow(Math.ceil((n - this.free.length) / PER)); } if (this.free.length < n) throw new Error('the atlas is too small for this screen'); return this.free.splice(this.free.length - n, n); }
  drop(id) { const p = this.pics.get(id); if (!p) return; this.free.push(...p.tiles.values()); this.pics.delete(id); this.version++; }
  // Swap in new tiles for part of a picture (or all of it). Tiles of the region that came out empty disappear.
  commit({ pic, box: [i0, j0, i1, j1], tiles }) { let p = this.pics.get(pic.id); if (!p) this.pics.set(pic.id, p = { ...pic, tiles: new Map(), seen: this.clock }); p.draft = pic.draft; for (const [k, s] of p.tiles) { const [i, j] = unkey(k); if (pic.whole || i >= i0 && i < i1 && j >= j0 && j < j1) { this.free.push(s); p.tiles.delete(k); } } for (const [k, s] of tiles) p.tiles.set(k, s); this.version++; }
  // The picture of one building or square, in one piece: its tiles copied side by side. For drawing it as something that moves.
  lift(id) {
    const p = this.pics.get(id), g = this.g, gl = g.gl;
    let x = Infinity, y = Infinity, right = -Infinity, top = -Infinity, n = 0;
    const tiles = new Float32Array(p.tiles.size * 4);
    for (const [k, slot] of p.tiles) {
      const [i, j] = unkey(k);
      x = Math.min(x, i * TILE); y = Math.min(y, j * TILE);
      right = Math.max(right, (i + 1) * TILE); top = Math.max(top, (j + 1) * TILE);
      tiles[n++] = i * TILE; tiles[n++] = j * TILE; tiles[n++] = slot; n++;
    }
    const s = g.sheet(right - x, top - y);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
    gl.viewport(0, 0, s.w, s.h);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.clearBufferuiv(gl.COLOR, 0, [0, 0, 0, 0]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.in.buf);
    gl.bufferData(gl.ARRAY_BUFFER, tiles, gl.STREAM_DRAW);
    g.use(this.liftP, { atlas: this.t, origin: [x, y], view: [s.w, s.h] });
    gl.bindVertexArray(this.in.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.tiles.size);
    return { s, x, y, zr: p.zr };
  }
  // x, y: whole pixels from the grid's origin to the left and bottom edge of the screen.
  // live: { P, U, over(target) }: another program for the pictures while something is happening, and what to draw over them.
  draw(x, y, w, h, midT, L, live) {
    const g = this.g, gl = g.gl, T = g.target('comp', w, h, true), i0 = Math.floor(x / TILE), j0 = Math.floor(y / TILE), i1 = Math.floor((x + w - 1) / TILE), j1 = Math.floor((y + h - 1) / TILE), now = [i0, j0, i1, j1, this.version].join();
    // The final target is shared by every path through Gpu.post. Reuse it
    // only while neither its contents nor the scene/lighting have changed.
    const still = !live && [x, y, w, h, midT, ...L.sun, ...L.sky, L.refl, L.sat, L.sharp, this.version].join();
    this.cached = still && this.last === now && this.still === still && g.postVersion === this.postVersion;
    if (this.cached) return this.image;
    this.clock++;
    if (now !== this.last) { this.last = now; const out = []; let n = 0; for (const p of [...this.pics.values()].sort((a, b) => b.land - a.land || b.d - a.d)) { const at = n; for (const [k, s] of p.tiles) { const [i, j] = unkey(k); if (i < i0 || i > i1 || j < j0 || j > j1) continue; out.push(i * TILE, j * TILE, s, p.land, p.zr[0], p.zr[1]); n++; } p.on = n > at; } this.count = n; gl.bindBuffer(gl.ARRAY_BUFFER, this.out.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW); } for (const p of this.pics.values()) if (p.on) p.seen = this.clock;
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); g.use(live ? live.P : this.show, { ...g.light(L), midT, view: [w, h], origin: [x, y], atlas: this.t, ...live?.U }); gl.bindVertexArray(this.out.vao); if (this.count) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count); gl.disable(gl.BLEND); live?.over(T);
    this.image = g.post(T.t, w, h, 1, L);
    this.postVersion = g.postVersion;
    this.still = still;
    return this.image;
  }
  // Store a finished bake. box is in tiles.
  *keep(s, pic, [i0, j0, i1, j1], wait) {
    const g = this.g, gl = g.gl, w = i1 - i0, h = j1 - j0;
    const prior = pic.sameCoverage && this.pics.get(pic.id);
    const want = [];
    if (prior && !prior.draft) {
      // A change in colour alone cannot add or remove a covered tile.
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
        if (prior.tiles.has(key(i0 + i, j0 + j))) want.push([i, j]);
    } else {
      yield ['mask', w * h * TILE * TILE]; const m = g.scratch(`mask${w}x${h}`, () => { const t = g.tex(w, h, gl.RGBA8); return { t, f: g.fbo([t]) }; }); gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); g.quad(this.maskP, { t: s }); const px = new Uint8Array(w * h * 4);
      // Also pipeline the loading screen. A bounded number of pictures can be
      // in flight while the previous masks make their way back to the CPU.
      // A fresh buffer matters on ANGLE/D3D11. Reusing a pack buffer at a
      // different size can lose the context during a scroll.
      const b = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, px.length, gl.STREAM_READ);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const fence = wait() && gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      do yield ['wait', 0];
      while (fence && wait() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED);
      if (fence) gl.deleteSync(fence);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(b);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (px[(j * w + i) * 4]) want.push([i, j]);
    }
    const slots = this.take(want.length), by = new Map(), tiles = new Map(); want.forEach(([i, j], n) => { const s = slots[n], l = Math.floor(s / PER), q = s % PER; tiles.set(key(i0 + i, j0 + j), s); if (!by.has(l)) by.set(l, []); by.get(l).push(q % SIDE * TILE, Math.floor(q / SIDE) * TILE, i * TILE, j * TILE); });
    for (const [l, a] of by) { yield ['store', a.length / 4 * TILE * TILE]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.f[l]); gl.viewport(0, 0, PAGE, PAGE); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.bindBuffer(gl.ARRAY_BUFFER, this.in.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STREAM_DRAW); g.use(this.put, { t: s }); gl.bindVertexArray(this.in.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, a.length / 4); }
    g.giveBack(s); return { pic, box: [i0, j0, i1, j1], tiles };
  }
}
export class Baker {
  // First guesses, in milliseconds per million units of work; the real costs are measured as it goes.
  constructor(g, atlas, { cut = 140000 } = {}) { this.g = g; this.atlas = atlas; this.cut = cut; this.rate = { sun: 12, mesh: 20, ground: 25, sky: 12, add: 4, join: 5, mask: 3, store: 5, cpu: 1e6, wait: 0 }; this.queue = []; this.waiting = []; this.ready = []; this.timed = []; this.ext = g.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.trust = 1; }
  // One change to the town: some pictures that must appear together. prep: a generator that readies meshes and returns { L0, o, done }.
  add(jobs, gone = []) { const c = { jobs: jobs.slice(), out: [], gone }; this.queue.push(c); return c; }
  *work(job) {
    const { pic, box, view, cam, sun } = job;
    // Adjacent pieces of one recipe share meshes and light projections.
    // Only the mask/readback can overlap the next bake on the single workspace.
    const reuse = !!this.prepared, more = this.doing.jobs[0]?.pic === pic;
    const p = this.prepared || (yield* job.prep());
    const meshes = job.burn ? [{ ...p.L0[0], burn: job.burn }] : p.L0;
    const s = yield* this.g.bakeSteps(meshes, view, cam, sun, {
      sameLight: reuse && job.variant > 0,
      ...p.o, cut: this.cut, tag: 'bake', zr: pic.zr, share: reuse || more, reuse,
    });
    this.prepared = more ? p : null;
    if (!more) p.done();
    const out = yield* this.atlas.keep(s, pic, box, () => !this.rush);
    out.variant = job.variant;
    return out;
  }
  // more(urgent): where the next piece of land comes from when nothing has changed. Urgent pieces, about to be seen, go before changes.
  choose() { const c = this.more?.(true) || this.queue.shift() || this.more?.(false); return c && { out: [], gone: [], ...c, whole: c }; }
  // Move on to the next picture, and to the next change when all of this one's pictures are under way.
  pick() { for (;;) { const c = this.doing ||= this.choose(); if (!c) return null; const fresh = c.left === undefined; if (fresh) c.left = c.jobs.length; if (c.jobs.length) return { c, it: this.work(c.jobs.shift()) }; this.doing = null; if (fresh) { if (c.whole.hold) c.whole.ready = c; else this.reveal(c); } } }
  reveal(c) { for (const r of c.out) this.atlas.commit(r); for (const id of c.gone) this.atlas.drop(id); c.whole.done = true; }
  // A change with hold set waits, baked and ready, until release.
  end(c, out) { c.out.push(out); if (!--c.left) { if (c.whole.hold) c.whole.ready = c; else this.reveal(c); } }
  release(c, variant) {
    const ready = c.ready;
    if (variant !== undefined) {
      ready.out = ready.out.filter(r => {
        if (r.variant !== variant) return true;
        this.atlas.commit(r);
        return false;
      });
      if (ready.out.length) return;
    }
    this.reveal(ready);
  }
  // Run the current picture up to its next step. One that is waiting for the card is put aside so the next can start.
  pull() { const w = this.now, r = w.it.next(); this.next = null; if (r.done) { this.now = null; this.end(w.c, r.value); } else if (r.value[0] === 'wait') { this.now = null; this.waiting.push(w); } else this.next = r.value; }
  poll() { const L = this.waiting; this.waiting = []; for (const w of L) { const r = w.it.next(); if (r.done) this.end(w.c, r.value); else if (r.value[0] === 'wait') this.waiting.push(w); else { w.step = r.value; this.ready.push(w); } } }
  peek() { while (!this.next) { if (!this.now) { const w = this.ready.shift(); if (w) { this.now = w; return this.next = w.step; } if (this.waiting.length > 5 || !(this.now = this.pick())) return null; } this.pull(); } return this.next; }
  read() { const gl = this.g.gl, E = this.ext; if (!E || !this.timed.length) return; const bad = gl.getParameter(E.GPU_DISJOINT_EXT); while (this.timed.length) { const [q, k, n] = this.timed[0]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break; const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); this.timed.shift(); if (!bad && n > 1000) { const v = ms / n * 1e6, o = this.rate[k]; this.rate[k] = o + (v - o) * (v > o ? .5 : .1); } } }
  // Call once per frame with the milliseconds that may be spent. room: what the rest of the frame leaves over, given how long whole frames have been taking.
  room(target, most = 9) { return Math.max(3, Math.min(most, target - (this.rest || 0))); }
  took(ms) {
    // During a held change we often reuse the last frame. Feedback from
    // whole, completed frames corrects conservative per-pass timer estimates.
    // Keep the ordinary CPU time limit and the fence even on cached frames.
    if (this.atlas.cached && this.spent) {
      const k = this.cachedCost || 1;
      this.cachedCost = ms > this.allowance + 1 ? Math.min(1, k * 1.25)
        : ms < this.allowance * .8 ? Math.max(.5, k * .92) : k;
    } else if (!this.atlas.cached) this.cachedCost = 1;
    const v = Math.max(0, ms - (this.spent || 0)); this.rest = (this.rest || v) * .85 + v * .15; if (v > this.rest) this.rest += (v - this.rest) * .3; }
  tick(budget) { this.allowance = budget; return this.spent = this.slice(budget); }
  slice(budget) {
    const gl = this.g.gl, t0 = performance.now(); this.read(); if (this.fence) { const late = gl.clientWaitSync(this.fence, 0, 0) === gl.TIMEOUT_EXPIRED; if (late) { this.trust = Math.max(.25, this.trust * .8); return 0; } gl.deleteSync(this.fence); this.fence = null; this.trust = Math.min(1, this.trust * 1.03); } // still busy with the last frame's steps: skip one and ask for less
    this.poll(); budget *= this.trust; let spent = 0, n = 0; for (let s; s = this.peek();) { const [k, u] = s; const est = this.rate[k] * u / 1e6 * (this.cachedCost || 1); if (n && (spent + est > budget || performance.now() - t0 > budget)) break; let q; if (this.ext && k !== 'cpu' && this.timed.length < 200) gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q = gl.createQuery()); const c0 = performance.now(); this.pull(); if (k === 'cpu') { const v = (performance.now() - c0) / u * 1e6, o = this.rate.cpu; this.rate.cpu = o + (v - o) * (v > o ? .5 : .1); } if (q) { gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.timed.push([q, k, u]); } spent += est; n++; }
    if (n) { this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } return spent;
  }
  finish() { this.rush = true; do { this.poll(); while (this.peek()) this.pull(); } while (this.waiting.length || this.ready.length); this.rush = false; } // everything at once, for loading screens
}
