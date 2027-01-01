// Building ground. Each plot gets one floor level near its street. Buildings
// take up a little fall in their own foundations, so ground is only moved
// where the hill falls further than that across the building.
import { Raster, dist, inPoly, nearest, clamp, resample, chaikin } from './geo.mjs';
import { section } from './sections.mjs';
import { barriers, flood } from './flood.mjs';
import { RATES, choose } from './techniques.mjs';
import { buildWalls, fine, survey as describe } from './earthworks.mjs';
import { cos, hypot, pow, sin } from '../prototype/core/sums.mjs';

// Where a building will probably stand inside its sizing rectangle.
// tol: how far the outside ground may fall below the floor, as a share of the
// `plinth` setting. Ground may also stand a little above it at the back.
const STAND = {
  house: { v: 2.5, depth: 12, side: 0.8, tol: 1 },
  shops: { v: 0, depth: 15, side: 0, tol: 1 },
  rowhouses: { v: 1, depth: 12, side: 0, tol: 1 },
  flats: { v: 0, depth: 15, side: 0, tol: 1 },
  school: { v: 3, depth: 26, side: 2, tol: 0.6 },
  industrial: { v: 4, depth: 34, side: 2, tol: 0.25 },
};
const plotSize = l => l.area ?? l.W * l.D;

function platform(l, H) {
  const s = STAND[l.kit] || STAND.house,
    c = cos(l.a),
    n = sin(l.a),
    side = Math.min(s.side, l.W * 0.1);
  const v0 = s.v,
    v1 = Math.min(l.D - 0.3, s.v + s.depth),
    u0 = side,
    u1 = l.W - side,
    at = (u, v) => [l.x + c * u - n * v, l.y + n * u + c * v];
  return {
    u0,
    u1,
    v0,
    v1,
    at,
    tol: s.tol * H.plinth,
    bury: l.kit === 'industrial' ? 0 : H.bury,
    out: [
      [-n * -1, -c],
      [c, n],
      [-n, c],
      [-c, -n],
    ],
    inside: (x, y) => {
      const dx = x - l.x,
        dy = y - l.y,
        u = c * dx + n * dy,
        v = c * dy - n * dx;
      return u >= u0 - 1e-6 && u <= u1 + 1e-6 && v >= v0 - 1e-6 && v <= v1 + 1e-6;
    },
  };
}

// The way in. Any clear frontage will do. Otherwise steps through a low wall.
function entrance(l, P, W, tops) {
  const { edges, vertices } = P.map;
  let best = null,
    total = 0,
    clear = 0;
  for (const f of l.frontage) {
    const e = edges[Math.abs(f.ref) - 1],
      a = vertices[e.a],
      b = vertices[e.b],
      L = dist(a, b),
      n = Math.max(1, Math.ceil(L));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      let wall = 0,
        by = null;
      for (const w of tops)
        if (p[0] > w.box[0] - 2.5 && p[0] < w.box[2] + 2.5 && p[1] > w.box[1] - 2.5 && p[1] < w.box[3] + 2.5) {
          const q = nearest(w.line, ...p);
          if (q.d < 2.2) {
            const h = w.high[q.i] + (w.high[q.i + 1] - w.high[q.i]) * q.t;
            if (h > wall) {
              wall = h;
              by = w;
            }
          }
        }
      total += L / n;
      if (wall < 0.6) clear += L / n;
      const street = W.form[Math.round(p[1]) * W.nx + Math.round(p[0])],
        m = [l.x + (cos(l.a) * l.W) / 2, l.y + (sin(l.a) * l.W) / 2];
      const score = wall * 6 + dist(p, m) * 0.1 + (f.access === 'foot' ? 2 : 0);
      if (!best || score < best.score)
        best = { p, wall, by, score, access: f.access, street: f.street, ref: f.ref, level: street };
    }
  }
  if (!best) return null;
  // Level of the paving beside the door, not of any bank in front of it.
  const e = P.net.edges[best.street],
    q = W.L.E[best.street];
  if (e && q) {
    const near = nearest(q.p, ...best.p);
    best.level = q.z[near.i] + (q.z[near.i + 1] - q.z[near.i]) * near.t;
  } else best.level = W.Z[Math.round(best.p[1]) * W.nx + Math.round(best.p[0])];
  return { ...best, clear, total };
}

