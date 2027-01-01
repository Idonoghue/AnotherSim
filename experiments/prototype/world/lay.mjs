// Streets and plots. The planning engine draws the streets on the region's ground; one cutter turns the land beside
// them into plots; both go into the record.
// make.mjs uses this for the first plan and extend() uses it for every later one, so a plot is only ever cut here,
// once. Browser-safe.
// Everything inside works in the place's own frame (region minus place.at). The record holds region metres.
import { plan } from '../../planning/plan.mjs';
import { weld } from '../../planning/net.mjs';
import { survey } from '../../planning/survey.mjs';
import { Raster, nearest, resample, lengthOf, clamp } from '../../planning/geo.mjs';
import {
  cutBlock,
  area as areaOf,
  inPoly,
  toSeg,
  mean,
  mixp,
  dist,
  sub,
  add,
  unit,
  left,
  clip,
} from '../../buildings/parcels.mjs';
import { read } from '../../buildings/lots.mjs';
import { fits } from '../raise.mjs';
import * as R from '../record.mjs';
import * as G from './region.mjs';
import { atan2, hypot, sin } from '../core/sums.mjs';
const r2 = v => Math.round(v * 100) / 100;

// The ground of one window of the region, in the shape the planner expects. main: the street everything hangs off, in
// region metres.
export function site(id, at, W, D, main, o = {}) {
  const [ox, oy] = at,
    loc = p => [p[0] - ox, p[1] - oy],
    g = { id, name: id, at, W, D, brookDepth: 2.2 },
    mid = [ox + W / 2, oy + D / 2],
    near = G.BROOK.d(...mid) < hypot(W, D) / 2 + 60;
  g.near = near;
  g.brook = near
    ? G.brook.map(loc).filter(p => hypot(p[0] - W / 2, p[1] - D / 2) < 2200)
    : [
        [-6000, -6000],
        [-6000, -5900],
      ];
  g.z = (x, y) => G.height(x + ox, y + oy);
  const F = o.from,
    fx = F && (ox - F.at[0]) / 2,
    fy = F && (oy - F.at[1]) / 2,
    same = F && Number.isInteger(fx) && Number.isInteger(fy);
  g.h = new Raster(W, D, 2).fill(
    same
      ? (x, y) => {
          const i = x / 2 + fx,
            j = y / 2 + fy;
          return i >= 0 && j >= 0 && i < F.h.nx && j < F.h.ny ? F.h.a[j * F.h.nx + i] : g.z(x, y);
        }
      : g.z,
  );
  /* from: a window already read, whose heights are taken where the two overlap */ g.soft = g.h.blur(16);
  g.broad = g.h.blur(44);
  g.brookDist = new Raster(W, D, 4).fill((x, y) => (near ? G.BROOK.d(x + ox, y + oy) : 9e3));
  g.woods = (x, y) => G.woods(x + ox, y + oy);
  g.road = main.map(loc);
  const c = loc(o.centre || mid),
    a = nearest(g.road, ...c);
  g.anchor = [a.x, a.y];
  g.landmark = loc(o.church || o.centre || mid);
  g.goals = [];
  g.trails = (o.trails || []).map(t => t.map(loc));
  g.area = o.area && o.area.map(loc);
  return g;
}
// Loose lines to junctions and streets. Each line: { pts, cls, w, walk, tag?, join? }, roads first.
const join = lines =>
  weld(
    lines.map(l => ({ join: l.cls === 'road' ? 0 : 9, ...l })),
    { merge: 6, stub: 20 },
  );

