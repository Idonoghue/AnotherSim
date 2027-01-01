// Things drawn along a line on real ground: hedges, field walls, fences, railings, railway track. Each has a near
// version and a light one, because the region has over 100 km of them.
// line(s, kind, pts, o) draws into a Scene, in the frame pts are in. Browser-safe; the same line, seed and month always
// give the same triangles. README.md has the signature.
import { Scene, rng } from '../../buildings/core.mjs';
import { srgb, noise } from '../../buildings/shade.mjs';
import { leafSeed, KIN, SOLID } from '../../buildings/leaf.mjs';
import { card } from '../../buildings/greenery.mjs';
import { atan2, cos, hypot, sin } from '../core/sums.mjs';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
// The renderers strengthen colours, so paint, hides and leaves are mixed towards a warm grey first.
export const dull = (hex, k = 0.42) => {
  const q = srgb(hex),
    l = 0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2];
  return q.map((v, i) => v + (l * [1.08, 1, 0.7][i] - v) * k);
};
export const lengthOf = p => p.reduce((l, q, i) => (i ? l + dist(q, p[i - 1]) : 0), 0);
// The point s metres along a line, and which way the line runs there.
export function along(p, s) {
  let i = 1;
  while (i < p.length - 1 && s > dist(p[i], p[i - 1])) ((s -= dist(p[i], p[i - 1])), i++);
  const a = p[i - 1],
    b = p[i],
    l = dist(a, b) || 1,
    t = s / l;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, atan2(b[1] - a[1], b[0] - a[0])];
}
export function part(p, from, to) {
  const o = [along(p, from).slice(0, 2)];
  let s = 0;
  for (let i = 1; i < p.length; i++) {
    s += dist(p[i], p[i - 1]);
    if (s > from + 0.01 && s < to - 0.01) o.push([p[i][0], p[i][1]]);
  }
  o.push(along(p, to).slice(0, 2));
  return o;
}
// Put a finished model into another scene, turned by any angle. Scene.push only knows quarter turns.
export function stamp(s, m, x, y, z = 0, a = 0) {
  const c = cos(a),
    n = sin(a),
    M = m.mats.map(q =>
      s.material({
        ...q,
        ...(q.spot
          ? { spot: [x + q.spot[0] * c - q.spot[1] * n, y + q.spot[0] * n + q.spot[1] * c, z + q.spot[2]] }
          : {}),
        ...(q.dir != null ? { dir: q.dir + a } : {}),
        ...(q.axis ? { axis: [q.axis[0] * c - q.axis[1] * n, q.axis[0] * n + q.axis[1] * c, q.axis[2]] } : {}),
      }),
    ),
    P = m.pos,
    at = i => [x + P[i] * c - P[i + 1] * n, y + P[i] * n + P[i + 1] * c, z + P[i + 2]];
  for (let k = 0; k < m.n; k++) s.tri(at(k * 9), at(k * 9 + 3), at(k * 9 + 6), M[m.mat[k]], m.seed[k]);
  return s;
}

