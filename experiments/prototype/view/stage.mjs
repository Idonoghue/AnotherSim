// Draws one frame of a place for a camera that may be anywhere, at any size.
// Cut down from district() in buildings/orbit-gl.mjs. CHANGES TO MERGE:
//  1  The camera is given for each frame, with its own middle, instead of turning about a fixed spot. History is found
//  through both frames' own middles, so sliding, turning and zooming all keep it.
//  2  Targets can change size while running. The last picture is carried over, so a change of render scale doesn't
//  start again from a rough frame.
//  3  Fires, falling debris, their particles, the moving sun and the comparison replay are gone. Chimney smoke is new.
//  4  Light and ground come from two sets, near and whole (light.mjs), through the shader changes in gl.mjs.
//  5  Grass strokes stop when a stroke would have to be taller than a man to show, below about 2.6 pixels a metre.
//  7  While the camera pans, most of the last picture is kept. keep.mjs says which areas are drawn; here every pass
//  goes over those. `whole` pictures are drawn as ever.
//     The targets are then larger than the window (fw, fh against vw, vh) and there are two sets of them. Whoever asks
//     from outside between two pictures finds everything the size of the window: see OUTSIDE.
//  6  A last pass puts the picture on the page's canvas, enlarged with a sharp filter, over a plain colour where there
//  is no land.
import { viewMat } from '../../buildings/gpu.mjs';
import { dot } from '../../buildings/camera.mjs';
import { LIGHT } from '../../buildings/light.mjs';
import { programs, LAYERS, LAYER } from '../../buildings/orbit-shaders.mjs';
import { SHADE } from '../../buildings/glsl.mjs';
import { WAVES } from '../../buildings/water.mjs';
import { Fx } from '../../buildings/fx-gl.mjs';
import { ALL } from './town.mjs';
import { Night } from './night.mjs';
import { until, rehearse } from './warm.mjs';
import { dressOf } from './season.mjs';
import { Land, programs as lightPrograms, warmLight } from './light.mjs';
import { Keep } from './keep.mjs';
const DAY = LIGHT.day,
  ZERO = new Uint32Array(4),
  ONE = new Float32Array([1]),
  NONE = new Float32Array(4),
  JITTER = Array.from({ length: 16 }, (_, i) =>
    [0.7548776662, 0.569840291].map(v => (((i * v + 0.5) % 1) - 0.5) * 0.75),
  ); // as orbit-gl.mjs
const V = '#version 300 es\nprecision highp float; precision highp int;\n',
  SCREEN = V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';
const NOWHERE = [0, 0, 0, 0],
  NEARBY = 1.8; // NEARBY: metres, as in programs() in orbit-shaders.mjs
export const STROKES = 2.6,
  REST = 30; // REST: frames after such a change until what is left of the old picture can't be seen

// Chimney smoke. Nothing is stepped or stored: each puff works out from the time alone where it is, how big and how
// thin. A
// chimney is one instance, its puffs drawn youngest first, because older ones have risen nearer the eye. A stack's
// smoke
// leaves narrow, leans over at once and thins into a long, broken, blue-grey veil; a kitchen's is a short thread of the
// same; steam is dense, white and soon gone. The wind is the one the fires use: see fx-gl.mjs.
const PUFFS = 46,
  WIND = [1.7, 2.9],
  F = V + 'precision highp sampler2D;\n';
