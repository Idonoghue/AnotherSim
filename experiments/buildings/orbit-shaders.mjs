// Full geometry for a turning camera. Resolve the procedural material once
// per visible pixel, then smooth edges with what earlier frames saw there.
import { SHADE, SCORCH } from './glsl.mjs';
import { FALL_VERTEX, GLOW } from './fx-gl.mjs';
import { GROUND } from './ground-gl.mjs';
import { PAINT as PAINT_RELIEF, RELIEF, SHAPES, STROKES, TAPER, TRACE } from './relief.mjs';

const V = '#version 300 es\nprecision highp float; precision highp int;\n';
const F = V + 'precision highp sampler2D; precision highp sampler2DShadow; precision highp usampler2D; precision highp sampler3D;\n';
const SCREEN = V + 'void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';

// The same at a chosen depth, to be tested against what SORT wrote.
const LAYER = V + 'uniform float layer; void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., layer * 2. - 1., 1.); }';
export const LAYERS = { ground: .25, leaves: .5, solid: .75 };

const BUILDING = V + `
layout(location=0) in vec3 pos;
layout(location=1) in float seed;
layout(location=2) in uint mat;
layout(location=3) in vec4 at;
uniform mat4 M;
out vec3 P;
flat out float S;
flat out uint I;
void main() {
  P = pos + at.xyz;
  S = seed; I = mat;
  gl_Position = M * vec4(P, 1.);
}`;

// PLANNED: turned plants, buildings at their own floor height and painted
// ground. Every static object has a number, kept where shards have theirs.
const PLACED = V + `
layout(location=0) in vec3 pos;
layout(location=1) in float seed;
layout(location=2) in uint mat;
layout(location=3) in vec4 at;
layout(location=4) in uint id;
uniform mat4 M;
out vec3 P;
flat out float S;
flat out uint I, object;
void main() {
  vec2 r = at.w == 0. ? vec2(1., 0.) : vec2(cos(at.w), sin(at.w));
  P = vec3(r.x * pos.x - r.y * pos.y, r.y * pos.x + r.x * pos.y, pos.z) + at.xyz;
  S = seed; I = mat; object = id;
  gl_Position = M * vec4(P, 1.);
}`;

// Bits 24..30 identify a fire. Bit 31 marks flying pieces and tells the
// resolve pass which pixels can't use history from a static surface.
const visibility = (moving, planned, fullSeed) => F + `
in vec3 P;
flat in float S;
flat in uint I;
uniform int first;
${moving ? 'flat in uint shard;' : ''}
${planned ? 'flat in uint object;' : ''}
${fullSeed ? 'layout(location=1) out uint wholeSeed;' : ''}
layout(location=0) out uvec4 o;
void main() {
  vec3 n = cross(dFdx(P), dFdy(P));
  n /= max(dot(abs(n), vec3(1.)), 1e-12);
  vec2 h = n.z < 0. ? (1. - abs(n.yx)) * (step(vec2(0.), n.xy) * 2. - 1.) : n.xy;
  uint seed = packHalf2x16(vec2(S, 0.));
  uint surface = uint(first) + I;
  ${moving ? 'seed |= shard << 16; surface |= 0x80000000u;' : ''}
  ${planned ? 'seed |= object << 16;' : ''}
  ${fullSeed ? 'wholeSeed = floatBitsToUint(S);' : ''}
  // Chrome on Metal mispacks signed normals with packSnorm2x16. Preserve
  // the same two signed 16-bit lanes that unpackSnorm2x16 expects on D3D.
  uvec2 bits = uvec2(ivec2(round(clamp(h, -1., 1.) * 32767.))) & 65535u;
  o = uvec4(floatBitsToUint(gl_FragCoord.z), bits.x | (bits.y << 16), seed, surface);
}`;