// The record's streets as the network the planner's tools read. A street may meet another part way along: they then
// share a point.
const key = p => Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50);
export function netOf(w, place) {
  const [ox, oy] = w.places[place].at,
    S = Object.values(w.streets).filter(
      s => s.place === place && s.gone == null && !s.far,
    ) /* far: a lane out in the country, beyond the land surveyed round the place */,
    uses = new Map(),
    nodes = [],
    id = new Map(),
    edges = [],
    node = p => {
      const k = key(p);
      if (!id.has(k)) {
        id.set(k, nodes.length);
        nodes.push([p[0] - ox, p[1] - oy]);
        nodes.at(-1).z = p[2];
      }
      return id.get(k);
    };
  for (const s of S)
    s.pts.forEach((p, i) => {
      const k = key(p);
      uses.set(k, (uses.get(k) || 0) + (i === 0 || i === s.pts.length - 1 ? 2 : 1));
    });
  for (const s of S) {
    let from = 0;
    for (let i = 1; i < s.pts.length; i++) {
      if (i < s.pts.length - 1 && uses.get(key(s.pts[i])) < 2) continue;
      const part = s.pts.slice(from, i + 1),
        pts = part.map(p => {
          const q = [p[0] - ox, p[1] - oy];
          q.z = p[2];
          return q;
        });
      edges.push({
        id: s.id,
        a: node(part[0]),
        b: node(part.at(-1)),
        pts,
        cls: s.cls,
        w: s.w,
        walk: s.walk,
        row: s.w + 2 * s.walk,
        len: lengthOf(pts),
        surface: s.surface,
        cul: s.cul,
        age: edges.length,
        ...(s.bridge ? { bridge: s.bridge } : {}),
      });
      from = i;
    }
  }
  const degree = new Map();
  for (const e of edges) for (const n of [e.a, e.b]) degree.set(n, (degree.get(n) || 0) + 1);
  return { nodes, edges, degree, turns: [] };
}

// River and brook margins as polygons nobody may build on.
export function banks(g, r0 = 10) {
  const o = [],
    [ox, oy] = g.at,
    R0 = hypot(g.W, g.D) / 2 + 160,
    c = [ox + g.W / 2, oy + g.D / 2];
  for (const [L, r] of [
    [G.river, G.HALF + r0],
    [G.brook, 9],
  ]) {
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const N = run.map((p, i) => left(unit(sub(run[Math.min(run.length - 1, i + 1)], run[Math.max(0, i - 1)])))),
          a = run.map((p, i) => add(p, N[i], -r)),
          b = run.map((p, i) => add(p, N[i], r));
        o.push([...a, ...b.reverse()].map(p => [p[0] - ox, p[1] - oy]));
      }
      run = [];
    };
    for (const p of resample(L, 30)) dist(p, c) < R0 ? run.push(p) : flush();
    flush();
  }
  return o;
}

// Which street a piece of boundary belongs to: the one whose edge runs through it. The survey labels a boundary shared
// by two streets with either. The round end of a street that stops is nobody's frontage.
function frontage(net, m, d) {
  let b = null,
    bd = 1.2;
  for (const e of net.edges) {
    const n = nearest(e.pts, ...m),
      q = Math.abs(n.d - e.row / 2);
    if (q < bd) {
      bd = q;
      b = [e, n];
    }
  }
  if (!b) return null;
  const [e, n] = b,
    start = n.i === 0 && n.t < 1e-6,
    end = n.i === e.pts.length - 2 && n.t > 1 - 1e-6,
    node = start ? e.a : end ? e.b : -1;
  if (node >= 0 && (net.degree?.get(node) ?? 2) < 2 && Math.abs(n.tx * d[0] + n.ty * d[1]) < 0.9) return null;
  return e;
}
// Do two plots share ground? Any shape. A finger's width of overlap doesn't count.
export function overlaps(A, B, gap = 0.35) {
  const box = P =>
      P.reduce(
        (b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])],
        [1e9, 1e9, -1e9, -1e9],
      ),
    a = box(A),
    b = box(B);
  if (a[0] > b[2] - gap || b[0] > a[2] - gap || a[1] > b[3] - gap || b[1] > a[3] - gap) return false;
  const deep = (P, q) => inPoly(P, q) && P.every((p, i) => toSeg(q, p, P[(i + 1) % P.length]) > gap);
  for (const [P, Q] of [
    [A, B],
    [B, A],
  ]) {
    const m = mean(P);
    if (inPoly(P, m) && deep(Q, m)) return true;
    /* the middle of a bent shape may lie outside it */ for (let i = 0; i < P.length; i++) {
      const p = P[i],
        q = P[(i + 1) % P.length],
        n = Math.max(1, Math.ceil(dist(p, q)));
      for (let k = 0; k < n; k++) if (deep(Q, mixp(p, q, k / n))) return true;
    }
  }
  return false;
}

