// The coloured pencil with which plans are drawn on the map and over the ground: red for what waits for a signature,
// violet, the indelible pencil of an office, for what a department only intends. Thick, broken, with a light edge, and
// its ground hatched: nothing that exists on the map looks like that.
// Every function takes o = { c, at, three, W, H } as main.mjs has it, and how: { col, lit, off }. lit: somebody points
// at it. off: left out of what would be signed.
//   ground(o, poly, how)          a plot, a field, a shape. Too small to be seen, it is drawn larger about its middle
//   edge(o, poly, how)            round what stands there and stays: a works, a house. It isn't hatched, so that one
//                                 sees which it is. wide: round a whole town
//   road(o, pts, how)             along the road there is
//   street(o, pts, w, how)        one that isn't laid out yet: a road like the others, with coloured edges
//   way(o, pts, how)              how one comes to new ground along the streets there are
//   spread(o, near, homes, how)   streets somewhere about here, nothing measured yet
//   quarter(o, m, how)            the ground of new streets as the surveyor has drawn it: { area, plots }. False if it
//                                 is too small for that, and the streets in it as well
//   spot(o, p, how)               from far off: a small hatched square
//   labels(o, L, keep)            the labels, clear of each other and of everything in keep, as the lines to them are
import { lay } from '../build/pencil.mjs';

export const RED = '#c2201a',
  VIOLET = '#5b2a8c';
const GREY = '#77705f',
  PALE = '251, 244, 224',
  INK = '#2b2318',
  FACE = '"Old Standard", Georgia, serif',
  LEAST = 26, // pixels: a plot is never drawn smaller
  OPEN = 1.4; // and larger still while a paper is open that is about it (how.open)
// Thicker where the window is large
const size = o => Math.max(0.8, Math.min(1.3, o.H / 938)),
  colour = how => (how.off ? GREY : how.col);

const trace = (c, Q, close) => {
  c.beginPath();
  Q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
};
// A light edge, the pencil, and a second thinner stroke beside it, as the hand goes over it again
function pencil(o, Q, close, how, { wide = 4.6, dash = [] } = {}) {
  const { c } = o,
    k = size(o) * (how.lit ? 1.35 : 1),
    w = wide * k;
  c.lineJoin = c.lineCap = 'round';
  c.setLineDash([]);
  trace(c, Q, close);
  c.strokeStyle = `rgba(${PALE}, ${how.off ? 0.6 : 0.88})`;
  c.lineWidth = w + 5.5 * k;
  c.stroke();
  c.setLineDash(dash.map(v => v * k));
  c.lineCap = dash.length ? 'butt' : 'round';
  c.strokeStyle = colour(how);
  c.lineWidth = w;
  c.stroke();
  c.globalAlpha = 0.55;
  c.lineWidth = w * 0.45;
  c.translate(w * 0.42, -w * 0.34);
  c.stroke();
  c.translate(-w * 0.42, w * 0.34);
  c.globalAlpha = 1;
  c.setLineDash([]);
}
// Strokes across a shape. They lie on the ground, so that in 3D they lean with it
function hatch(o, poly, Q, how) {
  const { c } = o,
    X = poly.map(p => p[0]),
    Y = poly.map(p => p[1]),
    x0 = Math.min(...X),
    x1 = Math.max(...X),
    y0 = Math.min(...Y),
    y1 = Math.max(...Y),
    a = o.at([x0, y0]),
    b = o.at([x1, y0]),
    k = size(o),
    scale = Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1e-6, x1 - x0),
    // Small ones closer, so that they are hatched as well
    step = Math.max(
      Math.min(10 * k, 3 + ((x1 - x0 + y1 - y0) * scale) / 11) / Math.max(1e-6, scale),
      (x1 - x0 + y1 - y0) / 90,
    ),
    high = y1 - y0;
  c.save();
  trace(c, Q, true);
  c.fillStyle = `rgba(${PALE}, ${how.lit ? 0.62 : 0.4})`;
  c.fill();
  if (!how.off) {
    c.clip();
    c.beginPath();
    for (let u = x0 - high; u < x1; u += step) {
      c.moveTo(...o.at([u, y0]));
      c.lineTo(...o.at([u + high, y1]));
    }
    c.globalAlpha = how.lit ? 1 : 0.82;
    c.strokeStyle = colour(how);
    c.lineWidth = (how.lit ? 0.4 : 0.28) * step * scale;
    c.lineCap = 'butt';
    c.setLineDash([]);
    c.stroke();
  }
  c.restore();
}
const middleOf = P => [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length),
  across = Q => {
    const X = Q.map(q => q[0]),
      Y = Q.map(q => q[1]);
    return Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y));
  };
