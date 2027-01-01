// Geometry builder, seeded random, split helpers. Units are metres; +x east, +y north, +z up.
import { cos, sin } from '../prototype/core/sums.mjs';
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = xs => xs[Math.floor(r() * xs.length)];
  r.chance = p => r() < p;
  r.fork = () => rng(Math.floor(r() * 1e9) + 1); // one draw, however much the child uses
  return r;
}

export class Scene {
  constructor() {
    this.cap = 1 << 11;
    this.n = 0; // a separate scene for every lot, plant and shadow proxy
    this.pos = new Float32Array(this.cap * 9);
    this.mat = new Uint16Array(this.cap);
    this.seed = new Float32Array(this.cap);
    this.thin = 0;
    this.face = 0.3;
    this.leaves = 1;
    // for far zooms. thin: leave out anything narrower than this many metres. leaves: keep one leaf in this many,
    // larger
    this.leaf = 0;
    this.mats = [];
    this.lamps = [];
    this.masses = [];
    this.stack = [];
    this.t = { r: 0, x: 0, y: 0, z: 0 };
  }
  // dir and axis are given in the frame being drawn in, so quarter turns apply to them as to everything else.
  material(m) {
    const r = this.t.r;
    if (r && (m.dir != null || m.axis)) {
      m = { ...m };
      if (m.dir != null) m.dir += (r * Math.PI) / 2;
      if (m.axis) {
        const [x, y, z] = m.axis;
        m.axis = r === 1 ? [-y, x, z] : r === 2 ? [-x, -y, z] : [y, -x, z];
      }
    }
    this.mats.push({ ...m, org: m.org ?? [this.t.x, this.t.y, this.t.z] });
    return this.mats.length - 1;
  }
  // Everything drawn since triangle number `from` (s.n before you began) is round: lit smoothly over every edge blunter
  // than `angle` degrees. See round.mjs.
  smooth(from = 0, angle = 55) {
    this.twins ||= new Map();
    for (let i = from; i < this.n; i++) {
      const k = this.mat[i];
      if (this.mats[k].round) continue;
      const key = k + '/' + angle;
      let v = this.twins.get(key);
      if (v === undefined) {
        this.mats.push({ ...this.mats[k], round: angle });
        this.twins.set(key, (v = this.mats.length - 1));
      }
      this.mat[i] = v;
    }
    return this;
  }
  // Transform: quarter turns about z, then translate. Quarter turns keep boxes axis-aligned.
  push(x, y, z = 0, r = 0) {
    this.stack.push(this.t);
    const [X, Y, Z] = this.xf(x, y, z);
    this.t = { r: (this.t.r + r) & 3, x: X, y: Y, z: Z };
  }
  pop() {
    this.t = this.stack.pop();
  }
  xf(x, y, z) {
    const t = this.t,
      r = t.r;
    const X = r === 0 ? x : r === 1 ? -y : r === 2 ? -x : y,
      Y = r === 0 ? y : r === 1 ? x : r === 2 ? -y : -x;
    return [X + t.x, Y + t.y, z + t.z];
  }
  tri(a, b, c, mat, seed = 0) {
    if (this.leaves > 1 && this.mats[mat].type === 'leaf') {
      if (this.leaf++ % this.leaves) return;
      const g = Math.sqrt(this.leaves),
        m = [0, 1, 2].map(i => (a[i] + b[i] + c[i]) / 3),
        f = p => p.map((v, i) => m[i] + (v - m[i]) * g);
      a = f(a);
      b = f(b);
      c = f(c);
    }
    if (this.n === this.cap) {
      this.cap *= 2;
      for (const k of ['pos', 'mat', 'seed', 'piv']) {
        const o = this[k];
        if (!o) continue;
        const q = new o.constructor(k === 'pos' ? this.cap * 9 : this.cap);
        q.set(o.length > q.length ? o.subarray(0, q.length) : o);
        this[k] = q;
      }
    }
    const i = this.n++,
      p = this.pos;
    let o = i * 9;
    for (const v of [a, b, c]) {
      const w = this.xf(v[0], v[1], v[2]);
      p[o++] = w[0];
      p[o++] = w[1];
      p[o++] = w[2];
    }
    this.mat[i] = mat;
    this.seed[i] = seed;
    if (this.piv) this.piv[i] = this.pin;
  }
  // For buildings that will be bent onto an odd lot: whatever is drawn between hold and release moves and turns as one
  // piece, so trees and tanks keep their shape.
  bendable() {
    this.piv = new Uint16Array(this.cap);
    this.pins = [[0, 0]];
    this.pin = 0;
    return this;
  }
  hold(x, y) {
    if (!this.piv || this.pin) return 0;
    const p = this.xf(x, y, 0);
    this.pins.push([p[0], p[1]]);
    return (this.pin = this.pins.length - 1);
  }
  release(k) {
    if (k) this.pin = 0;
  }
  quad(a, b, c, d, mat, seed) {
    if (this.thin) {
      const t = this.thin * this.thin,
        e = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
      if ((e(a, b) < t && e(c, d) < t) || (e(b, c) < t && e(a, d) < t)) return;
    }
    this.quad2(a, b, c, d, mat, seed);
  }
  quad2(a, b, c, d, mat, seed) {
    this.tri(a, b, c, mat, seed);
    this.tri(a, c, d, mat, seed);
  }
  box(x0, y0, z0, x1, y1, z1, mat, seed = 0, top = mat) {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    if (this.thin && (x1 - x0 < this.thin) + (y1 - y0 < this.thin) + (z1 - z0 < this.thin) > 1) return;
    const pin = this.piv && x1 - x0 < 1.7 && y1 - y0 < 1.7 ? this.hold((x0 + x1) / 2, (y0 + y1) / 2) : 0;
    const A = [x0, y0, z0],
      B = [x1, y0, z0],
      C = [x1, y1, z0],
      D = [x0, y1, z0],
      E = [x0, y0, z1],
      F = [x1, y0, z1],
      G = [x1, y1, z1],
      H = [x0, y1, z1];
    this.quad(A, B, F, E, mat, seed);
    this.quad(B, C, G, F, mat, seed);
    this.quad(C, D, H, G, mat, seed);
    this.quad(D, A, E, H, mat, seed);
    this.quad(E, F, G, H, top, seed);
    if (z0 > 0.02) this.quad(D, C, B, A, mat, seed);
    this.release(pin);
  }
  // Tapered cylinder; r1 = 0 gives a cone.
  cyl(cx, cy, z0, r0, z1, r1, n, mat, seed = 0, cap = mat) {
    if (this.thin) {
      if (Math.max(r0, r1) * 2 < this.thin) return;
      n = Math.min(n, 8);
    }
    const pin = this.hold(cx, cy);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2,
        ca = cos(a),
        sa = sin(a),
        cb = cos(b),
        sb = sin(b);
      const p = [cx + ca * r0, cy + sa * r0, z0],
        q = [cx + cb * r0, cy + sb * r0, z0],
        s = [cx + cb * r1, cy + sb * r1, z1],
        t = [cx + ca * r1, cy + sa * r1, z1];
      this.tri(p, q, s, mat, seed);
      if (r1 > 0) {
        this.tri(p, s, t, mat, seed);
        this.tri([cx, cy, z1], t, s, cap, seed);
      }
    }
    this.release(pin);
  }
  // Coarse mass, used as a cheap shadow caster when sprites are composited.
  mass(x0, y0, z0, x1, y1, z1) {
    const a = this.xf(x0, y0, z0),
      b = this.xf(x1, y1, z1);
    this.masses.push([
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      a[2],
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
      b[2],
    ]);
  }
  lamp(x, y, z, power, color = [1, 0.62, 0.28], range = 14) {
    this.lamps.push({ p: this.xf(x, y, z), power, color, range });
  }
}

