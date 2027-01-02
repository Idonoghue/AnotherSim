// Where everything stands. sites(seed, given) -> { <place>: what make.mjs needs to lay the place out }. Pure and
// browser-safe.
// given is all that is told: of each place its name, its size and what it lives by, as the region has it
// (contracts/place.d.ts), with its works as [owner, kit]. The river with its weir, the hills, the
// railway from Outside and the ends of the roads are the region's (region.mjs). The rest is worked out here from
// ground, water, roads and neighbours:
//   lanes       every works, station or church that no road passes gets a lane, by the cheapest way over the ground,
//   and the lane is named for it
//   streets     a village grows along the straightest way through it, out from the crossing, and further towards dry
//   and level land than towards bog or cliff
//   mill        on the village's bank just below the weir, where there is a fall, its lane along the race; room for a
//   second works beyond it
//   pit         where the seam comes near the surface, with ground for its tip and a way down to the village
//   brickworks  on its clay, which lies low and near wet ground, at the edge of the village and on the side the wind
//   blows to
//   station     where the line can reach, on level ground by the village, its front along the rails
//   church      on the highest dry ground near the middle, for it was there first
//   market      in the widest corner where the roads meet; the Administration's office looks on to it
//   school      a little way out, on level ground away from smoke and from the church
//   foundry     by water and a road at the edge of the town, down wind of it; the brewery by water too, but nearer in
//   quarters    a town has two more: rows for working people along the flattest road down wind, villas along the one
//   that climbs to the fresh air. A town grows from its middle outwards, so each stands as near as ground, water and
//   works let it, and older houses line the road between
import * as G from './region.mjs';
import { G as GAME } from '../core/game.mjs';
import { acos, atan2, cos, hypot, sin } from '../core/sums.mjs';
const C = G.CENTRES,
  T = Math.PI * 2,
  dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]),
  clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  S = t => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  },
  round20 = v => Math.round(v / 20) * 20,
  r1 = p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10],
  WIND = [0.94, -0.34]; // the way the wind blows: from the west and a little north
export const SIZE = {
  mill: [80, 55],
  pit: [110, 80],
  kiln: [60, 50],
  foundry: [50, 40],
  brewery: [38, 34],
  church: [32, 46],
  school: [36, 40],
  station: [60, 24],
  market: [45, 45],
};
const NAMES = {
  mill: ['Weir Street', 'Mill Lane', 'Water Street'],
  pit: ['Pit Lane', 'Coal Lane'],
  kiln: ['Kiln Lane', 'Brick Lane', 'Claypit Lane'],
  station: ['Station Road'],
  church: ['Church Lane'],
  foundry: ['Foundry Lane'],
  brewery: ['Brewery Lane'],
  works: ['Works Lane', 'Engine Lane'],
  back: ['Carr Lane', 'Back Lane', 'Chapel Lane'],
  rows: ['Tanyard', 'Newtown', 'Bankside'],
  villas: ['Overhill', 'The Mount', 'Highfield'],
};

// What the second and third quarters of a kind are called, and those after them
const MORE = {
  rows: ['Millfield', 'Gasworks Side', 'Southgate', 'Ropery', 'New Cut', 'Railway Terrace'],
  villas: ['Park Side', 'The Grange', 'Belle Vue'],
  works: [
    ...[
      'Factory Lane',
      'Forge Lane',
      'Union Street',
      'Engine Street',
      'Canal Side',
      'Albert Street',
      'Commercial Road',
    ],
    ...['Victoria Street', 'Wharf Lane', 'Cotton Street', 'Hope Street', 'Foundry Row', 'Gas Street', 'Dock Lane'],
  ],
};

const noise = (x, y, s) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = S(x - i),
    v = S(y - j),
    h = (a, b) => G.hash(a, b, s);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
};
// What lies under the ground, 0 to 1. Coal comes near the surface in a crooked band along the northern hills, clay in
// pockets on low ground.
export const coal = (x, y, seed) =>
  S(1 - Math.abs(noise(x / 760, y / 520, seed * 17 + 3) - 0.5) / 0.16) * S((G.height(x, y) - 45) / 35);
