// What the cabinet's papers say without words: the clerks as figures in a row, a purse with what would be taken out of
// it, and the course of what a department looks after, with a tick for each month in which it did something.
// Drawn in the page once a sheet is written, into the canvases sheet.mjs and proposal.mjs left for it.
import { dice, pen } from '../paper/stock.mjs';
import { cut } from '../paper/print.mjs';
import { lines, wash, INK, BLUE, RED } from '../paper/playfair.mjs';
import { books, office } from './read.mjs';
import { dateAt, num, pounds, US } from '../words.mjs';
import { state } from '../figures/read.mjs';

const ready = (c, dpr) => {
  const w = c.clientWidth,
    h = c.clientHeight;
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const x = pen(c);
  x.scale(dpr, dpr);
  x.lineCap = x.lineJoin = 'round';
  return [x, w, h];
};
// A clerk: head and shoulders, 12 by 18
const body = (x, k) => {
  x.beginPath();
  x.moveTo(0.6 * k, 17.4 * k);
  x.bezierCurveTo(0.5 * k, 11.6 * k, 2.6 * k, 9.6 * k, 4.6 * k, 9 * k);
  x.lineTo(7.4 * k, 9 * k);
  x.bezierCurveTo(9.4 * k, 9.6 * k, 11.5 * k, 11.6 * k, 11.4 * k, 17.4 * k);
  x.closePath();
};
const head = (x, k) => {
  x.beginPath();
  x.ellipse(6 * k, 4.6 * k, 2.9 * k, 3.5 * k, 0, 0, 7);
};
// At work in ink, wanted in outline, and in red whoever is to go. In fives, so that they can be counted; of a large
// office each figure stands for five
export function clerks(c, at, want, dpr) {
  const [x, w, h] = ready(c, dpr),
    five = Math.max(at, want) > 20;
  if (five) [at, want] = [at, want].map(v => Math.round(v / 5));
  const n = Math.max(at, want, 1),
    k = Math.min(h / 19, 1.5),
    gap = 5 * k,
    fives = Math.floor((n - 1) / 5),
    step = Math.min(13.4 * k, (w - (five ? 62 : 0) - 13 * k - fives * gap) / Math.max(1, n - 1));
  for (let i = n - 1; i >= 0; i--) {
    x.save();
    x.translate(i * step + Math.floor(i / 5) * gap + 0.5, h - 18.4 * k);
    const here = i < at,
      goes = here && i >= want;
    x.lineWidth = 1.1;
    x.strokeStyle = goes ? RED : INK;
    for (const f of [body, head]) {
      f(x, k);
      x.fillStyle = here ? (goes ? 'rgba(176,58,46,.5)' : BLUE) : 'rgba(250,246,232,.75)';
      x.globalAlpha = here && !goes ? 0.86 : 1;
      x.fill();
      x.globalAlpha = here ? 0.9 : 0.6;
      if (!here) x.setLineDash([2, 1.8]);
      x.stroke();
      x.setLineDash([]);
    }
    x.restore();
  }
  if (!five) return;
  x.fillStyle = INK;
  x.font = 'italic 13px "Old Standard"';
  x.fillText('five each', (n - 1) * step + Math.floor((n - 1) / 5) * gap + 16 * k, h - 3);
}

// What is in hand, as long as the sheet is wide; out of its right end comes what this would take, then what is promised
const TONE = { this: '196,84,62', perhaps: '176,140,70', promised: '120,110,92' };
export function purse(c, b, dpr, seed) {
  const [x, w, h] = ready(c, dpr),
    r = dice('purse' + seed),
    used = b.parts.reduce((s, p) => s + p.v, 0),
    most = Math.max(b.whole, used, 1),
    X = v => 1 + ((w - 2) * v) / most,
    rect = (a, e) => [
      [X(a), 2],
      [X(e), 2],
      [X(e), h - 2],
      [X(a), h - 2],
    ];
  const left = Math.max(0, b.whole - used);
  if (left > 0) wash(x, rect(0, left), '58,120,142', r, dpr, 0.5);
  let at = left;
  for (const p of [...b.parts].reverse()) {
    if (p.v < 0.5) continue;
    const P = rect(at, at + p.v);
    wash(x, P, TONE[p.tone], r, dpr, 0.62);
    x.save();
    x.beginPath();
    P.forEach(q => x.lineTo(...q));
    x.clip();
    x.strokeStyle = p.tone === 'this' ? RED : INK;
    x.globalAlpha = p.tone === 'this' ? 0.75 : 0.5;
    x.lineWidth = 0.8;
    for (let u = P[0][0] - h; u < P[1][0]; u += p.tone === 'this' ? 4 : 5.5) {
      x.beginPath();
      p.tone === 'this' ? (x.moveTo(u, h), x.lineTo(u + h, 0)) : (x.moveTo(u, 0), x.lineTo(u + h, h));
      x.stroke();
    }
    x.restore();
    x.strokeStyle = INK;
    x.globalAlpha = 0.85;
    cut(x, P[0], P[3], r, 0.9);
    at += p.v;
  }
  x.globalAlpha = 0.9;
  x.strokeStyle = INK;
  const all = rect(0, Math.max(b.whole, used));
  all.forEach((p, i) => cut(x, p, all[(i + 1) % 4], r, 0.9));
  // More than there is: where the purse ends
  if (used > b.whole) {
    x.strokeStyle = RED;
    cut(x, [X(b.whole), 0], [X(b.whole), h], r, 2);
  }
}

