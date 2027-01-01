// Decide what happens to the ground: leave it, slope it, wall it, step it,
// move or tilt the street, or leave a plot unbuilt. Streets first, because
// their walls need public land before any plot is cut. Plots second.
import { Raster, cross, dist, inPoly, lengthOf, nearest, resample, simplify, clamp, lerp } from './geo.mjs';
import { centreline, clearance } from './routes.mjs';
import { drive, stations, solve } from './levels.mjs';
import { LOOK, Streets, section, runs, thickness } from './sections.mjs';
import { barriers, flood } from './flood.mjs';
import { choose, tallest, RATES } from './techniques.mjs';

const SPREAD = 0.3; // paving to wall face
const half = e => e.w / 2 + e.walk + SPREAD;
const grounds = new WeakMap();
export const fine = g => {
  if (!grounds.has(g))
    grounds.set(
      g,
      new Raster(g.W, g.D, 1).fill((x, y) => g.h.at(x, y)),
    );
  return grounds.get(g);
};
const normal = (p, i, loop) => {
  const n = p.length,
    a = loop && i === 0 ? p[n - 2] : p[Math.max(0, i - 1)],
    b = loop && i === n - 1 ? p[1] : p[Math.min(n - 1, i + 1)],
    d = dist(a, b) || 1;
  return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
};

export function untouchable(g, H) {
  const space = clearance(H.reserves);
  return (x, y) => space([x, y]) <= 0 || nearestBrook(g, x, y) < (H.protectedRoutes ? H.gully - 0.6 : 0);
}
const nearestBrook = (g, x, y) => g.brookDist.at(x, y);
const turning = (net, H) =>
  net.edges.flatMap((e, i) => {
    if (!e.cul || H.style === 'amsel') return [];
    const id = net.degree.get(e.b) === 1 ? e.b : net.degree.get(e.a) === 1 ? e.a : -1;
    return id < 0 ? [] : [{ edge: i, node: id, p: net.nodes[id], r: 8.5 }];
  });
// A street that simply stops still has an end to hold up.
const tips = (net, turns) =>
  net.edges.flatMap((e, edge) =>
    !drive(e) || e.bridge || e.cls === 'road'
      ? []
      : [e.a, e.b].flatMap(node =>
          net.degree.get(node) > 1 || turns.some(t => t.node === node)
            ? []
            : [{ edge, node, p: net.nodes[node], r: half(e), tip: true }],
        ),
  );

