// node route.mjs     Works out where the roads between places run and writes roads.mjs. Run it again only if the ground
// or the drawn lines change.
// Each road takes the cheapest way over the ground: length, climbing, soft ground and wading all cost. It keeps near
// the line the old map drew, and joins a road that is already there.
import fs from 'node:fs';
import path from 'node:path';
const file = path.join(import.meta.dirname, 'roads.mjs');
if (!fs.existsSync(file)) fs.writeFileSync(file, 'export const ROUTES = {};\n');
const { height, marsh, line, DRAWN, CENTRES, RIVER, BROOK, HALF, BOUNDS } = await import('./region.mjs'),
  { chaikin, simplify, relax, resample } = await import('../../planning/geo.mjs');
const C = 20,
  nx = Math.floor(BOUNDS[2] / C) + 1,
  ny = Math.floor(BOUNDS[3] / C) + 1,
  Z = new Float32Array(nx * ny),
  base = new Float32Array(nx * ny);
for (let j = 0; j < ny; j++)
  for (let i = 0; i < nx; i++) {
    const x = i * C,
      y = j * C,
      k = j * nx + i,
      r = RIVER.d(x, y);
    Z[k] = height(x, y);
    base[k] = 1 + 1.6 * marsh(x, y) + (r < HALF + 6 ? 60 : r < 70 ? 0.8 : 0) + (BROOK.d(x, y) < 12 ? 2 : 0);
  }
const MOVES = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
    [2, 1],
    [1, 2],
    [-1, 2],
    [-2, 1],
    [-2, -1],
    [-1, -2],
    [1, -2],
    [2, -1],
  ],
  used = new Uint8Array(nx * ny),
  out = {};
const order = [
  'marrable-cray',
  'marrable-lowmere',
  'marrable-holm',
  'marrable-stennet',
  'marrable-gant',
  'holm-stennet',
  'lowmere-gant',
];
for (const id of order) {
  const D = line(DRAWN[id]),
    [A, B] = id.split('-').map(k => CENTRES[k]),
    key = p => Math.round(p[1] / C) * nx + Math.round(p[0] / C),
    cost = new Float64Array(nx * ny).fill(1e18),
    prev = new Int32Array(nx * ny).fill(-1),
    heap = [];
  const push = (d, k) => {
      let i = heap.push([d, k]) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    },
    pop = () => {
      const r = heap[0],
        l = heap.pop();
      if (heap.length) {
        heap[0] = l;
        for (let i = 0; ;) {
          let m = i;
          for (const a of [2 * i + 1, 2 * i + 2]) if (a < heap.length && heap[a][0] < heap[m][0]) m = a;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return r;
    };
  const s = key(A),
    t = key(B);
  cost[s] = 0;
  push(0, s);
  while (heap.length) {
    const [d, k] = pop();
    if (d > cost[k]) continue;
    if (k === t) break;
    const i = k % nx,
      j = (k / nx) | 0;
    for (const [a, b] of MOVES) {
      const x = i + a,
        y = j + b;
      if (x < 0 || y < 0 || x >= nx || y >= ny) continue;
      const q = y * nx + x,
        l = Math.hypot(a, b) * C,
        g = Math.abs(Z[q] - Z[k]) / l,
        off = D.d(x * C, y * C),
        w =
          d +
          l *
            ((base[q] > 40 && off < 40 ? 4 : base[q]) +
              150 * g * g +
              50 * Math.max(0, g - 0.06) +
              0.3 * (off / 260) ** 2) *
            (used[q] ? 0.5 : 1);
      if (w < cost[q]) {
        cost[q] = w;
        prev[q] = k;
        push(w, q);
      }
    }
  }
  const p = [];
  for (let k = t; k >= 0; k = prev[k]) p.push([(k % nx) * C, Math.floor(k / nx) * C]);
  p.reverse();
  for (const q of resample(p, 8)) used[key(q)] = 1;
  p[0] = A;
  p[p.length - 1] = B;
  // Where it runs along an older road it takes that road's own line, so the two never lie side by side.
  let r = relax(resample(chaikin(simplify(p, 6), 3), 12), 9);
  for (const [other, q] of Object.entries(out)) {
    if (!id.split('-').some(e => other.split('-').includes(e))) continue;
    const O = line(q),
      near = r.map(v => O.near(...v));
    let n = 0;
    while (n < r.length && near[n].d < 26) n++;
    if (n > 3 && id.split('-')[0] === other.split('-')[0]) {
      const cut = near[n - 1].s;
      const head = [];
      for (let u = 0; u < cut; u += 12) head.push(O.at(u).slice(0, 2));
      r = [...head, ...relax([O.at(cut).slice(0, 2), ...r.slice(n + 1)], 6)];
    }
  }
  out[id] = simplify(r, 0.6).map(q => q.map(v => Math.round(v * 10) / 10));
  let climb = 0,
    steep = 0,
    L = 0;
  const f = resample(out[id], 20);
  for (let i = 1; i < f.length; i++) {
    const g = Math.abs(height(...f[i]) - height(...f[i - 1])) / 20;
    climb += g * 20;
    steep = Math.max(steep, RIVER.d(...f[i]) < HALF + 25 ? 0 : g);
    L += 20;
  }
  const f5 = resample(out[id], 100);
  let hard = 0;
  for (let i = 1; i < f5.length; i++) hard = Math.max(hard, Math.abs(height(...f5[i]) - height(...f5[i - 1])) / 100);
  console.log(
    id,
    (L / 1000).toFixed(2),
    'km, climbs',
    climb.toFixed(0),
    'm, steepest 20 m',
    (steep * 100).toFixed(1) + '%, steepest 100 m',
    (hard * 100).toFixed(1) + '%',
    out[id].length,
    'points',
  );
}
fs.writeFileSync(
  file,
  '// Made by route.mjs. Region metres, y north.\nexport const ROUTES = {\n' +
    Object.keys(DRAWN)
      .map(k => `  '${k}': ${JSON.stringify(out[k])},`)
      .join('\n') +
    '\n};\n',
);
