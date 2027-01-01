// country(world) -> stats. Divides the farmland round finished villages among farms, puts each farm's yard on its own
// land, brings a lane to it, sets labourers' cottages and far barns along the lanes, and lays out the fields.
// Nothing here is placed by hand: it all follows from the ground, the water, the woods, the roads, the plots there are,
// and world.seed. Browser-safe; the same world gives the same country.
// What it writes: streets (lanes and tracks, `far: true` outside every place's window), plots and buildings (`far`
// likewise, `farm` the farm's id), fields { ..., farm, gate: [x, y, angle] } and world.farms { id: { id, place, ha,
// yard, fields } }.
import * as R from '../record.mjs';
import * as G from './region.mjs';
import { rng } from '../../buildings/core.mjs';
import { simplify, chaikin, resample } from '../../planning/geo.mjs';
import { homesIn } from '../raise.mjs';
import { overlaps } from './lay.mjs';
import { farmPlan, sizeOf, sortFor, wallsFor } from '../kits/farm-plan.mjs';
import {
  C,
  NX,
  NY,
  N,
  HA,
  OPEN,
  WAY,
  WATER,
  RAIL,
  PLOT,
  WOOD,
  MARSH,
  POOR,
  dist,
  clamp,
  lerp,
  S,
  noise,
  cellAt,
  xOf,
  yOf,
  seg as segAway,
  sheet,
  away,
  awayIn,
  pieces,
  Ground,
  cut,
  hole,
  reach,
  trace,
  areaOf,
  inside,
} from './raster.mjs';
const r2 = v => Math.round(v * 100) / 100,
  unit = (a, b) => {
    const l = dist(a, b) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  },
  mean = P => P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]),
  offOf = s => s.w / 2 + (s.walk || 0) + 2.6;
// hectares: how much of the region is farmed, the best of it first. farm, field: hectares, near a village on broken
// ground and far out on the flat. cottages, barn: a cottage for so many hectares, a far barn
export const RULES = { hectares: 2900, farm: [17, 78], field: [1.75, 6.1], cottages: 46, barn: 44 };

