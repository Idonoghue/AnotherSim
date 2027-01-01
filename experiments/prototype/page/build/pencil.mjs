// A surveyor's hand on the ground: pencil lines, drawn twice and never quite straight, pegs at the corners. On the map
// the same lines without the pegs' height.
// Every function takes o = { c, at, three, W, H } as main.mjs has it: at([x, y, z?]) gives the point of the screen for
// a point of the region. What is only intended has a pencil of its own, red or violet: page/cabinet/marks.mjs.
const LEAD = '38, 31, 25',
  PALE = '252, 246, 230',
  wob = (x, y) => {
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return n - Math.floor(n) - 0.5;
  };
// Points along the ground, close enough together to follow it; or null if none of it is in sight
export function lay(o, P, close) {
  const Q = [],
    N = P.length - (close ? 0 : 1);
  for (let i = 0; i < N; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length],
      n = o.three ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)) : 1;
    for (let j = 0; j < n; j++) Q.push(o.at([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]));
  }
  if (!close) Q.push(o.at(P.at(-1).slice(0, 2)));
  return Q.some(q => q[0] > -60 && q[1] > -60 && q[0] < o.W + 60 && q[1] < o.H + 60) ? Q : null;
}
const path = (c, Q, close, off = 0) => {
  c.beginPath();
  Q.forEach(([x, y], i) => {
    const u = x + off + wob(i, off) * off,
      v = y + off * 0.6 + wob(off, i) * off;
    i ? c.lineTo(u, v) : c.moveTo(u, v);
  });
  if (close) c.closePath();
};
function rule(o, Q, close, { wide = 1.3, dark = 0.85, pale = 0.5, dash = [] } = {}) {
  const { c } = o;
  c.lineJoin = c.lineCap = 'round';
  c.setLineDash([]);
  if (o.three && pale) {
    path(c, Q, close);
    c.strokeStyle = `rgba(${PALE}, ${pale})`;
    c.lineWidth = wide + 2.6;
    c.stroke();
  }
  c.setLineDash(dash);
  c.strokeStyle = `rgba(${LEAD}, ${dark})`;
  c.lineWidth = wide;
  path(c, Q, close);
  c.stroke();
  c.strokeStyle = `rgba(${LEAD}, ${dark * 0.45})`;
  c.lineWidth = wide * 0.7;
  path(c, Q, close, 0.9);
  c.stroke();
  c.setLineDash([]);
}

