// Height on top of the ground for the live renderer: tussocks and tall grass,
// brush, rock ledges, loose stones and gentle lumps. None of it is a model.
// A map says how much of each there is and how high, from the same habitat
// rules that colour the ground. For each pixel the view ray is then followed
// down through that layer, and a second, shorter one towards the sun.
export const MAP = 0.25; // metres in one step of the map
const TILE = 16; // metres before the small shapes repeat

// Small shapes, repeating. Red: tussocks. Green: domes of brush. Blue: broken
// rock, flat blocks with cracks between. Alpha: how one clump differs from the next.
export const SHAPES = `
out vec4 o;
uint mixed(uint h) { h ^= h >> 16; h *= 0x45d9f3bu; h ^= h >> 16; h *= 0x45d9f3bu; return h ^ (h >> 16); }
vec3 spot(ivec2 c, int n, uint k) {
  c = (c % n + n) % n;
  uint h = mixed(uint(c.x) + uint(c.y) * 4099u + k * 16777259u);
  return vec3(h & 1023u, (h >> 10) & 1023u, (h >> 20) & 1023u) / 1023.;
}
// Nearest and second nearest spot, and a number for the nearest.
vec4 cells(vec2 p, int n, uint k) {
  vec2 q = p * float(n);
  ivec2 c = ivec2(floor(q));
  vec4 r = vec4(9., 9., 0., 0.);
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    vec3 s = spot(c + ivec2(i, j), n, k);
    vec2 v = vec2(c + ivec2(i, j)) + .5 + (s.xy - .5) * .9 - q;
    float d = length(v);
    if (d < r.x) r = vec4(d, r.x, s.z, fract(s.x * 7.3 + s.y * 3.1)); else r.y = min(r.y, d);
  }
  return r;
}
float wave(vec2 p, int n, uint k) {
  vec2 q = p * float(n), f = fract(q);
  ivec2 c = ivec2(floor(q));
  f = f * f * (3. - 2. * f);
  return mix(mix(spot(c, n, k).x, spot(c + ivec2(1, 0), n, k).x, f.x), mix(spot(c + ivec2(0, 1), n, k).x, spot(c + 1, n, k).x, f.x), f.y);
}
void main() {
  vec2 p = gl_FragCoord.xy / 512.;
  vec2 bent = p + (vec2(wave(p, 24, 1u), wave(p, 24, 2u)) - .5) * .03;
  vec4 big = cells(bent, 19, 3u), small = cells(bent, 41, 4u);
  float leaf = wave(p, 128, 5u) * .6 + wave(p, 64, 6u) * .4;
  float tuft = max((1. - big.x * 1.15) * (.6 + .5 * big.z), (1. - small.x * 1.1) * (.35 + .45 * small.z));
  vec4 bush = cells(bent, 9, 7u), twig = cells(bent, 31, 8u);
  float dome = sqrt(max(0., 1. - bush.x * bush.x * 1.7)) * (.65 + .35 * bush.z);
  vec4 block = cells(bent, 7, 9u), slab = cells(bent * vec2(1., 1.), 16, 11u), chip = cells(bent, 41, 10u);
  float stone = (.15 + .85 * block.z) * smoothstep(.0, .12, block.y - block.x) * .5 + (.1 + .9 * slab.z) * smoothstep(.0, .16, slab.y - slab.x) * .32 + (.2 + .8 * chip.z) * smoothstep(.02, .3, chip.y - chip.x) * .18;
  o = vec4(clamp(tuft * .85 + leaf * .22, 0., 1.), clamp(dome * .62 + (1. - twig.x) * .34 + leaf * .22 - .12, 0., 1.), stone, mix(big.w, bush.w, .5) * .7 + leaf * .3);
}`;

