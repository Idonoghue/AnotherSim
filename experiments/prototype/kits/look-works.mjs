// Pictures and checks of the workplaces, on the processor: no browser, no graphics card.
// node kits/look-works.mjs look mill[:style[:seed]] [state] [rots] [zoom] [name]   states: busy work.4 idle empty5
// empty20 ruin.5 ...
// node kits/look-works.mjs years mill[:style[:seed]] [zoom]   the same works after 0, 1, 3, 8, 20 and 50 years at work
// node kits/look-works.mjs grow [kits] [seeds]   what each step of sim/ changes
// node kits/look-works.mjs sheet mill | states mill:stone | check [kits] | sizes mill:stone:3 [zoom] | far | weir
// [zoom] | region (every building of world/make.mjs through raise())
import path from 'node:path';
import { Scene, rng } from '../../buildings/core.mjs';
import { make } from '../../buildings/kits.mjs';
import { camera, fit, bounds, render, buildBVH } from '../../buildings/trace.mjs';
import { resolve, LIGHT, png, sheet } from '../../buildings/image.mjs';
import { KITS, ADDED } from './index.mjs';
import { weir } from './works-weir.mjs';
import { step } from './years.mjs';
import { packMesh } from '../../buildings/gpu-worker.mjs';
const [, , what = 'check', which = '', ...rest] = process.argv,
  OUT = path.join(import.meta.dirname, '..', 'out'),
  threads = +(process.env.THREADS || 4),
  WORKS = ['mill', 'pit', 'kiln', 'foundry', 'brewery', 'farmyard', 'barn', 'market'].filter(k => KITS[k] && ADDED[k]);
const state = (t = 'busy') => {
  const n = parseFloat(t.replace(/^[a-z]+/, '')) || 0;
  return {
    year: 1904,
    built: 1880,
    age: 0.28,
    ...(t.startsWith('idle')
      ? { work: 0 }
      : t.startsWith('work')
        ? { work: n }
        : t.startsWith('empty')
          ? { empty: n, year: 1904 + n }
          : t.startsWith('ruin')
            ? { ruin: n, vac: true, age: 0.9 }
            : t.startsWith('vac')
              ? { vac: true, age: 0.7 }
              : t.startsWith('settled')
                ? { settled: n }
                : {}),
  };
};
const one = (kit, seed, st, W, D, lod) => {
  const s = Object.assign(new Scene(), lod);
  s.info = {};
  make(s, kit, seed, st, W ?? KITS[kit][1], D ?? KITS[kit][2]);
  return s;
};
const shot = async (s, rot, ppm, ss = 3) => {
  const c = camera(rot, 5);
  c.ppm = ppm;
  return resolve(await render(s, fit(bounds(s), c), c, { ss, sky: 2, threads }), LIGHT.day);
};
const [kit, style, seed = 3] = which.split(':'),
  names = k => Object.keys(ADDED[k].styles),
  sty = k => (style ? [style] : names(k));
