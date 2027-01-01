// Dividing a field, as a surveyor would: what is built on is cut off along a few straight lines square to the street,
// and the rest stays a field that can be ploughed and reached. Pure and browser-safe.
//   divide(poly, groups, { gate, way, shut }) -> { keep: [{ poly, gate }], take: [poly] }     everything in region
//   metres, polygons counter-clockwise
// groups: [{ a, shapes: [poly, ...] }]: plots and pieces of street that lie one way, a being the angle of their street.
// gate: [x, y, angle] as in the record. way(p, n) says how well a gate would do at p, n pointing out of the field:
// lower is better, null means nothing leads there. shut(p, n): does something built stand before a gate there?
// The lines stand HEDGE metres off the plots, room for a hedge and its bank. Where that would leave a strip, a tongue
// or a scrap no team could turn in, the line runs on to the edge of the field instead, and the scrap goes with the
// rest.
import { area, inPoly, toSeg, mean, dist, sub, add, unit, left, mixp } from '../../buildings/parcels.mjs';
import { atan2, cos, sin } from '../core/sums.mjs';
// least: hectares of the smallest field worth keeping. turn: metres a team needs to each side to turn, reach: how far
// beyond that it can still work. waste, side, piece: what a square metre no plough gets to, a line across the field and
// a field in two pieces count for, in square metres of ground bought
export const RULES = { hedge: 2.5, least: 0.3, turn: 10, reach: 6, waste: 3, side: 120, piece: 900 };
const r2 = v => Math.round(v * 100) / 100,
  box = P =>
    P.reduce(
      (b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])],
      [1e9, 1e9, -1e9, -1e9],
    );

// A polygon cut by a rectangle or any other shape without inward corners: { out, in }, the parts outside and inside it.
// null if the lines meet so badly that the parts don't add up.
export function split(P, B) {
  const nodes = [],
    X = [],
    meetAt = (a, b, c, d) => {
      const x = sub(b, a),
        y = sub(d, c),
        k = x[0] * y[1] - x[1] * y[0];
      if (Math.abs(k) < 1e-9) return null;
      const t = ((c[0] - a[0]) * y[1] - (c[1] - a[1]) * y[0]) / k,
        u = ((c[0] - a[0]) * x[1] - (c[1] - a[1]) * x[0]) / k;
      return t >= 0 && t < 1 && u >= 0 && u < 1 ? [t, u, add(a, x, t)] : null;
    };
  P.forEach((a, i) =>
    B.forEach((c, j) => {
      const h = meetAt(a, P[(i + 1) % P.length], c, B[(j + 1) % B.length]);
      if (h) X.push({ i, t: h[0], j, u: h[1], n: nodes.push(h[2]) - 1 });
    }),
  );
  if (!X.length) return inPoly(B, P[0]) ? { out: [], in: [P] } : inPoly(P, B[0]) ? null : { out: [P], in: [] };
  const ring = (Q, e, k) =>
      Q.flatMap((p, i) => [
        nodes.push(p) - 1,
        ...X.filter(x => x[e] === i)
          .sort((a, b) => a[k] - b[k])
          .map(x => x.n),
      ]),
    RP = ring(P, 'i', 't'),
    RB = ring(B, 'j', 'u'),
    next = { out: new Map(), in: new Map() },
    link = (R, S, way) =>
      R.forEach((a, i) => {
        const b = R[(i + 1) % R.length];
        way(a, b, inPoly(S, mixp(nodes[a], nodes[b], 0.5)));
      }),
    put = (m, a, b) => {
      (m.get(a) || m.set(a, []).get(a)).push(b);
    };
  link(RP, B, (a, b, on) => put(on ? next.in : next.out, a, b));
  link(RB, P, (a, b, on) => {
    if (on) {
      put(next.in, a, b);
      put(next.out, b, a);
    }
  });
  const loops = m => {
    const o = [];
    for (const [from] of m)
      while (m.get(from)?.length) {
        const L = [];
        let at = from;
        for (let go = 0; go < 4000; go++) {
          L.push(nodes[at]);
          const to = m.get(at)?.pop();
          if (to === undefined) return null;
          at = to;
          if (at === from) break;
        }
        const Q = clean(L);
        if (Q.length > 2 && Math.abs(area(Q)) > 1) o.push(Q);
      }
    return o;
  };
  const o = { out: loops(next.out), in: loops(next.in) };
  if (!o.out || !o.in || [...o.out, ...o.in].some(Q => area(Q) < 0)) return null;
  const all = [...o.out, ...o.in].reduce((s, Q) => s + area(Q), 0);
  return Math.abs(all - area(P)) > 3 + area(P) * 0.001 ? null : o;
}
// Without corners that aren't any: two in one spot, or a spike there and back.
function clean(L) {
  let Q = L.filter((p, i) => dist(p, L[(i + 1) % L.length]) > 0.05);
  for (let go = true; go && Q.length > 3;) {
    go = false;
    for (let i = 0; i < Q.length; i++) {
      const a = Q[(i + Q.length - 1) % Q.length],
        b = Q[i],
        c = Q[(i + 1) % Q.length],
        u = unit(sub(a, b)),
        v = unit(sub(c, b));
      if (u[0] * v[0] + u[1] * v[1] > 0.9985) {
        Q = Q.filter((_, k) => k !== i);
        go = true;
        break;
      }
    }
  }
  return Q;
}

