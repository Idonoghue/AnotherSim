// Cuts city blocks into lots for buildings that touch: corner lots first, then rows between them.
// Side fences always stand square to the street. The tip of a sharp corner is left open as a small green, so no lot
// ever has a sharp corner.
import { rng } from './core.mjs';
import { acos, atan2, cos, hypot, sin, tan } from '../prototype/core/sums.mjs';
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k],
  len = a => hypot(a[0], a[1]),
  unit = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l];
  },
  dist = (a, b) => len(sub(a, b)),
  crs = (a, b) => a[0] * b[1] - a[1] * b[0],
  dt = (a, b) => a[0] * b[0] + a[1] * b[1],
  mixp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
  left = d => [-d[1], d[0]];
export const area = p => p.reduce((s, a, i) => s + crs(a, p[(i + 1) % p.length]), 0) / 2,
  mean = p => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
export const inPoly = (p, [x, y]) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i],
      b = p[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
export const toSeg = (q, a, b) => {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / (x * x + y * y || 1)));
  return hypot(q[0] - (a[0] + x * t), q[1] - (a[1] + y * t));
}; // asked millions of times: no lists on the way
export const meet = (a, d, b, e) => {
  const k = crs(d, e);
  if (Math.abs(k) < 1e-6) return null;
  const t = crs(sub(b, a), e) / k,
    u = crs(sub(b, a), d) / k;
  return [t, u, add(a, d, t)];
};
const D2 = 180 / Math.PI;

// Outlines of the ground that private lots may use: every edge with a lot on one side and something else on the other,
// joined into loops.
export function outlines(P) {
  const { faces, edges, vertices } = P.map,
    land = f => f && (f.kind === 'lot' || f.kind === 'open') && !f.school,
    school = new Set(P.lots.filter(l => l.kit === 'school').map(l => l.face)),
    ok = i => i != null && land(faces[i]) && !school.has(i),
    next = new Map(),
    loops = [];
  faces.forEach((f, i) => {
    if (!ok(i)) return;
    for (const ring of f.rings)
      for (const ref of ring) {
        const e = edges[Math.abs(ref) - 1],
          o = ref > 0 ? e.right : e.left;
        if (ok(o)) continue;
        const cls = e.street >= 0 ? P.net.edges[e.street].cls : null,
          h = {
            a: ref > 0 ? e.a : e.b,
            b: ref > 0 ? e.b : e.a,
            arc: e.arc,
            street: faces[o]?.kind === 'street' && cls && cls !== 'steps' && cls !== 'path' ? cls : null,
          };
        next.has(h.a) || next.set(h.a, []);
        next.get(h.a).push(h);
      }
  });
  const dir = (h, end) => unit(sub(vertices[h.b], vertices[h.a]));
  for (const [, L] of next)
    while (L.length) {
      const loop = [L.pop()];
      for (;;) {
        const h = loop.at(-1);
        if (h.b === loop[0].a) break;
        const C = next.get(h.b);
        if (!C?.length) break;
        let k = 0;
        if (C.length > 1) {
          const d = dir(h);
          let best = -9;
          C.forEach((c, i) => {
            const e = dir(c),
              t = atan2(crs(d, e), dt(d, e));
            if (-t > best) {
              best = -t;
              k = i;
            }
          });
        }
        loop.push(C.splice(k, 1)[0]);
      }
      const poly = [],
        st = [];
      for (const h of loop) {
        const a = vertices[h.a],
          b = vertices[h.b];
        let n = 1,
          w = 0;
        if (h.arc) {
          const x = sub(a, h.arc),
            y = sub(b, h.arc);
          w = atan2(crs(x, y), dt(x, y));
          n = Math.max(1, Math.ceil(dist(a, b) / 3));
        }
        for (let i = 0; i < n; i++) {
          if (h.arc) {
            const x = sub(a, h.arc),
              t = (w * i) / n;
            poly.push([h.arc[0] + x[0] * cos(t) - x[1] * sin(t), h.arc[1] + x[0] * sin(t) + x[1] * cos(t)]);
          } else poly.push([a[0], a[1]]);
          st.push(h.street);
        }
      }
      loops.push({ poly, st, area: area(poly) });
    }
  const holes = loops.filter(l => l.area < 0);
  return loops
    .filter(l => l.area > 60)
    .map(l => ({ ...l, holes: holes.filter(h => inPoly(l.poly, h.poly[0])).map(h => h.poly) }));
}

