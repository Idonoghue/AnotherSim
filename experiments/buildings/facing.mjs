// How roofs, walls and windows look close to. Only in the game's own pass for solid things (FACING): the old pages, the
// ground and the leaves don't have it.
// Patterns are worked out in metres along the surface, in the building's own frame, in true sizes, and each part of a
// pattern fades into its average as it gets finer than a pixel: see span() and seam().
// Relief is a bent normal in stuffBump, as for the materials in stuff.mjs; the lighting pass adds it.
import { atan2, exp, hypot, pow, sin } from '../prototype/core/sums.mjs';
// Signs: how many there is room for, three lines to each, and how many letters to a line
export const BOARD = { most: 96, long: 16 };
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

// A roof's own quiet tint, by the load its slates or tiles came in (0 to 1): blue grey, grey green, a warmer grey or plain grey slate; tiles from orange brown to a dull red. Only the average colour of a roof depends on it, never one piece against the next.
float load = 0.;
vec3 quarry(float q) { return q < .27 ? vec3(.93, 1., 1.12) : q < .48 ? vec3(.96, 1.05, .94) : q < .66 ? vec3(1.068, .992, .968) : vec3(1.035, 1.01, .955); }
vec3 kiln(float q) { return mix(vec3(1.68, .84, .43), vec3(1.8, .71, .56), q); }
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
  if (K == 0) { float sort = own * 3.; c = mix(c, y * (.84 + .34 * fract(own * 7.3)) * (load > 0. ? quarry(load) : sort < 1. ? vec3(1.1, 1.01, .86) : sort < 2. ? vec3(1.02, 1.03, .91) : vec3(.97, 1., 1.05)), .8); c *= mix(vec3(.97, 1., 1.03), vec3(1.05, 1., .93), batch); }
  else if (K == 1) { c = mix(c, y * (load > 0. ? kiln(load) : vec3(1.62, .82, .53)), load > 0. ? .6 : .58); c *= mix(vec3(.84, .88, .98), vec3(1.1, 1.03, .9), mix(.5, h2, piece)) * mix(vec3(.93, .96, 1.), vec3(1.05, 1.01, .95), batch); }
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

// Sheet iron bent over a round roof. Here every sheet is a piece of its own, with real laps, so only what is on a sheet is drawn: waves over the curve, rust from the lap below and the nails. axis: the way the ridge runs. bend: the radius.
// seed: the sheet's own number. The way up is measured from the crown by the tilt of the surface. laps: how far down from the crown the first lower edge lies, and how far apart they are.
void bentIron(inout vec3 c, vec3 p, vec3 n, float bend, float dir, vec2 laps, float seed, float age, float years) {
  vec3 T = vec3(cos(dir), sin(dir), 0.), V = cross(n, T); V = normalize(V.z < 0. ? -V : V); float side = dot(n.xy, vec2(-T.y, T.x)), down = bend * atan(abs(side), max(n.z, .02)), u = dot(p, T), v = -down, fu = span(T, n), fv = span(V, n);
  float sheet = floor(seed * 9973.), own = h3(ofWhom, 11., 71.), h = h3(sheet, floor(own * 97.), 73.), h2 = fract(h * 57.31), h4 = fract(h * 173.7), up = laps.y - mod(down - laps.x, laps.y); u += (up - 1.) * (h2 - .5) * .016;
  float near = sat(1.6 - fu / .16), a = u / .13 * 6.2832, rib = exp(-pow(fu / .13 * 1.75, 2.)), way = side < 0. ? 3. : 0.;
  float wide = fbm(u * .8 + own * 9., v * .5 + way, 74.), run = noise(u * 5.5, v * 1.1 + h * 7. + way, 75.), spot = fbm(u * 3.2, v * 2.4 + own * 11. + way, 76.);
  float bad = sat(.1 + age * .75 + years * .35 + (h2 - .5) * .25); if (h4 < .1) bad *= .6; // the kit itself changes a sheet or two by age
  float y = dot(c, vec3(.3, .59, .11)), paint = sat((c.r / max(c.b, .001) - 1.35) * 3.);
  c = mix(vec3(y) * vec3(1.02, 1., .95) * 1.05, c, .35 + .65 * paint) * (.93 + .12 * (h - .5) + .22 * (wide - .5) + .16 * (run - .5));
  float at_ = exp(-up / .22) + .6 * exp(-(laps.y - up) / .1), r = sat((.46 * wide + .2 * run + .28 * spot + .2 * at_ - (1.02 - .72 * bad)) * 4.2);
  if (near > 0.) { float nr = up / .7, ny = fract(nr) * .7, nc = u / .195, nx = (fract(nc) - .5) * .195, nh = h3(floor(nc), floor(nr) + sheet * 5., 77.), drop = (.08 + .4 * nh * nh) * (.4 + bad); r = max(r, near * bad * .9 * sat(1. - (ny < .69 ? (.7 - ny) / drop : 0.)) * sat(1.3 - abs(nx) / (.018 + fu * .5)) * step(nh, .35 + bad)); }
  c = mix(c, mix(vec3(.19, .082, .036), vec3(.105, .05, .03), spot * 1.3 - .2) * mix(vec3(1.), vec3(.56, .44, .62), paint) /* on red paint rust is the darker, browner of the two */ * (.75 + .6 * run), r * mix(.92, .7, paint)) * (1. + .2 * sin(a) * rib);
  stuffBump = T * cos(a) * .55 * rib + (T * (h2 - .5) + V * (h4 - .5)) * .07 + (T * (noise(u * 1.3 + 4., v * .9, 70.) - .5) + V * (noise(u * 1.1, v * 1.2 + 9., 70.) - .5)) * .14;
}

