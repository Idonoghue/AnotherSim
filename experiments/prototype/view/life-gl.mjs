// Draws many small moving models over the finished picture. It knows nothing of who they are: life/ says that, every
// frame.
//   const m = new Movers(g, fill);  stage.movers = m;   fill({ stage, town, curr, cam, sun }, m) calls m.add(kind, ...)
//   for everybody in view.
// How: everything goes into a small picture of its own, 2 samples a pixel, which is then laid over F.rgb. Nothing here
// is averaged over frames, so without the samples small figures would crawl and flicker.
// One draw for each kind, twice: first the model pressed flat on the ground along the sun, which is its shadow, then
// the model. The shadows are written, not blended, so two that cross are no darker than one.
// Light is the picture's own: the same sun map, sky volume and colours as LIGHTING in buildings/orbit-shaders.mjs. A
// mover is hidden where depthT says that something stands nearer.
import { LIGHT } from '../../buildings/light.mjs';
import { dull } from '../kits/land-lines.mjs';
import { make, KINDS, BYTES, LIMBS } from '../life/models.mjs';
const V = '#version 300 es\nprecision highp float; precision highp int;\n',
  F = V + 'precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler3D;\n',
  STEP = 12; // STEP: numbers in an instance
// pixels a metre from which the full models are drawn, and the light ones. Further off than that, and for shadows, the
// coarse ones do
const NEAR = 10.5,
  MIDDLE = 6;

