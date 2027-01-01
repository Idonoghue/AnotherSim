// Engraves the sheet under the survey map, off the main thread: paper, hachures down every slope, trees, reeds, and the
// border. The same strokes go to the page as numbers, to be drawn sharp when one looks close.
import * as G from '../../world/region.mjs';
import { sheet, dice, tiles as grains, M, soft } from './stock.mjs';
import { cut } from './print.mjs';
import { SHEET, MPP, FAR, SIDE } from './survey.mjs';
const TILE = 1100,
  INK = '#33291d',
  r = dice('survey'),
  [bx, by, bX, bY] = G.BOUNDS,
  X = x => (x - SHEET[0]) / MPP,
  Y = y => (SHEET[3] - y) / MPP,
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const trees = [],
  reeds = [];
{
  const g = 50;
  for (let y = by + g / 2; y < bY; y += g)
    for (let x = bx + g / 2; x < bX; x += g) {
      const a = x + (r() - 0.5) * g * 0.8,
        b = y + (r() - 0.5) * g * 0.8;
      if (G.RIVER.d(a, b) < G.HALF + 8) continue;
      if (G.woods(a, b) > 0.25) {
        if (r() < 0.62) trees.push(a, b, 13 + r() * 13);
      } else if (G.marsh(a, b) > 0.25 && r() < 0.42) reeds.push(a, b, 16 + r() * 20);
    }
}
// The ground as a grid, smoothed a little, so that the strokes read the hill and not its pimples. Each stroke starts on
// a level (every 9 m of height) and runs down to just short of the next: that leaves the engravers' rows. rank 0 is
// enough for the whole sheet; rank 1 fills in between when one looks closer
const hills = [];
{
  const g = 30,
    w = Math.round((bX - bx) / g) + 1,
    h = Math.round((bY - by) / g) + 1;
  let Z = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) Z[j * w + i] = G.height(bx + i * g, by + j * g);
  for (let n = 0; n < 2; n++) {
    const Q = Z.slice();
    for (let j = 1; j < h - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        Q[k] = (Z[k] * 2 + Z[k - 1] + Z[k + 1] + Z[k - w] + Z[k + w]) / 6;
      }
    Z = Q;
  }
  const z = (x, y) => {
      const u = clamp((x - bx) / g, 0, w - 1.001),
        v = clamp((y - by) / g, 0, h - 1.001),
        i = u | 0,
        j = v | 0,
        a = u - i,
        b = v - j,
        k = j * w + i;
      return (Z[k] * (1 - a) + Z[k + 1] * a) * (1 - b) + (Z[k + w] * (1 - a) + Z[k + w + 1] * a) * b;
    },
    fall = (x, y) => {
      const e = 24,
        u = (z(x + e, y) - z(x - e, y)) / (2 * e),
        v = (z(x, y + e) - z(x, y - e)) / (2 * e);
      return [u, v, Math.hypot(u, v)];
    },
    STEP = 9;
  for (const [rank, near] of [
    [0, 58],
    [1, 27],
  ]) {
    const seen = new Map(),
      key = (x, y) => Math.floor(x / near) * 9973 + Math.floor(y / near),
      taken = (x, y) => {
        for (let i = -1; i < 2; i++)
          for (let j = -1; j < 2; j++)
            for (const [a, b] of seen.get(key(x + i * near, y + j * near)) || [])
              if ((a - x) ** 2 + (b - y) ** 2 < near * near) return true;
        return false;
      },
      put = (x, y) => {
        const k = key(x, y);
        (seen.get(k) || seen.set(k, []).get(k)).push([x, y]);
      };
    if (rank) for (const q of hills) put(q.p[0], q.p[1]);
    for (let y = by + near / 2; y < bY; y += near * 0.8)
      for (let x = bx + near / 2; x < bX; x += near * 0.8) {
        let a = x + (r() - 0.5) * near,
          b = y + (r() - 0.5) * near,
          [u, v, m] = fall(a, b);
        if (m < 0.035) continue;
        const level = Math.round(z(a, b) / STEP) * STEP;
        for (let n = 0; n < 2; n++) {
          const d = (level - z(a, b)) / Math.max(m, 0.03);
          if (Math.abs(d) > 140) break;
          a += (u / m) * d;
          b += (v / m) * d;
          [u, v, m] = fall(a, b);
        }
        if (m < 0.035 || Math.abs(z(a, b) - level) > 1 || a < bx || b < by || a > bX || b > bY || taken(a, b)) continue;
        if (G.RIVER.d(a, b) < G.HALF + 12 || G.woods(a, b) > 0.25 || G.marsh(a, b) > 0.3) continue;
        put(a, b);
        const p = [a, b],
          end = level - STEP * (0.62 + r() * 0.2),
          most = 62 + r() * 26;
        let l = 0,
          c = a,
          e = b;
        while (l < most) {
          const [U, V, m2] = fall(c, e);
          if (m2 < 0.025) break;
          c -= (U / m2) * 11;
          e -= (V / m2) * 11;
          l += 11;
          if (z(c, e) < end || G.RIVER.d(c, e) < G.HALF + 6) break;
          p.push(c, e);
        }
        if (p.length < 4) continue;
        const dark = 1 + (0.55 * (u * -0.7 + v * 0.7)) / m;
        hills.push({ p, rank, wide: clamp((0.28 + m * 3.4) * dark, 0.25, 1.5) });
      }
  }
}
const make = (full, dpr) => {
  const w = Math.round((SHEET[2] - SHEET[0]) / MPP),
    h = Math.round((SHEET[3] - SHEET[1]) / MPP);
  return sheet(
    {
      w,
      h,
      seed: 'survey',
      base: '#f1e7ce',
      core: '#f8f1de',
      laid: 0.3,
      edges: { all: 'cut' },
      tan: 0.8,
      crumple: 0.22,
      fox: 0.5,
      folds: { v: [1 / 3, 2 / 3], h: [0.5] },
      worn: 0.5,
      shadow: 1,
      print: x => {
        if (full) {
          x.strokeStyle = INK;
          x.lineCap = 'round';
          for (const { p, rank, wide } of hills) {
            if (rank) continue;
            x.globalAlpha = 0.66;
            x.lineWidth = wide * 0.66;
            x.beginPath();
            for (let i = 0; i < p.length; i += 2) x.lineTo(X(p[i]), Y(p[i + 1]));
            x.stroke();
          }
          for (let i = 0; i < trees.length; i += 3) {
            const a = X(trees[i]),
              b = Y(trees[i + 1]),
              R = trees[i + 2] / MPP;
            x.globalAlpha = 0.5;
            x.fillStyle = '#8fa56c';
            x.beginPath();
            x.arc(a, b, R, 0, 7);
            x.fill();
            x.globalAlpha = 0.75;
            x.lineWidth = 0.45;
            x.beginPath();
            x.arc(a, b, R, -0.9, 2.4);
            x.stroke();
          }
          x.globalAlpha = 0.6;
          x.strokeStyle = '#3f6a74';
          x.lineWidth = 0.5;
          x.beginPath();
          for (let i = 0; i < reeds.length; i += 3) {
            const a = X(reeds[i]),
              b = Y(reeds[i + 1]),
              l = reeds[i + 2] / MPP;
            x.moveTo(a - l, b);
            x.lineTo(a + l, b);
            for (const q of [-0.4, 0, 0.4]) {
              x.moveTo(a + q * l, b);
              x.lineTo(a + q * l * 1.5, b - l * 0.7);
            }
          }
          x.stroke();
          x.globalAlpha = 1;
        }
        // The border: a fine line, then a band of black and white, a thousand yards to each
        const L = X(bx),
          R = X(bX),
          T = Y(bY),
          B = Y(by);
        x.strokeStyle = INK;
        const frame = (o, l) => {
          for (const [p, q] of [
            [
              [L - o, T - o],
              [R + o, T - o],
            ],
            [
              [R + o, T - o],
              [R + o, B + o],
            ],
            [
              [R + o, B + o],
              [L - o, B + o],
            ],
            [
              [L - o, B + o],
              [L - o, T - o],
            ],
          ])
            cut(x, p, q, r, l);
        };
        frame(0, 0.9);
        frame(3.2, 0.5);
        frame(6.4, 0.5);
        frame(10, 1.8);
        x.fillStyle = INK;
        const step = 914.4 / MPP;
        for (let i = 0, a = L; a < R; a += step, i++)
          if (i % 2) for (const y of [T - 6.4, B + 3.2]) x.fillRect(a, y, Math.min(step, R - a), 3.2);
        for (let i = 0, a = B; a > T; a -= step, i++)
          if (i % 2) {
            const h2 = Math.min(step, a - T);
            for (const u of [L - 6.4, R + 3.2]) x.fillRect(u, a - h2, 3.2, h2);
          }
      },
    },
    dpr,
  ).under;
};
const under = make(true, 1),
  engraved = make(true, 2),
  plain = make(false, 1);
{
  const b = new OffscreenCanvas(under.width, under.height);
  soft(b).drawImage(under, 0, 0);
  postMessage({ under: b.transferToImageBitmap() });
}
// ---- The land as paths, in metres ----
const WASH = {
  home: 'rgba(188,82,66,.66)',
  shop: 'rgba(160,58,48,.74)',
  inn: 'rgba(160,58,48,.74)',
  works: 'rgba(74,66,60,.74)',
  farm: 'rgba(150,116,76,.7)',
  civic: 'rgba(84,88,118,.66)',
  open: 'rgba(214,196,150,.6)',
};
const line = (P, close, p = new Path2D()) => {
    P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    if (close) p.closePath();
    return p;
  },
  edge = (L, b = [1e9, 1e9, -1e9, -1e9]) => {
    for (const P of L)
      for (const [x, y] of P) {
        b[0] = Math.min(b[0], x);
        b[1] = Math.min(b[1], y);
        b[2] = Math.max(b[2], x);
        b[3] = Math.max(b[3], y);
      }
    return b;
  };
