// shade.mjs ported to GLSL, line for line, plus the shared lighting model.
import { PAVING, LOOSE } from './shade.mjs';
import { STUFF, UNPACK } from './stuff.mjs';
import { FACING } from './facing.mjs';
export const TYPES = [
  'plain',
  'brick',
  'stone',
  'clap',
  'shingle',
  'corr',
  'conc',
  'tar',
  'walk',
  'road',
  'grass',
  'dirt',
  'leaf',
  'wood',
  'sign',
  'glass',
  'lit',
  'none',
  'ground',
  'mud',
  'macadam',
  'setts',
  'cobbles',
  'paviour',
  'flags',
  'planks',
  'cinder',
  'earth',
  'soil',
  'bleach',
  'water',
  'canvas',
  'cloth',
  'bark',
  'wicker',
  'hide',
  'heap',
  'rough',
  'pots',
];
export const SHADE = `
float h3(float x, float y, float z) { uint h = uint(int(x)) * 374761393u ^ uint(int(y)) * 668265263u ^ uint(int(z)) * ${(2147483647 ^ 0x5bd1e995) >>> 0}u; h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 15)) * 0x85ebca6bu; return float(h ^ (h >> 16)) / 4294967296.0; }
#ifdef CACHED_NOISE
uniform sampler2D noiseTex;
float fbm(float x, float y, float z) { return texture(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128.).r; }
float noise(float x, float y, float z) { return texture(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128.).g; }
#else
float noise(float x, float y, float z) { vec3 p = vec3(x, y, z), f = floor(p), w = fract(p); w = w * w * (3. - 2. * w);
  return mix(mix(mix(h3(f.x, f.y, f.z), h3(f.x + 1., f.y, f.z), w.x), mix(h3(f.x, f.y + 1., f.z), h3(f.x + 1., f.y + 1., f.z), w.x), w.y), mix(mix(h3(f.x, f.y, f.z + 1.), h3(f.x + 1., f.y, f.z + 1.), w.x), mix(h3(f.x, f.y + 1., f.z + 1.), h3(f.x + 1., f.y + 1., f.z + 1.), w.x), w.y), w.z); }
float fbm(float x, float y, float z) { return .5 * noise(x, y, z) + .3 * noise(x * 2.1, y * 2.1, z * 2.1) + .2 * noise(x * 4.3, y * 4.3, z * 4.3); }
#endif
#define sat(x) clamp(x, 0., 1.)
float drip(float u, float z, float top, float wet) { float d = max(0., top + .25 - z), leak = sat((noise(u * .16 + 40., top * .7, 26.) - .66 + .34 * wet) * 11.); if (leak <= 0.) return 0.; float a = sat((.25 + 1.1 * noise(u * 1.4, top, 27.) - d) * 3.) * .8, x = u + (noise(u * .7, z * .55, 28.) - .5) * .4, T = floor(top);
  for (int i = 0; i < 2; i++) { float w = i > 0 ? .95 : 2.3, c = floor(x / w), h = h3(c, float(31 + i), T), L = (i > 0 ? 4. + 12. * h * h : 2.2 + 7. * h) * (.3 + .7 * wet) * (.45 + .55 * leak) * clamp(top / 13., .75, 2.2), q = 1. - d / L; if (q <= 0. || h3(c, float(41 + i), T) > .25 + .4 * wet) continue; a = max(a, sat(((i > 0 ? .34 : .85) * pow(q, .6) - abs(x - (c + .5) * w)) * 5.) * (.78 + .22 * q)); }
  return a * leak * min(1., .25 + wet * 1.5); }
// Ground of about 1900: laid() in shade.mjs. PV: one stone across and along, its joint, how much stones differ. LS: loose ground.
const vec4 PV[5] = vec4[5](${[21, 22, 23, 24, 25].map(i => `vec4(${[...PAVING[i].size, PAVING[i].joint, PAVING[i].tone].map(v => v.toFixed(4)).join(', ')})`).join(', ')}); const vec3 LS[11] = vec3[11](${Array.from({ length: 11 }, (_, i) => `vec3(${(LOOSE[19 + i] || [0, 0, 0]).map(v => v.toFixed(4)).join(', ')})`).join(', ')});
float laid(int T, inout vec3 c, float a, float b, float f) { float s = h3(floor(a * 7.), floor(b * 7.), 73.) - .5;
  if (T > 20 && T < 26) { vec4 P = PV[T - 21]; float row = floor(b / P.y), q = a / P.x + (T > 23 ? h3(row, 5., 74.) : mod(row, 2.) * .5), col = floor(q), t = h3(col, row, 75.), e = fract(q), d = fract(b / P.y), gap = T == 22 ? .2 - .05 * t - length((vec2(e, d) - .5) * P.xy) : min(min(e, 1. - e) * P.x, min(d, 1. - d) * P.y), j = sat(1.4 - gap / P.z), w = (h3(col, row, 76.) - .5) * .16; c.r *= 1. + w; c.b *= 1. - w; c = mix(c, vec3(.06, .05, .038), j * (T == 25 ? .85 : .62)); return 1. + P.w * (t - .5) + .5 * (f - .5) + .1 * s; }
  if (T == 26 && s > .4) c = mix(c, vec3(.2, .085, .05), .6);
  if (T == 29) { float q = b / 2.4, row = floor(q), p = a / 13. + h3(row, 3., 77.), x = abs(fract(q) - .5); if (x < .23 && fract(p) < .93 && h3(floor(p), row, 78.) < .62) { c = mix(c, vec3(.68, .66, .6), .9); return .9 + .16 * f + .05 * s - (x > .21 ? .2 : 0.); } }
  vec3 L = LS[T - 19]; return L.x + L.y * f + L.z * s; }
${STUFF}
${UNPACK}
float stuffPx = .05; // metres to a pixel
// m0 = colour, type; m1 = age, reflectivity, occupancy, base height; m2 = ivy, soot, dry (ruin for shingles), years
#ifdef REGION
uniform vec4 turnTo[20]; // by kind of plant: what its leaves turn to, and how far they have: see view/season.mjs
uniform vec3 green;      // fresh in spring, tired by August
float ofTree = .5;       // whole trees turn sooner or later than their neighbours
float ofWhom = 0.; // the number of the building a piece belongs to, so that no two roofs age alike
#endif
${FACING}
vec3 shade(vec4 m0, vec4 m1, vec4 m2, vec3 p, vec3 n, float seed, out float win) {
  vec3 c = m0.rgb; int T = int(m0.w + .5); win = 0.; bool wall = abs(n.z) < .5, nx = abs(n.x) > .01; float u = wall && n.x * n.x > 1e-4 && n.y * n.y > 1e-4 ? p.y * n.x - p.x * n.y : abs(n.x) > abs(n.y) ? p.y : p.x, z = p.z - m1.w, k = 1.;
  stuffBump = vec3(0.); stuffGloss = 0.;
#ifndef WALLS // a region's walls and its other solid things are two shaders: lit() in orbit-shaders.mjs
  if (T > 30) return min(stuff(T, c, m2.x > 0. ? unpacked(m2.x) : c, m2.y, m2.z, m1.y, m2.w > 0. ? vec3(cos(m2.w - 1.) * cos(m1.z), sin(m2.w - 1.) * cos(m1.z), sin(m1.z)) : vec3(0.), seed, m1.x, p - vec3(0., 0., m1.w * float(T == 38)), n, stuffPx), .95);
#endif
#ifdef FACING
#ifdef OTHERS
  if (T == 4 || T == 5) { // roofs, and walls hung with the same: facing.mjs
    load = T == 4 ? m1.y : 0.; if (T == 4) slates(c, p, n, m1.x, m2.w, m2.z); else { if (m1.z > 15.5) { bentIron(c, p, n, m1.y, m2.x, vec2(m1.w, m2.y), seed, m1.x, m2.w); return min(c, .95); } iron(c, p, n, m1.x, m2.w); }
    if (wall) { c *= 1. - .4 * m1.x * exp(-max(0., z) / 1.2); if (seed > 1.) { float wet = sat((m1.x - .32) * 1.5 + .14 * m2.w); if (wet > 0.) c = mix(c, vec3(.007, .0065, .006), min(.97, 1.15 * drip(u, p.z, seed, wet))); } if (m2.y > 0.) c *= 1. - vec3(.88, .9, .9) * sat((fbm(u * .5, p.z * .3, 41.) + m2.y * .6 - .72) * 5.); }
    return min(c, .95);
  }
  if (T == 15 && m1.y >= 1.) { win = 1.; window(c, m1, m2, p, n, seed); return c; }
#else
  // facing.mjs. skin: what a wall is finished with, or what is marked on it. Then the numbers for ivy and soot are the corner of the mark instead.
  int skin = T < 14 ? int(floor(m1.z)) : 0; bool mark = skin > 7, eaves = T < 14 && fract(m1.z) > .1; vec4 spot = vec4(m2.xy, m1.w, m2.z); float tallness = m1.y, own = h3(ofWhom, 7., 109.); if (mark) { m2.xyz = vec3(0.); z = p.z; }
  if (skin == 5) { vec3 Q = normalize(vec3(-n.y, n.x, 0.) + vec3(1e-5, 0., 0.)); doorway(c, vec2(dot(p.xy - m2.xy, Q.xy), z), vec2(m2.z, tallness), Q, span(Q, n), span(vec3(0., 0., 1.), n), h3(floor(m2.x * 9.), floor(m2.y * 9.), 200.), m1.x); return min(c, .95); }
  bool mine = T == 2 || T == 3 || T == 13 || T == 0 && (skin == 2 || mark);
  // Marks and dirt stand once, at the end, for all these walls: written out twice they doubled the time Direct3D needs.
  bool brick = T == 1 && wall; vec3 Q = normalize(vec3(-n.y, n.x, 0.) + (mine ? vec3(1e-5, 0., 0.) : vec3(0.))), R = mine ? cross(n, Q) : vec3(0., 0., 1.); float s = dot(p, Q), fu = span(Q, n), fv = span(R, n);
  if (mine) {
    if (T == 2) { rubble(c, s, wall ? z : dot(p, R), Q, R, fu, fv, own, m1.x, m2.w); if (!wall) c = mix(c, vec3(.13, .135, .1), m2.w * sat((fbm(p.x * .8, p.y * .8, 23.) - .35) * 3.) * .5); } else if (T == 3) boarded(c, s, z, Q, n, fu, fv, own, m1.x, m2.w); else if (T == 13) planked(c, s, z, Q, fu, own, seed, m1.x); else rendered(c, s, z, Q, n, fu, fv, own, m1.x, m2.w);
  } else {
#endif
#endif
  if (T == 15) { float v = h3(floor(seed * 9973.), 7., 3.); if (v > .72) c = mix(c, vec3(.42, .38, .3), .5); else k = .55 + v * .9; win = 1.; return c * k; }
  if (T == 1) { float row = floor(z / .24), q = floor(u / .5 + mod(row, 2.) * .5); k = .78 + .44 * h3(q, row, 1.); if (h3(q, row, 9.) > .93) k *= .62; if (fract(z / .24) < .2 && wall) c = mix(c, vec3(.4, .37, .33), .22); }
  else if (T == 2) { float row = floor(z / .75), f = u / 1.5 + mod(row, 2.) * .5; k = .88 + .24 * h3(floor(f), row, 2.); if (wall && (fract(z / .75) < .13 || fract(f) < .07)) k *= .7; }
  else if (T == 3) k = .82 + .28 * fract(z / .34) + .08 * h3(0., floor(z / .34), 4.);
  else if (T == 4) { float row = floor(z / .3); k = .66 + .6 * h3(floor(u / .45 + mod(row, 2.) * .5), row, 5.); if (fract(z / .3) < .2) k *= .72; }
  else if (T == 5) k = .8 + .32 * (fract(u / .8) < .5 ? 1. : 0.) + .1 * h3(floor(u / 3.), floor(z / 4.), 6.);
  else if (T == 6) { k = .9 + .2 * fbm(p.x * .6, p.y * .6, p.z * .6); if (wall && fract(z / 3.5) < .03) k *= .75; }
  else if (T == 7) { k = .8 + .22 * h3(floor(p.x / 3.2), floor(p.y / 4.4), 7.) + .4 * (fbm(p.x * .35, p.y * .35, 2.) - .5); if (fract(p.x / 3.2) < .06 || fract(p.y / 4.4) < .045) k *= .72; if (fbm(p.x * .22 + 40., p.y * .22, 5.) > .62) k *= .72; k += .14 * (h3(floor(p.x * 7.), floor(p.y * 7.), 8.) - .5); }
  else if (T == 8) { k = .84 + .16 * h3(floor(p.x / 1.6), floor(p.y / 1.6), 3.) + .2 * (fbm(p.x * .5, p.y * .5, 1.) - .5); if (fract(p.x / 1.6) < .1 || fract(p.y / 1.6) < .1) k *= .8; }
  else if (T == 9) k = .82 + .5 * (fbm(p.x * .4, p.y * .4, 1.) - .35) + .3 * (h3(floor(p.x * 6.), floor(p.y * 6.), 1.) - .5);
  else if (T == 10) { k = .45 + .8 * fbm(p.x * .3, p.y * .3, 3.) + .55 * (h3(floor(p.x * 5.), floor(p.y * 5.), 2.) - .4); float dry = sat((fbm(p.x * .16, p.y * .16, 9.) - .5) * 4. + m2.z); c.r = mix(c.r, c.r * 2.3, dry * .5); c.g = mix(c.g, c.g * 1.25, dry * .5); }
  else if (T == 11) k = .7 + .6 * fbm(p.x * .7, p.y * .7, 4.) + .25 * (h3(floor(p.x * 5.), floor(p.y * 5.), 5.) - .5);
  else if (T == 12) { k = .5 + seed;
#ifndef REGION
    c.r *= .8 + .5 * h3(floor(seed * 999.), 1., 1.);
#else
    // Colour changes from bough to bough and not from leaf to leaf.
    float bough = fbm(p.x * .42 + ofWhom * .37, p.y * .42 + p.z * .5, 12.);
    k = .3 + 1.35 * seed; c *= vec3(.86 + .34 * bough, .92 + .16 * bough, .95);
    int kin = int(m2.z + .5);
    vec4 to = turnTo[kin];
    if (kin != 12 && c.g > c.r * .92) c *= green;
    if (to.w > 0. && (kin > 0 || c.g > c.r)) { float own = sat(bough * 1.5 - .25); if (kin > 0 && kin < 10) { float spray = noise(p.x * 1.9 + ofWhom, p.y * 1.9 + p.z * 1.3, 14.); to.rgb *= mix(vec3(.62, .48, .5), vec3(1.12, 1.16, 1.), smoothstep(.25, .72, spray)); own = sat(own * .6 + .7 * spray - .1); } /* on one tree some sprays are still green, others ochre, others brown */ c = mix(c, to.rgb * (.7 + .6 * own) * (kin > 0 && kin < 10 ? .72 : 1.) /* the light falls fuller on a tree's leaves than on a bush's */, sat(to.w * 2.1 - .45 * own - .8 * sat(ofTree * 2. - .5)) * (kin == 0 ? .6 : 1.)); }
#endif
  }
  else if (T == 13) k = .75 + .4 * h3(floor(u / .22), floor(seed * 99.), 2.);
  else if (T == 14) { float w = fract(z / .9); if (wall && w > .3 && w < .72 && fract(u / 1.1) < .72 && h3(floor(u / .37), 3., floor(seed * 99.)) > .25) c = mix(c, vec3(.9, .86, .7), .85); }
  else if (T > 18 && T < 30) { vec2 q = wall ? vec2(u, z) : p.xy; k = laid(T, c, q.x, q.y, fbm(q.x * .5, q.y * .5, 71.)); }
  else k = 1. + .16 * (fbm(p.x * .8, p.y * .8, p.z * .8) - .5);
  if (T == 4) { float gone = sat((m1.x - .4) / .6) * .5 + m2.z * .5; if (gone > 0.) { float v = n.z > .5 ? (abs(n.x) > abs(n.y) ? p.x : p.y) : z, row = floor(v / .32), q0 = floor(u / .45 + mod(row, 2.) * .5), q = .8 * fbm(q0 * .13 + (n.x > .1 ? 50. : 0.), row * .1 + (n.y > .1 ? 50. : 0.), 61.) + .2 * h3(q0, row, 62.), t = .2 + .48 * gone;
      if (q < t) { float bare = sat((t - q - .035) * 40.), b = h3(floor(v / .24), floor(u / 2.4), 63.), f = fract(v / .24) < .22 ? .45 : 1.; c = mix(vec3(.03, .027, .025), vec3(.3, .235, .165) * (.6 + .6 * b) * f, bare); k = 1.; } } }
  float old = m2.w; if (old > 0. && T != 10 && T != 12 && T != 14) { float br = floor(z / .24), w = h3(floor(u / .5 + mod(br, 2.) * .5), br, 12.), y = (c.r + c.g + c.b) / 3.;
    if (wall && T >= 1 && T <= 3) { float row = floor(z / 1.7), q = h3(floor(u / 2.3 + mod(row, 2.) * .4), row, 14.); c = mix(c, y * vec3(1.12, .98, .62), .42 * old);
      if (w > 1. - .12 * old) k *= 1.3; else if (w < .1 * old) k *= .66; if (q > 1. - .16 * old) { k *= 1.2; c = mix(c, vec3(.36, .31, .26), .16); } else if (q < .1 * old) k *= .8; k *= 1. - .12 * old + old * .7 * (fbm(u * .22, z * .2, 15.) - .5); }
    else if (T == 7) { float q = h3(floor(p.x / 2.6), floor(p.y / 3.3), 16.); if (q > 1. - .2 * old) k *= .62; else if (q < .16 * old) k *= 1.28; k *= 1. - .1 * old + old * .8 * (fbm(p.x * .14, p.y * .14, 19.) - .5); }
    else if (T == 4) { float q = h3(floor(u / .9), floor(floor(z / .3) / 2.), 16.); if (q > 1. - .14 * old) k *= 1.4; else if (q < .14 * old) k *= .68; c = mix(c, vec3(.1, .12, .05), sat((fbm(p.x * .5, p.y * .5, 17.) - .5) * 5.) * .5 * old); }
    if (T == 0 || T == 2) { float w = 1. - pow(1. - old, 5.); if (n.z > .4) { float f = sat((fbm(p.x * .8, p.y * .8, 23.) - .4) * 3.2), q = h3(floor(p.x / 1.3), floor(p.y / 1.3), 24.); k *= 1. - .4 * w + w * .3 * (q - .5); c = mix(c, vec3(.15, .14, .11), w * (.24 + .5 * f)); }
      else if (T == 0) { c.g *= 1. - .03 * old; c.b *= 1. - .14 * old; k *= 1. - .34 * w + w * .4 * (fbm(p.x * .5 + p.y * .5, p.z * .4, 18.) - .5); k *= 1. - .45 * w * sat((noise(u * 1.9, p.z * .16, 25.) - .5) * 3.); } } }
  float age = m1.x; if (age > .5 && T != 10 && T != 12) { float y = (c.r + c.g + c.b) / 3.; c = mix(c, y * vec3(1.02, .98, .9), (age - .5) * .7); k *= 1. - (age - .5) * .24; }
  if (age > 0. && T != 12 && T != 10 && T != 9) {
    if (wall) { float st = noise(u * 2.6, p.z * .11, nx ? 8. : 3.) * noise(u * .5 + 9., p.z * .06, 1.); k *= 1. - sat((st - .3 + age * .22) * 3.) * (seed > 1. ? .42 : .8) * age; k *= 1. - .5 * age * exp(-max(0., z) / 1.4);
      if (age > .6) c = mix(c, vec3(.2, .17, .14), sat((fbm(u * 1.4, p.z * 1.1, 11.) - .57) * 9.) * (age - .6) * 2.); if (T == 5) c = mix(c, vec3(.2, .075, .03), sat((fbm(u * .8, p.z * .25, 21.) - .62 + age * .24) * 5.) * .8); }
    else { k *= 1. - age * .62 * sat((fbm(p.x * .42, p.y * .42, 13.) - .4) * 4.); k *= 1. - age * .3 * sat((noise(p.x * 1.7, p.y * .25, 17.) - .55) * 4.); if (T == 5) c = mix(c, vec3(.2, .075, .03), sat((fbm(p.x * .4, p.y * .4, 21.) - .62 + age * .24) * 5.) * .8); } }
  c *= k; if (wall && seed > 1. && (T <= 3 || T == 5 || T == 6)) { float wet = sat((age - .32) * 1.5 + .14 * old); if (wet > 0.) c = mix(c, vec3(.007, .0065, .006), min(.97, 1.15 * drip(u, p.z, seed, wet))); }
  if (m2.x > 0. && wall) { float l = .4 + h3(floor(u * 4.), floor(p.z * 4.), 1.); c = mix(c, vec3(.045, .1, .02) * l, sat((fbm(u * .7, p.z * .5, 31.) + m2.x * .75 - z * .055 - .62) * 7.)); }
  if (m2.y > 0. && wall) c *= 1. - vec3(.88, .9, .9) * sat((fbm(u * .5, p.z * .3, 41.) + m2.y * .6 - .72) * 5.);
#ifdef WALLS
  if (T == 0 && (skin == 3 || skin == 4 || skin == 6)) { vec3 Q = normalize(vec3(-n.y, n.x, 0.) + vec3(1e-5, 0., 0.)), R = cross(n, Q); finished(c, skin, vec2(dot(p, Q), dot(p, R)), Q, R, span(Q, n), span(R, n), own, m1.x, m2.w, n.z > .5); }
  }
  if (mark && (mine || brick)) marked(c, skin, vec2(dot(p.xy - spot.xy, Q.xy), p.z - spot.z), vec2(spot.w, tallness), s, z, Q, n, fu, fv, h3(floor(spot.x * 9.), floor(spot.y * 9. + spot.z * 31.), 200.));
  if (mine) {
    if (wall) { graded(c, s, z, n, eaves ? max(.001, seed - p.z) : 0., own, m1.x, m2.w, 1.); if (m1.x > .5) c *= 1. - (m1.x - .5) * .3; }
    if (wall) { if (seed > 1. && T != 13) { float wet = sat((m1.x - .32) * 1.5 + .14 * m2.w); if (wet > 0.) c = mix(c, vec3(.007, .0065, .006), min(.97, 1.15 * drip(s, p.z, seed, wet))); }
      if (m2.x > 0.) { float l = .4 + h3(floor(s * 4.), floor(p.z * 4.), 1.); c = mix(c, vec3(.045, .1, .02) * mix(l, .9, sat(stuffPx * 6.)), sat((fbm(s * .7, p.z * .5, 31.) + m2.x * .75 - z * .055 - .62) * 7.)); } if (m2.y > 0.) c *= 1. - vec3(.88, .9, .9) * sat((fbm(s * .5, p.z * .3, 41.) + m2.y * .6 - .72) * 5.); }
  } else if (brick) graded(c, s, z, n, eaves ? max(.001, seed - p.z) : 0., own, m1.x, m2.w, .6);
#endif
  return min(c, .95);
}
// Sky light from S = share of sky seen. Blocked and below-horizon directions use one fitted colour each, standing in for traced bounces.
uniform vec3 BLK, GND;
const vec3 SKY = vec3(.62, .72, 1.);
vec3 skyLight(float S, float nz) { float up = (1. + nz) * .5; S = clamp(S, 0., up); return S * SKY + (up - S) * BLK + (1. - up) * GND; }
vec3 mirror(vec3 f, vec3 n, vec3 p, float refl, float open) { float d = 2. * dot(f, n), F = refl + (1. - refl) * pow(1. - abs(d * .5), 4.) * .6, q = mix(.3, .42 + p.z * .012 + fbm((p.x + p.y) * .05, p.z * .045, 3.) * .9, open); return F * q * vec3(.5, .68, .92); }
float sunN(int T, float nl) { return T == 12 ? abs(nl) * .5 + .32 : nl; }
// The newer materials (stuff.mjs) keep the way their grain runs where walls keep their years, so what comes in as age may be anything up to 7: without a limit boards lying at some angles turned black.
float grime(int T, float age, float open) { if (T > 30) age = min(age, 1.3); return T == 12 ? 1. : 1. - .38 * age * (1. - open); }
`;
// Fire damage. burn: where it started and how far it has reached, in the building's own coordinates. It climbs fast and
// creeps down slowly.
export const SCORCH = `
#ifdef PER_BUILDING_BURN
vec4 burn;
#else
uniform vec4 burn;
#endif
float charred(vec3 p) { if (burn.w <= 0.) return 0.; vec3 d = p - burn.xyz; d.z *= d.z > 0. ? .5 : 1.5; return sat((burn.w - length(d) + (fbm(p.x * .3 + p.y * .23, p.z * .22, 51.) - .5) * 9.) / 4.); }
void scorch(inout vec3 a, inout float win, inout int T, vec3 p, vec3 n) { float k = charred(p); if (k <= 0.) return; float u = abs(n.x) > abs(n.y) ? p.y : p.x, up = abs(n.z) < .5 ? noise(u * 1.3, p.z * .13, 52.) : fbm(p.x * .5, p.y * .5, 53.), s = sat(k * 1.35 - 1.3 + up * 1.35), g = dot(a, vec3(.34));
  if (T == 15) { if (k > .25) { a = vec3(.012, .01, .009); win = 0.; T = 0; } return; } a = mix(a, vec3(.10, .062, .036) * (.4 + g * 1.4), min(.75, k)); a = mix(a, vec3(.017, .015, .014) + g * .07, s * .9); }
`;
// Rough colour of the light from above when a share s of the sky is open: used to pack pictures.
export const SKYTINT = 'vec3 skyTint(float s) { return mix(vec3(.168, .152, .148), vec3(.62, .72, 1.), s); }\n';
// One pixel in 64 bits: depth 16, coverage 3, window share 2, window number 4, open sky 6, sun 7, colour 21, reflection
// 5. Follows join() in gpu.mjs.
export const SQUEEZE = `uniform vec2 zr; out uvec2 o; const vec3 GLASS = vec3(.5, .68, .92); uint q(float v, float n) { return uint(clamp(v, 0., 1.) * n + .5); }
void main() { o = uvec2(0u); if (!join() || p0.w < .04) return; uint sk = q(p3.w, 63.); vec3 a = p0.rgb / p0.w, b = p1.rgb / p0.w; uvec3 k = uvec3(clamp(sqrt(clamp(b / skyTint(float(sk) / 63.), 0., 1.)) * 127. + .5, 0., 127.)); vec3 C = vec3(k) / 127.; C *= C; uint s = q(sqrt(dot(a, C) / max(dot(C, C), 1e-6)), 127.), r = q(sqrt(dot(p2.rgb / p0.w, GLASS) / dot(GLASS, GLASS)), 31.);
  o.x = q((p4 - zr.x) / zr.y, 65535.) | max(1u, q(p0.w, 7.)) << 16 | q(p1.w / p0.w, 3.) << 19 | q(p2.w, 15.) << 21 | sk << 25 | (s & 1u) << 31; o.y = k.r | k.g << 7 | k.b << 14 | r << 21 | (s >> 1) << 26; }`;