function settle(l, H, G, door) {
  const F = platform(l, H),
    pts = [];
  for (let u = F.u0 + 0.5; u < F.u1; u += 2) for (let v = F.v0 + 0.5; v < F.v1; v += 2) pts.push(G.at(...F.at(u, v)));
  // Stations round the outside: front, right, back, left.
  const ring = [
    [F.u0, F.v0, F.u1, F.v0],
    [F.u1, F.v0, F.u1, F.v1],
    [F.u1, F.v1, F.u0, F.v1],
    [F.u0, F.v1, F.u0, F.v0],
  ];
  const inside = p => inPoly(l.poly, ...p) && !l.holes?.some(h => inPoly(h, ...p)),
    stations = [];
  ring.forEach(([a, b, c, d], side) => {
    const n = Math.max(2, Math.round(hypot(c - a, d - b) / 2)),
      out = F.out[side];
    for (let i = 0; i <= n; i++) {
      const p = F.at(a + ((c - a) * i) / n, b + ((d - b) * i) / n),
        st = { p, n: out, G: [], block: Infinity, allow: 14, why: 'the plot boundary', face: side };
      for (let k = 0; k <= 14; k++) {
        const q = [p[0] + out[0] * k, p[1] + out[1] * k];
        st.G.push(G.at(...q));
        if (st.block === Infinity && k && !inside(q)) st.block = k - 0.4;
      }
      if (i === 0) {
        const o = F.out[(side + 3) % 4];
        st.corner = [o[0] + out[0], o[1] + out[1]];
      }
      stations.push(st);
    }
  });
  let best = null;
  const value = plotSize(l) * RATES.plotLand;
  const spec = { ...H, wallMax: H.lotWallMax, flush: 0.45, bankReach: 14 };
  for (let z = door.level - 2; z <= door.level + H.doorRise + 0.01; z += 0.25) {
    const lo = z - F.tol,
      hi = z + F.bury;
    let move = 0,
      cost = 0,
      walls = 0,
      tall = 0,
      sides = 0;
    for (const g of pts) {
      if (g > hi) move += (g - hi) * 4 * RATES.cut;
      else if (g < lo) move += (lo - g) * 4 * RATES.fill;
    }
    for (const st of stations) {
      const c = section({ ...st, z: clamp(st.G[0], lo, hi) }, spec);
      cost += c.cost * 2;
      if (st.face % 2) sides += c.cost * 2;
      if (c.kind !== 'bank' && c.kind !== 'level') {
        if (!walls++) cost += 40;
        tall = Math.max(tall, c.kind === 'terrace' ? c.h : c.full);
        if (c.over) cost += 400;
      }
    }
    // Steps are cheap to build and tiresome for eighty years.
    const rise = Math.abs(z - door.level);
    cost += move + 14 * Math.max(0, rise - 0.5) ** 2 + (z < door.level - 0.3 ? 30 * (door.level - z) : 0);
    if (!best || cost < best.cost) best = { z, cost, move, walls, tall, rise, sides };
  }
  const ok = best.cost <= value * H.siteWorth && best.tall <= H.lotWallMax * 2 + 0.1;
  // Worth keeping if a neighbour takes away one of its side walls.
  const hopeful =
    !ok && H.terraces && best.cost - best.sides * 0.5 <= value * H.siteWorth && best.tall <= H.lotWallMax * 2 + 0.1;
  for (const st of stations) {
    st.z = clamp(st.G[0], best.z - F.tol, best.z + F.bury);
    st.cut = section(st, spec);
    st.mouth = false;
  }
  return { ...best, F, ok, hopeful, value, stations, spec };
}

