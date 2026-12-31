// A TRIAL, not a part of the game: while the camera pans, keep the picture and draw only what has come into view.
//   stage.reuse({ margin: 64, times: 8, sweep: 16 })   turns it on, stage.reuse(null) off. In the page: ?reuse=1, or ?reuse=64,8,16.
// margin: pixels the kept picture is larger than the screen, on each side. times: in how many frames a new strip is drawn, each with its own small shift, so that it is averaged like the rest.
// sweep: one part in so many of the screen is drawn again in every frame, a band of rows that walks up it, so that slow changes get in (0: never).
//
// How it works. Everything the passes over the picture need (what each pixel shows, its depth, its class, the averaged light) lies in targets larger than the screen. The camera is moved to whole pixels.
// The targets stand still on the land; the screen is a window that slides over them. When it reaches their edge, they are copied once into a second set, further on.
// Depth is counted from a plane that stays where it was when the picture was begun, or every kept depth would be wrong after a step up or down the slope.
// Water, people, smoke, lamps' haze and grading go over the whole window in every frame, as they do today over a picture at rest.
import { viewMat } from '../../buildings/gpu.mjs'; import { dot } from '../../buildings/camera.mjs'; import { LAYERS } from '../../buildings/orbit-shaders.mjs'; import { ALL } from './town.mjs'; import { Stage, STROKES, JITTER, SCREEN } from './stage.mjs';
const V = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n', ZERO = new Uint32Array(4), ONE = new Float32Array([1]), NONE = new Float32Array(4), same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
const cut = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])], some = r => r[2] > r[0] && r[3] > r[1];

