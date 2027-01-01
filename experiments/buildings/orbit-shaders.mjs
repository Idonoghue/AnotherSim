// Full geometry for a turning camera. Resolve the procedural material once
// per visible pixel, then smooth edges with what earlier frames saw there.
import { SHADE, SCORCH } from './glsl.mjs';
import { FALL_VERTEX, GLOW } from './fx-gl.mjs';
import { GROUND } from './ground-gl.mjs';
import { SIZES } from './leaf.mjs';
import { WATER } from './water.mjs';
import { CLUSTERS, CORNER, CUT, CELL } from './cluster.mjs';
export { SIZES, SORTS, leafSeed } from './leaf.mjs';
import { PAINT as PAINT_RELIEF, RELIEF, SHAPES, SPLIT, STROKES, TAPER, TRACE } from './relief.mjs';

const V = '#version 300 es\nprecision highp float; precision highp int;\n';
const F =
  V +
  'precision highp sampler2D; precision highp sampler2DShadow; precision highp usampler2D; precision highp sampler3D;\n';
const SCREEN = V + 'void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';

// The same at a chosen depth, to be tested against what SORT wrote.
export const LAYER =
  V +
  'uniform float layer; void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., layer * 2. - 1., 1.); }';
export const LAYERS = { ground: 0.25, leaves: 0.5, walls: 0.625, solid: 0.75, water: 0.9 };

const BUILDING =
  V +
  `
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
// REGION: the game of 1904. A plant's turn counts whole circles as well, and those say how big it is: see SIZES. A seed
// below nothing belongs
// to a leaf with a tilt of its own, that of the crown or bush it is part of, so a tree has a lit side and a shaded one:
// see leafSeed(). It also
// says what sort of leaf it is, and show[] how many of each sort are out at this time of year.
const GROWN = `
uniform float show[12];
const float SIZES[8] = float[8](${SIZES.map(v => v.toFixed(3)).join(', ')});
// Is this leaf off the tree just now?
bool gone(float s) {
  if (s >= 0.) return false;
  float c = floor(-s), f = fract(-s); int sort = int(c) >> 12 & 15; float out_ = show[sort];
  if (out_ >= 1.) return false; if (out_ <= 0.) return true; // most of the year it is one or the other
  // Broad leaves thin out within their tufts first (thinned in cluster.mjs), and the dark inside goes before them, piece by piece.
  if (sort == 0 || sort == 6 || sort == 7) out_ = (int(c) & 65536) != 0 && f < .24 ? clamp((out_ - .62) * 2.9, 0., 1.) : min(1., 1.25 * sqrt(out_));
  return fract(c * .61803 + f * 91.7) >= out_;
}
float sized(float a) { return SIZES[clamp(int(a * .15915494 + .0002), 0, 7)]; }
`;
// What a leaf's pixels work out for themselves from its seed: which way its bit of crown or bush faces, turned with the
// plant.
// A corner should hand on as little as it can. On an Adreno the number of values decides how many triangles a second it
// draws: 900 million with none, 600 with four, 230 with twenty-four. The game's trees are millions of small triangles,
// few of which cover a pixel.
const TILT = `
vec3 tilt(int c, float turn) {
  vec2 r = turn == 0. ? vec2(1., 0.) : vec2(cos(turn), sin(turn)), h = vec2(c >> 6 & 63, c & 63) / 63. * 2. - 1.;
  vec3 n = vec3(h, 1. - abs(h.x) - abs(h.y));
  if (n.z < 0.) n.xy = (1. - abs(h.yx)) * (step(vec2(0.), h) * 2. - 1.);
  return normalize(vec3(r.x * n.x - r.y * n.y, r.y * n.x + r.x * n.y, n.z));
}
`;
// Each tree a shade of its own. Which one lies in the last digits of its leaves' brightness, where nobody sees it: 64
// steps of light, and what is left over says whose they are. It comes from the way the tree is turned, so it costs
// nothing to know.
const SHADED = `
float shaded(float light, float turn) { return (floor(light * 63.) + (turn == 0. ? .5 : .06 + .88 * fract(turn * 41.7))) / 64.; }
`;
// grain: which texel of the land the map begins with. The pattern that cuts the holes between leaves sticks to the
// land, or every tree would throw another shade whenever the next map takes over.
export const CUT_DEPTH =
  F +
  CUT +
  'flat in float whole; in vec3 card; uniform vec2 grain; void main() { if (whole < .5) cluster(card, .12 + .7 * fract(52.9829189 * fract(dot(gl_FragCoord.xy + grain, vec2(.06711056, .00583715))))); }';
export const GROWN_DEPTH =
  V +
  GROWN +
  CORNER +
  `flat out float whole; out vec3 card; layout(location=0) in vec3 pos; layout(location=1) in float seed; layout(location=3) in vec4 at; uniform mat4 M;