// ---- Streets ---------------------------------------------------------------
function outline(net, g, H, only) {
  const G = fine(g),
    keep = untouchable(g, H),
    turns = turning(net, H);
  const items = net.edges.flatMap((e, id) =>
    drive(e) && !e.bridge ? resample(e.pts, 1.5).map(p => ({ id, p, r: half(e) })) : [],
  );
  // Feet still need a way through. Paths and steps open a gap in any wall.
  const feet = [...net.edges.filter(e => !drive(e)).map(e => e.pts), ...(net.foot || [])].flatMap(p =>
    resample(p, 1.5),
  );
  const near = new Streets([
    ...items,
    ...turns.flatMap(t =>
      Array.from({ length: 30 }, (_, i) => ({
        id: t.edge,
        p: [t.p[0] + (t.r - 1) * Math.cos((i * Math.PI) / 15), t.p[1] + (t.r - 1) * Math.sin((i * Math.PI) / 15)],
        r: 1,
      })),
    ),
  ]);
  const sides = [];
  const look = (p, n, edge, extra) => {
    const st = { p, n, G: [], block: Infinity, why: null, allow: H.bankReach + (extra?.spare || 0), z: 0 };
    for (let k = 0; k <= LOOK; k++) {
      const x = p[0] + n[0] * k,
        y = p[1] + n[1] * k;
      st.G.push(G.at(x, y));
      if (st.block < Infinity) continue;
      if (k && near.gap(x, y, edge) < 0.2) {
        st.block = k;
        st.why = 'another street stands there';
      } else if (keep(x, y)) {
        st.block = k;
        st.why = 'protected ground';
      } else if (!inPoly(H.area, x, y)) {
        st.block = Math.max(k, 0.7);
        st.why = 'the edge of the plan';
      }
    }
    const foot = feet.some(q => dist(p, q) < 2.6);
    st.mouth = near.gap(...p, edge) < 1.4 || foot;
    // Beside the other street rather than across it, as on the outside of a bend.
    st.beside = !foot && near.gap(p[0] + n[0] * 0.8, p[1] + n[1] * 0.8, edge) > 0.3;
    // Nobody will be sold ground this steep, so a bank may use more of it.
    const m = [p[0] + n[0] * 9, p[1] + n[1] * 9];
    if (Math.hypot(...g.broad.grad(...m, 12)) > H.steep) {
      st.open = true;
      st.allow += 8;
    }
    return st;
  };
  net.edges.forEach((e, edge) => {
    if (!drive(e) || e.bridge || e.cls === 'road' || (only && !only.has(edge))) return;
    const p = resample(e.pts, 2),
      r = half(e),
      spare = Math.max(0, e.row / 2 - r),
      loop = e.a === e.b;
    for (const sign of [1, -1])
      sides.push({
        edge,
        sign,
        r,
        loop: false,
        stations: p.map((c, i) => {
          const n = normal(p, i, loop).map(v => v * sign);
          return Object.assign(look([c[0] + n[0] * r, c[1] + n[1] * r], n, edge, { spare }), {
            t: i / (p.length - 1),
            c,
          });
        }),
      });
  });
  for (const t of [...turns, ...tips(net, turns)])
    if (!only || only.has(t.edge)) {
      const e = net.edges[t.edge],
        n = Math.max(12, Math.round(Math.PI * t.r));
      const q = t.tip && (e.a === t.node ? e.pts[1] : e.pts.at(-2)),
        out = t.tip && [t.p[0] - q[0], t.p[1] - q[1]].map(v => v / (dist(t.p, q) || 1));
      sides.push({
        edge: t.edge,
        sign: -1,
        r: t.r,
        loop: true,
        node: t.node,
        stations: Array.from({ length: n }, (_, i) => {
          const a = (2 * Math.PI * i) / n,
            d = [Math.cos(a), Math.sin(a)],
            p = [t.p[0] + d[0] * t.r, t.p[1] + d[1] * t.r];
          const st = look(p, d, t.edge, { spare: t.tip ? 0 : Math.max(0, 10 - t.r) });
          if (t.tip ? d[0] * out[0] + d[1] * out[1] < -0.12 : nearest(e.pts, ...p).d < half(e) + 1) {
            st.mouth = true;
            st.beside = false;
          }
          return Object.assign(st, { t: 0, c: t.p });
        }),
      });
    }
  // The rounded outside of a corner belongs to no one side. Kept in reserve
  // near protected ground, and walled only if a bank would run off it.
  for (const [node, degree] of net.degree) {
    if (degree < 2) continue;
    const p = net.nodes[node],
      on = net.edges.map((e, i) => [e, i]).filter(([e]) => e.a === node || e.b === node);
    if (on.some(([e]) => e.bridge || e.cls === 'road') || !on.some(([e]) => drive(e))) continue;
    if (
      !Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6).some(a =>
        [14, 24, 34].some(r => keep(p[0] + r * Math.cos(a), p[1] + r * Math.sin(a))),
      )
    )
      continue;
    const r = Math.max(...on.filter(([e]) => drive(e)).map(([e]) => half(e))),
      n = Math.round(Math.PI * r);
    sides.push({
      edge: on.find(([e]) => drive(e))[1],
      node,
      loop: true,
      round: true,
      sign: -1,
      r,
      edges: on.map(q => q[1]),
      stations: Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n,
          d = [Math.cos(a), Math.sin(a)],
          q = [p[0] + d[0] * r, p[1] + d[1] * r],
          st = look(q, d, -1);
        const beside = near.gap(q[0] + d[0] * 0.8, q[1] + d[1] * 0.8) > 0.6 && !feet.some(f => dist(q, f) < 2.6);
        return Object.assign(st, { t: 0, c: p, mouth: true, beside });
      }),
    });
  }
  wings(net, g, H, sides);
  return sides;
}
// Leave the first few metres off a bridge to its abutment.
function wings(net, g, H, sides) {
  for (const s of sides) for (const st of s.stations) st.wing = false;
  for (const e of net.edges)
    if (e.bridge)
      for (const [id, z] of [
        [e.a, e.bridge.z0],
        [e.b, e.bridge.z1],
      ]) {
        const lift = Math.max(0, z - g.h.at(...net.nodes[id])),
          wing = clamp(lift / H.fillSlope + 1, 3, 9);
        (e.bridge.wings ||= {})[id] ??= wing;
        for (const s of sides)
          for (const st of s.stations)
            if (
              !s.loop &&
              [net.edges[s.edge].a, net.edges[s.edge].b].includes(id) &&
              dist(st.c, net.nodes[id]) < e.bridge.wings[id] + 0.5
            )
              st.wing = true;
      }
}
const heightAt = (q, t) => {
  const k = t * (q.z.length - 1),
    i = Math.min(q.z.length - 2, k | 0);
  return lerp(q.z[i], q.z[i + 1], k - i);
};
function assess(sides, L, z, H) {
  const cost = new Float64Array(L.E.length),
    worst = new Float64Array(L.E.length);
  for (const s of sides)
    for (const st of s.stations) {
      st.z = s.loop ? z[s.node] : heightAt(L.E[s.edge], st.t);
      st.cut = section(st, H);
      if (st.mouth) continue;
      cost[s.edge] += st.cut.cost * 2;
      worst[s.edge] = Math.max(worst[s.edge], st.cut.full || st.cut.h);
    }
  return { cost, worst };
}
const steepness = (L, limit) =>
  L.E.map(q => {
    let s = 0;
    if (q.ids && q.e.cls !== 'road')
      for (let i = 1; i < q.p.length; i++) {
        const l = dist(q.p[i - 1], q.p[i]) || 1;
        s += RATES.steepness * l * Math.max(0, Math.abs(q.z[i] - q.z[i - 1]) / l - limit);
      }
    return s;
  });

// Compare the wanted line with ones that hug the ground more closely, only
// where the works are dear. Keep the cheapest whole network seen.
function level(net, g, H, sides, L) {
  const n = net.edges.length,
    limit = Array(n).fill(H.maxGrade),
    follow = net.edges.map(e => (e.cls === 'road' ? 0.3 : H.follow));
  let best = null;
  for (let round = 0; round <= H.reprofile; round++) {
    const S = solve(L, { limit, follow, approach: H.approachGrade }),
      { cost, worst } = assess(sides, L, S.z, H),
      climb = steepness(L, H.maxGrade);
    const total = cost.reduce((a, b) => a + b, 0) + climb.reduce((a, b) => a + b, 0);
    if (round === 0) S.first = total;
    if (!best || total < best.total)
      best = {
        ...S,
        total,
        limit: limit.slice(),
        follow: follow.slice(),
        levels: L.E.map(q => q.z.slice()),
        first: best?.first ?? S.first,
        round,
      };
    let any = false;
    net.edges.forEach((e, i) => {
      if (!drive(e) || e.bridge || e.cls === 'road') return;
      if (cost[i] / Math.max(20, e.len) < 9 && worst[i] < H.wallMax) return;
      if (limit[i] >= H.steepest && follow[i] >= 0.6) return;
      limit[i] = Math.min(H.steepest, limit[i] * 1.22);
      follow[i] = Math.min(0.6, follow[i] * 1.7);
      any = true;
    });
    if (!any) break;
  }
  L.E.forEach((q, i) => {
    q.z = best.levels[i];
  });
  return best;
}

