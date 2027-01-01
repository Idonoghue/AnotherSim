// Pictures and checks of the market, on the processor.
//   node kits/look-market.mjs world [seed] [filled] [dx,dy,half,ppm,rot] [name]    the real one, with what stands round
//   it; dx, dy from the middle of its hall
//   node kits/look-market.mjs shape <long|green|bent|big|six> [filled] [ppm] [rot]   made-up ground
//   node kits/look-market.mjs flat [seeds]                                          the plan drawn flat, on the real
//   block and on the made-up ground
//   node kits/look-market.mjs check                                                 counts, repeats, what stands where
//   it shouldn't, how a change of `filled` behaves
import path from 'node:path';
import { Scene } from '../../buildings/core.mjs';
import { make } from '../../buildings/kits.mjs';
import './index.mjs';
import { camera, fit, render } from '../../buildings/trace.mjs';
import { resolve, LIGHT, png } from '../../buildings/image.mjs';
import { srgb } from '../../buildings/shade.mjs';
import { inPoly, toSeg, dist } from '../../buildings/parcels.mjs';
import { marketPlan, planOf, takenOf, TRADES } from './market-plan.mjs';
import { turned } from './market.mjs';
import { canvas } from '../world/look.mjs';
import { fits, raise } from '../raise.mjs';
const OUT = path.join(import.meta.dirname, '..', 'out', 'market'),
  [, , what = 'check', ...a] = process.argv,
  threads = +(process.env.THREADS || 4);
export const SHAPES = {
  long: [
    [
      [0, 0],
      [104, 0],
      [104, 9],
      [60, 11],
      [0, 10],
    ],
    [1, 0, 0, 0, 1],
  ],
  green: [
    [
      [0, 0],
      [34, 2],
      [30, 20],
      [8, 24],
    ],
    [1, 1, 1, 1],
  ],
  bent: [
    [
      [0, 0],
      [62, 0],
      [62, 28],
      [30, 30],
      [28, 70],
      [0, 68],
    ],
    [1, 1, 0, 0, 1, 0],
  ],
  big: [
    [
      [0, 0],
      [80, -8],
      [120, 20],
      [112, 78],
      [60, 96],
      [4, 70],
    ],
    [1, 1, 0, 1, 0, 1],
  ],
  six: [
    [
      [0, 0],
      [22, 0],
      [22, 6],
      [0, 6],
    ],
    [1, 0, 0, 0],
  ],
};
const real = async seed => {
    const { make } = await import('../world/make.mjs');
    return make(+seed);
  },
  one = (P, S, seed, st, lod) => {
    const f = fits('market', P, S),
      s = Object.assign(new Scene(), lod);
    s.info = {};
    make(
      s,
      'market',
      seed,
      { year: 1904, built: 1880, age: 0.3, ...st, site: { poly: P, street: S, at: f.at, a: f.a, seed } },
      f.W,
      f.D,
    );
    return { s, f };
  };