// Added to groundAt() in ground-gl.mjs. It knows the habitat and the distance to walls and roads there.
// cover: height of grass, height of brush, share of rock, and height of the lumps in the ground itself.
export const COVER = `
  { float grade = length(n.xy) / n.z, road = min(C, min(W, P)), shore = sat((bd - 1.8) / 2.4), room = sat((wd - .3) / .9) * sat((road - .1) / .8) * shore;
    float around = .25 * (hgt(p + vec2(3., 0.)) + hgt(p - vec2(3., 0.)) + hgt(p + vec2(0., 3.)) + hgt(p - vec2(0., 3.))) - hgt(p);
    float foot = sat(around * 1.1 - .1), lip = sat(-around * 1.1 - .1), q0 = fbm(x * .07, y * .07, 98.), q1 = fbm(x * .045 + 30., y * .045, 71.), q2 = fbm(x * .16, y * .16, 72.), patchy = sat((q1 - .45) * 6. + (q2 - .5) * 3.);
    float bare = smoothstep(.5, .95, grade + (q0 - .5) * .7 + (q2 - .5) * .5), stones = foot * sat((q2 - .5) * 6.) * .35, tall = 0., brush = 0., lumps = 0.;
    if (k == 0) {
      tall = (.16 + .7 * patchy) * (1. - .3 * drynessOf) + .5 * streamside;
      tall = mix(tall, .22, woodland * .7) * (1. - .85 * trodden);
      brush = 1.7 * sat(scrubland * 1.6 - .5) * sat((fbm(x * .3, y * .3, 28.) - .5) * 5.) + 1.4 * foot * sat((q2 - .5) * 5.);
      bare *= 1. - .9 * sat(streamside * 1.6); stones *= 1. - streamside;
      lumps = 1.;
    } else if (part == 2) { tall = .3 + .4 * patchy; brush = 1.2 * sat((q2 - .53) * 5.); lumps = .6; }
    else if (k == 16) { tall = .14 + .7 * patchy; brush = 1.1 * sat((q2 - .58) * 5.); lumps = .8; }
    else if (k == 19) { tall = .25; brush = .9 * sat((q2 - .42) * 6.); lumps = .3; }
    else if (k == 10) { tall = .07 + .16 * patchy; lumps = .55; }
    else if (k == 11) { tall = .35 * sat((q2 - .5) * 5.); lumps = .3; }
    else if (k == 13 || k == 15) { tall = .22 * sat((dot(A, vec3(-1., 2., -1.)) - .01) * 40.); lumps = .1; }
#ifdef REGION
    brush = 0.; // bushes are plants here, set out one by one: see green.mjs
#endif
    // Grass thins out on rock and hangs over the top of it.
    tall *= 1. - .55 * bare * (1. - lip); brush *= 1. - .8 * bare;
    lumps *= .95 * fbm(x * .15, y * .15, 73.) + .3 * fbm(x * .7, y * .7, 74.);
    cover = hard && bare < .5 ? vec4(0.) : vec4(vec2(tall, brush) * room, max(bare, stones) * sat(wd / .5) * sat(road / .5) * shore, lumps * room); }
`;

// Tall grass beside a bare yard would end in a sheer, ragged wall. Let heights
// climb only so fast from the lowest ground nearby: once across, once up.
export const TAPER = `
uniform sampler2D coverT;
uniform ivec2 along;
uniform float pace; // metres in one step of the map
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), last = textureSize(coverT, 0) - 1;
  o = texelFetch(coverT, c, 0);
  for (int i = -7; i <= 7; i++) {
    vec4 v = texelFetch(coverT, clamp(c + along * i, ivec2(0), last), 0);
    // Grass, brush and lumps. The first two are stored at half height. Rock may be sheer.
    o.rga = min(o.rga, v.rga + float(abs(i)) * pace * vec3(.35, .6, .4));
  }
}`;

