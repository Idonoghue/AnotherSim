// Procedural materials, evaluated at the hit point in metres. No image textures anywhere.
import { STUFFS, stuffed } from './stuff.mjs';
import { faced, fronted } from './facing.mjs';
import { exp, hypot, pow } from '../prototype/core/sums.mjs';
const h3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const sm = t => t * t * (3 - 2 * t),
  lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export function noise(x, y, z) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z),
    u = sm(x - X),
    v = sm(y - Y),
    w = sm(z - Z);
  return lerp(
    lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v),
    lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v),
    w,
  );
}
export const fbm = (x, y, z) =>
  0.5 * noise(x, y, z) + 0.3 * noise(x * 2.1, y * 2.1, z * 2.1) + 0.2 * noise(x * 4.3, y * 4.3, z * 4.3);
export const srgb = hex =>
  [16, 8, 0].map(s => {
    const c = ((hex >> s) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4);
  });
const fr = x => x - Math.floor(x);
// Black water stains: they start at leaks along the roof edge and hang down like stalactites, thick at the top and
// tapering. top = height of this wall's own roof.
// Each drip has a fixed place and length, so more neglect lengthens the same drips and adds new ones between them.
export function drip(u, z, top, wet) {
  const d = Math.max(0, top + 0.25 - z),
    leak = clamp((noise(u * 0.16 + 40, top * 0.7, 26) - 0.66 + 0.34 * wet) * 11);
  if (leak <= 0) return 0;
  let a = clamp((0.25 + 1.1 * noise(u * 1.4, top, 27) - d) * 3) * 0.8;
  const x = u + (noise(u * 0.7, z * 0.55, 28) - 0.5) * 0.4;
  for (let i = 0; i < 2; i++) {
    const w = i ? 0.95 : 2.3,
      c = Math.floor(x / w),
      h = h3(c, 31 + i, Math.floor(top)),
      L = (i ? 4 + 12 * h * h : 2.2 + 7 * h) * (0.3 + 0.7 * wet) * (0.45 + 0.55 * leak) * clamp(top / 13, 0.75, 2.2),
      q = 1 - d / L;
    if (q <= 0 || h3(c, 41 + i, Math.floor(top)) > 0.25 + 0.4 * wet) continue;
    a = Math.max(a, clamp(((i ? 0.34 : 0.85) * pow(q, 0.6) - Math.abs(x - (c + 0.5) * w)) * 5) * (0.78 + 0.22 * q));
  }
  return a * leak * Math.min(1, 0.25 + wet * 1.5);
}

