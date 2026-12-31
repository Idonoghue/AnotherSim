// The trade in one good, as a printed chart after Playfair and Minard: whence it comes on the left, who takes it on the
// right, every stream as broad as its tons, and under them the price through the years.
// Beside it the price current: everything traded here, with the price here and Outside. Pressing any good, there or on
// the chart, draws the chart for that good, so a trade can be followed from flax to boots.
//   layout(f, w, h): where everything is, for the page and the painter alike. tradeStock(id, w, h, f): the sheet.
//   mountTrade(dress): the panel, for trade/web-panel.mjs
import { dice, M, tiles } from './stock.mjs';
import { cut } from './print.mjs';
const INK = '#2d2419',
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  WASH = {
    home: '58,120,142',
    outside: '196,84,62',
    works: '58,120,142',
    folk: '206,160,62',
    away: '96,134,72',
    store: '140,124,98',
  };

// f: { left: [{ kind, n, room }], right: [{ kind, n }], prices: [...], here, low, high, out }
export function layout(f, w, h) {
  const T = 108,
    H = Math.min(440, h * (h > 760 ? 0.48 : 0.44)),
    side = Math.min(236, w * 0.235),
    x0 = side + 16,
    x1 = w - side - 16,
    cx = w / 2,
    tw = 11,
    sum = L => L.reduce((s, q) => s + q.n, 0),
    all = Math.max(sum(f.left), sum(f.right), 1e-9),
    P = { x0, x1, cx, tw, side, T, H };
  const place = (L, right) => {
    const gap = L.length > 1 ? Math.min(20, 90 / (L.length - 1)) : 0,
      roomy = L.map(q => Math.min(q.room || 0, all * 0.6)),
      full = L.reduce((s, q, i) => s + q.n + roomy[i], 0),
      k = Math.min((H - gap * (L.length - 1)) / Math.max(full, 1e-9), P.k ?? 1e9);
    return { gap, roomy, k };
  };
  const A = place(f.left),
    B = place(f.right),
    k = Math.min(A.k, B.k, (H * 0.66) / all);
  P.k = k;
  const lay = (L, Q) => {
    const tall = L.reduce((s, q, i) => s + (q.n + Q.roomy[i]) * k, 0) + Q.gap * Math.max(0, L.length - 1);
    let y = T + (H - tall) / 2,
      t = T + H / 2 - (sum(L) * k) / 2;
    const out = L.map((q, i) => {
      const o = { ...q, y, h: q.n * k, free: Q.roomy[i] * k, ty: t };
      y += o.h + o.free + Q.gap;
      t += o.h;
      return o;
    }); // names keep clear of one another
    const need = q => q.lines * 17 + 5;
    let at = out.map(q => q.y + (q.h + q.free) / 2 - need(q) / 2);
    {
      let end = T + H - 2;
      for (let i = at.length - 1; i >= 0; i--) {
        at[i] = Math.min(at[i], end - need(out[i]));
        end = at[i];
      }
      let top = T - 10;
      for (let i = 0; i < at.length; i++) {
        at[i] = Math.max(at[i], top);
        top = at[i] + need(out[i]);
      }
    }
    out.forEach((q, i) => {
      q.name = at[i];
    });
    return out;
  };
  P.left = lay(f.left, A);
  P.right = lay(f.right, B);
  P.trunk = { y: T + H / 2 - (all * k) / 2, h: all * k };
  const py = T + H + 60,
    pb = h - 40,
    px = 26,
    pr = w * (w > 1100 ? 0.42 : 0.37),
    V = [...f.prices, f.high, f.out, f.low],
    lo0 = Math.min(...V),
    hi0 = Math.max(...V),
    pad = Math.max((hi0 - lo0) * 0.16, hi0 * 0.02),
    step = nice((hi0 - lo0 + pad * 2) / 3),
    lo = Math.max(0, Math.floor((lo0 - pad) / step) * step),
    hi = Math.ceil((hi0 + pad) / step) * step;
  P.price = {
    x0: px,
    x1: pr,
    y0: py,
    y1: pb,
    lo,
    hi,
    step,
    X: i => px + ((pr - px) * i) / Math.max(1, f.prices.length - 1),
    Y: v => pb - ((pb - py) * (v - lo)) / (hi - lo),
  };
  return P;
}
const nice = x => {
  const p = 10 ** Math.floor(Math.log10(x)),
    m = x / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};