export function ground(o, poly, how, { faint } = {}) {
  let P = poly.map(p => p.slice(0, 2));
  const wide = across(P.map(p => o.at(p))),
    least = LEAST * size(o) * (how.open ? OPEN : 1);
  if (wide < least) {
    const m = middleOf(P),
      k = least / Math.max(wide, 1e-6);
    P = P.map(p => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k]);
  }
  const Q = lay(o, P, true);
  if (!Q) return;
  hatch(o, P, Q, how);
  pencil(o, Q, true, how, faint ? { wide: 2.4 } : how.off ? { wide: 2.6, dash: [7, 5] } : {});
}
export function road(o, pts, how) {
  const Q = lay(o, pts);
  if (Q) pencil(o, Q, false, how, { wide: 6, dash: [18, 10] });
}
export function way(o, pts, how) {
  const Q = lay(o, pts);
  if (Q) pencil(o, Q, false, how, { wide: 3, dash: [5, 6] });
}
// Its two sides lie on the ground, so that in 3D it grows narrower with the distance as any road does
export function street(o, pts, w, how) {
  const { c } = o,
    m = pts[pts.length >> 1],
    a = o.at(m),
    b = o.at([m[0] + 5, m[1] + 5]),
    k = size(o) * (how.lit ? 1.25 : 1),
    scale = Math.hypot(b[0] - a[0], b[1] - a[1]) / 7.07,
    half = Math.max(w, (8 * k) / Math.max(1e-6, scale)) / 2,
    side = t =>
      pts.map((p, i) => {
        const q = pts[Math.max(0, i - 1)],
          r = pts[Math.min(pts.length - 1, i + 1)],
          d = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
        return [p[0] - ((r[1] - q[1]) / d) * half * t, p[1] + ((r[0] - q[0]) / d) * half * t];
      }),
    Q = lay(o, [...side(1), ...side(-1).reverse()], true);
  if (!Q) return;
  c.lineJoin = c.lineCap = 'round';
  c.setLineDash([]);
  trace(c, Q, true);
  c.strokeStyle = `rgba(${PALE}, ${how.off ? 0.6 : 0.9})`;
  c.lineWidth = 8.5 * k;
  c.stroke();
  c.strokeStyle = colour(how);
  c.lineWidth = 3.6 * k;
  c.stroke();
  c.fillStyle = `rgb(${PALE})`;
  c.fill();
}
export function edge(o, poly, how, wide) {
  const Q = lay(o, poly, true);
  if (!Q) return;
  // From far off a single house would be a dot
  if (!wide && across(Q) < LEAST * size(o)) return ground(o, poly, how);
  pencil(o, Q, true, how, wide ? { wide: 3.4, dash: [14, 9] } : { wide: 5.4 });
}
// A square as large as the homes would take, its edge broken, for nothing has been measured out, and streets in it
export function spread(o, near, homes, how) {
  const a = o.at(near),
    b = o.at([near[0] + 10, near[1]]),
    least = (LEAST * 1.5 * size(o)) / Math.max(1e-6, Math.hypot(b[0] - a[0], b[1] - a[1]) / 10),
    R = Math.max(Math.sqrt(homes * 420), least) / 2,
    turn = 0.38,
    p = (u, v) => [
      near[0] + (u * Math.cos(turn) - v * Math.sin(turn)) * R,
      near[1] + (u * Math.sin(turn) + v * Math.cos(turn)) * R,
    ],
    edge = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)],
    Q = lay(o, edge, true);
  if (!Q) return;
  trace(o.c, Q, true);
  o.c.fillStyle = `rgba(${PALE}, ${how.lit ? 0.6 : 0.36})`;
  o.c.fill();
  pencil(o, Q, true, how, { wide: 3, dash: [8, 6] });
  if (how.off) return;
  for (const t of [-0.36, 0.36])
    for (const L of [
      [p(-0.84, t), p(0.84, t)],
      [p(t, -0.84), p(t, 0.84)],
    ])
      pencil(o, lay(o, L) ?? L.map(q => o.at(q)), false, how, { wide: 3.8 });
}
export function quarter(o, m, how) {
  const { c } = o,
    Q = lay(o, m.area, true),
    k = size(o);
  if (!Q) return false;
  if (across(Q) < LEAST * 1.5 * k) return (spread(o, middleOf(m.area), 1, how), false);
  c.fillStyle = `rgba(${PALE}, ${how.lit ? 0.6 : m.loose ? 0.5 : 0.36})`;
  if (!m.loose) {
    trace(c, Q, true);
    c.fill();
  }
  if (!how.off) {
    c.beginPath();
    for (const P of m.plots) {
      P.forEach((p, i) => (i ? c.lineTo(...o.at(p)) : c.moveTo(...o.at(p))));
      c.closePath();
    }
    if (m.loose) c.fill();
    c.setLineDash([]);
    c.strokeStyle = colour(how);
    c.lineWidth = (o.three ? 2.4 : m.loose ? 2.2 : 1.3) * k;
    c.stroke();
  }
  if (!m.loose) pencil(o, Q, true, how, { wide: 3.6, dash: [9, 6] });
  return true;
}
// at: in pixels, for two of them may have been moved apart
export function spot(o, [x, y], how) {
  const { c } = o,
    r = (how.lit ? 13 : 10.5) * size(o),
    Q = [
      [-0.95, -0.72],
      [0.78, -1],
      [1, 0.74],
      [-0.76, 1],
    ].map(([u, v]) => [x + u * r, y + v * r]);
  if (x < -r || y < -r || x > o.W + r || y > o.H + r) return;
  trace(c, Q, true);
  c.fillStyle = `rgba(${PALE}, .9)`;
  c.fill();
  pencil(o, Q, true, how, { wide: 3.4 });
  if (how.off) return;
  c.save();
  trace(c, Q, true);
  c.clip();
  c.beginPath();
  for (let u = -2 * r; u < r; u += r * 0.62) {
    c.moveTo(x + u, y + r);
    c.lineTo(x + u + 2 * r, y - r);
  }
  c.strokeStyle = colour(how);
  c.lineWidth = r * 0.24;
  c.stroke();
  c.restore();
}

