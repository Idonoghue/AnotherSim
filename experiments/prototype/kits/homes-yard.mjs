// The rest of the plot: ground, paths, fences, gardens, sheds, privies, washing, water butts, and what neglect does to
// them.
// Every piece has its own year (years.mjs): until then it isn't there, or it is small. y.when holds the years
// [earliest, latest] by kind; `when` and `span` (years to full size) in a call's options go before it.
import { stacks } from './stacks.mjs';
import { srgb, faces, flat, ledge, slab, clamp, HEX } from './homes-parts.mjs';
import { garden, shrub, fir, card } from '../../buildings/greenery.mjs';
import { leafSeed, SOLID, KIN } from '../../buildings/leaf.mjs';
import { TYPES } from '../../buildings/glsl.mjs';
import { Years, note, drop, upTo, shrink, odds, building, risen, warp } from './years.mjs';
const G = (s, type, hex, x = {}) => s.material({ type, c: srgb(hex), age: 0.25, ...x });
// One of Look's newer materials if it is there, or the nearest old one.
export const stuff = (name, old) => (TYPES.includes(name) ? name : old);
// a slow, uneven wave, -1 to 1
const bend = (u, k) => Math.sin(u * 0.83 + k) * 0.6 + Math.sin(u * 2.17 + k * 1.7) * 0.4;
export const sheet = (s, x0, y0, x1, y1, z, mat) => s.quad2([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], mat);
export const LEAVE = { washing: 0, hens: 0 }; // set to 1 if something else draws them
// Years, for a cottage. The larger kits hand yard() their own.
export const WHEN = {
  front: [2, 8],
  side: [2.5, 9],
  hedge: [0.8, 4],
  rough: [0.3, 1.5],
  shed: [1.6, 7],
  beds: [0.12, 0.8],
  flowers: [0.8, 5],
  bush: [2, 9],
  tree: [1.2, 6],
  conifer: [2, 8],
  washing: [0.08, 0.5],
  butt: [0.25, 1.6],
  logs: [0.15, 1],
  hens: [0.8, 5],
  barrow: [0.4, 3],
  barrel: [0.5, 4],
};
const SPAN = { hedge: 13, bush: 7, tree: 17, conifer: 22, flowers: 2.5, beds: 2.6 };
// Has it come? 0 not yet, 1 full size. y0.from: nothing before that year (hens before there is a coop).
const come = (y0, kind, o, soft, ...at) => {
  const T = y0.T,
    w = o?.when ?? y0.when[kind];
  return !T || !w
    ? 1
    : T.part(o?.at0 ?? Math.max(y0.from ?? -99, T.when(w, kind, ...at)), o?.span ?? y0.span[kind] ?? 0, soft);
};
const mix = (a, b, t) => a + (b - a) * t;
// Materials shared by one plot.
export function yard(s, r, st, o = {}) {
  const lawn = r.pick([0x46603a, 0x4c6638, 0x506434]),
    w = st.wild,
    leaf = hex => s.material({ type: 'leaf', c: srgb(hex), age: 0 }),
    y = {
      T: st.years,
      when: { ...WHEN, ...o.when },
      span: { ...SPAN, ...o.span },
      r: r.fork(),
      st,
      grass: G(s, 'grass', w >= 1 ? 0x5a5c38 : (o.lawn ?? lawn), { dry: w ? 0.3 + 0.4 * w : 0 }),
      soil: G(s, 'dirt', w >= 1 ? 0x54502f : 0x54432f),
      path: G(s, o.path ?? 'dirt', o.pathHex ?? (w >= 1 ? 0x6c6244 : 0x857658)),
      rows: G(s, 'grass', 0x3f6a30),
      leafs: [leaf(0x4c6030), leaf(0x43552b), leaf(0x596a35)],
      bark: G(s, 'bark', 0x54453a, { plant: 1, ridge: 0.6, axis: [0, 0, 1], round: 55, age: 0.4 }),
      wood: G(s, 'rough', r.pick([0x6e5c48, 0x7c6a54, 0x5d5044]), {
        age: Math.max(0.35, st.age),
        board: 0,
        axis: [0, 0, 1],
      }),
      iron: G(s, 'plain', 0x3a3833),
      tin: G(s, 'plain', 0x8a8c8a),
      cloth: [0xe6e2d6, 0xded6c2, 0x8c9cb0, 0xa8584c, 0xd0c8b4].map(h =>
        G(s, 'cloth', h, { age: 0.1, round: 70, fold: 0.16 }),
      ),
    };
  return y;
}
// A loose spray of leaves. n: which way that part of the plant looks, so that it is lit as part of something round.
const tuft = (s, r, m, x, y, z, e, sd, n = [0, 0, 1], sort = 'leaf') =>
  card(
    s,
    r,
    [x + r.range(-e, e) * 0.5, y + r.range(-e, e) * 0.5, z + r.range(-e, e) * 0.3],
    n,
    e,
    m,
    leafSeed(
      Math.min(1, sd * 0.8),
      [n[0] + r.range(-0.4, 0.4), n[1] + r.range(-0.4, 0.4), n[2] + r.range(-0.2, 0.3)],
      sort,
    ),
    { tip: 0.45 },
  );
