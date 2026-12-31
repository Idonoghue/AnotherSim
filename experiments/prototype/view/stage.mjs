// Draws one frame of a place for a camera that may be anywhere, at any size.
// Cut down from district() in buildings/orbit-gl.mjs. CHANGES TO MERGE:
//  1  The camera is given for each frame, with its own middle, instead of turning about a fixed spot. History is found through both frames' own middles, so sliding, turning and zooming all keep it.
//  2  Targets can change size while running. The last picture is carried over, so a change of render scale doesn't start again from a rough frame.
//  3  Fires, falling debris, their particles, the moving sun and the comparison replay are gone. Chimney smoke is new.
//  4  Light and ground come from two sets, near and whole (light.mjs), through the shader changes in gl.mjs.
//  5  Grass strokes stop when a stroke would have to be taller than a man to show, below about 2.6 pixels a metre.
//  6  A last pass puts the picture on the page's canvas, enlarged with a sharp filter, over a plain colour where there is no land.
import { viewMat } from '../../buildings/gpu.mjs'; import { dot } from '../../buildings/camera.mjs'; import { LIGHT } from '../../buildings/light.mjs'; import { programs, LAYERS, LAYER } from '../../buildings/orbit-shaders.mjs'; import { SHADE } from '../../buildings/glsl.mjs'; import { WAVES } from '../../buildings/water.mjs'; import { Fx } from '../../buildings/fx-gl.mjs'; import { ALL } from './town.mjs'; import { Night } from './night.mjs'; import { until, rehearse } from './warm.mjs'; import { dressOf } from './season.mjs'; import { Land, programs as lightPrograms, warmLight } from './light.mjs';
const DAY = LIGHT.day, ZERO = new Uint32Array(4), ONE = new Float32Array([1]), NONE = new Float32Array(4), JITTER = Array.from({ length: 16 }, (_, i) => [.7548776662, .5698402910].map(v => ((i * v + .5) % 1 - .5) * .75)); // as orbit-gl.mjs
const V = '#version 300 es\nprecision highp float; precision highp int;\n', SCREEN = V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';
export const STROKES = 2.6, REST = 30; // REST: REST: frames after such a change until what is left of the old picture can't be seen

// Chimney smoke. Nothing is stepped or stored: each puff works out from the time alone where it is, how big and how thin. A
// chimney is one instance, its puffs drawn youngest first, because older ones have risen nearer the eye. A stack's smoke
// leaves narrow, leans over at once and thins into a long, broken, blue-grey veil; a kitchen's is a short thread of the
// same; steam is dense, white and soon gone. The wind is the one the fires use: see fx-gl.mjs.
const PUFFS = 46, WIND = [1.7, 2.9], F = V + 'precision highp sampler2D;\n';
const PLUME = V + `layout(location=0) in vec4 at; uniform mat4 M; uniform vec3 fwd, eye; uniform float time, ppm; uniform vec2 view; out vec2 T; out vec4 K; flat out vec2 spin; flat out float pick; out float dep;
  float hash(float a, float b) { return fract(sin(mod(a, 512.) * 12.9898 + mod(b, 512.) * 78.233) * 43758.5453); }
  void main() {
    bool steam = at.w < 0.; float much = abs(at.w), big = smoothstep(.2, 1., much), n = floor(steam ? 16. : mix(18., ${PUFFS}., big)), life = steam ? mix(4., 6.5, much) : mix(13., 44., big);
    float beat = time * n / life + hash(at.x, at.y) * 50., j = float(gl_VertexID / 6), age = (j + fract(beat)) / n, name = mod(floor(beat) - j, 4096.);
    gl_Position = vec4(2., 2., 2., 1.); T = vec2(0.); K = vec4(0.); spin = vec2(1., 0.); pick = 0.; dep = 0.; if (j >= n) return;
    float t = age * life, r = hash(name, at.x), s = hash(name, at.y + 3.), gust = 1. + .16 * sin(time * .23 + at.x * .01) + .1 * sin(time * .61 + at.y * .013), lift = steam ? .55 : .5;
    vec3 p = at.xyz + vec3(vec2(${WIND.join(', ')}) * gust * (steam ? .5 : mix(.6, .9, big)) * (t - (1. - exp(-t * 1.6)) / 1.6), (steam ? 1.5 : mix(1., 2.3, big)) * (1. - exp(-t * lift)) / lift + .09 * t);
    p.xy += (vec2(r, s) - .5) * t * mix(.12, .24, big); p.z += (s - .5) * t * .07;
    float size = (steam ? mix(.45, 3.4, pow(age, .7)) * mix(.8, 1.3, much) : mix(mix(.32, .8, big), mix(2.8, 11.5, big), pow(age, .72))) * (.75 + .5 * r);
    int v = gl_VertexID % 6; vec2 q = vec2(v == 1 || v == 2 || v == 4 ? 1. : -1., v == 2 || v == 4 || v == 5 ? 1. : -1.); float a = r * 6.2832 + (s - .5) * t * .3; spin = vec2(cos(a), sin(a)); pick = floor(s * 4.); T = q;
    // A veil has holes in it: some puffs are nearly nothing, and so are whole stretches. Close to the stack it holds together.
    float holes = mix(1., (.25 + 1.1 * r * r) * mix(.3, 1.15, hash(floor(name / 5.), at.x + 7.)), smoothstep(.04, .3, age)), far = smoothstep(4., .9, ppm);
    float thin = smoothstep(0., .015, age) * (steam ? .85 * pow(1. - age, 1.2) : (mix(.4, .62, big) + .22 * far + .33 * big * (1. - smoothstep(.02, .14, age))) * pow(1. - age, 1.25) / (1. + 1.1 * age) * holes); K = vec4(big, thin, age, steam ? 1. : 0.);
    // Never less than a pixel and a half across, but fainter in proportion, so a thread of smoke doesn't twinkle from far off.
    float least = .75 / ppm, wide = max(size, least); K.y *= size / wide; vec4 o = M * vec4(p, 1.); o.xy += q * wide * ppm / view * 2.; dep = dot(p - eye, fwd); gl_Position = vec4(o.xy, 0., 1.);
  }`;