// A plot. kind: 'new' proposed, 'fits' and 'free' ours to build on, 'held' the one in hand, 'other' empty, but no use
// for this
const KIND = {
  new: [0.3, { wide: 1.5 }],
  fits: [0.3, { wide: 1.4 }],
  free: [0.12, { wide: 1.1, dark: 0.7, pale: 0.35 }],
  held: [0.2, { wide: 2, dark: 0.95, pale: 0.8 }],
  other: [0, { wide: 0.9, dark: 0.42, pale: 0.16, dash: [4, 4] }],
};
export function fence(o, poly, kind) {
  const Q = lay(o, poly, true),
    [wash, line] = KIND[kind];
  if (!Q) return false;
  if (wash) {
    path(o.c, Q, true);
    o.c.fillStyle = `rgba(${PALE}, ${wash})`;
    o.c.fill();
  }
  rule(o, Q, true, line);
  return true;
}
// The ground a building takes on its plot, from raise.mjs's rectangle: front left, front right, back right, back left.
// n: how many houses share it, each with its strip
export function plotLines(o, Q, n, faint) {
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    thin = { wide: 0.9, dark: faint ? 0.4 : 0.62, pale: 0 };
  if (n > 1) {
    for (let i = 1; i < n; i++) {
      const L = lay(o, [mix(Q[0], Q[1], i / n), mix(Q[3], Q[2], i / n)]);
      if (L) rule(o, L, false, thin);
    }
    return;
  }
  const L = lay(o, Q, true);
  if (L) rule(o, L, true, { ...thin, dash: [3, 3] });
}
// A street to be made: its two sides, and a wash of gravel between
export function street(o, pts, half) {
  const side = s =>
      pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(pts.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [p[0] - ((b[1] - a[1]) / l) * half * s, p[1] + ((b[0] - a[0]) / l) * half * s];
      }),
    A = side(1),
    B = side(-1),
    Q = lay(o, [...A, ...B.slice().reverse()], true);
  if (!Q) return;
  path(o.c, Q, true);
  o.c.fillStyle = 'rgba(226, 205, 160, .62)';
  o.c.fill();
  for (const S of [A, B]) {
    const L = lay(o, S);
    if (L) rule(o, L, false, { wide: 1.7 });
  }
}
// What would be taken of a field: a warm wash, without a line of its own, for the plots on it have theirs
export function taken(o, poly) {
  const Q = lay(o, poly, true);
  if (!Q) return;
  path(o.c, Q, true);
  o.c.fillStyle = 'rgba(196, 128, 84, .3)';
  o.c.fill();
}
// And what stays a field: its new outline, a thin green wash, and its size written on it as on a surveyor's plan
export function field(o, poly, size) {
  const { c } = o,
    Q = lay(o, poly, true);
  if (!Q) return;
  path(c, Q, true);
  c.fillStyle = 'rgba(104, 130, 62, .15)';
  c.fill();
  rule(o, Q, true, { wide: 1.5, dark: 0.8, pale: 0.3, dash: [9, 5, 2, 5] });
  const m = size && deep(poly);
  if (!m) return;
  const [x, y] = o.at(m),
    e = o.at([m[0] + 8, m[1]]);
  if (x < 30 || y < 20 || x > o.W - 30 || y > o.H - 20 || Math.hypot(e[0] - x, e[1] - y) < 5) return;
  c.save();
  c.font = 'italic 700 17px "Old Standard", Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.setLineDash([]);
  c.strokeStyle = `rgba(${PALE}, .75)`;
  c.lineWidth = 3;
  c.strokeText(size, x, y);
  c.fillStyle = `rgb(${LEAD})`;
  c.fillText(size, x, y);
  c.restore();
}
// The spot of a shape farthest from its edges, near enough: where there is room to write
const roomy = new WeakMap();
function deep(P) {
  if (roomy.has(P)) return roomy.get(P);
  const X = P.map(p => p[0]),
    Y = P.map(p => p[1]),
    x0 = Math.min(...X),
    y0 = Math.min(...Y),
    w = Math.max(...X) - x0,
    h = Math.max(...Y) - y0;
  let best = null,
    far = 6;
  for (let i = 1; i < 14; i++)
    for (let j = 1; j < 14; j++) {
      const x = x0 + (w * i) / 14,
        y = y0 + (h * j) / 14;
      let on = false,
        d = 1e9;
      P.forEach((a, k) => {
        const b = P[(k + 1) % P.length],
          u = b[0] - a[0],
          v = b[1] - a[1],
          t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1)));
        if (a[1] > y !== b[1] > y && x < (u * (y - a[1])) / v + a[0]) on = !on;
        d = Math.min(d, Math.hypot(a[0] + u * t - x, a[1] + v * t - y));
      });
      if (on && d > far) {
        far = d;
        best = [x, y];
      }
    }
  roomy.set(P, best);
  return best;
}
// Wooden pegs, one to a corner though two plots meet there. Too far off to see, they are left out
export function pegs(o, eye, P) {
  const { c } = o,
    k = eye.k;
  if (k < (o.three ? 1.6 : 0.9)) return;
  const seen = new Set(),
    high = o.three ? Math.max(4, Math.min(11, k * 0.9)) : 0,
    r = Math.max(1.1, Math.min(2.2, k * 0.22));
  for (const p of P) {
    const key = Math.round(p[0]) + ',' + Math.round(p[1]);
    if (seen.has(key)) continue;
    seen.add(key);
    const [x, y] = o.at(p.slice(0, 2));
    if (x < -9 || y < -9 || x > o.W + 9 || y > o.H + 20) continue;
    if (!high) {
      c.fillStyle = `rgba(${LEAD}, .9)`;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      continue;
    }
    const lean = wob(p[0], p[1]) * 1.6;
    c.lineCap = 'butt';
    for (const [w, col] of [
      [r * 2 + 1.6, `rgba(${LEAD}, .85)`],
      [r * 2, '#d9c08e'],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y + (w > r * 2 ? 0.8 : 0));
      c.lineTo(x + lean, y - high - (w > r * 2 ? 0.8 : 0));
      c.stroke();
    }
    c.strokeStyle = '#f7efdc';
    c.lineWidth = r * 2;
    c.beginPath();
    c.moveTo(x + lean * 0.72, y - high * 0.72);
    c.lineTo(x + lean, y - high);
    c.stroke();
  }
}
// Where it is to grow from: a ranging rod, red and white, or on the map a small cross in a ring
export function here(o, eye, p) {
  const { c } = o,
    [x, y] = o.at(p.slice(0, 2));
  if (!o.three) {
    c.strokeStyle = 'rgba(138, 47, 34, .95)';
    c.lineWidth = 1.5;
    c.setLineDash([]);
    c.beginPath();
    c.arc(x, y, 5, 0, 7);
    c.moveTo(x - 9, y);
    c.lineTo(x + 9, y);
    c.moveTo(x, y - 9);
    c.lineTo(x, y + 9);
    c.stroke();
    return;
  }
  const h = Math.max(26, Math.min(48, eye.k * 5)),
    n = 5;
  c.lineCap = 'butt';
  c.setLineDash([]);
  c.strokeStyle = `rgba(${LEAD}, .85)`;
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(x, y + 1);
  c.lineTo(x, y - h - 1);
  c.stroke();
  for (let i = 0; i < n; i++) {
    c.strokeStyle = i % 2 ? '#f6eedb' : '#a23a2a';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y - (h * i) / n);
    c.lineTo(x, y - (h * (i + 1)) / n);
    c.stroke();
  }
}