// ---- The course of what each looks after, over ten years
const mean = (L, v, by) =>
  L.reduce((s, q) => s + v(q) * by(q), 0) /
  Math.max(
    1e-9,
    L.reduce((s, q) => s + by(q), 0),
  );
const COURSE = {
  finance: {
    of: h => [h.cash, h.debt],
    now: w => [w.parties[US].cash, books(w).owed],
    lines: ['In hand', 'Owed'],
    says: pounds,
    least: 1000,
  },
  planning: { of: h => [Math.max(0, h.want - h.jobs)], lines: ['Without work'], says: num, least: 50 },
  works: {
    of: h => {
      const L = Object.values(h.places ?? {}).filter(q => q.wear != null);
      return [
        L.length
          ? 1 -
            mean(
              L,
              q => q.wear,
              q => q.people + 1,
            )
          : NaN,
      ];
    },
    lines: ['Roads'],
    says: v => state(1 - v),
    bands: [
      [0.8, 1, 'Good'],
      [0.5, 0.8, 'Fair'],
      [0.25, 0.5, 'Rutted'],
      [0, 0.25, 'Very bad'],
    ],
  },
};
export function course(fig, w, id, dpr) {
  const C = COURSE[id],
    rows = C
      ? (w.econ.history ?? [])
          .slice(-120)
          .map(h => ({ t: h.t, v: C.of(h), ...dateAt(h.t) }))
          .filter(q => q.v.every(Number.isFinite))
      : [];
  fig.hidden = rows.length < 3;
  if (fig.hidden) return;
  const now = C.now?.(w);
  if (now) rows[rows.length - 1] = { ...rows.at(-1), v: now };
  const last = rows.at(-1).v,
    P = lines(
      {
        ...C,
        rows,
        lines: C.lines.map((name, i) => ({ name, end: C.says(last[i]), dye: i ? 'red' : 'blue' })),
        ...{ w: fig.clientWidth, h: fig.clientHeight, seed: 'cab' + id },
      },
      dpr,
    );
  P.canvas.setAttribute('aria-hidden', 'true');
  fig.querySelector('canvas').replaceWith(P.canvas);
  fig.setAttribute('role', 'img');
  fig.setAttribute('aria-label', C.lines.map((n, i) => `${n}: ${C.says(last[i])}`).join(', '));
  // What it did, and when: a flag on the foot of the chart
  const x = P.canvas.getContext('2d'),
    months = new Map();
  for (const d of office(w).done) if (d.dept === id) months.set(d.t, Math.max(months.get(d.t) ?? 0, d.cost ?? 0));
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const [t, cost] of months) {
    const i = rows.findIndex(q => q.t >= t - 1);
    if (i < 0) continue;
    const u = P.box.x(i),
      big = cost >= 1000 ? 5.4 : 3.6;
    x.fillStyle = INK;
    x.globalAlpha = 0.9;
    x.beginPath();
    x.moveTo(u, P.box.B - 1);
    x.lineTo(u - big * 0.8, P.box.B - 1 - big * 1.5);
    x.lineTo(u + big * 0.8, P.box.B - 1 - big * 1.5);
    x.fill();
  }
}

// B: the purses of the sheet that lies open, as bars() in proposal.mjs has them. seed: what sheet it is
export function draw(root, w, B, seed) {
  const dpr = Math.min(2, Math.max(1, devicePixelRatio || 1)),
    D = office(w);
  for (const c of root.querySelectorAll('canvas[data-clerks]')) {
    const d = D.of[c.dataset.clerks];
    clerks(c, d.staff, d.want, dpr);
  }
  for (const c of root.querySelectorAll('canvas[data-purse]'))
    if (B[c.dataset.purse]) purse(c, B[c.dataset.purse], dpr, seed + c.dataset.purse);
  for (const f of root.querySelectorAll('[data-course]')) course(f, w, f.dataset.course, dpr);
}
