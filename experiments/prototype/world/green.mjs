// What grows where in the country round the places: woods, clumps, hedgerow trees, riverside lines, belts behind the
// gardens, scrub. Pure and browser-safe.
// The baker asks for one place's share and the live view for the whole region, and both get the same plants in the same
// spots, so nothing jumps when
// one hands over to the other. That works because every decision hangs on region coordinates and the record alone,
// never on the order of asking.
//   green(world, [x0, y0, x1, y1]) -> Map of name -> [x, y, turn, ...] in region metres. Names are those of
//   buildings/greenery.mjs; turn holds the size too, see SIZES.
// Trees inside a plot with a building on it belong to the kits. A tall tree never stands where it would cover a place's
// street or house from the usual side.
import * as G from './region.mjs';
import { KINDS, HEDGE } from '../../buildings/greenery.mjs';
const T = Math.PI * 2,
  h = G.hash,
  cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
  lerp = (a, b, t) => a + (b - a) * t,
  S = t => {
    t = cl(t);
    return t * t * (3 - 2 * t);
  };
const noise = (x, y, s) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = S(x - i),
      v = S(y - j);
    return lerp(lerp(h(i, j, s), h(i + 1, j, s), u), lerp(h(i, j + 1, s), h(i + 1, j + 1, s), u), v);
  },
  wide = (x, y, s, L) => 0.65 * noise(x / L, y / L, s) + 0.35 * noise((x / L) * 2.3, (y / L) * 2.3, s + 1);
const C = 4,
  FIELD = 1,
  PLOT = 2,
  WAY = 4,
  HIDES = 8,
  WATER = 16; // what a 4 m square holds. HIDES: something tall here would cover a street or a house to the north of it
const BACK = [0.383, -0.924]; // towards the eye of the usual camera, over the ground
export const WOOD = 32; // metres between the points the woods are read at, here and in the ground's own colours
// How overgrown the open land is, 0 grazed bare to 1 let go. Changes over some hundreds of metres; the ground's colour
// follows the same shape: see groundAt() in ground-gl.mjs.
export const neglect = (x, y) => cl((wide(x, y, 401, 330) - 0.42) * 3.2);

// The map of the woods with that written into it, below nothing, for the ground's painter.
export const woodsAnd = (x, y) => G.woods(x, y) || -neglect(x, y);

// Where the hedges run: every boundary between fields once, whoever asks, as pieces HEDGE metres long. f(x, y, angle,
// gate, hash) in region metres; gate: here is the gate, not a hedge. They wander a little about the line that was
// drawn.
// Fields know where their gate is (gate: [x, y, angle]); a fold has stone walls, not a hedge.
export const gateIn = (f, a, b) => {
  const G0 = f.gate,
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  if (!G0) return [];
  const at = ((G0[0] - a[0]) * (b[0] - a[0]) + (G0[1] - a[1]) * (b[1] - a[1])) / l,
    off = Math.abs((G0[0] - a[0]) * (b[1] - a[1]) - (G0[1] - a[1]) * (b[0] - a[0])) / l;
  return off < 1 && at > 0 && at < l ? [[at - 1.8, at + 1.8]] : [];
};
export function hedgerows(fields, near, f) {
  const bins = new Map(),
    cell = (x, y) => Math.floor(x / 40) * 4096 + Math.floor(y / 40);
  for (const q of fields)
    if (q.gate) {
      const k = cell(q.gate[0], q.gate[1]);
      (bins.get(k) || bins.set(k, []).get(k)).push(q.gate);
    }
  const open = (x, y) => {
    for (const u of [-40, 0, 40])
      for (const v of [-40, 0, 40])
        for (const g of bins.get(cell(x + u, y + v)) || [])
          if (Math.hypot(g[0] - x, g[1] - y) < HEDGE * 0.5 + 1) return true;
    return false;
  };
  const done = new Set();
  for (const q of fields)
    if (q.kind !== 'fold')
      q.poly.forEach((a, i) => {
        let b = q.poly[(i + 1) % q.poly.length];
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          I = Math.round(m[0] / 3),
          J = Math.round(m[1] / 3);
        if (done.has(I * 65536 + J)) return;
        for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) done.add((I + u) * 65536 + J + v);
        if (!near([a, b], 60)) return;
        if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) [a, b] = [b, a];
        const X = Math.round(m[0]),
          Y = Math.round(m[1]),
          L = Math.hypot(b[0] - a[0], b[1] - a[1]),
          k = Math.max(1, Math.round(L / HEDGE)),
          c = (b[0] - a[0]) / L,
          s = (b[1] - a[1]) / L,
          off = d => Math.min(1, d / 9, (L - d) / 9) * 1.5 * (noise(d / 17, X + Y * 0.37, 683) - 0.5) * 2;
        for (let j = 0; j < k; j++) {
          const d = ((j + 0.5) / k) * L,
            w = off(d),
            t = Math.atan2(off(d + 1) - off(d - 1), 2),
            x = a[0] + c * d - s * w,
            y = a[1] + s * d + c * w;
          f(x, y, Math.atan2(s, c) + t, open(x, y), h(X * 7 + j, Y, 684));
        }
      });
}

