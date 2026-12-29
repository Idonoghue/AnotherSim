// Full geometry for a turning camera. Resolve the procedural material once
// per visible pixel, using world-space lighting and last frame's opaque colour.
import { SHADE, SCORCH } from './glsl.mjs';
import { FALL_VERTEX, GLOW } from './fx-gl.mjs';

const V = '#version 300 es\nprecision highp float; precision highp int;\n';
const F = V + 'precision highp sampler2D; precision highp sampler2DShadow; precision highp usampler2D; precision highp sampler3D;\n';
const SCREEN = V + 'void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';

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

// Bits 24..30 identify a fire. Bit 31 marks flying pieces and tells the
// lighting pass which pixels can't use history from a static surface.
const visibility = moving => F + `
in vec3 P;
flat in float S;
flat in uint I;
uniform int first;
${moving ? 'flat in uint shard;' : ''}
out uvec4 o;
void main() {
  vec3 n = cross(dFdx(P), dFdy(P));
  n /= max(dot(abs(n), vec3(1.)), 1e-12);
  vec2 h = n.z < 0. ? (1. - abs(n.yx)) * (step(vec2(0.), n.xy) * 2. - 1.) : n.xy;
  uint seed = packHalf2x16(vec2(S, 0.));
  uint surface = uint(first) + I;
  ${moving ? 'seed |= shard << 16; surface |= 0x80000000u;' : ''}
  o = uvec4(floatBitsToUint(gl_FragCoord.z), packSnorm2x16(h), seed, surface);
}`;

const LIGHTING = `
uniform usampler2D ident;
uniform sampler2D mats, history, ax, ay, az, centre;
uniform sampler2DShadow sunT, sunT1, liveT;
uniform sampler3D sk, ok;
uniform mat4 sunM, sunM1, liveM, lastM;
uniform float sunBias, liveBias, blend, cell, weight, floorZ;
uniform vec3 sun, sun1, eye, right, vup, fwd, org, offset, lo, sz, Lsun, Lsky;
uniform vec2 size;
uniform vec4 Lx, burns[12];
layout(location=0) out vec4 colour;
layout(location=1) out vec4 nextHistory;
vec4 mt(int i) { return texelFetch(mats, ivec2(i % 1020, i / 1020), 0); }
float compareDepth(sampler2DShadow t, mat4 m, vec3 p, float bias) {
  vec3 q = (m * vec4(p, 1.)).xyz * .5 + .5;
  if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return 1.;
  float stepSize = 1.2 / float(textureSize(t, 0).x);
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
  return nl * mix(a, b, blend) * compareDepth(liveT, liveM, p, liveBias);
}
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
vec3 reproject(vec3 p, vec3 c) {
  vec3 prev = (lastM * vec4(p - offset, 1.)).xyz;
  vec2 at = (prev.xy * .5 + .5) * size - .5;
  ivec2 i = ivec2(floor(at));
  vec2 b = fract(at);
  float total = 0.;
  vec3 sum = vec3(0.);
  for (int j = 0; j < 4; j++) {
    ivec2 a = ivec2(j & 1, j >> 1);
    vec2 w = mix(1. - b, b, vec2(a));
    vec4 past = texelFetch(history, i + a, 0);
    float v = w.x * w.y * (1. - smoothstep(.55, 1.4, abs(past.a - prev.z * 4000.)));
    sum += past.rgb * v;
    total += v;
  }
  return mix(c, sum / max(.001, total), weight * min(1., 2. * total));
}
void main() {
  uvec4 id = texelFetch(ident, ivec2(gl_FragCoord.xy), 0);
  if (id.x == 0u) { colour = nextHistory = vec4(0.); return; }
  vec2 uv = org.xy + gl_FragCoord.xy / org.z;
  float depth = (uintBitsToFloat(id.x) - .5) * 8000.;
  vec3 p = eye + right * uv.x + vup * uv.y + fwd * depth;
  vec2 h = unpackSnorm2x16(id.y);
  vec3 n = vec3(h, 1. - abs(h.x) - abs(h.y));
  if (n.z < 0.) n.xy = (1. - abs(h.yx)) * (step(vec2(0.), h) * 2. - 1.);
  n = normalize(n);
  int i = int(id.w & 0xffffffu) * 3;
  int event = int((id.w >> 24) & 127u);
  bool moving = (id.w >> 31) != 0u;
  vec4 m0 = mt(i), m1 = mt(i + 1), m2 = mt(i + 2);
  vec3 q = p - vec3(0., 0., event > 0 ? floorZ : 0.);
  vec3 materialNormal = n;
  if (moving) q = originalPoint(q, id.z >> 16, materialNormal);
  float win;
  vec3 a = shade(m0, m1, m2, q, materialNormal, unpackHalf2x16(id.z).x, win);
  int type = int(m0.w + .5);
  if (event > 0) { burn = burns[event - 1]; scorch(a, win, type, q, materialNormal); }
  float up = (1. + n.z) * .5;
  float s = min(up, volSky(sk, ok, lo, sz, p + n * cell * .6, n));
  a *= grime(type, type == 15 ? 0. : m1.x + .9 * m2.w, clamp(s + (up - s) * .35 + (1. - up) * .6, 0., 1.));
  vec3 c = a * (sunlight(p, n, type) * Lsun + skyLight(s, n.z) * Lsky);
  if (type == 15) c += mirror(fwd, n, p, max(.1, m1.y), s / max(.01, up)) * Lx.x;
  c += (a + .01) * firelight(p, n);
  if (!moving && weight > 0.) c = reproject(p, c);
  colour = vec4(c, 1.);
  nextHistory = vec4(c, moving ? -10000. : depth);
}`;

export function programs(g) {
  const gl = g.gl;
  const noiseTex = g.tex(1024, 1024, gl.RGBA8, 0, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const f = g.fbo([noiseTex]);
  gl.disable(gl.DEPTH_TEST);
  gl.viewport(0, 0, 1024, 1024);
  const paint = g.prog(SCREEN, F + SHADE + `
    out vec4 o;
    void main() {
      vec2 p = gl_FragCoord.xy * .125;
      o = vec4(fbm(p.x,p.y,1.), noise(p.x,p.y,0.), 0., 1.);
    }`);
  g.quad(paint);
  gl.deleteFramebuffer(f);
  gl.deleteProgram(paint);
  return {
    noiseTex, fixed: g.prog(BUILDING, visibility(false)),
    moving: g.prog(FALL_VERTEX, visibility(true)),
    shade: g.prog(SCREEN, F + '#define CACHED_NOISE\n#define PER_BUILDING_BURN\n' + SHADE + SCORCH + GLOW + g.VOL + LIGHTING),
  };
}