export const RELIEF = `
uniform sampler2D coverT, heightT, shapesT;
uniform vec4 mapAt;  // corner of the map, one over its size, steps across
uniform float lod;
const float TOP = 2.3;  // nothing reaches higher above the ground
float base(vec2 p) { return textureLod(heightT, (p - mapAt.xy) * mapAt.z, 0.).r; }
vec4 mapped(vec2 p) { return textureLod(coverT, (p - mapAt.xy) * mapAt.z, 0.) * vec4(2., 2., 1., 1.); }
float strata(vec2 p, float z) { return z * (.8 + .5 * textureLod(noiseTex, p * .0007 + .6, 0.).r) + 5. * textureLod(noiseTex, p * .0011, 0.).r + 1.6 * textureLod(noiseTex, p * .0045, 0.).r; }
// Beds of rock: a ledge, then a steep face. Never below the ground it stands on.
float beds(vec2 p, float z) {
  float s = strata(p, z), a = fract(s / 2.3), b = fract(s / .9 + .3);
  return 1.9 * (smoothstep(.45, .8, a) - a) + .35 * (smoothstep(.4, .8, b) - b) + .95;
}
// Height above the ground of grass, brush and rock. The tracer asks up to 30 times a pixel, so it reads no more than it must:
// TUFTS: red alone, from a picture with one byte a texel, which is quicker than one of four. REGION: there is no brush (see COVER), so its shape is never read.
#ifdef TUFTS
uniform sampler2D tuftT;
#endif
vec3 parts(vec2 p, float z, vec4 m) {
#ifdef TUFTS
  vec2 s = vec2(textureLod(tuftT, p / ${TILE}., lod).r, 0.);
#else
  vec2 s = textureLod(shapesT, p / ${TILE}., lod).rb;
#endif
  float seat = m.b * .55;
  float rock = 0.;
  // A real branch: both sides of ?: are worked out on this chip, and most ground has no rock.
  if (m.b > .01) {
#ifdef TUFTS
    s.y = textureLod(shapesT, p / ${TILE}., lod).b;
#endif
    rock = m.b * (beds(p, z) * .6 + 1.05 * s.y);
  }
#ifdef REGION
  float brush = 0.;
#else
  float brush = m.g * textureLod(shapesT, vec2(p.y, -p.x) / ${TILE * 1.37}, lod).g + (m.g > .02 ? seat : 0.);
#endif
  return vec3(m.r * (.1 + .6 * s.x) + seat, brush, rock) + m.a;
}
float top(vec3 h) { return max(h.x, max(h.y, h.z)); }
float above(vec2 p, float z) { return top(parts(p, z, mapped(p))); }
`;

const POINT = `
uniform usampler2D ident;
uniform vec3 eye, right, vup, fwd, org;
vec3 point(uint z) {
  vec2 uv = org.xy + gl_FragCoord.xy / org.z;
  return eye + right * uv.x + vup * uv.y + fwd * (uintBitsToFloat(z) - .5) * 8000.;
}`;