// on walls of these, a triangle's seed holds the height of the roof edge above it
export const WET = new Set(['brick', 'stone', 'clap', 'conc', 'corr', 'plain']);
// opts.tex: patterns on; opts.age: weathering on. Writes linear albedo to o[0..2]; o[3] = window mask, o[4] =
// reflectivity.
export function shade(m, px, py, pz, nx, ny, nz, seed, opts, o) {
  if (STUFFS[m.type]) {
    o[3] = 0;
    o[4] = m.type === 'pots' ? 0.12 : 0;
    return stuffed(m, px, py, pz, nx, ny, nz, seed, noise, fbm, h3, o);
  }
  if (opts.real && opts.tex && (m.type === 'shingle' || m.type === 'corr')) {
    o[3] = 0;
    o[4] = 0;
    return faced(m, px, py, pz, nx, ny, nz, noise, fbm, h3, o);
  }
  if (opts.real && opts.tex && fronted(m, px, py, pz, nx, ny, nz, seed, noise, fbm, h3, o)) return;
  let r = m.c[0],
    g = m.c[1],
    b = m.c[2];
  o[3] = 0;
  o[4] = m.refl || 0;
  const wall = Math.abs(nz) < 0.5,
    u = nx * nx > 1e-4 && ny * ny > 1e-4 && wall ? py * nx - px * ny : Math.abs(nx) > Math.abs(ny) ? py : px,
    z = pz - m.org[2];
  let k = 1;
  if (m.type === 'glass') {
    // Panes differ: blinds, curtains, dark rooms.
    const v = h3(Math.floor(seed * 9973), 7, 3);
    if (opts.tex) {
      if (v > 0.72) {
        r = lerp(r, 0.42, 0.5);
        g = lerp(g, 0.38, 0.5);
        b = lerp(b, 0.3, 0.5);
      } else k = 0.55 + v * 0.9;
    }
    o[3] = 1;
    o[0] = r * k;
    o[1] = g * k;
    o[2] = b * k;
    return;
  }
  if (opts.tex)
    switch (m.type) {
      case 'brick': {
        const row = Math.floor(z / 0.24),
          c = Math.floor(u / 0.5 + (row & 1) * 0.5);
        k = 0.78 + 0.44 * h3(c, row, 1);
        const q = h3(c, row, 9);
        if (q > 0.93) k *= 0.62;
        if (fr(z / 0.24) < 0.2 && wall) {
          r = lerp(r, 0.4, 0.22);
          g = lerp(g, 0.37, 0.22);
          b = lerp(b, 0.33, 0.22);
        }
        break;
      }
      case 'stone': {
        const row = Math.floor(z / 0.75),
          f = u / 1.5 + (row & 1) * 0.5,
          c = Math.floor(f);
        k = 0.88 + 0.24 * h3(c, row, 2);
        if (wall && (fr(z / 0.75) < 0.13 || fr(f) < 0.07)) k *= 0.7;
        break;
      }
      case 'clap':
        k = 0.82 + 0.28 * fr(z / 0.34) + 0.08 * h3(0, Math.floor(z / 0.34), 4);
        break;
      case 'shingle': {
        const s = (nx ? px : 0) + py + z * 1.3,
          row = Math.floor(z / 0.3),
          c = Math.floor((Math.abs(nx) > Math.abs(ny) ? py : px) / 0.45 + (row & 1) * 0.5);
        k = 0.66 + 0.6 * h3(c, row, 5);
        if (fr(z / 0.3) < 0.2) k *= 0.72;
        break;
      }
      case 'corr':
        k = 0.8 + 0.32 * (fr(u / 0.8) < 0.5 ? 1 : 0) + 0.1 * h3(Math.floor(u / 3), Math.floor(z / 4), 6);
        break;
      case 'conc':
        k = 0.9 + 0.2 * fbm(px * 0.6, py * 0.6, pz * 0.6);
        if (wall && fr(z / 3.5) < 0.03) k *= 0.75;
        break;
      case 'tar': {
        const c = Math.floor(px / 3.2),
          d = Math.floor(py / 4.4);
        k = 0.8 + 0.22 * h3(c, d, 7) + 0.4 * (fbm(px * 0.35, py * 0.35, 2) - 0.5);
        if (fr(px / 3.2) < 0.06 || fr(py / 4.4) < 0.045) k *= 0.72;
        const p = fbm(px * 0.22 + 40, py * 0.22, 5);
        if (p > 0.62) k *= 0.72;
        k += 0.14 * (h3(Math.floor(px * 7), Math.floor(py * 7), 8) - 0.5);
        break;
      }
      case 'walk':
        k = 0.84 + 0.16 * h3(Math.floor(px / 1.6), Math.floor(py / 1.6), 3) + 0.2 * (fbm(px * 0.5, py * 0.5, 1) - 0.5);
        if (fr(px / 1.6) < 0.1 || fr(py / 1.6) < 0.1) k *= 0.8;
        break;
      case 'road':
        k =
          0.82 +
          0.5 * (fbm(px * 0.4, py * 0.4, 1) - 0.35) +
          0.3 * (h3(Math.floor(px * 6), Math.floor(py * 6), 1) - 0.5);
        break;
      case 'grass': {
        const f = fbm(px * 0.3, py * 0.3, 3);
        k = 0.45 + 0.8 * f + 0.55 * (h3(Math.floor(px * 5), Math.floor(py * 5), 2) - 0.4);
        const dry = clamp((fbm(px * 0.16, py * 0.16, 9) - 0.5) * 4 + opts.wild * 0 + (m.dry || 0));
        r = lerp(r, r * 2.3, dry * 0.5);
        g = lerp(g, g * 1.25, dry * 0.5);
        break;
      }
      case 'dirt':
        k = 0.7 + 0.6 * fbm(px * 0.7, py * 0.7, 4) + 0.25 * (h3(Math.floor(px * 5), Math.floor(py * 5), 5) - 0.5);
        break;
      case 'leaf':
        if (seed < 0) seed = -seed % 1;
        k = 0.5 + 1.0 * seed;
        r *= 0.8 + 0.5 * h3(Math.floor(seed * 999), 1, 1);
        break;
      case 'wood':
        k = 0.75 + 0.4 * h3(Math.floor(u / 0.22), Math.floor(seed * 99), 2);
        break;
      case 'sign': {
        const a = fr(u / 1.1),
          w = fr(z / 0.9);
        if (wall && w > 0.3 && w < 0.72 && a < 0.72 && h3(Math.floor(u / 0.37), 3, Math.floor(seed * 99)) > 0.25) {
          r = lerp(r, 0.9, 0.85);
          g = lerp(g, 0.86, 0.85);
          b = lerp(b, 0.7, 0.85);
        }
        break;
      }
      default:
        if (LAID[m.type]) {
          LC[0] = r;
          LC[1] = g;
          LC[2] = b;
          k = laid(
            LAID[m.type],
            LC,
            wall ? u : px,
            wall ? z : py,
            fbm((wall ? u : px) * 0.5, (wall ? z : py) * 0.5, 71),
          );
          r = LC[0];
          g = LC[1];
          b = LC[2];
          break;
        }
        k = 1 + 0.16 * (fbm(px * 0.8, py * 0.8, pz * 0.8) - 0.5);
    }
  if (m.type === 'shingle' && opts.age) {
    // shingles go one at a time from fixed weak spots: first dark felt shows, then bare boards
    const gone = clamp(((m.age ?? 0.35) - 0.4) / 0.6) * 0.5 + (m.dry || 0) * 0.5;
    if (gone > 0) {
      const v = nz > 0.5 ? (Math.abs(nx) > Math.abs(ny) ? px : py) : z,
        row = Math.floor(v / 0.32),
        c = Math.floor(u / 0.45 + (row & 1) * 0.5),
        q = 0.8 * fbm(c * 0.13 + (nx > 0.1 ? 50 : 0), row * 0.1 + (ny > 0.1 ? 50 : 0), 61) + 0.2 * h3(c, row, 62),
        t = 0.2 + 0.48 * gone;
      if (q < t) {
        const bare = clamp((t - q - 0.035) * 40),
          p = h3(Math.floor(v / 0.24), Math.floor(u / 2.4), 63),
          f = fr(v / 0.24) < 0.22 ? 0.45 : 1;
        r = lerp(0.03, 0.3 * (0.6 + 0.6 * p) * f, bare);
        g = lerp(0.027, 0.235 * (0.6 + 0.6 * p) * f, bare);
        b = lerp(0.025, 0.165 * (0.6 + 0.6 * p) * f, bare);
        k = 1;
      }
    }
  }
  const old = opts.age ? m.old || 0 : 0; // years, not neglect: mellowed colour, repairs that don't match, mottled roofs
  if (old > 0 && m.type !== 'grass' && m.type !== 'leaf' && m.type !== 'sign') {
    const w = h3(Math.floor(u / 0.5 + (Math.floor(z / 0.24) & 1) * 0.5), Math.floor(z / 0.24), 12),
      y = (r + g + b) / 3;
    if (wall && (m.type === 'brick' || m.type === 'stone' || m.type === 'clap')) {
      const row = Math.floor(z / 1.7),
        p = h3(Math.floor(u / 2.3 + (row & 1) * 0.4), row, 14),
        f = 0.42 * old;
      r = lerp(r, y * 1.12, f);
      g = lerp(g, y * 0.98, f);
      b = lerp(b, y * 0.62, f);
      if (w > 1 - 0.12 * old) k *= 1.3;
      else if (w < 0.1 * old) k *= 0.66;
      if (p > 1 - 0.16 * old) {
        k *= 1.2;
        r = lerp(r, 0.36, 0.16);
        g = lerp(g, 0.31, 0.16);
        b = lerp(b, 0.26, 0.16);
      } else if (p < 0.1 * old) k *= 0.8;
      k *= 1 - 0.12 * old + old * 0.7 * (fbm(u * 0.22, z * 0.2, 15) - 0.5);
    } else if (m.type === 'tar') {
      const p = h3(Math.floor(px / 2.6), Math.floor(py / 3.3), 16);
      if (p > 1 - 0.2 * old) k *= 0.62;
      else if (p < 0.16 * old) k *= 1.28;
      k *= 1 - 0.1 * old + old * 0.8 * (fbm(px * 0.14, py * 0.14, 19) - 0.5);
    } else if (m.type === 'shingle') {
      const row = Math.floor(z / 0.3),
        p = h3(Math.floor(u / 0.9), row >> 1, 16);
      if (p > 1 - 0.14 * old) k *= 1.4;
      else if (p < 0.14 * old) k *= 0.68;
      const t = clamp((fbm(px * 0.5, py * 0.5, 17) - 0.5) * 5) * 0.5 * old;
      r = lerp(r, 0.1, t);
      g = lerp(g, 0.12, t);
      b = lerp(b, 0.05, t);
    }
    if (m.type === 'plain' || m.type === 'stone') {
      // trim: rain and soot take the crisp white off, most of all on ledges and caps
      const w = 1 - pow(1 - old, 5); // caps go grey in the first ten or twenty years, long before the walls mellow
      if (nz > 0.4) {
        const f = clamp((fbm(px * 0.8, py * 0.8, 23) - 0.4) * 3.2),
          c = h3(Math.floor(px / 1.3), Math.floor(py / 1.3), 24);
        k *= 1 - 0.4 * w + w * 0.3 * (c - 0.5);
        const t = w * (0.24 + 0.5 * f);
        r = lerp(r, 0.15, t);
        g = lerp(g, 0.14, t);
        b = lerp(b, 0.11, t);
      } else if (m.type === 'plain') {
        g *= 1 - 0.03 * old;
        b *= 1 - 0.14 * old;
        k *= 1 - 0.34 * w + w * 0.4 * (fbm(px * 0.5 + py * 0.5, pz * 0.4, 18) - 0.5);
        k *= 1 - 0.45 * w * clamp((noise(u * 1.9, pz * 0.16, 25) - 0.5) * 3);
      }
    }
  }
  const age = opts.age ? (m.age ?? 0.35) : 0;
  if (age > 0.5 && m.type !== 'grass' && m.type !== 'leaf') {
    const y = (r + g + b) / 3,
      f = (age - 0.5) * 0.7;
    r = lerp(r, y * 1.02, f);
    g = lerp(g, y * 0.98, f);
    b = lerp(b, y * 0.9, f);
    k *= 1 - (age - 0.5) * 0.24;
  }
  if (age > 0 && m.type !== 'leaf' && m.type !== 'grass' && m.type !== 'road') {
    if (wall) {
      const st = noise(u * 2.6, pz * 0.11, 3 + (nx ? 5 : 0)) * noise(u * 0.5 + 9, pz * 0.06, 1); // vertical runs
      k *= 1 - clamp((st - 0.3 + age * 0.22) * 3) * (seed > 1 ? 0.42 : 0.8) * age;
      k *= 1 - 0.5 * age * exp(-Math.max(0, z) / 1.4); // splash zone
      const peel = age > 0.6 ? clamp((fbm(u * 1.4, pz * 1.1, 11) - 0.57) * 9) * (age - 0.6) * 2 : 0;
      r = lerp(r, 0.2, peel);
      g = lerp(g, 0.17, peel);
      b = lerp(b, 0.14, peel);
      const rust = m.type === 'corr' ? clamp((fbm(u * 0.8, pz * 0.25, 21) - 0.62 + age * 0.24) * 5) : 0;
      r = lerp(r, 0.2, rust * 0.8);
      g = lerp(g, 0.075, rust * 0.8);
      b = lerp(b, 0.03, rust * 0.8);
    } else {
      k *= 1 - age * 0.62 * clamp((fbm(px * 0.42, py * 0.42, 13) - 0.4) * 4);
      k *= 1 - age * 0.3 * clamp((noise(px * 1.7, py * 0.25, 17) - 0.55) * 4);
      if (m.type === 'corr') {
        const rust = clamp((fbm(px * 0.4, py * 0.4, 21) - 0.62 + age * 0.24) * 5);
        r = lerp(r, 0.2, rust * 0.8);
        g = lerp(g, 0.075, rust * 0.8);
        b = lerp(b, 0.03, rust * 0.8);
      }
    }
  }
  r *= k;
  g *= k;
  b *= k;
  if (wall && seed > 1 && opts.age && WET.has(m.type)) {
    const wet = clamp((age - 0.32) * 1.5 + 0.14 * old);
    if (wet > 0) {
      const t = Math.min(0.97, 1.15 * drip(u, pz, seed, wet));
      r = lerp(r, 0.007, t);
      g = lerp(g, 0.0065, t);
      b = lerp(b, 0.006, t);
    }
  }
  if (m.ivy && wall) {
    const t = clamp((fbm(u * 0.7, pz * 0.5, 31) + m.ivy * 0.75 - z * 0.055 - 0.62) * 7);
    const l = 0.4 + h3(Math.floor(u * 4), Math.floor(pz * 4), 1);
    r = lerp(r, 0.045 * l, t);
    g = lerp(g, 0.1 * l, t);
    b = lerp(b, 0.02 * l, t);
  }
  if (m.soot && wall) {
    const t = clamp((fbm(u * 0.5, pz * 0.3, 41) + m.soot * 0.6 - 0.72) * 5);
    r *= 1 - 0.88 * t;
    g *= 1 - 0.9 * t;
    b *= 1 - 0.9 * t;
  }
  if (opts.snow && nz > 0.25) {
    const t = clamp(opts.snow * 2.2 * nz - 0.55 * fbm(px * 0.6, py * 0.6, 51) * (2 - opts.snow));
    const w =
      (m.type === 'road' ? 0.3 + 0.35 * noise(px * 0.5, py * 0.5, 3) : 0.62) *
      (0.9 + 0.15 * fbm(px * 0.3, py * 0.3, 7));
    r = lerp(r, w, t);
    g = lerp(g, w * 1.03, t);
    b = lerp(b, w * 1.1, t);
  }
  o[0] = Math.min(0.95, r);
  o[1] = Math.min(0.95, g);
  o[2] = Math.min(0.95, b);
}

