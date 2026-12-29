// Procedural materials, evaluated at the hit point in metres. No image textures anywhere.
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
    case 'leaf': k = .5 + 1.0 * seed; r *= .8 + .5 * h3(Math.floor(seed * 999), 1, 1); break;
    case 'wood': k = .75 + .4 * h3(Math.floor(u / .22), Math.floor(seed * 99), 2); break;
    case 'sign': { const a = fr(u / 1.1), w = fr(z / .9); if (wall && w > .3 && w < .72 && a < .72 && h3(Math.floor(u / .37), 3, Math.floor(seed * 99)) > .25) { r = lerp(r, .9, .85); g = lerp(g, .86, .85); b = lerp(b, .7, .85); } break; }
    default: k = 1 + .16 * (fbm(px * .8, py * .8, pz * .8) - .5);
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
