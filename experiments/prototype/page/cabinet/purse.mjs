// What a thing takes, as bars. The whole line is what there is now, and every part of it is named above it. What this
// would take is hatched in the blue, with a bracket under it and one line that says it: 'This takes £8,040, and leaves
// £9,546'.
//   reckon(B, take)        B: how we stand, as books(w) has it. take: { cost, month, lent, more, hope }. Pure sums, no
//                          page. lent: a loan that comes with it. more: how much more it may come to, as a part of the
//                          cost. hope: { v, who, when }, what somebody thinks that it will bring in a month, and from
//                          when on. It is a guess and not money, so it stands under the line, dotted, where what comes
//                          in now ends
//   purse(w, take)         the same for the world as it is
//   bars(w, p, q, who)     for a proposal and its quote. who: whose the hope is, by name
//   bar(b, i)              one of them as html. draw() finds it again by i
//   settle(root)           puts every name over its part, clear of the others. Before the paper is written on
//   draw(root, B, seed)    the lines themselves, once the sheet is in the page
// A bar: { name, all: the sum at its head, whole: what there is, end: where the line stops, parts: [{ name, v, at, tone
// }],
// take: [from, to], perhaps: [from, to], say, bad, hope: [from, to], later }. Everything in pounds, from the left.
// later: what the line comes to with the hope. take and say are left out where nothing is taken.
import { dice, pen } from '../paper/stock.mjs';
import { cut } from '../paper/print.mjs';
import { wash, INK, RED } from '../paper/playfair.mjs';
import { books } from './read.mjs';
import { esc, pounds, when } from '../words.mjs';

const some = v => v > 0.5,
  // Nobody is sure of it, so it isn't said to the pound
  about = v => {
    const s = v >= 2000 ? 100 : v >= 300 ? 50 : v >= 40 ? 10 : 1;
    return pounds(Math.max(1, Math.round(v / s)) * s);
  },
  // Parts one after the other from the left
  row = L => {
    let at = 0;
    return L.filter(p => some(p.v)).map(p => ({ ...p, at: (at += p.v) - p.v }));
  };

function money(B, cost, lent, more) {
  const have = B.cash + lent,
    held = Math.max(0, Math.min(B.left, have)), // what is promised already is as good as gone
    free = have - B.left,
    left = free - cost,
    over = cost * more,
    unsure = over >= 1,
    parts = row([
      { name: 'Promised', v: held, tone: 'promised' },
      { name: 'In hand', v: Math.max(0, B.cash - held), tone: 'free' },
      { name: 'Loan', v: Math.min(lent, have - held), tone: 'loan' },
    ]),
    o = { name: 'Our money', all: B.cash, whole: have, end: have, parts };
  if (!some(cost))
    return { ...o, take: [have - Math.min(lent, have), have], brings: true, say: `This brings ${pounds(lent)}` };
  if (left < -0.5) {
    const short = -left;
    return {
      ...{ ...o, end: have + short, take: [Math.max(held, have - cost), have + short], bad: true },
      parts: [...parts, { name: 'Short', v: short, at: have, tone: 'short' }],
      say: `This takes ${pounds(cost)}. ${some(cost - have) ? 'We are' : 'With what is promised we are'} ${pounds(short)} short`,
    };
  }
  const from = have - cost,
    least = Math.max(held, from - over);
  return {
    ...{ ...o, take: [from, have] },
    ...(unsure ? { perhaps: [least, from] } : {}),
    say: `This takes ${pounds(cost)}${unsure ? `, perhaps ${about(over)} more` : ''}, and leaves ${
      !unsure
        ? pounds(Math.max(0, left))
        : left > over
          ? `${pounds(left - over)} to ${pounds(left)}`
          : `${pounds(left)} at best`
    }`,
  };
}
function income(B, month, hope) {
  const b = taken(B, month);
  if (!hope) return b;
  const left = B.income - B.outgo - B.service - month + hope.v;
  return {
    ...{ ...b, hope: [B.income, B.income + hope.v], reach: Math.max(b.end, B.income + hope.v) },
    later: `${hope.who} hopes for ${pounds(hope.v)} from ${hope.when}, which leaves ${
      left < -0.5 ? `us ${pounds(-left)} short` : pounds(Math.max(0, left))
    }`,
  };
}
function taken(B, month) {
  const gone = B.outgo + B.service,
    free = B.income - gone,
    parts = row([
      { name: 'Wages and upkeep', v: B.outgo, tone: 'wages' },
      { name: 'Loans', v: B.service, tone: 'promised' },
      { name: 'Free', v: free, tone: 'free' },
    ]),
    o = { name: 'Income a month', all: B.income, whole: B.income, end: B.income, parts };
  if (!some(month))
    return free < -0.5
      ? {
          ...{ ...o, end: gone, over: B.income },
          parts: [...parts, { name: 'Short', v: -free, at: B.income, tone: 'short' }],
        }
      : o;
  if (free < -0.5)
    return {
      // More goes out than comes in already. The line runs on past what there is
      ...{ ...o, end: gone + month, take: [gone, gone + month], bad: true },
      parts: [...parts, { name: 'Short', v: -free, at: B.income, tone: 'short' }],
      over: B.income,
      say: `We are ${pounds(-free)} a month short. This makes it ${pounds(month - free)}`,
    };
  if (month > free + 0.5)
    return {
      ...{ ...o, end: gone + month, take: [gone, gone + month], bad: true },
      parts: [...parts, { name: 'Short', v: month - free, at: B.income, tone: 'short' }],
      say: `This takes ${pounds(month)}. We are ${pounds(month - free)} a month short`,
    };
  return {
    ...{ ...o, take: [B.income - month, B.income] },
    say: `This takes ${pounds(month)}, and leaves ${pounds(Math.max(0, free - month))}`,
  };
}
export const reckon = (B, { cost = 0, month = 0, lent = 0, more = 0, hope = null }) => [
  ...(some(cost) || some(lent) ? [money(B, cost, lent, more)] : []),
  // In the first month there is no account yet, and nothing to measure by
  ...((some(month) || some(hope?.v)) && B.income > 0 ? [income(B, month, some(hope?.v) ? hope : null)] : []),
];
export const purse = (w, take) => reckon(books(w), take);