const river = line(G.river),
  brook = line(G.brook),
  rail = line(G.RAIL),
  bridges = G.BRIDGES.filter(b => b.kind === 'bridge').map(b => line([b.a, b.b])),
  squares = new Map(),
  square = (x, y) => {
    const i = Math.floor(x / TILE),
      j = Math.floor(y / TILE),
      k = i + ',' + j;
    let t = squares.get(k);
    if (!t)
      squares.set(
        k,
        (t = {
          x: i,
          y: j,
          hills: Array.from({ length: 6 }, () => new Path2D()),
          trees: new Path2D(),
          shade: new Path2D(),
          reeds: new Path2D(),
        }),
      );
    return t;
  };
let fields = new Map(),
  roads = [],
  places = [],
  edition = 0;
for (const { p, rank, wide } of hills) {
  const t = square(p[0], p[1]).hills[(rank ? 3 : 0) + (wide < 0.5 ? 0 : wide < 0.85 ? 1 : 2)];
  t.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) t.lineTo(p[i], p[i + 1]);
}
for (let i = 0; i < trees.length; i += 3) {
  const [x, y, q] = trees.slice(i, i + 3),
    t = square(x, y);
  t.trees.moveTo(x + q, y);
  t.trees.arc(x, y, q, 0, 7);
  t.shade.moveTo(x + q * Math.cos(0.9), y + q * Math.sin(0.9));
  t.shade.arc(x, y, q, 0.9, -2.4, true);
}
for (let i = 0; i < reeds.length; i += 3) {
  const [x, y, l] = reeds.slice(i, i + 3),
    p = square(x, y).reeds;
  p.moveTo(x - l, y);
  p.lineTo(x + l, y);
  for (const q of [-0.4, 0, 0.4]) {
    p.moveTo(x + q * l, y);
    p.lineTo(x + q * l * 1.5, y + l * 0.7);
  }
}
function learn(land) {
  fields = new Map();
  for (const P of land.fields) {
    const b = edge([P]),
      i = Math.floor((b[0] + b[2]) / 2 / TILE),
      j = Math.floor((b[1] + b[3]) / 2 / TILE),
      k = i + ',' + j;
    let q = fields.get(k);
    if (!q) fields.set(k, (q = { x: i, y: j, p: new Path2D() }));
    line(P, true, q.p);
  }
  roads = land.roads.map(r => ({ path: line(r.pts), r, box: edge([r.pts]) }));
  places = land.places.map(p => {
    const o = {
      free: new Path2D(),
      built: {},
      street: p.street.map(([pts, n]) => [line(pts), n]),
      box: edge([...p.free, ...Object.values(p.built).flat(), ...p.street.map(q => q[0])]),
    };
    for (const P of p.free) line(P, true, o.free);
    for (const u in p.built) {
      o.built[u] = new Path2D();
      for (const P of p.built[u]) line(P, true, o.built[u]);
    }
    return o;
  });
}
// One tile of the map, drawn as it would stand at k pixels a metre. x0, y1: its upper left corner in metres
function tile(k, x0, y1, d) {
  const cv = new OffscreenCanvas(Math.round((SIDE + 2) * d), Math.round((SIDE + 2) * d));
  const c =
      soft(
        cv,
      ) /* drawn by this worker, not by the graphics card: there every tile held up the picture, an eighth of a second on Windows */,
    n = (SIDE + 2) / k,
    box = [x0, y1 - n, x0 + n, y1];
  c.setTransform(d * k, 0, 0, -d * k, -x0 * d * k, y1 * d * k);
  c.lineJoin = c.lineCap = 'round';
  const m = M * MPP;
  {
    const art = k <= FAR * 1.001 ? engraved : plain;
    c.save();
    c.transform(1, 0, 0, -1, 0, SHEET[3]);
    c.imageSmoothingQuality = 'high';
    c.drawImage(art, SHEET[0] - m, -m, SHEET[2] - SHEET[0] + 2 * m, SHEET[3] - SHEET[1] + 2 * m);
    c.restore();
  }
  {
    const g = c.createPattern(grains().tooth, 'repeat');
    g.setTransform(
      new DOMMatrix()
        .translateSelf(x0, y1)
        .scaleSelf(1 / k / d, -1 / k / d)
        .translateSelf(-(x0 * k * d) % 512, (y1 * k * d) % 512),
    );
    c.save();
    c.beginPath();
    c.rect(SHEET[0] + 25, SHEET[1] + 25, SHEET[2] - SHEET[0] - 50, SHEET[3] - SHEET[1] - 50);
    c.clip();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = g;
    c.fillRect(...box.slice(0, 2), n, n);
    c.restore();
  }
  ground(c, k, box);
  return cv;
}

