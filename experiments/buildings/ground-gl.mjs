// The ground painter for the graphics card: out/cover-copy.mjs and biome.mjs ported line for line. node gpu-run.mjs
// land compares the two point by point.
// All maps travel in three textures: numbers (GF), whole numbers (GU) and the 25 cm map of ground uses (GM).
import { COVER } from './relief.mjs';
import { TYPES } from './glsl.mjs';
import { CLIMATES } from './biome.mjs';
import { srgb, STREET, FIELD, LAID, RANK } from './shade.mjs';
import { hypot } from '../prototype/core/sums.mjs';
const T = n => TYPES.indexOf(n),
  v3 = hex =>
    `vec3(${srgb(hex)
      .map(v => v.toFixed(6))
      .join(', ')})`,
  KIND = { lane: 0, park: 1, trees: 2, green: 3 },
  SOIL = ['lush', 'meadow', 'dry', 'scrub', 'floor', 'moss', 'mud', 'rock', 'earth'];
export const GW = 2048;
export function packGround(g) {
  // the tracer's ground record -> flat arrays, safe to send anywhere
  const B = g.bio,
    K = CLIMATES[B.climate],
    f = [],
    u = [];
  let nf = 0,
    nu = 0;
  const F = a => {
      const o = nf;
      f.push(a);
      nf += a.length;
      return o;
    },
    U = a => {
      const o = nu;
      u.push(a);
      nu += a.length;
      return o;
    },
    R = [g.z, g.zo, B.wet, B.wood, B.town, B.foot],
    I = [];
  for (const r of R) I.push(r.nx, r.ny, F(r.a)); // 0..17
  const secs = [],
    strips = [];
  for (const s of g.secs) {
    secs.push(strips.length / 3, s ? s.length : 0);
    for (const [k, a, b] of s || []) strips.push(KIND[k] ?? 9, a, b);
  }
  const { grid, brook } = g,
    range = new Uint32Array(grid.nx * grid.ny * 2);
  for (let j = 0; j < grid.ny; j++)
    for (let i = 0; i < grid.nx; i++) {
      const x = grid.x0 + (i + 0.5) * grid.c,
        y = grid.y0 + (j + 0.5) * grid.c;
      let lo = 1e9,
        hi = -1;
      for (let q = 0; q + 3 < brook.length; q += 2) {
        const ax = brook[q],
          ay = brook[q + 1],
          dx = brook[q + 2] - ax,
          dy = brook[q + 3] - ay,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
        if (hypot(x - ax - dx * t, y - ay - dy * t) < 18) {
          lo = Math.min(lo, q / 2);
          hi = Math.max(hi, q / 2);
        }
      }
      if (hi >= 0) {
        range[(j * grid.nx + i) * 2] = lo;
        range[(j * grid.nx + i) * 2 + 1] = hi + 1;
      }
    }
  I.push(
    F(g.seg),
    F(secs),
    F(strips),
    F(brook),
    F(g.squares.flatMap(q => [q[0], q[1], q[2], q[3], q[4] === 'place' ? 1 : 0])),
    F(B.turn),
    F(B.pal.flatMap(m => [...m.c, T(m.type)])),
    g.squares.length,
    g.culvert ? 1 : 0,
    U(g.start),
    U(g.items),
    U(g.zone.a),
    U(B.block),
    U(range),
    grid.nx,
    grid.ny,
    g.zone.nx,
    g.zone.ny,
    B.nx,
    B.ny,
    B.uses.nx,
    B.uses.ny,
  ); // 18..39
  // 40..43, only when dress() has put fields there
  if (g.farm) I.push(g.farm.n, F(g.farm.data), U(g.farm.start), U(g.farm.items));
  const join = (L, n, C) => {
    const H = Math.ceil(n / GW),
      o = new C(GW * H);
    let at = 0;
    for (const a of L) {
      o.set(a, at);
      at += a.length;
    }
    return o;
  };
  return {
    F: join(f, nf, Float32Array),
    U: join(u, nu, Uint32Array),
    M: new Uint8Array(B.uses.a),
    mw: B.uses.nx,
    mh: B.uses.ny,
    GI: I,
    GR: R.flatMap(r => [r.x0, r.y0, r.c, 0]),
    GX: [grid.x0, grid.y0, grid.c, B.uses.q],
    GS: [...SOIL.map(k => (g.soil || K.soil)[k]), ...(g.soil || K.soil).flower].flat(),
    dry: K.dry,
    woodK: K.wood,
    ...(g.farm?.list ? { fields: g.farm.list } : {}),
  };
}
export const GROUND = `
precision highp usampler2D; uniform sampler2D GF; uniform usampler2D GU, GM; uniform int GI[44]; uniform vec4 GR[6], GX; uniform vec3 GS[13]; uniform vec2 GK;
#define LUSH GS[0]
#define MEADOW GS[1]
#define DRY GS[2]
#define SCRUB GS[3]
#define FLOOR GS[4]
#define MOSS GS[5]
#define MUD GS[6]
#define ROCK GS[7]
#define EARTH GS[8]
float gf(int k) { return texelFetch(GF, ivec2(k % ${GW}, k / ${GW}), 0).r; } int gu(int k) { return int(texelFetch(GU, ivec2(k % ${GW}, k / ${GW}), 0).r); }
float h2(float x, float y, int k) { uint h = uint(int(x)) * 374761393u ^ uint(int(y)) * 668265263u ^ uint(k + 7) * 1274126177u; h = (h ^ (h >> 13)) * 1103515245u; return float(h ^ (h >> 16)) / 4294967296.; }
float rd(int r, vec2 p) { vec4 q = GR[r]; int nx = GI[r * 3], ny = GI[r * 3 + 1], o = GI[r * 3 + 2]; p = clamp((p - q.xy) / q.z, vec2(0.), vec2(float(nx), float(ny)) - 1.001); ivec2 i = ivec2(p); vec2 u = p - vec2(i); int k = o + i.y * nx + i.x; return mix(mix(gf(k), gf(k + 1), u.x), mix(gf(k + nx), gf(k + nx + 1), u.x), u.y); }
float hgt(vec2 p) { return p.x > 2. && p.y > 2. && p.x < float(GI[0] - 2) && p.y < float(GI[1] - 2) ? rd(0, p) : rd(1, p); }
int zone(vec2 p) { ivec2 i = ivec2(floor(p + .5)); return i.x < 0 || i.y < 0 || i.x >= GI[34] || i.y >= GI[35] ? 5 : gu(GI[29] + i.y * GI[34] + i.x); }
int uses(vec2 p) { ivec2 i = ivec2(floor(p * GX.w)); return i.x < 0 || i.y < 0 || i.x >= GI[38] || i.y >= GI[39] ? 0 : int(texelFetch(GM, i, 0).r); }
bool HARD(int k) { return k == 12 || k == 14 || k == 17 || k >= 20; }
float wall(vec2 p) { return p.x < 0. || p.y < 0. || p.x >= float(GI[15] - 1) || p.y >= float(GI[16] - 1) ? 14. : rd(5, p); }
// shade() from glsl.mjs, cut down to what lies on the ground, with each noise written once.
vec3 groundMat(int T, vec3 c, float age, vec3 p, vec3 n) {
  bool wall = abs(n.z) < .5, nx = abs(n.x) > .01, grass = T == 10, bare = T == 6 || T == 8 || T == 9 || grass || T == 11 || T == 13 || T == 2; float u = wall && n.x * n.x > 1e-4 && n.y * n.y > 1e-4 ? p.y * n.x - p.x * n.y : abs(n.x) > abs(n.y) ? p.y : p.x, z = p.z, k = 1.;
  float s = T == 6 ? .6 : T == 8 || T > 18 ? .5 : T == 9 ? .4 : grass ? .3 : T == 11 ? .7 : .8, f = fbm(p.x * s, p.y * s, T == 8 || T == 9 ? 1. : grass ? 3. : T == 11 ? 4. : T > 18 ? 71. : p.z * s), s2 = grass ? .16 : .42, f2 = fbm(p.x * s2, p.y * s2, grass ? 9. : 13.);
  if (T == 2) { float row = floor(z / .75), q = u / 1.5 + mod(row, 2.) * .5; k = .88 + .24 * h3(floor(q), row, 2.); if (wall && (fract(z / .75) < .13 || fract(q) < .07)) k *= .7; }
  else if (T == 6) k = .9 + .2 * f; else if (T == 8) { k = .84 + .16 * h3(floor(p.x / 1.6), floor(p.y / 1.6), 3.) + .2 * (f - .5); if (fract(p.x / 1.6) < .1 || fract(p.y / 1.6) < .1) k *= .8; }
  else if (T == 9) k = .82 + .5 * (f - .35) + .3 * (h3(floor(p.x * 6.), floor(p.y * 6.), 1.) - .5);
  else if (grass) { k = .45 + .8 * f + .55 * (h3(floor(p.x * 5.), floor(p.y * 5.), 2.) - .4); float dry = sat((f2 - .5) * 4.); c.r = mix(c.r, c.r * 2.3, dry * .5); c.g = mix(c.g, c.g * 1.25, dry * .5); }
  else if (T == 11) k = .7 + .6 * f + .25 * (h3(floor(p.x * 5.), floor(p.y * 5.), 5.) - .5); else if (T == 13) k = .75 + .4 * h3(floor(u / .22), 0., 2.); else if (T > 18) k = laid(T, c, p.x, p.y, f); else k = 1. + .16 * (f - .5);
  if (!grass && T != 9) { vec2 q = wall ? vec2(u * 2.6, p.z * .11) : vec2(p.x * 1.7, p.y * .25); float st = noise(q.x, q.y, wall ? nx ? 8. : 3. : 17.); if (wall) { st *= noise(u * .5 + 9., p.z * .06, 1.); k *= 1. - sat((st - .3 + age * .22) * 3.) * .8 * age; k *= 1. - .5 * age * exp(-max(0., z) / 1.4); } else { k *= 1. - age * .62 * sat((f2 - .4) * 4.); k *= 1. - age * .3 * sat((st - .55) * 4.); } }
  return min(c * k, .95);
}
// Streets, yards and fields of about 1900: period(), trodden() (here hooves()), fieldAt() (here farm()) and crop() in shade.mjs, line for line. ST: colour and material of each street surface; SR: how deep it ruts.
const vec4 ST[11] = vec4[11](${Object.values(STREET)
  .map(m => `vec4(${m.c.map(x => x.toFixed(6)).join(', ')}, ${LAID[m.type] ?? T(m.type)}.)`)
  .join(
    ', ',
  )}); const float RK[11] = float[11](${RANK.map(r => r + '.').join(', ')}), SR[11] = float[11](${Object.values(STREET)
  .map(m => (m.rut || 0).toFixed(2))
  .join(', ')});
void hooves(inout vec3 A, inout float refl, int i, float u, float v, float hw, float wear, float to, vec2 p, float rag, int kerb, float end) {
  float R = SR[i], away = sat(to / 5.); bool narrow = hw < 1.3; vec4 N; for (int q = 0; q < 3; q++) { vec3 z = q == 0 ? vec3(v * .09, hw, 76.) : q == 1 ? vec3(u * .8, v * .3, 78.) : vec3(p * 1.6, 79.); N[q] = noise(z.x, z.y, z.z); }
  float n1 = N[1], n2 = N[2], sway = (N[0] - .5) * (narrow ? .25 : 1.1) * sat(end / 12.), d = abs(hw > 2.6 ? abs(u + sway) - hw * .42 : u + sway), edge = hw - abs(u), mk = i == 9 ? 1. : narrow ? 0. : away, rut = sat(1.25 - abs(d - (narrow ? .55 : .74)) / (R > 0. ? .24 : .4)) * mk * (.45 + .8 * n1), hoof = sat(1.3 - d / .5) * mk, k = 1., pool = 0.; vec3 turf = MEADOW * (.6 + .7 * n2);
  if (R > 0.) { k -= rut * R * (.2 + .3 * wear); k += R * .22 * sat(1. - abs(d - 1.12) / .16) * mk * wear; k += hoof * R * (.1 + .5 * (n2 - .5)); pool = sat((n1 + .3 * rut * R + .12 * n2 - (1.1 - .26 * wear)) * 7.) * sat(edge * 2.) * sat(end); A = mix(A, vec3(.085, .066, .046), sat((n1 + .3 * rut * R - .74 + .3 * wear) * 3.) * .45 * R);
    if (i == 9) A = mix(A, turf, sat((max(.3 - d, abs(u) - .86) + rag * .25) * 5. + .5) * (1. - .5 * wear)); }
  else { k += rut * (.1 + .1 * wear); A = mix(A, vec3(.13, .092, .05), (.25 + .4 * wear) * hoof * sat((n2 - .5) * 4.)); float sunk = sat((n1 + .1 * n2 - (1.02 - .2 * wear)) * 6.); k -= .3 * sunk; pool = sat(sunk * 2. - 1.1) * sat(end); }
  if (kerb > 0 || R == 0.) { k -= .26 * sat(1. - abs(edge - .22) / .2); if (kerb > 0 && edge < .09) k *= .62; } else if (i != 9) A = mix(A, turf, sat((.42 - edge + rag * .8) * 5.) * (1. - .45 * wear));
  A *= k; if (pool > 0.) A = mix(A, vec3(.055, .046, .034), min(1., pool * 1.6) * .8); refl = pool > .55 ? .035 : 0.; }
int farm(vec2 p, int cell, out float fd, out float along) { int a = gu(GI[42] + cell), b = gu(GI[42] + cell + 1); fd = 1e9; along = 0.;
  for (int q = a; q < b; q++) { int o = GI[41] + gu(GI[43] + q) * ${FIELD}, c = GI[41] + int(gf(o + 14) + .5), m = int(gf(o + 15) + .5); bool within = false; fd = 1e9; vec2 A = vec2(gf(c), gf(c + 1)), A0 = A; for (int k = 0; k < m; k++) { vec2 B = k + 1 < m ? vec2(gf(c + k * 2 + 2), gf(c + k * 2 + 3)) : A0, d = B - A, e = p - A; if ((A.y > p.y) != (B.y > p.y) && e.x < d.x * e.y / d.y) within = !within; float L = dot(d, d), r = length(e - d * sat(dot(e, d) / L)); if (r < fd) { fd = r; along = dot(e, d) / sqrt(L); } A = B; } if (within) return o; }
  return -1; }
#ifdef REGION
// Patches without edges. Whatever has no rows, grass above all, must not show the squares it was reckoned in.
#define CLUMP(a, b, row) sat((D[3] < 1. ? noise((a) * 1.3, (row) * 5.7, 84.) : noise((a) * 1.1, (b) * 1.1, 84.)) * 1.7 - .35)
#define TUFT(p, most) .6 * smoothstep(-.34, .42, (most) * 1.1 - sat(noise((p).x * 1.9, (p).y * 1.9, 86.) * 1.5 + noise((p).x * 4.7, (p).y * 4.7, 87.) * .5 - .5))
#else
#define CLUMP(a, b, row) h3(floor((a) * 1.7), row, 84.)
#define TUFT(p, most) (h3(floor((p).x * 2.1), floor((p).y * 2.1), 86.) < (most) ? .6 : 0.)
#endif
vec3 crop(int o, vec2 p, float fd, float along, out float tall) { float D[24]; for (int k = 0; k < 24; k++) D[k] = gf(o + k); bool head = fd < D[17]; float a = head ? along : p.x * D[0] + p.y * D[1], b = head ? fd : p.y * D[0] - p.x * D[1], seed = D[16], f = fbm(p.x * .5, p.y * .5, 71.), big = fbm(p.x * .045 + seed, p.y * .045, 81.), n = noise(p.x * 1.3, p.y * 1.3, 82.), s = h3(floor(p.x * 6.), floor(p.y * 6.), 83.) - .5;
#ifdef REGION
  f = mix(.5, f, .55); s = (noise(p.x * 2.7, p.y * 2.7, 83.) - .5) * .55; big = mix(.5, big, .8); // from above a field is one even colour
#endif
  float q = b / D[2] + (n - .5) * .22, row = floor(q), r = abs(fract(q) - .5) * 2., thin = sat((big - .5) * 5.) * D[6], clump = CLUMP(a, b, row), strip = D[7] > 0. ? .9 + .2 * h3(floor(b / D[7]), seed, 85.) : 1., on = sat((D[3] * 1.15 - r) * 4. + .5) * sat((clump - thin * .9) * 8. + 1.);
#ifdef REGION
  if (D[3] >= 1.) on = smoothstep(-.42, .3, clump - thin * .9); // turf thins out, it has no edge: hard ones made a camouflage of it
  // Rows finer than the points of the map would turn into false stripes: from far off, only their mean is left.
  float far = smoothstep(.22, .5, fwidth(p.x) / D[2]); r = mix(r, .5, far); on = mix(on, min(1., D[3]) * (1. - .5 * thin), far); row = mix(row, seed, step(.5, far));
#endif
  float ks = (.66 + .5 * f + .3 * s) * (1. + D[4] * (r - .5)) * strip, kp = (.6 + .5 * f + .36 * s + .22 * (clump - .5)) * (.86 + .3 * big) * (D[3] < 1. ? 1.1 - .25 * r : 1.) * strip; vec3 A = mix(vec3(D[8], D[9], D[10]) * ks, vec3(D[11], D[12], D[13]) * kp, on); { float tuft = TUFT(p, D[22] * sat((big - .3) * 3.)); if (tuft > 0.) A = mix(A, vec3(D[19], D[20], D[21]), tuft); }
  float g = sat((D[18] - fd + (n - .5) * 1.1) * 2.2 + .5); tall = mix(D[5] * min(1., D[3]) * (1. - .8 * thin), .3, g); return mix(A, MEADOW * (.62 + .5 * f + .3 * s), g); }
// Graphics drivers paste every function call in full, so noise and material formulas are each written out once: noise in one loop, material in one call at the end.
// This laptop's driver gives slightly wrong noise when the three octaves are a second loop inside the first, so fbm is called whole.
const vec4 NQ[21] = vec4[21](vec4(.0065, .0065, 11., 95.), vec4(.024, .024, 0., 96.), vec4(.017, .017, 60., 97.), vec4(.07, .07, 0., 98.), vec4(.035, .035, 0., 99.), vec4(.9, .9, 0., 3.), vec4(.8, .8, 0., 21.), vec4(.5, .5, 0., 41.), vec4(.3, .3, 0., 22.), vec4(.35, .35, 0., 23.), vec4(.28, .28, 0., 24.), vec4(.06, .06, 0., 25.), vec4(.14, .14, 0., 26.), vec4(.22, .22, 0., 27.), vec4(.03, .055, 0., 42.), vec4(.42, .42, 0., 28.), vec4(.2, .2, 0., 29.), vec4(.11, .11, 7., 30.), vec4(.02, .02, 0., 31.), vec4(.16, .16, 0., 32.), vec4(.5, .5, 0., 33.));
const vec4 OQ[10] = vec4[10](vec4(.8, .8, 0., 62.), vec4(1., 1., 0., 3.), vec4(1., 1., 0., 7.), vec4(.35, .35, 0., 5.), vec4(1.3, 1.3, 0., 1.), vec4(1.1, 1.1, 0., 3.), vec4(1.1, 1.1, 0., 7.), vec4(.7, .7, 0., 43.), vec4(.55, .55, 0., 44.), vec4(.7, .7, 0., 34.)); // the third number shifts x
#define SG(o) gf(GI[18] + o)
#define WANT(t_, c_, a_, p_) { mT = t_; mC = c_; mA = a_; mP = p_; }
#define G(c, lo) ((c) * ((lo) + gv))
// RELIEF: the live renderer's ground with real height, see relief.mjs. The baker leaves it off.
#ifdef RELIEF
vec4 cover; float flowering;
#ifdef REGION
uniform int sown; // the month the fields are painted for
int sortOf = 0;   // what sort of ground this is: see view/season.mjs
#endif
#endif
vec3 groundAt(vec3 P3, out vec3 n, out float refl) {
#ifdef RELIEF
  float drynessOf = 0., streamside = 0., woodland = 0., trodden = 0., scrubland = 0.; cover = vec4(0.); flowering = 0.;
#endif
  float x = P3.x, y = P3.y, O[10], N[21]; vec2 p = P3.xy; vec2 e = vec2(1.2, 0.); vec4 hh; for (int i = 0; i < 4; i++) hh[i] = hgt(p + (i < 2 ? e : e.yx) * ((i & 1) == 0 ? 1. : -1.)); n = normalize(vec3(-(hh.x - hh.y) / 2.4, -(hh.z - hh.w) / 2.4, 1.)); refl = 0.; vec3 A = vec3(0.);
#ifdef REGION
  sortOf = 0;
#endif
  int mT = -1; vec3 mC = vec3(0.), mN = vec3(0., 0., 1.), lc = ${v3(0xa8a29a)}; vec3 mQ = vec3(-1e9); vec2 mP = p; float mA = .2, pre = 1., la = 0., post = 1.; bool wild = false;
  float C = 1e9, W = 1e9, P = 1e9, cl_ = 0., ct = 0., wl = 0., wt = 0., pt = 0., pl = 0.; vec2 wo = vec2(0.); int ci = -1, wi = -1, pi = -1; ivec2 g = ivec2(floor((p - GX.xy) / GX.z)); bool on = g.x >= 0 && g.y >= 0 && g.x < GI[32] && g.y < GI[33]; int cell = g.y * GI[32] + g.x; float ragg = 9.;
  if (on) { int a = gu(GI[27] + cell), b = gu(GI[27] + cell + 1); for (int q = a; q < b; q++) { int s = gu(GI[28] + q) * 14; vec2 s0 = vec2(SG(s), SG(s + 1)), d = vec2(SG(s + 2), SG(s + 3)) - s0; float L = length(d), t = clamp(dot(p - s0, d) / (L * L), 0., 1.); vec2 v = p - s0 - d * t; float r = length(v), sd = d.x * v.y - d.y * v.x > 0. ? r : -r, hw = SG(s + 4), al = SG(s + 7) + t * L;
    if (SG(s + 6) >= 3.5) { if (r - hw < P) { P = r - hw; pi = s; pt = al; pl = sd; } continue; } float D = r - hw; if (D < 0. && SG(s + 11) > 15.5) { if (ragg > 8.) ragg = (h2(floor(x * 9.), floor(y * 9.), 61) - .5) * .5 + (noise(x * .8, y * .8, 62.) - .5) * .9; float a = dot(p - s0, d) / L; D = .2 * D - 20. * RK[int(SG(s + 11) + .5) & 15] - 2. * (5. - SG(s + 6)) - (abs(a - t * L) < .4 + .5 * ragg ? 1000. : 0.); } if (D < C) { C = D; ci = s; ct = al; cl_ = sd; } float w = r - hw - SG(s + 5); if (w < W) { W = w; wi = s; wt = al; wl = sd; wo = v / max(r, 1e-6); } } }
  for (int i = 0; i < 10; i++) { if (C < 0. && i != 4) { O[i] = 0.; continue; } vec4 q = OQ[i]; O[i] = noise(x * q.x + q.z, y * q.y + (i == 9 ? P3.z : 0.), q.w); }
  float fine = h2(floor(x * 9.), floor(y * 9.), 61) - .5, rag = fine * .5 + (O[0] - .5) * .9; if (C >= 0. && W < 0. && W > -.6 && W + rag * .55 > 0. && !HARD(uses(p + wo * (.7 - W)))) W = .01;
  int zn = 0; float bd = 1e9; bool stp = pi >= 0 && SG(pi + 6) < 4.5; int lq = C < 0. ? ci : W < 0. ? wi : pi >= 0 && P + rag * (stp ? .3 : 1.) < 0. ? pi : -1, lk = lq < 0 ? -1 : int(SG(lq + 11) + .5) - 16;
  vec2 lay = vec2(0.); if (lk >= 0) { vec2 a = vec2(SG(lq), SG(lq + 1)), d = normalize(vec2(SG(lq + 2), SG(lq + 3)) - a), e = p - a; lay = vec2(d.x * e.y - d.y * e.x, SG(lq + 7) + dot(d, e)); }
  if (W >= 0. && C >= 0. && wi >= 0 && SG(wi + 11) > 15.5 && ((int(SG(wi + 11) + .5) - 16) >> 4 & 15) == 11) W = max(W, C); // a verge runs into the field beyond without a worn rim
  bool sod = false; if (lk >= 0) { int foot = ((lk >> 4) & 15) - 1, i = C < 0. || W >= 0. ? lk & 15 : foot < 0 ? lk & 15 : foot; vec4 m = ST[i]; int t = int(m.w + .5); sod = C >= 0. && W < 0. && i == 10; if (sod) WANT(${T('soil')}, MEADOW, .1, p) else WANT(t, m.rgb, C < 0. || W >= 0. ? .2 : .35, t > 20 && t < 26 ? lay : p) }
  else if (C < 0.) { int surf = int(SG(ci + 11) + .5), cls = int(SG(ci + 6) + .5), so = GI[19] + int(SG(ci + 13) + .5) * 2, s0 = GI[20] + int(gf(so)) * 3, sn = int(gf(so + 1)), strip = -1; float d = abs(cl_), j0 = SG(ci + 9), j1 = SG(ci + 10), tot = SG(ci + 8), walk = SG(ci + 5), to = min(ct - j0, tot - ct - j1), sa = 0., sb = 0.; bool mid = false; for (int q = 0; q < sn; q++) { int kd = int(gf(s0 + q * 3) + .5); float a = gf(s0 + q * 3 + 1), b = gf(s0 + q * 3 + 2); if (cl_ >= a && cl_ < b) { strip = kd; sa = a; sb = b; } if (q > 0 && kd == 0 && int(gf(s0 + q * 3 - 3) + .5) == 0 && abs(cl_ - a) < .12) mid = true; }
    if (strip == 3 && to > 3.) { if (d > 1.45) WANT(${T('walk')}, ${v3(0xa89c9c)}, .4, vec2(cl_, ct)) else WANT(${T('grass')}, ${v3(0x48663a)}, .2, p) }
    else if (surf == 2) { if (C > -.7 && sat((C + .7) / .7 + (O[4] - .5) * 1.4) > fine + .5) WANT(${T('grass')}, ${v3(0x46603a)}, .2, p) else { WANT(${T('dirt')}, ${v3(0x8f8068)}, .2, p) if (abs(d - .8) < .35) pre = .86; } }
    else { WANT(${T('road')}, surf == 1 ? ${v3(0x5c554e)} : ${v3(0x504a4e)}, .2, p) if (C > -.25) post = .75;
      if (strip == 1 && to > 5.) { pre = 1.12; if (abs(d - min(abs(sa), abs(sb))) < .16 && min(abs(cl_ - sa), abs(cl_ - sb)) < .16 || fract(ct / 6.) < .03) la = .75; }
      else { if (cls >= 2 && surf == 0 && mid && to > 4. && fract(ct / 5.4) < .55) la = .7; if (cls < 2 && SG(ci + 12) < .5 && d > .12 && d < .3 && to > 4.) { la = .8; lc = ${v3(0xa88a34)}; } else if (walk > 1. && C < -.4 && fract(cl_ / 1.3) < .42 && (j0 > 0. && ct > j0 + .4 && ct < j0 + 3.2 || j1 > 0. && tot - ct > j1 + .4 && tot - ct < j1 + 3.2)) la = 1. - (1. - la) * .2; } } }
  else if (W < 0.) { int so = GI[19] + int(SG(wi + 13) + .5) * 2, s0 = GI[20] + int(gf(so)) * 3, sn = int(gf(so + 1)); float to = min(wt - SG(wi + 9), SG(wi + 8) - wt - SG(wi + 10)); WANT(${T('walk')}, SG(wi + 11) == 1. ? ${v3(0xa39a88)} : ${v3(0xa89c9c)}, .4, vec2(wl, wt)) if (to > 3.) for (int q = 0; q < sn; q++) if (int(gf(s0 + q * 3) + .5) == 2 && wl >= gf(s0 + q * 3 + 1) && wl < gf(s0 + q * 3 + 2)) WANT(${T('grass')}, ${v3(0x48663a)}, .2, p) }
  else if (pi >= 0 && P + rag * (stp ? .3 : 1.) < 0.) { if (!stp) WANT(${T('dirt')}, ${v3(0x8f8068)}, .2, p) else { WANT(${T('walk')}, ${v3(0xa39a88)}, .4, vec2(pl, pt) * 2.) if (fract(pt / 1.1) < .3) pre = .55; } }
  else { zn = zone(p + (vec2(O[1], O[2]) - .5) * 1.6); if (on && !(GI[26] == 1 && zn != 5)) { int a = gu(GI[31] + cell * 2), b = gu(GI[31] + cell * 2 + 1); for (int q = a; q < b; q++) { int o = GI[21] + q * 2; vec2 s0 = vec2(gf(o), gf(o + 1)), d = vec2(gf(o + 2), gf(o + 3)) - s0; bd = min(bd, length(p - s0 - d * clamp(dot(p - s0, d) / dot(d, d), 0., 1.))); } }
    float wob = bd + (O[3] - .5) * 1.6 + fine * .5; if (wob < 1.5) { A = vec3(.035, .055, .06); float r = noise(x * 1.1, y * 1.1, 2.); if (r > .66) A = mix(A, vec3(.2, .22, .22), (r - .66) * 1.4); refl = .07; n = vec3(0., 0., 1.); return A; }
    if (wob < 2.4) WANT(${T('dirt')}, ${v3(0x75674e)}, .2, p) else if (zn == 4) { WANT(${T('grass')}, ${v3(0x48663a)}, .2, p) for (int q = 0; q < GI[25]; q++) { int o = GI[22] + q * 5; vec2 d = p - vec2(gf(o), gf(o + 1)); float a = gf(o + 3), u = d.x * cos(a) + d.y * sin(a), v = d.y * cos(a) - d.x * sin(a), r = length(d); if (gf(o + 4) > .5) { WANT(${T('dirt')}, ${v3(0x8f8068)}, .2, p) break; } if (abs(u) < 1.3 || abs(v) < 1.3 || abs(r - 7.) < 1. || r < 3.4) WANT(${T('walk')}, ${v3(0xa39a88)}, .4, p) } } else wild = true; }
  if (wild && GI[40] > 0 && bd >= 4. && on && uses(p) == 0) { float fd, along, tall; int o = farm(p, cell, fd, along); if (o >= 0) { A = crop(o, p, fd, along, tall);
#ifdef REGION
      sortOf = 16 + int(gf(o + 23) + .5) * 12 + sown;
#endif
#ifdef RELIEF
      cover = vec4(tall, 0., 0., .12) * sat(min(C, min(W, P)) - .1);
#endif
      return A; } }
  int k = 0, part = 0; bool hard = false; float wd = 14., fa = 0., fb = 0., gv = 0., lean = 1.; vec2 j = vec2(0.), i9 = floor(p * 9.);
  if (wild) { fa = h2(i9.x, i9.y, 63) - .5; fb = h2(i9.x, i9.y, 64) - .5; j = (vec2(O[5], O[6]) - .5) * 1.3 + vec2(fa, fb) * .9; k = uses(p); int k1 = uses(p + j * .3); if (HARD(k1) != HARD(k)) k = k1; else if (!HARD(k)) { int k2 = uses(p + j); if (!HARD(k2)) k = k2; } hard = HARD(k); wd = wall(p); lean = n.z + fa * .12;
    // Garden and paving rules read at most four of the 21 fields. Avoid
    // generating noise for every other possible ground use at this pixel.
    N[6] = 0.;
    int field = lean < (hard ? .72 : .86) ? 7 : k >= 20 || k == 12 || k == 17 ? 6 :
      k == 14 ? 8 : k == 18 ? 9 : k == 11 ? 10 : k == 13 || k == 15 ? 0 : 11;
    int count = k == 0 ? 13 : field == 11 ? 4 : field == 0 ? 1 : 2;
    for (int l = 0; l < count; l++) {
      int i = k == 0 ? (l < 6 ? l : l + 8) : l == 0 ? 5 : field + l - 1;
      vec4 q = NQ[i]; N[i] = fbm(x * q.x + q.z, y * q.y + (i == 20 ? P3.z * .4 : 0.), q.w); }
    gv = .55 * N[5] + .34 * (h2(floor(x * 5.), floor(y * 5.), 2) - .4);
#ifdef RELIEF
    lean = max(lean, .6);
#endif
    if (k != 0) { if (lean < .6) { WANT(${T('stone')}, ${v3(0x8d8272)}, .5, p) mN = vec3(n.xy / max(length(n.xy), 1e-6), 0.); mQ = P3; part = 1; } else if (lean < (hard ? .72 : .86)) part = 2; else if (k >= 20) { int q = GI[24] + (k - 20) * 4; WANT(int(gf(q + 3) + .5), vec3(gf(q), gf(q + 1), gf(q + 2)), .35, p) } else if (k == 12) WANT(${T('walk')}, ${v3(0x98908a)}, .5, p) else if (k == 14) WANT(${T('road')}, ${v3(0x5b5955)}, .2, p) else if (k == 17) WANT(${T('road')}, ${v3(0x6a6158)}, .2, p) else if (k == 18) WANT(${T('dirt')}, ${v3(0x968a74)}, .2, p) } }
  if (mT >= 0) { A = groundMat(mT, mC, mA, mQ.x > -1e8 ? mQ : vec3(mP, 0.), mN) * pre; A = mix(A, lc, la) * post; }
  if (lk >= 0) { int kerb = (lk >> 8) & 3; float u = lay.x, v = lay.y; if (C < 0. || W >= 0.) { hooves(A, refl, lk & 15, u, v, SG(lq + 4), float((lk >> 10) & 31) / 31., C < 0. ? min(((lk >> 15) & 1) > 0 ? 99. : v - SG(lq + 9), ((lk >> 16) & 1) > 0 ? 99. : SG(lq + 8) - v - SG(lq + 10)) : 9., p, rag, kerb, C < 0. ? min(v, SG(lq + 8) - v) : 9.); if (refl > 0.) n = vec3(0., 0., 1.); if (stp && C >= 0. && fract(v / 1.1) < .3) A *= .55; }
    else { if (sod && kerb == 0) A = mix(A, vec3(.13, .1, .066), .6 * sat((.55 - C + rag * .9) * 2.));
#ifdef RELIEF
      if (sod) cover = vec4(.05 + .4 * sat((C - .5) * .9) * (.4 + O[0]), 0., 0., .06);
#endif
      float w = kerb == 1 ? .26 : .18, len = kerb == 1 ? 1.1 : 2.6; if (kerb > 0 && C < w) A = (kerb == 1 ? ${v3(0xa09a8e)} : ${v3(0x66553f)}) * (.84 + .26 * h2(floor(v / len), float(kerb), 80) - (fract(v / len) * len < .06 ? .3 : 0.) - (C > w - .05 ? .2 : 0.)); } }
#ifdef MAPPING
  // Mown grass in parks: short, on gently uneven ground.
  if (!wild && zn == 4 && mT == ${T('grass')}) cover = vec4(.1 + .16 * sat((fbm(x * .045 + 30., y * .045, 71.) - .45) * 6.), 0., 0., .6 * fbm(x * .15, y * .15, 73.) + .15 * fbm(x * .7, y * .7, 74.)) * sat(min(C, min(W, P)) - .1);
#endif
#ifdef REGION
  if (lk >= 0) sortOf = sod ? 1 : (C < 0. || W >= 0.) && SR[lk & 15] > 0. ? 7 : 0; else if (!wild && zn == 4) sortOf = 5;
  else if (wild && k != 0) sortOf = part == 2 ? 1 : k == 10 || k == 19 ? 5 : k == 16 ? 2 : k == 13 || k == 15 || k == 11 ? 6 : 0;
#endif
  if (!wild || part == 1) return A;
  if (k != 0) { float grow = sat((N[6] - .62) * 8.);
    if (part == 2) { A = G(LUSH, .5); A = mix(A, SCRUB, sat((N[7] - .4) * 5.) * .8); A = mix(A, EARTH, sat((.74 - n.z) * 9.)); }
    else if (k >= 20 || k == 12 || k == 17) A = mix(A, G(MOSS, .55), (k >= 20 ? .6 : k == 12 ? .7 : .5) * grow); else if (k == 14) A = mix(A, EARTH, .5 * sat((N[8] - .6) * 6.)); else if (k == 18) A = mix(A, MEADOW, .75 * sat((N[9] - .53) * 6.));
    else if (k == 13 || k == 15) { ivec2 b = ivec2(floor(p + .5)); float a = b.x >= 0 && b.y >= 0 && b.x < GI[36] && b.y < GI[37] ? gf(GI[23] + gu(GI[30] + b.y * GI[36] + b.x)) : 0., u = x * cos(a) + y * sin(a), v = y * cos(a) - x * sin(a), plot = k == 15 ? h2(floor(u / 7.), floor(v / 11.), 5) : h2(floor(u / 5.), floor(v / 6.), 6); bool path = k == 15 && (fract(u / 7.) < .1 || fract(v / 11.) < .07); A = G(path ? MEADOW : EARTH, .55);
      if (!path && plot > .16) { vec3 c = plot > .8 ? LUSH : plot > .6 ? MEADOW : plot > .4 ? MOSS : LUSH * vec3(.8, 1.25, .9); if (fract(v / 1.1) < .55 && h2(floor(u * 2.2), floor(v / 1.1), 8) > .22) A = G(c, .7); } }
    else if (k == 11) A = mix(G(EARTH, .6), MEADOW, .8 * sat((N[10] - .5) * 5.));
    else { A = mix(G(LUSH, .6), MEADOW, max(0., (k == 10 ? .25 : .5) + .6 * (N[11] - .5) + GK.x * .8)); if (k == 16) A = mix(A, G(DRY, .7), .55 * sat((N[12] - .42) * 4.)); if (k == 19) A = G(MOSS, .5); A = mix(A, EARTH, .55 * sat((N[13] - .64) * 9.)); } }
  else { vec2 gr = -n.xy / n.z; float mid = N[1], steep = length(gr), wet = sat(rd(2, p) + (mid - .5) * .7 - GK.x), wood = sat((rd(3, p) * GK.y + (mid - .5) * .35 - .36) * 3.), dry = sat(.28 + GK.x + gr.y * 1.5 + (N[0] - .5) * 2.4 + (mid - .5) * .9 - wet * 1.1 + steep * .5), scrub = sat((N[2] - .5 + .16 * dry + .1 * steep) * 9.) * (1. - wet * .8) * (1. - wood * .7), rock = sat((steep - .42 + (N[3] - .5) * .7) * 3.), bank = sat(1. - (bd - 1.4) / (2.2 + 3.4 * mid)), tw = sat(1. - rd(4, p) / 9.), worn = tw * tw * (3. - 2. * tw) * sat(.2 + mid), flower = sat((N[4] - .56) * 9.) * (1. - wood) * (1. - scrub * .6), q;
#ifdef REGION
    // The country of 1904. How far the ground has been let go comes with the map of the woods, as numbers below nothing, in the same shape as the thickets
    // of green.mjs: close, even turf where beasts graze, long pale grass where nobody does, heather and bent on the hills. All of it changes over hundreds of metres.
    float left = sat(-rd(3, p) + (mid - .5) * .35), broad = N[0], up = sat((P3.z - 66.) / 50. + (broad - .5) * .9 + (mid - .5) * .3) * (1. - wood), rough = smoothstep(.12, .8, left);
    dry *= .62; scrub = rough * .5 * (1. - wet) * (1. - wood); flower *= .35 + .5 * rough;
    #define BLEND(c, a, lo) q = a; if (q > .01) A = mix(A, G(c, lo), q);
    sortOf = up > .5 ? 3 : wood > .5 ? 4 : rough > .5 ? 2 : 1;
    vec3 turf = mix(MEADOW, LUSH, .3 + .5 * (broad - .5));
    A = G(mix(turf, mix(MEADOW, DRY, .5), rough * .75), .66) * (.86 + .28 * N[14]); float s1 = sat(wet * 1.1), s2 = sat((dry - .2) * .8);
    BLEND(LUSH, s1 * s1 * (3. - 2. * s1) * .8, .56) BLEND(DRY, s2 * s2 * (3. - 2. * s2) * .6, .68) BLEND(SCRUB, scrub * .5, .55)
    BLEND(mix(SCRUB, vec3(.115, .078, .055), .4 + .5 * sat((N[2] - .42) * 4.)), up * .8, .66)
    BLEND(MUD * .8, smoothstep(.945, 1., rd(2, p) + (N[15] - .5) * .1) * .85, .5) // where the river laps
    BLEND(FLOOR, wood * .9, .55) BLEND(MOSS, wood * sat((N[16] - .52) * 6.) * .85, .55) BLEND(EARTH, .3 * sat((N[17] - .72) * 9.) * rough * (1. - wet), .65)
#else
    #define BLEND(c, a, lo) q = a; if (q > .01) A = mix(A, G(c, lo), q);
    A = G(MEADOW, .6) * (.78 + .5 * N[14]); float s1 = sat(wet * 1.25), s2 = sat(dry * 1.15); BLEND(LUSH, s1 * s1 * (3. - 2. * s1), .6) BLEND(DRY, s2 * s2 * (3. - 2. * s2), .68) BLEND(SCRUB, scrub * (.35 + .6 * sat((N[15] - .47) * 7.)), .45) BLEND(FLOOR, wood * .9, .55) BLEND(MOSS, wood * sat((N[16] - .52) * 6.) * .85, .55) BLEND(EARTH, .75 * sat((N[17] - .66 + .1 * dry) * 9.) * (1. - wet), .65)
#endif
#ifdef RELIEF
    flowering = wet < .8 ? flower : 0.; flower = 0.;
#endif
    if (flower > .05 && wet < .8) { vec2 i = floor(p * 1.9); if (h2(i.x, i.y, 11) < flower * .2) A = mix(A, GS[9 + (int(floor(N[18] * 3.99 + h2(i.x, i.y, 12) * 1.2)) & 3)], .48); }
    if (wet > .72 && steep < .16) { float pool = sat((N[19] - .63) * 12.) * sat((wet - .72) * 6.); A = mix(A, MUD, pool * .8); if (pool > .7) refl = .05; }
#ifdef RELIEF
    drynessOf = dry; streamside = bank; woodland = wood; trodden = worn; scrubland = scrub; rock = 0.;
#endif
    if (rock > .02) A = mix(A, ROCK * (.5 + .75 * N[20]) * (abs(O[9] - .5) < .03 ? .8 : 1.), sat(rock * 1.4 - .25 * h2(floor(x * 2.), floor(y * 2.), 35) + fa * .5));
    BLEND(MUD, bank * .9, .6) if (bank > .5 && h2(floor(x * 2.4), floor(y * 2.4), 36) > .72) A = mix(A, ROCK, .7); BLEND(EARTH, worn * .75, .65) }
#ifdef MAPPING
${COVER}
#endif
  // where it meets walls, fences and pavements
  if (hard) { if (!HARD(uses(p + j * 1.1))) A = mix(A, G(MOSS, .55), .5); A *= 1. - .24 * sat(1. - wd / .7); } else { A = mix(A, EARTH, .72 * sat((1.05 - wd) * 1.3 + fa * .5) * sat(.35 + 1.1 * O[7])); A = mix(A, EARTH, .7 * sat(1. - min(C, min(W, P)) / (.35 + 1.1 * O[8]) + fb * .4)); }
  return A;
}
`;
