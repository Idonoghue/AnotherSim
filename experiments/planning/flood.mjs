// The finished surface. Banks spread outward from every levelled area at a
// stable slope until they meet natural ground. A wall is a line the bank may
// not cross, or may cross only after the height it holds. So a step in the
// ground can exist only at a wall, and wall heights follow from the result.
import { cross } from './geo.mjs';
import { Heap } from './levels.mjs';
import { hypot } from '../prototype/core/sums.mjs';

export const AROUND = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
const LONG = AROUND.map(([x, y]) => hypot(x, y));

// Links between neighbouring 1 m nodes that pass through a wall.
export function barriers(walls, nx, ny) {
  const cut = new Map();
  for (const w of walls)
    for (let i = 1; i < w.line.length; i++) {
      const a = w.line[i - 1],
        b = w.line[i],
        cap = w.cap ? Math.max(w.cap[i - 1], w.cap[i]) : Infinity;
      const x0 = Math.max(1, Math.floor(Math.min(a[0], b[0])) - 1),
        x1 = Math.min(nx - 2, Math.ceil(Math.max(a[0], b[0])) + 1);
      const y0 = Math.max(1, Math.floor(Math.min(a[1], b[1])) - 1),
        y1 = Math.min(ny - 2, Math.ceil(Math.max(a[1], b[1])) + 1);
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++)
          for (let d = 0; d < 4; d++) {
            const X = x + AROUND[d][0],
              Y = y + AROUND[d][1];
            if (!cross([x, y], [X, Y], a, b)) continue;
            const k = (y * nx + x) * 8 + d,
              r = (Y * nx + X) * 8 + d + 4;
            const v = cut.has(k) ? cut.get(k) + (cut.get(k) === cap ? 0 : cap) : cap;
            cut.set(k, v);
            cut.set(r, v);
          }
    }
  return cut;
}

// form: fixed finished heights, NaN elsewhere. keep(k): ground nobody may touch.
// may(source,k): whether a bank from that source may use this node.
export function flood({ G, form, nx, ny, cuts, cutSlope, fillSlope, keep, may }) {
  const Z = G.slice(),
    from = new Int32Array(G.length).fill(-1),
    trouble = [];
  for (let k = 0; k < G.length; k++)
    if (form[k] === form[k]) {
      Z[k] = form[k];
      from[k] = k;
    }
  for (const sign of [1, -1]) {
    const s = sign > 0 ? cutSlope : fillSlope,
      best = new Map(),
      heap = new Heap(),
      origin = new Map();
    const spread = (k, v, src) => {
      const x = k % nx,
        y = (k / nx) | 0;
      if (x < 1 || y < 1 || x > nx - 2 || y > ny - 2) return;
      for (let d = 0; d < 8; d++) {
        const q = k + AROUND[d][1] * nx + AROUND[d][0],
          cap = cuts.get(k * 8 + d) || 0;
        const h = v + s * LONG[d] + cap;
        if (h === Infinity) continue;
        if (form[q] === form[q]) continue;
        if (h >= sign * G[q] - 0.02 || h >= (best.get(q) ?? Infinity) - 1e-4) continue;
        if (keep(q)) {
          if (sign * G[q] - h > 0.3) trouble.push({ kind: 'protected', k, q, src, gap: sign * G[q] - h });
          continue;
        }
        if (!may(src, q)) {
          if (sign * G[q] - h > 0.3) trouble.push({ kind: 'neighbour', k, q, src, gap: sign * G[q] - h });
          continue;
        }
        best.set(q, h);
        origin.set(q, src);
        heap.push(h, q);
      }
    };
    for (let k = 0; k < G.length; k++) if (form[k] === form[k]) spread(k, sign * form[k], k);
    while (heap.size) {
      const [v, k] = heap.pop();
      if (v > best.get(k) + 1e-6) continue;
      spread(k, v, origin.get(k));
    }
    for (const [k, v] of best) {
      if (from[k] >= 0) continue;
      Z[k] = sign * v;
      from[k] = origin.get(k);
    }
  }
  // Two levels closer together than a bank allows, with no wall between them.
  const most = Math.max(cutSlope, fillSlope);
  for (let k = nx + 1; k < Z.length - nx - 1; k++)
    if (from[k] >= 0)
      for (let d = 0; d < 8; d++) {
        const q = k + AROUND[d][1] * nx + AROUND[d][0];
        if (from[q] < 0 || from[q] === from[k] || Z[q] < Z[k]) continue;
        const gap = Z[q] - Z[k] - most * LONG[d];
        if (gap < 0.3 || (form[k] === form[k] && form[q] === form[q]) || cuts.has(k * 8 + d)) continue;
        trouble.push({ kind: 'levels', k, q, src: from[k], other: from[q], gap });
      }
  return { Z, from, trouble };
}