// Slide the middle of a street sideways when that saves enough earth and wall.
function realign(net, g, H, L, best) {
  const moved = [];
  if (!(H.realign > 0)) return moved;
  const space = clearance(H.reserves),
    G = fine(g);
  net.edges.forEach((e, i) => {
    if (!drive(e) || e.bridge || e.cls === 'road' || e.a === e.b || e.len < 44 || e.detour) return;
    const q = L.E[i],
      za = q.z[0],
      zb = q.z.at(-1),
      A = best.follow[i];
    const price = pts => {
      const p = resample(pts, 4),
        n = p.map(v => G.at(...v)),
        z = n.slice();
      z[0] = za;
      z[z.length - 1] = zb;
      for (let k = 0; k < 60; k++)
        for (let j = 1; j < z.length - 1; j++) z[j] = A * n[j] + ((1 - A) * (z[j - 1] + z[j + 1])) / 2;
      let c = 0;
      for (let j = 1; j < p.length - 1; j++) {
        const m = normal(p, j),
          l = 4;
        c +=
          RATES.steepness * l * Math.max(0, Math.abs(z[j] - z[j - 1]) / (dist(p[j], p[j - 1]) || 1) - H.maxGrade) +
          l * 2;
        for (const s of [1, -1]) {
          const r = half(e),
            x = p[j][0] + m[0] * s * r,
            y = p[j][1] + m[1] * s * r;
          c +=
            l *
            section(
              {
                G: Array.from({ length: LOOK + 1 }, (_, k) => G.at(x + m[0] * s * k, y + m[1] * s * k)),
                z: z[j],
                allow: H.bankReach,
                block: Infinity,
              },
              H,
            ).cost;
        }
      }
      return c;
    };
    const base = resample(e.pts, 4),
      now = price(base);
    if (now / e.len < 7) return;
    let pick = null,
      score = now * 0.85 - 20;
    for (let d = -H.realign; d <= H.realign; d += H.realign / 3) {
      if (Math.abs(d) < 0.5 || Math.abs(d) > e.len * 0.12) continue;
      const pts = base.map((p, j) => {
        const t = j / (base.length - 1),
          b = 16 * t * t * (1 - t) * (1 - t) * d,
          m = normal(base, j);
        return [p[0] + m[0] * b, p[1] + m[1] * b];
      });
      const cost = price(pts);
      if (cost < score) {
        const m = e.row / 2 + 1.5,
          ok = pts.every(
            p =>
              inPoly(H.area, ...p) && space(p) > m && (!H.protectedRoutes || g.brookDist.at(...p) > H.gully + m + 0.5),
          );
        // Never closer to another street than before, unless a plot still fits between.
        const clear =
          ok &&
          net.edges.every(
            (f, j) =>
              j === i ||
              pts.every((p, k) => {
                const gap = nearest(f.pts, ...p).d;
                return gap >= (e.row + f.row) / 2 + 18 || gap >= nearest(f.pts, ...base[k]).d - 0.05;
              }),
          );
        if (clear) {
          score = cost;
          pick = { pts, d, cost };
        }
      }
    }
    if (!pick) return;
    const old = { pts: e.pts, spans: e.spans, len: e.len };
    e.pts = pick.pts;
    e.len = lengthOf(e.pts);
    if (old.spans) {
      delete e.spans;
      centreline(e);
      const m = e.row / 2;
      if (
        !resample(e.pts, 0.75).every(
          p => space(p) > m + 0.6 && (!H.protectedRoutes || nearest(g.brook, ...p).d > H.gully + m + 0.6),
        )
      ) {
        Object.assign(e, old);
        return;
      }
    }
    e.shifted = { by: pick.d, before: now, after: pick.cost, was: old.pts };
    moved.push(i);
  });
  return moved;
}