// A side of a block along one street, from corner to corner.
class Leg {
  constructor(pts, cls) {
    this.pts = pts;
    this.cls = cls;
    this.s = [0];
    for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1] + dist(pts[i], pts[i - 1]));
    this.L = this.s.at(-1);
  }
  at(s) {
    s = Math.max(0, Math.min(this.L, s));
    let i = 1;
    while (i < this.s.length - 1 && this.s[i] < s) i++;
    return mixp(this.pts[i - 1], this.pts[i], (s - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1));
  }
  dir(s, w = 3) {
    const a = Math.max(0, s - w),
      b = Math.min(this.L, s + w);
    return unit(sub(this.at(b), this.at(a)));
  }
  nrm(s) {
    return left(this.dir(s));
  }
  cut(a, b) {
    return [this.at(a), ...this.pts.filter((_, i) => this.s[i] > a + 0.4 && this.s[i] < b - 0.4), this.at(b)];
  }
}
function legsOf({ poly, st }) {
  const n = poly.length,
    runs = [],
    turnAt = i => {
      const p = poly[i],
        a = unit(sub(p, poly[(i + n - 1) % n])),
        b = unit(sub(poly[(i + 1) % n], p));
      return atan2(crs(a, b), dt(a, b));
    };
  if (st.every(Boolean)) {
    let k = 0,
      best = 0;
    for (let i = 0; i < n; i++) {
      const t = Math.abs(turnAt(i));
      if (t > best) {
        best = t;
        k = i;
      }
    }
    runs.push({
      all: true,
      pts: Array.from({ length: n + 1 }, (_, i) => poly[(k + i) % n]),
      cls: Array.from({ length: n }, (_, i) => st[(k + i) % n]),
    });
  } else
    for (let i = 0; i < n; i++)
      if (st[i] && !st[(i + n - 1) % n]) {
        const pts = [poly[i]],
          cls = [];
        let j = i;
        while (st[j % n]) {
          cls.push(st[j % n]);
          pts.push(poly[++j % n]);
        }
        runs.push({ pts, cls });
      }
  const legs = [],
    corners = [];
  for (const r of runs) {
    const P = r.pts,
      m = P.length - 1,
      turn = P.map((p, i) => {
        const q = i === 0 || i === m ? (r.all ? [P[m - 1], P[1]] : null) : [P[i - 1], P[i + 1]];
        if (!q) return 0;
        const a = sub(p, q[0]),
          b = sub(q[1], p);
        return atan2(crs(a, b), dt(a, b));
      });
    let cur = [P[0]],
      from = legs.length,
      i = 1;
    while (i <= m) {
      let j = i,
        sum = i < m ? turn[i] : 0,
        l = 0;
      while (
        j + 1 < m &&
        l + dist(P[j], P[j + 1]) < 7 &&
        Math.abs(turn[j]) > 0.05 &&
        Math.sign(turn[j + 1]) === Math.sign(sum)
      ) {
        l += dist(P[j], P[j + 1]);
        j++;
        sum += turn[j];
      }
      if (i < m && Math.abs(sum) > 0.42) {
        const A = unit(sub(P[i], P[i - 1])),
          B = unit(sub(P[j + 1], P[j])),
          q = j > i ? meet(P[i], A, P[j], B) : null,
          C = j === i ? P[i] : q && q[0] > -0.1 && q[0] < 12 ? q[2] : mixp(P[i], P[j], 0.5);
        cur.push(C);
        legs.push(new Leg(cur, r.cls[i - 1]));
        corners.push({ a: legs.length - 1, b: legs.length, C, inner: Math.PI - sum, bite: dist(P[i], P[j]) });
        cur = [C];
        i = j + 1;
      } else {
        cur.push(P[i]);
        i++;
      }
    }
    legs.push(new Leg(cur, r.cls.at(-1)));
    if (r.all) {
      const A = legs.at(-1),
        B = legs[from],
        t = atan2(crs(A.dir(A.L), B.dir(0)), dt(A.dir(A.L), B.dir(0)));
      if (legs.length > from) corners.push({ a: legs.length - 1, b: from, C: P[0], inner: Math.PI - t, bite: 0 });
    }
  }
  return { legs, corners };
}
// Clip a polygon to one side of a line. keep: a point on the side to keep.
export function clip(p, a, b, keep) {
  const d = sub(b, a),
    s = Math.sign(crs(d, sub(keep, a))) || 1,
    o = [];
  for (let i = 0; i < p.length; i++) {
    const q = p[i],
      w = p[(i + 1) % p.length],
      u = s * crs(d, sub(q, a)),
      v = s * crs(d, sub(w, a));
    if (u >= 0) o.push(q);
    if (u > 0 !== v > 0 && u !== v) o.push(mixp(q, w, u / (u - v)));
  }
  return o;
}
const overlap = (A, B) => {
  let o = A;
  const c = mean(B);
  for (let i = 0; i < B.length && o.length > 2; i++) o = clip(o, B[i], B[(i + 1) % B.length], c);
  return o.length > 2 ? o : null;
};