// The dark inside of a crown or hedge (SOLID, bit 16 of the seed) throws no shadow of its own: it is a plain polygon, and showed as squares in the shade. The cards on it do. The lump that stands for a whole tree in the rough map and for the sky is solid too, but lighter (lump() in greenery.mjs: .3 and up, cores below .2), and must stay.
void main() { whole = 1.; card = vec3(0.); if (gone(seed) || seed < 0. && (int(-seed) & 65536) != 0 && (int(-seed) >> 12 & 15) != 2 && fract(-seed) < .24) { gl_Position = vec4(2., 2., 2., 1.); return; } if (seed < 0.) { card = cardOf(seed); whole = card.z < 0. ? 1. : 0.; } vec2 r = at.w == 0. ? vec2(1., 0.) : vec2(cos(at.w), sin(at.w)); vec3 q = pos * sized(at.w); gl_Position = M * vec4(vec3(r.x * q.x - r.y * q.y, r.y * q.x + r.x * q.y, q.z) + at.xyz, 1.); }`;
const PLACED = region =>
  V +
  (region ? '#define REGION\n' + GROWN + CORNER + TILT : '') +
  `
layout(location=0) in vec3 pos;
layout(location=1) in float seed;
layout(location=2) in uint mat;
layout(location=3) in vec4 at;
layout(location=4) in uint id;
uniform mat4 M;
out vec3 P;
#ifndef REGION
flat out float S;
flat out uint I, object;
#else
flat out uvec4 leaf; // seed, material, whose, turn
out vec3 card; // where on a card of leaves; for a round piece, the way it faces there
uniform vec3 look; // the way the eye looks
uniform vec3 midst; // the middle of the view: P is counted from there, for the normals are worked out from its steps from pixel to pixel, and far from 0 those are too coarse for brickwork
#endif
void main() {
  vec2 r = at.w == 0. ? vec2(1., 0.) : vec2(cos(at.w), sin(at.w));
#ifdef REGION
  vec3 q = pos * sized(at.w);
  card = vec3(0.);
  leaf = uvec4(floatBitsToUint(seed), mat, id, floatBitsToUint(at.w));
  if (seed < 0.) {
    if (gone(seed)) { P = vec3(0.); gl_Position = vec4(2., 2., 2., 1.); return; }
    int c = int(-seed);
    card = cardOf(seed);
    // The far side of a crown is behind its near side: half the leaves need never reach the picture.
    if ((c >> 12 & 15) != 2) { vec3 n = tilt(c, at.w); if ((c >> 12 & 15) == 11) card = n; else if (dot(n, look) > .08) { P = vec3(0.); gl_Position = vec4(2., 2., 2., 1.); return; } }
  }
  P = vec3(r.x * q.x - r.y * q.y, r.y * q.x + r.x * q.y, q.z);
  gl_Position = M * vec4(P + at.xyz, 1.);
  P += at.xyz - midst;
#else
  P = vec3(r.x * pos.x - r.y * pos.y, r.y * pos.x + r.x * pos.y, pos.z) + at.xyz;
  S = seed; I = mat; object = id;
  gl_Position = M * vec4(P, 1.);
#endif
}`;

// Bits 24..30 identify a fire. Bit 31 marks flying pieces and tells the
// resolve pass which pixels can't use history from a static surface.
// plain: for ground, which has no leaves to cut out. A shader that may throw pixels away keeps the card from skipping
// what lies behind.
const visibility = (moving, planned, fullSeed, region, plain) =>
  F +
  (region ? '#define REGION\n' + TILT + SHADED + (plain ? '#define PLAIN\n' : CUT) : '') +
  `