export const tradeStock = (id, w, h, f) => {
  const seed = 'trade' + id,
    r = dice(seed);
  return {
    w,
    h,
    seed: 'trade',
    base: '#f2e8cf',
    core: '#f8f1de',
    laid: 0.5,
    edges: { all: 'cut' },
    tan: 0.7,
    crumple: 0.2,
    fox: 0.45,
    folds: { v: [0.5] },
    worn: 0.12,
    turn: -0.22,
    dog: { at: 'tr', size: 50 },
    print: x => f && drawing(x, layout(f, w, h), f, w, h, r),
  };
};
function drawing(x, P, f, w, h, r) {
  const box = (o, l, a) => {
    x.globalAlpha = a;
    x.strokeStyle = INK;
    for (const [p, q] of [
      [
        [o, o],
        [w - o, o],
      ],
      [
        [w - o, o],
        [w - o, h - o],
      ],
      [
        [w - o, h - o],
        [o, h - o],
      ],
      [
        [o, h - o],
        [o, o],
      ],
    ])
      cut(x, p, q, r, l);
    x.globalAlpha = 1;
  };
  box(9, 1.7, 0.85);
  box(13, 0.5, 0.8);
  // ---- The streams ----
  const { x0, x1, cx, tw } = P,
    band = (a, ay, ah, b, by, bh) => {
      const m = (a + b) / 2;
      x.beginPath();
      x.moveTo(a, ay);
      x.bezierCurveTo(m, ay, m, by, b, by);
      x.lineTo(b, by + bh);
      x.bezierCurveTo(m, by + bh, m, ay + ah, a, ay + ah);
      x.closePath();
    },
    edge = (a, ay, b, by) => {
      const m = (a + b) / 2;
      x.beginPath();
      x.moveTo(a, ay);
      x.bezierCurveTo(m, ay, m, by, b, by);
      x.stroke();
    };
  for (const [L, right] of [
    [P.left, 0],
    [P.right, 1],
  ])
    for (const q of L) {
      const a = right ? cx + tw : x0,
        b = right ? x1 : cx - tw,
        ay = right ? q.ty : q.y,
        by = right ? q.y : q.ty,
        H = Math.max(q.h, 1.2),
        col = WASH[q.kind];
      x.save();
      x.globalCompositeOperation = 'multiply';
      x.translate((r() - 0.5) * 1.6, (r() - 0.5) * 1.4);
      band(a, ay, H, b, by, H);
      x.fillStyle = `rgba(${col},.4)`;
      x.fill();
      x.save();
      x.clip();
      for (const [l, o] of [
        [14, 0.07],
        [6, 0.12],
        [2.4, 0.3],
      ]) {
        x.lineWidth = l;
        x.strokeStyle = `rgba(${col},${o})`;
        band(a, ay, H, b, by, H);
        x.stroke();
      }
      const t = tiles(),
        p = x.createPattern(t.tone, 'repeat');
      p.setTransform(new DOMMatrix().translateSelf(r() * 300, r() * 300).scaleSelf(0.8, 0.8));
      x.fillStyle = p;
      x.globalAlpha = 0.8;
      band(a, ay, H, b, by, H);
      x.fill();
      x.restore();
      x.restore();
      x.strokeStyle = INK;
      x.globalAlpha = 0.8;
      x.lineWidth = 0.9;
      edge(a, ay, b, by);
      edge(a, ay + H, b, by + H);
      x.globalAlpha = 0.26;
      x.lineWidth = 0.5;
      for (let v = 5; v < H - 3; v += 5) edge(a, ay + v, b, by + v);
      x.globalAlpha = 1;
      // Which way it goes, and what a works could do besides, in dots
      if (H > 9) {
        const m = (a + b) / 2,
          my = (ay + by) / 2 + H / 2,
          s = Math.min(6, H * 0.3);
        x.fillStyle = INK;
        x.globalAlpha = 0.75;
        x.beginPath();
        x.moveTo(m + s * 1.5, my);
        x.lineTo(m - s, my - s);
        x.lineTo(m - s * 0.3, my);
        x.lineTo(m - s, my + s);
        x.fill();
        x.globalAlpha = 1;
      }
      {
        const n = q.name + q.lines * 8.5,
          e = by + H / 2,
          o = right ? x1 : x0,
          s = right ? 1 : -1;
        if (Math.abs(n - e) > 16 && !(q.free > 2)) {
          x.strokeStyle = INK;
          x.globalAlpha = 0.55;
          cut(x, [o + s * 2, e], [o + s * 6, n - 4], r, 0.6);
          x.globalAlpha = 1;
        }
      } // a thin stroke to a name that had to stand aside
      if (q.free > 2) {
        x.save();
        x.setLineDash([1.4, 3.4]);
        x.lineCap = 'round';
        x.strokeStyle = INK;
        x.globalAlpha = 0.75;
        x.lineWidth = 1.1;
        const e = x0 + (cx - x0) * 0.34;
        x.beginPath();
        x.moveTo(x0, q.y + q.h + q.free);
        x.lineTo(e, q.y + q.h + q.free);
        x.lineTo(e, q.y + q.h + 3);
        x.moveTo(x0, q.y + q.h + 3);
        x.lineTo(x0, q.y + q.h + q.free);
        x.stroke();
        x.restore();
      }
    }
  if (P.left.length + P.right.length) {
    const { y, h: H } = P.trunk;
    x.fillStyle = '#efe3c6';
    x.fillRect(cx - tw, y - 3, tw * 2, H + 6);
    x.strokeStyle = INK;
    for (const o of [0, 2.6])
      for (const s of [-1, 1]) cut(x, [cx + s * (tw - o), y - 3], [cx + s * (tw - o), y + H + 3], r, o ? 0.5 : 1.3);
    for (const v of [y - 3, y + H + 3]) cut(x, [cx - tw - 3, v], [cx + tw + 3, v], r, 1.3);
    x.globalAlpha = 0.5;
    for (let v = y + 1; v < y + H; v += 3) cut(x, [cx - tw + 3, v], [cx + 2, v + 2], r, 0.45);
    x.globalAlpha = 1;
  }
  // ---- The price ----
  const Q = P.price,
    n = f.prices.length;
  x.strokeStyle = INK;
  for (let v = Q.lo; v <= Q.hi + 1e-9; v += Q.step) {
    const e = Math.abs(v - Q.lo) < 1e-9 || Math.abs(v - Q.hi) < 1e-9;
    x.globalAlpha = e ? 0.9 : 0.5;
    cut(x, [Q.x0, Q.Y(v)], [Q.x1, Q.Y(v)], r, e ? 1.1 : 0.6);
  }
  x.globalAlpha = 0.4;
  for (let i = 0; i < n; i++) if ((f.t0 + i + 2) % 12 === 0) cut(x, [Q.X(i), Q.y0], [Q.X(i), Q.y1], r, 0.7);
  x.globalAlpha = 0.9;
  for (const u of [Q.x0, Q.x1]) cut(x, [u, Q.y0], [u, Q.y1], r, 1.1);
  x.globalAlpha = 1;
  if (n > 1) {
    const go = dy => {
      x.beginPath();
      f.prices.forEach((v, i) => (i ? x.lineTo(Q.X(i), Q.Y(v) + dy) : x.moveTo(Q.X(i), Q.Y(v) + dy)));
    };
    x.lineJoin = 'round';
    for (const [l, a, dy, c] of [
      [4.4, 0.28, 0.8, '#b03a2e'],
      [2.4, 0.85, 0, '#b03a2e'],
      [0.7, 0.8, 0, INK],
    ]) {
      x.lineWidth = l;
      x.globalAlpha = a;
      x.strokeStyle = c;
      go(dy);
      x.stroke();
    }
    x.globalAlpha = 1;
  }
  // What stands between the price Outside and the price here: a post at the end of the years, red at its foot and blue
  // at its head
  const u = Q.x1 + 13,
    a = Q.Y(f.out),
    b = Q.Y(f.here);
  x.strokeStyle = INK;
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = 'rgba(58,120,142,.4)';
  x.fillRect(u - 4, Math.min(a, b), 8, Math.abs(a - b));
  x.restore();
  cut(x, [u - 4, a], [u - 4, b], r, 0.8);
  cut(x, [u + 4, a], [u + 4, b], r, 0.8);
  for (const [y, c] of [
    [a, '#b03a2e'],
    [b, '#256a96'],
  ]) {
    x.strokeStyle = c;
    x.lineWidth = 2.4;
    x.beginPath();
    x.moveTo(u - 8, y);
    x.lineTo(u + 8, y);
    x.stroke();
  }
}
// The price current: a printer's list between rules
export const currentStock = (id, w, h) => ({
  w,
  h,
  seed: 'current',
  base: '#ece3cb',
  core: '#f4ecd8',
  edges: { all: 'cut', b: 'torn' },
  tan: 0.8,
  crumple: 0.3,
  rag: 0.5,
  fox: 0.4,
  worn: 0.2,
  turn: 0.35,
  print: (x, a, b, r) => {
    x.strokeStyle = INK;
    x.globalAlpha = 0.8;
    for (const [o, l] of [
      [8, 1.3],
      [11, 0.5],
    ])
      for (const [p, q] of [
        [
          [o, o],
          [a - o, o],
        ],
        [
          [a - o, o],
          [a - o, b - o - 4],
        ],
        [
          [a - o, b - o - 4],
          [o, b - o - 4],
        ],
        [
          [o, b - o - 4],
          [o, o],
        ],
      ])
        cut(x, p, q, r, l);
    x.globalAlpha = 1;
  },
});
