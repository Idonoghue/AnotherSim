// What years do to the outside of a building that people live in: creepers on the walls, green low on the north side,
// soot on the chimneys, patches and repairs. None of it is neglect: windows, doors and gutters are kept clear.
// setting(poly, a) -> { turn, damp, town }   which way the kit's x axis points, how damp the spot is, how much smoke
// hangs over it (0..1). raise() hands it to the kits; without it a building guesses from its seed.
// A kit says where its walls are: (st.walls ||= []).push({ box: [x0, y0, x1, y1], z, axis, rise, clip, wall, kit,
// sides, kinds, much, key }). clothe() does the rest, after the kit has drawn itself, with dice of its own.
import { srgb, fbm } from '../../buildings/shade.mjs';
import { leafSeed, KIN, SOLID } from '../../buildings/leaf.mjs';
import { card } from '../../buildings/greenery.mjs';
import { CENTRES, RIVER, BROOK, HALF, marsh, woods } from '../world/region.mjs';
import { clamp, odds, dice } from './years.mjs';
import { marks } from './blank.mjs';
const mix = (a, b, t) => a + (b - a) * t;
// the places that live by a mill, a pit or their size. The others burn wood and a little coal
const SMOKE = { marrable: 1, holm: 0.9, stennet: 0.85 };
export function setting(poly, a = 0) {
  let x = 0,
    y = 0;
  for (const p of poly) {
    x += p[0] / poly.length;
    y += p[1] / poly.length;
  }
  const far = Math.min(Math.max(0, RIVER.d(x, y) - HALF), BROOK.d(x, y));
  let near = 1e9,
    smoke = 0.15;
  for (const k in CENTRES) {
    const d = Math.hypot(CENTRES[k][0] - x, CENTRES[k][1] - y);
    if (d < near) {
      near = d;
      smoke = SMOKE[k] ?? 0.15;
    }
  }
  let wood = woods(x, y);
  for (const [u, v] of [
    [70, 0],
    [-70, 0],
    [0, 70],
    [0, -70],
  ])
    wood = Math.max(wood, 0.7 * woods(x + u, y + v));
  return {
    quarter:
      Math.floor(x / 75) * 1009 +
      Math.floor(y / 75) /* houses built near one another in the same ten years share a load of slates: loadOf() */,
    turn: a,
    damp: Math.round(100 * clamp(0.12 + 0.9 * Math.exp(-far / 110) + 0.7 * marsh(x, y) + 0.5 * wood)) / 100,
    town: Math.round(100 * smoke * Math.exp(-((near / 260) ** 2))) / 100,
  };
}
const settingOf = (st, T) => ({
  turn: st.turn ?? T.odds('bearing') * 6.2832,
  damp: st.damp ?? 0.1 + 0.5 * T.odds('damp'),
  town: st.town ?? 0.4,
});
// How much sun a side of the kit gets: 1 due south, -1 due north. Sides: 0 street, 1 right, 2 back, 3 left.
const sunOn = (side, turn) => {
  const [x, y] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ][side];
  return -(Math.sin(turn) * x + Math.cos(turn) * y);
};

// ---- The plants
// --------------------------------------------------------------------------------------------------------------
// sort and kin are how Look's shaders dress a leaf by the season (buildings/leaf.mjs, view/season.mjs). 'creeper' and
// 'wisteria' are asked for; the second name serves until they are there.
// thick: how deep the coat is in metres. open: the share of it where the wall shows through. tip: how far a spray turns
// from lying flat on the wall. Ivy and Virginia creeper hug it; the rest are looser, with stems to be seen.
const PLANTS = {
  ivy: {
    hex: [0x46632e, 0x567439],
    sort: 'evergreen',
    kin: ['evergreen'],
    e: 0.27,
    reach: 1.15,
    thick: 0.09,
    open: 0.1,
    tip: 0.14,
  },
  creeper: {
    hex: [0x455e2c, 0x506a31],
    sort: 'leaf',
    kin: ['creeper', 'beech'],
    e: 0.3,
    reach: 1.2,
    thick: 0.035,
    open: 0.07,
    tip: 0.07,
  },
  wisteria: {
    hex: [0x5c6d38, 0x67783d],
    sort: 'leaf',
    kin: ['wisteria', 'garden'],
    e: 0.3,
    reach: 1,
    thick: 0.17,
    open: 0.42,
    tip: 0.4,
    bloom: [0x9884b4, 0.24, 'may'],
    low: 0.35,
  },
  vine: {
    hex: [0x4e6230, 0x586c35],
    sort: 'leaf',
    kin: ['garden'],
    e: 0.32,
    reach: 0.85,
    thick: 0.12,
    open: 0.32,
    tip: 0.3,
    low: 0.3,
  },
  rose: {
    hex: [0x44602c, 0x50692f],
    sort: 'leaf',
    kin: ['garden'],
    e: 0.24,
    reach: 0.62,
    thick: 0.16,
    open: 0.46,
    tip: 0.45,
    bloom: [[0xd8a49c, 0xeadfcc, 0xb4504a], 0.2, 'leaf'],
    low: 0.1,
  },
};
// how readily people let something grow on such a wall
const STANDS = { stone: 0.66, plain: 0.55, brick: 0.52, wood: 0.14, clap: 0.1, corr: 0 };
// One spray of leaves on a wall. EVERY leaf on a wall goes through here: to draw them another way, change this. u, v:
// where on the wall; d: how far out; n: which way the wall looks, in the kit's frame.
function sprig(s, at, r, u, v, d, e, mat, bright, n, sort, tip = 0.3) {
  card(
    s,
    r,
    at(u, v, d),
    [n[0], n[1], (n[2] || 0) + tip * 0.4],
    e,
    mat,
    leafSeed(clamp(bright), [n[0] + r.range(-0.3, 0.3), n[1] + r.range(-0.3, 0.3), 0.35 + r.range(-0.2, 0.3)], sort),
    { tip },
  );
}
// GRAIN: larger leaves, and fewer, on larger walls
const NORMAL = [
    [0, -1, 0],
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
  ],
  GRAIN = { church: 1.55, school: 1.3, terrace: 1.45, inn: 1.3, villa: 1.4 };