in vec3 P;
#ifndef REGION
flat in float S;
flat in uint I;
#endif
uniform int first;
${moving ? 'flat in uint shard;' : ''}
${planned && !region ? 'flat in uint object;' : ''}
#ifdef REGION
flat in uvec4 leaf;
in vec3 card;
uniform float still;
uniform vec3 look;
uniform vec2 even; // how bright to draw leaves and twigs, so that the models of a tree are alike where one takes over from another: EVEN in view/town.mjs
#ifndef PLAIN
uniform vec3 morph; // MORPH: something changes from one model to another. How far it has got; which side is drawn: -1 the one that goes, 1 the one that comes, 0 nothing changes; and how much of the way one tree takes. See HOW IT CHANGES in view/town.mjs
#endif
#endif
${fullSeed ? 'layout(location=1) out uint wholeSeed;' : ''}
layout(location=0) out uvec4 o;
void main() {
  vec3 n = cross(dFdx(P), dFdy(P));
#ifdef REGION
  // Mostly the tilt of the crown, with a little of the leaf's own.
  float S = uintBitsToFloat(leaf.x); uint I = leaf.y, object = leaf.z;
#ifndef PLAIN
  if (morph.y != 0.) {
    float f = clamp((morph.x * (1. + morph.z) - fract(uintBitsToFloat(leaf.w) * 97.31 + .5)) / morph.z, 0., 1.), c = fract(52.9829189 * fract(dot(gl_FragCoord.yx + 19.7, vec2(.06711056, .00583715))) + still * .7548777); // not the dots that cut out the leaves, or the two would go together
    if (morph.y > 0. ? c >= f : c < f) { discard; }
  }
#endif
  bool grown = S < 0., round_ = false; int c = int(-S);
  if (grown) { S = fract(-S); int sort = c >> 12 & 15; float e = sort == 2 ? even.y : sort == 0 || sort == 6 || sort == 7 ? even.x : 1.; if (e != 1.) S = clamp((S + .5) * e - .5, 0., .99); } // shade() takes .5 and this
  float light = S;
  if (grown) {
    if ((c >> 12 & 15) == 11) { round_ = true; vec3 m = normalize(card + vec3(0., 0., 1e-6)); n = dot(m, look) > .35 ? -m : m; } else if ((c & 65536) != 0) { n = tilt(c, uintBitsToFloat(leaf.w)); int sort = c >> 12 & 15; if (sort == 0 || sort == 6 || sort == 7) light = shaded(light, uintBitsToFloat(leaf.w)); }
#ifndef PLAIN
    else {
      vec3 px = dFdx(P), py = dFdy(P); vec2 ux = dFdx(card.xy), uy = dFdy(card.xy);
      vec4 t = cluster(card, fract(fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) + still * .618034));
      if (t.a < 0.) { o = uvec4(0u); return; }
      // The card's own two directions, so that its leaves can tip and the light roll on across it.
      vec3 T = normalize(px * uy.y - py * ux.y + 1e-9), B = normalize(py * ux.x - px * uy.x + 1e-9);
      vec2 tip; bool broad = card.z < 4.; if (broad) tip = (t.xy - .5) * mix(1.25, .4, smoothstep(9., 3.2, 1. / max(max(abs(ux.x) + abs(uy.x), abs(ux.y) + abs(uy.y)), 1e-6))) + card.xy * .07; else tip = (t.xy - .5) * 1.5 + card.xy * .4; // broad leaves have hardly any roundness of their own, or every card is a ball, and in a tuft of a few pixels hardly any tilt: with it they would hop in and out of a shadow's edge, and glitter. Twigs, needles and small sprays keep it
      n = tilt(c, uintBitsToFloat(leaf.w)) + (T * tip.x + B * tip.y) * sign(ux.x * uy.y - ux.y * uy.x) * .55;
      light = clamp(S * mix(.42, 1.42, t.b), 0., .99); if (broad) light = shaded(light, uintBitsToFloat(leaf.w));
    }
#endif
  }
#endif
  n /= max(dot(abs(n), vec3(1.)), 1e-12);
  vec2 h = n.z < 0. ? (1. - abs(n.yx)) * (step(vec2(0.), n.xy) * 2. - 1.) : n.xy;
#ifdef REGION
  uint seed = packHalf2x16(vec2(light, 0.));
#else
  uint seed = packHalf2x16(vec2(S, 0.));
#endif
  uint surface = uint(first) + I;
#ifdef REGION
  if (grown && !round_) surface |= 0x1000000u;
