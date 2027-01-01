// node look-homes.mjs <what> [kit] [...]   Pictures of the homes, on the processor only, into ../out.
//   sheet <kit> [n] [rot] [px per metre]   n seeds of one kit        styles <kit> [rot] [ppm]   one of every style
//   one <kit> <seed> [style] [ppm]         four sides of one         states <kit> [seed]        kept, worn, then
//   standing empty for years
//   street [kit] [rot] [ppm]               a row of seeds on real plots, both sides of a lane
//   sizes <kit> [ppm] [seed]               the smallest and largest plots it must accept
//   pair <kit> [ppm] [years] [rot]         every style, in use and standing empty, side by side
//   years <kit> [seeds, by commas] [ppm] [rot] [style]   the same plot after 0, 1, 3, 8, 20 and 50 years of being lived
//   in
//   fresh cottage <years, by commas> [rot] [ppm]   ten new cottages side by side, that many years on
//   village <kits> [ages, as 60 or 60e14 for 14 years empty] [rot] [ppm] [turn]   ten in a row at each age: what grows
//   on their walls
//   story <kit> [seed] [ppm]               lived in for twelve years, empty for one, three and six, then lived in again
//   for 0, 1, 3 and 8
//   grow <kit> [seeds]                     what each step of sim/ adds and takes: how many steps, and does anything
//   else move
//   check [seeds]                          every kit, style, state and size: broken numbers, plot edges, repeatability,
//   triangle counts
import path from 'node:path';
import { Scene, rng } from '../../buildings/core.mjs';
import { make, KITS } from './index.mjs';
import { camera, fit, bounds, render } from '../../buildings/trace.mjs';
import { resolve, LIGHT, png, sheet } from '../../buildings/image.mjs';
import { srgb } from '../../buildings/shade.mjs';
import { turn } from '../../buildings/lots.mjs';
import { ADDED } from './index.mjs';
import { G } from '../core/game.mjs';
import { ADD as HOMES } from './homes.mjs';
import { step } from '../sim/settling.mjs';
import { packMesh } from '../../buildings/gpu-worker.mjs';
// Each with the size from its card
const ADD = Object.fromEntries(Object.keys(HOMES).map(k => [k, ADDED[k]]));
// Raising a model proves little: it must also pack for the graphics card, with every number a number.
const packed = s => {
  const m = packMesh(s),
    f = new Float32Array(m.buf);
  if (m.mats.some(v => !Number.isFinite(v))) throw Error('a material with a broken number');
  for (let i = 0; i < f.length; i += 5 * 97)
    if (!Number.isFinite(f[i] + f[i + 1] + f[i + 2])) throw Error('a corner with a broken number');
};
const [what = 'check', kit = 'cottage', ...rest] = process.argv.slice(2),
  OUT = path.join(import.meta.dirname, '..', 'out'),
  cam = (rot = 0, ppm = 7) => ({ ...camera(rot, 5), ppm }),
  STATE = { year: 1904 },
  builtFor = (k, name, q) => {
    const { from, until } = G.kits[k].styles[name].years;
    return Math.round(rng(q * 31 + 7).range(Math.max(1830, from + 3), Math.min(1903, until - 3)));
  };
const sceneOf = (k, seed, st = {}, W = ADD[k].W, D = ADD[k].D, lod) => {
  const s = Object.assign(new Scene(), lod);
  s.info = {};
  const h = make(s, k, seed, { ...STATE, built: 1850 + ((seed * 37) % 54), ...st }, W, D);
  s.h = h;
  return s;
};
const turn_ = (s, x) => turn(s, [x, 0], 0);
const shot = async (s, c, o = {}) =>
  resolve(await render(s, fit(bounds(s), c), c, { ss: 3, sky: 2, ...o }), LIGHT[o.light || 'day']);
