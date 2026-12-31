// How a market is laid out on a piece of ground of any shape: lanes first, then pitches along both sides of them, then
// who sells what where, and which pitches are taken first.
// The oldest lanes were never laid out. People wore them, from every way in to the cross and the hall
// (market-ways.mjs). On the large open ground round the hall, straight rows were set out later, in what the old ways
// left.
// Pure and repeatable, browser-safe. README.md, "The market", says what comes out. Drawing it is market.mjs's job.
import { rng } from '../../buildings/core.mjs';
import {
  dist,
  inPoly,
  toSeg,
  sub,
  add,
  unit,
  left,
  mixp,
  dt,
  crs,
  mean,
  area as areaOf,
} from '../../buildings/parcels.mjs';
import { boxOf, grid, fill, far, pieces, thin } from '../world/shape.mjs';
import { walker, hills, parted, even, nearestOn, corners } from './market-ways.mjs';

// metres: a lane for people and barrows, the way for carts, a stall's depth, and from one lane to the next with two
// rows of stalls back to back between
export const LANE = 3.3,
  MAIN = 5.2,
  DEEP = 2.15,
  ROW = 8.1;
// Trades. share: of all pitches. w: front. d: depth, if it isn't a stall's. near: how much they want to be by the hall
// (1) or away from it (-1).
export const TRADES = {
  veg: { share: 0.2, w: [2.5, 3], near: 0.1 },
  fruit: { share: 0.08, w: [2.4, 2.9], near: 0.3 },
  butter: { share: 0.1, w: [2.2, 2.7], near: 0.8 },
  meat: { share: 0.08, w: [2.6, 3], near: 0.7 },
  fish: { share: 0.05, w: [2.4, 2.8], near: 0.6 },
  bread: { share: 0.05, w: [2.3, 2.7], near: 0.4 },
  cloth: { share: 0.1, w: [2.6, 3], near: 0 },
  clothes: { share: 0.1, w: [2.5, 3], near: -0.4 },
  boots: { share: 0.05, w: [2.4, 2.8], near: -0.1 },
  pots: { share: 0.06, w: [2.4, 3], near: -0.3 },
  crockery: { share: 0.035, w: [3.4, 4.2], near: -0.6 },
  baskets: { share: 0.03, w: [2.4, 3], near: -0.3 },
  plants: { share: 0.03, w: [2.4, 2.9], near: -0.4 },
  carts: { share: 0.03, w: [2.7, 3], d: 4.5, near: -0.7 },
  beasts: { share: 0.035, w: [4.2, 5], d: 4.5, near: -1 },
  shed: { share: 0.03, w: [2.7, 3], near: 0.5 },
};
const FOOD = ['veg', 'fruit', 'butter', 'meat', 'fish', 'bread'],
  SMALL = Object.keys(TRADES).filter(k => !['carts', 'beasts', 'shed', 'crockery'].includes(k));
const lengthOf = p => p.reduce((s, q, i) => (i ? s + dist(q, p[i - 1]) : 0), 0),
  walk = (p, s) => {
    for (let i = 1; i < p.length; i++) {
      const l = dist(p[i], p[i - 1]);
      if (s <= l || i === p.length - 1) {
        const u = unit(sub(p[i], p[i - 1]));
        return [add(p[i - 1], u, Math.min(s, l)), u];
      }
      s -= l;
    }
  };
const apart = (a, b, c, d) => {
  const u = sub(b, a),
    v = sub(d, c),
    k = crs(u, v);
  if (Math.abs(k) > 1e-9) {
    const w = sub(c, a),
      t = crs(w, v) / k,
      q = crs(w, u) / k;
    if (t >= 0 && t <= 1 && q >= 0 && q <= 1) return 0;
  }
  return Math.min(toSeg(a, c, d), toSeg(b, c, d), toSeg(c, a, b), toSeg(d, a, b));
};
const clash = (A, B, gap) => {
  for (const [P, Q] of [
    [A, B],
    [B, A],
  ])
    for (let i = 0; i < 4; i++) {
      const a = P[i],
        n = left(unit(sub(P[(i + 1) % 4], a)));
      if (Q.every(q => dt(sub(q, a), n) <= -gap)) return false;
    }
  return true;
}; // two rectangles, counter-clockwise

// The direction a plot faces: along its longest stretch of street, or its longest side if no street touches it. Also
// where every stretch of street begins and ends.
export function fronts(P, S) {
  const n = P.length,
    runs = [],
    turn = i => {
      const a = unit(sub(P[i], P[(i + n - 1) % n])),
        b = unit(sub(P[(i + 1) % n], P[i]));
      return Math.abs(Math.atan2(crs(a, b), dt(a, b)));
    },
    any = S.some(Boolean),
    from = S.findIndex((s, i) => s && (!S[(i + n - 1) % n] || turn(i) > 0.5));
  if (any)
    for (let k = 0, i = Math.max(0, from), run = null; k < n; k++, i = (i + 1) % n) {
      if (!S[i]) {
        run = null;
        continue;
      }
      if (!run || turn(i) > 0.5) runs.push((run = [P[i]]));
      run.push(P[(i + 1) % n]);
    }
  return runs.map(pts => ({ pts, L: lengthOf(pts) })).sort((a, b) => b.L - a.L);
}
export function facing(P, S) {
  const f = fronts(P, S)[0];
  if (f && f.L > 4) {
    const d = sub(f.pts.at(-1), f.pts[0]);
    return Math.atan2(d[1], d[0]);
  }
  let b = [0, 0];
  P.forEach((p, i) => {
    const d = sub(P[(i + 1) % P.length], p);
    if (Math.hypot(...d) > Math.hypot(...b)) b = d;
  });
  return Math.atan2(b[1], b[0]);
}

// The line one side of the ground keeps to, ignoring whatever juts in or falls away: the best of the outline's own
// edges, then bent a little where the points near it bend. pts: [s, t], a metre apart; edges: [[s, t], [s, t]]. -> f(s)
function trend(pts, edges) {
  const s0 = pts[0][0],
    L = Math.max(1, pts.at(-1)[0] - s0),
    T = pts.map(p => p[1]).sort((a, b) => a - b),
    lines = [0.25, 0.5, 0.75].map(q => [T[Math.floor(T.length * q)], 0]);
  for (const [a, b] of edges) {
    const d = b[0] - a[0],
      k = (b[1] - a[1]) / d;
    if (Math.abs(d) > 4 && Math.abs(k) < 0.5) lines.push([a[1] + (s0 - a[0]) * k, k]);
  }
  let best = null;
  for (const [t, k] of lines) {
    let v = Math.abs(k) * L * 0.12;
    for (const [s, q] of pts) v += Math.min(4, Math.abs(t + k * (s - s0) - q));
    if (!best || v < best[2]) best = [t, k, v];
  }
  const [t0, k0] = best,
    near = pts.filter(([s, q]) => Math.abs(t0 + k0 * (s - s0) - q) < 3);
  let c = 0;
  if (L > 40 && near.length > pts.length * 0.6) {
    let a = 0,
      b = 0;
    for (const [s, q] of near) {
      const x = (s - s0) / L,
        h = 4 * x * (1 - x);
      a += h * (q - t0 - k0 * (s - s0));
      b += h * h;
    }
    c = a / (b + 1);
  } // c: how far the middle bows
  return s => {
    const x = Math.max(0, Math.min(1, (s - s0) / L));
    return t0 + k0 * (s - s0) + c * 4 * x * (1 - x);
  };
}

