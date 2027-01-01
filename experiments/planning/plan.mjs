// Three planning directors, five patterns. Same ground + same instructions + same director = same plan.
import { Raster, nearest, resample, dist, lengthOf, inPoly, clamp, lerp, chaikin, simplify, cross } from './geo.mjs';
import { walk } from './ground.mjs';
import { family, trace, clip, weld } from './net.mjs';
import { fronts, parcel } from './lots.mjs';

export const PATTERNS = ['grid', 'curvilinear', 'organic', 'dendritic', 'superblock'];
import { divide } from './divide.mjs';
import { centreline, route, footways } from './routes.mjs';
import { splineRing } from './cubic.mjs';
import { contains, intersections } from './arcs.mjs';
import { section, total } from './streets.mjs';
import { streetWorks } from './earthworks.mjs';
import { siteWorks } from './sites.mjs';
// The directors are presets. Each field can be replaced independently.
export const HANDS = {
  falk: {
    name: 'Ines Falk',
    style: 'falk',
    first: 'climb',
    lot: [13, 15],
    depth: 26,
    deep: [18, 26, 34],
    wide: [10, 20],
    block: 118,
    sep: 64,
    street: ['street', 6.4, 1.8],
    main: ['main', 7.6, 2.4],
    gully: 21,
    steep: 0.3,
    follow: 0.13,
    maxGrade: 0.09,
    stagger: true,
    note: 'Terraces along the hill. Leave the gully open, it runs in spring.',
  },
  amsel: {
    name: 'Dov Amsel',
    style: 'amsel',
    first: 'trail',
    market: true,
    lot: [10.5, 15.5],
    depth: 20,
    deep: [17, 23, 31],
    wide: [9.5, 19],
    block: 74,
    sep: 47,
    street: ['lane', 5, 0],
    main: ['main', 6.4, 1.2],
    gully: 8,
    steep: 0.36,
    follow: 0.2,
    maxGrade: 0.15,
    loose: 1,
    note: 'People already walk this way. I have only put gravel on it.',
  },
  kettering: {
    name: 'Maud Kettering',
    style: 'kettering',
    first: 'axis',
    circle: true,
    lot: [17, 19],
    depth: 29,
    deep: [20, 29, 37],
    wide: [13, 25],
    block: 112,
    sep: 74,
    street: ['street', 8.4, 3.2],
    main: ['main', 15, 4.2],
    gully: 0,
    steep: 0.5,
    follow: 0.03,
    maxGrade: 0.1,
    realign: 0,
    square: true,
    note: 'The station, a square, the church on the hill. One line through all three.',
  },
};
const hash = s => {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
// chance tied to a place, so a change here never reshuffles over there
const at = (x, y, k = 0) => hash(Math.round(x * 2) + ',' + Math.round(y * 2) + ',' + k);
const mean = parts => {
  let c = 0,
    s = 0;
  for (const [w, a] of parts) {
    c += w * Math.cos(2 * a);
    s += w * Math.sin(2 * a);
  }
  return Math.atan2(s, c) / 2;
};
const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);

export function resolve(hand, pattern, opt = {}) {
  const defaults = {
    square: false,
    circle: false,
    market: false,
    stagger: false,
    loose: 0,
    pattern: 'grid',
    dense: false,
    first: 'none',
    streetReserve: null,
    mainReserve: null,
    squareFronts: false,
    industrial: false,
    industrialArea: 10000,
    wholeBlock: false,
    curves: false,
    splines: false,
    streetSplines: false,
    protectedRoutes: false,
    bridgeMinHa: 2,
    bridgeClearance: 2,
    deckGrade: 0.05,
    approachGrade: 0.08,
    reserves: [],
    // Ground and walls. See techniques.mjs for what each method costs.
    earthworks: false,
    year: 1900,
    wallTypes: null,
    follow: 0.1,
    maxGrade: 0.12,
    steepest: 0.25,
    streetWorth: 60,
    reprofile: 6,
    realign: 6,
    flush: 0.35,
    cutSlope: 0.667,
    fillSlope: 0.5,
    bankReach: 4,
    wallMax: 3.6,
    lotWallMax: 2.4,
    plinth: 1.5,
    bury: 0.3,
    doorRise: 3,
    siteWorth: 0.6,
    stairMax: 2.4,
    terraces: true,
    gardenShare: 0.3,
    rearWalls: 1.5,
    gardenGrade: 0.15,
    bow: 2,
  };
  const player = { ...opt.player };
  if (pattern !== undefined) player.pattern = pattern;
  if (opt.dense !== undefined) player.dense = opt.dense;
  const values = {},
    sources = {};
  for (const [source, layer] of Object.entries({ defaults, director: HANDS[hand], town: opt.town, player }))
    for (const [k, v] of Object.entries(layer || {}))
      if (v !== undefined) {
        values[k] = v;
        sources[k] = source;
      }
  if (!PATTERNS.includes(values.pattern) || !HANDS[values.style]) throw Error('Unknown pattern or style');
  if (values.industrial && (!Number.isFinite(values.industrialArea) || values.industrialArea < 3000))
    throw Error('Industrial target must be at least 3000 square metres');
  if (values.wholeBlock && !values.industrial) throw Error('Whole blocks require industrial parcels');
  if (!Number.isFinite(values.bridgeMinHa) || values.bridgeMinHa < 0) throw Error('Invalid bank area threshold');
  if (
    ![values.bridgeClearance, values.deckGrade, values.approachGrade].every(x => Number.isFinite(x) && x >= 0) ||
    values.approachGrade < values.deckGrade
  )
    throw Error('Invalid bridge geometry');
  if (
    ![values.cutSlope, values.fillSlope, values.wallMax, values.lotWallMax].every(x => x > 0) ||
    !(values.steepest >= values.maxGrade)
  )
    throw Error('Invalid earthworks limits');
  return { values, sources };
}

