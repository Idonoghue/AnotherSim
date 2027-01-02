// One place as a scene: its ground, what the ground is used for, its buildings settled on it, plants, hedges and river
// water. bake.mjs packs what this makes.
// The same job as town() in buildings/land.mjs, but it reads the record instead of planning anything, takes a place of
// any size, and knows the river. Everything is in the place's own frame.
import * as G from './region.mjs';
import { landOf, yardStrips } from './level.mjs';
import { laidIn } from './paving.mjs';
import { netOf } from './lay.mjs';
import { raise } from '../raise.mjs';
import { fits } from '../core/room.mjs';
import { date } from '../record.mjs';
import { dress, SURFACES } from '../kits/land.mjs';
import * as Land from '../kits/land.mjs';
import * as T from './things.mjs';
import { green, woodsAnd, gateIn } from './green.mjs';
import { line as wallAlong } from '../kits/land-lines.mjs';
import { NAMES, plant as grownOf } from '../../buildings/greenery.mjs';
import { settle, footing, near } from '../../buildings/land.mjs';
import { Raster, nearest } from '../../planning/geo.mjs';
import { rng, Scene } from '../../buildings/core.mjs';
import { turn } from '../../buildings/lots.mjs';
import { plantBook, plantOut, YARD, h2, cl } from '../../buildings/biome.mjs';
import { TYPES } from '../../buildings/glsl.mjs';
import { area, inPoly, mean, mixp, dist, sub, add, unit } from '../../buildings/parcels.mjs';
import { atan2, cos, exp, hypot, sin } from '../core/sums.mjs';
const PLANTS = 56000;
// What will move by itself, and is Life's to draw (view/life*.mjs). STILL: bake them into the picture, standing, as
// before Life drew them.
export const STILL = false,
  MOVING = new Set(['cart', 'dray', 'horsecart', 'trap', 'van', 'waggon', 'handcart', 'horse', 'cow', 'sheep']);
// MARGIN: how far the country runs on round a place. MONTH: June. A bake is made once, so its fields always look like
// this.
export const MARGIN = 304,
  MONTH = 5;
const S = t => {
    t = cl(t);
    return t * t * (3 - 2 * t);
  },
  share = a => {
    const s = new a.constructor(
      typeof SharedArrayBuffer === 'undefined'
        ? new ArrayBuffer(a.byteLength || 16)
        : new SharedArrayBuffer(a.byteLength || 16),
    );
    s.set(a);
    return s;
  },
  CLS = { road: 0, main: 1, street: 2, lane: 3, steps: 4, path: 5 };
const boxOf = P => {
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  for (const [x, y] of P) {
    a = Math.min(a, x);
    b = Math.min(b, y);
    c = Math.max(c, x);
    d = Math.max(d, y);
  }
  return [a, b, c, d];
};
// What the bare part of a plot is, before the kit lays its own yard. Never 'beds' or 'allotment': they paint rows over
// the whole plot, under house, path and yard. The kits dig their own gardens. The baker counts such cells (stats.rows)
// and stops if there are any.
const PLOT = {
  home: ['lawn', 'rough', 'lawn'],
  shop: ['earth', 'gravel', 'earth'],
  inn: ['gravel', 'earth'],
  works: ['gravel', 'earth'],
  farm: ['rough'],
  civic: ['lawn'],
  open: ['gravel'],
};

