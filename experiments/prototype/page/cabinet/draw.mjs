// What the cabinet's papers say without words: the people of a department as figures in a row, a purse with what would
// be taken out of it, and bars for what is good or bad and for how much of a thing is done.
// Drawn in the page once a sheet is written, into the canvases that drawer.mjs, matters.mjs and proposal.mjs left for
// it.
import { dice, pen } from '../paper/stock.mjs';
import { cut } from '../paper/print.mjs';
import { wash, INK, BLUE, RED } from '../paper/playfair.mjs';
import { colour } from './colours.mjs';
import { crew } from './crew.mjs';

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
export function clerks(c, at, want, dpr, dye = BLUE) {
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
      x.fillStyle = here ? (goes ? 'rgba(176,58,46,.5)' : dye) : 'rgba(250,246,232,.75)';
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

// ---- A bar on a printed form: how good a thing is, or how much of it is done, 0 to 1
const WASH = { good: '92,136,84', fair: '176,160,74', poor: '204,138,48', bad: '178,58,40', work: '70,110,150' };
export function bar(c, v, tone, dpr, seed) {
  const [x, w, h] = ready(c, dpr),
    r = dice('bar' + seed),
    box = [
      [1, 1.5],
      [w - 1, 1.5],
      [w - 1, h - 1.5],
      [1, h - 1.5],
    ],
    u = 1 + (w - 2) * Math.max(0.02, Math.min(1, v));
  x.fillStyle = 'rgba(255,252,240,.6)';
  x.fillRect(1, 1.5, w - 2, h - 3);
  wash(x, [box[0], [u, 1.5], [u, h - 1.5], box[3]], WASH[tone] ?? WASH.work, r, dpr, 0.85);
  x.strokeStyle = INK;
  x.globalAlpha = 0.9;
  box.forEach((p, i) => cut(x, p, box[(i + 1) % 4], r, 0.9));
  if (u < w - 2) cut(x, [u, 1.5], [u, h - 1.5], r, 0.8);
}

// B: the purses of the sheet that lies open, as bars() in proposal.mjs has them. seed: what sheet it is
export function draw(root, w, B, seed) {
  const dpr = Math.min(2, Math.max(1, devicePixelRatio || 1));
  for (const c of root.querySelectorAll('canvas[data-clerks]')) {
    const id = c.dataset.clerks,
      { n, want } = crew(w, id);
    clerks(c, n, want, dpr, c.closest('.folder') ? colour(id).ink : colour(id).dark);
  }
  for (const c of root.querySelectorAll('canvas[data-purse]'))
    if (B[c.dataset.purse]) purse(c, B[c.dataset.purse], dpr, seed + c.dataset.purse);
  for (const c of root.querySelectorAll('canvas[data-men]')) clerks(c, +c.dataset.men, +c.dataset.men, dpr, INK);
  root
    .querySelectorAll('canvas[data-bar]')
    .forEach((c, i) => bar(c, +c.dataset.bar, c.dataset.tone, dpr, c.dataset.tone + i));
}