// The four sides of a block as strips that follow one another round it, so a plant can turn the corner.
function sidesOf(q) {
  const [x0, y0, x1, y1] = q.box,
    z = q.z,
    r = q.rise || 0,
    cap = r * (1 - (q.clip || 0));
  return [0, 1, 2, 3].map(i => {
    const W = i % 2 ? y1 - y0 : x1 - x0,
      end = r && (q.axis === 'x' ? i % 2 === 1 : i % 2 === 0),
      at =
        i === 0
          ? (u, v, d) => [x0 + u, y0 - d, v]
          : i === 1
            ? (u, v, d) => [x1 + d, y0 + u, v]
            : i === 2
              ? (u, v, d) => [x1 - u, y1 + d, v]
              : (u, v, d) => [x0 - d, y1 - u, v];
    return {
      i,
      W,
      end,
      at,
      top: u => (end ? z + Math.min(cap, r * (1 - Math.abs((2 * u) / W - 1))) : z),
      n: NORMAL[i],
    };
  });
}
// Windows and doors, wherever the kit put them: whatever is made of glass, or marked as a hole, close to this side.
function openings(s, from, to, side, q) {
  const L = [],
    k = side.i % 2 ? 0 : 1,
    wall = [q.box[1], q.box[2], q.box[3], q.box[0]][side.i],
    out = side.i === 0 || side.i === 3 ? -1 : 1,
    base = side.i === 0 ? q.box[0] : side.i === 1 ? q.box[1] : side.i === 2 ? q.box[2] : q.box[3],
    dir = side.i < 2 ? 1 : -1;
  for (let i = from; i < to; i++) {
    const m = s.mats[s.mat[i]];
    if (m.type !== 'glass' && !m.hole) continue;
    let u0 = 1e9,
      u1 = -1e9,
      v0 = 1e9,
      v1 = -1e9,
      ok = 1;
    for (let c = 0; c < 9; c += 3) {
      const p = [s.pos[i * 9 + c] - s.t.x, s.pos[i * 9 + c + 1] - s.t.y, s.pos[i * 9 + c + 2] - s.t.z],
        d = (p[k] - wall) * out,
        u = (p[1 - k] - base) * dir;
      if (d < -0.6 || d > 1.3) {
        ok = 0;
        break;
      }
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, p[2]);
      v1 = Math.max(v1, p[2]);
    }
    if (ok && u1 > 0 && u0 < side.W) {
      const o = L.find(h => Math.abs(h[0] - u0) < 0.02 && Math.abs(h[2] - v0) < 0.02 && Math.abs(h[1] - u1) < 0.02);
      if (!o) L.push([u0, u1, v0, v1]);
    }
  }
  return L;
}
// How far a plant has got. g: 0 to 1. Its outline is a hill with a ragged edge, and only ever moves outward.
const field = (g, H, S, id, low) => (U, v) => {
  const h = Math.max(0.35, H * g ** 0.72),
    w = Math.max(0.25, S * g ** 0.9) * (low ? mix(low, 1, clamp(v / 2.2)) : mix(0.75, 1, clamp(v / 1.5)));
  return (
    1 -
    0.72 * (v / h) ** 2 -
    0.8 * (U / w) ** 2 +
    1.05 * (fbm(U * 0.5 + id, v * 0.5, 7) - 0.5) +
    0.3 * (fbm(U * 1.9 + id, v * 1.9, 9) - 0.5)
  );
};