// Which of the three lighting shaders a pixel needs, as a depth, so the depth
// test can skip the others. One shader for everything makes each pixel pay for
// the size of the largest material on this graphics chip.
const SORT = `
uniform usampler2D ident;
uniform sampler2D mats, groundN;
layout(location=0) out float depth; // ident's first number, for passes that read many of them
void main() {
  uvec4 id = texelFetch(ident, ivec2(gl_FragCoord.xy), 0);
  depth = uintBitsToFloat(id.x);
  int i = int(id.w & 0xffffffu) * 3;
#ifdef RELIEF
  bool land = texelFetch(groundN, ivec2(gl_FragCoord.xy), 0).w > 0.;
#else
  bool land = i == 0xffffff * 3;
#endif
  gl_FragDepth = id.x == 0u ? 0. : land ? ${LAYERS.ground} : int(texelFetch(mats, ivec2(i % 1020, i / 1020), 0).w + .5) == 12 ? ${LAYERS.leaves} : ${LAYERS.solid};
}`;

// ONLY: 1 for ground, 2 for leaves, 3 for the rest, 0 for all in one.
// QUIET: nothing here burns or falls.
const LIGHTING = `
uniform usampler2D ident;
uniform sampler2D mats, ax, ay, az, centre;
uniform sampler2DShadow sunT, sunT1, liveT;
uniform sampler3D sk, ok;
uniform mat4 sunM, sunM1, liveM;
uniform float sunBias, liveBias, blend, cell, floorZ;
uniform vec3 sun, sun1, eye, right, vup, fwd, org, lo, sz, Lsun, Lsky;
uniform vec4 Lx, burns[12];
#ifdef PLANNED
uniform sampler2D groundA, groundN;
uniform int objects; // where their places start in mats
#endif
#ifdef FULL_SEED
uniform usampler2D seeds;
#endif
#ifdef NEARBY
uniform float turn;
uniform sampler2D depthT;
// How much of the sky is hidden by things within a metre or so, judged from the
// depths around a pixel. The sky map is too coarse to know this, and it is what
// puts the dark inside a tree.
float nearby(float depth, vec3 n, bool leaf) {
  ivec2 c = ivec2(gl_FragCoord.xy), last = textureSize(ident, 0) - 1;
  float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + turn), hidden = 0.;
  if (leaf) n = normalize(vec3(0., 0., .6) - fwd);
  for (int i = 0; i < 8; i++) {
    float r = (float(i) + .7) / 8.;
    vec2 d = vec2(cos(a), sin(a)) * r * NEARBY;
    a += 2.399963;
    ivec2 to = ivec2(round(d * org.z));
    float z = texelFetch(depthT, clamp(c + to, ivec2(0), last), 0).r;
    if (z == 0.) continue;
    vec2 m = vec2(to) / org.z;
    vec3 v = right * m.x + vup * m.y + fwd * ((z - .5) * 8000. - depth);
    float l = length(v) + 1e-4;
    hidden += sat((dot(v, n) / l - .12) * 1.5) * sat(2.2 - l / NEARBY);
  }
  return hidden / 8.;
}
#endif
out vec4 colour;
vec4 mt(int i) { return texelFetch(mats, ivec2(i % 1020, i / 1020), 0); }
float compareDepth(sampler2DShadow t, mat4 m, vec3 p, float bias) {
  vec3 q = (m * vec4(p, 1.)).xyz * .5 + .5;
  if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return 1.;
  // A texel is finer than a pixel. A wider filter only blurs the shadow.
  float stepSize = SHADOW_STEP / float(textureSize(t, 0).x);
  float v = 0.;
  for (int i = 0; i < 4; i++)
    v += texture(t, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * stepSize, q.z - bias));
  return v * .25;
}
// The static shadows bracket the time of day. The changing buildings have
// a separate, current map so their shadows disappear with them.
float sunlight(vec3 p, vec3 n, int type) {
  float nl = sunN(type, dot(n, normalize(mix(sun, sun1, blend))));
  if (nl <= 0.) return 0.;
  p += n * .06;
  float a = compareDepth(sunT, sunM, p, sunBias);
  float b = compareDepth(sunT1, sunM1, p, sunBias);
#ifdef QUIET
  return nl * mix(a, b, blend);
#else
  return nl * mix(a, b, blend) * compareDepth(liveT, liveM, p, liveBias);
#endif
}
#ifndef QUIET
// Keep windows, masonry and scorch marks attached to each rigid shard.
vec3 originalPoint(vec3 p, uint shard, inout vec3 materialNormal) {
  ivec2 t = ivec2(shard & 255u, shard >> 8);
  vec4 a = texelFetch(ax, t, 0), b = texelFetch(ay, t, 0), d = texelFetch(az, t, 0);
  mat3 m = mat3(a.xyz, b.xyz, d.xyz);
  vec3 u = p - texelFetch(centre, t, 0).xyz;
  vec3 pivot = vec3(a.w, b.w, d.w);
  if (abs(determinant(m)) < .001) return pivot;
  // The brick and scorch functions choose a projection from the normal.
  // Undo that rotation too, keeping the current normal for the light.
  materialNormal = normalize(transpose(m) * materialNormal);
  return pivot + inverse(m) * u;
}
#endif
void main() {
  uvec4 id = texelFetch(ident, ivec2(gl_FragCoord.xy), 0);
  if (id.x == 0u) { colour = vec4(0.); return; }
  vec2 uv = org.xy + gl_FragCoord.xy / org.z;
  float depth = (uintBitsToFloat(id.x) - .5) * 8000.;
  vec3 p = eye + right * uv.x + vup * uv.y + fwd * depth;
  vec2 h = unpackSnorm2x16(id.y);
  vec3 n = vec3(h, 1. - abs(h.x) - abs(h.y));
  if (n.z < 0.) n.xy = (1. - abs(h.yx)) * (step(vec2(0.), h) * 2. - 1.);
  n = normalize(n);
  bool land = false;
#ifdef PLANNED
  land = (id.w & 0xffffffu) == 0xffffffu;
  float open = 1., lit = 1.;
#ifdef RELIEF
  // Grass can cover the foot of a wall, so ask the ground pass, not the mesh.
  vec4 cover = texelFetch(groundN, ivec2(gl_FragCoord.xy), 0);
  land = cover.w > 0.;
#endif
#endif
#if ONLY
  land = ONLY == 1;
#endif
  int i = land ? 0 : int(id.w & 0xffffffu) * 3;
  int event = int((id.w >> 24) & 127u);
  bool moving = (id.w >> 31) != 0u;
  vec4 m0 = mt(i), m1 = mt(i + 1), m2 = mt(i + 2);
#if ONLY == 2
  m0.w = 12.;
#endif
#ifdef QUIET
  event = 0; moving = false;
#endif
  vec3 q = p - vec3(0., 0., event > 0 ? floorZ : 0.);
  vec3 materialNormal = n;
#ifndef QUIET
  if (moving) q = originalPoint(q, id.z >> 16, materialNormal);
#endif
  float win = 0., pool = 0., seed = unpackHalf2x16(id.z).x;
  vec3 a;
  int type = int(m0.w + .5);
#ifdef FULL_SEED
  seed = uintBitsToFloat(texelFetch(seeds, ivec2(gl_FragCoord.xy), 0).x);
#endif
#ifdef PLANNED
  if (land) {
    vec4 g = texelFetch(groundA, ivec2(gl_FragCoord.xy), 0);
    a = g.rgb; pool = g.a;
#ifdef RELIEF
    n = vec3(cover.xy, sqrt(max(0., 1. - dot(cover.xy, cover.xy))));
    p -= fwd * cover.z;
    open = (floor(cover.w) - 1.) / 31.; lit = fract(cover.w) / .9;
#else
    n = texelFetch(groundN, ivec2(gl_FragCoord.xy), 0).xyz;
#endif
    m1 = m2 = vec4(0.);
    type = 18;
  } else if (!moving) {
    // Materials are laid out in the object's own coordinates.
    vec4 at = mt(objects + int(id.z >> 16));
    vec2 r = at.w == 0. ? vec2(1., 0.) : vec2(cos(at.w), sin(at.w));
    q -= at.xyz;
    q.xy = vec2(r.x * q.x + r.y * q.y, r.x * q.y - r.y * q.x);
    materialNormal.xy = vec2(r.x * n.x + r.y * n.y, r.x * n.y - r.y * n.x);
  }
#endif
  if (!land) a = shade(m0, m1, m2, q, materialNormal, seed, win);
#ifndef QUIET
  if (event > 0) { burn = burns[event - 1]; scorch(a, win, type, q, materialNormal); }
#endif
#if ONLY == 3
  if (type == 12) type = 0; // never: lets the compiler drop what only leaves need
#endif
  float up = (1. + n.z) * .5;
  float s = min(up, volSky(sk, ok, lo, sz, p + n * cell * .6, n));
#ifdef PLANNED
  s *= open;
#endif
#ifdef NEARBY
  float hidden = type == 12 || land ? nearby(depth, n, type == 12) : 0.;
  s *= 1. - min(.9, hidden * (type == 12 ? LEAF_DEPTH : 1.));
#endif
  a *= grime(type, type == 15 ? 0. : m1.x + .9 * m2.w, clamp(s + (up - s) * .35 + (1. - up) * .6, 0., 1.));
  float direct = sunlight(p, n, type);
#ifdef PLANNED
  direct *= lit;
#endif
#ifdef NEARBY
  if (type == 12) direct *= 1. - min(.6, hidden * .5 * LEAF_DEPTH);
#endif
  vec3 c = a * (direct * Lsun + skyLight(s, n.z) * Lsky);
  if (type == 15) c += mirror(fwd, n, p, max(.1, m1.y), s / max(.01, up)) * Lx.x;
  if (pool > 0.) c += (pool + (1. - pool) * pow(1. - abs(dot(fwd, n)), 4.) * .6) * .8 * vec3(.5, .68, .92) * Lx.x;
#ifndef QUIET
  c += (a + .01) * firelight(p, n);
#endif
  colour = vec4(c, 1.);
}`;