// Does a plot reach on to a street? A few centimetres don't count.
export const onStreet = (net, P) => {
  const m = mean(P),
    q = P.map(p => mixp(p, m, Math.min(0.9, 0.5 / (dist(p, m) || 1)))),
    pts = q.flatMap((a, i) => {
      const b = q[(i + 1) % q.length],
        n = Math.max(1, Math.ceil(dist(a, b) / 2));
      return Array.from({ length: n }, (_, k) => mixp(a, b, k / n));
    });
  return net.edges.some(e => pts.some(p => nearest(e.pts, ...p).d < e.row / 2 - 0.1));
};

// Land between the streets, inside `area` and clear of every polygon in `keep`. Each block: { poly, st: class of street
// per edge or null, on: street id per edge, holes }.
export function blocks(g, net, area, keep) {
  const H = { gully: 0, reserves: keep.map(polygon => ({ polygon })) },
    faces = survey(g, H, net, { area, circles: [] }, [], null),
    o = [];
  for (const f of faces) {
    if (f.kind !== 'land' || f.area < 150) continue;
    const on = h => {
        if (h.other !== 'street' || h.edge.isolated) return null;
        const e = frontage(net, mixp(h.a, h.b, 0.5), unit(sub(h.b, h.a)));
        return e && !e.bridge && e.cls !== 'steps' && e.cls !== 'path' ? e : null;
      },
      E = f.ring.map(on);
    if (!E.some(Boolean)) continue;
    o.push({
      poly: f.ring.map(h => [h.a[0], h.a[1]]),
      st: E.map(e => (e ? e.cls : null)),
      on: E.map(e => (e ? e.id : null)),
      holes: f.holes.map(r => r.map(h => [h.a[0], h.a[1]])),
      area: f.area,
    });
  }
  return o;
}
const within = (B, a, b, tol = 0.25) => {
  const n = Math.ceil(dist(a, b) / 2);
  for (let i = 0; i <= n; i++) {
    const q = mixp(a, b, i / n);
    if (B.holes.some(h => inPoly(h, q))) return false;
    if (!inPoly(B.poly, q) && !B.poly.some((p, j) => toSeg(q, p, B.poly[(j + 1) % B.poly.length]) < tol)) return false;
  }
  return true;
};
export const meets = (A, B, gap = 0) => {
  for (const [P, Q] of [
    [A, B],
    [B, A],
  ])
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length],
        n = left(unit(sub(b, a)));
      if (Q.every(q => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1] <= gap)) return false;
    }
  return true;
}; // two shapes with only outward corners, counter-clockwise

// Room for something big: the rectangle nearest `want` that faces a street and lies wholly inside one block. sizes:
// [[W, D], ...], best first.
export function seat(g, B, want, sizes, taken = [], o = {}) {
  let best = null;
  for (const b of B)
    for (const run of read(b.poly, b.st))
      for (const l of run.legs) {
        const S = [0];
        for (let i = 1; i < l.length; i++) S.push(S[i - 1] + dist(l[i], l[i - 1]));
        const L = S.at(-1),
          at = s => {
            let i = 1;
            while (i < l.length - 1 && S[i] < s) i++;
            return mixp(l[i - 1], l[i], clamp((s - S[i - 1]) / (S[i] - S[i - 1] || 1)));
          };
        sizes.forEach(([W, D], k) => {
          for (let s = 0; s + W <= L + 0.01; s += 3) {
            const a = at(s),
              e = at(s + W),
              d = unit(sub(e, a)),
              n = left(d);
            if (dist(a, e) < W - 0.4) continue;
            let bow = 0;
            l.forEach((p, i) => {
              if (S[i] > s && S[i] < s + W) bow = Math.max(bow, (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]);
            });
            if (bow > 2) continue;
            const p = add(a, n, bow + 0.05),
              q = add(p, d, W),
              Q = [p, q, add(q, n, D), add(p, n, D)],
              m = mean(Q);
            let score =
              dist(m, want) +
              k * (o.shrink ?? 14) +
              (o.turn == null ? 0 : 420 * Math.max(0, Math.abs(sin(atan2(d[1], d[0]) - o.turn)) - 0.12));
            /* turn: which way its front should run */ if (best && score >= best.score) continue;
            const z = Q.map(v => g.h.at(...v));
            score += Math.max(0, Math.max(...z) - Math.min(...z) - 1.5) * (o.steep ?? 14);
            if (
              (best && score >= best.score) ||
              taken.some(t => meets(t, Q, 0.3)) ||
              !Q.every((v, i) => within(b, v, Q[(i + 1) % 4], i ? 0.2 : 2.2))
            )
              continue;
            best = { Q, score, on: nearestStreet(b, mixp(p, q, 0.5)) };
          }
        });
      }
  return best;
}
const nearestStreet = (b, m) => {
  let d = 1e9,
    on = null;
  b.poly.forEach((p, i) => {
    if (b.on[i] == null) return;
    const e = toSeg(m, p, b.poly[(i + 1) % b.poly.length]);
    if (e < d) {
      d = e;
      on = b.on[i];
    }
  });
  return on;
};

