// The drawer of the cabinet, its folders, and one of them opened: painted for page/paper/draw.mjs, in the worker.
// Nothing here may touch the page. Where things are is in scene.mjs, the colours in colours.mjs.
//   chest:<n>.<W>.<H>             the drawer itself: its back, its sides with their rims, and the dark inside
//   chestfront:<n>.<W>.<H>        its front board, with the brass that holds the label
//   folder:<dept>.<i>.<n>.<W>.<H> a folder standing in it: the back with its tab, the papers in it, and its face
//   opened:<dept>                 a folder laid open: two boards and the fold between them
//   tab:<dept>.<on|off>           the tab of a folder behind the one that is open
// Everything is lit from the left, over our shoulder, as all that lies on this desk.
import { brassPlate, cast, mahogany, quad } from '../paper/furniture.mjs';
import { canvas, dice, M, pen, tiles } from '../paper/stock.mjs';
import { colour } from './colours.mjs';
import { scene } from './scene.mjs';

const start = (w, h, d) => {
    const c = canvas((w + 2 * M) * d, (h + 2 * M) * d),
      x = pen(c);
    x.scale(d, d);
    x.translate(M, M);
    return [c, x];
  },
  sized = id => {
    const [n, W, H] = id.split('.').slice(-3).map(Number);
    return [scene(n, W, H), n];
  },
  fade = (x, a, b, stops) => {
    const g = x.createLinearGradient(...a, ...b);
    for (const [t, c] of stops) g.addColorStop(t, c);
    return g;
  },
  mix = (hex, to, k) => {
    const v = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    const [a, b] = [v(hex), v(to)];
    return `rgb(${a.map((q, i) => Math.round(q + (b[i] - q) * k)).join()})`;
  },
  tiled = (x, tile, k, r) => {
    const p = x.createPattern(tile, 'repeat');
    p.setTransform(new DOMMatrix().translateSelf(r() * 500, r() * 500).scaleSelf(k, k));
    return p;
  };

// ---- Card: thick, dyed in the pulp, rubbed pale along its edges. path: outlines it. [X, Y, w, h]: what it fills
function card(x, d, path, [X, Y, w, h], base, r, { shade = 0, shadow = [] } = {}) {
  const t = tiles();
  cast(x, d, shadow, path);
  x.save();
  path();
  x.clip();
  x.fillStyle = shade ? mix(base, '#2a1508', shade) : base;
  x.fillRect(X, Y, w, h);
  // Lighter where the light falls on it from the left
  x.fillStyle = fade(
    x,
    [X, Y],
    [X + w, Y + h * 0.4],
    [
      [0, 'rgba(255,246,222,.2)'],
      [0.5, 'rgba(255,246,222,0)'],
      [1, 'rgba(40,18,4,.12)'],
    ],
  );
  x.fillRect(X, Y, w, h);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = tiled(x, t.tone, 1.5, r);
  x.fillRect(X, Y, w, h);
  x.globalAlpha = 0.7;
  x.fillStyle = tiled(x, t.tooth, 1.1 / d, r);
  x.fillRect(X, Y, w, h);
  x.fillStyle = tiled(x, t.tooth, 1.9 / d, r);
  x.fillRect(X, Y, w, h);
  x.globalAlpha = 0.34;
  x.fillStyle = tiled(x, t.rag, 0.8, r);
  x.fillRect(X, Y, w, h);
  x.globalAlpha = 1;
  // What hands and years have done: a few soft stains, and creases at the edges
  for (let i = 0; i < 4; i++) {
    const a = X + r() * w,
      b = Y + r() * h,
      R = 30 + r() * 110,
      g = x.createRadialGradient(a, b, 0, a, b, R);
    g.addColorStop(0, `rgba(104,64,24,${0.03 + r() * 0.07})`);
    g.addColorStop(1, 'rgba(104,64,24,0)');
    x.fillStyle = g;
    x.fillRect(a - R, b - R, 2 * R, 2 * R);
  }
  x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < w / 60; i++) {
    const a = X + r() * w,
      l = 5 + r() * 22;
    x.strokeStyle = r() < 0.6 ? 'rgba(255,250,230,.35)' : 'rgba(70,38,12,.2)';
    x.lineWidth = 0.7;
    x.beginPath();
    x.moveTo(a, Y);
    x.quadraticCurveTo(a + (r() - 0.5) * 9, Y + l * 0.5, a + (r() - 0.5) * 16, Y + l);
    x.stroke();
  }
  x.restore();
  // Its thickness: a bright upper edge, and a dark line under it
  x.save();
  path();
  x.clip();
  x.lineWidth = 3.2;
  x.strokeStyle = 'rgba(255,250,232,.62)';
  path();
  x.stroke();
  x.restore();
  x.lineWidth = 0.7;
  x.strokeStyle = 'rgba(58,30,8,.55)';
  path();
  x.stroke();
}
// The outline of a board with round upper corners. in: how much narrower it is below, for it goes down into the drawer
const board = (x, X, Y, w, h, R, IN = 0) => {
  x.beginPath();
  x.moveTo(X + IN, Y + h);
  x.lineTo(X, Y + R);
  x.quadraticCurveTo(X, Y, X + R, Y);
  x.lineTo(X + w - R, Y);
  x.quadraticCurveTo(X + w, Y, X + w, Y + R);
  x.lineTo(X + w - IN, Y + h);
  x.closePath();
};
// The same with a tab standing on it, from a to b, t high
const tabbed = (x, X, Y, w, h, R, IN, a, b, t) => {
  const s = t * 0.24;
  x.beginPath();
  x.moveTo(X + IN, Y + h);
  x.lineTo(X, Y + R);
  x.quadraticCurveTo(X, Y, X + R, Y);
  x.lineTo(a - s, Y);
  x.quadraticCurveTo(a, Y, a + s * 0.5, Y - s);
  x.lineTo(a + s * 1.1, Y - t + s * 1.6);
  x.quadraticCurveTo(a + s * 1.5, Y - t, a + s * 3, Y - t);
  x.lineTo(b - s * 3, Y - t);
  x.quadraticCurveTo(b - s * 1.5, Y - t, b - s * 1.1, Y - t + s * 1.6);
  x.lineTo(b - s * 0.5, Y - s);
  x.quadraticCurveTo(b, Y, b + s, Y);
  x.lineTo(X + w - R, Y);
  x.quadraticCurveTo(X + w, Y, X + w, Y + R);
  x.lineTo(X + w - IN, Y + h);
  x.closePath();
};

