// Foliage as clusters. A leaf triangle in the game of 1904 is a card: round its middle lies a disc with some fifty
// small leaves, needles or bare twigs on it, and the rest is cut
// away. One picture holds sixteen such discs. Its red and green are how each leaf tips, blue is light against dark
// within the cluster, alpha is where there is anything at all.
// From far off the alpha of many thin things averages to a part of one, and a pixel is then kept as often as that part
// says: over some frames that makes a soft edge, and of twigs a haze.
export const CELL = 256; // texels across one disc; four by four of them
export const CLUSTERS = `
out vec4 o;
uint hs(uint h) { h ^= h >> 16; h *= 0x45d9f3bu; h ^= h >> 16; h *= 0x45d9f3bu; return h ^ (h >> 16); }
vec4 rnd(int cell, int i) { uint a = hs(uint(cell) * 7919u + uint(i) * 104729u + 17u), b = hs(a + 77u); return vec4(a & 65535u, a >> 16, b & 65535u, b >> 16) / 65535.; }
float seg(vec2 p, vec2 a, vec2 b, float wa, float wb) { vec2 d = b - a, e = p - a; float t = clamp(dot(e, d) / dot(d, d), 0., 1.); return length(e - d * t) - mix(wa, wb, t); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy) / ${CELL};
  int cell = c.y * 4 + c.x;
  vec2 p = (fract(gl_FragCoord.xy / ${CELL}.) * 2. - 1.) * 1.04;
  float px = 2.08 / ${CELL}.;
  o = vec4(.5, .5, .4, 0.);
  float lobes = 2. + 6.28 * rnd(cell, 901).x; // no disc is round: its edge runs in and out, and thins to single leaves
  #define EDGE(a) (.88 + .07 * sin((a) * 3. + lobes) + .05 * sin((a) * 7. - lobes * 2.))
  if (c.y == 0) { // broad leaves, the later ones on top and lighter
    for (int i = 0; i < 170; i++) {
      vec4 r = rnd(cell, i), q = rnd(cell, i + 300);
      float a = r.x * 6.2832, d = pow(r.y, .66) * .98 * EDGE(a), L = mix(.07, .12, r.z), b = a + (r.w - .5) * 3.4;
      vec2 at = vec2(cos(a), sin(a)) * d, u = vec2(cos(b), sin(b)), e = p - at, l = vec2(dot(e, u), u.x * e.y - u.y * e.x) / L;
      float w = .52 * (1. - l.x * l.x) * (1. - .25 * l.x) - abs(l.y), k = clamp(w * L / px + .5, 0., 1.);
      if (abs(l.x) > 1. || k <= 0.) continue;
      float up = float(i) / 170.;
      vec4 v = vec4((q.xy - .5) * .8 + .5 + vec2(-u.y, u.x) * l.y * .3, (.1 + .72 * up + .24 * q.z) * (1. - .16 * smoothstep(.1, 0., abs(l.y))), 1.);
      o = vec4(mix(o.rgb, v.rgb, k), max(o.a, k));
    }
  } else if (c.y == 1) { // bare twigs: one bough from the top of the disc, forking and forking again, never a fan from one point
    float d = 9., lean = (rnd(cell, 900).x - .5) * .5;
    vec2 A = vec2(lean * .3, .99), B = vec2(lean * .1 + .06, .3), C = vec2(-lean * .5, -.35), D = vec2(-lean, -.93);
    d = min(d, min(seg(p, A, B, .03, .022), min(seg(p, B, C, .022, .013), seg(p, C, D, .013, .005))));
    for (int i = 0; i < 9; i++) {
      vec4 r = rnd(cell, i), q = rnd(cell, i + 60);
      float t = .04 + .9 * (float(i) + r.x * .8) / 9., side = (i & 1) == 0 ? 1. : -1., a = -1.5708 + side * (.42 + .55 * r.y) , L = (.85 - .55 * t) * (.75 + .5 * r.z);
      vec2 f = t < .36 ? mix(A, B, t / .36) : t < .7 ? mix(B, C, (t - .36) / .34) : mix(C, D, (t - .7) / .3), u = vec2(cos(a), sin(a)), m = f + u * L * .5, g = m + normalize(u + vec2(-side * .35 * q.x, -.3 * q.y)) * L * .5;
      d = min(d, min(seg(p, f, m, .015, .010), seg(p, m, g, .010, .004)));
      for (int j = 0; j < 6; j++) {
        vec4 s = rnd(cell, 100 + i * 16 + j);
        float k = .2 + .8 * (float(j) + s.x) / 6., b = a + ((j & 1) == 0 ? 1. : -1.) * (.4 + .5 * s.y);
        vec2 h = k < .5 ? mix(f, m, k * 2.) : mix(m, g, k * 2. - 1.), e = h + vec2(cos(b), sin(b)) * (.1 + .2 * s.z) * (1.25 - .6 * k);
        d = min(d, seg(p, h, e, .0075, .003));
        vec2 o1 = mix(h, e, .5); float w = b + (s.w - .5) * 1.6;
        d = min(d, seg(p, o1, o1 + vec2(cos(w), sin(w)) * .1, .005, .0025));
      }
    }
    o = vec4(.5, .5, .62, clamp(.5 - d / px, 0., 1.) * smoothstep(1.02, .96, length(p)));
  } else if (c.y == 2) { // needles
    for (int i = 0; i < 210; i++) {
      vec4 r = rnd(cell, i), q = rnd(cell, i + 300);
      float a = r.x * 6.2832, d = sqrt(r.y) * .74, b = a + (r.z - .5) * 1.5, L = .16 + .1 * r.w;
      vec2 f = vec2(cos(a), sin(a)) * d;
      float k = clamp(.5 - seg(p, f, f + vec2(cos(b), sin(b)) * L, .026, .010) / px, 0., 1.);
      if (k > 0.) { float up = float(i) / 210.; o = vec4(mix(o.rgb, vec3((q.xy - .5) * .6 + .5, .2 + .65 * up), k), max(o.a, k)); }
    }
  } else { // small leaves in sprays, for hedges, bramble and garden bushes
    for (int i = 0; i < 110; i++) {
      vec4 r = rnd(cell, i), q = rnd(cell, i + 300);
      float a = r.x * 6.2832, d = pow(r.y, .64) * .98 * EDGE(a), L = mix(.075, .12, r.z), b = r.w * 6.2832;
      vec2 u = vec2(cos(b), sin(b)), e = p - vec2(cos(a), sin(a)) * d, l = vec2(dot(e, u), u.x * e.y - u.y * e.x) / L;
      float k = clamp((.66 * (1. - l.x * l.x) - abs(l.y)) * L / px + .5, 0., 1.);
      if (abs(l.x) > 1. || k <= 0.) continue;
      float up = float(i) / 110.;
      o = vec4(mix(o.rgb, vec3((q.xy - .5) * .8 + .5, .24 + .58 * up + .18 * q.z), k), max(o.a, k));
    }
  }
}`;
// For the vertex shader: where on its card a corner lies, and which disc it shows. Solid leaf pieces (hedge cores,
// lumps) have no card.
export const CORNER = `
const vec2 CORNERS[3] = vec2[3](vec2(0., 2.), vec2(-1.7320508, -1.), vec2(1.7320508, -1.));
vec3 cardOf(float s) { int c = int(-s), sort = c >> 12 & 15; float pick = floor(fract(-s * 57.31 + float(c & 4095) * .37) * 4.); if (sort == 0 || sort == 6 || sort == 7) pick += .001 + .49 * (1. - show[sort]); /* how much of the tuft itself is gone, in the part after the point */ return vec3(CORNERS[gl_VertexID % 3], (c & 65536) != 0 || sort == 11 ? -1. : pick + 4. * (sort == 2 ? 1. : sort == 10 ? 2. : sort == 9 || sort == 1 || sort == 3 || sort == 4 || sort == 5 ? 3. : 0.)); }
`;
// For fragments. card: from CORNER. chance: another number from 0 to 1 for every pixel and frame. Where there is no
// leaf the answer's last
// number is below 0, and the caller has to stop there: Direct3D works out the whole shader for a pixel that was thrown
// away, unless it
// returns. All that compares with the pixels next door (the picture, the slopes) stands before the first way out, or
// none is a way out.
export const CUT = `
uniform sampler2D clusterT;
vec4 cluster(vec3 card, float chance) {
  vec2 cell = vec2(mod(floor(card.z), 4.), floor(card.z / 4.)), wide = fwidth(card.xy);
  vec4 t = texture(clusterT, (cell + clamp(card.xy / 2.08 + .5, .01, .99)) * .25);
  // A card seen from its side is a straight line. How far it is turned away shows in how the disc is squeezed on the screen; it thins out before it gets that narrow.
  vec2 dx = dFdx(card.xy), dy = dFdy(card.xy);
  float facing = 2. * abs(dx.x * dy.y - dx.y * dy.x) / max(dot(dx, dx) + dot(dy, dy), 1e-12);
  if (dot(card.xy, card.xy) > 1. || smoothstep(.22, .62, facing) <= fract(chance * 7.13 + .31)) { discard; return vec4(-1.); }
  float span = max(wide.x, wide.y), far = clamp(log2(span * ${CELL / 2}.) * .4, 0., 1.), there;
  if (card.z >= 4.) there = (t.a * mix(1., card.z < 7.5 ? 2.15 : card.z < 11.5 ? 1.45 : 1.16, far) - .5) * mix(4., 1., far) + .5; // twigs, needles, small sprays
  else { // the leaves of broad-leaved trees. The part of card.z after the point says how much of a tuft is gone
    there = (t.a * mix(1., 1.27, far) - .5) * mix(4., 1.15, far) + .5; float gone_ = fract(card.z) * 2.;
    // In spring and autumn a tuft breaks up leaf by leaf: the lower ones, which are the darker in the picture, go first, and what stays is a loose spray.
    if (gone_ > .02 && smoothstep(-.16, .16, t.b - .16 - .62 * gone_) <= fract(chance * 3.71 + .17)) there = -1.;
    // A tuft of a few pixels has no room for single leaves: they would only glitter when the picture moves. The smaller it is, the more alike they are.
    t.rgb = mix(t.rgb, vec3(.5, .5, .6), .5 * smoothstep(9., 3., 1. / max(span, 1e-6)));
  }
  if (clamp(there, 0., 1.) <= chance) { discard; return vec4(-1.); }
  return t;
}
`;
