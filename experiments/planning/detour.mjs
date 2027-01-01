import { dist, nearest, resample, inPoly, cross, lengthOf, chaikin } from './geo.mjs';
import { cos, sin } from '../prototype/core/sums.mjs';

// Move shared junctions together, then try increasingly broad bows on
// either side of a blocked link. Keep its connections and reject new cuts
// through neighbouring streets. Unsolved links go to the clipping pass.
export function detours(net, g, H, space) {
  if (!H.reserves.length) return;
  const fixed = new Set(),
    margin = new Map();
  for (const e of net.edges)
    for (const id of [e.a, e.b]) {
      if (e.cls === 'road') fixed.add(id);
      margin.set(id, Math.max(margin.get(id) || 0, e.row / 2 + 3, e.cul ? 13 : 0));
    }
  const good = (p, r) => space(p) > r && inPoly(H.area, ...p) && g.brookDist.at(...p) > H.gully + r + 1;
  const moved = new Set();
  for (const [id, r] of margin) {
    const p = net.nodes[id];
    if (fixed.has(id) || space(p) > r) continue;
    let best,
      score = Infinity;
    for (let d = 2; d <= 48 && d < score; d += 2)
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 24,
          q = [p[0] + d * cos(a), p[1] + d * sin(a)];
        if (!good(q, r + 2)) continue;
        const s = d + 3 * Math.abs(g.h.at(...p) - g.h.at(...q));
        if (s < score) {
          best = q;
          score = s;
        }
      }
    if (best) {
      net.nodes[id] = best;
      moved.add(id);
    }
  }
  const omitted = new Set();
  for (const e of net.edges) {
    if (e.cls === 'road') continue;
    const r = Math.max(e.row / 2, e.cul ? 10 : 0) + 1.9;
    const a = net.nodes[e.a],
      b = net.nodes[e.b],
      L = dist(a, b);
    const changed = moved.has(e.a) || moved.has(e.b);
    if (!changed && resample(e.pts, 2).every(p => space(p) > r)) continue;
    if (changed) {
      const old = resample(e.pts, 3);
      e.pts = old.map((p, i) =>
        p.map(
          (x, k) =>
            x + (a[k] - old[0][k]) * (1 - i / (old.length - 1)) + ((b[k] - old.at(-1)[k]) * i) / (old.length - 1),
        ),
      );
      e.pts[0] = a;
      e.pts[old.length - 1] = b;
      e.len = lengthOf(e.pts);
    }
    if (L < 9 || !good(a, r) || !good(b, r)) continue;
    let best,
      score = Infinity;
    const neighbours = net.edges.filter(f => f !== e && !omitted.has(f) && nearest(f.pts, ...a).d < L + 65);
    for (const sign of [-1, 1])
      for (let d = 0; d <= Math.min(68, L * 0.75); d += 3) {
        const p = Array.from({ length: 17 }, (_, i) => {
          const t = i / 16,
            h = (sign * d * 4 * t * (1 - t)) / L;
          return [a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) * h, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) * h];
        });
        const path = chaikin(p, 1),
          len = lengthOf(path);
        if (len > score || len > 1.65 * L) break;
        const samples = resample(path, 1);
        if (!samples.every(v => good(v, r))) continue;
        if (
          neighbours.some(f =>
            path.some(
              (v, i) =>
                i &&
                f.pts.some((q, j) => {
                  if (!j) return false;
                  const hit = cross(path[i - 1], v, f.pts[j - 1], q);
                  return hit && i - 1 + hit[0] > 1e-5 && i - 1 + hit[0] < path.length - 1 - 1e-5;
                }),
            ),
          )
        )
          continue;
        let cost = len;
        for (let i = 1; i < samples.length; i++)
          cost += 12 * Math.max(0, Math.abs(g.h.at(...samples[i]) - g.h.at(...samples[i - 1])) - 0.08);
        if (cost < score) {
          score = cost;
          best = path;
        }
      }
    if (best) {
      e.pts = best;
      e.len = lengthOf(best);
      e.detour = true;
      // Two original links can fold onto the same public strip when
      // their common junction moves. Keep the wider through route.
      for (const f of neighbours)
        if (
          f.detour &&
          ((f.a === e.a && f.b === e.b) || (f.a === e.b && f.b === e.a)) &&
          best.every(p => nearest(f.pts, ...p).d < (e.row + f.row) / 2)
        )
          omitted.add(e.row > f.row ? f : e);
    }
  }
  net.edges = net.edges.filter(e => !omitted.has(e));
}
