// What room a plot has for a kit, by the kit's card: size, stretch, whether it takes the whole plot, and homes. Rules,
// land and drawings ask here, and none of them has to know a drawing for it.
//   fits(kit, poly, street)    the biggest rectangle for it: { at, a, W, D, Q }, or null
//   holds(kit, poly, street)   is there any? The same answer, much quicker
//   homesIn(kit, W, D)         homes in a building of that size
// poly: corners counter-clockwise, in any frame. street: a flag for each edge.
import { G } from './game.mjs';
import { cos, atan2, sin } from './sums.mjs';
import { add, dist, facing, inPoly, left, mixp, read, sub, toSeg, unit } from '../../buildings/parcels.mjs';

const cardOf = kit => {
  const c = G.kits[kit];
  if (!c) throw Error(`no kit called ${kit}`);
  return c;
};
// Left out on a card: a quarter either way
const stretchOf = c => c.stretch ?? [0.75, 1.25];

export function homesIn(kit, W) {
  const n = cardOf(kit).homes;
  return typeof n === 'object' ? Math.max(2, Math.round(W / n.each)) : (n ?? 0);
}

// For a kit that takes the whole of its plot: the box round the plot, turned by a
export function boxed(poly, a) {
  const c = cos(a),
    n = sin(a),
    X = poly.map(([x, y]) => x * c + y * n),
    Y = poly.map(([x, y]) => y * c - x * n),
    x0 = Math.min(...X),
    y0 = Math.min(...Y),
    W = Math.max(...X) - x0,
    D = Math.max(...Y) - y0,
    at = (u, v) => [(x0 + u) * c - (y0 + v) * n, (x0 + u) * n + (y0 + v) * c];
  return { at: at(0, 0), a, W, D, Q: [at(0, 0), at(W, 0), at(W, D), at(0, D)] };
}
const inside = (poly, a, b, tol) => {
  const n = Math.ceil(dist(a, b) / 1.5);
  for (let i = 0; i <= n; i++) {
    /** @type {any} */
    const q = mixp(a, b, i / n);
    if (!inPoly(poly, q) && !poly.some((p, j) => toSeg(q, p, poly[(j + 1) % poly.length]) < tol)) return false;
  }
  return true;
};
const lies = (poly, Q) =>
  Q.every(q => inPoly(poly, q) || poly.some((p, j) => toSeg(q, p, poly[(j + 1) % poly.length]) < 0.1)) &&
  Q.every((q, i) => inside(poly, q, Q[(i + 1) % 4], 0.1));
// Every stretch of street with the depths and widths that could stand along it, the greatest first
function* fronts(kit, poly, street) {
  const c = cardOf(kit),
    [KW, KD] = c.size,
    [least, most] = stretchOf(c);
  for (const run of read(poly, street))
    for (const l of run.legs) {
      const L = dist(l[0], l.at(-1));
      if (L < KW * least) continue;
      const d = unit(sub(l.at(-1), l[0])),
        n = left(d),
        back = p => (p[0] - l[0][0]) * n[0] + (p[1] - l[0][1]) * n[1],
        bow = Math.max(0, ...l.map(back)),
        deep = Math.max(...poly.map(back)) + 0.11 - bow, // beyond it there is nothing of the plot
        Ds = [],
        Ws = [];
      for (let D = KD * most; D >= KD * least; D -= 0.5) if (D <= deep) Ds.push(D);
      for (let W = Math.min(L, KW * most); W >= KW * least; W -= 0.5) Ws.push(W);
      // The rectangles of that size along it, from one end to the other
      const along = function* (W, D) {
        for (let t = 0; t <= L - W + 0.01; t += Math.max(0.5, (L - W) / 8)) {
          const p = add(add(l[0], d, t), n, bow),
            e = add(p, d, W);
          yield [p, e, add(e, n, D), add(p, n, D)];
        }
      };
      yield { a: atan2(d[1], d[0]), Ds, Ws, along };
    }
}
// turned: for a kit that takes the whole plot, the angle its drawing wants. Left out: squared to its longest street
// front
export function fits(kit, poly, street, turned) {
  if (cardOf(kit).whole) return boxed(poly, turned ?? facing(poly, street));
  let best = null;
  for (const { a, Ds, Ws, along } of fronts(kit, poly, street))
    for (const D of Ds)
      for (const W of Ws) {
        if (best && W * D <= best.W * best.D) break;
        for (const Q of along(W, D))
          if (lies(poly, Q)) {
            best = { at: Q[0], a, W, D, Q };
            break;
          }
      }
  return best;
}
// Tries the very same places, smallest first, and stops at the first that will do
export function holds(kit, poly, street) {
  const c = cardOf(kit);
  if (c.whole) return true;
  const least = stretchOf(c)[0];
  let area = 0,
    round = 0;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    area += p[0] * q[1] - q[0] * p[1];
    round += dist(p, q);
  });
  if (c.size[0] * least * c.size[1] * least > Math.abs(area) / 2 + round * 0.1 + 1) return false;
  for (const { Ds, Ws, along } of fronts(kit, poly, street))
    for (const D of Ds.reverse())
      for (let i = Ws.length - 1; i >= 0; i--) for (const Q of along(Ws[i], D)) if (lies(poly, Q)) return true;
  return false;
}