// Every frame looks at a slightly different spot in each pixel. Averaging them
// smooths edges, if a pixel may keep what it saw on both sides of the edge: so
// history is good when its depth is found anywhere in the 3 x 3 pixels around.
const RESOLVE = `
uniform usampler2D ident;
uniform sampler2D raw, history;
#ifdef PLANNED
uniform sampler2D depthT;
float depthAt(ivec2 q) { return texelFetch(depthT, q, 0).r; }
#else
float depthAt(ivec2 q) { return uintBitsToFloat(texelFetch(ident, q, 0).x); }
#endif
uniform mat4 nowM, lastM;
uniform vec3 eye, right, vup, fwd, org;
uniform vec2 size;
uniform float weight;
layout(location=0) out vec4 colour;
layout(location=1) out vec4 nextHistory;
// Bicubic, in five bilinear reads. Bilinear alone softens a little more with
// every frame the camera turns.
vec3 past(vec2 at) {
  vec2 c = floor(at - .5) + .5, f = at - c;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2;
  vec2 a = (c - 1.) / size, b = (c + w2 / w) / size, d = (c + 2.) / size;
  vec4 s = vec4(texture(history, b).rgb, 1.) * w.x * w.y
    + vec4(texture(history, vec2(b.x, a.y)).rgb, 1.) * w.x * w0.y + vec4(texture(history, vec2(a.x, b.y)).rgb, 1.) * w0.x * w.y
    + vec4(texture(history, vec2(d.x, b.y)).rgb, 1.) * w3.x * w.y + vec4(texture(history, vec2(b.x, d.y)).rgb, 1.) * w.x * w3.y;
  return max(vec3(0.), s.rgb / s.a);
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), edge = ivec2(size) - 1;
  uvec4 id = texelFetch(ident, c, 0);
  vec3 now = texelFetch(raw, c, 0).rgb;
  if (id.x == 0u) { colour = nextHistory = vec4(0.); return; }
  float depth = (uintBitsToFloat(id.x) - .5) * 8000.;
  bool moving = (id.w >> 31) != 0u;
#ifdef CONVERGE
  // A still camera for the comparison test: the plain average of all frames.
  now = mix(now, texelFetch(history, c, 0).rgb, weight);
#else
  if (!moving && weight > 0.) {
    float near = 1e9, far = -1e9;
    ivec2 front = c;
    vec3 sum = vec3(0.), squares = vec3(0.);
    for (int i = 0; i < 9; i++) {
      ivec2 q = clamp(c + ivec2(i % 3, i / 3) - 1, ivec2(0), edge);
      vec3 v = texelFetch(raw, q, 0).rgb;
      sum += v; squares += v * v;
      float z = depthAt(q); // exact: the depth buffer's rounded numbers make turning walls flicker
      if (z == 0.) continue;
      float d = (z - .5) * 8000.;
      if (d < near) { near = d; front = q; }
      far = max(far, d);
    }
    // An outline moves with whatever is in front.
    vec2 uv = org.xy + (vec2(front) + .5) / org.z;
    vec4 p = vec4(eye + right * uv.x + vup * uv.y + fwd * near, 1.);
    vec3 shift = (lastM * p).xyz - (nowM * p).xyz;
    vec2 at = gl_FragCoord.xy + shift.xy * .5 * size;
    if (all(greaterThan(at, vec2(0.))) && all(lessThan(at, size))) {
      float before = texelFetch(history, ivec2(at), 0).a - shift.z * 4000.;
      float gap = max(near - before, before - far);
      // Moving a picture by part of a pixel softens it, so lean on it less.
      float travel = min(1., length(shift.xy * size) * 2.);
      float keep = mix(weight, min(weight, TURN_KEEP), travel) * (1. - smoothstep(.55, 1.4, gap));
      vec3 mean = sum / 9., spread = sqrt(max(vec3(0.), squares / 9. - mean * mean));
      float limit = mix(STILL_LIMIT, TURN_LIMIT, travel);
      now = mix(now, clamp(past(at), min(now, mean - spread * limit), max(now, mean + spread * limit)), keep);
    }
  }
#endif
  colour = vec4(now, 1.);
  nextHistory = vec4(now, moving ? -10000. : depth);
}`;

