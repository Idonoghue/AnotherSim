// The desk we sit at, seen from above over its front edge: a brass gallery at the back, tooled leather with the
// instruments let into it, a rubbed rim, and below it the drawer fronts falling away. One piece of furniture by one
// maker, drawn as one picture.
// plan(w, vh) says where everything is, for the page and the painters alike. All sizes are in units of s; the whole
// stands on one vanishing point under the middle of the window.
import { dice, canvas, tiles, pen, M } from './stock.mjs';
import { inking } from './inkwell.mjs';
export const TILT = 0.88,
  FACE = 0.87; // how round things foreshorten on the desk; how much of a dial is its face
const TAU = Math.PI * 2,
  lerp = (a, b, t) => a + (b - a) * t;

export const DRAWERS = [
  ['build', 1.18],
  ['goods', 1],
  ['offers', 1.16],
  ['cabinet', 0.94],
  ['games', 0.86],
  ['map', 1.1],
];
export function plan(w, vh) {
  const H = Math.max(86, Math.min(152, Math.round(vh / 8))),
    s = Math.min(H / 90, w / 1180),
    P = { w, s, H: 90 * s, raise: 32 * s, back: 8 * s, near: 51 * s, front: 58 * s, foot: 122 * s, y: 29.6 * s };
  // Left to right on the leather: the pace, the date, room for the stamps and for Garside's ticket, which come with a
  // letter, the bank's book, the three dials
  // The dials keep the size they are read at, whatever the window, and stand up over the gallery where the leather is
  // too shallow for them
  const T = Math.max(64, 47 * s),
    B = Math.max(41, 30 * s),
    N = Math.max(32, 23.5 * s);
  P.tele = { R: T, y: P.near - 8 * s };
  P.dial = { year: { R: B }, hour: { R: B }, north: { R: N } };
  for (const q of Object.values(P.dial)) q.y = P.near - 6.5 * s - q.R * TILT;
  const W = {
      pace: 2 * T + 6,
      date: 150 * s,
      rack: 198 * s,
      tray: 92 * s,
      book: 134 * s,
      year: 2 * B + 4,
      hour: 2 * B + 4,
      north: 2 * N + 4,
    },
    keys = Object.keys(W),
    used = keys.reduce((a, k) => a + W[k], 0),
    side = 20 * s,
    gap = Math.min(64 * s, (w - 2 * side - used) / (keys.length - 1));
  let x = (w - used - gap * (keys.length - 1)) / 2;
  P.at = {};
  for (const k of keys) {
    P.at[k] = { x: x + W[k] / 2, w: W[k] };
    x += W[k] + gap;
  }
  const all = DRAWERS.reduce((a, q) => a + q[1], 0),
    edge = 5 * s;
  let u = edge;
  P.drawers = DRAWERS.map(([id, k]) => {
    const l = ((w - 2 * edge) * k) / all,
      q = { id, a: u, b: u + l };
    u += l;
    return q;
  });
  return P;
}
// The leather runs away to a point above the window, the fronts to a point below it
export const lean = (P, x) => (x - P.w / 2) / (P.w * 1.2);
const top = (P, x, y) => P.w / 2 + (x - P.w / 2) * (1 - (P.near - y) / (P.w * 1.2)),
  low = (P, x, y) => P.w / 2 + (x - P.w / 2) * (1 - (y - P.front) / (P.w * 0.92));

export function nameAt(P, q, open) {
  const t = P.front + 1.6 * P.s + (open ? 50 * P.s : 0),
    y = t + 11.6 * P.s,
    X = low(P, (q.a + q.b) / 2, y);
  return { x: X - q.a, y: y - P.front, lean: 0 };
}
// ---- Stuff ----
const pat = (x, tile, sx, sy, r) => {
  const p = x.createPattern(tile, 'repeat');
  p.setTransform(new DOMMatrix().translateSelf(r() * 500, r() * 500).scaleSelf(sx, sy));
  return p;
};
const quad = (x, Q) => {
  x.beginPath();
  Q.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
  x.closePath();
};
const metal = (x, a, b, A, B) => {
  const g = x.createLinearGradient(a, b, A, B);
  for (const [t, c] of [
    [0, '#d2b679'],
    [0.12, '#a98344'],
    [0.3, '#bd9c5c'],
    [0.5, '#86642f'],
    [0.7, '#9c7940'],
    [0.86, '#5f441c'],
    [1, '#3d2a10'],
  ])
    g.addColorStop(t, c);
  return g;
};
// Years of it, over whatever has just been outlined: brown in the hollows and corners, scratches, a few dents, spots;
// and pale where fingers rub, at [x, y, radius]
function age(x, path, X, Y, w, h, r, s, rub = []) {
  x.save();
  path();
  x.clip();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat(x, tiles().tone, 0.5, 0.5, r);
  for (let i = 0; i < 4; i++) x.fillRect(X - w, Y - h, w * 2, h * 2);
  const g = x.createRadialGradient(X, Y, Math.min(w, h) * 0.3, X, Y, w * 0.62);
  g.addColorStop(0, 'rgba(120,80,30,0)');
  g.addColorStop(1, 'rgba(74,46,14,.55)');
  x.fillStyle = g;
  x.fillRect(X - w, Y - h, w * 2, h * 2);
  x.globalCompositeOperation = 'source-over';
  for (const [a, b, R] of rub) {
    const q = x.createRadialGradient(a, b, 0, a, b, R);
    q.addColorStop(0, 'rgba(255,238,190,.42)');
    q.addColorStop(1, 'rgba(255,238,190,0)');
    x.fillStyle = q;
    x.fillRect(a - R, b - R, R * 2, R * 2);
  }
  for (let i = 0; i < (w * h) / (60 * s); i++) {
    const a = X + (r() - 0.5) * w,
      b = Y + (r() - 0.5) * h,
      t = r() * TAU,
      l = (1 + r() * r() * 16) * s;
    x.strokeStyle = r() < 0.5 ? 'rgba(255,240,200,.2)' : 'rgba(44,26,6,.3)';
    x.lineWidth = 0.4 * s;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l * 0.6);
    x.stroke();
  }
  for (let i = 0; i < w / (22 * s); i++) {
    const a = X + (r() - 0.5) * w,
      b = Y + (r() - 0.5) * h,
      R = (0.5 + r() * 1.3) * s;
    x.fillStyle = 'rgba(48,28,8,.45)';
    x.beginPath();
    x.ellipse(a, b, R, R * 0.7, 0, 0, TAU);
    x.fill();
    x.strokeStyle = 'rgba(255,238,196,.3)';
    x.lineWidth = 0.4 * s;
    x.beginPath();
    x.arc(a, b + R * 0.3, R, 0.3, 2.6);
    x.stroke();
  }
  x.restore();
}
// One lamp, up and to the left of the desk: what it leaves in shade
function lamp(x, P, y0, y1) {
  const g = x.createRadialGradient(P.w * 0.3, y0 - P.w * 0.24, P.w * 0.16, P.w * 0.3, y0 - P.w * 0.1, P.w * 0.86);
  g.addColorStop(0, 'rgba(255,226,170,.1)');
  g.addColorStop(0.34, 'rgba(20,12,6,.04)');
  g.addColorStop(0.72, 'rgba(14,8,4,.26)');
  g.addColorStop(1, 'rgba(10,6,3,.44)');
  x.fillStyle = g;
  x.fillRect(-M, y0, P.w + 2 * M, y1 - y0);
}
const cast = (x, d, L, f) => {
  x.save();
  for (const [b, ox, oy, a] of L) {
    x.shadowColor = `rgba(10,5,1,${a})`;
    x.shadowBlur = b * d;
    x.shadowOffsetX = ox * d;
    x.shadowOffsetY = oy * d;
    f();
    x.fillStyle = '#2a1a0c';
    x.fill();
  }
  x.restore();
};
const screw = (x, X, Y, R, a) => {
  const g = x.createRadialGradient(X - R * 0.4, Y - R * 0.4, 0, X, Y, R);
  g.addColorStop(0, '#c9ae74');
  g.addColorStop(0.6, '#7d5f2c');
  g.addColorStop(1, '#33220c');
  x.fillStyle = g;
  x.beginPath();
  x.ellipse(X, Y, R, R * 0.88, 0, 0, TAU);
  x.fill();
  x.strokeStyle = 'rgba(40,22,4,.9)';
  x.lineWidth = R * 0.34;
  x.beginPath();
  x.moveTo(X - Math.cos(a) * R * 0.8, Y - Math.sin(a) * R * 0.7);
  x.lineTo(X + Math.cos(a) * R * 0.8, Y + Math.sin(a) * R * 0.7);
  x.stroke();
};
// Figured mahogany: a feather of curls up the middle, crossed with ripple, under old polish
function mahogany(x, Q, r, { dark = 0, feather = true } = {}) {
  const t = tiles(),
    X = Q.map(q => q[0]),
    Y = Q.map(q => q[1]),
    a = Math.min(...X),
    b = Math.max(...X),
    y = Math.min(...Y),
    h = Math.max(...Y) - y,
    w = b - a;
  x.save();
  quad(x, Q);
  x.clip();
  const g = x.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, dark ? '#43221a' : '#5c3324');
  g.addColorStop(1, dark ? '#1e0d08' : '#331710');
  x.fillStyle = g;
  x.fillRect(a, y, w, h);
  x.lineCap = 'round';
  if (feather)
    for (let i = 0; i < w * 0.9; i++) {
      const c = a + w / 2,
        side = r() < 0.5 ? -1 : 1,
        u = r() ** 0.8 * w * 0.52,
        v = y + r() * h * 1.5 - h * 0.2,
        bend = h * (0.5 + r() * 0.8);
      x.strokeStyle = r() < 0.55 ? `rgba(16,5,2,${0.06 + r() * 0.15})` : `rgba(168,106,68,${0.05 + r() * 0.13})`;
      x.lineWidth = 0.5 + r() * 1.5;
      x.beginPath();
      x.moveTo(c + side * u * 0.12, v - bend * 0.7);
      x.quadraticCurveTo(c + side * u * 0.62, v - bend * 0.45, c + side * u, v + bend * 0.5);
      x.stroke();
    }
  else
    for (let i = 0; i < (w * h) / 60; i++) {
      const u = a + r() * w,
        v = y + r() * h,
        l = 12 + r() * 90;
      x.strokeStyle = r() < 0.6 ? `rgba(16,5,2,${0.07 + r() * 0.17})` : `rgba(166,108,70,${0.05 + r() * 0.12})`;
      x.lineWidth = 0.4 + r() * 0.9;
      x.beginPath();
      x.moveTo(u, v);
      x.quadraticCurveTo(u + l / 2, v + (r() - 0.5) * 2.4, u + l, v + (r() - 0.5));
      x.stroke();
    }
  for (let i = 0; i < w / 9; i++) {
    const u = a + r() * w,
      q = x.createLinearGradient(u - 7, 0, u + 7, 0),
      k = r() < 0.5 ? '206,146,98' : '12,4,1';
    q.addColorStop(0, `rgba(${k},0)`);
    q.addColorStop(0.5, `rgba(${k},${0.05 + r() * 0.08})`);
    q.addColorStop(1, `rgba(${k},0)`);
    x.fillStyle = q;
    x.fillRect(u - 7, y, 14, h);
  }
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat(x, t.tone, 2.4, 0.8, r);
  x.fillRect(a, y, w, h);
  x.fillRect(a, y, w, h);
  x.restore();
}
// Leaves and scrolls, engraved or tooled: one repeat, L long and h high
function scroll(x, X, Y, L, h) {
  x.beginPath();
  x.moveTo(X, Y);
  x.bezierCurveTo(X + L * 0.22, Y - h, X + L * 0.44, Y - h * 0.8, X + L * 0.4, Y - h * 0.1);
  x.bezierCurveTo(X + L * 0.37, Y + h * 0.32, X + L * 0.22, Y + h * 0.1, X + L * 0.3, Y - h * 0.28);
  x.moveTo(X + L * 0.5, Y);
  x.bezierCurveTo(X + L * 0.72, Y + h, X + L * 0.94, Y + h * 0.8, X + L * 0.9, Y + h * 0.1);
  x.bezierCurveTo(X + L * 0.87, Y - h * 0.32, X + L * 0.72, Y - h * 0.1, X + L * 0.8, Y + h * 0.28);
  x.moveTo(X, Y);
  x.lineTo(X + L * 0.5, Y);
  x.lineTo(X + L, Y);
  x.stroke();
  for (const [u, v] of [
    [0.13, -0.62],
    [0.63, 0.62],
  ]) {
    x.beginPath();
    x.ellipse(X + L * u, Y + h * v, L * 0.045, h * 0.2, v < 0 ? 0.8 : -0.8, 0, TAU);
    x.fill();
  }
}
// Engine turning: hairlines swung round a centre
function guilloche(x, X, Y, R, k, col, n = 40) {
  x.strokeStyle = col;
  x.lineWidth = 0.35 + R * 0.004;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    x.beginPath();
    x.ellipse(X + Math.cos(a) * R * 0.42, Y + Math.sin(a) * R * 0.42 * k, R * 0.56, R * 0.56 * k, 0, 0, TAU);
    x.stroke();
  }
}

