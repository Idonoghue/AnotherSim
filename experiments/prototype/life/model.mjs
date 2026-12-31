// What Life's little models are built with. Everything round is lit round, however few sides it has; every corner says
// what it is made of and how much shade it lies in.
// Every model faces +x and stands on z = 0. Each corner belongs to a limb; view/life-gl.mjs turns the limbs in the
// vertex shader, from how far the thing has walked.
// Colours come in four sorts (slot): 0 as given; 1, 2, 3 are multiplied by the instance's own three tints. What has
// slot 3 isn't there when the third tint has alpha 0.
import { dull } from '../kits/land-lines.mjs';
export const T = Math.PI * 2,
  unit = a => {
    const l = Math.hypot(...a) || 1;
    return a.map(v => v / l);
  },
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// What a limb does (an arm turns about the shoulder, b, and then with the trunk about the hip, a). LEG and SHIN:
// walking. ARM: swings against the legs, or works. NECK and HEAD: go down to graze. WHEEL: rolls. SKIRT: sways at the
// hem. TAIL: swishes.
export const BODY = 0,
  LEG = 1,
  SHIN = 2,
  ARM = 3,
  NECK = 4,
  HEAD = 5,
  WHEEL = 6,
  SKIRT = 7,
  TAIL = 8,
  TRUNK = 9,
  STRETCH = 10,
  CLOTH = 11,
  WING = 12; // STRETCH: as long as `dist` says, a rope. CLOTH: `dist` wide, `walk` high, blown about. WING: flaps.
