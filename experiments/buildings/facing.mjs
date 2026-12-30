// How roofs, walls and windows look close to. Only in the game's own pass for solid things (FACING): the old pages, the ground and the leaves don't have it.
// Patterns are worked out in metres along the surface, in the building's own frame, in true sizes, and each part of a pattern fades into its average as it gets finer than a pixel: see span() and seam().
// Relief is a bent normal in stuffBump, as for the materials in stuff.mjs; the lighting pass adds it.
export const FACING = `
#ifdef FACING
vec3 inward = vec3(0., 0., -1.), sunward = vec3(0., 0., 1.); // which way the eye looks and where the sun is, in the building's own frame
// Metres along d, a direction lying in the surface, that one pixel covers.
float span(vec3 d, vec3 n) { return stuffPx * length(d - n * (dot(d, inward) / min(dot(n, inward), -.07))); }
// How much of a pixel f metres wide is covered by a line w wide whose middle is d away, when there is one line every gap metres.
float seam(float d, float w, float f, float gap) { return mix(clamp((w + f) * .5 - abs(d), 0., min(w, f)) / f, w / gap, smoothstep(.4, .85, f / gap)); }

// Moss and lichen. Yellow lichen likes old tiles in the sun, moss the north side, the laps and the eaves; some roofs have been relaid or scraped, and stay clean. t: this slate's own number. lap: how near a joint, where damp sits.
void overgrown(inout vec3 c, float years, vec3 n, float u, float v, float t, float lap, float clay) {
  years = sat((years - .1) * 1.7);
  if (years <= 0. || n.z < .2) return;
  float a = h3(ofWhom, 3., 91.), b = h3(ofWhom, 5., 92.), side = h3(ofWhom, floor(n.x * 2.5) * 7. + floor(n.y * 2.5), 93.), north = sat(.5 + .75 * n.y - .2 * n.x);
  float gold = years * smoothstep(.42, .8, a) * mix(.5, 1., clay) * mix(1., .55, north) * (.6 + .6 * side), moss = years * smoothstep(.4, .85, b) * (.35 + .85 * north) * (.55 + .7 * (1. - side));
  if (gold + moss < .03) return;
  float wide = fbm(u * .42 + ofWhom * 3.1, v * .5, 96.), near = fbm(u * 2.3 + ofWhom, v * 2.3, 97.), run = fbm(u * 1.7 + 20., v * .16 + ofWhom, 98.);
  float g = sat((.5 * wide + .24 * near + .18 * t + .16 * run + .05 * lap - (1.04 - .66 * gold)) * 3.2 + .5) * step(.02, gold), m = sat((.42 * wide + .32 * near + .08 * t + .3 * run + .1 * lap - (1.01 - .7 * moss)) * 4.6 + .5) * step(.02, moss);
  c = mix(c, vec3(.27, .175, .045) * (.62 + .5 * t + .4 * near), g * (.5 + .34 * near));
  c = mix(c, vec3(.075, .098, .026) * (.6 + .85 * near), m * .9);
}

// Slates, tiles, stone slates and wooden shingles, told apart by their colour. p, n in the building's own frame.
void slates(inout vec3 c, vec3 p, vec3 n, float age, float years, float dry) {
  vec3 T = normalize(vec3(-n.y, n.x, 0.) + vec3(1e-5, 0., 0.)), V = cross(n, T); float u = dot(p, T), v = dot(p, V), fu = span(T, n), fv = span(V, n);
  float own = h3(ofWhom, floor(c.r * 4001.), 81.), y = dot(c, vec3(.3, .59, .11)), warm = c.r / max(c.b, .001); int K = warm < 1.2 ? 0 : warm > 2.6 ? 1 : c.g > c.r * .87 ? 2 : 3;
  // One piece, across and up; how unevenly they are cut; how much one differs from the next.
  vec2 S = K == 0 ? vec2(.25 + .05 * own, .2) : K == 1 ? vec2(.18, .125) : K == 2 ? vec2(.46, .27) : vec2(.17, .15); float cut = K == 0 ? .05 : K == 1 ? .06 : .4, differ = K == 0 ? .25 : K == 1 ? .28 : .34;
  float f = max(fu / S.x, fv / S.y), piece = sat(1.7 - 1.1 * f), fine = sat(1.5 - 2. * f);
  // Courses wander a little, as laths and rafters do.
  float vv = v + (noise(u * .45 + own * 9., v * .3, 82.) - .5) * .07; if (fine > 0.) vv += (noise(u * 2.7, v * .9 + own * 7., 83.) - .5) * .022;
  float row = floor(vv / S.y), up = fract(vv / S.y) * S.y, uu = u / S.x + mod(row, 2.) * .5 + (h3(row, 1., 84.) - .5) * .2, col = floor(uu), x = uu - col, l = (h3(col, row, 85.) - .5) * cut, r = (h3(col + 1., row, 85.) - .5) * cut;
  if (x < l) { col -= 1.; x += 1.; r = l; l = (h3(col, row, 85.) - .5) * cut; r += 1.; x = x; } else if (x > 1. + r) { col += 1.; x -= 1.; l = r; r = 1. + (h3(col + 1., row, 85.) - .5) * cut; } else r += 1.;
  float h = h3(col, row, 86. + own * 40.), h2 = fract(h * 57.31), h3_ = fract(h * 173.7), side = min(x - l, r - x) * S.x;
  // Colour: each kind to its own quiet range. What the kit asked for shows through.
  float big = fbm(u * .3 + own * 31., v * .36, 87.), mid = fbm(u * 1.1, v * 1.25 + own * 17., 88.), run = noise(u * 2.6, v * .28 + own * 5., 89.), batch = smoothstep(.44, .54, fbm(u * .21 + 7., (row * S.y) * .5 + own * 23., 90.));
  if (K == 0) { float sort = own * 3.; c = mix(c, y * (.84 + .34 * fract(own * 7.3)) * (sort < 1. ? vec3(1.1, 1.01, .86) : sort < 2. ? vec3(1.02, 1.03, .91) : vec3(.97, 1., 1.05)), .8); c *= mix(vec3(.97, 1., 1.03), vec3(1.05, 1., .93), batch); }
  else if (K == 1) { c = mix(c, y * vec3(1.62, .82, .53), .58); c *= mix(vec3(.84, .88, .98), vec3(1.1, 1.03, .9), mix(.5, h2, piece)) * mix(vec3(.93, .96, 1.), vec3(1.05, 1.01, .95), batch); }
  else if (K == 2) c = mix(c, y * vec3(1.12, 1.02, .8), .5) * mix(vec3(.95, .98, 1.), vec3(1.05, 1.01, .92), batch); else { c = mix(c, vec3(y) * vec3(1.06, 1., .9), .45); c *= mix(vec3(.94, .97, 1.), vec3(1.07, 1., .9), h2 * piece); }
  float k = .93 + (h - .5) * differ * piece + (batch - .5) * .13 + (big - .5) * (.5 + .5 * years) + (mid - .5) * .55 + (run - .5) * .34;
  if (h3_ < .035 * (.3 + years)) k *= mix(1., h2 < .6 ? 1.2 : .74, piece); // replaced ones
  k *= 1. - .5 * age * sat((big - .42) * 4.); c = mix(c, vec3(.085, .09, .055), sat((mid * .6 + run * .4 - .5) * 4.) * .3 * years);
  // Slates are lost one at a time from fixed weak spots: first dark felt shows, then bare boards.
  float gone = sat((age - .4) / .6) * .5 + dry * .5; bool hole = false;
  if (gone > 0.) { float q = .8 * fbm(col * S.x * .29 + (n.x > .1 ? 50. : 0.), row * S.y * .31 + (n.y > .1 ? 50. : 0.), 61.) + .2 * h, lim = .2 + .48 * gone; if (q < lim) { float bare = sat((lim - q - .035) * 40.), b = h3(floor(v / .15), floor(u / 2.4), 63.); c = mix(vec3(.03, .027, .025), vec3(.3, .235, .165) * (.6 + .6 * b) * (1. - .6 * seam((fract(v / .15) - .5) * .15, .02, fv, .15)), bare); k = 1.; hole = true; } }
  // The plane of the roof is never quite flat, and no two pieces lie quite alike.
  float e0 = noise(u * .7, v * .55 + own * 13., 79.), e1 = noise(u * .7 + .3, v * .55 + own * 13., 79.), e2 = noise(u * .7, v * .55 + own * 13. + .3, 79.); vec3 bump = (T * (e0 - e1) + V * (e0 - e2)) * .2;
  float lap = 0.;
  if (!hole) {
    float deep = (K == 0 ? .024 : K == 1 ? .024 : K == 2 ? .034 : .022) * (.6 + .8 * h2), lit = sat(dot(sunward, V) * 1.4 + .25), under = seam(S.y - up - deep * .5, deep, fv, S.y), joint = seam(side, K == 0 ? .012 : .014, fu, S.x);
    // Under each butt a hair of shadow, longer when the sun stands above the ridge; the butt itself is an edge that faces down the slope.
    k *= 1. - under * (.4 + .3 * lit) - joint * .42 * (1. - under);
    if (piece > 0.) { bump += (T * (h2 - .5) + V * (h3_ - .5)) * (K == 0 ? .055 : .1) * piece - V * seam(up - .006, .012, fv, S.y) * .45 * piece; if (K == 1) bump += T * (x - .5) * .3 * piece; if (h3_ > .994) k *= 1. - .5 * piece * step(S.y * .62, up); } // one slipped now and then
    if (fine > 0.) k *= 1. + (fbm(u * 8., v * 5.5 + h * 9., 78.) - .5) * (K == 3 ? .5 : .26) * fine;
    lap = max(smoothstep(.55, 1., up / S.y), 1. - side / .03) * piece;
  }
  c *= max(k, .1); overgrown(c, years, n, u, v, mix(.5, h, piece), lap, K == 1 ? 1. : 0.); stuffBump = bump;
}

// Corrugated iron, on roofs and walls: waves down the slope, in sheets that lap over one another and rust from the laps and the nails.
void iron(inout vec3 c, vec3 p, vec3 n, float age, float years) {
  vec3 T = normalize(vec3(-n.y, n.x, 0.) + vec3(1e-5, 0., 0.)), V = cross(n, T); float u = dot(p, T), v = dot(p, V), fu = span(T, n), fv = span(V, n), own = h3(ofWhom, floor(c.r * 4001.), 71.);
  const vec2 S = vec2(.66, 2.1); float wave = .13;
  float col = floor(u / S.x), lift = (h3(col, own * 97., 72.) - .5) * .16, q = (v + lift) / S.y + own, row = floor(q), h = h3(col, row, 73. + own * 50.), h2 = fract(h * 57.31), h3_ = fract(h * 173.7), up = (q - row) * S.y; u += (up - 1.) * (h2 - .5) * .016; float x = (u / S.x - col) * S.x;
  float near = sat(1.6 - fu / .16), a = u / wave * 6.2832, rib = exp(-pow(fu / wave * 1.75, 2.));
  float wide = fbm(u * .8 + own * 9., v * .5, 74.), run = noise(u * 6.5, v * .42 + h * 7., 75.), spot = fbm(u * 3.2, v * 2.4 + own * 11., 76.);
  // How far this sheet has gone: most a little, a few wholly brown, a newer one among them.
  float bad = sat(.1 + age * .75 + years * .35 + (h2 - .5) * .55); if (h3_ > .9) bad = max(bad, .92); else if (h3_ < .1) bad *= .2;
  float y = dot(c, vec3(.3, .59, .11)), paint = sat((c.r / max(c.b, .001) - 1.35) * 3.); // red lead and other paint keep their colour, bare zinc is grey
  c = mix(vec3(y) * vec3(1.02, 1., .95) * (h3_ < .1 ? 1.25 : 1.05), c, .35 + .65 * paint) * (.93 + .24 * (h - .5) + .22 * (wide - .5) + .16 * (run - .5));
  float laps = exp(-up / .16) + .7 * exp(-(S.y - up) / .07) + .3 * exp(-min(x, S.x - x) / .03), r = sat((.42 * wide + .3 * run + .22 * spot + .2 * laps - (1.02 - .72 * bad)) * 4.2);
  // Nails along the purlins, each with a stain running down from it.
  if (near > 0.) { float nr = up / .7, ny = fract(nr) * .7, nc = u / .195, nx = (fract(nc) - .5) * .195, nh = h3(floor(nc), floor(nr) + row * 5., 77.), drop = (.08 + .4 * nh * nh) * (.4 + bad); r = max(r, near * bad * .9 * sat(1. - (ny < .69 ? (.7 - ny) / drop : 0.)) * sat(1.3 - abs(nx) / (.018 + fu * .5)) * step(nh, .35 + bad)); }
  c = mix(c, mix(vec3(.19, .082, .036), vec3(.105, .05, .03), spot * 1.3 - .2) * (.75 + .6 * run), r * .92);
  float lap = seam(S.y - up - .012, .024, fv, S.y), side = seam(min(x, S.x - x), .014, fu, S.x);
  c *= (1. + .2 * sin(a) * rib) * (1. - .5 * lap) * (1. - .3 * side);
  stuffBump = T * cos(a) * .55 * rib + (T * (h2 - .5) + V * (h3_ - .5)) * .09 - V * seam(up - .01, .02, fv, S.y) * .3 + (T * (noise(u * 1.3 + 4., v * .9, 70.) - .5) + V * (noise(u * 1.1, v * 1.2 + 9., 70.) - .5)) * .14;
}
#endif
`;
// The same colours for the slow tracer, without the bumps. It draws them only for scenes with materials marked `real`, which the kits of 1904 give theirs: the old pages stay as they were.
export function faced(m, px, py, pz, nx, ny, nz, noise, fbm, h3, o) {
  const fl = Math.floor, fr = x => x - fl(x), cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, c = [...m.c], mix = (d, t) => { for (let i = 0; i < 3; i++) c[i] += (d[i] - c[i]) * t; }, tint = (a, b, t) => { for (let i = 0; i < 3; i++) c[i] *= a[i] + (b[i] - a[i]) * t; };
  const L = Math.hypot(nx, ny) || 1, tx = L > .01 ? -ny / L : 1, ty = L > .01 ? nx / L : 0, u = px * tx + py * ty, v = px * -nz * ty + py * nz * tx + pz * (nx * ty - ny * tx), who = fl(m.org[0] * 3 + m.org[1] * 7), age = m.age ?? .35, years = m.old || 0, y = .3 * c[0] + .59 * c[1] + .11 * c[2], ratio = c[0] / Math.max(c[2], .001); let k = 1;
  if (m.type === 'corr') {
    const own = h3(who, fl(c[0] * 4001), 71), col = fl(u / .66), lift = (h3(col, fl(own * 97), 72) - .5) * .16, q = (v + lift) / 2.1 + own, row = fl(q), h = h3(col, row, 73 + fl(own * 50)), h2 = fr(h * 57.31), h3_ = fr(h * 173.7), up = (q - row) * 2.1, x = fr(u / .66) * .66, wide = fbm(u * .8 + own * 9, v * .5, 74), run = noise(u * 6.5, v * .42 + h * 7, 75), spot = fbm(u * 3.2, v * 2.4 + own * 11, 76);
    let bad = cl(.1 + age * .75 + years * .35 + (h2 - .5) * .55); if (h3_ > .9) bad = Math.max(bad, .92); else if (h3_ < .1) bad *= .2; const paint = .35 + .65 * cl((ratio - 1.35) * 3), z = h3_ < .1 ? 1.25 : 1.05, t = .93 + .24 * (h - .5) + .22 * (wide - .5) + .16 * (run - .5); for (let i = 0; i < 3; i++) c[i] = (y * [1.02, 1, .95][i] * z * (1 - paint) + c[i] * paint) * t;
    const laps = Math.exp(-up / .16) + .7 * Math.exp(-(2.1 - up) / .07) + .3 * Math.exp(-Math.min(x, .66 - x) / .03), s = cl(spot * 1.3 - .2), b = .75 + .6 * run; mix([(.19 - .085 * s) * b, (.082 - .032 * s) * b, (.036 - .006 * s) * b], .92 * cl((.42 * wide + .3 * run + .22 * spot + .2 * laps - (1.02 - .72 * bad)) * 4.2)); k = (1 + .2 * Math.sin(u / .13 * 6.2832)) * (2.1 - up < .024 ? .5 : 1) * (Math.min(x, .66 - x) < .007 ? .7 : 1);
  } else {
    const own = h3(who, fl(c[0] * 4001), 81), K = ratio < 1.2 ? 0 : ratio > 2.6 ? 1 : c[1] > c[0] * .87 ? 2 : 3, X = [.25 + .05 * own, .18, .46, .17][K], Y = [.2, .125, .27, .15][K], cut = [.05, .06, .4, .4][K], differ = [.25, .28, .34, .34][K], vv = v + (noise(u * .45 + own * 9, v * .3, 82) - .5) * .07 + (noise(u * 2.7, v * .9 + own * 7, 83) - .5) * .022, row = fl(vv / Y), up = fr(vv / Y) * Y, uu = u / X + (row & 1) * .5 + (h3(row, 1, 84) - .5) * .2;
    let col = fl(uu), x = uu - col, l = (h3(col, row, 85) - .5) * cut, r = 1 + (h3(col + 1, row, 85) - .5) * cut; if (x < l) { col--; x++; r = l + 1; l = (h3(col, row, 85) - .5) * cut; } else if (x > r) { col++; x--; l = r - 1; r = 1 + (h3(col + 1, row, 85) - .5) * cut; }
    const h = h3(col, row, 86 + fl(own * 40)), h2 = fr(h * 57.31), h3_ = fr(h * 173.7), side = Math.min(x - l, r - x) * X, big = fbm(u * .3 + own * 31, v * .36, 87), mid = fbm(u * 1.1, v * 1.25 + own * 17, 88), run = noise(u * 2.6, v * .28 + own * 5, 89), batch = ss(.44, .54, fbm(u * .21 + 7, row * Y * .5 + own * 23, 90)), to = (a, t) => mix(a.map(q => q * y), t);
    if (K === 0) { const w = .84 + .34 * fr(own * 7.3), s = own * 3; to((s < 1 ? [1.1, 1.01, .86] : s < 2 ? [1.02, 1.03, .91] : [.97, 1, 1.05]).map(q => q * w), .8); tint([.97, 1, 1.03], [1.05, 1, .93], batch); } else if (K === 1) { to([1.62, .82, .53], .58); tint([.84, .88, .98], [1.1, 1.03, .9], h2); tint([.93, .96, 1], [1.05, 1.01, .95], batch); } else if (K === 2) { to([1.12, 1.02, .8], .5); tint([.95, .98, 1], [1.05, 1.01, .92], batch); } else { to([1.06, 1, .9], .45); tint([.94, .97, 1], [1.07, 1, .9], h2); }
    k = .93 + (h - .5) * differ + (batch - .5) * .13 + (big - .5) * (.5 + .5 * years) + (mid - .5) * .55 + (run - .5) * .34; if (h3_ < .035 * (.3 + years)) k *= h2 < .6 ? 1.2 : .74; k *= 1 - .5 * age * cl((big - .42) * 4); mix([.085, .09, .055], cl((mid * .6 + run * .4 - .5) * 4) * .3 * years);
    const gone = cl((age - .4) / .6) * .5 + (m.dry || 0) * .5, q = gone > 0 ? .8 * fbm(col * X * .29 + (nx > .1 ? 50 : 0), row * Y * .31 + (ny > .1 ? 50 : 0), 61) + .2 * h : 9, lim = .2 + .48 * gone;
    if (q < lim) { const bare = cl((lim - q - .035) * 40), b = (.6 + .6 * h3(fl(v / .15), fl(u / 2.4), 63)) * (Math.abs(fr(v / .15) - .5) < .07 ? .4 : 1); c[0] = .03; c[1] = .027; c[2] = .025; mix([.3 * b, .235 * b, .165 * b], bare); k = 1; } else { if (Y - up < [.024, .024, .034, .022][K]) k *= .45; else if (side < .006) k *= .62; k *= 1 + (fbm(u * 8, v * 5.5 + h * 9, 78) - .5) * (K === 3 ? .5 : .26); }
  }
  for (let i = 0; i < 3; i++) o[i] = Math.min(.95, c[i] * Math.max(k, .1));
}
