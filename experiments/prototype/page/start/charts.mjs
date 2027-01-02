// The charts of the start page, in the hand of Playfair's plates: washed by hand and cut by an engraver. They are drawn
// in the page into the canvases that taking.mjs left for them, once the sheets lie.
//   settle(root, f)   puts the sums of the chart of goods at the ends of their bars: before the paper is written on
//   draw(root, f, now)   everything that is still undrawn: now, or a few at a time between whatever else the page does
// The chart of goods has one scale for both directions, so that every bar can be held against every other. What comes
// in goes to the left and has the red of what comes from Outside on the chart of a trade, what goes out has its green.
import { dice, pen } from '../paper/stock.mjs';
import { cut } from '../paper/print.mjs';
import { bar, wash, INK } from '../paper/playfair.mjs';
import { bar as road, clerks } from '../cabinet/draw.mjs';
import { inOut } from './taking.mjs';
const IN = '196,84,62',
  OUT = '96,134,72',
  FREE = '85,156,192',
  PAID = '201,176,131',
  dots = () => Math.min(2, Math.max(1, devicePixelRatio || 1)),
  ready = c => {
    const d = dots(),
      [w, h] = [c.clientWidth, c.clientHeight];
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
    const x = pen(c);
    x.scale(d, d);
    x.lineCap = x.lineJoin = 'round';
    return [x, w, h, d];
  },
  box = (a, t, e, b) => [
    [a, t],
    [e, t],
    [e, b],
    [a, b],
  ],
  // One washed bar with its edge. Nothing is so small that it can't be seen
  washed = (x, [a, t, e, b], col, r, d, deep = 0.62) => {
    const P = box(a, t, Math.max(a + 1.5, e), b);
    wash(x, P, col, r, d, deep);
    x.strokeStyle = INK;
    x.globalAlpha = 0.88;
    P.forEach((p, i) => cut(x, p, P[(i + 1) % 4], r, 0.75));
    x.globalAlpha = 1;
  };

// Where the middle line stands, and how many pixels a pound is. Room for a sum at each end
function scale(root, f) {
  const field = root.querySelector('.st-row .st-field');
  if (!field) return null;
  const R = inOut(f),
    W = field.offsetWidth,
    em = parseFloat(getComputedStyle(field).fontSize),
    room = 3.7 * em,
    most = k => Math.max(0, ...R.map(q => q[k])),
    k = (W - 2 * room) / Math.max(1, most('in') + most('out'));
  return { R, W, k, em, mid: room + most('in') * k, hi: most('out'), lo: most('in') };
}
export function settle(root, f) {
  // The field has whatever the names and the tons don't need
  const chart = root.querySelector('.st-chart'),
    widest = of => Math.ceil(Math.max(0, ...[...root.querySelectorAll(`.st-row .${of} b`)].map(e => e.offsetWidth)));
  if (chart) {
    const [names, much] = [widest('name'), widest('much')];
    chart.style.setProperty('--names', `${names + 4}px`);
    chart.style.setProperty('--much', `${much + 18}px`);
  }
  const S = scale(root, f);
  if (!S) return;
  const { mid, k, W } = S,
    rows = [...root.querySelectorAll('.st-row')];
  rows.forEach((e, i) => {
    const q = S.R[i],
      [a, b] = [e.querySelector('i.in'), e.querySelector('i.out')];
    if (a) a.style.right = `${(W - mid + q.in * k + 5).toFixed(1)}px`;
    if (b) b.style.left = `${(mid + q.out * k + 6).toFixed(1)}px`;
  });
  const [a, b] = [root.querySelector('.st-sides .in'), root.querySelector('.st-sides .out')];
  // They may go over the names' and the tons' columns, which are empty beside them
  a.style.right = `${(W - mid + 9).toFixed(1)}px`;
  b.style.left = `${(mid + 9).toFixed(1)}px`;
}
function goods(root, f) {
  const S = scale(root, f),
    c = root.querySelector('.st-chart canvas');
  if (!S || !c) return;
  const [x, , h, d] = ready(c),
    { mid, k, hi, lo } = S,
    r = dice('exchange'),
    at = e => {
      let y = 0;
      for (let q = e; q && q !== c.parentNode; q = q.offsetParent) y += q.offsetTop;
      return y;
    },
    rows = [...root.querySelectorAll('.st-row')],
    left = c.offsetLeft,
    X = v => mid + v * k - (left - rows[0].querySelector('.st-field').offsetLeft),
    T = at(rows[0]) - c.offsetTop;
  // The ground: a line for every so many pounds
  const step = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000].find(s => (hi + lo) / s <= 14) ?? 1e5;
  x.strokeStyle = INK;
  for (let v = -Math.floor(lo / step) * step; v <= hi; v += step) {
    if (!v) continue;
    x.globalAlpha = v % (step * 2) ? 0.16 : 0.3;
    cut(x, [X(v), T], [X(v), h - 2], r, 0.55);
  }
  x.globalAlpha = 1;
  rows.forEach((e, i) => {
    const q = S.R[i],
      y = at(e) - c.offsetTop,
      tall = Math.min(e.offsetHeight * 0.66, 17),
      t = y + (e.offsetHeight - tall) / 2 - 1;
    if (q.in >= 1) washed(x, [X(-q.in), t, X(0), t + tall], IN, r, d, 0.66);
    if (q.out >= 1) washed(x, [X(0), t, X(q.out), t + tall], OUT, r, d, 0.66);
  });
  x.strokeStyle = INK;
  cut(x, [X(0), T - 20], [X(0), h - 1], r, 1.7);
}

