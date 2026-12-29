// A building about to come down: cut into pieces that can fall separately, plus the places a fire shows itself.
import { Scene } from './core.mjs'; import { srgb } from './shade.mjs';
// What a burning building is swapped for: roof opened, more of it gone, flat.
export const STAGES = [{ ruin: .3 }, { ruin: .62 }, { ruin: 1.98, fresh: 1 }];
const CELL = 2.5, hash = (i, j, k, n) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683) ^ Math.imul(n, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 0x85ebca6b); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const site = (i, j, k) => [(i + .1 + .8 * hash(i, j, k, 1)) * CELL, (j + .1 + .8 * hash(i, j, k, 2)) * CELL, (k + .1 + .8 * hash(i, j, k, 3)) * CELL];
// Many triangles occupy the same shatter cell. Reuse their 27 candidates
// and give each site one identity across neighbouring cells.
function fractureGrid() {
  const cells = new Map(), points = new Map();
  return (x, y, z) => {
    const a = Math.floor(x / CELL), b = Math.floor(y / CELL), c = Math.floor(z / CELL), key = a + ',' + b + ',' + c;
    let near = cells.get(key);
    if (!near) {
      cells.set(key, near = []);
      for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (let k = c - 1; k <= c + 1; k++) {
        const id = i + ',' + j + ',' + k;
        if (!points.has(id)) points.set(id, site(i, j, k));
        near.push(points.get(id));
      }
    }
    let bd = Infinity, best;
    for (const p of near) {
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  };
}
// Every triangle cut to at most 2.4 m and given to the nearest of a loose grid of points. Floors are added inside, since they show once the walls go.
export function shatter(s) {
  const nearest = fractureGrid(), o = new Scene(), at = [], ids = new Set(); o.mats = s.mats.slice(); const floor = o.material({ type: 'conc', c: srgb(0x8c857a), age: .8 });
  const put = (a, b, c, m, q) => { const L = [[a, b], [b, c], [c, a]].map(([p, q]) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2), k = L.indexOf(Math.max(...L)); if (L[k] > 6) { const [p, r, t] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], h = p.map((v, i) => (v + r[i]) / 2); put(p, h, t, m, q); put(h, r, t, m, q); return; } o.tri(a, b, c, m, q); const n = nearest((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3); ids.add(n); at.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]); };
  for (let i = 0; i < s.n; i++) { const m = s.mats[s.mat[i]], p = s.pos, k = i * 9, v = [0, 3, 6].map(q => [p[k + q], p[k + q + 1], p[k + q + 2]]); if ((m.type === 'leaf' && !m.climb || m.plant) && m.org[2] < 2 || Math.max(v[0][2], v[1][2], v[2][2]) < .12) continue; put(...v, s.mat[i], s.seed[i]); } // what grows in the yard stays standing
  for (const [Q, a, b] of s.prisms || []) for (let z = a + 3.4; z < b - 2; z += 3.6) for (let i = 1; i < Q.length - 1; i++) put([...Q[0], z], [...Q[i], z], [...Q[i + 1], z], floor, .5);
  return { scene: o, centres: new Float32Array(at), pieces: ids.size };
}
const each = (s, f) => { for (let i = 0; i < s.n; i++) { const p = s.pos.subarray(i * 9, i * 9 + 9), u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], v = [p[6] - p[0], p[7] - p[1], p[8] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], A = Math.hypot(...n); if (A > 1e-6) f(s.mats[s.mat[i]], [(p[0] + p[3] + p[6]) / 3, (p[1] + p[4] + p[7]) / 3, (p[2] + p[5] + p[8]) / 3], n.map(x => x / A), A / 2); } };
// Middle and direction of each window: x, y, z, nx, ny.
export function windows(s) { const G = new Map(); each(s, (m, c, n, A) => { if (m.type !== 'glass' && m.type !== 'lit' || Math.abs(n[2]) > .5) return; const k = [...c.map((v, i) => Math.round(v / (i < 2 ? 1.6 : 2.4))), Math.round(n[0] * 2), Math.round(n[1] * 2)].join(), g = G.get(k) || [0, 0, 0, 0, 0, 0]; [...c, n[0], n[1], 1].forEach((v, i) => g[i] += v * A); G.set(k, g); }); return [...G.values()].filter(g => g[5] > .25).map(g => g.slice(0, 5).map(v => +(v / g[5]).toFixed(2))); }
// Points spread over the roofs.
export function roofSpots(s) { const o = []; let top = 0, k = 0; for (const [, , b] of s.prisms || []) top = Math.max(top, b); each(s, (m, c, n, A) => { if (n[2] < .6 || c[2] < Math.max(4, top * .4) || m.type === 'leaf') return; for (k += A; k > 3; k -= 3) o.push(c.map((v, i) => +(v + (i < 2 ? (hash(o.length, 1, i, 5) - .5) * Math.sqrt(A) * .6 : 0)).toFixed(2))); }); return o.filter((_, i) => i % Math.ceil(o.length / 160) === 0); }
