// Where a workplace's triangles go, by surface, in each state. node kits/look-works-count.mjs pit [style] [seed]
import { Scene } from '../../buildings/core.mjs';
import { make } from '../../buildings/kits.mjs';
import { ADDED } from './index.mjs';
const [, , kit = 'mill', style, seed = 3] = process.argv,
  A = ADDED[kit];
for (const y of style ? [style] : Object.keys(A.styles))
  for (const e of [0, 'vac', 3, 9, 18, 30, 45, 60, 90, 120]) {
    const s = new Scene();
    s.info = {};
    const st = e === 'vac' ? { vac: true, year: 1904 } : { empty: e, year: 1904 + e },
      t = performance.now();
    make(s, kit, +seed, { built: 1880, age: 0.3, style: y, ...st }, A.W, A.D);
    const ms = performance.now() - t;
    const by = {};
    let low = {};
    for (let i = 0; i < s.n; i++) {
      const k = s.mats[s.mat[i]].type;
      by[k] = (by[k] || 0) + 1;
      for (let j = 0; j < 3; j++)
        if (s.pos[i * 9 + j * 3 + 2] < -0.01) low[k] = Math.min(low[k] ?? 0, s.pos[i * 9 + j * 3 + 2]);
    }
    console.log(
      kit,
      y,
      String(e).padStart(3),
      String(s.n).padStart(7),
      `${ms.toFixed(0)} ms`,
      Object.entries(by)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, n]) => `${k} ${n}`)
        .join(', '),
      'low',
      JSON.stringify(low),
    );
  }