// ---- A folder in the drawer
const UP = [
    [16, 2, -7, 0.62],
    [4, 0.5, -1.5, 0.5],
  ],
  NEAR = [[5, 0.5, -2, 0.55]];
export function folder(id, w, h, d) {
  const [S] = sized(id),
    [dept, i] = id.split('.'),
    q = S.folders[+i],
    { paper } = colour(dept),
    r = dice('folder' + dept),
    [c, x] = start(w, h, d),
    R = 0.4 * q.f,
    IN = 0.05 * h,
    T = q.tab.h,
    F = T + q.papers;
  tabbedCard();
  // What is in it, no two sheets alike and none quite straight
  const n = 4 + Math.floor(r() * 4);
  for (let k = 0; k < n; k++) {
    const up = T + 2 + (q.papers - 4) * ((k + 0.4 * r()) / n),
      a = 0.9 * q.f + r() * 1.1 * q.f,
      b = w - 0.9 * q.f - r() * 1.3 * q.f,
      lean = (r() - 0.5) * 2.6;
    x.save();
    x.shadowColor = 'rgba(30,14,4,.6)';
    x.shadowBlur = 2.6 * d;
    x.shadowOffsetY = -0.8 * d;
    x.fillStyle = ['#f6eed8', '#ece0c2', '#f3ead0', '#dfe4dc', '#f1e3c4'][Math.floor(r() * 5)];
    x.beginPath();
    x.moveTo(a, F + 8);
    x.lineTo(a, up + lean);
    x.lineTo(b, up - lean);
    x.lineTo(b, F + 8);
    x.closePath();
    x.fill();
    x.restore();
    x.strokeStyle = 'rgba(90,62,26,.4)';
    x.lineWidth = 0.5;
    x.stroke();
  }
  const face = () => board(x, 0, F, w, h - F, R, IN);
  card(x, d, face, [0, F, w, h - F], paper, r, { shadow: NEAR });
  // Deeper in the drawer there is less light
  x.save();
  face();
  x.clip();
  const low = F + q.room + q.lift;
  x.fillStyle = fade(
    x,
    [0, low - 0.6 * q.f],
    [0, low + 3.6 * q.f],
    [
      [0, 'rgba(24,10,2,0)'],
      [1, 'rgba(24,10,2,.66)'],
    ],
  );
  x.fillRect(0, F, w, h);
  x.fillStyle = fade(
    x,
    [0, F],
    [0, F + 1.3 * q.f],
    [
      [0, 'rgba(255,249,228,.34)'],
      [1, 'rgba(255,249,228,0)'],
    ],
  );
  x.fillRect(0, F, w, h);
  x.restore();
  return { under: c };
  function tabbedCard() {
    const { x: a, w: tw } = q.tab,
      path = () => tabbed(x, 0, T, w, h - T, R, IN, a, a + tw, T - 1);
    card(x, d, path, [0, 0, w, h], paper, r, { shade: 0.05, shadow: UP });
    // What stands before it keeps the light from it
    x.save();
    path();
    x.clip();
    x.fillStyle = fade(
      x,
      [0, T - 2],
      [0, F],
      [
        [0, 'rgba(30,12,2,0)'],
        [1, 'rgba(30,12,2,.5)'],
      ],
    );
    x.fillRect(0, T - 2, w, h);
    x.restore();
  }
}