// ---- Walls. u along the wall, z up from the floor. Each puts its colour in c and its relief in stuffBump.
// Render and limewash: trowelled in broad uneven patches, cracked by hairs, mended, washed by rain, here and there fallen off the brick. On some the brick shows through the paint.
void rendered(inout vec3 c, float u, float z, vec3 T, vec3 n, float fu, float fv, float own, float age, float years) {
  float near = sat(1.8 - stuffPx * 12.), wear = sat(age * 1.2 + years * .5), a = fbm(u * .5 + own * 20., z * .55, 111.), b = fbm(u * 1.9, z * 2.2 + own * 9., 112.), run = noise(u * 3.1 + own * 7., z * .24, 114.);
  float e0 = fbm(u * 1.2 + own * 5., z * 1.3, 115.), e1 = fbm(u * 1.2 + own * 5. + .22, z * 1.3, 115.), e2 = fbm(u * 1.2 + own * 5., z * 1.3 + .22, 115.);
  float mellow = 1. - pow(1. - years, 5.), k = (.99 - .27 * mellow) * (1. + (a - .5) * .6 + (b - .5) * .38 + (run - .5) * (.22 + .26 * wear)); c.g *= 1. - .03 * years; c.b *= 1. - .14 * years; stuffBump = (T * (e0 - e1) + vec3(0., 0., 1.) * (e0 - e2)) * .5;
  c *= mix(vec3(.95, .98, 1.02), vec3(1.05, 1., .91), smoothstep(.3, .7, a + .3 * (b - .5)));
  if (own > .5) { // painted brickwork
    float row = floor(z / .15), q = u / .3 + mod(row, 2.) * .5, fine = sat(1.6 - fv / .11); k *= 1. + ((h3(floor(q), row, 116.) - .5) * .2 - seam((fract(z / .15) - .5) * .15, .026, fv, .15) * .36 - seam((fract(q) - .5) * .3, .018, fu, .3) * .18) * fine; }
  if (near > 0.) { k *= 1. + (noise(u * 6., z * 6., 113.) - .5) * .13 * near; float w = abs(fract(u * .31 + own * 7. + (fbm(u * .3 + 5., z * .55 + own, 117.) - .5) * 1.5 + (noise(u * 2.2, z * 2.6, 118.) - .5) * .09) - .5) / .31; k *= 1. - near * (.22 + .24 * wear) * sat(1.3 - w / (.012 + fu * .5)) * smoothstep(.46, .6, fbm(u * .5 + 3., z * .45 + own * 9., 119.)); }
  float fresh = 1. - smoothstep(.01, .05, years); // still new: dark where it hasn't dried, the sweeps of the float, and the holes that held the scaffold, a lift apart
  if (fresh > 0.) { float wetness = sat((fbm(u * .55 + own * 13., z * .8, 127.) + .22 * exp(-max(z, 0.) / .6) - .47) * 5.); k *= 1. - fresh * (.08 + .3 * wetness); c = mix(c, c * vec3(.93, .97, 1.02), fresh * wetness); vec2 sw = vec2(u * 1.6, z * 1.2), ce = floor(sw) + .5; float ring = sin(length(sw - ce + (vec2(h3(ce.x, ce.y, 128.), h3(ce.y, ce.x, 129.)) - .5)) * 11.); k *= 1. + .05 * ring * fresh * near; stuffBump += T * ring * .07 * fresh * near; vec2 ho = vec2((fract(u / 1.9 + own) - .5) * 1.9, (fract((z - 1.5) / 1.5 + .5) - .5) * 1.5); k *= 1. - .72 * fresh * step(.9, z) * sat((.075 - max(abs(ho.x), abs(ho.y))) / max(fu, fv) + .5); }
  // Mended squares, a shade off the rest.
  vec2 g = vec2(u / 2.7 + own * 5., z / 1.9), id = floor(g), d = (abs(fract(g) - .5) - vec2(.16 + .2 * h3(id.x, id.y, 121.), .14 + .2 * h3(id.y, id.x, 122.))) * vec2(2.7, 1.9); if (h3(id.x, id.y, 123.) < .3 * years) k *= 1. + (h3(id.x, id.y, 124.) < .5 ? .1 : -.12) * sat(.5 - (max(d.x, d.y) + (b - .5) * .12) / .05);
  // Where it has let go of the wall.
  float gone = sat((fbm(u * .62 + own * 41., z * .7, 125.) + .16 * exp(-max(z, 0.) / .5) - (.975 - .28 * wear)) * 16.);
  if (gone > 0.) { float row = floor(z / .15), t = h3(floor(u / .3 + mod(row, 2.) * .5), row, 126.); vec3 under = (own < .35 ? vec3(.3, .26, .19) : vec3(.27, .12, .075)) * (.75 + .5 * t); c = mix(c * k, under, gone * .85) * (1. - .45 * gone * (1. - gone) * 4.); } else c *= k;
}
// Weatherboards: each lies over the one below and throws a line of shade on it. Paint goes first at the butts and on the board that was put in last.
void boarded(inout vec3 c, float u, float z, vec3 T, vec3 n, float fu, float fv, float own, float age, float years) {
  const float E = .19; vec3 V = vec3(0., 0., 1.); float zz = z + (noise(u * .5 + own * 4., z * .4, 131.) - .5) * .03, row = floor(zz / E), up = fract(zz / E) * E, L = 2.6 + 1.4 * h3(row, 3., 132.), q = u / L + h3(row, own * 90., 133.), seg = floor(q), h = h3(seg, row, 134.), h2 = fract(h * 57.31), piece = sat(1.8 - fv / E), near = sat(1.8 - stuffPx * 12.), wear = sat(age * 1.3 + years * .35);
  float a = fbm(u * .5 + own * 11., z * .6, 135.), b = fbm(u * 1.7, zz * 3.1 + own, 136.), grain = noise(u * 2.3 + h * 40., zz * 46., 137.);
  float k = 1. + (h - .5) * .24 * piece + (a - .5) * .34 + (b - .5) * .2 + (up / E - .5) * .14 * piece;
  // Bare wood, silver and brown, where the paint is thin: more on the side the weather comes from.
  float weather = sat(.5 - .45 * n.x - .3 * n.y), thin = sat((.55 * b + .3 * fbm(u * 3.2, zz * 5. + h * 6., 138.) + .2 * h2 + .14 * (1. - up / E) + .2 * exp(-max(z, 0.) / .6) - (1.02 - .42 * wear - .1 * weather)) * 5.);
  float y = dot(c, vec3(.3, .59, .11)); c = mix(c, mix(vec3(.21, .18, .145), vec3(.13, .1, .07), h2) * (.7 + .6 * mix(.5, grain, near)), thin * mix(.62, .1, sat(1.3 - y * 9.)));
  float under = seam(E - up - .016, .032, fv, E), joint = seam((fract(q) - .5 < 0. ? fract(q) : 1. - fract(q)) * L, .012, fu, L);
  k *= (1. - under * .5) * (1. - joint * .45); if (near > 0.) { float nu = fract(u / .62 + h3(row, 5., 139.)) - .5; k *= 1. - .4 * near * sat(1.4 - length(vec2(nu * .62, up - .035)) / (.016 + fu * .3)); k *= 1. + (grain - .5) * .16 * near; }
  c *= k; stuffBump = V * (.1 - .5 * seam(up - .01, .02, fv, E)) * piece + T * (h2 - .5) * .06 + V * (h - .5) * .08;
}
// Rough stone in courses of uneven height, no two blocks alike, with wide joints. A pair of courses is split somewhere about its middle.
void rubble(inout vec3 c, float u, float z, vec3 T, vec3 V, float fu, float fv, float own, float age, float years) {
  const float P = .58; float zz = z + (noise(u * .7 + own * 5., z * .5, 141.) - .5) * .06 + (noise(u * 3.3, z * 2.7, 142.) - .5) * .02, pair = floor(zz / P), s = mix(.36, .64, h3(pair, own * 60., 143.)), g = zz / P - pair; bool hi = g > s; float H = (hi ? 1. - s : s) * P, up = (hi ? g - s : g) * P, row = pair * 2. + (hi ? 1. : 0.);
  float W = .34 + .3 * h3(row, 7., 144.), q = u / W + h3(row, own * 50., 145.), col = floor(q), x = q - col, l = (h3(col, row, 146.) - .5) * .7, r = 1. + (h3(col + 1., row, 146.) - .5) * .7; if (x < l) { col -= 1.; x += 1.; r = l + 1.; l = (h3(col, row, 146.) - .5) * .7; } else if (x > r) { col += 1.; x -= 1.; l = r - 1.; r = 1. + (h3(col + 1., row, 146.) - .5) * .7; }
  float h = h3(col, row, 147. + own * 30.), h2 = fract(h * 57.31), piece = sat(1.8 - max(fu / W, fv / H)), near = sat(1.8 - stuffPx * 12.), dx = min(x - l, r - x) * W, dy = min(up, H - up);
  float a = fbm(u * .45 + own * 13., z * .5, 148.), b = fbm(u * 2.4, z * 2.6 + h * 5., 149.), run = noise(u * 2.7, z * .22 + own * 3., 151.);
  float k = 1.04 + (h - .5) * .56 * piece + (a - .5) * .34 + (b - .5) * .3 + (run - .5) * .16;
  c *= mix(vec3(.93, .98, 1.05), vec3(1.09, 1., .86), mix(.5, h2, piece)); if (h2 > .93) c = mix(c, vec3(.3, .2, .1), .4 * piece); // iron in the stone
  float d = dx + (b - .5) * .02, e = dy + (b - .5) * .02, j = max(seam(d, .05, fu * .8, W * 2.), seam(e, .046, fv * .8, H)); vec3 lime = mix(vec3(dot(c, vec3(.34))) * vec3(1.05, 1., .88), vec3(.24, .22, .18), .35);
  c = mix(c * k, lime * (.5 + .3 * a), j * .85); if (near > 0.) c *= 1. + (noise(u * 7., z * 7., 152.) - .5) * .2 * near;
  // Blocks are rounded at their edges and stand out a little unevenly.
  stuffBump = (T * ((x - l < r - x ? -1. : 1.) * seam(d, .06, fu, W * 2.) * .5 + (h2 - .5) * .14) + V * ((up < H - up ? -1. : 1.) * seam(e, .055, fv, H) * .5 + (h - .5) * .14)) * piece + (T * (noise(u * 2.9, z * 3.1, 153.) - .5) + V * (noise(u * 3.1 + 7., z * 2.9, 153.) - .5)) * .22;
}
// Upright planks: fences, sheds, gates.
void planked(inout vec3 c, float u, float z, vec3 T, float fu, float own, float seed, float age) {
  const float W = .17; float q = u / W, i = floor(q), x = fract(q), h = h3(i, floor(seed * 99.) + own * 40., 161.), h2 = fract(h * 57.31), piece = sat(1.8 - fu / W), near = sat(1.8 - stuffPx * 12.), a = fbm(u * .6 + own * 9., z * .8, 162.), g = noise(u * 34., z * 1.7 + h * 30., 163.), b = fbm(u * 5. + h * 7., z * .7, 164.);
  float k = .97 + (h - .5) * .36 * piece + (a - .5) * .34 + (b - .5) * .3 + (g - .5) * .3 * near, y = dot(c, vec3(.3, .59, .11));
  c = mix(c, y * mix(vec3(1.06, 1., .92), vec3(1.2, .96, .72), h2), .45 + .2 * sat(age)); float gap = seam(min(x, 1. - x) * W, .016, fu, W); k *= 1. - .62 * gap; if (near > 0.) { vec2 kn = vec2((x - .3 - .4 * h2) * W, (fract(z / 1.1 + h) - .5) * 1.1); k *= 1. - .45 * near * sat(1.3 - length(kn * vec2(1.4, 1.)) / .028); }
  c *= k; stuffBump = T * ((h - .5) * .2 + (x - .5) * .16) * piece;
}
// What every outside wall gathers, kept up or not: a tide mark and splashes at the foot, green on the north side, shade and soot under the eaves, rain down its face. d: how far below the eaves, 0 if no eaves are over it.
void graded(inout vec3 c, float u, float z, vec3 n, float d, float own, float age, float years, float much) {
  float w = (.45 + .55 * sat(age * 1.5 + .3 * years)) * much, edge = fbm(u * .7 + own * 17., 3., 171.), tide = .42 + 1.7 * edge * edge * (.5 + .7 * years), foot = sat((tide - z) / .3 + .5), north = sat(.35 + .75 * n.y - .2 * n.x);
  c *= 1. - w * (.27 * foot + .34 * exp(-max(z - .3, 0.) / .22)); c = mix(c, c * vec3(.74, .92, .56), foot * w * (.25 + .6 * north)); c *= 1. + .16 * w * exp(-pow((z - tide - .1) / .06, 2.)) * edge; // salts dry out above the damp
  if (d > 0.) { float rag = noise(u * 2.3, d * .5 + own * 9., 172.); c *= 1. - .3 * exp(-d / .16) - w * .3 * exp(-d / (.25 + 1.1 * rag * rag)) * (.4 + .6 * rag); }
}
// Painted lettering. The words and the shapes of the letters stand at the end of the place table, from texel 65536 on: letterRows() in kits/signs.mjs. Six texels a sign, two to a line: its letters, and how many there are.
#ifdef WALLS
vec4 mt(int i);
// How far a spot is from the edge of the brush stroke, in heights of a letter. x: along the line, counted in letters; y: up it, 0 to 1.
float lettering(int sign, float line, float x, float y, float many) {
  int i = clamp(int(floor(x)), 0, ${BOARD.long - 1}); vec4 row = mt(65536 + sign * 6 + int(line) * 2); float four = row[i >> 2]; int n = int(floor(four / exp2(5. * float(i & 3)) + .001)) & 31;
  vec2 q = vec2(((fract(x) - .5) / .88 + .5) * 7., y * 10.), g = clamp(floor(q), vec2(0.), vec2(6., 9.)), f = clamp(q - g, vec2(-.4), vec2(1.4)); float d = 0.;
  for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k & 1, k >> 1); int a = (int(g.y) + o.y) * 8 + int(g.x) + o.x; vec4 t = mt(65536 + ${BOARD.most * 6} + (max(n, 1) - 1) * 22 + (a >> 2)); d += dot(t, vec4(equal(ivec4(a & 3), ivec4(0, 1, 2, 3)))) * (o.x == 1 ? f.x : 1. - f.x) * (o.y == 1 ? f.y : 1. - f.y); }
  return n == 0 || x < 0. || x >= many ? 1. : d;
}
// Marks laid over a wall in a rectangle of its own, which draws the wall again and then the mark. at: across from its left, up from its foot; S: its size.
void marked(inout vec3 c, int what, vec2 at, vec2 S, float u, float z, vec3 T, vec3 n, float fu, float fv, float id) {
  vec3 V = vec3(0., 0., 1.); float h = fract(id * 57.31), h2 = fract(id * 173.7);
  if (what > 31) { // a painted sign, long out of date: panel and lettering, both going. Which one: what - 32
    vec4 first = mt(65536 + (what - 32) * 6 + 1); vec2 e = min(at, S - at); float worn = fbm(u * 1.1 + id * 30., z * 1.2, 181.) * (first.z > .5 ? .74 : 1.) /* a works' own: a firm at work keeps its name painted */, flake = noise(u * 3.6, z * 3.6 + id * 9., 182.), in_ = sat(min(e.x, e.y) / .04), keep = in_ * (1. - smoothstep(.42, .74, worn + (flake - .5) * .34 + .08 * h));
    vec3 ground = h < .3 ? vec3(.55, .5, .38) : h < .55 ? vec3(.06, .1, .17) : h < .8 ? vec3(.07, .068, .062) : vec3(.04, .085, .05), ink = h < .3 ? vec3(.09, .08, .1) : vec3(.66, .6, .45);
    c = mix(c, ground, keep * .8); float rim = sat(1.5 - abs(min(e.x, e.y) - .13) / (.02 + fu * .5)) * in_, lines = first.y, q = clamp((S.y - .2 - at.y) / (S.y - .4), 0., .999) * lines, line = floor(q), many = mt(65536 + (what - 32) * 6 + int(line) * 2 + 1).x, tall = (S.y - .4) / lines * .72, wide = min((S.x - .5) / many, tall * .86), y = (1. - fract(q) - .14) / .72;
    float d = lettering(what - 32, line, (at.x - S.x * .5) / wide + many * .5, y, many), ink_ = sat(.5 - d * tall / max(max(fu, fv) * .8, .004)) * step(-.05, y) * step(y, 1.05);
    c = mix(c, ink, max(ink_, rim * .8) * in_ * (1. - smoothstep(.6, .94, worn + (flake - .5) * .34)) * .88);
  } else if (what == 9) { // a window bricked up: other bricks, a hand's breadth back, its sill and flat arch left in the wall
    vec2 o = at - vec2(.12, .16), Z = S - vec2(.24, .42); bool in_ = all(greaterThan(o, vec2(0.))) && all(lessThan(o, Z)); if (in_) { float row = floor(z / .15), t = h3(floor(u / .3 + mod(row, 2.) * .5), row, 186.); c *= (h < .5 ? vec3(.74, .7, .68) : vec3(1.24, 1.2, 1.1)) * (.86 + .28 * t); float su = dot(sunward, T); c *= 1. - .55 * sat(1. - (Z.y - o.y) / (.05 + .12 * sat(sunward.z))) - .4 * sat(1. - (su > 0. ? Z.x - o.x : o.x) / .07) ; }
    else if (at.y < .16) { c = mix(c, vec3(.36, .33, .27), .7); c *= 1. - .5 * sat(1. - at.y / .05); stuffBump += V * .3; } else if (o.y > Z.y && o.x > -.06 && o.x < Z.x + .06) { float f = abs(fract(u / .12) - .5) * .12; c *= vec3(1.1, .98, .92) * (.9 + .25 * h3(floor(u / .12), 4., 187.)) * (1. - .4 * seam(.06 - f, .014, fu, .12)); }
  } else if (what == 10) { // where another roof once met this wall: a line of cement, and the old room's plaster under it
    float x = h < .5 ? at.x : S.x - at.x, line = h2 < .55 ? S.y * (1. - x / S.x) : S.y * (1. - abs(at.x / S.x * 2. - 1.)), slope = S.y / S.x * (h2 < .55 ? 1. : 2.), d = (at.y - line) / sqrt(1. + slope * slope) + (noise(u * 3., z * 3., 188.) - .5) * .06, a = fbm(u * .9, z * 1.1 + id * 9., 189.);
    c = mix(c, vec3(.33, .31, .27) * (.7 + .5 * a), sat(1.2 - abs(d) / .07) * .62 * smoothstep(.25, .45, a + .1)); if (d < 0.) { float left = smoothstep(.45, .62, a + .12 * exp(d)); c = mix(c * (.86 + .1 * a), vec3(.46, .41, .33) * (.7 + .5 * fbm(u * 3., z * 3., 190.)), left * .3 * exp(d / .8)); c *= 1. - .22 * exp(d / .3); }
  } else if (what == 11) { // soot blown against it from the chimney next door
    float up = at.y / S.y, spread = mix(.12, .5, pow(up, .7)) * S.x, m = sat(1. - abs(at.x - S.x * (.5 + .1 * sin(up * 4. + id * 9.))) / spread) * smoothstep(0., .12, up) * (1. - smoothstep(.45, 1., up)) * (.35 + 1.1 * fbm(u * 1.3, z * .8 + id * 7., 191.)); c = mix(c, vec3(.018, .017, .016), sat(m * .85) * .72);
  } else if (what == 12) { // a rainwater pipe, its brackets, and the green where it leaks
    float x = at.x - S.x * .5, leak = .25 + .75 * smoothstep(.35, .65, noise(at.y * .55, id * 40., 192.)), wet = sat(1. - abs(x + (noise(u * 6., z * .7, 193.) - .5) * .1) / (S.x * .5)) * leak * (.45 + .8 * exp(-at.y / .7)); c = mix(c, c * vec3(.5, .62, .36), sat(wet * .8)); float r = .055, cuff = fract((at.y + id) / 1.8) * 1.8, sn = max(.15, dot(sunward, n)), off = -dot(sunward, T) / sn * .07; if (cuff < .12) r = .068; if (S.y - at.y < .3) r = .055 + .09 * sat((S.y - at.y - .04) * 9.) * step(.04, S.y - at.y);
    c *= 1. - .5 * sat((.06 - abs(x - clamp(off, -.12, .12))) / fu + .5) ; float on = sat((r - abs(x)) / fu + .5); c = mix(c, (h < .5 ? vec3(.045, .047, .044) : h < .75 ? vec3(.1, .045, .035) : vec3(.07, .1, .075)) * (.7 + .5 * noise(z * 2., id * 9., 194.)), on); stuffBump = mix(stuffBump, T * clamp(x / r, -1., 1.) * 1.1, on);
  } else if (what == 13) { // rain off the ends of a sill
    float d = S.y - at.y, end = min(at.x, S.x - at.x), a = noise(u * 7., z * .5 + id * 20., 195.), m = (.45 * a + .75 * exp(-pow((end - .1) / .06, 2.)) * (.5 + a)) * exp(-d / (.12 + .75 * a * S.y)) * sat(end / .05) * sat(at.y / .2); c *= 1. - vec3(.44, .43, .47) * sat(m);
  } else if (what > 13) { // long and short corner stones: 14 with the corner on the left, 15 on the right
    float H = .33, row = floor(z / H + .5), f = abs(fract(z / H + .5) - .5) * H, w = mod(row, 2.) < .5 ? S.x : S.x * .56, x = what == 14 ? at.x : S.x - at.x, t = h3(row, id * 99., 196.); if (x < w) { vec3 q = c * 0. + dot(c, vec3(.34)) * mix(vec3(1.12, 1.04, .9), vec3(1.2, 1.06, .82), t) * (.96 + .26 * t); q *= 1. + (fbm(u * 3., z * 3., 197.) - .5) * .3; float j = max(seam(.5 * H - f, .02, fv, H), seam(w - x, .024, fu, 2.)); c = mix(q, c * .72, j * .7); stuffBump = (T * (t - .5) + V * (fract(t * 7.) - .5)) * .12; }
  }
}
#endif
// A door: four panels, six, or planks; its paint worn at the foot and by the hand.
void doorway(inout vec3 c, vec2 at, vec2 S, vec3 T, float fu, float fv, float id, float age) {
  vec3 V = vec3(0., 0., 1.); float h = fract(id * 57.31), near = sat(1.8 - stuffPx * 12.), a = fbm(at.x * 2. + id * 40., at.y * 1.1, 201.), k = .92 + (a - .5) * .4; vec2 e = min(at, S - at); stuffBump = vec3(0.);
  if (id < .28) { float q = at.x / S.x * 5., i = floor(q); k *= (.88 + .24 * h3(i, id * 99., 202.)) * (1. - .5 * seam((.5 - abs(fract(q) - .5)) * S.x / 5., .014, fu, S.x / 5.)); for (float v = .22; v < 1.; v += .56) k *= 1. - .16 * sat((.07 - abs(at.y - S.y * v)) / fv + .5); }
  else { float cols = 2., x = at.x / S.x, y = at.y / S.y, y0 = y < .46 ? .1 : id < .65 || y < .74 ? .52 : .78, y1 = y < .46 ? .42 : id < .65 ? .92 : y < .74 ? .73 : .93, cx = x < .5 ? .28 : .72; vec2 d = vec2(.155 - abs(x - cx), min(y - y0, y1 - y)) * S; float in_ = min(d.x, d.y), ed = sat(1.3 - abs(in_) / (.022 + fu * .5)); if (in_ > 0.) k *= .9; k *= 1. - .3 * ed * (d.y < d.x && y > (y0 + y1) * .5 ? 1.5 : .7); if (d.x < d.y) stuffBump = T * sign(cx - x) * ed * .4; else stuffBump = V * sign((y0 + y1) * .5 - y) * ed * .5; }
  c = mix(c, vec3(.2, .16, .115), sat((a + .5 * exp(-at.y / .18) + .12 * age - .74) * 5.) * (.25 + .5 * age)); k *= 1. - .3 * exp(-at.y / .16); k *= 1. - .42 * sat(1. - (S.y - at.y) / .2) - .22 * sat(1. - e.x / .05);
  vec2 kn = at - vec2(h < .5 ? S.x * .9 : S.x * .1, S.y * .47); c *= k; c = mix(c, vec3(.42, .3, .11), sat((.034 - length(kn)) / fu + .5)); 
}