const PAINT = `
uniform usampler2D ident;
uniform vec3 eye, right, vup, fwd, org;
layout(location=0) out vec4 a;
layout(location=1) out vec4 b;
void main() {
  uvec4 id = texelFetch(ident, ivec2(gl_FragCoord.xy), 0);
  if (id.x == 0u || (id.w & 0xffffffu) != 0xffffffu) discard;
  vec2 uv = org.xy + gl_FragCoord.xy / org.z;
  vec3 n;
  float pool;
  a.rgb = groundAt(eye + right * uv.x + vup * uv.y + fwd * (uintBitsToFloat(id.x) - .5) * 8000., n, pool);
  a.a = pool;
  b = vec4(n, 0.);
}`;

// What each pixel shows, for sorting differences: red is the material type,
// green marks outlines, where depth jumps or the surface turns sharply.
const KINDS = `
uniform usampler2D ident;
uniform sampler2D mats;
out vec4 o;
vec3 normal(uint h) {
  vec2 v = unpackSnorm2x16(h);
  vec3 n = vec3(v, 1. - abs(v.x) - abs(v.y));
  if (n.z < 0.) n.xy = (1. - abs(v.yx)) * (step(vec2(0.), v) * 2. - 1.);
  return normalize(n);
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), last = textureSize(ident, 0) - 1;
  uvec4 id = texelFetch(ident, c, 0);
  uint m = id.w & 0xffffffu;
  int i = int(m) * 3;
  float type = m == 0xffffffu ? 18. : texelFetch(mats, ivec2(i % 1020, i / 1020), 0).w;
  float z = uintBitsToFloat(id.x), edge = 0.;
  for (int k = 0; k < 4; k++) {
    ivec2 to = c + (k < 2 ? ivec2(k * 2 - 1, 0) : ivec2(0, k * 2 - 5));
    uvec4 q = texelFetch(ident, clamp(to, ivec2(0), last), 0);
    if (abs(uintBitsToFloat(q.x) - z) * 8000. > 1. || m != 0xffffffu && dot(normal(q.y), normal(id.y)) < .7) edge = 1.;
  }
  o = vec4(type / 255., edge, id.x == 0u ? 1. : 0., 1.);
}`;