#endif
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
#ifdef REGION
float kind(int t) { return t == 12 ? ${LAYERS.leaves} : t == 30 ? ${LAYERS.water} : t < 14 && t != 4 && t != 5 ? ${LAYERS.walls} : ${LAYERS.solid}; }
#else
float kind(int t) { return t == 12 ? ${LAYERS.leaves} : ${LAYERS.solid}; }
#endif
void main() {
  uvec4 id = texelFetch(ident, ivec2(gl_FragCoord.xy), 0);
  depth = uintBitsToFloat(id.x);
  int i = int(id.w & 0xffffffu) * 3;
#ifdef RELIEF
  bool land = texelFetch(groundN, ivec2(gl_FragCoord.xy), 0).w > 0.;
#else
  bool land = i == 0xffffff * 3;
#endif
  gl_FragDepth = id.x == 0u ? 0. : land ? ${LAYERS.ground} : kind(int(texelFetch(mats, ivec2(i % 1020, i / 1020), 0).w + .5));
}`;

// ONLY: 1 for ground, 2 for leaves, 3 for the rest, 0 for all in one.
// QUIET: nothing here burns or falls.
const LIGHTING = `
#ifdef FACING
#define GLOWS paneGlow
#else
#define GLOWS 1.
#endif
uniform usampler2D ident;
uniform sampler2D mats, ax, ay, az, centre;
uniform sampler2DShadow sunT, sunT1, liveT;
uniform sampler3D sk, ok;
uniform mat4 sunM, sunM1, liveM;
uniform float sunBias, liveBias, blend, cell, floorZ;
uniform vec3 sun, sun1, eye, right, vup, fwd, org, lo, sz, Lsun, Lsky;
uniform vec4 Lx, burns[12];
#ifdef REGION
uniform vec4 rooms;
uniform float hazy;
#endif
#ifdef REGION
uniform vec4 winter; // how far the ground has gone into winter, hoar frost, snow, and how wet it lies: view/season.mjs
#endif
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
#ifdef REGION
  // Where a map ends its shadows fade out over its last few metres, never in a line.
  float rim = smoothstep(.97, .997, max(abs(q.x - .5), abs(q.y - .5)) * 2.);
#endif
  // A texel is finer than a pixel. A wider filter only blurs the shadow.
  float stepSize = SHADOW_STEP / float(textureSize(t, 0).x);
  float v = 0.;
#ifdef REGION
  // Low light throws soft-edged shadows. Four looks a frame, somewhere else each time, average to a wide one.
  float low = smoothstep(.5, .16, sun.z), wa = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + turn);
  q.xy += vec2(cos(wa), sin(wa)) * low * .32 * length(vec2(m[0][0], m[1][0])) * .5 * fract(turn * 7.3 + .1);
#endif
  for (int i = 0; i < 4; i++)
    v += texture(t, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * stepSize, q.z - bias));
#ifdef REGION
  return mix(v * .25, 1., rim);
#endif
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
#ifdef REGION
// The lamps of the streets round about, in one picture seen from above: how much light, and its middle, so walls know which side it comes from. See night.mjs.
uniform sampler2D lampT;
uniform vec4 lampAt; // corner, one over the width
uniform vec3 lampHue;
vec3 lamplight(vec3 p, vec3 n) {
  vec2 q = (p.xy - lampAt.xy) * lampAt.z;
  if (any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.)))) return vec3(0.);
  vec4 l = textureLod(lampT, q, 0.);
  if (l.x < .002) return vec3(0.);
  vec3 to = vec3(l.yz / l.x + lampAt.xy, l.w / l.x) - p;
  return Lx.y * l.x * lampHue * (.22 + .78 * max(0., dot(n, normalize(to)))) * smoothstep(-5., 1., to.z);
}
#endif
#if ONLY == 4
${WATER}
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
#if ONLY == 4
  colour = vec4(water(p, id), 1.);
  return;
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
#ifdef REGION
  bool lobed = !land && (id.w & 0x1000000u) != 0u;
#endif
  vec3 q = p - vec3(0., 0., event > 0 ? floorZ : 0.);
  vec3 materialNormal = n;
#ifndef QUIET
  if (moving) q = originalPoint(q, id.z >> 16, materialNormal);
#endif
#ifdef REGION
  bool unlived = false; vec2 turnR = vec2(1., 0.);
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
#ifdef REGION
    unlived = at.w > 6.28 && at.w < 6.29;
#endif
    vec2 r = at.w == 0. ? vec2(1., 0.) : vec2(cos(at.w), sin(at.w));
#ifdef REGION
    if (at.w > 99.) { ofWhom = at.w - 100.; r = vec2(1., 0.); } // a building: its own number stands here, the same for its light model and its full one, in every place and every game
    turnR = r;
#endif
    q -= at.xyz;
    q.xy = vec2(r.x * q.x + r.y * q.y, r.x * q.y - r.y * q.x);
    materialNormal.xy = vec2(r.x * n.x + r.y * n.y, r.x * n.y - r.y * n.x);
  }
#endif
#ifdef REGION
  if (ofWhom == 0.) ofWhom = float(id.z >> 16);
  stuffPx = 1. / org.z;
  ofTree = fbm(p.x * .16, p.y * .16, 9.);
#endif
#ifdef FACING
  inward = vec3(turnR.x * fwd.x + turnR.y * fwd.y, turnR.x * fwd.y - turnR.y * fwd.x, fwd.z); sunward = vec3(turnR.x * sun.x + turnR.y * sun.y, turnR.x * sun.y - turnR.y * sun.x, sun.z);