const save = (name, img) => {
  const f = path.join(OUT, name);
  png(f, img);
  console.log(f, img.w, img.h);
};
const E = {
  async sheet(n = 24, rot = 0, ppm = 7) {
    const cells = [];
    for (let q = 1; q <= n; q++) {
      const z = rng(q * 7 + 3),
        s = sceneOf(kit, q, {}, ADD[kit].W * z.range(0.85, 1.15), ADD[kit].D * z.range(0.9, 1.1));
      cells.push(await shot(s, cam(+rot, +ppm)));
    }
    save(`homes-${kit}-sheet${+rot ? '-r' + rot : ''}.png`, sheet(cells, Math.min(8, Math.ceil(Math.sqrt(n * 1.8)))));
  },
  async styles(rot = 0, ppm = 11) {
    const cells = [];
    for (const name in ADD[kit].styles)
      for (const q of [3, 8])
        cells.push(await shot(sceneOf(kit, q, { style: name, built: builtFor(kit, name, q) }), cam(+rot, +ppm)));
    save(`homes-${kit}-styles${+rot ? '-r' + rot : ''}.png`, sheet(cells, Math.min(6, cells.length)));
  },
  async one(seed = 1, style, ppm = 20) {
    const cells = [];
    for (let rot = 0; rot < 4; rot++)
      cells.push(
        await shot(
          sceneOf(kit, +seed, {
            style: style === '-' ? undefined : style,
            ...(ADD[kit].styles[style] ? { built: builtFor(kit, style, +seed) } : {}),
          }),
          cam(rot, +ppm),
        ),
      );
    save(`homes-${kit}-one.png`, sheet(cells, 2));
  },
  async states(seed = 4, style) {
    const cells = [];
    for (const q of [+seed, +seed + 5])
      for (const st of [
        { built: 1902 },
        { built: 1852 },
        { age: 0.75 },
        { vac: true },
        { empty: 2 },
        { empty: 6 },
        { empty: 14 },
        { empty: 26 },
        { empty: 60 },
        { ruin: 0.5 },
      ])
        cells.push(await shot(sceneOf(kit, q, { built: 1870, style, ...st }), cam(0, 9)));
    save(`homes-${kit}-states.png`, sheet(cells, 10));
  },
  async sizes(ppm = 9, seed = 3) {
    const A = ADD[kit],
      [a, b] = A.stretch || [0.75, 1.25],
      cells = [];
    for (const [i, [x, y]] of [
      [a, a],
      [a, b],
      [b, a],
      [b, b],
      [1, 1],
    ].entries())
      for (const q of [0, 1])
        cells.push(await shot(sceneOf(kit, +seed + i + q * 5, {}, A.W * x, A.D * y), cam(0, +ppm)));
    save(`homes-${kit}-sizes.png`, sheet(cells, 5));
  },
  async pair(ppm = 7, yrs = 1, rot = 0) {
    const cells = [];
    for (const [i, name] of Object.keys(ADD[kit].styles).entries())
      for (const empty of [0, +yrs])
        cells.push(
          await shot(sceneOf(kit, i + 11, { style: name, built: builtFor(kit, name, i + 11), empty }), cam(+rot, +ppm)),
        );
    save(`homes-${kit}-pair.png`, sheet(cells, +ppm > 14 ? 4 : 8));
  },
  async street(rot = 0, ppm = 11, n = 10) {
    const s = new Scene();
    s.info = {};
    const w = [],
      road = s.material({ type: 'dirt', c: srgb(0x8a7c62), age: 0.3 }),
      verge = s.material({ type: 'grass', c: srgb(0x4c6638), age: 0 }),
      K = kit.split(',');
    let L = 0;
    for (const flip of [0, 1]) {
      let x = 0;
      for (let q = 0; q < n; q++) {
        const z = rng(q * 13 + flip * 57 + 5),
          k = K.length > 1 ? z.pick(K) : K[0],
          A = ADD[k],
          W = A.W * z.range(0.85, 1.15),
          D = A.D,
          one = sceneOf(k, q + 1 + flip * 40, { built: 1850 + Math.floor(z() * 50) }, W, D);
        turn(one, flip ? [x + W, 9] : [x, 0], 0);
        const map = one.mats.map(m => s.material({ ...m, org: [0, 0, m.org[2]] }));
        for (let i = 0; i < one.n; i++) {
          const p = one.pos.subarray(i * 9, i * 9 + 9),
            f = flip ? v => [-v[0] + 2 * (x + W) - 0, -v[1], v[2]] : v => v,
            tr = j => {
              const v = [p[j], p[j + 1], p[j + 2]];
              return flip ? [2 * (x + W) - W - v[0] + W - 0, 9 - v[1] - 0, v[2]] : v;
            };
          void f;
          s.tri(tr(0), tr(3), tr(6), map[one.mat[i]], one.seed[i]);
        }
        x += W;
      }
      L = Math.max(L, x);
    }
    s.quad([-3, -17, 0], [L + 3, -17, 0], [L + 3, -17, 0], [-3, -17, 0], verge);
    s.quad([-3, -9, 0.01], [L + 3, -9, 0.01], [L + 3, 0, 0.01], [-3, 0, 0.01], road);
    console.log('triangles', s.n);
    save(`homes-street${rot ? '-r' + rot : ''}.png`, await shot(s, cam(+rot, +ppm)));
  },
  async years(seeds = '3,8,14', ppm = 13, rot = 0, style) {
    const cells = [];
    for (const q of String(seeds).split(','))
      for (const y of [0, 1, 3, 8, 20, 50]) {
        const s = sceneOf(kit, +q, {
          style,
          built: style ? builtFor(kit, style, +q) : 1850 + ((q * 37) % 54),
          settled: y,
        });
        console.log(kit, q, 'after', y, 'years:', s.n, 'triangles');
        cells.push(await shot(s, cam(+rot, +ppm)));
      }
    save(`settle-${kit}${+rot ? '-r' + rot : ''}.png`, sheet(cells, 6));
  },
  async fresh(yrs = '0,2,5,15', rot = 0, ppm = 11) {
    const cells = [];
    for (const y of String(yrs).split(',')) {
      const s = new Scene();
      s.info = {};
      const road = s.material({ type: 'dirt', c: srgb(0x8a7c62), age: 0.3 }),
        grass = s.material({ type: 'grass', c: srgb(0x4c6638), age: 0 });
      let x = 0;
      for (let q = 0; q < 10; q++) {
        const W = 12 * rng(q * 13 + 5).range(0.9, 1.1),
          one = sceneOf('cottage', q + 61, { built: 1904, year: 1904 + +y, settled: +y }, W, 26),
          map = one.mats.map(m => s.material(m));
        turn(one, [x, 0], 0);
        for (let i = 0; i < one.n; i++) {
          const p = one.pos,
            k = i * 9;
          s.tri(
            [p[k], p[k + 1], p[k + 2]],
            [p[k + 3], p[k + 4], p[k + 5]],
            [p[k + 6], p[k + 7], p[k + 8]],
            map[one.mat[i]],
            one.seed[i],
          );
        }
        x += W;
      }
      s.quad([-3, -7, 0.01], [x + 3, -7, 0.01], [x + 3, 0, 0.01], [-3, 0, 0.01], road);
      s.quad([-6, -12, 0], [x + 6, -12, 0], [x + 6, 34, 0], [-6, 34, 0], grass);
      cells.push(await shot(s, cam(+rot, +ppm)));
    }
    save('settle-street.png', sheet(cells, 1));
  },
  async village(ages = '5,20,60,60e14', rot = 0, ppm = 9, turn = 0) {
    const cells = [],
      K = kit.split(',');
    for (const age of String(ages).split(',')) {
      const [y, e = 0] = age.split('e').map(Number),
        s = new Scene();
      s.info = {};
      const road = s.material({ type: 'dirt', c: srgb(0x8a7c62), age: 0.3 }),
        grass = s.material({ type: 'grass', c: srgb(0x4c6638), age: 0 });
      let x = 0;
      const grown = [];
      for (let q = 0; q < 10; q++) {
        const k = K[q % K.length],
          W = ADD[k].W * rng(q * 13 + 5).range(0.9, 1.1),
          one = sceneOf(
            k,
            q + 61,
            {
              style:
                k === 'cottage'
                  ? [
                      'brick',
                      'stone',
                      'limewash',
                      'weatherboard',
                      'brick',
                      'estate',
                      'stone',
                      'tarred',
                      'limewash',
                      'brick',
                    ][q]
                  : undefined,
              built: 1904 - y - e,
              year: 1904,
              settled: y,
              empty: e,
              turn: +turn,
              damp: 0.45,
              town: 0.2,
            },
            W,
            ADD[k].D,
          ),
          map = one.mats.map(m => s.material(m));
        grown.push(...(one.info.creepers || []).map(c => c.join(' ')));
        turn_(one, x);
        for (let i = 0; i < one.n; i++) {
          const p = one.pos,
            k = i * 9;
          s.tri(
            [p[k], p[k + 1], p[k + 2]],
            [p[k + 3], p[k + 4], p[k + 5]],
            [p[k + 6], p[k + 7], p[k + 8]],
            map[one.mat[i]],
            one.seed[i],
          );
        }
        x += W;
      }
      s.quad([-3, -7, 0.01], [x + 3, -7, 0.01], [x + 3, 0, 0.01], [-3, 0, 0.01], road);
      s.quad([-6, -12, 0], [x + 6, -12, 0], [x + 6, 34, 0], [-6, 34, 0], grass);
      console.log(age, 'years:', s.n, 'triangles;', grown.join(', '));
      cells.push(await shot(s, cam(+rot, +ppm)));
    }
    save(`weather-${K.join('-')}${+rot ? '-r' + rot : ''}.png`, sheet(cells, 1));
  },
  async story(seed = 8, ppm = 13) {
    const cells = [];
    for (const st of [
      { settled: 12 },
      { settled: 12, empty: 1 },
      { settled: 12, empty: 3 },
      { settled: 12, empty: 6 },
      { settled: 12, again: 12 },
      { settled: 13, again: 12 },
      { settled: 15, again: 12 },
      { settled: 20, again: 12 },
    ])
      cells.push(await shot(sceneOf(kit, +seed, { built: 1892, year: 1904, ...st }), cam(0, +ppm)));
    save(`settle-story-${kit}.png`, sheet(cells, 4));
  },
  grow(seeds = 40) {
    for (const k of kit === 'all' ? Object.keys(ADD) : kit.split(',')) {
      let steps = 0,
        idle = 0,
        kept = 0,
        had = 0,
        most = 0;
      const key = (s, i) => s.pos.subarray(i * 9, i * 9 + 9).join();
      for (let q = 1; q <= seeds; q++) {
        const st = { built: 1880 };
        let y = 0,
          was = sceneOf(k, q, { ...st, settled: 0 }),
          W = new Set(Array.from({ length: was.n }, (_, i) => key(was, i)));
        while ((y = step(k, q, y)) < 1e3) {
          const now = sceneOf(k, q, { ...st, settled: y }),
            N = new Set(Array.from({ length: now.n }, (_, i) => key(now, i)));
          let same = 0;
          for (const t of W) if (N.has(t)) same++;
          steps++;
          if (same === W.size && N.size === W.size) idle++;
          kept += same;
          had += W.size;
          most = Math.max(most, 1 - same / W.size);
          W = N;
        }
      }
      console.log(
        k.padEnd(9),
        (steps / seeds).toFixed(1),
        'steps in all,',
        idle,
        'of',
        steps,
        'changed nothing,',
        ((100 * kept) / had).toFixed(1) + '% of the triangles stay from one step to the next, at worst',
        (100 - 100 * most).toFixed(0) + '%',
      );
    }
  },
  check(seeds = 60) {
    let bad = 0,
      N = 0;
    const say = (...a) => {
      bad++;
      if (bad < 30) console.log(...a);
    };
    for (const k of kit === 'all' ? Object.keys(ADD) : kit.split(',')) {
      const A = ADD[k],
        [lo, hi] = A.stretch || [0.75, 1.25],
        tris = [],
        far = [],
        over = [0, 0, 0, 0],
        leafy = [0, 0, 0, 0],
        names = {},
        styles = Object.keys(A.styles),
        S = [
          {},
          {},
          {},
          {},
          { vac: true },
          { empty: 3 },
          { empty: 9 },
          { empty: 20 },
          { empty: 45 },
          { empty: 90 },
          { ruin: 0.6 },
          { age: 0.8 },
          { settled: 0 },
          { settled: 1 },
          { settled: 3 },
          { settled: 8 },
          { settled: 20 },
          { settled: 50 },
          { settled: 0, empty: 0.1 },
          { settled: 5, empty: 9 },
          { settled: 9, again: 8.5 },
        ];
      for (let q = 1; q <= seeds * styles.length; q++) {
        const z = rng(q * 17 + 1),
          W = A.W * (q % 5 ? z.range(lo, hi) : z.pick([lo, hi])),
          D = A.D * (q % 5 ? z.range(lo, hi) : z.pick([lo, hi])),
          name = q % 3 ? styles[Math.floor(q / 3) % styles.length] : undefined,
          st = {
            raw: !(S[q % S.length].empty > 2 || S[q % S.length].ruin),
            style: name,
            built: 1840 + Math.floor(z() * 64),
            mid: q % 4 === 0,
            first: q % 4 === 1 ? true : q % 4 ? undefined : false,
            ...S[q % S.length],
          };
        N++;
        let s;
        try {
          s = sceneOf(k, q, st, W, D);
        } catch (e) {
          say(
            'THREW',
            k,
            q,
            name,
            JSON.stringify(st),
            W.toFixed(1),
            D.toFixed(1),
            e.stack.split('\n').slice(0, 3).join(' '),
          );
          continue;
        }
        try {
          packed(s);
          if (q % 4 === 0) packed(sceneOf(k, q, st, W, D, { thin: 0.25, leaves: 4 }));
        } catch (e) {
          say('CANNOT BE PACKED', k, q, s.info.name, e.message);
        }
        names[s.info.name] = (names[s.info.name] || 0) + 1;
        const kept = !st.empty && !st.ruin;
        if (kept) {
          tris.push(s.n);
          far.push(sceneOf(k, q, st, W, D, { thin: 0.25, leaves: 4 }).n);
        }
        let nan = 0;
        const b = [0, 0, 0, 0],
          l = [0, 0, 0, 0];
        for (let i = 0; i < s.n * 9; i += 3) {
          const x = s.pos[i],
            y = s.pos[i + 1],
            zz = s.pos[i + 2];
          if (!(x * x + y * y + zz * zz < 1e6)) nan++;
          const t = s.mats[s.mat[(i / 9) | 0]],
            a = t.type === 'leaf' || t.plant ? l : b;
          [-x, x - W, -y, y - D].forEach((v, j) => {
            if (v > a[j]) a[j] = v;
          });
        }
        if (nan) say('BROKEN NUMBERS', k, q, name, nan);
        if (!(s.h > 1)) say('HEIGHT', k, q, s.h);
        const lim = [0.6, 0.6, 1.5, 0.6];
        if (kept || st.empty < 5) {
          b.forEach((v, j) => {
            over[j] = Math.max(over[j], v);
            if (v > lim[j])
              say(
                'OUTSIDE',
                k,
                q,
                s.info.name,
                ['left', 'right', 'street', 'back'][j],
                v.toFixed(2),
                `${W.toFixed(1)}x${D.toFixed(1)}`,
              );
          });
          l.forEach((v, j) => {
            leafy[j] = Math.max(leafy[j], v);
            if (v > 1.35)
              /* the corners of a card of leaves are cut away in the shader: what is seen reaches half as far */ say(
                'LEAVES OUTSIDE',
                k,
                q,
                s.info.name,
                ['left', 'right', 'street', 'back'][j],
                v.toFixed(2),
                `${W.toFixed(1)}x${D.toFixed(1)}`,
              );
          });
        }
        if (q % 7 === 0) {
          const t = sceneOf(k, q, st, W, D);
          if (t.n !== s.n || t.pos.subarray(0, t.n * 9).some((v, i) => v !== s.pos[i])) say('NOT REPEATABLE', k, q);
        }
        if (kept && q % 5 === 0) {
          const a = sceneOf(k, q, { ...st, age: 0.1 }, W, D),
            c = sceneOf(k, q, { ...st, age: 0.9 }, W, D);
          if (Math.abs(a.h - c.h) > 1e-6) say('SHAPE CHANGES WITH AGE', k, q);
          const g = x => JSON.stringify(sceneOf(k, q, { ...st, vac: undefined, ...x }, W, D).masses);
          if (g({}) !== g({ empty: 1 }) || g({}) !== g({ empty: 3.5 })) say('SHAPE CHANGES WHEN EMPTY', k, q);
        }
      }
      tris.sort((a, b) => a - b);
      far.sort((a, b) => a - b);
      const at = (L, p) => L[Math.floor(p * (L.length - 1))];
      console.log(
        k.padEnd(9),
        'triangles: middle',
        at(tris, 0.5),
        'nine in ten under',
        at(tris, 0.9),
        'most',
        at(tris, 1),
        '| far away:',
        at(far, 0.5),
        at(far, 1),
        '| over the edge (left right street back)',
        over.map(v => v.toFixed(2)).join(' '),
        'leaves',
        leafy.map(v => v.toFixed(2)).join(' '),
        '|',
        JSON.stringify(names),
      );
    }
    console.log(N, 'built,', bad, 'faults');
    process.exitCode = bad ? 1 : 0;
  },
};
void ADDED;
void KITS;
await E[what](...rest);