export const RAISES = ['borrow', 'bond'];
// What a loan among the steps takes each month at first
export const eachMonth = (steps, rate) => {
  const a = steps.find(s => RAISES.includes(s.act))?.args;
  return a && rate ? a.amount / (a.months ?? 240) + (a.amount * rate) / 1200 : 0;
};
export function bars(w, p, q, who) {
  const args = q.args ?? p.args,
    steps = p.act === 'project' ? (args.steps ?? []) : [{ act: p.act, args }],
    // A salary costs nothing today, and something every month
    wages = !q.cost && q['a month'] != null,
    a = steps.find(s => RAISES.includes(s.act))?.args;
  return purse(w, {
    lent: q.raises ?? steps.filter(s => RAISES.includes(s.act)).reduce((s, x) => s + (x.args.amount || 0), 0),
    month: wages
      ? q['a month']
      : (q['a month at first'] ?? q['interest a month'] ?? (a ? eachMonth(steps, q.rate) : 0)),
    cost: wages || RAISES.includes(p.act) ? 0 : q.cost || (q.args ? 0 : p.cost) || 0,
    more: q.reckoned?.more ?? 0,
    hope: q.brings ? { v: q.brings, who, when: when(w.t + q.after) } : null,
  });
}

export const bar = (b, i) =>
  `<figure class="purse${b.bad ? ' lacks' : ''}${b.hope ? ' hoping' : ''}" data-purse="${i}"><figcaption><span>${esc(b.name)}</span> <b>${pounds(b.all)}</b></figcaption><p class="parts">${b.parts
    .map(p => `<span data-tone="${p.tone}">${esc(p.name)} <b>${pounds(p.v)}</b></span>`)
    .join(
      ' ',
    )}</p><canvas aria-hidden="true"></canvas>${b.say ? `<p class="take">${esc(b.say)}</p>` : ''}${b.later ? `<p class="take later"><i class="hope" aria-hidden="true"></i>${esc(b.later)}</p>` : ''}</figure>`;