// What gets built where. Whole street sides share one use, so rows read as rows. w: lot widths; deep: most depth; need:
// least depth.
const USE = {
  office: { w: [17, 30], deep: 28, need: 17 },
  deco: { w: [26, 38], deep: 34, need: 23 },
  modern: { w: [26, 38], deep: 34, need: 23 },
  shops: { w: [9, 21], deep: 24, need: 13.5 },
  walkup: { w: [9, 19], deep: 26, need: 15 },
  rowhouses: { w: [12, 34], deep: 25, need: 15.5, unit: 6.2 },
  house: { w: [12, 17], deep: 27, need: 18 },
  factory: { w: [28, 48], deep: 36, need: 25 },
};
export function zoneFor(d, cls, r) {
  const q = r();
  return d < 62
    ? q < 0.45
      ? 'office'
      : q < 0.7
        ? 'deco'
        : q < 0.85
          ? 'modern'
          : 'shops'
    : d < 115
      ? cls === 'main' || q < 0.4
        ? 'shops'
        : q < 0.68
          ? 'office'
          : 'walkup'
      : cls === 'main' || cls === 'road'
        ? q < 0.45
          ? 'shops'
          : q < 0.75
            ? 'walkup'
            : 'rowhouses'
        : d < 215
          ? q < 0.42
            ? 'walkup'
            : q < 0.92
              ? 'rowhouses'
              : 'shops'
          : q < 0.4
            ? 'rowhouses'
            : q < 0.55
              ? 'walkup'
              : 'house';
}