// What a 1904 plot looks like. w: widths, deep: most depth, need: least. The kits stretch by about a quarter either
// way, so these keep inside that.
export const USES = {
  shop: { w: [8.6, 11.6], deep: 27, need: 18.6 },
  inn: { w: [15, 21], deep: 31, need: 21.5 },
  cottage: { w: [11, 14.4], deep: 29, need: 20 },
  villa: { w: [16, 21.5], deep: 35, need: 23 },
  terrace: { w: [20, 29], deep: 28, need: 19.4 },
};
const least = d => (d >= 20 ? 'cottage' : d >= 18.6 ? 'shop' : null);
// Blocks to plots. zone(m, cls, r): what a side of a block is for. Returns [{ poly, street, use, on, next }] with
// straight fences and no overlaps.
export function cutPlots(g, B, zone, salt = 0) {
  const o = [],
    good = L =>
      L.reduce((s, l) => {
        const A = areaOf(l.poly);
        return s + (A > 185 && l.street.some(Boolean) && (l.kind !== 'row' || l.D >= 18.6) ? A : 0);
      }, 0);
  B.forEach((b, i) => {
    const m = mean(b.poly),
      id = salt + 1 + (((Math.round(m[0]) * 31 + Math.round(m[1]) * 17) >>> 0) % 9973),
      slice = c =>
        cutBlock(c, id, {
          uses: USES,
          zone,
          least,
          corner: (a, c, r) =>
            a === 'terrace' || c === 'terrace'
              ? r() < 0.5
                ? 'shop'
                : 'cottage'
              : a === 'shop' || c === 'shop'
                ? r() < 0.5
                  ? 'inn'
                  : 'shop'
                : a,
          height: (x, y) => g.h.at(clamp(x, 0, g.W), clamp(y, 0, g.D)),
        }).lots;
    let lots = slice(b);
    // A block too shallow for plots back to back gets one row that runs right through: try turning each street away in
    // turn.
    const sides = [...new Set(b.on.filter(v => v != null))];
    if (sides.length > 1 && good(lots) < 0.5 * b.area && b.area < 16000) {
      let best = good(lots) * 1.15 + 1;
      for (const away of [
        ...sides.map(s => [s]),
        ...(sides.length > 2 ? sides.map(s => sides.filter(q => q !== s)) : []),
      ]) {
        const c = { ...b, st: b.st.map((s, k) => (away.includes(b.on[k]) ? null : s)) };
        if (!c.st.some(Boolean)) continue;
        const L = slice(c),
          v = good(L);
        if (v > best) {
          best = v;
          lots = L;
        }
      }
    }
    lots.sort((p, q) => areaOf(q.poly) - areaOf(p.poly));
    lots = lots.filter((l, k) => !lots.slice(0, k).some(q => !q.out && overlaps(l.poly, q.poly) && (l.out = 1)));
    for (const l of lots) {
      l.poly = l.poly.map(p => [r2(p[0]), r2(p[1])]);
      /* as the record will have it, so what fits now fits then */ if (areaOf(l.poly) < 120 || !l.street.some(Boolean))
        continue;
      const face = l.poly
          .map((p, k) => [p, l.poly[(k + 1) % l.poly.length]])
          .filter((_, k) => l.street[k])
          .sort((p, q) => dist(...q) - dist(...p))[0],
        on = nearestStreet(b, mixp(...face, 0.5));
      o.push({
        poly: l.poly,
        street: l.street,
        use: l.use,
        kind: l.kind,
        on,
        next: l.next || [false, false],
        mid: mean(l.poly),
        front: mixp(...face, 0.5),
      }); /* front: the middle of the longest side on a street, which on a corner tells which street it is */
    }
  });
  return o;
}

