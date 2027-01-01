// Does a kit fit a plot at all? fits() in raise.mjs looks for the best place for it, trying hundreds. This tries the
// very same places, smallest first, and stops at the first that will do. sim/check.mjs holds the two together: if
// fits() changes, change this.
import { fits, kitFor, PLAN } from '../raise.mjs';
import { KITS, ADDED } from '../kits/index.mjs';
import { read } from '../../buildings/lots.mjs';
import { sub, add, unit, left, mixp, dist, inPoly, toSeg } from '../../buildings/parcels.mjs';
const inside = (poly, a, b, tol) => {
  const n = Math.ceil(dist(a, b) / 1.5);
  for (let i = 0; i <= n; i++) {
    const q = mixp(a, b, i / n);
    if (!inPoly(poly, q) && !poly.some((p, j) => toSeg(q, p, poly[(j + 1) % poly.length]) < tol)) return false;
  }
  return true;
};
export function holds(kit, poly, street) {
  const k = kitFor(kit);
  if (!k || ADDED[k]?.whole) return !!fits(kit, poly, street);
  const [KW, KD] = (k !== kit && PLAN[kit]) || KITS[k].slice(1),
    [least, most] = ADDED[k] ? ADDED[k].stretch || [0.75, 1.25] : k !== kit ? [0.75, 1.25] : [0.5, 1.25];
  let area = 0,
    round = 0;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    area += p[0] * q[1] - q[0] * p[1];
    round += dist(p, q);
  });
  if (KW * least * KD * least > Math.abs(area) / 2 + round * 0.1 + 1) return false;
  for (const run of read(poly, street))
    for (const l of run.legs) {
      const L = dist(l[0], l.at(-1));
      if (L < KW * least) continue;
      const d = unit(sub(l.at(-1), l[0])),
        n = left(d),
        back = p => (p[0] - l[0][0]) * n[0] + (p[1] - l[0][1]) * n[1],
        bow = Math.max(0, ...l.map(back)),
        deep = Math.max(...poly.map(back)) + 0.11 - bow,
        Ds = [],
        Ws = [];
      for (let D = KD * most; D >= KD * least; D -= 0.5) if (D <= deep) Ds.push(D);
      for (let W = Math.min(L, KW * most); W >= KW * least; W -= 0.5) Ws.push(W);
      for (const D of Ds.reverse())
        for (let i = Ws.length - 1; i >= 0; i--) {
          const W = Ws[i];
          for (let t = 0; t <= L - W + 0.01; t += Math.max(0.5, (L - W) / 8)) {
            const p = add(add(l[0], d, t), n, bow),
              e = add(p, d, W),
              Q = [p, e, add(e, n, D), add(p, n, D)];
            if (
              Q.every(q => inPoly(poly, q) || poly.some((v, j) => toSeg(q, v, poly[(j + 1) % poly.length]) < 0.1)) &&
              Q.every((q, j) => inside(poly, q, Q[(j + 1) % 4], 0.1))
            )
              return true;
          }
        }
    }
  return false;
}