#endif
  if (!land) a = shade(m0, m1, m2, q, materialNormal, seed, win);
#ifdef REGION
  if (!land && dot(stuffBump, stuffBump) > 0.) n = normalize(n + vec3(turnR.x * stuffBump.x - turnR.y * stuffBump.y, turnR.y * stuffBump.x + turnR.x * stuffBump.y, stuffBump.z)); // slates, waves, grain, folds and lumps catch the light
#endif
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
#ifdef REGION
  // Snow and hoar frost lie on what faces the sky. On bare twigs only a little holds.
  if (!land && winter.z + winter.y > 0. && type != 15 && type != 16 && type != 30) {
    float lie = smoothstep(.3, .75, n.z), w = fbm(p.x * .5, p.y * .5 + p.z * .3, 41.), grain = noise(p.x * 3.1, p.y * 3.1 + p.z * 2., 43.);
    if (type == 12) lie = smoothstep(.1, .9, n.z) * (a.r > a.g * 1.02 ? .16 : .35 + .5 * seed);
    a = mix(a, vec3(.66, .7, .76), lie * clamp(winter.z * 1.5 - .7 * w - .15 * grain, 0., 1.) * .92);
    a = mix(a, vec3(.5, .55, .6), lie * winter.y * (.25 + .5 * grain));
  }
#endif
  a *= grime(type, type == 15 ? 0. : m1.x + .9 * m2.w, clamp(s + (up - s) * .35 + (1. - up) * .6, 0., 1.));
#ifdef REGION
  // A lobed leaf has the tilt of its crown, so the light fades round it instead of flickering from leaf to leaf.
  float direct, through = 0.;
  // The broad-leaved trees, oak to lime in KIN (leaf.mjs). Bare twigs, blossom, hedges, bushes and conifers keep the light they had.
  bool leafy = lobed && m2.z > .5 && m2.z < 9.5;
  if (lobed) {
    // The crown's own form says where it is dark. So for leaves the shade is asked for a stride outside the skin, past the tree's own nearest ones, which would only strew spots over it. Outside the skin, not only towards the sun: where two crowns touch, that lies within the other, and their flanks darken each other.
    vec3 from = p; if (leafy) from += n * 2.2 + sun * 2.;
    float full = sunlight(from, sun, 0), side = dot(n, sun);
    if (leafy) { direct = full * smoothstep(-.18, 1., side) * mix(1.4, 1.1, smoothstep(.25, .75, sun.z)) * mix(.26, 1., smoothstep(.2, .62, s)); float whose = fract(seed * 64.); a *= mix(.68, 1.26, whose) * mix(vec3(1.05, 1.01, .84), vec3(.95, .985, 1.02), fract(whose * 7.3 + .37)); } // each tree lighter or darker, yellower or bluer
    else direct = full * sat(side * .86 + .2);
    // Against the light the sun comes through the leaves: edges glow.
    through = full * sat(dot(fwd, sun) + .1) * sat(.9 - side);
  } else { direct = sunlight(p, n, type); if ((type == 31 || type == 32) && dot(n, sun) < 0.) direct = .32 * sunlight(p - n * .05, -n, 0); } // cloth lets a little sun through
#else
  float direct = sunlight(p, n, type);
#endif
#ifdef PLANNED
  direct *= lit;
#endif
#ifdef FACING
  if (type == 15) direct *= sunIn;
#endif
#ifdef NEARBY
  if (type == 12) direct *= 1. - min(.6, hidden * .5 * LEAF_DEPTH);
#endif
  vec3 c = a * (direct * Lsun + skyLight(s, n.z) * Lsky);
#ifdef REGION
#if ONLY == 2
  // Leaves in the sun are warm; the shaded side takes the blue of the sky.
  if (leafy) c *= mix(vec3(.86, .97, 1.08), vec3(1.02, 1.02, .92), sat(direct * 1.9) * sat(dot(Lsun, vec3(2.)))); // none of it while neither sun nor moon shines
  c += a * vec3(.62, .54, .16) * through * Lsun;
#endif
#if ONLY == 3
  // Slates, wet setts and iron shine against the light.
  if (type != 15 && direct > 0.) { float h = max(0., dot(n, normalize(sun - fwd))), k = type == 7 ? 1. : type == 4 ? .3 : type == 5 ? .5 : .25; c += k * sat(dot(fwd, sun) * 1.6 + .2) * (.045 + .5 * pow(1. - max(0., -dot(fwd, n)), 5.)) * pow(h, 13.) * 5.5 * direct * Lsun; }
  if (stuffGloss > 0.) c += stuffGloss * (pow(max(0., dot(n, normalize(sun - fwd))), 40.) * 1.1 * direct * Lsun + .07 * s * SKY * Lsky);
  // Lit windows. A pane's number says how late its people stay up; a house nobody lives in stays dark.