// A wall line stands clear of the paving. Offsets that fold back on the
// inside of a bend are dropped.
function wallLine(side, run, offset) {
  const out = [],
    ids = [];
  for (const i of run.ids) {
    const s = side.stations[i],
      q = [s.p[0] + s.n[0] * offset, s.p[1] + s.n[1] * offset];
    if (s.corner && out.length) {
      const m = s.corner.map((v, k) => s.p[k] + v * offset);
      if (dist(m, out.at(-1)) > 0.3) {
        out.push(m);
        ids.push(i);
      }
    }
    const a = out.at(-1);
    if (a && s.tangent === undefined) {
      const c = side.stations[ids.at(-1)],
        t = [s.p[0] - c.p[0], s.p[1] - c.p[1]];
      if ((q[0] - a[0]) * t[0] + (q[1] - a[1]) * t[1] < 0.05) continue;
    }
    if (a && dist(a, q) < 0.3) continue;
    // Round the outside of a sharp kink rather than cutting across it.
    const o = side.stations[ids.at(-1)];
    if (a && !s.corner && dist(a, q) > 4 && dist(o.c || o.p, s.c || s.p) < 3) {
      const c = s.c || s.p,
        r = dist(c, s.p) + offset,
        f = Math.atan2(o.n[1], o.n[0]);
      let turn = Math.atan2(s.n[1], s.n[0]) - f;
      turn -= 2 * Math.PI * Math.round(turn / 2 / Math.PI);
      const m = Math.ceil((Math.abs(turn) * r) / 2);
      for (let t = 1; t < m; t++) {
        const b = f + (turn * t) / m;
        out.push([c[0] + r * Math.cos(b), c[1] + r * Math.sin(b)]);
        ids.push(i);
      }
    }
    out.push(q);
    ids.push(i);
  }
  if (run.closed && out.length > 2) {
    out.push(out[0].slice());
    ids.push(ids[0]);
  }
  return { line: out, ids };
}
export function buildWalls(sides, H, owner) {
  const walls = [];
  for (const [k, side] of sides.entries())
    for (const run of runs(side, H)) {
      const S = side.stations,
        cuts = run.ids.map(i => S[i].cut),
        peak = cuts.reduce((a, b) => ((b.full || b.h) > (a.full || a.h) ? b : a));
      const reasons = {};
      for (const c of cuts) if (c.why && c.h > 0.4) reasons[c.why] = (reasons[c.why] || 0) + 1;
      const reason =
        Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0] || 'keeps the bank off neighbouring ground';
      const steps = cuts.filter(c => c.kind === 'terrace').length > cuts.length * 0.5,
        high = Math.max(...cuts.map(c => c.full || c.h));
      const room = Math.min(...run.ids.map(i => S[i].block)),
        tiers = steps && room > high + 2 ? 2 : 1;
      const type =
        choose(
          clamp(tiers === 2 ? high / 2 : high, 0.6, tallest({ year: H.year, allowed: H.wallTypes || undefined })),
          { year: H.year, allowed: H.wallTypes || undefined },
        )?.type || 'masonry';
      const base = thickness(type, tiers === 2 ? high / 2 : high),
        at = run.at ?? Math.min(1.1, 0.35 + base / 2);
      for (let tier = 0; tier < tiers; tier++) {
        const { line, ids } = wallLine(side, run, (side.offset ?? at) + tier * Math.max(1.6, high));
        if (line.length < 2) continue;
        const cap = ids.map(i => {
          const c = S[i].cut;
          return tiers === 2 ? high / 2 + 0.1 : c.kind === 'toe' && !S[i].tall ? c.cap : Infinity;
        });
        const wide = cap.map((_, i) => Math.max(...cap.slice(Math.max(0, i - 2), i + 3)));
        walls.push({
          ...owner(side, k),
          up: run.up,
          line,
          ids,
          cap: wide,
          closed: !!run.closed,
          side: k,
          sign: side.sign,
          reason,
          type,
          tier,
          tiers,
          saved: run.ids.reduce((s, i) => s + (S[i].cut.saved || 0) * 2, 0),
          over: cuts.some(c => c.over),
          guess: peak.full || peak.h,
        });
      }
    }
  return walls;
}

// Two walls that stop at the same street corner meet there.
function corners(walls, near) {
  const ends = walls.flatMap(w =>
    w.closed || w.tier
      ? []
      : [
          { w, at: 0 },
          { w, at: 1 },
        ],
  );
  const get = ({ w, at }) => (at ? [w.line.at(-1), w.line.at(-2)] : [w.line[0], w.line[1]]);
  const pairs = [],
    push = (e, m) =>
      e.at
        ? (e.w.line.push(m.slice()), e.w.cap.push(e.w.cap.at(-1)), e.w.ids.push(e.w.ids.at(-1)))
        : (e.w.line.unshift(m.slice()), e.w.cap.unshift(e.w.cap[0]), e.w.ids.unshift(e.w.ids[0]));
  for (let i = 0; i < ends.length; i++)
    for (let j = i + 1; j < ends.length; j++) {
      const d = dist(get(ends[i])[0], get(ends[j])[0]);
      if (d <= 11) pairs.push([ends[i], ends[j], d]);
    }
  pairs.sort((a, b) => a[2] - b[2]);
  for (const [a, b] of pairs) {
    if (
      a.w === b.w ||
      a.done ||
      b.done ||
      (a.w.up !== b.w.up && a.w.purpose === b.w.purpose) ||
      a.w.edge == null ||
      b.w.edge == null
    )
      continue;
    const [p, p1] = get(a),
      [q, q1] = get(b),
      d = dist(p, q);
    if (d > 11) continue;
    const u = [p[0] - p1[0], p[1] - p1[1]],
      v = [q[0] - q1[0], q[1] - q1[1]],
      k = u[0] * v[1] - u[1] * v[0];
    let m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (Math.abs(k) > 0.15 * Math.hypot(...u) * Math.hypot(...v)) {
      const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / k,
        x = [p[0] + u[0] * t, p[1] + u[1] * t];
      if (t > 0 && dist(x, p) < Math.min(9, 1.5 * d) && dist(x, q) < Math.min(9, 1.5 * d)) m = x;
    }
    if (d < 1.2) m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const clear =
      (d < 1.2 && near.gap(...m) > 0.05) ||
      [
        [p, m],
        [m, q],
      ].every(([r, s]) =>
        [0.0, 0.25, 0.5, 0.75, 1].every(t => near.gap(lerp(r[0], s[0], t), lerp(r[1], s[1], t)) > 0.15),
      );
    if (!clear) continue;
    for (const [e, id] of [
      [a, b],
      [b, a],
    ]) {
      e.done = true;
      // Ends that overlap are cut back to the meeting point, never folded over.
      const behind = () => {
        const [r, s] = get(e);
        return (m[0] - r[0]) * (r[0] - s[0]) + (m[1] - r[1]) * (r[1] - s[1]) < 0;
      };
      if (dist(get(e)[0], m) > 0.05 && !behind()) push(e, m);
      else e.w.line[e.at ? e.w.line.length - 1 : 0] = m.slice();
      (e.w.meets ||= {})[e.at ? 'end' : 'start'] = id.w;
    }
  }
  // An end that stops just short of another wall runs into it.
  for (const e of ends)
    if (!e.done) {
      const p = get(e)[0];
      let best = null;
      for (const w of walls)
        if (w !== e.w && w.edge != null && !w.tier) {
          const q = nearest(w.line, ...p);
          if (q.d < 2 && (!best || q.d < best.d)) best = { ...q, w };
        }
      if (!best) continue;
      const a = best.w.line[best.i],
        b = best.w.line[best.i + 1],
        m = [lerp(a[0], b[0], best.t), lerp(a[1], b[1], best.t)],
        k = best.d || 1,
        back = get(e)[1];
      if (near.gap(...m) < 0.05) continue;
      if ((m[0] - p[0]) * (p[0] - back[0]) + (m[1] - p[1]) * (p[1] - back[1]) < 0) {
        e.w.line[e.at ? e.w.line.length - 1 : 0] = m;
      } else push(e, [m[0] + ((m[0] - p[0]) / k) * 0.12, m[1] + ((m[1] - p[1]) / k) * 0.12]);
      (e.w.meets ||= {})[e.at ? 'end' : 'start'] = best.w;
    }
  for (const w of walls)
    for (let i = w.line.length - 1; i > 0; i--)
      if (w.line.length > 2 && dist(w.line[i], w.line[i - 1]) < 0.05) {
        const k = i === w.line.length - 1 ? i - 1 : i;
        w.line.splice(k, 1);
        w.cap.splice(k, 1);
        if (w.ids.length) w.ids.splice(k, 1);
      }
}