// ---- Where each name stands
// L: [{ w: how wide, from, to: its part of the line }]. Each over its own part if there is room, else pushed along, in
// the same order. Null if they don't fit at all
export function abreast(L, W, gap) {
  const X = L.map(q => (q.w <= q.to - q.from ? q.from : (q.from + q.to - q.w) / 2));
  for (let i = 0; i < L.length; i++) X[i] = Math.max(X[i], i ? X[i - 1] + L[i - 1].w + gap : 0);
  for (let i = L.length - 1; i >= 0; i--) X[i] = Math.min(X[i], (i < L.length - 1 ? X[i + 1] - gap : W) - L[i].w);
  return X[0] < -0.5 ? null : X;
}
// A part too small to be seen is drawn as large as this, in pixels. Its name says how much it is
const LEAST = 3;
const scale = (b, W) => v => Math.max(0, Math.min(1, v / (b.reach ?? (b.end || 1)))) * (W - 2) + 1;
export function settle(root, B) {
  for (const f of root.querySelectorAll('.purse')) {
    const b = B[f.dataset.purse];
    if (!b) continue;
    const box = f.querySelector('.parts'),
      W = box.clientWidth,
      X = scale(b, W),
      S = [...box.children],
      em = parseFloat(getComputedStyle(box).fontSize),
      at = abreast(
        S.map((s, i) => ({ w: s.offsetWidth, from: X(b.parts[i].at), to: X(b.parts[i].at + b.parts[i].v) })),
        W,
        em * 0.8,
      );
    f.classList.toggle('loose', !at);
    if (at) S.forEach((s, i) => (s.style.left = at[i].toFixed(1) + 'px'));
    for (const t of f.querySelectorAll('.take')) {
      const about = t.matches('.later') ? b.hope : b.take,
        w = t.offsetWidth,
        mid = (X(about[0]) + X(about[1])) / 2;
      t.style.marginLeft = Math.max(0, Math.min(W - w, mid - w / 2)).toFixed(1) + 'px';
      // Too long for one line, it stands under the end that it is about
      t.style.textAlign = w > W - 4 && mid > W / 2 ? 'right' : '';
    }
  }
}

// ---- The line itself
const TONE = { promised: '125,112,88', wages: '201,176,131', free: '85,156,192', loan: '150,190,206' },
  BLUE = '47,112,146';