// ---- The labels
// L: [{ id, at: [x, y] in pixels, edge: how far from there its mark reaches, across and down, lines: [{ n?, text, col
// }], sub, col, lit,
// off }]. Each is given the box it got: box
// keep: [[x0, y0, x1, y1, weight, over], ...] what shouldn't be covered, and how much it matters. over: a paper, and
// what
// lies under it needs no label. room: [x0, y0, x1, y1]
// where
// they may lie at all
const AWAY = [14, 30, 54, 86, 128],
  ROUND = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]),
  common = (a, b) =>
    Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
// Does the line from a to b go through this box?
function through(ax, ay, bx, by, q) {
  let from = 0,
    to = 1;
  for (const [p, d, lo, hi] of [
    [ax, bx - ax, q[0], q[2]],
    [ay, by - ay, q[1], q[3]],
  ]) {
    if (!d) {
      if (p < lo || p > hi) return false;
      continue;
    }
    const s = (lo - p) / d,
      t = (hi - p) / d;
    from = Math.max(from, Math.min(s, t));
    to = Math.min(to, Math.max(s, t));
  }
  return from < to;
}
let last = new Map(); // where each lay the last time, so that none jumps about while the map is moved
export function labels(o, L, keep, room) {
  const { c } = o,
    k = size(o),
    big = Math.round(Math.max(15.5, 19 * k)),
    small = Math.round(Math.max(13.5, 15 * k)),
    fonts = [`700 ${big}px ${FACE}`, `italic ${small}px ${FACE}`],
    put = keep.slice(),
    now = new Map();
  c.save();
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.lineJoin = 'miter';
  c.setLineDash([]);
  for (const t of L) {
    const [x, y] = t.at;
    t.box = null;
    if (x < room[0] - 4 || y < -20 || x > room[2] + 20 || y > o.H + 20) continue; // out of sight, or under a paper
    if (keep.some(q => q[5] && x > q[0] && x < q[2] && y > q[1] && y < q[3])) continue;
    c.font = fonts[0];
    const wide = t.lines.map(l => c.measureText(l.text).width + (l.n ? big * 1.15 : 0));
    c.font = fonts[1];
    const w = Math.ceil(Math.max(...wide, t.sub ? c.measureText(t.sub).width : 0) + 18 * k),
      h = Math.ceil(t.lines.length * big * 1.2 + (t.sub ? small * 1.24 : 0) + 7 * k),
      [ex, ey] = t.edge ?? [6, 4],
      was = last.get(t.id);
    let best = null;
    for (const [i, d] of AWAY.entries()) {
      if (best && i * 0.16 - 0.22 >= best.cost) break; // further off it can't be better
      for (const [j, [u, v]] of ROUND.entries()) {
        // The nearest edge of the label lies so far away from what it is about
        const X = x + u * (d + w / 2 + ex) - w / 2,
          Y = y + v * (d + h / 2 + ey) - h / 2,
          b = [X, Y, X + w, Y + h],
          out = w * h - common(b, room);
        let cost = i * 0.16 + (Math.abs(v) > 0.9 ? 0.1 : 0) + (out / (w * h)) * 9 - (was === i * 12 + j ? 0.22 : 0);
        const A = Math.max(X, Math.min(X + w, x)), // where the line to it ends
          B = Math.max(Y, Math.min(Y + h, y));
        for (const q of put) {
          if (best && cost >= best.cost) break;
          const s = common(b, q);
          if (s) cost += (q[4] ?? 1) * (0.35 + (2.4 * s) / Math.min(w * h, (q[2] - q[0]) * (q[3] - q[1])));
          else if (q[4] >= 2 && through(x, y, A, B, q)) cost += 1;
        }
        if (!best || cost < best.cost) best = { cost, b, key: i * 12 + j };
      }
    }
    now.set(t.id, best.key);
    put.push([...best.b, 2.4]);
    t.box = best.b.map(Math.round);
  }
  last = now;
  // The lines that lead to them first, and then the papers over all of them
  for (const t of L) {
    if (!t.box) continue;
    const [x, y] = t.at,
      [a, b, e, f] = t.box,
      X = Math.max(a, Math.min(e, x)),
      Y = Math.max(b, Math.min(f, y));
    const far = Math.hypot(X - x, Y - y),
      [ex, ey] = t.edge ?? [0, 0],
      // From the edge of the mark, whichever side of it that is
      off = Math.min(1, ex / Math.max(1e-6, Math.abs(X - x)), ey / Math.max(1e-6, Math.abs(Y - y)));
    if (far * (1 - off) < 12 * k) continue;
    trace(
      c,
      [
        [x + (X - x) * off, y + (Y - y) * off],
        [X, Y],
      ],
      false,
    );
    c.strokeStyle = `rgba(${PALE}, .85)`;
    c.lineWidth = 4.6;
    c.stroke();
    c.strokeStyle = t.off ? GREY : t.col;
    c.lineWidth = 1.8;
    c.stroke();
  }
  for (const t of L) {
    if (!t.box) continue;
    const [X, Y, E, F] = t.box,
      w = E - X,
      h = F - Y,
      col = t.off ? GREY : t.col;
    c.fillStyle = 'rgba(30, 20, 8, .3)';
    c.fillRect(X + 1.5, Y + 2.5, w + 1, h + 1);
    c.fillStyle = t.lit ? col : '#fbf4e0';
    c.fillRect(X, Y, w, h);
    c.strokeStyle = col;
    c.lineWidth = 2;
    c.strokeRect(X + 1, Y + 1, w - 2, h - 2);
    let v = Y + 3 * k + big * 0.93;
    c.font = fonts[0];
    for (const l of t.lines) {
      c.fillStyle = t.lit ? '#fffaf0' : t.off ? GREY : (l.col ?? col);
      if (l.n) c.fillText(l.n, X + 9 * k, v);
      c.fillText(l.text, X + 9 * k + (l.n ? big * 1.15 : 0), v);
      v += big * 1.2;
    }
    if (!t.sub) continue;
    c.font = fonts[1];
    c.fillStyle = t.lit ? '#fffaf0' : t.off ? GREY : INK;
    c.fillText(t.sub, X + 9 * k, v - big * 0.27 + small * 0.22);
  }
  c.restore();
}