// Plots side by side on one street that need the same kind of wall behind them
// share it. One line, one step in the hill, and returns only at the two ends.
function rows(live, P, H, G) {
  if (!H.terraces) return [];
  const at = new Map(live.map((s, j) => [s.l.id, j])),
    wants = s => {
      const b = s.stations.filter(t => t.face === 2),
        n = s.stations.filter(t => t.face && (t.force || (t.cut.kind !== 'bank' && t.cut.kind !== 'level'))).length;
      const lean = b.reduce((a, t) => a + t.G[1] - t.z, 0) / b.length;
      return { need: n >= 2, sign: Math.sign(lean), lean: Math.abs(lean) };
    };
  const want = live.map(wants),
    next = live.map((s, j) => {
      let best = -1,
        near = 9;
      for (const id of s.l.neighbours) {
        const k = at.get(id);
        if (k == null) continue;
        const t = live[k],
          A = s.F.at(s.F.u1, s.F.v1),
          B = t.F.at(t.F.u0, t.F.v1),
          a = s.F.at(s.F.u1, s.F.v0),
          b = t.F.at(t.F.u0, t.F.v0),
          d = dist(A, B);
        if (
          s.door.street !== t.door.street ||
          cos(s.l.a - t.l.a) < 0.82 ||
          d >= near ||
          dist(a, b) > 9 ||
          want[j].sign !== want[k].sign
        )
          continue;
        // The shared yard may fall from one floor to the next, never drop.
        if (Math.abs(s.z - t.z) > 0.45 * Math.max(1.6, Math.min(d, dist(a, b))) + 0.5) continue;
        const own = q => inPoly(s.l.poly, ...q) || inPoly(t.l.poly, ...q);
        if (
          [0, 0.25, 0.5, 0.75, 1].some(
            f =>
              !own([A[0] + (B[0] - A[0]) * f + s.F.out[2][0] * 0.3, A[1] + (B[1] - A[1]) * f + s.F.out[2][1] * 0.3]) ||
              !own([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]),
          )
        )
          continue;
        best = k;
        near = d;
      }
      return best;
    });
  const has = new Set(next.filter(k => k >= 0)),
    used = new Set(),
    out = [];
  for (let j = 0; j < live.length; j++)
    if (!has.has(j) && next[j] >= 0) {
      const chain = [];
      for (let k = j; k >= 0 && !used.has(k); k = next[k]) {
        chain.push(k);
        used.add(k);
      }
      // From one plot that needs a wall to the last, over those that nearly do.
      let run = [];
      const close = () => {
        while (run.length && !want[run.at(-1)].need) run.pop();
        if (run.length > 1 && run.filter(k => want[k].need).length * 2 >= run.length) out.push(run);
        run = [];
      };
      for (const k of chain) {
        if (want[k].need) run.push(k);
        else if (run.length && want[k].lean > 0.35) run.push(k);
        else close();
      }
      close();
    }
  return out;
}
const as = (st, x) => Object.assign(Object.create(st), x);
// The stations of a whole row, right end to left end, as one side.
function terrace(row, live, G, H) {
  const S = [],
    face = (s, f) => s.stations.filter(t => t.face === f);
  // One answer for the whole row: a wall if a bank would eat
  // the gardens, or if the row has to be walled at either end anyway.
  const backs = row.flatMap(k => face(live[k], 2)),
    eaten = Math.max(
      ...row.map(k => {
        const b = face(live[k], 2);
        return b.reduce((a, t) => a + Math.min(1, Math.min(t.cut.bank ?? 0, 14) / Math.min(t.block, 14)), 0) / b.length;
      }),
    );
  const walled = t => t.force || (t.cut.kind !== 'bank' && t.cut.kind !== 'level');
  const force =
    eaten > H.gardenShare ||
    backs.some(walled) ||
    face(live[row[0]], 3).some(walled) ||
    face(live[row.at(-1)], 1).some(walled);
  for (const [i, k] of row.toReversed().entries()) {
    const s = live[k],
      back = face(s, 2);
    if (!i) S.push(...face(s, 1).map(t => as(t, { plot: k })));
    else {
      const a = S.at(-1),
        b = back[0],
        prev = a.plot,
        d = dist(a.p, b.p),
        n = Math.max(1, Math.round(d / 2));
      for (let q = 1; q < n; q++) {
        const t = q / n,
          m = [a.n[0] + (b.n[0] - a.n[0]) * t, a.n[1] + (b.n[1] - a.n[1]) * t],
          r = hypot(...m),
          N = m.map(v => v / r),
          p = [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t];
        const st = {
          p,
          n: N,
          G: Array.from({ length: 15 }, (_, k) => G.at(p[0] + N[0] * k, p[1] + N[1] * k)),
          block: a.block,
          allow: 14,
          why: a.why,
          z: a.z + (b.z - a.z) * t,
          plot: t < 0.5 ? prev : k,
          force,
        };
        st.cut = section(st, live[k].spec);
        S.push(st);
      }
    }
    S.push(...back.map((t, q) => as(t, { plot: k, force: force || t.force, corner: i || q ? undefined : t.corner })));
    if (i === row.length - 1) S.push(...face(s, 3).map(t => as(t, { plot: k })));
  }
  return { loop: false, sign: -1, row, stations: S };
}