// Everything that lies still: slopes, woods, reeds, fields, water, roads, buildings
function ground(c, k, box) {
  const b = G.BOUNDS,
    px = n => n / k,
    stroke = (p, col, wide, dash = []) => {
      c.strokeStyle = col;
      c.lineWidth = wide;
      c.setLineDash(dash);
      c.stroke(p);
    },
    wash = (p, col) => {
      c.fillStyle = col;
      c.fill(p);
    },
    sees = (t, m) =>
      (t.x + 1) * TILE > box[0] - m &&
      t.x * TILE < box[2] + m &&
      (t.y + 1) * TILE > box[1] - m &&
      t.y * TILE < box[3] + m,
    close = Math.max(0, Math.min(1, Math.log(k / FAR) / Math.log(0.9 / FAR)));
  c.save();
  c.beginPath();
  c.rect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
  c.clip();
  c.globalCompositeOperation = 'multiply';
  if (k > FAR * 1.001)
    for (const t of squares.values()) {
      if (!sees(t, 110)) continue;
      t.hills.forEach((p, i) => {
        if (i < 3 || k > 0.2)
          stroke(p, `rgba(74,58,40,${0.62 - 0.3 * close})`, px([0.6, 0.85, 1.2][i % 3] * (1 - 0.12 * close)));
      });
      wash(t.trees, 'rgba(143,165,108,.5)');
      stroke(t.shade, 'rgba(58,47,34,.7)', px(0.8));
      stroke(t.reeds, 'rgba(63,106,116,.65)', px(0.8));
    }
  for (const q of fields.values())
    if (sees(q, 500)) {
      wash(q.p, 'rgba(196,204,146,.32)');
      stroke(q.p, 'rgba(66,62,36,.6)', px(k > 0.3 ? 0.9 : 0.5));
    }
  lay(c, k, px, stroke, wash, box);
  c.restore();
}