// Stations every step metres, each with the ground's height and a mitred normal pointing left.
function stations(p, step, h) {
  const q = [];
  for (let i = 1; i < p.length; i++) {
    const l = dist(p[i], p[i - 1]),
      n = Math.max(1, Math.round(l / step));
    if (l < 0.01) continue;
    for (let k = 0; k < n; k++)
      q.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n]);
  }
  q.push([p.at(-1)[0], p.at(-1)[1]]);
  const dir = (a, b) => {
      const l = dist(a, b) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    },
    shut = q.length > 3 && dist(q[0], q.at(-1)) < 0.02;
  let s = 0;
  return q.map((v, i) => {
    if (i) s += dist(v, q[i - 1]);
    const a = i ? dir(q[i - 1], v) : shut ? dir(q.at(-2), v) : dir(v, q[1]),
      b = i < q.length - 1 ? dir(v, q[i + 1]) : shut ? dir(v, q[1]) : a,
      x = a[0] + b[0],
      y = a[1] + b[1],
      l = hypot(x, y) || 1,
      k = 1 / Math.max(0.5, (x * a[0] + y * a[1]) / l);
    return { x: v[0], y: v[1], z: h(v[0], v[1]), nx: (-y / l) * k, ny: (x / l) * k, tx: x / l, ty: y / l, s };
  });
}
const off = (q, d, z) => [q.x + q.nx * d, q.y + q.ny * d, q.z + z];
// Sweep a cross-section along the stations. shape(q, i) -> [[across, up], ...], the same number each time.
function sweep(s, S, shape, mat, seed = () => 0, cap = true) {
  let was = null;
  S.forEach((q, i) => {
    const P = shape(q, i).map(([d, z]) => off(q, d, z));
    if (was)
      for (let k = 1; k < P.length; k++)
        s.quad2(was[k - 1], P[k - 1], P[k], was[k], Array.isArray(mat) ? mat[k - 1] : mat, seed(i, k));
    if (cap && (i === 0 || i === S.length - 1))
      for (let k = 2; k < P.length; k++) s.tri(P[0], P[k - 1], P[k], Array.isArray(mat) ? mat[0] : mat, seed(i, 0));
    was = P;
  });
}
// A post: a square stick standing at a station.
function post(s, q, d, w, z0, z1, mat, light) {
  const c = off(q, d, 0),
    ux = (q.tx * w) / 2,
    uy = (q.ty * w) / 2,
    C = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => [c[0] + ux * i - uy * j, c[1] + uy * i + ux * j]);
  const f = (a, b) => s.quad2([...a, c[2] + z0], [...b, c[2] + z0], [...b, c[2] + z1], [...a, c[2] + z1], mat, 0.3);
  if (light) return f(C[0], C[2]);
  for (let i = 0; i < 4; i++) f(C[i], C[(i + 1) & 3]);
  s.quad2(...C.map(p => [...p, c[2] + z1]), mat, 0.5);
}
// A bar: a front, a top and, close to, a back.
const bar = (s, S, d, z, w, t, mat, seed = 0.3) =>
  sweep(
    s,
    S,
    () => [
      [d - t / 2, z - w / 2],
      [d - t / 2, z + w / 2],
      [d + t / 2, z + w / 2],
    ],
    mat,
    () => seed,
    false,
  );