// A garden tree, in the shapes and greens of buildings/greenery.mjs. Up to about seven metres a fruit tree or a thorn;
// taller ones are what people planted for shade: beech, ash, elm, oak.
function tree0(s, y0, x, y, h, o = {}) {
  const r = y0.r.fork?.() ?? y0.r,
    hold = s.hold(x, y),
    R = h * (o.wide ?? r.range(0.32, 0.4)),
    kind =
      o.kind ??
      (h > 7 ? r.pick(['beech', 'ash', 'elm', 'oak', 'beech']) : r.chance(0.75) || o.fruit ? 'fruit' : 'thorn');
  garden(s, r, x, y, h, {
    kind,
    R,
    base: o.base,
    bark: y0.bark,
    shared: (y0.crowns ||= {}),
    bare: o.bare || y0.st.bare,
    few: o.n < 6 ? 0.7 : 1,
  });
  if (o.fruit && !o.bare && !y0.st.bare)
    for (let i = 0; i < 9 * R; i++) {
      const a = r() * 6.2832,
        q = R * r.range(0.5, 0.95),
        X = x + Math.cos(a) * q,
        Y = y + Math.sin(a) * q,
        Z = h * r.range(0.4, 0.7);
      s.tri([X - 0.09, Y, Z], [X + 0.09, Y, Z], [X, Y + 0.05, Z + 0.16], o.fruit);
    }
  s.release(hold);
}
function bush0(s, y0, x, y, k = 1, m) {
  const r = y0.r.fork(),
    hold = s.hold(x, y);
  m ??= r.pick(y0.leafs);
  shrub(s, r, x, y, k, m);
  s.release(hold);
}
// Dark evergreen: yew, spruce or cedar. slim makes it a churchyard yew or cypress.
function conifer0(s, y0, x, y, h, o = {}) {
  const r = y0.r.fork(),
    hold = s.hold(x, y),
    m = (y0.fir ||= [0x2c3b26, 0x35452b].map(c => s.material({ type: 'leaf', c: srgb(c), age: 0 })));
  fir(s, r, x, y, h, h * (o.slim ? 0.17 : r.range(0.2, 0.25)), m, y0.bark);
  s.release(hold);
}
// A clipped hedge: leaves are its skin, over a narrow dark inside that only shows between them. Its top was cut by eye,
// it has thickened here and thinned there, and there is one thin place where a dog or a child gets through.
// Thorn loses much of its leaf in winter and shows its twigs, but privet and ivy have grown through it and stay green;
// privet loses a little, box nothing. e: radius of a card, held: share of the leaves that stay on in winter, twigs:
// cards of them to a metre.
const HEDGES = {
  privet: { hex: [0x4a5e2e, 0x40522a, 0x546836], e: 0.23, held: 0.84, twigs: 2.5, kin: 'evergreen', stay: 'evergreen' },
  thorn: {
    hex: [0x4e6230, 0x44562a, 0x5a6b38],
    e: 0.25,
    held: 0.6,
    twigs: 9,
    kin: 'hedge',
    stay: 'evergreen',
    inside: 0x2b2b1c,
    twig: 0x75634f,
  },
  box: { hex: [0x3a4f2a, 0x324526, 0x43582f], e: 0.2, held: 1, twigs: 0, kin: 'evergreen', stay: 'evergreen' },
};
function hedge0(s, y0, x0, ya, x1, yb, h) {
  const r = y0.r.fork(),
    what = (y0.hedgeOf ||= r.pick(['privet', 'privet', 'thorn', 'thorn', 'box'])),
    K = HEDGES[what],
    leaf = (hex, kin) => s.material({ type: 'leaf', c: srgb(hex), age: 0, dry: KIN.indexOf(kin) }),
    core = (y0.hedge ||= leaf(K.inside ?? 0x2c3a20, 'evergreen')),
    L3 = (y0.hedgeLeafs ||= K.hex.map(c => leaf(c, K.kin))),
    green = (y0.hedgeGreen ||=
      K.kin === K.stay
        ? L3
        : [0x46582c, 0x3c4e28, 0x506236].map(c => leaf(c, K.stay))) /* the season colours a material, not a leaf */,
    twig = (y0.hedgeTwigs ||= s.material({ type: 'leaf', c: srgb(K.twig ?? 0x4a3d32), age: 0 }));
  const w = x1 - x0,
    d = yb - ya,
    long = w > d,
    L = Math.max(w, d),
    W = Math.min(w, d),
    wild = y0.st.wild || 0,
    a1 = r() * 6.28,
    a2 = r() * 6.28,
    thin = L > 2.4 ? r.range(0.2, 0.8) * L : -9,
    gap = u => Math.exp(-(((u - thin) * 1.9) ** 2)),
    top = u => h * (1 + 0.035 * Math.sin(u * 1.1 + a1) + 0.025 * Math.sin(u * 2.9 + a2)) * (1 - 0.16 * gap(u)),
    half = u => W * 0.5 * (0.94 + 0.08 * Math.sin(u * 1.7 + a2)) * (1 - 0.22 * gap(u)),
    mid = u => W * 0.05 * Math.sin(u * 0.9 + a1),
    at = (u, v, z) => (long ? [x0 + u, ya + W / 2 + v, z] : [x0 + W / 2 + v, ya + u, z]),
    nrm = (u, v, z) => (long ? [u, v, z] : [v, u, z]);
  // The dark inside, narrower than the leaves and short of its ends.
  const k = Math.max(1, Math.round(L / 1.5)),
    ring = u => {
      const q = half(u) * 0.56 * (1 - 0.5 * gap(u)),
        t = top(u) * 0.8;
      return [
        [-q, 0],
        [-q * 0.9, t * 0.85],
        [0, t],
        [q * 0.9, t * 0.85],
        [q, 0],
      ];
    };
  for (let i = 0; i < k; i++) {
    const u0 = 0.07 + ((L - 0.14) * i) / k,
      u1 = 0.07 + ((L - 0.14) * (i + 1)) / k,
      A = ring(u0),
      B = ring(u1);
    for (let j = 0; j < 4; j++)
      s.quad2(
        at(u0, ...A[j]),
        at(u1, ...B[j]),
        at(u1, ...B[j + 1]),
        at(u0, ...A[j + 1]),
        core,
        leafSeed([0.08, 0.2, 0.2, 0.08][j], nrm(0, [-1, -0.5, 0.5, 1][j], 0.4), 'evergreen') - SOLID,
      );
  }
  // Leaves: up one side, over the top, down the other, and round both ends, all cut to about one face. Darker and
  // thinner towards the foot.
  const put = (u, v, z, n, up, t) => {
    const e = K.e * r.range(0.82, 1.18) * (1 + 0.25 * wild),
      stay = r() < K.held,
      shine = (0.15 + 0.25 * t + 0.14 * up) * r.range(0.85, 1.17);
    if (t < 0.22 && r() < 0.3) return;
    card(
      s,
      r,
      at(u, v, Math.max(e * 0.5, z)),
      nrm(...n),
      e,
      (stay ? green : L3)[Math.floor(r() * 3)],
      leafSeed(
        Math.min(1, shine),
        nrm(n[0] + r.range(-0.25, 0.25), n[1] + r.range(-0.25, 0.25), n[2] + r.range(-0.1, 0.25)),
        stay ? K.stay : 'leaf',
      ),
      { tip: 0.24 + 0.3 * wild },
    );
  };
  const far = 1.5 / (Math.PI * K.e * K.e),
    round = 2 * h + W,
    rows = Math.max(4, Math.round(round / (K.e * 1.35))),
    cols = Math.max(1, Math.round(L / (K.e * 1.5)));
  /* in staggered rows, like slates: thrown anywhere they leave holes and heaps */ for (
    let i = 0;
    i < rows * cols;
    i++
  ) {
    const j = i % rows,
      u = L * clamp((Math.floor(i / rows) + 0.25 + 0.5 * (j % 2) + r.range(-0.22, 0.22)) / cols, 0, 1);
    if (r() < 0.5 * gap(u)) continue;
    const q = (round * (j + 0.5 + r.range(-0.3, 0.3))) / rows,
      H = top(u),
      b = half(u),
      c = mid(u);
    if (q < 2 * h) {
      const side = q < h ? -1 : 1,
        t = (q % h) / h,
        z = H * (0.06 + 0.88 * t),
        edge = Math.max(0, t - 0.8) * 5;
      put(u, c + side * (b - K.e * 0.3) * (1 - 0.1 * edge), z, [0, side, 0.15 + 0.7 * edge], 0.3 * edge, t);
    } else {
      const v = ((q - 2 * h) / W) * 2 - 1;
      put(
        u,
        c + v * b * 0.8,
        H -
          K.e * (0.12 + 0.25 * v * v) +
          r.range(-0.02, 0.03) +
          (r() < 0.12 + 0.4 * wild ? r.range(0.03, 0.1 + 0.15 * wild) : 0),
        [0, v * 0.45, 1],
        1,
        1,
      );
    }
  }
  for (const e of [0, 1]) {
    const u = e ? L : 0,
      m = Math.max(2, Math.round(W * h * far));
    for (let i = 0; i < m; i++) {
      const t = (i + r()) / m;
      put(
        u + (e ? -1 : 1) * K.e * 0.35,
        mid(u) + r.range(-0.7, 0.7) * half(u),
        top(u) * (0.08 + 0.85 * t),
        [e ? 1 : -1, 0, 0.15 + 0.4 * t * t],
        0.3 * t * t,
        t,
      );
    }
  }
  for (let i = 0, m = Math.round(L * K.twigs); i < m; i++) {
    const u = 0.1 + ((L - 0.2) * (i + r())) / m,
      v = mid(u) + r.range(-0.75, 0.75) * half(u),
      e = Math.min(h * 0.55, 0.4) * r.range(0.85, 1.2),
      z = Math.max(e * 0.8, top(u) - e * r.range(0.75, 1.3));
    card(
      s,
      r,
      at(u, v, z),
      nrm(r.range(-0.4, 0.4), v < 0 ? -1 : 1, r.range(-0.2, 0.4)),
      e,
      twig,
      leafSeed((0.26 + (0.26 * z) / h) * r.range(0.8, 1.2), nrm(0, v < 0 ? -0.7 : 0.7, 0.7), 'twig'),
      { tip: 0.3, along: [r.range(-0.25, 0.25), r.range(-0.25, 0.25), -1] },
    );
  }
  if (what !== 'box' && !s.thin)
    for (let i = 0, m = Math.round(L * 1.4); i < m; i++) {
      const u = 0.12 + ((L - 0.24) * (i + r.range(0.2, 0.8))) / m,
        v = mid(u) + r.range(-0.5, 0.5) * half(u),
        x = r.range(-0.12, 0.12),
        t = 0.018 + 0.014 * r();
      s.quad2(
        at(u - t, v, 0),
        at(u + t, v, 0),
        at(u + x + t * 0.6, v, h * 0.45),
        at(u + x - t * 0.6, v, h * 0.45),
        y0.bark,
        0.4,
      );
    }
}
// Boundaries. A line from a to b; kind: pale (pickets), board (close boards), rail (posts and rails), brick, stone,
// hedge, iron, none. gap: [from, to] along it left open for a gate.
function fence0(s, y0, kind, a, b, o = {}) {
  const r = y0.r.fork(),
    st = y0.st,
    along = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]),
    L = along ? b[0] - a[0] : b[1] - a[1];
  if (L < 0.4 || kind === 'none') return;
  const at = (u, d, z) => (along ? [a[0] + u, a[1] + d, z] : [a[0] + d, a[1] + u, z]),
    cuts = o.gap
      ? [
          [0, o.gap[0]],
          [o.gap[1], L],
        ]
      : [[0, L]],
    h = o.h ?? { pale: 1, board: 1.6, rail: 1.05, brick: 1.5, stone: 1.2, hedge: 1.2, iron: 1.1 }[kind],
    box = (u0, d0, z0, u1, d1, z1, m, sd) => {
      const p = at(u0, d0, z0),
        q = at(u1, d1, z1);
      s.box(p[0], p[1], p[2], q[0], q[1], q[2], m, sd);
    },
    M = o.mat ?? y0.wood,
    broke = st.wild >= 1 ? 0.22 : 0;
  const from = note(s),
    id = r() * 60,
    crooked = kind === 'pale' || kind === 'board' || kind === 'rail';
  for (const [u0, u1] of cuts) {
    const l = u1 - u0;
    if (l < 0.3) continue;
    if (kind === 'hedge') {
      const p = at(u0, 0, 0),
        q = at(u1, 0.7, 0);
      hedge(s, y0, p[0], p[1], q[0], q[1], h * (1 + 0.5 * st.wild), { key: o.key, at0: o.at0 });
      continue;
    }
    if (kind === 'brick' || kind === 'stone') {
      const w = kind === 'brick' ? 0.23 : 0.36,
        W =
          o.mat ??
          (kind === 'brick'
            ? (y0.brickW ||= G(s, 'brick', r.pick(HEX.brick), { age: st.age, old: 0.6, part: 'garden' }))
            : (y0.stoneW ||= G(s, 'stone', r.pick(HEX.stone), { age: st.age, old: 0.6, part: 'garden' })));
      box(u0, 0, 0, u1, w, h, W);
      box(u0, -0.04, h, u1, w + 0.04, h + 0.09, (y0.cope ||= G(s, 'stone', 0x958c7c, { old: 0.7, part: 'cope' })));
      continue;
    }
    const n = Math.max(1, Math.round(l / 2.4));
    for (let i = 0; i <= n; i++) {
      const u = u0 + ((l - 0.12) * i) / n;
      if (kind !== 'iron') box(u, 0, 0, u + 0.12, 0.12, h + 0.06, M);
    }
    if (kind === 'board') {
      const M = o.mat ?? (y0.planks ||= (({ org, ...m }) => s.material({ ...m, board: 0.16 }))(s.mats[y0.wood]));
      for (let i = 0; i < n; i++) {
        const g = st.roll();
        if (g < broke) continue;
        const p = u0 + (l * i) / n,
          q = u0 + (l * (i + 1)) / n,
          sag = g < broke * 2 ? 0.3 : 0;
        s.quad(at(p, 0.04, 0.05), at(q, 0.04, 0.05), at(q, 0.04, h - sag), at(p, 0.04, h), M, g);
        s.quad(at(p, 0.04, h), at(q, 0.04, h - sag), at(q, 0.1, h - sag), at(p, 0.1, h), M, g);
      }
      continue;
    }
    const rails = kind === 'rail' ? [0.35, 0.68, 0.98] : [0.3, 0.74];
    for (const v of rails)
      s.quad(
        at(u0, 0.05, h * v - 0.05),
        at(u1, 0.05, h * v - 0.05),
        at(u1, 0.05, h * v + 0.05),
        at(u0, 0.05, h * v + 0.05),
        kind === 'iron' ? y0.iron : M,
      );
    if (kind === 'pale') {
      const k = Math.round(l / 0.24);
      for (let i = 0; i < k; i++) {
        const u = u0 + (l * (i + 0.5)) / k,
          g = st.roll();
        if (g < broke) continue;
        s.quad(
          at(u - 0.055, 0.02, 0.08),
          at(u + 0.055, 0.02, 0.08),
          at(u + 0.055, 0.02, h),
          at(u - 0.055, 0.02, h),
          M,
          g,
        );
      }
    }
    if (kind === 'iron') {
      const k = Math.round(l / 0.3);
      for (let i = 0; i <= k; i++) {
        const u = u0 + (l * i) / k;
        s.quad(
          at(u - 0.025, 0.05, 0.05),
          at(u + 0.025, 0.05, 0.05),
          at(u + 0.025, 0.05, h),
          at(u - 0.025, 0.05, h),
          y0.iron,
        );
      }
    }
  }
  if (o.gap && o.gate !== 0 && kind !== 'none' && !(kind === 'hedge' && o.grown < 0.12)) {
    const [p, q] = o.gap,
      open = st.wild >= 1;
    box(p - 0.16, -0.03, 0, p, 0.13, h + 0.2, M);
    box(q, -0.03, 0, q + 0.16, 0.13, h + 0.2, M);
    if (!open)
      for (let u = p + 0.05; u < q - 0.1; u += 0.17)
        s.quad(at(u, 0.05, 0.1), at(u + 0.1, 0.05, 0.1), at(u + 0.1, 0.05, h * 0.92), at(u, 0.05, h * 0.92), M, 0.6);
  }
  if (crooked) {
    const k = kind === 'pale' ? 0.05 : 0.075;
    warp(s, from, (x, y, z) => {
      const u = along ? x - a[0] : y - a[1],
        lean = bend(u * 0.7, id) * k * Math.min(1.2, z / h),
        up =
          z > 0.3
            ? (bend(u * 1.1, id + 9) * 0.055 * z) / h +
              (kind === 'pale' && z > h * 0.9 ? 0.03 * Math.sin(u * 37 + id) : 0)
            : 0;
      return along ? [0, clamp(lean, -0.05, 0.05) * (y < 0.1 ? 0.4 : 1), up] : [clamp(lean, -0.05, 0.05), 0, up];
    });
  }
}
// Potatoes, carrots, beet: a ragged ridge of leaf, plant after plant, some better than others.
function haulm(s, y0, r, a, b, y) {
  const m = (y0.haulm ||= [0x4c6830, 0x5a7036, 0x466034].map(h => s.material({ type: 'leaf', c: srgb(h), age: 0 }))),
    c = r.pick(m),
    tall = r.range(0.14, 0.3),
    N = Math.max(2, Math.round((b - a) / 0.36));
  for (let i = 0; i < N; i++) {
    const x = a + ((b - a) * (i + 0.5)) / N + r.range(-0.06, 0.06),
      g = r.range(0.7, 1.15),
      e = i & 1 ? 1 : -1;
    if (r.chance(0.05)) continue;
    tuft(s, r, c, x, y + e * 0.05 * g, tall * g, 0.23 * g, r.range(0.45, 1), [r.range(-0.35, 0.35), e * 0.45, 1]);
  }
}
// Cabbages: three outer leaves lying open, blue-green, each its own way, and a pale heart.
function heads(s, y0, r, a, b, y) {
  const M = (y0.cab ||= [0x63805a, 0x6f8c62, 0x587458, 0x8ea678].map(h =>
      s.material({ type: 'leaf', c: srgb(h), age: 0 }),
    )),
    N = Math.floor((b - a) / 0.56),
    c = r.int(0, 2);
  for (let i = 0; i < N; i++) {
    if (r.chance(0.06)) continue;
    const x = a + ((b - a) * (i + 0.5)) / N + r.range(-0.05, 0.05),
      v = y + r.range(-0.06, 0.06),
      g = r.range(0.7, 1.12),
      t0 = r() * 6.28;
    for (let j = 0; j < 3; j++) {
      const t = t0 + j * 2.094 + r.range(-0.25, 0.25),
        R = 0.27 * g * r.range(0.85, 1.15),
        p = (t, q, z) => [x + Math.cos(t) * q, v + Math.sin(t) * q, z];
      s.tri(
        p(t - 0.82, R, 0.05 + 0.1 * r()),
        p(t + 0.82, R, 0.05 + 0.1 * r()),
        p(t + 3.14, 0.06, 0.19 * g),
        M[c],
        leafSeed(r.range(0.35, 0.8), [Math.cos(t) * 0.7, Math.sin(t) * 0.7, 0.8], 'evergreen') - SOLID,
      );
    }
    s.tri(
      [x - 0.11 * g, v - 0.08 * g, 0.13 * g],
      [x + 0.12 * g, v - 0.06 * g, 0.15 * g],
      [x, v + 0.12 * g, 0.24 * g],
      M[3],
      leafSeed(r.range(0.6, 0.9), [0, 0, 1], 'evergreen') - SOLID,
    );
  }
}
// Vegetable beds: turned soil with rows of whatever is growing; gone to weeds when nobody digs.
function beds0(s, y0, x0, ya, x1, yb, dug = 1) {
  const r = y0.r.fork(),
    w = x1 - x0,
    d = yb - ya,
    rows = Math.max(2, Math.floor(d / 0.85)),
    some = dug <= 0 ? 0 : Math.ceil(rows * dug);
  if (w < 1.2 || d < 1.2) return;
  if (some) sheet(s, x0, ya, x1, ya + (d * some) / rows, 0.035, y0.soil);
  if (y0.st.wild >= 1) {
    for (let i = 0; i < Math.min(9, (w * d) / 5) * dug; i++)
      bush0(s, y0, r.range(x0 + 0.3, x1 - 0.3), r.range(ya + 0.3, yb - 0.3), r.range(0.4, 0.8), y0.leafs[2]);
    return;
  }
  const n = rows,
    kinds = [],
    all = note(s);
  for (let i = 0; i < n; i++) {
    if (i === some) all[0] = s.n;
    const y = ya + (d * (i + 0.5)) / n,
      k = i && r.chance(0.45) ? kinds.at(-1) : r.pick(['low', 'cabbage', 'beans', 'low', 'bare', 'cabbage']);
    kinds.push(k);
    const a = x0 + 0.2,
      b = x1 - 0.2;
    if (k === 'low') haulm(s, y0, r, a, b, y);
    else if (k === 'cabbage') heads(s, y0, r, a, b, y);
    else if (k === 'beans') {
      const N = Math.max(2, Math.round((b - a) / 0.8));
      for (let j = 0; j <= N; j++) {
        const x = a + ((b - a) * j) / N + r.range(-0.07, 0.07),
          q = r.range(-0.08, 0.08),
          z = r.range(1.6, 2);
        s.tri([x - 0.03, y - 0.25, 0], [x + 0.03, y - 0.25, 0], [x + q, y + 0.08, z], y0.wood, r());
        s.tri([x - 0.03, y + 0.25, 0], [x + 0.03, y + 0.25, 0], [x + q, y - 0.08, z], y0.wood, r());
        const full = r.range(0.55, 1);
        for (let i = 0; i < 4; i++) {
          const v = 0.2 + (1.45 * full * (i + r())) / 4,
            e = i & 1 ? 1 : -1;
          tuft(s, r, y0.leafs[1], x + r.range(-0.12, 0.12), y + e * (0.2 - 0.1 * v), v, 0.25, r.range(0.4, 1), [
            0,
            e,
            0.5,
          ]);
        }
      }
    }
  }
  if (some < n) drop(s, all);
}
function flowers0(s, y0, x0, ya, x1, yb, k = 1) {
  const r = y0.r.fork(),
    A = (x1 - x0) * (yb - ya);
  if (A < 0.3) return;
  sheet(s, x0, ya, x1, yb, 0.036, y0.soil);
  y0.bloom ||= [0xc05a5a, 0xd8b04c, 0xd8d0c4, 0x8a6aa0].map(h => s.material({ type: 'leaf', c: srgb(h), age: 0 }));
  const m = r.pick(y0.bloom),
    m2 = r.pick(y0.bloom);
  for (let i = 0; i < Math.min(34, A * 8 * k); i++) {
    const z = r.range(0.08, 0.6),
      fl = z > 0.36 && !y0.st.wild;
    tuft(
      s,
      r,
      fl ? (r.chance(0.6) ? m : m2) : y0.leafs[i % 3],
      r.range(x0 + 0.1, x1 - 0.1),
      r.range(ya + 0.1, yb - 0.1),
      z,
      fl ? 0.13 : 0.2,
      fl ? r.range(0.75, 1) : r.range(0.3, 0.9),
      [0, 0, 1],
    );
  }
}
// Little outbuilding with a lean-to roof falling to side `low`. Used for privies, coal sheds, hen houses, wash-houses.
function hut0(s, y0, x0, ya, x1, yb, h, low, o = {}) {
  const from = note(s);
  const st = y0.st,
    W =
      o.wall ??
      (y0.boards ||= G(s, 'rough', y0.r.pick([0x6e6152, 0x5c4f42, 0x453e38, 0x7c6f5e]), {
        age: Math.max(0.4, st.age),
        board: 0.17,
        axis: [0, 0, 1],
      })),
    R = o.roof ?? (y0.sheet ||= G(s, 'corr', y0.r.pick([0x7c7a76, 0x6e5c50, 0x565654]), { age: st.age })),
    F = faces(s, x0, ya, x1, yb),
    d = 0.3,
    zt = i =>
      i === low ? [h - d, h - d] : i === (low + 2) % 4 ? [h, h] : (i - low + 4) % 4 === 1 ? [h - d, h] : [h, h - d];
  F.forEach((f, i) => {
    const [a, b] = zt(i);
    f.quad([0, 0, 0], [f.W, 0, 0], [f.W, b, 0], [0, a, 0], W, 0.4);
  });
  const e = 0.12,
    k = i => [x0 - e, ya - e, x1 + e, yb + e][i];
  const lo = h - d - 0.02,
    hi = h + 0.02,
    z = (X, Y) =>
      low === 0
        ? Y === ya - e
          ? lo
          : hi
        : low === 2
          ? Y === yb + e
            ? lo
            : hi
          : low === 1
            ? X === x1 + e
              ? lo
              : hi
            : X === x0 - e
              ? lo
              : hi,
    P = [
      [k(0), k(1)],
      [k(2), k(1)],
      [k(2), k(3)],
      [k(0), k(3)],
    ].map(([X, Y]) => [X, Y, z(X, Y)]);
  s.quad(...P.map(p => [p[0], p[1], p[2] + 0.07]), R);
  P.forEach((p, i) => {
    const q = P[(i + 1) % 4];
    s.quad(p, q, [q[0], q[1], q[2] + 0.07], [p[0], p[1], p[2] + 0.07], y0.wood);
  });
  const D = o.door ?? 0,
    f = F[D],
    u = o.at ?? f.W / 2;
  if (D >= 0) {
    const w = o.dw ?? 0.38,
      H = Math.min(h - 0.4, o.dh ?? 1.8),
      ajar = st.wild >= 1 ? 0.5 : 0;
    flat(f, u - w - 0.06, u + w + 0.06, 0, H + 0.06, 0.015, y0.wood, 0.9);
    if (ajar) {
      flat(f, u - w, u + w, 0, H, 0.02, (y0.black ||= G(s, 'plain', 0x1e1b19)));
      f.quad(
        [u - w, 0.05, 0.02],
        [u - w + 0.3, 0.05, 0.6],
        [u - w + 0.3, H, 0.6],
        [u - w, H, 0.02],
        o.doorM ?? y0.wood,
        0.2,
      );
    } else
      flat(
        f,
        u - w,
        u + w,
        0.05,
        H,
        0.03,
        o.doorM ??
          (y0.hutdoor ||= G(s, 'rough', y0.r.pick([0x4c5a4a, 0x5a4636, 0x6c6250]), {
            age: Math.max(0.3, st.age),
            board: 0.15,
            axis: [0, 0, 1],
          })),
        0.2,
      );
    if (o.heart !== 0) flat(f, u - 0.07, u + 0.07, H - 0.32, H - 0.18, 0.035, (y0.black ||= G(s, 'plain', 0x1e1b19)));
  }
  if (!o.wall || ['wood', 'rough'].includes(s.mats[W].type)) {
    const k = odds(x0, ya, 'rack') * 6.28,
      a = 0.07 * odds(x0, ya, 'how far'),
      b = odds(x0, ya, 'dip');
    warp(s, from, (x, y, z) => {
      const t = z / h;
      return [
        Math.cos(k) * a * t,
        Math.sin(k) * a * t,
        z > h - 0.5 ? -0.07 * b * Math.sin(3.1 * clamp((x - x0) / (x1 - x0))) + 0.045 * Math.sin(x * 5 + y * 3 + k) : 0,
      ];
    });
  }
  return F;
}
// A letting board, for a home nobody lives in: on a post by the gate, or (wall: true) fixed to the front. Gone once the
// place is past letting.
export function toLet(s, y0, x, y, z = 0, o = {}) {
  const e = y0.st.empty;
  if (!(e > 0) || e > 8) return;
  const w = o.w ?? 0.75,
    h = o.h ?? 0.85,
    v = z + (o.wall ? 0 : 1.35),
    W = (y0.bill ||= s.material({ type: 'plain', c: srgb(0xf4eedc), age: 0 })),
    R = (y0.billR ||= s.material({ type: 'plain', c: srgb(0x9c3426), age: 0 }));
  if (!o.wall) s.box(x - 0.06, y, 0, x + 0.06, y + 0.12, v + 0.2, y0.wood);
  s.box(x - w, y - 0.05, v, x + w, y, v + h, W);
  s.quad(
    [x - w * 0.8, y - 0.07, v + h * 0.56],
    [x + w * 0.8, y - 0.07, v + h * 0.56],
    [x + w * 0.8, y - 0.07, v + h * 0.8],
    [x - w * 0.8, y - 0.07, v + h * 0.8],
    R,
  );
  s.quad(
    [x - w * 0.6, y - 0.07, v + h * 0.22],
    [x + w * 0.6, y - 0.07, v + h * 0.22],
    [x + w * 0.6, y - 0.07, v + h * 0.36],
    [x - w * 0.6, y - 0.07, v + h * 0.36],
    y0.iron,
  );
}
// A sheet or a shirt on the line: pegged at the corners, sagging between them, bellied out by the wind and never square
// at the hem.
function cloth(s, a, b, c, d, n, m, r) {
  const nx = 3,
    ny = 2,
    belly = r.range(0.07, 0.2) * (r.chance(0.8) ? 1 : -1),
    f = r() * 6.28,
    P = Array.from({ length: ny + 1 }, (_, j) =>
      Array.from({ length: nx + 1 }, (_, i) => {
        const u = i / nx,
          v = j / ny,
          q = [0, 1, 2].map(k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v),
          out = belly * Math.sin(u * 3.14) * Math.sin(0.5 + v * 1.9) + 0.035 * Math.sin(u * 9 + f) * v;
        return [
          q[0] + n[0] * out,
          q[1] + n[1] * out,
          q[2] - (j === 0 ? 0.05 * Math.sin(u * 3.14) : 0) + (j === ny ? 0.05 * Math.sin(u * 7 + f) : 0),
        ];
      }),
    );
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) s.quad2(P[j + 1][i], P[j + 1][i + 1], P[j][i + 1], P[j][i], m, 0.5);
}
function washing0(s, y0, x0, ya, x1, yb) {
  const r = y0.r.fork(),
    L = Math.hypot(x1 - x0, yb - ya);
  if (L < 2.5) return;
  const ux = (x1 - x0) / L,
    uy = (yb - ya) / L;
  for (const [x, y] of [
    [x0, ya],
    [x1, yb],
  ]) {
    s.box(x - 0.05, y - 0.05, 0, x + 0.05, y + 0.05, 2.2, y0.wood);
  }
  if (y0.st.wild >= 1 || y0.st.empty > 0) return;
  const z = t => 2.1 - 0.35 * Math.sin(t * Math.PI),
    P = (t, d) => [x0 + ux * L * t, ya + uy * L * t, z(t) - d];
  for (let i = 0; i < 4; i++) s.quad(P(i / 4, 0), P((i + 1) / 4, 0), P((i + 1) / 4, 0.03), P(i / 4, 0.03), y0.wood);
  let t = 0.08;
  while (t < 0.88) {
    const w = r.range(0.35, 1.3),
      h = w > 0.9 ? r.range(1, 1.3) : r.range(0.4, 0.95),
      m = r.pick([y0.cloth[0], y0.cloth[0], y0.cloth[1], y0.cloth[2], y0.cloth[3], y0.cloth[4]]),
      e = Math.min(0.95, t + w / L),
      sw = r.range(-0.18, 0.18),
      a = P(t, 0.02),
      b = P(e, 0.02),
      k = p => [p[0] - uy * sw, p[1] + ux * sw, p[2] - h];
    if (r.chance(0.8)) {
      if (s.notes) s.quad(k(a), k(b), b, a, m);
      else cloth(s, a, b, k(a), k(b), [-uy, ux], m, r);
    }
    t = e + r.range(0.12, 0.5) / L;
  }
}
// An iron band round something: only its outside.
function hoop(s, x, y, z, R, m) {
  if (s.thin) return;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832,
      b = ((i + 1) / 8) * 6.2832,
      P = (t, v) => [x + Math.cos(t) * R, y + Math.sin(t) * R, v];
    s.quad(P(a, z - 0.025), P(b, z - 0.025), P(b, z + 0.025), P(a, z + 0.025), m);
  }
}
function butt0(s, y0, x, y) {
  const h = s.hold(x, y),
    from = note(s),
    M = (y0.stave ||= G(s, 'rough', 0x6a5640, { age: 0.5, round: 55, board: 0.11, axis: [0, 0, 1] }));
  s.cyl(x, y, 0.15, 0.27, 0.6, 0.325, 8, M, 0.3);
  s.cyl(x, y, 0.6, 0.325, 1.05, 0.285, 8, M, 0.7, (y0.black ||= G(s, 'plain', 0x1e1b19)));
  s.box(x - 0.27, y - 0.27, 0, x + 0.27, y + 0.27, 0.15, (y0.brickP ||= G(s, 'brick', 0x7c5646)));
  hoop(s, x, y, 0.84, 0.312, y0.iron);
  hoop(s, x, y, 0.36, 0.306, y0.iron);
  const k = odds(x, y) * 6.28;
  warp(s, from, (a, b, z) => (z > 0.16 ? [0.035 * z * Math.cos(k), 0.035 * z * Math.sin(k), 0] : [0, 0, 0]));
  s.release(h);
}
function logs0(s, y0, x0, ya, x1, yb, h = 0.9) {
  const r = y0.r.fork(),
    M = (y0.log ||= [0x6e5a44, 0x5d4d3c, 0x7c6850].map(c =>
      G(s, 'bark', c, { age: 0.4, round: 1, ridge: 0.7, axis: yb - ya < x1 - x0 ? [0, 1, 0] : [1, 0, 0] }),
    )),
    E = (y0.ends ||= [0xa88c64, 0x94784f, 0xb89c74].map(c => G(s, 'rough', c, { board: 0 }))),
    w = x1 - x0,
    d = yb - ya,
    X = w > d,
    L = X ? w : d,
    D = X ? d : w,
    at = (u, v, z) => (X ? [x0 + u, yb - v, z] : [x1 - v, ya + u, z]),
    n = Math.round(L / 0.19),
    k = r() * 9;
  s.box(x0 + 0.05, ya + 0.05, 0, x1 - 0.05, yb - 0.05, h * 0.72, M[1], 0.5);
  /* split logs, ends outward, no two alike */ for (let i = 0; i < n; i++) {
    const u = (L * (i + 0.5)) / n,
      top = h * (0.82 + 0.16 * bend(i * 0.7, k)),
      rows = Math.max(2, Math.round(top / 0.19));
    for (let j = 0; j < rows; j++) {
      if (r.chance(0.06)) continue;
      const v = ((j + 0.5) * top) / rows,
        q = 0.085 * r.range(0.8, 1.15),
        c = u + r.range(-0.02, 0.02),
        o = D + r.range(-0.03, 0.06),
        t = r() * 2;
      s.tri(
        at(c + Math.cos(t) * q, o, v + Math.sin(t) * q),
        at(c + Math.cos(t + 2.1) * q, o, v + Math.sin(t + 2.1) * q),
        at(c + Math.cos(t + 4.2) * q, o, v + Math.sin(t + 4.2) * q),
        r.pick(E),
        r(),
      );
    }
    if (i < n - 1) {
      const z = top,
        e = 0.1;
      s.quad(
        at(u - e, 0.02, z - 0.05),
        at(u + e, 0.02, z - 0.05),
        at(u + e * 0.3, D, z + 0.04),
        at(u - e * 0.3, D, z + 0.04),
        r.pick(M),
        r(),
      );
    }
  }
}
function hens0(s, y0, x, y, n) {
  const r = y0.r.fork();
  if (y0.st.wild || y0.st.empty > 0) return;
  const M = (y0.hen ||= [0x9a5a34, 0xd8cfbc, 0x4a3a30, 0x7c4a2c].map(h => G(s, 'hide', h, { round: 80, plant: 1 }))),
    red = (y0.comb ||= G(s, 'plain', 0xa83a2c));
  for (let i = 0; i < n; i++) {
    const X = x + r.range(-1.4, 1.4),
      Y = y + r.range(-1.2, 1.2),
      c = r.pick(M),
      a = r() * 6.28,
      C = Math.cos(a),
      S = Math.sin(a),
      g = r.range(0.85, 1.1),
      low = r.chance(0.4),
      P = (u, v, z) => [X + (C * u - S * v) * g, Y + (S * u + C * v) * g, z * g],
      back = P(-0.16, 0, 0.3),
      tail = P(-0.27, 0, 0.42),
      chest = P(0.13, 0, 0.2),
      hd = low ? P(0.27, 0, 0.1) : P(0.18, 0, 0.43),
      L = P(0, 0.1, 0.2),
      R = P(0, -0.1, 0.2),
      keel = P(-0.02, 0, 0.08);
    /* back, breast, a cocked tail, the head up or pecking */ s.tri(back, L, chest, c);
    s.tri(back, chest, R, c);
    s.tri(L, keel, chest, c);
    s.tri(R, chest, keel, c);
    s.tri(tail, L, R, c);
    s.tri(L, hd, R, c);
    s.tri(hd, P(low ? 0.3 : 0.24, 0, low ? 0.16 : 0.42), P(low ? 0.24 : 0.17, 0, low ? 0.15 : 0.48), red);
  }
}
function barrow0(s, y0, x, y) {
  const M = (y0.barrow ||= G(s, 'rough', 0x75614a, { age: 0.5, board: 0.15, dir: 0 })),
    a = [
      [-0.22, -0.36],
      [0.22, -0.36],
      [0.24, 0.4],
      [-0.24, 0.4],
    ].map(([u, v]) => [x + u, y + v, 0.3]),
    b = [
      [-0.33, -0.5],
      [0.33, -0.5],
      [0.31, 0.44],
      [-0.31, 0.44],
    ].map(([u, v], i) => [x + u, y + v, i < 2 ? 0.64 : 0.58]);
  s.quad(...a, M, 0.2);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    s.quad(a[i], a[j], b[j], b[i], M, 0.2 + 0.2 * i);
  }
  for (let i = 0; i < 8; i++) {
    const p = (i / 8) * 6.2832,
      q = ((i + 1) / 8) * 6.2832,
      P = (t, R) => [x, y - 0.66 + Math.cos(t) * R, 0.2 + Math.sin(t) * R];
    s.quad(
      [x - 0.03, ...P(p, 0.2).slice(1)],
      [x + 0.03, ...P(p, 0.2).slice(1)],
      [x + 0.03, ...P(q, 0.2).slice(1)],
      [x - 0.03, ...P(q, 0.2).slice(1)],
      y0.iron,
    );
    if (i % 2) s.tri(P(p - 0.2, 0.02), P(p + 0.1, 0.18), P(p - 0.1, 0.18), M, 0.5);
  }
  for (const e of [-1, 1]) {
    const p = [x + e * 0.1, y - 0.66, 0.22],
      q = [x + e * 0.3, y + 1.05, 0.56];
    s.quad(
      [p[0] - 0.03, p[1], p[2]],
      [p[0] + 0.03, p[1], p[2]],
      [q[0] + 0.03, q[1], q[2]],
      [q[0] - 0.03, q[1], q[2]],
      M,
      0.7,
    );
    s.quad(
      [x + e * 0.26, y + 0.36, 0],
      [x + e * 0.26, y + 0.43, 0],
      [x + e * 0.25, y + 0.43, 0.36],
      [x + e * 0.25, y + 0.36, 0.36],
      M,
      0.8,
    );
  }
}
function barrel0(s, y0, x, y, h = 0.85, z = 0) {
  const k = s.hold(x, y),
    M = (y0.stave ||= G(s, 'rough', 0x6a5640, { age: 0.5, round: 55, board: 0.11, axis: [0, 0, 1] })),
    q = odds(x, y);
  s.cyl(x, y, z, 0.235, z + h * 0.5, 0.3, 8, M, q);
  s.cyl(x, y, z + h * 0.5, 0.3, z + h, 0.235, 8, M, q);
  hoop(s, x, y, z + h * 0.8, 0.272, y0.iron);
  s.release(k);
}
// What a few years alone do to a plot: nettles, brambles against the walls, self-sown saplings, fallen slates and
// boards. Everything draws from st.roll, so the kept plot is unchanged.
export function neglect(s, y0, W, D, B, near = 1) {
  const st = y0.st,
    r = st.roll.fork();
  if (!st.wild) return;
  const yrs = st.empty || 4,
    k = clamp(yrs / 9),
    out = (x, y, e = 0.3) => !B.some(b => x > b[0] - e && x < b[2] + e && y > b[1] - e && y < b[3] + e),
    n = Math.round(((W * D) / 26) * (0.35 + 0.65 * k) * st.wild);
  let i = 0;
  for (let t = 0; t < n * 3 && i < n; t++) {
    const x = r.range(0.7, W - 0.7),
      y = r.range(0.7, D - 0.7),
      q = r.range(0.4, 0.7) + 0.6 * k * r();
    if (!out(x, y)) continue;
    bush0(s, y0, x, y, q, y0.leafs[r.int(0, 2)]);
    i++;
  }
  if (st.wild < 1) return;
  for (const b of B)
    for (let j = 0; j < 4; j++) {
      const u = r(),
        e = r.int(0, 3),
        x = e === 1 ? b[2] + 0.45 : e === 3 ? b[0] - 0.45 : b[0] + (b[2] - b[0]) * u,
        y = e === 0 ? b[1] - 0.45 : e === 2 ? b[3] + 0.45 : b[1] + (b[3] - b[1]) * u,
        q = 0.5 + 0.9 * k * r();
      if (x > 0.6 && x < W - 0.6 && y > 0.6 && y < D - 0.6 && u < 0.3 + 0.7 * k) bush0(s, y0, x, y, q);
    }
  for (let j = 0; j < Math.min(4, (W * D) / 90); j++) {
    const x = r.range(1.4, W - 1.4),
      y = r.range(1.4, D - 1.4),
      when = 2 + 9 * r(),
      h = Math.min(6.5, 1 + (yrs - when) * 0.45);
    if (yrs > when && out(x, y, 1))
      tree0(s, y0, x, y, Math.min(h, 3 * Math.min(x, W - x, y, D - y)), { n: 4, dense: 0.7 });
  }
  const bits = [y0.wood, (y0.slate ||= G(s, 'plain', 0x4c4e52)), y0.wood];
  for (let j = 0; j < 12 * k; j++) {
    const x = r.range(1, W - 1),
      y = r.range(1, D - 1),
      a = r() * 6.28,
      L = r.range(0.2, 0.9),
      w = r.range(0.08, 0.2),
      c = Math.cos(a),
      q = Math.sin(a),
      z = 0.06 + 0.05 * r();
    if (out(x, y, 0))
      s.quad(
        [x, y, z],
        [x + c * L, y + q * L, z + 0.04],
        [x + c * L - q * w, y + q * L + c * w, z + 0.04],
        [x - q * w, y + c * w, z],
        bits[j % 3],
        r(),
      );
  }
}