function grow(s, st, T, q, plan, from, to, K) {
  const { side, root, kind, g, id } = plan,
    big = GRAIN[q.kit] || 1,
    STEP = 0.5 * big,
    P = { ...PLANTS[kind], e: PLANTS[kind].e * 1.45 * big },
    S4 = sidesOf(q),
    r = dice(T.key, 'leaves', id),
    empty = st.empty || 0,
    wild = clamp((empty - 2) / 7),
    mats = (K[kind] ||= {
      leaf: P.hex.map(h =>
        s.material({
          type: 'leaf',
          c: srgb(h),
          age: 0,
          dry: Math.max(0, KIN.indexOf(P.kin.find(k => KIN.includes(k)) || 'garden')),
        }),
      ),
      bark: s.material({ type: 'bark', c: srgb(0x5a4c3e), plant: 1, age: 0.3, ridge: 0.7, axis: [0, 0, 1] }),
    });
  const bloom =
    P.bloom &&
    (mats.bloom ??= s.material({
      type: 'leaf',
      c: srgb([].concat(P.bloom[0])[Math.floor(T.odds('bloom') * [].concat(P.bloom[0]).length)]),
      age: 0,
    }));
  // aged: the few very old ones that bulge at the top and over a gutter
  const home = S4[side],
    ground = u => {
      const p = home.at(u, 0.4, 0.5),
        [X, Y] = s.xf(p[0], p[1], 0);
      return (
        !K.masses.some(m => X > m[0] && X < m[3] && Y > m[1] && Y < m[4] && m[2] < s.t.z + 1) &&
        !K.holes[side].some(o => u > o[0] - 0.25 && u < o[1] + 0.25 && o[2] < 0.8)
      );
    },
    foot = [root, 0.06, 0.94, 0.3, 0.7, 0.5].find(k => ground(k * home.W)),
    u0 = (foot ?? root) * home.W,
    tall = Math.max(home.top(home.W / 2), q.z) + 0.8,
    f = field(
      Math.min(1.15, g + 0.35 * wild),
      tall * 1.55 * plan.vigour * P.reach + (P.low ? 0 : 0.8),
      (4.2 + 0.85 * home.W) * plan.vigour * P.reach,
      (id * 37) % 90,
      P.low,
    ),
    bulk = P.thick * (0.6 + 0.5 * g) * (q.slim ?? 1),
    aged = g > 0.95 && T.y > 48 && T.odds('aged', id) < 0.22;
  if (foot === undefined) return false; // a scullery stands there: nothing to root in
  {
    // the stem, always: it is all there is in the first years, and all that is left of a wisteria in winter
    const h = Math.min(tall * 0.7, 0.6 + tall * 0.8 * g),
      w = 0.02 + 0.05 * g;
    let p = [u0, 0];
    for (let i = 1; i <= 3; i++) {
      const e = [clamp(u0 + (T.odds('stem', id, i) - 0.5) * 0.5 * i, 0.1, home.W - 0.1), (h * i) / 3],
        k = w * (1 - 0.22 * i);
      if (
        e[1] < home.top(e[0]) - 0.2 &&
        !K.holes[side].some(o => e[0] > o[0] - 0.1 && e[0] < o[1] + 0.1 && e[1] > o[2] && e[1] < o[3])
      )
        s.quad(
          home.at(p[0] - k, p[1], 0.05),
          home.at(p[0] + k, p[1], 0.05),
          home.at(e[0] + k * 0.8, e[1], 0.05),
          home.at(e[0] - k * 0.8, e[1], 0.05),
          mats.bark,
        );
      p = e;
    }
  }
  for (const step of [0, 1, -1]) {
    // this side, then round the corner to the next on either hand
    const j = (side + step + 4) % 4,
      F = S4[j];
    if (q.sides && !q.sides.includes(j)) continue;
    const shift = step === 0 ? -u0 : step === 1 ? home.W - u0 : -u0 - F.W,
      H = K.holes[j],
      nu = Math.max(1, Math.round(F.W / STEP)),
      du = F.W / nu,
      nv = Math.ceil(Math.max(F.top(F.W / 2), F.top(0)) / STEP),
      on = new Uint8Array(nu * nv);
    let any = 0;
    const clear = (u, v) => {
      if (v > F.top(u) - 0.16 + 0.3 * wild) return false;
      for (const o of H) {
        const m = 0.1 - 0.2 * wild;
        if (
          u > o[0] - m &&
          u < o[1] + m &&
          v > o[2] - m &&
          v < o[3] + m &&
          !(wild > 0 && odds(id, 'over', o[0], o[2], Math.round(u * 1.4), Math.round(v * 1.4)) < wild * 0.85)
        )
          return false;
      }
      const p = F.at(u, v, 0.5),
        [X, Y] = s.xf(p[0], p[1], 0);
      return !K.masses.some(
        m => X > m[0] && X < m[3] && Y > m[1] && Y < m[4] && v + s.t.z > m[2] - 0.1 && v + s.t.z < m[5] + 0.1,
      );
    };
    for (let b = 0; b < nv; b++)
      for (let a = 0; a < nu; a++) {
        const u = (a + 0.5) * du,
          v = (b + 0.5) * STEP;
        if (f(u + shift, v) > 0.3 && clear(u, v)) {
          on[b * nu + a] = 1;
          any++;
        }
      }
    {
      // nothing hangs in the air: keep what is joined to the foot, or to the corner it came round
      const seen = new Uint8Array(nu * nv),
        todo = [];
      for (let b = 0; b < nv; b++)
        for (let a = 0; a < nu; a++)
          if (
            on[b * nu + a] &&
            (step === 0 ? b < 3 && Math.abs((a + 0.5) * du - u0) < 1.4 : step === 1 ? a === 0 : a === nu - 1)
          ) {
            seen[b * nu + a] = 1;
            todo.push(b * nu + a);
          }
      while (todo.length) {
        const i = todo.pop(),
          a = i % nu;
        for (const [k, ok] of [
          [i - 1, a > 0],
          [i + 1, a < nu - 1],
          [i - nu, i >= nu],
          [i + nu, i + nu < nu * nv],
          [i + nu + 1, a < nu - 1 && i + nu < nu * nv],
          [i + nu - 1, a > 0 && i + nu < nu * nv],
        ])
          if (ok && on[k] && !seen[k]) {
            seen[k] = 1;
            todo.push(k);
          }
      }
      any = 0;
      for (let i = 0; i < on.length; i++) {
        on[i] = wild ? on[i] : seen[i];
        any += on[i];
      }
    }
    if (!step) {
      let room = 0;
      for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) if (clear((a + 0.5) * du, (b + 0.5) * STEP)) room++;
      plan.cover = any / Math.max(1, room);
    }
    if (!any) continue;
    const is = (a, b) => a >= 0 && b >= 0 && a < nu && b < nv && on[b * nu + a],
      pt = (a, b) => {
        const e = !is(a, b) || !is(a - 1, b) || !is(a, b - 1) || !is(a - 1, b - 1) ? 0.1 : 0.16;
        return F.at(
          clamp(a * du + (odds(id, j, 'x', a, b) - 0.5) * e, 0, F.W),
          Math.max(
            0,
            Math.min(b * STEP + (odds(id, j, 'y', a, b) - 0.5) * e, F.top(clamp(a * du, 0, F.W)) - 0.05 + wild),
          ),
          0.02 + bulk * 0.3 * odds(id, j, 'z', a, b),
        );
      },
      dark = leafSeed(0.24, [F.n[0], F.n[1], 0.3], P.sort) - SOLID,
      deep = (a, b) => f((a + 0.5) * du + shift, (b + 0.5) * STEP) > 0.3,
      inner = (a, b) => is(a, b) && deep(a - 1, b) && deep(a + 1, b) && deep(a, b + 1);
    // A dark skin behind, but never at the edge, where the leaves themselves are the outline.
    const used = new Uint8Array(nu * nv);
    for (let b = 0; b < nv; b++)
      for (let a = 0; a < nu; a++) {
        if (P.open > 0.2) break;
        if (!inner(a, b) || used[b * nu + a] || odds(id, j, 'gap', a, b) < P.open) continue;
        const two =
            inner(a + 1, b) &&
            inner(a, b + 1) &&
            inner(a + 1, b + 1) &&
            !used[b * nu + a + 1] &&
            !used[(b + 1) * nu + a] &&
            !used[(b + 1) * nu + a + 1],
          k = two ? 2 : 1;
        for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) used[(b + y) * nu + a + x] = 1;
        s.quad2(pt(a, b), pt(a + k, b), pt(a + k, b + k), pt(a, b + k), mats.leaf[0], dark);
      }
    for (let b = 0; b < nv; b++)
      for (let a = 0; a < nu; a++) {
        if (!is(a, b)) continue;
        const own = dice(id, j, a, b),
          rim = !inner(a, b),
          n = rim ? 2 : 1,
          up = clamp(((b + 0.5) * STEP) / Math.max(1, F.top(F.W / 2)));
        if (own() < P.open * (rim ? 0.5 : 1)) continue;
        for (let i = 0; i < n; i++) {
          const u = (a + own.range(0.15, 0.85)) * du,
            v = (b + own.range(0.15, 0.85)) * STEP,
            fl = bloom && own() < P.bloom[1] * clamp(g * 3);
          if (
            v > F.top(u) - 0.22 + wild ||
            (wild < 0.2 && H.some(o => u > o[0] - 0.24 && u < o[1] + 0.24 && v > o[2] - 0.24 && v < o[3] + 0.24))
          )
            continue;
          sprig(
            s,
            F.at,
            own,
            u,
            fl && kind === 'wisteria' ? v - 0.15 : v,
            0.03 + bulk * own.range(0.25, 1) * (aged ? 1 + 1.6 * up * up : 1),
            P.e * (fl ? 0.6 : rim ? 0.62 : 1) * (0.85 + 0.2 * g),
            fl ? bloom : mats.leaf[rim || own.chance(0.2) ? 1 : 0],
            fl ? own.range(0.6, 1) : rim ? own.range(0.6, 0.95) : own.range(0.3, 0.58) + 0.12 * up,
            F.n,
            fl ? P.bloom[2] : P.sort,
            P.tip,
          );
        }
      }
    // Round a corner the coat is one piece: sprays set across the angle, so no bare arris shows between the two sides.
    if (!step && P.open < 0.2)
      for (const [c, way] of [
        [0, -1],
        [nu - 1, 1],
      ]) {
        const m = S4[(j + way + 4) % 4];
        if (q.sides && !q.sides.includes(m.i)) continue;
        for (let b = 0; b < nv; b++) {
          const own = dice(id, 'arris', c, b),
            v = (b + own.range(0.3, 0.7)) * STEP,
            d = 0.02 + bulk * 0.4;
          if (!is(c, b) || v > F.top(0) - 0.2 || !clear(way < 0 ? 0.02 : F.W - 0.02, v) || own() < P.open) continue;
          sprig(
            s,
            F.at,
            own,
            way < 0 ? -d : F.W + d,
            v,
            d,
            P.e * 0.8,
            mats.leaf[own.chance(0.3) ? 1 : 0],
            own.range(0.35, 0.65),
            [F.n[0] + m.n[0], F.n[1] + m.n[1], 0],
            P.sort,
            P.tip,
          );
        }
      }
    // Runners: a stem and a leaf or two, feeling their way ahead of the rest.
    if (!wild)
      for (let b = 1; b < nv; b++)
        for (let a = 0; a < nu; a++) {
          if (is(a, b)) continue;
          const from = is(a, b - 1) ? 0 : is(a - 1, b - 1) ? -1 : is(a + 1, b - 1) ? 1 : 9;
          if (from === 9 || odds(id, j, 'runner', a, b) > 0.3 || !clear((a + 0.5) * du, (b + 0.8) * STEP)) continue;
          const own = dice(id, j, 'runs', a, b),
            u1 = (a + 0.5 + own.range(-0.3, 0.3)) * du,
            u0 = (a + from + 0.5) * du,
            z0 = (b - 0.3) * STEP,
            z1 = (b + own.range(0.35, 0.95)) * STEP;
          s.quad(
            F.at(u0 - 0.012, z0, 0.03),
            F.at(u0 + 0.012, z0, 0.03),
            F.at(u1 + 0.008, z1, 0.02),
            F.at(u1 - 0.008, z1, 0.02),
            mats.bark,
          );
          sprig(
            s,
            F.at,
            own,
            u1,
            z1,
            0.04,
            P.e * own.range(0.34, 0.5),
            mats.leaf[1],
            own.range(0.65, 1),
            F.n,
            P.sort,
            P.tip,
          );
        }
    if (P.open > 0.2 && !step)
      for (let i = 0; i < 6; i++) {
        // the framework of a loose plant, tied in fan-wise
        const own = dice(id, 'arm', i),
          a = own.int(0, nu - 1),
          b = own.int(1, Math.max(1, nv - 1));
        if (!is(a, b) || !is(a, Math.max(0, b - 1))) continue;
        const u1 = (a + 0.5) * du,
          z1 = (b + 0.5) * STEP,
          um = u0 + (u1 - u0) * 0.35,
          zm = z1 * 0.62,
          w = 0.012 + 0.016 * g;
        for (const [p, v, e, z] of [
          [u0, 0.1, um, zm],
          [um, zm, u1, z1],
        ])
          s.quad(
            F.at(p - w, v, 0.05),
            F.at(p + w, v, 0.05),
            F.at(e + w * 0.7, z, 0.06),
            F.at(e - w * 0.7, z, 0.06),
            mats.bark,
          );
      }
  }
  // Under a gutter a very old plant, and only that, leans out past it, trimmed to a line: from above that fringe is
  // most of what there is to see of a low wall.
  if (aged && !wild)
    for (const step of [0, 1, -1]) {
      const j = (side + step + 4) % 4,
        F = S4[j];
      if (F.end || (q.sides && !q.sides.includes(j))) continue;
      const shift = step === 0 ? -u0 : step === 1 ? home.W - u0 : -u0 - F.W,
        z = F.top(0),
        H = K.holes[j];
      for (let u = 0.25; u < F.W; u += 0.42 * big) {
        const o = dice(id, 'gutter', j, u),
          p = F.at(u, z - 0.3, 0.6),
          [X, Y] = s.xf(p[0], p[1], 0);
        if (
          f(u + shift, z - 0.4) < 0.3 ||
          K.masses.some(m => X > m[0] && X < m[3] && Y > m[1] && Y < m[4] && z + s.t.z < m[5] + 0.3)
        )
          continue;
        const low = H.some(h => u > h[0] - 0.15 && u < h[1] + 0.15 && h[3] > z - 0.75);
        sprig(
          s,
          F.at,
          o,
          u,
          z - (low ? 0.02 : 0.16) + o.range(-0.06, 0.06),
          (0.28 + 0.12 * o()) * (q.slim ? 0.8 : 1),
          P.e * (low ? 0.6 : 0.75),
          mats.leaf[o.int(0, 1)],
          o.range(0.55, 0.95),
          [F.n[0], F.n[1], 0.8],
          P.sort,
        );
      }
    }
  // Up the chimney at the end it stands by.
  if (kind === 'ivy' && g > 0.8 && (T.odds('up the chimney', id) < 0.5 || wild))
    for (const [x, y, z0, z1, along] of s.stacks || []) {
      const near = Math.min(
        ...[0, 1, -1].map(d => {
          const F = S4[(side + d + 4) % 4],
            p = F.at(F.W / 2, 0, 0);
          return Math.abs((side + d + 4) % 2 ? x - p[0] : y - p[1]);
        }),
      );
      if (near > 0.8) continue;
      const h = (z1 - z0) * clamp((g - 0.8) * 3.4, 0, 0.62);
      for (let i = 0; i < 20 * h; i++) {
        const a = Math.floor(r() * 4),
          [w, d] = along === 'y' ? [0.31, 0.5] : [0.5, 0.31],
          t = r.range(-1, 1),
          n = NORMAL[a],
          X = x + (a % 2 ? n[0] * w : t * w),
          Y = y + (a % 2 ? t * d : n[1] * d);
        sprig(
          s,
          a % 2 ? (u, v, e) => [X + n[0] * e, Y + u, v] : (u, v, e) => [X + u, Y + n[1] * e, v],
          r,
          0,
          z0 + h * r() * r.range(0.6, 1),
          0.06,
          P.e * 0.85,
          mats.leaf[r.int(0, 1)],
          r.range(0.35, 0.75),
          n,
          P.sort,
        );
      }
      break;
    }
  // Nobody there to cut it back: over the eaves and on to the slates.
  if (wild > 0.25 && q.rise)
    for (const j of [side, (side + 1) % 4, (side + 3) % 4]) {
      const F = S4[j];
      if (F.end) continue;
      const half = (q.axis === 'x' ? q.box[3] - q.box[1] : q.box[2] - q.box[0]) / 2,
        L = Math.hypot(half, q.rise),
        reach = L * 0.75 * clamp(wild * g * 1.2),
        shift = j === side ? -u0 : j === (side + 1) % 4 ? home.W - u0 : -u0 - F.W,
        on = (u, v, d) => {
          const k = v / L,
            p = F.at(u, q.z + q.rise * k, -half * k);
          return [p[0], p[1], p[2] + 0.22 + d];
        };
      for (let u = 0.25; u < F.W; u += 0.5)
        for (let v = -0.3; v < reach; v += 0.5) {
          const o = dice(id, 'roof', j, u, v);
          if (f(u + shift, q.z - 1.2 + v) + 0.35 * (o() - 0.5) < 0.2 + (0.5 * v) / Math.max(0.4, reach)) continue;
          for (let i = 0; i < (o.chance(0.4) ? 2 : 1); i++)
            sprig(
              s,
              on,
              o,
              u + o.range(-0.2, 0.2),
              v + o.range(-0.2, 0.2),
              0.03,
              P.e * 1.25,
              mats.leaf[o.int(0, 1)],
              o.range(0.35, 0.85),
              [F.n[0] * 0.4, F.n[1] * 0.4, 0.8],
              P.sort,
            );
        }
    }
}

