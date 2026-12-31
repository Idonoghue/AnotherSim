// Period homes on the made region's real plots.
//   node look-homes-world.mjs                                   every building of world/make.mjs through raise(): does
//   it fit, does it build, what does it cost
//   node look-homes-world.mjs view <place> [x y] [half] [ppm] [rot] [name]   a picture, on the processor, of what
//   stands round (x, y) in the place's own frame; or round the first <kit>: view marrable shop
import path from 'node:path';
import { load } from '../world/make.mjs';
import { raise } from '../raise.mjs';
import { ADD } from './homes.mjs';
import { Scene } from '../../buildings/core.mjs';
import { camera, fit, render } from '../../buildings/trace.mjs';
import { resolve, LIGHT, png } from '../../buildings/image.mjs';
import { srgb } from '../../buildings/shade.mjs';
const w = await load(1),
  [what, ...a] = process.argv.slice(2);
if (what === 'view') {
  let [place, x, y, half = 45, ppm = 8, rot = 0, name = 'view'] = a;
  if (isNaN(+x)) {
    const L = Object.values(w.buildings).filter(b => b.place === place && b.kit === x),
      n = +y || 0,
      p = w.plots[L[n % L.length].plot].poly,
      at = w.places[place].at;
    name = x;
    x = p[0][0] - at[0];
    y = p[0][1] - at[1];
  }
  x = +x;
  y = +y;
  half = +half;
  const at = w.places[place].at,
    s = new Scene();
  s.info = {};
  const G = s.material({ type: 'grass', c: srgb(0x52663a), age: 0 }),
    R = s.material({ type: 'road', c: srgb(0x8a7c66), age: 0.3 }),
    K = s.material({ type: 'walk', c: srgb(0x9c9080), age: 0.3 });
  let n = 0;
  s.quad(
    [x - half * 1.4, y - half * 1.4, -0.02],
    [x + half * 1.4, y - half * 1.4, -0.02],
    [x + half * 1.4, y + half * 1.4, -0.02],
    [x - half * 1.4, y + half * 1.4, -0.02],
    G,
  );
  for (const q of Object.values(w.streets))
    if (q.place === place)
      for (const [wd, m, z] of [
        [q.w / 2 + (q.walk || 0), K, 0],
        [q.w / 2, R, 0.02],
      ])
        for (let i = 1; i < q.pts.length; i++) {
          const p = q.pts[i - 1],
            e = q.pts[i],
            X = p[0] - at[0],
            Y = p[1] - at[1],
            U = e[0] - at[0],
            V = e[1] - at[1];
          if (Math.hypot((X + U) / 2 - x, (Y + V) / 2 - y) > half * 1.5) continue;
          const L = Math.hypot(U - X, V - Y) || 1,
            dx = (-(V - Y) / L) * wd,
            dy = ((U - X) / L) * wd,
            ex = ((U - X) / L) * 0.8,
            ey = ((V - Y) / L) * 0.8;
          s.quad(
            [X - ex - dx, Y - ey - dy, z],
            [U + ex - dx, V + ey - dy, z],
            [U + ex + dx, V + ey + dy, z],
            [X - ex + dx, Y - ey + dy, z],
            m,
          );
        }
  for (const b of Object.values(w.buildings)) {
    if (b.place !== place || b.gone != null) continue;
    const p = w.plots[b.plot].poly,
      cx = p.reduce((t, q) => t + q[0], 0) / p.length - at[0],
      cy = p.reduce((t, q) => t + q[1], 0) / p.length - at[1];
    if (Math.hypot(cx - x, cy - y) > half) continue;
    const o = raise(w, b.id).s,
      map = o.mats.map(m => s.material(m));
    s.mats.splice(s.mats.length - o.mats.length, o.mats.length, ...o.mats);
    for (let i = 0; i < o.n; i++) {
      const q = o.pos.subarray(i * 9, i * 9 + 9);
      s.tri([q[0], q[1], q[2]], [q[3], q[4], q[5]], [q[6], q[7], q[8]], map[o.mat[i]], o.seed[i]);
    }
    s.masses.push(...o.masses);
    n++;
  }
  const c = { ...camera(+rot, 5), ppm: +ppm },
    f = path.join(import.meta.dirname, '..', 'out', `homes-${name}-in-${place}.png`),
    h = half * 0.8,
    img = resolve(
      await render(
        s,
        fit(
          [
            [x - h, y - h, 0],
            [x + h, y - h, 0],
            [x + h, y + h, 0],
            [x - h, y + h, 0],
          ],
          c,
        ),
        c,
        { ss: 2, sky: 2, lamps: 0 },
      ),
      LIGHT.day,
    );
  png(f, img);
  console.log(f, img.w, img.h, n, 'buildings', s.n, 'triangles');
} else {
  const by = {};
  let bad = 0,
    sum = 0;
  for (const id in w.buildings) {
    const b = w.buildings[id],
      k = (by[b.kit] ||= { n: 0, stand: 0, W: [], D: [], tris: [], mid: 0, homes: 0, made: 0 });
    try {
      const q = raise(w, id);
      k.n++;
      if (q.stand) k.stand++;
      k.W.push(q.W);
      k.D.push(q.D);
      k.tris.push(q.s.n);
      sum += q.s.n;
      const j = w.plots[b.plot].join;
      if (j?.[0] && j?.[1]) k.mid++;
      k.homes += b.homes;
      k.made += ADD[b.kit]?.homes?.(q.W, q.D, {}) || 0;
    } catch (e) {
      bad++;
      if (bad < 12) console.log('FAILED', id, b.kit, e.message);
    }
  }
  const pc = (L, p) => (L.sort((q, z) => q - z), L[Math.floor(p * (L.length - 1))]);
  console.table(
    Object.fromEntries(
      Object.entries(by).map(([k, v]) => [
        k,
        {
          n: v.n,
          standIn: v.stand,
          joined: v.mid,
          W: [0, 0.5, 1].map(p => pc(v.W, p).toFixed(1)).join(' '),
          D: [0, 0.5, 1].map(p => pc(v.D, p).toFixed(1)).join(' '),
          triangles: [0.5, 1].map(p => pc(v.tris, p)).join(' '),
          homesInRecord: v.homes,
          homesByKit: v.made,
        },
      ]),
    ),
  );
  console.log('triangles in all', sum, 'failed', bad);
  process.exitCode = bad ? 1 : 0;
}
