// A surveyor's hand on the ground: pencil lines, drawn twice and never quite straight, pegs at the corners. On the map
// the same lines without the pegs' height.
// Every function takes o = { c, at, three, W, H } as main.mjs has it: at([x, y, z?]) gives the point of the screen for
// a point of the region.
const LEAD = '38, 31, 25',
  PALE = '252, 246, 230',
  wob = (x, y) => {
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return n - Math.floor(n) - 0.5;
  };
// Points along the ground, close enough together to follow it; or null if none of it is in sight
function lay(o, P, close) {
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

// ---- What is only intended (page/cabinet/plans.mjs). No pegs and no wash, for nothing has been measured out: a broken
// line gone over twice, a few strokes of shading, and far off a ring round the spot
const far = (o, P) => {
  const Q = P.map(p => o.at(p.slice(0, 2))),
    X = Q.map(q => q[0]),
    Y = Q.map(q => q[1]);
  return Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y));
};
const ring = (o, x, y, R) => {
  const { c } = o;
  c.setLineDash([]);
  c.lineCap = 'round';
  // Once round and a little over, as a hand does it
  for (const [off, dark, wide] of [
    [0, 0.9, 1.7],
    [1.6, 0.45, 1.1],
  ]) {
    const way = () => {
      c.beginPath();
      for (let i = 0; i <= 26; i++) {
        const a = -2.2 + (i / 24) * Math.PI * 2,
          r = R + off + wob(i, x) * 1.4 + i * 0.09;
        c.lineTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 0.9);
      }
    };
    if (!off) {
      way();
      c.strokeStyle = `rgba(${PALE}, .6)`;
      c.lineWidth = wide + 2.6;
      c.stroke();
    }
    way();
    c.strokeStyle = `rgba(${LEAD}, ${dark})`;
    c.lineWidth = wide;
    c.stroke();
  }
};
export const pencilled = {
  plot(o, poly) {
    const Q = lay(o, poly, true),
      { c } = o;
    if (!Q) return;
    if (far(o, poly) < 15) {
      const [x, y] = o.at([
        poly.reduce((s, p) => s + p[0], 0) / poly.length,
        poly.reduce((s, p) => s + p[1], 0) / poly.length,
      ]);
      return ring(o, x, y, 9);
    }
    c.save();
    path(c, Q, true);
    c.fillStyle = `rgba(${PALE}, .34)`;
    c.fill();
    c.clip();
    const X = Q.map(q => q[0]),
      Y = Q.map(q => q[1]),
      [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
    c.strokeStyle = `rgba(${LEAD}, .42)`;
    c.lineWidth = 0.9;
    c.setLineDash([]);
    for (let u = x0 - (y1 - y0), i = 0; u < x1; u += 6.5, i++) {
      c.beginPath();
      c.moveTo(u + wob(i, 1) * 3, y1 + 2);
      c.lineTo(u + (y1 - y0) + wob(1, i) * 3, y0 - 2);
      c.stroke();
    }
    c.restore();
    rule(o, Q, true, { wide: 1.6, dark: 0.9, pale: 0.6, dash: [7, 5] });
  },
  // Beside the road that is there, not over it. Without strokes across: on a map that is a railway
  road(o, pts) {
    const { c } = o,
      S = pts.map(p => o.at(p.slice(0, 2))),
      off = 7,
      L = S.map((p, i) => {
        const a = S[Math.max(0, i - 1)],
          b = S[Math.min(S.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off];
      });
    if (!L.some(q => q[0] > -60 && q[1] > -60 && q[0] < o.W + 60 && q[1] < o.H + 60)) return;
    c.strokeStyle = `rgba(${PALE}, .55)`;
    c.lineWidth = 4.4;
    c.setLineDash([]);
    path(c, L, false);
    c.stroke();
    rule(o, L, false, { wide: 2, dark: 0.92, pale: 0, dash: [11, 7] });
  },
  // A street that isn't laid out yet: its two sides, broken
  street(o, pts, w) {
    for (const s of [-1, 1]) {
      const L = lay(
        o,
        pts.map((p, i) => {
          const a = pts[Math.max(0, i - 1)],
            b = pts[Math.min(pts.length - 1, i + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [p[0] - ((b[1] - a[1]) / l) * (w / 2) * s, p[1] + ((b[0] - a[0]) / l) * (w / 2) * s];
        }),
      );
      if (L) rule(o, L, false, { wide: 1.4, dark: 0.85, pale: 0.5, dash: [7, 5] });
    }
  },
  // Streets somewhere about here: a round about as large as the homes would take, and where the surveyor would begin
  spot(o, near, homes) {
    const [x, y] = o.at(near),
      R = Math.sqrt((homes * 420) / Math.PI),
      e = o.at([near[0] + R, near[1]]),
      r = Math.max(11, Math.hypot(e[0] - x, e[1] - y));
    if (x < -r || y < -r || x > o.W + r || y > o.H + r) return;
    if (r < 26) return ring(o, x, y, r);
    const Q = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2,
        k = R * (1 + wob(i, near[0]) * 0.1);
      return o.at([near[0] + Math.cos(a) * k, near[1] + Math.sin(a) * k]);
    });
    path(o.c, Q, true);
    o.c.fillStyle = `rgba(${PALE}, .26)`;
    o.c.fill();
    rule(o, Q, true, { wide: 1.6, dark: 0.9, pale: 0.6, dash: [9, 6] });
    for (const s of [-0.34, 0.34]) {
      const L = [o.at([near[0] - R * 0.72, near[1] + R * s]), o.at([near[0] + R * 0.72, near[1] + R * s * 0.8])];
      rule(o, L, false, { wide: 1.1, dark: 0.6, pale: 0.3, dash: [4, 4] });
    }
  },
  // A word at each, in the clerk's hand, clear of one another, of the edge and of o.names, what the map has written
  notes(o, L) {
    const { c } = o,
      put = (o.names ?? []).map(([, x, y, w, h]) => [x, y, x + w, y + h]);
    c.save();
    c.font = '19px "Aurore 1", "Belle Aurore", cursive';
    c.textBaseline = 'alphabetic';
    c.lineJoin = 'round';
    c.setLineDash([]);
    for (const { at, text } of L) {
      const [x, y] = at;
      if (x < 0 || y < 0 || x > o.W || y > o.H) continue;
      const w = c.measureText(text).width;
      let best = null;
      for (const [dx, dy] of [
        [20, -16],
        [20, 26],
        [-20 - w, -16],
        [-20 - w, 26],
        [20, -38],
        [-20 - w, -38],
        [20, 46],
        [-20 - w, 46],
      ]) {
        const b = [x + dx - 4, y + dy - 17, x + dx + w + 4, y + dy + 6],
          hit = put.filter(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]).length,
          out = b[0] < 8 || b[2] > Math.min(o.W, o.edge ?? o.W) - 8 || b[1] < 8 || b[3] > o.H - 100 ? 2 : 0;
        if (!best || hit + out < best.cost) best = { cost: hit + out, b, dx, dy };
      }
      put.push(best.b);
      const X = x + best.dx,
        Y = y + best.dy;
      c.strokeStyle = `rgba(${LEAD}, .7)`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + Math.sign(best.dx) * 9, y + Math.sign(best.dy) * 6);
      c.lineTo(best.dx > 0 ? X - 3 : X + w + 3, Y - 5);
      c.stroke();
      c.strokeStyle = `rgba(${PALE}, .85)`;
      c.lineWidth = 3.6;
      c.strokeText(text, X, Y);
      c.fillStyle = `rgba(${LEAD}, .96)`;
      c.fillText(text, X, Y);
    }
    c.restore();
  },
};