// Street heights: near the ground, but smooth enough for a loaded cart. A node or street that already has a height
// keeps it.
export function gradeStreets(g, net, follow = 0.12) {
  const hz = p => (p[0] >= 0 && p[1] >= 0 && p[0] <= g.W && p[1] <= g.D ? g.h.at(...p) : g.z(...p)),
    at = net.nodes.map(() => []),
    fix = net.nodes.map(p => p.z != null),
    Z = net.nodes.map(p => p.z ?? hz(p)),
    n0 = Z.slice(),
    E = net.edges.map(e => ({
      e,
      fixed: e.pts.every(p => p.z != null),
      n: e.pts.map(hz),
      z: e.pts.map(p => p.z ?? hz(p)),
      l: e.pts.map((p, i) => (i ? dist(p, e.pts[i - 1]) : 0)),
    }));
  for (const q of E)
    if (q.e.bridge) {
      const up = q.e.bridge.deck;
      for (const n of [q.e.a, q.e.b])
        if (!fix[n]) {
          fix[n] = true;
          Z[n] = Math.max(Z[n], up);
        }
    }
  E.forEach(q => {
    at[q.e.a].push([q, 1]);
    at[q.e.b].push([q, q.z.length - 2]);
  });
  for (let k = 0; k < 260; k++) {
    for (const q of E) {
      if (q.fixed) continue;
      const { z, n, l } = q,
        a = q.e.bridge ? 0 : follow;
      z[0] = Z[q.e.a];
      z[z.length - 1] = Z[q.e.b];
      for (let i = 1; i < z.length - 1; i++)
        z[i] = n[i] * a + ((1 - a) * (z[i - 1] * l[i + 1] + z[i + 1] * l[i])) / (l[i] + l[i + 1] || 1);
    }
    Z.forEach((_, i) => {
      if (!fix[i] && at[i].length)
        Z[i] = n0[i] * follow + ((1 - follow) * at[i].reduce((s, [q, j]) => s + q.z[j], 0)) / at[i].length;
    });
  }
  for (const q of E) {
    if (!q.fixed) {
      q.z[0] = Z[q.e.a];
      q.z[q.z.length - 1] = Z[q.e.b];
      q.e.pts.forEach((p, i) => (p.z = r2(q.z[i])));
    }
  }
  net.nodes.forEach((p, i) => (p.z = r2(Z[i])));
  return net;
}
// How high the street beside a point is.
export const streetZ = (net, p) => {
  let b = { d: 1e9 };
  for (const e of net.edges) {
    if (e.bridge) continue;
    const n = nearest(e.pts, ...p);
    if (n.d < b.d) {
      const u = e.pts[n.i].z,
        v = e.pts[n.i + 1].z;
      b = { d: n.d, z: u + (v - u) * n.t, e };
    }
  }
  return b;
};
const floorOf = (net, Q) => {
  const z = [0.08, 0.3, 0.5, 0.7, 0.92].map(t => streetZ(net, mixp(Q[0], Q[1], t)).z),
    m = z.reduce((a, b) => a + b, 0) / z.length;
  return r2(Math.max(m, Math.max(...z) - 0.45) + 0.08);
};

