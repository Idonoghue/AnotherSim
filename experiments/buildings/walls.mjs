// Two passes over a finished building of any kit: where each wall's roof edge is (for water stains), and graffiti.
import { rng } from './core.mjs';
import { srgb, WET } from './shade.mjs';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

export function roofLines(s, from, massFrom) {
  const M = s.masses.slice(massFrom),
    p = s.pos;
  if (!M.length) return;
  for (let i = from; i < s.n; i++) {
    if (!WET.has(s.mats[s.mat[i]].type)) continue;
    const o = i * 9,
      nz = (p[o + 3] - p[o]) * (p[o + 7] - p[o + 1]) - (p[o + 4] - p[o + 1]) * (p[o + 6] - p[o]),
      nx = (p[o + 4] - p[o + 1]) * (p[o + 8] - p[o + 2]) - (p[o + 5] - p[o + 2]) * (p[o + 7] - p[o + 1]),
      ny = (p[o + 5] - p[o + 2]) * (p[o + 6] - p[o]) - (p[o + 3] - p[o]) * (p[o + 8] - p[o + 2]);
    if (Math.abs(nz) > Math.hypot(nx, ny)) continue;
    const x = (p[o] + p[o + 3] + p[o + 6]) / 3,
      y = (p[o + 1] + p[o + 4] + p[o + 7]) / 3,
      z = Math.max(p[o + 2], p[o + 5], p[o + 8]);
    let top = 0;
    for (const m of M)
      if (
        x > m[0] - 0.7 &&
        x < m[3] + 0.7 &&
        y > m[1] - 0.7 &&
        y < m[4] + 0.7 &&
        z < m[5] + 2 &&
        z > m[2] &&
        (!top || m[5] < top)
      )
        top = m[5];
    s.seed[i] = top;
  }
}

