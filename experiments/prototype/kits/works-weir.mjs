// The weir at Holm: a stone dam across the river with water sliding down its apron, sluices at the mill's end and walls
// where it meets the banks.
// It stands on nobody's plot, so it isn't a kit. README.md has the signature.
import { runs } from '../../buildings/water.mjs';
import { Scene, rng } from '../../buildings/core.mjs';
import { fbm } from '../../buildings/shade.mjs';
import { turn } from '../../buildings/lots.mjs';
import { start, block, pitch, strut, log, steps, SLATE, STONE, TRIM } from './works-parts.mjs';
import { cos, sin, tan } from '../core/sums.mjs';
export const WEIR = {
  slope: { w: 1.3, built: [1700, 1900], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM },
  steps: { w: 1, built: [1780, 1904], wall: 'stone', hex: STONE, slate: SLATE, trim: TRIM },
};

// weir(s, seed, o) -> height. Draws into s. The model's frame: x runs downstream, y towards the LEFT bank (looking
// downstream), z = 0 is the water BELOW the weir, and the origin is the middle of the crest's lower edge.
// o.W: river from bank to bank, 44. o.drop: how much higher the water stands above it, 1.9. o.deep: water below it at
// midstream, 2.2. o.skew: how far the crest is turned from straight across, in radians. o.mill: 1 sluices on the left
// bank, -1 on the right.
// o.work: 0 to 1, how much of the sluices is open. o.flow: 0 to 1, how much of the apron is under water, .85. o.style:
// slope or steps. Reaches 9 m upstream, 13 m downstream and 7 m into each bank, more with the skew.
export function weir(s, seed = 1, o = {}) {
  const { W = 44, drop = 1.9, deep = 2.2, skew = 0, mill = 1, work = 1, flow = 0.85 } = o,
    r = rng(seed * 101 + 29),
    st = {
      year: 1904,
      built: 1846,
      age: 0.4,
      ...o.state,
      work,
      style: o.style,
      roll: rng(seed * 977 + 5),
      hist: rng(seed * 1553 + 11),
    };
  s.info ||= {};
  const c = start(s, r, W, 30, st, WEIR),
    { m, name } = c,
    k = tan(skew),
    H = W / 2,
    id = seed % 97,
    at = (u, v, z) => [u + v * k, v, z],
    low = -deep - 0.5,
    thin = s.thin > 0.2;
  // Six-sided block in the slanted frame, its top free to slope along the river.
  const slab = (u0, u1, v0, v1, z0, za, zb, M, top = M) => {
    const P = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ],
      T = [za, zb, zb, za];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3;
      s.quad2(at(...P[i], z0), at(...P[j], z0), at(...P[j], T[j]), at(...P[i], T[i]), M);
    }
    s.quad2(...P.map((p, i) => at(...p, T[i])), top);
  };
  const sl = 3,
    bay = 2.3,
    pier = 0.7,
    sw = sl * bay + (sl + 1) * pier,
    va = mill > 0 ? -H : -H + sw,
    vb = mill > 0 ? H - sw : H,
    L = 6.4,
    top = drop - 0.1; // va..vb: the weir itself. sw: width of the sluices
  // Profile from the crest down to the toe, which lies under the lower water.
  const prof =
    name === 'steps'
      ? [
          [-1.7, top],
          [0, top],
          [0.35, top - 0.62],
          [2.2, top - 0.7],
          [2.5, top - 1.25],
          [4.4, top - 1.33],
          [4.7, -0.12],
          [L, -0.5],
        ]
      : [
          [-1.7, top],
          [0, top],
          [1.3, top - 0.32],
          [3, top - 0.92],
          [4.8, -0.05],
          [L, -0.6],
        ];
  const apron = m.M('stone', 0x7c7668, { plant: 1 }),
    moss = m.M('stone', 0x5c6248, { plant: 1 }),
    cell = thin ? 3 : 1.1,
    n = Math.round((vb - va) / cell),
    wet = [];
  for (let i = 0; i < n; i++) {
    const v0 = va + ((vb - va) * i) / n,
      v1 = va + ((vb - va) * (i + 1)) / n,
      w = fbm(i * cell * 0.28 + id, 4, 31);
    wet.push(w < 0.22 + 0.62 * flow);
    for (let j = 0; j < prof.length - 1; j++)
      s.quad2(
        at(prof[j][0], v0, prof[j][1]),
        at(prof[j + 1][0], v0, prof[j + 1][1]),
        at(prof[j + 1][0], v1, prof[j + 1][1]),
        at(prof[j][0], v1, prof[j][1]),
        j > 1 && fbm(i * 0.5 + id, j * 0.8, 17) > 0.52 ? moss : apron,
      );
  }
  s.quad2(at(-1.7, va, low), at(-1.7, vb, low), at(-1.7, vb, top), at(-1.7, va, top), apron);
  // The water: smooth and dark at the lip, whiter as it falls, broken at the foot.
  const water = hex =>
      s.material({
        type: 'water',
        c: hex,
        age: 0,
      }) /* how pale it is says how much of it is foam: see buildings/water.mjs */,
    W0 = water([0.03, 0.04, 0.036]),
    W1 = [
      [0.1, 0.13, 0.125],
      [0.13, 0.165, 0.16],
    ].map(h => water(h)),
    W2 = [
      [0.2, 0.24, 0.235],
      [0.25, 0.29, 0.285],
      [0.17, 0.21, 0.205],
    ].map(h => water(h)),
    W3 = [
      [0.36, 0.4, 0.39],
      [0.3, 0.345, 0.335],
      [0.42, 0.455, 0.445],
    ].map(h => water(h)),
    q = r.fork(),
    nw = Math.round((vb - va) / (thin ? 1.6 : 0.42)),
    up =
      name === 'steps'
        ? [
            [0.12, 0],
            [0.12, 0],
            [0.1, 1],
            [0.07, 1],
            [0.1, 2],
            [0.07, 1],
            [0.16, 2],
            [0.52, 2],
          ]
        : [
            [0.12, 0],
            [0.1, 0],
            [0.07, 1],
            [0.08, 1],
            [0.1, 2],
            [0.62, 2],
          ];
  for (let i = 0; i < nw; i++) {
    const v0 = va + ((vb - va) * i) / nw,
      v1 = va + ((vb - va) * (i + 1)) / nw,
      on = wet[Math.min(n - 1, Math.floor((i / nw) * n))],
      f = fbm(i * 0.6 + id, 2, 41);
    if (on)
      for (let j = 0; j < prof.length - 1; j++) {
        const a = prof[j],
          b = prof[j + 1],
          e = up[j][0],
          g = up[j + 1][0],
          kind = up[j][1] + (f > 0.56 ? 1 : f < 0.4 ? -1 : 0),
          M = j === 0 ? W0 : q.pick([W1, W1, W2, W3][Math.max(0, Math.min(3, kind + 1))]);
        s.quad2(at(a[0], v0, a[1] + e), at(b[0], v0, b[1] + g), at(b[0], v1, b[1] + g), at(a[0], v1, a[1] + e), M);
      }
    const foam = on ? q.range(0.7, 3.4) * (0.5 + f) : 0;
    if (foam > 0.6)
      s.quad2(
        at(L - 1.9, v0, 0.035),
        at(L - 1.9 + foam, v0, 0.035),
        at(L - 1.9 + foam * q.range(0.7, 1), v1, 0.035),
        at(L - 1.9, v1, 0.035),
        q.pick(W3),
      );
    if (on && q.chance(0.16)) {
      const u = L + q.range(1, 5);
      s.quad2(
        at(u, v0, 0.03),
        at(u + q.range(0.8, 2.4), v0 + 0.1, 0.03),
        at(u + q.range(0.6, 2), v1, 0.03),
        at(u + 0.2, v1, 0.03),
        q.pick(W2),
      );
    }
  }
  // Foam drifting on down the river, thinner and thinner.
  {
    const g = r.fork(),
      T = [
        [0.17, 0.185, 0.18],
        [0.145, 0.16, 0.155],
        [0.12, 0.13, 0.127],
      ].map(h => water(h)),
      nd = 14;
    for (let i = 0; i < nd; i++) {
      const v0 = va + ((vb - va) * i) / nd,
        v1 = va + ((vb - va) * (i + 1)) / nd;
      let u = L;
      for (let j = 0; j < 3; j++) {
        const e = u + g.range(4, 8);
        s.quad2(at(u, v0, 0.022), at(e, v0, 0.022), at(e, v1, 0.022), at(u, v1, 0.022), T[j]);
        u = e;
      }
    }
  }
  // Sluices: piers, timber frames, paddles on racks, and a gangway along them.
  {
    const v0 = mill > 0 ? H - sw : -H,
      deck = drop + 0.95;
    slab(-2.9, 1.7, v0, v0 + sw, low, -0.7, -0.7, m.stone);
    const open = Math.round(work * sl);
    for (let i = 0; i <= sl; i++) {
      const v = v0 + i * (bay + pier);
      slab(-3.4, 2.2, v, v + pier, low, drop + 0.55, drop + 0.55, m.wall, m.trim);
      s.quad2(
        at(-3.4, v, low),
        at(-4.1, v + pier / 2, low),
        at(-4.1, v + pier / 2, drop + 0.55),
        at(-3.4, v, drop + 0.55),
        m.wall,
      );
      s.quad2(
        at(-3.4, v + pier, low),
        at(-4.1, v + pier / 2, low),
        at(-4.1, v + pier / 2, drop + 0.55),
        at(-3.4, v + pier, drop + 0.55),
        m.wall,
      );
      s.tri(at(-3.4, v, drop + 0.55), at(-4.1, v + pier / 2, drop + 0.55), at(-3.4, v + pier, drop + 0.55), m.trim);
    }
    const beam = (a, b, w, M = m.tarred) => strut(s, a, b, w, w, M);
    for (let i = 0; i < sl; i++) {
      const a = v0 + pier + i * (bay + pier),
        b = a + bay,
        lift = i < open ? 1.15 : 0;
      for (const v of [a + 0.1, b - 0.1]) beam(at(-1, v, -0.6), at(-1, v, drop + 2.7), 0.24);
      beam(at(-1, a - 0.2, drop + 2.7), at(-1, b + 0.2, drop + 2.7), 0.28);
      slab(-1.12, -0.92, a + 0.2, b - 0.2, -0.7 + lift, drop + 0.25 + lift, drop + 0.25 + lift, m.plank);
      for (const t of [0.3, 0.7])
        beam(at(-1, a + bay * t, drop + 0.2 + lift), at(-1, a + bay * t, drop + 3.1 + lift * 0.5), 0.11, m.iron);
      s.box(
        ...(p => [p[0] - 0.22, p[1] - 0.22, drop + 2.8])(at(-1, a + bay / 2, 0)),
        ...(p => [p[0] + 0.22, p[1] + 0.22, drop + 3.2])(at(-1, a + bay / 2, 0)),
        m.iron,
      );
      s.quad2(at(-3.4, a, drop + 0.01), at(-1, a, drop + 0.01), at(-1, b, drop + 0.01), at(-3.4, b, drop + 0.01), W0);
      s.quad2(at(-1, a, 0.04), at(2.2, a, 0.04), at(2.2, b, 0.04), at(-1, b, 0.04), lift ? W2[1] : W0);
      if (lift)
        for (let j = 0; j < 5; j++) {
          const x = a + (bay * j) / 5;
          s.quad2(
            at(-0.9, x, 0.1),
            at(2.6 + q.range(0, 4.5), x + 0.06, 0.05),
            at(2.6 + q.range(0, 4), x + bay / 5, 0.05),
            at(-0.9, x + bay / 5, 0.1),
            q.pick(W3),
          );
        }
    }
    slab(0.1, 1.3, v0 - 0.1, v0 + sw + 0.1, deck - 0.5, deck - 0.4, deck - 0.4, m.plank);
    for (const u of [0.15, 1.25]) {
      for (let i = 0; i <= sl * 2; i++) {
        const v = v0 + (sw * i) / (sl * 2);
        if (!thin) beam(at(u, v, deck - 0.4), at(u, v, deck + 0.65), 0.09, m.plank);
      }
      for (const z of [0.2, 0.62]) if (!thin) beam(at(u, v0, deck + z), at(u, v0 + sw, deck + z), 0.08, m.plank);
    }
  }
  // Where it meets the banks: walls along the water, high upstream, stepping down below, turned back into the bank at
  // both ends.
  for (const e of [-1, 1]) {
    const w = (u0, u1, a, b, z0, za, zb = za) => {
      const [p, q] = e > 0 ? [H + a, H + b] : [-H - b, -H - a];
      slab(u0, u1, p, q, z0, za, zb, m.wall);
      slab(u0 - 0.08, u1 + 0.08, p - 0.08, q + 0.08, Math.min(za, zb) === za ? za : zb, za + 0.18, zb + 0.18, m.trim);
    };
    const hi = drop + 0.75;
    w(-8, 1.6, -0.25, 0.55, low, hi);
    w(1.6, 5.2, -0.25, 0.55, low, hi - 0.55);
    w(5.2, 8.8, -0.25, 0.55, low, hi - 1.15);
    w(-8, -7.3, 0.55, 6, 0.3, hi);
    w(8.1, 8.8, 0.55, 6, -0.4, hi - 1.15);
    slab(-7.3, 1.6, ...(e > 0 ? [H + 0.55, H + 3] : [-H - 3, -H - 0.55]), 0.6, hi - 0.06, hi - 0.06, m.stone);
  }
  // The keeper's hut by the sluices, and what the last flood left on the crest.
  {
    const y = mill * (H + 4.3),
      x = y * k - 4,
      z = drop + 0.85;
    s.push(x, 0, z);
    const B = block(c, -2, y - 1.6, 2, y + 1.6, 2.5, 1, { bay: 2, w: 0.8, h: 1, sill: 0.9 });
    pitch(c, B, { axis: 'x', rise: 1.4 });
    s.box(-2.15, y - 1.75, -1.6, 2.15, y + 1.75, 0.12, m.stone);
    steps(B.F[mill > 0 ? 0 : 2], m, 1.2, 0.9, 2, 0);
    s.pop();
  }
  if (r.chance(0.7)) {
    const v = va + (vb - va) * r.range(0.25, 0.75),
      p = at(-1.2, v, drop - 0.05);
    log(s, p[0], p[1], p[2], 5.5, 0.22, 'y', m.under, 6);
    strut(s, [p[0], p[1] + 4, p[2] + 0.3], [p[0] + 1.2, p[1] + 5.3, p[2] + 1.1], 0.12, 0.12, m.under);
    strut(s, [p[0], p[1] + 3, p[2] + 0.2], [p[0] - 0.9, p[1] + 4.2, p[2] + 0.8], 0.1, 0.1, m.under);
  }
  return drop + 3.6;
}
// The record's weir as a model in the place's own frame, like raise(): x and y are region minus place.at, and z = 0 is
// z in region metres, the water below it. mill: the side the works using it stands on.
export function raiseWeir(w, id, lod) {
  const t = w.things[id];
  if (t?.kind !== 'weir') throw Error(`${id} is not a weir`);
  const [ox, oy] = w.places[t.place].at,
    s = Object.assign(new Scene(), lod);
  s.info = {};
  const b = Object.values(w.buildings).find(b => b.place === t.place && b.kit === 'mill' && b.gone == null),
    m = b && w.plots[b.plot].poly.reduce((a, p, i, P) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]),
    mill = m ? Math.sign(-(m[0] - t.x) * sin(t.a) + (m[1] - t.y) * cos(t.a)) || 1 : 1,
    f = b?.firm && w.firms[b.firm];
  const work = t.work ?? b?.state.work ?? ((f && !f.open) || b?.state.empty ? 0 : 1),
    height = weir(s, t.seed ?? w.seed, { W: t.W, drop: t.drop ?? 1.9, skew: t.skew ?? t.a, mill, work }),
    at = [t.x - ox, t.y - oy];
  turn(s, at, t.a);
  for (let i = 0; i < s.n; i++) if (s.mats[s.mat[i]].type === 'water') s.seed[i] = runs(t.a);
  return { s, height, at, a: t.a, z: t.z };
}