// A third of all houses are kept as new: nothing on the walls, the roof scraped or relaid, fresh paint. They make the
// others look old, and a street look lived in.
const smart = (st, T) => !st.empty && !st.vac && T.odds('smart') < 0.36;
// How far a side turns towards where the player looks from as a rule (view/index.mjs: the camera stands a little east
// of south). A small push, so that what grows is seen.
const VIEW = [Math.cos((-67.5 * Math.PI) / 180), Math.sin((-67.5 * Math.PI) / 180)],
  shown = (side, turn) => {
    const [x, y] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][side];
    return Math.max(
      0,
      (Math.cos(turn) * x - Math.sin(turn) * y) * VIEW[0] + (Math.sin(turn) * x + Math.cos(turn) * y) * VIEW[1],
    );
  };
// What grows on this building, if anything: where, what, and since when. The same answer every year.
export function plans(st, T, q) {
  const { turn, damp, town } = settingOf(st, T),
    key = q.key ?? 0,
    stands = STANDS[q.wall] ?? 0.4,
    much = q.much ?? 1,
    L = [];
  if (!stands || smart(st, T)) return L;
  const chance = Math.min(
      0.92,
      1.4 * stands * (0.72 + 0.55 * damp) * (1.3 - 0.35 * town) * much,
    ) /* clean air and old gardens: more of it in the villages */,
    deserted = clamp((st.empty || 0) / 14) * 0.6;
  const one = (n, p) => {
    if (T.odds('creeper', key, n) > p + deserted) return;
    const r = T.dice('creeper', key, n),
      W = [],
      can = q.sides || [0, 1, 2, 3],
      dims = sidesOf(q);
    for (const i of can) {
      if (L.some(o => o.side === i)) continue;
      const sun = sunOn(i, turn),
        shade = (1 - sun) / 2,
        long = clamp(dims[i].W / 6, 0.4, 1.2),
        front = i === 0 ? 1 : i === 2 ? 0.5 : 0.8;
      W.push([i, 'ivy', (0.55 + 0.6 * shade + 0.4 * damp) * (i % 2 ? 1.15 : 0.75) * long]);
      if (sun > 0.15 && !deserted) {
        W.push(
          [i, 'wisteria', 0.5 * sun * front * (q.kit === 'villa' ? 1.6 : 1)],
          [i, 'vine', 0.45 * sun * front],
          [i, 'rose', 0.55 * sun * front * (q.kit === 'cottage' ? 1.2 : 0.5)],
        );
      }
      if (sun > -0.45 && ['villa', 'school', 'inn', 'terrace'].includes(q.kit))
        W.push([i, 'creeper', (q.kit === 'villa' || q.kit === 'school' ? 1.3 : 0.8) * long * front]);
    }
    for (const w of W) w[2] *= 1 + 1.1 * shown(w[0], turn);
    if (q.kinds) for (let i = W.length; i--;) if (!q.kinds.includes(W[i][1])) W.splice(i, 1);
    let t = r() * W.reduce((a, w) => a + w[2], 0);
    const got = W.find(w => (t -= w[2]) <= 0) || W[0];
    if (!got) return;
    const [side, kind] = got,
      edge = r.range(0.06, 0.3),
      root = r.chance(0.7) ? (r.chance(0.5) ? edge : 1 - edge) : r.range(0.35, 0.65);
    L.push({
      side,
      kind,
      root,
      vigour: r.range(0.38, 1.2),
      id: Math.floor(r() * 1e6),
      t0: (q.from ?? 0.8) + (q.till ?? 9) * r() * r(),
      span: r.range(24, 34),
    });
  };
  one(1, chance);
  one(2, chance * 0.3);
  return L;
}
export function clothe(s, n0, st, m0 = 0) {
  const T = st.years;
  if (T && st.marked) marks(s, n0, s.n, st, T, m0, sidesOf, openings, st.marked, i => shown(i, settingOf(st, T).turn));
  if (!T || !st.walls?.length) return;
  const to = s.n,
    masses = s.masses.slice(m0);
  weather(s, n0, to, st, T);
  marks(s, n0, to, st, T, m0, sidesOf, openings, st.walls, i => shown(i, settingOf(st, T).turn));
  const K = { masses };
  for (const q of st.walls) {
    const P = plans(st, T, q);
    K.holes = null;
    for (const p of P) {
      p.g = clamp((T.y + (st.empty || 0) - p.t0) / p.span + 0.01);
      if (T.y + (st.empty || 0) < p.t0) continue;
      K.holes ||= sidesOf(q).map(f => openings(s, n0, to, f, q));
      if (grow(s, st, T, q, p, n0, to, K) === false) continue;
      if (s.info)
        (s.info.creepers ||= []).push([
          p.kind,
          p.side,
          Math.round(p.g * 100) / 100,
          Math.round((p.cover || 0) * 100) / 100,
        ]);
    }
    if (q.mend !== 0) mend(s, n0, to, st, T, q);
  }
}