function abutments(net, g, H, sides) {
  const out = [],
    used = new Set();
  for (const [i, e] of net.edges.entries())
    if (e.bridge)
      for (const id of [e.a, e.b]) {
        const p = net.nodes[id],
          q = net.nodes[id === e.a ? e.b : e.a],
          d = dist(p, q),
          t = [(p[0] - q[0]) / d, (p[1] - q[1]) / d],
          n = [-t[1], t[0]];
        const r = e.row / 2 + SPREAD + 0.45,
          at = (u, v) => [p[0] + t[0] * u + n[0] * v, p[1] + t[1] * u + n[1] * v];
        // Kerbs ahead of the abutment belong to the deck.
        for (const s of sides)
          if (!s.loop)
            for (const st of s.stations)
              if (
                st.wing &&
                dist(st.c, p) < r &&
                (st.p[0] + st.n[0] * 0.75 - p[0]) * t[0] + (st.p[1] + st.n[1] * 0.75 - p[1]) * t[1] <= 0.15
              ) {
                st.mouth = true;
                st.beside = false;
              }
        // Each wing follows the edge of the street behind it, however it bends.
        const wingOf = sign => {
          const start = at(0.1, sign * r),
            options = sides
              .filter(s => !s.loop && [net.edges[s.edge].a, net.edges[s.edge].b].includes(id))
              .map(s => {
                const list = net.edges[s.edge].a === id ? s.stations : s.stations.toReversed();
                return list
                  .filter(q => q.wing && !q.mouth)
                  .map(st => ({ st, q: [st.p[0] + st.n[0] * 0.75, st.p[1] + st.n[1] * 0.75] }))
                  .filter(({ q }) => (q[0] - p[0]) * t[0] + (q[1] - p[1]) * t[1] > 0.15);
              })
              .filter(q => q.length)
              .sort((a, b) => dist(a[0].q, start) - dist(b[0].q, start));
          const best = options[0];
          if (best && dist(best[0].q, start) < r) {
            best.forEach(o => used.add(o.st));
            // Round the landing, whose paving bulges past a straight line between the two.
            const line = best.map(o => o.q),
              polar = q => [
                (q[0] - p[0]) * t[0] + (q[1] - p[1]) * t[1],
                sign * ((q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1]),
              ];
            const [u, v] = polar(line[0]),
              end = Math.atan2(u, v),
              bend = [];
            for (let a = 0.2; a < end - 0.1; a += 0.2)
              bend.push(at((r + 0.2) * Math.sin(a), sign * (r + 0.2) * Math.cos(a)));
            return [...bend, ...line];
          }
          return [
            at(0.6, sign * r),
            ...[at(1.5, sign * r), at(3, sign * r)].filter(q =>
              net.edges.every(
                f => f.bridge || !drive(f) || (f.a !== id && f.b !== id) || nearest(f.pts, ...q).d > half(f),
              ),
            ),
          ];
        };
        out.push({
          purpose: 'abutment',
          edge: i,
          node: id,
          up: false,
          line: [...wingOf(1).toReversed(), at(0.1, r), at(0.1, 0), at(0.1, -r), ...wingOf(-1)],
          ids: [],
          reason: 'carries the deck and holds the approach fill',
          type: choose(3, { year: H.year, allowed: H.wallTypes || undefined })?.type || 'masonry',
          tier: 0,
          tiers: 1,
          saved: 0,
          sign: 1,
        });
      }
  for (const w of out) w.cap = w.line.map(() => Infinity);
  // A street leaving at an angle keeps its own wall instead.
  for (const s of sides) for (const st of s.stations) st.wing &&= used.has(st);
  return out;
}