export const LINES = {
  // Laid or grown hedge. o.H height, o.wild 0 (just laid) to 1 (let go), o.trees metres between hedgerow trees.
  hedge(s, S, o, r) {
    // the same model all the year: leaves, twigs, may and haws each know their season (leafSeed)
    const far = o.lod > 0,
      H0 = o.H ?? 1.45 + 0.9 * (o.wild ?? 0.3),
      wild = o.wild ?? 0.3,
      dry = KIN.indexOf('hedge'),
      M = (h, x = {}) => s.material({ type: 'leaf', c: dull(h, 0.2), age: 0, dry, ...x }),
      core = M(0x46562c),
      leaf = M(0x5b7034),
      leaf2 = M(0x52662e),
      twig = M(0x6a5a46, { dry: 0 }),
      may = M(0xe2dece, { dry: 0 }),
      haw = M(0x8c3424, { dry: 0 }),
      k = q => 0.72 + 0.56 * noise(q.x * 0.21, q.y * 0.21, 87),
      w = q => 0.8 + 0.5 * noise(q.x * 0.33, q.y * 0.33, 88),
      side = (q, d, up) => {
        const l = hypot(d, up) || 1;
        return [(q.nx * d) / l, (q.ny * d) / l, up / l];
      };
    sweep(
      s,
      S,
      q => {
        const H = H0 * k(q) - 0.2,
          W = w(q) * 0.62;
        return [
          [-0.6 * W, -0.3],
          [-0.68 * W, H * 0.55],
          [-0.3 * W, H],
          [0.3 * W, H],
          [0.68 * W, H * 0.55],
          [0.6 * W, -0.3],
        ];
      },
      core,
      (i, j) =>
        leafSeed(0.14, side(S[i], [0, -1, -0.8, 0, 0.8, 1][j] || 0, [1, 0.2, 0.7, 1, 0.7, 0.2][j] ?? 1), 'leaf') -
        SOLID,
    ); // the dark heart of it goes with the leaves: a bare hedge can be seen through
    const e = far ? 0.8 : 0.34 + 0.1 * wild,
      n = Math.round(S.at(-1).s * (far ? 3.4 : (o.leaves ?? 30) * Math.max(1, H0 / 1.8) * 0.5));
    /* from far off fewer and bigger cards, never a bar */ let i = 1;
    for (let j = 0; j < n; j++) {
      const t = (S.at(-1).s * (j + r())) / n;
      while (i < S.length - 1 && S[i].s < t) i++;
      const a = S[i - 1],
        b = S[i],
        f = (t - a.s) / (b.s - a.s || 1),
        q = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, nx: b.nx, ny: b.ny },
        H = H0 * k(q),
        W = w(q),
        v = r(),
        top = v > 0.5,
        d = top ? r.range(-0.4, 0.4) * W : (v < 0.25 ? -1 : 1) * W * r.range(0.42, 0.62),
        up = top ? H * r.range(0.88, 0.98 + 0.14 * wild) : H * r.range(0.2, 0.82),
        c = off(q, d, up),
        z = r(),
        way = side(q, d, top ? 1 : 0.25),
        m = top ? r.range(0.5, 0.72) : r.range(0.2, 0.42) * (0.6 + (0.5 * up) / H);
      if (z < 0.34) {
        card(s, r, c, side(q, r.range(-1, 1), r.range(-0.4, 0.4)), e * 1.3, twig, leafSeed(m, way, 'twig'), {
          tip: 0.5,
          along: [0, 0, -1],
        });
        continue;
      }
      card(
        s,
        r,
        c,
        way,
        e * r.range(0.8, 1.15) * (z > 0.86 ? 0.7 : 1),
        z > 0.92 ? may : z > 0.86 ? haw : z > 0.6 ? leaf : leaf2,
        leafSeed(z > 0.92 ? 0.85 : m, way, z > 0.92 ? 'may' : z > 0.86 ? 'berry' : 'leaf'),
        { tip: 0.4 },
      );
    }
  },
  // Dry stone, wider at the foot, with a row of cope stones on edge.
  stone(s, S, o, r) {
    const H = o.H ?? 1.3,
      c = srgb(o.hex ?? r.pick([0x8c857a, 0x857b6c, 0x94897a])),
      M = s.material({ type: 'cobbles', c, age: 0.5 }),
      T = s.material({ type: 'plain', c: c.map(v => v * 0.92), age: 0.6, skin: 4 }),
      sag = q => H * (0.94 + 0.1 * noise(q.x * 0.3, q.y * 0.3, 87)),
      far = o.lod > 0;
    sweep(
      s,
      S,
      q => {
        const h = sag(q);
        return [
          [-0.36, -0.35],
          [-0.21, h],
          [0.21, h],
          [0.36, -0.35],
        ];
      },
      far ? [M, T, M] : M,
      () => 0.4,
    );
    if (far) return;
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1],
        b = S[i],
        L = b.s - a.s,
        n = Math.max(1, Math.round(L / 0.5));
      for (let j = 0; j < n; j++) {
        const g = f => ({
            x: a.x + (b.x - a.x) * f,
            y: a.y + (b.y - a.y) * f,
            z: a.z + (b.z - a.z) * f + sag(a) + (sag(b) - sag(a)) * f,
            nx: b.nx,
            ny: b.ny,
          }),
          p = g((j + 0.06) / n),
          q = g((j + 0.94) / n),
          h = r.range(0.13, 0.25),
          sd = r();
        for (const [u, v] of [
          [
            [-0.23, -0.02],
            [-0.17, h],
          ],
          [
            [-0.17, h],
            [0.17, h],
          ],
          [
            [0.17, h],
            [0.23, -0.02],
          ],
        ])
          s.quad2(off(p, ...u), off(q, ...u), off(q, ...v), off(p, ...v), T, sd);
      }
    }
  },
  // Brick boundary wall with a coping and, close to, piers.
  brick(s, S, o, r) {
    const H = o.H ?? 1.9,
      M = s.material({ type: 'brick', c: srgb(o.hex ?? r.pick([0x7c5446, 0x705046, 0x84594a])), age: 0.5 }),
      T = s.material({ type: 'stone', c: srgb(0x9c9284), age: 0.5 }),
      far = o.lod > 0;
    sweep(
      s,
      S,
      () => [
        [-0.12, -0.35],
        [-0.12, H],
        [0.12, H],
        [0.12, -0.35],
      ],
      far ? [M, T, M] : M,
    );
    if (far) return;
    sweep(
      s,
      S,
      () => [
        [-0.2, H],
        [-0.2, H + 0.1],
        [0, H + 0.17],
        [0.2, H + 0.1],
        [0.2, H],
      ],
      T,
    );
    for (const q of S) if (Math.round(q.s / (o.step ?? 2.5)) % 2 === 0) post(s, q, 0, 0.4, -0.3, H + 0.02, M);
  },
  // Split oak posts and rails.
  rails(s, S, o, r) {
    const H = o.H ?? 1.15,
      M = s.material({ type: 'wood', c: srgb(o.hex ?? 0x7a6e5c), age: 0.6 }),
      far = o.lod > 0;
    if (far) {
      for (const z of [H * 0.5, H * 0.88])
        sweep(
          s,
          S,
          () => [
            [0, z - 0.1],
            [0, z + 0.1],
          ],
          M,
          () => 0.4,
          false,
        );
      for (const q of S) post(s, q, 0, 0.22, -0.2, H, M, true);
      return;
    }
    for (const z of [0.36, 0.68, 0.94]) bar(s, S, 0.05, H * z + r.range(-0.02, 0.02), 0.1, 0.07, M, r());
    for (const q of S) post(s, q, 0, 0.15, -0.3, H + 0.06, M);
  },
  // Sawn pales on two rails, for cottages and railways. o.hex paints them.
  pales(s, S, o, r) {
    const H = o.H ?? 1.1,
      M = s.material({ type: 'wood', c: srgb(o.hex ?? 0x8c8270), age: 0.5 }),
      far = o.lod > 0;
    if (far)
      return sweep(
        s,
        S,
        () => [
          [0, -0.1],
          [0, H * 0.96],
        ],
        M,
        () => 0.3,
        false,
      );
    for (const z of [0.28, 0.78]) bar(s, S, 0.04, H * z, 0.09, 0.06, M, 0.2);
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1],
        b = S[i],
        n = Math.round((b.s - a.s) / 0.17);
      for (let j = 0; j < n; j++) {
        const g = f => ({
            x: a.x + (b.x - a.x) * f,
            y: a.y + (b.y - a.y) * f,
            z: a.z + (b.z - a.z) * f,
            nx: b.nx,
            ny: b.ny,
          }),
          p = g((j + 0.2) / n),
          q = g((j + 0.8) / n);
        s.quad2(off(p, 0, 0.05), off(q, 0, 0.05), off(q, 0, H), off(p, 0, H), M, r());
      }
    }
    for (const q of S) post(s, q, 0.08, 0.12, -0.3, H * 0.95, M);
  },
  // Wrought iron on a stone kerb, for churches, schools and better houses.
  iron(s, S, o) {
    const H = o.H ?? 1.3,
      M = s.material({ type: 'plain', c: srgb(o.hex ?? 0x2c3230), age: 0.3 }),
      K = s.material({ type: 'stone', c: srgb(0x9c9284), age: 0.5 }),
      far = o.lod > 0;
    sweep(
      s,
      S,
      () => [
        [-0.15, -0.3],
        [-0.15, 0.22],
        [0.15, 0.22],
        [0.15, -0.3],
      ],
      K,
    );
    if (far) {
      sweep(
        s,
        S,
        () => [
          [0, H - 0.1],
          [0, H + 0.02],
        ],
        M,
        () => 0,
        false,
      );
      for (const q of S) post(s, q, 0, 0.16, 0.2, H, M, true);
      return;
    }
    for (const z of [0.36, H - 0.12]) bar(s, S, 0.02, z, 0.05, 0.04, M);
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1],
        b = S[i],
        n = Math.round((b.s - a.s) / 0.2);
      for (let j = 0; j < n; j++) {
        const f = (j + 0.5) / n,
          e = 0.028 / (b.s - a.s),
          g = f => ({
            x: a.x + (b.x - a.x) * f,
            y: a.y + (b.y - a.y) * f,
            z: a.z + (b.z - a.z) * f,
            nx: b.nx,
            ny: b.ny,
          }),
          p = g(f - e),
          q = g(f + e);
        s.quad2(off(p, 0, 0.2), off(q, 0, 0.2), off(q, 0, H + 0.06), off(p, 0, H + 0.06), M);
      }
    }
    for (const q of S) post(s, q, 0, 0.1, 0.1, H + 0.16, M);
  },
  // Posts and strained wire: cheap, new, and on the hill farms by 1904.
  wire(s, S, o) {
    const H = o.H ?? 1.1,
      M = s.material({ type: 'wood', c: srgb(0x6c6252), age: 0.6 }),
      W = s.material({ type: 'plain', c: srgb(0x6e6e6c), age: 0.3 }),
      far = o.lod > 0;
    for (const q of S) post(s, q, 0, far ? 0.2 : 0.12, -0.3, H, M, far);
    if (!far)
      for (const z of [0.35, 0.65, 0.95])
        sweep(
          s,
          S,
          () => [
            [0.07, H * z - 0.012],
            [0.07, H * z + 0.012],
          ],
          W,
          () => 0,
          false,
        );
  },
  // Railway on stone ballast: standard gauge, chaired rails. o.bed 0 leaves the ballast out, for track set in a yard or
  // on a bridge; o.lines 2 lays a second line 3.4 m to the left.
  track(s, S, o, r) {
    const far = o.lod > 0,
      B = s.material({ type: 'macadam', c: srgb(o.ballast ?? 0x6c655c), age: 0.4 }),
      C = s.material({ type: 'cinder', c: srgb(0x4c4844), age: 0.3 }),
      W = s.material({ type: 'wood', c: srgb(0x4a4036), age: 0.5 }),
      R = s.material({ type: 'plain', c: srgb(0x8c8680), age: 0.1 }),
      N = o.lines ?? 1,
      wide = (N - 1) * 3.4,
      bed = o.bed ?? 1,
      z0 = bed ? 0.34 : 0.02;
    if (bed)
      far
        ? sweep(
            s,
            S,
            () => [
              [-2.3, -0.3],
              [-1.55, 0.3],
              [1.55 + wide, 0.3],
              [2.3 + wide, -0.3],
            ],
            B,
            () => 0.3,
            false,
          )
        : sweep(
            s,
            S,
            () => [
              [-2.9, -0.25],
              [-2.3, 0.06],
              [-1.55, 0.3],
              [1.55 + wide, 0.3],
              [2.3 + wide, 0.06],
              [2.9 + wide, -0.25],
            ],
            [C, B, B, B, C],
            () => 0.3,
            false,
          );
    for (let l = 0; l < N; l++) {
      const d = l * 3.4;
      for (const e of [-0.75, 0.75])
        far
          ? sweep(
              s,
              S,
              () => [
                [d + e - 0.08, z0 + 0.12],
                [d + e + 0.08, z0 + 0.12],
              ],
              R,
              () => 0,
              false,
            )
          : sweep(
              s,
              S,
              () => [
                [d + e - 0.04, z0],
                [d + e - 0.04, z0 + 0.15],
                [d + e + 0.04, z0 + 0.15],
                [d + e + 0.04, z0],
              ],
              R,
              () => 0,
              false,
            );
      if (!far)
        for (let i = 1; i < S.length; i++) {
          const a = S[i - 1],
            b = S[i],
            n = Math.max(1, Math.round((b.s - a.s) / 0.8));
          for (let j = 0; j < n; j++) {
            const m = f => ({
                x: a.x + (b.x - a.x) * f,
                y: a.y + (b.y - a.y) * f,
                z: a.z + (b.z - a.z) * f,
                nx: a.nx + (b.nx - a.nx) * f,
                ny: a.ny + (b.ny - a.ny) * f,
              }),
              u = 0.125 / (b.s - a.s),
              p = m((j + 0.5) / n - u),
              q = m((j + 0.5) / n + u),
              e = r.range(-0.04, 0.04);
            s.quad2(
              off(p, d - 1.3 + e, z0 + 0.015),
              off(q, d - 1.3 + e, z0 + 0.015),
              off(q, d + 1.3 + e, z0 + 0.015),
              off(p, d + 1.3 + e, z0 + 0.015),
              W,
              r(),
            );
          }
        }
    }
  },
};
const STEP = {
  hedge: [1.6, 7],
  stone: [2, 7],
  brick: [2.5, 7],
  rails: [2.4, 6],
  pales: [2.4, 7],
  iron: [2.4, 6],
  wire: [3, 8],
  track: [3, 9],
};
// s: a Scene to draw into, or null for a new one. o: { h(x, y) ground, seed, lod 0 near or 1 light, month, H, gaps:
// [[from, to] metres along], step, ...what the kind takes }. Returns { s, length, tris, trees: [[x, y, z]] }.
export function line(s, kind, pts, o = {}) {
  const K = LINES[kind];
  if (!K) throw Error(`no line called ${kind}`);
  s ||= new Scene();
  const L = lengthOf(pts),
    h = o.h || (() => 0),
    r = rng((o.seed || 1) * 31 + 7),
    n0 = s.n,
    lod = o.lod ? 1 : 0,
    step = o.step ?? STEP[kind][lod],
    runs = [];
  let at = 0;
  for (const [a, b] of (o.gaps || [])
    .map(g => [Math.max(0, g[0]), Math.min(L, g[1])])
    .filter(g => g[1] > g[0])
    .sort((a, b) => a[0] - b[0])) {
    if (a > at + 0.3) runs.push([at, a]);
    at = Math.max(at, b);
  }
  if (L > at + 0.3) runs.push([at, L]);
  for (const [a, b] of runs) {
    const S = stations(a === 0 && b === L ? pts : part(pts, a, b), step, h);
    K(s, S, { ...o, lod, step }, r);
  }
  const trees = [],
    every = o.trees || 0;
  if (every) {
    const g = rng((o.seed || 1) * 77 + 3);
    for (let d = g() * every; d < L; d += every * g.range(0.5, 1.5))
      if (runs.some(([a, b]) => d > a + 2 && d < b - 2)) {
        const [x, y] = along(pts, d);
        trees.push([x, y, h(x, y)]);
      }
  }
  return { s, length: L, tris: s.n - n0, trees };
}