// planned: towns from orbit-town.mjs. The rest each put one shortcut back to
// what the baker does, to measure it. exactNoise: work noise out instead of
// looking it up. fullSeed: 32-bit seeds. converge: average still frames.
// relief: grass, brush and rock with height, see relief.mjs. nearby: how far in
// metres to look for things that hide the sky from leaves and ground, 0 for none.
// later: leave the noise and shape textures empty until finish() is called, so the shaders can compile side by side first.
export function programs(g, { planned = false, exactNoise = false, fullSeed = false, converge = false, relief = planned, nearby = planned ? 1.8 : 0, quiet = false, later = false, tune = {} } = {}) {
  const gl = g.gl;
  const noiseTex = g.tex(1024, 1024, gl.RGBA8, 0, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const paint = g.prog(SCREEN, F + SHADE + `
    out vec4 o;
    void main() {
      vec2 p = gl_FragCoord.xy * .125;
      o = vec4(fbm(p.x,p.y,1.), noise(p.x,p.y,0.), 0., 1.);
    }`);
  const draws = [() => {
    const f = g.fbo([noiseTex]);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, 1024, 1024);
    g.quad(paint);
    gl.deleteFramebuffer(f);
    gl.deleteProgram(paint);
  }];
  const lookup = exactNoise ? '' : '#define CACHED_NOISE\n';
  const defines = lookup + '#define PER_BUILDING_BURN\n' + (planned ? '#define PLANNED\n' : '') + (planned && relief ? '#define RELIEF\n' : '') +
    (nearby ? `#define NEARBY ${nearby.toFixed(3)}\n#define LEAF_DEPTH ${(tune.leaf ?? 3).toFixed(3)}\n` : '') +
    (fullSeed ? '#define FULL_SEED\n' : '') + `#define SHADOW_STEP ${(tune.shadow ?? .5).toFixed(3)}\n`;
  relief &&= planned;
  let shapes;
  if (relief) {
    shapes = { tex: gl.createTexture(), target: gl.TEXTURE_2D };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shapes.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, 512, 512); // repeats, and has smaller copies for far views
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const draw = g.prog(SCREEN, F + SHAPES);
    draws.push(() => {
      const f = g.fbo([shapes]);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, 512, 512);
      g.quad(draw);
      gl.deleteFramebuffer(f);
      gl.deleteProgram(draw);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shapes.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
  }
  const ground = extra => g.prog(SCREEN, F + lookup + `#define RELIEF\n#define BLADES ${tune.blades ?? 1}\n` + (tune.lean === 0 ? '' : `#define LEAN ${(tune.lean ?? .6).toFixed(3)}\n`) + extra + SHADE + (exactNoise ? 'uniform sampler2D noiseTex;\n' : '') + GROUND + RELIEF + PAINT_RELIEF);
  const trace = relief && g.prog(SCREEN, F + `#define SUN_STEPS ${tune.sunSteps ?? 2}\n#define STEPS ${(tune.steps ?? .8).toFixed(3)}\n#define sat(x) clamp(x, 0., 1.)\nuniform sampler2D noiseTex;\n` + RELIEF + TRACE);
  const lit = only => g.prog(only ? LAYER : SCREEN, F + defines + `#define ONLY ${only}\n` + (quiet ? '#define QUIET\n' : '') + SHADE + SCORCH + GLOW + g.VOL + LIGHTING);
  const finish = () => { for (const draw of draws.splice(0)) draw(); };
  if (!later) finish();
  return {
    finish, trace, shapes, strokes: relief && g.prog(SCREEN, F + `#define LONG ${(tune.long ?? 4).toFixed(2)}\nuniform sampler2D noiseTex;\n#define sat(x) clamp(x, 0., 1.)\n` + RELIEF + STROKES),
    taper: relief && g.prog(SCREEN, F + TAPER), map: relief && ground('#define MAPPING\n'),
    noiseTex, fixed: planned ? g.prog(PLACED, visibility(false, true, fullSeed)) : g.prog(BUILDING, visibility(false)),
    moving: g.prog(FALL_VERTEX, visibility(true)),
    resolve: g.prog(SCREEN, F + (planned ? '#define PLANNED\n' : '') + (converge ? '#define CONVERGE\n' : '') +
      `#define STILL_LIMIT ${(tune.still ?? 2.5).toFixed(3)}\n#define TURN_LIMIT ${(tune.turn ?? 1.25).toFixed(3)}\n#define TURN_KEEP ${(tune.turnKeep ?? .7).toFixed(3)}\n` + RESOLVE),
    ground: relief ? ground('') : planned && g.prog(SCREEN, F + lookup + SHADE + GROUND + PAINT),
    kinds: planned && g.prog(SCREEN, F + KINDS),
    shade: planned ? null : lit(0),
    // Ground, leaves and the rest apart, for towns.
    sort: planned && g.prog(SCREEN, F + (relief ? '#define RELIEF\n' : '') + SORT),
    litGround: planned && lit(1), litLeaves: planned && lit(2), litSolid: planned && lit(3),
  };
}