function stamp(net, g, H, L, z, form, who) {
  const G = fine(g),
    { nx, ny } = G,
    w = new Float32Array(form.length),
    sum = new Float32Array(form.length),
    close = new Float32Array(form.length).fill(Infinity);
  const near = (a, b, r, f) => {
    for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1]) - r)); y <= Math.min(ny - 1, Math.max(a[1], b[1]) + r); y++)
      for (
        let x = Math.max(0, Math.ceil(Math.min(a[0], b[0]) - r));
        x <= Math.min(nx - 1, Math.max(a[0], b[0]) + r);
        x++
      )
        f(x, y, y * nx + x);
  };
  for (const q of L.E) {
    if (!q.ids) continue;
    const e = q.e,
      r = half(e),
      last = q.p.length - 1,
      stop = [e.a, e.b].flatMap(id =>
        net.edges
          .filter(b => b.bridge && (b.a === id || b.b === id))
          .map(b => {
            const p = net.nodes[id],
              o = net.nodes[b.a === id ? b.b : b.a],
              d = dist(p, o);
            return [p, [(o[0] - p[0]) / d, (o[1] - p[1]) / d]];
          }),
      );
    for (let i = 1; i <= last; i++) {
      const a = q.p[i - 1],
        b = q.p[i],
        l2 = dist(a, b) ** 2 || 1;
      near(a, b, r, (x, y, k) => {
        const u = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l2;
        // The deck takes over at the abutment. No fill in front of it.
        if (
          stop.some(([p, v]) => (x - p[0]) * v[0] + (y - p[1]) * v[1] > -0.13 && Math.hypot(x - p[0], y - p[1]) < r + 6)
        )
          return;
        const t = clamp(u),
          d = Math.hypot(x - lerp(a[0], b[0], t), y - lerp(a[1], b[1], t));
        if (d > r) return;
        const v = 1 / (d + 0.4) ** 2;
        w[k] += v;
        sum[k] += v * (e.cls === 'road' ? G.a[k] : lerp(q.z[i - 1], q.z[i], t));
        if (d - r < close[k]) {
          close[k] = d - r;
          who[k] = q.edge;
        }
      });
    }
  }
  for (const t of turning(net, H))
    near(t.p, t.p, t.r, (x, y, k) => {
      if (Math.hypot(x - t.p[0], y - t.p[1]) > t.r) return;
      if (!w[k]) {
        w[k] = 1;
        sum[k] = z[t.node];
        who[k] = t.edge;
      }
    });
  for (let k = 0; k < w.length; k++)
    if (w[k]) form[k] = who[k] >= 0 && net.edges[who[k]].cls === 'road' ? G.a[k] : sum[k] / w[k];
}

// Paving twists where streets of different levels share a junction. No step or
// ledge survives inside the paved area, except where the old road is fixed.
function warp(form, who, net, nx) {
  const old = k => net.edges[who[k]]?.cls === 'road',
    most = 0.22;
  let live = [];
  for (let k = 0; k < form.length; k++) if (form[k] === form[k]) live.push(k);
  for (let round = 0; round < 600 && live.length; round++) {
    const next = new Set();
    for (const k of live)
      for (const [d, l] of [
        [1, 1],
        [nx, 1],
        [nx + 1, 1.414],
        [nx - 1, 1.414],
      ]) {
        const q = k + d,
          gap = form[q] - form[k];
        if (!(Math.abs(gap) > most * l + 0.004)) continue;
        const fix = (Math.abs(gap) - most * l) * Math.sign(gap),
          a = old(k),
          b = old(q);
        if (a && b) continue;
        form[k] += a ? 0 : b ? fix : fix / 2;
        form[q] -= b ? 0 : a ? fix : fix / 2;
        for (const c of [k, q])
          for (const s of [0, 1, -1, nx, -nx, nx + 1, -nx - 1, nx - 1, 1 - nx])
            if (form[c + s] === form[c + s]) next.add(c + s);
      }
    live = [...next].sort((a, b) => a - b);
  }
}

// Give up a street whose works cost more than its frontage is worth, dearest
// first, as long as everybody else can still get out.
function abandon(net, g, H, sides, L) {
  const cost = new Float64Array(net.edges.length),
    over = new Set();
  for (const s of sides)
    for (const st of s.stations)
      if (!st.mouth) {
        cost[s.edge] += st.cut.cost * 2;
        if ((st.cut.full || 0) > H.wallMax * 1.25) over.add(s.edge);
      }
  const list = [...over]
    .filter(i => cost[i] / Math.max(20, net.edges[i].len) > H.streetWorth && net.edges[i].tag !== 'axis')
    .sort((a, b) => cost[b] - cost[a]);
  const gone = new Set();
  for (const i of list) {
    const parent = net.nodes.map((_, k) => k),
      root = k => (parent[k] === k ? k : (parent[k] = root(parent[k]))),
      used = new Set();
    net.edges.forEach((e, j) => {
      if (j === i || gone.has(j)) return;
      used.add(e.a);
      used.add(e.b);
      if (drive(e)) parent[root(e.a)] = root(e.b);
    });
    if (net.edges[i].cls === 'road') continue;
    const landing = net.edges.filter(f => f.bridge).flatMap(f => [f.a, f.b]);
    if (
      landing.some(
        k =>
          net.edges.filter((f, j) => j !== i && !gone.has(j) && !f.bridge && drive(f) && (f.a === k || f.b === k))
            .length < 1,
      )
    )
      continue;
    const home = root(net.edges.find(f => f.cls === 'road').a);
    if (
      [...used].every(
        k =>
          root(k) === home ||
          !net.edges.some((f, j) => j !== i && !gone.has(j) && drive(f) && (f.a === k || f.b === k)),
      )
    )
      gone.add(i);
    if (gone.size >= Math.ceil(net.edges.length * 0.06)) break;
  }
  if (!gone.size) return [];
  const dropped = [...gone].map(i => ({ pts: net.edges[i].pts, len: net.edges[i].len, cost: cost[i] }));
  const road = (net.routing?.conflicts || []).filter(c => c.edge != null).map(c => [c, net.edges[c.edge]]);
  net.edges = net.edges.filter((_, i) => !gone.has(i));
  for (const [c, e] of road) c.edge = net.edges.indexOf(e);
  net.degree = new Map();
  for (const e of net.edges) for (const id of [e.a, e.b]) net.degree.set(id, (net.degree.get(id) || 0) + 1);
  return dropped;
}