// First pass: where each view ray meets the layer, how the surface tilts there
// and what light reaches it. The colour comes in a pass of its own, because this
// graphics chip slows down far more from one big shader than from two.
export const TRACE =
  POINT +
  `
uniform vec3 sunward;
uniform float still;
out vec4 o; // tilt, distance back along the ray, open sky and sun in one number
void main() {
  uvec4 id = texelFetch(ident, ivec2(gl_FragCoord.xy), 0);
  if (id.x == 0u) discard;
  bool land = (id.w & 0xffffffu) == 0xffffffu;
  vec3 p = point(id.x);
  // The mesh and the map differ by a few centimetres on steep ground.
  float ground = base(p.xy), fix = land ? p.z - ground : 0., low = max(0., p.z - fix - ground);
  // Grass also hides the foot of a wall, fence or trunk behind it, but no more.
  if (low > .4) discard;
  float down = -fwd.z, far = (TOP - low) / down, most = 0.;
  for (int i = 0; i < 5; i++) { vec4 m = mapped(p.xy - fwd.xy * far * float(i) * .25); most = max(most, max(max(m.r, m.g) + .55 * m.b, m.b * 1.95) + m.a); }
  if (most <= .02) { if (!land) discard; o = vec4(0., 0., 0., 32.9); return; }
  vec3 q = p;
  float lift = 0., zHit = 0., high = 0.;
  bool hit = land, known = false; // known: the ground and the height above it, where the ray ended
  far = max(0., min(TOP, most * 1.1) - low) / down;
  // Start each ray at a slightly different height and let the frames average out.
  float spread = fract(52.9829189 * fract(dot(gl_FragCoord.xy + still * 5.588, vec2(.06711056, .00583715))));
  // Steps about a pixel long: finer ones would not show.
  int steps = int(clamp(far * min(8., org.z * STEPS), 3., 18.));
  float dt = far / float(steps), t = far - dt * spread * .5, was = far;
  for (int i = 0; i <= steps; i++, t -= dt) {
    t = max(t, 0.);
    q = p - fwd * t;
    float z = base(q.xy) + fix;
    float h = above(q.xy, z);
    if (q.z < z + h) {
      float lo = t, hi = was;
      zHit = z; high = h; known = true;
      for (int k = 0; k < 4; k++) { t = (lo + hi) * .5; q = p - fwd * t; z = base(q.xy) + fix; h = above(q.xy, z); if (q.z < z + h) { lo = t; zHit = z; high = h; } else hi = t; }
      lift = lo; hit = true; break;
    }
    was = t;
    if (t == 0.) break;
  }
  if (!hit) discard;
  q = p - fwd * lift;
  // Two neighbours give the tilt.
  float e = max(.14, .7 / org.z), z0 = known ? zHit : base(q.xy) + fix, zx = base(q.xy + vec2(e, 0.)) + fix, zy = base(q.xy + vec2(0., e)) + fix, H = known ? high : above(q.xy, z0);
  float hx = above(q.xy + vec2(e, 0.), zx), hy = above(q.xy + vec2(0., e), zy), open = clamp(1. - .55 * ((hx + hy) * .5 - H) / e, .45, 1.), lit = 1.;
  // Shade from the grass and rock around it. The shadow map only knows the smooth ground.
  float run = max(0., most - H) / max(.2, sunward.z);
  for (int i = 1; i <= SUN_STEPS && run > .05; i++) {
    float t = min(run, 3.) * (float(i) - .5 * float(int(still) & 1)) / float(SUN_STEPS);
    vec3 u = q + sunward * t;
    float zu = base(u.xy) + fix;
    lit = min(lit, 1. - sat((zu + above(u.xy, zu) - u.z) / (.16 * t + .08)));
  }
  o = vec4(vec2(hx - H, hy - H) / e, lift, 1. + floor(open * 31. + .5) + lit * .9);
}`;