// ---- Ground of about 1900: paving, loose surfaces, what traffic does to them, and fields. glsl.mjs and ground-gl.mjs
// hold the same formulas for the graphics card.
// The numbers are places in TYPES in glsl.mjs.
export const LAID = {
  mud: 19,
  macadam: 20,
  setts: 21,
  cobbles: 22,
  paviour: 23,
  flags: 24,
  planks: 25,
  cinder: 26,
  earth: 27,
  soil: 28,
  bleach: 29,
};
// size: one stone, across the street and along it. joint: its width. tone: how much one differs from the next.
export const PAVING = {
  21: { size: [0.46, 0.3], joint: 0.05, tone: 0.5 },
  22: { size: [0.36, 0.34], joint: 0.07, tone: 0.55 },
  23: { size: [0.5, 0.25], joint: 0.035, tone: 0.42 },
  24: { size: [1.25, 0.95], joint: 0.05, tone: 0.26 },
  25: { size: [3.6, 0.34], joint: 0.045, tone: 0.4 },
};
// loose ground: darkest, how much broad patches matter, how much single stones and clods matter
export const LOOSE = {
  19: [0.7, 0.52, 0.2],
  20: [0.8, 0.3, 0.34],
  26: [0.58, 0.6, 0.55],
  27: [0.8, 0.34, 0.12],
  28: [0.55, 0.6, 0.5],
  29: [0.6, 0.55, 0.32],
};
const LC = [0, 0, 0],
  tint = (c, r, g, b, t) => {
    c[0] += (r - c[0]) * t;
    c[1] += (g - c[1]) * t;
    c[2] += (b - c[2]) * t;
  };