// A town of another period brings its own table: o.uses = { name: { w, deep, need, unit? } }, o.zone gives each street
// side one of those names, o.least(depth) one for ground too shallow for it (or null), o.corner(a, b, r) one for a
// corner between two of them.
// o.centre: where the town is densest. o.slope(x, y): height of the ground. o.zone: which use for a street side.
export function cutBlock(B, id, o) {
  const table = o.uses || USE;
  const r = rng(id * 7919 + 31),
    { legs, corners } = legsOf(B),
    E = [[B.poly, B.st], ...B.holes.map(h => [h, h.map(() => null)])].flatMap(([p, s]) =>
      p.map((a, i) => ({ a, b: p[(i + 1) % p.length], st: s[i] })),
    ),
    lots = [],
    greens = [],
    H = o.height ?? (() => 0);
  const hit = (p, n) => {
    let t = 1e9,
      st = null;
    for (const e of E) {
      const d = sub(e.b, e.a),
        k = crs(n, d);
      if (Math.abs(k) < 1e-9) continue;
      const s = crs(sub(e.a, p), d) / k,
        u = crs(sub(e.a, p), n) / k;
      if (s > 0.6 && s < t && u >= 0 && u <= 1) {
        t = s;
        st = e.st;
      }
    }
    return st ? t / 2 : t - 0.3;
  };
  const inside = q => inPoly(B.poly, q) && !B.holes.some(h => inPoly(h, q)),
    safe = (a, b) => {
      const n = Math.ceil(dist(a, b) / 1.5);
      for (let i = 1; i <= n; i++) if (!inside(mixp(a, b, i / n))) return false;
      return true;
    };
  legs.forEach((l, i) => {
    const m = l.at(l.L / 2);
    l.id = i;
    l.use = o.zone ? o.zone(m, l.cls, r) : zoneFor(dist(m, o.centre), l.cls, r);
    l.room = [];
    for (let s = 1.5; s < l.L; s += 3) l.room.push(hit(add(l.at(s), l.nrm(s), 0.05), l.nrm(s)));
    l.room.sort((a, b) => a - b);
    l.typical = l.room[Math.floor(l.room.length * 0.4)] ?? 0;
    l.from = 0;
    l.to = l.L;
  });
  const deepOf = l => Math.min(l.typical, table[l.use].deep);
  // How much of each street side every corner takes.
  for (const c of corners) {
    const A = legs[c.a],
      Z = legs[c.b];
    c.ra = c.rb = 0;
    c.deg = c.inner * D2;
    if (c.deg > 156 || A.L < 2 || Z.L < 2) {
      c.kind = c.deg > 204 ? 'reflex' : 'bend';
      continue;
    }
    const D = Math.max(12, Math.min(26, deepOf(A), deepOf(Z)));
    if (c.deg < 64) {
      c.kind = 'tip';
      c.t = Math.min(7 / sin(c.inner / 2), 0.45 * Math.min(A.L, Z.L));
      const e = 17 / cos(c.inner / 2);
      c.ra = c.rb = c.t + e;
    } else {
      c.kind = 'corner';
      const small = r.range(11.5, 16.5);
      if (Math.abs(c.deg - 90) < 27) {
        const aFirst = A.L > Z.L === r() < 0.8;
        c.ra = aFirst ? small : D;
        c.rb = aFirst ? D : small;
        if (r() < 0.3 && D > 18) c.ra = c.rb = Math.min(D, 22);
        if (['deco', 'modern', 'office'].includes(A.use)) {
          c.ra = Math.max(c.ra, 20);
          c.rb = Math.max(c.rb, 20);
        }
      } else c.ra = c.rb = c.deg > 90 ? Math.max(11, D / tan(c.inner / 2)) : 20;
    }
  }
  for (const l of legs) {
    const a = corners.find(c => c.b === l.id && c.rb),
      b = corners.find(c => c.a === l.id && c.ra),
      want = (a?.rb ?? 0) + (b?.ra ?? 0);
    if (want > l.L - 7.5) {
      const k = l.L / want;
      if (k < 1 || l.L - want > 0.01) {
        if (a) a.rb *= k;
        if (b) b.ra *= k;
      }
    }
  }
  const push = q => {
    if (q.poly.length > 2 && Math.abs(area(q.poly)) > 40) lots.push(q);
  };
  for (const c of corners) {
    if (c.kind === 'bend' || c.kind === 'reflex') continue;
    const A = legs[c.a],
      Z = legs[c.b],
      pa = A.at(A.L - c.ra),
      pb = Z.at(c.rb),
      na = A.nrm(A.L - c.ra),
      nb = Z.nrm(c.rb);
    A.to = Math.min(A.to, A.L - c.ra);
    Z.from = Math.max(Z.from, c.rb);
    if (c.kind === 'tip') {
      const t = Math.min(c.t, c.ra * 0.6, c.rb * 0.6),
        qa = A.at(A.L - t),
        qb = Z.at(t);
      greens.push({ kind: 'tip', poly: [qa, c.C, qb] });
      const m = meet(pa, na, pb, nb),
        M = m && m[0] > 3 && m[1] > 3 && m[0] < 40 && inside(m[2]) ? [m[2]] : [];
      if (dist(qa, qb) > 8.5 && c.ra - t > 9 && c.rb - t > 9)
        push({
          kind: 'tip',
          use: A.use === 'rowhouses' ? 'walkup' : A.use,
          poly: [pa, qa, qb, pb, ...M],
          front: [qa, qb],
          block: id,
          seed: r(),
        });
      else greens.push({ kind: 'tip', poly: [pa, qa, qb, pb, ...M] });
      continue;
    }
    const m = meet(pa, na, pb, nb),
      M = m && m[0] > 4 && m[1] > 4 && m[0] < 48 && m[1] < 48 && inside(m[2]) ? [m[2]] : [];
    push({
      kind: 'corner',
      use: o.uses
        ? (o.corner?.(A.use, Z.use, r) ?? A.use)
        : ([A.use, Z.use].find(u => u !== 'rowhouses' && u !== 'house') ??
          (A.use === 'house' && Z.use === 'house' ? 'house' : r() < 0.55 ? 'walkup' : 'shops')),
      a: A.cut(A.L - c.ra, A.L),
      b: Z.cut(0, c.rb),
      inner: c.inner,
      bite: c.bite,
      poly: [...A.cut(A.L - c.ra, A.L), ...Z.cut(0, c.rb).slice(1), ...M],
      block: id,
      seed: r(),
    });
    const q = lots.at(-1);
    if (q?.a) q.street = q.poly.map((_, i) => (i < q.a.length + q.b.length - 2 ? 1 : 0));
  }
  // Rows between the corners. A steep or strongly curved street gets narrower lots, so floors can step and fronts can
  // stay straight.
  for (const l of legs.slice().sort((a, b) => b.L - a.L)) {
    let s = l.from,
      end = l.to,
      U = table[l.use],
      use = l.use;
    if (l.typical < U.need) {
      use = o.uses ? o.least?.(l.typical) : l.typical >= 15 ? 'walkup' : l.typical >= 13.5 ? 'shops' : null;
      if (!use) continue;
      U = table[use];
    }
    while (end - s > 6) {
      const left_ = end - s,
        p = l.at(s),
        fall = Math.abs(H(...l.at(Math.min(end, s + 12))) - H(...p)) / 12,
        bend =
          Math.abs(atan2(crs(l.dir(s), l.dir(Math.min(end, s + 14))), dt(l.dir(s), l.dir(Math.min(end, s + 14))))) / 14;
      let most = Math.min(
          U.w[1],
          fall > 0.02 ? Math.max(U.w[0], 1.7 / fall) : 99,
          bend > 0.004 ? Math.max(U.w[0], (use === 'rowhouses' ? 0.5 : 0.2) / bend) : 99,
        ),
        W = r.range(U.w[0], Math.max(U.w[0], most));
      if (U.unit) W = Math.max(2, Math.round(W / U.unit)) * U.unit * r.range(0.97, 1.04);
      if (left_ < W + U.w[0] * 0.85) W = left_ <= most * 1.25 ? left_ : left_ / 2;
      if (W < 6.6) break;
      let D = U.deep;
      for (const t of [0.04, 0.3, 0.5, 0.7, 0.96])
        D = Math.min(D, hit(add(l.at(s + W * t), l.nrm(s + W * t), 0.05), l.nrm(s + W * t)));
      const a = l.at(s),
        b = l.at(s + W),
        na = l.nrm(s),
        nb = l.nrm(s + W);
      while (D > 9 && !(safe(add(a, na, 0.3), add(a, na, D)) && safe(add(b, nb, 0.3), add(b, nb, D)))) D -= 1;
      const back = dist(add(a, na, D), add(b, nb, D));
      if (back < W * 0.5) D *= 0.7;
      if (D >= 10.5)
        (push({
          kind: 'row',
          use: !o.uses && (W < U.w[0] * 0.8 || D < U.need) ? (D >= 15 && W > 7 ? 'walkup' : 'shops') : use,
          front: l.cut(s, s + W),
          D,
          poly: [...l.cut(s, s + W), add(b, nb, D), add(a, na, D)],
          block: id,
          leg: l.id,
          s0: s,
          s1: s + W,
          seed: r(),
        }),
          (lots.at(-1).street = lots.at(-1).poly.map((_, i) => (i < lots.at(-1).front.length - 1 ? 1 : 0))));
      s += W;
    }
  }
  // Two lots that both want the same ground split it along one straight fence.
  for (let i = 0; i < lots.length; i++)
    for (let j = i + 1; j < lots.length; j++) {
      const A = lots[i],
        Z = lots[j],
        q = overlap(A.poly, Z.poly);
      if (!q || Math.abs(area(q)) < 1.5) continue;
      const X = [];
      A.poly.forEach((a, k) => {
        const b = A.poly[(k + 1) % A.poly.length];
        Z.poly.forEach((c, m) => {
          const d = Z.poly[(m + 1) % Z.poly.length],
            h = meet(a, sub(b, a), c, sub(d, c));
          if (h && h[0] >= -1e-6 && h[0] <= 1 + 1e-6 && h[1] >= -1e-6 && h[1] <= 1 + 1e-6) X.push(h[2]);
        });
      });
      let best = null;
      for (const a of X) for (const b of X) if (!best || dist(a, b) > dist(...best)) best = [a, b];
      const fa = mean(A.front ?? A.a),
        fz = mean(Z.front ?? Z.a);
      if (
        !best ||
        dist(...best) < 1 ||
        crs(sub(best[1], best[0]), sub(fa, best[0])) * crs(sub(best[1], best[0]), sub(fz, best[0])) >= 0
      ) {
        Z.dead = Math.abs(area(Z.poly)) < Math.abs(area(A.poly));
        A.dead = !Z.dead;
        continue;
      }
      A.poly = clip(A.poly, ...best, fa);
      Z.poly = clip(Z.poly, ...best, fz);
      A.cutBack = Z.cutBack = 1;
    }
  // A sharp tip left where fences meet is cut off square, at the point where it is 5 m wide, and planted as part of the
  // block's middle.
  for (const l of lots)
    if (!l.dead)
      for (let go = 0; go < 4; go++) {
        const p = l.poly,
          n = p.length,
          faces = (a, b) => {
            const m = mixp(a, b, 0.5);
            return E.some(e => e.st && toSeg(m, e.a, e.b) < 0.45) || (l.kind === 'tip' && toSeg(m, ...l.front) < 0.3);
          };
        let worst = 1.05,
          w = null;
        for (let i = 0; i < n; i++) {
          const a = p[(i + n - 1) % n],
            b = p[i],
            c = p[(i + 1) % n],
            u = unit(sub(a, b)),
            v = unit(sub(c, b));
          if (dist(a, b) < 0.3 || dist(b, c) < 0.3) continue;
          const t = acos(Math.max(-1, Math.min(1, dt(u, v))));
          if (crs(v, u) > 0 && t < worst) {
            worst = t;
            w = { a, b, c, u, v, i };
          }
        }
        if (!w) break;
        const f1 = faces(w.a, w.b),
          f2 = faces(w.b, w.c),
          along = f1 && !f2 ? w.u : f2 && !f1 ? w.v : dist(w.a, w.b) > dist(w.b, w.c) ? w.u : w.v,
          d = 5 / tan(worst),
          at = add(w.b, along, d),
          q = clip(p, at, add(at, left(along)), add(at, along));
        if (q.length < 3 || Math.abs(area(q)) < 55 || Math.abs(area(q)) < Math.abs(area(p)) * 0.5) {
          l.dead = 1;
          greens.push({ kind: 'rest', poly: p });
          break;
        }
        if ((f1 || f2) && l.kind === 'row') {
          const F = l.front,
            k = dist(w.b, F[0]) < 0.4 ? 0 : dist(w.b, F.at(-1)) < 0.4 ? 1 : -1;
          if (k >= 0) {
            const L = new Leg(F, null);
            if (L.L - d < 6.6) {
              l.dead = 1;
              greens.push({ kind: 'rest', poly: p });
              break;
            }
            l.front = k ? L.cut(0, L.L - d) : L.cut(d, L.L);
          }
        }
        greens.push({ kind: 'rest', poly: clip(p, at, add(at, left(along)), w.b) });
        l.poly = q;
        if (l.kind === 'row') {
          let k = 0;
          q.forEach((x, i) => {
            if (dist(x, l.front[0]) < dist(q[k], l.front[0])) k = i;
          });
          l.poly = [...q.slice(k), ...q.slice(0, k)];
        }
      }
  // Which edges still face a street after the fences moved, and who has a neighbour touching their side.
  for (const l of lots) {
    l.street = l.poly.map((a, i) => {
      const m = mixp(a, l.poly[(i + 1) % l.poly.length], 0.5);
      return E.some(e => e.st && toSeg(m, e.a, e.b) < 0.45) ? 1 : 0;
    });
    if (l.kind === 'tip')
      l.street = l.poly.map((a, i) => {
        const m = mixp(a, l.poly[(i + 1) % l.poly.length], 0.5);
        return l.street[i] || toSeg(m, ...l.front) < 0.3 ? 1 : 0;
      });
    if (l.kind === 'row') {
      const near = p =>
        lots.some(q => q !== l && !q.dead && q.poly.some((a, i) => toSeg(p, a, q.poly[(i + 1) % q.poly.length]) < 0.6));
      l.next = [
        near(l.poly[0]) || near(add(l.front[0], unit(sub(l.poly.at(-1), l.front[0])), 5)),
        near(add(l.front.at(-1), left(unit(sub(l.front.at(-1), l.front.at(-2)))), 5)),
      ];
    }
  }
  return { lots: lots.filter(l => !l.dead && l.poly.length > 2 && Math.abs(area(l.poly)) > 55), greens, legs, corners };
}
export function cut(P, o) {
  const blocks = outlines(P),
    out = { lots: [], greens: [], blocks };
  blocks.forEach((b, i) => {
    const q = cutBlock(b, i + 1, o);
    out.lots.push(...q.lots);
    out.greens.push(...q.greens);
  });
  out.lots.forEach((l, i) => (l.id = i + 1));
  return out;
}