// Strokes across a box, as an engraver shades it
function strokes(x, [a, e], [t, b], col, step, wide) {
  x.save();
  x.beginPath();
  x.rect(a, t, e - a, b - t);
  x.clip();
  x.strokeStyle = col;
  x.lineWidth = wide;
  for (let u = a - (b - t) - step; u < e + step; u += step) {
    x.beginPath();
    x.moveTo(u, b + 1);
    x.lineTo(u + (b - t) + 2, t - 1);
    x.stroke();
  }
  x.restore();
}
function line(c, b, names, dpr, seed) {
  const W = c.clientWidth,
    H = c.clientHeight;
  if (!W || !H) return;
  c.width = Math.round(W * dpr);
  c.height = Math.round(H * dpr);
  const x = pen(c),
    r = dice('purse' + seed),
    X = scale(b, W),
    // Drawn for a height of 46: a little room for the leaders, the bar, the bracket. And 14 more for what is hoped for
    k = H / (b.hope ? 60 : 46),
    T = 6 * k,
    F = 34 * k,
    G = b.hope ? F + 14 * k : F, // from where on the bracket has room
    box = (a, e) => [
      [a, T],
      [e, T],
      [e, F],
      [a, F],
    ],
    // Nothing is so small that it can't be seen
    span = ([from, to]) => {
      const [a, e] = [X(from), X(to)];
      return e - a >= LEAST
        ? [a, e]
        : [Math.max(1, Math.min(a, W - 1 - LEAST)), Math.max(1 + LEAST, Math.min(W - 1, a + LEAST))];
    },
    rule = (p, q, wide = 0.9, col = INK) => {
      x.strokeStyle = col;
      cut(x, p, q, r, wide);
    };
  x.scale(dpr, dpr);
  x.lineCap = x.lineJoin = 'round';
  for (const p of b.parts) {
    const [a, e] = span([p.at, p.at + p.v]);
    if (TONE[p.tone]) wash(x, box(a, e), TONE[p.tone], r, dpr, p.tone === 'loan' ? 0.34 : 0.62);
  }
  const [ta, te] = span(b.take ?? [b.whole, b.whole]);
  if (!b.take) {
    // It takes nothing, and only brings
  } else if (b.brings) strokes(x, [ta, te], [T, F], `rgba(${BLUE},.55)`, 9 * k, 1);
  else {
    if (b.perhaps) strokes(x, span(b.perhaps), [T, F], `rgba(${BLUE},.95)`, 9 * k, 1.1);
    // Hatched in the blue: white between the strokes, so that it reads at any size
    const end = b.over ?? Math.min(b.take[1], b.whole),
      blue = b.over ? null : span([b.take[0], Math.max(b.take[0], end)]);
    if (blue && end > b.take[0]) {
      x.fillStyle = 'rgba(240,244,240,.86)';
      x.fillRect(blue[0], T, blue[1] - blue[0], F - T);
      strokes(x, blue, [T, F], `rgb(${BLUE})`, 7.4 * k, 3.5 * k);
    }
  }
  // What isn't there
  const gap = b.parts.find(p => p.tone === 'short');
  if (gap) {
    const to = X(b.end),
      from = X(b.whole);
    x.fillStyle = 'rgba(250,236,222,.8)';
    if (!b.over) x.fillRect(from, T, to - from, F - T);
    strokes(x, [from, to], [T, F], RED, 7.4 * k, 2 * k);
  }
  // The parts, parted
  for (const p of b.parts) {
    const [a, e] = span([p.at, p.at + p.v]),
      dash = p.tone === 'loan' || p.tone === 'short';
    if (dash) x.setLineDash([5, 3.5]);
    const col = p.tone === 'short' ? RED : INK;
    if (p.tone !== 'short' || !b.over) for (const v of [T, F]) rule([a, v], [e, v], 1, col);
    x.setLineDash([]);
    if (p.at > 0.5) rule([a, T], [a, F], 1, p.tone === 'short' ? RED : INK);
  }
  rule([1, T], [1, F]);
  if (b.over) for (const v of [T, F]) rule([X(b.over), v], [X(b.end), v], 1, RED);
  rule([X(b.end), T], [X(b.end), F], 1, b.end > b.whole ? RED : INK);
  // Where what there is stops
  const over = b.end > b.whole + 0.5;
  if (over || b.hope) rule([X(b.whole), T - 4 * k], [X(b.whole), G + (b.hope ? 0 : 3 * k)], 2.2, over ? RED : INK);
  // And what somebody hopes will be added to it one day: no wash, no line, only dots
  if (b.hope) {
    const [a, e] = [X(b.hope[0]), Math.max(X(b.hope[0]) + 4, X(b.hope[1]))];
    x.fillStyle = 'rgba(85,156,192,.2)';
    x.fillRect(a, F + 3 * k, e - a, 10 * k);
    x.strokeStyle = `rgb(${BLUE})`;
    x.lineWidth = 1.7;
    x.setLineDash([0.1, 3.6]);
    x.beginPath();
    x.moveTo(a, F + 3 * k);
    x.lineTo(e, F + 3 * k);
    x.lineTo(e, F + 13 * k);
    x.lineTo(a, F + 13 * k);
    x.stroke();
    x.setLineDash([]);
  }
  if (b.take && !b.brings) rule([ta, T], [ta, F]);
  // The bracket, never narrower than can be seen
  const mid = (ta + te) / 2,
    half = Math.max(4, (te - ta) / 2),
    a = Math.max(1, Math.min(mid - half, W - 1 - 2 * half)),
    e = a + 2 * half,
    col = b.bad ? RED : INK;
  for (const [p, q] of !b.take
    ? []
    : [
        [
          [a, G + 4 * k],
          [a, H - 2],
        ],
        [
          [a, H - 2],
          [e, H - 2],
        ],
        [
          [e, H - 2],
          [e, G + 4 * k],
        ],
      ])
    rule(p, q, 1.3, col);
  // A name that had to move away from its part is led back to it
  names?.forEach((n, i) => {
    const [a, e] = span([b.parts[i].at, b.parts[i].at + b.parts[i].v]);
    if (n[0] + 2 > e) rule([n[0] + 3, 0], [(a + e) / 2, T - 1], 0.8);
    else if (n[1] - 2 < a) rule([n[1] - 3, 0], [(a + e) / 2, T - 1], 0.8);
  });
}
export function draw(root, B, seed) {
  const dpr = Math.min(2, Math.max(1, devicePixelRatio || 1));
  for (const f of root.querySelectorAll('.purse')) {
    const b = B[f.dataset.purse];
    if (!b) continue;
    const names = f.classList.contains('loose')
      ? null
      : [...f.querySelectorAll('.parts span')].map(s => [s.offsetLeft, s.offsetLeft + s.offsetWidth]);
    line(f.querySelector('canvas'), b, names, dpr, seed + f.dataset.purse);
  }
}