export function plan(g, handId, pattern, opt = {}) {
  const settings = resolve(handId, pattern, opt),
    H = settings.values;
  if (
    (H.squareFronts ||
      H.industrial ||
      H.curves ||
      H.splines ||
      H.streetSplines ||
      H.protectedRoutes ||
      H.reserves.length) &&
    (!opt.vector || opt.tiles || opt.old)
  )
    throw Error('These parcel options require the vector cutter');
  pattern = H.pattern;
  if (opt.area || !H.area) {
    settings.sources.area = opt.area ? 'player' : 'site';
    H.area = opt.area || g.area;
  }
  const director = handId;
  if (H.protectedRoutes && H.gully < 4) {
    H.gully = 4;
    settings.sources.gully = 'protected creek minimum';
  }
  handId = H.style;
  const area = settings.values.area,
    inside = (x, y) => inPoly(area, x, y),
    lines = [],
    S = (pts, k = 'street', x = {}) => ({ pts, cls: H[k][0], w: H[k][1], walk: H[k][2], ...x });
  const axis = ang(g.anchor, g.landmark);
  lines.push({ pts: g.road, cls: 'road', w: 7.6, walk: 2, tag: 'valley' });
  const inGully = (x, y) => H.gully && g.brookDist.at(x, y) < H.gully;
  const slope = (x, y) => {
      const [a, b] = g.broad.grad(x, y, 12);
      return [Math.hypot(a, b), Math.atan2(a, -b)];
    },
    brookDir = (x, y) => {
      const n = nearest(g.brook, x, y);
      return Math.atan2(n.ty, n.tx);
    },
    roadDir = (x, y) => {
      const n = nearest(g.road, x, y);
      return Math.atan2(n.ty, n.tx);
    };
  const pts = [];
  for (let x = 20; x < g.W; x += 24) for (let y = 20; y < g.D; y += 24) if (inside(x, y)) pts.push([x, y]);
  const side = (x, y) => nearest(g.brook, x, y).side;
  const patch = {};
  for (const s of [-1, 0, 1])
    patch[s] = mean(
      pts
        .filter(p => side(...p) === s)
        .flatMap(p => {
          const [m, a] = slope(...p);
          return [
            [m, a],
            [0.012, roadDir(...p)],
            [0.02 * Math.exp(-g.brookDist.at(...p) / 60), brookDir(...p)],
          ];
        }),
    );
  const trails = (H.first === 'trail' ? g.trails : []).map(t => clip({ pts: t }, inside, 40)[0]?.pts).filter(Boolean);
  // Which way streets run at each spot.
  const straight =
    pattern === 'grid' ||
    (pattern === 'superblock' && handId === 'kettering') ||
    (pattern === 'dendritic' && handId === 'kettering');
  let along = {
    falk: straight
      ? (x, y) => patch[side(x, y)]
      : (x, y) => {
          const [m, a] = slope(x, y);
          return mean([
            [m, a],
            [0.012, roadDir(x, y)],
            [0.05 * Math.exp(-g.brookDist.at(x, y) / 55), brookDir(x, y)],
          ]);
        },
    amsel: straight
      ? roadDir
      : (x, y) =>
          mean([
            ...trails.map(t => {
              const n = nearest(t, x, y);
              return [Math.exp(-n.d / 55) + 0.001, Math.atan2(n.ty, n.tx) + Math.PI / 2];
            }),
            [0.12, roadDir(x, y)],
          ]),
    kettering: straight ? () => axis + Math.PI / 2 : (x, y) => ang(g.anchor, [x, y]) + Math.PI / 2,
  }[handId];
  if (handId === 'amsel' && !straight) {
    const f = along,
      c = new Raster(g.W, g.D, 8).fill((x, y) => Math.cos(2 * f(x, y))).blur(16),
      s = new Raster(g.W, g.D, 8).fill((x, y) => Math.sin(2 * f(x, y))).blur(16);
    along = (x, y) => Math.atan2(s.at(x, y), c.at(x, y)) / 2;
  } // no sudden change of mind between two paths
  const across = (x, y) => along(x, y) + Math.PI / 2;

  // The one line each planner draws first.
  const far = () => {
    let p = g.anchor;
    for (let d = 0; d < 700; d += 5) {
      const q = [g.anchor[0] + Math.cos(axis) * d, g.anchor[1] + Math.sin(axis) * d];
      if (d > 30 && !inside(...q)) break;
      p = q;
    }
    return !inside(...g.landmark) && dist(p, g.landmark) < 110 ? g.landmark : p;
  };
  const upTo = t => {
    const c = clip({ pts: t }, (x, y) => inside(x, y) || dist([x, y], g.anchor) < 22, 40)[0];
    return c?.pts;
  };
  let first = [];
  if (H.first === 'axis') first = [S(resample([g.anchor, far()], 5), 'main', { tag: 'axis', join: [14, 20] })];
  if (H.first === 'trail')
    first = g.trails
      .map((t, i) => upTo(t) && S(upTo(t), i ? 'street' : 'main', { tag: 'trail', join: [24, 0] }))
      .filter(Boolean);
  if (H.first === 'climb') {
    const split = side(...g.anchor) !== side(...g.landmark),
      goal = split
        ? g.landmark
        : pts
            .filter(p => side(...p) === side(...g.anchor) && !inGully(...p))
            .sort(
              (a, b) => g.broad.at(...b) - g.broad.at(...a) + 0.02 * (dist(a, g.landmark) - dist(b, g.landmark)),
            )[0];
    const up = (dry, to = goal) =>
        walk(g, g.anchor, to, {
          steep: 3,
          cap: 0.085,
          allow: (x, y) =>
            (inside(x, y) || dist([x, y], g.anchor) < 24 || (split && dist([x, y], g.landmark) < 90)) &&
            !(dry && inGully(x, y)),
          wet: 14,
          tol: 7,
        }),
      closest = pts.slice().sort((a, b) => dist(a, g.landmark) - dist(b, g.landmark))[0],
      climb = up(!split) || up(false) || up(false, closest);
    /* bridge the gully only if there is no way round; if the landmark is out of reach, head for the nearest point
     * inside */
    if (climb && (split || pattern !== 'grid'))
      first = [S(split ? upTo(climb) : climb, 'main', { tag: 'climb', join: [14, 0] })];
  }
  // A tree needs a trunk, even when the director's preferred route was declined.
  first = first.filter(l => l.pts?.length > 1);
  if (!first.length && pattern === 'dendritic') {
    const p = pts.reduce((best, p) => (p[1] > best[1] ? p : best), g.anchor);
    first = [S(resample([g.anchor, p], 5), 'main', { tag: 'access' })];
  }
  lines.push(...first);
  const mainPts = first[0]?.pts,
    circles = [];

  const seedsOn = () => {
    const o = [];
    const base =
      mainPts ||
      resample(
        [
          g.anchor,
          [
            g.anchor[0] +
              Math.abs(Math.sin(along(...g.anchor))) * 0 -
              Math.sin(along(...g.anchor)) * Math.sign(Math.cos(along(...g.anchor))) * 400,
            g.anchor[1] + Math.abs(Math.cos(along(...g.anchor))) * 400,
          ],
        ],
        5,
      );
    let l = 0;
    for (let i = 1; i < base.length; i++) {
      l += dist(base[i - 1], base[i]);
      if (l >= H.sep * 0.98) {
        o.push(base[i]);
        l = 0;
      }
    }
    return handId === 'falk' ? [...o, ...pts.filter(p => side(...p) !== side(...g.anchor)).map(p => [...p, 1])] : o;
  };
  const ground = () => {
    // spines along, ribs across
    const big = pattern === 'superblock' ? (handId === 'kettering' ? 1.75 : handId === 'amsel' ? 3.1 : 2.3) : 1,
      sep = H.sep * big,
      block = H.block * (pattern === 'superblock' ? (handId === 'amsel' ? 2 : 1.25) : 1);
    let sp = family(along, sep, big > 1 ? seedsOn().filter((_, i) => i % 2) : seedsOn(), inside, {
      old: [g.road],
      min: 60,
      test: straight ? 0.5 : 0.62,
    });
    if (H.gully > 15) {
      const mid = l => l.pts.reduce((a, p) => a + g.broad.at(...p), 0) / l.pts.length;
      const over = sp
        .filter(
          l =>
            l.pts.some(p => g.brookDist.at(...p) < 6) && l.pts.filter(p => inGully(...p)).length < l.pts.length * 0.3,
        )
        .sort((a, b) => mid(a) - mid(b));
      const bridges = new Set(over.filter((_, i) => i % 3 === 0));
      sp = sp.flatMap(l =>
        bridges.has(l) ? [l] : clip(l, (x, y) => !inGully(x, y), 40).map(q => ({ ...q, ends: ['near', 'near'] })),
      );
    }
    const spines = sp.map(l =>
      S(l.pts, 'street', {
        join: l.ends[0] === 'loop' ? 0 : l.ends.map(e => (e === 'near' && !straight ? sep * 0.75 : 0)),
        loop: l.ends[0] === 'loop',
        tag: 'spine',
      }),
    );
    lines.push(...spines);
    if (H.stagger && pattern !== 'dendritic') {
      // rungs from one terrace to the next; too steep for carts becomes steps
      const all = [lines[0], ...spines],
        boss = all.map((_, i) => i),
        find = i => (boss[i] === i ? i : (boss[i] = find(boss[i]))),
        rungs = [];
      if (first[0]) {
        let prev = -1;
        all.forEach((l, i) => {
          if (first[0].pts.some(p => nearest(l.pts, ...p).d < 4)) {
            if (prev >= 0) boss[find(i)] = find(prev);
            prev = i;
          }
        });
      }
      all.forEach((l, i) => {
        const p = resample(l.pts, 4),
          n = Math.round(block / 4);
        for (let k = Math.round(n * (i % 2 ? 0.3 : 0.8)); k < p.length - 3; k += n) {
          const q = p[k];
          if (!inside(q[0], q[1] + (i ? 0 : 14))) continue;
          const r = nearest(g.road, ...q),
            up = i ? [q[0] - r.x, q[1] - r.y] : [0, 1];
          if (mainPts && nearest(mainPts, ...q).d < 34) continue;
          let a = across(...q),
            u = [Math.cos(a), Math.sin(a)];
          if (u[0] * up[0] + u[1] * up[1] < 0) u = [-u[0], -u[1]];
          const o = [q.slice()];
          let x = q[0],
            y = q[1],
            got = -1;
          for (let s = 0; s < sep * 1.7 && got < 0; s += 4) {
            a = across(x, y);
            let v = [Math.cos(a), Math.sin(a)];
            if (v[0] * u[0] + v[1] * u[1] < 0) v = [-v[0], -v[1]];
            u = v;
            x += v[0] * 4;
            y += v[1] * 4;
            if ((!inside(x, y) && s > 16) || inGully(x, y)) break;
            o.push([x, y]);
            if (s > 12)
              for (let j = 0; j < all.length; j++) {
                if (j === i) continue;
                const e = nearest(all[j].pts, x, y);
                if (e.d < 3) {
                  o.push([e.x, e.y]);
                  got = j;
                  break;
                }
              }
          }
          if (got >= 0) {
            const G = Math.abs(g.soft.at(...o.at(-1)) - g.soft.at(...o[0])) / lengthOf(o);
            rungs.push({ o, i, j: got, G });
          }
        }
      });
      rungs.sort((a, b) => a.G - b.G);
      for (const r of rungs) {
        const need = find(r.i) !== find(r.j);
        if (need || r.G < 0.12) {
          boss[find(r.i)] = find(r.j);
          lines.push(S(r.o, 'street', { join: 5, tag: 'rung' }));
        } else lines.push({ pts: r.o, cls: 'steps', w: 2.6, walk: 0, join: 5, tag: 'steps' });
      }
    } else if (pattern !== 'dendritic') {
      const keep = mainPts && handId === 'kettering' ? [mainPts] : mainPts ? [mainPts] : [];
      const seeds = resample(straight || !mainPts ? [g.anchor, g.anchor] : mainPts, 5).slice(0, 1);
      for (const l of spines.length ? [spines[Math.floor(spines.length * 0.4)], ...spines] : [])
        seeds.push(...resample(l.pts, block / 2));
      if (mainPts && handId === 'kettering' && straight) {
        const n = [-Math.sin(axis), Math.cos(axis)];
        seeds.length = 0;
        for (const d of [150, 260, 70])
          for (let k = 1; k < 5; k++)
            for (const s of [1, -1])
              seeds.push([
                g.anchor[0] + Math.cos(axis) * d + n[0] * s * k * block,
                g.anchor[1] + Math.sin(axis) * d + n[1] * s * k * block,
              ]);
      }
      lines.push(
        ...family(across, block, seeds, inside, { old: keep, min: 40, test: straight ? 0.7 : 0.55 }).map(l =>
          S(l.pts, 'street', { join: l.ends.map(e => (e === 'near' ? (straight ? 0 : 30) : 26)), tag: 'rib' }),
        ),
      );
    }
  };

  const grow = (count, reach, cls, x = {}) => {
    // lanes out to wherever there is still room, each by the easiest way
    const c = 8,
      nx = Math.ceil(g.W / c) + 1,
      net = new Raster(g.W, g.D, c).fill(() => 1e9),
      stamp = p => {
        for (const q of resample(p, 6))
          for (let y = Math.max(0, q[1] - 110); y < q[1] + 110 && y < g.D; y += c)
            for (let X = Math.max(0, q[0] - 110); X < q[0] + 110 && X < g.W; X += c) {
              const i = net.i(X, y),
                xx = (i % net.nx) * c,
                yy = Math.floor(i / net.nx) * c,
                d = Math.hypot(xx - q[0], yy - q[1]);
              if (d < net.a[i]) net.a[i] = d;
            }
      };
    for (const l of lines) stamp(l.pts);
    const o = {
      steep: x.steep ?? 6,
      tol: x.tol ?? 5,
      ease: x.ease,
      wet: 6,
      allow: (X, y) => inside(X, y) || nearest(g.road, X, y).d < 14,
    };
    for (let n = 0; n < count; n++) {
      let best = null,
        bs = 1e9;
      for (let j = 1; j < net.ny - 1; j++)
        for (let i = 1; i < net.nx - 1; i++) {
          const X = i * c,
            y = j * c,
            d = net.a[j * net.nx + i];
          if (
            d < reach * (x.pocket ? 1 : 0.92) ||
            d > reach * (x.pocket ? 9 : 1.7) ||
            !inside(X, y) ||
            g.brookDist.at(X, y) < Math.max(12, H.gully + 6)
          )
            continue;
          const [m] = slope(X, y);
          if (m > H.steep) continue;
          const s =
            m * 260 * (x.fussy ?? 1) + dist([X, y], g.anchor) * 0.16 + at(X, y, 5) * 26 + Math.abs(d - reach) * 0.3;
          if (s < bs) {
            bs = s;
            best = [X, y];
          }
        }
      if (!best) break;
      const near = (k, nx, c) => net.a[k] < 5;
      const p = walk(g, best, null, { ...o, stop: near });
      if (!p || lengthOf(p) < 18) {
        stamp([best, [best[0] + 1, best[1]]]);
        continue;
      }
      lines.push({ ...S(p, 'street', { join: [0, 14], tag: 'grown', age: lines.length }), ...(cls || {}) });
      stamp(p);
    }
    // Join dead ends that are near a neighbor on foot but far by street.
    const net0 = weld(lines),
      G = graph(net0);
    let made = 0;
    for (const [n, d] of net0.degree) {
      if (d !== 1 || made >= (x.loops ?? 8)) continue;
      const P = net0.nodes[n];
      if (!inside(...P)) continue;
      const D = G.from(n);
      let b = null,
        bd = 105;
      for (const e of net0.edges) {
        if (e.a === n || e.b === n || e.cls === 'road') continue;
        const m = nearest(e.pts, ...P);
        if (m.d < bd && m.d > 18 && Math.min(D[e.a], D[e.b]) > m.d * 3) {
          bd = m.d;
          b = [m.x, m.y];
        }
      }
      if (b && !(H.gully > 15 && side(...b) !== side(...P))) {
        const w = walk(g, P, b, { ...o });
        if (w && lengthOf(w) < bd * 1.7) {
          lines.push({ ...S(w, 'street', { join: 14, tag: 'grown' }), ...(cls || {}) });
          made++;
        }
      }
    }
  };

  if (pattern === 'grid' || pattern === 'curvilinear') ground();
  if (pattern === 'superblock') {
    if (handId === 'amsel') {
      const k = lines.length;
      ground();
    } else ground();
    if (handId === 'amsel') grow(60, 40, { cls: 'path', w: 2.6, walk: 0 }, { loops: 10 });
  }
  if (pattern === 'organic') {
    if (H.first === 'climb') {
      const t = walk(g, [nearest(g.road, 590, 80)].map(q => [q.x, q.y])[0], g.trails[1].at(-1), { steep: 5, cap: 0.1 });
      if (t && upTo(t)) lines.push(S(upTo(t), 'street', { tag: 'climb', join: [24, 0] }));
    }
    grow(
      handId === 'kettering' ? 30 : handId === 'falk' ? 36 : 52,
      H.depth * 2 + 9,
      null,
      {
        falk: { steep: 16, fussy: 1.8, tol: 6, loops: 8 },
        amsel: { steep: 5, loops: 14, tol: 4 },
        kettering: { steep: 0.6, tol: 22, fussy: 0.4, loops: 8, ease: 1 },
      }[handId],
    );
  }
  if (pattern === 'dendritic') {
    const sep = handId === 'falk' ? H.sep : handId === 'amsel' ? H.sep * 2.15 : H.sep * 1.9,
      col = [mainPts].filter(Boolean);
    let b = family(
      along,
      sep,
      resample(mainPts, 8)
        .slice(Math.round((sep * 0.8) / 8))
        .filter((_, i) => i % Math.round(sep / 8) === 0),
      inside,
      { old: [g.road], min: 50, test: handId === 'kettering' ? 0.4 : 0.62 },
    );
    const touch = l => col.some(c => l.pts.some(p => nearest(c, ...p).d < 6));
    if (H.gully > 15) {
      const low = b
        .filter(l => l.pts.some(p => g.brookDist.at(...p) < 6) && touch(l))
        .sort((p, q) => g.broad.at(...p.pts[0]) - g.broad.at(...q.pts[0]))[0];
      b = b.flatMap(l => (l === low ? [l] : clip(l, (x, y) => !inGully(x, y), 40)));
      if (low) {
        const other = pts
            .filter(p => side(...p) !== side(...g.anchor) && !inGully(...p))
            .sort((p, q) => g.broad.at(...q) - g.broad.at(...p))[0],
          from =
            low.pts.filter(p => side(...p) !== side(...g.anchor) && g.brookDist.at(...p) > H.gully + 14)[0] ||
            low.pts.at(-1);
        const s =
          other && walk(g, from, other, { steep: 4, cap: 0.1, allow: (x, y) => inside(x, y) && !inGully(x, y) });
        if (s) {
          col.push(s);
          lines.push(S(s, 'street', { tag: 'climb', join: [14, 0] }));
        }
      }
    }
    b = b.filter(touch);
    const st = b.map(l => S(l.pts, 'street', { cul: true, tag: 'branch' }));
    lines.push(...st);
    if (handId !== 'falk')
      for (const l of [...st]) {
        const p = resample(l.pts, 4),
          n = Math.round((handId === 'amsel' ? 52 : 74) / 4),
          z = p.findIndex(q => nearest(mainPts, ...q).d < 5);
        for (const dir of [1, -1])
          for (let k = 1; ; k++) {
            const i = z + dir * Math.round(n * (k - 0.15));
            if (i < 1 || i >= p.length - 1) break;
            for (const s of handId === 'amsel' ? [k % 2 ? 1 : -1] : [1, -1]) {
              const a = across(...p[i]);
              const o = [p[i].slice()];
              const T = sep * (handId === 'amsel' ? 0.3 + 0.2 * at(...p[i], 3) : 0.36);
              let ok = true;
              for (let d = 5; d <= T; d += 5) {
                const q = [p[i][0] + Math.cos(a) * d * s, p[i][1] + Math.sin(a) * d * s];
                if (!inside(...q) || inGully(...q) || nearest(g.road, ...q).d < 26) {
                  ok = d > 24;
                  break;
                }
                o.push(q);
              }
              if (ok && o.length > 4) lines.push(S(o, 'street', { cul: true, tag: 'twig' }));
            }
          }
      }
    if (handId === 'amsel') grow(34, H.depth * 2 + 9, null, { steep: 5, loops: 0, tol: 4 });
    if (handId === 'falk') grow(20, H.depth * 2 + 9, null, { steep: 16, fussy: 1.4, loops: 0, tol: 6 });
  }
  if (!opt.old && !opt.tiles && pattern !== 'grid' && pattern !== 'superblock')
    grow(20, H.deep[0] * (handId === 'kettering' ? 2.3 : 2) + 8, null, {
      ...{ falk: { steep: 14, tol: 6 }, amsel: { steep: 5, tol: 4 }, kettering: { steep: 0.8, tol: 14, fussy: 0.5 } }[
        handId
      ],
      loops: 0,
      pocket: true,
    });
  if (H.circle && mainPts && (pattern === 'dendritic' || inside(...g.landmark))) {
    // the axis opens into a circle round the landmark, or at its far end
    const R = 27,
      e = mainPts.at(-1),
      c = inside(...g.landmark) ? g.landmark : [e[0] - Math.cos(axis) * 26, e[1] - Math.sin(axis) * 26];
    circles.push([c, R]);
    const out = [];
    for (const l of lines)
      l.cls === 'road'
        ? out.push(l)
        : out.push(
            ...clip(l, (x, y) => dist([x, y], c) > R - 1, 16).map(q => ({
              ...q,
              join: Array.isArray(l.join) ? l.join.map(j => Math.max(j, 6)) : Math.max(l.join || 0, 6),
            })),
          );
    lines.splice(
      0,
      lines.length,
      ...out,
      S(
        Array.from({ length: 41 }, (_, i) => [
          c[0] + Math.cos((i / 40) * 6.28319) * R,
          c[1] + Math.sin((i / 40) * 6.28319) * R,
        ]),
        'street',
        { loop: true, tag: 'ring' },
      ),
    );
  }

  let net = weld(lines, { stub: pattern === 'dendritic' ? 14 : 26 });
  if (pattern === 'dendritic') {
    // a tree: any street that closes a loop is stopped short
    const boss = net.nodes.map((_, i) => i),
      find = i => (boss[i] === i ? i : (boss[i] = find(boss[i])));
    for (const e of [...net.edges].sort(
      (a, b) =>
        (b.cls === 'road') - (a.cls === 'road') ||
        (b.cls === 'main') - (a.cls === 'main') ||
        (b.tag === 'ring') - (a.tag === 'ring') ||
        a.age - b.age,
    )) {
      if (find(e.a) !== find(e.b)) {
        boss[find(e.a)] = find(e.b);
        continue;
      }
      if (e.cls === 'road' || e.cls === 'main' || e.tag === 'ring') continue;
      const p = resample(e.pts, 4),
        k = p.length - 7;
      if (k < 4) {
        net.edges.splice(net.edges.indexOf(e), 1);
        continue;
      }
      e.pts = p.slice(0, k);
      e.len = lengthOf(e.pts);
      net.nodes.push(e.pts.at(-1));
      e.b = net.nodes.length - 1;
      e.cul = true;
    }
    net.degree = new Map();
    for (const e of net.edges) for (const n of [e.a, e.b]) net.degree.set(n, (net.degree.get(n) || 0) + 1);
  }
  if (opt.tiles) net = toTiles(net);
  for (const e of net.edges) {
    const key = e.cls === 'main' ? 'main' : 'street',
      custom = ['main', 'street', 'lane'].includes(e.cls);
    const built = section(handId, e.cls);
    e.section =
      custom && (!built || Math.abs(total(built) - e.w - 2 * e.walk) > 0.001)
        ? {
            surface: built?.surface || 'gravel',
            strips: e.walk
              ? [
                  ['walk', e.walk],
                  ['lane', e.w / 2],
                  ['lane', e.w / 2],
                  ['walk', e.walk],
                ]
              : [['shared', e.w]],
          }
        : built;
    const width = e.w + 2 * e.walk;
    e.row = custom && H[key + 'Reserve'] != null ? H[key + 'Reserve'] : width;
    if (!(e.row >= width && isFinite(e.row))) throw Error('Street section exceeds its reserve');
  }
  if (H.earthworks) {
    // A straight pattern is a decision, not an accident. Only bend it on request.
    if (pattern === 'grid' && settings.sources.realign === 'defaults') {
      H.realign = 0;
      settings.sources.realign = 'straight pattern';
    }
    if (!opt.vector) throw Error('Earthworks need the vector cutter');
  }
  if (H.protectedRoutes) route(net, g, H);
  else if (H.streetSplines) for (const e of net.edges) if (e.cls !== 'road') centreline(e);
  if (H.earthworks) net.works = streetWorks(net, g, H);
  along.pts = pts;
  return furnish(g, H, handId, pattern, net, {
    inside,
    inGully,
    slope,
    along,
    mainPts: first[0]?.pts,
    circles,
    axis,
    side,
    area,
    tiles: opt.tiles,
    old: opt.old || opt.tiles,
    dense: H.dense,
    settings,
    director,
    vector: opt.vector,
    cache: opt.cache,
  });
}