export function green(w, box, o = {}) {
  const pad = 48,
    X0 = Math.floor((box[0] - pad) / C),
    Y0 = Math.floor((box[1] - pad) / C),
    nx = Math.ceil((box[2] + pad) / C) - X0,
    ny = Math.ceil((box[3] + pad) / C) - Y0,
    grid = new Uint8Array(nx * ny),
    out = new Map(),
    near = (p, m = pad) => p.some(([x, y]) => x > box[0] - m && y > box[1] - m && x < box[2] + m && y < box[3] + m);
  const mark = (poly, r, bit) => {
    const X = poly.map(p => p[0]),
      Y = poly.map(p => p[1]);
    for (
      let j = Math.max(0, Math.floor((Math.min(...Y) - r) / C) - Y0);
      j <= Math.min(ny - 1, Math.floor((Math.max(...Y) + r) / C) - Y0);
      j++
    ) {
      const y = (j + Y0 + 0.5) * C,
        cuts = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length];
        if (a[1] > y !== b[1] > y) cuts.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
      }
      cuts.sort((a, b) => a - b);
      for (let q = 0; q + 1 < cuts.length; q += 2)
        for (
          let i = Math.max(0, Math.floor((cuts[q] - r) / C) - X0);
          i <= Math.min(nx - 1, Math.floor((cuts[q + 1] + r) / C) - X0);
          i++
        )
          grid[j * nx + i] |= bit;
    }
  };
  const band = (pts, r, bit) => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      if (!near([a, b], pad + 140)) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        u = ((b[0] - a[0]) / l) * r,
        v = ((b[1] - a[1]) / l) * r;
      mark(
        [
          [a[0] - u - v, a[1] - v + u],
          [b[0] + u - v, b[1] + v + u],
          [b[0] + u + v, b[1] + v - u],
          [a[0] - u + v, a[1] - v - u],
        ],
        0,
        bit,
      );
    }
  };
  const live = o => Object.values(o || {}).filter(q => q.gone == null),
    fields = live(w.fields).filter(f => near(f.poly, 400)),
    plots = live(w.plots).filter(p => near(p.poly, 100)),
    streets = live(w.streets).filter(s => near(s.pts, 150)),
    roads = Object.values(w.roads || {});
  for (const f of fields) mark(f.poly, 0, FIELD);
  for (const p of plots) mark(p.poly, 1.5, PLOT);
  for (const s of streets) band(s.pts, s.w / 2 + (s.walk || 0) + 1.5, WAY);
  for (const r of roads) band(r.pts, 6.4, WAY);
  band(G.RAIL, 6, WAY);
  band(G.river, G.HALF + 2.5, WATER);
  band(G.brook, 2.6, WATER);
  // Shadows of sight: a street or a built plot, moved towards the eye by up to the height of a big tree.
  for (let k = 3; k <= 13; k += 5) {
    const d = p => [p[0] + BACK[0] * k, p[1] + BACK[1] * k];
    for (const s of streets) band(s.pts.map(d), s.w / 2 + (s.walk || 0) + 1, HIDES);
    for (const p of plots) if (p.building || p.use === 'works') mark(p.poly.map(d), 0, HIDES);
  }
  const at = (x, y) => {
      const i = Math.floor(x / C) - X0,
        j = Math.floor(y / C) - Y0;
      return i < 0 || j < 0 || i >= nx || j >= ny ? 255 : grid[j * nx + i];
    },
    clear = (x, y, r, bits) => {
      if (at(x, y) & bits) return false;
      for (let i = 0; i < 6; i++) if (at(x + Math.cos(i * 1.047) * r, y + Math.sin(i * 1.047) * r) & bits) return false;
      return true;
    };
  // Woods and marsh, read at the same points as the ground reads them.
  const kept = new Map(),
    read = (f, s, x, y) => {
      const g = (i, j) => {
          const k = (i * 1024 + j) * 4 + s;
          let v = kept.get(k);
          if (v === undefined) kept.set(k, (v = f(i * WOOD, j * WOOD)));
          return v;
        },
        u = x / WOOD,
        v = y / WOOD,
        i = Math.floor(u),
        j = Math.floor(v);
      return lerp(lerp(g(i, j), g(i + 1, j), u - i), lerp(g(i, j + 1), g(i + 1, j + 1), u - i), v - j);
    },
    wood = (x, y) => read(G.woods, 0, x, y),
    marsh = (x, y) => read(G.marsh, 1, x, y),
    high = (x, y) => read((a, b) => G.height(cl(a, 0, G.BOUNDS[2]), cl(b, 0, G.BOUNDS[3])), 2, x, y),
    steep = (x, y) => Math.hypot(high(x + 12, y) - high(x - 12, y), high(x, y + 12) - high(x, y - 12)) / 24;
  const inBox = (x, y) => x >= box[0] && y >= box[1] && x < box[2] && y < box[3],
    mist = (x, y, s) => h(Math.round(x * 4), Math.round(y * 4), s);
  // size: 0 smallest to 5 biggest, the middle being about full size
  const put = (kind, x, y, size = 2.5) => {
    if (!inBox(x, y)) return;
    const K = KINDS[kind],
      a = mist(x, y, 501),
      v = Math.floor(mist(x, y, 502) * K.n),
      q = 2 + Math.round(cl(size + (mist(x, y, 503) - 0.5) * 1.6, 0, 5)),
      name = kind + v;
    let L = out.get(name);
    if (!L) out.set(name, (L = []));
    L.push(x, y, (a * 0.998 + 0.001 + q) * T);
  };
  const pick = (list, t) => {
    let s = 0;
    for (const [, v] of list) s += v;
    t *= s;
    for (const [k, v] of list) if ((t -= v) <= 0) return k;
    return list[0][0];
  };
  const ANY = FIELD | PLOT | WAY | WATER,
    tree = (kind, x, y, size, { bits = PLOT | WAY | WATER, r = 2.4, sight = true } = {}) => {
      if (!clear(x, y, r, bits) || (sight && KINDS[kind].h > 6 && at(x, y) & HIDES)) return false;
      put(kind, x, y, size);
      return true;
    },
    shrub = (kind, x, y, size, bits = ANY, r = 0.9) => {
      if (!clear(x, y, r, bits)) return false;
      put(kind, x, y, size);
      return true;
    };
  // What suits a spot: dry and steep gorse and bracken, low and rich bramble, thorn and elder.
  const suits = (x, y, s) => {
    const e = cl(steep(x, y) * 5) * 0.6 + cl((high(x, y) - 45) / 60) * 0.6 + (wide(x, y, 407, 150) - 0.5) * 0.9;
    return pick(
      e > 0.42
        ? [
            ['gorse', 4],
            ['bracken', 2.6],
            ['hawthorn', 1.2],
            ['bramble', 1],
          ]
        : [
            ['bramble', 4.4],
            ['hawthorn', 2.6],
            ['elder', 0.8],
            ['gorse', e > 0.2 ? 1.4 : 0.7],
            ['bracken', 0.6],
          ],
      s,
    );
  };
  const timber = (x, y, t) => {
    const n = wide(x, y, 411, 420),
      m = marsh(x, y);
    return m > 0.25
      ? pick(
          [
            ['alder', 3],
            ['willow', 2],
            ['ash', 1],
          ],
          t,
        )
      : pick(
          n < 0.4
            ? [
                ['oak', 5],
                ['ash', 1.6],
                ['elm', 1],
                ['thorn', 0.5],
              ]
            : n < 0.58
              ? [
                  ['elm', 4],
                  ['oak', 2],
                  ['ash', 1.6],
                  ['beech', 0.6],
                ]
              : [
                  ['beech', 3.6],
                  ['oak', 2],
                  ['elm', 1.2],
                  ['ash', 0.8],
                ],
          t,
        );
  };
  // Every point of a loose grid that can matter, whoever asks.
  const loose = (step, s, f, m = pad - 12) => {
    for (let j = Math.floor((box[1] - m) / step); j * step < box[3] + m; j++)
      for (let i = Math.floor((box[0] - m) / step); i * step < box[2] + m; i++)
        f((i + 0.12 + 0.76 * h(i, j, s)) * step, (j + 0.12 + 0.76 * h(i, j, s + 1)) * step, i, j);
  };
  const line = (p, step, f, from = 0) => {
    let s = from;
    for (let i = 1, at = 0; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      if (!near([a, b], pad + l)) {
        s += Math.ceil(Math.max(0, at + l - s) / step) * step;
        at += l;
        continue;
      }
      for (; s < at + l; s += step) {
        const t = (s - at) / l;
        f(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l, s);
      }
      at += l;
    }
  };

  // Woods: big crowns that close over. Now and then a stand of spruce or pine. Their edge comes down to the ground in
  // thorn, bracken and bramble.
  loose(7.3, 421, (x, y, i, j) => {
    const m = wood(x, y);
    if (m < 0.1) return;
    const a = h(i, j, 423),
      t = h(i, j, 424),
      dark = wide(x, y, 431, 170),
      con = dark > 0.66 && high(x, y) > 24;
    if (m > 0.32) {
      if (a < 0.9 && clear(x, y, 2.4, ANY)) {
        if (at(x, y) & HIDES) return;
        put(con ? (dark > 0.74 ? 'spruce' : 'pine') : t > 0.955 ? 'yew' : timber(x, y, t), x, y, m < 0.5 ? 1.6 : 2.7);
      }
      if (a > 0.72 && m < 0.6) shrub(t < 0.5 ? 'bracken' : 'bramble', x + 3, y + 2.4, 2);
    } else if (a < 0.3) tree(t < 0.55 ? 'thorn' : timber(x, y, h(i, j, 425)), x, y, 0.8, { bits: ANY });
    else if (a < 0.92) shrub(t < 0.3 ? 'bracken' : suits(x, y, h(i, j, 425)), x, y, 1 + 3 * m);
  });
  // Open land. Thickets spread from a middle, big and close there, small and scattered at the rim. Grazed ground has
  // next to none.
  loose(27, 441, (x, y, i, j) => {
    const n = neglect(x, y) + cl(steep(x, y) * 3.2 - 0.35) * 0.5 + cl(marsh(x, y)) * 0.1,
      p = h(i, j, 443);
    if (p > 0.05 + 0.7 * n * n || wood(x, y) > 0.3) return;
    const R = 3 + 11 * h(i, j, 444) * (0.35 + 0.65 * n),
      main = suits(x, y, h(i, j, 445)),
      k = Math.round(3 + R * R * 0.24 * (0.6 + 0.6 * h(i, j, 446))),
      long = 1 + 0.9 * h(i, j, 447),
      t0 = h(i, j, 448) * T,
      c = Math.cos(t0),
      s = Math.sin(t0);
    for (let q = 0; q < k; q++) {
      const d = R * ((q + 0.4) / k) ** 0.72,
        a = q * 2.39996 + h(i, j, 450 + q),
        u = Math.cos(a) * d * long,
        v = (Math.sin(a) * d) / long,
        f = d / R,
        kind = h(i, j, 480 + q) < 0.74 ? main : suits(x + 60 * f, y, h(i, j, 510 + q));
      shrub(kind, x + u * c - v * s, y + u * s + v * c, 5 - 4.2 * f);
    }
    if (k > 9 && p < 0.12) tree('thorn', x, y, 2.5);
  });
  loose(38, 541, (x, y, i, j) => {
    if (wood(x, y) < 0.3 && h(i, j, 543) < 0.16 + 0.2 * neglect(x, y)) shrub(suits(x, y, h(i, j, 544)), x, y, 1.2);
  }); // and a few on their own
  // Clumps, and old trees standing alone in the pasture.
  const grazed = new Set(fields.filter(f => f.crop === 'pasture').map(f => f.id));
  loose(92, 551, (x, y, i, j) => {
    const p = h(i, j, 553);
    if (wood(x, y) > 0.2) return;
    if (p < 0.17) {
      const k = 3 + Math.floor(h(i, j, 554) ** 1.6 * 9),
        main = timber(x, y, h(i, j, 555));
      for (let q = 0; q < k; q++) {
        const d = 3.4 * Math.sqrt(q * 1.5),
          a = q * 2.39996 + p * 9,
          X = x + Math.cos(a) * d * 1.25,
          Y = y + Math.sin(a) * d;
        if (tree(h(i, j, 560 + q) < 0.8 ? main : timber(x, y, h(i, j, 575 + q)), X, Y, 3.6 - d * 0.16, { bits: ANY }))
          if (h(i, j, 590 + q) < 0.4) shrub('bramble', X + 2.4, Y - 1.5, 1.5);
      }
    } else if (p < 0.34) tree(h(i, j, 557) < 0.5 ? 'thorn' : timber(x, y, h(i, j, 556)), x, y, 3, { bits: ANY });
  });
  for (const f of fields)
    if (grazed.has(f.id)) {
      const [cx, cy] =
          f.mid || f.poly.reduce((a, p) => [a[0] + p[0] / f.poly.length, a[1] + p[1] / f.poly.length], [0, 0]),
        k = Math.floor(h(Math.round(cx), Math.round(cy), 601) * 3.4);
      for (let q = 0; q < k; q++) {
        const a = h(Math.round(cx), q, 602) * T,
          d = 15 + 45 * h(Math.round(cy), q, 603);
        tree(h(Math.round(cx), q, 604) < 0.7 ? 'oak' : 'elm', cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3.8, {
          bits: PLOT | WAY | WATER,
        });
      }
    }

  // Hedgerows. Each edge of a field is kept in its own way: laid and clean, or let go with bramble at its foot; bare,
  // or lined with elms.
  const done = new Set();
  for (const f of fields)
    f.poly.forEach((a, i) => {
      const b = f.poly[(i + 1) % f.poly.length],
        mx = (a[0] + b[0]) / 2,
        my = (a[1] + b[1]) / 2,
        K = Math.round(mx / 3) * 65536 + Math.round(my / 3);
      if (done.has(K)) return;
      for (const u of [-1, 0, 1])
        for (const v of [-1, 0, 1]) done.add((Math.round(mx / 3) + u) * 65536 + Math.round(my / 3) + v);
      if (!near([a, b], 60)) return;
      const X = Math.round(mx),
        Y = Math.round(my),
        run = wide(mx, my, 611, 240),
        let_ = cl(neglect(mx, my) * 0.8 + (h(X, Y, 612) - 0.5) * 0.7),
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        lined = run > 0.57 ? 13 : run > 0.43 ? 34 : 90,
        main = timber(mx, my, h(X, Y, 613));
      line(
        [a, b],
        4.3,
        (x, y, u, v, s) => {
          const q = Math.round(s / 4.3),
            r = h(X + q, Y, 614),
            side = h(X + q, Y, 615) < 0.5 ? -1 : 1;
          if (r < 4.3 / lined) {
            if (
              tree(h(X, Y + q, 616) < 0.72 ? main : timber(x + 90, y, r), x, y, 2.2 + 1.6 * run, {
                bits: PLOT | WAY | WATER,
                r: 2,
              }) &&
              let_ > 0.3
            )
              shrub('bramble', x + v * 2.2, y - u * 2.2, 2, PLOT | WAY | WATER);
          } else if (r > 1 - 0.42 * let_ - 0.05)
            shrub(
              pick(
                [
                  ['bramble', 5],
                  ['hawthorn', 2.4],
                  ['elder', 0.7],
                ],
                h(X, Y + q, 617),
              ),
              x - v * side * (1.1 + r * 0.8),
              y + u * side * (1.1 + r * 0.8),
              1.4 + 2 * let_,
              PLOT | WAY | WATER,
            );
        },
        L * 0.02,
      );
    });

  // The hedges themselves. One farm keeps its hedges clipped, the next has let them go; here and there a piece is
  // missing.
  {
    const near_ = (p, m) => near(p, m),
      lay = (v, x, y, a, q) => {
        if (!inBox(x, y)) return;
        const name = 'hedge' + v;
        let L = out.get(name);
        if (!L) out.set(name, (L = []));
        a = (((a % T) + T) % T) / T;
        L.push(x, y, (a * 0.998 + 0.001 + q) * T);
      };
    // Close beside a lane, but never on it: measured to the roadway itself, for the squares of the grid are too coarse.
    const roadway = new Map(),
      sq = (x, y) => Math.floor(x / 24) * 8192 + Math.floor(y / 24),
      pave = (p, r) => {
        for (let i = 1; i < p.length; i++) {
          const a = p[i - 1],
            b = p[i];
          if (!near([a, b], pad + 140)) continue;
          const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12) || 1;
          for (let k = 0; k <= n; k++) {
            const K = sq(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n),
              L = roadway.get(K) || roadway.set(K, []).get(K);
            if (L.at(-1)?.i !== i || L.at(-1)?.p !== p) L.push({ p, i, a, b, r });
          }
        }
      };
    for (const s of streets) pave(s.pts, s.w / 2);
    for (const r of roads) pave(r.pts, 3.6);
    pave(G.RAIL, 3.5);
    const onWay = (x, y, m) => {
      for (const u of [-24, 0, 24])
        for (const v of [-24, 0, 24])
          for (const { a, b, r } of roadway.get(sq(x + u, y + v)) || []) {
            const dx = b[0] - a[0],
              dy = b[1] - a[1],
              t = cl(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1));
            if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < r + m) return true;
          }
      return false;
    };
    hedgerows(fields, near_, (x, y, a, gate, t) => {
      if (gate || t < 0.035 || at(x, y) & (PLOT | WATER)) return;
      const c = Math.cos(a) * HEDGE * 0.4,
        s = Math.sin(a) * HEDGE * 0.4;
      if (onWay(x, y, 1) || onWay(x + c, y + s, 0.5) || onWay(x - c, y - s, 0.5)) return;
      const let_ = cl(neglect(x, y) * 0.75 + (wide(x, y, 685, 140) - 0.5) * 1.3 + (t - 0.5) * 0.5);
      lay(
        Math.min(5, Math.floor(let_ * 6)),
        x,
        y,
        a + (h(Math.round(x), Math.round(y), 686) < 0.5 ? Math.PI : 0),
        [1, 1, 4, 5][Math.floor(t * 97) % 4],
      );
    });
    const met = new Set();
    for (const f of fields)
      for (const p of f.poly) {
        const k = Math.round(p[0] / 4) * 65536 + Math.round(p[1] / 4);
        if (met.has(k)) continue;
        met.add(k);
        const t = h(Math.round(p[0]), Math.round(p[1]), 687);
        shrub(t < 0.62 ? 'hawthorn' : t < 0.85 ? 'bramble' : 'elder', p[0], p[1], 1.6 + 2.6 * t, PLOT | WAY | WATER);
      }
  } // corners grow into a thicket, where neither the plough nor the hook gets to them

  // The river: lines of willow and alder, broken by open bank, more on one side here and on the other there. Brambles
  // and thorns between.
  const shore = (L, off, step, s0, brook) => {
    for (const side of [-1, 1])
      line(L, step, (x, y, u, v, s) => {
        const q = Math.round(s / step),
          r = h(q, side + 5, s0),
          n = wide(s, side * 900, s0 + 1, 130),
          t = h(q, side + 5, s0 + 2),
          d = off + (brook ? 0.4 : 1) * 3.6 * h(q, side + 5, s0 + 3),
          X = x - v * side * d,
          Y = y + u * side * d;
        if (n > 0.36 && r < (brook ? 0.6 : 0.9)) {
          if (
            tree(
              brook
                ? pick(
                    [
                      ['alder', 4],
                      ['thorn', 2.4],
                      ['willow', 1.4],
                      ['ash', 1],
                    ],
                    t,
                  )
                : pick(
                    [
                      ['willow', 4.4],
                      ['alder', 3],
                      ['ash', 1.2],
                      ['oak', 0.4],
                    ],
                    t,
                  ),
              X,
              Y,
              1.6 + 5 * (n - 0.36),
              { bits: PLOT | WAY | WATER, r: 1.6 },
            )
          )
            return;
        }
        if (r > 0.72 - 0.4 * cl(n))
          shrub(
            pick(
              [
                ['bramble', 4],
                ['hawthorn', 2],
                ['elder', 1],
              ],
              t,
            ),
            X - v * side * 1.5,
            Y + u * side * 1.5,
            1.8,
            PLOT | WAY | WATER,
          );
      });
  };
  shore(G.river, G.HALF + 2.6, 6.2, 621, false);
  shore(G.brook, 3.1, 5.4, 631, true);

  // Lanes: here and there an avenue somebody planted, elsewhere a tree or a thorn on the verge.
  for (const r of roads)
    for (const side of [-1, 1])
      line(r.pts, 6, (x, y, u, v, s) => {
        const q = Math.round(s / 6),
          n = wide(s, 0, 641 + r.id.length, 260),
          off = 8.2 + 1.6 * h(q, side + 3, 642),
          X = x - v * side * off,
          Y = y + u * side * off,
          t = h(q, side + 3, 643);
        if (at(X, Y) & (FIELD | PLOT)) return;
        if (n > 0.6) {
          if (q % 2 === 0) tree(n > 0.72 ? 'beech' : 'elm', X, Y, 2.6, { bits: PLOT | WAY | WATER, r: 1.4 });
          else if (t < 0.3) shrub('bramble', X, Y, 1);
        } else if (t < 0.05) tree(timber(x, y, h(q, side, 644)), X, Y, 2.6, { bits: ANY, r: 1.4 });
        else if (t < 0.05 + 0.3 * neglect(X, Y)) shrub(suits(X, Y, h(q, side, 645)), X, Y, 1.4);
      });

  // Round the villages. Belts behind the gardens, a ring round the churchyard and the market, shelter and an orchard
  // beside each farm.
  for (const p of plots) {
    const b = p.building && w.buildings[p.building],
      P = p.poly,
      [cx, cy] = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]),
      id = +p.id.slice(1) || 0;
    if (!near([[cx, cy]], 90)) continue;
    const kit = b?.kit;
    const rim =
      kit === 'church'
        ? {
            every: 8.5,
            off: 3.4,
            p: 0.78,
            kinds: [
              ['lime', 3],
              ['yew', 3],
              ['elm', 1.5],
            ],
            size: 3.2,
          }
        : kit === 'market'
          ? {
              every: 15,
              off: 3.2,
              p: 0.5,
              kinds: [
                ['beech', 2],
                ['elm', 1],
              ],
              size: 2,
            }
          : kit === 'villa'
            ? {
                every: 8,
                off: 3,
                p: 0.85,
                kinds: [
                  ['beech', 3],
                  ['elm', 2],
                  ['yew', 0.6],
                  ['ash', 1],
                ],
                size: 3.3,
              }
            : kit === 'farmyard'
              ? {
                  every: 7,
                  off: 5,
                  p: 0.6,
                  kinds: [
                    ['elm', 4],
                    ['ash', 2],
                    ['oak', 1],
                  ],
                  size: 3,
                }
              : kit === 'inn'
                ? {
                    every: 9,
                    off: 3.2,
                    p: 0.75,
                    kinds: [
                      ['chestnut', 3],
                      ['lime', 2],
                      ['elm', 1],
                    ],
                    size: 3,
                  }
                : kit === 'school'
                  ? {
                      every: 11,
                      off: 3.4,
                      p: 0.5,
                      kinds: [
                        ['beech', 3],
                        ['ash', 1],
                      ],
                      size: 2,
                    }
                  : ['mill', 'pit', 'kiln', 'foundry', 'brewery'].includes(kit)
                    ? {
                        every: 10,
                        off: 6,
                        p: 0.22,
                        kinds: [
                          ['ash', 2],
                          ['alder', 2],
                          ['elm', 1],
                        ],
                        size: 1.6,
                      }
                    : {
                        every: 7.5,
                        off: 3.3,
                        p: 0.68,
                        kinds: [
                          ['elm', 3],
                          ['ash', 2],
                          ['fruit', 3],
                          ['oak', 1.4],
                          ['beech', 1],
                          ['thorn', 1],
                        ],
                        size: 3,
                      };
    P.forEach((a, i) => {
      if (p.street?.[i]) return;
      const e = P[(i + 1) % P.length],
        L = Math.hypot(e[0] - a[0], e[1] - a[1]),
        n = Math.floor(L / rim.every);
      for (let q = 0; q <= n; q++) {
        const t = (q + 0.5) / (n + 1),
          r = h(id, i * 40 + q, 651),
          u = (e[0] - a[0]) / L,
          v = (e[1] - a[1]) / L,
          off = rim.off * (0.8 + 0.7 * h(id, i * 40 + q, 652)),
          x = a[0] + (e[0] - a[0]) * t + v * off,
          y = a[1] + (e[1] - a[1]) * t - u * off,
          k = pick(rim.kinds, h(id, i * 40 + q, 653));
        if (r < rim.p) {
          const tall = !(at(x, y) & HIDES);
          tree(tall ? k : 'fruit', x, y, tall ? rim.size : 1.5, { r: 1.5 });
          if (r < 0.12) shrub('bramble', x + v * 2.4, y - u * 2.4, 1.6, PLOT | WAY | WATER);
        } else if (r > 0.8)
          shrub(
            pick(
              [
                ['bramble', 3],
                ['elder', 2],
                ['hawthorn', 1],
              ],
              h(id, i * 40 + q, 654),
            ),
            x - v * off * 0.55,
            y + u * off * 0.55,
            1.6,
            PLOT | WAY | WATER,
            0.4,
          );
      }
    });
    if (kit === 'farmyard' || kit === 'inn' || (kit === 'villa' && h(id, 1, 661) < 0.3))
      for (const [k, dir] of [0, 1, 2, 3].map(q => [
        q,
        ((q + Math.floor(h(id, 2, 661) * 4)) * Math.PI) / 2 + h(id, 3, 661) * 0.4,
      ])) {
        const far = 46 + 8 * h(id, 4, 661),
          ox = cx + Math.cos(dir) * far,
          oy = cy + Math.sin(dir) * far;
        if (
          ![
            [0, 0],
            [14, 0],
            [-14, 0],
            [0, 12],
            [0, -12],
          ].every(([a, b]) => clear(ox + a, oy + b, 3, ANY))
        )
          continue;
        const c = Math.cos(dir + 0.1),
          s = Math.sin(dir + 0.1);
        for (let a = -3; a <= 3; a++)
          for (let b = -2; b <= 2; b++)
            if (h(id + a, b, 662) < 0.88)
              tree(
                'fruit',
                ox + (a * c - b * s) * 6.2 + h(id + a, b, 663),
                oy + (a * s + b * c) * 6.2 + h(id + a, b, 664),
                2.4,
                { bits: ANY, r: 2, sight: false },
              );
        break;
      }
  }
  // Land left over between the streets of a place: a few big trees where there is room for them, so the village sits
  // among them.
  for (const P of Object.values(w.places))
    if (
      near(
        [
          [P.at[0], P.at[1]],
          [P.at[0] + P.W, P.at[1] + P.D],
          [P.at[0] + P.W / 2, P.at[1] + P.D / 2],
        ],
        900,
      )
    ) {
      const hall = plots.filter(p => p.place === P.id && p.building).map(p => p.poly[0]);
      loose(13, 671, (x, y, i, j) => {
        if (
          x < P.at[0] ||
          y < P.at[1] ||
          x > P.at[0] + P.W ||
          y > P.at[1] + P.D ||
          h(i, j, 673) > 0.66 ||
          at(x, y) & (HIDES | ANY) ||
          !clear(x, y, 3.8, WAY | PLOT)
        )
          return;
        let n = 0;
        for (const q of hall) if (Math.abs(q[0] - x) < 46 && Math.abs(q[1] - y) < 46 && ++n > 2) break;
        if (n > 2)
          tree(
            pick(
              [
                ['elm', 3],
                ['oak', 2],
                ['beech', 2],
                ['ash', 2],
                ['fruit', 1.5],
              ],
              h(i, j, 674),
            ),
            x,
            y,
            3,
            { bits: ANY },
          );
      });
    }
  // Trees people planted: one great one on the green, elms where roads meet, rows of pollards along open sides of the
  // main streets and before the church.
  for (const P of Object.values(w.places)) {
    const [cx, cy] = P.centre || [P.at[0] + P.W / 2, P.at[1] + P.D / 2];
    if (!near([[cx, cy]], 260)) continue;
    const own = streets.filter(s => s.place === P.id),
      pid = Math.round(cx) + Math.round(cy),
      greens = [];
    for (let k = 0; k < 900 && greens.length < (P.W > 1000 ? 4 : 2); k++) {
      const a = k * 2.39996 + pid,
        d = 4 + 3.9 * Math.sqrt(k),
        x = cx + Math.cos(a) * d,
        y = cy + Math.sin(a) * d;
      if (
        greens.some(g => Math.hypot(g[0] - x, g[1] - y) < 52) ||
        at(x, y) & HIDES ||
        !clear(x, y, 5.2, PLOT | WAY | WATER | FIELD)
      )
        continue;
      greens.push([x, y]);
      put(h(k, pid, 701) < 0.6 ? 'chestnut' : 'lime', x, y, 5);
    }
    const many = new Map(),
      kn = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
    for (const s of own)
      for (const p of [s.pts[0], s.pts.at(-1)]) many.set(kn(p), [(many.get(kn(p))?.[0] || 0) + 1, p]);
    for (const r of roads)
      for (const p of [r.pts[0], r.pts.at(-1)]) many.set(kn(p), [(many.get(kn(p))?.[0] || 0) + 1, p]);
    for (const [n, p] of many.values()) {
      const q = Math.round(p[0]),
        v = Math.round(p[1]);
      if (n < 2 || h(q, v, 711) > 0.5) continue;
      for (let k = 0; k < 12; k++) {
        const a = h(q, v, 712) * T + k * 2.39996,
          d = 11 + 5 * h(q + k, v, 713),
          x = p[0] + Math.cos(a) * d,
          y = p[1] + Math.sin(a) * d;
        if (!(at(x, y) & HIDES) && clear(x, y, 3.2, PLOT | WAY | WATER)) {
          put('elm', x, y, 4);
          break;
        }
      }
    }
    const grand = plots
        .filter(p => p.place === P.id && ['church', 'market', 'school'].includes(w.buildings[p.building]?.kit))
        .map(p => p.poly),
      inside = (Q, x, y) => {
        let c = false;
        for (let i = 0, j = Q.length - 1; i < Q.length; j = i++)
          if (Q[i][1] > y !== Q[j][1] > y && x < ((Q[j][0] - Q[i][0]) * (y - Q[i][1])) / (Q[j][1] - Q[i][1]) + Q[i][0])
            c = !c;
        return c;
      };
    for (const s of own) {
      if (!(s.w > 4.8) || s.bridge) continue;
      let L = 0;
      for (let i = 1; i < s.pts.length; i++)
        L += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
      const walk = s.walk || 0,
        id = +String(s.id).slice(1) || 0;
      for (const side of [-1, 1])
        line(
          s.pts,
          8.2,
          (x, y, u, v, m) => {
            if (m < 10 || m > L - 10) return;
            const spot = d => [x - v * side * d, y + u * side * d],
              [fx, fy] = spot(s.w / 2 + walk + 3),
              front = walk > 1.2 && grand.find(Q => inside(Q, fx, fy));
            if (front) {
              const mx = front.reduce((a, p) => a + p[0], 0) / front.length,
                my = front.reduce((a, p) => a + p[1], 0) / front.length,
                off = Math.abs((mx - x) * u + (my - y) * v);
              if (off > 4.5) put('pollard', ...spot(s.w / 2 + 0.55), 2.5);
              return;
            }
            if (Math.hypot(x - cx, y - cy) > 170 || wide(id * 40 + m, side * 50, 721, 60) < 0.5) return;
            const [X, Y] = spot(s.w / 2 + walk + 1);
            if (!clear(X, Y, 1.4, PLOT | WATER)) return;
            for (const o of own)
              if (o !== s) for (const p of o.pts) if (Math.hypot(p[0] - X, p[1] - Y) < o.w / 2 + 4) return;
            put('pollard', X, Y, 2.5);
          },
          4,
        );
    }
  }
  return out;
}