// How much of a field a team can't get at: square metres farther than it reaches from any spot where it can turn.
export function waste(P, g = 3) {
  const { turn, reach } = RULES,
    [x0, y0, x1, y1] = box(P),
    nx = Math.ceil((x1 - x0) / g) + 3,
    ny = Math.ceil((y1 - y0) / g) + 3,
    inn = new Uint8Array(nx * ny),
    D = new Float32Array(nx * ny);
  for (let j = 1; j < ny - 1; j++) {
    const y = y0 + (j - 0.5) * g,
      cuts = [];
    for (let i = 0, k = P.length - 1; i < P.length; k = i++)
      if (P[i][1] > y !== P[k][1] > y) cuts.push(((P[k][0] - P[i][0]) * (y - P[i][1])) / (P[k][1] - P[i][1]) + P[i][0]);
    cuts.sort((a, b) => a - b);
    for (let q = 1; q < cuts.length; q += 2)
      for (
        let i = Math.max(1, Math.ceil((cuts[q - 1] - x0) / g + 0.5));
        i <= Math.min(nx - 2, (cuts[q] - x0) / g + 0.5);
        i++
      )
        inn[j * nx + i] = 1;
  }
  const sweep = from => {
    for (let k = 0; k < D.length; k++) D[k] = from(k) ? 0 : 1e6;
    const s = g,
      d = g * Math.SQRT2;
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i;
        D[k] = Math.min(D[k], D[k - 1] + s, D[k - nx] + s, D[k - nx - 1] + d, D[k - nx + 1] + d);
      }
    for (let j = ny - 2; j > 0; j--)
      for (let i = nx - 2; i > 0; i--) {
        const k = j * nx + i;
        D[k] = Math.min(D[k], D[k + 1] + s, D[k + nx] + s, D[k + nx + 1] + d, D[k + nx - 1] + d);
      }
  };
  sweep(k => !inn[k]);
  const core = D.map(d => (d >= turn + g / 2 ? 1 : 0));
  sweep(k => core[k]);
  let n = 0;
  for (let k = 0; k < D.length; k++) if (inn[k] && D[k] > turn + reach) n++;
  return n * g * g;
}

// The best spot for a gate. Where it was, if that is still an edge of the field; else where something leads to it, as
// near the old one as may be.
export function gateFor(P, old, way, shut = () => false) {
  if (old)
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length];
      if (
        toSeg(old, a, b) < 0.8 &&
        Math.min(dist(old, a), dist(old, b)) > 1.9 &&
        !shut(
          old,
          left(unit(sub(b, a))).map(v => -v),
        )
      )
        return old;
    }
  let best = null;
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length],
      L = dist(a, b);
    if (L < 6) return;
    const u = unit(sub(b, a)),
      n = [u[1], -u[0]],
      k = Math.max(1, Math.floor((L - 6) / 4));
    for (let j = 0; j <= k; j++) {
      const p = add(a, u, k === 1 && L < 10 ? L / 2 : 3 + ((L - 6) * j) / k),
        w = way(p, n);
      if (w == null || shut(p, n)) continue;
      const s = w + (old ? dist(p, old) / 60 : 0);
      if (!best || s < best.s) best = { s, gate: [r2(p[0]), r2(p[1]), Math.round(atan2(u[1], u[0]) * 1e3) / 1e3] };
    }
  });
  return best?.gate || null;
}