const kept = new Map(); // the last few, so a change of who is there doesn't draw the lanes again
export function marketPlan(outline, streets, seed = 1) {
  const key =
    seed +
    '|' +
    outline.map(p => p.map(v => Math.round(v * 100)).join()).join(' ') +
    '|' +
    streets.map(Number).join('');
  if (kept.has(key)) return kept.get(key);
  if (kept.size > 7) kept.delete(kept.keys().next().value);
  const p = draw(outline, streets, seed);
  kept.set(key, p);
  return p;
}
// Only where the hall goes. It never depends on the seed.
export function hallOf(outline, streets) {
  const key =
    'hall' + outline.map(p => p.map(v => Math.round(v * 100)).join()).join(' ') + streets.map(Number).join('');
  if (!kept.has(key)) {
    if (kept.size > 7) kept.delete(kept.keys().next().value);
    kept.set(key, draw(outline, streets, 1, true));
  }
  return kept.get(key);
}
export const takenOf = (plan, state = {}) => {
  const f =
    state.empty > 0 || state.vac || state.ruin > 0 ? 0 : Math.max(0, Math.min(1, state.filled ?? state.work ?? 1));
  return Math.round(f * plan.pitches.length);
};
export function planOf(w, id) {
  const b = w.buildings[id],
    p = w.plots[b.plot],
    [ox, oy] = w.places[b.place].at;
  return marketPlan(
    p.poly.map(([x, y]) => [x - ox, y - oy]),
    p.street,
    b.seed,
  );
}