// Graffiti goes where someone can reach a flat, windowless or boarded bit of wall. Every spot has a fixed place and its
// own threshold, so more only adds.
// near: share of lots around that are lived in. Graffiti and dumped rubbish need people, so a district everyone has
// left gets little of either.
// No readable words: scribbled tags, bubble letters and the odd large piece. Cared-for buildings show painted-over
// patches instead.
export function graffiti(s, from, massFrom, st, seed) {
  const age = st.age ?? 0,
    era = st.year ? clamp((st.year - 1968) / 12) : 0,
    near = st.near ?? 1,
    amount = st.tags ?? era * clamp((age - 0.4) * 1.7) * (0.12 + 0.88 * near),
    clean = age < 0.45 ? (st.buff ?? era * 0.3) : 0;
  if (amount <= 0 && clean <= 0) return;
  const r = rng(seed * 577 + 29),
    base = s.t.z,
    M = s.masses.slice(massFrom).filter(m => m[2] < base + 1.5),
    n = s.n,
    p = s.pos,
    faded = Math.min(0.75, (st.ruin || 0) * 0.35),
    t = s.t,
    stop = s.masses.slice(massFrom);
  const paint = hex => s.material({ type: 'plain', c: srgb(hex).map(c => c + (0.2 - c) * faded), age: 0.15, wall: 1 });
  s.t = { r: 0, x: 0, y: 0, z: 0 };
  for (const m of M)
    for (let side = 0; side < 4; side++) {
      const along = side % 2 === 0,
        W = along ? m[3] - m[0] : m[4] - m[1],
        at = (u, v, d) =>
          side === 0
            ? [m[0] + u, m[1] - d, v]
            : side === 1
              ? [m[3] + d, m[1] + u, v]
              : side === 2
                ? [m[3] - u, m[4] + d, v]
                : [m[0] - d, m[4] - u, v],
        uv = (x, y) =>
          side === 0
            ? [x - m[0], m[1] - y]
            : side === 1
              ? [y - m[1], x - m[3]]
              : side === 2
                ? [m[3] - x, y - m[4]]
                : [m[4] - y, m[0] - x];
      let near;
      const K = Math.ceil(W / 1.7);
      for (let i = 0; i < K; i++) {
        const kindRoll = r(),
          q = rng(Math.floor(r() * 1e9) + 1),
          when = 0.04 + 0.96 * r(),
          high = m[5] - base > 7 && q.chance(0.14),
          kind = kindRoll < 0.6 ? 'tag' : kindRoll < 0.88 ? 'throw' : 'piece',
          [w, h] =
            kind === 'tag'
              ? [q.range(1, 2), q.range(0.5, 0.85)]
              : kind === 'throw'
                ? [q.range(2.2, 3.4), q.range(1.1, 1.5)]
                : [q.range(4, 6), q.range(1.7, 2.1)],
          buff = when > amount;
        if (buff && when > clean) continue;
        if (high && (buff || amount < 0.5)) continue;
        const u0 = q.range(0.2, W - w - 0.2),
          v0 = high ? m[5] - q.range(0.2, 0.6) - h : base + q.range(0.35, 0.9);
        if (u0 < 0.1 || u0 + w > W - 0.1) continue;
        near ??= (() => {
          const L = [];
          for (let j = from; j < n; j++) {
            const y = s.mats[s.mat[j]];
            if (y.type === 'leaf') continue;
            const o = j * 9,
              a = uv(p[o], p[o + 1]),
              b = uv(p[o + 3], p[o + 4]),
              c = uv(p[o + 6], p[o + 7]);
            if (Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]) > 0.02 || a[1] < -0.5 || a[1] > 3) continue;
            L.push([a[0], p[o + 2], b[0], p[o + 5], c[0], p[o + 8], a[1], y]);
          }
          return L;
        })();
        let lo = 9,
          hi = -9,
          ok = true;
        for (let a = 0; a <= 4 && ok; a++)
          for (let b = 0; b <= 3 && ok; b++) {
            const U = u0 + (w * (a + 0.02)) / 4.04,
              V = v0 + (h * (b + 0.02)) / 3.04;
            let d = -9,
              k;
            for (const e of near) {
              if (e[6] <= d) continue;
              const f = (e[2] - e[0]) * (V - e[1]) - (e[3] - e[1]) * (U - e[0]),
                g = (e[4] - e[2]) * (V - e[3]) - (e[5] - e[3]) * (U - e[2]),
                l = (e[0] - e[4]) * (V - e[5]) - (e[1] - e[5]) * (U - e[4]);
              if ((f >= 0 && g >= 0 && l >= 0) || (f <= 0 && g <= 0 && l <= 0)) {
                d = e[6];
                k = e[7];
              }
            }
            if (!k || k.type === 'glass' || k.type === 'sign' || k.type === 'lit' || k.core || k.wall) ok = false;
            lo = Math.min(lo, d);
            hi = Math.max(hi, d);
            if (hi - lo > 0.17) ok = false;
          }
        if (!ok) continue;
        const D = hi + 0.025,
          tri = (a, b, c, mt, l) =>
            s.tri(
              at(u0 + a[0], v0 + a[1], D + l * 0.012),
              at(u0 + b[0], v0 + b[1], D + l * 0.012),
              at(u0 + c[0], v0 + c[1], D + l * 0.012),
              mt,
            ),
          poly = (P, mt, l) => {
            for (let j = 1; j < P.length - 1; j++) tri(P[0], P[j], P[j + 1], mt, l);
          },
          box = (a, b, c, d) =>
            near.push(
              [u0 + a, v0 + b, u0 + c, v0 + b, u0 + c, v0 + d, D, { wall: 1 }],
              [u0 + a, v0 + b, u0 + c, v0 + d, u0 + a, v0 + d, D, { wall: 1 }],
            );
        box(-0.1, -0.1, w + 0.1, h + 0.1);
        const line = (P, k, mt, l) => {
          for (let j = 0; j < P.length - 1; j++) {
            const [a, b] = P[j],
              [c, d] = P[j + 1],
              e = Math.hypot(c - a, d - b) || 1,
              x = (-(d - b) / e) * k,
              y = ((c - a) / e) * k;
            tri([a - x, b - y], [c - x, d - y], [c + x, d + y], mt, l);
            tri([a - x, b - y], [c + x, d + y], [a + x, b + y], mt, l);
          }
        };
        if (buff) {
          const c = paint(q.pick([0x8c8478, 0x9c9488, 0x7c6c60, 0xa89c8c]));
          poly(
            [
              [0, 0],
              [w, q.range(-0.1, 0.1)],
              [w, h],
              [0, h * q.range(0.85, 1)],
            ],
            c,
            0,
          );
          continue;
        }
        if (kind === 'tag') {
          const c = paint(q.pick([0x141414, 0x141414, 0x1c2c6c, 0x7c1c1c, 0xd8d8d8, 0x1c4c34])),
            N = Math.round(w * 5),
            P = [];
          for (let j = 0; j <= N; j++)
            P.push([w * (j / N) + q.range(-0.08, 0.08), h * (j % 2 ? q.range(0.55, 1) : q.range(0, 0.4))]);
          line(P, 0.055, c, 0);
          if (q.chance(0.6))
            line(
              [
                [0, -0.05],
                [w * 0.5, 0.06],
                [w * 1.02, -0.02],
              ],
              0.05,
              c,
              0,
            );
          continue;
        }
        const dark = paint(0x101014),
          big = kind === 'piece',
          fill = paint(
            q.pick(
              big
                ? [0xc83c78, 0x2c78c0, 0xe08c28, 0x5ca83c, 0x7c4cb0]
                : [0xc8ccd0, 0xd8d4c8, 0x4c8cc8, 0xd86c9c, 0xd8b43c],
            ),
          ),
          lite = paint(q.pick([0xf0e8d8, 0xf0d848, 0x90d8e8])),
          N = big ? 5 : q.int(3, 4),
          cw = w / N;
        if (big) {
          const bg = paint(q.pick([0x30406c, 0x4c2c5c, 0x24504c]));
          const P = [];
          for (let j = 0; j < 18; j++) {
            const a = (j / 18) * 6.2832;
            P.push([
              w / 2 + Math.cos(a) * w * 0.5 * q.range(0.94, 1.04),
              h / 2 + Math.sin(a) * h * 0.5 * q.range(0.88, 1.06),
            ]);
          }
          poly(P, bg, 0);
        }
        for (let j = 0; j < N; j++) {
          const cx = cw * (j + 0.5),
            cy = h * (0.5 + q.range(-0.07, 0.07)),
            rx = cw * (big ? 0.5 : 0.58),
            ry = h * (big ? 0.36 : 0.47),
            sh = q.range(-0.15, 0.15),
            sq = big ? 0.45 : 0.8,
            P = k =>
              Array.from({ length: 12 }, (_, e) => {
                const a = (e / 12) * 6.2832,
                  c = Math.cos(a),
                  n = Math.sin(a),
                  y = Math.sign(n) * Math.abs(n) ** sq * (ry + k);
                return [cx + Math.sign(c) * Math.abs(c) ** sq * (rx + k) + y * sh, cy + y];
              });
          poly(P(0.09), dark, 1 + j * 0.01);
          poly(P(-0.02), fill, 2 + j * 0.01);
          const ang = q.chance(0.5);
          line(
            ang
              ? [
                  [cx - rx * 0.1, cy - ry * 0.45],
                  [cx + rx * 0.05, cy + ry * 0.4],
                ]
              : [
                  [cx - rx * 0.4, cy + ry * 0.1],
                  [cx + rx * 0.4, cy - ry * 0.05],
                ],
            0.07,
            dark,
            3,
          );
          line(
            [
              [cx - rx * 0.45, cy + ry * 0.6],
              [cx + rx * 0.15, cy + ry * 0.72],
            ],
            0.05,
            lite,
            3,
          );
        }
      }
    }
  s.t = t;
}