// Painted wood, cut stone and ironwork: whatever is trimmed with. q: metres along and up it.
void finished(inout vec3 c, int what, vec2 q, vec3 T, vec3 V, float fu, float fv, float own, float age, float years, bool top) {
  float near = sat(1.8 - stuffPx * 12.), a = fbm(q.x * .8 + own * 9., q.y * .9, 241.), b = noise(q.x * 4.6, q.y * 4.6 + own * 5., 242.), run = noise(q.x * 5.2, q.y * .5, 243.), k = 1. + (a - .5) * .44 + (b - .5) * .2 * near + (run - .5) * .2; vec3 bump = vec3(0.);
  if (what == 3) { float chip = sat((.55 * noise(q.x * 5.5, q.y * 3., 244.) + .45 * a - (.74 - .2 * age - .06 * years)) * 7.); c = mix(c, vec3(.2, .17, .135) * (.7 + .6 * b), chip * .6); bump = (T * (a - .5) + V * (b - .5)) * .12; }
  else if (what == 4) { float row = floor(q.y / .34), s = q.x / .82 + h3(row, own * 90., 245.), i = floor(s), t = h3(i, row, 246.), piece = sat(1.8 - fu / .4), j = max(seam((.5 - abs(fract(s) - .5)) * .82, .014, fu, .82), seam((.5 - abs(fract(q.y / .34) - .5)) * .34, .014, fv, .34)); k *= (1. + (t - .5) * .26 * piece) * (1. - .34 * j); c *= mix(vec3(.96, .99, 1.03), vec3(1.05, 1., .92), mix(.5, fract(t * 7.3), piece)); if (top) c = mix(c, vec3(.14, .15, .09), sat((a - .42) * 4.) * .5 * years); bump = (T * (t - .5) + V * (fract(t * 31.) - .5)) * .12 * piece; }
  else { float rust = sat((.55 * a + .45 * run - (.66 - .3 * age - .08 * years)) * 5.); c = mix(c, vec3(.17, .075, .035) * (.65 + .7 * b), rust * .7); bump = (T * (a - .5) + V * (b - .5)) * .16; }
  c *= k; stuffBump += bump;
}

