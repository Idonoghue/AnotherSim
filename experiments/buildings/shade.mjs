// Procedural materials, evaluated at the hit point in metres. No image textures anywhere.
import { STUFFS, stuffed } from './stuff.mjs'; import { faced, fronted } from './facing.mjs';
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z);
  return lerp(lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
}
export const fbm = (x, y, z) => .5 * noise(x, y, z) + .3 * noise(x * 2.1, y * 2.1, z * 2.1) + .2 * noise(x * 4.3, y * 4.3, z * 4.3);
export const srgb = hex => [16, 8, 0].map(s => { const c = ((hex >> s) & 255) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const fr = x => x - Math.floor(x);
// Black water stains: they start at leaks along the roof edge and hang down like stalactites, thick at the top and tapering. top = height of this wall's own roof.
// Each drip has a fixed place and length, so more neglect lengthens the same drips and adds new ones between them.
export function drip(u, z, top, wet) {
  const d = Math.max(0, top + .25 - z), leak = clamp((noise(u * .16 + 40, top * .7, 26) - .66 + .34 * wet) * 11); if (leak <= 0) return 0;
  let a = clamp((.25 + 1.1 * noise(u * 1.4, top, 27) - d) * 3) * .8; const x = u + (noise(u * .7, z * .55, 28) - .5) * .4;
  for (let i = 0; i < 2; i++) { const w = i ? .95 : 2.3, c = Math.floor(x / w), h = h3(c, 31 + i, Math.floor(top)), L = (i ? 4 + 12 * h * h : 2.2 + 7 * h) * (.3 + .7 * wet) * (.45 + .55 * leak) * clamp(top / 13, .75, 2.2), q = 1 - d / L; if (q <= 0 || h3(c, 41 + i, Math.floor(top)) > .25 + .4 * wet) continue; a = Math.max(a, clamp(((i ? .34 : .85) * q ** .6 - Math.abs(x - (c + .5) * w)) * 5) * (.78 + .22 * q)); }
  return a * leak * Math.min(1, .25 + wet * 1.5);
}

export const WET = new Set(['brick', 'stone', 'clap', 'conc', 'corr', 'plain']); // on walls of these, a triangle's seed holds the height of the roof edge above it
// opts.tex: patterns on; opts.age: weathering on. Writes linear albedo to o[0..2]; o[3] = window mask, o[4] = reflectivity.
export function shade(m, px, py, pz, nx, ny, nz, seed, opts, o) {
  if (STUFFS[m.type]) { o[3] = 0; o[4] = m.type === 'pots' ? .12 : 0; return stuffed(m, px, py, pz, nx, ny, nz, seed, noise, fbm, h3, o); }
  if (opts.real && opts.tex && (m.type === 'shingle' || m.type === 'corr')) { o[3] = 0; o[4] = 0; return faced(m, px, py, pz, nx, ny, nz, noise, fbm, h3, o); }
  if (opts.real && opts.tex && fronted(m, px, py, pz, nx, ny, nz, seed, noise, fbm, h3, o)) return;
  let r = m.c[0], g = m.c[1], b = m.c[2]; o[3] = 0; o[4] = m.refl || 0;
  const wall = Math.abs(nz) < .5, u = nx * nx > 1e-4 && ny * ny > 1e-4 && wall ? py * nx - px * ny : Math.abs(nx) > Math.abs(ny) ? py : px, z = pz - m.org[2];
  let k = 1;
  if (m.type === 'glass') {
    // Panes differ: blinds, curtains, dark rooms.
    const v = h3(Math.floor(seed * 9973), 7, 3);
    if (opts.tex) { if (v > .72) { r = lerp(r, .42, .5); g = lerp(g, .38, .5); b = lerp(b, .3, .5); } else k = .55 + v * .9; }
    o[3] = 1; o[0] = r * k; o[1] = g * k; o[2] = b * k; return;
  }
  if (opts.tex) switch (m.type) {
    case 'brick': { const row = Math.floor(z / .24), c = Math.floor(u / .5 + (row & 1) * .5); k = .78 + .44 * h3(c, row, 1); const q = h3(c, row, 9); if (q > .93) k *= .62; if (fr(z / .24) < .2 && wall) { r = lerp(r, .4, .22); g = lerp(g, .37, .22); b = lerp(b, .33, .22); } break; }
    case 'stone': { const row = Math.floor(z / .75), f = u / 1.5 + (row & 1) * .5, c = Math.floor(f); k = .88 + .24 * h3(c, row, 2); if (wall && (fr(z / .75) < .13 || fr(f) < .07)) k *= .7; break; }
    case 'clap': k = .82 + .28 * fr(z / .34) + .08 * h3(0, Math.floor(z / .34), 4); break;
    case 'shingle': { const s = (nx ? px : 0) + py + z * 1.3, row = Math.floor(z / .3), c = Math.floor((Math.abs(nx) > Math.abs(ny) ? py : px) / .45 + (row & 1) * .5); k = .66 + .6 * h3(c, row, 5); if (fr(z / .3) < .2) k *= .72; break; }
    case 'corr': k = .8 + .32 * (fr(u / .8) < .5 ? 1 : 0) + .1 * h3(Math.floor(u / 3), Math.floor(z / 4), 6); break;
    case 'conc': k = .9 + .2 * fbm(px * .6, py * .6, pz * .6); if (wall && fr(z / 3.5) < .03) k *= .75; break;
    case 'tar': { const c = Math.floor(px / 3.2), d = Math.floor(py / 4.4); k = .8 + .22 * h3(c, d, 7) + .4 * (fbm(px * .35, py * .35, 2) - .5); if (fr(px / 3.2) < .06 || fr(py / 4.4) < .045) k *= .72; const p = fbm(px * .22 + 40, py * .22, 5); if (p > .62) k *= .72; k += .14 * (h3(Math.floor(px * 7), Math.floor(py * 7), 8) - .5); break; }
    case 'walk': k = .84 + .16 * h3(Math.floor(px / 1.6), Math.floor(py / 1.6), 3) + .2 * (fbm(px * .5, py * .5, 1) - .5); if (fr(px / 1.6) < .1 || fr(py / 1.6) < .1) k *= .8; break;
    case 'road': k = .82 + .5 * (fbm(px * .4, py * .4, 1) - .35) + .3 * (h3(Math.floor(px * 6), Math.floor(py * 6), 1) - .5); break;
    case 'grass': { const f = fbm(px * .3, py * .3, 3); k = .45 + .8 * f + .55 * (h3(Math.floor(px * 5), Math.floor(py * 5), 2) - .4); const dry = clamp((fbm(px * .16, py * .16, 9) - .5) * 4 + opts.wild * 0 + (m.dry || 0)); r = lerp(r, r * 2.3, dry * .5); g = lerp(g, g * 1.25, dry * .5); break; }
    case 'dirt': k = .7 + .6 * fbm(px * .7, py * .7, 4) + .25 * (h3(Math.floor(px * 5), Math.floor(py * 5), 5) - .5); break;
    case 'leaf': if (seed < 0) seed = -seed % 1; k = .5 + 1.0 * seed; r *= .8 + .5 * h3(Math.floor(seed * 999), 1, 1); break;
    case 'wood': k = .75 + .4 * h3(Math.floor(u / .22), Math.floor(seed * 99), 2); break;
    case 'sign': { const a = fr(u / 1.1), w = fr(z / .9); if (wall && w > .3 && w < .72 && a < .72 && h3(Math.floor(u / .37), 3, Math.floor(seed * 99)) > .25) { r = lerp(r, .9, .85); g = lerp(g, .86, .85); b = lerp(b, .7, .85); } break; }
    default: if (LAID[m.type]) { LC[0] = r; LC[1] = g; LC[2] = b; k = laid(LAID[m.type], LC, wall ? u : px, wall ? z : py, fbm((wall ? u : px) * .5, (wall ? z : py) * .5, 71)); r = LC[0]; g = LC[1]; b = LC[2]; break; } k = 1 + .16 * (fbm(px * .8, py * .8, pz * .8) - .5);
  }
  if (m.type === 'shingle' && opts.age) { // shingles go one at a time from fixed weak spots: first dark felt shows, then bare boards
    const gone = clamp(((m.age ?? .35) - .4) / .6) * .5 + (m.dry || 0) * .5; if (gone > 0) { const v = nz > .5 ? (Math.abs(nx) > Math.abs(ny) ? px : py) : z, row = Math.floor(v / .32), c = Math.floor(u / .45 + (row & 1) * .5), q = .8 * fbm(c * .13 + (nx > .1 ? 50 : 0), row * .1 + (ny > .1 ? 50 : 0), 61) + .2 * h3(c, row, 62), t = .2 + .48 * gone; if (q < t) { const bare = clamp((t - q - .035) * 40), p = h3(Math.floor(v / .24), Math.floor(u / 2.4), 63), f = fr(v / .24) < .22 ? .45 : 1; r = lerp(.03, .3 * (.6 + .6 * p) * f, bare); g = lerp(.027, .235 * (.6 + .6 * p) * f, bare); b = lerp(.025, .165 * (.6 + .6 * p) * f, bare); k = 1; } } }
  const old = opts.age ? m.old || 0 : 0; // years, not neglect: mellowed colour, repairs that don't match, mottled roofs
  if (old > 0 && m.type !== 'grass' && m.type !== 'leaf' && m.type !== 'sign') {
    const w = h3(Math.floor(u / .5 + (Math.floor(z / .24) & 1) * .5), Math.floor(z / .24), 12), y = (r + g + b) / 3;
    if (wall && (m.type === 'brick' || m.type === 'stone' || m.type === 'clap')) {
      const row = Math.floor(z / 1.7), p = h3(Math.floor(u / 2.3 + (row & 1) * .4), row, 14), f = .42 * old; r = lerp(r, y * 1.12, f); g = lerp(g, y * .98, f); b = lerp(b, y * .62, f);
      if (w > 1 - .12 * old) k *= 1.3; else if (w < .1 * old) k *= .66; if (p > 1 - .16 * old) { k *= 1.2; r = lerp(r, .36, .16); g = lerp(g, .31, .16); b = lerp(b, .26, .16); } else if (p < .1 * old) k *= .8;
      k *= 1 - .12 * old + old * .7 * (fbm(u * .22, z * .2, 15) - .5);
    } else if (m.type === 'tar') { const p = h3(Math.floor(px / 2.6), Math.floor(py / 3.3), 16); if (p > 1 - .2 * old) k *= .62; else if (p < .16 * old) k *= 1.28; k *= 1 - .1 * old + old * .8 * (fbm(px * .14, py * .14, 19) - .5); }
    else if (m.type === 'shingle') { const row = Math.floor(z / .3), p = h3(Math.floor(u / .9), row >> 1, 16); if (p > 1 - .14 * old) k *= 1.4; else if (p < .14 * old) k *= .68; const t = clamp((fbm(px * .5, py * .5, 17) - .5) * 5) * .5 * old; r = lerp(r, .1, t); g = lerp(g, .12, t); b = lerp(b, .05, t); }
    if (m.type === 'plain' || m.type === 'stone') { // trim: rain and soot take the crisp white off, most of all on ledges and caps
      const w = 1 - (1 - old) ** 5; // caps go grey in the first ten or twenty years, long before the walls mellow
      if (nz > .4) { const f = clamp((fbm(px * .8, py * .8, 23) - .4) * 3.2), c = h3(Math.floor(px / 1.3), Math.floor(py / 1.3), 24); k *= 1 - .4 * w + w * .3 * (c - .5); const t = w * (.24 + .5 * f); r = lerp(r, .15, t); g = lerp(g, .14, t); b = lerp(b, .11, t); }
      else if (m.type === 'plain') { g *= 1 - .03 * old; b *= 1 - .14 * old; k *= 1 - .34 * w + w * .4 * (fbm(px * .5 + py * .5, pz * .4, 18) - .5); k *= 1 - .45 * w * clamp((noise(u * 1.9, pz * .16, 25) - .5) * 3); }
    }
  }
  const age = opts.age ? (m.age ?? .35) : 0;
  if (age > .5 && m.type !== 'grass' && m.type !== 'leaf') { const y = (r + g + b) / 3, f = (age - .5) * .7; r = lerp(r, y * 1.02, f); g = lerp(g, y * .98, f); b = lerp(b, y * .9, f); k *= 1 - (age - .5) * .24; }
  if (age > 0 && m.type !== 'leaf' && m.type !== 'grass' && m.type !== 'road') {
    if (wall) {
      const st = noise(u * 2.6, pz * .11, 3 + (nx ? 5 : 0)) * noise(u * .5 + 9, pz * .06, 1); // vertical runs
      k *= 1 - clamp((st - .3 + age * .22) * 3) * (seed > 1 ? .42 : .8) * age;
      k *= 1 - .5 * age * Math.exp(-Math.max(0, z) / 1.4);                                  // splash zone
      const peel = age > .6 ? clamp((fbm(u * 1.4, pz * 1.1, 11) - .57) * 9) * (age - .6) * 2 : 0;
      r = lerp(r, .2, peel); g = lerp(g, .17, peel); b = lerp(b, .14, peel);
      const rust = m.type === 'corr' ? clamp((fbm(u * .8, pz * .25, 21) - .62 + age * .24) * 5) : 0;
      r = lerp(r, .2, rust * .8); g = lerp(g, .075, rust * .8); b = lerp(b, .03, rust * .8);
    } else { k *= 1 - age * .62 * clamp((fbm(px * .42, py * .42, 13) - .4) * 4); k *= 1 - age * .3 * clamp((noise(px * 1.7, py * .25, 17) - .55) * 4); if (m.type === 'corr') { const rust = clamp((fbm(px * .4, py * .4, 21) - .62 + age * .24) * 5); r = lerp(r, .2, rust * .8); g = lerp(g, .075, rust * .8); b = lerp(b, .03, rust * .8); } }
  }
  r *= k; g *= k; b *= k;
  if (wall && seed > 1 && opts.age && WET.has(m.type)) { const wet = clamp((age - .32) * 1.5 + .14 * old); if (wet > 0) { const t = Math.min(.97, 1.15 * drip(u, pz, seed, wet)); r = lerp(r, .007, t); g = lerp(g, .0065, t); b = lerp(b, .006, t); } }
  if (m.ivy && wall) { const t = clamp((fbm(u * .7, pz * .5, 31) + m.ivy * .75 - z * .055 - .62) * 7); const l = .4 + h3(Math.floor(u * 4), Math.floor(pz * 4), 1); r = lerp(r, .045 * l, t); g = lerp(g, .1 * l, t); b = lerp(b, .02 * l, t); }
  if (m.soot && wall) { const t = clamp((fbm(u * .5, pz * .3, 41) + m.soot * .6 - .72) * 5); r *= 1 - .88 * t; g *= 1 - .9 * t; b *= 1 - .9 * t; }
  if (opts.snow && nz > .25) { const t = clamp(opts.snow * 2.2 * nz - .55 * fbm(px * .6, py * .6, 51) * (2 - opts.snow)) ; const w = (m.type === 'road' ? .3 + .35 * noise(px * .5, py * .5, 3) : .62) * (.9 + .15 * fbm(px * .3, py * .3, 7)); r = lerp(r, w, t); g = lerp(g, w * 1.03, t); b = lerp(b, w * 1.1, t); }
  o[0] = Math.min(.95, r); o[1] = Math.min(.95, g); o[2] = Math.min(.95, b);
}

// ---- Ground of about 1900: paving, loose surfaces, what traffic does to them, and fields. glsl.mjs and ground-gl.mjs hold the same formulas for the graphics card.
// The numbers are places in TYPES in glsl.mjs.
export const LAID = { mud: 19, macadam: 20, setts: 21, cobbles: 22, paviour: 23, flags: 24, planks: 25, cinder: 26, earth: 27, soil: 28, bleach: 29 };
// size: one stone, across the street and along it. joint: its width. tone: how much one differs from the next.
export const PAVING = { 21: { size: [.46, .3], joint: .05, tone: .5 }, 22: { size: [.36, .34], joint: .07, tone: .55 }, 23: { size: [.5, .25], joint: .035, tone: .42 }, 24: { size: [1.25, .95], joint: .05, tone: .26 }, 25: { size: [3.6, .34], joint: .045, tone: .4 } };
// loose ground: darkest, how much broad patches matter, how much single stones and clods matter
export const LOOSE = { 19: [.7, .52, .2], 20: [.8, .3, .34], 26: [.58, .6, .55], 27: [.8, .34, .12], 28: [.55, .6, .5], 29: [.6, .55, .32] };
const LC = [0, 0, 0], tint = (c, r, g, b, t) => { c[0] += (r - c[0]) * t; c[1] += (g - c[1]) * t; c[2] += (b - c[2]) * t; };
// c: colour, changed in place. (a, b): across and along the street for paving, plain x and y for the rest. f: broad noise at .5. Returns brightness.
export function laid(T, c, a, b, f) {
  const s = h3(Math.floor(a * 7), Math.floor(b * 7), 73) - .5, P = PAVING[T];
  if (P) {
    const [X, Y] = P.size, row = Math.floor(b / Y), q = a / X + (T > 23 ? h3(row, 5, 74) : (row & 1) * .5), col = Math.floor(q), t = h3(col, row, 75), e = fr(q), d = fr(b / Y);
    const gap = T === 22 ? .2 - .05 * t - Math.hypot((e - .5) * X, (d - .5) * Y) : Math.min(Math.min(e, 1 - e) * X, Math.min(d, 1 - d) * Y), j = clamp(1.4 - gap / P.joint), w = (h3(col, row, 76) - .5) * .16;
    c[0] *= 1 + w; c[2] *= 1 - w; tint(c, .06, .05, .038, j * (T === 25 ? .85 : .62)); return 1 + P.tone * (t - .5) + .5 * (f - .5) + .1 * s;
  }
  if (T === 26 && s > .4) tint(c, .2, .085, .05, .6); // burnt red clinker among the ash
  if (T === 29) { const q = b / 2.4, row = Math.floor(q), p = a / 13 + h3(row, 3, 77), x = Math.abs(fr(q) - .5); if (x < .23 && fr(p) < .93 && h3(Math.floor(p), row, 78) < .62) { tint(c, .68, .66, .6, .9); return .9 + .16 * f + .05 * s - (x > .21 ? .2 : 0); } } // linen pegged out in long strips
  const [lo, m, g] = LOOSE[T]; return lo + m * f + g * s;
}
// Streets by name. g.seg keeps one number for each: 16 + street + 16 * footway + 256 * kerb + 1024 * wear (0 to 31). Below 16 it means what it always did.
const S = (type, hex, x) => ({ type, c: srgb(hex), age: .2, ...x });
export const STREET = { dirt: S('mud', 0x786852, { rut: 1 }), gravel: S('macadam', 0x857b6a, { rut: .7 }), setts: S('setts', 0x73706a), cobbles: S('cobbles', 0x7d7565), brick: S('paviour', 0x74564a), flags: S('flags', 0x968f82), planks: S('planks', 0x7e6f5c), cinder: S('cinder', 0x4c4844, { rut: .5 }), earth: S('earth', 0x84745e, { rut: .3 }), track: S('mud', 0x75654f, { rut: 1 }), verge: S('grass', 0x545d3a) };
export const STREETS = Object.keys(STREET), KERBS = ['none', 'stone', 'timber'];
// Where streets cross, the better paving runs through and the other stops at its edge. A street only counts as crossing up to about a foot past its own end.
export const RANK = STREETS.map(n => ({ setts: 9, brick: 8, cobbles: 7, flags: 6, planks: 5, gravel: 4, cinder: 3, dirt: 2, earth: 1 })[n] || 0);
const ROW = Object.values(STREET), KERB = [null, srgb(0xa09a8e), srgb(0x66553f)], hash2 = (x, y, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + 7, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Ruts, puddles, the hoof-worn middle, gutters and grass creeping in. u: from the middle of the street, v: along it, to: how far the next junction is.
export function trodden(A, i, u, v, half, wear, to, x, y, rag, kerb, turf, end = 99) {
  const R = ROW[i].rut || 0, narrow = half < 1.3, wide = half > 2.6, away = clamp(to / 5), sway = (noise(v * .09, half, 76) - .5) * (narrow ? .25 : 1.1) * clamp(end / 12), d = Math.abs(wide ? Math.abs(u + sway) - half * .42 : u + sway), n1 = noise(u * .8, v * .3, 78), n2 = noise(x * 1.6, y * 1.6, 79), edge = half - Math.abs(u), mark = i === 9 ? 1 : narrow ? 0 : away;
  const rut = clamp(1.25 - Math.abs(d - (narrow ? .55 : .74)) / (R ? .24 : .4)) * mark * (.45 + .8 * n1), hoof = clamp(1.3 - d / .5) * mark; let k = 1, pool = 0;
  if (R) {
    k -= rut * R * (.2 + .3 * wear); k += R * .22 * clamp(1 - Math.abs(d - 1.12) / .16) * mark * wear; k += hoof * R * (.1 + .5 * (n2 - .5));
    pool = clamp((n1 + .3 * rut * R + .12 * n2 - (1.1 - .26 * wear)) * 7) * clamp(edge * 2) * clamp(end); tint(A, .085, .066, .046, clamp((n1 + .3 * rut * R - .74 + .3 * wear) * 3) * .45 * R);
    if (i === 9) { const t = clamp((Math.max(.3 - d, Math.abs(u) - .86) + rag * .25) * 5 + .5); tint(A, turf[0] * (.6 + .7 * n2), turf[1] * (.6 + .7 * n2), turf[2] * (.6 + .7 * n2), t * (1 - .5 * wear)); }
  } else { k += rut * (.1 + .1 * wear); tint(A, .13, .092, .05, (.25 + .4 * wear) * hoof * clamp((n2 - .5) * 4)); // wheel-polished stone, with dung and straw between
    const sunk = clamp((n1 + .1 * n2 - (1.02 - .2 * wear)) * 6); k -= .3 * sunk; pool = clamp(sunk * 2 - 1.1) * clamp(end); }
  if (kerb || !R) { const g = clamp(1 - Math.abs(edge - .22) / .2); k -= .26 * g; if (kerb && edge < .09) k *= .62; } // the gutter, and the kerb's own shade
  else if (i !== 9) { const t = clamp((.42 - edge + rag * .8) * 5) * (1 - .45 * wear); tint(A, turf[0] * (.6 + .7 * n2), turf[1] * (.6 + .7 * n2), turf[2] * (.6 + .7 * n2), t); }
  for (let q = 0; q < 3; q++) A[q] *= k; if (pool > 0) tint(A, .055, .046, .034, Math.min(1, pool * 1.6) * .8); return pool > .55 ? .035 : 0;
}
const SOD = { type: 'soil' };
function through(g, ci, x, y, rag) { const { seg, grid } = g, i = Math.floor((x - grid.x0) / grid.c), j = Math.floor((y - grid.y0) / grid.c); if (i < 0 || j < 0 || i >= grid.nx || j >= grid.ny) return ci; let best = 0;
  for (let q = g.start[j * grid.nx + i]; q < g.start[j * grid.nx + i + 1]; q++) { const s = g.items[q] * 14, c = seg[s + 11]; if (seg[s + 6] >= 3.5 || c < 15.5) continue; const dx = seg[s + 2] - seg[s], dy = seg[s + 3] - seg[s + 1], L = Math.hypot(dx, dy), a = ((x - seg[s]) * dx + (y - seg[s + 1]) * dy) / L, t = Math.max(0, Math.min(L, a)), D = Math.hypot(x - seg[s] - dx * t / L, y - seg[s + 1] - dy * t / L) - seg[s + 4]; if (D >= 0) continue; const k = .2 * D - 20 * RANK[c & 15] - 2 * (5 - seg[s + 6]) - (Math.abs(a - t) < .4 + .5 * rag ? 1000 : 0); if (k < best) { best = k; ci = s; } } return ci; }
const base = { type: '', c: null, org: [0, 0, 0], age: .2 };
// Added to the planner's painter by land.mjs: true if this spot is a street, footway or path that dress() has laid. O: the tracer's options.
export function period(g, C, W, P, ci, wi, pi, cl_, ct, wl, wt, pl, pt, x, y, rag, n, O, A) {
  const { seg } = g; if (C < 0 && seg[ci + 11] > 15.5) ci = through(g, ci, x, y, rag);
  const step = pi >= 0 && seg[pi + 6] === 4, q = C < 0 ? ci : W < 0 ? wi : pi >= 0 && P + rag * (step ? .3 : 1) < 0 ? pi : -1; if (q < 0) return false; const L = seg[q + 11] - 16; if (L < 0) return false;
  const dx = seg[q + 2] - seg[q], dy = seg[q + 3] - seg[q + 1], len_ = Math.hypot(dx, dy), ex = x - seg[q], ey = y - seg[q + 1], u = (dx * ey - dy * ex) / len_, v = seg[q + 7] + (dx * ex + dy * ey) / len_; // straight past the ends, so courses never bend into rings
  const kerb = L >> 8 & 3, wear = (L >> 10 & 31) / 31, foot = q !== ci || C >= 0, on = C < 0 || W >= 0, i = on ? L & 15 : (L >> 4 & 15) - 1, to = Math.min(L >> 15 & 1 ? 99 : v - seg[q + 9], L >> 16 & 1 ? 99 : seg[q + 8] - v - seg[q + 10]), end = Math.min(v, seg[q + 8] - v), verge = !on && i === 10, m = verge ? SOD : i < 0 ? ROW[L & 15] : ROW[i], coursed = !!PAVING[LAID[m.type]];
  base.type = m.type; base.c = verge ? g.turf : m.c; base.age = on ? .2 : verge ? .1 : .35; shade(base, coursed ? u : x, coursed ? v : y, 0, 0, 0, 1, 0, O, A); A[4] = 0;
  if (on) { A[4] = trodden(A, L & 15, u, v, seg[q + 4], wear, C < 0 ? to : 9, x, y, rag, kerb, g.turf, C < 0 ? end : 9); if (A[4]) { n[0] = n[1] = 0; n[2] = 1; } if (step && fr(v / 1.1) < .3) for (let k = 0; k < 3; k++) A[k] *= .55; return true; }
  if (verge && !kerb) tint(A, .13, .1, .066, .6 * clamp((.55 - C + rag * .9) * 2)); // splashed and trodden next to the road
  const w = kerb === 1 ? .26 : .18, len = kerb === 1 ? 1.1 : 2.6; if (kerb && C < w) { const k = .84 + .26 * hash2(Math.floor(v / len), kerb, 80) - (fr(v / len) * len < .06 ? .3 : 0) - (C > w - .05 ? .2 : 0); for (let e = 0; e < 3; e++) A[e] = KERB[kerb][e] * k; }
  return true;
}
// Fields. g.farm: { data, start, items } made by dress(); FIELD numbers each, then the corners. Same grid of cells as the streets.
export const FIELD = 28;
export function fieldAt(g, x, y) { // which field a point is in, how far from its edge, and which way that edge runs
  const F = g.farm, { grid } = g; if (!F) return null; const i = Math.floor((x - grid.x0) / grid.c), j = Math.floor((y - grid.y0) / grid.c); if (i < 0 || j < 0 || i >= grid.nx || j >= grid.ny) return null;
  for (let q = F.start[j * grid.nx + i]; q < F.start[j * grid.nx + i + 1]; q++) { const o = F.items[q] * FIELD, D = F.data, a = D[o + 14], m = D[o + 15]; let inside = false, best = 1e9, along = 0;
    for (let k = 0; k < m; k++) { const ax = D[a + k * 2], ay = D[a + k * 2 + 1], e = k + 1 < m ? k + 1 : 0, dx = D[a + e * 2] - ax, dy = D[a + e * 2 + 1] - ay; if (ay > y !== ay + dy > y && x < ax + dx * (y - ay) / dy) inside = !inside; const L = dx * dx + dy * dy, t = clamp(((x - ax) * dx + (y - ay) * dy) / L), r = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (r < best) { best = r; along = ((x - ax) * dx + (y - ay) * dy) / Math.sqrt(L); } }
    if (inside) return [o, best, along]; } return null;
}
export function crop(D, o, x, y, fd, along, turf, A) {
  const land = D[o + 7], head = fd < D[o + 17], a = head ? along : x * D[o] + y * D[o + 1], b = head ? fd : y * D[o] - x * D[o + 1], seed = D[o + 16], f = fbm(x * .5, y * .5, 71), big = fbm(x * .045 + seed, y * .045, 81), n = noise(x * 1.3, y * 1.3, 82), s = h3(Math.floor(x * 6), Math.floor(y * 6), 83) - .5;
  const q = b / D[o + 2] + (n - .5) * .22, row = Math.floor(q), r = Math.abs(fr(q) - .5) * 2, share = D[o + 3], thin = clamp((big - .5) * 5) * D[o + 6], clump = h3(Math.floor(a * 1.7), row, 84), strip = land ? .9 + .2 * h3(Math.floor(b / land), seed, 85) : 1;
  const on = clamp((share * 1.15 - r) * 4 + .5) * clamp((clump - thin * .9) * 8 + 1), ridge = 1 + D[o + 4] * (r - .5), ks = (.66 + .5 * f + .3 * s) * ridge * strip, kp = (.6 + .5 * f + .36 * s + .22 * (clump - .5)) * (.86 + .3 * big) * (share < 1 ? 1.1 - .25 * r : 1) * strip;
  for (let k = 0; k < 3; k++) A[k] = D[o + 8 + k] * ks + (D[o + 11 + k] * kp - D[o + 8 + k] * ks) * on; if (h3(Math.floor(x * 2.1), Math.floor(y * 2.1), 86) < D[o + 22] * clamp((big - .3) * 3)) tint(A, D[o + 19], D[o + 20], D[o + 21], .6);
  const g = clamp((D[o + 18] - fd + (n - .5) * 1.1) * 2.2 + .5), e = .62 + .5 * f + .3 * s; tint(A, turf[0] * e, turf[1] * e, turf[2] * e, g); // the unsown edge
}
// Added to the planner's painter by land.mjs, for open ground that is nobody's yard. bd: distance to the brook.
export function field(g, x, y, bd, A) { if (!g.farm || bd < 4) return false; const U = g.bio.uses, i = Math.floor(x * U.q), j = Math.floor(y * U.q); if (i >= 0 && j >= 0 && i < U.nx && j < U.ny && U.a[j * U.nx + i]) return false; const q = fieldAt(g, x, y); if (!q) return false; crop(g.farm.data, q[0], x, y, q[1], q[2], g.turf, A); A[4] = 0; return true; }