// A street that ends in the open stops soon after the last of these plots. Changes the net's streets in place. Roads
// are left alone.
export function stopShort(net, polys, deg, loose = e => e.cls !== 'road') {
  if (!deg) {
    deg = new Map();
    for (const e of net.edges) for (const n of [e.a, e.b]) deg.set(n, (deg.get(n) || 0) + 1);
  }
  for (const e of net.edges) {
    if (!loose(e)) continue;
    for (const end of ['a', 'b']) {
      if (deg.get(e[end]) > 1) continue;
      const p = resample(end === 'a' ? e.pts.slice().reverse() : e.pts, 2);
      let last = 0;
      for (const Q of polys)
        Q.forEach((a, i) => {
          for (const q of [a, mixp(a, Q[(i + 1) % Q.length], 0.5)]) {
            const n = nearest(p, ...q);
            if (n.d < e.row / 2 + 1.5) last = Math.max(last, n.i + 1);
          }
        });
      const keep = Math.max(6, last + 4);
      if (keep >= p.length - 2) continue;
      const cut = p.slice(0, keep + 1);
      if (end === 'a' ? e.pts.at(-1).z != null : e.pts[0].z != null)
        cut[0].z = (end === 'a' ? e.pts.at(-1) : e.pts[0]).z;
      e.pts = end === 'a' ? cut.reverse() : cut;
      net.nodes[e[end]] = (end === 'a' ? e.pts[0] : e.pts.at(-1)).slice();
    }
  }
}
// Do two plots stand side by side on one street? street: flags per edge.
export const beside = (a, b) => {
  const ends = q => q.poly.flatMap((p, i) => (q.street[i] ? [p, q.poly[(i + 1) % q.poly.length]] : [])),
    E = ends(b);
  return a.on === b.on && ends(a).some(p => E.some(q => dist(p, q) < 0.9));
};
// The line to the Outside. It runs straight through the station's plot where its kit has the rails, a wagon's length or
// two beyond on the blind side if there is room, and joins the region's line to the east.
// Q: the station's rectangle, street side first; inset: how far the running line lies from the back; clear(p): is this
// spot free? All in the place's frame; rail: G.RAIL in that frame.
export function railThrough(Q, inset, rail, clear) {
  const [p, q] = Q,
    d = unit(sub(q, p)),
    n = left(d),
    D = dist(q, Q[2]),
    W = dist(p, q),
    at = s => add(add(p, d, s), n, D - inset),
    end = rail.at(-1),
    out = dist(at(W), end) < dist(at(0), end) ? 1 : -1,
    near_ = out > 0 ? W : 0,
    blind = out > 0 ? 0 : W;
  let k = 0;
  while (k < 42 && clear(at(blind - out * (k + 7)))) k += 2;
  const a = at(blind - out * k),
    b = at(near_ + out * 25),
    c = at(near_ + out * 75),
    far = rail.filter(v => (v[0] - c[0]) * d[0] * out + (v[1] - c[1]) * d[1] * out > 160);
  return G.curve([a, b, b, c, ...far], 3);
}
// The railway's own strip of land, in pieces.
export function trackStrips(L) {
  return L.slice(1).map((b, i) => {
    const a = L[i],
      n = left(unit(sub(b, a)));
    return [add(a, n, -4), add(b, n, -4), add(b, n, 4), add(a, n, 4)];
  });
}

// Put a plot in the record. q: { poly, street, use, on } in the place's frame. The floor is fixed now, so a house built
// in ten years stands where the survey said.
export function addPlot(w, place, net, q) {
  const [ox, oy] = w.places[place].at,
    i = q.street.findIndex((s, k) => s && !q.street[(k + q.street.length - 1) % q.street.length]),
    k = i < 0 ? 0 : i,
    poly = [...q.poly.slice(k), ...q.poly.slice(0, k)].map(p => [r2(p[0]), r2(p[1])]),
    street = [...q.street.slice(k), ...q.street.slice(0, k)].map(s => (s ? 1 : 0)),
    F =
      q.fit?.Q ||
      (() => {
        const n = street.findIndex(s => !s);
        return [poly[0], poly[n < 0 ? 1 : n]];
      })();
  return R.addPlot(w, {
    place,
    poly: poly.map(p => [r2(p[0] + ox), r2(p[1] + oy)]),
    street,
    use: q.use,
    on: q.on,
    floor: q.floor ?? floorOf(net, F),
    ...(q.join ? { join: q.join } : {}),
    ...(q.owner ? { owner: q.owner } : {}),
  });
}
// Put streets in the record. Points come no further apart than 9 m, each with its height.
export function addStreets(w, place, net, dress) {
  const [ox, oy] = w.places[place].at;
  for (const e of net.edges) {
    const s = R.addStreet(w, {
      place,
      cls: e.cls,
      w: e.w,
      walk: e.walk,
      pts: e.pts.map(p => [r2(p[0] + ox), r2(p[1] + oy), p.z]),
      ...dress(e),
      ...(e.cul ? { cul: true } : {}),
      ...(e.bridge ? { bridge: e.bridge } : {}),
    });
    e.id = s.id;
  }
  return net;
}
export const spaced = p => {
  const o = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const n = Math.ceil(dist(p[i], p[i - 1]) / 9);
    for (let k = 1; k <= n; k++) o.push(k === n ? p[i] : mixp(p[i - 1], p[i], k / n));
  }
  return o;
};
export { join, clip, areaOf, plan };