// A dead end that needs walls to reach nowhere stops short of the bad ground.
function shorten(net, g, H, sides) {
  const done = [];
  for (const tip of sides)
    if (tip.loop) {
      const e = net.edges[tip.edge],
        end = e.b === tip.node;
      if (net.degree.get(tip.node) !== 1 || e.a === e.b || e.len < 24) continue;
      const pair = sides.filter(s => !s.loop && s.edge === tip.edge),
        n = pair[0].stations.length;
      const price = k =>
        pair.reduce((c, s) => {
          const q = s.stations[end ? n - 1 - k : k];
          return c + (q.mouth ? 0 : q.cut.cost);
        }, 0);
      let keep = 0,
        run = 0;
      for (let k = 0; k < n && run < 3; k++) {
        if (price(k) > H.streetWorth * 0.4) {
          keep = k + 1;
          run = 0;
        } else run++;
      }
      // The first plots by the junction may still be worth having.
      const step = e.len / (n - 1),
        off = Math.min(keep * step, e.len - 14);
      if (off < 4) continue;
      const p = resample(e.pts, 1);
      if (end) p.reverse();
      const pts = p.slice(Math.round(off));
      if (end) pts.reverse();
      if (pts.length < 12) continue;
      const id = net.nodes.push(end ? pts.at(-1) : pts[0]) - 1;
      net.degree.delete(tip.node);
      net.degree.set(id, 1);
      done.push({ edge: tip.edge, by: off, was: e.pts });
      e.pts = pts;
      e[end ? 'b' : 'a'] = id;
      e.len = lengthOf(pts);
      if (e.spans) {
        delete e.spans;
        centreline(e);
      }
    }
  return done;
}

// Called on the finished network, before any plot is cut.
export function streetWorks(net, g, H) {
  const pitch = H.follow;
  if (pitch == null) throw Error('Street works need a follow setting');
  let L = stations(net, g),
    sides = outline(net, g, H),
    best = level(net, g, H, sides, L);
  const first = best.first,
    shifted = realign(net, g, H, L, best),
    moved = shifted.map(i => net.edges[i]),
    dropped = H.streetWorth < Infinity ? abandon(net, g, H, sides, L) : [];
  let shortened = [];
  if (H.streetWorth < Infinity) {
    if (shifted.length || dropped.length) {
      L = stations(net, g);
      sides = outline(net, g, H);
      best = level(net, g, H, sides, L);
    }
    shortened = shorten(net, g, H, sides);
  }
  if (shifted.length || dropped.length || shortened.length) {
    L = stations(net, g);
    sides = outline(net, g, H);
    best = level(net, g, H, sides, L);
  }
  const G = fine(g),
    { nx, ny } = G,
    form = new Float32Array(G.a.length).fill(NaN),
    who = new Int32Array(G.a.length).fill(-1);
  stamp(net, g, H, L, best.z, form, who);
  warp(form, who, net, nx);
  const guard = untouchable(g, H),
    memo = new Int8Array(G.a.length),
    keep = k => (memo[k] ||= guard(k % nx, (k / nx) | 0) ? 1 : 2) === 1;
  const near = new Streets(
    net.edges.flatMap((e, id) =>
      drive(e) ? resample(e.pts, 1.5).map(p => ({ id, p, r: e.bridge ? e.row / 2 : half(e) })) : [],
    ),
  );
  let walls, result, cuts;
  for (let pass = 0; pass < 8; pass++) {
    const ends = abutments(net, g, H, sides);
    walls = buildWalls(sides, H, side => ({ purpose: 'street', edge: side.edge }));
    walls.push(...ends);
    corners(walls, near);
    cuts = barriers(walls, nx, ny);
    result = flood({ G: G.a, form, nx, ny, cuts, cutSlope: H.cutSlope, fillSlope: H.fillSlope, keep, may: () => true });
    // Anything the cross-sections missed, usually at a corner, gets a wall.
    let forced = 0;
    for (const t of result.trouble) {
      const p = [t.src % nx, (t.src / nx) | 0];
      for (const s of sides)
        if (s.edge === who[t.src] || s.edges?.includes(who[t.src]))
          for (const st of s.stations) {
            if (
              st.force &&
              !st.tall &&
              t.kind === 'protected' &&
              Math.abs(st.p[0] - p[0]) < 3 &&
              Math.abs(st.p[1] - p[1]) < 3
            ) {
              st.tall = true;
              forced++;
            }
            if (
              !st.force &&
              (!st.mouth || st.beside) &&
              !st.wing &&
              (st.cut.full || st.cut.h) > 0.3 &&
              Math.abs(st.p[0] - p[0]) < 3 &&
              Math.abs(st.p[1] - p[1]) < 3
            ) {
              st.force = true;
              st.mouth = false;
              forced++;
            }
          }
    }
    // Longer wings where the bank would run round the end of one.
    const long = new Set();
    for (const t of result.trouble)
      if (t.kind === 'protected')
        for (const e of net.edges)
          if (e.bridge)
            for (const id of [e.a, e.b]) {
              const w = e.bridge.wings[id];
              if (w < 18 && dist(net.nodes[id], [t.src % nx, (t.src / nx) | 0]) < w + half(e) + 6) long.add(id);
            }
    if (long.size) {
      for (const e of net.edges) if (e.bridge) for (const id of [e.a, e.b]) if (long.has(id)) e.bridge.wings[id] += 3.5;
      wings(net, g, H, sides);
      forced++;
    }
    if (!forced) break;
  }
  // What was built, after paving was eased where streets meet.
  for (const q of L.E)
    if (q.ids && q.e.cls !== 'road')
      q.z = q.p.map((p, i) => {
        const k = Math.round(p[1]) * nx + Math.round(p[0]),
          x = Math.floor(p[0]),
          y = Math.floor(p[1]),
          u = p[0] - x,
          v = p[1] - y,
          f = [form[y * nx + x], form[y * nx + x + 1], form[(y + 1) * nx + x], form[(y + 1) * nx + x + 1]];
        return L.deck.has(q.ids[i]) || f.some(h => h !== h) || !(form[k] === form[k])
          ? q.z[i]
          : (f[0] * (1 - u) + f[1] * u) * (1 - v) + (f[2] * (1 - u) + f[3] * u) * v;
      });
  for (const q of L.E) if (q.ids && q.e.cls !== 'road') for (const i of [0, q.p.length - 1]) best.z[q.ids[i]] = q.z[i];
  const tight = [];
  for (const q of L.E)
    if (q.ids && q.e.cls !== 'road')
      for (let i = 1; i < q.p.length; i++) {
        // A street that doubles back beside its bridge has no ground of its own.
        if (
          i > 1 &&
          i < q.p.length - 2 &&
          form[Math.round(q.p[i][1]) * nx + Math.round(q.p[i][0])] !==
            form[Math.round(q.p[i][1]) * nx + Math.round(q.p[i][0])]
        )
          tight.push({ edge: q.edge, at: q.p[i], grade: 0, under: true });
        const l = dist(q.p[i - 1], q.p[i]),
          s = l > 1 ? Math.abs(q.z[i] - q.z[i - 1]) / l : 0;
        if (
          s > H.steepest + 0.02 ||
          (s > H.approachGrade + 0.02 && Math.max(L.near[q.ids[i]], L.near[q.ids[i - 1]]) < 44)
        )
          tight.push({ edge: q.edge, at: q.p[i], grade: s });
      }
  const strips = [];
  for (const w of walls) {
    if (w.purpose === 'abutment') {
      const p = net.nodes[w.node],
        out = 0.35 + thickness(w.type, 3) / 2;
      const street = net.edges.findIndex(
        (e, i) => i !== w.edge && !e.bridge && drive(e) && (e.a === w.node || e.b === w.node),
      );
      const middle = w.line.findIndex((q, i) => i && i < w.line.length - 1 && dist(q, p) < 0.2);
      if (street < 0) continue;
      for (const part of [w.line.slice(0, middle), w.line.slice(middle + 1)]) {
        if (part.length < 2) continue;
        // The street lies on the left going one way round the landing.
        const move = d =>
          part.map((q, i) => {
            const n = normal(part, i);
            return [q[0] + n[0] * d, q[1] + n[1] * d];
          });
        strips.push({ street, line: part, outer: move(-out), inner: move(2) });
      }
      continue;
    }
    const e = net.edges[w.edge],
      side = sides[w.side],
      out = 0.35 + thickness(w.type, Math.min(w.guess, 6) / w.tiers) / 2;
    // Public ground widens to hold the wall, tapering over the last station.
    const outer = w.line.map((p, i) => {
      const s = side.stations[w.ids[i]],
        n = s.n;
      return [p[0] + n[0] * out, p[1] + n[1] * out];
    });
    const inner = w.line.map((p, i) => {
      const s = side.stations[w.ids[i]],
        d = dist(p, s.p) + 1;
      return [p[0] - s.n[0] * Math.min(d, 3 + w.tier * 4), p[1] - s.n[1] * Math.min(d, 3 + w.tier * 4)];
    });
    w.outer = outer;
    if (Math.max(...outer.map((p, i) => dist(p, side.stations[w.ids[i]].c))) > e.row / 2 + 0.05 || side.loop)
      strips.push({ street: w.edge, line: w.line, outer, inner });
  }
  // Room for the end of the wall itself.
  for (const s of strips)
    for (const [i, j] of [
      [0, 1],
      [s.line.length - 1, s.line.length - 2],
    ]) {
      const a = s.line[i],
        b = s.line[j],
        d = dist(a, b) || 1,
        v = [((a[0] - b[0]) / d) * 0.6, ((a[1] - b[1]) / d) * 0.6];
      for (const key of ['inner', 'outer']) s[key][i] = s[key][i].map((q, k) => q + v[k]);
    }
  return {
    L,
    sides,
    z: best.z,
    profiles: best.profiles,
    first,
    total: best.total,
    limit: best.limit,
    shifted: moved,
    dropped,
    shortened,
    rounds: best.round,
    walls,
    form,
    who,
    keep,
    near,
    strips,
    tight,
    nx,
    ny,
    ...result,
  };
}