// ---- Windows. The glass knows its corner, size and glazing, so everything in the opening is drawn here: the shade of the reveal, sash and bars with the upper sash before the lower, and behind the glass a room.
float pane = 1., sunIn = 1., gleam = 0.; float veiled = -1.; vec3 paneGlow = vec3(1.); // how much of a pixel is glass; how much sun gets past the reveal; how much sky lies in the glass; is a net or a blind drawn over it, -1 if nobody knows; how a lamp inside shows
const ivec2 BARS[8] = ivec2[8](ivec2(1, 1), ivec2(2, 3), ivec2(1, 2), ivec2(0, 1), ivec2(3, 5), ivec2(2, 0), ivec2(4, 6), ivec2(0, 0)); // two, six, case, one, lat, shop, mill, none
vec3 dyed(float h) { return h < .3 ? vec3(.34, .3, .22) : h < .5 ? vec3(.2, .055, .04) : h < .66 ? vec3(.075, .12, .07) : h < .8 ? vec3(.09, .1, .16) : vec3(.4, .36, .28); }
// Things in a shop window, seen from the street: rows on shelves, each a jar, a box, a bolt of cloth or a hat, in the colours of the trade.
// What each trade shows, two colours for each, in the order of TRADES in kits/homes-shop.mjs.
const vec3 WARES[18] = vec3[18](vec3(.42, .2, .06), vec3(.24, .06, .035), vec3(.36, .14, .1), vec3(.55, .42, .33), vec3(.42, .24, .08), vec3(.3, .15, .05), vec3(.26, .09, .08), vec3(.42, .36, .26), vec3(.17, .16, .15), vec3(.3, .18, .07), vec3(.35, .07, .05), vec3(.06, .16, .12), vec3(.1, .055, .035), vec3(.2, .1, .05), vec3(.2, .09, .04), vec3(.26, .15, .07), vec3(.42, .35, .2), vec3(.12, .15, .19));
vec3 wares(vec2 q, vec2 S, float id, int what, float f) {
  vec3 trade = WARES[what * 2], other = WARES[what * 2 + 1];
  vec3 c = vec3(.045, .036, .028); float shelf = q.y < .62 ? .62 : .46, row = q.y < .62 ? 0. : 1. + floor((q.y - .62) / .46), y = q.y < .62 ? q.y : mod(q.y - .62, .46), w = .13 + .12 * h3(row, id * 90., 211.), i = floor(q.x / w), x = (fract(q.x / w) - .5) * w, h = h3(i, row, 212. + floor(id * 60.)), h2 = fract(h * 57.31), h4 = fract(h * 173.7), tall = shelf * (.35 + .42 * h2) * (row == 0. ? .8 : 1.), half_ = w * (.3 + .17 * h4);
  float heap = h4 < .35 ? sqrt(max(0., 1. - x * x / (half_ * half_))) : h4 < .6 ? min(1., 1.25 - .4 * abs(x) / half_) : 1.; float in_ = sat((half_ - abs(x)) / f + .5) * sat((tall * heap - y) / f + .5) * step(.1, h);
  vec3 a = mix(trade, other, step(.5, fract(h * 91.3))); a = mix(a, vec3(.5, .45, .33), step(.78, h4)); a *= .5 + .9 * fract(h * 31.7); a *= .72 + .5 * sat(.5 - x / half_ * .5) ; if (h2 > .55) a = mix(a, vec3(.55, .5, .4), sat((.05 - abs(y - tall * .45)) / f + .5) * .7); // a label
  c = mix(c, a, in_ * sat(1.6 - f / w)); c = mix(c, trade * .32 + .03, sat(f / w - .6)); if (row > 0.) c = mix(c, vec3(.16, .11, .065), sat((.022 - y) / f + .5)); return c * (1. - .5 * sat((q.y - .5) / S.y));
}
// What stands behind the panes of a workplace, by number: WHERE in kits/panes.mjs. cur: where the sight line crosses the room a little way in, metres from the pane's corner; fall: how far in it meets the floor; px: where along the wall that is; soot, fold: broad and streaky noise.
vec3 workroom(int what, vec2 cur, vec2 S, float fall, float px, float id, float h, float soot, float fold, float f, inout vec3 glow) {
  vec3 room = mix(vec3(.05, .042, .033), vec3(.012, .012, .013), sat(fall / 5.));
  if (what == 1) { // looms in rows across the floor, a pale web on each, belts coming down to them from the shaft
    float ro = fract(fall * .62 + h), co = abs(fract(px / 1.7 + h) - .5), on = smoothstep(.3, .36, ro) * smoothstep(.98, .92, ro) * smoothstep(.46, .42, co) * exp(-fall * .22); vec3 loom = mix(vec3(.1, .075, .05), vec3(.36, .34, .28), step(.52, ro) * step(ro, .8) * step(co, .34));
    room = mix(room, loom * (.75 + .5 * fold), on * sat(1.7 - f * 6.)); room = mix(room, vec3(.13, .085, .045), seam(co * 1.7 - .55, .05, f, 1.7) * step(S.y * .3, cur.y) * .8);
  } else if (what == 2) { room *= .6; float fire = step(h, .45) * exp(-pow((cur.x - S.x * .5) / (S.x * .3), 2.) - pow((cur.y - S.y * .2) / (S.y * .22), 2.)); room += vec3(.2, .055, .01) * fire; glow += vec3(.5, .1, 0.) * fire; }
  else if (what == 3) { // a classroom: holland blinds all drawn to about one height, rows of desks below
    float ro = fract(fall * .8 + h), blind = sat((cur.y - S.y * (.66 + .1 * h)) / f + .5); room = mix(room * 1.3, vec3(.17, .1, .05) * (.7 + .6 * fold), step(.45, ro) * exp(-fall * .15)); room = mix(room, vec3(.5, .44, .31) * (.82 + .2 * fold), blind); }
  else if (what == 4) { vec2 q = abs(cur - S * vec2(.32 + .36 * h, .56)) - vec2(.2, .28); room = vec3(.075, .052, .032) * (.7 + .5 * fold); room = mix(room, mix(vec3(.4, .33, .2), vec3(.3, .07, .05), step(h, .5)), sat(.5 - max(q.x, q.y) / f) * .8 * step(.35, fract(h * 7.3))); } // a waiting room, a poster on the wall
  else if (what == 5) { float leaf = noise(cur.x * 9. + id * 40., cur.y * 9., 232.); room = mix(vec3(.03, .045, .018), vec3(.13, .2, .055), leaf * leaf) + vec3(.16, .07, .03) * step(cur.y, .14) * step(.5, fold); room = mix(room, vec3(.46, .48, .42), .16 + .5 * soot * soot); } // green things, and whitewash against the sun
  else if (what == 6) { vec2 q = (fract(vec2(px / 1.3 + h, cur.y / 1.05)) - .5) * vec2(1.3, 1.05); float r = length(q), on = sat((.46 - r) / f + .5) * exp(-fall * .12); vec3 vat = h < .4 ? vec3(.3, .125, .05) : vec3(.17, .11, .06); room = mix(room, vat * (.55 + .9 * sat(.5 + q.y)) * (1. - .45 * step(.4, r)), on * .85); } // coppers and casks
  else if (what == 7) { float i = floor(cur.x / .13), k = h3(i, 3., 233.); room = vec3(.1, .095, .085); float lever = seam((fract(cur.x / .13) - .5) * .13, .03, f, .13) * step(cur.y, S.y * (.4 + .12 * k)); room = mix(room, cur.y > S.y * .3 ? vec3(.5, .5, .48) : k < .3 ? vec3(.35, .05, .04) : k < .6 ? vec3(.06, .08, .22) : vec3(.05), lever); } // the levers of a signal box
  else room *= 1.2;
  return what == 5 ? room : mix(room, vec3(.13, .115, .095) * (.6 + .7 * fold), (what == 2 ? .75 : .34) * soot * soot * 1.6); // and dust on the glass
}
void window(inout vec3 c, vec4 m1, vec4 m2, vec3 p, vec3 n, float seed) {
  vec3 T = normalize(vec3(-n.y, n.x, 0.) + vec3(1e-5, 0., 0.)), V = cross(n, T), from = p - vec3(m2.xy, m1.w); vec2 at = vec2(dot(from, T), dot(from, V)), S = m2.zw; float fu = span(T, n), fv = span(V, n), t = fract(m1.y); int code = int(floor(m1.y)) - 1, glaze = code & 7, kind = code >> 3 & 3, trade = min(code >> 5, 8); vec3 wood = c;
  bool shop = kind == 1, work = kind == 3, bare = kind == 0 && glaze == 7; // bare: its sash is there in wood already
  ivec2 B = work ? ivec2(max(floor(S / (trade == 5 ? vec2(.46, .5) : glaze == 5 ? vec2(.42, 99.) : vec2(.32, .4)) + .5), vec2(1.))) - 1 : BARS[glaze];
  float id = h3(floor(seed * 9973.) + 1., floor(m1.w * 3.), 7.), h = fract(id * 57.31), h2 = fract(id * 173.7), h4 = fract(id * 731.9);
  // The reveal's own shade: along the top and one side while the sun is out, and a soft dark from the sky's side always.
  float sn = max(.12, dot(sunward, n)), su = dot(sunward, T) / sn * t, sz = dot(sunward, V) / sn * t; sunIn = sat((S.y - sz - at.y) / fv + .5) * (su > 0. ? sat((S.x - su - at.x) / fu + .5) : sat((at.x + su) / fu + .5));
  float dim = (.5 + .5 * sat((S.y - at.y) / (t * 1.6 + .02))) * (.7 + .3 * sat(min(at.x, S.x - at.x) / (t + .02)));
  // Wood or iron: frame, meeting rail, bars.
  bool low = kind == 0 && glaze != 4 && at.y < S.y * .5; float fw = shop ? .07 : kind == 2 ? .05 : work ? .035 : min(.085, S.x * .1), rail = kind != 0 || glaze == 2 || bare ? 0. : seam(at.y - S.y * .5, .065, fv, 9.);
  float frame = bare ? 0. : 1. - sat((min(at.x, S.x - at.x) - fw) / fu + .5) * sat((min(at.y - fw * .35, S.y - at.y) - fw) / fv + .5); vec2 cell = S / vec2(B + 1), g = at / cell, near_ = (.5 - abs(fract(g) - .5)) * cell; float bw = shop ? .05 : kind == 2 ? .03 : work ? .026 : .04, bars = 0.; if (B.x > 0 && at.x > cell.x * .5 && at.x < S.x - cell.x * .5) bars = seam(near_.x, bw, fu, cell.x); if (B.y > 0 && at.y > cell.y * .5 && at.y < S.y - cell.y * .5) bars = max(bars, seam(near_.y, bw, fv, cell.y));
  float solid = max(frame, max(rail, bars)); vec2 pc = floor(kind == 2 ? at / vec2(.17, .23) : g); float ph = h3(pc.x + floor(id * 91.), pc.y, 221.), ph2 = fract(ph * 57.31);
  // What is behind: through the glass, along the line of sight.
  float in_ = max(.2, -dot(inward, n)); vec2 slide = vec2(dot(inward, T), dot(inward, V)) / in_, cur = at + slide * .1; float fall = (at.y + .85) / max(.05, -slide.y); // how far in the sight line meets the floor
  vec3 room = mix(vec3(.05, .037, .025), vec3(.011, .011, .013), sat(fall / 2.6)) * (.7 + .6 * h2); paneGlow = vec3(1.);
  vec2 lamp = (at - S * vec2(.3 + .4 * h, .55)) / S; float lampy = exp(-dot(lamp, lamp) * 5.), fold = noise(cur.x * 19. + id * 50., cur.y * .7, 225.), worn = fbm(at.x * 1.6 + id * 30., at.y * 1.6, 230.); vec3 glow = vec3(.34 + 1.15 * lampy);
  if (shop) { vec2 q = at + slide * .22 + vec2(0., .12); room = wares(max(q, vec2(0.)), S, id, trade, max(fu, fv) * .9) * 1.05; glow = vec3(.5) + room * 5.; }
  else if (kind == 2) { vec2 q = at / vec2(.17, .23); vec3 lead = vec3(h3(floor(q.x), floor(q.y), 222.), h3(floor(q.x), floor(q.y), 223.), h3(floor(q.x), floor(q.y), 224.)); room = mix(vec3(.02, .024, .034), lead * lead * vec3(.1, .07, .12), .7) * mix(1., .6, sat(fu / .2)); glow = vec3(.35) + lead * .9; solid = max(solid, .6 * max(seam((fract(q.x) - .5) * .17, .014, fu, .17), seam((fract(q.y) - .5) * .23, .014, fv, .23)) * sat(1.5 - fu * 8.)); }
  else if (work) { glow = vec3(.7 + .5 * lampy); room = workroom(trade, cur, S, fall, at.x + slide.x * min(fall, 6.), id, glaze == 5 && trade == 2 ? .99 : h, worn, fold, max(fu, fv), glow); if (trade != 5 && trade != 3) { if (ph < .05) room = vec3(.2, .19, .17); else if (ph > .97) room = vec3(.004); } } // a pane whitened, a pane out
  else { // Whose curtain is drawn at night is settled in the lighting pass: the same throw here, so that both agree.
    bool drawn = h3(floor(seed * 997.), floor(ofWhom), 8.) < (m1.z > 3.5 && m1.z < 4.5 ? .4 : .6); veiled = drawn ? 1. : 0.; vec3 cloth = dyed(h2), thin = mix(vec3(dot(cloth, vec3(.5, .4, .1))), cloth, .4) * vec3(.95, 1.03, 1.05); // thin: how lamplight comes through it
    if (!drawn && id < .66) { float side = min(cur.x, S.x - cur.x), wide = S.x * (.17 + .13 * h) * (1. - .35 * exp(-pow((cur.y / S.y - .35) / .16, 2.))), on = sat((wide - side) / (fu + .02)); room = mix(room, cloth * (.35 + .75 * fold), on * .95); glow = mix(glow, thin * 2.6 * (.3 + .5 * fold), on); if (h4 < .5) { float net = sat((S.y * .5 - cur.y) / fv + .5) * (1. - on); room = mix(room, vec3(.36, .35, .3) * (.55 + .5 * fold), net * .62); glow = mix(glow, vec3(.86, .82, .76), net * .6); } }
    else if (drawn && id < .56) { float top = S.y * (h4 < .3 ? 1. : h4 < .7 ? .52 : .74), net = sat((top - cur.y) / fv + .5), lace = .55 + .45 * step(.3, noise(cur.x * 13., cur.y * 13., 226.)) * sat(1.5 - fu * 12.); room = mix(room, vec3(.42, .4, .34) * (.5 + .55 * fold), net * .7 * lace); glow = mix(glow, vec3(.9, .87, .82) * (.5 + .5 * lampy), net * .7); }
    else if (drawn) { float y = S.y * (h < .25 ? .3 : .55 + .35 * h4), blind = sat((cur.y - y) / fv + .5); vec3 holland = h2 < .6 ? vec3(.44, .38, .26) : vec3(.2, .24, .17); room = mix(room, holland * (.8 + .2 * fold) * (1. - .4 * sat(1. - (cur.y - y) / .04)), blind); glow = mix(glow, mix(vec3(dot(holland, vec3(.5, .4, .1))), holland, .4) * vec3(.95, 1.03, 1.05) * 2.6 * (.6 + .5 * lampy), blind); }
    if (h4 > .86 && low && !drawn) { vec2 q = at + slide * .04 - vec2(S.x * (.35 + .3 * h), fw); float leaf = step(length((q - vec2(0., .24)) * vec2(1., .9)) + .18 * (fold - .5), .13), pot = step(abs(q.x), .06 - .02 * q.y) * step(q.y, .13) * step(0., q.y); room = mix(room, vec3(.05, .09, .025) * (.5 + fold), leaf); room = mix(room, vec3(.26, .1, .05), pot); }
  }
  // Old glass is never flat, and each pane is tipped a little its own way: some hold a piece of sky.
  float wavy = noise(at.x * 5. + ph * 30., at.y * 2.4, 229.), sky = sat(.55 * (at.y / S.y) + .75 * (ph - .5) + .55 * (wavy - .5) + .3 * sat(n.z)); gleam = (.05 + .42 * sky * sky) * (low ? .7 : 1.) * (ph2 > .955 ? 2.4 : 1.) * (shop ? .55 : kind == 2 ? .7 : work ? trade == 2 ? .3 : .8 : 1.);
  room *= 1. - .5 * (low && !bare ? sat(1. - (S.y * .5 - at.y) / .07) : 0.);
  wood *= (.82 + .34 * worn) * (low ? .9 : 1.) * (1. - .3 * bars) * (1. - .28 * exp(-max(at.y, 0.) / .09)); pane = 1. - solid; paneGlow = glow * pane * (work ? 1.22 : veiled > .5 ? 1.17 : .84);
  c = mix(room, wood, solid) * dim; stuffBump = vec3(0.);
}
#endif
`;
// The same colours for the slow tracer, without the bumps. It draws them only for scenes with materials marked `real`,
// which the kits of 1904 give theirs: the old pages stay as they were.
export function faced(m, px, py, pz, nx, ny, nz, noise, fbm, h3, o) {
  const fl = Math.floor,
    fr = x => x - fl(x),
    cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
    ss = (a, b, x) => {
      x = cl((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    },
    c = [...m.c],
    mix = (d, t) => {
      for (let i = 0; i < 3; i++) c[i] += (d[i] - c[i]) * t;
    },
    tint = (a, b, t) => {
      for (let i = 0; i < 3; i++) c[i] *= a[i] + (b[i] - a[i]) * t;
    };
  const L = hypot(nx, ny) || 1,
    tx = L > 0.01 ? -ny / L : 1,
    ty = L > 0.01 ? nx / L : 0,
    A = m.type === 'corr' && m.bend && m.axis,
    u = A ? (px * A[0] + py * A[1]) / hypot(A[0], A[1]) : px * tx + py * ty,
    v = A ? 1 - m.bend * atan2(L, Math.max(0.01, nz)) : px * -nz * ty + py * nz * tx + pz * (nx * ty - ny * tx),
    who = fl(m.org[0] * 3 + m.org[1] * 7),
    age = m.age ?? 0.35,
    years = m.old || 0,
    y = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2],
    ratio = c[0] / Math.max(c[2], 0.001);
  let k = 1;
  if (m.type === 'corr') {
    const own = h3(who, fl(c[0] * 4001), 71),
      col = fl(u / 0.66),
      lift = (h3(col, fl(own * 97), 72) - 0.5) * 0.16,
      q = (v + lift) / 2.1 + own,
      row = fl(q),
      h = h3(col, row, 73 + fl(own * 50)),
      h2 = fr(h * 57.31),
      h3_ = fr(h * 173.7),
      up = (q - row) * 2.1,
      x = fr(u / 0.66) * 0.66,
      wide = fbm(u * 0.8 + own * 9, v * 0.5, 74),
      run = noise(u * 6.5, v * 0.42 + h * 7, 75),
      spot = fbm(u * 3.2, v * 2.4 + own * 11, 76);
    let bad = cl(0.1 + age * 0.75 + years * 0.35 + (h2 - 0.5) * 0.55);
    if (h3_ > 0.9) bad = Math.max(bad, 0.92);
    else if (h3_ < 0.1) bad *= 0.2;
    const paint = 0.35 + 0.65 * cl((ratio - 1.35) * 3),
      z = h3_ < 0.1 ? 1.25 : 1.05,
      t = 0.93 + 0.24 * (h - 0.5) + 0.22 * (wide - 0.5) + 0.16 * (run - 0.5);
    for (let i = 0; i < 3; i++) c[i] = (y * [1.02, 1, 0.95][i] * z * (1 - paint) + c[i] * paint) * t;
    const laps = exp(-up / 0.16) + 0.7 * exp(-(2.1 - up) / 0.07) + 0.3 * exp(-Math.min(x, 0.66 - x) / 0.03),
      s = cl(spot * 1.3 - 0.2),
      b = 0.75 + 0.6 * run;
    mix(
      [(0.19 - 0.085 * s) * b, (0.082 - 0.032 * s) * b, (0.036 - 0.006 * s) * b],
      0.92 * cl((0.42 * wide + 0.3 * run + 0.22 * spot + 0.2 * laps - (1.02 - 0.72 * bad)) * 4.2),
    );
    k = (1 + 0.2 * sin((u / 0.13) * 6.2832)) * (2.1 - up < 0.024 ? 0.5 : 1) * (Math.min(x, 0.66 - x) < 0.007 ? 0.7 : 1);
  } else {
    const own = h3(who, fl(c[0] * 4001), 81),
      K = ratio < 1.2 ? 0 : ratio > 2.6 ? 1 : c[1] > c[0] * 0.87 ? 2 : 3,
      X = [0.25 + 0.05 * own, 0.18, 0.46, 0.17][K],
      Y = [0.2, 0.125, 0.27, 0.15][K],
      cut = [0.05, 0.06, 0.4, 0.4][K],
      differ = [0.25, 0.28, 0.34, 0.34][K],
      vv =
        v +
        (noise(u * 0.45 + own * 9, v * 0.3, 82) - 0.5) * 0.07 +
        (noise(u * 2.7, v * 0.9 + own * 7, 83) - 0.5) * 0.022,
      row = fl(vv / Y),
      up = fr(vv / Y) * Y,
      uu = u / X + (row & 1) * 0.5 + (h3(row, 1, 84) - 0.5) * 0.2;
    let col = fl(uu),
      x = uu - col,
      l = (h3(col, row, 85) - 0.5) * cut,
      r = 1 + (h3(col + 1, row, 85) - 0.5) * cut;
    if (x < l) {
      col--;
      x++;
      r = l + 1;
      l = (h3(col, row, 85) - 0.5) * cut;
    } else if (x > r) {
      col++;
      x--;
      l = r - 1;
      r = 1 + (h3(col + 1, row, 85) - 0.5) * cut;
    }
    const h = h3(col, row, 86 + fl(own * 40)),
      h2 = fr(h * 57.31),
      h3_ = fr(h * 173.7),
      side = Math.min(x - l, r - x) * X,
      big = fbm(u * 0.3 + own * 31, v * 0.36, 87),
      mid = fbm(u * 1.1, v * 1.25 + own * 17, 88),
      run = noise(u * 2.6, v * 0.28 + own * 5, 89),
      batch = ss(0.44, 0.54, fbm(u * 0.21 + 7, row * Y * 0.5 + own * 23, 90)),
      to = (a, t) =>
        mix(
          a.map(q => q * y),
          t,
        );
    if (K === 0) {
      const w = 0.84 + 0.34 * fr(own * 7.3),
        s = m.tint,
        q = own * 3;
      to(
        (!s
          ? q < 1
            ? [1.1, 1.01, 0.86]
            : q < 2
              ? [1.02, 1.03, 0.91]
              : [0.97, 1, 1.05]
          : s < 0.27
            ? [0.93, 1, 1.12]
            : s < 0.48
              ? [0.96, 1.05, 0.94]
              : s < 0.66
                ? [1.068, 0.992, 0.968]
                : [1.035, 1.01, 0.955]
        ).map(q => q * w),
        0.8,
      );
      tint([0.97, 1, 1.03], [1.05, 1, 0.93], batch);
    } else if (K === 1) {
      const s = m.tint;
      s ? to([1.68 + 0.12 * s, 0.84 - 0.13 * s, 0.43 + 0.13 * s], 0.6) : to([1.62, 0.82, 0.53], 0.58);
      tint([0.84, 0.88, 0.98], [1.1, 1.03, 0.9], h2);
      tint([0.93, 0.96, 1], [1.05, 1.01, 0.95], batch);
    } else if (K === 2) {
      to([1.12, 1.02, 0.8], 0.5);
      tint([0.95, 0.98, 1], [1.05, 1.01, 0.92], batch);
    } else {
      to([1.06, 1, 0.9], 0.45);
      tint([0.94, 0.97, 1], [1.07, 1, 0.9], h2);
    }
    k =
      0.93 +
      (h - 0.5) * differ +
      (batch - 0.5) * 0.13 +
      (big - 0.5) * (0.5 + 0.5 * years) +
      (mid - 0.5) * 0.55 +
      (run - 0.5) * 0.34;
    if (h3_ < 0.035 * (0.3 + years)) k *= h2 < 0.6 ? 1.2 : 0.74;
    k *= 1 - 0.5 * age * cl((big - 0.42) * 4);
    mix([0.085, 0.09, 0.055], cl((mid * 0.6 + run * 0.4 - 0.5) * 4) * 0.3 * years);
    const gone = cl((age - 0.4) / 0.6) * 0.5 + (m.dry || 0) * 0.5,
      q =
        gone > 0
          ? 0.8 * fbm(col * X * 0.29 + (nx > 0.1 ? 50 : 0), row * Y * 0.31 + (ny > 0.1 ? 50 : 0), 61) + 0.2 * h
          : 9,
      lim = 0.2 + 0.48 * gone;
    if (q < lim) {
      const bare = cl((lim - q - 0.035) * 40),
        b = (0.6 + 0.6 * h3(fl(v / 0.15), fl(u / 2.4), 63)) * (Math.abs(fr(v / 0.15) - 0.5) < 0.07 ? 0.4 : 1);
      c[0] = 0.03;
      c[1] = 0.027;
      c[2] = 0.025;
      mix([0.3 * b, 0.235 * b, 0.165 * b], bare);
      k = 1;
    } else {
      if (Y - up < [0.024, 0.024, 0.034, 0.022][K]) k *= 0.45;
      else if (side < 0.006) k *= 0.62;
      k *= 1 + (fbm(u * 8, v * 5.5 + h * 9, 78) - 0.5) * (K === 3 ? 0.5 : 0.26);
    }
  }
  for (let i = 0; i < 3; i++) o[i] = Math.min(0.95, c[i] * Math.max(k, 0.1));
}
// Walls, trim, windows and doors for the slow tracer: the same sizes and colours as above, without relief, and of the
// marks on walls only the plainest. Says whether it drew anything.
const BARS = [
  [1, 1],
  [2, 3],
  [1, 2],
  [0, 1],
  [3, 5],
  [2, 0],
  [4, 6],
  [0, 0],
];
export function fronted(m, px, py, pz, nx, ny, nz, seed, noise, fbm, h3, o) {
  const T = m.type,
    skin = m.skin || 0,
    wall = Math.abs(nz) < 0.5;
  if (!(
    (T === 'glass' && m.spot) ||
    T === 'clap' ||
    (T === 'stone' && wall) ||
    (T === 'wood' && wall) ||
    (T === 'plain' && skin)
  ))
    return false;
  const fl = Math.floor,
    fr = x => x - fl(x),
    cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
    c = [...m.c],
    mix = (d, t) => {
      for (let i = 0; i < 3; i++) c[i] += (d[i] - c[i]) * t;
    },
    tint = (r, g, b) => {
      c[0] *= r;
      c[1] *= g;
      c[2] *= b;
    },
    L = hypot(nx, ny) || 1,
    flat = hypot(nx, ny) < 0.01,
    tx = flat ? 1 : -ny / L,
    ty = flat ? 0 : nx / L,
    u = px * tx + py * ty,
    who = fl(m.org[0] * 3 + m.org[1] * 7),
    own = h3(who, 7, 109),
    age = m.age ?? 0.35,
    years = m.old || 0;
  let z = skin > 7 ? pz : pz - m.org[2],
    k = 1,
    a = 0,
    b = 0;
  if (m.spot) {
    a = (px - m.spot[0]) * tx + (py - m.spot[1]) * ty;
    b = pz - m.spot[2];
  }
  o[3] = 0;
  o[4] = 0;
  const end = () => {
    for (let i = 0; i < 3; i++) o[i] = Math.min(0.95, Math.max(0, c[i] * k));
    return true;
  };
  if (T === 'glass') {
    if (nz > 0.1) b /= Math.sqrt(Math.max(0.05, 1 - nz * nz));
    const code = fl(m.glaze),
      kind = (code >> 3) & 3,
      [X, Y] = BARS[code & 7],
      S = m.wide,
      H = m.high,
      shop = kind === 1,
      id = h3(fl(seed * 9973) + 1, fl(m.spot[2] * 3), 7),
      h2 = fr(id * 173.7),
      h4 = fr(id * 731.9),
      fw = shop ? 0.07 : Math.min(0.085, S * 0.1),
      bw = shop ? 0.025 : 0.02,
      cx = S / (X + 1),
      cy = H / (Y + 1),
      near = (v, q) => (0.5 - Math.abs(fr(v / q) - 0.5)) * q;
    const wood =
      Math.min(a, S - a) < fw ||
      Math.min(b, H - b) < fw ||
      (X && a > cx / 2 && a < S - cx / 2 && near(a, cx) < bw) ||
      (Y && b > cy / 2 && b < H - cy / 2 && near(b, cy) < bw) ||
      (!shop && kind !== 2 && Math.abs(b - H / 2) < 0.032);
    k = 0.75 + 0.25 * cl((H - b) / 0.25);
    if (wood) {
      k *= 0.85;
      return end();
    }
    o[3] = 1;
    o[4] = 0.06;
    c[0] = 0.03;
    c[1] = 0.025;
    c[2] = 0.02;
    const fold = noise(a * 19 + id * 50, b * 0.7, 225),
      cloth =
        h2 < 0.3
          ? [0.34, 0.3, 0.22]
          : h2 < 0.5
            ? [0.2, 0.055, 0.04]
            : h2 < 0.66
              ? [0.075, 0.12, 0.07]
              : h2 < 0.8
                ? [0.09, 0.1, 0.16]
                : [0.4, 0.36, 0.28];
    if (shop) {
      const row = fl(b / 0.5),
        w = 0.16,
        i = fl(a / w),
        h = h3(i, row, 212 + fl(id * 60)),
        f = fr(b / 0.5);
      if (f < 0.3 + 0.5 * fr(h * 57.3) && fr(a / w) > 0.12 && h > 0.1) {
        c[0] = 0.45 * (0.3 + fr(h * 31));
        c[1] = 0.28 * (0.3 + fr(h * 17));
        c[2] = 0.16 * (0.3 + fr(h * 91));
      }
    } else if (kind === 0) {
      if (id < 0.34) {
        if (Math.min(a, S - a) < S * 0.23) mix(cloth, 0.9 * (0.35 + 0.65 * fold));
      } else if (id < 0.6) {
        if (b < H * (h4 < 0.3 ? 1 : 0.6)) mix([0.42, 0.4, 0.34], 0.3 + 0.4 * fold);
      } else if (id < 0.84 && b > H * (0.55 + 0.3 * h4)) mix([0.44, 0.38, 0.26], 0.9);
    }
    return end();
  }
  if (skin === 5) {
    const id = h3(fl(m.spot[0] * 9), fl(m.spot[1] * 9), 200),
      x = a / m.wide,
      y = b / m.high;
    k = 0.92 + (fbm(a * 2, b * 1.1, 201) - 0.5) * 0.4;
    if (id < 0.28) k *= (0.88 + 0.24 * h3(fl(x * 5), 1, 202)) * (Math.abs(fr(x * 5) - 0.5) > 0.45 ? 0.55 : 1);
    else {
      const y0 = y < 0.46 ? 0.1 : 0.52,
        y1 = y < 0.46 ? 0.42 : 0.92,
        d = Math.min((0.155 - Math.abs(x - (x < 0.5 ? 0.28 : 0.72))) * m.wide, Math.min(y - y0, y1 - y) * m.high);
      if (d > 0) k *= 0.9;
      if (Math.abs(d) < 0.02) k *= 0.72;
    }
    k *= 1 - 0.3 * exp(-b / 0.16);
    return end();
  }
  if (T === 'plain' && (skin === 3 || skin === 4 || skin === 6)) {
    const v = wall ? pz : px * -ty + py * tx,
      f = fbm(u * 0.8 + own * 9, v * 0.9, 241);
    k = 1 + (f - 0.5) * 0.44 + (noise(u * 5.2, v * 0.5, 243) - 0.5) * 0.2;
    const w = 1 - pow(1 - years, 5);
    k *= 1 - 0.34 * w;
    tint(1, 1 - 0.03 * years, 1 - 0.14 * years);
    if (skin === 4) {
      const row = fl(v / 0.34),
        s = u / 0.82 + h3(row, fl(own * 90), 245);
      k *= 0.87 + 0.26 * h3(fl(s), row, 246);
      if (fr(s) < 0.02 || fr(v / 0.34) < 0.05) k *= 0.66;
    } else if (skin === 6) mix([0.15, 0.065, 0.032], 0.7 * cl((f - 0.56 + 0.3 * age) * 3));
    return end();
  }
  if (T === 'plain') {
    const f = fbm(u * 0.5 + own * 20, z * 0.55, 111),
      g = fbm(u * 1.9, z * 2.2 + own * 9, 112),
      w = 1 - pow(1 - years, 5);
    k =
      (0.99 - 0.27 * w) *
      (1 + (f - 0.5) * 0.6 + (g - 0.5) * 0.38 + (noise(u * 3.1 + own * 7, z * 0.24, 114) - 0.5) * 0.35);
    tint(1, 1 - 0.03 * years, 1 - 0.14 * years);
    if (skin === 12 && Math.abs(a - m.wide / 2) < 0.055) {
      c[0] = 0.05;
      c[1] = 0.052;
      c[2] = 0.048;
    }
  } else if (T === 'clap') {
    const E = 0.19,
      row = fl(z / E),
      q = u / (2.6 + 1.4 * h3(row, 3, 132)) + h3(row, fl(own * 90), 133),
      h = h3(fl(q), row, 134),
      up = fr(z / E) * E;
    k = 1 + (h - 0.5) * 0.24 + (fbm(u * 0.5 + own * 11, z * 0.6, 135) - 0.5) * 0.34 + (up / E - 0.5) * 0.14;
    if (E - up < 0.032) k *= 0.5;
    if (
      cl(
        (0.55 * fbm(u * 1.7, z * 3.1, 136) +
          0.2 * fr(h * 57.3) +
          0.3 * noise(u * 3.2, z * 5, 138) -
          (1.02 - 0.42 * cl(age * 1.3 + years * 0.35))) *
          5,
      )
    )
      mix([0.17, 0.14, 0.11], 0.45);
  } else if (T === 'stone') {
    const P = 0.58,
      zz = z + (noise(u * 0.7 + own * 5, z * 0.5, 141) - 0.5) * 0.06,
      pair = fl(zz / P),
      s = 0.36 + 0.28 * h3(pair, fl(own * 60), 143),
      g = zz / P - pair,
      hi = g > s,
      H = (hi ? 1 - s : s) * P,
      up = (hi ? g - s : g) * P,
      row = pair * 2 + (hi ? 1 : 0),
      W = 0.34 + 0.3 * h3(row, 7, 144),
      q = u / W + h3(row, fl(own * 50), 145),
      h = h3(fl(q), row, 147),
      t = fr(h * 57.31);
    k = 1.04 + (h - 0.5) * 0.56 + (fbm(u * 0.45, z * 0.5, 148) - 0.5) * 0.34 + (fbm(u * 2.4, z * 2.6, 149) - 0.5) * 0.3;
    tint(0.93 + 0.16 * t, 0.98 + 0.02 * t, 1.05 - 0.19 * t);
    if (Math.min(up, H - up) < 0.02 || Math.min(fr(q), 1 - fr(q)) * W < 0.024) k *= 0.6;
  } else {
    const q = u / 0.17,
      h = h3(fl(q), fl(seed * 99), 161),
      y = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2],
      t = fr(h * 57.31);
    mix([y * (1.06 + 0.14 * t), y * (1 - 0.04 * t), y * (0.92 - 0.2 * t)], 0.45);
    k =
      0.97 +
      (h - 0.5) * 0.36 +
      (fbm(u * 0.6, z * 0.8, 162) - 0.5) * 0.34 +
      (noise(u * 34, z * 1.7 + h * 30, 163) - 0.5) * 0.3;
    if (Math.min(fr(q), 1 - fr(q)) < 0.05) k *= 0.4;
  }
  if (wall && skin !== 5) {
    const w = 0.45 + 0.55 * cl(age * 1.5 + 0.3 * years),
      e = fbm(u * 0.7 + own * 17, 3, 171),
      foot = cl((0.42 + 1.7 * e * e * (0.5 + 0.7 * years) - z) / 0.3 + 0.5);
    k *= 1 - w * (0.27 * foot + 0.34 * exp(-Math.max(z - 0.3, 0) / 0.22));
    if (m.eaves && seed > 1) k *= 1 - 0.3 * exp(-Math.max(0, seed - pz) / 0.16);
    if (m.ivy) mix([0.04, 0.09, 0.02], cl((fbm(u * 0.7, pz * 0.5, 31) + m.ivy * 0.75 - z * 0.055 - 0.62) * 7));
  }
  return end();
}
