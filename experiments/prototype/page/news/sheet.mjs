// The newspaper as it is set: one issue of The Marrable Advertiser (trade/gazette.mjs has made it) as html, and laid
// out in three columns on as many pages as it needs.
//   html(w, issue, o)   o: { page, auto, first, last }. All of it in one heap, and not to be seen yet
//   lay(root, nth, page) into columns, by what is there to be seen: the height that it needs and no more, so that a
//   dull
//                       month is a smaller sheet. Page so many, or the one with the nth piece that leads somewhere.
//                       -> [that page, how many there are]
//   strip(root)         all of it on one long sheet of two columns, for beside the picture
//   front(w, issue, n)  the same, folded small
import { next } from '../../core/press.mjs';
import { leads, letters, title } from '../../trade/gazette.mjs';
import { halftone } from '../portraits/index.mjs';
import { dated, dateAt, esc, MONTHS, when } from '../words.mjs';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dayOf = ([y, m, d]) => `${DAYS[new Date(Date.UTC(y, m, d)).getUTCDay()]}, ${d} ${MONTHS[m]} ${y}`;
// The apostrophe of a printer. A word with a hyphen isn't broken at it: the ink couldn't follow
const set = s => esc(String(s).replace(/'/g, '’')).replace(/[^\s<>]+-[^\s<>]+/g, '<span class="whole">$&</span>'),
  // What leads somewhere is a button all over. Several places at once are shown together
  piece = (w, s, cls, head, rest) => {
    const go = s.buildings?.length > 1 || s.plots?.length > 1 ? 'several' : leads(s, w);
    return `<article class="${cls}"${go ? ' data-leads' : ''}>${go && head ? `<h3><button type="button" data-go="${esc(go)}"${go === 'several' ? ` data-plots="${esc([...(s.plots ?? []), ...(s.buildings ?? []).map(b => w.buildings[b]?.plot)].filter(Boolean).join())}"` : ''}>${head}</button></h3>` : head ? `<h3>${head}</h3>` : ''}${rest}</article>`;
  };
// 'Holm Weir, February.' before the first words of what isn't of the last month only
const dated_ = s =>
  (([at, month]) => `<span class="dated"><b>${set(at)}</b>, ${set(month)}.</span> `)(s.split(/, (?=\w+$)/));
const story = (w, s, cls) =>
  piece(
    w,
    s,
    `story ${cls} ${s.size}`,
    set(s.head),
    `${s.bank ? `<p class="bank">${set(s.bank)}</p>` : ''}${s.line ? `<p class="line">${set(s.line)}</p>` : ''}${s.person ? `<div class="chart face">${halftone(s.person, 'print')}</div>` : ''}<div class="text">${s.text.map((p, i) => `<p>${!i && s.dated ? dated_(s.dated) : ''}${set(p)}</p>`).join('')}</div>`,
  );
// A short line that leads somewhere stands in a paragraph with others
const inline = (w, e) => {
  const go = leads(e, w);
  // No button: a button never breaks its lines with those before it
  return go
    ? `<span class="in" role="link" tabindex="0" data-go="${esc(go)}">${set(e.text)}</span>`
    : `<span>${set(e.text)}</span>`;
};

export function html(w, q, { auto, first, last, now }) {
  const B = [];
  B.push(story(w, q.lead, 'lead'));
  if (q.works)
    B.push(
      `<article class="box works"><h3>Public works</h3><ul>${q.works.rows
        .map(r => {
          const go = leads(r, w),
            late = r.late ? ' <i>late</i>' : '',
            at = r.by
              ? `by ${dateAt(r.by).year > dateAt(q.t).year + 1 ? when(r.by, true) : MONTHS[dateAt(r.by).month]}${dateAt(r.by).year === dateAt(q.t).year + 1 && dateAt(r.by).month >= dateAt(q.t).month ? ` ${dateAt(r.by).year}` : ''}`
              : r.why;
          return `<li${go ? ' data-leads' : ''}>${go ? `<button type="button" data-go="${esc(go)}">` : '<span>'}${set(r.what)}${r.at ? `, ${set(r.at)}` : ''}${go ? '</button>' : '</span>'}<em>${set(at)}${late}</em><i class="bar" role="img" aria-label="${r.part}% done" style="--part:${r.part}%"></i></li>`;
        })
        .join('')}</ul>${q.works.more ? `<p class="more">and ${q.works.more} more</p>` : ''}</article>`,
    );
  B.push(...q.pieces.map(s => story(w, s, '')));
  // By places, for together they may be too long for what is left of any column
  q.small.forEach((s, n) =>
    B.push(
      `<article class="small${n ? ' on' : ''}"><h3>Town and country</h3><p>${s.place ? `<b>${set(s.place)}.</b> ` : ''}${s.items
        .map(
          (e, i) =>
            `${e.dated && e.dated !== s.items[i - 1]?.dated ? `<i>${e.dated.slice(0, 3)}.</i> ` : ''}${inline(w, e)}`,
        )
        .join(' ')}</p></article>`,
    ),
  );
  if (q.offices)
    B.push(
      `<article class="offices"><h3>From the Offices</h3><p>${q.offices.map(e => inline(w, e)).join(' ')}</p></article>`,
    );
  letters(q).forEach((l, n) =>
    B.push(
      `<article class="letter${n ? ' on' : ''}"><h3>To the Editor</h3><p>${inline(w, l)}</p><p class="by">${set(l.by)}</p></article>`,
    ),
  );
  B.push(
    `<article class="market"><h3>Markets</h3>${q.market.text ? `<p>${set(q.market.text)}</p>` : ''}<table><caption>At ${set(w.places[q.market.place]?.name ?? '')}, the ton</caption><tbody>${q.market.rows.map(([g, p, d]) => `<tr><th scope="row">${set(g)}</th><td>${set(p)}${d ? `, <i>${set(d)}</i>` : ''}</td></tr>`).join('')}</tbody></table></article>`,
  );
  for (const a of q.adverts ?? [])
    B.push(
      piece(
        w,
        a,
        // A house for sale is news. Hats and pills are there to fill the page
        `advert${/-sale$|^(partner|clearance)$/.test(a.kind) ? '' : ' spare'}`,
        set(a.head),
        `<p>${set(a.text)}</p>${a.price ? `<p class="price">${set(a.price)}</p>` : ''}`,
      ),
    );
  return `<div class="newspaper ${q.size}" data-paper="press:${q.t}.1~${now - q.t}"><button type="button" class="corner" data-news="away" title="Close (Esc)">Close</button>
    <header><h1>${set(title(w))}</h1><p class="dateline"><span>No. ${q.n}</span><span>${dayOf(q.day)}</span><span>One Penny</span></p></header>
    <div class="set">${B.join('')}</div>
    <footer><button type="button" role="checkbox" aria-checked="${auto}" class="byitself" data-news="auto"><i class="check">${auto ? '<svg viewBox="0 0 22 20"><path d="M2.5 10.5L7.5 16.5 19.5 2.5"/></svg>' : ''}</i>Open by itself</button><span class="leafing">${first ? '' : '<button type="button" class="link" data-news="earlier">Earlier</button>'}${last ? '' : '<button type="button" class="link" data-news="later">Later</button>'}<button type="button" class="link turn" data-news="turn" hidden>Turn over</button></span></footer></div>`;
}

// ---- Into columns. The lead stands at the head of the first, and across two if it matters much; the public works at
// the head of the last. If all of it goes on the front page, whatever comes next goes where there is the most room. If
// it
// doesn't, the front page is filled as a printer fills it, down one column and on at the head of the next, and what is
// left is turned over to. What goes on from the piece before it (.on) stays under it, or has its heading again
const div = (cls, L) => {
  const d = document.createElement('div');
  d.className = cls;
  d.append(...L);
  return d;
};
export function lay(root, nth, page) {
  const paper = root.querySelector('.newspaper'),
    heap = paper.querySelector('.set'),
    great = paper.classList.contains('great'),
    B = [...heap.children],
    css = getComputedStyle(paper),
    most = parseFloat(css.getPropertyValue('--most')) * 1,
    room = Math.max(260, root.clientHeight - (paper.offsetHeight - heap.offsetHeight) - most);
  const wide = heap.clientWidth,
    gap = parseFloat(css.fontSize) * 1.9,
    col = (wide - 2 * gap) / 3;
  heap.classList.add('measured');
  const tall = B.map((e, i) => {
    e.style.width = (i === 0 && great ? 2 * col + gap : col) + 'px';
    return e.getBoundingClientRect().height + gap * 0.62;
  });
  // In the order in which it was set, or else the longest pieces first, which leaves less over
  const usual = B.map((e, i) => i).slice(1),
    packed = [...usual].sort(
      (a, b) => B[b].classList.contains('works') - B[a].classList.contains('works') || tall[b] - tall[a],
    );
  const on = i => B[i]?.classList.contains('on'),
    again = parseFloat(css.fontSize) * 1.9, // what a heading takes
    begin = H => {
      const got = { pages: [[[], [], []]], free: [[H, H, H]], over: [] };
      if (great) got.over.push(0);
      else got.pages[0][0].push(0);
      got.free[0][0] -= tall[0];
      if (great) got.free[0][1] -= tall[0];
      return got;
    },
    works = B.findIndex(e => e.classList.contains('works')),
    // Does it go on under the piece before it, or at the head of the next column? There may be the box over it
    follows = (page, c, i, k = page[c].length) =>
      (k && !(k === 1 && page[c][0] === works) ? page[c][k - 1] : page[c - 1]?.at(-1)) === i - 1,
    // What it takes there: more if its heading has to be said again
    needs = (got, p, c, i) => tall[i] + (on(i) && !follows(got.pages[p], c, i) ? again : 0),
    put = (got, p, c, i) => {
      got.free[p][c] -= needs(got, p, c, i);
      got.pages[p][c].push(i);
    },
    fits = (got, p, c, i) => got.free[p][c] >= needs(got, p, c, i),
    // On page p where there is the most room, and if that isn't enough on the next
    level = (got, H, p, i) => {
      for (; ; p++) {
        if (!got.pages[p]) {
          got.pages.push([[], [], []]);
          got.free.push([H, H, H]);
        }
        const under = on(i) ? got.pages[p].findIndex(c => c.at(-1) === i - 1) : -1,
          free = got.free[p],
          c =
            B[i].classList.contains('works') && p === 0
              ? 2
              : under >= 0 && fits(got, p, under, i)
                ? under
                : free.indexOf(Math.max(...free));
        if (fits(got, p, c, i) || (p > 0 && !got.pages[p].some(c => c.length))) return put(got, p, c, i);
      }
    },
    done = got => {
      for (const p of got.pages) for (const c of p) c.sort((a, b) => a - b);
      return got;
    },
    fit = (H, order = usual) => {
      const got = begin(H);
      for (const i of order) level(got, H, 0, i);
      return done(got);
    },
    flow = H => {
      const got = begin(H),
        left = [];
      let now = 0; // the column that is being filled
      if (works > 0) put(got, 0, 2, works);
      for (const i of usual) {
        if (i === works) continue;
        // What has more to follow goes where the reading has got to. Anything else may fill a hole that was left
        const long = on(i) || on(i + 1),
          c =
            on(i) && left.includes(i - 1) ? -1 : [0, 1, 2].findIndex(c => c >= (long ? now : 0) && fits(got, 0, c, i));
        if (c < 0) left.push(i);
        else {
          put(got, 0, c, i);
          now = Math.max(now, c);
        }
      }
      for (const i of left) level(got, H, 1, i);
      return got;
    };
  // As low as it can be with everything on the front page; if that is higher than the window, more pages
  const sum = tall.reduce((a, b) => a + b, 0) + (great ? tall[0] : 0);
  let H = Math.min(room, Math.max(sum / 3, tall[0] * 1.02, 250)),
    got = fit(H);
  while (got.pages.length > 1 && H < room) {
    H = Math.min(room, H + 14);
    got = fit(H);
    if (got.pages.length > 1) got = ((q = fit(H, packed)) => (q.pages.length < 2 ? q : got))();
  }
  if (got.pages.length > 1) got = flow(room);
  // Nobody turns over for an advertisement. It is left out, as a printer does
  if (
    got.pages
      .slice(1)
      .flat(2)
      .every(i => B[i].classList.contains('spare'))
  )
    got.pages.length = 1;
  const there = nth == null ? -1 : B.findIndex(e => e.querySelector(`[data-nth="${nth}"]`)),
    has = got.pages.findIndex((p, i) => p.some(c => c.includes(there)) || (!i && got.over.includes(there)));
  const n = has >= 0 ? has : Math.min(page, got.pages.length - 1);
  for (const e of B) {
    e.style.width = '';
    e.remove();
  }
  heap.classList.remove('measured');
  const { pages, over } = got,
    cols = pages[n].map(L => L.map(i => B[i]));
  pages[n].forEach((L, c) =>
    L.forEach((i, k) => {
      if (on(i) && !follows(pages[n], c, i, k)) B[i].classList.replace('on', 'again');
    }),
  );
  heap.classList.toggle('second', n > 0);
  if (over.length && n === 0) {
    const left = div('across', [B[0], div('pair', [div('col', cols[0]), div('col', cols[1])])]);
    heap.append(left, div('col', cols[2]));
    heap.classList.add('wide');
  } else {
    heap.classList.remove('wide');
    heap.append(...cols.map(L => div('col', L)));
  }
  heap.style.minHeight = Math.round(Math.min(H, room)) + 'px';
  const t = paper.querySelector('.turn');
  t.hidden = got.pages.length < 2;
  t.textContent = n && n === got.pages.length - 1 ? 'Front page' : 'Turn over';
  if (n) paper.dataset.paper = paper.dataset.paper.replace(/\.\d~/, `.${n + 1}~`);
  return [n, got.pages.length];
}
// The same pieces, as wide as they are in the full page, two abreast and as long as it takes
export function strip(root) {
  const paper = root.querySelector('.newspaper'),
    heap = paper.querySelector('.set'),
    great = paper.classList.contains('great'),
    B = [...heap.children],
    gap = parseFloat(getComputedStyle(paper).fontSize) * 1.9,
    col = (heap.clientWidth - gap) / 2,
    cols = [[], []],
    down = [0, 0];
  heap.classList.add('measured');
  const tall = B.map((e, i) => {
    e.style.width = (i === 0 && great ? 2 * col + gap : col) + 'px';
    return e.getBoundingClientRect().height + gap * 0.62;
  });
  let c = 0;
  B.forEach((e, i) => {
    e.style.width = '';
    if (!i && great) return;
    // What goes on stays with what it belongs to, for here there is room
    if (!e.classList.contains('on')) c = !i ? 0 : down[0] <= down[1] ? 0 : 1;
    cols[c].push(e);
    down[c] += tall[i];
  });
  heap.classList.remove('measured');
  heap.classList.add('abreast');
  heap.replaceChildren(...(great ? [div('across', [B[0]])] : []), ...cols.map(L => div('col', L)));
  paper.dataset.paper += '.beside';
}

export const front = (w, q, { n, until, fresh }) =>
  `<button type="button" class="folded" data-news="open" data-paper="press:folded" title="Read the paper (J)"><span class="name">${set(title(w))}</span><span class="of">${q ? dated(dateAt(q.t)) : ''}${q && q.read == null ? ' <em class="fresh">New</em>' : ''}</span>${q ? `<span class="top">${set(q.lead.head)}</span>` : `<span class="top">Out in ${MONTHS[dateAt(next(w)).month]}</span>`}<span class="by">${n ? `${n} to answer${fresh ? `, ${fresh} new` : ''}. The first by ${MONTHS[dateAt(until).month]}` : 'Nothing to answer'}</span></button>`;