// Read the finished ground on each side of a wall. Nodes on the far side do
// not count, so both levels are what somebody standing there would measure.
export function survey(walls, Z, nx, ny) {
  return walls.map(w => {
    const line = [],
      low = [],
      high = [],
      left = [],
      right = [],
      n = w.line.length;
    for (let i = 0; i < n; i++) {
      const p = w.line[i],
        m = normal(w.line, i, w.closed),
        side = [
          [0, 0],
          [0, 0],
        ];
      for (let y = Math.max(0, Math.floor(p[1]) - 2); y <= Math.min(ny - 1, p[1] + 3); y++)
        for (let x = Math.max(0, Math.floor(p[0]) - 2); x <= Math.min(nx - 1, p[0] + 3); x++) {
          const dx = x - p[0],
            dy = y - p[1],
            d = Math.hypot(dx, dy),
            u = dx * m[0] + dy * m[1];
          if (d > 2.1 || Math.abs(u) < 0.08) continue;
          // Follow the wall itself round a bend.
          const q = nearest(w.line, x, y),
            k = q.side > 0 ? 1 : 0,
            v = 1 / (d + 0.25) ** 3;
          side[k][0] += v;
          side[k][1] += v * Z[y * nx + x];
        }
      const a = side[1][0] ? side[1][1] / side[1][0] : NaN,
        b = side[0][0] ? side[0][1] / side[0][0] : NaN;
      left.push(a);
      right.push(b);
      line.push(p);
      low.push(Math.min(a || b, b || a));
      high.push(Math.max(a || b, b || a));
    }
    return { source: w.line, line, left, right, low, high: high.map((h, i) => h - low[i]), top: high };
  });
}