// ---- A dial in a brass drum, standing in the leather ----
function dial(x, d, X, Y, R, s, r, face) {
  const k = TILT,
    D = 5 * s,
    ring = (q, y = Y) => {
      x.beginPath();
      x.ellipse(X, y, q, q * k, 0, 0, TAU);
    }; // the leather darkens round its foot; what stands above the gallery throws nothing on the country beyond
  x.save();
  x.beginPath();
  x.rect(-M, 6 * s, 9999, 999);
  x.clip();
  const g0 = x.createRadialGradient(X + 2 * s, Y + D, R * 0.9, X + 2 * s, Y + D, R * 1.3);
  g0.addColorStop(0, 'rgba(3,6,4,.85)');
  g0.addColorStop(1, 'rgba(3,6,4,0)');
  x.fillStyle = g0;
  ring(R * 1.35, Y + D);
  x.fill();
  cast(
    x,
    d,
    [
      [5 * s, 2 * s, 3 * s, 0.85],
      [13 * s, 6 * s, 5 * s, 0.5],
    ],
    () => ring(R, Y + D),
  );
  x.restore();
  {
    const e = x.createLinearGradient(X - R, 0, X + R, 0);
    for (const [t, c] of [
      [0, '#4a3515'],
      [0.16, '#8a6a34'],
      [0.27, '#c0a263'],
      [0.36, '#86642f'],
      [0.7, '#4d3817'],
      [1, '#1d1306'],
    ])
      e.addColorStop(t, c);
    x.fillStyle = e;
    x.beginPath();
    x.ellipse(X, Y + D, R, R * k, 0, 0, Math.PI);
    x.lineTo(X - R, Y);
    x.lineTo(X + R, Y);
    x.fill();
    x.strokeStyle = 'rgba(20,12,4,.55)';
    x.lineWidth = 0.7 * s;
    x.beginPath();
    x.ellipse(X, Y + D * 0.62, R, R * k, 0, 0.06, Math.PI - 0.06);
    x.stroke();
  }
  x.fillStyle = metal(x, X - R, Y - R, X + R, Y + R);
  ring(R);
  x.fill();
  x.save();
  ring(R);
  x.clip();
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    x.strokeStyle = i % 2 ? 'rgba(34,20,4,.7)' : 'rgba(226,204,150,.4)';
    x.lineWidth = 0.55 * s;
    x.beginPath();
    x.moveTo(X + Math.cos(a) * R * 0.965, Y + Math.sin(a) * R * 0.965 * k);
    x.lineTo(X + Math.cos(a) * R, Y + Math.sin(a) * R * k);
    x.stroke();
  }
  x.restore();
  x.fillStyle = metal(x, X + R, Y + R, X - R, Y - R);
  ring(R * 0.965);
  x.fill();
  x.strokeStyle = 'rgba(50,28,4,.75)';
  x.lineWidth = 0.7 * s;
  x.stroke();
  age(x, () => ring(R * 0.965), X, Y, R * 2, R * 2, r, s, [[X - R * 0.6, Y - R * 0.55, R * 0.45]]);
  ring(R * (FACE + 0.012));
  x.fillStyle = '#1c1206';
  x.fill();
  x.save();
  ring(R * FACE);
  x.clip();
  face(R * FACE, k);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat(x, tiles().tone, 0.5, 0.5, r);
  x.fillRect(X - R, Y - R, R * 2, R * 2);
  x.globalCompositeOperation = 'source-over';
  const v = x.createRadialGradient(X, Y, R * 0.5, X, Y, R * 0.9);
  v.addColorStop(0, 'rgba(96,62,22,0)');
  v.addColorStop(1, 'rgba(82,52,18,.34)');
  x.fillStyle = v;
  x.fillRect(X - R, Y - R, R * 2, R * 2);
  for (let i = 0; i < 7; i++) {
    x.fillStyle = 'rgba(92,56,20,' + (0.12 + r() * 0.2) + ')';
    x.beginPath();
    x.ellipse(X + (r() - 0.5) * R * 1.6, Y + (r() - 0.5) * R * 1.4, 0.5 + r() * 1.4, 0.5 + r(), 0, 0, TAU);
    x.fill();
  }
  const sh = x.createLinearGradient(X - R * 0.5, Y - R * 0.85, X + R * 0.1, Y + R * 0.1);
  sh.addColorStop(0, 'rgba(24,12,2,.6)');
  sh.addColorStop(0.3, 'rgba(24,12,2,0)');
  x.fillStyle = sh;
  x.fillRect(X - R, Y - R, R * 2, R * 2);
  x.restore();
}
// Bevelled glass, a little dusty, with the window in it once
function glass(x, X, Y, R) {
  const k = TILT,
    F = R * FACE;
  x.save();
  x.beginPath();
  x.ellipse(X, Y, F, F * k, 0, 0, TAU);
  x.clip();
  x.fillStyle = 'rgba(255,250,235,.13)';
  x.beginPath();
  x.ellipse(X - R * 0.24, Y - R * 0.46, R * 0.5, R * 0.22, -0.42, 0, TAU);
  x.fill();
  x.strokeStyle = 'rgba(255,250,235,.4)';
  x.lineWidth = R * 0.026;
  x.beginPath();
  x.ellipse(X, Y, F * 0.965, F * 0.965 * k, 0, Math.PI * 0.98, Math.PI * 1.55);
  x.stroke();
  x.strokeStyle = 'rgba(255,250,235,.14)';
  x.beginPath();
  x.ellipse(X, Y, F * 0.965, F * 0.965 * k, 0, 0.2, 1.2);
  x.stroke();
  x.restore();
}
const enamel = (x, X, Y, q, k) => {
  const g = x.createRadialGradient(X - q * 0.3, Y - q * 0.4, q * 0.1, X, Y, q);
  g.addColorStop(0, '#f2e9d2');
  g.addColorStop(0.7, '#e0d3b2');
  g.addColorStop(1, '#a8966c');
  x.fillStyle = g;
  x.fillRect(X - q, Y - q, q * 2, q * 2);
};
// Old paper over whatever is clipped: its grain, its browning, a thumb's dirt at the lower corner
const paperish = (x, X, Y, w, h, r, s) => {
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat(x, tiles().tone, 0.45, 0.45, r);
  for (let i = 0; i < 3; i++) x.fillRect(X - w, Y - h, w * 2, h * 2);
  x.fillStyle = pat(x, tiles().tooth, 0.7, 0.7, r);
  for (let i = 0; i < 2; i++) x.fillRect(X - w, Y - h, w * 2, h * 2);
  const g = x.createRadialGradient(X + w * 0.42, Y + h * 0.5, 0, X + w * 0.42, Y + h * 0.5, h * 0.9);
  g.addColorStop(0, 'rgba(96,66,34,.42)');
  g.addColorStop(1, 'rgba(96,66,34,0)');
  x.fillStyle = g;
  x.fillRect(X - w, Y - h, w * 2, h * 2);
  for (let i = 0; i < 6; i++) {
    x.fillStyle = `rgba(120,76,32,${0.12 + r() * 0.24})`;
    x.beginPath();
    x.arc(X + (r() - 0.5) * w, Y + (r() - 0.5) * h, (0.4 + r()) * s, 0, TAU);
    x.fill();
  }
  x.restore();
};
// An engraved brass plate with a screw at each corner. Its sides lean with the desk
function platePath(x, X, Y, w, h, l, R) {
  const f = (u, v) => [X + u + l * v, Y + v],
    a = -w / 2,
    b = w / 2,
    t = -h / 2,
    o = h / 2;
  x.beginPath();
  x.moveTo(...f(a + R, t));
  x.lineTo(...f(b - R, t));
  x.quadraticCurveTo(...f(b - R * 0.2, t + R * 0.2), ...f(b, t + R));
  x.lineTo(...f(b, o - R));
  x.quadraticCurveTo(...f(b - R * 0.2, o - R * 0.2), ...f(b - R, o));
  x.lineTo(...f(a + R, o));
  x.quadraticCurveTo(...f(a + R * 0.2, o - R * 0.2), ...f(a, o - R));
  x.lineTo(...f(a, t + R));
  x.quadraticCurveTo(...f(a + R * 0.2, t + R * 0.2), ...f(a + R, t));
  x.closePath();
}
function brassPlate(x, d, X, Y, w, h, l, s, r, rub) {
  const p = (g = 0) => platePath(x, X, Y, w - g * 2, h - g * 2, l, 6 * s);
  const g0 = x.createRadialGradient(X, Y, h * 0.4, X, Y, w * 0.62);
  g0.addColorStop(0, 'rgba(6,10,6,.6)');
  g0.addColorStop(1, 'rgba(6,10,6,0)');
  x.fillStyle = g0;
  x.fillRect(X - w, Y - h, w * 2, h * 2);
  cast(x, d, [[4 * s, 1.6 * s, 3 * s, 0.85]], () => p());
  platePath(x, X, Y + 2 * s, w, h, l, 6 * s);
  x.fillStyle = '#2f200c';
  x.fill();
  x.fillStyle = metal(x, X - w / 2, Y - h, X + w / 2, Y + h);
  p();
  x.fill();
  age(x, p, X, Y, w, h, r, s, rub);
  x.strokeStyle = 'rgba(226,204,150,.6)';
  x.lineWidth = 0.8 * s;
  p(0.7 * s);
  x.stroke();
  x.strokeStyle = 'rgba(70,42,8,.8)';
  x.lineWidth = 0.6 * s;
  p(2.6 * s);
  x.stroke();
  p(3.7 * s);
  x.stroke();
  for (let i = 0; i < (w * h) / 26; i++) {
    const a = X + (r() - 0.5) * w,
      b = Y + (r() - 0.5) * h;
    x.strokeStyle = r() < 0.5 ? 'rgba(255,248,214,.2)' : 'rgba(70,42,8,.14)';
    x.lineWidth = 0.4;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(a + 3 + r() * 9, b + (r() - 0.5));
    x.stroke();
  }
  for (const u of [-1, 1])
    for (const v of [-1, 1])
      screw(x, X + u * (w / 2 - 6.4 * s) + l * v * h * 0.36, Y + v * (h / 2 - 6 * s), 1.9 * s, r() * 3);
}