export function divide(P, groups, { gate, way = () => 0, shut } = {}) {
  const { hedge, least, side, piece } = RULES,
    take = [],
    all = [P],
    scrap = Q => area(Q) < least * 1e4 || waste(Q) > 0.45 * area(Q);
  if (scrap(P)) return { keep: [], take: all };
  let left_ = [P];
  for (const { a, shapes } of groups.slice().sort((p, q) => q.shapes.length - p.shapes.length)) {
    const c = cos(a),
      s = sin(a),
      to = ([x, y]) => [x * c + y * s, y * c - x * s],
      back = ([u, v]) => [u * c - v * s, u * s + v * c],
      next = [];
    for (const F of left_) {
      // How far the plots reach in this piece, measured along the street and square to it
      const b = [1e9, 1e9, -1e9, -1e9],
        see = p => {
          const [u, v] = to(p);
          b[0] = Math.min(b[0], u);
          b[1] = Math.min(b[1], v);
          b[2] = Math.max(b[2], u);
          b[3] = Math.max(b[3], v);
        },
        walk = (Q, R) =>
          Q.forEach((p, i) => {
            const e = Q[(i + 1) % Q.length],
              n = Math.ceil(dist(p, e));
            for (let k = 0; k < n; k++) {
              const q = mixp(p, e, k / n);
              if (inPoly(R, q)) see(q);
            }
          });
      for (const S of shapes) {
        walk(S, F);
        walk(F, S);
      }
      if ((b[2] - b[0] < 0.3 && b[3] - b[1] < 0.3) || b[0] > b[2]) {
        next.push(F);
        continue;
      }
      const lim = box(F.map(to)),
        B = [b[0] - hedge, b[1] - hedge, b[2] + hedge, b[3] + hedge],
        tries = [];
      for (let m = 0; m < 16; m++) {
        const R = B.map((v, i) => ((m >> i) & 1 ? (i < 2 ? Math.min(v, lim[i] - 9) : Math.max(v, lim[i] + 9)) : v));
        let cut = null;
        for (const nudge of [0, 0.021, 0.047]) {
          const Q = [
            [R[0] - nudge, R[1] - nudge],
            [R[2] + nudge, R[1] - nudge],
            [R[2] + nudge, R[3] + nudge],
            [R[0] - nudge, R[3] + nudge],
          ].map(back);
          if ((cut = split(F, Q))) break;
        }
        if (cut)
          tries.push({
            ...cut,
            got: cut.in.reduce((n, Q) => n + area(Q), 0),
            sides: R.filter((v, i) => (i < 2 ? v > lim[i] : v < lim[i])).length,
          });
      }
      tries.sort((p, q) => p.got - q.got);
      let best = null;
      for (const t of tries) {
        if (best && t.got + side * t.sides >= best.cost) continue;
        const keep = [],
          lost = t.in.slice();
        let cost = t.got + side * t.sides;
        for (const Q of t.out) {
          const w = waste(Q);
          if (area(Q) < least * 1e4 || w > 0.45 * area(Q)) {
            lost.push(Q);
            cost += area(Q) + side;
          } else {
            keep.push(Q);
            cost += RULES.waste * w;
          }
        }
        cost += piece * Math.max(0, keep.length - 1);
        if (!best || cost < best.cost) best = { cost, keep, lost };
      }
      if (!best) {
        take.push(F);
        continue;
      }
      next.push(...best.keep);
      take.push(...best.lost);
    }
    left_ = next;
  }
  // A gate for each part that is left. The one the old gate stands in comes first, or else the biggest: it stays the
  // field it was. A part nothing leads to can't be farmed, unless it is so big that a way will be found.
  // In a game saved before fields had gates nobody asks for one.
  const keep = [];
  for (const Q of left_) {
    if (!gate) {
      keep.push({ poly: Q });
      continue;
    }
    const g = gateFor(Q, gate, way, shut);
    if (!g && area(Q) < 1e4) take.push(Q);
    else keep.push({ poly: Q, gate: g || gateFor(Q, gate, () => 0) });
  }
  const same = q => gate && q.gate && dist(q.gate, gate) < 0.1;
  keep.sort((p, q) => same(q) - same(p) || area(q.poly) - area(p.poly));
  const tidy = Q => Q.map(p => [r2(p[0]), r2(p[1])]);
  // The outline begins where it began, if that corner is still there: the grain of the furrows hangs on it.
  return {
    keep: keep.map(({ poly, gate }) => {
      const i = P.map(p => poly.findIndex(q => dist(p, q) < 0.01)).find(k => k >= 0) ?? 0;
      return { poly: tidy([...poly.slice(i), ...poly.slice(0, i)]), gate };
    }),
    take: take.map(tidy),
  };
}
export { mean };