// each(building, scene, floor): called once for every building, as soon as it is settled, so the caller can pack it and
// let it go.
export function scape(w, id, { each, say = () => {}, lod, month = MONTH, density = 1, still = STILL } = {}) {
  const P = w.places[id];
  if (!P) throw Error(`no place called ${id}`);
  const [ox, oy] = P.at,
    { W, D } = P,
    M = MARGIN,
    E = [-M, -M, W + M, D + M],
    loc = p => [p[0] - ox, p[1] - oy],
    inside = (x, y) => x >= 0 && y >= 0 && x <= W && y <= D,
    lie = landOf(w),
    ground0 = (x, y) => lie(x + ox, y + oy),
    rn = rng(911),
    stats = { buildings: 0, failed: [], hung: 0, tris: 0 };
  // 1. The streets, and the country roads beyond the edge of the place.
  say('ground');
  const net = netOf(w, id),
    streets = net.edges.map(e => ({ ...e, ...w.streets[e.id], pts: e.pts, a: e.a, b: e.b })),
    outer = [];
  for (const r of [
    ...Object.values(w.roads),
    ...Object.values(w.streets).filter(s => s.far && s.gone == null),
    ...yardStrips(w),
  ]) {
    let run = [];
    const flush = () => {
      if (run.length > 1)
        outer.push({
          pts: run,
          cls: r.far ? r.cls : 'road',
          w: r.far ? r.w : 7,
          walk: r.far ? r.walk : 1.6,
          surface: r.surface,
          wear: r.wear,
          pave: r.pave,
          a: -1,
          b: -1,
        });
      run = [];
    };
    for (const q of T.fine(r.pts, 6)) {
      const p = loc(q),
        wet = G.RIVER.d(...q) < G.HALF + 2;
      if (p[0] < E[0] || p[1] < E[1] || p[0] > E[2] || p[1] > E[3] || wet) {
        flush();
        continue;
      }
      if (inside(...p)) {
        if (run.length) run.push(p);
        flush();
        continue;
      }
      run.push(p);
    }
    flush();
  }
  // The railway lies on its own even bed, so its ground is levelled like a street's.
  const way = Object.values(w.things || {}).find(q => q.kind === 'railway' && q.gone == null && q.place === id),
    hall = Object.values(w.buildings).find(b => b.place === id && b.kit === 'station' && b.gone == null),
    hp = hall && w.plots[hall.plot],
    hf = hall && fits('station', hp.poly.map(loc), hp.street),
    rail = T.fine(way?.pts || G.RAIL, 8)
      .map(loc)
      .filter(([x, y]) => x > E[0] && y > E[1] && x < E[2] && y < E[3]);
  {
    const z = rail.map(p => ground0(...p));
    rail.forEach((p, i) => {
      let s = 0,
        n = 0;
      for (let k = -5; k <= 5; k++)
        if (z[i + k] !== undefined) {
          s += z[i + k];
          n++;
        }
      p.z = s / n;
      if (hf) p.z += (hp.floor - 0.2 - p.z) * S(1.25 - near([hf.Q], ...p) / 110);
    });
  }
  const line =
      rail.length > 1 ? [{ pts: rail, cls: 'path', w: 5.4, walk: 0, surface: 'cinder', wear: 0.2, a: -1, b: -1 }] : [],
    dry = streets.filter(e => !e.bridge),
    all = [...dry, ...outer, ...line];
  // 2. The land, 1 m apart, cut and filled to meet the streets. The change of level fades out over some 30 m.
  const nx = W + 1,
    ny = D + 1,
    Z = new Raster(W, D, 1).fill(ground0),
    street = new Uint8Array(nx * ny),
    level = new Float32Array(nx * ny),
    rim = new Float32Array(nx * ny).fill(9);
  for (const e of [...dry, ...line]) {
    const r = e.w / 2 + e.walk,
      R = r + 1.6;
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1],
        b = e.pts[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        L = dx * dx + dy * dy || 1e-9;
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - R)); y <= Math.min(D, Math.max(a[1], b[1]) + R); y++)
        for (
          let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - R));
          x <= Math.min(W, Math.max(a[0], b[0]) + R);
          x++
        ) {
          const t = cl(((x - a[0]) * dx + (y - a[1]) * dy) / L),
            d = hypot(x - a[0] - dx * t, y - a[1] - dy * t) - r,
            k = y * nx + x;
          if (d < rim[k] && d < 1.6) {
            rim[k] = d;
            level[k] = (a.z ?? Z.a[k]) * (1 - t) + (b.z ?? Z.a[k]) * t;
            if (d < 0.4) street[k] = 1;
          }
        }
    }
  }
  const fade = (x, y) => S(Math.min(x, y, W - x, D - y) / 26);
  {
    const c = 2,
      mx = Math.ceil(W / c) + 1,
      my = Math.ceil(D / c) + 1,
      o = new Float32Array(mx * my),
      fixed = new Uint8Array(mx * my);
    for (let j = 0; j < my; j++)
      for (let i = 0; i < mx; i++) {
        const x = Math.min(W, i * c),
          y = Math.min(D, j * c),
          k = j * mx + i,
          q = y * nx + x;
        if (!i || !j || i === mx - 1 || j === my - 1) fixed[k] = 1;
        else if (rim[q] < 1.6) {
          fixed[k] = 1;
          o[k] = (level[q] - Z.a[q]) * fade(x, y);
        } else if (G.RIVER.d(x + ox, y + oy) < G.HALF + 1 || G.BROOK.d(x + ox, y + oy) < 3.5) fixed[k] = 1;
      }
    for (let p = 0; p < 80; p++)
      for (let q = 0; q < o.length; q++) {
        const k = p & 1 ? o.length - 1 - q : q;
        if (!fixed[k]) o[k] = (o[k - 1] + o[k + 1] + o[k - mx] + o[k + mx]) * 0.249;
      }
    const at = (x, y) => {
      const i = Math.min(mx - 2, (x / c) | 0),
        j = Math.min(my - 2, (y / c) | 0),
        u = x / c - i,
        v = y / c - j,
        k = j * mx + i;
      return (o[k] * (1 - u) + o[k + 1] * u) * (1 - v) + (o[k + mx] * (1 - u) + o[k + mx + 1] * u) * v;
    };
    for (let y = 0; y <= D; y++)
      for (let x = 0; x <= W; x++) {
        const k = y * nx + x,
          z = Z.a[k];
        Z.a[k] = rim[k] < 1.6 ? z + (level[k] - z) * fade(x, y) : z + at(x, y);
      }
  }
  // 3. Buildings and their floors. The ground makes a gentle terrace round each: never steeper than a bank, never above
  // the floor at the wall.
  const plots = Object.values(w.plots)
      .filter(p => p.place === id && p.gone == null && !p.far)
      .map(p => ({ p, poly: p.poly.map(loc), F: p.floor ?? ground0(...loc(mean(p.poly))) })),
    B = [];
  plots.forEach((q, n) => {
    const b = w.buildings[q.p.building];
    if (n % 40 === 0) say(`raising buildings, ${n} of ${plots.length}`);
    if (!b) {
      const f = (q.p.use === 'works' ? ['kiln', 'foundry', 'brewery'] : ['cottage']).reduce(
          (f, k) => f || fits(k, q.poly, q.p.street),
          null,
        ),
        [a, c, d, e] = f?.Q || [];
      q.foot = f ? [[a, c, mixp(c, d, 0.6), mixp(a, e, 0.6)]] : [];
      return;
    }
    try {
      const { s, at, a } = raise(w, b.id, lod),
        c = cos(a),
        n = sin(a),
        r2 = v => Math.round(v * 100) / 100;
      q.smoke = (s.info?.smoke || []).map(([x, y, z, k]) => [
        r2(at[0] + c * x - n * y),
        r2(at[1] + n * x + c * y),
        r2(z),
        r2(k),
      ]);
      s.foot = footing(s);
      q.foot = s.foot;
      B.push({ b, s, q });
    } catch (e) {
      stats.failed.push(`${b.id} ${b.kit}: ${e.message}`);
      q.foot = [];
    }
  });
  const nd = new Float32Array(nx * ny).fill(1e9),
    nf = new Float32Array(nx * ny),
    built = new Uint8Array(nx * ny);
  for (const { foot, F, p } of plots) {
    if (!foot.length) continue;
    const [x0, y0, x1, y1] = boxOf(foot.flat());
    for (let y = Math.max(0, Math.floor(y0 - 14)); y <= Math.min(D, y1 + 14); y++)
      for (let x = Math.max(0, Math.floor(x0 - 14)); x <= Math.min(W, x1 + 14); x++) {
        const k = y * nx + x,
          d = near(foot, x, y);
        if (d < nd[k]) {
          nd[k] = d;
          nf[k] = F;
          built[k] = p.building ? 1 : 0;
        }
      }
  }
  const lim = k => {
      const d = nd[k],
        F = nf[k];
      if (d > 13) return;
      if (d < 0.01) {
        Z.a[k] = built[k] ? Math.min(Z.a[k], F - 0.08) : F - 0.12;
        return;
      }
      Z.a[k] = Math.max(F - 2.2 - 0.5 * d, Math.min(F - 0.04 + 0.5 * Math.max(0, d - 0.7), Z.a[k]));
    },
    kept = (x, y) => G.RIVER.d(x + ox, y + oy) < G.HALF + 1;
  {
    for (let y = 0; y <= D; y++)
      for (let x = 0; x <= W; x++) {
        const k = y * nx + x;
        if (nd[k] < 14 && kept(x, y)) nd[k] = 1e9;
      }
  }
  for (let k = 0; k < nd.length; k++)
    if (!street[k]) {
      if (nd[k] < 13 && nd[k] > 0.01) Z.a[k] += (nf[k] - Z.a[k]) * 0.55 * exp(-nd[k] / 5);
      lim(k);
    }
  for (let q = 0; q < 3; q++) {
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i;
        if (street[k] || nd[k] > 13 || nd[k] < 0.01) continue;
        Z.a[k] = Z.a[k] * 0.5 + (Z.a[k - 1] + Z.a[k + 1] + Z.a[k - nx] + Z.a[k + nx]) / 8;
      }
    for (let k = 0; k < nd.length; k++) if (!street[k]) lim(k);
  }
  {
    const round = [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1];
    for (let pass = 0; pass < 2; pass++) {
      const from = Z.a.slice();
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const k = j * nx + i;
          if (street[k] || nd[k] > 0.01 || !built[k]) continue;
          let s = 0,
            n = 0;
          for (const q of round)
            if (nd[k + q] > 0.01) {
              s += from[k + q];
              n++;
            }
          if (n) Z.a[k] = Math.min(nf[k] - 0.08, s / n);
        }
    }
  } // under the walls the ground carries on level, so its line along the wall is smooth
  // The country round about, 4 m apart. It is read outside the middle map and within 2 m of its edge, exactly as the
  // renderer does.
  const zo = new Raster(E[2] - E[0], E[3] - E[1], 4).fill((x, y) =>
      inside(x + E[0], y + E[1]) ? Z.at(x + E[0], y + E[1]) : ground0(x + E[0], y + E[1]),
    ),
    h = (x, y) => (x > 2 && y > 2 && x < nx - 2 && y < ny - 2 ? Z.at(x, y) : zo.at(x - E[0], y - E[1]));
  // 4. What the ground is used for: by the metre, then every 25 cm with the yards and paths that come with each
  // building.
  const codes = new Uint8Array(nx * ny),
    block = new Uint16Array(nx * ny),
    turns = [0],
    Q = 4,
    fx = W * Q,
    fy = D * Q,
    uses = new Uint8Array(fx * fy),
    pal = Object.values(SURFACES)
      .filter(m => m.yard)
      .map(m => ({ type: m.type, c: m.c })),
    ids = new Map(),
    fill = (p, f) => {
      const [a, b, c, d] = boxOf(p);
      for (let y = Math.max(0, Math.floor(b)); y <= Math.min(D, d + 1); y++)
        for (let x = Math.max(0, Math.floor(a)); x <= Math.min(W, c + 1); x++) if (inPoly(p, [x, y])) f(y * nx + x);
    };
  const fine = (p, v) => {
    const [a, b, c, d] = boxOf(p).map(v => v * Q),
      n = p.length;
    for (let j = Math.max(0, Math.floor(b)); j <= Math.min(fy - 1, d); j++) {
      const y = (j + 0.5) / Q,
        X = [];
      for (let i = 0, k = n - 1; i < n; k = i++)
        if (p[i][1] > y !== p[k][1] > y) X.push(((p[k][0] - p[i][0]) * (y - p[i][1])) / (p[k][1] - p[i][1]) + p[i][0]);
      X.sort((s, t) => s - t);
      for (let k = 1; k < X.length; k += 2) {
        const s = Math.max(0, Math.ceil(X[k - 1] * Q - 0.5)),
          t = Math.min(fx, Math.ceil(X[k] * Q - 0.5));
        if (t > s) uses.fill(v, j * fx + s, j * fx + t);
      }
    }
  };
  const shade = ({ type, c }) => {
    const key = type + c.map(v => Math.round(v * 40));
    let v = ids.get(key);
    if (v !== undefined) return v;
    if (pal.length < 230) v = pal.push({ type, c }) - 1;
    else {
      let best = 1e9;
      pal.forEach((m, i) => {
        const e = hypot(...m.c.map((q, k) => q - c[k])) + (m.type === type ? 0 : 0.5);
        if (e < best) {
          best = e;
          v = i;
        }
      });
    }
    ids.set(key, v);
    return v;
  };
  plots.forEach(({ p, poly }, i) => {
    const k = PLOT[p.use] || ['rough'],
      c = YARD[p.building ? k[Math.floor(h2(+p.id.slice(1), 3) * k.length)] : 'rough'],
      s = p.street.findIndex(Boolean),
      a = poly[Math.max(0, s)],
      b = poly[(Math.max(0, s) + 1) % poly.length];
    turns.push(atan2(b[1] - a[1], b[0] - a[0]));
    fill(poly, q => {
      codes[q] = c;
      block[q] = i + 1;
    });
    fine(poly, c);
  });
  const under = (x, y) =>
      inside(x, y) &&
      [0, 1, 2, 3].every(q => {
        const k = Math.min(D, Math.floor(y) + (q >> 1)) * nx + Math.min(W, Math.floor(x) + (q & 1));
        return built[k] && nd[k] < 0.01;
      }),
    slabs = [];
  say('settling buildings');
  for (const o of B) {
    const v = settle(o.s, o.q.F, h, o.b.seed, under);
    if (v > 0.05) stats.hung++;
    stats.deep = Math.max(stats.deep || 0, v);
    slabs.push(...(o.s.slabs || []));
    stats.tris += o.s.n;
    stats.buildings++;
    each?.(o.b, o.s, o.q.F, o.q.smoke);
    o.s = null;
  }
  say('yards');
  slabs.sort((a, b) => a.z - b.z);
  for (const q of slabs) fine(q.p, 20 + shade(q));
  {
    let edge = [];
    for (let j = 1; j < fy - 1; j++)
      for (let i = 1; i < fx - 1; i++)
        if (
          !uses[j * fx + i] &&
          street[Math.min(D, Math.round((j + 0.5) / Q)) * nx + Math.min(W, Math.round((i + 0.5) / Q))]
        )
          edge.push(j * fx + i);
    for (let q = 0; q < 6; q++) {
      const put = [],
        rest = [];
      for (const k of edge) {
        const v = uses[k - 1] || uses[k + 1] || uses[k - fx] || uses[k + fx];
        v ? put.push(k, v) : rest.push(k);
      }
      for (let i = 0; i < put.length; i += 2) uses[put[i]] = put[i + 1];
      edge = rest;
    }
  } // uses run on a little under the footway, so grass can creep over it
  // 5. Wet, wooded, worn: slow-changing maps that the painter and the plants both read.
  say('plants');
  const wide = (c, f) => new Raster(E[2] - E[0], E[3] - E[1], c).fill((x, y) => f(x + E[0], y + E[1])),
    ras = (r, x0, y0) => ({ x0, y0, c: r.c, nx: r.nx, ny: r.ny, a: share(r.a) }),
    hollow = zo.blur(60),
    stream = (x, y) => {
      const a = G.RIVER.d(x + ox, y + oy) - G.HALF + 1.7,
        b = G.BROOK.d(x + ox, y + oy);
      return Math.min(a, b);
    };
  const wet = wide(6, (x, y) => {
      const b = stream(x, y),
        z = h(x, y),
        low = G.RIVER.d(x + ox, y + oy) < 200 ? G.water(x + ox, y + oy) : z;
      return cl(
        1.05 * exp(-Math.max(0, b) / 34) * exp(-Math.max(0, z - low - 0.8) / 2.4) +
          cl((hollow.at(x - E[0], y - E[1]) - z) * 0.3) * 0.7 +
          0.8 * G.marsh(x + ox, y + oy),
      );
    }),
    wood = wide(10, (x, y) => woodsAnd(x + ox, y + oy)),
    town = wide(5, (x, y) => {
      if (!inside(x, y)) return 1e3;
      const k = Math.round(y) * nx + Math.round(x);
      return street[k] || (nd[k] < 3 && built[k]) ? 0 : 1e3;
    });
  for (let p = 0; p < 2; p++)
    for (let u = 0; u < town.a.length; u++) {
      const k = p ? town.a.length - 1 - u : u,
        i = k % town.nx,
        g = p ? 1 : -1;
      for (const [d, c] of [
        [g, 5],
        [g * town.nx, 5],
        [g * (town.nx + 1), 7.07],
        [g * (town.nx - 1), 7.07],
      ]) {
        const j = i + (d - Math.round(d / town.nx) * town.nx),
          v = j < 0 || j >= town.nx ? undefined : town.a[k + d];
        if (v !== undefined && v + c < town.a[k]) town.a[k] = v + c;
      }
    }
  // 6. The ground in the renderer's own shape.
  const F = 14,
    seg = [],
    grid = { x0: E[0], y0: E[1], c: 8, nx: Math.ceil((E[2] - E[0]) / 8), ny: Math.ceil((E[3] - E[1]) / 8) },
    cells = Array.from({ length: grid.nx * grid.ny }, () => []),
    mouth = new Map();
  for (const e of dry)
    if (CLS[e.cls] < 4)
      for (const n of [e.a, e.b]) (mouth.get(n) || mouth.set(n, []).get(n)).push([e.w / 2 + e.walk, e]);
  const J = (e, n) => {
    if (n < 0 || (mouth.get(n)?.length || 0) < 3) return 0;
    let r = 0;
    for (const [c, f] of mouth.get(n)) if (f !== e) r = Math.max(r, c);
    return r + 0.5;
  };
  for (const e of all) {
    let s = 0;
    const L = e.pts.reduce((l, p, i) => (i ? l + dist(e.pts[i - 1], p) : 0), 0),
      ja = J(e, e.a),
      jb = J(e, e.b),
      r = e.w / 2 + e.walk + 3;
    let first = true;
    for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1],
        b = e.pts[i],
        l = dist(a, b);
      if (l < 1e-3) continue;
      const n = seg.length / F;
      seg.push(a[0], a[1], b[0], b[1], e.w / 2, e.walk, CLS[e.cls], first ? 0 : s, L, ja, jb, 0, 0, 0);
      first = false;
      s += l;
      for (
        let y = Math.max(0, Math.floor((Math.min(a[1], b[1]) - r - E[1]) / 8));
        y <= Math.min(grid.ny - 1, Math.floor((Math.max(a[1], b[1]) + r - E[1]) / 8));
        y++
      )
        for (
          let x = Math.max(0, Math.floor((Math.min(a[0], b[0]) - r - E[0]) / 8));
          x <= Math.min(grid.nx - 1, Math.floor((Math.max(a[0], b[0]) + r - E[0]) / 8));
          x++
        )
          cells[y * grid.nx + x].push(n);
    }
  }
  const start = new Int32Array(cells.length + 1);
  let n = 0;
  cells.forEach((c, i) => {
    start[i] = n;
    n += c.length;
  });
  start[cells.length] = n;
  const brook = T.fine(G.brook, 12)
    .map(loc)
    .filter(([x, y]) => x > E[0] - 40 && y > E[1] - 40 && x < E[2] + 40 && y < E[3] + 40);
  const bio = {
    climate: 'temperate',
    wet: ras(wet, E[0], E[1]),
    wood: ras(wood, E[0], E[1]),
    town: ras(town, E[0], E[1]),
    uses: { nx: fx, ny: fy, q: Q, a: share(uses) },
    pal,
    foot: { x0: 0, y0: 0, c: 1, nx, ny, a: share(nd.map((d, k) => (built[k] ? Math.min(14, d) : 14))) },
    nx,
    ny,
    block: share(block),
    turn: turns,
  };
  const ground = {
    z: ras(Z, 0, 0),
    zo: ras(zo, E[0], E[1]),
    seg: share(Float64Array.from(seg)),
    start: share(start),
    items: share(Int32Array.from(cells.flat())),
    grid,
    zone: { nx: 1, ny: 1, a: share(new Uint8Array([5])) },
    woodGrid: ras(wood, E[0], E[1]),
    squares: [],
    brook: share(Float64Array.from(brook.length > 1 ? brook.flat() : [-9e3, -9e3, -9e3, -8e3])),
    culvert: false,
    secs: [null],
    ghost: null,
    open: 'rough',
    bio,
  };
  const fields = Object.values(w.fields)
      .filter(f => f.gone == null)
      .map(f => ({ f, poly: f.poly.map(loc) }))
      .filter(({ poly }) => {
        const [a, b, c, d] = boxOf(poly);
        return a < E[2] && b < E[3] && c > E[0] && d > E[1];
      }),
    longest = p => {
      let bd = 0,
        a = 0;
      for (let i = 0; i < p.length; i += Math.max(1, p.length >> 2)) {
        const q = p[(i + Math.max(1, p.length >> 2)) % p.length],
          d = dist(p[i], q);
        if (d > bd) {
          bd = d;
          a = atan2(q[1] - p[i][1], q[0] - p[i][0]);
        }
      }
      return a;
    };
  const laid = dress(ground, {
    street: e => laidIn(id, all[e.n], e.n >= dry.length),
    month,
    fields: fields.map(({ f, poly }) => ({
      poly,
      crop: f.crop,
      dir: longest(poly),
      seed: Math.floor(h2(Math.round(f.poly[0][0]), Math.round(f.poly[0][1]), 9) * 1e4),
    })),
  });
  if (rail.length > 1) Land.pave(ground, 'cinder', rail, 6); // or grass grows over the ballast
  // 7. Plants, by the habitat rules, then hedges round the fields, then what stands on the river.
  const book = plantBook('temperate', lod),
    at = new Map(),
    put = (s, x, y, a = rn() * 6.283, dz = -0.06) => {
      if (!at.has(s)) at.set(s, []);
      at.get(s).push(x, y, h(x, y) + dz, ((a % 6.283185) + 6.283185) % 6.283185 || 1e-6);
    },
    plant = (k, x, y, t = rn(), a = rn() * 6.283) => {
      const L = book[k];
      let i = Math.floor(t * L.length);
      if (L.share) {
        let q = t * L.share.reduce((s, v) => s + v, 0);
        i = L.share.findIndex(v => (q -= v) <= 0);
        if (i < 0) i = 0;
      }
      put(L[i], x, y, a);
    };
  const mask = new Raster(E[2] - E[0], E[3] - E[1], 2, Uint8Array),
    cover = (p, v) => {
      const [a, b, c, d] = boxOf(p);
      for (let j = Math.max(0, Math.ceil((b - E[1]) / 2)); j <= Math.min(mask.ny - 1, (d - E[1]) / 2); j++)
        for (let i = Math.max(0, Math.ceil((a - E[0]) / 2)); i <= Math.min(mask.nx - 1, (c - E[0]) / 2); i++)
          if (inPoly(p, [i * 2 + E[0], j * 2 + E[1]])) mask.a[j * mask.nx + i] = v;
    },
    along = (p, r, v) => {
      for (let i = 1; i < p.length; i++) {
        const u = unit(sub(p[i], p[i - 1])),
          k = [-u[1] * r, u[0] * r],
          a = add(p[i - 1], u, -r),
          b = add(p[i], u, r);
        cover([add(a, k), add(a, k, -1), add(b, k, -1), add(b, k)], v);
      }
    };
  for (const { poly } of fields) cover(poly, 1);
  for (const { poly } of plots) cover(poly, 2);
  for (const e of all) along(e.pts, e.w / 2 + e.walk + 1, 3);
  const what = (x, y) => mask.get(x - E[0], y - E[1]),
    clear = (x, y, r) => {
      if (what(x, y)) return false;
      for (let i = 0; i < 6; i++) {
        const v = what(x + cos(i * 1.047) * r, y + sin(i * 1.047) * r);
        if (v > 1) return false;
      }
      return true;
    },
    small = new Set(['tuft', 'fern', 'reed', 'log', 'rock']),
    wild = [],
    slope = (x, y) => [(h(x + 1.5, y) - h(x - 1.5, y)) / 3, (h(x, y + 1.5) - h(x, y - 1.5)) / 3];
  // Trees and bushes come from green.mjs, the same for the whole region. The old habitat rules still set out what is
  // small: tufts, reeds, ferns, stones and logs.
  // A wooded place could want more than the renderer can number, and far more than anyone can see: then the undergrowth
  // outside the place goes first, and some of the trees.
  stats.wild = plantOut(
    bio,
    [E[0] + 8, E[1] + 8, E[2] - 8, E[3] - 8],
    slope,
    (x, y) => {
      const d = stream(x, y);
      return d < 1.7 ? 0 : d;
    },
    (x, y, r) => clear(x, y, r),
    (k, x, y, t, a) => {
      if (!small.has(k) || x < -70 || y < -70 || x > W + 70 || y > D + 70) return;
      wild.push([k, x, y, t, a]);
    },
    density,
  );
  const trees = new Map(NAMES.map(k => [k, []]));
  for (const [k, L] of green(w, [ox + E[0] + 6, oy + E[1] + 6, ox + E[2] - 6, oy + E[3] - 6])) {
    const o = trees.get(k);
    for (let i = 0; i < L.length; i += 3) {
      const x = L[i] - ox,
        y = L[i + 1] - oy;
      o.push(x, y, h(x, y) - 0.06, L[i + 2]);
    }
  }
  stats.rows = codes.reduce(
    (n, c, q) => n + ((c === YARD.beds || c === YARD.allotment) && block[q] && plots[block[q] - 1]?.p.building ? 1 : 0),
    0,
  );
  stats.green = [...trees.values()].reduce((n, a) => n + a.length / 4, 0);
  {
    const most = 16000,
      share = wild.length > most ? most / wild.length : 1;
    for (const p of wild)
      if (
        share === 1 ||
        h2(Math.round(p[1] * 7), Math.round(p[2] * 7), 14) <
          (inside(p[1], p[2]) ? Math.min(1, share * 1.5) : share * (p[0] === 'wood' ? 1 : 0.55))
      )
        plant(...p);
  }
  const soft = new Set([0, YARD.lawn, YARD.earth, YARD.beds, YARD.rough, YARD.gravel]),
    useAt = (x, y) =>
      inside(x, y) ? uses[Math.min(fy - 1, Math.floor(y * Q)) * fx + Math.min(fx - 1, Math.floor(x * Q))] : 0;
  for (const { p, foot } of plots)
    if (p.building)
      for (const f of foot) {
        const sg = area(f) > 0 ? 1 : -1;
        f.forEach((a, i) => {
          const e = f[(i + 1) % f.length],
            L = dist(a, e),
            u = unit(sub(e, a)),
            o = [u[1] * sg, -u[0] * sg];
          for (let d = 0.4; d < L; d += 1.1) {
            const t = h2(Math.round((a[0] + d) * 9), Math.round(a[1] * 9), 71);
            if (t > 0.2) continue;
            const q = add(add(a, u, d + t), o, 0.35 + t * 0.8);
            if (
              !inside(...q) ||
              street[Math.round(q[1]) * nx + Math.round(q[0])] ||
              !soft.has(useAt(...q)) ||
              foot.some(g => inPoly(g, q))
            )
              continue;
            plant(t < 0.03 ? 'shrub' : t < 0.06 ? 'fern' : 'tuft', ...q, rn() * 0.55);
          }
        });
      }
  for (const { p, poly } of plots)
    if (!p.building) {
      const [a, b, c, d] = boxOf(poly);
      for (let i = ((c - a) * (d - b)) / 34; i > 0; i--) {
        const x = a + rn() * (c - a),
          y = b + rn() * (d - b),
          k = rn();
        if (k > 0.3 && inPoly(poly, [x, y]) && !street[Math.round(cl(y / D) * D) * nx + Math.round(cl(x / W) * W)])
          plant('tuft', x, y);
      }
    }
  // The hedges are planted with everything green; only the gates are set here.
  fields
    .filter(({ f }) => f.gate)
    .map(({ f }) => [...loc(f.gate), f.gate[2]])
    .filter(([x, y]) => x > E[0] + 6 && y > E[1] + 6 && x < E[2] - 6 && y < E[3] - 6)
    .forEach(([x, y, t], i) => {
      if (what(x, y) < 2) put(T.thing('gate', i % 3), x, y, t + Math.PI / 2, 0);
    });
  const kinds = new Map(),
    stand = q => {
      if (!still && MOVING.has(q.thing)) return null;
      const s = T.thing(q.thing, q.variant);
      kinds.set(s, q.thing);
      return s;
    }; // kinds: what a model is, for whoever wants to find the lamps
  // A working day in the streets, and beasts in the pastures near by.
  const shops = plots
      .filter(({ p }) => ['shop', 'inn', 'open', 'works'].includes(p.use) && p.building)
      .map(q => mean(q.poly)),
    busy = (x, y) => Math.min(1, 0.12 + shops.reduce((n, m) => n + (dist(m, [x, y]) < 45 ? 0.16 : 0), 0));
  let lamp = 0;
  const biggest = Object.values(w.places).every(p => p.W * p.D <= w.places[id].W * w.places[id].D);
  for (const q of Land.standing(
    laid.filter(e => all[e.n] !== line[0] && !e.turn),
    {
      seed: w.seed,
      busy,
      lamps: e => all[e.n].surface === 'setts' && e.walk > 0.9,
      free: (x, y) => x > E[0] + 8 && y > E[1] + 8 && x < E[2] - 8 && y < E[3] - 8,
    },
  )) {
    if (q.thing === 'lamp' && !biggest && lamp++ % 3) continue;
    /* a village has a lamp or two */ const s = stand(q);
    if (s) put(s, q.x, q.y, q.a, 0.02);
  }
  for (const { f, poly } of fields)
    if (f.crop === 'pasture') {
      const m = mean(poly),
        r = h2(Math.round(m[0]), Math.round(m[1]), 15);
      if (m[0] < -150 || m[1] < -150 || m[0] > W + 150 || m[1] > D + 150) continue;
      for (const q of Land.grazing(
        poly,
        r < 0.5 ? 'cow' : r < 0.85 ? 'sheep' : 'horse',
        r < 0.5 ? 11 : r < 0.85 ? 22 : 3,
        Math.floor(r * 1e4),
      )) {
        const s = stand(q);
        if (s) put(s, q.x, q.y, q.a, 0);
      }
    }
  // Single things: water, weir, bridges, the railway.
  const folds = new Scene();
  for (const { f, poly } of fields)
    if (f.kind === 'fold')
      poly.forEach((a, i) => {
        const j = (i + 1) % poly.length,
          b = poly[j],
          m = mixp(a, b, 0.5);
        if (m[0] > E[0] && m[1] > E[1] && m[0] < E[2] && m[1] < E[3])
          wallAlong(folds, 'stone', [a, b], { h, seed: i + 1, gaps: gateIn(f, f.poly[i], f.poly[j]) });
      }); // dry stone round the sheepfolds
  const loose = [...T.river({ E, loc }), ...(folds.n ? [{ s: folds, F: 0, kind: 'fold' }] : [])],
    level_ = (x, y) => G.water(x + ox, y + oy);
  for (const q of Object.values(w.things || {}))
    if (q.place === id && q.kind === 'weir' && q.gone == null) loose.push(T.weir(w, q));
  for (const e of streets) if (e.bridge) loose.push(T.bridge(e.pts, e, h, level_));
  for (const b of G.BRIDGES)
    if (b.kind === 'bridge') {
      const a = loc(b.a),
        c = loc(b.b),
        m = mixp(a, c, 0.5);
      if (!inside(...m) && m[0] > E[0] && m[1] > E[1] && m[0] < E[2] && m[1] < E[3])
        loose.push(T.bridge([a, c], { w: 5.6, walk: 0.8 }, h, level_));
    }
  if (rail.length > 1) {
    const bed = (x, y) => {
      const n = nearest(rail, x, y),
        a = rail[n.i],
        b = rail[n.i + 1];
      return inside(x, y) ? Math.max(h(x, y), a.z + (b.z - a.z) * n.t) : h(x, y);
    };
    const gaps = [];
    if (hf) {
      const L = Land.lengthOf(rail);
      let from = null;
      for (let s = 0; s <= L; s += 0.5) {
        const [x, y] = Land.along(rail, s),
          on = near([hf.Q], x, y) < 0.01;
        if (on && from === null) from = s;
        if (!on && from !== null) {
          gaps.push([from, s]);
          from = null;
        }
      }
    }
    loose.push(T.railway(rail, bed, gaps));
    /* the station has rails of its own */ if (inside(...rail[0])) {
      const u = atan2(rail[1][1] - rail[0][1], rail[1][0] - rail[0][0]);
      put(T.thing('buffers', 0), ...rail[0], u, 0.3);
    }
  }
  const c = P.centre ? loc(P.centre) : [W / 2, D / 2],
    plants = [...at]
      .map(([s, a]) => ({ s, kind: kinds.get(s), at: new Float32Array(a) }))
      .concat(
        [...trees].map(([kind, a]) => {
          const [s, mid, small, tiny, lump] = grownOf(kind);
          return { s, mid, small, tiny, lump, kind, at: new Float32Array(a) };
        }),
      );
  const many = () => plants.reduce((n, p) => n + p.at.length / 4, 0),
    full = many();
  // The renderer can number so many things in one place (view/town.mjs, MOST). A large one with more goes without an
  // even part of its plants, but for hedges and lamps, where a gap would be seen
  if (full > PLANTS) {
    const loose = p => !/^(hedge|lamp)/.test(p.kind ?? ''),
      may = plants.filter(loose).reduce((n, p) => n + p.at.length / 4, 0),
      part = 1 - (full - PLANTS) / may;
    for (const [m, p] of plants.entries())
      if (loose(p)) {
        const n = p.at.length / 4,
          stay = Array.from({ length: n }, (_, i) => i).filter(i => G.hash(i, m, 977) < part);
        p.at = Float32Array.from(stay.flatMap(i => [...p.at.subarray(i * 4, i * 4 + 4)]));
      }
    stats.thinned = full - many();
  }
  stats.plants = many();
  stats.palette = pal.length;
  return { ground, plants, loose, h, mid: [c[0], c[1], h(...c)], stats };
}