export class Reuse extends Stage {
  opts = null; log = { full: 0, part: 0, moved: 0, share: 0 };
  reuse(o) { const { g } = this, gl = g.gl; if (this.w) { g.forget(`grade${this.w}x${this.h}`, `out${this.w}x${this.h}`); g.free(this.owned); this.owned = []; } this.w = this.h = 0; this.opts = o && { margin: 64, times: 8, sweep: 16, ...o }; this.reset(); this.anchor = null;
    if (o) this.showP ||= g.prog(SCREEN, V + `uniform sampler2D t; uniform vec2 size, onto, off, whole; uniform vec3 bare; out vec4 o;
      vec4 at(vec2 p) { vec2 c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) / whole, b = (c + w2 / w) / whole, d = (c + 2.) / whole;
        vec4 s = texture(t, b) * w.x * w.y + texture(t, vec2(b.x, a.y)) * w.x * w0.y + texture(t, vec2(a.x, b.y)) * w0.x * w.y + texture(t, vec2(d.x, b.y)) * w3.x * w.y + texture(t, vec2(b.x, d.y)) * w.x * w3.y; return clamp(s / (w.x * w.y + w.x * w0.y + w0.x * w.y + w3.x * w.y + w.x * w3.y), 0., 1.); }
      void main() { vec2 p = gl_FragCoord.xy / onto; vec4 c = size == onto ? texelFetch(t, ivec2(gl_FragCoord.xy + off), 0) : at(p * size + off); o = vec4(mix(bare * (.93 + .1 * p.y), c.rgb, c.a), 1.); }`); }
  size(vw, vh) {
    if (!this.opts) return super.size(vw, vh); const m = this.opts.margin, w = vw + 2 * m, h = vh + 2 * m; if (w === this.w && h === this.h) return; const g = this.g, gl = g.gl, T = (f, l) => g.tex(w, h, f, 0, l); if (this.w) g.forget(`grade${this.w}x${this.h}`, `out${this.w}x${this.h}`); g.free(this.owned || []);
    this.w = w; this.h = h; this.vw = vw; this.vh = vh; this.paint = [T(gl.RGBA16F), T(gl.RGBA16F)]; this.traced = this.rgb = T(gl.RGBA16F); this.strokes = T(gl.RGBA8); this.raw = T(gl.RGBA16F); this.tmp = T(gl.RGBA16F); const all = { paint: g.fbo(this.paint), traced: g.fbo([this.traced]), strokes: g.fbo([this.strokes]), rgb: g.fbo([this.rgb]), tmp: g.fbo([null, this.tmp]), tmpAt: g.fbo([this.tmp]) };
    this.sets = [0, 1].map(() => { const ident = T(gl.RGBA32UI), z = T(gl.DEPTH_COMPONENT24), depthT = T(gl.R32F), t = T(gl.RGBA16F, true); return { ident, z, depthT, t, F: { vis: g.fbo([ident], z), sort: g.fbo([depthT], z), raw: g.fbo([this.raw], z), wet: g.fbo([this.rgb], z), kept: g.fbo([t]), ...all } }; });
    this.use(0); this.owned = [this.paint, this.rgb, this.strokes, this.raw, this.tmp, ...this.sets.flatMap(s => [s.ident, s.z, s.depthT, s.t, ...Object.values(s.F)])].flat(); this.last = null; this.anchor = null;
  }
  use(i) { const s = this.sets[this.at = i]; this.ident = s.ident; this.z = this.sorted = s.z; this.depthT = s.depthT; this.F = s.F; this.hist = [{ t: s.t }, { t: s.t }]; }
  // Copy what is kept into the other set, so many pixels away.
  shift(dx, dy, r) {
    const g = this.g, gl = g.gl, a = this.sets[this.at], b = this.sets[1 - this.at], [x0, y0, x1, y1] = r; gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.bindFramebuffer(gl.FRAMEBUFFER, b.F.vis); gl.clearBufferuiv(gl.COLOR, 0, ZERO); gl.clearBufferfv(gl.DEPTH, 0, NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, b.F.sort); gl.clearBufferfv(gl.COLOR, 0, NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, b.F.kept); gl.clearBufferfv(gl.COLOR, 0, NONE);
    for (const [k, bits] of [['vis', gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT], ['sort', gl.COLOR_BUFFER_BIT], ['kept', gl.COLOR_BUFFER_BIT]]) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.F[k]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.F[k]); gl.blitFramebuffer(x0, y0, x1, y1, x0 + dx, y0 + dy, x1 + dx, y1 + dy, bits, gl.NEAREST); }
    this.use(1 - this.at); this.log.moved++;
  }
  scissor([x0, y0, x1, y1], half = 1) { const gl = this.g.gl; gl.enable(gl.SCISSOR_TEST); const x = Math.floor(x0 / half), y = Math.floor(y0 / half); gl.scissor(x, y, Math.max(0, Math.ceil(x1 / half) - x), Math.max(0, Math.ceil(y1 / half) - y)); }
  over() { if (!this.opts) return super.over(); this.scissor(this.win); this.waves(this.seen); this.movers?.draw({ stage: this, ...this.seen }); this.scissor(this.win); if (this.L.lamp > .02) this.night.glow(this, this.seen); this.smoke(); }
  layers() { if (!this.opts) return super.layers(); const gl = this.g.gl; gl.disable(gl.SCISSOR_TEST); this.movers?.prepare?.({ stage: this, ...this.seen }); this.scissor(this.win, 2); this.puffs(this.seen); }
  // What goes over the picture, and the grading: the same work as for a picture at rest.
  finish() { const { g, w, h, F } = this, gl = g.gl; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); this.scissor(this.win); gl.bindFramebuffer(gl.FRAMEBUFFER, F.rgb); gl.viewport(0, 0, w, h); g.quad(this.againP, { t: this.hist[0].t }); this.over(); this.scissor(this.win); this.out = g.post(this.rgb, w, h, 1, this.L); gl.disable(gl.SCISSOR_TEST); }
  breathe() { if (!this.opts) return super.breathe(); if (!this.seen || !this.last) return false; this.layers(); this.finish(); return true; }
  present(W, H, bare = [.71, .72, .66]) { if (!this.opts) return super.present(W, H, bare); const g = this.g, gl = g.gl; this.out.t.smooth ||= (gl.bindTexture(gl.TEXTURE_2D, this.out.t.tex), gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR), gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR), true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H); g.quad(this.showP, { t: this.out.t, size: [this.vw, this.vh], whole: [this.w, this.h], off: this.win.slice(0, 2), onto: [W, H], bare }); }

  draw(town, cam, near, whole, sun, detail, over_) {
    if (!this.opts) return super.draw(town, cam, near, whole, sun, detail, over_);
    town.settle(); this.p.finish(); const { g, p, w, h, vw, vh } = this, gl = g.gl, { right, up: vup, fwd, ppm } = cam, { margin, times, sweep } = this.opts, A = this.anchor;
    // Where is the screen, in whole pixels from where the picture was begun?
    const go = A && A.town === town && same(A.fwd, fwd) && same(A.right, right) && Math.abs(A.ppm / ppm - 1) < 1e-9 && this.last && !over_?.sunM, off = go ? cam.mid.map((v, i) => v - A.mid[i]) : [0, 0, 0], X = Math.round(dot(right, off) * ppm), Y = Math.round(dot(vup, off) * ppm), keep = go && Math.abs(X - this.X) < vw * .7 && Math.abs(Y - this.Y) < vh * .7 && Math.abs(Y) < 6000;
    if (!keep) { this.anchor = { town, fwd: [...fwd], right: [...right], ppm, mid: [...cam.mid] }; this.X = this.Y = 0; this.O = [-margin, -margin]; this.strips = []; this.steps = 0; this.rest = 9; this.last = null; this.row = 0; }
    const B = this.anchor, x = keep ? X : 0, y = keep ? Y : 0, dx = x - this.X, dy = y - this.Y, was = [this.X, this.Y, this.X + vw, this.Y + vh], now = [x, y, x + vw, y + vh]; this.X = x; this.Y = y; this.rest = dx || dy ? 0 : this.rest + 1;
    if (keep && (x < this.O[0] || y < this.O[1] || x + vw > this.O[0] + w || y + vh > this.O[1] + h)) { // the window has reached the edge: further on, with most of the margin ahead
      const lead = d => Math.sign(d) * margin, O = [x - margin + lead(dx), y - margin + lead(dy)], r = [was[0] - this.O[0], was[1] - this.O[1], was[2] - this.O[0], was[3] - this.O[1]], s = [this.O[0] - O[0], this.O[1] - O[1]]; this.shift(...s, r.map((v, i) => Math.max(-s[i % 2], Math.min(v, (i % 2 ? h : w) - s[i % 2])))); this.O = O; }
    const F = this.F, O = this.O, here = r => [r[0] - O[0], r[1] - O[1], r[2] - O[0], r[3] - O[1]]; this.win = here(now);
    // What has to be drawn: the whole window, or the strips that came into view in the last few frames and a band of the rest. Columns first, then rows beside them.
    const still = !keep || this.rest > 2; let regions, parts;
    if (still) { this.strips = []; regions = [now]; parts = [[now, this.last ? Math.min(.92, (this.steps = Math.max(this.steps, 0) + 1) / (this.steps + 1)) : 0]]; }
    else {
      this.steps = 4; for (const s of this.strips) s.n++; if (dx) this.strips.push({ n: 0, up: 1, r: [dx > 0 ? was[2] : now[0], now[1], dx > 0 ? now[2] : was[0], now[3]] }); if (dy) this.strips.push({ n: 0, up: 0, r: [Math.max(was[0], now[0]), dy > 0 ? was[3] : now[1], Math.min(was[2], now[2]), dy > 0 ? now[3] : was[1]] });
      this.strips = this.strips.filter(s => s.n < times && some(s.r = cut(s.r, now))); parts = this.strips.map(s => [s.r, s.n / (s.n + 1)]);
      const span = up => { const L = this.strips.filter(s => s.up === up).map(s => s.r); return L.length ? [0, 1, 2, 3].map(i => Math.min(...L.map(r => i < 2 ? r[i] : -r[i])) * (i < 2 ? 1 : -1)) : null; }, a = span(1), b = span(0), mid = [...now]; regions = [];
      if (a) { a[1] = now[1]; a[3] = now[3]; regions.push(a); if (a[0] <= now[0]) mid[0] = a[2]; else mid[2] = a[0]; } if (b) { b[0] = mid[0]; b[2] = mid[2]; regions.push(b); if (b[1] <= now[1]) mid[1] = b[3]; else mid[3] = b[1]; }
      if (sweep) { const tall = Math.ceil(vh / sweep); if (!(this.row >= mid[1] && this.row < mid[3])) this.row = mid[1]; const s = [mid[0], this.row, mid[2], Math.min(mid[3], this.row + tall)]; this.row += tall; if (some(s)) { regions.push(s); parts.push([s, .9]); } }
    }
    regions = regions.filter(some).map(here); parts = parts.filter(q => some(q[0])).map(([r, k]) => [here(r), k]); this.log[still ? 'full' : 'part']++; this.log.share = regions.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0) / vw / vh; const each = f => { for (const r of regions) { this.scissor(r); f(r); } };

    // From here on as in stage.mjs, but the eye stands over the middle of the kept picture, and every pass goes over the regions.
    const mx = (O[0] + w / 2 - vw / 2) / ppm, my = (O[1] + h / 2 - vh / 2) / ppm, mid = B.mid.map((v, i) => v + right[i] * mx + vup[i] * my), view = { u0: dot(right, mid) - w / 2 / ppm, v1: dot(vup, mid) + h / 2 / ppm, w, h }, curr = viewMat(cam, view, mid, 4000), [jx, jy] = JITTER[this.frames % 16]; view.u0 += jx / ppm; view.v1 += jy / ppm; const M = viewMat(cam, view, mid, 4000), org = [(jx - w / 2) / ppm, (jy - h / 2) / ppm, ppm], close = near ? 1 : 0, L = near || whole;
    const maps = { ...L.uniforms(), ...whole.uniforms('2'), ...over_, ...this.lamps(town, cam, vw, vh), ...this.land.update(town, cam, vw, vh), close };
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, F.vis); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); each(() => { gl.clearBufferuiv(gl.COLOR, 0, ZERO); gl.clearBufferfv(gl.DEPTH, 0, ONE); });
    const work = { tris: 0, buildings: 0 }; each(r => { const o = town.draw(M, [r[0] / w * 2 - 1, r[1] / h * 2 - 1, r[2] / w * 2 - 1, r[3] / h * 2 - 1], detail, { p: p.fixed, bare: p.bare, look: fwd, mid, still: this.frames % 64, least: 1.1 / ppm, around: [cam.mid[0], cam.mid[1], Math.hypot(w, h / fwd[2]) / (2 * ppm) + 450] }); work.tris += o.tris; work.buildings += o.buildings; });
    gl.disable(gl.DEPTH_TEST); const strokes = ppm > STROKES, over = { ident: this.ident, eye: mid, org, right, vup, fwd, noiseTex: p.noiseTex, lod: Math.max(0, Math.log2(32 / ppm) - .7), spacing: Math.max(.2, 2.6 / ppm), shapesT: p.shapes, ...maps };
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.traced); each(() => { gl.clearBufferfv(gl.COLOR, 0, NONE); g.quad(p.trace, { ...over, sunward: sun, still: this.frames % 16 }); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.strokes); each(() => { gl.clearBufferfv(gl.COLOR, 0, NONE); if (strokes) g.quad(p.strokes, { ...over, traced: this.traced }); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.paint); each(() => { gl.clearBufferfv(gl.COLOR, 1, NONE); g.quad(p.ground, { ...over, ...town.maps, stir: this.frames % 64, tint: this.wear.tint, bloomNow: this.wear.bloomNow, winter: this.winter, traced: this.traced, strokes: this.strokes }); });
    const kept = this.hist[0], shine = g.light(this.L), light = { ...maps, ...shine, sun, turnTo: this.wear.turnTo, green: this.wear.green, winter: this.winter, ident: this.ident, depthT: this.depthT, noiseTex: p.noiseTex, mats: town.mats, floorZ: 0, eye: mid, org, right, vup, fwd, objects: 0, groundA: this.paint[0], groundN: this.paint[1], turn: this.frames % 16 * .618034 % 1 };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.bindFramebuffer(gl.FRAMEBUFFER, F.sort); each(() => g.quad(p.sort, light));
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.raw); gl.depthMask(false); gl.depthFunc(gl.EQUAL); const wet = town.wet(curr);
    each(() => { gl.clearBufferfv(gl.COLOR, 0, NONE); g.quad(p.litGround, { ...light, layer: LAYERS.ground }); g.quad(p.litLeaves, { ...light, layer: LAYERS.leaves }); g.quad(p.litWalls, { ...light, layer: LAYERS.walls }); g.quad(p.litSolid, { ...light, layer: LAYERS.solid }); if (wet) g.quad(p.litWater, { ...light, layer: LAYERS.water, past: kept.t, lastM: curr, hasPast: this.last ? 1 : 0 }); });
    gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    this.seen = { town, curr, org, cam: { ...cam, mid }, sun, light: shine, maps }; this.layers(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, F.tmp);
    for (const [r, k] of parts) { this.scissor(r); g.quad(p.resolve, { depthT: this.depthT, ident: this.ident, raw: this.raw, history: kept.t, nowM: curr, lastM: curr, eye: mid, org, right, vup, fwd, size: [w, h], weight: k }); }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.tmpAt); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.kept); for (const [[x0, y0, x1, y1]] of parts) gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    this.last = curr; this.frames++; this.finish(); return work;
  }
}
export { ALL };