// Gardens that meet back to back on a slope too short for two walls or a
// comfortable bank. One wall near the common boundary holds the whole step.
const padGap = (F, x, y, l) => {
  const dx = x - l.x,
    dy = y - l.y,
    c = cos(l.a),
    n = sin(l.a),
    u = c * dx + n * dy,
    v = c * dy - n * dx;
  return hypot(Math.max(F.u0 - u, 0, u - F.u1), Math.max(F.v0 - v, 0, v - F.v1));
};
const AROUND8 = [
  [3, 0],
  [-3, 0],
  [0, 3],
  [0, -3],
  [2, 2],
  [-2, 2],
  [2, -2],
  [-2, -2],
];
function rears(live, rowSides, P, H) {
  if (!H.rearWalls) return [];
  const at = new Map(live.map((s, j) => [s.l.id, j])),
    role = new Map(),
    links = [];
  // What each plot would otherwise spend across its back: walls, earth moved
  // and the garden a bank takes.
  const types = { year: H.year, allowed: H.wallTypes || undefined },
    spend = live.map(() => 0),
    count = (k, list) => {
      const b = list.filter(t => (t.face ?? 2) === 2);
      spend[k] = 0;
      for (const t of b) {
        const w = t.force && t.cut.kind === 'bank' && choose(t.cut.full, types);
        spend[k] += ((w?.whole ?? t.cut.cost) * (live[k].F.u1 - live[k].F.u0)) / b.length;
      }
    };
  live.forEach((s, k) => count(k, s.stations));
  for (const side of rowSides)
    for (const k of side.row)
      count(
        k,
        side.stations.filter(t => t.plot === k),
      );
  live.forEach((s, j) => {
    for (const id of s.l.neighbours) {
      const k = at.get(id);
      if (k == null) continue;
      const t = live[k];
      // s is the lower plot.
      if (t.z <= s.z || cos(s.l.a - t.l.a) > -0.7) continue;
      const mid = q => q.F.at((q.F.u0 + q.F.u1) / 2, q.F.v1),
        a = mid(s),
        b = mid(t),
        gap = Math.max(padGap(t.F, ...a, t.l), padGap(s.F, ...b, s.l));
      if (gap < 4 || gap > 30) continue;
      const step = t.z - t.F.tol - s.z - s.F.bury;
      if (step < H.gardenGrade * gap + 0.6) continue;
      const h = Math.min(H.lotWallMax, step - H.gardenGrade * gap);
      if ((step - h) / gap > 0.4) continue;
      if ((spend[j] + spend[k]) * H.rearWalls < (choose(h, types)?.whole ?? Infinity) * Math.min(s.l.W, t.l.W))
        continue;
      links.push([j, k, gap]);
    }
  });
  links.sort((a, b) => a[2] - b[2]);
  const root = new Map(),
    find = k => (root.get(k) === k ? k : (root.set(k, find(root.get(k))), root.get(k))),
    join = (a, b) => root.set(find(a), find(b));
  for (const [j, k] of links) {
    if ((role.get(j) ?? 'low') !== 'low' || (role.get(k) ?? 'high') !== 'high') continue;
    for (const [q, r] of [
      [j, 'low'],
      [k, 'high'],
    ])
      if (!role.has(q)) {
        role.set(q, r);
        root.set(q, q);
      }
    join(j, k);
  }
  const groups = new Map();
  for (const k of role.keys()) {
    const r = find(k);
    if (!groups.has(r)) groups.set(r, { low: [], high: [] });
    groups.get(r)[role.get(k)].push(k);
  }
  const { faces, edges, vertices } = P.map,
    out = [];
  for (const q of groups.values()) {
    // The surveyed line between the two sides, joined up and eased.
    const low = new Set(q.low.map(k => live[k].l.face)),
      high = new Set(q.high.map(k => live[k].l.face)),
      seg = edges
        .filter(e => (low.has(e.left) && high.has(e.right)) || (low.has(e.right) && high.has(e.left)))
        .map(e => [e.a, e.b]);
    let best = [];
    while (seg.length) {
      const line = seg.pop().slice();
      for (let i = 0; i < seg.length; i++) {
        const [a, b] = seg[i],
          e = line.at(-1),
          s = line[0];
        if (a === e) line.push(b);
        else if (b === e) line.push(a);
        else if (a === s) line.unshift(b);
        else if (b === s) line.unshift(a);
        else continue;
        seg.splice(i, 1);
        i = -1;
      }
      const pts = line.map(v => vertices[v]);
      if (
        pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0) >
        best.reduce((s, p, i) => (i ? s + dist(p, best[i - 1]) : 0), 0)
      )
        best = pts;
    }
    if (best.length < 2 || dist(best[0], best.at(-1)) < 6) continue;
    const lots = [...q.low, ...q.high].map(k => live[k]);
    let line = resample(best, 2);
    // Stop short of the street and of strangers, so the ends can run out in a bank.
    const room = p => AROUND8.every(([a, b]) => lots.some(s => inPoly(s.l.poly, p[0] + a, p[1] + b)));
    let first = 0,
      last = line.length - 1;
    while (first < last && !room(line[first])) first++;
    while (last > first && !room(line[last])) last--;
    if (last - first < 3) continue;
    line = relax(line.slice(first, last + 1), lots, () => null, 0, 80);
    const c = live[q.low[0]],
      m = c.F.at((c.F.u0 + c.F.u1) / 2, c.F.v1);
    out.push({ ...q, line, side: nearest(line, ...m).side > 0 ? 1 : -1 });
  }
  return out;
}
// Ground of both gardens: a gentle rise to the foot, and a gentle fall to the top.
function gardens(q, live, G, natural, form, who, lotAt, own, H) {
  const { nx } = G,
    all = [...q.low, ...q.high],
    mine = new Map(all.map(k => [own[k], k]));
  const level = (list, x, y) => {
    let s = 0,
      t = 0,
      d = Infinity;
    for (const k of list) {
      const e = padGap(live[k].F, x, y, live[k].l),
        v = 1 / pow(e + 0.3, 3);
      s += v * live[k].z;
      t += v;
      d = Math.min(d, e);
    }
    return [s / t, d];
  };
  const run = [0];
  for (let i = 1; i < q.line.length; i++) run.push(run[i - 1] + dist(q.line[i - 1], q.line[i]));
  for (const k of all) {
    const { l, F } = live[k],
      X = l.poly.map(p => p[0]),
      Y = l.poly.map(p => p[1]),
      c = cos(l.a),
      n = sin(l.a);
    for (let y = Math.ceil(Math.min(...Y)); y <= Math.max(...Y); y++)
      for (let x = Math.ceil(Math.min(...X)); x <= Math.max(...X); x++) {
        const i = y * nx + x;
        if (lotAt[i] !== own[k] || form[i] === form[i] || c * (y - l.y) - n * (x - l.x) < F.v1) continue;
        // Leave room at the ends for a bank down to ground that stays as it is.
        if (!AROUND8.every(([a, b]) => mine.has(lotAt[i + a + b * nx]))) continue;
        const on = nearest(q.line, x, y),
          s = run[on.i] + on.t * (run[on.i + 1] - run[on.i]);
        if (Math.min(s, run.at(-1) - s) < 2.5) continue;
        const [za, da] = level(q.low, x, y),
          [zb, db] = level(q.high, x, y),
          bury = live[q.low[0]].F.bury,
          tol = live[q.high[0]].F.tol,
          step = Math.max(0, zb - tol - za - bury),
          gap = da + db;
        const h = clamp(step - H.gardenGrade * gap, 0, H.lotWallMax),
          f = da / (gap || 1),
          low = on.side * q.side > 0;
        form[i] = low
          ? Math.min(G.a[i], za + bury + f * (step - h))
          : Math.max(G.a[i], zb - tol - (1 - f) * (step - h));
        who[i] = k;
      }
  }
}
// Draw a wall as a mason would, in one sweep: bent round the buildings, never
// closer than half a metre, and never off the land of the people it serves.
function relax(line, plots, out, bow, rounds = 60) {
  const from = line.map(p => p.slice()),
    P = line.map(p => p.slice());
  const ok = p =>
    plots.every(s => padGap(s.F, ...p, s.l) >= 0.5) &&
    [
      [0, 0],
      [0.4, 0],
      [-0.4, 0],
      [0, 0.4],
      [0, -0.4],
    ].every(([a, b]) => plots.some(s => inPoly(s.l.poly, p[0] + a, p[1] + b)));
  for (let k = 0; k < rounds; k++)
    for (let i = 1; i < P.length - 1; i++) {
      const n = out(i),
        q = [0, 1].map(
          d => P[i][d] * 0.4 + (P[i - 1][d] + P[i + 1][d]) * 0.3 + (n && k < rounds * 0.7 ? n[d] * 0.12 : 0),
        );
      if (dist(q, from[i]) < Math.max(3, bow + 1.2) && ok(q)) P[i] = q;
    }
  return P;
}
function curve(w, out, plots, H) {
  if (w.line.length < 4 || w.closed || w.tiers > 1) return;
  const line = relax(w.line, plots, out, H.bow),
    fine = chaikin(line, 2),
    pick = fine.map(p => {
      let b = 0;
      line.forEach((q, i) => {
        if (dist(q, p) < dist(line[b], p)) b = i;
      });
      return b;
    });
  w.cap = pick.map(i => w.cap[i]);
  w.ids = pick.map(i => w.ids[i]);
  w.line = fine;
}