// ---- The same pieces, each in its own time
// --------------------------------------------------------------------------------
// They throw every die the plain ones throw, whether or not anything is left standing, so a plot only ever gains.
const small = (s, y0, n, x, y, g, h, o = {}) => {
  if (g <= 0) drop(s, n);
  else if (g < 1)
    shrink(
      s,
      n,
      x,
      y,
      mix(o.thin ?? 0.12, 1, g),
      mix(o.thin ?? 0.12, 1, g),
      mix(Math.min(1, (o.low ?? 1.3) / h), 1, g ** 0.85),
      mix(o.few ?? 0.16, 1, g),
      -1,
      0.3,
    );
};
export function tree(s, y0, x, y, h, o = {}) {
  const n = note(s);
  tree0(s, y0, x, y, h, o);
  small(s, y0, n, x, y, come(y0, 'tree', o, 0, x, y), h);
} // a stick first
export function conifer(s, y0, x, y, h, o = {}) {
  const n = note(s);
  conifer0(s, y0, x, y, h, o);
  small(s, y0, n, x, y, come(y0, 'conifer', o, 0, x, y), h, { low: 0.8, thin: 0.16, few: 0.2 });
}
export function bush(s, y0, x, y, k = 1, m, o) {
  const n = note(s);
  bush0(s, y0, x, y, k, m);
  small(s, y0, n, x, y, come(y0, 'bush', o, 0, x, y), 1, { low: 0.35, thin: 0.35, few: 0.3 });
}
// Young whips in a row, then a thin low hedge, then the solid one. key: whatever names the whole line, so both sides of
// a gate were planted together.
export function hedge(s, y0, x0, ya, x1, yb, h, o = {}) {
  const n = note(s),
    key = o.key ?? [x0, ya],
    g = come(y0, 'hedge', o, 0, ...key);
  hedge0(s, y0, x0, ya, x1, yb, h);
  if (g <= 0) drop(s, n);
  else if (g < 1) {
    const along = x1 - x0 > yb - ya,
      w = mix(0.25, 1, g),
      L = y0.hedge;
    shrink(
      s,
      n,
      along ? x0 : (x0 + x1) / 2,
      along ? (ya + yb) / 2 : ya,
      along ? 1 : w,
      along ? w : 1,
      mix(0.3, 1, g ** 0.9),
      mix(0.3, 1, g),
      g < 0.3 ? L : -1,
    );
  }
}
// Something to keep the hens out until there is a proper fence: stakes and wire, or split poles, put up a few yards at
// a time.
function rough(s, y0, a, b, gap, from, to) {
  const T = y0.T,
    along = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]),
    L = along ? b[0] - a[0] : b[1] - a[1],
    r = T.dice('rough', ...a, ...b),
    poles = r.chance(0.4),
    h = r.range(0.85, 1.1),
    n = Math.max(1, Math.round(L / r.range(2.2, 2.9))),
    at = (u, d, z) => (along ? [a[0] + u, a[1] + 0.06 + d, z] : [a[0] + 0.06 + d, a[1] + u, z]),
    M = (y0.stake ||= G(s, 'wood', 0x6a5d4c, { age: 0.5 })),
    shut = u => gap && u > gap[0] - 0.05 && u < gap[1] + 0.05;
  let last = null;
  for (let i = 0; i <= n; i++) {
    const u = Math.min(L - 0.08, (L * i) / n + (i && i < n ? r.range(-0.3, 0.3) : 0)),
      z = h * r.range(0.92, 1.2),
      lean = r.range(-0.05, 0.05),
      d = r.range(-0.03, 0.03);
    if (u < from || u > to || shut(u)) {
      last = null;
      continue;
    }
    const p = at(u, d, 0);
    s.box(p[0] - 0.035, p[1] - 0.035, 0, p[0] + 0.035 + (along ? 0 : lean * 0.3), p[1] + 0.035, z, M, 0.3);
    if (last && !(gap && last.u < gap[0] && u > gap[1]))
      for (const v of poles ? [0.42, 0.86] : [0.35, 0.62, 0.9]) {
        const e = poles ? 0.045 : 0.016,
          w0 = h * v + (poles ? last.k : 0),
          w1 = h * v + (poles ? lean : 0),
          m = poles ? M : y0.iron;
        s.quad(at(last.u, last.d, w0 - e), at(u, d, w1 - e), at(u, d, w1 + e), at(last.u, last.d, w0 + e), m, 0.5);
      }
    last = { u, d, k: lean };
  }
}
// dice of its own, for a fence the kit didn't have before (o.extra)
const fresh = (y0, a, b) => y0.T.dice('fence', ...a, ...b);
// o.when: when it goes up; [0, 0] if the builder put it there. o.at0: the year itself.
export function fence(s, y0, kind, a, b, o = {}) {
  if (o.extra) {
    const r = y0.r;
    y0.r = r.fork ? { fork: () => fresh(y0, a, b) } : r;
    try {
      return fence(s, y0, kind, a, b, { ...o, extra: 0 });
    } finally {
      y0.r = r;
    }
  }
  const T = y0.T,
    along = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]),
    L = along ? b[0] - a[0] : b[1] - a[1],
    n = note(s),
    key = [...a, ...b];
  if (!T || kind === 'none' || L < 0.4) return fence0(s, y0, kind, a, b, o);
  const live = kind === 'hedge',
    w = o.when ?? y0.when[live ? 'hedge' : along && a[1] < 1 ? 'front' : 'side'],
    t = o.at0 ?? T.when(w, live ? 'hedge' : 'fence', ...key),
    g = T.part(t, live ? y0.span.hedge : clamp(L / 14, 0.3, 1.6));
  fence0(s, y0, kind, a, b, { ...o, key, at0: t, grown: g });
  if (g >= 1) return;
  if (g <= 0) drop(s, n);
  else if (!live) upTo(s, n, along ? 'x' : 'y', along ? a[0] : a[1], 1, L * g);
  const w0 = o.rough ?? y0.when.rough;
  if (!w0 || t <= 0 || (live && g > 0.55)) return;
  const t0 = Math.min(t, T.when(w0, 'rough', ...key)),
    q = T.part(t0, clamp(L / 30, 0.1, 0.8));
  if (q > 0) rough(s, y0, a, b, o.gap, live ? 0 : L * g, L * q);
}
// Turned a few rows at a time, starting by the house. The weeds come back to it first when nobody digs.
export function beds(s, y0, x0, ya, x1, yb, o = {}) {
  const g = come(y0, 'beds', o, 1, x0, ya);
  beds0(s, y0, x0, ya, x1, yb, g);
}
export function flowers(s, y0, x0, ya, x1, yb, k = 1, o = {}) {
  const n = note(s),
    g = come(y0, 'flowers', o, 1, x0, ya);
  flowers0(s, y0, x0, ya, x1, yb, k);
  if (g <= 0) drop(s, n);
  else if (g < 1)
    x1 - x0 > yb - ya
      ? upTo(s, n, 'x', x0, 1, (x1 - x0) * mix(0.3, 1, g))
      : upTo(s, n, 'y', ya, 1, (yb - ya) * mix(0.3, 1, g));
}
// A privy (anything with a heart in its door) can't be done without. The rest are put up when there are boards to
// spare.
// o.extra: a hut the kit didn't have before, which throws dice of its own.
export function hut(s, y0, x0, ya, x1, yb, h, low, o = {}) {
  const n = note(s),
    r = y0.r;
  if (o.extra) y0.r = y0.T.dice('hut', x0, ya);
  const F = hut0(s, y0, x0, ya, x1, yb, h, low, o);
  y0.r = r;
  const T = y0.T,
    w = o.when ?? (o.heart === 0 ? y0.when.shed : [0, 0]);
  if (T && w && !(o.at0 === undefined && w[1] <= 0)) {
    const k = building(T, o.at0 ?? Math.max(y0.from ?? -99, T.when(w, 'shed', x0, ya)));
    if (k < 3) {
      if (k === 2) {
        risen(s, n, h * 0.62);
      } else drop(s, n);
      if (k) frame(s, y0, x0, ya, x1, yb, h, low);
    }
  }
  return F;
}
// Posts and rails, before the boards and the roof go on.
function frame(s, y0, x0, ya, x1, yb, h, low) {
  const M = (y0.stake ||= G(s, 'wood', 0x6a5d4c, { age: 0.5 })),
    z = i => (i === low ? h - 0.3 : i === (low + 2) % 4 ? h : h - 0.15),
    H = [
      [x0, ya, 3, 0],
      [x1 - 0.09, ya, 0, 1],
      [x1 - 0.09, yb - 0.09, 1, 2],
      [x0, yb - 0.09, 2, 3],
    ].map(([x, y, a, b]) => {
      const t = [a, b].includes(low) ? h - 0.3 : h;
      s.box(x, y, 0, x + 0.09, y + 0.09, t, M, 0.3);
      return t;
    });
  void z;
  for (const [a, b, c, d, i] of [
    [x0, ya, x1, ya + 0.07, 0],
    [x1 - 0.07, ya, x1, yb, 1],
    [x0, yb - 0.07, x1, yb, 2],
    [x0, ya, x0 + 0.07, yb, 3],
  ]) {
    const t = Math.min(H[i], H[(i + 1) % 4]);
    s.box(a, b, t - 0.09, c, d, t, M, 0.4);
    if (i !== low) s.box(a, b, h * 0.45, c, d, h * 0.45 + 0.07, M, 0.4);
  }
}
const plain =
  (fn, kind, soft) =>
  (s, y0, x, y, ...a) => {
    const n = note(s);
    fn(s, y0, x, y, ...a);
    if (s.notes && come(y0, kind, 0, soft, x, y) > 0) s.notes.push([kind, n[0], s.n]);
    /* life/ asks where washing and hens are */ if (LEAVE[kind] || come(y0, kind, 0, soft, x, y) <= 0) drop(s, n);
  };