// ---- The walls themselves
// -----------------------------------------------------------------------------------------------------
const blend = (c, to, t) => c.map((v, i) => v + (to[i] - v) * t),
  MOSS = srgb(0x4a5434);
// No new triangles: walls that look north get a damp material, chimneys a sooty one, garden walls and their copings a
// mossy one. The shader's own marks for years (st.old) and wear (st.age) go on underneath.
function weather(s, n0, to, st, T) {
  const { turn, damp, town } = settingOf(st, T),
    old = (st.old ?? 0) * (smart(st, T) ? 0.3 : 1),
    clean = smart(st, T);
  if ((st.old ?? 0) < 0.06) return;
  const c = Math.cos(turn),
    n = Math.sin(turn),
    seen = new Map(),
    as = (i, k, f) => {
      const key = s.mat[i] + k;
      let m = seen.get(key);
      if (m === undefined) {
        const { org, ...o } = s.mats[s.mat[i]];
        m = s.mats.push({ org, ...o, ...f(o) }) - 1;
        seen.set(key, m);
      }
      s.mat[i] = m;
    };
  for (let i = n0; i < to; i++) {
    const m = s.mats[s.mat[i]],
      part =
        m.part ??
        (m.type === 'brick' || m.type === 'stone' || m.type === 'clap' ? 'wall' : m.type === 'shingle' ? 'roof' : 0);
    if (!part) continue;
    if (part === 'roof') {
      if (clean) as(i, 'r', q => ({ old: Math.min(q.old || 0, 0.22) }));
      continue;
    }
    if (part === 'stack') {
      as(i, 's', () => ({ soot: 0.12 + 0.28 * old }));
      continue;
    }
    const p = s.pos,
      o = i * 9,
      ax = p[o + 3] - p[o],
      ay = p[o + 4] - p[o + 1],
      az = p[o + 5] - p[o + 2],
      bx = p[o + 6] - p[o],
      by = p[o + 7] - p[o + 1],
      bz = p[o + 8] - p[o + 2],
      x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx,
      l = Math.hypot(x, y, z) || 1;
    if (part === 'cope') {
      if (Math.abs(z) > 0.7 * l) as(i, 'c', q => ({ c: blend(q.c, MOSS, clamp(old * (0.3 + 0.5 * damp))) }));
      continue;
    }
    if (Math.abs(z) > 0.5 * l) continue;
    const north = Math.abs((n * x + c * y) / l) > 0.6 && facesNorth(s, o, st, c, n);
    if (part === 'garden') as(i, 'g', () => ({ ivy: old * (0.05 + 0.2 * damp) }));
    else if (north)
      as(i, 'n', q => ({ ivy: old * (0.03 + 0.19 * damp), c: q.c.map(v => v * (1 - 0.16 * town * old)) }));
    else if (town > 0.15) as(i, 't', q => ({ c: q.c.map(v => v * (1 - 0.16 * town * old)) }));
  }
}
// Skins are wound either way, so ask which side of the building the wall is on.
function facesNorth(s, o, st, c, n) {
  const x = s.pos[o] - s.t.x,
    y = s.pos[o + 1] - s.t.y;
  let b = null,
    d = 1e9;
  for (const q of st.walls) {
    const u = (q.box[0] + q.box[2]) / 2,
      v = (q.box[1] + q.box[3]) / 2,
      e = Math.hypot(x - u, y - v);
    if (e < d) {
      d = e;
      b = [u, v];
    }
  }
  return n * (x - b[0]) + c * (y - b[1]) > 0;
}
// A square of newer plaster or brick, a bit off the colour of the rest, where something was put right.
function mend(s, n0, to, st, T, q) {
  if (!['plain', 'brick'].includes(q.wall) || q.mat === undefined) return;
  const S4 = sidesOf(q);
  for (let i = 0; i < 3; i++) {
    const t = 12 + 34 * T.odds('mend', q.key ?? 0, i);
    if (T.y < t || T.odds('mend it', q.key ?? 0, i) > 0.55) continue;
    const r = T.dice('mended', q.key ?? 0, i),
      F = S4[r.pick(q.sides || [0, 1, 2, 3])],
      w = r.range(0.35, 0.9),
      h = r.range(0.25, 0.7),
      u = r.range(w + 0.3, F.W - w - 0.3),
      v = r.range(0.5 + h, Math.max(0.6 + h, q.z - h - 0.3)),
      H = openings(s, n0, to, F, q);
    if (
      F.W < 2 * w + 1 ||
      H.some(o => u + w > o[0] - 0.3 && u - w < o[1] + 0.3 && v + h > o[2] - 0.3 && v - h < o[3] + 0.3)
    )
      continue;
    const { org, ...m } = s.mats[q.mat],
      k = r.range(0.84, 1.12),
      M =
        s.mats.push({
          org,
          ...m,
          part: undefined,
          old: (m.old || 0) * 0.3,
          c: blend(
            m.c.map(x => x * k),
            q.wall === 'plain' ? srgb(0xc9c1ad) : srgb(0x9a5a44),
            0.22,
          ),
        }) - 1;
    s.quad(
      F.at(u - w, v - h, 0.014),
      F.at(u + w, v - h, 0.014),
      F.at(u + w * 0.92, v + h, 0.014),
      F.at(u - w * 0.95, v + h, 0.014),
      M,
      r(),
    );
  }
}
// For a house inside a works kit, which has no `within` round it: call it last, just before neglect(c). q as in
// st.walls.
export function onHouse(c, q) {
  if (!c.T) return;
  c.st.years = c.T;
  c.st.walls = [q];
  clothe(c.s, 0, c.st);
}