// ---- The drawer round them
export function chest(id, w, h, d) {
  const [S] = sized(id),
    { box, front, f } = S,
    r = dice('chest'),
    [c, x] = start(w, h, d),
    // in the drawer's own px: its outer left at the front is 0
    y0 = box.rim,
    y1 = front.y + 0.4 * f,
    L = box.lip,
    thin = 0.8 * L,
    I = box.inset,
    out = [
      [I, y0],
      [w - I, y0],
      [w, y1],
      [0, y1],
    ],
    a = [I + thin, y0 + thin],
    b = [w - I - thin, y0 + thin],
    c1 = [w - L, y1],
    e = [L, y1];
  cast(
    x,
    d,
    [
      [34, 8, 16, 0.7],
      [9, 2, 4, 0.6],
    ],
    () => quad(x, out),
  );
  quad(x, out);
  x.fillStyle = '#1a0a05';
  x.fill();
  // Inside: the back board and both sides go down into the dark
  const deep = (Q, from, to, k) => {
    mahogany(x, Q, r, { feather: false });
    x.save();
    quad(x, Q);
    x.clip();
    x.fillStyle = fade(x, from, to, [
      [0, `rgba(10,3,0,${k})`],
      [1, 'rgba(8,2,0,.93)'],
    ]);
    x.fillRect(-9, y0 - 9, w + 18, h);
    x.restore();
  };
  const in1 = 1.9 * f,
    floor = y0 + thin + 3.4 * f;
  deep([a, b, [b[0] - in1, floor], [a[0] + in1, floor]], [0, a[1]], [0, floor], 0.08);
  x.fillStyle = '#0d0502';
  quad(x, [
    [a[0] + in1, floor],
    [b[0] - in1, floor],
    [c1[0] - 3 * f, y1],
    [e[0] + 3 * f, y1],
  ]);
  x.fill();
  const mid = (a[1] + y1) / 2,
    across = (e[0] + a[0]) / 2;
  deep([a, [a[0] + in1, floor], [e[0] + 3 * f, y1], e], [across, mid], [across + 2.6 * f, mid + 0.4 * f], 0.42);
  deep([b, [b[0] - in1, floor], [c1[0] - 3 * f, y1], c1], [w - across, mid], [w - across - 2.6 * f, mid + 0.4 * f], 0);
  // The rims, rubbed pale by whoever leans on them
  const rim = (Q, from, to) => {
    mahogany(x, Q, r, { feather: false });
    x.save();
    quad(x, Q);
    x.clip();
    x.fillStyle = fade(x, from, to, [
      [0, 'rgba(255,190,130,.16)'],
      [0.35, 'rgba(255,206,150,.44)'],
      [1, 'rgba(60,20,4,.2)'],
    ]);
    x.fillRect(-9, y0 - 9, w + 18, h);
    x.restore();
    x.strokeStyle = 'rgba(20,6,0,.75)';
    x.lineWidth = 1;
    quad(x, Q);
    x.stroke();
  };
  rim([out[0], out[1], b, a], [0, y0], [0, y0 + thin]);
  rim([out[0], a, e, out[3]], [I * 0.5, mid], [I * 0.5 + L, mid + 2]);
  rim([b, out[1], out[2], c1], [w - I * 0.5 - L, mid], [w - I * 0.5, mid + 2]);
  // Dovetails where the boards meet at the back
  x.strokeStyle = 'rgba(18,5,0,.55)';
  x.lineWidth = 0.9;
  for (const [u, s] of [
    [out[0], 1],
    [out[1], -1],
  ]) {
    x.beginPath();
    x.moveTo(u[0], u[1]);
    x.lineTo(u[0] + s * thin, u[1] + thin);
    x.stroke();
  }
  return { under: c };
}
export function chestfront(id, w, h, d) {
  const [{ f }] = sized(id),
    r = dice('chestfront'),
    [c, x] = start(w, h, d),
    IN = 0.02 * w,
    Q = [
      [0, 0],
      [w, 0],
      [w - IN, h + 2],
      [IN, h + 2],
    ];
  // It stands before the folders, and keeps the light from their feet
  cast(x, d, [[20, 0, -7, 0.75]], () => quad(x, Q));
  mahogany(x, Q, r);
  x.save();
  quad(x, Q);
  x.clip();
  x.fillStyle = fade(
    x,
    [0, 0],
    [0, h],
    [
      [0, 'rgba(255,186,120,.3)'],
      [0.5, 'rgba(255,186,120,.05)'],
      [1, 'rgba(10,2,0,.42)'],
    ],
  );
  x.fillRect(0, 0, w, h + 2);
  // its upper edge, as thick as the board is
  x.fillStyle = fade(
    x,
    [0, 0],
    [0, 0.55 * f],
    [
      [0, 'rgba(255,214,160,.62)'],
      [0.7, 'rgba(255,196,136,.3)'],
      [1, 'rgba(20,6,0,.55)'],
    ],
  );
  x.fillRect(0, 0, w, 0.55 * f);
  x.restore();
  // A line of box let in
  x.strokeStyle = 'rgba(214,170,106,.5)';
  x.lineWidth = 1.1;
  const g = 1.15 * f;
  quad(x, [
    [g, g],
    [w - g, g],
    [w - g - IN * 0.6, h + 9],
    [g + IN * 0.6, h + 9],
  ]);
  x.stroke();
  const pw = 15 * f,
    ph = Math.min(2.7 * f, h * 0.62),
    Y = h * 0.53;
  brassPlate(x, d, w / 2, Y, pw, ph, 0, f / 17, r);
  // the card in it
  x.fillStyle = '#efe3c4';
  x.shadowColor = 'rgba(30,14,2,.8)';
  x.shadowBlur = 3 * d;
  x.fillRect(w / 2 - pw / 2 + 1.05 * f, Y - ph / 2 + 0.34 * f, pw - 2.1 * f, ph - 0.68 * f);
  x.shadowColor = 'transparent';
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = tiled(x, tiles().tone, 0.8, r);
  x.fillRect(w / 2 - pw / 2 + 1.05 * f, Y - ph / 2 + 0.34 * f, pw - 2.1 * f, ph - 0.68 * f);
  return { under: c };
}