// SimCity 4's own rules: 16 m tiles, streets in eight directions, buildings facing four ways.
export function toTiles(net, c = 16) {
  const near = e => {
      const m = new Map();
      return (i, j) => {
        const k = i * 1000 + j;
        if (!m.has(k)) m.set(k, nearest(e.pts, i * c, j * c).d);
        return m.get(k);
      };
    },
    at = net.nodes.map(p => [Math.round(p[0] / c), Math.round(p[1] / c)]),
    id = new Map(),
    nodes = [],
    node = p => {
      const k = p.join();
      if (!id.has(k)) {
        id.set(k, nodes.length);
        nodes.push([p[0] * c, p[1] * c]);
      }
      return id.get(k);
    },
    D8 = [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ],
    used = new Set(),
    edges = [];
  for (const e of [...net.edges].sort((a, b) => a.age - b.age)) {
    const s = at[e.a],
      t = at[e.b],
      d = near(e);
    if (s.join() === t.join()) continue;
    const best = new Map([[s.join() + ',-1', 0]]),
      prev = new Map(),
      q = [[0, ...s, -1]];
    let end = null;
    while (q.length) {
      let m = 0;
      for (let i = 1; i < q.length; i++) if (q[i][0] < q[m][0]) m = i;
      const [w, i, j, h] = q.splice(m, 1)[0],
        k = [i, j, h].join();
      if (w > (best.get(k) ?? 1e9)) continue;
      if (i === t[0] && j === t[1]) {
        end = k;
        break;
      }
      for (let n = 0; n < 8; n++) {
        const a = i + D8[n][0],
          b = j + D8[n][1],
          f = d(a, b);
        if (f > 26) continue;
        const v =
            w +
            Math.hypot(...D8[n]) * (1 + f / 7) +
            (h >= 0 && h !== n ? 0.6 + (Math.min((n - h + 8) % 8, (h - n + 8) % 8) > 1 ? 3 : 0) : 0),
          z = [a, b, n].join();
        if (v < (best.get(z) ?? 1e9)) {
          best.set(z, v);
          prev.set(z, k);
          q.push([v, a, b, n]);
        }
      }
    }
    if (!end) continue;
    const p = [];
    for (let k = end; k; k = prev.get(k))
      p.push(
        k
          .split(',')
          .slice(0, 2)
          .map(v => +v * c),
      );
    p.reverse();
    const key = p.map(v => v.join()).join('|');
    if (used.has(key)) continue;
    used.add(key);
    edges.push({ ...e, a: node(s), b: node(t), pts: p, len: lengthOf(p) });
  }
  const degree = new Map();
  for (const e of edges) for (const n of [e.a, e.b]) degree.set(n, (degree.get(n) || 0) + 1);
  return { nodes, edges, degree };
}