const PUFF = F + `in vec2 T; in vec4 K; flat in vec2 spin; flat in float pick; in float dep; uniform sampler2D puff, depthT; uniform vec2 scale; uniform vec3 Lsun, Lsky, right, vup, fwd, sun; out vec4 o;
  void main() {
    vec2 q = vec2(spin.x * T.x - spin.y * T.y, spin.y * T.x + spin.x * T.y) * .5 + .5; vec4 t = texture(puff, vec2((clamp(q.x, .01, .99) + pick) * .25, clamp(q.y, .01, .99)));
    float z = texelFetch(depthT, ivec2(gl_FragCoord.xy * scale), 0).r, soft = z == 0. ? 1. : clamp(((z - .5) * 8000. - dep) / 1.6 + .5, 0., 1.), a = t.a * K.y * soft; if (a < .003) discard;
    vec2 e = t.xy * 2. - 1.; e = vec2(spin.x * e.x + spin.y * e.y, spin.x * e.y - spin.y * e.x); vec3 n = normalize(right * e.x + vup * e.y - fwd * .9);
    vec3 c = K.w > .5 ? vec3(.88, .87, .85) : mix(vec3(.4, .43, .46), mix(vec3(.13, .145, .16), vec3(.29, .335, .38), smoothstep(0., .35, K.z)), K.x);
    c *= Lsun * max(0., .3 + .7 * dot(n, sun)) * (.4 + .6 * t.z) + Lsky * (.75 + .35 * n.z); o = vec4(c * a, a);
  }`;

