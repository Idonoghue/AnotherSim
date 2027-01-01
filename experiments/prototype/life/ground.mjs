// The open ground of a market: how far every spot is from the nearest thing nobody can walk through, which are the
// stalls, the hall, the trees and pumps, and the walls round it. And the spots where people stop to talk.
// Worked out once, by the worker, with every pitch taken, so a new stall never stands in anybody's way. In the place's
// frame, like the plan.
import { boxOf, grid, fill, far } from '../world/shape.mjs';
const C = 0.25;
export const FRONT = 0.4; // baskets and hen crates stand before the counters
export const CROSS = 1.6; // the steps of the market cross
export function groundOf(plan, outline, street) {
  const g = grid(boxOf(outline, 3), C),
    M = new Uint8Array(g.n),
    mark = (x, y) => {
      const k = g.cell(x, y);
      if (k >= 0) M[k] = 1;
    };
  for (const p of plan.pitches) {
    const s = Math.sin(p.a),
      c = Math.cos(p.a);
    fill(
      g,
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => [
        p.x + (c * i * p.w) / 2 - s * (j < 0 ? -p.d / 2 - FRONT : p.d / 2),
        p.y + (s * i * p.w) / 2 + c * (j < 0 ? -p.d / 2 - FRONT : p.d / 2),
      ]),
      M,
      1,
    );
  }
  if (plan.hall) fill(g, plan.hall.corners, M, 1);
  for (const q of [...(plan.isles || []), ...(plan.cross ? [{ x: plan.cross[0], y: plan.cross[1], r: CROSS }] : [])])
    fill(
      g,
      Array.from({ length: 12 }, (_, i) => [q.x + q.r * Math.cos(i * 0.5236), q.y + q.r * Math.sin(i * 0.5236)]),
      M,
      1,
    );
  outline.forEach((a, i) => {
    if (street[i]) return;
    const b = outline[(i + 1) % outline.length],
      n = Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) / C) * 1.5);
    for (let k = 0; k <= n; k++) mark(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
  });
  const { x0, y0, nx, ny } = g,
    D = far(g, k => M[k]),
    o = { x0, y0, nx, ny, c: C, D },
    free = reader(o);
  // Where people stop to talk: beside the lanes' middle lines, not on them, where a lane widens, or meets another, or
  // parts round a tree.
  const L = plan.lanes.flatMap(l => l.pts.slice(1).map((b, i) => [l.pts[i], b])),
    off = (x, y) => {
      let d = 1e9;
      for (const [a, b] of L) {
        const u = b[0] - a[0],
          v = b[1] - a[1],
          t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1)));
        d = Math.min(d, Math.hypot(x - a[0] - u * t, y - a[1] - v * t));
      }
      return d;
    },
    spots = [];
  for (let y = y0 + 1; y < y0 + ny * C - 1; y += 0.5)
    for (let x = x0 + 1; x < x0 + nx * C - 1; x += 0.5) {
      const f = free(x, y);
      if (f < 1.05 || f > 3) continue;
      const d = off(x, y);
      if (d > 0.95 && d < 2.6) spots.push([x, y, Math.min(f, 1.3) - Math.abs(d - 1.35) * 0.3]);
    }
  spots.sort((a, b) => b[2] - a[2]);
  o.talk = [];
  for (const s of spots)
    if (o.talk.length < 6 && o.talk.every(q => Math.hypot(q[0] - s[0], q[1] - s[1]) > 13))
      o.talk.push([s[0], s[1], Math.min(0.62, free(s[0], s[1]) - 0.3)]);
  return o;
}
export const reader =
  ({ x0, y0, nx, ny, c, D }) =>
  (x, y) => {
    const a = (x - x0) / c,
      b = (y - y0) / c,
      i = Math.floor(a),
      j = Math.floor(b);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return 9;
    const u = a - i,
      v = b - j,
      k = j * nx + i;
    return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + nx] * (1 - u) + D[k + nx + 1] * u) * v;
  };