// Second pass: the grass itself, stroke by stroke. A stroke has a root, a length
// and a lean, and is drawn if the pixel falls on it. Too few pixels to a metre to
// let them come out of the height layer: packed stems hide all but their tips.
export const STROKES =
  POINT +
  `
uniform sampler2D traced;
uniform float spacing; // metres between roots
out vec4 o; // how far up the stroke, its own shade, 1 where there is one, brush or grass
void main() {
  vec4 T = texelFetch(traced, ivec2(gl_FragCoord.xy), 0);
  if (T.w == 0.) discard;
  vec3 p = point(texelFetch(ident, ivec2(gl_FragCoord.xy), 0).x) - fwd * T.z;
  float longest = spacing * LONG, e = .5, z = base(p.xy);
  vec2 toward = -normalize(fwd.xy), middle = p.xy + toward * longest * .5, rise = vec2(base(p.xy + vec2(e, 0.)) - z, base(p.xy + vec2(0., e)) - z) / e;
  vec4 here = mapped(p.xy), there = mapped(middle);
  if (max(max(here.r, here.g), max(there.r, there.g)) < .1) discard;
  // Neighbours bend the same way, and the way changes slowly across the ground.
  float wind = 6.2832 * 2. * textureLod(noiseTex, p.xy * .0009, 0.).r;
  vec2 bend = vec2(cos(wind), sin(wind)) * .45;
  ivec2 c0 = ivec2(floor(middle / spacing));
  float front = 1e9;
  o = vec4(0.);
  // Ground and height to pixels, worked out once for all the strokes.
  vec2 toX = (right.xy + rise * right.z) * org.z, toY = (vup.xy + rise * vup.z) * org.z, leanX = right.xy * org.z, leanY = vup.xy * .7 * org.z;
  float upX = right.z * org.z, upY = vup.z * org.z;
  // Twice over the strokes that stand near enough. First note which could touch this pixel, all in one go: here a branch costs more than the sums it saves.
  // Then only those few are looked at closely, and the map is asked how tall they are.
#define STROKE(H) uint h = H; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; \
    vec4 r = vec4(h & 255u, (h >> 8) & 255u, (h >> 16) & 255u, h >> 24) / 255.; \
    vec2 root = (vec2(c) + r.xy) * spacing, away = root - p.xy; \
    float x = dot(away, toX), y = dot(away, toY); /* where the root is on screen, in pixels from this one */ \
    vec2 lean = bend + (vec2(r.z, fract(r.w * 7.3 + r.x)) - .5) * .9; \
    float tall = longest * (.6 + .4 * r.w), tx = (dot(lean, leanX) + upX) * tall, ty = (dot(lean, leanY) + upY) * tall; /* as tall as a stroke gets */
  int may = 0;
  uint hy = uint(c0.y - 2) * 668265263u, hx0 = uint(c0.x - 2) * 374761393u;
  for (int j = 0; j < 5; j++, hy += 668265263u) {
    uint hx = hx0;
    for (int i = 0; i < 5; i++, hx += 374761393u) {
      ivec2 c = c0 + ivec2(i, j) - 2;
      STROKE(hx ^ hy)
      // Wherever its height ends up, it crosses this row between these two places.
      float part = max(0., -y) / ty, a = x + tx * part * part, b = x + tx * part;
      if (!(y > .5 || ty < 1. || -y > ty || abs(x) > abs(tx) + 1. || a * b > 0. && min(abs(a), abs(b)) > .76)) may |= 1 << (j * 5 + i);
    }
  }
  for (; may != 0; may &= may - 1) {
    int k = int(log2(float(may & -may)) + .5); // the lowest one noted
    ivec2 c = c0 + ivec2(k % 5, k / 5) - 2;
    STROKE(uint(c.x) * 374761393u ^ uint(c.y) * 668265263u)
    if (y > front) continue;
    vec4 m = mapped(root);
    float size = max(smoothstep(.08, .6, m.r), .7 * smoothstep(.15, .6, m.g)), up = max(0., -y) / max(.01, ty * size);
    if (size < .12 || up > 1. || abs(x + tx * size * up * up) > mix(.75, .4, up)) continue;
    front = y;
    o = vec4(up, fract(r.z * 3.7 + r.y), 1., m.g > .3 ? 1. : 0.);
  }
}`;

export const SPLIT = `
uniform highp usampler2D whole;
layout(location=0) out vec4 a;
layout(location=2) out vec4 tilt;
layout(location=3) out vec4 colour;
layout(location=4) out float bloom;
layout(location=5) out float sorted;
void main() {
  uvec4 w = texelFetch(whole, ivec2(gl_FragCoord.xy), 0);
  a = vec4(w.x & 255u, w.x >> 8 & 255u, w.x >> 16 & 255u, w.x >> 24) / 255.;
  colour = vec4(w.y & 255u, w.y >> 8 & 255u, w.y >> 16 & 255u, w.y >> 24) / 255.;
  tilt = vec4(unpackHalf2x16(w.z), 0., 0.);
  bloom = float(w.w & 255u) / 255.;
  sorted = float(w.w >> 8) / 255.;
}`;