#ifdef REGION
  // 1904: paraffin and candles, dim, orange and uneven, more than half of it behind a curtain or a blind. m1.z says whose window it is, see WHO in view/town.mjs; rooms, how many are lit at this hour, see view/sky.mjs.
  // glowing is what the room gives; anybody who draws the depth of a window may move it about, but should leave its sum.
  if (type == 15 && Lx.z > 0. && m1.z > .5 && m1.z < 5.5 && !unlived) {
    float one = floor(seed * 997.), house = floor(ofWhom), warm = h3(floor(seed * 499.), 3., 9.), when = h3(one, house, 5.), share, strength;
    bool upper = q.z > 2.9, works = m1.z > 4.5, inn = m1.z > 3.5 && !works, shop = m1.z > 2.5 && m1.z < 3.5, cloth = h3(one, house, 8.) < (inn ? .4 : .6);
#ifdef FACING
    if (veiled >= 0.) cloth = veiled > .5; // the curtain that is drawn there: window() in facing.mjs
#endif
    if (works) { share = rooms.w; when = h3(floor(q.z / 3.4), house, 5.) * .9 + .1 * when; } // a mill lights a whole floor or none
    else if (inn) share = upper ? max(rooms.y, rooms.z * .3) : rooms.z;
    else share = (shop ? upper ? rooms.y * 1.2 : 0. : upper ? rooms.y : rooms.x) * (m1.z > 1.5 && m1.z < 2.5 ? 1.35 : .55 + .9 * h3(house, 2., 6.));
    if (share > when) {
      vec3 flame = mix(vec3(1., .40, .095), vec3(1., .60, .23), warm);
      strength = cloth ? .30 + .22 * warm : .62 + .6 * warm; if (upper && !inn && warm < .5) strength *= .62; // a candle
      if (inn) strength *= 1.35; if (works) { flame = vec3(1., .84, .48); strength = .62; }
      vec3 glowing = flame * strength * (.45 + 1.1 * noise(q.x * 2.1 + one, q.z * 1.6 + q.y * 2.1, 4.)); if (cloth && !works) glowing *= vec3(1., .8, .66);
      glowing *= GLOWS;
      c += Lx.z * smoothstep(0., .02, share - when) * glowing * mix(2.6, 1., smoothstep(1.5, 8., org.z)); // from far off a window is less than a pixel: the eye still finds it, so it is drawn brighter
    }
  }
#else
  if (type == 15 && Lx.z > 0. && m1.z > 0. && !unlived) {
    float when = h3(floor(seed * 997.), floor(ofWhom), 5.), warm = h3(floor(seed * 499.), 3., 9.);
    c += Lx.z * smoothstep(0., .08, Lx.w - when) * mix(vec3(1., .47, .13), vec3(1., .66, .3), warm) * (.75 + 1.1 * warm * warm) * 1.15 * GLOWS;
  }
#endif
  if (type == 16) c += a * vec3(1., .8, .5) * Lx.y * 4.;
#endif
  if (Lx.y > 0.) c += a * lamplight(p, n);
#endif
#ifdef FACING
  if (type == 15 && m1.y >= 1.) c += pane * gleam * vec3(.42, .54, .7) * Lx.x * (.35 + .65 * s / max(.01, up)); else // glass that knows its size; the rest as ever
#endif
  if (type == 15) c += mirror(fwd, n, p, max(.1, m1.y), s / max(.01, up)) * Lx.x;
#ifdef REGION
  if (pool > 0.) c = c * .55 + (pool + (1. - pool) * pow(1. - abs(dot(fwd, n)), 4.) * .6) * vec3(.2, .3, .46) * Lx.x;
#else
  if (pool > 0.) c += (pool + (1. - pool) * pow(1. - abs(dot(fwd, n)), 4.) * .6) * .8 * vec3(.5, .68, .92) * Lx.x;
#endif
#ifndef QUIET
  c += (a + .01) * firelight(p, n);