export function siteWorks(g, H, P) {
  const W = P.net.works,
    G = new Raster(g.W, g.D, 1),
    { nx, ny } = G;
  G.a.set(W.Z);
  const natural = fine(g),
    shapes = describe(W.walls, W.Z, nx, ny).filter(w => w.line.length > 1),
    withheld = [],
    plots = [];
  const tops = shapes.map(w => ({
    ...w,
    box: w.line.reduce(
      (b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])],
      [1e9, 1e9, -1e9, -1e9],
    ),
  }));
  for (const l of P.lots) {
    const door = entrance(l, P, W, tops);
    if (!door || (door.clear < 3 && (door.wall > H.stairMax || H.industrial))) {
      withheld.push([l, 'no way in past the wall']);
      continue;
    }
    const s = settle(l, H, G, door);
    if (!s.ok && !s.hopeful) {
      withheld.push([
        l,
        s.cost > s.value * H.siteWorth
          ? 'levelling costs more than the plot is worth'
          : 'needs a wall that is too tall',
      ]);
      continue;
    }
    plots.push({ l, door, ...s });
  }
  // Whose ground is each square metre? Banks stop at the owner's line.
  const lotAt = new Int32Array(G.a.length).fill(-1);
  P.lots.forEach((l, i) => {
    const X = l.poly.map(p => p[0]),
      Y = l.poly.map(p => p[1]);
    for (let y = Math.ceil(Math.min(...Y)); y <= Math.max(...Y); y++)
      for (let x = Math.ceil(Math.min(...X)); x <= Math.max(...X); x++)
        if (inPoly(l.poly, x, y) && !l.holes?.some(h => inPoly(h, x, y))) lotAt[y * nx + x] = i;
  });
  const index = new Map(P.lots.map((l, i) => [l, i]));
  let form,
    who,
    result,
    walls,
    cuts,
    live = plots,
    terraces = [],
    backs = [];
  for (;;) {
    const joined = new Set(rows(live, P, H, G).flat()),
      out = live.filter((s, j) => !s.ok && !joined.has(j));
    if (!out.length) break;
    for (const s of out) withheld.push([s.l, 'levelling costs more than the plot is worth']);
    live = live.filter(s => !out.includes(s));
  }
  for (let pass = 0; pass < 5; pass++) {
    form = W.form.slice();
    who = new Int32Array(form.length).fill(-1);
    for (const [j, s] of live.entries()) {
      const { l, F, z } = s,
        R = l.W + l.D;
      for (let y = Math.max(0, Math.floor(l.y - R)); y <= Math.min(ny - 1, l.y + R); y++)
        for (let x = Math.max(0, Math.floor(l.x - R)); x <= Math.min(nx - 1, l.x + R); x++) {
          const k = y * nx + x;
          if (form[k] === form[k] || !F.inside(x, y)) continue;
          form[k] = clamp(G.a[k], z - F.tol, z + F.bury);
          who[k] = j;
        }
    }
    terraces = rows(live, P, H, G);
    // Side yards inside a terrace are levelled from one floor to the next.
    for (const row of terraces)
      for (let i = 1; i < row.length; i++) {
        const s = live[row[i - 1]],
          t = live[row[i]],
          A = [s.F.at(s.F.u1, s.F.v0), s.F.at(s.F.u1, s.F.v1)],
          B = [t.F.at(t.F.u0, t.F.v0), t.F.at(t.F.u0, t.F.v1)],
          quad = [A[0], B[0], B[1], A[1]];
        const X = quad.map(p => p[0]),
          Y = quad.map(p => p[1]);
        for (let y = Math.ceil(Math.min(...Y)); y <= Math.max(...Y); y++)
          for (let x = Math.ceil(Math.min(...X)); x <= Math.max(...X); x++) {
            const k = y * nx + x;
            if (form[k] === form[k] || !inPoly(quad, x, y)) continue;
            const side = lotAt[k] === index.get(s.l) ? row[i - 1] : lotAt[k] === index.get(t.l) ? row[i] : -1;
            if (side < 0) continue;
            const a = nearest(A, x, y).d,
              b = nearest(B, x, y).d,
              f = a / (a + b || 1),
              z = s.z + (t.z - s.z) * f,
              tol = s.F.tol + (t.F.tol - s.F.tol) * f;
            form[k] = clamp(G.a[k], z - tol, z + s.F.bury);
            who[k] = side;
          }
      }
    const own = live.map(s => index.get(s.l));
    const rowSides = terraces.map(row => terrace(row, live, G, H));
    backs = rears(live, rowSides, P, H);
    const rear = new Set(backs.flatMap(q => [...q.low, ...q.high]));
    for (const q of backs) gardens(q, live, G, natural, form, who, lotAt, own, H);
    const joined = new Map();
    for (const row of terraces) row.forEach((k, i) => joined.set(k, { first: i === 0, last: i === row.length - 1 }));
    const sides = [
      ...live.map((s, k) => {
        const r = joined.get(k);
        return {
          loop: true,
          sign: -1,
          plots: [k],
          stations: r
            ? s.stations.map(t => (t.face === 0 ? t : as(t, { mouth: true })))
            : rear.has(k)
              ? s.stations.map(t => (t.face === 2 ? as(t, { mouth: true }) : t))
              : s.stations,
        };
      }),
      ...rowSides.map(t => {
        // Where the gardens share a wall further back, this one stops.
        return {
          ...t,
          stations: t.stations.map(q => ((q.face ?? 2) === 2 && rear.has(q.plot) ? as(q, { mouth: true }) : q)),
          plots: t.row,
        };
      }),
    ];
    const team = new Map();
    for (const row of [...terraces, ...backs.map(q => [...q.low, ...q.high])])
      for (const k of row) {
        if (!team.has(k)) team.set(k, new Set());
        for (const j of row) team.get(k).add(own[j]);
      }
    walls = buildWalls(sides, H, side =>
      side.row
        ? { purpose: 'plot', lots: side.row.map(k => live[k].l.id) }
        : { purpose: 'plot', lot: live[side.plots[0]].l.id },
    );
    for (const w of walls) {
      const side = sides[w.side];
      if (side.row)
        straighten(
          w,
          side,
          side.row.map(k => live[k].l),
        );
      fit(
        w,
        i => side.stations[i],
        i => live[side.stations[i].plot ?? side.plots[0]],
        side.row?.map(k => live[k].l),
      );
      curve(
        w,
        i => {
          const s = side.stations[w.ids[i]];
          return (s.face ?? 2) === 2 ? s.n : null;
        },
        side.plots.map(k => live[k]),
        H,
      );
    }
    const type = choose(H.lotWallMax * 0.8, { year: H.year, allowed: H.wallTypes || undefined })?.type || 'masonry';
    for (const q of backs) {
      const line = chaikin(q.line, 2);
      walls.push({
        purpose: 'plot',
        rear: true,
        lots: [...q.low, ...q.high].map(k => live[k].l.id),
        up: true,
        line,
        ids: [],
        cap: line.map(() => Infinity),
        closed: false,
        side: -1,
        sign: 1,
        reason: 'two gardens back onto each other with no room for a bank',
        type,
        tier: 0,
        tiers: 1,
        saved: 0,
        over: false,
        guess: H.lotWallMax,
      });
    }
    cuts = barriers([...W.walls, ...walls], nx, ny);
    result = flood({
      G: G.a,
      form,
      nx,
      ny,
      cuts,
      cutSlope: H.cutSlope,
      fillSlope: H.fillSlope,
      keep: W.keep,
      may: (src, q) =>
        who[src] < 0 || lotAt[q] < 0
          ? who[src] < 0
          : lotAt[q] === own[who[src]] || (team.has(who[src]) && team.get(who[src]).has(lotAt[q])),
    });
    let forced = 0;
    const bad = new Map();
    for (const t of result.trouble) {
      const j = who[t.src] >= 0 ? who[t.src] : t.other != null ? who[t.other] : -1,
        at = who[t.src] >= 0 ? t.src : t.other;
      if (j < 0) continue;
      const m = [at % nx, (at / nx) | 0];
      bad.set(j, Math.max(bad.get(j) || 0, t.gap));
      for (const st of live[j].stations)
        if (
          !st.force &&
          (st.cut.full || st.cut.h) > 0.3 &&
          Math.abs(st.p[0] - m[0]) < 2.6 &&
          Math.abs(st.p[1] - m[1]) < 2.6
        ) {
          st.force = true;
          forced++;
        }
    }
    if (pass === 3) {
      const drop = new Set([...bad].filter(([, gap]) => gap > 0.9).map(([j]) => j));
      if (drop.size) {
        for (const j of drop) withheld.push([live[j].l, 'no room for its banks or walls']);
        live = live.filter((_, j) => !drop.has(j));
        forced++;
      }
    }
    if (!forced) break;
  }
  withhold(P, withheld, lotAt);
  for (const s of live) {
    s.l.z = s.z;
    s.l.floor = s.z;
    s.l.door = {
      at: s.door.p,
      level: s.door.level,
      rise: s.z - s.door.level,
      width: Math.min(s.door.clear, s.door.total),
      kind: s.door.clear >= 3 ? 'level' : 'steps',
      through: s.door.clear >= 3 ? null : s.door.by && W.walls.indexOf(W.walls.find(w => w.line === s.door.by.source)),
    };
  }
  // Places where no bank or wall fits. Reported, never hidden.
  // Grouped round the first spot found, so a long ledge gets several markers.
  const conflicts = [],
    first = [];
  for (const t of [...W.trouble, ...result.trouble]) {
    if (t.gap < 0.35) continue;
    const x = t.q % nx,
      y = (t.q / nx) | 0,
      c = conflicts.find((c, i) => c.kind === t.kind && dist(first[i], [x, y]) < 20);
    if (c) {
      c.nodes++;
      if (t.gap > c.step) {
        c.step = t.gap;
        c.at = [x, y];
      }
    } else {
      conflicts.push({ kind: t.kind, at: [x, y], step: t.gap, nodes: 1 });
      first.push([x, y]);
    }
  }
  for (const t of W.tight)
    conflicts.push({
      kind: t.under ? 'street under deck' : 'street grade',
      at: t.at.map(Math.round),
      step: t.grade,
      nodes: 1,
    });
  return {
    public: W,
    ...result,
    conflicts,
    terraces: [...terraces, ...backs.map(q => [...q.low, ...q.high])].map(r => r.map(k => live[k].l.id)),
    rears: backs.length,
    form,
    who,
    walls,
    plots: live,
    lotAt: lotAt,
    withheld: withheld.map(([l, reason]) => ({ id: l.id, poly: l.poly, area: plotSize(l), reason })),
    nx,
    ny,
    natural: natural.a,
  };
}
// Take the notches out of a shared wall by moving it outward, never in.
function straighten(w, side, lots) {
  const from = w.line.map(p => p.slice()),
    inside = p => lots.some(l => inPoly(l.poly, ...p));
  for (let k = 0; k < 60; k++)
    for (let i = 1; i < w.line.length - 1; i++) {
      const s = side.stations[w.ids[i]];
      if (
        (s.face ?? 2) !== 2 ||
        (side.stations[w.ids[i - 1]].face ?? 2) !== 2 ||
        (side.stations[w.ids[i + 1]].face ?? 2) !== 2
      )
        continue;
      const a = w.line[i - 1],
        p = w.line[i],
        b = w.line[i + 1],
        t = dist(a, p) / (dist(a, p) + dist(p, b) || 1),
        out = (a[0] + (b[0] - a[0]) * t - p[0]) * s.n[0] + (a[1] + (b[1] - a[1]) * t - p[1]) * s.n[1];
      if (out < 0.01) continue;
      const q = [p[0] + s.n[0] * out * 0.7, p[1] + s.n[1] * out * 0.7];
      if (dist(q, from[i]) < 3 && inside([q[0] + s.n[0] * 0.5, q[1] + s.n[1] * 0.5])) w.line[i] = q;
    }
}
// Keep a plot's wall inside its own line. If there is no room at all the
// building's own foundation does the job.
function fit(w, station, plotOf, row) {
  w.line = w.line.map((p, i) => {
    const st = station(w.ids[i]),
      s = plotOf(w.ids[i]),
      l = s.l,
      edge = [...l.poly, l.poly[0]];
    // Partners may build across the line between them.
    if (
      row?.some(l => inPoly(l.poly, ...p)) &&
      row.some(l => inPoly(l.poly, p[0] + st.n[0] * 0.45, p[1] + st.n[1] * 0.45))
    )
      return p;
    if (!inPoly(l.poly, st.p[0] + st.n[0] * 0.15, st.p[1] + st.n[1] * 0.15)) {
      w.party = true;
      const c = s.F.at((s.F.u0 + s.F.u1) / 2, (s.F.v0 + s.F.v1) / 2);
      for (let t = 0.1; t < 3; t += 0.1) {
        const q = [st.p[0] + ((c[0] - st.p[0]) * t) / dist(c, st.p), st.p[1] + ((c[1] - st.p[1]) * t) / dist(c, st.p)];
        if (inPoly(l.poly, ...q) && nearest(edge, ...q).d > 0.06) return q;
      }
      return st.p;
    }
    const room = nearest(edge, ...p);
    if (inPoly(l.poly, ...p) && room.d >= 0.45) return p;
    const back = [st.p[0] + st.n[0] * 0.12, st.p[1] + st.n[1] * 0.12],
      d = dist(p, back) || 1;
    for (let t = 0.1; t <= 1; t += 0.1) {
      const q = [p[0] + (back[0] - p[0]) * t, p[1] + (back[1] - p[1]) * t];
      if (inPoly(l.poly, ...q) && nearest(edge, ...q).d >= 0.45) return q;
    }
    w.party = true;
    return inPoly(l.poly, ...back) ? back : st.p;
  });
  for (let i = w.line.length - 1; i > 0 && w.line.length > 2; i--)
    if (dist(w.line[i], w.line[i - 1]) < 0.05) for (const list of [w.line, w.cap, w.ids]) list.splice(i, 1);
}
function withhold(P, list) {
  if (!list.length) return;
  const out = new Set(list.map(([l]) => l)),
    ids = new Set(list.map(([l]) => l.id));
  for (const l of out) {
    const f = P.map.faces[l.face];
    f.kind = 'open';
    f.withheld = true;
    delete f.id;
    if (P.R) {
      const X = l.poly.map(p => p[0]),
        Y = l.poly.map(p => p[1]);
      for (let y = Math.ceil(Math.min(...Y)); y <= Math.max(...Y); y++)
        for (let x = Math.ceil(Math.min(...X)); x <= Math.max(...X); x++)
          if (P.R.get(x, y) === 2 && inPoly(l.poly, x, y)) P.R.a[P.R.i(x, y)] = 0;
    }
  }
  P.lots = P.lots.filter(l => !out.has(l));
  for (const l of P.lots) l.neighbours = l.neighbours.filter(id => !ids.has(id));
}