// Split a length: fixed sizes stay, {flex} shares the remainder. The core operation of a split grammar.
export function split(len, parts) {
  let fixed = 0,
    flex = 0;
  for (const p of parts) p.flex ? (flex += p.flex) : (fixed += p.size);
  let at = 0;
  return parts.map(p => {
    const s = p.flex ? (Math.max(0, len - fixed) * p.flex) / flex : p.size;
    const o = { ...p, a: at, b: at + s };
    at += s;
    return o;
  });
}
export const repeat = (len, target) => Math.max(1, Math.round(len / target));

// A wall face: u along the wall (left to right seen from outside), v up, d outward.
export function faces(s, x0, y0, x1, y1) {
  const q = s.flat ? 0.02 : 1; // flat: collapse wall relief, to imitate a facade image pasted on a box
  const mk = (W, f, side) => ({
    W,
    side,
    at: f,
    q,
    s,
    box(u0, v0, u1, v1, d0, d1, mat, seed, top) {
      const a = f(u0, v0, d0),
        b = f(u1, v1, d1);
      s.box(a[0], a[1], a[2], b[0], b[1], b[2], mat, seed, top);
    },
    tri(a, b, c, mat, seed) {
      s.tri(f(...a), f(...b), f(...c), mat, seed);
    },
    quad(a, b, c, d, mat, seed) {
      s.quad(f(...a), f(...b), f(...c), f(...d), mat, seed);
    },
  });
  return [
    mk(x1 - x0, (u, v, d) => [x0 + u, y0 - d * q, v], 0),
    mk(y1 - y0, (u, v, d) => [x1 + d * q, y0 + u, v], 1),
    mk(x1 - x0, (u, v, d) => [x1 - u, y1 + d * q, v], 2),
    mk(y1 - y0, (u, v, d) => [x0 - d * q, y1 - u, v], 3),
  ];
}

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
// A number from 0 to 1 for anything you can name.
export function odds(...k) {
  let h = 2166136261;
  for (const x of k) {
    const q = typeof x === 'number' ? String(Math.round(x * 100)) : String(x);
    for (let i = 0; i < q.length; i++) h = Math.imul(h ^ q.charCodeAt(i), 16777619);
    h = Math.imul(h ^ 59, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
