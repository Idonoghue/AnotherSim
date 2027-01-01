// What is said on the sheets on which money is borrowed: what it costs and what that is made of, what it takes month by
// month and on the last day, how much could be had and what would move that. All of it from the quote.
//   orders(desk)        { bond(), anew(loan) }: the questions put, as desk.ask() takes them
//   terms(desk, t)      html for the question that is asked, in place of a sentence
//   draw(root)          the small charts on it, once it is in the page
//   reach(desk, t)      on the scale of the sum: from where on nobody would lend it
// limits and dear in a quote are described in sim/acts.mjs (borrow)
import { dice, pen } from '../paper/stock.mjs';
import { cut } from '../paper/print.mjs';
import { BLUE, INK, RED, wash } from '../paper/playfair.mjs';
import { esc, num, pounds, when } from '../words.mjs';
import { initialled } from '../cabinet/words.mjs';

const ACTS = new Set(['borrow', 'bond', 'renegotiate']);
export const isLoan = act => ACTS.has(act);
const years = v => {
    const y = Math.round((v / 12) * 2) / 2;
    return `${num(Math.floor(y)) === '0' ? '' : num(Math.floor(y))}${y % 1 ? '½' : ''} year${y === 1 ? '' : 's'}`;
  },
  tidy = (x, s) => Math.max(s, Math.round(x / s) * s);
// Not more to begin with than could be had
export const within = (desk, q) => {
  const f = q.fields.find(f => f.key === 'amount'),
    t = desk.quote(q.act, q.args);
  if (!t.ok && t.limits) q.args.amount = Math.max(f.lo, Math.floor(t.limits.room / f.step) * f.step);
  return q;
};
export const orders = desk => ({
  bond: {
    act: 'bond',
    args: { amount: 5000, months: 180 },
    title: 'Issue bonds',
    go: 'Issue them',
    fields: [
      { key: 'amount', label: 'Money', lo: 2000, hi: 40000, step: 500, show: pounds },
      { key: 'months', label: 'To be repaid after', lo: 36, hi: 360, step: 12, show: years },
    ],
  },
  anew(id) {
    const l = desk.w.econ.loans.find(l => l.id === id),
      rest = Math.round(l.left / l.each);
    return {
      act: 'renegotiate',
      args: { loan: id, months: rest },
      title: l.from === 'pool' ? 'New terms with the savings bank' : 'New terms with lenders Outside',
      go: 'Settle it',
      fields: [
        {
          ...{
            key: 'months',
            label: 'Over',
            lo: Math.min(12, rest),
            hi: Math.max(rest, Math.min(480, tidy(rest * 2, 12))),
          },
          ...{ step: 1, show: v => (v === rest ? `${years(v)}, as now` : years(v)) },
        },
      ],
    };
  },
});

// A loan played through: what is paid on it in each year from now. whole: all at once at the end, as bonds are
function course({ left, rate, each, due }, t) {
  const out = [];
  for (let m = 0; left > 0.5 && m < 600; m++) {
    const back = due != null ? (t + m >= due ? left : 0) : Math.min(each, left),
      y = Math.floor(m / 12);
    out[y] = (out[y] ?? 0) + (left * rate) / 1200 + back;
    left -= back;
    if (left <= 0.5) return { years: out, end: t + m, last: due != null ? back : 0 };
  }
  return { years: out, end: null, last: 0 };
}
const courses = (w, { act, args }, t) => {
  if (act === 'borrow') return [course({ left: args.amount, rate: t.rate, each: args.amount / t.months }, w.t)];
  if (act === 'bond') return [course({ left: args.amount, rate: t.rate, due: w.t + t.months }, w.t)];
  const l = w.econ.loans.find(l => l.id === args.loan);
  return [course(l, w.t), course({ left: l.left, rate: t.rate, each: l.left / t.months }, w.t)];
};
const per = r => `${+r.toFixed(1)} per cent`;
const PART = { money: 'Money Outside', loans: 'What we owe', missed: 'Payments missed' };