#endif
#ifdef REGION
  // A little warm haze, further off. hazy: L.low in view/sky.mjs, and not the height of whatever shines, which jumps from sun to moon.
  { float low = hazy; if (low > 0.) c = mix(c, (Lsun * .16 + Lsky * vec3(.2, .22, .26)), low * .26 * smoothstep(0., 900., dot(p.xy - eye.xy, normalize(fwd.xy)) + 60.)); }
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
// later: leave the noise and shape textures empty until finish() is called, so the shaders can compile side by side
// first.
export function programs(
  g,
  {
    planned = false,
    exactNoise = false,
    fullSeed = false,
    converge = false,
    relief = planned,
    nearby = planned ? 1.8 : 0,
    quiet = false,
    later = false,
    region = false,
    tune = {},
  } = {},
) {
  const gl = g.gl;
  // region: fbm and noise in a picture each, a byte a texel. Many passes read them far apart from pixel to pixel, and
  // what counts then is how much
  // of the picture fits in the card's cache: on an Adreno X1 the winter ground alone took 7 ms longer with four bytes.
  // view/gl.mjs passes the second.
  const smooth = (fmt, levels) => {
    const t = g.tex(1024, 1024, fmt, 0, true, levels);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
    return t;
  };
  const noiseTex = region ? smooth(gl.R8, 6) : smooth(gl.RGBA8),
    grain = region ? (g.grain = smooth(gl.R8)) : null;
  const paint = g.prog(
    SCREEN,
    F +
      SHADE +
      `
    layout(location=0) out vec4 o; ${region ? 'layout(location=1) out vec4 o1;' : ''}
    void main() {
      vec2 p = gl_FragCoord.xy * .125;
      o = vec4(fbm(p.x,p.y,1.), noise(p.x,p.y,0.), 0., 1.);
      ${region ? 'o1 = o.gggg;' : ''}
    }`,
  );
  const firsts = [paint]; // the programs finish() needs
  const draws = [
    () => {
      const f = g.fbo(grain ? [noiseTex, grain] : [noiseTex]);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, 1024, 1024);
      g.quad(paint);
      gl.deleteFramebuffer(f);
      gl.deleteProgram(paint);
      if (region) {
        // smaller copies. Every reader asks for the full size (H in view/gl.mjs), but the Adreno driver reads that
        // twice as fast when these exist
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, noiseTex.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
      }
    },
  ];
  const lookup = exactNoise ? '' : '#define CACHED_NOISE\n';
  const defines =
    lookup +
    (region ? '#define REGION\n' : '') +
    '#define PER_BUILDING_BURN\n' +
    (planned ? '#define PLANNED\n' : '') +
    (planned && relief ? '#define RELIEF\n' : '') +
    (nearby ? `#define NEARBY ${nearby.toFixed(3)}\n#define LEAF_DEPTH ${(tune.leaf ?? 3).toFixed(3)}\n` : '') +
    (fullSeed ? '#define FULL_SEED\n' : '') +
    `#define SHADOW_STEP ${(tune.shadow ?? 0.5).toFixed(3)}\n`;
  relief &&= planned;
  let shapes, tufts;
  if (relief) {
    shapes = { tex: gl.createTexture(), target: gl.TEXTURE_2D };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shapes.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, 512, 512); // repeats, and has smaller copies for far views
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (region) {
      tufts = g.tufts = { tex: gl.createTexture(), target: gl.TEXTURE_2D };
      gl.bindTexture(gl.TEXTURE_2D, tufts.tex);
      gl.texStorage2D(gl.TEXTURE_2D, 10, gl.R8, 512, 512);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } // its red, for TUFTS in relief.mjs
    const draw = g.prog(SCREEN, F + SHAPES);
    firsts.push(draw);
    draws.push(() => {
      const f = g.fbo([shapes]);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, 512, 512);
      g.quad(draw);
      gl.activeTexture(gl.TEXTURE0);
      if (tufts) {
        gl.bindTexture(gl.TEXTURE_2D, tufts.tex);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 512, 512);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.deleteFramebuffer(f);
      gl.deleteProgram(draw);
      gl.bindTexture(gl.TEXTURE_2D, shapes.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
  }
  if (region) {
    const T = (g.cluster = { tex: gl.createTexture(), target: gl.TEXTURE_2D }),
      S = CELL * 4;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, S, S); // the smallest copy still has four texels to a disc
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const draw = g.prog(SCREEN, F + CLUSTERS);
    firsts.push(draw);
    draws.push(() => {
      const f = g.fbo([T]);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, S, S);
      gl.enable(gl.SCISSOR_TEST);
      for (let i = 0; i < 16; i++) {
        gl.scissor((i % 4) * CELL, (i >> 2) * CELL, CELL, CELL);
        g.quad(draw);
        gl.flush();
      }
      /* a disc at a time: one long drawing could be taken for a hung card */ gl.disable(gl.SCISSOR_TEST);
      gl.deleteFramebuffer(f);
      gl.deleteProgram(draw);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
  }
  const ground = extra =>
    g.prog(
      SCREEN,
      F +
        lookup +
        (region ? '#define REGION\n' : '') +
        `#define RELIEF\n#define BLADES ${tune.blades ?? 1}\n` +
        (tune.lean === 0 ? '' : `#define LEAN ${(tune.lean ?? 0.6).toFixed(3)}\n`) +
        extra +
        SHADE +
        (exactNoise ? 'uniform sampler2D noiseTex;\n' : '') +
        GROUND +
        RELIEF +
        PAINT_RELIEF,
    );
  const place = region ? '#define REGION\n' : '';
  // In a region the solid things are two shaders: WALLS for materials below 14 but for roofing, OTHERS for roofs,
  // windows and goods.
  // As one, Direct3D took 13 seconds to get it ready. Which pixel goes where: kind() in SORT. Which code: shade().
  const lit = (only, part = 'OTHERS') =>
    g.prog(
      only ? LAYER : SCREEN,
      F +
        defines +
        `#define ONLY ${only}\n` +
        (quiet ? '#define QUIET\n' : '') +
        (region && only === 3 ? `#define FACING\n#define ${part}\n` : '') +
        SHADE +
        SCORCH +
        GLOW +
        g.VOL +
        (only === 4 ? RELIEF : '') +
        LIGHTING,
    );
  // The card's driver gets several ready at a time, in the order they were asked for. So the four slowest go first:
  // Direct3D takes 3 to 5 seconds over each.
  const slow = region
    ? {
        litWalls: lit(3, 'WALLS'),
        litSolid: lit(3),
        map: ground('#define MAPPING\n#define WHOLE\n'),
        mapColour: ground('#define MAPPING\n#define COLOUR\n'),
      }
    : {};
  const trace =
    relief &&
    g.prog(
      SCREEN,
      F +
        place +
        (region ? '#define TUFTS\n' : '') +
        `#define SUN_STEPS ${tune.sunSteps ?? 2}\n#define STEPS ${(tune.steps ?? 0.8).toFixed(3)}\n#define sat(x) clamp(x, 0., 1.)\nuniform sampler2D noiseTex;\n` +
        RELIEF +
        TRACE,
    );
  const finish = () => {
    for (const draw of draws.splice(0)) draw();
  };
  if (!later) finish();
  return {
    finish,
    firsts,
    trace,
    shapes,
    strokes:
      relief &&
      g.prog(
        SCREEN,
        F +
          place +
          `#define LONG ${(tune.long ?? 4).toFixed(2)}\nuniform sampler2D noiseTex;\n#define sat(x) clamp(x, 0., 1.)\n` +
          RELIEF +
          STROKES,
      ),
    taper: relief && g.prog(SCREEN, F + TAPER),
    map: slow.map || (relief && ground('#define MAPPING\n')),
    ...(region
      ? {
          mapHeight: ground('#define MAPPING\n#define HEIGHT\n'),
          mapColour: slow.mapColour,
          split: g.prog(SCREEN, F + SPLIT),
        }
      : {}),
    noiseTex,
    fixed: planned
      ? g.prog(PLACED(region), visibility(false, true, fullSeed, region))
      : g.prog(BUILDING, visibility(false)),
    bare: region && g.prog(PLACED(true), visibility(false, true, fullSeed, true, true)),
    moving: g.prog(FALL_VERTEX, visibility(true)),
    resolve: g.prog(
      SCREEN,
      F +
        (planned ? '#define PLANNED\n' : '') +
        (converge ? '#define CONVERGE\n' : '') +
        `#define STILL_LIMIT ${(tune.still ?? 2.5).toFixed(3)}\n#define TURN_LIMIT ${(tune.turn ?? 1.25).toFixed(3)}\n#define TURN_KEEP ${(tune.turnKeep ?? 0.7).toFixed(3)}\n` +
        RESOLVE,
    ),
    ground: relief ? ground('') : planned && g.prog(SCREEN, F + lookup + SHADE + GROUND + PAINT),
    kinds: planned && g.prog(SCREEN, F + KINDS),
    shade: planned ? null : lit(0),
    // Ground, leaves and the rest apart, for towns.
    sort: planned && g.prog(SCREEN, F + (relief ? '#define RELIEF\n' : '') + (region ? '#define REGION\n' : '') + SORT),
    litGround: planned && lit(1),
    litLeaves: planned && lit(2),
    litSolid: slow.litSolid || (planned && lit(3)),
    litWalls: slow.litWalls,
    litWater: region && lit(4),
  };
}