export function desk(id, w, h, d, facts) {
  const P = plan(w, facts.vh),
    { s } = P,
    c = canvas((w + 2 * M) * d, (h + 2 * M) * d),
    x = pen(c),
    r = dice('desk'),
    t = tiles(),
    runs = [],
    T = facts.words || {};
  x.scale(d, d);
  x.translate(M, M);
  const word = (str, X, Y, size, o = {}) => {
    x.font = `${o.w || 700} ${size}px "Old Standard"`;
    x.letterSpacing = (o.ls || 0) + 'px';
    const b = x.measureText(str);
    runs.push({
      s: str,
      x: X - b.width / 2,
      y: Y - b.fontBoundingBoxAscent + size * 0.34,
      w: b.width,
      h: size * 1.2,
      font: x.font,
      size,
      ls: o.ls || 0,
      how: o.dye ? 'print' : 'cut',
      dye: o.dye || 'engraved',
      wear: o.wear ?? (o.dye ? 1.7 : 1.15),
      soft: o.soft ?? (o.dye ? 0.62 : 0.8),
      tilt: o.dye ? 1.6 : 0.5,
      flat: 1,
      lean: o.lean || 0,
    });
    x.letterSpacing = '0px';
  };
  // The shadow it throws on what lies beyond, then the leather, darker as it goes back
  x.save();
  x.shadowColor = 'rgba(8,5,1,.6)';
  x.shadowBlur = 20 * d;
  x.shadowOffsetY = -4 * d;
  x.fillStyle = '#1a0f07';
  x.fillRect(-M, 4 * s, w + 2 * M, h);
  x.restore();
  const L = x.createLinearGradient(0, 0, 0, P.near);
  L.addColorStop(0, '#0d1512');
  L.addColorStop(0.5, '#1a2a23');
  L.addColorStop(0.86, '#293d33');
  L.addColorStop(1, '#4b5a4b');
  x.fillStyle = L;
  x.fillRect(-M, 4 * s, w + 2 * M, P.near);
  x.save();
  x.beginPath();
  x.rect(-M, 4 * s, w + 2 * M, P.near);
  x.clip();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat(x, t.tone, 0.8, 0.5, r);
  for (let i = 0; i < 3; i++) x.fillRect(-M, 0, w + 2 * M, P.near + 4 * s);
  x.fillStyle = pat(x, t.tooth, 1.5, 1.2, r);
  for (let i = 0; i < 4; i++) x.fillRect(-M, 0, w + 2 * M, P.near + 4 * s);
  x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < (w * P.near) / 22; i++) {
    const k = 0.5 + r() * 1.3;
    x.fillStyle = r() < 0.5 ? 'rgba(4,14,8,.28)' : 'rgba(150,190,160,.1)';
    x.beginPath();
    x.ellipse(r() * w, r() * P.near, k, k * 0.6, r() * 3, 0, TAU);
    x.fill();
  }
  for (let i = 0; i < 9; i++) {
    const a = r() * w,
      b = P.near * (0.5 + r() * 0.5),
      R = (20 + r() * 60) * s,
      q = x.createRadialGradient(a, b, 0, a, b, R);
    q.addColorStop(0, 'rgba(190,206,170,.11)');
    q.addColorStop(1, 'rgba(190,206,170,0)');
    x.fillStyle = q;
    x.fillRect(a - R, b - R, R * 2, R * 2);
  }
  for (let i = 0; i < w / 5; i++) {
    let a = r() * w,
      b = P.near * (0.2 + r() * 0.8),
      t = r() < 0.7 ? (r() - 0.5) * 0.6 : r() * 3;
    for (let j = 0; j < 3 + r() * 6; j++) {
      const A = a + Math.cos(t) * (2 + r() * 5) * s,
        B = b + Math.sin(t) * (1 + r() * 3) * s;
      x.strokeStyle = 'rgba(3,7,5,.5)';
      x.lineWidth = 0.7 * s;
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(A, B);
      x.stroke();
      x.strokeStyle = 'rgba(150,164,140,.2)';
      x.lineWidth = 0.4 * s;
      x.beginPath();
      x.moveTo(a, b + 0.7 * s);
      x.lineTo(A, B + 0.7 * s);
      x.stroke();
      a = A;
      b = B;
      t += (r() - 0.5) * 1.1;
    }
  }
  {
    const X = w * 0.795,
      Yq = P.near * 0.5,
      R = 15 * s;
    x.strokeStyle = 'rgba(206,214,190,.12)';
    for (const [o, l] of [
      [0, 1.6],
      [1.8, 0.6],
    ]) {
      x.lineWidth = l * s;
      x.beginPath();
      x.ellipse(X, Yq, R - o * s, (R - o * s) * 0.72, 0, 0.4, 5.7);
      x.stroke();
    }
    for (const [u, v, q] of [
      [0.236, 0.84, 2.6],
      [0.242, 0.7, 1.1],
      [0.57, 0.3, 1.7],
      [0.93, 0.86, 2],
    ]) {
      x.fillStyle = 'rgba(6,8,18,.7)';
      x.beginPath();
      x.ellipse(w * u, P.near * v, q * s, q * 0.72 * s, 0.3, 0, TAU);
      x.fill();
    }
  }
  // Gilt tooling along the near side: two fillets and a running scroll, worn off where sleeves go
  const gold = a => `rgba(190,156,92,${a * 0.8})`,
    gy = P.near - 5.6 * s;
  for (const [o, l] of [
    [-4.8, 0.8],
    [4.4, 1.2],
    [6, 0.5],
  ])
    for (let u = 0; u < w; u += 7)
      if (r() > 0.05 + 0.42 * Math.max(0, Math.sin(u * 0.011) * Math.sin(u * 0.0037 + 2))) {
        x.strokeStyle = gold(0.3 + r() * 0.4);
        x.lineWidth = l * s;
        x.beginPath();
        x.moveTo(u, gy + o * s);
        x.lineTo(u + 7.3, gy + o * s);
        x.stroke();
      }
  const step = 21 * s,
    n = Math.floor(w / step);
  for (let i = 0; i <= n; i++) {
    const a = 0.74 - 0.74 * Math.max(0, Math.sin(i * 0.37 + 1)) * (0.5 + r() * 0.5) - r() * 0.16;
    if (a < 0.06) continue;
    x.strokeStyle = x.fillStyle = gold(a);
    x.lineWidth = 0.8 * s;
    scroll(x, (w - n * step) / 2 + (i - 0.5) * step, gy, step, 3.4 * s);
  }
  x.restore();
  // The gallery at the back: a brass pipe on turned balusters, and the shade under it
  const sg = x.createLinearGradient(0, 4 * s, 0, 20 * s);
  sg.addColorStop(0, 'rgba(1,3,2,.92)');
  sg.addColorStop(0.4, 'rgba(1,3,2,.5)');
  sg.addColorStop(1, 'rgba(1,3,2,0)');
  x.fillStyle = sg;
  x.fillRect(-M, 4 * s, w + 2 * M, 16 * s);
  const post = 15 * s,
    m2 = Math.round(w / post);
  for (let i = 0; i <= m2; i++) {
    const X = (i * w) / m2,
      l = lean(P, X) * 7 * s,
      big = i % 9 === 0,
      W = (big ? 2.7 : 1.7) * s,
      b = x.createLinearGradient(X - W, 0, X + W, 0);
    b.addColorStop(0, '#5b431e');
    b.addColorStop(0.28, '#b4935a');
    b.addColorStop(0.42, '#d8c08a');
    b.addColorStop(0.6, '#7d5e2c');
    b.addColorStop(1, '#241808');
    x.fillStyle = b;
    x.beginPath();
    const at = (o, y) => [X + o * W + l * (y / 9), y * s];
    x.moveTo(...at(-0.45, 1));
    x.lineTo(...at(-0.4, 2.6));
    x.quadraticCurveTo(...at(-1.15, 5), ...at(-0.42, 6.8));
    x.lineTo(...at(-1, 8));
    x.lineTo(...at(-1, 9));
    x.lineTo(...at(1, 9));
    x.lineTo(...at(1, 8));
    x.lineTo(...at(0.42, 6.8));
    x.quadraticCurveTo(...at(1.15, 5), ...at(0.4, 2.6));
    x.lineTo(...at(0.45, 1));
    x.closePath();
    x.fill();
  }
  for (const [y, hh] of [
    [-1.3, 3.1],
    [8.2, 1.2],
  ]) {
    x.fillStyle = 'rgba(4,3,1,.75)';
    x.fillRect(-M, (y + hh * 0.5) * s, w + 2 * M, hh * 0.9 * s);
    const g = x.createLinearGradient(0, y * s, 0, (y + hh) * s);
    g.addColorStop(0, '#6e5225');
    g.addColorStop(0.2, '#c4a767');
    g.addColorStop(0.32, '#dcc692');
    g.addColorStop(0.55, '#77592a');
    g.addColorStop(1, '#1f1508');
    x.fillStyle = g;
    x.fillRect(-M, y * s, w + 2 * M, hh * s);
  }
  for (let i = 0; i < w / 14; i++) {
    const u = r() * w;
    x.fillStyle = r() < 0.6 ? 'rgba(40,24,6,.32)' : 'rgba(255,240,200,.2)';
    x.fillRect(u, (-1 + r() * 2) * s, 3 + r() * 22, 0.6 * s);
  }
  for (let i = 0; i <= m2; i += 9) {
    const X = (i * w) / m2,
      g = x.createRadialGradient(X - s, -1.6 * s, 0, X, -0.6 * s, 3.6 * s);
    g.addColorStop(0, '#d8c08a');
    g.addColorStop(0.5, '#8c6a33');
    g.addColorStop(1, '#2a1c0a');
    x.fillStyle = g;
    x.beginPath();
    x.arc(X, -0.5 * s, 3.2 * s, 0, TAU);
    x.fill();
  }

  // ---- The instruments ----
  const Y = P.y,
    A = P.at,
    eng = 'rgba(74,44,8,.8)';
  {
    // The pace: a telegraph's quadrant, white enamel in brass, four orders on it. Its handle and its words are the
    // page's
    const X = A.pace.x,
      { R, y: cy } = P.tele,
      u = R / 74,
      k = TILT,
      ring = (a, o = 0) => {
        x.beginPath();
        x.ellipse(X, cy + o, a, a * k, 0, Math.PI, TAU);
        x.lineTo(X + a, cy + o + 5 * s);
        x.lineTo(X - a, cy + o + 5 * s);
        x.closePath();
      };
    x.save();
    x.beginPath();
    x.rect(-M, 6 * s, 9999, 999);
    x.clip();
    const g0 = x.createRadialGradient(X, cy, R * 0.8, X, cy, R * 1.22);
    g0.addColorStop(0, 'rgba(3,6,4,.85)');
    g0.addColorStop(1, 'rgba(3,6,4,0)');
    x.fillStyle = g0;
    x.fillRect(X - R * 1.3, 0, R * 2.6, P.near);
    cast(x, d, [[5 * s, 2 * s, 3 * s, 0.8]], () => ring(R));
    x.restore();
    {
      const e = x.createLinearGradient(X - R, 0, X + R, 0);
      for (const [t, c] of [
        [0, '#4a3515'],
        [0.2, '#b3925a'],
        [0.4, '#7d5e2c'],
        [1, '#1d1306'],
      ])
        e.addColorStop(t, c);
      x.fillStyle = e;
      x.fillRect(X - R, cy + 4 * s, R * 2, 4 * s);
    }
    x.fillStyle = metal(x, X - R, cy - R, X + R, cy + 5 * s);
    ring(R);
    x.fill();
    age(x, () => ring(R), X, cy - R * 0.4, R * 2, R * 1.2, r, s, [
      [X - R * 0.72, cy - R * 0.5, R * 0.3],
      [X + R * 0.1, cy - R * 0.84, R * 0.3],
    ]);
    x.strokeStyle = 'rgba(40,22,4,.75)';
    x.lineWidth = 0.8 * s;
    x.beginPath();
    x.ellipse(X, cy, R - 5.6 * u, (R - 5.6 * u) * k, 0, Math.PI, TAU);
    x.stroke();
    x.save();
    ring(R - 7 * u, -1.2 * s);
    x.fillStyle = '#1c1206';
    x.fill();
    ring(R - 7.8 * u, -0.8 * s);
    x.clip();
    enamel(x, X, cy - R * 0.3, R, 1);
    paperish(x, X, cy - R * 0.4, R * 2, R, r, s);
    x.strokeStyle = 'rgba(44,30,16,.72)';
    const ray = (a, p, q) => {
      x.beginPath();
      x.moveTo(X + Math.cos(a) * p, cy + Math.sin(a) * p * k);
      x.lineTo(X + Math.cos(a) * q, cy + Math.sin(a) * q * k);
      x.stroke();
    };
    x.lineWidth = u;
    for (let i = 1; i < 4; i++) ray(Math.PI + (i * Math.PI) / 4, 19 * u, R - 8 * u);
    x.lineWidth = 0.6 * u;
    for (let i = 1; i < 24; i++) if (i % 6) ray(Math.PI + (i * Math.PI) / 24, R - 14 * u, R - 11 * u);
    for (const q of [R - 11 * u, 20 * u]) {
      x.beginPath();
      x.ellipse(X, cy, q, q * k, 0, Math.PI, TAU);
      x.stroke();
    }
    x.fillStyle = 'rgba(38,26,16,.8)';
    x.beginPath();
    x.ellipse(X + R * 0.72, cy - R * 0.42, 2.6 * u, 1.5 * u, 0.6, 0, TAU);
    x.ellipse(X - R * 0.34, cy - R * 0.74, 1.6 * u, u, 1, 0, TAU);
    x.fill();
    x.strokeStyle = 'rgba(64,46,28,.5)';
    x.lineWidth = 0.5;
    x.beginPath();
    x.moveTo(X + R * 0.7, cy - R * 0.4);
    x.lineTo(X + R * 0.52, cy - R * 0.34);
    x.lineTo(X + R * 0.47, cy - R * 0.2);
    x.moveTo(X - R * 0.34, cy - R * 0.72);
    x.lineTo(X - R * 0.3, cy - R * 0.52);
    x.stroke();
    const sh = x.createLinearGradient(X - R * 0.5, cy - R * k, X - R * 0.28, cy - R * 0.4);
    sh.addColorStop(0, 'rgba(24,12,2,.55)');
    sh.addColorStop(0.6, 'rgba(24,12,2,0)');
    x.fillStyle = sh;
    x.fillRect(X - R, cy - R, R * 2, R);
    x.restore();
    for (const a of [Math.PI * 1.04, Math.PI * 1.5, Math.PI * 1.96])
      screw(x, X + Math.cos(a) * (R - 3.4 * u), cy + Math.sin(a) * (R - 3.4 * u) * k, 1.8 * u, r() * 3);
  }
  {
    const { x: X, w: W } = A.date,
      l = lean(P, X);
    brassPlate(x, d, X, Y, W, 38 * s, l, s, r);
    for (const [u, ww, hh] of [
      [-50, 34, 20],
      [-10, 38, 29],
      [40, 54, 26],
    ]) {
      const q = [X + u * s, Y],
        f = (o = 0) => {
          x.beginPath();
          x.roundRect(q[0] - (ww * s) / 2 + o, q[1] - (hh * s) / 2 + o, ww * s - o * 2, hh * s - o * 2, 2.4 * s);
        };
      x.fillStyle = 'rgba(50,28,4,.85)';
      f(-1.5 * s);
      x.fill();
      x.strokeStyle = 'rgba(255,248,214,.75)';
      x.lineWidth = 0.7 * s;
      x.beginPath();
      x.moveTo(q[0] - (ww * s) / 2, q[1] + (hh * s) / 2 + 1.6 * s);
      x.lineTo(q[0] + (ww * s) / 2, q[1] + (hh * s) / 2 + 1.6 * s);
      x.stroke();
      x.save();
      f();
      x.clip();
      x.fillStyle = '#e6dabb';
      x.fillRect(q[0] - ww * s, q[1] - hh * s, ww * 2 * s, hh * 2 * s);
      paperish(x, q[0], q[1], ww * s, hh * s, r, s);
      for (let i = 0; i < 3; i++) {
        x.strokeStyle = i % 2 ? 'rgba(250,240,214,.6)' : 'rgba(70,46,20,.5)';
        x.lineWidth = 0.5 * s;
        x.beginPath();
        x.moveTo(q[0] - (ww * s) / 2, q[1] + (hh * s) / 2 - (0.8 + i * 0.9) * s);
        x.lineTo(q[0] + (ww * s) / 2, q[1] + (hh * s) / 2 - (0.8 + i * 0.9) * s);
        x.stroke();
      }
      {
        const K = [q[0] + (ww * s) / 2, q[1] + (hh * s) / 2 - 2.6 * s],
          z = (4.6 + r() * 2.6) * s;
        x.fillStyle = 'rgba(40,22,6,.5)';
        x.beginPath();
        x.moveTo(K[0] + s, K[1] - z * 1.2);
        x.lineTo(K[0] - z * 1.3, K[1] + s);
        x.lineTo(K[0] - z * 0.7, K[1] - z * 0.9);
        x.fill();
        x.fillStyle = '#4a3416';
        x.beginPath();
        x.moveTo(K[0], K[1] - z);
        x.lineTo(K[0], K[1]);
        x.lineTo(K[0] - z, K[1]);
        x.fill();
        const c = x.createLinearGradient(K[0] - z * 0.3, K[1] - z * 0.3, K[0] - z * 0.8, K[1] - z * 0.8);
        c.addColorStop(0, '#b9a578');
        c.addColorStop(0.35, '#f2e8cc');
        c.addColorStop(1, '#cbb98e');
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(K[0], K[1] - z);
        x.quadraticCurveTo(K[0] - z * 0.5, K[1] - z * 0.56, K[0] - z, K[1]);
        x.quadraticCurveTo(K[0] - z * 0.96, K[1] - z * 0.8, K[0] - z * 0.74, K[1] - z * 0.8);
        x.quadraticCurveTo(K[0] - z * 0.5, K[1] - z * 0.98, K[0], K[1] - z);
        x.fill();
      }
      const g = x.createLinearGradient(0, q[1] - (hh * s) / 2, 0, q[1] + (hh * s) / 2);
      g.addColorStop(0, 'rgba(40,22,4,.5)');
      g.addColorStop(0.22, 'rgba(40,22,4,.06)');
      g.addColorStop(0.8, 'rgba(40,22,4,0)');
      g.addColorStop(1, 'rgba(40,22,4,.22)');
      x.fillStyle = g;
      x.fillRect(q[0] - ww * s, q[1] - hh * s, ww * 2 * s, hh * 2 * s);
      x.restore();
    }
  }
  {
    // The bank's book, lying on the leather: cloth, leaves at the near edge, a pasted label
    const { x: X, w: W } = A.book,
      l = lean(P, X) - 0.05,
      H2 = 38 * s,
      f = (a, b, z = 0) => [X + a + l * b, Y + b + z],
      Q = [f(-W / 2, -H2 / 2), f(W / 2, -H2 / 2 + 1.5 * s), f(W / 2, H2 / 2 + 1.5 * s), f(-W / 2, H2 / 2)];
    cast(
      x,
      d,
      [
        [3 * s, 1.5 * s, 2 * s, 0.8],
        [9 * s, 4 * s, 5 * s, 0.5],
      ],
      () =>
        quad(
          x,
          Q.map(q => [q[0], q[1] + 2.6 * s]),
        ),
    );
    for (let i = 3; i > 0; i--) {
      x.fillStyle = i % 2 ? '#ecdfbf' : '#c5b288';
      quad(
        x,
        Q.map(q => [q[0], q[1] + i * 0.95 * s]),
      );
      x.fill();
    }
    const g = x.createLinearGradient(X - W / 2, Y - H2, X + W / 2, Y + H2);
    g.addColorStop(0, '#642a26');
    g.addColorStop(1, '#351213');
    quad(x, Q);
    x.fillStyle = g;
    x.fill();
    x.save();
    quad(x, Q);
    x.clip();
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = pat(x, t.tooth, 1.4, 1.4, r);
    for (let i = 0; i < 3; i++) x.fillRect(X - W, Y - H2, W * 2, H2 * 2);
    x.globalCompositeOperation = 'source-over';
    x.strokeStyle = gold(0.7);
    x.lineWidth = 0.8 * s;
    quad(x, [
      f(-W / 2 + 4 * s, -H2 / 2 + 3 * s),
      f(W / 2 - 4 * s, -H2 / 2 + 3.6 * s),
      f(W / 2 - 4 * s, H2 / 2 - 1.6 * s),
      f(-W / 2 + 4 * s, H2 / 2 - 2.2 * s),
    ]);
    x.stroke();
    x.restore();
    const Z = [
      f(-W / 2 + 9 * s, -H2 / 2 + 5.4 * s),
      f(W / 2 - 9 * s, -H2 / 2 + 6 * s),
      f(W / 2 - 9 * s, H2 / 2 - 4 * s),
      f(-W / 2 + 9 * s, H2 / 2 - 4.6 * s),
    ];
    quad(x, Z);
    x.fillStyle = '#f4ead0';
    x.fill();
    x.save();
    quad(x, Z);
    x.clip();
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = pat(x, t.tone, 0.6, 0.6, r);
    x.fillRect(X - W, Y - H2, W * 2, H2 * 2);
    x.fillStyle = pat(x, t.tooth, 0.8, 0.8, r);
    x.fillRect(X - W, Y - H2, W * 2, H2 * 2);
    x.restore();
    x.strokeStyle = 'rgba(90,50,20,.5)';
    x.lineWidth = 0.6 * s;
    x.stroke();
  }
  // Season, hour, compass
  // drawn at the scale they were first made in, where a face is 35 across from its middle
  const D = P.dial,
    print = (str, X, Y, size, o) => word(str, X, Y, size, { dye: 'soot', wear: 1.05, soft: 0.8, ...o });
  dial(x, d, A.year.x, D.year.y, D.year.R, s, r, (q, k) => {
    const X = A.year.x,
      Y = D.year.y,
      u = q / 35;
    x.fillStyle = '#f2e8cb';
    x.fillRect(X - q, Y - q, q * 2, q * 2);
    x.save();
    x.translate(X, Y);
    x.scale(u, u * k);
    x.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 12,
        c = [
          [138, 166, 188],
          [146, 172, 188],
          [158, 186, 128],
          [142, 180, 112],
          [130, 174, 104],
          [214, 186, 94],
          [220, 180, 80],
          [216, 168, 76],
          [206, 142, 82],
          [194, 122, 70],
          [180, 120, 80],
          [140, 166, 186],
        ][i];
      x.fillStyle = `rgba(${c},.62)`;
      x.beginPath();
      x.moveTo(0, 0);
      x.arc(0, 0, 36, a + 0.012, a + TAU / 12 - 0.012);
      x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    x.strokeStyle = 'rgba(40,28,14,.72)';
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 12;
      x.lineWidth = 0.7;
      x.beginPath();
      x.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      x.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
      x.stroke();
    }
    x.lineWidth = 0.5;
    for (let i = 0; i < 48; i++) {
      const a = (i * TAU) / 48;
      x.beginPath();
      x.moveTo(Math.cos(a) * 31.5, Math.sin(a) * 31.5);
      x.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
      x.stroke();
    }
    for (const z of [31.5, 14]) {
      x.beginPath();
      x.arc(0, 0, z, 0, TAU);
      x.stroke();
    }
    x.restore();
    [...'JFMAMJJASOND'].forEach((c, i) => {
      const a = -Math.PI / 2 + ((i + 0.5) * TAU) / 12;
      print(c, X + Math.cos(a) * 24 * u, Y + Math.sin(a) * 24 * u * k, 10.6 * u);
    });
  });
  dial(x, d, A.hour.x, D.hour.y, D.hour.R, s, r, (q, k) => {
    const X = A.hour.x,
      Y = D.hour.y,
      u = q / 35,
      g = x.createLinearGradient(0, Y - q * k, 0, Y + q * k);
    for (const [t, c] of [
      [0, '#e8dcba'],
      [0.44, '#cfc099'],
      [0.56, '#767d90'],
      [1, '#333d59'],
    ])
      g.addColorStop(t, c);
    x.fillStyle = g;
    x.fillRect(X - q, Y - q, q * 2, q * 2);
    x.save();
    x.translate(X, Y);
    x.scale(u, u * k);
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        big = i % 6 === 0,
        night = Math.cos(a) > 0.1;
      x.strokeStyle = night ? 'rgba(236,230,206,.8)' : 'rgba(38,26,12,.82)';
      x.lineWidth = big ? 1.3 : 0.7;
      x.beginPath();
      x.moveTo(Math.sin(a) * 34.4, Math.cos(a) * 34.4);
      x.lineTo(Math.sin(a) * (big ? 30 : 31.4), Math.cos(a) * (big ? 30 : 31.4));
      x.stroke();
    }
    x.strokeStyle = 'rgba(96,58,12,.9)';
    x.fillStyle = 'rgba(206,154,60,.75)';
    x.lineWidth = 0.7;
    x.beginPath();
    x.arc(0, -12.6, 3.8, 0, TAU);
    x.fill();
    x.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16;
      x.beginPath();
      x.moveTo(Math.cos(a) * 4.8, -12.6 + Math.sin(a) * 4.8);
      x.lineTo(Math.cos(a) * (i % 2 ? 6.2 : 7.8), -12.6 + Math.sin(a) * (i % 2 ? 6.2 : 7.8));
      x.stroke();
    }
    x.fillStyle = 'rgba(236,228,200,.92)';
    x.beginPath();
    x.arc(0, 12.6, 4.6, 0.9, 5.2);
    x.arc(2.1, 12, 3.6, 4.7, 1.3, true);
    x.fill();
    for (const [a, b] of [
      [-11, 9],
      [10, 16],
      [-8, 20],
      [13, 8.4],
      [-16, 14],
      [6, 6],
    ])
      x.fillRect(a, b, 1.1, 1.1);
    x.restore();
    print('XII', X, Y - 25 * u * k, 9.2 * u);
    print('VI', X - 24.5 * u, Y - 0.6 * u, 9.2 * u);
    print('VI', X + 24.5 * u, Y - 0.6 * u, 9.2 * u);
    print('XII', X, Y + 25 * u * k, 9.2 * u, { dye: 'pale' });
  });
  dial(x, d, A.north.x, D.north.y, D.north.R, s, r, (q, k) => {
    const X = A.north.x,
      Y = D.north.y;
    x.fillStyle = '#e9dfc2';
    x.fillRect(X - q, Y - q, q * 2, q * 2);
    x.save();
    x.translate(X, Y);
    x.scale(1, k);
    guilloche(x, 0, 0, q * 0.7, 1, 'rgba(90,60,20,.2)', 24);
    x.strokeStyle = 'rgba(50,34,14,.7)';
    x.lineWidth = 0.7;
    x.beginPath();
    x.arc(0, 0, q * 0.95, 0, TAU);
    x.stroke();
    x.restore();
  });

  // ---- The rim: a mahogany mould, rubbed pale along its nose, with a line of box let in ----
  const y0 = P.near,
    y1 = P.front;
  mahogany(
    x,
    [
      [-M, y0],
      [w + M, y0],
      [w + M, y1 + 2 * s],
      [-M, y1 + 2 * s],
    ],
    r,
    { feather: false },
  );
  const g = x.createLinearGradient(0, y0, 0, y1 + 2 * s);
  for (const [q, a] of [
    [0, 'rgba(20,6,2,.7)'],
    [0.1, 'rgba(20,6,2,.2)'],
    [0.22, 'rgba(210,166,124,.3)'],
    [0.34, 'rgba(232,204,168,.56)'],
    [0.46, 'rgba(200,150,110,.2)'],
    [0.66, 'rgba(20,6,2,.1)'],
    [0.84, 'rgba(20,6,2,.62)'],
    [1, 'rgba(8,2,0,.92)'],
  ])
    g.addColorStop(q, a);
  x.fillStyle = g;
  x.fillRect(-M, y0, w + 2 * M, y1 - y0 + 2 * s);
  x.fillStyle = 'rgba(196,170,116,.55)';
  for (let u = 0; u < w; u += 11) if (r() > 0.04) x.fillRect(u, y0 + 1.5 * s, 11.2, 0.8 * s);
  for (let i = 0; i < w / 16; i++) {
    const u = r() * w;
    x.fillStyle = r() < 0.6 ? `rgba(224,190,150,${0.08 + r() * 0.24})` : `rgba(10,4,1,${0.1 + r() * 0.3})`;
    x.fillRect(u, y0 + (1.4 + r() * 3) * s, 4 + r() * 38, 0.8 * s);
    if (r() < 0.16) {
      x.fillStyle = 'rgba(20,6,2,.4)';
      x.beginPath();
      x.ellipse(u, y0 + (3 + r() * 4) * s, (1 + r() * 2.4) * s, 0.7 * s, r(), 0, TAU);
      x.fill();
    }
  }
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(inking({ w, h, d, seed: 'engraving', runs }), 0, 0);
  x.restore();
  x.save();
  x.globalCompositeOperation = 'source-atop';
  lamp(x, P, -M, y1 + 1.4 * s);
  x.restore();
  x.fillStyle = '#070302';
  x.fillRect(-M, y1 + 1.4 * s, w + 2 * M, h - y1 + M); // the carcase behind the drawers
  return { under: c };
}
// What is let into the dials and turns is drawn apart; the glass goes over it
export function glasses(id, w, h, d, facts) {
  const P = plan(w, facts.vh),
    c = canvas((w + 2 * M) * d, (h + 2 * M) * d),
    x = pen(c);
  x.scale(d, d);
  x.translate(M, M);
  for (const [k, q] of Object.entries(P.dial)) glass(x, P.at[k].x, q.y, q.R);
  return { under: c };
}