// What a lot looks like from its streets. poly: corners counter-clockwise. street[i]: edge i faces one. Returns runs of
// frontage, each split into legs at real corners.
export function read(poly, street) {
  const n = poly.length,
    /** @type {any[]} */
    runs = [];
  if (street.every(Boolean)) {
    const c = poly.map((p, i) => {
        const a = unit(sub(p, poly[(i + n - 1) % n])),
          b = unit(sub(poly[(i + 1) % n], p));
        return atan2(crs(a, b), dt(a, b));
      }),
      k = c.indexOf(Math.max(...c));
    const pts = Array.from({ length: n + 1 }, (_, i) => poly[(k + i) % n]);
    runs.push({ pts, all: true });
  } else
    for (let i = 0; i < n; i++)
      if (street[i] && !street[(i + n - 1) % n]) {
        const pts = [poly[i]];
        let j = i;
        while (street[j % n]) pts.push(poly[++j % n]);
        runs.push({
          pts,
          inA: unit(sub(poly[(i + n - 1) % n], poly[i])),
          inB: unit(sub(poly[(j + 1) % n], poly[j % n])),
        });
      }
  for (const r of runs) {
    // a corner is a turn of 35 degrees or more within 6 m; gentler bends are a curved street
    const P0 = r.pts,
      turn = P0.map((p, i) =>
        i && i < P0.length - 1
          ? atan2(crs(sub(p, P0[i - 1]), sub(P0[i + 1], p)), dt(sub(p, P0[i - 1]), sub(P0[i + 1], p)))
          : 0,
      );
    r.legs = [];
    let cur = [P0[0]],
      i = 1;
    while (i < P0.length) {
      let j = i,
        sum = turn[i],
        l = 0;
      while (j + 1 < P0.length - 1 && l + dist(P0[j], P0[j + 1]) < 6 && Math.abs(turn[j]) > 0.05) {
        l += dist(P0[j], P0[j + 1]);
        j++;
        sum += turn[j];
      }
      if (i < P0.length - 1 && sum > 0.6) {
        // cut or rounded corners are treated as one point where the two streets would meet
        const A = sub(P0[i], P0[i - 1]),
          B = sub(P0[Math.min(j + 1, P0.length - 1)], P0[j]),
          m = j > i ? meet(P0[i], unit(A), P0[j], unit(B)) : null,
          C = m && m[0] > -0.1 && m[0] < 9 ? m[2] : mixp(P0[i], P0[j], 0.5);
        cur.push(C);
        r.legs.push(cur);
        cur = [C];
        cur.cut = dist(P0[i], P0[j]);
        r.legs.at(-1).next = cur.cut;
        i = j + 1;
      } else {
        cur.push(P0[i]);
        i++;
      }
    }
    r.legs.push(cur);
    r.long = r.pts.reduce((s, p, i) => (i ? s + dist(p, r.pts[i - 1]) : 0), 0);
  }
  return runs.sort((a, b) => b.long - a.long);
}
// The direction a plot faces: along its longest stretch of street, or its longest side if no street touches it. Also
// where every stretch of street begins and ends.
export function fronts(P, S) {
  const n = P.length,
    runs = [],
    turn = i => {
      const a = unit(sub(P[i], P[(i + n - 1) % n])),
        b = unit(sub(P[(i + 1) % n], P[i]));
      return Math.abs(atan2(crs(a, b), dt(a, b)));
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
  return runs
    .map(pts => ({ pts, L: pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0) }))
    .sort((a, b) => b.L - a.L);
}
export function facing(P, S) {
  const f = fronts(P, S)[0];
  if (f && f.L > 4) {
    const d = sub(f.pts.at(-1), f.pts[0]);
    return atan2(d[1], d[0]);
  }
  let b = [0, 0];
  P.forEach((p, i) => {
    const d = sub(P[(i + 1) % P.length], p);
    if (hypot(...d) > hypot(...b)) b = d;
  });
  return atan2(b[1], b[0]);
}
