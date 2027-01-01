// Materials that aren't walls: canvas, cloth, bark, wicker, hide, heap, rough, pots. Texture is worked out where the
// thing is, never stored.
//   s.material({ type: 'canvas', c: srgb(0xd8ccb0), c2: srgb(0x8a3a30), stripe: .3, dir: 0, age: .4 })
// c and c2 are linear colours, age 0..1 as for walls. Everything else has a sensible value if left out.
//   dir    an angle in the frame the kit draws in, along the front of the thing; it turns with the kit. For goods
//   standing at any angle give axis: [x, y, z] instead: the way the grain, trunk or pole runs.
//   round  see round.mjs; or call s.smooth(from) after drawing.
// Costs: a material is a row of 48 bytes, as before, and a mesh stays at 20 bytes a corner, round or not.
// STUFF is for any fragment shader, view/life-gl.mjs too. It needs h3(), noise() and fbm() with their noise picture:
// put NOISE before it and pass noiseTex (stage.p.noiseTex).
//   vec3 colour = stuff(type, c, c2, w, d, x, axis, own, age, p, n, px);
//     w, d, x: the settings in the order they stand below. axis: vec3(0) for none. own: 0..1, different for every
//     piece. p, n: where, in metres, and which way, in the MODEL'S OWN frame, so that nothing swims when it moves. px:
//     metres to a pixel.
//   Afterwards stuffBump is what to add to n before lighting it (same frame), and stuffGloss how much it shines, 0..1.
import { asin, atan2, cos, hypot, sin } from '../prototype/core/sums.mjs';
export const STUFFS = { canvas: 31, cloth: 32, bark: 33, wicker: 34, hide: 35, heap: 36, rough: 37, pots: 38 };
// name: [w, d, x] by the names a kit uses, and what they are if left out.
export const SETTINGS = {
  canvas: [['stripe', 0]], // metres a stripe, 0 for plain, c2 the other colour; stripes and seams run across dir
  cloth: [
    ['fold', 0.12],
    ['check', 0],
  ], // metres from fold to fold; metres of a woven check in c2, 0 for none
  bark: [
    ['ridge', 0.8],
    ['moss', 0.35],
  ], // 0 smooth (beech) to 1 deep (oak); how much moss in c2, on the north side and low down. axis: the limb
  wicker: [['row', 0.035]], // metres of one row
  hide: [
    ['patches', 0],
    ['wool', 0],
  ], // share in c2; 1 for a sheep
  heap: [
    ['size', 0.09],
    ['long', 0],
    ['leafy', 0],
  ], // metres of one thing; 0 round to 1 like a carrot or a fish; share that is leaves. Colours lie between c and c2
  rough: [['board', 0.18]], // metres of a board, 0 for one piece. dir or axis: the grain
  // metres that the glaze c2 has run down from the rim; how high the rim is in the frame the kit draws in, when the
  // material is made
  pots: [
    ['drip', 0.05],
    ['rim', 0],
  ],
};
const turned = d => 1 + (((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
// The last eight numbers of a row of the material table.
export function stuffRow(m) {
  const S = SETTINGS[m.type],
    v = i => (S[i] ? +(m[S[i][0]] ?? S[i][1]) : 0),
    A = m.axis,
    l = A && (hypot(...A) || 1),
    dir = A ? atan2(A[1], A[0]) : m.dir;
  return [
    m.age ?? 0.35,
    v(2),
    A ? asin(Math.max(-1, Math.min(1, A[2] / l))) : 0,
    m.org[2],
    packed(m.c2),
    v(0),
    v(1),
    dir == null ? 0 : turned(dir),
  ];
}
export const NOISE = `
uniform sampler2D noiseTex;
float h3(float x, float y, float z) { uint h = uint(int(x)) * 374761393u ^ uint(int(y)) * 668265263u ^ uint(int(z)) * ${(2147483647 ^ 0x5bd1e995) >>> 0}u; h = (h ^ (h >> 13)) * 1274126177u; h = (h ^ (h >> 15)) * 0x85ebca6bu; return float(h ^ (h >> 16)) / 4294967296.0; }
float fbm(float x, float y, float z) { return texture(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128.).r; }
float noise(float x, float y, float z) { return texture(noiseTex, (vec2(x, y) + vec2(17., 39.) * z) / 128.).g; }
#define sat(x) clamp(x, 0., 1.)
`;
export const STUFF = `
vec3 stuffBump; float stuffGloss;
vec3 stuff(int T, vec3 c, vec3 c2, float w, float dry, float extra, vec3 axis, float own, float age, vec3 p, vec3 n, float px) {
  bool top = abs(n.z) > .72, led = dot(axis, axis) > .5;
  vec3 A = led ? axis : vec3(0., 0., 1.), e1 = abs(A.z) > .9 ? vec3(1., 0., 0.) : normalize(vec3(-A.y, A.x, 0.)), e2 = cross(A, e1); // round about an axis
  float roll = atan(dot(n, e2), dot(n, e1)), run_ = dot(p, A);
  // Across and up on this face, and the two directions that go with them.
  vec3 tx = top ? vec3(1., 0., 0.) : normalize(vec3(-n.y, n.x, 0.) + vec3(1e-6, 0., 0.)), ty = top ? vec3(0., 1., 0.) : cross(n, tx);
  vec2 q = top ? p.xy : vec2(abs(n.x) > abs(n.y) ? p.y * sign(n.x) : -p.x * sign(n.y), p.z), b = vec2(0.);
  float z = own * 37., k = 1.;
  stuffGloss = 0.;
  if (T == 31) {
    float front = led ? run_ : abs(n.x) > abs(n.y) ? p.y : p.x;
    if (led) q = vec2(front, dot(p.xy, vec2(-A.y, A.x)) + p.z);
    float weave = (noise(q.x * 38., q.y * 6., z) + noise(q.x * 6., q.y * 38., z + 2.) - 1.) * sat(1.4 - px * 14.);
    vec2 g = mat2(.8, .6, -.6, .8) * q; float sagx = fbm(p.x * 1.1 + z, p.y * 1.1, 5.), wide = fbm(g.x * .9 + z, g.y * .9, 3.), run = noise(q.x * 5. + z, q.y * .7, 9.);
    if (w > 0.) { // stripes run down the slope: along whichever way it is steeper
      float a = front, s = (a + (fbm(p.x * 1.7, p.y * 1.7 + p.z, z) - .5) * w * .45) / w, e = abs(fract(s * .5) - .5) * 2., in2 = mix(.5, smoothstep(.46, .54, e), sat(2. - px / w));
      c = mix(c, c2, in2 * mix(1., .72, wide * (.4 + age)));
    }
    float seam = abs(fract(front / .9 + own) - .5) * .9;
    k = .86 + .3 * wide + .2 * weave - .2 * sat(1. - seam / .025) * sat(1.5 - px * 8.);
    c = mix(c, vec3(.13, .105, .07), sat((wide * .55 + run * .5 - .62 + .22 * age) * 2.6) * .55); // rain and thumbs
    b = vec2(sagx - .5, wide - .5) * 1.5 + (vec2(fbm(g.x * 1.9, g.y * 1.4, z), fbm(g.y * 1.7 + 3., g.x * 2.1, z)) - .5) * .5;
  } else if (T == 32) {
    if (led) q = vec2(run_, p.z);
    float f = w > 0. ? w : .12, bend = (fbm(q.x * 1.6 + z, q.y * .9, 4.) - .5) * 5., a = q.x / f * 3.1416 + bend + q.y * 1.3 * sin(z + q.x * 2.), fold = sin(a), s2 = sin(a * .47 + 1.7);
    float fine = sat(1.5 - px / f);
    if (dry > 0.) { vec2 g = abs(fract(q / dry + .1 * bend * .1) - .5); c = mix(c, c2, (step(.36, g.x) + step(.36, g.y)) * .5 * sat(1.6 - px / dry)); }
    k = .92 + .17 * fold * fine + .12 * s2 + .16 * (fbm(q.x * 3., q.y * 3., z) - .5) + .1 * (noise(q.x * 60., q.y * 60., 2.) - .5) * sat(1. - px * 20.);
    c = mix(c, c * vec3(1.15, 1.1, 1.02) + .015, sat(fbm(q.x * 2.2, q.y * 2.2, z + 7.) * 2. - 1.1) * (.4 + age)); // worn pale at the bends
    b = vec2(cos(a) * .75 * fine + .35 * cos(a * .47 + 1.7), .3 * sin(q.y * 9. + bend));
  } else if (T == 33) {
    float g = roll * 2.2 + .5 * (fbm(run_ * .8, z, 3.) - .5), deep = .25 + .75 * w;
    float r1 = noise(g * 5.5, run_ * mix(3.4, 1.25, w) + z, 5.), r2 = noise(g * 13. + 7., run_ * 3.1 + z, 6.), ridge = abs(r1 * .65 + r2 * .35 - .5) * 2., crack = sat(1. - ridge * 2.8) * deep * sat(1.6 - px * 7.);
    float ring = noise(z, run_ * 9., 8.), patchy = fbm(g * 1.3 + z, run_ * .9, 11.);
    k = mix(1. + .16 * (ring - .5), 1.08 - .62 * crack + .24 * (r2 - .5), sat(w * 1.5 + .2)) * (.82 + .36 * patchy) * (1. - .26 * exp(-max(0., p.z) * .7));
    float north = sat(.55 + .6 * n.y - .15 * n.x), m = sat((north * .7 + .5 * patchy + .34 * exp(-max(0., p.z) * .4) - 1.12 + .75 * dry) * 2.) * step(.01, dry) * (.35 + .65 * r1);
    c = mix(c, c2 * (.6 + .5 * r2), m * .7);
    c = mix(c, vec3(.3, .31, .27), sat((noise(g * 2.3 + 3., run_ * 1.9, z + 4.) - .72) * 9.) * .4 * (1. - m)); // lichen
    if (led) { tx = normalize(cross(A, n) + vec3(1e-6)); ty = A; }
    b = vec2((noise(g * 5.5 + .35, run_ * mix(3.4, 1.25, w) + z, 5.) - r1) * 3.2 * deep, (r2 - .5) * .5);
  } else if (T == 34) {
    if (led && !top) q.x = roll * .3 + run_;
    float H = w > 0. ? w : .035, row = floor(q.y / H), col = q.x / (H * 2.1) + .5 * mod(row, 2.), u = fract(col) - .5, v = fract(q.y / H) - .5, fine = sat(1.7 - px / H * .8), over = cos(u * 6.2832);
    k = mix(.82, (.62 + .5 * over) * (1. - 1.7 * v * v) + .22 * (h3(floor(col), row, z) - .5), fine);
    c = mix(c, c * vec3(.62, .55, .45), sat(fbm(q.x * 1.8, q.y * 1.8, z) * 1.8 - .7) * .6);
    b = vec2(-sin(u * 6.2832) * .8, v * 1.7) * fine;
  } else if (T == 35) {
    vec3 s = p * (dry > .5 ? 13. : 9.);
    float hair = noise(s.x * .6 + s.z * .5 + z, s.y * 3. + s.x * .4, 3.), curl = noise(s.x + z, s.y + s.z, 5.), big = fbm(p.x * 1.4 + z, p.y * 1.4 + p.z * 1.1, 7.);
    c = mix(c, c2, smoothstep(-.03, .03, w * 1.1 - .05 - fbm(p.x * .9 + z * 1.7, p.z * 1.1 + p.y * .6 + z, 9.) + (hair - .5) * .06) * step(.001, w));
    if (dry > .5) { k = .74 + .5 * curl * sat(1.6 - px * 7.) + .14 * big; b = (vec2(curl, noise(s.y + 3., s.x + s.z, 6.)) - .5) * 1.6; c = mix(c, c * vec3(.8, .7, .52), sat(.5 - n.z) * .5); }
    else { k = .84 + .2 * hair + .24 * big; stuffGloss = .12 * sat(n.z + .3); b = vec2(hair - .5, big - .5) * .5; }
    k *= .86 + .22 * sat(n.z * .5 + .5);
  } else if (T == 36) {
    // In space, not on a wall: cells of one thing each, the nearest of the eight round about. Long things lie every way, some three to a side.
    float S = w > 0. ? w : .09, fine = sat(1.9 - px / S * .75), d1 = 9., d2 = 9., id = 0., lie = own * 6.28 + 1.7 * floor(fbm(p.x * 1.3 + z, p.y * 1.3 + p.z, 5.) * 6.);
    vec3 off = vec3(0.), u = vec3(cos(lie), sin(lie), 0.), g = (p - u * dot(p, u) * .66 * dry) / S, at = floor(g - .5);
    for (int i = 0; i < 8; i++) { vec3 o = at + vec3(i & 1, i >> 1 & 1, i >> 2); float r1 = h3(o.x, o.y, o.z + 21.), r2 = h3(o.y, o.z, o.x + 47.), r3 = fract(r1 * 13.7 + r2 * 5.1); vec3 e = o + .5 + (vec3(r1, r2, r3) - .5) * .55 - g; float d = length(e); if (d < d1) { d2 = d1; d1 = d; off = e; id = fract(r1 * 7.7 + r2 * 3.1); } else d2 = min(d2, d); }
    float gap = sat((d2 - d1) * 3.), pick = fract(id * 5.3), leaf = step(fract(id * 17.3), extra);
    c = mix(c, c2, smoothstep(.2, .8, pick)) * vec3(.88 + .28 * fract(id * 9.1), .9 + .2 * fract(id * 3.7), .92 + .16 * fract(id * 6.1));
    c = mix(c, vec3(.075, .13, .03) * (.6 + .9 * fract(id * 11.)), leaf * .9);
    k = mix(.78, (.3 + .76 * gap) * (1.16 - .5 * d1), fine) * (1. + leaf * .4 * (noise(q.x * 40., q.y * 40., z) - .5));
    stuffBump = -off * 1.25 * fine; stuffGloss = .16 * gap * fine * (1. - leaf);
    return c * max(k, .05);
  } else if (T == 37) {
    vec2 g = q; if (led) { vec3 B = cross(n, A); float m = length(B); g = vec2(run_, m > .3 ? dot(p, B / m) : p.z); if (w <= 0.) g.y = roll * .12; }
    float W = w > 0. ? w : 9., board = floor(g.y / W + own), warp = (noise(g.x * .9, board, z) - .5) * .05, e = abs(fract(g.y / W + own) - .5) * W, edge = W * .5 - e, one = h3(board, floor(z), 31.);
    float grain = noise(g.x * 1.3 + one * 30., (g.y + warp) * 42., z), long_ = fbm(g.x * .7 + one * 17., g.y * 9., z + 2.), saw = noise(g.x * 26., g.y * 2., 5.);
    vec2 kn = vec2(g.x / .8 + one * 5., board); float kx = (fract(kn.x) - .2 - .6 * h3(floor(kn.x), board, 33.)) * .8, ky = (fract(g.y / W + own) - .5) * W, knot = sat(1. - length(vec2(kx * .7, ky)) / .035) * step(.45, h3(floor(kn.x), board, 34.)) * step(.5, w * 20.);
    k = (.78 + .34 * one) * (.8 + .26 * grain * sat(1.5 - px * 16.) + .28 * long_ + .08 * (saw - .5));
    float grey = sat(.25 + .7 * age + .5 * (long_ - .5) + .2 * n.z); c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(1.05, 1., .93), grey * .7);
    k *= 1. - .62 * sat(1. - edge / .012) * step(.001, w) * sat(1.6 - px * 14.); k *= 1. - .55 * knot;
    c = mix(c, vec3(.07, .055, .04), sat((fbm(q.x * 1.7, q.y * 1.7, z + 6.) - .62) * 4.) * (.25 + .4 * age));
    b = vec2(0., (noise(g.x * 1.3 + one * 30., (g.y + warp) * 42. + .4, z) - grain) * 1.1); if (led) { ty = normalize(cross(n, A) + vec3(1e-6)); tx = A; }
  } else if (T == 38) {
    float run = noise(roll * 3. + z, z, 5.), line = w * (.6 + .8 * run);
    float g = w > 0. ? smoothstep(-.015, .015, line - max(0., dry - p.z)) : 0.;
    c = mix(c, c2, g); k = .86 + .22 * fbm(p.x * 6. + z, p.z * 6. + p.y * 5., 3.) + .07 * (h3(floor(p.x * 30.), floor(p.y * 30.), floor(p.z * 30.)) - .5);
    stuffGloss = .85; b = vec2(noise(p.x * 9., p.z * 9., z) - .5) * .12;
  }
  stuffBump = (tx * b.x + ty * b.y) * .55;
  return c * max(k, .05);
}`;
// The same colours for the slow tracer, without the bumps.
export function stuffed(m, px, py, pz, nx, ny, nz, seed, noise, fbm, h3, o) {
  const T = STUFFS[m.type],
    cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
    c = [...m.c],
    c2 = m.c2 || m.c,
    R = stuffRow({ org: [0, 0, 0], ...m }),
    w = R[5],
    dry = R[6],
    extra = R[1],
    age = m.age ?? 0.35,
    own = seed < 0 ? -seed % 1 : cl(seed),
    z = own * 37,
    top = Math.abs(nz) > 0.72,
    qx = top ? px : Math.abs(nx) > Math.abs(ny) ? py : px,
    qy = top ? py : pz,
    mix = (d, t) => {
      for (let i = 0; i < 3; i++) c[i] += (d[i] - c[i]) * t;
    },
    fr = x => x - Math.floor(x);
  let k = 1;
  if (T === 31) {
    const wide = fbm(qx * 0.9 + z, qy * 0.9, 3),
      run = noise(qx * 5 + z, qy * 0.7, 9),
      a = Math.abs(nx) > Math.abs(ny) ? py : px;
    if (w > 0) {
      const s = (a + (fbm(px * 1.7, py * 1.7 + pz, z) - 0.5) * w * 0.45) / w;
      if (Math.abs(fr(s * 0.5) - 0.5) * 2 > 0.5) mix(c2, 1 - 0.28 * wide * (0.4 + age));
    }
    k = 0.86 + 0.3 * wide;
    mix([0.13, 0.105, 0.07], cl((wide * 0.55 + run * 0.5 - 0.62 + 0.22 * age) * 2.6) * 0.55);
  } else if (T === 32) {
    const f = w || 0.12,
      bend = (fbm(qx * 1.6 + z, qy * 0.9, 4) - 0.5) * 5,
      a = (qx / f) * 3.1416 + bend + qy * 1.3 * sin(z + qx * 2);
    if (dry > 0 && (Math.abs(fr(qx / dry) - 0.5) > 0.36 || Math.abs(fr(qy / dry) - 0.5) > 0.36)) mix(c2, 0.6);
    k = 0.9 + 0.3 * sin(a) + 0.16 * (fbm(qx * 3, qy * 3, z) - 0.5);
  } else if (T === 33) {
    const g = atan2(ny, nx) * 2.2,
      r1 = noise(g * 5.5, pz * (3.4 + (1.25 - 3.4) * w) + z, 5),
      r2 = noise(g * 13 + 7, pz * 3.1 + z, 6),
      crack = cl(1 - Math.abs(r1 * 0.65 + r2 * 0.35 - 0.5) * 5.6) * (0.25 + 0.75 * w),
      patchy = fbm(g * 1.3 + z, pz * 0.9, 11);
    k = (1.08 - 0.62 * crack + 0.24 * (r2 - 0.5)) * (0.82 + 0.36 * patchy);
    if (dry > 0) mix(c2, 0.85 * cl(((0.55 + 0.6 * ny) * 0.7 + 0.5 * patchy - 1.12 + 0.75 * dry) * 3.5));
  } else if (T === 34) {
    const H = w || 0.035,
      row = Math.floor(qy / H),
      u = fr(qx / (H * 2.1) + 0.5 * (row & 1)) - 0.5,
      v = fr(qy / H) - 0.5;
    k = (0.62 + 0.5 * cos(u * 6.2832)) * (1 - 1.7 * v * v);
  } else if (T === 35) {
    const q = dry > 0.5 ? 13 : 9,
      big = fbm(px * 1.4 + z, py * 1.4 + pz * 1.1, 7);
    if (w > 0 && fbm(px * 0.9 + z * 1.7, pz * 1.1 + py * 0.6 + z, 9) < w * 1.1 - 0.05) mix(c2, 1);
    k =
      dry > 0.5
        ? 0.74 + 0.5 * noise(px * q + z, (py + pz) * q, 5) + 0.14 * big
        : 0.84 + 0.2 * noise(px * q * 0.6 + z, py * q * 3, 3) + 0.24 * big;
  } else if (T === 36) {
    if (extra > 0 && h3(Math.floor(qx / (w || 0.09)), Math.floor(qy / (w || 0.09)), 77) < extra)
      mix([0.075, 0.13, 0.03], 0.9);
    const S = w || 0.09,
      gx = qx / S / (1 + 2 * dry),
      gy = qy / S,
      I = Math.floor(gx),
      J = Math.floor(gy);
    let d1 = 9,
      d2 = 9,
      id = 0;
    for (let j = -1; j < 2; j++)
      for (let i = -1; i < 2; i++) {
        const a = h3(I + i, J + j, Math.floor(z) + 21),
          b = h3(I + i, J + j, Math.floor(z) + 22),
          d = hypot(I + i + 0.5 + (a - 0.5) * 0.8 - gx, J + j + 0.5 + (b - 0.5) * 0.8 - gy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = fr(a * 7.7 + b * 3.1);
        } else d2 = Math.min(d2, d);
      }
    mix(c2, cl((fr(id * 5.3) - 0.2) / 0.6));
    k = (0.34 + 0.72 * cl((d2 - d1) * 3.2)) * (1.12 - 0.42 * d1);
  } else if (T === 37) {
    const up = m.axis && Math.abs(m.axis[2]) > 0.7 * hypot(...m.axis),
      [a, b] = up ? [qy, qx] : [qx, qy],
      W = w || 9,
      board = Math.floor(b / W + own),
      one = h3(board, Math.floor(z), 31),
      edge = W * 0.5 - Math.abs(fr(b / W + own) - 0.5) * W,
      long = fbm(a * 0.7 + one * 17, b * 9, z + 2),
      l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    k = (0.78 + 0.34 * one) * (0.8 + 0.26 * noise(a * 1.3 + one * 30, b * 42, z) + 0.28 * long);
    mix([l * 1.05, l, l * 0.93], 0.7 * cl(0.25 + 0.7 * age + 0.5 * (long - 0.5) + 0.2 * nz));
    if (w > 0 && edge < 0.012) k *= 0.45;
  } else if (T === 38) {
    if (w > 0 && dry - pz < w * (0.6 + 0.8 * noise(atan2(ny, nx) * 3 + z, z, 5))) mix(c2, 1);
    k = 0.86 + 0.22 * fbm(px * 6 + z, pz * 6 + py * 5, 3);
  }
  for (let i = 0; i < 3; i++) o[i] = Math.min(0.95, c[i] * Math.max(0.05, k));
}
// A second colour as one number, for the material table.
export const packed = c =>
  c
    ? 1 +
      (Math.round(Math.min(1, Math.sqrt(c[0])) * 255) * 65536 +
        Math.round(Math.min(1, Math.sqrt(c[1])) * 255) * 256 +
        Math.round(Math.min(1, Math.sqrt(c[2])) * 255)) /
        2
    : 0;
export const UNPACK =
  'vec3 unpacked(float v) { float k = (v - 1.) * 2.; vec3 q = vec3(floor(k / 65536.), floor(mod(k, 65536.) / 256.), mod(k, 256.)) / 255.; return q * q; }\n';