const VERTEX =
  V +
  `
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 col; layout(location=3) in uvec4 what; // its limb, what it is made of, how much shade it lies in
layout(location=4) in vec4 at;    // x, y, z, which way
layout(location=5) in vec4 move;  // metres walked, how much of a walk 0..1 (for a horse, 1 to 2 is a trot, longer and longer), slope, pose
layout(location=6) in vec4 tintA; layout(location=7) in vec4 tintB; layout(location=8) in vec4 tintC; layout(location=9) in float size;
uniform mat4 M; uniform vec4 limbs[${LIMBS * 2}]; uniform vec3 step_, sun, fwd, eye; uniform float time; uniform int flat_;
out vec3 P, N, C, L; out float dep, foot, glow, shade; out vec4 turn; flat out int of; flat out float own_;
vec2 turned(vec2 p, vec2 o, float a) { float c = cos(a), s = sin(a); p -= o; return vec2(p.x * c - p.y * s, p.y * c + p.x * s) + o; }
void main() {
  int limb = int(what.x); vec4 A = limbs[limb * 2], B = limbs[limb * 2 + 1]; int kind = int(B.x); of = int(what.y); shade = float(what.z) / 255.; L = pos;
  // Size holds how broad somebody is, too: 16 for each step.
  float broad = floor(size / 16.), big = size - broad * 16.; broad = broad > 0. ? .84 + .04 * broad : 1.; own_ = fract(dot(tintA.rgb, vec3(7.13, 13.7, 3.91)) + dot(tintB.rgb, vec3(5.3, 11.9, 17.1)) + big * 41.3);
  float slot = floor(col.w * 255. + .5), walk = move.y, pose = move.w, own = fract(at.x * .173 + at.y * .311 + tintA.x * 3.7) * 6.283;
  if (slot > 2.5 && slot < 3.5 && tintC.w < .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  glow = slot > 4.5 ? 2. + col.r : slot > 3.5 ? 1. : 0.; if (glow > 0. && flat_ == 1) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float trot = clamp((walk - 1.) * 2., 0., 1.), far = clamp((walk - 1.) * 2. - 1., 0., 1.); walk = min(walk, 1.);
  vec3 p = pos, n = nor; float t1 = 0., t2 = 0., p0 = move.x / step_.x, D = step_.y, down = max(0., -pose), f = fract(p0 + B.y);
  // A trot: the legs go in diagonal pairs, each a shorter while on the ground, and the stride grows. pace() in life/carts.mjs counts the steps to match, or hooves would slide.
  if (trot > 0. && step_.z > .55 && (kind == 1 || kind == 2)) { f = fract(p0 + B.y + (A.x > 0. ? .25 * trot : 0.)); D = mix(D, .44, trot); }
  float reach = B.z; if (trot > 0. && step_.z > .55) reach *= D * mix(mix(1.78, 2.15, trot), 2.9, far) / (step_.y * 1.78);
  float work = pose >= 1. ? 1. : 0., beat = work > 0. ? sin(move.x * 6.283) : 0.;
  if (kind == 1 || kind == 2) {
    // On the ground a foot goes back exactly as fast as the body goes on, so it stays where it was put. Then it is lifted and swung forward.
    bool set = f < D; float g = (f - D) / (1. - D), x = set ? 1. - 2. * f / D : -1. + 2. * smoothstep(0., 1., g), a = atan(reach * x) * walk;
    if (set) p.z = A.y + (p.z - A.y) * mix(1., 1. / cos(a), walk);
    t1 = a + down * 1.25; t2 = (set ? 0. : -sin(g * 3.1416) * mix(.85, 1.3, trot) * walk) - down * 2.3; if (kind == 1) t2 = 0.;
  } else if (kind == 3) { t2 = B.z * cos(6.283 * f) * walk + work * (.55 + .4 * beat); t1 = work * (-.32 + .2 * beat); if (pose < 1. && pose > .5) t2 += 1.15; }
  else if (kind == 9) t1 = work * (-.32 + .2 * beat);
  else if (kind == 4 || kind == 5) { t1 = -B.z * clamp(pose, 0., 1.) + .05 * sin(p0 * 12.566) * walk; if (kind == 5) { t1 = -limbs[limb * 2 - 1].z * clamp(pose, 0., 1.) + .05 * sin(p0 * 12.566) * walk; t2 = B.z * clamp(pose, 0., 1.) + (pose > .5 ? .06 * sin(time * 5. + own) : 0.); } }
  else if (kind == 6) t1 = -move.x * B.z;
  else if (kind == 10) p.z *= move.x;
  else if (kind == 11) { float w = p.z; p.x *= move.x; p.z *= move.y; p.y += (1. - w) * move.y * (.16 + .16 * sin(time * 1.9 + own + p.x * 1.4) + .08 * sin(time * 4.3 + own * 2. + p.x * 3.)); n.x += .25 * cos(time * 1.9 + own + p.x * 1.4); }
  else if (kind == 12) p.z += abs(p.y) * (.15 + .75 * sin(time * (7. + own * .25) + own)) * step(-.35, sin(time * .8 + own * 3.));
  else if (kind == 7) p.x += (A.y - p.z) * B.z * sin(p0 * 12.566) * walk;
  else if (kind == 8) p.y += (A.y - p.z) * B.z * sin(time * 1.7 + own) * step(0., sin(time * .23 + own));
  if (t2 != 0.) p.xz = turned(p.xz, A.zw, t2); if (t1 != 0.) p.xz = turned(p.xz, A.xy, t1);
  p.z -= down * step_.z; if (kind != 1 && kind != 2 && kind != 6 && kind != 0 && kind < 10) p.z += .018 * cos(12.566 * (p0 - .3)) * walk * (1. - trot) - .05 * trot * cos(12.566 * (p0 - .22));
  p.z = max(p.z, kind == 0 || kind == 12 ? -1. : 0.);
  p *= big; p.xy *= broad; float pc = 1. / sqrt(1. + move.z * move.z); p.xz = vec2(p.x * pc - p.z * move.z * pc, p.z * pc + p.x * move.z * pc); N = n; float lean = t1 + t2 + atan(move.z);
  float c = cos(at.w), s = sin(at.w); P = vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z) + at.xyz; turn = vec4(cos(lean), sin(lean), c, s);
  foot = P.z - at.z; if (flat_ == 1) { vec2 g = move.z * vec2(c, s); vec3 l = vec3(sun.xy, max(sun.z, .16)); P -= l * max(0., P.z - at.z - dot(g, P.xy - at.xy)) / max(.1, l.z - dot(g, l.xy)); P.z += .02; }
  vec3 k = col.rgb * col.rgb; if (slot > .5 && slot < 3.5) { vec3 t = slot < 1.5 ? tintA.rgb : slot < 2.5 ? tintB.rgb : tintC.rgb; k *= t * t; } C = k;
  dep = dot(P - eye, fwd); gl_Position = M * vec4(P, 1.);
}`;
const STUFF = `
// A stand-in until the kits' own materials can be used here (README, "Nothing may look low-poly"): what a thing is made of, by the numbers of M in life/model.mjs.
// p: metres in the model's own frame, before the limbs move, so cloth stays on its arm. n: its normal there, which comes back bent for folds and lumps. own: 0 to 1, one number for each person, beast or cart. px: metres to a pixel: what is finer is left out.
float hash(vec3 p) { uvec3 q = uvec3(ivec3(floor(p))) * uvec3(374761393u, 668265263u, 2246822519u); uint h = q.x ^ q.y ^ q.z; h = (h ^ (h >> 13)) * 1274126177u; return float((h ^ (h >> 16)) & 65535u) / 65535.; }
float noise(vec3 p) { vec3 f = floor(p), w = p - f; w = w * w * (3. - 2. * w); return mix(mix(mix(hash(f), hash(f + vec3(1., 0., 0.)), w.x), mix(hash(f + vec3(0., 1., 0.)), hash(f + vec3(1., 1., 0.)), w.x), w.y), mix(mix(hash(f + vec3(0., 0., 1.)), hash(f + vec3(1., 0., 1.)), w.x), mix(hash(f + vec3(0., 1., 1.)), hash(f + 1.), w.x), w.y), w.z); }
const vec3 GRAIN[22] = vec3[22](vec3(7.), vec3(11., 11., 6.), vec3(7., 7., 3.), vec3(12., 12., 8.), vec3(16.), vec3(18., 18., 7.), vec3(13.), vec3(22., 22., 30.), vec3(3.2, 3.2, 4.), vec3(2.3), vec3(15.), vec3(1.6, 11., 11.), vec3(9.), vec3(1.5, 2., 1.5), vec3(12.), vec3(6., 6., 14.), vec3(6.), vec3(4.), vec3(9., 9., 5.), vec3(9.), vec3(5., 5., 3.), vec3(1.7));
const vec3 MUD = vec3(.085, .066, .045);
vec3 stuff(int T, vec3 c, vec3 p, inout vec3 n, float own, float px) {
  vec3 o = p + own * vec3(31.7, 17.3, 23.1); float q = noise(o * GRAIN[T]), k = .82 + .36 * q, g = dot(c, vec3(.3, .59, .11)), low = clamp(1. - p.z / .34, 0., 1.);
  if (T == 1) { float f = sin(p.z * 33. + q * 6. + p.x * 9.); n.z += .3 * f * smoothstep(.12, .04, px); k = .66 + .52 * q + .07 * f; c = mix(c, vec3(g) * vec3(1.35, 1.25, 1.1), .35 * smoothstep(.55, .85, q)); c = mix(c, MUD * 1.3, .6 * low * q); } // coats and trousers: creases across, worn paler, muddy at the foot
  else if (T == 2) { float a = atan(p.y, p.x), f = a * 8. + q * 4. + p.z * 1.7, w = 1. - .75 * smoothstep(.15, .95, p.z); n += w * .62 * cos(f) * vec3(-sin(a), cos(a), 0.); k = .7 + .26 * q + .3 * w * sin(f); c = mix(c, MUD * 1.4, .55 * smoothstep(.2, .03, p.z)); } // long folds, deepest at the hem
  else if (T == 3) { float a = atan(p.y, p.x), f = fract(p.z * 9.), h = fract(a * 2.55 + p.z * .8), fine = smoothstep(.062, .03, px) * step(.38, own); k = (.74 + .42 * q) * (1. - fine * (.3 * step(.62, f) + .3 * step(.62, h))) * (1. + fine * .5 * step(.9, max(f, h))); n += .3 * sin(a * 7. + p.z * 11. + q * 4.) * vec3(-sin(a), cos(a), .4); } // checks and tweeds, and plain shawls
  else if (T == 4) { k = .86 + .26 * q; c = mix(c, c * vec3(1.08, .8, .72), .5 * q); c *= .86 + .3 * own; }
  else if (T == 5) { k = .6 + .75 * q; if (g < .12) c = mix(c, own < .16 ? vec3(.3, .28, .25) : own > .8 ? vec3(.17, .085, .035) : vec3(.045, .03, .02), step(.035, g) * .8); }
  else if (T == 6) { k = .6 + .75 * q; c = mix(c, MUD * 1.5, .5 * low * q); }
  else if (T == 7) { k = .62 + .7 * q; }
  else if (T == 8) { // a horse: dark legs and a dark nose on most, a white blaze on some, dapples on the greys
    float dun = step(.3, own); k = .74 + .5 * q; c *= mix(1., .32, dun * smoothstep(.72, .36, p.z)); c *= 1. - .5 * smoothstep(1.5, 1.66, p.x); if (own > .62) c = mix(c, vec3(.5, .46, .4), smoothstep(.045, .025, abs(p.y)) * step(1.17, p.x) * step(1.3, p.z)); if (g > .17) k *= .82 + .4 * smoothstep(.35, .65, noise(o * 8.5)); }
  else if (T == 9) { k = .76 + .3 * noise(o * 5.); if (own < .6) c = mix(c, vec3(.46, .41, .34), smoothstep(.5, .56, q + .08 * (own - .3))); c = mix(c, MUD * 1.5, .45 * smoothstep(.75, .2, p.z)); }
  else if (T == 10) { float r = noise(o * 27.); n += .85 * (vec3(q, r, noise(o * 15. + 9.)) - .5); k = .6 + .4 * q + .25 * r; c = mix(c, c * vec3(.66, .56, .42), smoothstep(.52, .34, p.z)); }
  else if (T == 11) { float b = hash(floor(o * vec3(.01, 7., 7.))), w = noise(o * vec3(1.7, 4., 4.) + 7.); k = .74 + .34 * q + .16 * b; c = mix(c, vec3(.2, .155, .105), .42 * smoothstep(.56, .82, w)); c = mix(c, MUD * 1.5, .75 * smoothstep(1.15, .35, p.z) * (.35 + .65 * w)); } // painted boards, worn to the wood, muddy below
  else if (T == 12) { k = .7 + .5 * q; c = mix(c, vec3(.15, .07, .035), .6 * smoothstep(.5, .75, q)); c = mix(c, MUD * 1.5, .5 * low); }
  else if (T == 13) { float s = fract(p.x / .92); k = .7 + .42 * q + .1 * noise(o * 9.); k *= 1. - .22 * smoothstep(.05, .02, abs(s - .5)) * smoothstep(.12, .05, px); c = mix(c, c * vec3(.6, .57, .47), smoothstep(2.05, 1.6, p.z) * .8); }
  else if (T == 14) { vec3 f = floor(o * 9.5 + q); float r = hash(f), s = hash(f + 17.); n += 1.25 * (vec3(r, s, hash(f + 31.)) - .5); k = .5 + .9 * r; c += .022 * step(.88, s); } // lumps
  else if (T == 15) { float r = noise(o * vec3(26., 26., 9.) + 3.); n += .8 * (vec3(q, r, .5) - .5); k = .46 + .46 * q + .4 * r; c = mix(c * vec3(.97, .93, .86), c * vec3(.72, .66, .47), smoothstep(.45, .8, q)); }
  else if (T == 16) { k = .68 + .5 * q; n += .5 * (vec3(q, noise(o * 11.), .5) - .5); c *= .8 + .4 * hash(vec3(floor(p.x * 2.1), floor(p.z * 3.4), own * 99.)); }
  else if (T == 17) { float r = floor(p.z / .085), u = abs(n.x) > .5 ? p.y : p.x; vec2 b = abs(n.z) > .5 ? p.yx / vec2(.24, .115) : vec2(u / .24 + mod(r, 2.) * .5, p.z / .085), f = fract(b); k = (.62 + .7 * hash(vec3(floor(b), r))) * (1. - .55 * max(step(.9, f.x), step(.82, f.y))); }
  else if (T == 18) { n += .4 * sin(p.y * 26. + p.x * 17. + q * 7.) * vec3(0., 1., .2); k = .72 + .4 * q; c = mix(c, c * vec3(.72, .66, .56), smoothstep(.5, .8, q)); }
  else if (T == 19) { k = .78 + .5 * q; if (g > .06) c *= own < .4 ? .24 : own < .7 ? .6 : 1.05; } // black, brown and fawn hats
  else if (T == 20) { float s = noise(o * vec3(9., 9., 2.)); k = .74 + .36 * q + .16 * s; c = mix(c, vec3(.035, .032, .03), .45 * smoothstep(.45, .8, s)); c += .05 * smoothstep(.55, .95, n.z) * q; c = mix(c, MUD * 1.4, .4 * smoothstep(1.1, .5, p.z) * q); } // enamel, with soot run down it
  else if (T == 21) { k = .7 + .7 * smoothstep(.35, .75, q); c += vec3(.05, .065, .08) * smoothstep(.5, .8, q); } // panes
  if (T == 1 || T == 2 || T == 3 || T == 18) k *= 1.32; // cloth holds more light than its dye says
  n = normalize(n); return c * k;
}
`;
const FRAGMENT =
  F +
  STUFF +
  `
in vec3 P, N, C, L; in float dep, foot, glow, shade; in vec4 turn; flat in int of; flat in float own_; out vec4 o;
uniform float px; uniform vec3 fwd, sun, Lsun, Lsky, BLK, GND, lo, sz, lo2, sz2; uniform float cell, cell2, sunBias, sunBias2, close, slack; uniform mat4 sunM, sunM2; uniform sampler2DShadow sunT, sunT2; uniform sampler3D sk, ok, sk2, ok2; uniform sampler2D depthT, lampT; uniform vec4 lampAt, Lx; uniform int flat_;
// As lamplight() in buildings/orbit-shaders.mjs: the street lamps round about, in one picture seen from above.
vec3 lamps(vec3 p, vec3 n) { vec2 q = (p.xy - lampAt.xy) * lampAt.z; if (Lx.y <= 0. || any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.)))) return vec3(0.); vec4 l = textureLod(lampT, q, 0.); if (l.x < .002) return vec3(0.); vec3 to = vec3(l.yz / l.x + lampAt.xy, l.w / l.x) - p; return Lx.y * l.x * vec3(1.9, 1.12, .5) * (.22 + .78 * max(0., dot(n, normalize(to)))) * smoothstep(-5., 1., to.z); }
float seen(sampler2DShadow t, mat4 m, vec3 p, float bias) { vec3 q = (m * vec4(p, 1.)).xyz * .5 + .5; if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return 1.; return texture(t, vec3(q.xy, q.z - bias)); }
float sky(sampler3D t, sampler3D k, vec3 lo, vec3 sz, vec3 p, vec3 n) { vec3 q = (p - lo) / sz, e = .5 / vec3(textureSize(t, 0)); q = clamp(q, e, 1. - e); vec4 s = texture(t, q) / max(texture(k, q).r, .08); return clamp(s.w + dot(s.xyz, n), 0., 1.); }
void main() {
  float z = texelFetch(depthT, ivec2(gl_FragCoord.xy), 0).r, d = (z - .5) * 8000.;
  if (z > 0. && (dep > d + slack || flat_ == 1 && dep < d - slack - .9)) discard;
  // A flame, or the pool of light a lantern throws on the ground: that is laid thinly over what is there.
  if (glow > 1.5) { float a = .17 * pow(max(0., glow - 2.), 2.3); if (a < .003) discard; o = vec4(vec3(1., .8, .5) * a, a); return; } if (glow > .5) { o = vec4(sqrt(min(vec3(1.), C * 1.1)), 1.); return; }
  vec3 n = vec3(0., 0., 1.), c = C; float rim = 0.; if (flat_ == 0) { vec3 m = normalize(N); c = min(stuff(of, C, L, m, own_, px), .9); m.xz = vec2(m.x * turn.x - m.z * turn.y, m.z * turn.x + m.x * turn.y); n = vec3(turn.z * m.x - turn.w * m.y, turn.w * m.x + turn.z * m.y, m.z); if (dot(n, fwd) > 0.) n -= fwd * dot(n, fwd) * 1.02; n = normalize(n); rim = 1. + dot(n, fwd); rim *= rim * rim; }
  float a = 0., b = 1., k = 0., s = 1., up = (1. + n.z) * .5; if (close > 0.) { vec2 e = abs((sunM * vec4(P, 1.)).xy); k = 1. - smoothstep(.9, .97, max(e.x, e.y)); }
  if (k > 0.) a = seen(sunT, sunM, P + n * .06, sunBias); if (k < 1.) b = seen(sunT2, sunM2, P + n * .3, sunBias2);
  float direct = max(0., dot(n, sun)) * mix(b, a, k); vec3 p = P + vec3(0., 0., .5);
  k = 0.; if (close > 0.) { vec2 e = abs((p.xy - lo.xy) / sz.xy - .5); k = 1. - smoothstep(.43, .48, max(e.x, e.y)); }
  a = k > 0. ? sky(sk, ok, lo, sz, p + n * cell * .6, n) : 0.; vec2 e = abs((p.xy - lo2.xy) / sz2.xy - .5); b = k < 1. ? mix(sky(sk2, ok2, lo2, sz2, p + n * cell2 * .6, n), 1., smoothstep(.47, .5, max(e.x, e.y))) : 0.;
  s = min(up, mix(b, a, k)); vec3 S = (s * vec3(.62, .72, 1.) + (up - s) * BLK + (1. - up) * GND) * Lsky, D = direct * Lsun; const vec3 W = vec3(.3, .59, .11);
  if (flat_ == 1) { float q = dot(D, W); o = vec4(0., 0., 0., max(.94 * q / (q + dot(S, W) + 1e-4), .42 * smoothstep(.9, 0., foot))); if (o.a < .02) discard; return; } // where the sun doesn't reach, whatever is near the ground still keeps some of the sky from it
  // Soft shade takes the sky's light whole and the sun's by half; an edge against the sky catches a little more of it.
  S = S * shade + rim * .3 * s * shade * vec3(.62, .72, 1.) * Lsky; o = vec4(sqrt(min(vec3(1.), c * (D * (.45 + .55 * shade) + S + lamps(P, n) * shade) * .5)), 1.);
}`;
const OVER = [
  V + 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }',
  F +
    'uniform sampler2D t; out vec4 o; void main() { vec4 c = texelFetch(t, ivec2(gl_FragCoord.xy), 0); if (c.a <= 0.) discard; vec3 k = c.rgb / c.a; o = vec4(k * k * 2. * c.a, c.a); }',
];