// Water, roads and buildings, in metres
function lay(c, k, px, stroke, wash, box) {
  const sees = b => !box || (b[2] > box[0] - 60 && b[0] < box[2] + 60 && b[3] > box[1] - 60 && b[1] < box[3] + 60),
    ways = roads.filter(q => sees(q.box));
  stroke(river, 'rgba(40,86,104,.8)', G.RIVER_W + px(1.6));
  c.globalCompositeOperation = 'source-over';
  stroke(river, '#c4d8d4', G.RIVER_W);
  c.globalCompositeOperation = 'multiply';
  for (const [q, a] of [
    [0.86, 0.16],
    [0.62, 0.12],
  ])
    stroke(river, `rgba(70,130,150,${a})`, G.RIVER_W * q);
  stroke(brook, '#4c8294', Math.max(3, px(1)));
  c.globalCompositeOperation = 'source-over';
  const wide = Math.max(8, px(2.6));
  for (const { path, r } of ways) {
    if (r.mode === 'rail') continue;
    if (r.mode === 'track' || r.mode === 'marsh') {
      stroke(path, 'rgba(241,231,206,.7)', px(2.6));
      stroke(path, INK, px(1), [px(5), px(3.4)]);
    } else {
      stroke(path, INK, wide + px(1.5));
      stroke(path, r.mode === 'metalled' ? '#d9a25c' : '#f2e3bd', wide);
    }
  }
  const iron = p => {
    stroke(p, INK, px(2.8));
    stroke(p, '#f1e7ce', px(1.3), [px(6), px(6)]);
  };
  iron(rail);
  for (const { path, r } of ways) if (r.mode === 'rail') iron(path);
  for (const p of bridges) stroke(p, INK, wide + px(2.6));
  for (const p of places) {
    if (!sees(p.box)) continue;
    if (k > 0.1) {
      for (const [s, n] of p.street) stroke(s, 'rgba(51,41,29,.85)', n + px(1.1));
      for (const [s, n] of p.street) stroke(s, '#f2e3bd', n);
    }
    c.globalCompositeOperation = 'multiply';
    if (k > 0.2) {
      wash(p.free, 'rgba(255,250,232,.4)');
      stroke(p.free, 'rgba(51,41,29,.6)', px(0.6), [px(3), px(2.4)]);
    }
    for (const u in p.built) {
      wash(p.built[u], WASH[u] || WASH.home);
      if (k > 0.14) stroke(p.built[u], 'rgba(44,30,20,.85)', px(k > 0.45 ? 1 : 0.6));
    }
    c.globalCompositeOperation = 'source-over';
  }
}

onmessage = ({ data }) => {
  if (data.land) {
    learn(data.land);
    edition = data.edition;
    return;
  }
  const cv = tile(data.k, data.x0, data.y1, data.d).transferToImageBitmap();
  postMessage({ tile: data.tile, cv, edition }, [cv]);
};