const join = (s, o) => {
  const from = s.mats.length;
  s.mats.push(...o.mats);
  for (let i = 0; i < o.n; i++) {
    const q = o.pos.subarray(i * 9, i * 9 + 9);
    s.tri([q[0], q[1], q[2]], [q[3], q[4], q[5]], [q[6], q[7], q[8]], from + o.mat[i], o.seed[i]);
  }
  s.masses.push(...o.masses);
};
const HUE = {
  veg: [90, 140, 60],
  fruit: [200, 120, 50],
  butter: [235, 220, 140],
  meat: [180, 50, 50],
  fish: [90, 130, 170],
  bread: [200, 160, 100],
  cloth: [120, 80, 150],
  clothes: [110, 110, 130],
  boots: [70, 50, 40],
  pots: [90, 95, 100],
  crockery: [240, 240, 250],
  baskets: [190, 150, 80],
  plants: [50, 170, 90],
  carts: [130, 90, 50],
  beasts: [160, 130, 90],
  shed: [60, 70, 80],
};
export function flat(P, S, plan, name, others = [], k = 9) {
  const X = P.map(p => p[0]),
    Y = P.map(p => p[1]),
    x0 = Math.min(...X) - 9,
    y0 = Math.min(...Y) - 9,
    W = Math.max(...X) - x0 + 9,
    H = Math.max(...Y) - y0 + 9,
    C = canvas((W * k) | 0, (H * k) | 0),
    at = p => [(p[0] - x0) * k, (H - (p[1] - y0)) * k],
    ring = (x, y, r, n = 13) =>
      Array.from({ length: n }, (_, i) =>
        at([x + r * Math.cos((i * 6.2832) / (n - 1)), y + r * Math.sin((i * 6.2832) / (n - 1))]),
      );
  for (const [q, c] of others) {
    C.poly(q.map(at), c);
    C.line([...q, q[0]].map(at), 0.5, [70, 55, 45]);
  }
  C.poly(P.map(at), [205, 185, 150]);
  const order = { row: 0, cross: 0, ring: 1, worn: 2 };
  for (const l of [...plan.lanes].sort((a, b) => order[a.kind] - order[b.kind]))
    for (let i = 1; i < l.pts.length; i++)
      C.line(
        [at(l.pts[i - 1]), at(l.pts[i])],
        ((l.ws ? (l.ws[i - 1] + l.ws[i]) / 2 : l.w) / 2) * k,
        l.main
          ? [246, 226, 176]
          : l.kind === 'ring'
            ? [215, 215, 215]
            : l.kind === 'worn'
              ? [238, 214, 160]
              : [226, 226, 224],
      );
  for (const i of plan.isles) C.poly(ring(i.x, i.y, i.r), i.kind === 'tree' ? [40, 100, 40] : [60, 90, 140]);
  if (plan.hall) C.poly(plan.hall.corners.map(at), [90, 100, 120]);
  if (plan.cross) C.poly(ring(...plan.cross, 1.6), [60, 60, 60]);
  for (const o of plan.pitches) {
    const c = Math.cos(o.a),
      s = Math.sin(o.a),
      q = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => at([o.x + (c * i * o.w) / 2 - (s * j * o.d) / 2, o.y + (s * i * o.w) / 2 + (c * j * o.d) / 2]));
    C.poly(q, HUE[o.trade]);
    C.line([...q, q[0]], 0.5, [50, 40, 30]);
    C.line([q[0], q[1]], 1.2, [0, 0, 0]);
  }
  P.forEach((p, i) => C.line([at(p), at(P[(i + 1) % P.length])], 1.6, S[i] ? [30, 140, 40] : [180, 30, 30]));
  for (const e of plan.entrances)
    C.line([at([e.x, e.y]), at([e.x + 3 * Math.cos(e.a), e.y + 3 * Math.sin(e.a)])], e.main ? 4 : 2, [220, 40, 160]);
  C.save(path.join(OUT, name));
  console.log(name, plan.size, 'm2', plan.pitches.length, 'pitches', plan.entrances.length, 'ways in');
}
const E = {
  async world() {
    const [seed = 1, filled = '1', view = '0,-6,60,7,0', name = `world-${seed}-${filled}`] = a,
      w = await real(seed),
      b = Object.values(w.buildings).find(b => b.kit === 'market'),
      at = w.places[b.place].at,
      plan = planOf(w, b.id),
      [dx, dy, half = 60, ppm = 7, rot = 0] = view.split(',').map(Number),
      x = plan.hall.x + dx,
      y = plan.hall.y + dy;
    b.state.filled = +filled;
    const s = new Scene();
    s.info = {};
    const mat = (type, c) => s.material({ type, c: srgb(c), age: 0.3 }),
      G = mat('grass', 0x52663a),
      R = mat('road', 0x8a7c66),
      K = mat('walk', 0x9c9080);
    let n = 0,
      mine = 0;
    s.quad(
      [x - 200, y - 200, -0.04],
      [x + 200, y - 200, -0.04],
      [x + 200, y + 200, -0.04],
      [x - 200, y + 200, -0.04],
      G,
    );
    for (const q of Object.values(w.streets))
      if (q.place === b.place)
        for (const [r, m, z] of [
          [q.w / 2 + (q.walk || 0), K, 0],
          [q.w / 2, R, 0.01],
        ])
          for (let i = 1; i < q.pts.length; i++) {
            const p = q.pts[i - 1].slice(0, 2).map((v, k) => v - at[k]),
              e = q.pts[i].slice(0, 2).map((v, k) => v - at[k]);
            if (dist(p, [x, y]) > half * 2.4) continue;
            const L = dist(p, e) || 1,
              d = [(-(e[1] - p[1]) / L) * r, ((e[0] - p[0]) / L) * r],
              u = [((e[0] - p[0]) / L) * 0.8, ((e[1] - p[1]) / L) * 0.8];
            s.quad(
              [p[0] - u[0] - d[0], p[1] - u[1] - d[1], z],
              [e[0] + u[0] - d[0], e[1] + u[1] - d[1], z],
              [e[0] + u[0] + d[0], e[1] + u[1] + d[1], z],
              [p[0] - u[0] + d[0], p[1] - u[1] + d[1], z],
              m,
            );
          }
    for (const o of Object.values(w.buildings)) {
      if (o.place !== b.place) continue;
      const p = w.plots[o.plot].poly[0];
      if (dist([p[0] - at[0], p[1] - at[1]], [x, y]) > half * 1.6 && o !== b) continue;
      const t = performance.now(),
        m = raise(w, o.id);
      if (o === b) {
        mine = m.s.n;
        console.log(
          'market',
          m.s.n,
          'triangles,',
          (performance.now() - t).toFixed(0),
          'ms,',
          m.s.info.taken,
          'of',
          m.s.info.pitches,
        );
      }
      join(s, m.s);
      n++;
    }
    const c = { ...camera(rot, 5), ppm },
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
          { ss: ppm > 14 ? 2 : 3, sky: 3, lamps: 0, threads },
        ),
        LIGHT.day,
      ),
      f = path.join(OUT, `${name}.png`);
    png(f, img);
    console.log(f, img.w, img.h, n, 'buildings');
  },
  async shape() {
    const [name = 'bent', filled = '1', ppm = 9, rot = 0] = a,
      [P, S] = SHAPES[name],
      { s, f } = one(P, S, 3, { filled: +filled }),
      c = { ...camera(+rot, 5), ppm: +ppm },
      X = [0, f.W],
      Y = [0, f.D],
      img = resolve(
        await render(
          s,
          fit(
            X.flatMap(x =>
              Y.flatMap(y => [
                [x, y, 0],
                [x, y, 9],
              ]),
            ),
            c,
          ),
          c,
          { ss: 3, sky: 3, lamps: 0, threads },
        ),
        LIGHT.day,
      ),
      o = path.join(OUT, `shape-${name}-${filled}.png`);
    png(o, img);
    console.log(o, img.w, img.h, s.n, 'triangles', s.info.taken, 'of', s.info.pitches);
  },
  async flat() {
    for (const seed of (a[0] || '1,2,3').split(',')) {
      const w = await real(seed),
        b = Object.values(w.buildings).find(b => b.kit === 'market'),
        p = w.plots[b.plot],
        at = w.places[b.place].at,
        loc = q => [q[0] - at[0], q[1] - at[1]],
        P = p.poly.map(loc),
        near = Object.values(w.plots)
          .filter(q => q.place === b.place && q !== p && q.poly.some(v => P.some(u => dist(u, loc(v)) < 45)))
          .map(q => [
            q.poly.map(loc),
            { shop: [214, 160, 70], inn: [200, 90, 50] }[w.buildings[q.building]?.kit] ||
              (q.building ? [150, 120, 100] : [240, 240, 230]),
          ]);
      flat(P, p.street, planOf(w, b.id), `flat-seed-${seed}.png`, near);
    }
    for (const [k, [P, S]] of Object.entries(SHAPES)) flat(P, S, marketPlan(P, S, 3), `flat-${k}.png`);
  },
  async check() {
    let bad = 0;
    const say = (...m) => {
        bad++;
        console.log('BAD', ...m);
      },
      grounds = Object.entries(SHAPES).map(([k, [P, S]]) => [k, P, S, 3]);
    for (const seed of (a[0] || '1,2,3').split(',')) {
      const w = await real(seed),
        b = Object.values(w.buildings).find(b => b.kit === 'market'),
        p = w.plots[b.plot],
        at = w.places[b.place].at;
      grounds.push(['seed ' + seed, p.poly.map(q => [q[0] - at[0], q[1] - at[1]]), p.street, b.seed]);
    }
    for (const [name, P, S, seed] of grounds) {
      const p = marketPlan(P, S, seed),
        n = p.pitches.length,
        at = (o, i, j) => [
          o.x + (Math.cos(o.a) * i * o.w) / 2 - (Math.sin(o.a) * j * o.d) / 2,
          o.y + (Math.sin(o.a) * i * o.w) / 2 + (Math.cos(o.a) * j * o.d) / 2,
        ],
        rim = o => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => at(o, i, j)));
      for (const o of p.pitches) {
        for (const v of rim(o))
          if (!inPoly(P, v)) {
            say(name, 'a pitch over the edge', o);
            break;
          }
        for (const l of p.lanes)
          for (let i = 1; i < l.pts.length; i++)
            if (
              rim(o).some(
                v => toSeg(v, l.pts[i - 1], l.pts[i]) < (l.ws ? Math.min(l.ws[i - 1], l.ws[i]) : l.w) / 2 - 0.2,
              )
            ) {
              say(name, 'a pitch in a lane', o.x, o.y);
              break;
            }
        const f = [o.x + Math.sin(o.a) * (o.d / 2 + 0.5), o.y - Math.cos(o.a) * (o.d / 2 + 0.5)],
          reach =
            p.lanes.some(l =>
              l.pts.some(
                (q, i) => i && toSeg(f, l.pts[i - 1], q) < (l.ws ? Math.max(l.ws[i - 1], l.ws[i]) : l.w) / 2 + 0.15,
              ),
            ) || P.some((q, i) => S[i] && toSeg(f, q, P[(i + 1) % P.length]) < 1.2);
        if (!reach) say(name, 'nobody can get to', o.trade, o.x, o.y);
      }
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const A = p.pitches[i],
            B = p.pitches[j];
          if (Math.hypot(A.x - B.x, A.y - B.y) < Math.min(A.w, A.d, B.w, B.d) * 0.95)
            say(name, 'two pitches on one spot', A.x, A.y);
        }
      const near = (a, b) =>
          a.pts.some(
            (q, i) =>
              i &&
              b.pts.some(
                (v, k) =>
                  k &&
                  Math.min(
                    toSeg(q, b.pts[k - 1], v),
                    toSeg(a.pts[i - 1], b.pts[k - 1], v),
                    toSeg(v, a.pts[i - 1], q),
                    toSeg(b.pts[k - 1], a.pts[i - 1], q),
                  ) <
                    Math.max(a.w, b.w) / 2 + 1,
              ),
          ),
        on = p.lanes.slice(0, 1);
      for (let go = true; go;) {
        go = false;
        for (const l of p.lanes)
          if (!on.includes(l) && on.some(m => near(l, m) || cross(l, m))) {
            on.push(l);
            go = true;
          }
      }
      if (on.length < p.lanes.length) say(name, p.lanes.length - on.length, 'lanes by themselves of', p.lanes.length);
      if (
        p.pitches
          .map(o => o.rank)
          .sort((x, y) => x - y)
          .some((r, i) => r !== i)
      )
        say(name, 'ranks');
      const kinds = Object.fromEntries(
          Object.keys(TRADES)
            .map(k => [k, p.pitches.filter(o => o.trade === k).length])
            .filter(q => q[1]),
        ),
        count = {};
      for (const f of [0, 0.1, 0.4, 0.7, 1]) {
        const m = one(P, S, seed, { filled: f }),
          again = one(P, S, seed, { filled: f }).s;
        if (m.s.info.taken !== Math.round(f * n)) say(name, 'taken', f, m.s.info.taken);
        let diff = m.s.n !== again.n,
          out = 0,
          nan = 0;
        for (let i = 0; i < m.s.n * 9 && !diff; i++) if (m.s.pos[i] !== again.pos[i]) diff = true;
        for (let i = 0; i < m.s.n * 9; i += 3) {
          const x = m.s.pos[i],
            y = m.s.pos[i + 1];
          if (!Number.isFinite(x + y + m.s.pos[i + 2])) nan++;
          if (Math.max(-x, x - m.f.W, -y, y - m.f.D) > 0.01) out++;
        }
        if (diff) say(name, f, 'not repeatable');
        if (nan) say(name, f, 'broken numbers');
        if (out) say(name, f, 'outside its box', out);
        const up = s => {
          let u = 0;
          for (let i = 0; i < s.n; i++) if (Math.max(s.pos[i * 9 + 2], s.pos[i * 9 + 5], s.pos[i * 9 + 8]) >= 0.12) u++;
          return u;
        };
        count[f] = [
          up(m.s),
          up(one(P, S, seed, { filled: f }, { thin: 0.15, leaves: 3 }).s),
          up(one(P, S, seed, { filled: f }, { thin: 0.25, leaves: 5 }).s),
          up(one(P, S, seed, { filled: f }, { thin: 1.25, leaves: 64 }).s),
        ].join('/');
      }
      {
        const set = f => {
            const s = one(P, S, seed, { filled: f }).s,
              o = new Map();
            for (let i = 0; i < s.n; i++) {
              const k = s.pos.slice(i * 9, i * 9 + 9).join();
              o.set(k, (o.get(k) || 0) + 1);
            }
            return o;
          },
          A = set(0.5),
          B = set(0.5 + 1.01 / n);
        let gone = 0;
        const spots = new Set();
        for (const [k, v] of A) if ((B.get(k) || 0) < v) gone++;
        for (const [k, v] of B)
          if ((A.get(k) || 0) < v) {
            const q = k.split(',').map(Number);
            spots.add(Math.round(q[0] / 6) + ',' + Math.round(q[1] / 6));
          }
        console.log(
          name.padEnd(8),
          p.size,
          'm2,',
          n,
          'pitches,',
          p.entrances.length,
          'ways in, hall',
          p.hall ? `${p.hall.w.toFixed(0)} x ${p.hall.d.toFixed(0)}` : 'none',
          '| triangles near/.15/.25/1.25',
          JSON.stringify(count),
          '| one stall more: changes in',
          spots.size,
          'spots of 6 m, takes away',
          gone,
          '|',
          JSON.stringify(kinds),
        );
      }
      for (const st of [{ vac: true }, { empty: 3 }, { empty: 12 }, { empty: 40 }, { ruin: 0.5 }, { ruin: 1.5 }]) {
        const m = one(P, S, seed, st).s;
        let out = 0;
        for (let i = 0; i < m.n; i++) {
          if (m.mats[m.mat[i]].type === 'leaf') continue;
          const x = (m.pos[i * 9] + m.pos[i * 9 + 3] + m.pos[i * 9 + 6]) / 3,
            y = (m.pos[i * 9 + 1] + m.pos[i * 9 + 4] + m.pos[i * 9 + 7]) / 3,
            f = fits('market', P, S),
            c = Math.cos(f.a),
            z = Math.sin(f.a),
            u = [f.at[0] + c * x - z * y, f.at[1] + z * x + c * y];
          if (!inPoly(P, u) && P.every((q, i) => toSeg(u, q, P[(i + 1) % P.length]) > 0.6)) out++;
        }
        if (out) say(name, JSON.stringify(st), 'off its ground', out);
        if (m.info.taken) say(name, 'stalls in an empty market');
      }
    }
    console.log(bad, 'bad');
    process.exitCode = bad ? 1 : 0;
  },
};
const cross = (a, b) =>
  a.pts.some(
    (q, i) =>
      i &&
      b.pts.some((v, k) => {
        if (!k) return false;
        const p = a.pts[i - 1],
          u = b.pts[k - 1],
          c = (o, s, t) => (s[0] - o[0]) * (t[1] - o[1]) - (s[1] - o[1]) * (t[0] - o[0]);
        return c(p, q, u) * c(p, q, v) < 0 && c(u, v, p) * c(u, v, q) < 0;
      }),
  );
if (import.meta.filename === process.argv[1]) await E[what]();