const PLUME =
  V +
  `layout(location=0) in vec4 at; uniform mat4 M; uniform vec3 fwd, eye; uniform float time, ppm; uniform vec2 view; out vec2 T; out vec4 K; flat out vec2 spin; flat out float pick; out float dep;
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
const PUFF =
  F +
  `in vec2 T; in vec4 K; flat in vec2 spin; flat in float pick; in float dep; uniform sampler2D puff, depthT; uniform vec2 scale; uniform vec3 Lsun, Lsky, right, vup, fwd, sun; out vec4 o;
  void main() {
    vec2 q = vec2(spin.x * T.x - spin.y * T.y, spin.y * T.x + spin.x * T.y) * .5 + .5; vec4 t = texture(puff, vec2((clamp(q.x, .01, .99) + pick) * .25, clamp(q.y, .01, .99)));
    float z = texelFetch(depthT, ivec2(gl_FragCoord.xy * scale), 0).r, soft = z == 0. ? 1. : clamp(((z - .5) * 8000. - dep) / 1.6 + .5, 0., 1.), a = t.a * K.y * soft; if (a < .003) discard;
    vec2 e = t.xy * 2. - 1.; e = vec2(spin.x * e.x + spin.y * e.y, spin.x * e.y - spin.y * e.x); vec3 n = normalize(right * e.x + vup * e.y - fwd * .9);
    vec3 c = K.w > .5 ? vec3(.88, .87, .85) : mix(vec3(.4, .43, .46), mix(vec3(.13, .145, .16), vec3(.29, .335, .38), smoothstep(0., .35, K.z)), K.x);
    c *= Lsun * max(0., .3 + .7 * dot(n, sun)) * (.4 + .6 * t.z) + Lsky * (.75 + .35 * n.z); o = vec4(c * a, a);
  }`;

export class Stage {
  // keep: numbers for keep.mjs, {} for its own, or null to draw every picture whole.
  constructor(g, keep = null) {
    this.keep = keep && new Keep(keep);
    this.g = g;
    this.p = programs(g, { planned: true, quiet: true, later: true, region: true });
    lightPrograms(g);
    g.gradeP;
    g.sharpP;
    g.depthP;
    this.plumeP = g.prog(PLUME, PUFF);
    this.overP = g.prog(
      SCREEN,
      F + 'uniform sampler2D t; uniform vec2 px; out vec4 o; void main() { o = texture(t, gl_FragCoord.xy * px); }',
    );
    this.wavesP = g.prog(
      LAYER,
      V + 'precision highp sampler2D; precision highp usampler2D;\n#define CACHED_NOISE\n' + SHADE + WAVES,
    );
    this.againP = g.prog(
      SCREEN,
      F +
        'uniform sampler2D t; out vec4 o; void main() { vec4 h = texelFetch(t, ivec2(gl_FragCoord.xy), 0); o = vec4(h.rgb, h == vec4(0.) ? 0. : 1.); }',
    );
    this.slowP = g.prog(
      SCREEN,
      F +
        'uniform sampler2D raw, was, history; out vec4 o; void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 h = texelFetch(history, c, 0); if (h == vec4(0.)) { o = h; return; } vec3 a = texelFetch(raw, c, 0).rgb, b = texelFetch(was, c, 0).rgb; o = vec4(max(vec3(0.), mix(h.rgb + a - b, a, .05)), h.a); }',
    );
    this.driftP = g.prog(
      SCREEN,
      F +
        'uniform sampler2D t, was; uniform float k, whole; out vec4 o; void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 h = texelFetch(t, c, 0); o = vec4(mix(texelFetch(was, c, 0).rgb, h.rgb, k), whole > 0. ? h.a : h == vec4(0.) ? 0. : 1.); }',
    );
    // The haze at evening and in the morning is thicker the further up the picture something stands, so it can't be
    // part of a picture that is kept: it is laid over. The same sum as at the end of LIGHTING in orbit-shaders.mjs, and
    // like there not on water: that lies behind .8, see LAYERS.
    this.hazeP = g.prog(
      LAYER,
      F +
        'uniform sampler2D depthT; uniform vec3 eye, right, vup, fwd, org, Lsun, Lsky; uniform vec2 centre; uniform float hazy; out vec4 o; void main() { float z = texelFetch(depthT, ivec2(gl_FragCoord.xy), 0).r; if (z == 0.) discard; vec2 uv = org.xy + gl_FragCoord.xy / org.z, p = (eye + right * uv.x + vup * uv.y + fwd * ((z - .5) * 8000.)).xy; o = vec4(Lsun * .16 + Lsky * vec3(.2, .22, .26), hazy * .26 * smoothstep(0., 900., dot(p - centre, normalize(fwd.xy)) + 60.)); }',
    );
    // New water into a kept picture. Only open water: under a thin crown a pixel shows water in one frame and leaves in
    // the next, and if water alone went in the leaves would fade away. So the depths round about must lie in one plane.
    this.moveP = g.prog(
      SCREEN,
      F +
        'precision highp usampler2D; uniform usampler2D ident; uniform sampler2D depthT, t; uniform vec2 by; uniform float sink; layout(location=0) out uvec4 a; layout(location=1) out float d; layout(location=2) out vec4 l; void main() { ivec2 c = ivec2(gl_FragCoord.xy + by); a = texelFetch(ident, c, 0); d = texelFetch(depthT, c, 0).r; l = texelFetch(t, c, 0); if (a.x != 0u) a.x = floatBitsToUint(uintBitsToFloat(a.x) - sink); if (d != 0.) { d -= sink; l.a = (d - .5) * 8000.; } }',
    );
    this.wetP = g.prog(
      LAYER,
      F +
        'uniform sampler2D raw, depthT; out vec4 o; void main() { ivec2 c = ivec2(gl_FragCoord.xy); float d = texelFetch(depthT, c, 0).r * 2.; const ivec2 L[6] = ivec2[6](ivec2(1, 0), ivec2(0, 1), ivec2(3, 0), ivec2(0, 3), ivec2(2, 2), ivec2(2, -2)); for (int i = 0; i < 6; i++) { float a = texelFetch(depthT, c + L[i], 0).r, b = texelFetch(depthT, c - L[i], 0).r; if (a != 0. && b != 0. && abs(a + b - d) * 8000. > .06) discard; } o = texelFetch(raw, c, 0); }',
    );
    g.free(this.balls(false));
    this.night = new Night(g);
    this.pots = 0;
    this.potsAt = g.gl.createBuffer();
    this.potsV = g.gl.createVertexArray();
    g.gl.bindVertexArray(this.potsV);
    g.gl.bindBuffer(g.gl.ARRAY_BUFFER, this.potsAt);
    g.gl.enableVertexAttribArray(0);
    g.gl.vertexAttribPointer(0, 4, g.gl.FLOAT, false, 16, 0);
    g.gl.vertexAttribDivisor(0, 1);
    g.gl.bindVertexArray(null);
    this.land = new Land(g, this.p);
    this.frames = 0;
    this.last = null;
    this.vw = this.vh = this.fw = this.fh = 0;
    this.slip = [0, 0];
    const gl = g.gl;
    this.show = g.prog(
      SCREEN,
      V +
        `precision highp sampler2D; uniform sampler2D t; uniform vec2 size, onto, off, full; uniform vec3 bare; out vec4 o; // the window lies at off, in a picture as large as full
      vec4 at(vec2 p) { vec2 c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) / full, b = (c + w2 / w) / full, d = (c + 2.) / full;
        vec4 s = texture(t, b) * w.x * w.y + texture(t, vec2(b.x, a.y)) * w.x * w0.y + texture(t, vec2(a.x, b.y)) * w0.x * w.y + texture(t, vec2(d.x, b.y)) * w3.x * w.y + texture(t, vec2(b.x, d.y)) * w.x * w3.y; return clamp(s / (w.x * w.y + w.x * w0.y + w0.x * w.y + w3.x * w.y + w.x * w3.y), 0., 1.); }
      void main() { vec2 p = gl_FragCoord.xy / onto; vec4 c = size == onto && fract(off) == vec2(0.) ? texelFetch(t, ivec2(gl_FragCoord.xy + off), 0) : at(p * size + off); o = vec4(mix(bare * (.93 + .1 * p.y), c.rgb, c.a), 1.); }`,
    );
  }
  // Get the graphics programs ready without holding up the page. A browser that can't compile them to one side gets one
  // a turn.
  // begin(): the few that a place needs to be set out and lit, a second or two. warm(): all of them, and what they need
  // painted once. The two biggest take five seconds or more on Windows.
  begin() {
    return (this.begun ||= (async () => {
      const { g } = this;
      await until(g, [...this.p.firsts, ...Object.values(lightPrograms(g)), g.depthP]);
      g.depthP.u;
      this.p.finish();
      warmLight(g);
    })());
  }
  warm(told) {
    return (this.warmed ||= (async () => {
      await this.begin();
      const { g, p, night } = this,
        gl = g.gl,
        { RGBA16F: H, RGBA8: B, R32F: Z, R8: S } = gl;
      await rehearse(
        g,
        [
          [p.fixed, [gl.RGBA32UI], 'depth', 'mesh'],
          [p.bare, [gl.RGBA32UI], 'depth', 'mesh'],
          [p.trace, [H]],
          [p.strokes, [B]],
          [p.ground, [H, H]],
          [p.sort, [Z], 'depth'],
          ...[p.litGround, p.litLeaves, p.litWalls, p.litSolid, p.litWater, this.wavesP].map(q => [q, [H], 'depth']),
          [p.resolve, [H, H]],
          [p.map, [gl.RGBA32UI]],
          [p.mapHeight, [Z]],
          [p.mapColour, [B]],
          [p.split, [B, null, gl.RG16F, B, S, S]],
          [p.taper, [B]],
          [this.plumeP, [H], 'blend'],
          [this.overP, [H], 'blend'],
          ...(this.keep
            ? [
                [this.moveP, [gl.RGBA32UI, Z, H]],
                [this.wetP, [H], 'depth', 'blend'],
                [this.hazeP, [H], 'depth', 'blend'],
              ]
            : []),
          [this.againP, [H]],
          [this.driftP, [H]],
          [this.slowP, [H]],
          [g.gradeP, [H]],
          [g.sharpP, [B]],
          [this.show, [B]],
          [night.pool, [H], 'blend'],
          [night.halo, [H], 'blend'],
          [this.puffP, [B]],
        ],
        told,
      );
      this.puff = this.balls(true);
    })());
  }
  // The picture of four soft balls that smoke is made of. fx-gl.mjs compiles its program and draws in one go, so here
  // it is asked twice: once to have it compiled, and once to draw.
  balls(draw) {
    const { g } = this,
      prog = g.prog;
    g.prog = (v, f) => (this.puffP ||= prog.call(g, v, f));
    if (!draw) g.quad = () => {};
    try {
      return Fx.prototype.puffs.call({ g });
    } finally {
      delete g.prog;
      delete g.quad;
    }
  }
  size(vw, vh) {
    if (vw === this.vw && vh === this.vh) return;
    const { g, keep } = this,
      gl = g.gl,
      m = keep ? keep.T.margin : 0,
      w = vw + 2 * m,
      h = vh + 2 * m,
      old = this.vw && { t: this.set.t, win: this.win, w: this.fw, h: this.fh },
      T = (f, l) => g.tex(w, h, f, 0, l),
      was = this.owned || [];
    if (this.vw) g.forget(`grade${this.fw}x${this.fh}`, `out${this.fw}x${this.fh}`);
    if (this.spare) {
      const S = this.spare;
      g.free(S.raw, S.z, S.vis, S.traced, S.f);
      this.spare = null;
    }
    this.job = this.jobMaps = null;
    this.drift = 1;
    this.letCopies();
    this.vw = vw;
    this.vh = vh;
    this.fw = w;
    this.fh = h;
    this.paint = [T(gl.RGBA16F), T(gl.RGBA16F)];
    this.traced = this.rgb = T(gl.RGBA16F);
    this.strokes = T(gl.RGBA8);
    this.raw = T(gl.RGBA16F); // the height layer is finished with before the picture is put together
    // and the unaveraged light before it is graded: see post() in gpu.mjs
    g.cache.set(`grade${w}x${h}`, { t: this.raw, f: g.fbo([this.raw]) });
    // Keep exact geometry depth for nearby shading and reprojection (depthT). The second depth attachment (z) contains
    // only the three lighting classes: SORT writes them over the depths, which are in ident by then.
    // Two sets of what a kept picture consists of: what each pixel shows, its depth, its class, and the averaged light
    // (t). A whole picture goes into the one that isn't on show. When nothing is kept, only the light needs two.
    const all = {
        paint: g.fbo(this.paint),
        traced: g.fbo([this.traced]),
        strokes: g.fbo([this.strokes]),
        rgb: g.fbo([this.rgb]),
        ...(keep ? { mixed: g.fbo([null, this.paint[0]]) } : {}),
      },
      own = () => ({ ident: T(gl.RGBA32UI), z: T(gl.DEPTH_COMPONENT24), depthT: T(gl.R32F) }),
      one = keep ? null : own();
    this.sets = [0, 1].map(() => {
      const s = { ...(one || own()), t: T(gl.RGBA16F, true) };
      s.F = {
        ...all,
        vis: g.fbo([s.ident], s.z),
        sort: g.fbo([s.depthT], s.z),
        raw: g.fbo([this.raw], s.z),
        wet: g.fbo([this.rgb], s.z),
        both: g.fbo([this.rgb, s.t]),
        light: g.fbo([s.t], s.z),
        ...(keep ? { moved: g.fbo([s.ident, s.depthT, s.t]) } : {}),
      };
      return s;
    });
    this.use(0);
    const win = [m, m, m + vw, m + vh];
    if (old && this.last) {
      const o = old.win;
      g.blit(old.t, this.set.t, [o[0], o[1], o[2] - o[0], o[3] - o[1]], [m, m, vw, vh], undefined, undefined, true);
      this.steps = Math.min(this.steps, 3);
      this.last = this.last.slice();
      for (const k of [0, 1]) {
        const A = [old.w, old.h][k],
          B = [w, h][k],
          a = o[k + 2] - o[k],
          b = win[k + 2] - win[k],
          s = ((A / a) * b) / B,
          c = ((((A / 2 - o[k]) / a) * b + win[k]) / B) * 2 - 1;
        for (const i of [0, 4, 8]) this.last[i + k] *= s;
        this.last[12 + k] = this.last[12 + k] * s + c;
      }
    }
    this.win = win;
    this.held = win;
    this.slip = [0, 0];
    keep?.drop();
    this.owned = [
      this.paint,
      this.strokes,
      this.rgb,
      this.raw,
      ...this.sets.flatMap(s => [s.ident, s.z, s.depthT, s.t, ...Object.values(s.F)]),
    ]
      .flat(3)
      .filter((t, i, L) => L.indexOf(t) === i);
    g.free(was);
  }
  // Begin or stop to keep the picture while running: for tests and for tuning. keep: as in the constructor.
  keeping(keep) {
    this.keep = keep && new Keep(keep);
    if (this.vw) this.g.forget(`grade${this.fw}x${this.fh}`, `out${this.fw}x${this.fh}`);
    this.letCopies();
    this.vw = this.vh = 0;
    this.last = this.finished = null;
    this.lit = this.job = this.jobMaps = this.sight = null;
  }
  use(i) {
    this.at = i;
    const s = (this.set = this.sets[i]);
    this.ident = s.ident;
    this.sorted = s.z;
    this.F = s.F;
  }
  // The window has come to the edge of the targets: what is kept goes into the other set, further back, and its depths
  // are counted from a plane that lies `sink` metres deeper.
  moveOn({ from, to, rect: r, sink }) {
    const { g, sets } = this,
      gl = g.gl,
      a = sets[this.at],
      b = sets[1 - this.at],
      q = o => [r[0] - o[0], r[1] - o[1], r[2] - o[0], r[3] - o[1]];
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.F.vis);
    gl.clearBufferfv(gl.DEPTH, 0, ONE);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.F.vis);
    gl.blitFramebuffer(...q(from), ...q(to), gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.F.moved);
    gl.viewport(0, 0, this.fw, this.fh);
    gl.clearBufferuiv(gl.COLOR, 0, ZERO);
    gl.clearBufferfv(gl.COLOR, 1, NONE);
    gl.clearBufferfv(gl.COLOR, 2, NONE);
    gl.disable(gl.DEPTH_TEST);
    this.scissor(q(to));
    g.quad(this.moveP, {
      ident: a.ident,
      depthT: a.depthT,
      t: a.t,
      by: [to[0] - from[0], to[1] - from[1]],
      sink: sink / 8000,
    });
    gl.disable(gl.SCISSOR_TEST);
    this.use(1 - this.at);
  }
  scissor([x0, y0, x1, y1], part = 1) {
    const gl = this.g.gl,
      x = Math.floor(x0 / part),
      y = Math.floor(y0 / part);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, y, Math.max(0, Math.ceil(x1 / part) - x), Math.max(0, Math.ceil(y1 / part) - y));
  }
  only(part) {
    if (this.keep) {
      const w = this.win;
      this.scissor([w[0] - 3, w[1] - 3, w[2] + 3, w[3] + 3], part);
    }
  } // nothing outside the window is shown, but the sharp filters look three pixels further

  // OUTSIDE. The layers over the land and the tests read the finished picture, its depths and its camera after
  // present(). While a picture is being made, people and lamps read the same names and get the targets as they are.
  inside = false;
  get w() {
    return this.inside ? this.fw : this.vw;
  }
  get h() {
    return this.inside ? this.fh : this.vh;
  }
  get depthT() {
    return this.inside ? this.set.depthT : this.copied('depthT', this.set?.depthT, this.set?.F.sort);
  }
  get out() {
    return this.inside ? this.finished : this.copied('out', this.finished?.t, this.finished?.f, true);
  }
  get seen() {
    const s = this.sight;
    if (this.inside || !s || !this.keep) return s;
    const { cam, org } = s,
      d = [0, 1].map(k => ((this.win[k] + this.win[k + 2]) / 2 - [this.fw, this.fh][k] / 2) / cam.ppm),
      mid = cam.mid.map((v, i) => v + cam.right[i] * d[0] + cam.up[i] * d[1]);
    return {
      ...s,
      cam: { ...cam, mid },
      org: [org[0] + (this.fw - this.vw) / 2 / cam.ppm, org[1] + (this.fh - this.vh) / 2 / cam.ppm, org[2]],
      curr: viewMat(
        cam,
        {
          u0: dot(cam.right, mid) - this.vw / 2 / cam.ppm,
          v1: dot(cam.up, mid) + this.vh / 2 / cam.ppm,
          w: this.vw,
          h: this.vh,
        },
        mid,
        4000,
      ),
    };
  }
  copied(k, from, f, whole) {
    // cut out only if somebody asks, and once a picture
    if (!this.keep || !from) return whole ? this.finished : from;
    const { g, win } = this,
      gl = g.gl;
    let c = (this.copies ||= {})[k];
    if (!c) {
      const t = g.tex(this.vw, this.vh, whole ? gl.RGBA8 : gl.R32F, 0, whole);
      c = this.copies[k] = { t, f: g.fbo([t]), w: this.vw, h: this.vh, of: -1 };
    }
    if (c.of !== this.count) {
      c.of = this.count;
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, c.f);
      gl.blitFramebuffer(...win, 0, 0, this.vw, this.vh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    return whole ? c : c.t;
  }
  letCopies() {
    for (const c of Object.values(this.copies || {})) this.g.free(c.t, c.f);
    this.copies = null;
  }
  count = 0;
  within(f) {
    const was = this.inside;
    this.inside = true;
    try {
      return f();
    } finally {
      this.inside = was;
      this.g.gl.disable(this.g.gl.SCISSOR_TEST);
    }
  }

  reset() {
    this.last = null;
    this.steps = 0;
    this.lit = this.job = this.jobMaps = this.sight = null;
    this.keep?.drop();
  }
  // Something in the scene has changed. Under a still camera the picture goes over to it a little in every frame,
  // whatever it was: a shadow, a colour, a house. At first so evenly that no frame changes by more than one part in `n`
  // of the way, then as always.
  // A moving camera needs its frames fresh, and what changes under it is eased by itself: the lights in index.mjs, the
  // models in town.mjs.
  easing = 0;
  soften(n = 36) {
    this.easing = Math.max(this.easing, n + REST);
  }
  // The next place has taken over: the same land, counted from another corner.
  move(dx, dy) {
    if (!this.last) return;
    const M = [...this.last];
    for (let i = 0; i < 4; i++) M[12 + i] += M[i] * dx + M[4 + i] * dy;
    this.last = M;
    this.lit = this.job = this.jobMaps = null;
    this.keep?.drop();
    this.soften();
  }
  // now: seconds, going on only while the game's time runs (view.run). Everything that moves by itself reads this and
  // no other clock, so a pause stops it all and play goes on from there.
  now = 0;
  wear = dressOf(5.5); // what the land wears just now: view.sky() sets it
  winter = [0, 0, 0, 0]; // see weatherOf() in season.mjs
  L = DAY; // the light of the hour: view.sky() sets it
  // Whatever moves goes over the finished picture, never into the frames that are averaged. movers: { active, draw({
  // stage, town, curr, cam, sun, light, maps }) }, drawn into F.rgb before the smoke, and responsible for its own depth
  // test against depthT.
  // light: { Lsun, Lsky, Lx } of the picture under them, Lx being mirror, lamps, windows and how many of those are lit.
  // maps: the uniforms of both light sets and the ground, as the lighting shaders read them.
  movers = null;
  // What moves and the smoke are each drawn on a layer of their own first, and only then laid over the picture: a card
  // that works in tiles would otherwise put the half-finished picture away and fetch it back for each of them.
  // Movers may have prepare(), called with the same as draw() before the picture is begun.
  layers() {
    this.g.gl.disable(this.g.gl.SCISSOR_TEST);
    this.movers?.prepare?.({ stage: this, ...this.seen });
    this.only(2);
    this.puffs(this.seen);
  }
  over() {
    this.only();
    this.waves(this.seen);
    this.haze(this.seen);
    this.movers?.draw({ stage: this, ...this.seen });
    this.only();
    if (this.L.lamp > 0.02) this.night.glow(this, this.seen);
    this.smoke();
  }
  haze({ cam, org, light, centre }) {
    if (!this.keep || !(light.hazy > 0)) return;
    const { g, w, h } = this,
      gl = g.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.F.wet);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.depthFunc(gl.GREATER);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    g.quad(this.hazeP, {
      layer: 0.8,
      depthT: this.depthT,
      eye: cam.mid,
      right: cam.right,
      vup: cam.up,
      fwd: cam.fwd,
      org,
      centre,
      ...light,
    });
    gl.disable(gl.BLEND);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
  }
  // Water moves over the finished picture too: SORT has marked its pixels, so nothing else is touched. wet: is there
  // any in sight?
  waves({ town, curr, cam, org }) {
    this.wet = town.wet(curr);
    if (!this.wet || !this.last) return;
    const { g, w, h, F } = this,
      gl = g.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.wet);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.depthFunc(gl.EQUAL);
    g.quad(this.wavesP, {
      layer: LAYERS.water,
      ident: this.ident,
      t: this.set.t,
      mats: town.mats,
      noiseTex: this.p.noiseTex,
      eye: cam.mid,
      right: cam.right,
      vup: cam.up,
      fwd: cam.fwd,
      org,
      size: [w, h],
      time: this.now % 7200,
    });
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
  }
  // The street lamps near the camera: see night.mjs.
  lamps(town, cam, w, h, more = 0) {
    return this.night.update(
      town,
      cam,
      (Math.hypot(w, h / cam.fwd[2]) / 2 + more) / cam.ppm,
      this.L.lamp,
      this.L.round ?? 1,
    );
  }
  // The ground is still being painted, so the whole picture must be drawn again.
  get painting() {
    return this.land.busy;
  }
  // Smoke over the finished picture: it never enters the frames that are averaged, or it would smear. Half size, tested
  // against the depth of what stands in front.
  puffs({ town, curr, cam, sun, light }) {
    const { g, w, h, F } = this,
      gl = g.gl,
      list = this.puff ? town.chimneys(curr) : [],
      key = `smoke${w}x${h}`;
    this.pots = list.length / 4;
    this.plumes = null;
    if (!this.pots) return;
    const W = Math.ceil(w / 2),
      H = Math.ceil(h / 2);
    if (this.halfKey !== key) {
      if (this.halfKey) g.forget(this.halfKey);
      this.halfKey = key;
    }
    const Q = g.scratch(key, () => {
      const t = g.tex(W, H, gl.RGBA16F, 0, true);
      return { t, f: g.fbo([t]) };
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.potsAt);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STREAM_DRAW);
    gl.bindFramebuffer(gl.FRAMEBUFFER, Q.f);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    gl.clearBufferfv(gl.COLOR, 0, NONE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    g.use(this.plumeP, {
      M: curr,
      fwd: cam.fwd,
      right: cam.right,
      vup: cam.up,
      eye: cam.mid,
      time: this.now % 4096,
      ppm: cam.ppm,
      view: [w, h],
      puff: this.puff,
      depthT: this.depthT,
      scale: [w / W, h / H],
      sun,
      ...light,
    });
    gl.bindVertexArray(this.potsV);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, PUFFS * 6, this.pots);
    gl.disable(gl.BLEND);
    this.plumes = Q.t;
  }
  smoke() {
    if (!this.plumes) return;
    const { g, w, h, F } = this,
      gl = g.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.rgb);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    g.quad(this.overP, { t: this.plumes, px: [1 / w, 1 / h] });
    gl.disable(gl.BLEND);
  }
  // The camera is still: put what moves over the settled picture again, without drawing the scene.
  // drift: while the day goes round, how far the picture has gone over from the last of slowly() but one to the last.
  // The light on what moves keeps up by itself.
  drift = 1;
  relit(sun) {
    if (this.sight) {
      this.sight.sun = sun;
      this.sight.light = this.g.light(this.L);
    }
  }
  breathe() {
    if (!this.sight || !this.last) return false;
    this.within(() => {
      this.layers();
      this.finish();
    });
    return true;
  }
  // The kept light, what moves over it, and the grading.
  finish() {
    const { g, fw: w, fh: h, F } = this,
      gl = g.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.only();
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.rgb);
    gl.viewport(0, 0, w, h);
    if (this.drift < 1) g.quad(this.driftP, { t: this.set.t, was: this.sets[1 - this.at].t, k: this.drift, whole: 0 });
    else g.quad(this.againP, { t: this.set.t });
    this.grade();
  }
  grade() {
    this.over();
    this.only();
    this.finished = this.g.post(this.rgb, this.fw, this.fh, 1, this.L);
    this.count++;
  }
  // cam: { right, up, fwd, ppm, mid } with ppm in pixels of this picture and mid in the place's frame. near: a Light
  // round the camera or null. whole: the Light of the whole place.
  // lights: the uniforms of the two lights and how they are mixed, from index.mjs.
  draw(...a) {
    this.job = null;
    return this.within(() => {
      const it = this.work(...a);
      for (;;) {
        const r = it.next();
        if (r.done) return r.value;
      }
    });
  }
  // While the day goes round over a still camera, the picture isn't drawn in every frame. Now and then one more sample
  // is, in pieces over some ten frames, and lit twice: with the light of the last one and with the light of now. The
  // difference is all that is added to the settled picture, so its edges don't simmer and it doesn't lag behind;
  // a twentieth of the new sample goes in as well, against what small errors add up to. breathe() goes over from the
  // last such picture to the next, a little in every frame. Returns true when there is a new one; `may`: not before the
  // one before is wholly on show.
  slowly(may, ...a) {
    if (!this.last || !this.lit) return false;
    this.job ||= this.work(...a, true);
    if (this.waits && !may) return false;
    const r = this.within(() => this.job.next());
    this.waits = r.value === 'done';
    if (!r.done) return false;
    this.job = null;
    this.waits = false;
    return true;
  }
  // The scene is to be drawn again in the middle of a glide: what is on show is what the average goes on from.
  halt() {
    if (!(this.drift < 1) || !this.last) return;
    const { g, fw: w, fh: h, F } = this,
      gl = g.gl,
      now = this.set.t;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.raw);
    gl.viewport(0, 0, w, h);
    g.quad(this.driftP, { t: now, was: this.sets[1 - this.at].t, k: this.drift, whole: 1 });
    g.blit(this.raw, now, [0, 0, w, h], [0, 0]);
    this.drift = 1;
  }
  // Is this texture still wanted: by the last light, by a drawing under way, or by whatever moves over the settled
  // picture?
  holds(t) {
    return [this.lit?.maps, this.jobMaps, this.sight?.maps].some(m => m && Object.values(m).includes(t));
  }
  *work(town, cam, lights, sun, detail, slow = false) {
    town.settle();
    this.p.finish(); // nothing to do after warm()
    const { g, p, keep, vw, vh, fw: w, fh: h } = this,
      gl = g.gl,
      { right, up: vup, fwd, ppm } = cam;
    town.tick(1.1 / ppm);
    if (town.astir) keep?.renew();
    // What is drawn, and where it lies in the targets. held: where the last picture is.
    const step = keep ? keep.move(town, cam, vw, vh, w, h) : { whole: true },
      { whole } = step;
    if (step.moved) this.moveOn(step.moved);
    const off = keep ? keep.middle : [0, 0],
      mid = keep ? keep.from.mid.map((v, i) => v + (right[i] * off[0] + vup[i] * off[1]) / ppm) : cam.mid,
      beyond = whole ? NOWHERE : keep.beyond;
    const view = { u0: dot(right, mid) - w / 2 / ppm, v1: dot(vup, mid) + h / 2 / ppm, w, h },
      curr = viewMat(cam, view, mid, 4000),
      sampled = i => {
        const [jx, jy] = JITTER[i % 16];
        return {
          M: viewMat(cam, { ...view, u0: view.u0 + jx / ppm, v1: view.v1 + jy / ppm }, mid, 4000),
          org: [(jx - w / 2) / ppm, (jy - h / 2) / ppm, ppm],
          still: i % 64,
          turn: ((i % 16) * 0.618034) % 1,
        };
      },
      now = sampled(this.frames),
      { M, org } = now,
      maps = {
        ...lights,
        ...this.lamps(town, cam, vw, vh, Math.max(...beyond)),
        ...this.land.update(town, cam, vw, vh, false, beyond),
      };
    // Whatever looks different since the last picture: models that come and go, tiles of ground that were painted.
    town.going(M, detail);
    if (keep) {
      for (const [lo, hi] of town.news || []) keep.changed(lo, hi);
      for (const [lo, hi] of this.land.news) keep.changed(lo, hi);
      town.news = [];
    }
    this.land.news = [];
    if (keep && this.land.other) keep.renew();
    this.land.other = false;
    const prev = this.set,
      set = whole ? this.sets[1 - this.at] : prev,
      lastM = whole ? this.last || curr : curr,
      inside = keep?.inside,
      valid = inside?.valid,
      held = whole ? this.held || [0, 0, w, h] : keep.kept,
      part = whole ? null : keep.choose(Math.ceil(NEARBY * ppm) + 2),
      areas = whole ? [valid || [0, 0, w, h]] : part.areas,
      seam = Math.ceil(NEARBY * ppm) + 2,
      shapes =
        whole && keep?.rest
          ? [
              [
                Math.max(0, valid[0] - seam),
                Math.max(0, valid[1] - seam),
                Math.min(w, valid[2] + seam),
                Math.min(h, valid[3] + seam),
              ],
            ]
          : areas;
    /* what stands just outside the window darkens what is inside: a kept picture knows it, so a whole one at rest
     * has to as well, or the edges would change whenever a pan begins or ends. While the camera zooms or turns
     * nobody can see that, and it needn't be paid for */
    if (whole && !slow) this.use(1 - this.at);
    const F = set.F;
    // wipe: before each pass, all of the targets or the areas. each: the pass itself. Outside the areas nothing is
    // touched.
    const wipe = f => {
        if (whole) {
          gl.disable(gl.SCISSOR_TEST);
          f();
        } else
          for (const r of areas) {
            this.scissor(r);
            f();
          }
      },
      samples = whole ? null : areas.map(r => sampled(r.sample)),
      each = (f, L = areas) => {
        for (const [i, r] of L.entries()) {
          if (keep) this.scissor(r);
          f(r, whole ? now : samples[i]);
        }
      };
    // What breathe() uses must stay whole meanwhile: the depths as SORT left them, the picture and what it is graded
    // in. So these pieces have room of their own.
    const S =
        slow &&
        (this.spare ||= (() => {
          const raw = [0, 1].map(() => g.tex(w, h, gl.RGBA16F)),
            z = keep ? null : g.tex(w, h, gl.DEPTH_COMPONENT24);
          return {
            raw,
            z,
            vis: z && g.fbo([this.ident], z),
            traced: g.fbo([raw[0]]),
            f: this.sets.flatMap(s => raw.map(t => g.fbo([t], s.z))),
          };
        })()),
      traced = slow ? S.raw[0] : this.traced,
      lit2 = slow && S.f.slice(set === this.sets[0] ? 0 : 2),
      start = () => {
        gl.viewport(0, 0, w, h);
        gl.disable(gl.BLEND);
        gl.disable(gl.SCISSOR_TEST);
        gl.disable(gl.DEPTH_TEST);
      };
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, (slow && S.vis) || F.vis);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    wipe(() => {
      gl.clearBufferuiv(gl.COLOR, 0, ZERO);
      gl.clearBufferfv(gl.DEPTH, 0, ONE);
    });
    const done = { tris: 0, buildings: 0 };
    each((r, s) => {
      const d = town.draw(
        s.M,
        keep ? [(r[0] / w) * 2 - 1, (r[1] / h) * 2 - 1, (r[2] / w) * 2 - 1, (r[3] / h) * 2 - 1] : ALL,
        detail,
        {
          p: p.fixed,
          bare: p.bare,
          look: fwd,
          mid,
          still: s.still,
          least: 1.1 / ppm,
          around: [cam.mid[0], cam.mid[1], Math.hypot(2 * w - vw, (2 * h - vh) / fwd[2]) / (2 * ppm) + 450],
        },
      );
      done.tris += d.tris;
      done.buildings += d.buildings;
    }, shapes);
    if (this.land.did || town.more) this.soften();
    /* new ground, or a model that came or is on its way */ const soften =
      this.easing > 0
        ? [
            Math.max(0.92, 1 - 1 / Math.max(1, this.easing - REST)),
            this.easing > REST ? 1e4 : 2.5 * Math.exp((2.5 * this.easing) / REST),
          ]
        : [0, 0];
    /* the bounds of the average come back little by little too */ if (this.easing) this.easing--;
    const wet = town.wet(curr);
    this.jobMaps = slow ? maps : null;
    if (slow) yield;
    start();
    const strokes = ppm > STROKES,
      over = {
        ident: set.ident,
        eye: mid,
        org,
        right,
        vup,
        fwd,
        noiseTex: p.noiseTex,
        lod: Math.max(0, Math.log2(32 / ppm) - 0.7),
        spacing: Math.max(0.2, 2.6 / ppm),
        shapesT: p.shapes,
        ...maps,
      };
    const clear = k => wipe(() => gl.clearBufferfv(gl.COLOR, k, NONE));
    gl.bindFramebuffer(gl.FRAMEBUFFER, slow ? S.traced : F.traced);
    clear(0);
    each((r, s) => g.quad(p.trace, { ...over, org: s.org, sunward: sun, still: s.still % 16 }));
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.strokes);
    clear(0);
    if (strokes) each((r, s) => g.quad(p.strokes, { ...over, org: s.org, traced }));
    if (slow) {
      yield;
      start();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.paint);
    clear(1);
    each((r, s) =>
      g.quad(p.ground, {
        ...over,
        org: s.org,
        ...town.maps,
        stir: s.still,
        tint: this.wear.tint,
        bloomNow: this.wear.bloomNow,
        winter: this.winter,
        traced,
        strokes: this.strokes,
      }),
    );
    if (slow) {
      yield;
      start();
    }
    const shine = g.light(this.L),
      light = {
        ...maps,
        ...shine,
        ...(keep ? { hazy: 0 } : {}),
        sun,
        turnTo: this.wear.turnTo,
        green: this.wear.green,
        winter: this.winter,
        ident: set.ident,
        depthT: set.depthT,
        noiseTex: p.noiseTex,
        mats: town.mats,
        floorZ: 0,
        eye: mid,
        org,
        right,
        vup,
        fwd,
        objects: 0,
        groundA: this.paint[0],
        groundN: this.paint[1],
        turn: now.turn,
      };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.sort);
    if (keep && whole) clear(0);
    each(() => g.quad(p.sort, light), shapes);
    const into = f => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.viewport(0, 0, w, h);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.depthFunc(gl.EQUAL);
      },
      over_ = () => {
        gl.depthFunc(gl.LESS);
        gl.depthMask(true);
        gl.disable(gl.DEPTH_TEST);
      };
    const layers = [
      [p.litGround, 'ground'],
      [p.litLeaves, 'leaves'],
      [p.litWalls, 'walls'],
      [p.litSolid, 'solid'],
    ];
    if (wet) layers.push([p.litWater, 'water']);
    const lay = ([q, k], f, light) => {
      into(f);
      const go = (r, s = now) =>
        g.quad(q, {
          ...light,
          org: s.org,
          turn: s.turn,
          layer: LAYERS[k],
          ...(k === 'water'
            ? {
                past: prev.t,
                lastM,
                hasPast: this.last ? 1 : 0,
                pastIn: held.map((v, i) => v / [w, h][i % 2]),
                upTo: (valid ? inside.window[3] + 3 : h) - 1,
              }
            : {}),
        });
      if (k === 'water' && !whole) {
        this.scissor(valid);
        go();
      } else each(go);
      over_();
    }; // all the water in sight, in every picture: what it mirrors may only now have come into view
    if (slow) {
      over_();
      yield;
      const was = { ...light, ...this.lit.maps, ...this.lit.shine, ...(keep ? { hazy: 0 } : {}), sun: this.lit.sun };
      for (const [i, how] of [light, was].entries()) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, lit2[i]);
        clear(0);
        for (const l of layers) {
          lay(l, lit2[i], how);
          yield;
        }
      }
      yield 'done';
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.light);
      gl.viewport(0, 0, w, h);
      if (keep) this.scissor(valid);
      g.quad(this.slowP, { raw: S.raw[0], was: S.raw[1], history: prev.t });
      this.use(1 - this.at);
      this.frames++;
      this.drift = 0;
      this.lit = { maps, shine, sun };
      this.jobMaps = null;
      if (this.sight) this.sight.maps = maps;
      return done;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.raw);
    clear(0);
    for (const l of layers) lay(l, F.raw, light);
    this.win = inside?.window || [0, 0, w, h];
    this.held = valid || this.win;
    this.slip = step.slip || [0, 0];
    this.sight = {
      town,
      curr,
      org,
      cam: { ...cam, mid: [...mid] },
      sun,
      light: shine,
      maps,
      centre: cam.mid.slice(0, 2),
    };
    this.steps = !whole ? 8 : this.last ? (this.steps || 0) + 1 : 0;
    this.layers();
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, w, h);
    const mix = (soften, weight) =>
      g.quad(p.resolve, {
        depthT: set.depthT,
        ident: set.ident,
        raw: this.raw,
        history: prev.t,
        nowM: curr,
        lastM,
        held,
        eye: mid,
        org,
        right,
        vup,
        fwd,
        size: [w, h],
        soften,
        weight,
      });
    if (whole) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.both);
      each(() => mix(this.last ? soften : [0, 0], this.last ? Math.min(0.92, this.steps / (this.steps + 1)) : 0));
    } else {
      // beside the kept picture, for it is read meanwhile, and then into it
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.mixed);
      for (const [r, k] of part.parts) {
        this.scissor(r);
        mix([0, 0], k);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.paint);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.light);
      for (const [[x0, y0, x1, y1]] of part.parts)
        gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      if (wet) {
        into(F.light);
        this.scissor(valid);
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, keep.T.wet);
        gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA, gl.ZERO, gl.ONE);
        g.quad(this.wetP, { layer: LAYERS.water, raw: this.raw, depthT: set.depthT });
        gl.disable(gl.BLEND);
        over_();
      }
    }
    this.last = curr;
    this.frames++;
    this.drift = 1;
    this.lit = { maps, shine, sun };
    this.drawn = {
      whole,
      what: part?.what || 'whole',
      share: part ? part.share : 1,
      areas: areas.length,
      moved: !!step.moved,
    };
    if (whole) this.grade();
    else this.finish();
    return done;
  }
  present(W, H, bare = [0.71, 0.72, 0.66]) {
    const {
        g,
        finished: { t },
      } = this,
      gl = g.gl;
    t.smooth ||=
      (gl.bindTexture(gl.TEXTURE_2D, t.tex),
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR),
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR),
      true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, W, H);
    g.quad(this.show, {
      t,
      size: [this.vw, this.vh],
      full: [this.fw, this.fh],
      off: [this.win[0] + this.slip[0], this.win[1] + this.slip[1]],
      onto: [W, H],
      bare,
    });
  }
}