function draw(outline, streets, seed, only) {
  // Everything is worked out in a frame of its own: x along the longest street front, y into the ground.
  const A = facing(outline, streets),
    O = outline[0],
    ca = Math.cos(A),
    sa = Math.sin(A),
    here = ([x, y]) => [(x - O[0]) * ca + (y - O[1]) * sa, (y - O[1]) * ca - (x - O[0]) * sa],
    out = ([x, y]) => [O[0] + x * ca - y * sa, O[1] + x * sa + y * ca].map(v => Math.round(v * 100) / 100),
    P = outline.map(here),
    size = Math.abs(areaOf(P)),
    r = rng(seed * 7 + 11);
  const g = grid(boxOf(P, 3), 0.5),
    M = fill(g, P, new Uint8Array(g.n), 1),
    D = far(g, k => !M[k]),
    deep = p => {
      const k = g.cell(...p);
      return k < 0 ? 0 : D[k];
    },
    E = P.map((a, i) => [a, P[(i + 1) % P.length], !!streets[i]]),
    runs = fronts(P, streets),
    onStreet = p => E.some(e => e[2] && toSeg(p, e[0], e[1]) < 0.9),
    middle = (() => {
      let x = 0,
        y = 0,
        n = 0;
      for (let k = 0; k < g.n; k++)
        if (M[k]) {
          const p = g.at(k);
          x += p[0];
          y += p[1];
          n++;
        }
      return [x / n, y / n];
    })();
  // Two ways of laying rows: along the front or straight back from it. Whichever gives the longer lanes, which is the
  // one with room for more stalls.
  const [a_, b_] = [false, true].map(rows),
    plan = b_.worth > a_.worth * 1.04 ? b_ : a_,
    { hall } = plan;
  let lanes = plan.lanes,
    place = h => {
      if (!h) return null;
      const [x, y] = out(h.c);
      return {
        x,
        y,
        a: Math.atan2(Math.sin(Math.atan2(h.u[1], h.u[0]) + A), Math.cos(Math.atan2(h.u[1], h.u[0]) + A)),
        w: h.w,
        d: h.d,
        corners: h.Q.map(out),
      };
    };
  if (only) return place(hall);

  function rows(turn) {
    const [bx0, by0, bx1, by1] = boxOf(P),
      S = turn ? ([s, t]) => [t, s] : p => p,
      [s0, t0, s1, t1] = turn ? [by0, bx0, by1, bx1] : [bx0, by0, bx1, by1],
      L = [],
      clear = 1.75;
    const spans = (a, b, lo, hi, at) => {
      const o = [];
      for (let s = a + 0.5; s < b; s += 1) {
        let best = null,
          from = null;
        for (let t = lo - 0.25; t <= hi + 1; t += 0.5) {
          const k = g.cell(...at(s, t)),
            on = k >= 0 && M[k];
          if (on && from == null) from = t;
          if (!on && from != null) {
            if (!best || t - from > best[1] - best[0]) best = [from, t];
            from = null;
          }
        }
        if (best) o.push([s, ...best]);
      }
      return o;
    };
    const pair = q => {
      const L = q.map(v => v[2] - v[1]).sort((a, b) => a - b),
        mid = L[L.length >> 1],
        good = q.filter(v => v[2] - v[1] > mid * 0.35);
      return [
        trend(
          good.map(v => [v[0], v[1]]),
          X,
        ),
        trend(
          good.map(v => [v[0], v[2]]),
          X,
        ),
        mid,
      ];
    };
    let X = E.map(e => [S(e[0]), S(e[1])]);
    const [lo, hi, depth] = pair(spans(s0, s1, t0, t1, (s, t) => S([s, t])));
    X = X.map(e => e.map(([s, t]) => [t, s]));
    const [west, east, length] = pair(spans(t0, t1, s0, s1, (t, s) => S([s, t])));
    // Rows. They go on at the same distance into any arm of the ground that reaches further. Shallow ground beside a
    // street has none: its stalls face the street.
    const n = Math.max(1, Math.round(depth / ROW)),
      m0 = (s0 + s1) / 2,
      streetAt = f => onStreet(S([m0, f(m0)])),
      only = n === 1 && depth < 7.6,
      back = streetAt(lo),
      none = only && (depth < 4.6 || back || streetAt(hi)),
      rowAt = k => s =>
        only
          ? none
            ? NaN
            : back
              ? hi(s) - clear - 0.2
              : lo(s) + clear + 0.2
          : lo(s) + ((hi(s) - lo(s)) * (k + 0.5)) / n,
      gap = depth / n;
    // The hall fills the space between two lanes that are two or three rows apart, so its sides line up with the
    // stalls.
    let hall = null,
      top = -1e9;
    const most = Math.min(430, size * 0.096);
    if (size > 1100)
      for (const m of [3, 2])
        for (let k = 0; k + m < n; k++)
          for (const w of [30, 27, 24, 21, 18, 15, 12]) {
            const d0 = gap * m - 4.4;
            if (w * d0 > most || w < d0 * 1.05 || d0 < 7.5) continue;
            for (let s = s0 + w / 2 + 4; s < s1 - w / 2 - 4; s += 1) {
              const f = rowAt(k),
                h = rowAt(k + m),
                a = f(s),
                b = h(s),
                slope = (f(s + 0.5) + h(s + 0.5) - f(s - 0.5) - h(s - 0.5)) / 2,
                c = [s, (a + b) / 2],
                u = unit([1, slope]),
                v = left(u),
                d = (b - a) * u[0] - 4.4;
              let room = 1e9;
              for (const [i, j] of [
                [-1, -1],
                [-0.5, -1],
                [0, -1],
                [0.5, -1],
                [1, -1],
                [1, 0],
                [1, 1],
                [0.5, 1],
                [0, 1],
                [-0.5, 1],
                [-1, 1],
                [-1, 0],
              ])
                room = Math.min(room, deep(S(add(add(c, u, (i * w) / 2), v, (j * d) / 2))));
              if (room < 6.7) continue;
              const score = Math.min(room, 15) * 1.2 + w * d * 0.055 - dist(S(c), middle) * 0.45;
              if (score > top) {
                top = score;
                hall = { c, u, v, w, d, s };
              }
            }
          }
    // Cross lanes: one by each end, one along each end of the hall, and more wherever a row would run too long without
    // a way through.
    const midT = hall ? hall.c[1] : (lo(m0) + hi(m0)) / 2,
      a0 = west(midT),
      a1 = east(midT),
      stops = [];
    if (length >= 13) {
      const ends = [a0 + clear + DEEP + 0.5, a1 - clear - DEEP - 0.5],
        by = hall ? [hall.s - hall.w / 2 - 2.2, hall.s + hall.w / 2 + 2.2] : [],
        parts = hall
          ? [
              [ends[0], by[0]],
              [by[1], ends[1]],
            ]
          : [ends];
      for (const [p, q] of parts) {
        const l = q - p,
          k = Math.max(1, Math.round(l / 23));
        if (l < 6.5) {
          if (hall) stops.push(p === ends[0] ? q : p);
          else stops.push((p + q) / 2);
          continue;
        }
        for (let i = 0; i <= k; i++) stops.push(p + (l * i) / k);
      }
      const e0 = s0 + clear + DEEP + 0.5,
        e1 = s1 - clear - DEEP - 0.5;
      if (stops.length) {
        for (let q = Math.max(...stops); e1 - q > 6.5;) {
          const l = e1 - q;
          stops.push((q += l / Math.max(1, Math.round(l / 23))));
        }
        for (let q = Math.min(...stops); q - e0 > 6.5;) {
          const l = q - e0;
          stops.push((q -= l / Math.max(1, Math.round(l / 23))));
        }
      }
    }
    const inHall = p => {
      if (!hall) return false;
      const q = sub(p, hall.c);
      return Math.abs(dt(q, hall.u)) < hall.w / 2 + 2.1 && Math.abs(dt(q, hall.v)) < hall.d / 2 + 2.1;
    };
    const cut = (f, a, b, kind) => {
      let run = [];
      const flush = () => {
        if (run.length > 1 && lengthOf(run) > 5) L.push({ pts: thin(run, 0.06), w: LANE, kind });
        run = [];
      };
      for (let s = a; s <= b + 0.01; s += 0.5) {
        const p = f(s);
        if (Number.isFinite(p[0] + p[1]) && deep(S(p)) >= LANE / 2 && !inHall(p)) run.push(p);
        else flush();
      }
      flush();
    }; // a line is kept wherever there is room to walk along it
    for (let k = only ? 0 : -14; k < (only ? 1 : n + 14); k++) cut(s => [s, rowAt(k)(s)], s0, s1, 'row');
    for (const q of stops) {
      const f = (q - a0) / Math.max(1, a1 - a0);
      cut(t => [west(t) + f * (east(t) - west(t)), t], t0, t1, 'cross');
    }
    if (hall)
      L.push({
        pts: [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ].map(([i, j]) => add(add(hall.c, hall.u, i * (hall.w / 2 + 2.2)), hall.v, j * (hall.d / 2 + 2.2))),
        w: 4,
        kind: 'ring',
      });
    if (turn) for (const l of L) l.pts = l.pts.map(S);
    let H = null;
    if (hall) {
      const c = S(hall.c),
        u = S(hall.u),
        v = left(u);
      H = {
        c,
        u,
        v,
        w: hall.w,
        d: hall.d,
        Q: [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([i, j]) => add(add(c, u, (i * hall.w) / 2), v, (j * hall.d) / 2)),
      };
    }
    return {
      lanes: L,
      hall: H,
      worth:
        L.reduce((s, l) => s + lengthOf(l.pts) * (l.kind === 'cross' ? 0.7 : 1), 0) +
        (hall ? 40 : 0) +
        (none ? length : 0),
    };
  }
  const toHall = p => (hall ? Math.min(...hall.Q.map((a, i) => toSeg(p, a, hall.Q[(i + 1) % 4]))) : dist(p, middle));

  // ---- The old ways. Everything measured from the hall as well as from the walls.
  const open = Uint8Array.from(M),
    V = far(g, k => !open[k] || (!!hall && inPoly(hall.Q, g.at(k)))),
    clear = ([x, y]) => {
      const a = (x - g.x0) / g.c,
        b = (y - g.y0) / g.c,
        i = Math.floor(a),
        j = Math.floor(b);
      if (i < 0 || j < 0 || i >= g.nx - 1 || j >= g.ny - 1) return 0;
      const u = a - i,
        v = b - j,
        k = j * g.nx + i;
      return (V[k] * (1 - u) + V[k + 1] * u) * (1 - v) + (V[k + g.nx] * (1 - u) + V[k + g.nx + 1] * u) * v;
    };
  // The large open ground: what a wide circle can reach, not too far from the hall. Rows belong there and nowhere else.
  const core = new Uint8Array(g.n);
  if (hall) {
    let most = 0;
    for (let k = 0; k < g.n; k++) if (D[k] > most) most = D[k];
    const R = Math.max(7.5, most * 0.52),
      Z = far(g, k => D[k] >= R),
      reach = 0.34 * Math.sqrt(size);
    for (let k = 0; k < g.n; k++) if (M[k] && Z[k] <= R * 1.12 && toHall(g.at(k)) < reach) core[k] = 1;
  }
  const inCore = p => {
    const k = g.cell(...p);
    return k >= 0 && !!core[k];
  };
  const ring = lanes.find(l => l.kind === 'ring'),
    bare = !lanes.length,
    W = walker(boxOf(P, 1), clear, seed * 3 + 1),
    old = [];
  if (ring) W.tread(ring.pts, 1.6, 0.5);
  // Ways in that are older than any plan: gaps between houses, corners where two streets meet, and the middle of any
  // stretch of street away from the open ground.
  const mouths = [];
  if (!bare) {
    for (const run of runs) {
      if (run.L < 2.4) continue;
      const n = Math.round(run.L),
        off = Array.from({ length: n + 1 }, (_, i) => {
          const [p, u] = walk(run.pts, (run.L * i) / n);
          return !inCore(add(p, left(u), 5));
        });
      for (let i = 0; i <= n; i++)
        if (off[i]) {
          let j = i;
          while (j < n && off[j + 1]) j++;
          const len = ((j - i) * run.L) / n;
          if (len > 2 || run.L < 5) {
            const k = Math.max(1, Math.round(len / 25));
            for (let q = 0; q < k; q++) {
              const s = (i * run.L) / n + (len * (q + 0.5 + (run.L > 10 ? 0.3 * (r() - 0.5) : 0))) / k,
                [p, u] = walk(run.pts, Math.min(run.L, s));
              mouths.push({
                at: p,
                u: left(u),
                good: run.L < 10 ? 45 : Math.min(40, len),
                run,
                room: Math.min(run.L, 8),
              });
            }
          }
          i = j;
        }
    }
    for (const a of runs)
      for (const b of runs)
        if (a !== b && dist(a.pts.at(-1), b.pts[0]) < 0.3 && a.L > 7 && b.L > 7) {
          const p = b.pts[0],
            u = unit(sub(a.pts.at(-2), p)),
            v = unit(sub(b.pts[1], p)),
            c = dt(u, v),
            into = unit(add(u, v));
          if (c > 0.75 || c < -0.9 || crs(v, u) < 0) continue;
          mouths.push({
            at: p,
            u: into,
            good: 30 + (a.L + b.L) * 0.12,
            corner: true,
            sum: a.L + b.L,
            run: a.L > b.L ? a : b,
            room: 9,
          });
        }
    if (!mouths.length && runs[0]) {
      const [p, u] = walk(runs[0].pts, runs[0].L * (0.28 + 0.1 * r()));
      mouths.push({ at: p, u: left(u), good: 9, run: runs[0], room: 9 });
    }
  }
  {
    const big = [...mouths].sort((a, b) => (b.corner ? b.sum : b.run.L * 0.6) - (a.corner ? a.sum : a.run.L * 0.6))[0];
    if (big) big.good = 99;
  }
  mouths.sort((a, b) => b.good - a.good); // the first is the way in for carts, from the greatest corner
  const gatesOld = [],
    many = Math.max(2, Math.min(9, Math.round(runs.reduce((s, x) => s + x.L, 0) / 24) + 1));
  for (const m of mouths) if (gatesOld.length < many && !gatesOld.some(o => dist(o.at, m.at) < 12)) gatesOld.push(m);
  // Where they all lead: the cross, close by the hall on the side most people come from, or the best open spot if there
  // is no hall.
  let cross = null,
    hub = null;
  if (gatesOld.length) {
    let b = -1e9;
    for (let k = 0; k < g.n; k += 3) {
      if (V[k] < Math.min(3.2, 1.5 + size / 700)) continue;
      const p = g.at(k),
        h = hall ? Math.abs(toHall(p) - 8.3) * 5 : dist(p, middle) * 1.1,
        v = Math.min(V[k], 6) * 3 - h - (gatesOld.reduce((s, m) => s + dist(m.at, p), 0) / gatesOld.length) * 0.8;
      if (v > b) {
        b = v;
        hub = p;
      }
    }
    if (size > 420) cross = hub;
  }
  const round = cross ? (size > 1500 ? 3.9 : 2.8) : 0;
  // A curve is drawn taut, then let sway a little, as feet do.
  const sway = hills(seed * 11 + 7, 9.5),
    curve = (pts, keep, hold) => {
      const p = W.ease(pts, keep, hold ? 22 : 34, hold),
        n = p.length;
      return W.ease(
        p.map((q, i) => {
          const e = Math.min(1, i / 5, (n - 1 - i) / 6);
          if (e <= 0) return q;
          const v = left(unit(sub(p[i + 1], p[i - 1])));
          return add(q, v, 1.9 * e * sway(...q));
        }),
        keep,
        7,
      );
    },
    nearOld = (p, L = old) => {
      let b = { d: 1e9 };
      for (const l of L) {
        const q = nearestOn(p, l.pts);
        if (q.d < b.d) b = { ...q, l };
      }
      return b;
    },
    joints = [],
    stem = ring ? [{ pts: ring.pts, w: 4, stem: true }] : [];
  // A way runs until it falls in with an older one, goes along with it for a few metres, and so parts from it at a
  // small angle.
  const fall = (line, along = 7) => {
    const all = [...stem, ...old];
    let s = 0;
    for (let i = 1; i < line.length; i++) {
      s += dist(line[i], line[i - 1]);
      if (s < 4) continue;
      const q = nearOld(line[i], all);
      if (q.d > 1.05) continue;
      const o = line.slice(0, i + 1);
      let l = 0,
        j = i;
      while (j < line.length - 1 && l < along) {
        j++;
        l += dist(line[j], line[j - 1]);
        const n = nearOld(line[j], all);
        if (n.d > 1.3) break;
        o.push(n.at);
      }
      const e = nearOld(o.at(-1), all);
      o[o.length - 1] = e.at;
      return { line: o, joint: e };
    }
    return { line, joint: null };
  };
  const lay = (line, w, x = {}) => {
    const { line: cut, joint } = fall(line, x.along);
    if (cut.length < 3) return null;
    const l = { pts: curve(cut, w / 2 + 0.15), w, kind: 'worn', ...x };
    if (joint) joints.push({ at: joint.at, w });
    old.push(l);
    W.tread(l.pts);
    return l;
  };
  const main = gatesOld[0];
  if (hub)
    for (const m of gatesOld) {
      const from = m.at,
        line = W.route(
          from,
          (k, p) => dist(p, hub) < 1.1,
          k => {
            const p = W.at(k);
            return dist(p, from) < 5 ? 2.5 * (1 - dt(unit(sub(p, from)), m.u)) : 0;
          },
          1e9,
          1.2,
        );
      if (!line) {
        m.lost = true;
        continue;
      }
      line[line.length - 1] = hub;
      const l = lay(
        line,
        m === main
          ? size > 1400
            ? 4.2
            : 3
          : Math.min(2.9, Math.max(2, m.room - 0.9)) - (m === gatesOld[1] ? 0 : 0.4 * r()),
        { along: 8 },
      );
      if (l) {
        l.in = m;
        m.l = l;
        if (m === main && size > 900) l.main = true;
      }
    }
  // Here and there a way parts round a tree or an old stall and comes together again.
  const isles = [],
    tried = [];
  for (const l of [...old].sort((a, b) => b.w - a.w)) {
    const L = lengthOf(l.pts);
    if (isles.length >= Math.min(3, 1 + Math.floor(size / 1900)) || L < 18) continue;
    let b = null;
    for (let s = 8.5; s < L - 8.5; s += 1) {
      const [p] = walk(l.pts, s);
      if (
        clear(p) < 5.1 ||
        (inCore(p) && toHall(p) < 13) ||
        (cross && dist(p, cross) < 9) ||
        isles.some(q => dist(q.at, p) < 20) ||
        (ring && nearestOn(p, ring.pts).d < 8) ||
        old.some(o => o !== l && nearestOn(p, o.pts).d < 7.5)
      )
        continue;
      const v = clear(p) + 2 * r();
      if (!b || v > b.v) b = { v, s };
    }
    if (!b) continue;
    const q = parted(l.pts, b.s, 13 + 2 * r(), 2.75);
    if (!q) continue;
    l.pts = q.A;
    old.push({ pts: q.B, w: Math.min(l.w, 2.3), kind: 'worn' });
    W.tread(q.A);
    W.tread(q.B);
    isles.push({ at: q.mid, r: 1.35, kind: isles.length % 2 ? 'pump' : 'tree' });
  }
  // Whatever ground is still far from any lane draws people too: a loop round it if there is a way on, or a small court
  // if there isn't.
  const straight = lanes.filter(l => l.kind !== 'ring'),
    seen = [];
  for (let go = 0; go < 9 && hub; go++) {
    let b = 0,
      p = null;
    for (let k = 0; k < W.N; k++) {
      const d = W.near[k];
      if (d < 6.9 || W.room[k] < 1.7) continue;
      const q = W.at(k);
      if (inCore(q) || seen.some(o => dist(o, q) < 6.5)) continue;
      const v = Math.min(d, 11) + Math.min(W.room[k], 4.1) * 1.1;
      if (v > b) {
        b = v;
        p = q;
      }
    }
    if (!p) break;
    seen.push(p);
    const shy = k => (inCore(W.at(k)) ? 7 : 0) + (W.near[k] > 1.4 && W.near[k] < 6 ? 1.6 : 0),
      a = W.route(p, (k, q) => W.near[k] < 1 && dist(q, p) > 5, shy);
    if (!a) continue;
    const busy = (q, d) => a.some(v => dist(v, q) < d),
      first = nearOld(a.at(-1), [...stem, ...old]),
      c = W.route(
        p,
        (k, q) => {
          return W.near[k] < 1 && dist(q, p) > 5 && dist(q, a.at(-1)) > 14;
        },
        k => {
          const q = W.at(k);
          return shy(k) + (dist(q, p) < 3 ? 0 : busy(q, 6) ? 9 : 0);
        },
        110,
      );
    if (c) {
      const line = [...c.slice().reverse(), ...a.slice(1)],
        e = nearOld(line[0], [...stem, ...old]),
        go2 = (() => {
          /* run on a little along the way it comes from, so it leaves that at a small angle too */ const { l, s } = e,
            L = lengthOf(l.pts),
            u = unit(sub(line[Math.min(6, line.length - 1)], line[0])),
            [, v] = walk(l.pts, Math.min(L - 0.01, s)),
            dir = dt(u, v) > 0 ? -1 : 1,
            s1 = Math.max(0, Math.min(L, s + dir * 6)),
            o = [];
          for (let k = 0; k <= 4; k++) o.push(walk(l.pts, s1 + ((s - s1) * k) / 4)[0]);
          return o;
        })();
      const l = { pts: null, w: 2.2 + 0.5 * r(), kind: 'worn' },
        f = fall([...line], 6);
      l.pts = curve([...go2, ...f.line.slice(1)], l.w / 2 + 0.15, p);
      joints.push({ at: e.at, w: l.w });
      if (f.joint) joints.push({ at: f.joint.at, w: l.w });
      old.push(l);
      W.tread(l.pts);
    } else {
      const l = lay(a, 2.1 + 0.4 * r(), { along: 6 });
      if (!l) continue;
      l.court = true;
    }
  }
  // No worn way is the same width for long, and where two meet there is a small open place.
  const wob = hills(seed * 5 + 2, 7);
  for (const l of old) {
    l.pts = even(l.pts, 1);
    l.ws = l.pts.map((p, i) => {
      let w = l.w * (1 + 0.17 * wob(...p));
      let more = 0;
      for (const j of joints) more = Math.max(more, 1.1 * Math.exp(-((dist(p, j.at) / 2.4) ** 2)));
      if (l.court) more = Math.max(more, 1.7 * Math.exp(-((i / 2.4) ** 2)));
      if (cross) more = Math.max(more, 1.2 * Math.exp(-((dist(p, cross) / 3.4) ** 2)));
      w += Math.min(more, Math.max(0, 5.6 - w));
      return Math.max(1.8, Math.min(w, 2 * clear(p) - 0.2 > 1.8 || i < 3 ? w : 1.8));
    });
    const c = corners(l.pts, 0.07);
    l.pts = c.map(i => l.pts[i]);
    l.ws = c.map(i => l.ws[i]);
  }

  // ---- The rows, set out later: on the open ground only, and only where no old way runs. The end of it that faces
  // another street has a small block of its own, squared to that street.
  if (hall) {
    const lead = runs[0],
      turned = u => Math.abs(crs(u, hall.u)),
      others = runs.slice(1).filter(
        x =>
          x.L > 15 &&
          x.pts.some(
            (p, i) =>
              i &&
              [0.2, 0.5, 0.8].some(t => {
                const q = mixp(x.pts[i - 1], p, t);
                return inCore(add(q, left(unit(sub(p, x.pts[i - 1]))), 6));
              }),
          ),
      ),
      side = others[0];
    let second = null,
      line2 = null;
    if (side) {
      const a = side.pts[0],
        e = side.pts.at(-1),
        u = unit(sub(e, a)),
        n = left(u),
        bow = Math.max(0, ...side.pts.map(p => dt(sub(p, a), n))),
        room = Math.min(...hall.Q.map(q => dt(sub(q, a), n))) - 4.4;
      if (room > 6.5) {
        const deepZ = Math.min(room, 17);
        second = p => {
          const q = sub(p, a),
            v = dt(q, n),
            s = dt(q, u);
          return v > -1 && v < deepZ && s > -1 && s < side.L + 1;
        };
        line2 = { a, u, n, bow, deep: deepZ, L: dist(a, e) };
      }
    }
    const blocks = straight.map(l => ({ ...l, zone: p => inCore(p) && !(second && second(p)) }));
    if (line2) {
      const { a, u, n, bow, deep: dz, L } = line2,
        m = Math.max(1, Math.round((dz - bow) / ROW));
      for (let k = 0; k < m; k++) {
        const v = bow + ((dz - bow) * (k + 0.5)) / m;
        if (k === m - 1 && k && dz - v < 2.5) continue;
        blocks.push({
          pts: [add(add(a, u, 0.5), n, v), add(add(a, u, L - 0.5), n, v)],
          w: LANE,
          kind: 'row',
          zone: p => inCore(p) && second(p),
        });
      }
      const c = Math.max(1, Math.round(L / 26));
      for (let k = 0; k < c; k++) {
        const s = (L * (k + 0.5)) / c;
        blocks.push({
          pts: [add(add(a, u, s), n, 2.2), add(add(a, u, s), n, dz + 1)],
          w: LANE,
          kind: 'cross',
          zone: p => inCore(p) && second(p),
        });
      }
    }
    lanes = [ring];
    for (const l of blocks) {
      const L = lengthOf(l.pts),
        n = Math.ceil(L / 0.5);
      let run = [];
      const flush = () => {
        if (run.length > 1 && lengthOf(run) > 5.5) {
          /* carried on till it meets the old way that stopped it */ for (const e of [0, 1]) {
            const p = e ? run.at(-1) : run[0],
              q = e ? run.at(-2) : run[1],
              u = unit(sub(p, q));
            for (let s = 0.25; s < 5; s += 0.25) {
              const v = add(p, u, s);
              if (clear(v) < 1.2) break;
              const o = nearOld(v);
              if (o.d < 0.3) {
                e ? run.push(o.at) : run.unshift(o.at);
                break;
              }
            }
          }
          lanes.push({ pts: thin(run, 0.06), w: l.w, kind: l.kind });
        }
        run = [];
      };
      for (let i = 0; i <= n; i++) {
        const [p] = walk(l.pts, (L * i) / n),
          o = nearOld(p);
        if (
          l.zone(p) &&
          clear(p) >= LANE / 2 &&
          o.d > (o.l?.w || 0) / 2 + 0.9 &&
          !(cross && dist(p, cross) < round + 0.5)
        )
          run.push(p);
        else flush();
      }
      flush();
    }
    for (const l of [...lanes])
      if (l !== ring && lengthOf(l.pts) < 21) {
        /* a short piece close beside an old way only wastes ground */ const e = even(l.pts, 1),
          n = e.filter(p => nearOld(p).d < 5.4).length;
        if (n > e.length * 0.6) lanes = lanes.filter(m => m !== l);
      }
  } else lanes = bare ? [] : [];

  // Where a row could come in from a street: its end, carried on.
  const doors = [];
  for (const l of lanes)
    if (l.kind !== 'ring')
      for (const e of [0, 1]) {
        const p = e ? l.pts.at(-1) : l.pts[0],
          q = e ? l.pts.at(-2) : l.pts[1],
          u = unit(sub(p, q));
        let end = null;
        for (let s = 0; s < 9; s += 0.25) {
          const v = add(p, u, s);
          if (hall && inPoly(hall.Q, v)) {
            l.toHall = true;
            break;
          }
          if (nearOld(v).d < 0.2) break;
          if (!inPoly(P, v)) {
            end = v;
            break;
          }
        }
        if (!end) continue;
        let b = null;
        for (const run of runs)
          for (let i = 1; i < run.pts.length; i++) {
            const w = sub(run.pts[i], run.pts[i - 1]),
              k = crs(u, w);
            if (Math.abs(k) < Math.hypot(...w) * 0.55) continue;
            const s = crs(sub(run.pts[i - 1], p), w) / k,
              t = crs(sub(run.pts[i - 1], p), u) / k;
            if (s > -0.3 && s < 9.5 && t >= 0 && t <= 1 && (!b || s < b.s)) b = { s, at: add(p, u, s), run };
          }
        if (b) doors.push({ l, e, u, ...b, side: Math.min(dist(b.at, b.run.pts[0]), dist(b.at, b.run.pts.at(-1))) });
      }
  const longest = runs[0]?.L || 1;
  for (const d of doors)
    d.good =
      (d.l.toHall ? 0.8 : 0) +
      (d.run.L / longest) * 1.9 +
      Math.min(1, d.side / 14) -
      toHall(d.at) / 90 +
      (d.l.kind === 'row' ? 0.1 : 0);
  doors.sort((a, b) => b.good - a.good);
  const gates = [];
  for (const d of doors) {
    if (
      d.side < 3.4 ||
      gatesOld.some(o => o.l && dist(o.at, d.at) < 11) ||
      gates.some(o => dist(o.at, d.at) < (o.run === d.run ? 17 : 11))
    )
      continue;
    gates.push(d);
  }
  // Short pieces between the hall and the nearest cross lane would only cut the rows there into single stalls.
  for (const l of lanes.filter(l => l.toHall)) {
    const X = lanes
      .filter(m => m !== l && m.kind === 'cross')
      .map(m =>
        Math.min(
          ...l.pts.flatMap((p, i) => (i ? m.pts.slice(1).map((q, j) => apart(l.pts[i - 1], p, m.pts[j], q)) : [])),
        ),
      );
    if (lengthOf(l.pts) < 17 && X.some(d => d < 1)) {
      lanes = lanes.filter(m => m !== l);
      for (let i = gates.length - 1; i >= 0; i--) if (gates[i].l === l) gates.splice(i, 1);
    }
  }
  lanes = [...lanes, ...old];
  // Two lanes meet: how far along the first.
  const meetings = (l, L) => {
      const o = [];
      let s = 0;
      for (let i = 1; i < l.pts.length; i++) {
        const a = l.pts[i - 1],
          b = l.pts[i],
          len = dist(a, b);
        for (const m of L)
          if (m !== l)
            for (let j = 1; j < m.pts.length; j++) {
              const c = m.pts[j - 1],
                v = sub(m.pts[j], c),
                u = sub(b, a),
                k = crs(u, v);
              if (Math.abs(k) < 1e-9) continue;
              const w = sub(c, a),
                t = crs(w, v) / k,
                q = crs(w, u) / k,
                x = 1.8 / Math.max(1, Math.hypot(...v)),
                y = 1.2 / Math.max(1, len);
              if (t >= (i > 1 ? -0.001 : -y) && t <= (i < l.pts.length - 1 ? 1.001 : 1 + y) && q >= -x && q <= 1 + x)
                o.push(s + t * len);
            }
        s += len;
      }
      return o.sort((a, b) => a - b);
    },
    part = (p, from, to) => {
      const o = [walk(p, from)[0]];
      let s = 0;
      for (let i = 1; i < p.length; i++) {
        s += dist(p[i], p[i - 1]);
        if (s > from + 0.05 && s < to - 0.05) o.push(p[i]);
      }
      o.push(walk(p, to)[0]);
      return o;
    };
  // A lane that comes in from a street runs to the street. Any other stops at the last lane it meets.
  const cutTo = lanes.map(l => {
    if (l.kind === 'ring' || l.kind === 'worn') return null;
    const L = lengthOf(l.pts),
      X = meetings(l, lanes),
      open = e => gates.some(d => d.l === l && d.e === e),
      a = !open(0) && X.length && X[0] < 8 ? X[0] : 0,
      b = !open(1) && X.length && L - X.at(-1) < 8 ? X.at(-1) : L;
    return [a, b];
  });
  lanes.forEach((l, i) => {
    if (cutTo[i]) {
      const [a, b] = cutTo[i];
      l.pts = b - a > 3 ? part(l.pts, a, b) : [];
    }
  });
  for (const d of gates) if (d.l.pts.length) d.e ? d.l.pts.push(d.at) : d.l.pts.unshift(d.at);
  lanes = lanes.filter(l => l.pts.length > 1);
  for (let i = gates.length - 1; i >= 0; i--) if (!lanes.includes(gates[i].l)) gates.splice(i, 1);
  const ins = [
    ...gatesOld
      .filter(m => m.l)
      .map(m => ({ at: m.at, u: unit(sub(walk(m.l.pts, 2.5)[0], m.at)), w: m.l.ws[0], main: m === main })),
    ...gates.map(d => ({ at: d.at, u: d.u.map(v => -v), w: d.l.w, main: false })),
  ];
  if (ins.length && !ins.some(d => d.main)) ins[0].main = true;
  // Nothing may lie out of reach: a piece no lane leads to is joined on by a worn way, or given up.
  {
    const touch = (a, b) => {
        for (let i = 1; i < a.pts.length; i++)
          for (let j = 1; j < b.pts.length; j++)
            if (apart(a.pts[i - 1], a.pts[i], b.pts[j - 1], b.pts[j]) < Math.max(a.w, b.w) / 2 - 0.3) return true;
        return false;
      },
      m0 = ins.find(d => d.main);
    let on = m0 ? lanes.filter(l => l.pts.some((p, i) => i && toSeg(m0.at, l.pts[i - 1], p) < 1.2)) : [];
    if (!on.length) on = lanes.slice(0, 1);
    const spread = () => {
      for (let go = true; go;) {
        go = false;
        for (const l of lanes)
          if (!on.includes(l) && on.some(m => touch(l, m))) {
            on.push(l);
            go = true;
          }
      }
    };
    spread();
    for (const l of [...lanes]) {
      if (on.includes(l)) continue;
      let way = null;
      for (const p of [l.pts[0], l.pts.at(-1), walk(l.pts, lengthOf(l.pts) / 2)[0]]) {
        const q = W.route(p, (k, v) => W.near[k] < 14 && nearOld(v, on).d < 1);
        if (q && (!way || lengthOf(q) < lengthOf(way))) way = q;
      }
      if (!way || (l.kind !== 'worn' && lengthOf(way) > lengthOf(l.pts))) {
        lanes = lanes.filter(m => m !== l);
        for (let i = ins.length - 1; i >= 0; i--)
          if (!lanes.some(m => m.pts.some((p, j) => j && toSeg(ins[i].at, m.pts[j - 1], p) < 1.2))) ins.splice(i, 1);
        continue;
      }
      way[way.length - 1] = nearOld(way.at(-1), on).at;
      const pts = curve(way, 1.3),
        w = { pts, w: 2.4, ws: pts.map(() => 2.4), kind: 'worn' };
      lanes.push(w);
      on.push(w, l);
      spread();
    }
  }
  // Where two lanes meet they share a point, so whoever walks one can turn into the other.
  for (const l of lanes)
    for (const m of lanes)
      if (l !== m)
        for (let i = 1; i < l.pts.length; i++)
          for (let j = 1; j < m.pts.length; j++) {
            const a = l.pts[i - 1],
              b = l.pts[i],
              c = m.pts[j - 1],
              u = sub(b, a),
              v = sub(m.pts[j], c),
              k = crs(u, v);
            let p = null;
            if (Math.abs(k) > 1e-6) {
              const w = sub(c, a),
                t = crs(w, v) / k,
                q = crs(w, u) / k;
              if (t >= 0 && t <= 1 && q >= 0 && q <= 1) p = add(a, u, t);
            }
            if (!p)
              for (const e of [m.pts[0], m.pts.at(-1)])
                if (toSeg(e, a, b) < 0.7) {
                  const q = nearestOn(e, [a, b]);
                  p = q.at;
                }
            if (p && dist(p, a) > 0.4 && dist(p, b) > 0.4) {
              l.pts.splice(i, 0, p);
              if (l.ws) l.ws.splice(i, 0, l.ws[i - 1] + ((l.ws[i] - l.ws[i - 1]) * dist(p, a)) / dist(a, b));
            }
          }

  // A neighbour's back gate keeps a way out: the middle of every wall longer than 5 m.
  const paths = E.filter(e => !e[2] && dist(e[0], e[1]) > 5).map(([a, b]) => {
    const m = mixp(a, b, 0.5),
      u = unit(sub(b, a)),
      n = left(u);
    return [add(m, u, -0.6), add(m, u, 0.6), add(add(m, u, 0.6), n, 3), add(add(m, u, -0.6), n, 3)];
  });

  // Pitches, along both sides of every lane and along the streets. A pitch that touches a lane, a wall, a gate or
  // another pitch isn't laid out.
  const pitches = [],
    used = {},
    segs = lanes.flatMap(l =>
      l.pts.slice(1).map((p, i) => [l.pts[i], p, (l.ws ? Math.max(l.ws[i], l.ws[i + 1]) : l.w) / 2, l]),
    ),
    guess = size / 21,
    put = (p, u, w, d, lane, trade) => {
      // p: the middle of its front. u: along the front, with the pitch on the left
      const n = left(u),
        Q = [add(p, u, -w / 2), add(p, u, w / 2), add(add(p, u, w / 2), n, d), add(add(p, u, -w / 2), n, d)],
        c = add(p, n, d / 2),
        R = Math.hypot(w, d) / 2;
      if (deep(c) < Math.min(w, d) / 2 - 0.4) return null;
      if (
        (cross && dist(c, cross) < round + d / 2) ||
        isles.some(i => dist(c, i.at) < i.r + d / 2) ||
        (hall && clash(Q, hall.Q, -0.3)) ||
        paths.some(q => dist(q[0], c) < 7 && clash(Q, q, 0.02)) ||
        pitches.some(o => dist(o.c, c) < o.R + R && clash(Q, o.Q, 0.02))
      )
        return null;
      for (const [a, b, r, l] of segs) {
        if (toSeg(c, a, b) > R + r) continue;
        for (let i = 0; i < 4; i++)
          if (apart(Q[i], Q[(i + 1) % 4], a, b) < r + (l === lane ? (l.ws ? -0.12 : 0.02) : 0.1)) return null;
      }
      if (deep(c) < R + 1)
        for (let i = 0; i < 4; i++) {
          const a = Q[i],
            b = Q[(i + 1) % 4],
            k = Math.ceil(dist(a, b));
          for (let j = 0; j < k; j++) {
            const v = mixp(a, b, j / k);
            if (!inPoly(P, v)) return null;
            for (const e of E) if (toSeg(v, e[0], e[1]) < 0.15) return null;
          }
        }
      const o = { c, u, w, d, Q, R, trade, lane };
      pitches.push(o);
      used[trade] = (used[trade] || 0) + 1;
      return o;
    };
  const sides = lanes.flatMap(l =>
      [0, 1].map(b => {
        const pts = b ? l.pts.slice().reverse() : l.pts,
          ws = l.ws && (b ? l.ws.slice().reverse() : l.ws);
        return { l, pts, ws, L: lengthOf(pts), off: l.w / 2 + 0.06 };
      }),
    ),
    streetSides = runs.map(x => ({ l: null, pts: x.pts, L: x.L, off: 1 })),
    front = (q, s) => {
      const [p, u] = walk(q.pts, s),
        [e] = walk(q.pts, Math.min(q.L, s + 1.2)),
        [b] = walk(q.pts, Math.max(0, s - 1.2)),
        v = dist(b, e) > 0.5 ? unit(sub(e, b)) : u;
      return [add(p, left(v), q.ws ? widest(q, s) / 2 + 0.06 : q.off), v];
    },
    widest = (q, s) => {
      let w = 0,
        l = 0;
      for (let i = 1; i < q.pts.length; i++) {
        const e = l + dist(q.pts[i], q.pts[i - 1]);
        if (e > s - 1.3 && l < s + 1.3) w = Math.max(w, q.ws[i], q.ws[i - 1]);
        l = e;
      }
      return w;
    };
  const inAt = p => (ins.length ? Math.min(...ins.map(d => dist(d.at, p))) : 0);
  // First what needs deep ground: pens for beasts, far from the hall and near a way in, and carts that sell from the
  // tail.
  for (const [trade, n] of [
    ['beasts', Math.round(guess * TRADES.beasts.share + r() * 0.8)],
    ['carts', Math.round(guess * TRADES.carts.share + r())],
  ]) {
    if (size < 1400 || n < 1) continue;
    const T = TRADES[trade];
    let best = null;
    for (const q of [...sides.filter(q => q.l.kind !== 'ring' && !q.l.main)])
      for (let s = 2; s < q.L - 2; s += 2.5) {
        const [p] = front(q, s),
          way = ins.filter(d => !d.main || ins.length < 2),
          v =
            toHall(p) * (trade === 'beasts' ? 1 : 0.5) +
            (inCore(p) ? 0 : 16) -
            Math.min(...way.map(d => dist(d.at, p)), 60) * 0.7 +
            6 * r();
        if (best && v <= best.v) continue;
        const n0 = pitches.length;
        let x = s,
          k = 0;
        const most = inCore(p) ? Math.min(n, 2) : n;
        while (k < most && x < q.L) {
          const w = (T.w[0] + T.w[1]) / 2,
            [c, u] = front(q, x + w / 2);
          if (!put(c, u, w, T.d, q.l, trade)) break;
          k++;
          x += w + 0.25;
        }
        for (const o of pitches.splice(n0)) used[o.trade]--;
        if (k >= Math.min(n, 2)) best = { v, q, s, k };
      }
    if (best)
      for (let k = 0, x = best.s; k < best.k; k++) {
        const w = r.range(...T.w),
          [c, u] = front(best.q, x + w / 2);
        put(c, u, w, T.d, best.q.l, trade);
        x += w + 0.25;
      }
  }
  // Then the stalls. Neighbours tend to sell the same, for a few pitches at a time.
  const next = p => {
    const near = 1 - 2 * Math.min(1, toHall(p) / (0.42 * Math.sqrt(size) + 8));
    let b = null,
      bv = -1;
    for (const k in TRADES) {
      const T = TRADES[k];
      if (T.d || (k === 'shed' && size < 900)) continue;
      const want = T.share * (pitches.length + 14) - (used[k] || 0),
        v = Math.max(0.02, want + 0.4) * Math.exp(T.near * near * 1.6) * (0.45 + r());
      if (v > bv) {
        bv = v;
        b = k;
      }
    }
    return b;
  };
  const order = q =>
    q.l?.main ? 0 : q.l?.kind === 'ring' ? 1 : q.l?.kind === 'worn' ? 2 : q.l?.kind === 'row' ? 3 : q.l ? 4 : 5;
  for (const q of [...sides, ...streetSides].sort((a, b) => order(a) - order(b))) {
    const loose = q.l?.kind === 'worn';
    let s = 0.1 + r() * (loose ? 1.6 : 0.5),
      group = 0,
      trade = null,
      row = 0,
      stop = loose ? 2 + r.int(0, 2) : 3 + r.int(0, 4),
      bad = 0;
    while (s < q.L - 1.8) {
      if (group < 1 || bad > 5) {
        trade = next(front(q, s + 1.3)[0]);
        group = Math.min(9, 2 + r.int(0, 5));
        row = 0;
      }
      const mine = r() < 0.1 ? r.pick(SMALL) : trade,
        T = TRADES[mine],
        w = r.range(...T.w),
        [c0, u] = front(q, s + w / 2),
        d = DEEP + r.range(loose ? -0.35 : -0.2, 0.06);
      let o = null;
      for (const more of loose ? [0, 0.16, 0.34] : [0]) if (!o) o = put(add(c0, left(u), more), u, w, d, q.l, mine);
      if (!o) {
        s += loose ? 0.3 : 0.5;
        bad += 0.5;
        continue;
      }
      bad = 0;
      group--;
      row++;
      o.no = pitches.length;
      s += w + (row >= stop ? (loose ? 0.9 + r() * 1.2 : 0.95 + r() * 0.5) : 0.12 + r() * (loose ? 0.3 : 0.2));
      if (row >= stop) {
        row = 0;
        stop = loose ? 2 + r.int(0, 3) : 3 + r.int(0, 4);
      }
    }
  }

  // Whoever came later squeezed in where there was still room.
  for (const q of sides)
    if (q.l.kind !== 'ring')
      for (let s = 0.2; s < q.L - 2.2;) {
        const loose = q.l.kind === 'worn',
          w = 2.3 + 0.4 * r(),
          [c, u] = front(q, s + w / 2),
          k = next(c),
          o = put(
            add(c, left(u), loose ? 0.12 : 0),
            u,
            w,
            1.85 + 0.25 * r(),
            q.l,
            SMALL.includes(k) ? k : r.pick(SMALL),
          );
        s += o ? w + 0.9 + r() : 0.45;
      }
  // One barrow or basket by itself in an odd corner beside a lane.
  for (const q of sides.filter(q => q.l.kind === 'worn'))
    for (let s = 1.5; s < q.L - 1.5; s += 3.1) {
      if (r() < 0.25) continue;
      const [c, u] = front(q, s),
        a = r.range(-0.3, 0.3),
        v = [u[0] * Math.cos(a) - u[1] * Math.sin(a), u[0] * Math.sin(a) + u[1] * Math.cos(a)],
        o = put(
          add(c, left(u), 0.1 + 0.25 * r()),
          v,
          1.9 + 0.3 * r(),
          1.5,
          q.l,
          r.pick(['fruit', 'butter', 'plants', 'baskets', 'veg']),
        );
      if (o) o.lone = true;
    }

  // Corners, then who comes first: by the hall and the cross, along the wider way, by the ways in.
  for (const o of pitches) {
    const e = [add(o.Q[0], o.u, -0.9), add(o.Q[1], o.u, 0.9)];
    o.corner = e.some(p => segs.some(([a, b, r, l]) => l !== o.lane && toSeg(p, a, b) < r + 0.1));
  }
  const main0 = ins.find(d => d.main);
  for (const o of pitches) {
    const f = add(o.c, left(o.u), -o.d / 2),
      h = Math.min(toHall(f), cross ? dist(f, cross) - round : 99),
      e = inAt(f),
      m = main0 ? dist(f, main0.at) : 99;
    o.v =
      Math.min(h, o.lane?.main ? 3 + h * 0.35 : 99, 7 + e * 0.9, 4 + m * 0.8) +
      (o.lane?.kind === 'ring' ? -1 : 0) -
      (o.lane?.kind === 'worn' ? Math.max(0, 2.4 - h * 0.1) : 0) -
      (o.corner ? 1.8 : 0) +
      ({ beasts: 9, carts: 7, clothes: 3, crockery: 2 }[o.trade] || 0) +
      (o.lane ? 0 : 1.5) +
      (o.lone ? 2 : 0) +
      4.5 * r();
  }
  [...pitches].sort((a, b) => a.v - b.v).forEach((o, i) => (o.rank = i));
  // What is left over: open corners for tackle, barrows and rubbish.
  const spare = [],
    full = Uint8Array.from(M, v => (v ? 0 : 1));
  for (const o of pitches) fill(g, o.Q, full, 1);
  if (hall) fill(g, hall.Q, full, 1);
  for (let k = 0; k < g.n; k++)
    if (!full[k]) {
      const p = g.at(k);
      if (
        isles.some(i => dist(p, i.at) < i.r) ||
        (cross && dist(p, cross) < round) ||
        paths.some(q => inPoly(q, p)) ||
        E.some(e => e[2] && toSeg(p, e[0], e[1]) < 1.2)
      )
        full[k] = 1;
    }
  for (const [a, b, r] of segs) {
    const [x0, y0, x1, y1] = boxOf([a, b], r + 0.6),
      i0 = Math.max(0, Math.floor((x0 - g.x0) / g.c)),
      i1 = Math.min(g.nx - 1, Math.ceil((x1 - g.x0) / g.c));
    for (
      let j = Math.max(0, Math.floor((y0 - g.y0) / g.c)), j1 = Math.min(g.ny - 1, Math.ceil((y1 - g.y0) / g.c));
      j <= j1;
      j++
    )
      for (let i = i0; i <= i1; i++) {
        const k = j * g.nx + i;
        if (!full[k] && toSeg(g.at(k), a, b) < r + 0.1) full[k] = 1;
      }
  }
  const F = far(g, k => full[k]);
  for (let n = 0; n < 24; n++) {
    let b = 0;
    for (let k = 1; k < g.n; k++) if (F[k] > F[b]) b = k;
    if (F[b] < 1.1) break;
    const p = g.at(b),
      q = Math.min(3, F[b]);
    spare.push([p, q]);
    for (let k = 0; k < g.n; k++) if (F[k] > 0) F[k] = Math.min(F[k], Math.max(0, dist(g.at(k), p) - q - 0.3));
  }

  const turned = u => Math.atan2(u[1], u[0]) + A,
    round2 = v => Math.round(v * 100) / 100,
    wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  return {
    size: Math.round(size),
    a: A,
    lanes: lanes.map(l => ({
      pts: l.pts.map(out),
      w: round2(l.ws ? Math.min(...l.ws) : l.w),
      ...(l.ws ? { ws: l.ws.map(round2) } : {}),
      kind: l.kind,
      main: !!l.main,
    })),
    entrances: ins.map(d => {
      const [x, y] = out(d.at);
      return { x, y, a: wrap(turned(d.u)), w: round2(d.w), main: d.main };
    }),
    isles: isles.map(i => {
      const [x, y] = out(i.at);
      return { x, y, r: i.r, kind: i.kind };
    }),
    pitches: pitches.map(o => {
      const [x, y] = out(o.c);
      return {
        x,
        y,
        a: wrap(turned(o.u)),
        w: round2(o.w),
        d: round2(o.d),
        trade: o.trade,
        rank: o.rank,
        corner: o.corner,
      };
    }),
    hall: place(hall),
    cross: cross && out(cross),
    spare: spare.map(([p, q]) => {
      const [x, y] = out(p);
      return { x, y, r: round2(q) };
    }),
  };
}