export const PAINT =
  POINT +
  `
uniform sampler2D traced, strokes;
// For a region the stored ground comes from three programs with one output each: WHOLE has everything but the height, packed, and SPLIT takes it apart again;
// HEIGHT and COLOUR have the one thing. Direct3D prepares a program for its first output only. With more it compiles the whole of it again at its first drawing,
// with everything else in the browser waiting, and for this one, the biggest there is, that takes 7 to 12 s.
#if defined(HEIGHT)
layout(location=0) out float height;
#elif defined(COLOUR)
layout(location=0) out vec4 colour;
vec4 a, b, tilt;
float sorted, bloom;
#elif defined(WHOLE)
layout(location=0) out uvec4 whole;
vec4 a, b, tilt, colour;
float sorted, bloom;
uint bytes(vec4 v) { uvec4 q = uvec4(clamp(v, 0., 1.) * 255. + .5); return q.x | q.y << 8 | q.z << 16 | q.w << 24; }
#else
layout(location=0) out vec4 a;
layout(location=1) out vec4 b;
#ifdef MAPPING
layout(location=2) out vec4 tilt;   // of the smooth ground, and how many flowers
#ifdef REGION
layout(location=5) out float sorted;
#endif
layout(location=3) out vec4 colour; // stored as its square root, which keeps dark soil smooth in 8 bits
#else
uniform sampler2D colourT, tiltT;
uniform vec2 colourAt; // corner and size of the stored colours
uniform float colourSize;
#endif
#endif
void main() {
#if defined(HEIGHT)
  height = hgt(mapAt.xy + gl_FragCoord.xy * mapAt.w);
#elif defined(MAPPING)
  vec3 at = vec3(mapAt.xy + gl_FragCoord.xy * mapAt.w, 0.), m;
  float w;
  at.z = hgt(at.xy);
  colour = vec4(sqrt(groundAt(at, m, w)), w * 10.);
#ifdef REGION
  sorted = float(sortOf) / 255.;
#endif
  a = cover * vec4(.5, .5, 1., 1.);
  b = vec4(at.z);
  tilt = vec4(m.xy / m.z, flowering, 0.);
#ifdef WHOLE
  whole = uvec4(bytes(a), bytes(colour), packHalf2x16(tilt.xy), uint(clamp(bloom, 0., 1.) * 255. + .5) | uint(sortOf) << 8);
#endif
#else
  vec4 T = texelFetch(traced, ivec2(gl_FragCoord.xy), 0);
  if (T.w == 0.) discard;
  uvec4 id = texelFetch(ident, ivec2(gl_FragCoord.xy), 0);
  vec3 p = point(id.x), q = p - fwd * T.z, n;
  float pool, open = (floor(T.w) - 1.) / 31., z0 = base(q.xy) + ((id.w & 0xffffffu) == 0xffffffu ? p.z - base(p.xy) : 0.);
  // Colour depends on the place alone, so it is worked out once for the whole
  // view and looked up here. Working it out for every pixel was the dearest pass.
  vec4 kept = textureLod(colourT, (q.xy - colourAt) * colourSize, 0.), lie = textureLod(tiltT, (q.xy - mapAt.xy) * mapAt.z, 0.);
  vec3 c = kept.rgb * kept.rgb;
#ifdef REGION
  c *= tint[sortAt];
  // Close to, turf and hay have a grain of blades and small tufts, lying this way and that; from further off they are one even colour, as the map has them.
  { bool turf = sortAt == 1 || sortAt == 2 || sortAt == 3 || sortAt == 5 || sortAt >= 16 && (sortAt - 16) / 12 >= 3 && (sortAt - 16) / 12 <= 4; float near = turf ? smoothstep(6.5, 13., org.z) : 0.;
    if (near > 0.) { vec2 bent = vec2(textureLod(noiseTex, q.xy * .011 + .21, 0.).r, textureLod(noiseTex, q.yx * .011 + .67, 0.).r) * .09; float u = textureLod(noiseTex, vec2(q.x * 4.6, q.y * 2.7) / 128. + bent, 0.).r - .5, v = textureLod(noiseTex, vec2(q.x * 1.7 + 40., q.y * 1.3) / 128. + bent.yx, 0.).r - .5; c *= max(.5, 1. + near * (.62 * u + .42 * v)); c = mix(c, c * vec3(1.16, 1.05, .74), near * sat(v * 3. + u) * .45); } }
  float puddle = 0.;
  { // The ground in winter. Nothing of it is painted beforehand.
    bool grass = sortAt == 1 || sortAt == 2 || sortAt == 5, way = sortAt == 7, earth = sortAt == 6, field = sortAt >= 16, sward = field && ((sortAt - 16) / 12 == 3 || (sortAt - 16) / 12 == 4), paved = sortAt == 0;
    float cold = winter.x, wet = winter.w, big = 0., mid = 0., fine = 0., l = dot(c, vec3(.3, .59, .11));
    // Read only what is used below. The finest is the dear one: its texels lie far apart from pixel to pixel, so the card's cache is no help. Without frost or snow
    // it counts only where there is mud, or where water could stand if it were at its highest, .95.
    bool lies = winter.y + winter.z > 0., soft = wet > 0. && (grass || sward || way || earth);
    if (lies || soft || cold > 0. && sortAt == 3) big = textureLod(noiseTex, q.xy * .00061 + .13, 0.).r;
    if (lies || soft) mid = textureLod(noiseTex, q.xy * .0047 + .37, 0.).r;
    if (lies || soft && (mid * .7 + big * .3 > .6 || mid * .62 + .95 * .38 > .64)) fine = textureLod(noiseTex, q.xy * .031, 0.).r;
    if (cold > 0. || wet > 0.) {
      // Grass bleaches to straw, in drifts; what beasts keep short goes a dull olive.
      if (grass || sward || sortAt == 3) c = mix(c, vec3(1.62, 1.38, .82) * (l * .82 + .018), cold * (sward ? .5 : sortAt == 5 ? .45 : .8) * sat(.45 + 1.1 * big));
      // Mud where the turf has gone, more of it on tracks, in yards and on worked land.
      float mud = wet * smoothstep(.60, .74, mid * .7 + big * .3) * (grass || sward ? .8 : earth || way ? 1. : 0.);
      c = mix(c, vec3(.082, .06, .04) * (.7 + .6 * fine), mud);
      if (way || earth || field && !sward) c *= 1. - .34 * wet;
      if (paved) c *= 1. - .22 * wet;
      // Water stands in the ruts and hollows.
      float stand = wet * smoothstep(.64, .71, mid * .62 + fine * .38) * (way ? 1. : earth || sward ? .55 : grass ? .3 : 0.);
      if (stand > 0. && lie.x * lie.x + lie.y * lie.y < .03) { c = mix(c, vec3(.05, .05, .045), stand * stand * .9); puddle = .05 * smoothstep(.35, .6, stand); }
    }
    if (winter.y > 0.) c = mix(c, vec3(.52, .57, .62) * (.8 + .4 * fine), winter.y * (way ? .22 : paved ? .25 : .5) * sat(.35 + fine));
    if (winter.z > 0.) { float deep = winter.z * 1.75 - .62 * mid - .42 * big - .2 * fine - (way ? 1.18 : paved ? .95 : earth ? .12 : field && !sward ? .16 : 0.); c = mix(c, vec3(.68, .72, .78) * (.94 + .12 * fine), sat(deep * 2.6) * .95); if (deep > .2) puddle = -1.; }
  }
#endif
  pool = kept.a * .1;
#ifdef REGION
  pool = puddle < 0. ? 0. : max(pool, puddle);
#endif
  flowering = lie.z;
#ifdef REGION
  flowering *= bloomNow;
#endif
  n = pool > .06 ? vec3(0., 0., 1.) : normalize(vec3(lie.xy, 1.));
  vec2 slope = T.xy, incline = n.xy / n.z;
#ifdef LEAN
  // Slopes look flat at their true angle. Light them as if they leaned further.
  n = normalize(vec3(n.xy * (1. + LEAN * sat((n.z - .7) * 5.)), n.z));
#endif
  vec4 m = mapped(q.xy);
  if (max(max(m.r, m.g), max(m.b, m.a)) > .01) {
    vec3 h = parts(q.xy, z0, m);
    vec4 s = textureLod(shapesT, q.xy / ${TILE}., lod);
#define ROUGH textureLod(shapesT, vec2(q.y, -q.x) / ${TILE * 1.37}, lod) // read only where it shows
    float speck = h2(floor(q.x * 5.5), floor(q.y * 5.5 + (q.z - z0) * 5.), 12), grassy = sat(m.r * 2.5), kind = h.z > h.x && h.z > h.y ? 2. : h.y > h.x ? 1. : 0.;
    if (kind == 2.) {
      vec4 s2 = ROUGH;
      float bed = floor(strata(q.xy, z0) / .9 + .3);
      vec3 r = ROCK * (.5 + .6 * s.b + .2 * (h3(bed, 3., 7.) - .5) + .3 * (s.a - .5) + .25 * speck);
      r = mix(r, EARTH, .45 * sat((s2.a - .45) * 3.));
      // Moss and turf settle where the rock is flat enough to hold them.
      r = mix(r, mix(MOSS, MEADOW, s2.a) * (.7 + .4 * speck), sat(1.3 - length(incline - slope) * 1.1) * sat((s2.r - .25) * 4.) * .8);
      c = mix(c, r, sat(m.b * 5.));
      open *= .5 + .5 * sat(s.b * 1.8);
      slope *= .9;
#ifndef REGION
    } else if (kind == 1.) {
      vec4 s2 = ROUGH;
      float up = sat((h.y - m.b * .55) / max(.05, m.g));
      c = mix(c, mix(SCRUB, mix(MOSS, LUSH, s.a), .2 + .7 * s2.a) * (.38 + .5 * up + .5 * speck), .85);
      open *= mix(.25, 1., up);
      slope *= .85;
#endif
    } else {
      // Dark between the stems, pale at the tips.
      c *= mix(1., .5 + .45 * s.r + .15 * speck, grassy);
      c = mix(c, c * vec3(1.3, 1.12, .85), grassy * sat((s.a - .45) * 2.5) * s.r);
      open *= mix(1., .5 + .5 * sat(s.r * 1.4), grassy);
      slope *= .5;
      // Flower heads stand on the tips, a hand wide.
      if (flowering > .05 && speck > 1. - .16 * flowering * sat(s.r * 1.6)) c = mix(c, GS[9 + (int(floor(fbm(q.x * .02, q.y * .02, 31.) * 3.99 + s.a * 1.2)) & 3)], .6);
    }
    slope *= min(1., 2.6 / max(.001, length(slope)));
    if (pool < .01) n = normalize(vec3(n.xy / n.z - slope, 1.));
  }
#if BLADES
  vec4 k = texelFetch(strokes, ivec2(gl_FragCoord.xy), 0);
  if (k.b > .5 && pool < .01) {
    // At the edge a stroke hangs over ground that is not grass.
    vec3 g = mix(mix(LUSH, MEADOW, .5) * .8, c, sat(m.r * 6.));
    if (k.a > .5) g = mix(SCRUB, mix(MOSS, LUSH, k.g), .65) * .8;
    g *= mix(.62, 1.5, k.r) * (.75 + .5 * k.g);
    c = mix(g, g * vec3(1.22, 1.08, .8), sat(k.r * 1.3 - .3) * sat(k.g * 1.6 - .5) * (1. - k.a));
    open = mix(open * .7, 1., k.r);
  }
#endif
  a = vec4(c, pool);
  b = vec4(n.xy, T.z, 1. + floor(max(open, .22) * 31. + .5) + fract(T.w));
#endif
}`;
