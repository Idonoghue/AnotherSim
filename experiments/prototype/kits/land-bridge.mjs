// Bridges of 1904: stone arches, timber trestles, wrought-iron girders on iron or stone piers. bridge(o) -> Scene,
// running along x with its middle at 0, 0 and its road at z = 0.
// Put it down at the middle of the crossing, z = the deck's level, turned to the street's direction. The street's own
// surface stops at the bridge: the deck is part of the model.
// o: { kind: stone | timber | iron, span, width (over the parapets), depth of deck, bed: height of the bed (or ground)
// below the road at each point along, a number or f(x), water: how far below the road the water lies, surface, walk,
// rail (a railway on it), seed, lod }
import { Scene, rng } from '../../buildings/core.mjs';
import { srgb } from '../../buildings/shade.mjs';
import { SURFACES } from './land-ground.mjs';
import { line } from './land-lines.mjs';
import { strut } from './works-parts.mjs';
import { cos, hypot, pow, sin } from '../core/sums.mjs';
export const BRIDGE = ['stone', 'timber', 'iron'];
// What a crossing would have had: the railway iron, cart tracks timber, everything else stone while the spans stay
// short.
export const bridgeKind = (o = {}) =>
  o.rail ? 'iron' : o.surface === 'dirt' || o.surface === 'track' || o.surface === 'planks' ? 'timber' : 'stone';