// What a thing is made of: stuff() in view/life-gl.mjs knows these numbers.
export const M = {
  plain: 0,
  wool: 1,
  skirt: 2,
  check: 3,
  skin: 4,
  hair: 5,
  leather: 6,
  straw: 7,
  horse: 8,
  cattle: 9,
  fleece: 10,
  board: 11,
  iron: 12,
  canvas: 13,
  coal: 14,
  hay: 15,
  sack: 16,
  brick: 17,
  linen: 18,
  felt: 19,
  enamel: 20,
  glass: 21,
};
export const BYTES = 24,
  LIMBS = 20;
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export class Model {
  constructor(o) {
    Object.assign(this, { stride: 1, duty: 0.6, belly: 0, of: 0, ...o });
    this.v = [];
    this.limbs = [[0, 0, 0, 0, BODY, 0, 0, 0]];
    this.at = 0;
    this.slot = 0;
    this.dark = 1;
    this.r = dice(77);
    this.warp = null;
  }
  // a, b: the pivots, x and z. A shin or a head turns about b first and then, with its leg or neck, about a. off: its
  // place in the step, 0 to 1. amp: how far.
  limb(kind, a = [0, 0], b = [0, 0], off = 0, amp = 0, side = 0) {
    this.limbs.push([a[0], a[1], b[0], b[1], kind, off, amp, side]);
    if (this.limbs.length > LIMBS) throw Error('too many limbs');
    return (this.at = this.limbs.length - 1);
  }
  on(i) {
    this.at = i;
    return this;
  }
  // What comes next: its slot, its material, and how much light reaches it (1 is open, 0 is none).
  tint(k, of = this.of, dark = 1) {
    this.slot = k;
    this.of = of;
    this.dark = dark;
    return this;
  }
  corner(p, n, hex, ao = 1) {
    if (this.warp) p = this.warp(p);
    this.v.push([p, n, dull(hex, 0.3), this.slot, this.at, this.of, ao * this.dark]);
  }
  tri(a, b, c, hex, na, nb, nc, ao) {
    const n = na || unit(cross(sub(b, a), sub(c, a)));
    [
      [a, n],
      [b, nb || n],
      [c, nc || n],
    ].forEach(([p, m], i) => this.corner(p, m, hex, ao?.[i] ?? 1));
  }
  quad(a, b, c, d, hex, N, ao) {
    this.tri(a, b, c, hex, N?.[0], N?.[1], N?.[2], ao);
    this.tri(a, c, d, hex, N?.[0], N?.[2], N?.[3], ao && [ao[0], ao[2], ao[3]]);
  }
  // Seen from both sides, and lit as the body it lies on: manes, fringes, straw that sticks out.
  card(a, b, c, d, hex, n, ao) {
    const N = n && [n, n, n, n];
    this.quad(a, b, c, d, hex, N, ao);
    this.quad(d, c, b, a, hex, N, ao && [ao[3], ao[2], ao[1], ao[0]]);
  }
  // Rings of points joined into a skin. R: [[[point, normal, shade]]], each ring counter-clockwise seen from the end
  // that the rings run to.
  skin(R, hex, { first = 0, last = 0, open = false } = {}) {
    for (let i = 1; i < R.length; i++) {
      const n = R[i].length;
      for (let k = 0; k < (open ? n - 1 : n); k++) {
        const j = (k + 1) % n,
          q = [R[i - 1][k], R[i - 1][j], R[i][j], R[i][k]];
        this.quad(
          ...q.map(v => v[0]),
          hex,
          q.map(v => v[1]),
          q.map(v => v[2]),
        );
      }
    }
    for (const [on, r, f] of [
      [first, R[0], 1],
      [last, R.at(-1), 0],
    ])
      if (on) {
        const c = [0, 1, 2].map(i => r.reduce((s, v) => s + v[0][i], 0) / r.length),
          g = unit(cross(sub(r[0][0], c), sub(r[1][0], c))).map(v => (f ? -v : v)),
          top = on === 1 ? c : c.map((v, i) => v + g[i] * on);
        for (let k = 0; k < r.length; k++) {
          const j = (k + 1) % r.length,
            a = r[k],
            b = r[j],
            N = [g, unit(a[1].map((v, i) => v + g[i])), unit(b[1].map((v, i) => v + g[i]))];
          f
            ? this.tri(top, b[0], a[0], hex, N[0], N[2], N[1], [r[0][2], b[2], a[2]])
            : this.tri(top, a[0], b[0], hex, N[0], N[1], N[2], [r[0][2], a[2], b[2]]);
        }
      }
  }
  // Upright, from ring to ring: [z, x, half-depth, half-width, shade, y]. Coats, skirts, hats, barrels. fold: [how
  // many, how deep] at the first ring, gone by the last. rag: how ragged. arc: only from one angle to another.
  turned(P, n, hex, { x = 0, y = 0, top = 1, bottom = 0, fold, rag = 0, arc } = {}) {
    const R = P.map(([z, dx, a, b, ao = 1, dy = 0], i) => {
      const p = P[Math.max(0, i - 1)],
        q = P[Math.min(P.length - 1, i + 1)],
        dz = q[0] - p[0],
        dr = (q[2] + q[3] - p[2] - p[3]) / 2,
        up = unit([dz, -dr]),
        f = fold ? fold[1] * (1 - i / (P.length - 1)) : 0;
      return Array.from({ length: arc ? n + 1 : n }, (_, k) => {
        const t = arc ? arc[0] + ((arc[1] - arc[0]) * k) / n : ((k + 0.5) / n) * T,
          c = Math.cos(t),
          s = Math.sin(t),
          g = 1 + (f ? f * Math.cos(t * fold[0] + i * 0.4) : 0) + (rag ? rag * (this.r() - 0.5) : 0),
          h = unit([c / a, s / b]);
        return [
          [x + dx + c * a * g, y + dy + s * b * g, z],
          unit([h[0] * Math.abs(up[0]) + 1e-6, h[1] * Math.abs(up[0]), up[0] < 0 ? -up[1] : up[1]]),
          ao * (f ? 1 + 2.4 * (g - 1) : 1),
        ];
      });
    });
    this.skin(R, hex, { first: bottom, last: top, open: !!arc });
  }
  // Along [x, z, half-width, half-height, shade]: bodies and necks.
  tube(P, n, hex, { y = 0, first = 0.04, last = 0.04, rag = 0 } = {}) {
    const R = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        u = (b[0] - a[0]) / l,
        v = (b[1] - a[1]) / l,
        dr = (b[2] + b[3] - a[2] - a[3]) / 2 / l,
        q = Math.hypot(1, dr);
      return Array.from({ length: n }, (_, k) => {
        const t = ((k + 0.5) / n) * T,
          c = Math.cos(t),
          s = Math.sin(t),
          g = 1 + rag * (this.r() - 0.5),
          h = unit([c / p[2], s / p[3]]);
        return [
          [p[0] - v * s * p[3] * g, y + c * p[2] * g, p[1] + u * s * p[3] * g],
          unit([-v * h[1] - u * dr, h[0], u * h[1] - v * dr].map(w => w / q)),
          (p[4] ?? 1) * (s < -0.3 ? 0.72 : 1),
        ];
      });
    }); // the belly lies in its own shade
    this.skin(R, hex, { first, last });
  }
  // Through any points: [x, y, z, radius, shade]. Limbs, sleeves, ropes, handles. wide: so many times as wide as thick.
  bone(P, n, hex, { wide = 1, first = 0.5, last = 0.5 } = {}) {
    let e = null;
    const R = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        u = unit(sub(b, a));
      if (!e) e = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      e = unit(
        sub(
          e,
          u.map(v => v * (e[0] * u[0] + e[1] * u[1] + e[2] * u[2])),
        ),
      );
      const f = cross(u, e),
        dr = (b[3] - a[3]) / (Math.hypot(...sub(b, a)) || 1);
      return Array.from({ length: n }, (_, k) => {
        const t = ((k + 0.5) / n) * T,
          c = Math.cos(t),
          s = Math.sin(t),
          d = [0, 1, 2].map(j => e[j] * c * wide + f[j] * s);
        return [
          [0, 1, 2].map(j => p[j] + d[j] * p[3]),
          unit([0, 1, 2].map(j => (e[j] * c) / wide + f[j] * s - u[j] * dr)),
          p[4] ?? 1,
        ];
      });
    });
    this.skin(R, hex, { first: first * P[0][3], last: last * P.at(-1)[3] });
  }
  ball([x, y, z], [a, b, c], n, m, hex, { ao = 1, low = ao, rag = 0 } = {}) {
    const R = [];
    for (let i = 0; i <= m; i++) {
      const f = -Math.PI / 2 + ((i + 0.5) / (m + 1)) * Math.PI,
        r = Math.cos(f),
        h = Math.sin(f);
      R.push(
        Array.from({ length: n }, (_, k) => {
          const t = ((k + 0.5) / n) * T,
            cc = Math.cos(t) * r,
            s = Math.sin(t) * r,
            g = 1 + rag * (this.r() - 0.5);
          return [
            [x + cc * a * g, y + s * b * g, z + h * c * g],
            unit([cc / a, s / b, h / c]),
            low + (ao - low) * (h * 0.5 + 0.5),
          ];
        }),
      );
    }
    this.skin(R, hex, { first: c * 0.05, last: c * 0.05 });
  }
  // Sawn wood and iron keep their edges. Bottom faces are left out: nobody sees them. low: the shade at its foot.
  box(x0, y0, z0, x1, y1, z1, hex, { top = 1, tx = 1, ty = 1, low = 1 } = {}) {
    const mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2,
      R = (z, u, v) => [
        [mx + (x0 - mx) * u, my + (y0 - my) * v, z],
        [mx + (x1 - mx) * u, my + (y0 - my) * v, z],
        [mx + (x1 - mx) * u, my + (y1 - my) * v, z],
        [mx + (x0 - mx) * u, my + (y1 - my) * v, z],
      ],
      A = R(z0, 1, 1),
      B = R(z1, tx, ty);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3;
      this.quad(A[i], A[j], B[j], B[i], hex, null, [low, low, 1, 1]);
    }
    if (top) this.quad(...B, hex);
  }
  strut(a, b, w, h, hex) {
    const n = unit(sub(b, a)),
      q = Math.hypot(n[0], n[1]),
      e = q > 1e-3 ? [((n[1] / q) * w) / 2, ((-n[0] / q) * w) / 2, 0] : [0, -w / 2, 0],
      u = q > 1e-3 ? [(((-n[2] * n[0]) / q) * h) / 2, (((-n[2] * n[1]) / q) * h) / 2, (q * h) / 2] : [h / 2, 0, 0],
      R = p =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([i, j]) => p.map((v, k) => v + e[k] * i + u[k] * j)),
      A = R(a),
      B = R(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3;
      this.quad(A[j], A[i], B[i], B[j], hex);
    }
    this.quad(B[3], B[2], B[1], B[0], hex);
  }
  // A wheel of its own limb, rolling as the thing moves on: a dished wheel with an iron tyre, felloes and a nave. Thin
  // spokes would flicker, so there are few, and they are stout.
  wheel(x, y, R, light, hex = 0xffffff, slot = 2, spokes = light ? 4 : 8) {
    const was = [this.at, this.slot, this.of, this.dark];
    this.limb(WHEEL, [x, R], [0, 0], 0, 1 / R);
    const n = light ? 9 : 16,
      w = Math.min(0.05, R * 0.09),
      t = Math.min(0.09, R * 0.16),
      P = (a, r, d) => [x + Math.cos(a) * r, y + d, R + Math.sin(a) * r],
      o = a => [Math.cos(a), 0, Math.sin(a)],
      i_ = a => [-Math.cos(a), 0, -Math.sin(a)];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * T,
        b = ((i + 1) / n) * T;
      this.tint(0, M.iron);
      this.quad(P(b, R, -w), P(a, R, -w), P(a, R, w), P(b, R, w), 0x56524c, [o(b), o(a), o(a), o(b)]);
      this.tint(slot, M.board);
      for (const [d, f] of [
        [-w, 0],
        [w, 1],
      ])
        f
          ? this.quad(P(a, R, d), P(a, R - t, d), P(b, R - t, d), P(b, R, d), hex)
          : this.quad(P(b, R, d), P(b, R - t, d), P(a, R - t, d), P(a, R, d), hex);
      if (!light)
        this.quad(
          P(a, R - t, -w),
          P(b, R - t, -w),
          P(b, R - t, w),
          P(a, R - t, w),
          hex,
          [i_(a), i_(b), i_(b), i_(a)],
          [0.6, 0.6, 0.6, 0.6],
        );
    }
    this.tint(slot, M.board);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * T + 0.2,
        k = light ? 0.05 : Math.min(0.026, R * 0.05);
      this.bone(
        [
          [...P(a, R * 0.1, 0), k * 1.2],
          [...P(a, R - t * 0.8, 0), k],
        ],
        light ? 3 : 4,
        hex,
        { first: 0, last: 0 },
      );
    }
    this.tint(0, M.iron);
    this.bone(
      [
        [x, y - 0.13, R, R * 0.13],
        [x, y + 0.13, R, R * 0.13],
      ],
      light ? 5 : 8,
      0x4a4640,
      { first: 0.3, last: 0.3 },
    );
    [this.at, this.slot, this.of, this.dark] = was;
  }
  // A heap: a mound of rough lumps, never the same height twice, spilling a little over the edge.
  heap(x0, y0, x1, y1, z, h, hex, { nx = 6, ny = 4, lump = 0.3, flat = 0.35 } = {}) {
    const g = Array.from({ length: nx + 1 }, (_, i) =>
        Array.from({ length: ny + 1 }, (_, k) => {
          const u = (i / nx) * 2 - 1,
            v = (k / ny) * 2 - 1,
            e = Math.max(Math.abs(u), Math.abs(v)) > 0.99,
            d = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), flat);
          return [
            x0 + ((x1 - x0) * (i + (e ? 0 : (this.r() - 0.5) * 0.6))) / nx,
            y0 + ((y1 - y0) * (k + (e ? 0 : (this.r() - 0.5) * 0.6))) / ny,
            z + (e ? 0 : h * d * (1 - lump + lump * 2 * this.r())),
          ];
        }),
      ),
      N = (i, k) => {
        const a = g[Math.max(0, i - 1)][k],
          b = g[Math.min(nx, i + 1)][k],
          c = g[i][Math.max(0, k - 1)],
          d = g[i][Math.min(ny, k + 1)],
          n = unit(cross(sub(b, a), sub(d, c)));
        return n;
      };
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < ny; k++) {
        const q = [
          [i, k],
          [i + 1, k],
          [i + 1, k + 1],
          [i, k + 1],
        ];
        this.quad(
          ...q.map(([a, b]) => g[a][b]),
          hex,
          q.map(([a, b]) => N(a, b)),
          q.map(([a, b]) => (a && b && a < nx && b < ny ? 1 : 0.6)),
        );
      }
  }
  // Give the last n corners a brightness of their own, for a pool of light that fades.
  shade(n, L) {
    const v = this.v;
    for (let i = 0; i < n; i++) {
      const q = v[v.length - n + i];
      q[2] = [L[i], L[i], L[i]];
    }
  }
  // For far away: corners of one limb that lie closer together than `cell` become one spot, and whatever is left
  // without a width goes. Light and colour stay as they were.
  coarsen(cell) {
    const S = new Map(),
      key = v => v[4] + ':' + v[0].map(x => Math.floor(x / cell + 0.5)).join();
    for (const v of this.v) {
      const k = key(v),
        s = S.get(k) || S.set(k, [0, 0, 0, 0]).get(k);
      for (let i = 0; i < 3; i++) s[i] += v[0][i];
      s[3]++;
    }
    const at = this.v.map(v => {
        const s = S.get(key(v));
        return (s.p ||= [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
      }),
      o = [],
      seen = new Set();
    for (let i = 0; i < this.v.length; i += 3) {
      const [a, b, c] = [at[i], at[i + 1], at[i + 2]];
      if (a === b || b === c || a === c) continue;
      const id = [i, i + 1, i + 2]
          .map(k => key(this.v[k]))
          .sort()
          .join('|'),
        n = cross(sub(b, a), sub(c, a)),
        side = id + (n[2] > 0 ? '+' : n[2] < 0 ? '-' : n[0] + n[1] > 0 ? 'a' : 'b');
      if (seen.has(side)) continue;
      seen.add(side);
      for (let k = 0; k < 3; k++) {
        const v = this.v[i + k].slice();
        v[0] = at[i + k];
        o.push(v);
      }
    }
    if (o.length) this.v = o;
  }
  // Corners that are the same in everything are kept once.
  done() {
    if (Model.far) {
      let r = 0;
      for (const [p] of this.v) r = Math.max(r, Math.hypot(...p));
      this.coarsen(r > 2.6 ? 0.17 : r > 1.3 ? 0.105 : 0.085);
    }
    const buf = new ArrayBuffer(this.v.length * BYTES),
      f = new Float32Array(buf),
      i8 = new Int8Array(buf),
      u8 = new Uint8Array(buf),
      u32 = new Uint32Array(buf),
      seen = new Map(),
      index = [];
    let n = 0,
      R = 0,
      H = 0;
    for (const [p, m, c, slot, limb, of, ao] of this.v) {
      const o = n * BYTES;
      f.set(p, n * 6);
      for (let k = 0; k < 3; k++) {
        i8[o + 12 + k] = Math.round(Math.max(-1, Math.min(1, m[k])) * 127);
        u8[o + 16 + k] = Math.round(Math.sqrt(Math.min(1, c[k])) * 255);
      }
      i8[o + 15] = 0;
      u8[o + 19] = slot;
      u8[o + 20] = limb;
      u8[o + 21] = of;
      u8[o + 22] = Math.round(Math.max(0, Math.min(1, ao)) * 255);
      u8[o + 23] = 0;
      for (let k = 0; k < 3; k++) f[n * 6 + k] = Math.round(f[n * 6 + k] * 4096) / 4096 + 0;
      const key = u32.subarray(n * 6, n * 6 + 6).join();
      let i = seen.get(key);
      if (i === undefined) {
        seen.set(key, (i = n++));
        R = Math.max(R, Math.hypot(p[0], p[1]));
        H = Math.max(H, p[2]);
      }
      index.push(i);
    }
    const limbs = new Float32Array(LIMBS * 8);
    this.limbs.forEach((l, i) => limbs.set(l, i * 8));
    return {
      n: index.length,
      corners: n,
      buf: buf.slice(0, n * BYTES),
      index: new Uint16Array(index),
      limbs,
      stride: this.stride,
      duty: this.duty,
      belly: this.belly,
      R,
      H,
      tris: index.length / 3,
    };
  }
}
Model.far = false; // set while a model is made for far away