// Dumped rubbish in heaps on flat roofs and open ground. Same signal as graffiti: neglected, but people are still
// around.
export function litter(s, from, massFrom, st, seed, W, D) {
  const age = st.age ?? 0,
    amount = st.trash ?? (st.near === undefined ? 0 : st.near ** 0.6 * clamp((age - 0.45) * 2.4));
  if (amount <= 0) return;
  const r = rng(seed * 691 + 47),
    t = s.t,
    base = t.z,
    p = s.pos,
    n = s.n,
    roofs = [],
    over = [];
  let area = 0;
  for (let i = from; i < n; i++) {
    const y = s.mats[s.mat[i]];
    if (y.type === 'leaf') continue;
    const o = i * 9,
      z0 = Math.min(p[o + 2], p[o + 5], p[o + 8]),
      z1 = Math.max(p[o + 2], p[o + 5], p[o + 8]),
      a = Math.abs((p[o + 3] - p[o]) * (p[o + 7] - p[o + 1]) - (p[o + 4] - p[o + 1]) * (p[o + 6] - p[o])) / 2;
    if (a < 0.02) continue;
    over.push([
      Math.min(p[o], p[o + 3], p[o + 6]),
      Math.min(p[o + 1], p[o + 4], p[o + 7]),
      Math.max(p[o], p[o + 3], p[o + 6]),
      Math.max(p[o + 1], p[o + 4], p[o + 7]),
      z1,
    ]);
    if (y.type === 'tar' && z1 - z0 < 0.01 && z0 - base > 2.4 && a > 9) {
      roofs.push([o, a]);
      area += a;
    }
  }
  const M = (type, hex, x) =>
      s.material({ type, c: srgb(hex).map((c, i) => c + ([0.13, 0.11, 0.09][i] - c) * 0.38), age: 0.35, ...x }),
    bag = [M('plain', 0x18181c), M('plain', 0xd8d8d4), M('plain', 0x2c4c3c)],
    card = M('plain', 0x9c7c54),
    cloth = M('plain', 0xc8c0b0),
    rust = M('plain', 0x7c4830),
    dark = M('plain', 0x1c1c1c),
    wood = M('wood', 0x7c6448),
    tarp = M('plain', 0x3468a0),
    sofa = M('plain', r.pick([0x7c4438, 0x4c6458, 0x8c7848]));
  s.t = { r: 0, x: 0, y: 0, z: 0 };
  const inTri = (o, x, y) => {
      const e = (a, b) =>
          (p[o + b * 3] - p[o + a * 3]) * (y - p[o + a * 3 + 1]) -
          (p[o + b * 3 + 1] - p[o + a * 3 + 1]) * (x - p[o + a * 3]),
        f = e(0, 1),
        g = e(1, 2),
        h = e(2, 0);
      return (f >= 0 && g >= 0 && h >= 0) || (f <= 0 && g <= 0 && h <= 0);
    },
    on = (x, y, z, l) =>
      [
        [-l, -l],
        [l, -l],
        [l, l],
        [-l, l],
      ].every(([u, v]) => roofs.some(([o]) => Math.abs(p[o + 2] + 0.03 - z) < 0.02 && inTri(o, x + u, y + v))),
    clear = (x, y, z) =>
      !over.some(b => x > b[0] - 0.2 && x < b[2] + 0.2 && y > b[1] - 0.2 && y < b[3] + 0.2 && b[4] > z + 0.12);
  const paper = M('plain', 0xe0dcd0),
    grime = M('tar', 0x34302c),
    heap = (q, X, Y, z, R, N, roof) => {
      if (roof)
        for (let i = 0; i < 9; i++) {
          const a = q() * 6.2832,
            d = R * 1.5 * Math.sqrt(q()),
            x = X + Math.cos(a) * d,
            y = Y + Math.sin(a) * d,
            l = i < 3 ? q.range(0.5, 1.1) : q.range(0.12, 0.3),
            c = q();
          if (
            [
              [-l, -l],
              [l, l],
              [-l, l],
              [l, -l],
            ].every(([u, v]) => clear(x + u, y + v, z)) &&
            on(x, y, z, l)
          )
            s.quad(
              [x - l, y - l * 0.7, z + 0.03 + i * 0.002],
              [x + l, y - l, z + 0.03 + i * 0.002],
              [x + l * 0.8, y + l, z + 0.03 + i * 0.002],
              [x - l, y + l * 0.8, z + 0.03 + i * 0.002],
              i < 3 ? grime : c < 0.6 ? paper : card,
              c,
            );
        }
      for (let i = 0; i < N; i++) {
        const a = q() * 6.2832,
          d = R * Math.sqrt(q()),
          x = X + Math.cos(a) * d,
          y = Y + Math.sin(a) * d,
          k = q(),
          c = q(),
          w = q.range(0.8, 1.25),
          turn = q.chance(0.5);
        if (!clear(x, y, z) || (roof && !on(x, y, z, 0.4))) continue;
        const box = (l, b, h, m, dz = 0) =>
          turn
            ? s.box(x - b * w, y - l * w, z + dz, x + b * w, y + l * w, z + dz + h * w, m, c)
            : s.box(x - l * w, y - b * w, z + dz, x + l * w, y + b * w, z + dz + h * w, m, c);
        if (k < 0.42) {
          const m = bag[c < 0.55 ? 0 : c < 0.85 ? 1 : 2];
          s.cyl(x, y, z, 0.34 * w, z + 0.3 * w, 0.3 * w, 6, m);
          s.cyl(x, y, z + 0.3 * w, 0.3 * w, z + 0.55 * w, 0.06, 6, m);
        } else if (k < 0.62) box(0.32, 0.25, 0.36, card);
        else if (k < 0.7) box(0.95, 0.6, 0.2, cloth);
        else if (k < 0.78) {
          s.cyl(x, y, z, 0.36, z + 0.22, 0.36, 8, dark);
        } else if (k < 0.9) box(q.range(0.7, 1.3), 0.1, 0.08, wood, 0.02 + 0.1 * c);
        else if (k < 0.94) {
          box(0.9, 0.4, 0.4, sofa);
          box(0.9, 0.12, 0.8, sofa, 0.02);
        } else if (k < 0.97) box(0.35, 0.35, 0.8, rust);
        else box(0.8, 0.6, 0.05, tarp, 0.04);
      }
    };
  // Roof heaps, then dumping on the ground beside the building and in the back lot.
  const K = Math.min(26, Math.ceil(area / 17));
  for (let i = 0; i < K; i++) {
    const when = (i + r()) / K,
      pick = r() * area,
      u = r(),
      v = r(),
      q = r.fork();
    let t0 = pick,
      T = roofs[0];
    for (const e of roofs)
      if ((t0 -= e[1]) <= 0) {
        T = e;
        break;
      }
    if (when > amount || !T) continue;
    const o = T[0],
      [a, b] = u + v > 1 ? [1 - u, 1 - v] : [u, v];
    heap(
      q,
      p[o] + (p[o + 3] - p[o]) * a + (p[o + 6] - p[o]) * b,
      p[o + 1] + (p[o + 4] - p[o + 1]) * a + (p[o + 7] - p[o + 1]) * b,
      p[o + 2] + 0.03,
      q.range(1, 2.4),
      q.int(12, 30),
      1,
    );
  }
  const G = Math.ceil((W * D) / 70);
  for (let i = 0; i < G; i++) {
    const when = 0.1 + 0.9 * r(),
      x = r.range(1, W - 1),
      y = r.range(0.6, D - 1),
      q = r.fork();
    if (when > amount) continue;
    s.t = t;
    const [X, Y] = s.xf(x, y, 0);
    s.t = { r: 0, x: 0, y: 0, z: 0 };
    heap(q, X, Y, base + 0.05, q.range(0.6, 1.4), q.int(4, 10));
  }
  s.t = t;
}
