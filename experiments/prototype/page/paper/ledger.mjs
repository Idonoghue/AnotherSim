// The Administration's cash book, open on the desk: the month's account on the right-hand page, and on the left a plate
// of the years so far and what we owe.
import { dice, canvas, tiles, sheet, pen, M, spill, thumb, turned, ear } from './stock.mjs';
import { outlook, plate, scale, BLUE, RED } from './playfair.mjs';
import { signed } from './cards.mjs';
import { dayRules } from '../cabinet/stocks.mjs';
import { dateAt, dated, esc, num, pounds, when, owner, shillings, sterling, US } from '../words.mjs';
export const ROW = 24;
const Cap = s => s[0].toUpperCase() + s.slice(1);

// Bonds were taken up in two parts, here and Outside, and fall due as one
const held = L =>
  L.filter(l => !l.bond || l.bond === l.id).map(l =>
    l.bond ? { ...l, left: L.filter(o => o.bond === l.bond).reduce((s, o) => s + o.left, 0) } : l,
  );
// How much can stand on the two pages before it runs under the instruments of the desk: entries on the right, loans on
// the left. Measured in the window at hand; at 1280 x 720 it is 9 and 4
// Where the right page's last line would end if there were no entries at all. In a large window the book lies lower
const last = () => (innerWidth >= 1700 ? 419 : 373);
function room() {
  // Read without a window, as tools/golden/player.mjs does: everything has room
  if (typeof getComputedStyle === 'undefined') return { entries: Infinity, loans: Infinity };
  const at = s => document.querySelector(s)?.offsetTop ?? 0,
    desk = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk')) || 90,
    edge = innerHeight - desk + Math.min(at('#almanac'), at('#sundial'), at('#north'));
  return {
    entries: Math.max(6, Math.floor((edge - last()) / ROW)),
    loans: Math.max(4, Math.floor((edge - last() - 127) / ROW)),
  };
}
// The smallest entries of a page together as one, as many as it takes. What they were is said when it is pointed at
function short(got, gave, most) {
  const sides = [got, gave],
    all = sides.flat().sort((a, b) => a[1] - b[1]),
    away = new Set(),
    fold = L => {
      const small = L.filter(e => away.has(e));
      return small.length < 2 ? L.map(e => [...e]) : [...L.filter(e => !away.has(e)), ['Other', sum(small), small]];
    };
  while (sides.reduce((n, L) => n + fold(L).length, 0) > most && away.size < all.length) away.add(all[away.size]);
  return sides.map(fold);
}
const sum = L => L.reduce((s, x) => s + x[1], 0);
// d: { got, gave, loans, owed, cash, acts }: what desk.mjs worked out. The same words and figures as the plain sheet.
export function money(desk, d) {
  const w = desk.w,
    E = w.econ,
    fits = room(),
    [got, gave] = short(d.got, d.gave, fits.entries),
    rows = L =>
      L.map(
        ([k, x, of]) =>
          `<tr${of ? ` title="${esc(of.map(([k, x]) => `${Cap(k)} ${pounds(x)}`).join(', '))}"` : ''}><td>${esc(Cap(k))}</td><td>${pounds(x)}</td></tr>`,
      ).join(''),
    // A figure that is ours to set has the way to it on its own line
    ours = (name, v, press, what) =>
      `<tr><td>${name} <button class="do" data-press="${press}" aria-label="${what}">Set</button></td><td>${v}</td></tr>`,
    // The chart gives way to the loans if there are many
    less = desk.q ? 0 : Math.min(6, Math.max(0, held(d.loans).length - fits.loans)) * ROW,
    net = sum(d.got) - sum(d.gave),
    H = (E.history || []).filter(h => h.got != null).slice(-120),
    any = d.got.length || d.gave.length,
    // Bonds are in many hands, and nobody takes the money before the day
    lender = l =>
      l.due
        ? `Bonds, ${when(l.due, true)}`
        : l.from === 'pool'
          ? 'Savings bank'
          : l.from === 'outside'
            ? 'Lenders Outside'
            : esc(owner(w, l.from)),
    face = desk.seesAhead ? desk.face : 'money',
    way = (k, t) =>
      `<button type="button" role="radio" aria-checked="${face === k}" class="choice${face === k ? ' on' : ''}" data-press="face" data-face="${k}">${t}</button>`;
  const left = desk.q
    ? `<div class="order" data-paper="order:${desk.q.act}">${signed(desk.form())}</div>`
    : `<h3>Loans</h3>${
        d.loans.length
          ? `<table class="loans"><thead><tr><th>Lent by</th><th>At</th><th>A month</th><th>Owed</th><th></th></tr></thead><tbody>${held(
              d.loans,
            )
              .map(
                l =>
                  `<tr><td>${lender(l)}</td><td>${+l.rate.toFixed(1)}%</td><td>${pounds(l.each + (l.left * l.rate) / 1200)}</td><td>${pounds(l.left)}</td><td>${l.due && w.t < l.due ? '' : `<button class="do" data-repay="${esc(l.id)}">Repay</button>`}${!l.due && ['outside', 'pool'].includes(l.from) && desk.can('renegotiate') ? `<button class="do" data-anew="${esc(l.id)}">New terms</button>` : ''}</td></tr>`,
              )
              .join('')}</tbody></table>`
          : '<p class="line">None.</p>'
      }<div class="dos"><button class="do" data-press="outside">Borrow Outside</button><button class="do" data-press="pool">Borrow at the bank</button>${desk.can('bond') ? '<button class="do" data-press="bond">Issue bonds</button>' : ''}</div>`;
  return `<div class="book" data-paper="book:${esc(w.seed ?? 1)}">
    <section class="page l" aria-label="The years so far, and loans"${less ? ` style="--less:${less}px"` : ''}>${H.length > 5 ? `<figure class="plate" data-paper="plate:${face}" data-chart tabindex="0" aria-label="${face === 'hand' ? 'Money in hand, and as Finance foresees it' : 'Money in and out'}, month by month. Left and right arrows read each month."></figure><p class="read" role="status" data-read data-paper="strip:money"></p>${desk.seesAhead ? `<p class="faces" role="radiogroup" aria-label="What the chart shows">${way('money', 'In and out')}${way('hand', 'In hand, and ahead')}</p>` : ''}` : `<h2>Money</h2><p class="line">Drawn after six months.</p>`}${left}</section>
    <section class="page r" aria-label="Last month's account"><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button><h2>Cash Account</h2><p class="sub">${any ? `for ${when(Math.max(0, w.t - 1))}` : ''}</p>
    ${any ? `<h3>In</h3><table>${rows(got)}<tr class="sum"><td>Total</td><td>${pounds(sum(d.got))}</td></tr></table><h3>Out</h3><table>${rows(gave)}<tr class="sum"><td>Total</td><td>${pounds(sum(d.gave))}</td></tr></table><table class="net"><tr class="${net < 0 ? 'bad' : ''}"><td>${net < 0 ? 'Against us' : 'In our favour'}</td><td>${pounds(Math.abs(net))}</td></tr></table>` : '<p class="line">No account yet.</p>'}
    <table class="stand"><tr><td>In hand</td><td>${pounds(d.cash)}</td></tr><tr><td>Owed</td><td>${pounds(d.owed)}</td></tr></table>
    <table class="stand">${ours('Rates, in the pound', shillings(E.rates || 0), 'rates', 'Set the rates')}${ours('Roads, a month', pounds(E.budget?.roads || 0), 'roads', 'Set what is spent on roads')}${E.market ? ours('A pitch in the market, a month', sterling(E.market.due), 'dues', 'Set the market dues') : ''}</table></section></div>`;
}