const packed = new Map(); // a colour as four bytes, stored as its square root like the models' own
export const tint = (hex, a = 1) => {
  const k = hex * 2 + a;
  let v = packed.get(k);
  if (v === undefined) {
    const b = dull(hex).map(x => Math.round(Math.sqrt(Math.min(1, x)) * 255));
    packed.set(k, (v = (b[0] | (b[1] << 8) | (b[2] << 16) | ((a ? 255 : 0) << 24)) >>> 0));
  }
  return v;
};
export const tone = c => {
  const b = c.map(x => Math.round(Math.sqrt(Math.min(1, x)) * 255));
  return (b[0] | (b[1] << 8) | (b[2] << 16) | (255 << 24)) >>> 0;
}; // the same from a material's own colour
const NONE = tint(0xffffff, 0),
  CLEAR = new Float32Array(4),
  FAR = new Float32Array([1]);

export class Movers {
  // fill(seen, movers): called every drawn frame. samples: 2 looks the same as 4 at every zoom; 0 for a card that can't
  // afford them.
  constructor(g, fill, { samples = 2 } = {}) {
    this.g = g;
    this.fill = fill;
    this.samples = samples;
    this.passes = [1, 0];
    this.active = true;
    this.lists = new Map();
    this.meshes = new Map();
    this.stats = { drawn: 0, tris: 0, draws: 0, script: 0 };
    this.at = g.gl.createBuffer();
    this.room = 0;
    this.all = new Float32Array(0);
    this.p = g.prog(VERTEX, FRAGMENT);
    this.overP = g.prog(...OVER);
  }
  // Has the browser finished with the shaders? Asking them anything before that would hold up the page.
  ready() {
    if (this.warm) return true;
    const { g } = this,
      ext = (g.side ??= g.gl.getExtension('KHR_parallel_shader_compile') || false);
    if (ext)
      for (const p of [this.p, this.overP]) if (!g.gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) return false;
    return (this.warm = true);
  }
  add(kind, x, y, z, a, dist = 0, walk = 0, slope = 0, pose = 0, A = 0xffffffff, B = 0xffffffff, C = NONE, size = 1) {
    const M = this.M,
      u = M[0] * x + M[4] * y + M[8] * z + M[12],
      v = M[1] * x + M[5] * y + M[9] * z + M[13],
      b = this.box;
    if (u < b[0]) b[0] = u;
    if (u > b[2]) b[2] = u;
    if (v < b[1]) b[1] = v;
    if (v > b[3]) b[3] = v;
    let l = this.lists.get(kind);
    if (!l) this.lists.set(kind, (l = { n: 0, f: new Float32Array(16 * STEP), u: null }));
    if (!l.u) l.u = new Uint32Array(l.f.buffer);
    let o = l.n * STEP;
    if (o + STEP > l.f.length) {
      const f = new Float32Array(l.f.length * 2);
      f.set(l.f);
      l.f = f;
      l.u = new Uint32Array(f.buffer);
    }
    const f = l.f;
    f[o] = x;
    f[o + 1] = y;
    f[o + 2] = z;
    f[o + 3] = a;
    f[o + 4] = dist;
    f[o + 5] = walk;
    f[o + 6] = slope;
    f[o + 7] = pose;
    l.u[o + 8] = A;
    l.u[o + 9] = B;
    l.u[o + 10] = C;
    f[o + 11] = size;
    l.n++;
  }
  mesh(kind, level) {
    const key = kind + '-' + level,
      was = this.meshes.get(key);
    if (was) return was;
    const { gl } = this.g,
      m = make(kind, level),
      vbo = gl.createBuffer(),
      vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, m.buf, gl.STATIC_DRAW);
    for (const [i, n, t, norm, off] of [
      [0, 3, gl.FLOAT, false, 0],
      [1, 3, gl.BYTE, true, 12],
      [2, 4, gl.UNSIGNED_BYTE, true, 16],
    ]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, t, norm, BYTES, off);
    }
    gl.enableVertexAttribArray(3);
    gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, BYTES, 20);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
    for (let i = 4; i < 10; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    const bytes = m.buf.byteLength + m.index.byteLength;
    this.g.geometry(bytes);
    const o = { ...m, buf: null, index: null, bytes, vbo, ibo, vao };
    this.meshes.set(key, o);
    return o;
  }
  target(w, h) {
    if (this.w === w && this.h === h) return this.T;
    this.let();
    const { g } = this,
      gl = g.gl,
      t = g.tex(w, h, gl.RGBA8),
      into = g.fbo([t]),
      n = Math.min(this.samples, gl.getParameter(gl.MAX_SAMPLES)),
      T = { t, into, n };
    this.w = w;
    this.h = h;
    // The samples live in renderbuffers. Counted by hand, so the budget knows of them.
    const buf = (fmt, at) => {
      const r = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      n
        ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h)
        : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r);
      return r;
    };
    T.bytes = w * h * 8 * Math.max(1, n);
    g.geometry(T.bytes);
    T.f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    T.r = [buf(gl.RGBA8, gl.COLOR_ATTACHMENT0), buf(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)];
    return (this.T = T);
  }
  let() {
    const { T, g } = this;
    if (!T) return;
    g.free(T.t, T.into, T.f);
    for (const r of T.r) g.gl.deleteRenderbuffer(r);
    g.geometry(-T.bytes);
    this.T = null;
    this.w = 0;
  }
  dispose() {
    this.let();
    const { gl } = this.g;
    for (const m of this.meshes.values()) {
      gl.deleteBuffer(m.vbo);
      gl.deleteBuffer(m.ibo);
      gl.deleteVertexArray(m.vao);
      this.g.geometry(-m.bytes);
    }
    this.meshes.clear();
    gl.deleteBuffer(this.at);
    gl.deleteProgram(this.p);
    gl.deleteProgram(this.overP);
    this.active = false;
  }

  // What the picture was lit with: from the stage if it says, or from the two light sets.
  maps(seen) {
    if (seen.maps) return seen.maps;
    const L = this.lights?.() || {},
      near = seen.cam.ppm >= 1.7 && L.near,
      whole = L.whole;
    return whole && { ...(near || whole).uniforms(), ...whole.uniforms('2'), close: near ? 1 : 0 };
  }
  // A fault here must not take the picture with it: it is told once, and the movers stay away from then on.
  // Everything goes into a layer of its own, and that over the picture. If the stage calls prepare() before it begins
  // the picture, the card need not put the half-finished picture away for the layer's sake; if it doesn't, draw() does
  // both.
  prepare(seen) {
    this.safe(() => {
      this.laid = this.paint(seen);
      this.early = true;
    });
  }
  draw(seen) {
    this.safe(() => {
      const box = this.early ? this.laid : this.paint(seen);
      this.early = false;
      if (box) this.lay(seen.stage, box);
    });
  }
  safe(f) {
    if (this.active)
      try {
        f();
      } catch (e) {
        this.active = false;
        this.fault = e;
        this.onfault?.();
        console.warn('Life has stopped: ' + (e.stack || e));
        const gl = this.g.gl;
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.SCISSOR_TEST);
      }
  }
  paint(seen) {
    if (!this.ready()) return;
    const { g } = this,
      gl = g.gl,
      { stage, curr, cam, sun } = seen,
      t0 = performance.now(),
      { w, h } = stage;
    for (const l of this.lists.values()) l.n = 0;
    this.M = curr;
    this.box = [1, 1, -1, -1];
    this.fill(seen, this);
    let n = 0;
    for (const l of this.lists.values()) n += l.n;
    const S = this.stats;
    S.script = performance.now() - t0;
    S.drawn = n;
    S.tris = S.draws = 0;
    const maps = n && this.maps(seen);
    if (!maps) return;
    if (this.all.length < n * STEP) this.all = new Float32Array(Math.ceil(n * 1.5) * STEP);
    const kinds = [];
    let o = 0;
    for (const [k, l] of this.lists)
      if (l.n) {
        this.all.set(l.f.subarray(0, l.n * STEP), o * STEP);
        kinds.push([k, o, l.n]);
        o += l.n;
      }
    // Only the part of the picture where anything moves is cleared, copied and laid over: 9 m round everybody, for
    // shadows and long carts.
    const pad = 9 * cam.ppm,
      B = this.box,
      x0 = Math.max(0, Math.floor((B[0] * 0.5 + 0.5) * w - pad)),
      y0 = Math.max(0, Math.floor((B[1] * 0.5 + 0.5) * h - pad)),
      x1 = Math.min(w, Math.ceil((B[2] * 0.5 + 0.5) * w + pad)),
      y1 = Math.min(h, Math.ceil((B[3] * 0.5 + 0.5) * h + pad));
    if (x1 <= x0 || y1 <= y0) return;
    const T = this.target(w, h),
      level = cam.ppm < MIDDLE ? 2 : cam.ppm < NEAR ? 1 : 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.at);
    gl.bufferData(gl.ARRAY_BUFFER, this.all.subarray(0, n * STEP), gl.STREAM_DRAW);
    for (const [k, from] of kinds)
      for (const m of level === 2 ? [this.mesh(k, 2)] : [this.mesh(k, level), this.mesh(k, 2)]) {
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.at);
        const b = from * STEP * 4,
          s = STEP * 4;
        gl.vertexAttribPointer(4, 4, gl.FLOAT, false, s, b);
        gl.vertexAttribPointer(5, 4, gl.FLOAT, false, s, b + 16);
        for (let i = 0; i < 3; i++) gl.vertexAttribPointer(6 + i, 4, gl.UNSIGNED_BYTE, true, s, b + 32 + i * 4);
        gl.vertexAttribPointer(9, 1, gl.FLOAT, false, s, b + 44);
      }
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true);
    /* the whole layer: clearing or resolving a part of it makes the card fetch and keep all the rest */
    gl.clearBufferfv(gl.COLOR, 0, CLEAR);
    gl.clearBufferfv(gl.DEPTH, 0, FAR);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    const u = this.p.u;
    g.use(this.p, {
      M: curr,
      limbs: ZERO,
      step_: [1, 0.6, 0],
      sun,
      fwd: cam.fwd,
      eye: cam.mid,
      time: stage.now % 4096,
      flat_: 1,
      px: 1 / cam.ppm,
      slack: 0.1 + 0.6 / cam.ppm,
      depthT: stage.depthT,
      lampT: (this.dark ??= g.tex(1, 1, gl.RGBA8)),
      lampAt: NOLAMP,
      ...g.light(LIGHT.day),
      ...seen.light,
      ...maps,
    });
    for (const flat of this.passes) {
      gl.uniform1i(u.flat_.l, flat);
      if (flat) gl.disable(gl.DEPTH_TEST);
      else {
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
      }
      for (const [k, , many] of kinds) {
        const m = this.mesh(k, flat ? 2 : level);
        gl.uniform4fv(u.limbs.l, m.limbs);
        gl.uniform3f(u.step_.l, m.stride, m.duty, m.belly);
        gl.bindVertexArray(m.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, many);
        S.tris += m.tris * many;
        S.draws++;
      }
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.into);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
    S.all = performance.now() - t0;
    return this.skip === 'over' ? null : [x0, y0, x1, y1];
  }
  lay(stage, [x0, y0, x1, y1]) {
    const { g, T } = this,
      gl = g.gl;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, stage.F.rgb);
    gl.viewport(0, 0, stage.w, stage.h);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    g.quad(this.overP, { t: T.t });
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  }
}
const ZERO = new Float32Array(LIMBS * 8),
  NOLAMP = [0, 0, 0, 0];
export { KINDS };