// c: colour, changed in place. (a, b): across and along the street for paving, plain x and y for the rest. f: broad
// noise at .5. Returns brightness.
export function laid(T, c, a, b, f) {
  const s = h3(Math.floor(a * 7), Math.floor(b * 7), 73) - 0.5,
    P = PAVING[T];
  if (P) {
    const [X, Y] = P.size,
      row = Math.floor(b / Y),
      q = a / X + (T > 23 ? h3(row, 5, 74) : (row & 1) * 0.5),
      col = Math.floor(q),
      t = h3(col, row, 75),
      e = fr(q),
      d = fr(b / Y);
    const gap =
        T === 22
          ? 0.2 - 0.05 * t - hypot((e - 0.5) * X, (d - 0.5) * Y)
          : Math.min(Math.min(e, 1 - e) * X, Math.min(d, 1 - d) * Y),
      j = clamp(1.4 - gap / P.joint),
      w = (h3(col, row, 76) - 0.5) * 0.16;
    c[0] *= 1 + w;
    c[2] *= 1 - w;
    tint(c, 0.06, 0.05, 0.038, j * (T === 25 ? 0.85 : 0.62));
    return 1 + P.tone * (t - 0.5) + 0.5 * (f - 0.5) + 0.1 * s;
  }
  if (T === 26 && s > 0.4) tint(c, 0.2, 0.085, 0.05, 0.6); // burnt red clinker among the ash
  if (T === 29) {
    const q = b / 2.4,
      row = Math.floor(q),
      p = a / 13 + h3(row, 3, 77),
      x = Math.abs(fr(q) - 0.5);
    if (x < 0.23 && fr(p) < 0.93 && h3(Math.floor(p), row, 78) < 0.62) {
      tint(c, 0.68, 0.66, 0.6, 0.9);
      return 0.9 + 0.16 * f + 0.05 * s - (x > 0.21 ? 0.2 : 0);
    }
  } // linen pegged out in long strips
  const [lo, m, g] = LOOSE[T];
  return lo + m * f + g * s;
}
// Streets by name. g.seg keeps one number for each: 16 + street + 16 * footway + 256 * kerb + 1024 * wear (0 to 31).
// Below 16 it means what it always did.
const S = (type, hex, x) => ({ type, c: srgb(hex), age: 0.2, ...x });
export const STREET = {
  dirt: S('mud', 0x786852, { rut: 1 }),
  gravel: S('macadam', 0x857b6a, { rut: 0.7 }),
  setts: S('setts', 0x73706a),
  cobbles: S('cobbles', 0x7d7565),
  brick: S('paviour', 0x74564a),
  flags: S('flags', 0x968f82),
  planks: S('planks', 0x7e6f5c),
  cinder: S('cinder', 0x4c4844, { rut: 0.5 }),
  earth: S('earth', 0x84745e, { rut: 0.3 }),
  track: S('mud', 0x75654f, { rut: 1 }),
  verge: S('grass', 0x545d3a),
};
export const STREETS = Object.keys(STREET),
  KERBS = ['none', 'stone', 'timber'];