export function country(w, o = {}) {
  const seed = w.seed,
    h = (a, b = 0, s = 0) => G.hash(a, b, s + seed * 131),
    places = Object.values(w.places),
    T0 = performance.now(),
    took = {},
    lap = k => {
      took[k] = Math.round(performance.now() - T0);
    },
    live = x => Object.values(x || {}).filter(q => q.gone == null);
  const windowOf = ([x, y], m = 0) =>
    places.find(p => x > p.at[0] + m && y > p.at[1] + m && x < p.at[0] + p.W - m && y < p.at[1] + p.D - m);

  // 1. What lies on the land already.
  const g = new Ground(),
    land = sheet(G.height),
    worth = sheet((x, y) => G.farm(clamp(x, 0, G.BOUNDS[2]), clamp(y, 0, G.BOUNDS[3]))[0]),
    tall = sheet((x, y) => (G.woods(x, y) > 0 ? 1 : 0)),
    wet = sheet(G.marsh),
    centres = Object.values(G.CENTRES),
    merit = (x, y) =>
      worth.at(x, y) + 0.42 * Math.exp(-((Math.min(...centres.map(c => Math.hypot(x - c[0], y - c[1]))) / 850) ** 2));
  {
    const a = new Uint8Array(N);
    for (let k = 0; k < N; k++) {
      const x = xOf(k),
        y = yOf(k);
      a[k] = wet.at(x, y) > 0.3 ? MARSH : tall.at(x, y) > 0.5 ? WOOD : worth.at(x, y) < 0.02 ? POOR : OPEN;
    }
    // A patch of poor ground no bigger than a field is farmed with the rest. A patch of good ground by itself is not
    // worth the walk.
    for (const L of pieces(a.map(v => (v ? 1 : 0))))
      if (L.length * HA < 1.2 && L.every(k => a[k] !== MARSH)) for (const k of L) a[k] = OPEN;
    for (const L of pieces(a.map(v => (v ? 0 : 1)))) if (L.length * HA < 5) for (const k of L) a[k] = POOR;
    g.kind.set(a);
  }
  const ways = [];
  for (const s of live(w.streets)) {
    if (s.pts.length < 2) continue;
    const id = g.stroke(s.pts, offOf(s), WAY, {
      street: s.id,
      stop: !!s.bridge || s.cls === 'steps' || s.cls === 'path',
    });
    ways.push(id);
  }
  for (const r of live(w.roads)) {
    r.pts = r.pts.map(p => p.slice());
    let run = [];
    const flush = () => {
      if (run.length > 1) ways.push(g.stroke(run, 7.7, WAY, { road: r.id }));
      run = [];
    };
    for (const p of r.pts) {
      if (windowOf(p)) {
        if (run.length) run.push(p);
        flush();
        run = [p];
      } else run.push(p);
    }
    flush();
  }
  g.stroke(G.river, G.HALF + 9, WATER);
  g.stroke(G.brook, 5.2, WATER);
  g.stroke(G.RAIL, 8, RAIL);
  for (const q of live(w.things)) if (q.kind === 'railway') g.stroke(q.pts, 8, RAIL);
  for (const p of live(w.plots)) g.fill(p.poly, 2.4, PLOT);
  const plotAway = away(k => g.kind[k] === PLOT);
  for (let k = 0; k < N; k++) if (g.kind[k] === POOR && plotAway[k] < 150) g.kind[k] = OPEN;
  /* behind a village even poor ground is somebody's close */ const wayAway = away(k => g.kind[k] === WAY),
    wetAway = away(k => g.kind[k] === WATER);
  lap('ground');
  const steep = (x, y, e = 30) =>
    Math.hypot(land.at(x + e, y) - land.at(x - e, y), land.at(x, y + e) - land.at(x, y - e)) / 2 / e;
  // How early the land was enclosed, 1 long ago: near the villages, on slopes and by the streams.
  const villages = places.map(p => ({
      id: p.id,
      at: p.centre,
      r: Math.sqrt(live(w.plots).filter(q => q.place === p.id).length),
    })),
    early = (x, y) => {
      let v = 0;
      for (const q of villages) v = Math.max(v, 1 - S((Math.hypot(x - q.at[0], y - q.at[1]) - 14 * q.r - 150) / 750));
      return clamp(
        0.75 * v +
          0.6 * S((steep(x, y) - 0.035) / 0.05) +
          0.35 * (1 - S((wetAway[cellAt(x, y)] - 60) / 220)) +
          0.5 * (G.hash(Math.floor(x / 700), Math.floor(y / 700), seed + 9) - 0.5),
      );
    };

  // 2. Farms. The good land falls into blocks between roads, streams and woods. Each block is cut into holdings, small
  // near the villages, big on the flat land far out. Scraps go with the farm they touch most.
  const good = new Uint8Array(N),
    refresh = () => {
      for (let k = 0; k < N; k++) good[k] = g.kind[k] === OPEN ? 1 : 0;
      const D = away(k => !good[k]),
        E = away(k => D[k] >= 13);
      for (let k = 0; k < N; k++) if (E[k] > 16) good[k] = 0;
    };
  refresh();
  const redo = pts => {
    const m = 14,
      b = [NX, NY, 0, 0];
    for (const p of pts) {
      b[0] = Math.min(b[0], Math.floor(p[0] / C));
      b[1] = Math.min(b[1], Math.floor(p[1] / C));
      b[2] = Math.max(b[2], Math.ceil(p[0] / C));
      b[3] = Math.max(b[3], Math.ceil(p[1] / C));
    }
    const B = [
      clamp(b[0] - m, 0, NX - 1),
      clamp(b[1] - m, 0, NY - 1),
      clamp(b[2] + m, 0, NX - 1),
      clamp(b[3] + m, 0, NY - 1),
    ];
    for (let j = B[1]; j <= B[3]; j++)
      for (let i = B[0]; i <= B[2]; i++) if (g.kind[j * NX + i] !== OPEN) good[j * NX + i] = 0;
    const D = awayIn(k => !good[k], B),
      E = awayIn(k => D(k) >= 13, B);
    for (let j = B[1] + 5; j <= B[3] - 5; j++)
      for (let i = B[0] + 5; i <= B[2] - 5; i++) if (E(j * NX + i) > 16) good[j * NX + i] = 0;
  };
  const wantFarm = (x, y) =>
      lerp(RULES.farm[1], RULES.farm[0], early(x, y)) *
      (0.5 + 1.5 * h(Math.round(x / 37), Math.round(y / 37), 11) ** 1.7),
    lot = new Int32Array(N),
    lots = [];
  {
    const todo = pieces(good);
    while (todo.length) {
      const L = todo.pop(),
        A = L.length * HA,
        m = L[L.length >> 1],
        x = xOf(m),
        y = yOf(m),
        t = Math.min(38, wantFarm(x, y));
      if (A > 1.4 * t) {
        const q = cut(L, { area: t, long: 1.35, bend: 9, wave: 170, hill: 0.5, salt: seed * 7 + 1 }, g.dir, land);
        if (q && q.parts.length > 1) {
          todo.push(...q.parts);
          continue;
        }
      }
      lots.push(L);
    }
    // There is more land than there are farms for. The poorest holdings were never taken in, or have gone back to rough
    // grazing: they stay open, with the hedges of their neighbours for an edge.
    const rate = lots.map(L => {
        let v = 0,
          n = 0;
        for (let i = 0; i < L.length; i += 9) {
          v += merit(xOf(L[i]), yOf(L[i]));
          n++;
        }
        return v / n - (L.length * HA < 4 ? 0.1 : 0);
      }),
      order = lots.map((_, i) => i).sort((a, b) => rate[b] - rate[a]),
      keep = new Set();
    let sum = 0;
    for (const i of order) {
      if (sum > RULES.hectares * 1.19) break;
      keep.add(i);
      sum += lots[i].length * HA;
    }
    const shut = i => {
      for (const k of lots[i]) {
        g.kind[k] = POOR;
        good[k] = 0;
      }
    };
    lots.forEach((_, i) => {
      if (!keep.has(i)) shut(i);
    });
    const left = lots.filter((_, i) => keep.has(i));
    lots.length = 0;
    lots.push(...left);
    lots.forEach((L, i) => {
      for (const k of L) lot[k] = i + 1;
    });
  }
  const boss = lots.map((_, i) => i),
    top = i => {
      while (boss[i] !== i) i = boss[i];
      return i;
    },
    size = lots.map(L => L.length * HA),
    touch = lots.map(() => new Map());
  for (const [d, lines, len] of [
    [1, NY, NX],
    [NX, NX, NY],
  ])
    for (let a = 0; a < lines; a++) {
      let last = 0,
        at = -99;
      for (let b = 0; b < len; b++) {
        const v = lot[(d === 1 ? a * NX : a) + b * d];
        if (!v) continue;
        if (last && v !== last && b - at < 7) {
          touch[v - 1].set(last - 1, (touch[v - 1].get(last - 1) || 0) + 1);
          touch[last - 1].set(v - 1, (touch[last - 1].get(v - 1) || 0) + 1);
        }
        last = v;
        at = b;
      }
    }
  const mid = lots.map(L => {
      let x = 0,
        y = 0;
      for (const k of L) {
        x += xOf(k);
        y += yOf(k);
      }
      return [x / L.length, y / L.length];
    }),
    placeOf = p => {
      let b = null,
        d = 1e9;
      for (const q of villages) {
        const e = dist(p, q.at) / ({ marrable: 1.25, lowmere: 1.35, cray: 0.92 }[q.id] || 1);
        if (e < d) {
          d = e;
          b = q.id;
        }
      }
      return b;
    };
  for (const i of lots.map((_, i) => i).sort((a, b) => size[a] - size[b])) {
    const t = top(i);
    if (t !== i || (size[i] > 0.42 * wantFarm(...mid[i]) && size[i] > 9)) continue;
    let best = null;
    for (const [j, n] of touch[i]) {
      const q = top(j);
      if (q === t) continue;
      const s = n / Math.sqrt(size[q] + 12);
      if (!best || s > best.s) best = { s, q };
    }
    if (!best)
      lots.forEach((_, j) => {
        const q = top(j),
          d = dist(mid[i], mid[j]);
        if (q !== t && d < 650 && (!best || -d > best.s)) best = { s: -d, q };
      });
    if (best) {
      boss[t] = best.q;
      size[best.q] += size[t];
    }
  }
  let farms = [...new Set(lots.map((_, i) => top(i)))]
    .map(t => {
      const own = lots
        .map((_, i) => i)
        .filter(i => top(i) === t)
        .sort((a, b) => lots[b].length - lots[a].length);
      let x = 0,
        y = 0;
      for (const i of own) {
        x += mid[i][0] * lots[i].length;
        y += mid[i][1] * lots[i].length;
      }
      const n = own.reduce((s, i) => s + lots[i].length, 0),
        c = [x / n, y / n];
      return { t, own, c, ha: n * HA, place: placeOf(c) };
    })
    .sort((a, b) => b.ha - a.ha);
  farms.forEach((f, i) => {
    f.i = i + 1;
    f.id = `h${i + 1}`;
  });
  const farmOf = new Int32Array(N);
  for (const f of farms) for (const i of f.own) for (const k of lots[i]) farmOf[k] = f.i;
  lap('farms');

  // 3. The lanes that lead to the yards. A lane takes the cheapest way over the ground to the nearest road or lane, and
  // would rather follow the edge of somebody's land than cross it.
  const Q = 20,
    qx = Math.floor(G.BOUNDS[2] / Q) + 1,
    qy = Math.floor(G.BOUNDS[3] / Q) + 1,
    node = (x, y) => clamp(Math.round(y / Q), 0, qy - 1) * qx + clamp(Math.round(x / Q), 0, qx - 1),
    price = new Float32Array(qx * qy),
    end = new Int16Array(qx * qy).fill(-1);
  const base = () => {
    for (let j = 0; j < qy; j++)
      for (let i = 0; i < qx; i++) {
        const x = i * Q,
          y = j * Q,
          k = cellAt(x, y),
          v = g.kind[k];
        let p = 1,
          line = 0;
        if (plotAway[k] < 11) p = 1e6;
        else if (v === WATER || wetAway[k] < 8) p = 90;
        else if (v === RAIL) p = 12;
        else if (v === MARSH) p = 5;
        else if (v === WOOD) p = 2.2;
        else if (v === POOR) p = 1.25;
        if (v === OPEN) for (const d of [3, -3, 3 * NX, -3 * NX]) if (lot[k + d] !== lot[k]) line = 1;
        price[j * qx + i] = p * (line ? 0.62 : 1);
        end[j * qx + i] = -1;
      }
    g.lines.forEach((l, id) => {
      if (l.k === WAY && !l.ref.stop)
        for (let s = 0; s <= l.L.L; s += 8) {
          const [x, y] = l.L.at(s);
          end[node(x, y)] = id;
        }
    });
  };
  base();
  const MOVES = [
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
  ];
  let trip = 0;
  const Dt = new Int32Array(qx * qy),
    Da = new Float64Array(qx * qy),
    Pa = new Int32Array(qx * qy);
  const route = (from, { to, not = new Set(), most = 1e9, least = 0 } = {}) => {
    const id = ++trip,
      D = {
        get: k => (Dt[k] === id ? Da[k] : undefined),
        set: (k, v) => {
          Dt[k] = id;
          Da[k] = v;
          Pa[k] = -1;
        },
      },
      P = {
        get: k => (Pa[k] < 0 ? undefined : Pa[k]),
        set: (k, v) => {
          Pa[k] = v;
        },
      },
      heap = [],
      push = (d, k) => {
        let i = heap.push([d, k]) - 1;
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          for (let i = 0; ;) {
            let m = i;
            for (const a of [2 * i + 1, 2 * i + 2]) if (a < heap.length && heap[a][0] < heap[m][0]) m = a;
            if (m === i) break;
            [heap[m], heap[i]] = [heap[i], heap[m]];
            i = m;
          }
        }
        return r;
      },
      s = node(...from),
      goal = to ? node(...to) : -1;
    D.set(s, 0);
    push(0, s);
    while (heap.length) {
      const [d, k] = pop();
      if (d > D.get(k)) continue;
      if (d > most) return null;
      const i = k % qx,
        j = (k / qx) | 0;
      if (
        k === goal ||
        (goal < 0 && end[k] >= 0 && !not.has(end[k]) && Math.hypot(i * Q - from[0], j * Q - from[1]) > least)
      ) {
        const p = [];
        for (let q = k; q !== undefined; q = P.get(q)) p.push([(q % qx) * Q, ((q / qx) | 0) * Q]);
        return { pts: p.reverse(), line: end[k], cost: d };
      }
      if (end[k] >= 0 && d > 60) continue;
      const z = land.at(i * Q, j * Q);
      for (const [a, b] of MOVES) {
        const x = i + a,
          y = j + b;
        if (x < 0 || y < 0 || x >= qx || y >= qy) continue;
        const n = y * qx + x,
          l = Math.hypot(a, b) * Q,
          gr = Math.abs(land.at(x * Q, y * Q) - z) / l,
          c = d + l * price[n] * (1 + 90 * gr * gr + 14 * Math.max(0, gr - 0.08));
        if (price[n] < 1e5 && c < (D.get(n) ?? 1e18)) {
          D.set(n, c);
          P.set(n, k);
          push(c, n);
        }
      }
    }
    return null;
  };
  const clearOf = (P, grow = 0, own) => {
    const m = mean(P),
      E = grow
        ? P.map(p => {
            const u = unit(m, p);
            return [p[0] + u[0] * grow * 1.4, p[1] + u[1] * grow * 1.4];
          })
        : P,
      x0 = Math.min(...E.map(p => p[0])),
      x1 = Math.max(...E.map(p => p[0])),
      y0 = Math.min(...E.map(p => p[1])),
      y1 = Math.max(...E.map(p => p[1]));
    for (let y = y0; y <= y1; y += 4)
      for (let x = x0; x <= x1; x += 4)
        if (inside(E, x, y)) {
          const k = cellAt(x, y);
          if (g.kind[k] !== OPEN || !good[k] || (own && farmOf[k] !== own)) return false;
        }
    const W = P.map(p => windowOf(p, 7)),
      V = P.map(p => windowOf(p, -7));
    return W.every(q => q && q === W[0]) || V.every(q => !q);
  };
  // Join a line to the road or lane it runs into: both then share a point.
  const heightAt = (p, l) => {
      const s = l.ref.street && w.streets[l.ref.street];
      if (s && s.pts[0].length > 2) {
        let b = 0;
        s.pts.forEach((q, i) => {
          if (dist(q, p) < dist(s.pts[b], p)) b = i;
        });
        return s.pts[b][2];
      }
      return G.height(...p);
    },
    meet = (id, p) => {
      const l = g.lines[id],
        n = l.L.near(...p),
        q = [r2(n.x), r2(n.y)],
        pts = l.ref.street ? w.streets[l.ref.street].pts : w.roads[l.ref.road].pts;
      let b = 1,
        bd = 1e9;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          c = pts[i],
          dx = c[0] - a[0],
          dy = c[1] - a[1],
          t = clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)),
          d = Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t);
        if (d < bd) {
          bd = d;
          b = i;
        }
      }
      for (const v of [pts[b - 1], pts[b]]) if (dist(v, q) < 3) return v;
      if (pts[0].length > 2)
        q.push(r2(lerp(pts[b - 1][2], pts[b][2], dist(q, pts[b - 1]) / (dist(pts[b], pts[b - 1]) || 1))));
      pts.splice(b, 0, q);
      return q;
    };
  const level = pts => {
    const z = pts.map(p => p[2] ?? G.height(p[0], p[1])),
      fixed = pts.map(p => p[2] != null);
    for (let r = 0; r < 12; r++)
      for (let i = 1; i < z.length - 1; i++)
        if (!fixed[i]) z[i] = 0.3 * G.height(pts[i][0], pts[i][1]) + 0.35 * (z[i - 1] + z[i + 1]);
    return pts.map((p, i) => [r2(p[0]), r2(p[1]), r2(z[i])]);
  };
  // Put a lane in the record, in pieces that lie wholly inside a place's window or wholly outside.
  const layLane = (pts, x, f) => {
    pts = level(resample(pts, 9).map((p, i, L) => (i === 0 ? pts[0] : i === L.length - 1 ? pts.at(-1) : p)));
    const out = [];
    let run = [pts[0]],
      at = windowOf(pts[0]);
    const flush = () => {
      if (run.length > 1)
        out.push(
          R.addStreet(w, {
            place: at?.id || f.place,
            cls: 'lane',
            walk: 0,
            ...x,
            farm: f.id,
            pts: run,
            ...(at ? {} : { far: true }),
          }),
        );
    };
    for (let i = 1; i < pts.length; i++) {
      const v = windowOf(pts[i]);
      run.push(pts[i]);
      if (v !== at) {
        flush();
        run = [pts[i]];
        at = v;
      }
    }
    flush();
    const id = g.stroke(pts, x.w / 2 + 2.6, WAY, { street: out.at(-1)?.id });
    g.lines[id].ref.all = out.map(s => s.id);
    for (let i = 0; i < out.length; i++) if (i) g.lines[id].ref.split = 1;
    for (let s = 0; s <= g.lines[id].L.L; s += 8) {
      const [a, b] = g.lines[id].L.at(s);
      end[node(a, b)] = id;
    }
    return { id, streets: out, pts };
  };
  // Nobody laid a lane with a ruler: a long straight one is given a slow wander.
  const smooth = p => {
      let q = simplify(p, 12),
        L = 0;
      q = q.flatMap((b, i) => {
        if (!i) return [b];
        const a = q[i - 1],
          l = dist(a, b),
          n = l > 75 ? Math.round(l / 48) : 1,
          u = unit(a, b),
          o = [];
        for (let j = 1; j < n; j++) {
          const t = j / n,
            e = 13 * (noise((L + l * t) / 62 + a[0], b[1] / 50, seed + 71) - 0.5);
          o.push([lerp(a[0], b[0], t) - u[1] * e, lerp(a[1], b[1], t) + u[0] * e]);
        }
        L += l;
        return [...o, b];
      });
      return simplify(chaikin(q, 3), 0.5);
    },
    laid = [],
    streetsAt = (lane, p) => {
      let b = null,
        d = 1e9;
      for (const s of lane.streets)
        for (const q of s.pts) {
          const e = dist(p, q);
          if (e < d) {
            d = e;
            b = s;
          }
        }
      return b;
    };
  // A line laid earlier may be several streets in the record: meet the one that passes here.
  const join = (id, p) => {
    const ref = g.lines[id].ref;
    if (ref.all?.length > 1) {
      let b = null,
        d = 1e9;
      for (const s of ref.all)
        for (const q of w.streets[s].pts) {
          const e = dist(p, q);
          if (e < d) {
            d = e;
            b = s;
          }
        }
      ref.street = b;
    }
    return meet(id, p);
  };

  // A lane meets a road squarely: its last stretch goes straight to the nearest point of it. pts runs from the road
  // outwards.
  const square = (id, pts) => {
    const L = g.lines[id].L;
    let i = 1;
    while (i < pts.length - 1 && L.d(...pts[i]) < 24) i++;
    if (i >= pts.length || L.d(...pts[i]) > 75) return pts;
    const n = L.near(...pts[i]),
      q = [n.x, n.y];
    for (let t = 0.1; t < 1; t += 0.1)
      if (g.kind[cellAt(lerp(q[0], pts[i][0], t), lerp(q[1], pts[i][1], t))] === PLOT) return pts;
    return [q, ...pts.slice(i)];
  };
  // Does a finished line run over a plot, or over a road or lane anywhere but near its ends? Gives the metres along at
  // which it first does, or null.
  const fouls = (pts, free = 16) => {
    const L = G.line(pts);
    for (let s = 0; s <= L.L; s += 3) {
      const [x, y] = L.at(s),
        k = g.kind[cellAt(x, y)];
      if ((k === PLOT && s > 4) || (k === WAY && s > free && s < L.L - free)) return s;
    }
    return null;
  };
  // Does a line come nearer than r to a plot, anywhere past its first `from` metres?
  const grazes = (pts, P, r, from = 0) => {
    const L = G.line(pts);
    for (let s = from; s <= L.L; s += 1.5) {
      const [x, y] = L.at(s);
      if (inside(P, x, y) || P.some((a, i) => segAway([x, y], a, P[(i + 1) % P.length]) < r)) return true;
    }
    return false;
  };
  const bar = P => {
    const m = mean(P);
    for (let y = m[1] - 60; y <= m[1] + 60; y += Q / 2)
      for (let x = m[0] - 60; x <= m[0] + 60; x += Q / 2) {
        const n = node(x, y),
          p = [(n % qx) * Q, ((n / qx) | 0) * Q];
        if (
          inside(P, ...p) ||
          P.some((a, i) => {
            const b = P[(i + 1) % P.length],
              dx = b[0] - a[0],
              dy = b[1] - a[1],
              t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy));
            return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) < 9;
          })
        )
          price[n] = 1e6;
      }
  };

  // 4. The yard: on the farm's own land, dry and not steep, out of the west wind, with water near but not at the door,
  // by a road or up a lane.
  const force = [],
    yards = [];
  for (const f of farms.slice().sort((a, b) => wayAway[cellAt(...a.c)] - wayAway[cellAt(...b.c)])) {
    if (f.ha < 6) continue;
    const seedOf = 1 + Math.floor(99990 * h(f.i, 3, 23)),
      road = h(f.i, 1, 21) < 0.4,
      far = Math.sqrt(f.ha * 1e4),
      picks = [];
    const edge = away;
    for (const i of f.own.slice(0, 2)) {
      const L = lots[i];
      if (L.length * HA < 3) continue;
      const step = Math.max(1, Math.floor(L.length / 900));
      for (let q = Math.floor(step / 2); q < L.length; q += step) {
        const k = L[q],
          x = xOf(k),
          y = yOf(k),
          way = wayAway[k];
        if (way < 30 || plotAway[k] < 40) continue;
        const sl = steep(x, y),
          river = G.RIVER.d(x, y),
          dry = river < 320 ? land.at(x, y) - G.water(x, y) : 9,
          lee = land.at(x - 130, y + 90) - land.at(x, y);
        let s =
          (1.4 * dist([x, y], f.c)) / far +
          (sl / 0.055) ** 2 +
          (dry < 2.2 ? 3 * (2.2 - dry) : 0) +
          (wetAway[k] < 60 ? 2 : clamp((wetAway[k] - 350) / 700) * 0.8) -
          0.5 * clamp(lee / 7, -1, 1) +
          0.5 * h(k, 0, 22);
        s += road ? Math.abs(way - 48) / 90 : way < 110 ? (110 - way) / 60 : clamp((way - 380) / 300, 0, 2);
        if (wet.at(x, y) > 0.1) s += 2;
        for (const v of yards) {
          const d = dist(v, [x, y]);
          if (d < 260) s += (260 - d) / 45;
        }
        picks.push([s, x, y]);
      }
    }
    picks.sort((a, b) => a[0] - b[0]);
    const tried = [];
    for (const [, x, y] of picks) {
      if (tried.length > 14) break;
      if (tried.some(t => dist(t, [x, y]) < 45)) continue;
      tried.push([x, y]);
      const way = route([x, y], { most: 4000 });
      if (!way) continue;
      const old = early(x, y),
        high = S((land.at(x, y) - 30) / 45),
        H = n => h(f.i, n, 24),
        sort = sortFor({
          ha: f.ha,
          high,
          old,
          near: 1 - S((Math.min(...villages.map(v => dist(v.at, [x, y]))) - 350) / 900),
          h: H,
          near2: farms.filter(q => q.yard && dist(q.at, [x, y]) < 900).map(q => q.yard.sort),
        }),
        [W, D] = sizeOf(sort, seedOf, f.ha),
        made = farmPlan(sort, seedOf, W, D),
        walls = wallsFor(sort, { high, old, h: H });
      const p = square(way.line, way.pts.slice().reverse());
      let best = null;
      const cutAt = p.findIndex(v => dist(v, [x, y]) < W / 2 + 26),
        head = p.slice(0, Math.max(1, cutAt)),
        near = head.at(-1),
        u0 = unit(near, [x, y]);
      for (const turn of [0, 0.35, -0.35, 0.8, -0.8])
        for (const sd of [1, -1]) {
          const u = [u0[0] * Math.cos(turn) - u0[1] * Math.sin(turn), u0[0] * Math.sin(turn) + u0[1] * Math.cos(turn)],
            n = [-u[1] * sd, u[0] * sd],
            F = (a, b) => [x + u[0] * a + n[0] * b, y + u[1] * a + n[1] * b],
            poly = made.outline.map(([p, q]) => F((p - W / 2) * sd, q - D / 2)),
            off = 2.2,
            la = F(-W / 2 - 3, -D / 2 - off),
            lb = F(W / 2 + 0.5, -D / 2 - off);
          if (
            !clearOf(poly, 5, f.i) ||
            poly.some(p => G.BROOK.d(...p) < 7) ||
            (dist(near, la) < 6 && head.length > 1) ||
            [0.2, 0.4, 0.6, 0.8, 0.9].some(t =>
              inside(
                poly.map(q => {
                  const m = [x, y],
                    e = unit(m, q);
                  return [q[0] + e[0] * 3, q[1] + e[1] * 3];
                }),
                lerp(near[0], la[0], t),
                lerp(near[1], la[1], t),
              ),
            ) ||
            head.some(q => inside(poly, ...q))
          )
            continue;
          const v = unit(near, la),
            bend = 1 - (v[0] * u[0] + v[1] * u[1]),
            z = poly.map(q => land.at(...q)),
            s = bend * 2 + (Math.max(...z) - Math.min(...z)) * 0.35 + 0.1 * Math.abs(turn);
          if (bend > 1.05) continue;
          if (!best || s < best.s) best = { s, u, n, sd, poly, la, lb };
        }
      if (!best) continue;
      const own = f.ha > 70 ? { w: 4.2, surface: 'gravel' } : { w: 3.6, surface: 'dirt' },
        line = smooth([...head, best.la]);
      if (fouls([...line, best.lb]) !== null) continue;
      if (grazes(resample([...line, best.lb], 9), best.poly, own.w / 2 - 0.1)) continue;
      /* not through the farm's own ground */ const J = join(way.line, line[0]);
      line[0] = J.slice();
      const lane = layLane([...line, mid2(best.la, best.lb), best.lb], own, f);
      f.lane = lane;
      laid.push({ ...lane, f });
      f.yard = {
        poly: best.poly.map(q => q.map(r2)),
        u: best.u,
        n: best.n,
        lb: best.lb,
        sort,
        walls,
        seed: seedOf,
        old,
      };
      f.at = [x, y];
      yards.push([x, y]);
      g.fill(f.yard.poly, 2.4, PLOT);
      bar(best.poly);
      const turn = Math.atan2(best.u[1], best.u[0]);
      force.push(
        { p: [best.lb[0] + best.u[0] * 5, best.lb[1] + best.u[1] * 5], turn },
        {
          p: [
            x - best.u[0] * (W / 2 + 5) + best.n[0] * (D / 2 + 5),
            y - best.u[1] * (W / 2 + 5) + best.n[1] * (D / 2 + 5),
          ],
          turn,
        },
      );
      redo([...f.yard.poly, ...lane.pts]);
      break;
    }
  }
  lap('yards');
  // Some lanes run on to the next road. Where they don't and the farm is big, a track goes on into the fields.
  for (const f of farms) {
    if (!f.lane) continue;
    const from = f.yard.lb,
      on1 = [from[0] + f.yard.u[0] * 13, from[1] + f.yard.u[1] * 13] /* straight on past the yard before it turns */,
      L = f.lane,
      reach = Math.sqrt(f.ha * 1e4);
    let on = null;
    if (h(f.i, 2, 31) < 0.42) {
      const near = new Set([L.id]);
      for (let s = 0; s < L.pts.length; s += 5)
        for (const [i, l] of g.lines.entries())
          if (
            l.k === WAY &&
            dist(L.pts[0], l.L.near(...L.pts[0]) && [l.L.near(...L.pts[0]).x, l.L.near(...L.pts[0]).y]) < 160
          )
            near.add(i);
      const q = route([from[0] + f.yard.u[0] * 30, from[1] + f.yard.u[1] * 30], { not: near, most: 1500, least: 260 });
      const own = q && G.line(L.pts.map(p => [p[0], p[1]])),
        line = q && smooth([[...from], on1, ...square(q.line, q.pts.slice().reverse()).reverse().slice(1)]);
      if (
        q &&
        dist(q.pts.at(-1), L.pts[0]) > 320 &&
        q.pts.filter(p => own.d(...p) < 95).length < Math.min(6, 0.4 * q.pts.length) &&
        q.cost < 1.1e3 + 1 &&
        fouls(line) === null &&
        !grazes(resample(line, 9), f.yard.poly, 1.8, 2)
      ) {
        const J = join(q.line, line.at(-1));
        line[0] = L.pts.at(-1).slice();
        line[line.length - 1] = J.slice();
        on = layLane(line, { w: 3.6, surface: 'dirt' }, f);
        f.through = on;
      }
    }
    if (!on && f.ha > 24) {
      let far = null;
      for (const i of f.own)
        for (let q = 0; q < lots[i].length; q += 97) {
          const k = lots[i][q];
          if (!good[k] || wayAway[k] < 90) continue;
          const d = dist([xOf(k), yOf(k)], from);
          if (!far || d > far.d) far = { d, p: [xOf(k), yOf(k)] };
        }
      if (far && far.d > 330) {
        const q = route([from[0] + f.yard.u[0] * 24, from[1] + f.yard.u[1] * 24], { to: far.p, most: 2600 }),
          n = q ? Math.max(3, Math.round(q.pts.length * 0.62)) : 0;
        if (
          q &&
          q.pts.length > 5 &&
          fouls(smooth([[...from], on1, ...q.pts.slice(1, n)])) === null &&
          !grazes(resample(smooth([[...from], on1, ...q.pts.slice(1, n)]), 9), f.yard.poly, 1.5, 2)
        ) {
          const line = smooth([[...from], on1, ...q.pts.slice(1, n)]);
          line[0] = L.pts.at(-1).slice();
          on = layLane(line, { w: 2.8, surface: 'track' }, f);
          f.track = on;
          const a = on.pts.at(-2),
            b = on.pts.at(-1),
            u = unit(a, b);
          force.push({ p: [b[0] + u[0] * 5, b[1] + u[1] * 5], turn: Math.atan2(u[1], u[0]) });
        }
      }
    }
    if (on) {
      laid.push({ ...on, f });
      redo(on.pts);
    }
  }
  lap('lanes');

  // 5. Labourers' cottages, one to three together, by a lane, most often near where it leaves the road. Barns for land
  // that lies far from its yard.
  const rows = [],
    along = (lane, W, D, f) => {
      const o = [];
      for (const s of lane.streets) {
        const P = s.pts,
          L = G.line(P.map(p => [p[0], p[1]]));
        for (let a = 9; a + W < L.L - 4; a += 7) {
          const A = L.at(a),
            B = L.at(a + W),
            M = L.at(a + W / 2),
            u = unit(A, B),
            off = Math.abs((M[0] - A[0]) * -u[1] + (M[1] - A[1]) * u[0]);
          if (off > 0.8) continue;
          for (const sd of [1, -1]) {
            const n = [-u[1] * sd, u[0] * sd],
              e = s.w / 2 + 0.25 + off,
              F = (t, b) => [A[0] + u[0] * t + n[0] * b, A[1] + u[1] * t + n[1] * b],
              Q = [F(0, e), F(W, e), F(W, e + D), F(0, e + D)];
            o.push({ s, a, u, n, sd, F, e, Q, m: mean(Q), W, D });
          }
        }
      }
      return o;
    },
    freeAt = (q, f) => {
      const inner = [q.F(1, q.e + 3.4), q.F(q.W - 1, q.e + 3.4), q.F(q.W - 1, q.e + q.D), q.F(1, q.e + q.D)];
      return (
        clearOf(inner, 2, 0) &&
        steep(...q.m, 15) < 0.1 &&
        [...q.Q, q.m, q.F(q.W / 2, q.e), q.F(0, q.e + q.D / 2), q.F(q.W, q.e + q.D / 2)].every(
          p => G.BROOK.d(...p) > 6 && G.RIVER.d(...p) > G.HALF + 10,
        )
      );
    };
  // A labourer's cottage stands with its face to the lane, or gable-end on with its garden lying along the lane; in
  // pairs; and on the big farms now and then as a row of four the landlord built. Two or more together share a pump,
  // sties and a woodpile.
  const KINDS = { one: [13, 27], gable: [27, 14.4], pair: [26.6, 26], row: [18.6, 25] },
    ccw = Q => (areaOf(Q) > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]),
    spots = [];
  for (const l of laid)
    if (!l.streets.every(s => s.surface === 'track'))
      for (const [k, [W, D]] of Object.entries(KINDS)) {
        if (k === 'row' && l.f.ha < 42) continue;
        for (const q of along(l, W, D, l.f)) {
          const here = cellAt(...q.m),
            pick = G.hash(Math.round(l.pts[0][0]), Math.floor(q.a / 160), 47 + seed),
            like = pick < 0.3 ? 'one' : pick < 0.62 ? 'gable' : pick < 0.87 ? 'pair' : 'row';
          let s = 0.8 * h(Math.round(q.m[0]), Math.round(q.m[1]), 41) + (k === like ? 0 : 1.1);
          const start = dist(q.m, l.pts[0]);
          s +=
            Math.min(1, Math.abs(start - 45) / 260) +
            (dist(q.m, l.f.at) < 95 ? 2 : 0) +
            (plotAway[here] < 120 ? 0.8 : 0) +
            steep(...q.m, 15) * 8 +
            (wetAway[here] < 45 ? 1.5 : 0);
          spots.push({ s, q, l, k });
        }
      }
  spots.sort((a, b) => a.s - b.s);
  let want = Math.round(farms.reduce((s, f) => s + (f.yard ? f.ha : 0), 0) / RULES.cottages);
  const cottages = [],
    had = new Map(),
    groups = [];
  for (const { q, l, k } of spots) {
    if (want <= 0) break;
    const n = { one: 1, gable: 1, pair: 2, row: 4 }[k];
    if (
      (had.get(l.f.id) || 0) + n > 1.6 + l.f.ha / 26 ||
      n > want + 1 ||
      groups.some(c => dist(c, q.m) < 170) ||
      !freeAt(q, l.f)
    )
      continue;
    const y0 = 1836 + Math.floor(58 * h(Math.round(q.m[0]), 4, 44)),
      add = (Q, x) => {
        cottages.push({ Q: ccw(Q), s: q.s, f: l.f, built: y0, homes: 1, kit: 'cottage', ...x });
      },
      { F, e } = q;
    groups.push(q.m);
    if (k === 'one') add([F(0, e), F(13, e), F(13, e + 27), F(0, e + 27)], { front: 0 });
    else if (k === 'row')
      add([F(0, e), F(18.6, e), F(18.6, e + 25), F(0, e + 25)], { front: 0, kit: 'terrace', homes: 0 });
    else if (k === 'pair') {
      for (const i of [0, 1])
        add([F(i * 13.4, e), F(i * 13.4 + 13.2, e), F(i * 13.4 + 13.2, e + 26), F(i * 13.4, e + 26)], {
          front: 0,
          built: y0 + (i && h(Math.round(q.m[1]), 1, 45) < 0.4 ? 7 : 0),
        });
    } else {
      const Q = ccw([F(0, e), F(27, e), F(27, e + 14.4), F(0, e + 14.4)]),
        first = dist(F(0, 0), l.pts[0]) < dist(F(27, 0), l.pts[0]),
        end = first ? mid2(F(0, e), F(0, e + 14.4)) : mid2(F(27, e), F(27, e + 14.4));
      let b = 0;
      Q.forEach((p, i) => {
        if (dist(mid2(p, Q[(i + 1) % 4]), end) < dist(mid2(Q[b], Q[(b + 1) % 4]), end)) b = i;
      });
      add(Q, { front: b, look: [F(0, e), F(27, e)] });
    } // its door looks along the lane, to where people come from
    if (n > 1) {
      const W = q.W,
        best = along(l, 8.6, 10, l.f)
          .filter(
            c =>
              c.sd === q.sd &&
              c.s === q.s &&
              ((Math.abs(c.a - (q.a + W + 0.5)) < 4.5 && c.a > q.a + W) || (c.a + 8.6 < q.a && q.a - c.a - 8.6 < 5)),
          )
          .find(c => freeAt(c, l.f) && !overlaps(c.Q, q.Q, 0.1));
      if (best) add(best.Q, { front: 0, kit: 'common', homes: 0 });
    }
    const mine = cottages.filter(c => c.f === l.f);
    for (const c of mine)
      if (!c.set) {
        c.set = 1;
        g.fill(c.Q, 2.4, PLOT);
        redo(c.Q);
      }
    had.set(l.f.id, (had.get(l.f.id) || 0) + n);
    want -= n;
  }
  const barns = [];
  for (const l of laid) {
    const f = l.f;
    if (f.ha < RULES.barn || f.barn) continue;
    const c = along(l, 25, 20, f)
      .filter(q => dist(q.m, f.at) > 210 && farmOf[cellAt(...q.m)] === f.i)
      .sort((a, b) => dist(b.m, f.at) - dist(a.m, f.at))
      .find(q => freeAt(q, f));
    if (c) {
      f.barn = c;
      barns.push({ ...c, f });
      g.fill(c.Q, 2.4, PLOT);
      redo(c.Q);
    }
  }
  lap('cottages');

  // 6. Fields. Each farm's land, piece by piece, is cut by hedge after hedge until every part is about the size that
  // suits it.
  const homeAway = away(k => g.kind[k] === PLOT),
    closes = (x, y) => {
      const k = cellAt(x, y);
      if (homeAway[k] > 150) return null;
      const v = villages.find(q => dist(q.at, [x, y]) < 60 + 19 * q.r);
      if (!v) return null;
      const e = 25,
        a = homeAway[cellAt(x + e, y)] - homeAway[cellAt(x - e, y)],
        b = homeAway[cellAt(x, y + e)] - homeAway[cellAt(x, y - e)];
      return Math.hypot(a, b) > 14 ? Math.atan2(b, a) : null;
    };
  const lab = new Int32Array(N);
  let fields = [];
  {
    const todo = pieces(farmOf.map((v, k) => (good[k] ? v : 0))).map(L => ({ L, tries: 0 })),
      points = force.map(q => ({ ...q, k: cellAt(...q.p) }));
    const owner = new Int32Array(N);
    while (todo.length) {
      const { L, tries } = todo.pop(),
        A = L.length * HA;
      for (const k of L) owner[k] = L[0] + 1;
      let x = 0,
        y = 0;
      for (const k of L) {
        x += xOf(k);
        y += yOf(k);
      }
      x /= L.length;
      y /= L.length;
      const m = cellAt(x, y),
        c = closes(x, y),
        e = early(x, y),
        f = farms[farmOf[L[0]] - 1],
        home = f?.at ? dist(f.at, [x, y]) : 1e9;
      let want = lerp(RULES.field[1], RULES.field[0], e);
      if (home < 170) want = Math.min(want, 1.2);
      want *= 0.72 + 0.62 * h(Math.round(x / 3), Math.round(y / 3), 51);
      const plan =
        c !== null
          ? { area: 0.85 + 0.5 * h(m, 2, 52), long: 2.9, along: c, bend: 3, wave: 90, hill: 0 }
          : {
              area: want,
              long: 1.35 + 0.5 * h(m, 1, 53),
              bend: lerp(1.5, 15, e * e),
              wave: lerp(190, 100, e),
              hill: e,
            };
      plan.salt = seed * 3 + 5;
      const gap = tries < 6 ? hole(L) : null;
      if (gap && gap.length < 36 && gap.every(k => g.kind[k] >= WOOD || g.kind[k] === OPEN)) {
        for (const k of gap) {
          good[k] = 1;
          farmOf[k] = farmOf[L[0]];
        }
        const M = new Int32Array(L.length + gap.length);
        M.set(L);
        M.set(gap, L.length);
        todo.push({ L: M, tries: tries + 1 });
        continue;
      }
      let q = null;
      if (gap && A > 0.5) {
        const c = gap.reduce((a, k) => [a[0] + xOf(k) / gap.length, a[1] + yOf(k) / gap.length], [0, 0]);
        q = cut(L, { ...plan, through: c }, g.dir, land);
      }
      if (!q && A > 0.9) {
        const i = points.findIndex(p => owner[p.k] === L[0] + 1);
        if (i >= 0) {
          const [p] = points.splice(i, 1),
            t = cut(L, { ...plan, through: p.p, turn: p.turn, bend: plan.bend * 0.4 }, g.dir, land);
          if (t && Math.min(...t.parts.map(s => s.length)) * HA > 0.3) q = t;
          else if (points.length) {
            todo.push({ L, tries });
            continue;
          }
        }
      }
      if (!q && A > 1.42 * plan.area) q = cut(L, plan, g.dir, land);
      if (q && q.parts.length > 1) for (const s of q.parts) todo.push({ L: s, tries: gap ? tries + 1 : 0 });
      else fields.push(L);
    }
  }
  lap('cut');
  // No slivers: the thin end of a field where two boundaries run together is left as rough verge, and a scrap joins the
  // field it shares most hedge with, on its own side of the road.
  fields.forEach((L, i) => {
    for (const k of L) lab[k] = i + 1;
  });
  const tidy = () => {
    const D = new Float32Array(N),
      core = new Uint8Array(N);
    {
      const E = away(
        k =>
          !lab[k] || lab[k + 1] !== lab[k] || lab[k + NX] !== lab[k] || lab[k - 1] !== lab[k] || lab[k - NX] !== lab[k],
      );
      for (let k = 0; k < N; k++) core[k] = E[k] >= 10 ? 1 : 0;
    }
    const F = reach(lab, core);
    let n = 0;
    const loose = [];
    for (let k = 0; k < N; k++) if (lab[k] && F[k] > 21) loose.push(k);
    for (let r = 0; r < 8 && loose.length; r++)
      for (const k of loose) {
        if (!lab[k]) continue;
        const mine = lab[k];
        let b = 0;
        for (const d of [1, -1, NX, -NX]) {
          const v = lab[k + d];
          if (v && v !== mine && F[k + d] < 24 && farmOf[k + d] === farmOf[k]) b = v;
        }
        if (b) {
          lab[k] = b;
          n++;
        }
      }
    for (const k of loose) {
      let same = 0;
      for (const d of [1, -1, NX, -NX]) if (lab[k + d] === lab[k]) same++;
      if (F[k] > 26 || same < 2) lab[k] = 0;
    }
    return n;
  };
  const merge = least => {
    let L = pieces(lab);
    L.forEach((q, i) => {
      for (const k of q) lab[k] = i + 1;
    });
    const n = L.map(q => q.length),
      slim = L.map(q => {
        let e = 0;
        for (const k of q) for (const d of [1, -1, NX, -NX]) if (lab[k + d] !== lab[k]) e++;
        return (q.length * C) / (e * 0.8) < 15.5;
      }),
      to = L.map((_, i) => i + 1),
      root = i => {
        while (to[i - 1] !== i) i = to[i - 1];
        return i;
      };
    for (const i of L.map((_, i) => i + 1).sort((a, b) => n[a - 1] - n[b - 1])) {
      if ((n[i - 1] * HA > least && !slim[i - 1]) || root(i) !== i) continue;
      const by = new Map();
      for (const k of L[i - 1])
        for (const d of [1, -1, NX, -NX]) {
          const v = lab[k + d];
          if (!v) continue;
          const r = root(v);
          if (r !== i) by.set(r, (by.get(r) || 0) + (farmOf[k + d] === farmOf[k] ? 1 : 0.25));
        }
      let best = null;
      for (const [r, m] of by) {
        const s = m / Math.sqrt(n[r - 1]);
        if (!best || s > best.s) best = { s, r, m };
      }
      if (best && best.m > 4) {
        to[i - 1] = best.r;
        n[best.r - 1] += n[i - 1];
      } else if (n[i - 1] * HA < 0.14 || slim[i - 1]) for (const k of L[i - 1]) lab[k] = 0;
    }
    for (let k = 0; k < N; k++) if (lab[k]) lab[k] = root(lab[k]);
  };
  merge(0.5);
  tidy();
  merge(0.5);
  // Where the farms give out. Each generation took in a little more of the hill, or let some go, so the edge is ragged:
  // whole fields left out or in by chance as much as by merit, and along what is left the last strip gone back to gorse
  // here and there, its wall following the slope.
  const open_ = k => !lab[k] && g.kind[k] === POOR,
    luck = (x, y) => noise(x / 330, y / 330, seed + 61) - 0.5;
  {
    const L = pieces(lab),
      sum = L.reduce((s, q) => s + q.length * HA, 0),
      open = L.map(q => {
        let n = 0,
          v = 0;
        for (const k of q) for (const d of [2, -2, 2 * NX, -2 * NX]) if (open_(k + d)) n++;
        const m = q[q.length >> 1];
        for (let i = 0; i < q.length; i += 7) v += merit(xOf(q[i]), yOf(q[i]));
        return n > 26 && !yards.some(y => dist(y, [xOf(m), yOf(m)]) < 230)
          ? v / Math.ceil(q.length / 7) + 0.9 * luck(xOf(m), yOf(m)) + 0.16 * h(m, 0, 62)
          : 9;
      });
    let over = sum - RULES.hectares * 1.075;
    for (const i of L.map((_, i) => i).sort((a, b) => open[a] - open[b])) {
      if (over <= 0 || open[i] > 8) break;
      over -= L[i].length * HA;
      for (const k of L[i]) {
        lab[k] = 0;
        g.kind[k] = POOR;
      }
    }
    const D = away(open_),
      bite = (x, y) => {
        const s = steep(x, y),
          gx = land.at(x + 20, y) - land.at(x - 20, y),
          gy = land.at(x, y + 20) - land.at(x, y - 20),
          l = Math.hypot(gx, gy) || 1,
          u = (x * -gy + y * gx) / l,
          v = (x * gx + y * gy) / l,
          k = S((s - 0.02) / 0.04);
        return (
          (74 *
            Math.max(0, lerp(noise(x / 95, y / 95, seed + 63), noise(u / 150, v / 60, seed + 64), k * 0.6) - 0.47)) /
            0.53 +
          5
        );
      };
    for (let k = 0; k < N; k++)
      if (lab[k] && D[k] < 80) {
        if (D[k] < bite(xOf(k), yOf(k)) && wayAway[k] > 12) {
          lab[k] = 0;
          g.kind[k] = POOR;
        }
      }
    const near = away(k => !!lab[k]),
      v = pieces(Uint8Array.from(near, d => (d < 14 ? 1 : 0)));
    for (const q of v) {
      const own = q.filter(k => lab[k]);
      if (own.length * HA < 7 && !yards.some(y => own.some(k => dist(y, [xOf(k), yOf(k)]) < 70)))
        for (const k of own) {
          lab[k] = 0;
          g.kind[k] = POOR;
        }
    }
  }
  tidy();
  merge(0.4);
  {
    let next = 1e6;
    const todo = pieces(lab);
    while (todo.length) {
      const q = todo.pop(),
        gap = hole(q);
      if (!gap) continue;
      if (gap.every(k => !lab[k] && (g.kind[k] === POOR || g.kind[k] === OPEN))) {
        for (const k of gap) lab[k] = lab[q[0]];
        const all = new Int32Array(q.length + gap.length);
        all.set(q);
        all.set(gap, q.length);
        todo.push(all);
        continue;
      }
      const m = gap[gap.length >> 1],
        c =
          q.length * HA > 0.8 &&
          cut(q, { area: 3, long: 1.4, bend: 4, wave: 120, hill: 0, salt: 3, through: [xOf(m), yOf(m)] }, g.dir, land);
      if (c?.parts.length > 1)
        for (const p of c.parts) {
          for (const k of p) lab[k] = next;
          next++;
          todo.push(p);
        }
    }
  } // nobody keeps a field or two by themselves out on the hill
  {
    const L = pieces(lab);
    lab.fill(0);
    fields = L;
    L.forEach((q, i) => {
      for (const k of q) lab[k] = i + 1;
    });
  }
  lap('tidy');
  globalThis.PEEK?.(lab, g);
  const t = trace(lab, g);
  lap('trace');
  const out = { w, g, farms, laid, cottages, barns, fields, lab, trace: t, farmOf, early, land, took, force, homeAway };
  return o.raw ? out : record(out);
}
const ccwOf = Q => (areaOf(Q) > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]);
const mid2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// What was worked out goes into the record.
function record({ w, g, farms, laid, cottages, barns, lab, trace: T, farmOf, early, land, took, homeAway, fields }) {
  const seed = w.seed,
    r = rng(seed * 271 + 9),
    poly2 = P => P.map(p => [r2(p[0]), r2(p[1])]),
    at = p =>
      Object.values(w.places).find(
        q => p[0] > q.at[0] && p[1] > q.at[1] && p[0] < q.at[0] + q.W && p[1] < q.at[1] + q.D,
      ),
    firm = place => (w.firms[`${place}-farms`] ? `${place}-farms` : undefined);
  // The floor lies a hand above the lane it faces, as in a street, and never in the hill.
  const floor = (Q, s) => {
    let m = 0,
      top = -1e9;
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const p = [lerp(Q[0][0], Q[1][0], t), lerp(Q[0][1], Q[1][1], t)];
      let z = 0,
        d = 1e9;
      for (let i = 1; i < s.pts.length; i++) {
        const a = s.pts[i - 1],
          b = s.pts[i],
          dx = b[0] - a[0],
          dy = b[1] - a[1],
          u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)),
          e = Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dy * u);
        if (e < d) {
          d = e;
          z = lerp(a[2], b[2], u);
        }
      }
      m += z / 5;
      top = Math.max(top, z);
    }
    return r2(Math.max(m, top - 0.45) + 0.08);
  };
  const plot = (Q, s, f, x) => {
      const { front = 0, look = Q, ...more } = x;
      x = more;
      if (areaOf(Q) < 0) throw Error('a plot runs the wrong way');
      const P = at(mean(Q));
      return R.addPlot(w, {
        place: P?.id || f.place,
        poly: poly2(Q),
        street: Q.map((_, i) => (i === front ? 1 : 0)),
        on: s.id,
        floor: floor(look, s),
        farm: f.id,
        ...(P ? {} : { far: true }),
        ...x,
      });
    },
    nearest = (streets, p) => {
      let b = null,
        d = 1e9;
      for (const s of streets)
        for (let i = 1; i < s.pts.length; i++) {
          const a = s.pts[i - 1],
            c = s.pts[i],
            dx = c[0] - a[0],
            dy = c[1] - a[1],
            u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)),
            e = Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dy * u);
          if (e < d) {
            d = e;
            b = s;
          }
        }
      return b;
    };
  w.farms = {};
  const housed = farms.filter(f => f.yard),
    heir = f => (f.yard ? f : housed.reduce((b, q) => (dist(q.c, f.c) < dist(b.c, f.c) ? q : b)));
  for (const f of farms) f.to = heir(f);
  for (const f of housed) {
    const Y = f.yard,
      Q = Y.poly,
      front = mean([Q[0], Q[1]]),
      p = plot(Q, nearest(f.lane.streets, front), f, { use: 'farm', owner: firm(f.place) || 'landlords' }),
      b = R.build(w, p.id, {
        kit: 'farmyard',
        style: `${Y.sort}-${Y.walls}`,
        seed: Y.seed,
        built: Y.sort === 'model' ? 1856 + Math.floor(26 * r()) : Math.round(lerp(1838, 1752, Y.old) + 36 * r()),
        ...(firm(f.place) ? { firm: firm(f.place) } : {}),
      });
    w.farms[f.id] = { id: f.id, place: f.place, yard: p.id, building: b.id, ha: 0 };
    const F = w.firms[firm(p.place)];
    if (F && !F.building) F.building = b.id;
  }
  const wallsNear = c => (c.f.yard?.walls === 'stone' ? 'stone' : 'brick'),
    LAB = {
      stone: ['stone', 'stone', 'limewash'],
      brick: ['brick', 'brick', 'estate'],
      timber: ['brick', 'tarred', 'weatherboard'],
      cob: ['limewash', 'limewash', 'tarred'],
    };
  for (const c of cottages) {
    const p = plot(c.Q, c.s, c.f, {
      use: c.kit === 'common' ? 'farm' : 'home',
      owner: 'landlords',
      front: c.front,
      look: c.look ?? [c.Q[c.front], c.Q[(c.front + 1) % 4]],
      ...(c.kit === 'terrace' ? { join: [false, false] } : {}),
    });
    if (c.kit === 'common') {
      R.build(w, p.id, { kit: 'common', style: wallsNear(c), built: c.built + 1, name: 'Pump and sties' });
      continue;
    }
    const homes = c.kit === 'terrace' ? homesIn('terrace', 18.6, 25) : 1;
    R.build(w, p.id, {
      kit: c.kit,
      style:
        c.kit === 'terrace'
          ? wallsNear(c) === 'stone'
            ? 'stone'
            : 'plain'
          : LAB[c.f.yard?.walls || 'brick'][
              Math.floor(3 * G.hash(Math.round(c.Q[0][0] / 40), Math.round(c.Q[0][1] / 40), 71 + seed))
            ],
      built: c.kit === 'terrace' ? Math.max(1852, c.built) : c.built,
      homes,
      people: Array.from({ length: homes }, () => 3 + Math.floor(r() * 5)).reduce((a, b) => a + b, 0),
    });
  }
  for (const c of barns) {
    const p = plot(ccwOf(c.Q), c.s, c.f, { use: 'farm', owner: firm(c.f.place) || 'landlords' });
    R.build(w, p.id, {
      kit: 'barn',
      built: 1790 + Math.floor(r() * 90),
      ...(firm(c.f.place) ? { firm: firm(c.f.place) } : {}),
    });
  }

  const along = (c, s) => {
      for (let i = 1; i < c.pts.length; i++) {
        const a = c.pts[i - 1],
          b = c.pts[i],
          l = dist(a, b);
        if (s <= l)
          return [
            r2(lerp(a[0], b[0], s / l)),
            r2(lerp(a[1], b[1], s / l)),
            Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) * 1e3) / 1e3,
            Math.min(s, l - s),
          ];
        s -= l;
      }
      return null;
    },
    long = c => c.pts.reduce((s, p, i) => (i ? s + dist(p, c.pts[i - 1]) : 0), 0);
  // Which fields lie side by side, and which look at each other across a road.
  const F = [...T.rings]
      .filter(([, R]) => R.length)
      .map(([id, R]) => {
        const P = R[0],
          L = fields[id - 1],
          m = mean(
            Array.from(
              L.filter((_, i) => i % 5 === 0),
              k => [xOf(k), yOf(k)],
            ),
          ),
          f = farms[farmOf[L[0]] - 1].to;
        return {
          n: id,
          P,
          f,
          m,
          ha: areaOf(P) / 1e4,
          by: new Map(),
          over: new Map(),
          chains: [],
          slope:
            Math.hypot(
              land.at(m[0] + 40, m[1]) - land.at(m[0] - 40, m[1]),
              land.at(m[0], m[1] + 40) - land.at(m[0], m[1] - 40),
            ) / 80,
        };
      })
      .filter(f => f.P.length > 2 && f.ha > 0.1),
    no = new Map(F.map(f => [f.n, f]));
  for (const c of T.chains) {
    const a = no.get(c.left),
      b = no.get(c.right);
    a?.chains.push(c);
    b?.chains.push(c);
    if (a && b && a !== b) {
      const l = c.pts.reduce((s, p, i) => (i ? s + dist(p, c.pts[i - 1]) : 0), 0);
      a.by.set(b, (a.by.get(b) || 0) + l);
      b.by.set(a, (b.by.get(a) || 0) + l);
    }
  }
  for (const [d, lines, len] of [
    [1, NY, NX],
    [NX, NX, NY],
  ])
    for (let q = 0; q < lines; q++) {
      let last = 0,
        was = -99,
        way = false;
      for (let i = 0; i < len; i++) {
        const k = (d === 1 ? q * NX : q) + i * d,
          v = lab[k];
        if (!v) {
          if (g.kind[k] === WAY) way = true;
          continue;
        }
        if (last && v !== last && way && i - was < 8) {
          const a = no.get(last),
            b = no.get(v);
          if (a && b) {
            a.over.set(b, (a.over.get(b) || 0) + 5);
            b.over.set(a, (b.over.get(a) || 0) + 5);
          }
        }
        last = v;
        was = i;
        way = false;
      }
    }
  // Sheepfolds: a ring of wall against the outside of the last hedge, where flocks come down off the open grazing.
  const folds = [];
  for (const c of T.chains) {
    if ((c.left && c.right) || c.line !== undefined) continue;
    const L = c.pts.reduce((s, p, i) => (i ? s + dist(p, c.pts[i - 1]) : 0), 0);
    if (L < 90 || r() > 0.3) continue;
    const p = along(c, L * (0.3 + 0.4 * r()));
    if (!p || folds.some(f => dist(f.c, p) < 700)) continue;
    const sd = c.left ? -1 : 1,
      n = [-Math.sin(p[2]) * sd, Math.cos(p[2]) * sd],
      R = 9 + 5 * r(),
      m = [p[0] + n[0] * (R + 1.5), p[1] + n[1] * (R + 1.5)],
      ring = Array.from({ length: 12 }, (_, i) => {
        const t = (i / 12) * 2 * Math.PI,
          q = R * (1 + 0.12 * Math.sin(2 * t + p[2]));
        return [r2(m[0] + Math.cos(t) * q), r2(m[1] + Math.sin(t) * q)];
      });
    if (
      ring.every(q => {
        const k = cellAt(...q);
        return g.kind[k] === POOR && !lab[k];
      })
    )
      folds.push({ c: p, ring, f: no.get(c.left || c.right), gate: [ring[3], ring[4]] });
  }
  // A field track stops at the gate of the field it was made for.
  for (const l of laid) {
    const s = l.streets.at(-1);
    if (s.surface !== 'track') continue;
    let last = null;
    const D = resample(
      s.pts.map(p => [p[0], p[1]]),
      1.5,
    );
    for (let i = D.length - 1; i > 8; i--) {
      const q = F.find(f => dist(f.m, D[i]) < 600 && inside(f.P, ...D[i]));
      if (!q) {
        if (last) {
          const a = D[Math.max(0, i - 3)],
            b = D[i],
            cut = s.pts.findIndex(p => dist(p, b) < 9.5),
            n = Math.max(1, cut),
            z = s.pts[Math.min(n, s.pts.length - 1)][2];
          let on = null;
          last.P.forEach((v, k) => {
            const w2 = last.P[(k + 1) % last.P.length],
              dx = w2[0] - v[0],
              dy = w2[1] - v[1],
              t = clamp(((b[0] - v[0]) * dx + (b[1] - v[1]) * dy) / (dx * dx + dy * dy || 1)),
              p = [v[0] + dx * t, v[1] + dy * t],
              d = dist(p, b);
            if (!on || d < on.d) on = { d, p, a: Math.atan2(dy, dx) };
          });
          s.pts.splice(n, s.pts.length, [r2(b[0]), r2(b[1]), z]);
          last.gate = [r2(on.p[0]), r2(on.p[1]), Math.round(on.a * 1e3) / 1e3];
          last.far = 0;
        }
        break;
      }
      last = q;
    }
  }
  // Crops. Steep, wet and near-by land is grass, the level land further out is ploughed. A farm wants some of
  // everything, and no two sides of a road are alike.
  const SHARE = { pasture: 0.34, grain: 0.24, hay: 0.16, plough: 0.14, roots: 0.12 },
    had = {},
    all = {};
  let sum = 0;
  const waters = k => Math.min(G.RIVER.d(...k) - G.HALF, G.BROOK.d(...k));
  for (const f of F.slice().sort((a, b) => a.f.i - b.f.i || b.ha - a.ha)) {
    const home = dist(f.f.at, f.m),
      wet = clamp(1.2 - waters(f.m) / 130),
      own = (had[f.f.id] ??= { sum: 0 }),
      S1 = {
        pasture: 14 * Math.max(0, f.slope - 0.035) + 0.7 * wet + (home < 260 ? 0.5 : 0) + (f.ha < 1 ? 0.5 : 0),
        hay: 0.8 * wet + (home < 420 ? 0.25 : 0) - 5 * f.slope,
        grain: 0.5 - 12 * f.slope - 0.8 * wet + 0.05 * Math.min(6, f.ha),
        plough: 0.45 - 12 * f.slope - 0.8 * wet + 0.04 * Math.min(6, f.ha),
        roots: 0.25 - 9 * f.slope - 0.3 * wet + (home < 600 ? 0.15 : 0),
      };
    let best = null;
    for (const c in SHARE) {
      let s =
        S1[c] +
        0.5 * r() -
        2.2 * ((own[c] || 0) / (own.sum + 6) - SHARE[c]) -
        5 * ((all[c] || 0) / (sum + 60) - SHARE[c]);
      for (const [q, l] of f.over) if (q.crop === c) s -= 2.6 * Math.min(1, l / 40);
      for (const [q, l] of f.by) if (q.crop === c) s -= (c === 'pasture' ? 0.25 : 0.7) * Math.min(1, l / 60);
      if (!best || s > best.s) best = { s, c };
    }
    f.crop = best.c;
    own[f.crop] = (own[f.crop] || 0) + f.ha;
    own.sum += f.ha;
    all[f.crop] = (all[f.crop] || 0) + f.ha;
    sum += f.ha;
  }
  // Small pieces have uses of their own: an orchard by the house, a copse or rough grass in a corner the plough can't
  // turn in.
  for (const f of housed) {
    const q = F.filter(q => q.f === f && q.ha < 1.5 && q.ha > 0.15 && dist(q.m, f.at) < 170).sort(
      (a, b) => dist(a.m, f.at) - dist(b.m, f.at),
    )[0];
    if (q) {
      q.kind = 'orchard';
      q.crop = 'pasture';
    }
  }
  for (const q of F)
    if (!q.kind && q.ha < 0.8 && dist(q.m, q.f.at) > 180) {
      const v = r();
      if (v < 0.4) {
        q.kind = 'copse';
        q.crop = 'pasture';
      } else if (v < 0.65) {
        q.kind = 'rough';
        q.crop = 'fallow';
      } else q.crop = 'pasture';
    }
  // No crop on both sides of a road, if it can be helped at all: whoever can change most cheaply does.
  const same = (a, b, crop) => b.crop === crop && (a.kind || '') === (b.kind || ''),
    clash = (f, c) => {
      let s = 0;
      for (const [q, l] of f.over) if (l > 12 && same(f, q, c)) s += 4 * Math.min(l, 80);
      for (const [q, l] of f.by) if (q.crop === c) s += 0.16 * Math.min(l, 120);
      return s;
    },
    fits_ = (f, c) => (c === 'pasture' || c === 'hay' ? 0 : 900 * Math.max(0, f.slope - 0.07));
  for (let n = 0; n < 8; n++) {
    let moved = 0;
    for (const f of F) {
      if (f.kind) continue;
      const now = clash(f, f.crop);
      if (now < 48) continue;
      let b = null;
      for (const c in SHARE) {
        const s = clash(f, c) + fits_(f, c) + (30 * (all[c] / sum - SHARE[c])) / SHARE[c];
        if (!b || s < b.s) b = { s, c };
      }
      if (b.c !== f.crop && clash(f, b.c) < now - 1) {
        all[f.crop] -= f.ha;
        f.crop = b.c;
        all[b.c] += f.ha;
        moved++;
      }
    }
    if (!moved) break;
  }
  // Every field has a gate: on the lane if it has one, then on the road, else from a field that has been reached
  // already, best of all one of the same farm.
  const wayAt = (x, y) => {
    for (let v = -1; v <= 1; v++)
      for (let u = -1; u <= 1; u++) {
        const l = g.lines[g.own[cellAt(x + u * C, y + v * C)]];
        if (l?.k === WAY && !l.ref.stop && Math.abs(l.L.d(x, y) - l.r) < 1.7) return l;
      }
    return null;
  };
  for (const f of F) {
    if (f.gate) continue;
    let best = null;
    for (const c of f.chains) {
      if (c.left && c.right) continue;
      const L = long(c);
      for (let s = 9; s < L - 8; s += 6) {
        const p = along(c, s);
        if (!p || p[3] < 2.4) continue;
        const l = wayAt(p[0], p[1]);
        if (!l) continue;
        const v = (l.ref.road ? 1.2 : 0) + dist(p, f.f.at) / 500 + Math.abs(Math.min(s, L - s) - 16) / 60;
        if (!best || v < best.v) best = { v, p };
      }
    }
    if (best) {
      f.gate = best.p.slice(0, 3);
      f.far = 0;
    }
  }
  for (let go = true; go;) {
    go = false;
    let best = null;
    for (const f of F)
      if (!f.gate)
        for (const c of f.chains) {
          const q = no.get(c.left === f.n ? c.right : c.left);
          if (!q?.gate || q === f) continue;
          const L = long(c);
          if (L < 7) continue;
          const p = along(c, L < 40 ? L / 2 : 14) || along(c, L / 2),
            v = (q.f === f.f ? 0 : 5) + q.far + 1;
          if (p && (!best || v < best.v)) best = { v, f, p, q };
        }
    if (best) {
      best.f.gate = best.p.slice(0, 3);
      best.f.far = best.q.far + 1;
      go = true;
    }
  }
  for (const f of F)
    if (!f.gate) {
      const c = f.chains.filter(c => !c.left || !c.right).sort((a, b) => long(b) - long(a))[0];
      if (c) f.gate = along(c, long(c) / 2).slice(0, 3);
    } // on to open grazing
  // Averill's Long Field lies by itself east of the town: the best pasture of some size on that side
  const SOIL = { grain: 'soil', plough: 'soil', pasture: 'grass', roots: 'soil', hay: 'grass', fallow: 'grass' },
    name = f => (f === long_ ? 'longfield' : `f${f.n}`);
  const M = G.CENTRES.marrable,
    long_ = F.filter(f => f.f.place === 'marrable' && f.ha > 3 && f.ha < 10 && f.m[0] > M[0] + 300 && !f.kind).sort(
      (a, b) => dist(a.m, M) - (a.crop === 'pasture' ? 5000 : 0) - dist(b.m, M) + (b.crop === 'pasture' ? 5000 : 0),
    )[0];
  // Last of all, no field may stand on a street or a plot. Where a road bends sharply an outline can cut the corner:
  // such a point goes back to the verge, on the side the field lies.
  {
    const live = o => Object.values(o).filter(v => v.gone == null),
      cell = new Map(),
      put = (s, half) => {
        for (let i = 1; i < s.length; i++) {
          const a = s[i - 1],
            b = s[i],
            q = { a, b, half },
            n = Math.ceil(dist(a, b) / 10);
          let was = '';
          for (let k = 0; k <= n; k++) {
            const key = Math.floor(lerp(a[0], b[0], k / n) / 20) + ',' + Math.floor(lerp(a[1], b[1], k / n) / 20);
            if (key !== was) (cell.get((was = key)) || cell.set(key, []).get(key)).push(q);
          }
        }
      };
    for (const s of live(w.streets)) put(s.pts, s.w / 2 + (s.walk || 0));
    for (const r of live(w.roads)) put(r.pts, 4.6);
    const on = (p, more = 0.2) => {
      let b = null;
      const x = Math.floor(p[0] / 20),
        y = Math.floor(p[1] / 20);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const { a, b: e, half } of cell.get(x + i + ',' + (y + j)) || []) {
            const dx = e[0] - a[0],
              dy = e[1] - a[1],
              l = Math.hypot(dx, dy) || 1,
              t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l / l)),
              q = [a[0] + dx * t, a[1] + dy * t],
              d = dist(p, q);
            if (d < half + more && (!b || d - half < b.d - b.half))
              b = { d, half, q, n: [-dy / l, dx / l], s: ((p[0] - a[0]) * -dy + (p[1] - a[1]) * dx) / l };
          }
      return b;
    };
    const knot = P =>
      P.some((a, i) =>
        P.some((c, j) => {
          if (j < i + 2 || (!i && j === P.length - 1)) return false;
          const b = P[(i + 1) % P.length],
            d = P[(j + 1) % P.length],
            o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
          return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
        }),
      );
    const lots = live(w.plots).map(p => ({
      P: p.poly,
      x0: Math.min(...p.poly.map(q => q[0])),
      x1: Math.max(...p.poly.map(q => q[0])),
      y0: Math.min(...p.poly.map(q => q[1])),
      y1: Math.max(...p.poly.map(q => q[1])),
    }));
    for (const f of F) {
      const X = f.P.map(p => p[0]),
        Y = f.P.map(p => p[1]),
        by = lots.filter(
          q => q.x1 > Math.min(...X) && q.x0 < Math.max(...X) && q.y1 > Math.min(...Y) && q.y0 < Math.max(...Y),
        ),
        built = p => by.some(q => p[0] > q.x0 && p[0] < q.x1 && p[1] > q.y0 && p[1] < q.y1 && inside(q.P, ...p)),
        over = L => {
          let n = 0;
          for (const q of by)
            for (let x = q.x0 + 0.4; x < q.x1; x += 0.8)
              for (let y = q.y0 + 0.4; y < q.y1; y += 0.8) if (inside(L, x, y) && inside(q.P, x, y)) n++;
          return n;
        },
        on0 = by.length ? over(f.P) : 0,
        P = f.P.flatMap((p, i) => {
          const e = f.P[(i + 1) % f.P.length],
            n = Math.ceil(dist(p, e) / 1.2),
            o = [p];
          let was = 0;
          for (let k = 1; k < n; k++) {
            const m = [lerp(p[0], e[0], k / n), lerp(p[1], e[1], k / n)],
              c = on(m);
            if (((c && c.d < c.half - 0.8) || (on0 && built(m))) && k - was > 1) {
              o.push(m);
              was = k;
            }
          }
          return o;
        }),
        bad = P.map(p => on(p)).map(c => (c && c.d < c.half - 0.6 ? c : null));
      if (!bad.some(Boolean) && !on0 && !knot(f.P)) continue;
      // Which side of the road the field lies on: that of most of its outline near by, the far points counting most.
      const Q = P.map((p, i) => {
        const c = bad[i] || on(p, 4);
        if (!c) return p;
        const k = bad.findIndex((b, j) => b && dist(P[j], p) < 30);
        if (k < 0) return p;
        let s = 0;
        for (const q of f.P) {
          const l = dist(q, c.q);
          if (l < 90) s += Math.max(-25, Math.min(25, (q[0] - c.q[0]) * c.n[0] + (q[1] - c.q[1]) * c.n[1]));
        }
        const side = s < 0 ? -1 : 1;
        if (!bad[i] && c.s * side >= 0) return p;
        return [c.q[0] + c.n[0] * side * (c.half + 0.5), c.q[1] + c.n[1] * side * (c.half + 0.5)].map(r2);
      }).filter((p, i, L) => dist(p, L[(i + 1) % L.length]) > 0.5);
      // Or to the nearest free spot inside the field, which suits a corner between two lanes. Whichever outline stands
      // least on any street is taken, and that may be the old one.
      const V = P.map((p, i) => {
        if (!bad[i] && !(on0 && built(p))) return p;
        for (let r = 1; r < 13; r += 0.5)
          for (let k = 0; k < 24; k++) {
            const m = [p[0] + Math.cos((k * Math.PI) / 12) * r, p[1] + Math.sin((k * Math.PI) / 12) * r];
            if (inside(f.P, ...m) && !on(m) && !(on0 && built(m))) return m.map(r2);
          }
        return p;
      }).filter((p, i, L) => dist(p, L[(i + 1) % L.length]) > 0.5);
      const worth = L => {
        if (L.length < 4 || knot(L)) return 1e9;
        let s = 0;
        L.forEach((p, i) => {
          const e = L[(i + 1) % L.length],
            n = Math.ceil(dist(p, e) / 1.5);
          for (let k = 0; k < n; k++) {
            const c = on([lerp(p[0], e[0], k / n), lerp(p[1], e[1], k / n)]);
            if (c) s += (c.half + 0.2 - c.d) ** 2;
          }
        });
        return s + (by.length ? 4 * over(L) : 0) + Math.abs(Math.abs(areaOf(L)) - Math.abs(areaOf(f.P))) / 400;
      };
      let [best, cost] = [f.P, Q, V].map(L => [L, worth(L)]).sort((x, y) => x[1] - y[1])[0];
      for (let go = true; go && cost > 0.5;) {
        go = false;
        let b = null;
        for (let i = 0; i < best.length; i++) {
          const L = best.filter((_, k) => k !== i),
            c = worth(L);
          if (c < cost - 0.3 && (!b || c < b[1])) b = [L, c];
        }
        if (b) {
          [best, cost] = b;
          go = true;
        }
      } // a spike across a lane is cut off, corner by corner
      if (best !== f.P) {
        f.P = best;
        f.ha = Math.abs(areaOf(best)) / 1e4;
      }
    }
  }
  for (const f of F) {
    const ha = Math.round(f.ha * 100) / 100;
    R.addField(w, {
      id: name(f),
      place: f.f.place,
      farm: f.f.id,
      crop: f.crop,
      poly: f.P,
      ha,
      owner: f === long_ ? 'averill' : firm(f.f.place) || 'landlords',
      surface: SOIL[f.crop],
      ...(f.kind ? { kind: f.kind } : {}),
      ...(f === long_ ? { name: 'Long Field' } : {}),
      ...(f.gate ? { gate: f.gate } : {}),
    });
    w.farms[f.f.id].ha = r2(w.farms[f.f.id].ha + ha);
  }
  for (const [i, q] of folds.entries())
    R.addField(w, {
      id: `fold${i + 1}`,
      place: q.f.f.place,
      farm: q.f.f.id,
      crop: 'fallow',
      kind: 'fold',
      poly: q.ring,
      ha: Math.round(areaOf(q.ring) / 100) / 100,
      owner: firm(q.f.f.place) || 'landlords',
      surface: 'grass',
      gate: [
        ...mid2(...q.gate).map(r2),
        Math.round(Math.atan2(q.gate[1][1] - q.gate[0][1], q.gate[1][0] - q.gate[0][0]) * 1e3) / 1e3,
      ],
    });
  return {
    took,
    folds: folds.length,
    fields: F.length,
    ha: Math.round(sum),
    farms: housed.length,
    cottages: cottages.length,
    sorts: Object.entries(housed.reduce((o, f) => ((o[f.yard.sort] = (o[f.yard.sort] || 0) + 1), o), {}))
      .map(e => e.join(' '))
      .join(', '),
    barns: barns.length,
    noGate: F.filter(f => !f.gate).length,
    holes: [...T.rings.values()]
      .filter(R => R.length > 1)
      .map(R =>
        R.slice(1)
          .map(q => `${Math.round(q[0][0])},${Math.round(q[0][1])} ${Math.round(Math.abs(areaOf(q)))} m2`)
          .join('; '),
      ),
    hedges: Math.round(T.chains.reduce((s, c) => s + long(c), 0) / 1e3),
    lanes: Math.round(laid.reduce((s, l) => s + long(l), 0) / 100) / 10,
    alike: F.reduce((s, f) => s + [...f.over].filter(([q, l]) => same(f, q, f.crop) && l > 30).length, 0) / 2,
  };
}