const E = {
  async look() {
    const [st = 'busy', rots = '0', ppm = 9, name] = rest,
      cells = [];
    for (const n of sty(kit))
      for (const q of rots.split(',')) {
        const s = one(kit, +seed, { ...state(st), style: n });
        console.log(kit, n, st, s.n, 'triangles');
        cells.push(await shot(s, +q, +ppm));
      }
    png(path.join(OUT, `works-${name ?? kit}.png`), sheet(cells, Math.ceil(Math.sqrt(cells.length))));
  },
  async years() {
    const cells = [];
    for (const n of sty(kit).slice(0, 2))
      for (const y of [0, 1, 3, 8, 20, 50]) {
        const s = one(kit, +seed, { ...state('settled' + y), style: n });
        console.log(kit, n, 'after', y, 'years:', s.n, 'triangles');
        cells.push(await shot(s, 0, +(rest[0] ?? 5)));
      }
    png(path.join(OUT, `settle-${kit}.png`), sheet(cells, cells.length > 6 || ADDED[kit].W < 60 ? 6 : 3));
  },
  grow() {
    for (const k of kit ? kit.split(',') : WORKS) {
      let steps = 0,
        idle = 0,
        kept = 0,
        had = 0;
      const seeds = +(rest[0] ?? 8),
        key = (s, i) => s.pos.subarray(i * 9, i * 9 + 9).join(),
        all = s => new Set(Array.from({ length: s.n }, (_, i) => key(s, i)));
      for (let q = 1; q <= seeds; q++) {
        let y = 0,
          W = all(one(k, q, state('settled0')));
        while ((y = step(k, q, y)) < 1e3) {
          const N = all(one(k, q, state('settled' + y)));
          let same = 0;
          for (const t of W) if (N.has(t)) same++;
          steps++;
          if (same === W.size && N.size === W.size) idle++;
          kept += same;
          had += W.size;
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
        ((100 * kept) / (had || 1)).toFixed(1) + '% of the triangles stay from one step to the next',
      );
    }
  },
  async sheet() {
    const cells = [];
    for (const k of kit ? [kit] : WORKS)
      for (const n of names(k))
        for (const q of [3, 8]) cells.push(await shot(one(k, q, { ...state(), style: n }), 0, 5.5));
    png(path.join(OUT, `works-sheet-${kit || 'all'}.png`), sheet(cells, 4));
  },
  async states() {
    const cells = [],
      n = style ?? names(kit)[0];
    for (const t of ['busy', 'work.4', 'idle', 'empty2', 'empty6', 'empty12', 'empty24', 'empty45', 'empty90'])
      cells.push(await shot(one(kit, +seed, { ...state(t), style: n }), 0, +(rest[0] ?? 5)));
    png(path.join(OUT, `works-states-${kit}.png`), sheet(cells, 3));
  },
  async sizes() {
    const cells = [],
      A = ADDED[kit],
      [lo, hi] = A.stretch ?? [0.75, 1.25];
    for (const [a, b] of [
      [lo, lo],
      [lo, hi],
      [hi, lo],
      [hi, hi],
    ])
      cells.push(
        await shot(
          one(kit, +seed, { ...state(), style: style ?? names(kit)[0] }, A.W * a, A.D * b),
          0,
          +(rest[0] ?? 5),
        ),
      );
    png(path.join(OUT, `works-sizes-${kit}.png`), sheet(cells, 2));
  }, // narrowest and widest, shallowest and deepest
  async far() {
    const cells = [];
    for (const t of ['busy', 'idle', 'empty8'])
      for (const k of WORKS)
        cells.push(
          await shot(
            one(k, 3, { ...state(t), style: names(k)[0] }, 0, 0, { thin: 0.15, leaves: 3 }),
            0,
            +(which || 3),
            4,
          ),
        );
    png(path.join(OUT, 'works-far.png'), sheet(cells, WORKS.length));
  }, // the game's middle distance: at work, shut, abandoned
  async weir() {
    const cells = [];
    for (const [style, seed, q, work, skew] of [
      ['slope', 1, 0, 1, -0.37],
      ['steps', 2, 0, 1, 0],
      ['slope', 1, 3, 0, -0.37],
      ['steps', 4, 1, 0.4, -0.37],
    ]) {
      const s = new Scene();
      s.info = {};
      const h = weir(s, seed, { style, work, skew }),
        n = s.n,
        k = Math.tan(skew),
        M = (type, c, x) => s.material({ type, c, age: 0.2, ...x }),
        wet = M('plain', [0.05, 0.066, 0.062], { age: 0, refl: 0.3 }),
        g = M('grass', [0.09, 0.12, 0.05]);
      let nan = 0,
        B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let i = 0; i < n * 9; i++) {
        if (!Number.isFinite(s.pos[i])) nan++;
        B[i % 3] = Math.min(B[i % 3], s.pos[i]);
        B[(i % 3) + 3] = Math.max(B[(i % 3) + 3], s.pos[i]);
      }
      for (const [a, b, z] of [
        [-24, -1, 1.9],
        [-1, 28, 0],
      ]) {
        s.quad([a - 22 * k, -22, z], [b - 22 * k, -22, z], [b + 22 * k, 22, z], [a + 22 * k, 22, z], wet);
        for (const e of [-1, 1]) {
          let p = 0,
            q = z;
          for (const [d, h] of [
            [3, 2.2],
            [7, 3.6],
            [13, 5.6],
          ]) {
            const v = [e * (22 + p), e * (22 + d)];
            s.quad(
              [a + v[0] * k, v[0], q],
              [b + v[0] * k, v[0], q],
              [b + v[1] * k, v[1], h],
              [a + v[1] * k, v[1], h],
              g,
            );
            p = d;
            q = h;
          }
        }
      }
      console.log(
        'weir',
        style,
        'work',
        work,
        n,
        'triangles',
        nan ? 'BROKEN NUMBERS ' + nan : '',
        'reach',
        B.map(v => v.toFixed(1)).join(' '),
        'height',
        h,
      );
      cells.push(await shot(s, q, +(which || 10)));
    }
    png(path.join(OUT, 'works-weir.png'), sheet(cells, 2));
  },
  async region() {
    const { make: world } = await import('../world/make.mjs'),
      { raise } = await import('../raise.mjs'),
      { raiseWeir } = await import('./works-weir.mjs');
    for (const seed of (which || '1,2,3').split(',')) {
      const w = world(+seed),
        T = {};
      let n = 0,
        bad = 0;
      for (const b of Object.values(w.buildings)) {
        try {
          const m = raise(w, b.id);
          n++;
          if (WORKS.includes(b.kit)) {
            const t = (T[b.kit] ??= { n: 0, triangles: 0, W: [], D: [], styles: new Set() });
            t.n++;
            t.triangles += m.s.n;
            t.W.push(m.W);
            t.D.push(m.D);
            t.styles.add(m.s.info.name);
            if (m.stand) throw Error('stand-in');
          }
        } catch (e) {
          bad++;
          console.log('BAD', b.kit, b.id, e.message);
        }
      }
      for (const id in w.things)
        if (w.things[id].kind === 'weir') console.log('weir', raiseWeir(w, id).s.n, 'triangles');
      console.log('seed', seed, n, 'raised,', bad, 'bad');
      for (const [k, t] of Object.entries(T))
        console.log(
          '  ' + k.padEnd(9),
          t.n,
          'of them,',
          t.triangles,
          'triangles,',
          t.W.map((W, i) => W.toFixed(0) + ' x ' + t.D[i].toFixed(0)).join(', ') + ',',
          [...t.styles].join(' '),
        );
      if (bad) process.exitCode = 1;
    }
  },
  // Broken numbers, plot edges, repeats, size and every style and state, over many seeds and plots.
  check() {
    let n = 0,
      bad = 0;
    const say = (...a) => {
        if (++bad < 25) console.log('BAD', ...a);
      },
      R = rng(5),
      S = [
        'busy',
        'idle',
        'work.4',
        'vac',
        'empty3',
        'empty9',
        'empty18',
        'empty30',
        'empty60',
        'empty120',
        'ruin.4',
        'ruin1.5',
        'settled0',
        'settled1',
        'settled3',
        'settled8',
        'settled20',
        'settled50',
        'settled95',
      ];
    for (const k of kit ? kit.split(',') : WORKS) {
      const A = ADDED[k],
        [lo, hi] = A.stretch ?? [0.75, 1.25],
        T = {},
        far = [0, 0, 0, 0];
      for (const y of names(k)) T[y] = [1e9, 0, 0, 0];
      for (const y of names(k))
        for (let i = 0; i < +(rest[0] ?? 38); i++) {
          const t = S[i % S.length],
            corner = i < 4,
            W = A.W * (corner ? (i & 1 ? hi : lo) : R.range(lo, hi)),
            D = A.D * (corner ? (i & 2 ? hi : lo) : R.range(lo, hi)),
            st = { ...state(t), style: y },
            lod = i % 5 === 4 ? { thin: 0.25, leaves: 5 } : {},
            q = i * 31 + 7,
            a = one(k, q, st, W, D, lod),
            b = one(k, q, st, W, D, lod),
            at = `${k} ${y} seed ${q} ${W.toFixed(1)} x ${D.toFixed(1)} ${t}${lod.thin ? ' thin' : ''}`;
          n++;
          if (a.info.name !== y) say(at, 'is', a.info.name);
          try {
            const m = packMesh(a),
              f = new Float32Array(m.buf);
            if (m.mats.some(v => !Number.isFinite(v))) throw Error('a material with a broken number');
            for (let j = 0; j < f.length; j += 5 * 97)
              if (!Number.isFinite(f[j] + f[j + 1] + f[j + 2])) throw Error('a corner with a broken number');
          } catch (e) {
            say(at, 'cannot be packed:', e.message);
          }
          if (a.n !== b.n || a.info.smoke.join() !== b.info.smoke.join()) say(at, 'not repeatable');
          let nan = 0,
            out = 0,
            diff = 0,
            low = 0;
          for (let j = 0; j < a.n * 9; j++) if (a.pos[j] !== b.pos[j]) diff++;
          if (diff) say(at, 'not repeatable', diff);
          for (let j = 0; j < a.n * 9; j += 3) {
            const x = a.pos[j],
              v = a.pos[j + 1],
              z = a.pos[j + 2];
            if (!Number.isFinite(x + v + z)) nan++;
            if (z < -0.01) low++;
            if (a.mats[a.mat[(j / 9) | 0]].type === 'leaf') continue;
            const e = Math.max(-x, x - W, -v, v - D);
            if (e > 0.001) out++;
            [-x, x - W, -v, v - D].forEach((v, i) => (far[i] = Math.max(far[i], v)));
          }
          if (nan) say(at, 'broken numbers', nan);
          if (out) say(at, 'outside the plot', out);
          if (low) say(at, 'below the floor', low);
          if (
            (t === 'busy' || t === 'work.4' || t.startsWith('settled')) !== a.info.smoke.length > 0 &&
            A.smokes === undefined
          )
            say(at, 'smoke', a.info.smoke.length);
          if (t === 'busy' && !lod.thin) {
            T[y][0] = Math.min(T[y][0], a.n);
            T[y][1] = Math.max(T[y][1], a.n);
          }
          if (t.startsWith('empty')) T[y][3] = Math.max(T[y][3], a.n);
        }
      for (const y of names(k)) {
        const f = l => one(k, 3, { ...state(), style: y }, 0, 0, l).n;
        console.log(
          k.padEnd(9),
          y.padEnd(10),
          'triangles at its own size',
          f({}),
          '| thin .15',
          f({ thin: 0.15, leaves: 3 }),
          '| thin .25',
          f({ thin: 0.25, leaves: 5 }),
          '| thin .5',
          f({ thin: 0.5, leaves: 8 }),
          '| most, any size',
          T[y][1],
          '| most in decay',
          T[y][3],
        );
      }
    }
    console.log(n, 'models checked,', bad, 'bad');
    if (bad) process.exitCode = 1;
  },
};
await E[what]();