let shown = null; // what the charts are of
export function terms(desk, t) {
  const { w, q } = desk,
    L = t.limits,
    // How far it goes, and what would move that
    far = L
      ? `<p class="far">${q.act === 'bond' || L.room >= 50 ? `No more than <b>${pounds(tidy(L.room, 50))}</b>${q.act === 'borrow' ? ' for that time' : ''}.` : 'They will lend no more.'}${L.by === 'marks' ? ' Payments were missed.' : ''}${L.says ? ` ${esc(L.says)}.` : ''}</p>`
      : '';
  shown = null;
  if (!t.ok) return L ? `<div class="loan over">${far}</div>` : `<p class="bad">${esc(t.why)}.</p>`;
  const C = courses(w, q, t),
    now = q.act === 'renegotiate' ? w.econ.loans.find(l => l.id === q.args.loan) : null,
    month = t['a month then'] ?? t['interest a month'] ?? t['a month at first'],
    head = w.departments?.of.finance?.head;
  shown = { t, C };
  const end = c =>
      c.last ? `<b class="bad">${pounds(c.last)} in ${when(c.end)}</b>` : c.end ? `<b>Clear ${when(c.end)}</b>` : '',
    dues = (c, i, each, rate) =>
      `<p>${rate ? `<b>${per(rate)}</b>` : ''}<span>${pounds(each)} a month${q.act === 'borrow' ? ' at first' : ''}</span>${end(c)}</p><canvas data-dues="${i}" aria-hidden="true"></canvas>`;
  return `<div class="loan">${
    t.dear
      ? `<div class="dear"><p><b>${per(t.rate)}</b>${t.dear
          .map(
            d =>
              `<span class="${d.what}${d.adds < 0 ? ' less' : ''}" title="${esc(d.says)}">${esc(PART[d.what] ?? (head ? initialled(head.name) : 'No head'))} <b>${d.adds < 0 ? '−' : ''}${Math.abs(d.adds).toFixed(1)}</b></span>`,
          )
          .join('')}</p><canvas data-dear="" aria-hidden="true"></canvas></div>`
      : ''
  }<div class="dues">${now ? `<i>Now</i>${dues(C[0], 0, t['a month now'], now.rate)}<i>Then</i>${dues(C[1], 1, month, t.rate)}` : dues(C[0], 0, month, t.dear ? 0 : t.rate)}</div>${
    t['printing and brokers']
      ? `<p class="far">Printing and brokers ${pounds(t['printing and brokers'])}.${t['taken up here'] ? ` Savers here take ${pounds(t['taken up here'])}.` : ''}</p>`
      : t.cost > 0.5
        ? `<p class="far">Solicitors ${pounds(t.cost)}.</p>`
        : ''
  }${far}</div>`;
}
export function reach(desk, t) {
  const f = desk.q?.fields?.find(f => f.key === 'amount'),
    a = f && document.querySelector(`#side [data-qty="${desk.q.act}.amount"] .axis`);
  if (!a) return;
  const at = t.limits ? Math.min(1, Math.max(0, (t.limits.room - f.lo) / (f.hi - f.lo))) : 1;
  a.style.setProperty('--room', at);
  a.classList.toggle('short', at < 1);
}

// ---- The charts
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
const TONE = { money: '58,120,142', loans: '120,110,92', missed: '196,84,62', head: '176,140,70' };
const box = (a, b, c, d) => [
  [a, b],
  [c, b],
  [c, d],
  [a, d],
];
function dear(c, parts, dpr) {
  const [x, w, h] = ready(c, dpr),
    r = dice('dear'),
    up = parts.filter(p => p.adds > 0),
    all = up.reduce((s, p) => s + p.adds, 0),
    X = v => 1 + ((w - 2) * v) / all;
  let at = 0;
  for (const p of up) {
    const P = box(X(at), 2, X(at + p.adds), h - 2);
    wash(x, P, TONE[p.what] ?? TONE.head, r, dpr, 0.6);
    x.strokeStyle = INK;
    x.globalAlpha = 0.85;
    P.forEach((q, i) => cut(x, q, P[(i + 1) % 4], r, 0.8));
    at += p.adds;
  }
  // What a good name takes off it again: struck out at the end
  const less = -parts.filter(p => p.adds < 0).reduce((s, p) => s + p.adds, 0);
  if (!less) return;
  x.strokeStyle = INK;
  x.globalAlpha = 0.9;
  for (let u = X(all - less); u < w - 2; u += 4) cut(x, [u, h - 2], [Math.min(w - 1, u + 6), 2], r, 1);
}
// A bar for each year, and the last one in red if all of it falls due at once. Two loans have one scale
function dues(c, C, i, dpr) {
  const [x, W, h] = ready(c, dpr),
    r = dice('dues' + i),
    n = Math.max(...C.map(c => c.years.length)),
    most = Math.max(...C.flatMap(c => c.years)),
    { years } = C[i],
    step = Math.min(34, (W - 2) / n),
    X = k => 1 + step * k,
    Y = v => h - 1 - ((h - 4) * v) / most;
  years.forEach((v, k) => {
    const P = box(X(k) + step * 0.12, Y(Math.max(v, most * 0.02)), X(k + 1) - step * 0.12, h - 1),
      due = C[i].last && k === years.length - 1;
    x.globalAlpha = 1;
    if (v > most * 0.03) wash(x, P, due ? TONE.missed : TONE.money, r, dpr, 0.62);
    x.strokeStyle = due ? RED : v > most * 0.03 ? INK : BLUE;
    x.globalAlpha = 0.85;
    P.forEach((q, j) => cut(x, q, P[(j + 1) % 4], r, 0.7));
  });
  x.strokeStyle = INK;
  x.globalAlpha = 0.9;
  cut(x, [0, h - 1], [X(n), h - 1], r, 1);
}
export function draw(root) {
  if (!shown) return;
  const dpr = Math.min(2, Math.max(1, devicePixelRatio || 1));
  for (const c of root.querySelectorAll('canvas[data-dear]')) dear(c, shown.t.dear, dpr);
  for (const c of root.querySelectorAll('canvas[data-dues]')) dues(c, shown.C, +c.dataset.dues, dpr);
}