export class Stage {
  constructor(g) {
    this.g = g; this.p = programs(g, { planned: true, quiet: true, later: true, region: true }); lightPrograms(g); g.gradeP; g.sharpP; g.depthP;
    this.plumeP = g.prog(PLUME, PUFF); this.overP = g.prog(SCREEN, F + 'uniform sampler2D t; uniform vec2 px; out vec4 o; void main() { o = texture(t, gl_FragCoord.xy * px); }');
    this.wavesP = g.prog(LAYER, V + 'precision highp sampler2D; precision highp usampler2D;\n#define CACHED_NOISE\n' + SHADE + WAVES);
    this.againP = g.prog(SCREEN, F + 'uniform sampler2D t; out vec4 o; void main() { vec4 h = texelFetch(t, ivec2(gl_FragCoord.xy), 0); o = vec4(h.rgb, h == vec4(0.) ? 0. : 1.); }');
    this.slowP = g.prog(SCREEN, F + 'uniform sampler2D raw, was, history; out vec4 o; void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 h = texelFetch(history, c, 0); if (h == vec4(0.)) { o = h; return; } vec3 a = texelFetch(raw, c, 0).rgb, b = texelFetch(was, c, 0).rgb; o = vec4(max(vec3(0.), mix(h.rgb + a - b, a, .05)), h.a); }');
    this.driftP = g.prog(SCREEN, F + 'uniform sampler2D t, was; uniform float k, whole; out vec4 o; void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 h = texelFetch(t, c, 0); o = vec4(mix(texelFetch(was, c, 0).rgb, h.rgb, k), whole > 0. ? h.a : h == vec4(0.) ? 0. : 1.); }');
    g.free(this.balls(false)); this.night = new Night(g); this.pots = 0; this.potsAt = g.gl.createBuffer(); this.potsV = g.gl.createVertexArray(); g.gl.bindVertexArray(this.potsV); g.gl.bindBuffer(g.gl.ARRAY_BUFFER, this.potsAt); g.gl.enableVertexAttribArray(0); g.gl.vertexAttribPointer(0, 4, g.gl.FLOAT, false, 16, 0); g.gl.vertexAttribDivisor(0, 1); g.gl.bindVertexArray(null); this.land = new Land(g, this.p); this.frames = 0; this.last = null; this.w = this.h = 0; const gl = g.gl;
    this.show = g.prog(SCREEN, V + `precision highp sampler2D; uniform sampler2D t; uniform vec2 size, onto; uniform vec3 bare; out vec4 o;
      vec4 at(vec2 p) { vec2 c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) / size, b = (c + w2 / w) / size, d = (c + 2.) / size;
        vec4 s = texture(t, b) * w.x * w.y + texture(t, vec2(b.x, a.y)) * w.x * w0.y + texture(t, vec2(a.x, b.y)) * w0.x * w.y + texture(t, vec2(d.x, b.y)) * w3.x * w.y + texture(t, vec2(b.x, d.y)) * w.x * w3.y; return clamp(s / (w.x * w.y + w.x * w0.y + w0.x * w.y + w3.x * w.y + w.x * w3.y), 0., 1.); }
      void main() { vec2 p = gl_FragCoord.xy / onto; vec4 c = size == onto ? texelFetch(t, ivec2(gl_FragCoord.xy), 0) : at(p * size); o = vec4(mix(bare * (.93 + .1 * p.y), c.rgb, c.a), 1.); }`);
  }
  // Get the graphics programs ready without holding up the page. A browser that can't compile them to one side gets one a turn.
  // begin(): the few that a place needs to be set out and lit, a second or two. warm(): all of them, and what they need painted once. The two biggest take five seconds or more on Windows.
  begin() { return this.begun ||= (async () => { const { g } = this; await until(g, [...this.p.firsts, ...Object.values(lightPrograms(g)), g.depthP]); g.depthP.u; this.p.finish(); warmLight(g); })(); }
  warm(told) { return this.warmed ||= (async () => {
    await this.begin(); const { g, p, night } = this, gl = g.gl, { RGBA16F: H, RGBA8: B, R32F: Z, R8: S } = gl;
    await rehearse(g, [[p.fixed, [gl.RGBA32UI], 'depth', 'mesh'], [p.bare, [gl.RGBA32UI], 'depth', 'mesh'], [p.trace, [H]], [p.strokes, [B]], [p.ground, [H, H]], [p.sort, [Z], 'depth'], ...[p.litGround, p.litLeaves, p.litWalls, p.litSolid, p.litWater, this.wavesP].map(q => [q, [H], 'depth']), [p.resolve, [H, H]],
      [p.map, [gl.RGBA32UI]], [p.mapHeight, [Z]], [p.mapColour, [B]], [p.split, [B, null, gl.RG16F, B, S, S]], [p.taper, [B]], [this.plumeP, [H], 'blend'], [this.overP, [H], 'blend'], [this.againP, [H]], [this.driftP, [H]], [this.slowP, [H]], [g.gradeP, [H]], [g.sharpP, [B]], [this.show, [B]], [night.pool, [H], 'blend'], [night.halo, [H], 'blend'], [this.puffP, [B]]], told);
    this.puff = this.balls(true); })(); }
  // The picture of four soft balls that smoke is made of. fx-gl.mjs compiles its program and draws in one go, so here it is asked twice: once to have it compiled, and once to draw.
  balls(draw) { const { g } = this, prog = g.prog; g.prog = (v, f) => this.puffP ||= prog.call(g, v, f); if (!draw) g.quad = () => {}; try { return Fx.prototype.puffs.call({ g }); } finally { delete g.prog; delete g.quad; } }
  size(w, h) {
    if (w === this.w && h === this.h) return; const g = this.g, gl = g.gl, old = this.w && this.hist[1 - this.frames % 2], from = [this.w, this.h], T = (f, l) => g.tex(w, h, f, 0, l), was = this.owned || []; if (this.w) g.forget(`grade${this.w}x${this.h}`, `out${this.w}x${this.h}`);
    if (this.spare) { const S = this.spare; g.free(S.raw, S.z, S.vis, S.traced, S.f, S.hist); this.spare = null; } this.job = this.jobMaps = null; this.drift = 1;
    this.w = w; this.h = h; this.ident = T(gl.RGBA32UI); this.z = T(gl.DEPTH_COMPONENT24); this.paint = [T(gl.RGBA16F), T(gl.RGBA16F)]; this.traced = this.rgb = T(gl.RGBA16F); this.strokes = T(gl.RGBA8); this.raw = T(gl.RGBA16F); // the height layer is finished with before the picture is put together
    g.cache.set(`grade${w}x${h}`, { t: this.raw, f: g.fbo([this.raw]) }); // and the unaveraged light before it is graded: see post() in gpu.mjs
    this.hist = [0, 1].map(() => { const t = T(gl.RGBA16F, true); return { t, f: g.fbo([this.rgb, t]) }; });
    // Keep exact geometry depth for nearby shading and reprojection. The second
    // depth attachment contains only the three lighting classes.
    this.depthT = T(gl.R32F); this.sorted = this.z; // SORT writes its classes over the depths, which are in ident by then
    this.F = { vis: g.fbo([this.ident], this.z), paint: g.fbo(this.paint), traced: g.fbo([this.traced]), strokes: g.fbo([this.strokes]), sort: g.fbo([this.depthT], this.sorted), raw: g.fbo([this.raw], this.sorted), rgb: g.fbo([this.rgb]), wet: g.fbo([this.rgb], this.sorted) };
    if (old && this.last) { g.blit(old.t, this.hist[1 - this.frames % 2].t, [0, 0, ...from], [0, 0, w, h], undefined, undefined, true); this.steps = Math.min(this.steps, 3); } this.owned = [this.depthT, this.ident, this.z, this.paint, this.strokes, this.rgb, this.raw, this.hist.map(q => [q.t, q.f]), Object.values(this.F)].flat(3); g.free(was);
  }
  reset() { this.last = null; this.steps = 0; this.lit = this.job = this.jobMaps = this.seen = null; }
  // Something in the scene has changed. Under a still camera the picture goes over to it a little in every frame, whatever it was: a shadow, a colour, a house. At first so evenly that no frame changes by more than one part in `n` of the way, then as always.
  // A moving camera needs its frames fresh, and what changes under it is eased by itself: the lights in index.mjs, the models in town.mjs.
  easing = 0; soften(n = 36) { this.easing = Math.max(this.easing, n + REST); }
  // The next place has taken over: the same land, counted from another corner.
  move(dx, dy) { if (!this.last) return; const M = [...this.last]; for (let i = 0; i < 4; i++) M[12 + i] += M[i] * dx + M[4 + i] * dy; this.last = M; this.lit = this.job = this.jobMaps = null; this.soften(); }
  // now: seconds, going on only while the game's time runs (view.run). Everything that moves by itself reads this and no other clock, so a pause stops it all and play goes on from there.
  now = 0;
  wear = dressOf(5.5); // what the land wears just now: view.sky() sets it
  winter = [0, 0, 0, 0]; // see weatherOf() in season.mjs
  L = DAY; // the light of the hour: view.sky() sets it
  // Whatever moves goes over the finished picture, never into the frames that are averaged. movers: { active, draw({ stage, town, curr, cam, sun, light, maps }) }, drawn into F.rgb before the smoke, and responsible for its own depth test against depthT.
  // light: { Lsun, Lsky, Lx } of the picture under them, Lx being mirror, lamps, windows and how many of those are lit. maps: the uniforms of both light sets and the ground, as the lighting shaders read them.
  movers = null;
  // What moves and the smoke are each drawn on a layer of their own first, and only then laid over the picture: a card that works in tiles would otherwise put the half-finished picture away and fetch it back for each of them.
  // Movers may have prepare(), called with the same as draw() before the picture is begun.
  layers() { this.movers?.prepare?.({ stage: this, ...this.seen }); this.puffs(this.seen); }
  over() { this.waves(this.seen); this.movers?.draw({ stage: this, ...this.seen }); if (this.L.lamp > .02) this.night.glow(this, this.seen); this.smoke(); }
  // Water moves over the finished picture too: SORT has marked its pixels, so nothing else is touched. wet: is there any in sight?
  waves({ town, curr, cam, org }) {
    this.wet = town.wet(curr); if (!this.wet || !this.last) return; const { g, w, h, F } = this, gl = g.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, F.wet); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.depthFunc(gl.EQUAL);
    g.quad(this.wavesP, { layer: LAYERS.water, ident: this.ident, t: this.hist[1 - this.frames % 2].t, mats: town.mats, noiseTex: this.p.noiseTex, eye: cam.mid, right: cam.right, vup: cam.up, fwd: cam.fwd, org, size: [w, h], time: this.now % 7200 }); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
  }
  // The street lamps near the camera: see night.mjs.
  lamps(town, cam, w, h) { return this.night.update(town, cam, Math.hypot(w, h / cam.fwd[2]) / 2 / cam.ppm, this.L.lamp, this.L.round ?? 1); }
  // The ground is still being painted, so the whole picture must be drawn again.
  get painting() { return this.land.busy; }
  // Smoke over the finished picture: it never enters the frames that are averaged, or it would smear. Half size, tested against the depth of what stands in front.
  puffs({ town, curr, cam, sun, light }) {
    const { g, w, h, F } = this, gl = g.gl, list = this.puff ? town.chimneys(curr) : [], key = `smoke${w}x${h}`; this.pots = list.length / 4; this.plumes = null; if (!this.pots) return;
    const W = Math.ceil(w / 2), H = Math.ceil(h / 2); if (this.halfKey !== key) { if (this.halfKey) g.forget(this.halfKey); this.halfKey = key; } const Q = g.scratch(key, () => { const t = g.tex(W, H, gl.RGBA16F, 0, true); return { t, f: g.fbo([t]) }; });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.potsAt); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STREAM_DRAW);
    gl.bindFramebuffer(gl.FRAMEBUFFER, Q.f); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.clearBufferfv(gl.COLOR, 0, NONE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    g.use(this.plumeP, { M: curr, fwd: cam.fwd, right: cam.right, vup: cam.up, eye: cam.mid, time: this.now % 4096, ppm: cam.ppm, view: [w, h], puff: this.puff, depthT: this.depthT, scale: [w / W, h / H], sun, ...light }); gl.bindVertexArray(this.potsV); gl.drawArraysInstanced(gl.TRIANGLES, 0, PUFFS * 6, this.pots); gl.disable(gl.BLEND); this.plumes = Q.t;
  }
  smoke() {
    if (!this.plumes) return; const { g, w, h, F } = this, gl = g.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, F.rgb); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); g.quad(this.overP, { t: this.plumes, px: [1 / w, 1 / h] }); gl.disable(gl.BLEND);
  }
  // The camera is still: put what moves over the settled picture again, without drawing the scene.
  // drift: while the day goes round, how far the picture has gone over from the last of slowly() but one to the last. The light on what moves keeps up by itself.
  drift = 1; relit(sun) { if (this.seen) { this.seen.sun = sun; this.seen.light = this.g.light(this.L); } }
  breathe() { const { g, w, h, F } = this, gl = g.gl; if (!this.seen || !this.last) return false; this.layers(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, F.rgb); gl.viewport(0, 0, w, h); const now = this.hist[1 - this.frames % 2].t; if (this.drift < 1) g.quad(this.driftP, { t: now, was: this.hist[this.frames % 2].t, k: this.drift, whole: 0 }); else g.quad(this.againP, { t: now }); this.over(); this.out = g.post(this.rgb, w, h, 1, this.L); return true; }
  // cam: { right, up, fwd, ppm, mid } with ppm in pixels of this picture and mid in the place's frame. near: a Light round the camera or null. whole: the Light of the whole place.
  // lights: the uniforms of the two lights and how they are mixed, from index.mjs.
  draw(...a) { this.job = null; const it = this.work(...a); for (;;) { const r = it.next(); if (r.done) return r.value; } }
  // While the day goes round over a still camera, the picture isn't drawn in every frame. Now and then one more sample is, in pieces over some ten frames, and lit twice: with the light of the last one and with the light of now. The difference is all that is added to the settled picture, so its edges don't simmer and it doesn't lag behind;
  // a twentieth of the new sample goes in as well, against what small errors add up to. breathe() goes over from the last such picture to the next, a little in every frame. Returns true when there is a new one; `may`: not before the one before is wholly on show.
  slowly(may, ...a) { if (!this.last || !this.lit) return false; this.job ||= this.work(...a, true); if (this.waits && !may) return false; const r = this.job.next(); this.waits = r.value === 'done'; if (!r.done) return false; this.job = null; this.waits = false; return true; }
  // The scene is to be drawn again in the middle of a glide: what is on show is what the average goes on from.
  halt() { if (!(this.drift < 1) || !this.last) return; const { g, w, h, F } = this, gl = g.gl, now = this.hist[1 - this.frames % 2].t; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, F.raw); gl.viewport(0, 0, w, h); g.quad(this.driftP, { t: now, was: this.hist[this.frames % 2].t, k: this.drift, whole: 1 }); g.blit(this.raw, now, [0, 0, w, h], [0, 0]); this.drift = 1; }
  // Is this texture still wanted: by the last light, by a drawing under way, or by whatever moves over the settled picture?
  holds(t) { return [this.lit?.maps, this.jobMaps, this.seen?.maps].some(m => m && Object.values(m).includes(t)); }
  *work(town, cam, lights, sun, detail, slow = false) {
    town.settle(); this.p.finish(); // nothing to do after warm()
    const { g, p, w, h, F } = this, gl = g.gl, { right, up: vup, fwd, ppm, mid } = cam, view = { u0: dot(right, mid) - w / 2 / ppm, v1: dot(vup, mid) + h / 2 / ppm, w, h }, curr = viewMat(cam, view, mid, 4000), [jx, jy] = JITTER[this.frames % 16]; view.u0 += jx / ppm; view.v1 += jy / ppm; const M = viewMat(cam, view, mid, 4000), org = [(jx - w / 2) / ppm, (jy - h / 2) / ppm, ppm], maps = { ...lights, ...this.lamps(town, cam, w, h), ...this.land.update(town, cam, w, h) };
    // What breathe() uses must stay whole meanwhile: the depths as SORT left them, the picture and what it is graded in. So these pieces have room of their own.
    const S = slow && (this.spare ||= (() => { const raw = [0, 1].map(() => g.tex(w, h, gl.RGBA16F)), z = g.tex(w, h, gl.DEPTH_COMPONENT24); return { raw, z, vis: g.fbo([this.ident], z), traced: g.fbo([raw[0]]), f: raw.map(t => g.fbo([t], this.sorted)), hist: this.hist.map(q => g.fbo([q.t])) }; })()), traced = slow ? S.raw[0] : this.traced, start = () => { gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); };
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, slow ? S.vis : F.vis); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearBufferuiv(gl.COLOR, 0, ZERO); gl.clearBufferfv(gl.DEPTH, 0, ONE); const done = town.draw(M, ALL, detail, { p: p.fixed, bare: p.bare, look: fwd, mid, still: this.frames % 64, least: 1.1 / ppm, around: [mid[0], mid[1], Math.hypot(w, h / fwd[2]) / (2 * ppm) + 450] });
    if (this.land.did || town.more) this.soften(); /* new ground, or a model that came or is on its way */ const soften = this.easing > 0 ? [Math.max(.92, 1 - 1 / Math.max(1, this.easing - REST)), this.easing > REST ? 1e4 : 2.5 * Math.exp(2.5 * this.easing / REST)] : [0, 0]; /* the bounds of the average come back little by little too */ if (this.easing) this.easing--; const wet = town.wet(curr); this.jobMaps = slow ? maps : null; if (slow) yield; start(); const strokes = ppm > STROKES, over = { ident: this.ident, eye: mid, org, right, vup, fwd, noiseTex: p.noiseTex, lod: Math.max(0, Math.log2(32 / ppm) - .7), spacing: Math.max(.2, 2.6 / ppm), shapesT: p.shapes, ...maps };
    gl.bindFramebuffer(gl.FRAMEBUFFER, slow ? S.traced : F.traced); gl.clearBufferfv(gl.COLOR, 0, NONE); g.quad(p.trace, { ...over, sunward: sun, still: this.frames % 16 });
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.strokes); gl.clearBufferfv(gl.COLOR, 0, NONE); if (strokes) g.quad(p.strokes, { ...over, traced }); if (slow) { yield; start(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.paint); gl.clearBufferfv(gl.COLOR, 1, NONE);
    g.quad(p.ground, { ...over, ...town.maps, stir: this.frames % 64, tint: this.wear.tint, bloomNow: this.wear.bloomNow, winter: this.winter, traced, strokes: this.strokes }); if (slow) { yield; start(); }
    const next = this.hist[this.frames % 2], prev = this.hist[1 - this.frames % 2];
    const shine = g.light(this.L), light = { ...maps, ...shine, sun, turnTo: this.wear.turnTo, green: this.wear.green, winter: this.winter, ident: this.ident, depthT: this.depthT, noiseTex: p.noiseTex, mats: town.mats, floorZ: 0, eye: mid, org, right, vup, fwd, objects: 0, groundA: this.paint[0], groundN: this.paint[1], turn: this.frames % 16 * .618034 % 1 };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.sort); g.quad(p.sort, light);
    const into = (f, light) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.depthFunc(gl.EQUAL); return light; }, over_ = () => { gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); };
    const layers = [[p.litGround, 'ground'], [p.litLeaves, 'leaves'], [p.litWalls, 'walls'], [p.litSolid, 'solid']]; if (wet) layers.push([p.litWater, 'water']);
    const lay = ([q, k], f, light) => { into(f); g.quad(q, { ...light, layer: LAYERS[k], ...(k === 'water' ? { past: prev.t, lastM: this.last || curr, hasPast: this.last ? 1 : 0 } : {}) }); over_(); };
    if (slow) {
      over_(); yield; const was = { ...light, ...this.lit.maps, ...this.lit.shine, sun: this.lit.sun };
      for (const [i, how] of [light, was].entries()) { gl.bindFramebuffer(gl.FRAMEBUFFER, S.f[i]); gl.clearBufferfv(gl.COLOR, 0, NONE); for (const l of layers) { lay(l, S.f[i], how); yield; } }
      yield 'done'; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, S.hist[this.frames % 2]); gl.viewport(0, 0, w, h); g.quad(this.slowP, { raw: S.raw[0], was: S.raw[1], history: prev.t }); this.frames++; this.drift = 0; this.lit = { maps, shine, sun }; this.jobMaps = null; if (this.seen) this.seen.maps = maps; return done;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.raw); gl.clearBufferfv(gl.COLOR, 0, NONE); for (const l of layers) lay(l, F.raw, light);
    this.steps = this.last ? (this.steps || 0) + 1 : 0; this.seen = { town, curr, org, cam: { ...cam, mid: [...mid] }, sun, light: shine, maps }; this.layers(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, next.f); g.quad(p.resolve, { depthT: this.depthT, ident: this.ident, raw: this.raw, history: prev.t, nowM: curr, lastM: this.last || curr, eye: mid, org, right, vup, fwd, size: [w, h], soften: this.last ? soften : [0, 0], weight: this.last ? Math.min(.92, this.steps / (this.steps + 1)) : 0 });
    this.last = curr; this.frames++; this.drift = 1; this.lit = { maps, shine, sun }; this.over(); this.out = g.post(this.rgb, w, h, 1, this.L); return done;
  }
  present(W, H, bare = [.71, .72, .66]) { const g = this.g, gl = g.gl; this.out.t.smooth ||= (gl.bindTexture(gl.TEXTURE_2D, this.out.t.tex), gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR), gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR), true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.viewport(0, 0, W, H); g.quad(this.show, { t: this.out.t, size: [this.w, this.h], onto: [W, H], bare }); }
}