// The book itself: cloth boards with leather corners, the leaves under the open ones, two pages bowing into the gutter,
// and the ruling
export function book(seed, w, h, dpr) {
  const t = tiles(),
    r = dice('book' + seed),
    c = canvas((w + M * 2) * dpr, (h + M * 2) * dpr),
    x = pen(c);
  x.scale(dpr, dpr);
  x.translate(M, M);
  const pat = (tile, k) => {
      const p = x.createPattern(tile, 'repeat');
      p.setTransform(new DOMMatrix().translateSelf(r() * 400, r() * 400).scaleSelf(k, k));
      return p;
    },
    g = 15,
    mid = w / 2;
  const board = () => {
    x.beginPath();
    x.roundRect(0, 0, w, h, 7);
  };
  x.save();
  x.fillStyle = '#23352c';
  for (const [b, oy, a] of [
    [4, 2, 0.6],
    [18, 8, 0.42],
    [42, 20, 0.42],
  ]) {
    x.shadowColor = `rgba(12,9,4,${a})`;
    x.shadowBlur = b * dpr;
    x.shadowOffsetX = oy * 0.4 * dpr;
    x.shadowOffsetY = oy * dpr;
    board();
    x.fill();
  }
  x.restore();
  x.save();
  board();
  x.clip();
  const cloth = x.createLinearGradient(0, 0, w, h);
  cloth.addColorStop(0, '#3a5346');
  cloth.addColorStop(1, '#22342b');
  x.fillStyle = cloth;
  x.fillRect(0, 0, w, h);
  x.globalAlpha = 0.5;
  for (let i = 0; i < w + h; i += 2.2) {
    x.strokeStyle = i % 4.4 < 2.2 ? 'rgba(12,22,16,.5)' : 'rgba(150,175,150,.16)';
    x.lineWidth = 0.8;
    if (i < h) {
      x.beginPath();
      x.moveTo(0, i);
      x.lineTo(w, i);
      x.stroke();
    }
    if (i < w) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i, h);
      x.stroke();
    }
  }
  x.globalAlpha = 1;
  for (const [X, Y, sx, sy] of [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [0, h, 1, -1],
    [w, h, -1, -1],
  ]) {
    x.beginPath();
    x.moveTo(X, Y);
    x.lineTo(X + 74 * sx, Y);
    x.lineTo(X, Y + 74 * sy);
    x.closePath();
    const q = x.createLinearGradient(X, Y, X + 40 * sx, Y + 40 * sy);
    q.addColorStop(0, '#7e3a26');
    q.addColorStop(1, '#5c2618');
    x.fillStyle = q;
    x.fill();
    x.strokeStyle = 'rgba(212,170,92,.65)';
    x.lineWidth = 0.9;
    x.beginPath();
    x.moveTo(X + 70 * sx, Y);
    x.lineTo(X, Y + 70 * sy);
    x.stroke();
  }
  x.fillStyle = '#54231a';
  x.fillRect(mid - 24, 0, 48, h);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat(t.tooth, 1.6);
  x.fillRect(0, 0, w, h);
  x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'source-over';
  x.strokeStyle = 'rgba(255,240,205,.28)';
  x.lineWidth = 1.2;
  x.beginPath();
  x.roundRect(0.8, 0.8, w - 1.6, h - 1.6, 6);
  x.stroke();
  x.restore();
  // Leaves: each a hair shorter than the one beneath
  const bow = 5,
    leaf = (s, k) => {
      const o = s < 0 ? g + k : w - g - k,
        top = g - 3 + k * 0.32,
        low = h - g + 3 - k * 0.5,
        m = mid + s * 0.5;
      x.beginPath();
      x.moveTo(o, top + 1);
      x.bezierCurveTo(o - s * 200, top - 1, m + s * 90, top - 4, m, top + bow);
      x.lineTo(m, low - bow * 0.4 + 3);
      x.bezierCurveTo(m + s * 90, low - 5, o - s * 200, low - 1, o, low);
      x.closePath();
    };
  for (const s of [-1, 1])
    for (let k = -7; k < 0; k++) {
      leaf(s, k * (1 + r() * 0.16));
      x.fillStyle = k % 2 ? '#d9c8a0' : '#efe3c4';
      x.fill();
      x.strokeStyle = 'rgba(80,56,24,.55)';
      x.lineWidth = 0.6;
      x.stroke();
    }
  for (const s of [-1, 1]) {
    const dog =
      s > 0
        ? turned({ w: w - g, h: h - g, seed: 'book' + seed, dog: { at: 'tr', size: 50 } }).map(q => ({
            ...q,
            c: [q.c[0], g - 3],
            a: [q.a[0], g - 3],
            b: [q.b[0], q.b[1] + g - 3],
          }))[0]
        : null;
    x.save();
    if (dog) {
      x.beginPath();
      x.moveTo(mid - 40, -40);
      x.lineTo(dog.a[0] - 43, dog.a[1] - 43);
      x.lineTo(dog.b[0] + 43, dog.b[1] + 43);
      x.lineTo(w + 43, h + 40);
      x.lineTo(mid - 40, h + 40);
      x.closePath();
      x.clip();
    }
    x.save();
    x.shadowColor = 'rgba(30,20,6,.4)';
    x.shadowBlur = 3 * dpr;
    leaf(s, 0);
    x.fillStyle = '#faf2de';
    x.fill();
    x.restore();
    x.save();
    leaf(s, 0);
    x.clip();
    const a = s < 0 ? 0 : mid,
      W = mid;
    x.globalCompositeOperation = 'multiply';
    for (const [tile, k, al] of [
      [t.tone, 1.7, 1],
      [t.tooth, 1 / dpr, 1],
      [t.tooth, 1.6, 0.5],
      [t.rag, 0.8, 0.18],
    ]) {
      x.globalAlpha = al;
      x.fillStyle = pat(tile, k);
      x.fillRect(a, 0, W, h);
    }
    x.globalAlpha = 1;
    const edge = x.createLinearGradient(s < 0 ? 0 : w, 0, s < 0 ? 95 : w - 95, 0);
    edge.addColorStop(0, 'rgba(128,84,32,.26)');
    edge.addColorStop(0.35, 'rgba(128,84,32,.05)');
    edge.addColorStop(1, 'rgba(128,84,32,0)');
    x.fillStyle = edge;
    x.fillRect(a, 0, W, h);
    for (const [y0, y1] of [
      [g - 4, 60],
      [h - g + 4, h - 70],
    ]) {
      const e = x.createLinearGradient(0, y0, 0, y1);
      e.addColorStop(0, 'rgba(128,84,32,.15)');
      e.addColorStop(1, 'rgba(128,84,32,0)');
      x.fillStyle = e;
      x.fillRect(a, 0, W, h);
    }
    // Ruling, printed in feint blue, with the money columns in red. It sinks towards the gutter with the page
    x.globalCompositeOperation = 'source-over';
    const top = g + ROW * 3 + 8,
      dip = u => 3.2 * Math.exp(-Math.abs(u - mid) / 26);
    x.lineWidth = 0.8;
    for (let y = top; y < h - g - 8; y += ROW) {
      x.strokeStyle = `rgba(70,104,150,${0.36 + r() * 0.1})`;
      x.beginPath();
      for (let u = a; u <= a + W; u += 7) x.lineTo(u, y + dip(u));
      x.stroke();
    }
    x.strokeStyle = 'rgba(176,52,42,.62)';
    x.lineWidth = 0.9;
    const v = u => {
      x.beginPath();
      x.moveTo(u, g - 2);
      x.lineTo(u + (r() - 0.5), h - g + 2);
      x.stroke();
    };
    if (String(seed).startsWith('day')) dayRules(v, { g, mid, w, left: s < 0 });
    else if (s > 0) {
      v(w - g - 116);
      v(w - g - 113.2);
      v(w - g - 26);
      v(mid + 58);
    } else {
      v(g + 30);
      v(g + 32.8);
    }
    x.strokeStyle = 'rgba(176,52,42,.62)';
    for (const y of [top - 3, top]) {
      x.beginPath();
      for (let u = a; u <= a + W; u += 7) x.lineTo(u, y + dip(u));
      x.stroke();
    }
    // The page falls away into the binding, after swelling to catch the light
    const G = x.createLinearGradient(mid, 0, mid + s * 230, 0);
    G.addColorStop(0, 'rgba(38,24,8,.72)');
    G.addColorStop(0.035, 'rgba(48,30,10,.46)');
    G.addColorStop(0.12, 'rgba(66,44,18,.2)');
    G.addColorStop(0.3, 'rgba(90,64,30,.04)');
    G.addColorStop(0.5, 'rgba(255,253,240,.13)');
    G.addColorStop(0.75, 'rgba(255,253,240,.05)');
    G.addColorStop(1, 'rgba(255,253,240,0)');
    x.fillStyle = G;
    x.fillRect(a, 0, W, h);
    if (s < 0) {
      const q = x.createLinearGradient(0, 0, 200, 0);
      q.addColorStop(0, 'rgba(50,34,12,.0)');
      q.addColorStop(1, 'rgba(50,34,12,0)');
    }
    x.restore();
    x.restore();
    if (dog)
      ear(x, dog, [[mid, g], [dog.a[0], g - 3], dog.b, [w - g, h - g], [mid, h - g]], { core: '#f3ead2' }, r, t, dpr);
  }
  x.globalCompositeOperation = 'multiply';
  const put = (img, X, Y, a = 1, turn = 0) => {
    x.save();
    x.globalAlpha = a;
    x.translate(X, Y);
    x.rotate(turn);
    x.drawImage(img, -img.width / 2, -img.height / 2);
    x.restore();
  };
  put(thumb('b1' + seed, 24, [70, 48, 24], 1.1), w - 36, h * 0.8, 1, 0.7);
  put(thumb('b2' + seed, 24, [70, 48, 24], 0.9), w - 48, h * 0.86, 1, 0.4);
  put(spill('b' + seed, 7, { col: [34, 38, 70], dark: 2.2 }), w * 0.5 + 86, h - 28);
  put(spill('c' + seed, 2.6, { col: [34, 38, 70], dark: 2.6 }), w * 0.5 + 101, h - 20);
  x.globalCompositeOperation = 'source-over';
  // A ribbon to keep the place
  x.save();
  x.shadowColor = 'rgba(30,14,6,.5)';
  x.shadowBlur = 4 * dpr;
  x.shadowOffsetX = 2 * dpr;
  x.shadowOffsetY = 2 * dpr;
  const rx = mid + 9,
    R = x.createLinearGradient(rx - 5, 0, rx + 7, 0);
  R.addColorStop(0, '#4f1613');
  R.addColorStop(0.4, '#8a2c26');
  R.addColorStop(0.6, '#7d2721');
  R.addColorStop(1, '#561814');
  x.fillStyle = R;
  x.beginPath();
  x.moveTo(rx - 6, g + 2);
  x.bezierCurveTo(rx - 3, h * 0.3, rx + 3, h * 0.6, rx - 2, h + 13);
  x.lineTo(rx + 3, h + 8);
  x.lineTo(rx + 7, h + 14);
  x.bezierCurveTo(rx + 13, h * 0.6, rx + 6, h * 0.3, rx, g + 2);
  x.closePath();
  x.fill();
  x.shadowColor = 'transparent';
  x.clip();
  x.strokeStyle = 'rgba(255,190,170,.13)';
  x.lineWidth = 0.7;
  for (let y = 0; y < h + 14; y += 1.9) {
    x.beginPath();
    x.moveTo(rx - 12, y);
    x.lineTo(rx + 14, y + 0.5);
    x.stroke();
  }
  x.restore();
  return { under: c, over: null, w, h };
}