// Where streets cross, the better paving runs through and the other stops at its edge. A street only counts as crossing
// up to about a foot past its own end.
export const RANK = STREETS.map(
  n => ({ setts: 9, brick: 8, cobbles: 7, flags: 6, planks: 5, gravel: 4, cinder: 3, dirt: 2, earth: 1 })[n] || 0,
);
const ROW = Object.values(STREET);
// The same rows for the shader of the ground: colour and material, and [how it ranks where two cross, how deep it
// ruts].
// Sixteen is the end, for a surface has four bits in the code of a street. kits/land-ground.mjs puts other rows there
// when it is played with mods: pave([{ id, type, c, rut, rank }]), the base game's first
export const MOST = 16,
  SV = new Float32Array(MOST * 4),
  SW = new Float32Array(MOST * 2);
let numbered = () => 0;
const fill = () => {
  SV.fill(0);
  SW.fill(0);
  ROW.forEach((m, i) => {
    SV.set([...m.c.map(x => +x.toFixed(6)), numbered(m.type)], i * 4);
    SW.set([RANK[i], +(m.rut || 0).toFixed(2)], i * 2);
  });
};
export function pave(rows) {
  for (const L of [STREETS, RANK, ROW]) L.length = 0;
  for (const { id, rank = 0, ...m } of rows.slice(0, MOST)) {
    STREETS.push(id);
    RANK.push(rank);
    ROW.push(m);
  }
  fill();
}
// What a piece of street is, in one number: its surface, its wear, its footway and its kerb
export function code({ surface = 'dirt', wear = 0.3, pave, kerb = 'none' }) {
  const s = STREETS.indexOf(surface),
    p = pave ? STREETS.indexOf(pave) + 1 : 0,
    k = KERBS.indexOf(kerb);
  if (s < 0 || (pave && !p) || k < 0 || !(wear >= 0 && wear <= 1))
    throw Error(`no such street: ${JSON.stringify({ surface, wear, pave, kerb })}`);
  return 16 + s + 16 * p + 256 * k + 1024 * Math.round(wear * 31);
}
// kind(type): the number that a material has in the shader of the ground (ground-gl.mjs)
export function numbering(kind) {
  numbered = kind;
  fill();
}
const KERB = [null, srgb(0xa09a8e), srgb(0x66553f)],
  hash2 = (x, y, k) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + 7, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