// ---- A drawer: its front, and drawn out, what lies in it ----
// id: name.open|shut.n (n: letters waiting). The element is the drawer's box at the rim, w wide and h high; facts say
// where it is on the desk
export function drawer(id, w, h, d, facts) {
  const [name, how, n = 0] = id.split('.'),
    P = plan(facts.w, facts.vh),
    { s } = P,
    q = P.drawers.find(q => q.id === name),
    c = canvas((w + 2 * M) * d, (h + 2 * M) * d),
    x = pen(c),
    r = dice('drawer' + name),
    open = how === 'open',
    y0 = P.front + 1.6 * s,
    out = open ? 50 * s : 0;
  x.scale(d, d);
  x.translate(M - q.a, M - P.front); // from here on, in the desk's own coordinates
  const at = (u, v) => [low(P, lerp(q.a + 2.4 * s, q.b - 2.4 * s, u), v), v],
    box = (u, v, U, V) => [at(u, v), at(U, v), at(U, V), at(u, V)],
    W = q.b - q.a;
  if (open) {
    // looking down into it: the back and the left side in shade, the right side lit, a floor below, and what lies there
    // throwing its own shade
    const I = box(0, y0, 1, y0 + out + 2 * s),
      dx = (15 * s) / W,
      floor = [
        at(dx, y0 + 7 * s),
        at(1 - dx, y0 + 7 * s),
        at(1 - dx * 0.5, y0 + out + 2 * s),
        at(dx * 0.5, y0 + out + 2 * s),
      ];
    quad(x, I);
    x.fillStyle = '#140a05';
    x.fill();
    x.save();
    quad(x, I);
    x.clip();
    const side = (Q, a, b) => {
      quad(x, Q);
      const g = x.createLinearGradient(Q[0][0], 0, Q[1][0], 0);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      x.fillStyle = g;
      x.fill();
      x.strokeStyle = 'rgba(8,3,1,.7)';
      x.lineWidth = 0.8 * s;
      x.stroke();
    };
    quad(x, floor);
    const g = x.createLinearGradient(0, y0, 0, y0 + out);
    g.addColorStop(0, '#0b0503');
    g.addColorStop(1, '#4c3420');
    x.fillStyle = g;
    x.fill();
    for (let i = 0; i < 26; i++) {
      x.strokeStyle = `rgba(14,6,2,${0.1 + r() * 0.2})`;
      x.lineWidth = 0.6 * s;
      const v = y0 + r() * out;
      x.beginPath();
      x.moveTo(...at(dx, v));
      x.lineTo(...at(1 - dx, v + (r() - 0.5) * 2));
      x.stroke();
    }
    contents(x, d, name, P, q, y0 + 5 * s, out - 3 * s, r, +n);
    side([at(0, y0), floor[0], floor[3], at(0, y0 + out + 2 * s)], '#2c1b10', '#0f0704');
    side([floor[1], at(1, y0), at(1, y0 + out + 2 * s), floor[2]], '#5e432a', '#8a6844');
    const sh = x.createLinearGradient(0, y0, 0, y0 + out * 0.72);
    sh.addColorStop(0, 'rgba(3,1,0,.96)');
    sh.addColorStop(0.3, 'rgba(3,1,0,.62)');
    sh.addColorStop(1, 'rgba(3,1,0,0)');
    x.fillStyle = sh;
    x.fillRect(q.a - 60, y0, W + 120, out);
    const sl = x.createLinearGradient(q.a, 0, q.a + W * 0.3, 0);
    sl.addColorStop(0, 'rgba(3,1,0,.62)');
    sl.addColorStop(1, 'rgba(3,1,0,0)');
    x.fillStyle = sl;
    x.fillRect(q.a - 60, y0, W * 0.4 + 60, out);
    x.restore();
    // The tops of the sides, with their dovetails into the front
    for (const [a, b] of [
      [0, (4 * s) / W],
      [1 - (4 * s) / W, 1],
    ]) {
      quad(x, [at(a, y0), at(b, y0), at(b, y0 + out), at(a, y0 + out)]);
      x.fillStyle = a ? '#97744d' : '#5d432b';
      x.fill();
      x.strokeStyle = 'rgba(18,8,3,.75)';
      x.lineWidth = 0.7 * s;
      x.stroke();
    }
  } else if ((name === 'offers' || name === 'cabinet') && +n) peeping(x, d, P, q, y0, r, +n, name === 'offers');
  const t = y0 + out,
    b = P.foot + 6 * s,
    F = box(0, t, 1, b);
  cast(x, d, open ? [[6 * s, 0, -2 * s, 0.5]] : [[2 * s, 0, 0.6 * s, 0.8]], () => quad(x, F));
  mahogany(x, F, r); // cock-beading round it, a line of box and ebony inside
  const l = x.createLinearGradient(0, t, 0, t + 22 * s);
  l.addColorStop(0, 'rgba(214,166,120,.26)');
  l.addColorStop(0.3, 'rgba(180,120,80,.05)');
  l.addColorStop(1, 'rgba(8,3,1,.42)');
  quad(x, F);
  x.fillStyle = l;
  x.fill();
  if (open) {
    x.fillStyle = '#8d6843';
    quad(x, box(0, t - 2.6 * s, 1, t + 1.4 * s));
    x.fill();
    for (const e of [0, 1])
      for (let i = 0; i < 4; i++) {
        const u = ((3 + i * 5.5) * s) / W,
          v = u + (2.6 * s) / W;
        x.fillStyle = '#3c2212';
        quad(x, [
          at(e ? 1 - u : u, t - 2.6 * s),
          at(e ? 1 - v : v, t - 2.6 * s),
          at(e ? 1 - v - (0.8 * s) / W : v + (0.8 * s) / W, t + 1.4 * s),
          at(e ? 1 - u + (0.8 * s) / W : u - (0.8 * s) / W, t + 1.4 * s),
        ]);
        x.fill();
      }
  }
  const line = (o, col, wide) => {
    const u = (o * s) / W,
      z = box(u, t + o * s, 1 - u, b - o * s);
    x.strokeStyle = col;
    x.lineWidth = wide * s;
    quad(x, z);
    x.stroke();
  };
  line(1, 'rgba(176,126,86,.6)', 1.1);
  line(2.2, 'rgba(28,8,2,.85)', 1);
  line(6.6, 'rgba(184,156,104,.62)', 0.8);
  line(7.7, 'rgba(20,8,2,.7)', 0.5);
  x.save();
  quad(x, F);
  x.clip();
  // The name in an engraved frame, high enough to be read when the desk is down; handles and a keyhole to either side
  // of it, lower
  const X = low(P, (q.a + q.b) / 2, t + 11.6 * s),
    fw = Math.min(112 * s, W * 0.46),
    fh = 17.4 * s,
    fy = t + 11.6 * s,
    le = 0,
    fp = g => platePath(x, X, fy, fw - g * 2, fh - g * 2, le, 5 * s);
  cast(x, d, [[2.4 * s, 0.8 * s, 1.4 * s, 0.75]], () => fp(0));
  x.fillStyle = metal(x, X - fw / 2, fy - fh, X + fw / 2, fy + fh);
  fp(0);
  x.fill();
  age(x, () => fp(0), X, fy, fw, fh, r, s, [[X - fw * 0.3, fy, 14 * s]]);
  x.strokeStyle = 'rgba(226,204,150,.5)';
  x.lineWidth = 0.7 * s;
  fp(0.6 * s);
  x.stroke();
  for (const e of [-1, 1]) {
    x.save();
    x.translate(X + e * (fw / 2 - 1.5 * s), fy);
    x.scale(e, 1);
    x.strokeStyle = x.fillStyle = 'rgba(142,110,58,.95)';
    x.lineWidth = 1.5 * s;
    for (const v of [-1, 1]) {
      x.beginPath();
      x.moveTo(0, v * 3 * s);
      x.bezierCurveTo(9 * s, v * 8 * s, 13 * s, v * 1 * s, 7 * s, v * 1.4 * s);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(2 * s, -2.6 * s);
    x.quadraticCurveTo(16 * s, 0, 2 * s, 2.6 * s);
    x.fill();
    x.restore();
    screw(x, X + e * (fw / 2 - 5.4 * s), fy, 1.7 * s, r() * 3);
  }
  x.fillStyle = 'rgba(34,18,2,.8)';
  platePath(x, X, fy, fw - 20 * s, fh - 4.2 * s, le, 1.4 * s);
  x.fill();
  platePath(x, X, fy + 0.3 * s, fw - 21.4 * s, fh - 5.6 * s, le, 1.2 * s);
  x.save();
  x.clip();
  x.fillStyle = '#e2d5b4';
  x.fillRect(X - fw, fy - fh, fw * 2, fh * 2);
  paperish(x, X, fy, fw, fh, r, s);
  const cg = x.createLinearGradient(0, fy - fh / 2, 0, fy + fh / 2);
  cg.addColorStop(0.1, 'rgba(40,20,4,.46)');
  cg.addColorStop(0.34, 'rgba(40,20,4,0)');
  x.fillStyle = cg;
  x.fillRect(X - fw, fy - fh, fw * 2, fh * 2);
  x.restore();
  for (const e of [-1, 1]) {
    const U = (q.a + q.b) / 2 + e * W * 0.37,
      hy = t + 11.5 * s,
      hx = low(P, U, hy),
      R = 12 * s;
    x.strokeStyle = 'rgba(10,3,0,.6)';
    x.lineWidth = 2.8 * s;
    x.beginPath();
    x.moveTo(hx - R + s, hy + 2 * s);
    x.bezierCurveTo(hx - R - 3 * s, hy + 17 * s, hx + R + 5 * s, hy + 17 * s, hx + R + s, hy + 2 * s);
    x.stroke();
    for (const v of [-1, 1]) {
      const cx = hx + v * R,
        g = x.createRadialGradient(cx - s, hy - s, 0, cx, hy, 5.4 * s);
      g.addColorStop(0, '#cdb47a');
      g.addColorStop(0.5, '#8f6d35');
      g.addColorStop(1, '#2f200b');
      x.fillStyle = g;
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU,
          k = i % 2 ? 4 : 5.4;
        x.lineTo(cx + Math.cos(a) * k * s, hy + Math.sin(a) * k * s * 0.9);
      }
      x.closePath();
      x.fill();
      x.strokeStyle = 'rgba(60,34,6,.6)';
      x.lineWidth = 0.4 * s;
      x.stroke();
    }
    for (const [col, wide, o] of [
      ['#2b1d0a', 3, 0.5],
      ['#94723a', 2.1, 0],
      ['#dcc694', 0.7, -0.6],
    ]) {
      x.strokeStyle = col;
      x.lineWidth = wide * s;
      x.beginPath();
      x.moveTo(hx - R, hy + o * s);
      x.bezierCurveTo(hx - R - 4 * s, hy + (15 + o) * s, hx + R + 4 * s, hy + (15 + o) * s, hx + R, hy + o * s);
      x.stroke();
    }
  }
  const ky = t + 32 * s,
    kx = low(P, (q.a + q.b) / 2, ky);
  x.fillStyle = metal(x, kx - 5 * s, ky - 7 * s, kx + 5 * s, ky + 7 * s);
  x.beginPath();
  x.moveTo(kx, ky - 8 * s);
  x.bezierCurveTo(kx + 7 * s, ky - 6 * s, kx + 5 * s, ky + 3 * s, kx, ky + 8.6 * s);
  x.bezierCurveTo(kx - 5 * s, ky + 3 * s, kx - 7 * s, ky - 6 * s, kx, ky - 8 * s);
  x.fill();
  x.fillStyle = '#140803';
  x.beginPath();
  x.arc(kx, ky - 2 * s, 1.7 * s, 0, TAU);
  x.fill();
  x.fillRect(kx - 0.8 * s, ky - 2 * s, 1.6 * s, 5 * s);
  for (let i = 0; i < W / (9 * s); i++) {
    const a = q.a + r() * W,
      v = t + r() * (b - t),
      z = r() * 3;
    x.strokeStyle = r() < 0.5 ? 'rgba(220,180,140,.14)' : 'rgba(6,2,0,.3)';
    x.lineWidth = 0.5 * s;
    x.beginPath();
    x.moveTo(a, v);
    x.lineTo(a + Math.cos(z) * (3 + r() * 14) * s, v + Math.sin(z) * 5 * s);
    x.stroke();
  }
  lamp(x, P, 0, P.foot + M);
  x.restore();
  return { under: c };
}
// The slide of the pace plate, a stamp standing in the rack as we look down on it
const start = (w, h, d) => {
  const c = canvas((w + 2 * M) * d, (h + 2 * M) * d),
    x = pen(c);
  x.scale(d, d);
  x.translate(M, M);
  return [c, x];
};
export function slide(id, w, h, d) {
  const [c, x] = start(w, h, d),
    f = () => {
      x.beginPath();
      x.roundRect(w * 0.12, h * 0.1, w * 0.76, h * 0.8, w * 0.2);
    };
  cast(x, d, [[w * 0.2, w * 0.06, w * 0.12, 0.8]], f);
  f();
  x.fillStyle = metal(x, 0, 0, w, h);
  x.fill();
  x.strokeStyle = 'rgba(60,34,6,.8)';
  x.lineWidth = w * 0.05;
  x.stroke();
  for (let i = 0; i < 5; i++) {
    const y = h * (0.28 + i * 0.11);
    x.strokeStyle = 'rgba(60,34,6,.75)';
    x.lineWidth = h * 0.035;
    x.beginPath();
    x.moveTo(w * 0.24, y);
    x.lineTo(w * 0.76, y);
    x.stroke();
    x.strokeStyle = 'rgba(255,248,214,.8)';
    x.lineWidth = h * 0.02;
    x.beginPath();
    x.moveTo(w * 0.24, y + h * 0.035);
    x.lineTo(w * 0.76, y + h * 0.035);
    x.stroke();
  }
  x.fillStyle = '#7a1f18';
  x.beginPath();
  x.moveTo(w * 0.5, 0);
  x.lineTo(w * 0.66, h * 0.14);
  x.lineTo(w * 0.34, h * 0.14);
  x.fill();
  return { under: c };
}
// The rack the stamps come in: three wells in a mahogany block, bound in brass. id: how far the desk leans there. 198
// by 35 units
export function rack(id, w, h, d) {
  const [c, x] = start(w, h, d),
    s = w / 198,
    r = dice('rack'),
    X = w / 2,
    W = w,
    H2 = h,
    f = (a, b) => [X + a + +id * b, h / 2 + b],
    Q = [f(-W / 2, -H2 / 2), f(W / 2, -H2 / 2), f(W / 2, H2 / 2), f(-W / 2, H2 / 2)];
  cast(
    x,
    d,
    [
      [4 * s, 1.5 * s, 2.2 * s, 0.75],
      [12 * s, 5 * s, 6 * s, 0.5],
    ],
    () => quad(x, Q),
  );
  mahogany(x, Q, r, { feather: false });
  x.strokeStyle = metal(x, 0, h / 2, w, h / 2);
  x.lineWidth = 2 * s;
  quad(x, Q);
  x.stroke();
  x.strokeStyle = 'rgba(40,20,4,.7)';
  x.lineWidth = 0.5 * s;
  quad(x, Q);
  x.stroke();
  for (let i = 0; i < 3; i++) {
    const u = (i - 1) * 64 * s,
      Z = [f(u - 28 * s, -13 * s), f(u + 28 * s, -13 * s), f(u + 28 * s, 14 * s), f(u - 28 * s, 14 * s)],
      g = x.createLinearGradient(0, h / 2 - 13 * s, 0, h / 2 + 15 * s);
    g.addColorStop(0, '#040201');
    g.addColorStop(0.7, '#120905');
    g.addColorStop(1, '#2c160d');
    quad(x, Z);
    x.fillStyle = g;
    x.fill();
    x.strokeStyle = 'rgba(190,140,94,.34)';
    x.lineWidth = 0.8 * s;
    x.beginPath();
    x.moveTo(...Z[3]);
    x.lineTo(...Z[2]);
    x.lineTo(...Z[1]);
    x.stroke();
  }
  return { under: c };
}
export function stood(id, w, h, d) {
  const [c, x] = start(w, h, d),
    r = dice('stood' + id),
    tone = { DECLINED: ['#96402a', '#4f1a10'], AGREED: ['#56704a', '#26361f'] }[id] || ['#a87443', '#54331a'],
    cx = w / 2,
    by = h * 0.97,
    fy = h * 0.66,
    ty = h * 0.5;
  cast(x, d, [[w * 0.09, w * 0.05, w * 0.05, 0.8]], () =>
    quad(x, [
      [w * 0.03, ty],
      [w * 0.97, ty],
      [w * 0.97, by],
      [w * 0.03, by],
    ]),
  );
  mahogany(
    x,
    [
      [w * 0.05, ty],
      [w * 0.95, ty],
      [w * 0.985, fy],
      [w * 0.015, fy],
    ],
    r,
    { feather: false },
  );
  x.fillStyle = 'rgba(255,214,164,.2)';
  quad(x, [
    [w * 0.05, ty],
    [w * 0.95, ty],
    [w * 0.985, fy],
    [w * 0.015, fy],
  ]);
  x.fill();
  mahogany(
    x,
    [
      [w * 0.015, fy],
      [w * 0.985, fy],
      [w * 0.965, by],
      [w * 0.035, by],
    ],
    r,
    { feather: false, dark: 1 },
  );
  x.strokeStyle = 'rgba(255,220,176,.65)';
  x.lineWidth = Math.max(0.8, w * 0.016);
  x.beginPath();
  x.moveTo(w * 0.02, fy);
  x.lineTo(w * 0.98, fy);
  x.stroke();
  const L = [
    [w * 0.07, h * 0.7],
    [w * 0.93, h * 0.7],
    [w * 0.92, h * 0.925],
    [w * 0.08, h * 0.925],
  ];
  quad(x, L);
  x.fillStyle = 'rgba(14,5,1,.42)';
  x.fill();
  x.strokeStyle = 'rgba(214,176,126,.3)';
  x.lineWidth = 0.6;
  x.stroke();
  // The handle comes up towards us: collar, neck, and the knob nearest of all
  x.fillStyle = metal(x, cx - w * 0.17, 0, cx + w * 0.17, h * 0.6);
  cast(x, d, [[w * 0.05, w * 0.02, w * 0.03, 0.7]], () => {
    x.beginPath();
    x.ellipse(cx, h * 0.565, w * 0.17, h * 0.075, 0, 0, TAU);
  });
  x.fillStyle = metal(x, cx - w * 0.17, h * 0.5, cx + w * 0.17, h * 0.62);
  x.beginPath();
  x.ellipse(cx, h * 0.555, w * 0.165, h * 0.07, 0, 0, TAU);
  x.fill();
  const nk = x.createLinearGradient(cx - w * 0.13, 0, cx + w * 0.13, 0);
  nk.addColorStop(0, tone[1]);
  nk.addColorStop(0.35, tone[0]);
  nk.addColorStop(0.48, '#e2b98a');
  nk.addColorStop(0.6, tone[0]);
  nk.addColorStop(1, '#1d0d05');
  x.fillStyle = nk;
  x.beginPath();
  x.moveTo(cx - w * 0.12, h * 0.55);
  x.bezierCurveTo(cx - w * 0.06, h * 0.46, cx - w * 0.08, h * 0.42, cx - w * 0.13, h * 0.36);
  x.lineTo(cx + w * 0.13, h * 0.36);
  x.bezierCurveTo(cx + w * 0.08, h * 0.42, cx + w * 0.06, h * 0.46, cx + w * 0.12, h * 0.55);
  x.closePath();
  x.fill();
  const R = w * 0.235,
    ky = h * 0.245;
  cast(x, d, [[w * 0.09, w * 0.04, w * 0.07, 0.75]], () => {
    x.beginPath();
    x.ellipse(cx, ky, R, R * 0.92, 0, 0, TAU);
  });
  const g = x.createRadialGradient(cx - R * 0.36, ky - R * 0.42, R * 0.04, cx, ky, R * 1.04);
  g.addColorStop(0, '#fff0d4');
  g.addColorStop(0.16, tone[0]);
  g.addColorStop(0.62, tone[0]);
  g.addColorStop(1, tone[1]);
  x.fillStyle = g;
  x.beginPath();
  x.ellipse(cx, ky, R, R * 0.92, 0, 0, TAU);
  x.fill();
  x.save();
  x.clip();
  for (let i = 0; i < 16; i++) {
    x.strokeStyle = `rgba(20,8,2,${0.06 + r() * 0.14})`;
    x.lineWidth = 0.6;
    x.beginPath();
    x.ellipse(cx + R * 0.1, ky + R * 0.12, R * (0.16 + i * 0.06), R * (0.12 + i * 0.055), 0.3, 0, TAU);
    x.stroke();
  }
  x.restore();
  return { under: c };
}
export function laid(id, w, h, d) {
  return { under: start(w, h, d)[0] };
} // the blue pencil that lay in the tray: gone. draw.mjs still asks for it by name
const paperEdge = (x, d, Q, col, r, s) => {
  x.save();
  x.shadowColor = 'rgba(14,7,1,.7)';
  x.shadowBlur = 2.4 * s * d;
  x.shadowOffsetX = 0.8 * s * d;
  x.shadowOffsetY = 1.2 * s * d;
  quad(x, Q);
  x.fillStyle = col;
  x.fill();
  x.restore();
  x.strokeStyle = 'rgba(96,66,28,.4)';
  x.lineWidth = 0.5 * s;
  quad(x, Q);
  x.stroke();
};
// Letters nobody has answered: their edges stand up out of the shut drawer, one for each
function peeping(x, d, P, q, y0, r, n, posted) {
  const { s } = P,
    m = Math.min(n, 9),
    W = Math.min((q.b - q.a) * 0.8, m * 44 * s),
    c = (q.a + q.b) / 2;
  for (let i = 0; i < m; i++) {
    const X = c - W / 2 + ((i + 0.5) * W) / m + (r() - 0.5) * 8 * s,
      w = (30 + r() * 12) * s,
      up = (8.5 + r() * 4) * s,
      a = (r() - 0.5) * 0.16;
    paperEdge(
      x,
      d,
      [
        [X - w / 2, y0 + 5 * s],
        [X - w / 2 + a * up, y0 - up - (a * w) / 2],
        [X + w / 2 + a * up, y0 - up + (a * w) / 2],
        [X + w / 2, y0 + 5 * s],
      ],
      ['#f3e8cc', '#e8dcbc', '#dfe4dc', '#f6eedb', '#ead6b0'][i % 5],
      r,
      s,
    );
    if (posted && i % 2 === 0) {
      x.fillStyle = '#a83a2c';
      x.fillRect(X + w / 2 - 8 * s, y0 - up + 2 * s, 5.4 * s, 6.4 * s);
      x.strokeStyle = 'rgba(255,232,206,.8)';
      x.lineWidth = 0.5 * s;
      x.strokeRect(X + w / 2 - 7.3 * s, y0 - up + 2.8 * s, 4 * s, 4.8 * s);
    }
  }
}
// What each drawer holds
function contents(x, d, name, P, q, y0, out, r, n) {
  const { s } = P,
    W = q.b - q.a,
    X = u => low(P, q.a + W * u, y0 + out * 0.5),
    y = y0 + out;
  const tape = (a, b, w, h, col) => {
    x.fillStyle = col;
    x.fillRect(a - w / 2, b, w, h);
    x.fillStyle = 'rgba(255,220,200,.3)';
    x.fillRect(a - w / 2, b, w * 0.3, h);
  };
  x.save();
  const lie = (cx, cy, a, f) => {
    x.save();
    x.translate(cx, cy);
    x.rotate(a);
    x.translate(-cx, -cy);
    f();
    x.restore();
  };
  if (name === 'offers')
    for (const i of [0, 6, 2, 4, 1, 5, 3])
      lie(X(0.13 + i * 0.124), y0 + out * 0.6, (r() - 0.5) * 0.5, () => {
        const c = X(0.13 + i * 0.124),
          w = W * 0.15,
          b = y - (4 + r() * 5) * s;
        for (let j = 5; j >= 0; j--)
          paperEdge(
            x,
            d,
            [
              [c - w / 2 + j * 0.6 * s, y0 + (6 + j * 3.6) * s],
              [c + w / 2 + j * 0.6 * s, y0 + (5 + j * 3.6) * s],
              [c + w / 2, y + 3 * s],
              [c - w / 2, y + 3 * s],
            ].map(p => p),
            ['#f1e5c8', '#e4d6b2', '#dfe3da', '#efe0bd'][(i + j) % 4],
            r,
            s,
          );
        tape(c, y0 + 8 * s, 2.6 * s, out, i % 2 ? '#6e2a26' : '#7f3a32');
      });
  else if (name === 'build')
    for (let i = 0; i < 7; i++)
      lie(X(0.5), y0 + out * 0.5, (r() - 0.5) * 0.16, () => {
        const b = y0 + (9 + i * 5.6) * s,
          a = X(0.04 + r() * 0.05),
          e = X(0.94 - r() * 0.1),
          R = (3.6 + r() * 1.6) * s,
          g = x.createLinearGradient(0, b - R, 0, b + R);
        const c = i % 3 === 1 ? ['#dbe8ee', '#8fb0c0', '#5c7f92'] : ['#fdf6e2', '#e3d3ac', '#a98f5e'];
        g.addColorStop(0, c[0]);
        g.addColorStop(0.5, c[1]);
        g.addColorStop(1, c[2]);
        cast(x, d, [[3 * s, s, 2 * s, 0.7]], () => {
          x.beginPath();
          x.rect(a, b - R, e - a, R * 2);
        });
        x.fillStyle = g;
        x.fillRect(a, b - R, e - a, R * 2);
        x.fillStyle = c[1];
        x.beginPath();
        x.ellipse(e, b, R * 0.45, R, 0, 0, TAU);
        x.fill();
        x.strokeStyle = 'rgba(80,56,24,.7)';
        x.lineWidth = 0.6 * s;
        for (const o of [1, 0.6, 0.25]) {
          x.beginPath();
          x.ellipse(e, b, R * 0.45 * o, R * o, 0, 0, TAU);
          x.stroke();
        }
        tape(lerp(a, e, 0.4 + r() * 0.2), b - R, 4 * s, R * 2, '#74302a');
      });
  else if (name === 'goods')
    for (let i = 0; i < 12; i++) {
      const u = 0.05 + (i % 6) * 0.16,
        v = i < 6 ? 0 : 1,
        a = X(u),
        w = W * 0.135,
        b = y0 + (5 + v * 18) * s,
        h = 15.5 * s,
        col = [
          '#c9a45a',
          '#efe6cf',
          '#6d7f9a',
          '#33302d',
          '#b7683c',
          '#d8c58c',
          '#8d4a3c',
          '#e7dcc0',
          '#5c6b4a',
          '#a99470',
          '#d7d2c4',
          '#7a5836',
        ][i];
      x.fillStyle = '#1c0d06';
      x.fillRect(a - s, b - s, w + 2 * s, h + 2 * s);
      x.fillStyle = col;
      x.fillRect(a, b, w, h);
      x.save();
      x.beginPath();
      x.rect(a, b, w, h);
      x.clip();
      if ([2, 6, 8].includes(i))
        for (let j = 0; j < w; j += 1.6 * s) {
          x.fillStyle = (j / s) % 3.2 < 1.6 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)';
          x.fillRect(a + j, b, 0.8 * s, h);
          x.fillRect(a, b + (j % h), w, 0.7 * s);
        }
      else
        for (let j = 0; j < (w * h) / (5 * s * s); j++) {
          x.fillStyle = r() < 0.5 ? 'rgba(255,248,224,.4)' : 'rgba(30,14,2,.4)';
          x.beginPath();
          x.ellipse(a + r() * w, b + r() * h, (0.6 + r()) * s, (0.5 + r() * 0.5) * s, r() * 3, 0, TAU);
          x.fill();
        }
      const g = x.createLinearGradient(0, b, 0, b + h);
      g.addColorStop(0, 'rgba(10,4,0,.6)');
      g.addColorStop(0.35, 'rgba(10,4,0,0)');
      x.fillStyle = g;
      x.fillRect(a, b, w, h);
      x.restore();
    }
  // A file for each department, standing one behind the other, each with its tab further along
  else if (name === 'cabinet')
    for (let i = 0; i < 6; i++) {
      const t = y0 + (5 + i * 6.4) * s,
        col = ['#c9a873', '#d6b782', '#bfa06c'][i % 3],
        a = X(0.05 + i * 0.006),
        e = X(0.95 - i * 0.006),
        u = lerp(a, e, 0.08 + (i % 4) * 0.21),
        v = u + (e - a) * 0.17;
      paperEdge(
        x,
        d,
        [
          [a + 3 * s, t - 1.6 * s],
          [e - 4 * s, t - 1 * s],
          [e - 3 * s, y + 3 * s],
          [a + 3 * s, y + 3 * s],
        ],
        '#efe4c6',
        r,
        s,
      );
      paperEdge(
        x,
        d,
        [
          [a, t],
          [u, t],
          [u + 2 * s, t - 4.6 * s],
          [v - 2 * s, t - 4.6 * s],
          [v, t],
          [e, t],
          [e, y + 3 * s],
          [a, y + 3 * s],
        ],
        col,
        r,
        s,
      );
      x.strokeStyle = 'rgba(70,42,14,.6)';
      x.lineWidth = 0.8 * s;
      x.beginPath();
      x.moveTo(u + 5 * s, t - 1.8 * s);
      x.lineTo(v - 6 * s, t - 2 * s);
      x.stroke();
    }
  else if (name === 'games')
    for (const i of [0, 3, 1, 2])
      lie(X(0.17 + i * 0.22), y0 + out * 0.6, (r() - 0.5) * 0.36, () => {
        const c = X(0.17 + i * 0.22),
          w = W * 0.24;
        for (let j = 6; j >= 0; j--)
          paperEdge(
            x,
            d,
            [
              [c - w / 2, y0 + (5 + j * 4.4) * s],
              [c + w / 2, y0 + (5.6 + j * 4.4) * s],
              [c + w / 2, y + 2 * s],
              [c - w / 2, y + 2 * s],
            ],
            j % 2 ? '#dccba4' : '#efe2c2',
            r,
            s,
          );
        tape(c, y0 + 5 * s, 4 * s, out, '#6f2a26');
        x.fillStyle = '#6f2a26';
        x.fillRect(c - w / 2, y0 + out * 0.56, w, 3.6 * s);
        x.beginPath();
        x.ellipse(c - 5 * s, y0 + out * 0.58, 5 * s, 2.6 * s, -0.4, 0, TAU);
        x.ellipse(c + 5 * s, y0 + out * 0.58, 5 * s, 2.6 * s, 0.4, 0, TAU);
        x.fill();
      });
  else {
    for (let i = 0; i < 4; i++)
      paperEdge(
        x,
        d,
        [
          [X(0.05 + i * 0.02), y0 + (4 + i * 5) * s],
          [X(0.95 - i * 0.03), y0 + (5 + i * 5) * s],
          [X(0.95 - i * 0.02), y + 3 * s],
          [X(0.05 + i * 0.02), y + 3 * s],
        ],
        ['#dfd2ae', '#ece0c0', '#e3dcc6', '#f3e9cd'][i],
        r,
        s,
      );
    x.strokeStyle = 'rgba(84,120,134,.75)';
    x.lineWidth = 1.4 * s;
    x.beginPath();
    x.moveTo(X(0.16), y0 + 20 * s);
    x.bezierCurveTo(X(0.35), y0 + 40 * s, X(0.55), y0 + 16 * s, X(0.88), y0 + 34 * s);
    x.stroke();
    x.strokeStyle = 'rgba(96,70,40,.7)';
    x.lineWidth = 0.7 * s;
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      x.moveTo(X(0.12 + r() * 0.7), y0 + (20 + r() * 6) * s);
      x.lineTo(X(0.2 + r() * 0.7), y);
      x.stroke();
    }
    for (const u of [0.34, 0.64]) {
      x.strokeStyle = 'rgba(120,90,50,.4)';
      x.beginPath();
      x.moveTo(X(u), y0);
      x.lineTo(X(u), y);
      x.stroke();
    }
  }
  x.restore();
}
// For other furniture by the same maker: the drawer of the cabinet (page/cabinet/furnish.mjs)
export { brassPlate, cast, mahogany, quad };