export const washing = plain(washing0, 'washing', 1),
  butt = plain(butt0, 'butt'),
  logs = plain(logs0, 'logs', 1),
  hens = plain(hens0, 'hens', 1),
  barrow = plain(barrow0, 'barrow', 1),
  barrel = plain(barrel0, 'barrel', 1);
export { tree0, bush0 };

// ---- The first years
// ------------------------------------------------------------------------------------------------------
// Ground the builders left: trodden bare all over, green again from the edges in, patch by patch.
export function bare(s, y0, W, D, o = {}) {
  const T = y0.T;
  if (!T || T.y > 4) return;
  const r = T.dice('bare'),
    Y0 = o.from ?? 0,
    H = D - Y0,
    k = o.every ?? Math.max(2.7, Math.sqrt((W * H) / 64)),
    nx = Math.max(3, Math.round(W / k)),
    ny = Math.max(3, Math.round(H / k)),
    M = [0x71614a, 0x76664c, 0x6c5c45, 0x7a6a50].map(h => G(s, 'dirt', h)),
    E = (o.paved ? [0x6a6050, 0x625a4c] : [0x5f5e3e, 0x66633f]).map(h => G(s, 'dirt', h)),
    cl = (v, m) => clamp(v, 0.02, m - 0.02);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const x = (W * (i + r.range(0.2, 0.8))) / nx,
        y = Y0 + (H * (j + r.range(0.2, 0.8))) / ny,
        edge = Math.min(x, W - x, D - y, 4) / 4,
        until = (0.25 + 1.5 * r() * r() + 1.5 * r() * edge) * T.keen,
        J = Array.from({ length: 8 }, () => r.range(0.72, 1.2)),
        m = r.pick(M),
        m2 = r.pick(E),
        z = 0.0206 + 0.0008 * r(),
        g = clamp(1.15 - T.y / until);
      if (g <= 0.04) continue;
      const ring = (q, z, m) => {
        const R = k * 1.02 * Math.min(1, Math.sqrt(g)) * q,
          P = J.map((v, n) => [
            cl(x + Math.cos((n / 8) * 6.2832) * R * v, W),
            Math.max(Y0 + 0.02, cl(y + Math.sin((n / 8) * 6.2832) * R * v, D)),
            z,
          ]);
        for (let n = 0; n < 8; n++) s.tri([x, y, z], P[n], P[(n + 1) % 8], m);
      };
      if (T.y > 0.1) ring(1.22, z - 0.0004, m2);
      ring(T.y > 0.1 ? 0.88 : 1, z + 0.0004, m);
    }
}
// What was left over: a stack of spare bricks, a heap of broken ones, sand, offcuts. Used up or carted away one by one.
// free(x, y, r): is there room?
export function leavings(s, y0, W, D, free, o = {}) {
  const T = y0.T;
  if (!T || T.y > 2.4) return;
  const r = T.dice('leavings'),
    B = G(s, 'brick', o.brick ?? 0x8e5240, { age: 0.1 }),
    M = G(s, 'rough', 0xb0a68c, { board: 0 }),
    L = G(s, 'rough', 0xa8926c, { age: 0.2, board: 0 }),
    spot = R => {
      for (let i = 0; i < 24; i++) {
        const x = r.range(R + 0.3, W - R - 0.3),
          y = r.range(o.from ?? 1.2, D - R - 0.4);
        if (free(x, y, R)) return [x, y];
      }
      return null;
    };
  const has = (a, b, k) => T.y < T.when([a, b], 'cleared', k);
  const p1 = spot(0.8),
    p2 = spot(1),
    p3 = spot(0.9),
    p4 = spot(1.2),
    q = Array.from({ length: 16 }, () => r());
  if (p1 && has(0.5, 2.3, 1)) {
    const [x, y] = p1,
      n = T.y < T.when([0.2, 0.7], 'cleared', 5) ? 3 : 1;
    const k = T.dice('bricks'),
      h = o.brick ?? 0x9a4f32,
      mix = [1, 0.86, 1.12, 0.74, 1.24].map(q =>
        [16, 8, 0].reduce((v, b) => v | (Math.min(255, Math.round(((h >> b) & 255) * q)) << b), 0),
      );
    stacks(s, k, { brick: mix }).bricks([x, y], 1.15, 0.72, n > 1 ? 0.8 : 0.3, 0.06 + 0.2 * k(), n > 1 ? 6 : 10);
  }
  if (p2 && has(0.15, 1.1, 2))
    for (let i = 0; i < 9; i++) {
      const a = q[i] * 6.28,
        d = 0.75 * Math.sqrt(q[(i * 5 + 3) % 16]),
        x = p2[0] + Math.cos(a) * d,
        y = p2[1] + Math.sin(a) * d,
        e = 0.1 + 0.13 * q[(i * 3 + 1) % 16],
        h = 0.12 + 0.28 * (1 - d);
      s.tri([x - e, y - e, 0], [x + e, y - e * 0.6, 0], [x, y, h], i % 3 ? B : M, q[i]);
      s.tri([x + e, y - e * 0.6, 0], [x + e * 0.3, y + e, 0], [x, y, h], i % 3 ? B : M, q[i]);
      s.tri([x + e * 0.3, y + e, 0], [x - e, y - e, 0], [x, y, h], i % 3 ? B : M, q[i]);
    }
  if (p3 && has(0.12, 0.7, 3))
    stacks(s, T.dice('sand')).heap(
      p3,
      0.85,
      0.44,
      s.material({ type: 'heap', c: srgb(0x9c8458), c2: srgb(0xb8a070), size: 0.04, age: 0.2 }),
      0.035,
    ); // sand
  if (p4 && has(0.2, 1.5, 4))
    for (let i = 0; i < 5; i++) {
      const a = 0.3 + q[i] * 0.5,
        c = Math.cos(a),
        n = Math.sin(a),
        l = 0.7 + 0.5 * q[i + 5],
        x = p4[0] - c * l + (q[i + 9] - 0.5) * 0.5,
        y = p4[1] - n * l + (q[i + 3] - 0.5) * 0.5,
        z = 0.06 + 0.05 * i;
      s.quad(
        [x, y, z],
        [x + c * 2 * l, y + n * 2 * l, z],
        [x + c * 2 * l - n * 0.14, y + n * 2 * l + c * 0.14, z],
        [x - n * 0.14, y + c * 0.14, z],
        L,
        q[i],
      );
    }
}
// Planks over the mud until feet have made a path worth the name; then the path, narrow at first.
export function trod(s, y0, x0, ya, x1, yb, z, mat, o = {}) {
  const T = y0.T,
    w = o.when ?? [0.12, 0.6],
    t = T ? T.when(w, 'path', x0, ya) : 0,
    g = T ? T.part(t, o.span ?? 2.2, 1) : 1;
  if (g >= 1) return sheet(s, x0, ya, x1, yb, z, mat);
  const tall = yb - ya > x1 - x0,
    c = tall ? (x0 + x1) / 2 : (ya + yb) / 2,
    h = ((tall ? x1 - x0 : yb - ya) / 2) * mix(0.42, 1, g);
  if (g > 0) tall ? sheet(s, c - h, ya, c + h, yb, z, mat) : sheet(s, x0, c - h, x1, c + h, z, mat);
  if (o.plank && T.y < t + 0.5) {
    const r = T.dice('plank', x0),
      M = G(s, 'wood', 0x98835f, { age: 0.15 });
    for (let y = ya + 0.15; y < yb - 0.6; y += 2.5) {
      const e = Math.min(yb - 0.1, y + 2.42),
        q = r.range(-0.1, 0.1);
      for (const d of [-0.24, 0.03])
        s.quad(
          [c + d + q, y, z + 0.07],
          [c + d + q + 0.22, y, z + 0.07],
          [c + d - q + 0.22, e, z + 0.07],
          [c + d - q, e, z + 0.07],
          M,
          r(),
        );
    }
  }
}
// NEW. A plank bunker with the coal in it, or just the heap against the wall.
export function coal(s, y0, x, y, o = {}) {
  const T = y0.T;
  if (!T || T.y < T.when(o.when ?? [0.3, 5], 'coal', x, y) || y0.st.empty > 0) return;
  const r = T.dice('coal', x, y),
    C = (y0.coalM ||= G(s, 'heap', 0x1e1c1b, { c2: srgb(0x393634), size: 0.1, plant: 1, round: 80 })),
    w = r.range(0.45, 0.65),
    h = r.range(0.4, 0.65);
  if (r.chance(0.6)) {
    s.box(x - w, y - 0.4, 0, x + w, y + 0.4, h, y0.wood, 0.3);
    mound(s, r, x, y, w - 0.06, 0.34, h - 0.02, 0.16, C);
  } else mound(s, r, x, y, w * 1.05, w * 0.9, 0.03, h * 0.75, C);
  for (let i = 0; i < 5; i++) {
    const a = r() * 6.28,
      d = w * r.range(1.05, 1.6),
      e = r.range(0.03, 0.07),
      X = x + Math.cos(a) * d,
      Y = y + Math.sin(a) * d;
    s.tri([X - e, Y - e, 0.035], [X + e, Y - e * 0.4, 0.035], [X, Y + e * 0.5, 0.035 + e * 1.4], C, r());
  }
}
// A small heap with a crumbled edge and no two sides alike.
function mound(s, r, x, y, Rx, Ry, z, H, m) {
  const n = 9,
    J = Array.from({ length: n }, () => [r.range(0.82, 1.12), r.range(0.42, 0.66), r.range(0.5, 0.8)]),
    P = (i, k) => {
      const a = (i / n) * 6.2832,
        j = J[i % n],
        q = k ? j[1] : j[0];
      return [x + Math.cos(a) * Rx * q, y + Math.sin(a) * Ry * q, k ? z + H * j[2] : z];
    },
    top = [x + r.range(-0.1, 0.1) * Rx, y + r.range(-0.1, 0.1) * Ry, z + H];
  for (let i = 0; i < n; i++) {
    s.quad2(P(i, 0), P(i + 1, 0), P(i + 1, 1), P(i, 1), m, r());
    s.tri(P(i, 1), P(i + 1, 1), top, m, r());
  }
}
// NEW. Paving taken up and put back in whatever came to hand.
export function patched(s, y0, x0, ya, x1, yb, z, mats, o = {}) {
  const T = y0.T;
  if (!T) return;
  const r = T.dice('patch', x0, ya);
  for (let i = 0; i < 2; i++) {
    const t = T.when(o.when ?? [4, 15], 'patch', x0, ya, i),
      a = r.range(0.4, 1),
      b = r.range(0.35, 0.8),
      x = r.range(x0 + a, x1 - a),
      y = r.range(ya + b, yb - b),
      m = r.pick(mats),
      go = r.chance(0.6);
    if (go && T.y >= t && x1 - x0 > 2.2 && yb - ya > 1.7) sheet(s, x - a, y - b, x + a, y + b, z + i * 0.0004, m);
  }
}