// Ruts, puddles, the hoof-worn middle, gutters and grass creeping in. u: from the middle of the street, v: along it,
// to: how far the next junction is.
export function trodden(A, i, u, v, half, wear, to, x, y, rag, kerb, turf, end = 99) {
  const R = ROW[i].rut || 0,
    narrow = half < 1.3,
    wide = half > 2.6,
    away = clamp(to / 5),
    sway = (noise(v * 0.09, half, 76) - 0.5) * (narrow ? 0.25 : 1.1) * clamp(end / 12),
    d = Math.abs(wide ? Math.abs(u + sway) - half * 0.42 : u + sway),
    n1 = noise(u * 0.8, v * 0.3, 78),
    n2 = noise(x * 1.6, y * 1.6, 79),
    edge = half - Math.abs(u),
    mark = i === 9 ? 1 : narrow ? 0 : away;
  const rut = clamp(1.25 - Math.abs(d - (narrow ? 0.55 : 0.74)) / (R ? 0.24 : 0.4)) * mark * (0.45 + 0.8 * n1),
    hoof = clamp(1.3 - d / 0.5) * mark;
  let k = 1,
    pool = 0;
  if (R) {
    k -= rut * R * (0.2 + 0.3 * wear);
    k += R * 0.22 * clamp(1 - Math.abs(d - 1.12) / 0.16) * mark * wear;
    k += hoof * R * (0.1 + 0.5 * (n2 - 0.5));
    pool = clamp((n1 + 0.3 * rut * R + 0.12 * n2 - (1.1 - 0.26 * wear)) * 7) * clamp(edge * 2) * clamp(end);
    tint(A, 0.085, 0.066, 0.046, clamp((n1 + 0.3 * rut * R - 0.74 + 0.3 * wear) * 3) * 0.45 * R);
    if (i === 9) {
      const t = clamp((Math.max(0.3 - d, Math.abs(u) - 0.86) + rag * 0.25) * 5 + 0.5);
      tint(A, turf[0] * (0.6 + 0.7 * n2), turf[1] * (0.6 + 0.7 * n2), turf[2] * (0.6 + 0.7 * n2), t * (1 - 0.5 * wear));
    }
  } else {
    k += rut * (0.1 + 0.1 * wear);
    // wheel-polished stone, with dung and straw between
    tint(A, 0.13, 0.092, 0.05, (0.25 + 0.4 * wear) * hoof * clamp((n2 - 0.5) * 4));
    const sunk = clamp((n1 + 0.1 * n2 - (1.02 - 0.2 * wear)) * 6);
    k -= 0.3 * sunk;
    pool = clamp(sunk * 2 - 1.1) * clamp(end);
  }
  if (kerb || !R) {
    const g = clamp(1 - Math.abs(edge - 0.22) / 0.2);
    k -= 0.26 * g;
    if (kerb && edge < 0.09) k *= 0.62;
  } // the gutter, and the kerb's own shade
  else if (i !== 9) {
    const t = clamp((0.42 - edge + rag * 0.8) * 5) * (1 - 0.45 * wear);
    tint(A, turf[0] * (0.6 + 0.7 * n2), turf[1] * (0.6 + 0.7 * n2), turf[2] * (0.6 + 0.7 * n2), t);
  }
  for (let q = 0; q < 3; q++) A[q] *= k;
  if (pool > 0) tint(A, 0.055, 0.046, 0.034, Math.min(1, pool * 1.6) * 0.8);
  return pool > 0.55 ? 0.035 : 0;
}
const SOD = { type: 'soil' };
function through(g, ci, x, y, rag) {
  const { seg, grid } = g,
    i = Math.floor((x - grid.x0) / grid.c),
    j = Math.floor((y - grid.y0) / grid.c);
  if (i < 0 || j < 0 || i >= grid.nx || j >= grid.ny) return ci;
  let best = 0;
  for (let q = g.start[j * grid.nx + i]; q < g.start[j * grid.nx + i + 1]; q++) {
    const s = g.items[q] * 14,
      c = seg[s + 11];
    if (seg[s + 6] >= 3.5 || c < 15.5) continue;
    const dx = seg[s + 2] - seg[s],
      dy = seg[s + 3] - seg[s + 1],
      L = hypot(dx, dy),
      a = ((x - seg[s]) * dx + (y - seg[s + 1]) * dy) / L,
      t = Math.max(0, Math.min(L, a)),
      D = hypot(x - seg[s] - (dx * t) / L, y - seg[s + 1] - (dy * t) / L) - seg[s + 4];
    if (D >= 0) continue;
    const k = 0.2 * D - 20 * RANK[c & 15] - 2 * (5 - seg[s + 6]) - (Math.abs(a - t) < 0.4 + 0.5 * rag ? 1000 : 0);
    if (k < best) {
      best = k;
      ci = s;
    }
  }
  return ci;
}
const base = { type: '', c: null, org: [0, 0, 0], age: 0.2 };
// Added to the planner's painter by land.mjs: true if this spot is a street, footway or path that dress() has laid. O:
// the tracer's options.
export function period(g, C, W, P, ci, wi, pi, cl_, ct, wl, wt, pl, pt, x, y, rag, n, O, A) {
  const { seg } = g;
  if (C < 0 && seg[ci + 11] > 15.5) ci = through(g, ci, x, y, rag);
  const step = pi >= 0 && seg[pi + 6] === 4,
    q = C < 0 ? ci : W < 0 ? wi : pi >= 0 && P + rag * (step ? 0.3 : 1) < 0 ? pi : -1;
  if (q < 0) return false;
  const L = seg[q + 11] - 16;
  if (L < 0) return false;
  const dx = seg[q + 2] - seg[q],
    dy = seg[q + 3] - seg[q + 1],
    len_ = hypot(dx, dy),
    ex = x - seg[q],
    ey = y - seg[q + 1],
    u = (dx * ey - dy * ex) / len_,
    v = seg[q + 7] + (dx * ex + dy * ey) / len_; // straight past the ends, so courses never bend into rings
  const kerb = (L >> 8) & 3,
    wear = ((L >> 10) & 31) / 31,
    foot = q !== ci || C >= 0,
    on = C < 0 || W >= 0,
    i = on ? L & 15 : ((L >> 4) & 15) - 1,
    to = Math.min((L >> 15) & 1 ? 99 : v - seg[q + 9], (L >> 16) & 1 ? 99 : seg[q + 8] - v - seg[q + 10]),
    end = Math.min(v, seg[q + 8] - v),
    verge = !on && i === 10,
    m = verge ? SOD : i < 0 ? ROW[L & 15] : ROW[i],
    coursed = !!PAVING[LAID[m.type]];
  base.type = m.type;
  base.c = verge ? g.turf : m.c;
  base.age = on ? 0.2 : verge ? 0.1 : 0.35;
  shade(base, coursed ? u : x, coursed ? v : y, 0, 0, 0, 1, 0, O, A);
  A[4] = 0;
  if (on) {
    A[4] = trodden(A, L & 15, u, v, seg[q + 4], wear, C < 0 ? to : 9, x, y, rag, kerb, g.turf, C < 0 ? end : 9);
    if (A[4]) {
      n[0] = n[1] = 0;
      n[2] = 1;
    }
    if (step && fr(v / 1.1) < 0.3) for (let k = 0; k < 3; k++) A[k] *= 0.55;
    return true;
  }
  // splashed and trodden next to the road
  if (verge && !kerb) tint(A, 0.13, 0.1, 0.066, 0.6 * clamp((0.55 - C + rag * 0.9) * 2));
  const w = kerb === 1 ? 0.26 : 0.18,
    len = kerb === 1 ? 1.1 : 2.6;
  if (kerb && C < w) {
    const k =
      0.84 +
      0.26 * hash2(Math.floor(v / len), kerb, 80) -
      (fr(v / len) * len < 0.06 ? 0.3 : 0) -
      (C > w - 0.05 ? 0.2 : 0);
    for (let e = 0; e < 3; e++) A[e] = KERB[kerb][e] * k;
  }
  return true;
}
// Fields. g.farm: { data, start, items } made by dress(); FIELD numbers each, then the corners. Same grid of cells as
// the streets.
export const FIELD = 28;
export function fieldAt(g, x, y) {
  // which field a point is in, how far from its edge, and which way that edge runs
  const F = g.farm,
    { grid } = g;
  if (!F) return null;
  const i = Math.floor((x - grid.x0) / grid.c),
    j = Math.floor((y - grid.y0) / grid.c);
  if (i < 0 || j < 0 || i >= grid.nx || j >= grid.ny) return null;
  for (let q = F.start[j * grid.nx + i]; q < F.start[j * grid.nx + i + 1]; q++) {
    const o = F.items[q] * FIELD,
      D = F.data,
      a = D[o + 14],
      m = D[o + 15];
    let inside = false,
      best = 1e9,
      along = 0;
    for (let k = 0; k < m; k++) {
      const ax = D[a + k * 2],
        ay = D[a + k * 2 + 1],
        e = k + 1 < m ? k + 1 : 0,
        dx = D[a + e * 2] - ax,
        dy = D[a + e * 2 + 1] - ay;
      if (ay > y !== ay + dy > y && x < ax + (dx * (y - ay)) / dy) inside = !inside;
      const L = dx * dx + dy * dy,
        t = clamp(((x - ax) * dx + (y - ay) * dy) / L),
        r = hypot(x - ax - dx * t, y - ay - dy * t);
      if (r < best) {
        best = r;
        along = ((x - ax) * dx + (y - ay) * dy) / Math.sqrt(L);
      }
    }
    if (inside) return [o, best, along];
  }
  return null;
}
export function crop(D, o, x, y, fd, along, turf, A) {
  const land = D[o + 7],
    head = fd < D[o + 17],
    a = head ? along : x * D[o] + y * D[o + 1],
    b = head ? fd : y * D[o] - x * D[o + 1],
    seed = D[o + 16],
    f = fbm(x * 0.5, y * 0.5, 71),
    big = fbm(x * 0.045 + seed, y * 0.045, 81),
    n = noise(x * 1.3, y * 1.3, 82),
    s = h3(Math.floor(x * 6), Math.floor(y * 6), 83) - 0.5;
  const q = b / D[o + 2] + (n - 0.5) * 0.22,
    row = Math.floor(q),
    r = Math.abs(fr(q) - 0.5) * 2,
    share = D[o + 3],
    thin = clamp((big - 0.5) * 5) * D[o + 6],
    clump = h3(Math.floor(a * 1.7), row, 84),
    strip = land ? 0.9 + 0.2 * h3(Math.floor(b / land), seed, 85) : 1;
  const on = clamp((share * 1.15 - r) * 4 + 0.5) * clamp((clump - thin * 0.9) * 8 + 1),
    ridge = 1 + D[o + 4] * (r - 0.5),
    ks = (0.66 + 0.5 * f + 0.3 * s) * ridge * strip,
    kp =
      (0.6 + 0.5 * f + 0.36 * s + 0.22 * (clump - 0.5)) * (0.86 + 0.3 * big) * (share < 1 ? 1.1 - 0.25 * r : 1) * strip;
  for (let k = 0; k < 3; k++) A[k] = D[o + 8 + k] * ks + (D[o + 11 + k] * kp - D[o + 8 + k] * ks) * on;
  if (h3(Math.floor(x * 2.1), Math.floor(y * 2.1), 86) < D[o + 22] * clamp((big - 0.3) * 3))
    tint(A, D[o + 19], D[o + 20], D[o + 21], 0.6);
  const g = clamp((D[o + 18] - fd + (n - 0.5) * 1.1) * 2.2 + 0.5),
    e = 0.62 + 0.5 * f + 0.3 * s;
  tint(A, turf[0] * e, turf[1] * e, turf[2] * e, g); // the unsown edge
}
// Added to the planner's painter by land.mjs, for open ground that is nobody's yard. bd: distance to the brook.
export function field(g, x, y, bd, A) {
  if (!g.farm || bd < 4) return false;
  const U = g.bio.uses,
    i = Math.floor(x * U.q),
    j = Math.floor(y * U.q);
  if (i >= 0 && j >= 0 && i < U.nx && j < U.ny && U.a[j * U.nx + i]) return false;
  const q = fieldAt(g, x, y);
  if (!q) return false;
  crop(g.farm.data, q[0], x, y, q[1], q[2], g.turf, A);
  A[4] = 0;
  return true;
}