// ---- One of them, laid open. id ends in where its fold is, in hundredths of its width
export function opened(id, w, h, d) {
  const [dept, at] = id.split('.'),
    { paper } = colour(dept),
    r = dice('opened' + dept),
    [c, x] = start(w, h, d),
    u = (w * +at) / 100,
    path = () => {
      board(x, 0, 0, w, h, 7);
    };
  card(x, d, path, [0, 0, w, h], paper, r, {
    shadow: [
      [30, 8, 15, 0.6],
      [6, 1, 3, 0.55],
    ],
  });
  x.save();
  path();
  x.clip();
  // The fold: a valley with two scores in it, and the board rising on both sides
  x.fillStyle = fade(
    x,
    [u - 30, 0],
    [u + 30, 0],
    [
      [0, 'rgba(40,18,4,0)'],
      [0.38, 'rgba(40,18,4,.2)'],
      [0.5, 'rgba(40,18,4,.42)'],
      [0.55, 'rgba(255,246,222,.28)'],
      [0.75, 'rgba(255,246,222,.1)'],
      [1, 'rgba(255,246,222,0)'],
    ],
  );
  x.fillRect(u - 30, 0, 60, h);
  for (const v of [-7, 7]) {
    x.strokeStyle = 'rgba(48,24,6,.4)';
    x.lineWidth = 0.8;
    x.beginPath();
    x.moveTo(u + v, 0);
    x.lineTo(u + v + 0.6, h);
    x.stroke();
    x.strokeStyle = 'rgba(255,248,226,.45)';
    x.beginPath();
    x.moveTo(u + v + 1.1, 0);
    x.lineTo(u + v + 1.7, h);
    x.stroke();
  }
  x.restore();
  return { under: c };
}
export function tab(id, w, h, d) {
  const [dept, on] = id.split('.'),
    base = dept === '-' ? '#c8b48e' : colour(dept).paper,
    r = dice('tab' + dept),
    [c, x] = start(w, h, d),
    path = () => board(x, 0, 0, w, h + 12, Math.min(13, h * 0.34), 0);
  x.beginPath();
  x.rect(-M, -M, w + 2 * M, h + M + (on === 'on' ? 9 : 1));
  x.clip();
  card(x, d, path, [0, 0, w, h + 12], base, r, { shade: on === 'on' ? 0 : 0.2, shadow: [[9, 1, -2, 0.5]] });
  if (on !== 'on') {
    x.save();
    path();
    x.clip();
    x.fillStyle = fade(
      x,
      [0, h * 0.35],
      [0, h],
      [
        [0, 'rgba(24,10,2,0)'],
        [1, 'rgba(24,10,2,.45)'],
      ],
    );
    x.fillRect(0, 0, w, h + 12);
    x.restore();
  }
  return { under: c };
}