export function graph(net) {
  const adj = net.nodes.map(() => []);
  net.edges.forEach((e, i) => {
    adj[e.a].push([e.b, e.len, i]);
    adj[e.b].push([e.a, e.len, i]);
  });
  return {
    adj,
    from(s, ban = -1, car = false) {
      const D = new Float64Array(adj.length).fill(1e9),
        done = new Uint8Array(adj.length);
      D[s] = 0;
      const q = [[0, s]];
      while (q.length) {
        let m = 0;
        for (let i = 1; i < q.length; i++) if (q[i][0] < q[m][0]) m = i;
        const [d, n] = q.splice(m, 1)[0];
        if (done[n]) continue;
        done[n] = 1;
        for (const [o, l, i] of adj[n]) {
          if (i === ban || (car && (net.edges[i].cls === 'steps' || net.edges[i].cls === 'path'))) continue;
          if (d + l < D[o]) {
            D[o] = d + l;
            q.push([D[o], o]);
          }
        }
      }
      return D;
    },
  };
}

// Squares, greens and lots. Ground codes: 0 free, 1 street, 2 lot, 3 kept green, 4 square, 5 outside, 6 court.
function furnish(g, H, handId, pattern, net, c) {
  const { inside, inGully, slope, along, mainPts, circles, axis } = c,
    R = new Raster(g.W, g.D, 1, Uint8Array),
    nx = R.nx,
    ny = R.ny,
    put = (x, y, r, v, only) => {
      for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(ny - 1, y + r); j++)
        for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(nx - 1, x + r); i++)
          if ((i - x) ** 2 + (j - y) ** 2 <= r * r && (only === undefined || R.a[j * nx + i] === only))
            R.a[j * nx + i] = v;
    };
  const box = c.area.reduce(
    (b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])],
    [1e9, 1e9, -1e9, -1e9],
  );
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      R.a[j * nx + i] =
        i < box[0] - 1 || i > box[2] + 1 || j < box[1] - 1 || j > box[3] + 1 || !inside(i, j)
          ? 5
          : H.gully
            ? g.brookDist.at(i, j) < H.gully
              ? 3
              : 0
            : 0;
  const half = e => e.row / 2;
  for (const e of net.edges) for (const p of resample(e.pts, 1)) put(p[0], p[1], half(e), 1);
  for (const [p, r] of circles) put(p[0], p[1], r - 7, 4);
  for (const e of net.edges)
    if (e.cul) {
      const d1 = net.degree.get(e.b) === 1 ? e.b : net.degree.get(e.a) === 1 ? e.a : -1;
      if (d1 >= 0 && handId !== 'amsel') {
        const p = net.nodes[d1];
        put(p[0], p[1], 10, 1);
        (net.turns ||= []).push([p, handId === 'kettering' ? 9 : 7]);
      }
    }
  const flood = (x, y, limit = 26000) => {
    const s = R.i(x, y);
    if (R.a[s]) return null;
    const got = [s],
      seen = new Set(got);
    for (let k = 0; k < got.length; k++) {
      if (got.length > limit) return null;
      const q = got[k],
        i = q % nx,
        j = (q / nx) | 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const m = (j + b) * nx + i + a;
        if (i + a < 0 || i + a >= nx || j + b < 0 || j + b >= ny || R.a[m] || seen.has(m)) continue;
        seen.add(m);
        got.push(m);
      }
    }
    return got;
  };
  for (const s of net.works?.strips || [])
    for (const line of [s.line, s.outer]) for (const p of resample(line, 1)) put(p[0], p[1], 1, 1);
  const places = [];
  let square = null;
  if (mainPts && H.square && !circles.length) {
    const L = lengthOf(mainPts);
    search: for (const f of [0.42, 0.5, 0.34, 0.58, 0.28, 0.66]) {
      let l = 0,
        i = 1;
      while (i < mainPts.length - 1 && l < L * f) l += dist(mainPts[i - 1], mainPts[i++]);
      const p = mainPts[i];
      for (const s of [1, -1]) {
        const q = [p[0] - Math.sin(axis) * s * 45, p[1] + Math.cos(axis) * s * 45];
        if (pattern === 'organic') {
          const w = 27,
            cells = [];
          for (let u = -w; u <= w; u += 0.5)
            for (let v = 13; v <= 13 + w * 2; v += 0.5) {
              const X = p[0] + Math.cos(axis) * u - Math.sin(axis) * s * v,
                Y = p[1] + Math.sin(axis) * u + Math.cos(axis) * s * v,
                k = R.i(X, Y);
              if (R.a[k] === 5) continue search;
              if (!R.a[k]) cells.push(k);
            }
          if (cells.length < 2000) continue;
          for (const k of cells) R.a[k] = 4;
          square = cells;
          c.plaza = [
            [-w, 13],
            [w, 13],
            [w, 13 + w * 2],
            [-w, 13 + w * 2],
          ].map(([u, v]) => [
            p[0] + Math.cos(axis) * u - Math.sin(axis) * s * v,
            p[1] + Math.sin(axis) * u + Math.cos(axis) * s * v,
          ]);
          break search;
        }
        const b = flood(...q, 8200);
        if (b && b.length > 1500) {
          for (const k of b) R.a[k] = 4;
          square = b;
          c.squarePoint = q;
          break search;
        }
      }
    }
  }
  if (H.market && mainPts) {
    let l = 0;
    for (let i = 1; i < mainPts.length; i++) {
      l += dist(mainPts[i - 1], mainPts[i]);
      if (l > 105) {
        const p = mainPts[i];
        put(p[0], p[1], 14, 4, 0);
        places.push([p, 14]);
        break;
      }
    }
  }
  if (square) {
    let x = 0,
      y = 0;
    for (const k of square) {
      x += k % nx;
      y += (k / nx) | 0;
    }
    places.push([[x / square.length, y / square.length], 24]);
  }

  // One site the Administration keeps for itself, chosen before anybody else gets a lot.
  const school = lines => {
    const e = mainPts,
      mid = e && resample(e, 5),
      want = !mid
        ? g.anchor
        : handId === 'kettering'
          ? places.at(-1)?.[0] || circles[0]?.[0] || mid[mid.length >> 1]
          : handId === 'amsel'
            ? places[0]?.[0] || mid[mid.length >> 1]
            : mid
              ? mid[Math.floor(mid.length * 0.55)]
              : c.along.pts[c.along.pts.length >> 1],
      W = 42,
      D = 34;
    let b = null,
      bs = 1e9;
    for (const ch of lines)
      for (let k = 24; k < ch.length - 24; k += 3) {
        const q = ch[k],
          n = q.n,
          t = [n[1], -n[0]],
          o = [q.x - (t[0] * W) / 2, q.y - (t[1] * W) / 2],
          at_ = (u, v) => [o[0] + t[0] * u + n[0] * v, o[1] + t[1] * u + n[1] * v],
          m = at_(W / 2, D / 2),
          s = dist(m, want) + slope(...m)[0] * 420;
        if (
          s >= bs ||
          Math.abs((ch[k - 20].x - q.x) * n[0] + (ch[k - 20].y - q.y) * n[1]) > 2 ||
          Math.abs((ch[k + 20].x - q.x) * n[0] + (ch[k + 20].y - q.y) * n[1]) > 2
        )
          continue;
        let ok = true;
        for (let u = 0; u <= W && ok; u += 3)
          for (let v = 1; v <= D; v += 3)
            if (R.a[R.i(...at_(u, v))]) {
              ok = false;
              break;
            }
        if (ok && c.vector) {
          // Check the two back corners too. The 3 m sampling loop misses the last metre.
          for (const u of [0, W]) if (!inside(...at_(u, D + 1)) || R.get(...at_(u, D + 1))) ok = false;
          if (ok && H.reserves.length) {
            const site = [at_(0, -3), at_(W, -3), at_(W, D), at_(0, D), at_(0, -3)];
            for (const { center, radius, polygon, spline } of H.reserves) {
              if (center) {
                if (inPoly(site, ...center) || nearest(site, ...center).d <= radius) ok = false;
              } else if (spline) {
                const ring = splineRing(spline);
                if (
                  contains([ring], site[0]) ||
                  ring.some(
                    h =>
                      inPoly(site, ...h.a) || site.some((b, j) => j && intersections(h, { a: site[j - 1], b }).length),
                  )
                )
                  ok = false;
              } else if (
                inPoly(polygon, ...site[0]) ||
                polygon.some(
                  (a, i) =>
                    inPoly(site, ...a) ||
                    site.some((b, j) => j && cross(a, polygon[(i + 1) % polygon.length], site[j - 1], b)),
                )
              )
                ok = false;
            }
          }
        }
        if (ok) {
          bs = s;
          b = {
            x: o[0],
            y: o[1],
            a: Math.atan2(t[1], t[0]),
            W,
            D,
            kit: 'school',
            edge: q.i,
            seed: 0.5,
            poly: [at_(0, 0), at_(W, 0), at_(W, D), at_(0, D)],
          };
        }
      }
    if (b) {
      for (let u = 0.3; u < W; u += 0.7)
        for (let v = 0.3; v < D; v += 0.7)
          R.a[R.i(b.x + Math.cos(b.a) * u - Math.sin(b.a) * v, b.y + Math.sin(b.a) * u + Math.cos(b.a) * v)] = 2;
      lots.push(b);
    }
  };
  // Lots: walk each side of each street, fit rectangles, take what fits. (Round one. The newer way is in lots.mjs.)
  const lots = [],
    loose = H.loose || 0,
    order = { main: 0, road: 1, street: 2, lane: 2, path: 3 };
  const free = (o, t, n, W, D) => {
    for (const [u, v] of [
      [0.4, 0.4],
      [W - 0.4, 0.4],
      [0.4, D - 0.4],
      [W - 0.4, D - 0.4],
      [W / 2, D / 2],
      [W / 2, D - 0.4],
    ])
      if (R.a[R.i(o[0] + t[0] * u + n[0] * v, o[1] + t[1] * u + n[1] * v)]) return false;
    for (let v = 0.4; v <= D - 0.3; v += 1)
      for (let u = 0.4; u <= W - 0.3; u += 1)
        if (R.a[R.i(o[0] + t[0] * u + n[0] * v, o[1] + t[1] * u + n[1] * v)]) return false;
    return true;
  };
  const take = (o, t, n, W, D, kit, x = {}) => {
    for (let v = 0.3; v < D; v += 0.7)
      for (let u = 0.3; u < W; u += 0.7) R.a[R.i(o[0] + t[0] * u + n[0] * v, o[1] + t[1] * u + n[1] * v)] = 2;
    lots.push({
      x: o[0],
      y: o[1],
      a: Math.atan2(t[1], t[0]),
      W,
      D,
      kit,
      seed: at(o[0] + (t[0] * W) / 2, o[1] + (t[1] * W) / 2, 9),
      ...x,
    });
  };
  const slab = pattern === 'superblock',
    edges = [...net.edges]
      .filter(e => e.cls !== 'steps')
      .sort(
        (a, b) =>
          order[a.cls] - order[b.cls] ||
          (b.tag === 'twig') - (a.tag === 'twig') ||
          (b.tag === 'spine') - (a.tag === 'spine') ||
          a.age - b.age ||
          a.a - b.a,
      );
  // Each clear stretch of frontage is shared out evenly, so blocks fill without gaps.
  const front = (e, W, D0, D1, kit, gap = 0, only) => {
    const p = resample(e.pts, 1),
      L = p.length - 1,
      off = half(e) + (e.cls === 'path' ? 0.5 : 0.1);
    if (L < 8) return;
    for (const s of [1, -1]) {
      const N = p.map((q, i) => {
          const a = p[Math.max(0, i - 3)],
            b = p[Math.min(L, i + 3)],
            l = dist(a, b) || 1;
          return [(-(b[1] - a[1]) / l) * s, ((b[0] - a[0]) / l) * s];
        }),
        clear = p.map((q, i) => {
          const n = N[i];
          if (c.tiles && Math.min(Math.abs(n[0]), Math.abs(n[1])) > 0.1) return false;
          if (
            !inside(q[0] + n[0] * (off + 12), q[1] + n[1] * (off + 12)) ||
            slope(q[0] + n[0] * (off + 12), q[1] + n[1] * (off + 12))[0] > H.steep ||
            (only && !only([q[0] + n[0] * (off + 12), q[1] + n[1] * (off + 12)], n))
          )
            return false;
          for (let v = 0.6; v < D1; v += 1.4)
            if (R.a[R.i(q[0] + n[0] * (off + v), q[1] + n[1] * (off + v))]) return false;
          return true;
        });
      for (let i = 0; i <= L;) {
        if (!clear[i]) {
          i++;
          continue;
        }
        let j = i;
        while (j < L && clear[j + 1]) j++;
        const run = j - i,
          shop =
            !slab && kit === 'house' && dist(p[(i + j) >> 1], g.anchor) < 105 && (e.cls === 'road' || e.cls === 'main'),
          want = q => (shop && dist(q, g.anchor) < 84 ? 16.5 : typeof W === 'function' ? W(q) : W);
        const ws = [];
        let sum = 0;
        while (sum < run) {
          const w = want(p[Math.min(L, i + Math.round(sum))]);
          if (sum + w * 0.55 > run && ws.length) break;
          ws.push(w);
          sum += w + gap;
        }
        sum -= gap;
        const k = Math.min(1.22, (run - gap * (ws.length - 1)) / Math.max(1, sum - gap * (ws.length - 1)));
        if (k < 0.74) {
          i = j + 1;
          continue;
        }
        let c = i;
        for (const w0 of ws) {
          const w1 = w0 * k;
          for (const w of [w1, w1 * 0.93, w1 * 0.84]) {
            const A = p[Math.round(c)],
              B = p[Math.min(L, Math.round(c + w1))];
            if (!A || !B) break;
            const tx = B[0] - A[0],
              ty = B[1] - A[1],
              l = Math.hypot(tx, ty);
            if (l < w * 0.8) break;
            const T = [tx / l, ty / l],
              n = [-T[1] * s, T[0] * s],
              shopHere = shop && dist(A, g.anchor) < 84,
              back = loose && !shopHere && !slab ? at(...A, 2) * 3.5 : 0,
              f = off + back + (l < w1 * 0.985 ? 0.4 : 0),
              pad = (l - w) / 2,
              t = s > 0 ? T : [-T[0], -T[1]],
              P = s > 0 ? A : B,
              o = [P[0] + n[0] * f + t[0] * pad, P[1] + n[1] * f + t[1] * pad];
            if (loose && !shopHere && !slab && w === w1 && at(...A, 4) < 0.08) break;
            const lo0 = shopHere ? 20 : D1,
              m0 = [o[0] + (t[0] * w) / 2, o[1] + (t[1] * w) / 2];
            let D = shopHere ? 23 : D0,
              ok = false;
            for (let v = D1; v < 2 * D; v += 1) {
              const c = R.a[R.i(m0[0] + n[0] * v, m0[1] + n[1] * v)];
              if (c === 1) {
                if (v - 1 >= lo0 * 2) D = Math.min(D, Math.floor((v - 1) / 2));
                break;
              }
              if (c) break;
            }
            for (const lo = shopHere ? 20 : D1; D >= lo; D -= 1)
              if (free(o, t, n, w, D)) {
                ok = true;
                break;
              }
            if (ok) {
              take(o, t, n, w, D, shopHere ? 'shops' : kit, {
                edge: net.edges.indexOf(e),
                brook: g.brookDist.at(o[0] + (t[0] * w) / 2 + n[0] * 10, o[1] + (t[1] * w) / 2 + n[1] * 10),
              });
              break;
            }
          }
          c += w1 + gap * k;
        }
        i = j + 1;
      }
    }
  };
  if (!c.old) {
    const [w0, w1] = H.lot,
      turns = (net.turns || []).map(([p]) => [p, 10]),
      cls = ['main', 'road', 'street', 'path'],
      use = e => e.cls !== 'steps' && e.cls !== 'path',
      E = net.edges,
      bigStreet = q => E[q.i].cls === 'road' || E[q.i].cls === 'main';
    const home = {
        name: 'house',
        depth: H.deep,
        width: () => (w0 + w1) / 2,
        range: H.wide,
        sizes: [19, 17, 14, 12, 10, 9],
        plotD: [17, 30],
        minArea: 170,
      },
      shop = {
        name: 'shops',
        depth: [20, 23, 26],
        width: () => 16.5,
        range: [14, 20],
        sizes: [20, 19, 18, 17, 16, 15, 14, 13, 12],
        plotD: [18, 24],
        minArea: 220,
      };
    const big = c.dense > 1 ? c.dense : 0,
      flats = big
        ? {
            name: 'flats',
            depth: [18, 28, 34],
            width: () => big,
            range: [big * 0.7, big * 1.45],
            sizes: Array.from({ length: 40 }, (_, i) => Math.round(big * 1.45) - i).filter(w => w >= 12),
            plotD: [14, 24],
            minArea: 260,
          }
        : {
            name: 'flats',
            depth: [15, 24, 30],
            width: () => 9.5,
            range: [7, 15],
            sizes: [15, 14, 13, 12, 11, 10, 9, 8, 7, 6],
            plotD: [13, 18],
            minArea: 105,
          },
      row = {
        name: 'rowhouses',
        fixed: 1,
        depth: [17, 21, 22],
        width: () => (handId === 'amsel' ? 25 : 37),
        range: [handId === 'kettering' ? 13 : 17, 46],
        sizes: [44, 37, 31, 25, 19, 13],
        plotD: [15, 21],
        minArea: 200,
        gap: { falk: 9, amsel: 6, kettering: 0 }[handId],
      };
    const lines = fronts(net, half, e => e.cls !== 'steps' && (slab || e.cls !== 'path'), turns);
    if (!c.dense && !H.industrial) school(lines);
    if (slab && handId === 'falk') {
      lines.length = 0;
      const rows = family(
        along,
        36,
        [...(mainPts ? resample(mainPts, 18) : []), ...along.pts],
        (x, y) => inside(x, y) && !inGully(x, y),
        { old: [g.road, ...net.edges.filter(e => e.tag === 'spine').map(e => e.pts)], min: 45, test: 0.85 },
      );
      net.foot = rows.map(l => l.pts);
      for (const l of rows) {
        const p = resample(l.pts, 1),
          m = p[p.length >> 1],
          q = nearest(g.road, ...m),
          d = nearest(p, ...m);
        if (-d.ty * (m[0] - q.x) + d.tx * (m[1] - q.y) < 0) p.reverse();
        lines.push(
          p.map((v, k) => {
            const a = p[Math.max(0, k - 4)],
              b = p[Math.min(p.length - 1, k + 4)],
              L = dist(a, b) || 1,
              n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
            return { x: v[0] + n[0] * 0.6, y: v[1] + n[1] * 0.6, n, i: -1 };
          }),
        );
      }
    }
    if (c.vector) {
      if (H.protectedRoutes && net.foot) net.foot = footways(net.foot, g, H);
      // Edit the boundary of this drawing without asking for a new street
      // layout. The cache holds only the last set of block subdivisions.
      const cache = c.cache || {};
      function recut(area, options = {}) {
        const image = options.image === false ? null : new Raster(g.W, g.D, 1, Uint8Array);
        const drawing = { ...c, area, cache: options.fresh ? null : cache };
        const settings = {
          values: { ...H, area },
          sources: { ...c.settings.sources, area: area === c.area ? c.settings.sources.area : 'player' },
        };
        const industry = { name: 'industrial', minArea: 3000, minFront: 12, sizes: [35], plotD: [40, 40] };
        const spec = H.industrial ? industry : slab ? row : c.dense ? flats : home;
        const result = divide(g, H, net, drawing, places, lots[0], spec, shop, at, image);
        const P = {
          hand: handId,
          director: c.director,
          settings,
          pattern,
          net,
          ...result,
          R: image,
          places,
          square: square?.length,
          circles,
          culvert: !H.gully,
          area,
          recut,
        };
        // Plots that cannot be levelled or reached go back to open ground.
        if (H.earthworks) P.works = siteWorks(g, { ...H, area }, P);
        if (image) markCourts(image);
        P.homes = P.lots.reduce((n, l) => n + homes(l), 0);
        return P;
      }
      return recut(c.area);
    }
    const plain = slab ? row : c.dense ? flats : home,
      got = parcel(
        R,
        lines,
        {
          ...plain,
          loose: loose * 0.5,
          kit: q => (!slab && bigStreet(q) && dist([q.x, q.y], g.anchor) < 84 ? shop : plain),
        },
        {
          at,
          ok: p => inside(...p) && slope(...p)[0] <= H.steep,
          rank: ch => {
            if (slab && handId === 'falk') return 0;
            const n = {};
            for (const q of ch) n[E[q.i].cls] = (n[E[q.i].cls] || 0) + 1;
            const b = Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
            return b === 'lane' ? 2 : cls.indexOf(b);
          },
        },
      );
    for (const l of got.lots)
      lots.push({
        ...l,
        from: null,
        units: l.kit === 'rowhouses' ? Math.max(2, Math.round(dist(...l.front) / 6.2)) : 0,
        brook: g.brookDist.at(
          l.x + (Math.cos(l.a) * l.W) / 2 - Math.sin(l.a) * 10,
          l.y + (Math.sin(l.a) * l.W) / 2 + Math.cos(l.a) * 10,
        ),
      });
    // What is still open: big pieces become shared ground, scraps stay scraps.
    markCourts(R);
  } else if (c.dense) for (const e of edges) front(e, 9.5, 24, 15, 'flats');
  else if (!slab) {
    const w = a => lerp(...H.lot, loose ? at(...a, 1) : 0.5);
    for (const e of edges) front(e, w, H.depth + (loose ? 4 : 0), handId === 'kettering' ? 24 : 19.5, 'house');
  } else if (handId === 'kettering') {
    for (const e of edges) if (e.cls !== 'path') front(e, 37, 22, 20, 'rowhouses');
  } else if (handId === 'amsel') {
    for (const e of edges.filter(e => e.cls === 'path')) front(e, 25, 23, 21, 'rowhouses', 5);
    for (const e of edges.filter(e => e.cls !== 'path')) front(e, 25, 23, 21, 'rowhouses', 7);
  } else {
    // Falk: long terraces across the slope, all facing the valley, with open ground between
    const rows = family(
      along,
      36,
      [...(mainPts ? resample(mainPts, 18) : []), ...along.pts],
      (x, y) => inside(x, y) && !inGully(x, y),
      { old: [g.road, ...net.edges.filter(e => e.tag === 'spine').map(e => e.pts)], min: 45, test: 0.85 },
    );
    for (const l of rows)
      front({ pts: l.pts, w: 0, walk: 0, cls: 'path' }, 37, 21, 20, 'rowhouses', 9, (m, N) => {
        const r = nearest(g.road, ...m);
        return N[0] * (m[0] - r.x) + N[1] * (m[1] - r.y) > 0;
      });
    net.foot = rows.map(l => l.pts);
  }
  let greens = null;
  return {
    hand: handId,
    director: c.director,
    settings: c.settings,
    pattern,
    net,
    lots,
    R,
    places,
    square: square && square.length,
    circles,
    note: H.note,
    culvert: !H.gully,
    area: c.area,
    homes: lots.reduce((n, l) => n + homes(l), 0),
  };
}
export const homes = l =>
  l.kit === 'house'
    ? 1
    : l.kit === 'school' || l.kit === 'industrial'
      ? 0
      : l.kit === 'flats'
        ? 4
        : l.kit === 'shops'
          ? 2
          : l.kit === 'rowhouses'
            ? l.units || Math.max(1, Math.round(l.W / 6.2))
            : Math.round(l.W / 8) * 4;

function markCourts(R) {
  const { nx, ny } = R;
  const seen = new Uint8Array(R.a.length);
  for (let s = 0; s < R.a.length; s++) {
    if (R.a[s] || seen[s]) continue;
    const q = [s];
    seen[s] = 1;
    let deep = 0;
    for (let k = 0; k < q.length; k++) {
      const p = q[k],
        x = p % nx,
        y = (p / nx) | 0;
      if (x < 6 || y < 6 || x > nx - 7 || y > ny - 7) continue;
      if (!R.a[p + 5] && !R.a[p - 5] && !R.a[p + 5 * nx] && !R.a[p - 5 * nx]) deep++;
      for (const m of [p + 1, p - 1, p + nx, p - nx])
        if (!R.a[m] && !seen[m]) {
          seen[m] = 1;
          q.push(m);
        }
    }
    if (deep > 120) for (const p of q) R.a[p] = 6;
  }
}