export function bridge(o) {
  const s = new Scene(),
    r = rng((o.seed || 1) * 97 + 13),
    kind = o.kind || bridgeKind(o),
    S = o.span,
    W = o.width ?? 7,
    y = W / 2,
    far = !!o.lod,
    wet = o.water ?? 3,
    bed = typeof o.bed === 'function' ? o.bed : () => -(o.bed ?? wet + 1.6),
    M = (type, hex, x = {}) => s.material({ type, c: srgb(hex), age: 0.5, ...x }),
    at = (x, d) => Math.min(bed(x), -0.4) - d;
  const hex = o.hex ?? r.pick([0x978c7c, 0x8c8478, 0xa0937e]),
    stone = M('setts', hex),
    trim = M('stone', hex + 0x0c0c0a),
    wood = M('wood', 0x6a5e4c),
    dark = M('wood', 0x453c32),
    iron = M('plain', o.paint ?? r.pick([0x4a5650, 0x5a3c34, 0x44505a]), { age: 0.5 }),
    way = SURFACES[o.surface ?? (kind === 'timber' ? 'planks' : 'setts')] || SURFACES.gravel,
    road = s.material({ type: way.type, c: way.c, age: 0.3 });
  const deck = (x0, x1, half, z = 0) => {
      const walk = o.rail ? 0 : Math.min(o.walk ?? 0.8, half - 1.2),
        hw = half - Math.max(0, walk);
      s.quad2([x0, -hw, z], [x1, -hw, z], [x1, hw, z], [x0, hw, z], road, 0.4);
      if (walk > 0.3)
        for (const e of [-1, 1]) {
          const a = Math.min(e * hw, e * half),
            b = Math.max(e * hw, e * half);
          s.quad2([x0, a, z + 0.1], [x1, a, z + 0.1], [x1, b, z + 0.1], [x0, b, z + 0.1], flag, 0.4);
          s.quad2([x0, e * hw, z], [x1, e * hw, z], [x1, e * hw, z + 0.1], [x0, e * hw, z + 0.1], trim, 0.4);
        }
    },
    flag = kind === 'stone' ? s.material({ type: 'flags', c: SURFACES.flags.c, age: 0.4 }) : wood;
  if (kind === 'stone') {
    const n = o.arches ?? Math.max(1, Math.round(S / (S < 18 ? S : 13.5))),
      p = n > 1 ? 1.7 : 0,
      end = Math.min(1.2, S * 0.08),
      a = (S - 2 * end - (n - 1) * p) / n,
      crown = -(o.depth ?? 0.7) - 0.15,
      spring = Math.min(crown - 0.5, Math.max(crown - a * 0.42, -(wet - 0.35))),
      rise = crown - spring,
      k = far ? 6 : 14,
      half = y - 0.3,
      over = 7;
    // One face: walls over the arches as strips that follow the ring, with the ring itself standing out a little.
    const arc = (x0, j) => {
      const t = (j / k) * Math.PI;
      return [x0 + a / 2 - (cos(t) * a) / 2, spring + pow(sin(t), 0.85) * rise];
    };
    for (const e of [-1, 1]) {
      const Y = e * y;
      for (let i = 0; i < n; i++) {
        const x0 = -S / 2 + end + i * (a + p);
        for (let j = 0; j < k; j++) {
          const A = arc(x0, j),
            B = arc(x0, j + 1);
          s.quad2([A[0], Y, A[1]], [B[0], Y, B[1]], [B[0], Y, 0.02], [A[0], Y, 0.02], stone, 0.4);
          s.quad2([A[0], -y, A[1]], [B[0], -y, B[1]], [B[0], y, B[1]], [A[0], y, A[1]], stone, 0.15);
          if (!far) {
            const g = ([x, z]) => {
                const dx = x - x0 - a / 2,
                  dz = (z - spring) * (a / 2 / rise) ** 2,
                  l = hypot(dx, dz) || 1;
                return [x + (dx / l) * 0.5, z + Math.max(0, dz / l) * 0.5];
              },
              C = g(A),
              D = g(B),
              q = Y + e * 0.07;
            s.quad2([A[0], q, A[1]], [B[0], q, B[1]], [D[0], q, D[1]], [C[0], q, C[1]], trim, ((i * 7 + j) % 5) * 0.2);
            s.quad2(
              [A[0], Y - e * 0.05, A[1]],
              [B[0], Y - e * 0.05, B[1]],
              [B[0], q, B[1]],
              [A[0], q, A[1]],
              trim,
              0.3,
            );
          }
        }
        // Pier or abutment to the left of this arch, down into the bed, with a cutwater against the stream.
        if (e > 0 && i) {
          const u0 = x0 - p,
            z = at(x0 - p / 2, 1);
          for (const u of [u0, x0]) s.quad2([u, -y, z], [u, y, z], [u, y, spring], [u, -y, spring], stone, 0.3);
          for (const f of [-1, 1]) {
            const T = far ? y * f : (y + 1.15) * f,
              top = spring + rise * 0.55;
            if (far) {
              s.quad2([u0, y * f, z], [x0, y * f, z], [x0, y * f, 0.02], [u0, y * f, 0.02], stone, 0.4);
              continue;
            }
            s.quad2([u0, y * f, spring], [x0, y * f, spring], [x0, y * f, 0.02], [u0, y * f, 0.02], stone, 0.4);
            s.quad2([u0, y * f, z], [(u0 + x0) / 2, T, z], [(u0 + x0) / 2, T, top], [u0, y * f, top], stone, 0.4);
            s.quad2([x0, y * f, z], [(u0 + x0) / 2, T, z], [(u0 + x0) / 2, T, top], [x0, y * f, top], stone, 0.4);
            s.tri([u0, y * f, top], [(u0 + x0) / 2, T, top], [(u0 + x0) / 2, y * f, top + 0.7], trim, 0.4);
            s.tri([x0, y * f, top], [(u0 + x0) / 2, T, top], [(u0 + x0) / 2, y * f, top + 0.7], trim, 0.4);
          }
        }
      }
      // The ends run on into the bank as wing walls.
      for (const g of [-1, 1]) {
        const x1 = g * (S / 2 - end),
          x2 = g * (S / 2 + over),
          z = at(x1, 1);
        s.quad2([x1, Y, z], [x2, Y, z], [x2, Y, 0.02], [x1, Y, 0.02], stone, 0.4);
        if (e > 0) s.quad2([x1, -y, z], [x1, y, z], [x1, y, spring + 0.02], [x1, -y, spring + 0.02], stone, 0.25);
      }
      const X = S / 2 + over,
        t = 0.3,
        H = 1.02;
      s.box(-X, e > 0 ? y - t : -y, 0, X, e > 0 ? y : -y + t, H, stone, 0.4);
      s.box(-X, e > 0 ? y - t - 0.06 : -y - 0.08, H, X, e > 0 ? y + 0.08 : -y + t + 0.06, H + 0.16, trim, 0.5);
      if (!far) {
        s.box(-X, e > 0 ? y : -y - 0.1, -0.12, X, e > 0 ? y + 0.1 : -y, 0.06, trim, 0.5);
        for (const g of [-1, 1])
          for (const u of [S / 2, X]) {
            const q = g * u;
            s.box(q - 0.34, Y - e * 0.15 - 0.32, -0.3, q + 0.34, Y - e * 0.15 + 0.32, H + 0.3, stone, 0.5);
            s.box(q - 0.42, Y - e * 0.15 - 0.4, H + 0.3, q + 0.42, Y - e * 0.15 + 0.4, H + 0.48, trim, 0.5);
          }
      }
    }
    deck(-S / 2 - over, S / 2 + over, half, 0.06);
  } else if (kind === 'timber') {
    const n = Math.max(1, Math.round(S / 5.5)),
      g = S / n,
      X = S / 2 + 1.5;
    if (far) s.box(-X, -y, -0.45, X, y, -0.02, wood, 0.4);
    else {
      let u = -X;
      while (u < X) {
        const w = Math.min(r.range(0.24, 0.32), X - u);
        s.box(u, -y, -0.1, u + w - 0.02, y, r.range(-0.01, 0.025), wood, r());
        u += w;
      }
      for (const e of [-0.42, 0, 0.42]) s.box(-X, e * W - 0.15, -0.5, X, e * W + 0.15, -0.1, dark, 0.3);
    }
    for (let i = 0; i <= n; i++) {
      const x = -S / 2 + i * g,
        z = at(x, 0.8),
        L = [
          [-0.44, -0.62],
          [0, 0],
          [0.44, 0.62],
        ];
      for (const [t, f] of far ? [L[0], L[2]] : L) strut(s, [x, t * W, -0.45], [x, f * W, z], 0.3, 0.3, dark);
      s.box(x - 0.16, -y * 1.04, -0.78, x + 0.16, y * 1.04, -0.48, dark, 0.4);
      const d = -z;
      if (!far && d > 2) {
        strut(s, [x + 0.17, -0.46 * W, -0.9], [x + 0.17, 0.55 * W, -Math.min(d - 0.5, wet)], 0.1, 0.2, dark);
        strut(s, [x - 0.17, 0.46 * W, -0.9], [x - 0.17, -0.55 * W, -Math.min(d - 0.5, wet)], 0.1, 0.2, dark);
      }
      if (!far && i < n && d > 1.8)
        for (const e of [-0.45, 0.45]) {
          strut(s, [x + 0.1, e * W, -1.7], [x + 1.5, e * W, -0.5], 0.14, 0.14, dark);
          strut(s, [x + g - 0.1, e * W, -1.7], [x + g - 1.5, e * W, -0.5], 0.14, 0.14, dark);
        }
    }
    for (const e of [-1, 1]) {
      const q = Math.ceil((2 * X) / (far ? 5 : 2.4));
      for (let i = 0; i <= q; i++) {
        const x = -X + (2 * X * i) / q;
        s.box(x - 0.08, e * y - 0.08, -0.4, x + 0.08, e * y + 0.08, 1.1, wood, 0.5);
      }
      for (const z of far ? [1] : [0.5, 1.02]) s.box(-X, e * y - 0.05, z - 0.06, X, e * y + 0.05, z + 0.08, wood, 0.6);
    }
  } else {
    // Two deep riveted girders carry the deck between them; the sides are lattice, so the water shows through.
    const n = Math.max(1, Math.round(S / 17)),
      g = S / n,
      H = Math.min(2.3, Math.max(1.3, g / 9)),
      top = o.rail ? H * 0.62 : 1.25,
      z0 = top - H,
      X = S / 2;
    s.box(-X - 0.6, -y + 0.1, -0.34, X + 0.6, y - 0.1, -0.02, iron, 0.3);
    if (o.rail) {
      if (!o.deckOnly)
        line(
          s,
          'track',
          [
            [-X - 3, 0],
            [X + 3, 0],
          ],
          { bed: 0, lod: o.lod, seed: o.seed },
        );
    } else deck(-X - 3, X + 3, y - 0.3);
    for (const e of [-1, 1]) {
      const Y = e * y;
      for (const [a, b] of [
        [z0, z0 + 0.22],
        [top - 0.2, top],
      ])
        s.box(-X - 0.5, Y - 0.2, a, X + 0.5, Y + 0.2, b, iron, 0.5);
      if (far) {
        s.box(-X, Y - 0.04, z0 + 0.2, X, Y + 0.04, top - 0.2, iron, 0.2);
        continue;
      }
      const m = Math.max(4, Math.round(S / H));
      for (let i = 0; i < m; i++) {
        const a = -X + (S * i) / m,
          b = -X + (S * (i + 1)) / m;
        strut(s, [a, Y + 0.07, z0 + 0.15], [b, Y + 0.07, top - 0.15], 0.05, 0.14, iron);
        strut(s, [b, Y - 0.07, z0 + 0.15], [a, Y - 0.07, top - 0.15], 0.05, 0.14, iron);
        s.box(a - 0.07, Y - 0.14, z0 + 0.2, a + 0.07, Y + 0.14, top - 0.2, iron, 0.4);
      }
    }
    for (let i = 1; i < n; i++) {
      const x = -X + i * g,
        z = at(x, 1);
      if (S > 70 || o.piers === 'stone') {
        s.box(x - 0.8, -y - 0.3, z, x + 0.8, y + 0.3, z0 - 0.25, stone, 0.4);
        s.box(x - 0.95, -y - 0.5, z0 - 0.25, x + 0.95, y + 0.5, z0, trim, 0.5);
      } else {
        for (const e of [-0.4, 0.4]) {
          s.cyl(x, e * W, z, 0.5, z0 - 0.1, 0.5, far ? 5 : 10, iron, 0.4);
          if (!far) s.cyl(x, e * W, z0 - 0.45, 0.66, z0 - 0.1, 0.66, 10, iron, 0.5);
        }
        if (!far) {
          strut(s, [x, -0.4 * W, z0 - 0.8], [x, 0.4 * W, -wet + 0.3], 0.1, 0.12, iron);
          strut(s, [x, 0.4 * W, z0 - 0.8], [x, -0.4 * W, -wet + 0.3], 0.1, 0.12, iron);
        }
      }
    }
    for (const e of [-1, 1]) {
      const x0 = e * X,
        x1 = e * (X + 3);
      s.box(Math.min(x0, x1), -y - 0.35, at(x0, 1), Math.max(x0, x1), y + 0.35, z0 - 0.02, stone, 0.4);
      for (const f of [-1, 1]) {
        s.box(
          Math.min(x0 + e * 0.4, x1),
          f * y - 0.4,
          z0 - 0.02,
          Math.max(x0 + e * 0.4, x1),
          f * y + 0.4,
          top + 0.25,
          stone,
          0.5,
        );
        s.box(
          Math.min(x0 + e * 0.3, x1 + e * 0.1),
          f * y - 0.5,
          top + 0.25,
          Math.max(x0 + e * 0.3, x1 + e * 0.1),
          f * y + 0.5,
          top + 0.42,
          trim,
          0.5,
        );
      }
    }
  }
  s.mass(-S / 2, -y, -0.6, S / 2, y, 0.4);
  return s;
}