// The plate, printed from copper: its sheet, the dent the copper left, and the chart
const YEARS = r => (r.length > 23 ? `${r[0].year} to ${r.at(-1).year}` : `to ${dated(r.at(-1))}`),
  pound = v => (v < 0 ? '−' : '') + '£' + num(Math.abs(v));
// What each plate shows. a and b are its two lines; the balance is in favour while a is over b
export const PLATES = {
  money: {
    rows: w =>
      w.econ.history
        .filter(q => q.got != null)
        .slice(-120)
        .map(q => ({ t: q.t, a: q.got, b: q.gave })),
    title: r => ['MONEY IN &amp; OUT', 'of the Administration', YEARS(r)],
    inText: 'In',
    outText: 'Out',
    favour: ['BALANCE in', 'our FAVOUR'],
    against: ['BALANCE', 'AGAINST us'],
    apart: 'Without loans, land or building.',
    money: pound,
    read: ['In', 'Out', 'In our favour', 'Against us'],
    show: pounds,
  },
  works: {
    rows: (w, id) => {
      const f = w.firms[id] || w.firms[w.buildings[id]?.firm];
      return (f?.books || []).slice(-60).map(q => {
        const a = q.sales ?? q.price * q.out;
        return { t: q.t, a: Math.round(a), b: Math.round(a - q.profit) };
      });
    },
    title: r => ['PROFIT &amp; LOSS', 'month by month', YEARS(r)],
    inText: 'Sales',
    outText: 'Costs',
    favour: ['PROFIT'],
    against: ['LOSS'],
    apart: '',
    money: pound,
    read: ['Sales', 'Costs', 'Profit', 'Loss'],
    show: pounds,
  },
  people: {
    rows: (w, id) =>
      w.econ.history
        .slice(-120)
        .map(q => ({ t: q.t, h: q.places?.[id] }))
        .filter(q => q.h)
        .map(({ t, h }) => ({ t, a: h.jobs, b: h.jobs + h.idle })),
    title: r => ['PAID WORK', 'wanted, and found', YEARS(r)],
    inText: 'Have paid work',
    outText: 'Want paid work',
    favour: ['MORE WORK'],
    against: ['WITHOUT WORK'],
    apart: '',
    money: v => num(v),
    read: ['Have it', 'Want it', 'To spare', 'Without'],
    show: num,
  },
};
export const plateRows = (w, id = 'money') => {
  const [k, ...r] = id.split('.');
  return PLATES[k].rows(w, r.join('.')).map(q => ({ ...q, ...dateAt(q.t) }));
};
export function plateStock({ rows, what = 'money', hand, plain }, W, h, dpr) {
  const K = PLATES[what] ?? {},
    { rows: _, title, read, show, ...o } = K,
    P = hand
      ? outlook(
          {
            ...{ ...hand, w: W - 24, h: h - 24, at: t => hand.when[t], money: pound, paper: '#f5edd8' },
            title: !plain && ['IN HAND', hand.ahead.length ? 'and as Finance foresees it' : 'of the Administration'],
          },
          dpr,
        )
      : plate(
          { ...o, w: W - 24, h: h - 24, rows, when: dated, paper: '#f5edd8', small: W < 420, title: title(rows) },
          dpr,
        );
  const s = sheet(
    {
      w: W,
      h,
      seed: 'plate-money',
      base: '#f6eed9',
      edges: { all: 'worn' },
      tan: 0.6,
      crumple: 0.22,
      fox: 0.45,
      laid: 0.4,
      turn: -0.7,
      shadow: 0.4,
      dog: { at: 'br', size: 21 },
      print: x => {
        x.lineWidth = 1.2;
        x.strokeStyle = 'rgba(70,48,20,.3)';
        x.strokeRect(5.5, 5.5, W - 11, h - 11);
        x.strokeStyle = 'rgba(255,253,242,.75)';
        x.strokeRect(6.7, 6.7, W - 13.4, h - 13.4);
        x.fillStyle = 'rgba(96,70,34,.035)';
        x.fillRect(6, 6, W - 12, h - 12);
        x.drawImage(P.canvas, 12, 12, W - 24, h - 24);
        x.drawImage(P.ink, 0, 0, W, h);
      },
    },
    dpr,
  );
  return { ...s, chart: { svg: P.svg, box: P.box, what }, rows };
}
// A hairline over the plate, by pointer or by arrow keys, and the month's figures written out under it
export function readChart(fig, s) {
  const K = s.hand ? null : PLATES[s.chart.what],
    P = scale(s.chart.box),
    rows = s.hand ? handRows(s.hand, s.chart.box) : s.rows,
    out = fig.parentElement.querySelector('[data-read]'),
    g = fig.querySelector('.pf-at');
  const home = s.hand ? rows.findLastIndex(q => q.v != null) : rows.length - 1;
  let at = home;
  const show = (i, lit) => {
    at = i;
    if (s.hand) return showHand(out, g, P, rows, i, lit);
    const q = rows[i],
      d = q.a - q.b,
      x = P.x(i);
    g.style.display = lit ? 'inline' : 'none';
    g.firstChild.setAttribute('x1', x);
    g.firstChild.setAttribute('x2', x);
    g.children[1].setAttribute('cx', x);
    g.children[1].setAttribute('cy', P.y(q.a));
    g.children[2].setAttribute('cx', x);
    g.children[2].setAttribute('cy', P.y(q.b));
    out.innerHTML = `<time>${when(q.t)}</time><span><i style="background:${BLUE}"></i>${K.read[0]} <b>${K.show(q.a)}</b></span><span><i style="background:${RED}"></i>${K.read[1]} <b>${K.show(q.b)}</b></span><span class="${d < 0 ? 'bad' : ''}">${d < 0 ? K.read[3] : K.read[2]} <b>${K.show(Math.abs(d))}</b></span>`;
  };
  show(at, false);
  fig.onpointermove = e => show(P.at(e.clientX - fig.getBoundingClientRect().left - 12), true);
  fig.onpointerleave = () => show(home, false);
  fig.onfocus = () => {
    if (fig.matches(':focus-visible')) show(at, true);
  };
  fig.onblur = () => show(home, false);
  fig.onkeydown = e => {
    const k = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: rows.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    show(Math.max(0, Math.min(rows.length - 1, k)), true);
  };
}
// Month by month: what was in hand, or between what it is expected to be. A month that falls due is told with it
function handRows({ past, ahead, said, dates }, { t0, n }) {
  const A = ahead.length
    ? [{ t: past.at(-1).t, lo: past.at(-1).v, mid: past.at(-1).v, hi: past.at(-1).v }, ...ahead]
    : [];
  return Array.from({ length: n }, (_, i) => {
    const t = t0 + i,
      k = A.findIndex(q => q.t >= t),
      q = { t, ...past.find(p => p.t === t), said: said.find(s => s.t === t), due: dates.filter(d => d.t === t) };
    if (q.v != null || k < 1) return q;
    const [a, b] = [A[k - 1], A[k]],
      u = (t - a.t) / (b.t - a.t || 1);
    for (const f of ['lo', 'mid', 'hi']) q[f] = a[f] + (b[f] - a[f]) * u;
    return q;
  });
}
const DUE = { bonds: 'Bonds to repay', loan: 'A loan paid off', work: 'Work paid for', agreement: 'An agreement ends' };
function showHand(out, g, P, rows, i, lit) {
  const q = rows[i],
    x = P.x(i),
    v = q.v ?? q.mid,
    near = x => pounds(Math.round(x / 50) * 50),
    due = q.due?.[0];
  g.style.display = lit && v != null ? 'inline' : 'none';
  g.firstChild.setAttribute('x1', x);
  g.firstChild.setAttribute('x2', x);
  for (const c of [g.children[1], g.children[2]]) {
    c.setAttribute('cx', x);
    c.setAttribute('cy', P.y(v ?? 0));
  }
  out.innerHTML = `<time>${when(q.t)}</time>${
    q.v != null
      ? `<span><i style="background:${BLUE}"></i>In hand <b>${pounds(q.v)}</b></span>${q.said ? `<span>Foreseen <b>${near(q.said.mid)}</b></span>${Math.abs(q.said.since) > 50 ? `<span>Our doing since <b>${q.said.since < 0 ? '−' : '+'}${near(Math.abs(q.said.since))}</b></span>` : ''}` : ''}`
      : q.mid != null
        ? `<span class="${q.lo < 0 ? 'bad' : ''}">${near(q.lo)} to ${near(q.hi)}</span><span>Likeliest <b>${near(q.mid)}</b></span>`
        : ''
  }${due ? `<span class="${due.what === 'bonds' ? 'bad' : ''}">${DUE[due.what] ?? ''} <b>${due.what === 'agreement' ? '' : pounds(due.amount)}</b></span>` : ''}`;
}
export const orderStock = (seed, w, h) => ({
  w,
  h,
  seed,
  base: '#f0dcc0',
  edges: { all: 'cut', t: 'torn' },
  tan: 0.4,
  crumple: 0.35,
  rag: 0.3,
  turn: 0.6,
  shadow: 0.8,
  print: (x, a, b) => {
    x.strokeStyle = 'rgba(120,52,38,.7)';
    x.lineWidth = 1.3;
    x.strokeRect(9, 12, a - 18, b - 21);
    x.lineWidth = 0.5;
    x.strokeRect(12, 15, a - 24, b - 27);
  },
});
export { US };
