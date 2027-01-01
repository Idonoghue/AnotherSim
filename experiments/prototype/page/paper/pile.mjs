// What still wants something, at the left of the picture: a slip for every letter that waits for an answer, with its
// date, and under them the notices nobody has read yet, the latest whole on top and the heads of the last few above it.
// Whatever is answered, lapsed or read goes to the file in the drawer of letters (index.mjs, inbox). A notice counts as
// read once it is pressed, or once it has lain open to be read for as long as reading takes: then it goes when the
// month turns, so that nothing moves in a pause.
import { dateAt, esc, when, MONTHS } from '../words.mjs';
import { unread, seen } from '../../trade/gazette.mjs';
import { nameOf } from '../../trade/books.mjs';
import { subject } from '../../trade/letters.mjs';
import { cap, few } from '../../trade/facts.mjs';
import { slip } from '../cabinet/index.mjs';
import { callers, want } from '../cabinet/caller.mjs';
const FRESH = ' <em class="fresh">New</em>',
  HEADS = 3;
let shown = [],
  spread = false,
  month = -1,
  moved = 0;
const looked = new Map(),
  key = e => e.from || e;
export const isNew = l => l.read == null && !l.desk,
  by = l => `Answer by ${MONTHS[dateAt(l.until).month]}`;

// line(e, more): one notice as main.mjs writes it
export function pile(w, line) {
  if (w.t !== month) {
    for (const e of unread(w)) if (enough(e)) seen(w, e);
    month = w.t;
  }
  const wants = (w.trade?.letters || []).filter(l => l.state === 'open'),
    L = unread(w),
    M = spread ? L.slice(-40).reverse() : L.slice(-HEADS - 1),
    last = M.length - 1;
  if (!L.length) spread = false;
  const letter = l =>
    `<li class="want" data-paper="memo:want.${esc(l.id)}"><button data-go="letter:${esc(l.id)}"><time>${when(l.t, true)}${isNew(l) ? FRESH : ''}</time>${esc(subject(w, l))}<span class="by">${by(l)}</span></button></li>`;
  const waits = slip(w); // of the departments' papers the first, and how many lie under it
  const name = spread ? 'Gather up' : 'All the notices',
    kind = e => (e.slip ? 'memo' : 'cutting'),
    id = (e, i) => `${e.t}.${spread ? 's' : i === last ? 'p' : 'h'}${i}.${e.text.length}`;
  const head = e => {
    const b = e.bargain && w.trade?.bargains.find(b => b.id === e.bargain);
    return e.head || (b ? nameOf(w, b.to) : opening(e.text));
  };
  const opening = t => {
    if (t.length < 30) return t;
    const cut = t.slice(0, 28);
    return cut.slice(0, cut.lastIndexOf(' ')) + '…';
  }; // a notice without a heading goes by its first words
  shown = M.map((e, i) => (spread || i === last ? e : null));
  const called = callers(w);
  return `${wants.length || called.length || waits ? `<ol class="wants" aria-label="To answer">${wants.map(letter).join('')}${called.map(c => want(w, c)).join('')}${waits}</ol>` : ''}${L.length ? `<div class="cuttings">${L.length > 1 ? `<button class="clip" data-do="allnews" data-paper="clip:x" title="${name}" aria-label="${name}" aria-expanded="${spread}"></button>` : ''}<ol aria-label="Notices">${M.map((e, i) => `<li data-paper="${kind(e)}:${id(e, i)}" data-n="${i}">${spread || i === last ? line(e, FRESH) : `<button data-do="allnews" title="${name}"><time>${when(e.t, true)}${FRESH}</time><b class="head">${esc(head(e))}</b></button>`}</li>`).join('')}</ol></div>` : ''}`;
}
// Spread out, or gathered up again: what lay open has been read
export function turn(w) {
  if (spread) for (const e of shown) if (e && looked.has(key(e))) seen(w, e);
  spread = !spread;
} // not what was never scrolled to
// Pressed: it is read. Says where it leads
export function press(w, li) {
  const e = shown[+li.dataset.n];
  if (e) seen(w, e);
  return e;
}

// ---- Reading ----
const need = e => 1500 + 230 * e.text.split(/\s+/).length + (e.rows?.length || 0) * 700,
  enough = e => (looked.get(key(e)) || 0) >= need(e);
if (typeof document !== 'undefined') {
  const STEP = 400;
  for (const k of ['pointermove', 'pointerdown', 'keydown', 'wheel'])
    addEventListener(
      k,
      () => {
        moved = performance.now();
      },
      { passive: true, capture: true },
    );
  setInterval(() => {
    if (document.hidden || performance.now() - moved > 45000) return;
    const box = document.querySelector('#news');
    if (!box?.offsetHeight) return;
    const H = innerHeight - 90;
    for (const li of box.querySelectorAll('[data-n]')) {
      const e = shown[+li.dataset.n];
      if (!e) continue;
      const b = li.getBoundingClientRect();
      if (b.top >= -4 && b.bottom <= H + 8) looked.set(key(e), (looked.get(key(e)) || 0) + STEP);
    }
  }, STEP);
} // somebody is there, and the whole of it can be seen

// A press must not lose its paper: while a finger is down on it nothing is written anew. later(el, f) runs f now, or
// when the finger is up
const down = new WeakMap();
export function steady(el) {
  el.addEventListener('pointerdown', () => {
    down.set(el, []);
  });
  for (const k of ['pointerup', 'pointercancel'])
    addEventListener(k, () =>
      setTimeout(() => {
        const f = down.get(el);
        down.delete(el);
        f?.at(-1)?.();
      }),
    );
}
export function later(el, f) {
  const L = down.get(el);
  if (!L) return false;
  L.push(f);
  return true;
}

// A notice about several houses or shops at once leads to all of them: where to look, and the plots to mark
export function several(w, e) {
  const P = [...new Set([...(e?.buildings || []).map(b => w.buildings[b]?.plot), ...(e?.plots || [])])]
    .map(p => w.plots[p])
    .filter(p => p && p.gone == null);
  if (P.length < 2) return null;
  const X = P.flatMap(p => p.poly.map(q => q[0])),
    Y = P.flatMap(p => p.poly.map(q => q[1])),
    a = Math.min(...X),
    b = Math.max(...X),
    c = Math.min(...Y),
    d = Math.max(...Y);
  return {
    place: P[0].place,
    x: (a + b) / 2,
    y: (c + d) / 2,
    ppm: Math.max(1.1, Math.min(4.4, (innerWidth * 0.6) / (b - a), (innerHeight * 0.5) / (d - c))),
    plots: P.map(p => p.id),
    say: `${cap(few(P.length))} places in ${w.places[P[0].place].name}, marked`,
  };
}