// What comes in, and under it what goes out, on one scale. What isn't there for it is red
function flow(c, M) {
  const [x, w, h, d] = ready(c),
    out = c.dataset.flow === 'gave',
    r = dice('flow' + c.dataset.flow),
    X = v => 1 + ((w - 2) * v) / Math.max(M.got, M.gave, 1),
    have = out ? Math.min(M.got, M.gave) : M.got;
  washed(x, [1, 1, X(have), h - 1], out ? PAID : FREE, r, d, out ? 0.8 : 0.62);
  if (!out || M.gave <= M.got * 1.003) return;
  const [a, e] = [X(M.got), Math.max(X(M.got) + 3, X(M.gave))];
  washed(x, [a, 1, e, h - 1], '196,64,46', r, d, 0.85);
}

export function draw(root, f, now) {
  const d = dots(),
    jobs = [],
    left = (sel, g) => {
      for (const c of root.querySelectorAll(sel)) jobs.push([c, g]);
    };
  left('.st-chart canvas', () => goods(root, f));
  let n = 0;
  left('canvas[data-hands]', c => bar(c, c.clientWidth, c.clientHeight, +c.dataset.hands, d, 'hands' + n++));
  left('canvas[data-rate]', c => {
    const [x, w, h] = ready(c),
      r = dice('rate' + n++);
    x.strokeStyle = INK;
    x.globalAlpha = 0.55;
    cut(x, [1, 1], [1, h - 1], r, 0.9);
    x.globalAlpha = 1;
    if (+c.dataset.rate > 0.004) washed(x, [1, 2, 1 + (w - 2) * +c.dataset.rate, h - 2], '178,58,40', r, d, 0.66);
  });
  left('canvas[data-flow]', c => flow(c, f.money));
  left('canvas[data-road]', c => road(c, +c.dataset.road, c.dataset.tone, d, 'road' + n++));
  left('canvas[data-men]', c => clerks(c, +c.dataset.men, +c.dataset.men, d, '#8f4a2b'));
  const some = () => {
    for (const t = performance.now(); jobs.length && (now || performance.now() - t < 8);) {
      const [c, g] = jobs.shift();
      if (c.dataset.drawn || !c.isConnected || !c.clientWidth) continue;
      c.dataset.drawn = '1';
      g(c);
    }
    if (jobs.length) setTimeout(some);
  };
  some();
}