export const clay = (x, y, seed) =>
  clamp(noise(x / 330, y / 330, seed * 17 + 5) * 1.25 - 0.12) * (1 - 0.75 * S((G.height(x, y) - 14) / 26));
const water = (x, y) => Math.min(G.RIVER.d(x, y) - G.HALF, G.BROOK.d(x, y)),
  above = (x, y) => (G.RIVER.d(x, y) < 420 ? G.height(x, y) - G.water(x, y) : 9),
  slope = (x, y, e = 12) =>
    hypot(G.height(x + e, y) - G.height(x - e, y), G.height(x, y + e) - G.height(x, y - e)) / 2 / e,
  wet = (x, y) => G.RIVER.d(x, y) < G.HALF + 14 || G.BROOK.d(x, y) < 13 || G.marsh(x, y) > 0.45;

export function sites(seed, given) {
  const o = {};
  for (const id of Object.keys(given)) o[id] = one(id, seed, given);
  return o;
}

const list = x => (Array.isArray(x) ? x : [x]);
function one(id, seed, given) {
  const g = given[id],
    c = C[id],
    no = Object.keys(given).indexOf(id),
    h = (...k) => G.hash(k[0] * 7 + (k[2] || 0), (k[1] || 0) * 13 + no, seed * 97 + k.length),
    roads = Object.keys(G.ROADS).filter(k => k.split('-').includes(id)),
    arms = roads.map(k => ({ road: k, pts: k.startsWith(id) ? G.ROADS[k] : G.ROADS[k].slice().reverse() })),
    extra = [],
    spots = [],
    taken = [];
  const near = (p, L = arms) => {
    let b = null;
    for (const a of L) {
      const n = (a.line ??= G.line(a.pts)),
        q = n.near(...p);
      if (!b || q.d < b.d) b = { ...q, arm: a };
    }
    return b;
  };
  // The cheapest way for a lane from any of `from` to a road that is there, over ground it need not share with a plot.
  const way = (from, keep) => {
    const Q = 12,
      x0 = c[0] - 760,
      y0 = c[1] - 760,
      n = 128,
      key = (i, j) => j * n + i,
      D = new Float64Array(n * n).fill(1e18),
      P = new Int32Array(n * n).fill(-1),
      H = [],
      push = (d, k) => {
        let i = H.push([d, k]) - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (H[p][0] <= H[i][0]) break;
          [H[p], H[i]] = [H[i], H[p]];
          i = p;
        }
      },
      pop = () => {
        const r = H[0],
          l = H.pop();
        if (H.length) {
          H[0] = l;
          for (let i = 0; ;) {
            let m = i;
            for (const a of [2 * i + 1, 2 * i + 2]) if (a < H.length && H[a][0] < H[m][0]) m = a;
            if (m === i) break;
            [H[m], H[i]] = [H[i], H[m]];
            i = m;
          }
        }
        return r;
      },
      at = k => [x0 + (k % n) * Q, y0 + Math.floor(k / n) * Q],
      s = key(clamp(Math.round((from[0] - x0) / Q), 0, n - 1), clamp(Math.round((from[1] - y0) / Q), 0, n - 1));
    D[s] = 0;
    push(0, s);
    while (H.length) {
      const [d, k] = pop();
      if (d > D[k]) continue;
      const p = at(k),
        q = near(p);
      if (q.d < Q * 0.8) {
        const L = [];
        for (let m = k; m >= 0; m = P[m]) L.push(at(m));
        L[0] = [q.x, q.y];
        return L;
      }
      const i = k % n,
        j = Math.floor(k / n),
        z = G.height(...p);
      for (const [a, b] of [
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
        [2, 1],
        [1, 2],
        [-1, 2],
        [-2, 1],
        [-2, -1],
        [-1, -2],
        [1, -2],
        [2, -1],
      ]) {
        const u = i + a,
          v = j + b;
        if (u < 0 || v < 0 || u >= n || v >= n) continue;
        const e = [x0 + u * Q, y0 + v * Q],
          l = hypot(a, b) * Q,
          gr = Math.abs(G.height(...e) - z) / l;
        if (keep(e)) continue;
        const w = d + l * (1 + (wet(...e) ? 30 : 0) + 120 * gr * gr + 30 * Math.max(0, gr - 0.07));
        if (w < D[key(u, v)]) {
          D[key(u, v)] = w;
          P[key(u, v)] = k;
          push(w, key(u, v));
        }
      }
    }
    return null;
  };
  const lane = (name, pts) => {
      const p = G.curve(pts, 2).map(r1);
      arms.push({ lane: name, pts: p });
      extra.push([name, p]);
      return p;
    },
    name = (k, n = 0) => {
      const L = NAMES[k] ?? NAMES.works;
      return L[Math.floor(h(n, 1, L.length) * L.length)];
    },
    called = (k, n) => [...NAMES[k].filter(q => q !== name(k)), ...MORE[k]][n - 1];
  // The best ground for a thing of W by D between two distances from the middle: level, dry, clear of what is there
  // already, and whatever `like` asks. Its front looks to the village.
  const find = (kind, d0, d1, like, { rough = 3.4, angles, far = 0.0035, keep = 22 } = {}) => {
    const [W, D] = SIZE[kind] ?? GAME.kits[kind].size;
    let best = null;
    for (let d = Math.round(d0); d <= d1; d += 20)
      for (let i = 0; i < 30; i++) {
        const t = ((i + h(d, 5) * 0.6) / 30) * T,
          m0 = [c[0] + cos(t) * d, c[1] + sin(t) * d];
        if (wet(...m0) || above(...m0) < 1.6) continue;
        let m = m0;
        const e = 16,
          gx = G.height(m[0] + e, m[1]) - G.height(m[0] - e, m[1]),
          gy = G.height(m[0], m[1] + e) - G.height(m[0], m[1] - e),
          q = near(m),
          sd = q.tx * (m[1] - q.y) - q.ty * (m[0] - q.x) > 0 ? 1 : -1,
          by =
            !angles && q.d > 4 && q.d < D / 2 + 70
              ? [[atan2(q.ty * sd, q.tx * sd), [q.x - q.ty * sd * (D / 2 + 5.8), q.y + q.tx * sd * (D / 2 + 5.8)]]]
              : [];
        for (const [a0, at] of [...(angles ? angles(m) : [atan2(gx, -gy)]).map(a => [a, m0]), ...by]) {
          m = at; // as the ground lies, or moved up to stand on the road itself
          const s0 = at !== m0 || sin(a0) * (c[0] - m[0]) - cos(a0) * (c[1] - m[1]) > 0 ? a0 : a0 + Math.PI,
            u = [cos(s0), sin(s0)],
            v = [-u[1], u[0]],
            F = (x, y) => [m[0] + u[0] * x + v[0] * y, m[1] + u[1] * x + v[1] * y],
            P = [
              [-1, -1],
              [0, -1],
              [1, -1],
              [-1, 0],
              [1, 0],
              [-1, 1],
              [0, 1],
              [1, 1],
            ].map(([x, y]) => F((x * W) / 2, (y * D) / 2));
          if (
            P.some(p => wet(...p)) ||
            arms.some(a => ((a.line ??= G.line(a.pts)), [...P, m].some(p => a.line.d(...p) < 5.3))) ||
            taken.some(b => dist(b.m, m) < b.R + hypot(W, D) / 2 + keep)
          )
            continue;
          const z = P.map(p => G.height(...p)),
            relief = Math.max(...z) - Math.min(...z),
            front = F(0, -D / 2 - 4.6),
            f = near(front),
            along = f.d < 12 && Math.abs(f.tx * u[0] + f.ty * u[1]) > 0.93;
          let s =
            like(m, d, t) -
            0.22 * (relief / rough) ** 2 -
            (along ? 0 : 0.3 + far * f.d + (f.d < 60 ? 0.5 : 0)) +
            0.45 * h(d, i, 3);
          if (relief > rough * 2.6) s -= 3;
          if (!best || s > best.s) best = { s, m, u, v, W, D, along, F, R: hypot(W, D) / 2, kind };
        }
      }
    return best;
  };
  // Takes the ground, and brings a lane past its front if no road runs there.
  const settle = (b, title) => {
    if (!b) return null;
    taken.push(b);
    spots.push(b);
    if (!b.along) {
      const { F, W, D } = b,
        y = -D / 2 - 4.4,
        inside = p => {
          const x = (p[0] - b.m[0]) * b.u[0] + (p[1] - b.m[1]) * b.u[1],
            q = (p[0] - b.m[0]) * b.v[0] + (p[1] - b.m[1]) * b.v[1];
          return (
            (Math.abs(x) < W / 2 + 6 && q > -D / 2 - 2 && q < D / 2 + 6) ||
            taken.some(o => o !== b && dist(o.m, p) < o.R + 3)
          );
        },
        ends = [-1, 1]
          .map(e => ({ e, L: way(F(e * (W / 2 + 16), y - 3), inside) }))
          .filter(q => q.L)
          .sort((p, q) => len(p.L) - len(q.L))[0];
      if (ends)
        b.lane = lane(title, [
          ...ends.L.slice(0, -1),
          F(ends.e * (W / 2 + 6), y),
          F(0, y),
          F(-ends.e * (W / 2 + 10), y),
        ]);
    }
    return r1(b.m);
  };
  // A town with several quarters of a kind, and how much further out its works stand than in a small one
  const large = !!g.town && (list(g.town.rows).length > 1 || list(g.town.villas).length > 1),
    wide = Math.max(1, Math.sqrt(g.homes / 420));
  const def = { id, name: g.name, homes: g.homes, shops: g.shops, roads, extra, works: [], sites: [], spots },
    lee = m => ((m[0] - c[0]) * WIND[0] + (m[1] - c[1]) * WIND[1] > 0 ? 1 : 0),
    down = m => ((m[0] - c[0]) * WIND[0] + (m[1] - c[1]) * WIND[1]) / (dist(m, c) || 1);

  // 1. What the place lives by goes where the ground offers it.
  for (const [firm, kind] of g.works) {
    const used = L => L.find(n => !extra.some(q => q[0] === n)),
      title = used([name(kind), ...(NAMES[kind] ?? []), ...MORE.works]) ?? name(kind);
    if (kind === 'mill' && !def.clear && G.RIVER.d(...c) < 700 && dist(c, G.RIVER.at(G.WEIR_S)) < 900) {
      const w = mill(title);
      def.works.push([firm, kind, w.mill]);
      def.sites.push([g.spare[0], w.next]);
      def.clear = w.clear;
      def.things = [{ kind: 'weir' }];
      continue;
    }
    const b =
      kind === 'pit'
        ? find('pit', 200, 440 * wide, m => 1.7 * coal(...m, seed) + 0.25 * down(m), { rough: 7.5 })
        : kind === 'kiln'
          ? find('kiln', 190 * wide, 380 * wide, m => 1.7 * clay(...m, seed) + 0.4 * down(m))
          : kind === 'foundry'
            ? find('foundry', 230 * wide, 400 * wide, m => 0.7 * (1 - S((water(...m) - 60) / 260)) + 0.55 * down(m), {
                far: 0.006,
              })
            : find(kind, 130 * wide, 270 * wide, (m, d) => 0.9 * (1 - S((water(...m) - 50) / 240)) - 0.15 * down(m), {
                far: 0.008,
              });
    def.works.push([firm, kind, settle(b, title)]);
  }
  if (g.station) {
    const r = G.line(G.RAIL),
      b = find(
        'station',
        110 * wide,
        270 * wide,
        m => {
          const q = r.near(...m);
          return -0.006 * q.d + (0.3 * (m[0] - c[0])) / dist(m, c) - (m[0] > G.RAIL[0][0] + 160 ? 2 : 0);
        },
        {
          rough: 1.6,
          angles: m => {
            const q = G.RAIL.at(-1),
              a = atan2(q[1] - m[1], q[0] - m[0]);
            return [a, a + 0.16, a - 0.16, a + 0.32, a - 0.32];
          },
        },
      );
    def.station = settle(b, name('station'));
    if (b) def.stationTurn = atan2(b.u[1], b.u[0]);
  }
  if (!def.clear)
    for (const k of g.spare) {
      const b = find(
        k,
        170 * wide,
        400 * wide,
        m => (k === 'kiln' ? 1.2 * clay(...m, seed) : 0.5 * (1 - S((water(...m) - 60) / 300))) + 0.4 * down(m),
        { far: 0.008 },
      );
      if (b) def.sites.push([k, settle(b, name(k, 2))]);
    }

  // 2. The church on its hill, and a second arm for a village that has only one way out.
  const M = SIZE.church,
    church = find(
      'church',
      60,
      g.town ? 210 : 190,
      (m, d) => 0.11 * clamp(G.height(...m) - G.height(...c), -8, 9) - d / 260,
      { rough: 3, far: 0.004 },
    );
  if (church) {
    if (g.town || (arms.length > 1 && near(church.m).d < 75)) {
      taken.push(church);
      spots.push(church);
      def.church = r1(church.m);
    } else def.church = settle(church, name('church'));
  }
  if (!g.town && (arms.length < 2 || (g.homes > 120 && extra.length < 2))) back();
  function back() {
    let best = null;
    for (let i = 0; i < 24; i++) {
      const t = (i / 24) * T,
        u = [cos(t), sin(t)];
      let bad = 0,
        gap = 9;
      for (let d = 30; d <= 330; d += 30) {
        const p = [c[0] + u[0] * d, c[1] + u[1] * d];
        bad +=
          (wet(...p) ? 3 : 0) +
          9 * slope(...p) +
          (above(...p) < 2 ? 1 : 0) +
          (taken.some(b => dist(b.m, p) < b.R + 12) ? 2 : 0);
      }
      for (const a of arms) {
        const p = a.line.at(Math.min(200, a.line.L));
        if (dist(p, c) < 400)
          gap = Math.min(gap, acos(clamp(((p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1]) / dist(p, c), -1, 1)));
      }
      const s = 1.3 * Math.min(gap, 1.9) - 0.35 * bad + 0.5 * h(i, 9);
      if (!best || s > best.s) best = { s, u, t };
    }
    const { u } = best,
      n = [-u[1], u[0]],
      b1 = (h(3, 9) - 0.5) * 46,
      b2 = (h(4, 9) - 0.5) * 80,
      at = (d, e) => [c[0] + u[0] * d + n[0] * e, c[1] + u[1] * d + n[1] * e];
    def.back = name('back');
    lane(def.back, [c, at(70, b1 * 0.4), at(150, b1), at(230, (b1 + b2) / 2), at(320, b2)]);
  }

  // 3. The main street is the straightest way through. The rest of the roads are what the streets grow towards.
  const straight = L => {
      let b = null;
      for (const p of L)
        for (const q of L) {
          if (p === q || L.indexOf(q) < L.indexOf(p)) continue;
          const at = a => (a.line ??= G.line(a.pts)).at(Math.min(170, a.line.L)),
            u = at(p),
            v = at(q);
          if (Math.min(dist(p.pts[0], c), dist(q.pts[0], c)) > 45 || dist(u, v) < 60) continue;
          const s =
            -((u[0] - c[0]) * (v[0] - c[0]) + (u[1] - c[1]) * (v[1] - c[1])) / dist(u, c) / dist(v, c) +
            (p.road && q.road ? 0.25 : 0);
          if (!b || s > b.s) b = { s, p, q };
        }
      return b;
    },
    thru = straight(arms),
    pair = thru || { p: arms[0], q: arms[1] || arms[0] },
    main = (p, q) => () => [...p.pts.slice().reverse().slice(0, -1), ...q.pts];
  const others = arms
      .filter(a => a.road && a !== pair.p && a !== pair.q)
      .filter((a, i, L) => !L.slice(0, i).some(b => dist(a.line.at(160), b.line.at(160)) < 25))
      .map(a => a.road),
    R0 = n => Math.sqrt((42000 + 640 * n) / Math.PI);
  // How far streets may go each way: east, north, west, south. Further over level, dry ground.
  const grow = (o, n) => {
    const fit = [0, 1, 2, 3].map(k => {
        let s = 0;
        for (const e of [-0.5, 0, 0.5])
          for (const d of [70, 130, 190]) {
            const p = [o[0] + cos((k * T) / 4 + e) * d, o[1] + sin((k * T) / 4 + e) * d];
            s += (wet(...p) ? -1 : 0) - 5 * slope(...p) - (above(...p) < 2 ? 0.5 : 0);
          }
        return clamp(1 + s / 9, 0.35, 1);
      }),
      mean = fit.reduce((a, b) => a + b) / 4;
    return fit.map(f => Math.round(R0(n) * (0.55 + (0.45 * f) / mean) * 1.04));
  };
  const shift = (o, r) => [o[0] + (r[0] - r[2]) * 0.22, o[1] + (r[1] - r[3]) * 0.22];
  if (!g.town) {
    const r = grow(c, g.homes);
    def.parts = [
      {
        hand: g.hand,
        pattern: h(6, 1) < 0.5 ? 'curvilinear' : 'organic',
        centre: r1(shift(c, r)),
        r,
        main: main(pair.p, pair.q),
        trails: others,
        homes: g.homes,
        mix: g.mix,
      },
    ];
  } else {
    // The market goes into the widest corner between two roads; the quarters out along the roads on this side of the
    // river.
    const A = arms.filter(a => a.road),
      dirs = A.map(a => {
        const [x, y] = a.line.at(75);
        return atan2(y - c[1], x - c[0]);
      })
        .sort((a, b) => a - b)
        .filter((t, i, L) => !i || t - L[i - 1] > 0.3),
      corner = dirs
        .map((t, i) => {
          const e = i + 1 < dirs.length ? dirs[i + 1] : dirs[0] + T,
            gap = e - t,
            m = t + gap / 2,
            p = [c[0] + cos(m) * 52, c[1] + sin(m) * 52];
          return {
            m,
            p,
            s:
              Math.min(gap, 2.2) -
              12 * slope(...p) -
              (wet(...p) ? 3 : 0) -
              (taken.some(b => dist(b.m, p) < b.R + 24) ? 2 : 0) +
              0.7 * h(i, 11),
          };
        })
        .sort((a, b) => b.s - a.s)[0];
    def.market = r1(corner.p);
    def.office = r1([c[0] + cos(corner.m + 0.5) * 92, c[1] + sin(corner.m + 0.5) * 92]);
    // The quarters, the first of each kind nearest to what it looks for: rows down wind on the flat, villas up in the
    // fresh air. A large town has several of each, and they keep as far apart as they are wide.
    const kinds = [
        ...list(g.town.rows).map((n, i) => ({ n, i, rows: true })),
        ...list(g.town.villas).map((n, i) => ({ n, i, rows: false })),
      ].sort((a, b) => a.i - b.i || b.rows - a.rows),
      apart = (n, m) => (large ? 0.64 * (R0(n) + R0(m)) : 0),
      centre = g.town.market * 0.8;
    const spot = (n, like, not) => {
      let b = null;
      for (const a of A)
        for (let s = 260; s <= (large ? 1400 : 620); s += 20) {
          const [x, y, t] = a.line.at(s);
          let over = false;
          for (let q = 40; q <= s; q += 20) if (G.RIVER.d(...a.line.at(q).slice(0, 2)) < G.HALF + 10) over = true;
          if ((over && !large) || dist([x, y], c) < Math.max(245, apart(n, centre))) continue;
          for (const e of large ? [-200, -130, -45, 0, 45, 130, 200] : [-45, 0, 45]) {
            const p = [x - sin(t) * e, y + cos(t) * e];
            if (not.some(q => dist(q.p, p) < Math.max(340, apart(n, q.n)))) continue;
            let bad = 0;
            for (let i = 0; i < 12; i++)
              for (const d of [80, 170]) {
                const v = [p[0] + cos((i * T) / 12) * d, p[1] + sin((i * T) / 12) * d];
                bad += (wet(...v) ? 1 : 0) + 4 * slope(...v) + (taken.some(k => dist(k.m, v) < k.R + 10) ? 0.5 : 0);
              }
            const v =
              like(p, a) - bad / 9 - (s - 260) / 130 + 0.5 * h(s, e, A.indexOf(a)) + 1.5 * h(A.indexOf(a), n, 5);
            /* and which owner would sell */ if (!b || v > b.s) b = { s: v, p, a, n };
          }
        }
      return b;
    };
    const rc = grow(c, centre),
      quarter = (q, n, x) => {
        const r = grow(q.p, n);
        return {
          centre: r1(q.p),
          r,
          main: main(
            A.filter(a => a !== q.a)
              .map(a => ({ a, s: straight([q.a, a])?.s ?? -9 }))
              .sort((a, b) => b.s - a.s)[0].a,
            q.a,
          ),
          trails: [],
          homes: n,
          along: q.a.road,
          ...x,
        };
      },
      found = [];
    for (const k of kinds) {
      const q = spot(
        k.n,
        k.rows
          ? p => 0.7 * down(p) - 14 * slope(...p, 40)
          : p => 0.035 * clamp(G.height(...p) - G.height(...c), 0, 40) - 0.5 * down(p),
        found,
      );
      if (q) found.push(Object.assign(k, q));
      else (def.lost ||= []).push(`a quarter of ${k.n} homes`);
    }
    def.parts = [
      {
        name: 'Market',
        hand: 'amsel',
        pattern: h(6, 2) < 0.6 ? 'curvilinear' : 'organic',
        centre: r1(shift(c, rc)),
        r: rc,
        main: main(pair.p, pair.q),
        trails: others.slice(0, 2),
        homes: g.town.market,
        mix: { terrace: 0.55, villa: 0.05 },
      },
      // Those with rows first, and then the villas, as they are told
      ...found
        .sort((a, b) => b.rows - a.rows || a.i - b.i)
        .map(k =>
          quarter(k, k.n, {
            name: k.i ? called(k.rows ? 'rows' : 'villas', k.i) : name(k.rows ? 'rows' : 'villas'),
            ...(k.rows ? { rows: true } : {}),
            hand: 'falk',
            pattern: k.rows && h(7, 2 + k.i) < 0.6 ? 'grid' : 'curvilinear',
            mix: k.rows ? { terrace: 0.92, villa: 0 } : { terrace: 0.1, villa: 0.55 },
          }),
        ),
    ];
  }
  const school = (o, d0, d1) => {
    let b = null;
    for (let d = d0; d <= d1; d += 15)
      for (let i = 0; i < 24; i++) {
        const t = (i / 24) * T,
          m = [o[0] + cos(t) * d, o[1] + sin(t) * d];
        if (wet(...m) || above(...m) < 2) continue;
        const q = near(m).d;
        let s =
          -9 * slope(...m, 20) -
          (q < 24 ? 1 : q > 90 ? (q - 90) / 60 : 0) +
          0.6 * h(d, i, 7) -
          Math.max(0, 0.9 - dist(m, def.church || c) / 110);
        for (const k of taken) if (!['church', 'station'].includes(k.kind)) s -= Math.max(0, 1.6 - dist(m, k.m) / 130);
        if (!b || s > b.s) b = { s, m };
      }
    return b && r1(b.m);
  };
  def.school = school(def.parts[0].centre, 95, g.town ? 230 : 185);
  // Each quarter of rows has one of its own
  if (g.town) def.schools = def.parts.filter(p => p.rows).map(p => school(p.centre, 50, 150));

  // 4. The land to survey: a box round all of it.
  const X = [],
    Y = [];
  for (const p of def.parts) {
    X.push(p.centre[0] + p.r[0], p.centre[0] - p.r[2]);
    Y.push(p.centre[1] + p.r[1], p.centre[1] - p.r[3]);
  }
  for (const b of spots) {
    X.push(b.m[0] - b.R, b.m[0] + b.R);
    Y.push(b.m[1] - b.R, b.m[1] + b.R);
  }
  const x0 = Math.min(...X) - 60,
    x1 = Math.max(...X) + 60,
    y0 = Math.min(...Y) - 60,
    y1 = Math.max(...Y) + 60;
  def.W = Math.max(800, Math.ceil((x1 - x0) / 20) * 20);
  def.D = Math.max(660, Math.ceil((y1 - y0) / 20) * 20);
  def.at = [round20((x0 + x1) / 2 - def.W / 2), round20((y0 + y1) / 2 - def.D / 2)];
  // Each planner's sheet is 760 by 640 metres, or larger for a larger quarter
  for (const p of def.parts) {
    p.W = Math.max(760, 20 * Math.ceil((p.r[0] + p.r[2] + 130) / 20));
    p.D = Math.max(640, 20 * Math.ceil((p.r[1] + p.r[3] + 130) / 20));
    p.at = [
      clamp(round20(p.centre[0] - p.W / 2), def.at[0], def.at[0] + def.W - p.W),
      clamp(round20(p.centre[1] - p.D / 2), def.at[1], def.at[1] + def.D - p.D),
    ].map(round20);
  }
  return def;

  // The mill on the village's side of the river, a little below the weir. Its lane comes down from the nearest road and
  // runs along above the race.
  function mill(title) {
    const [wx, wy, wa] = G.RIVER.at(G.WEIR_S),
      side = -sin(wa) * (c[0] - wx) + cos(wa) * (c[1] - wy) > 0 ? 1 : -1,
      beside = (s, out) => {
        const [x, y, a] = G.RIVER.at(G.WEIR_S + s);
        return r1([x - sin(a) * out * side, y + cos(a) * out * side]);
      },
      quay = G.HALF + 68;
    let best = null;
    for (let s = 48; s <= 120; s += 8) {
      const P = [-40, 0, 40].flatMap(e => [G.HALF + 14, G.HALF + 60].map(o => beside(s + e, o))),
        z = P.map(p => G.height(...p)),
        v = -0.12 * (Math.max(...z) - Math.min(...z)) - s / 260 + 0.5 * h(s, 13);
      if (!best || v > best.v) best = { v, s };
    }
    const s = best.s,
      from = s - 52,
      to = s + 172;
    const m = beside(s, G.HALF + 36),
      n = beside(s + 132, G.HALF + 36);
    taken.push({ m, R: 52, kind: 'mill' }, { m: n, R: 42, kind: 'kiln' });
    spots.push({ m, R: 52, kind: 'mill' }, { m: n, R: 42, kind: 'kiln' });
    const ends = [
        [from, 1],
        [to, -1],
      ]
        .map(([e, d]) => ({ e, d, L: way(beside(e, quay + 14), p => G.RIVER.d(...p) < quay - 6) }))
        .filter(q => q.L)
        .sort((a, b) => len(a.L) - len(b.L))[0],
      run = [0, 0.25, 0.5, 0.75, 1].map(t => beside(ends.e + (ends.d > 0 ? to - from : from - to) * t, quay));
    lane(title, [...ends.L.slice(0, -1), ...run]);
    return {
      mill: m,
      next: n,
      clear: [
        beside(from - 20, G.HALF),
        beside(to + 10, G.HALF),
        beside(to + 10, quay + 34),
        beside(from - 20, quay + 34),
      ],
    };
  }
}
const len = p => p.reduce((s, q, i) => (i ? s + dist(q, p[i - 1]) : 0), 0);
