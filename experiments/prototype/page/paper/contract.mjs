// The contract: his own sheet, which came in the envelope with the letter, or ours when we write first. We alter it in
// blue pencil and it goes back and forth; what each side has written stays on it.
//   contract(w, p): the sheet. p: { id, to, firm, name, by, ours: we wrote it, base: the offer as it first stood,
//   rounds: [{ ours: what we sent, theirs: what came back, or null }], draft: as we have it now, or null,
//     fields: { 'give-0': [{ key, lo, hi, step }] } for what can be altered, months: { lo, hi, step } or null, edit,
//     signed: { t } when both have, marks }
//     order: the clauses in the order they were written in, by key(); adding: the choices for another clause, as html,
//     or nothing }
// Altering says 'altered' to the panel, with { id: 'give-0-share' or 'months', v, done }; done is false while the
// pencil is still moving.
// The words come from trade/clauses.mjs, made from the offer itself (out/contract-parts.md)
import { esc } from '../words.mjs';
import * as W from '../../trade/clauses.mjs';
import { house, marks } from './letters.mjs';
import { axis, read } from './scale.mjs';
const like = (a, b) => ['k', 'good', 'place', 'road', 'works'].every(k => a[k] === b[k]);

// ---- What has been written on the sheet, by whom, in what order ----
export function history(p) {
  const S = [{ by: p.ours ? 'us' : 'them', o: p.base }];
  for (const r of p.rounds || []) {
    S.push({ by: 'us', o: r.ours });
    if (r.theirs) S.push({ by: 'them', o: r.theirs });
  }
  if (p.draft) S.push({ by: 'us', o: p.draft, now: true });
  const T = [],
    term = { f: { months: [] } };
  for (const [n, s] of S.entries()) {
    const note = (L, v) => {
      const was = L.at(-1);
      if (!was || was.v !== v) L.push({ by: s.by, v, ...(s.now ? { now: true } : {}) });
      else if (was.by !== s.by && !was.ok && !s.now && L.length > 1) was.ok = s.by;
    };
    note(term.f.months, s.o.months);
    for (const side of ['give', 'ask']) {
      for (const q of s.o[side]) {
        let t = T.find(t => t.side === side && like(t.part, q));
        if (!t) {
          t = { side, part: q, f: {}, ...(n ? { added: s.by, now: s.now } : {}) };
          T.push(t);
        } else if (t.added && t.added !== s.by && !t.ok && !s.now) t.ok = s.by;
        if (t.out) t.out = null;
        for (const k of KEYS[q.k] || []) note((t.f[k] ??= []), q[k]);
      }
      for (const t of T)
        if (t.side === side && !s.o[side].some(q => like(q, t.part))) {
          if (!t.out) t.out = { by: s.by, now: s.now };
          else if (t.out.by !== s.by && !s.now) t.out.ok = s.by;
        }
    }
  }
  // What is written in later stands below, in the order it was written
  const at = t => (p.order ? p.order.indexOf(`${t.side}|${key(t.part)}`) : -1);
  T.sort((a, b) => !!a.added - !!b.added || at(a) - at(b));
  return { terms: T, months: term.f.months };
}
export const says = new Map(); // how each figure that can be altered is written
const KEYS = {
  now: ['amount'],
  month: ['amount'],
  lend: ['amount', 'rate'],
  buy: ['tonnes', 'price'],
  supply: ['tonnes', 'price'],
  bear: ['share'],
  share: ['share'],
  rates: ['share'],
  keep: ['hands'],
  road: ['by'],
  plots: ['n'],
  let: ['n'],
  works: [],
};

// ---- The sheet ----
export const initials = by =>
  by
    .split(', ')[0]
    .replace(/\b(Mr|Mrs|Miss|Messrs|Dr|The)\.? /g, '')
    .split(/[\s.]+/)
    .filter(s => /^[A-Z]/.test(s))
    .map(s => s[0] + '.')
    .slice(0, 3)
    .join('');
const FORM = { firm: 'printed', law: 'engrossed', plain: 'farmer', ours: 'ours' };
export function contract(w, p) {
  const H = house(w, p.to, p.firm),
    O = { ours: p.ours },
    o = p.draft || p.rounds?.at(-1)?.theirs || p.base,
    kind = FORM[W.manner(w, o, O)] || 'printed',
    X = history(p),
    mine = initials(p.by),
    his = `him ${H.hand}`,
    hand = by => (by === 'us' ? 'our' : his),
    ini = by => `<em class="ini ${hand(by)}">${by === 'us' ? 'M.A.' : esc(mine)}</em>`,
    first = p.ours ? 'us' : 'them';
  // A figure: as it first stood, struck through once it was altered, and above it what has been written since, in turn
  const figure = (part, f, L, id, M) => {
    if (!L?.length) return '';
    const txt = v => esc(W.figure(w, o, part, f, v)),
      struck = i => (i < L.length - 1 ? ` data-strike="${L[i + 1].by}"` : ''),
      last = L.at(-1),
      can = p.edit && id && M;
    if (can) says.set(id, v => String(W.figure(w, o, part, f, v)));
    const notes = L.slice(1).map((q, i) => ({
        by: q.by,
        html: `<span class="w ${hand(q.by)}"${struck(i + 1)}>${txt(q.v)}</span>${q.ok ? ini(q.ok) : ''}`,
      })),
      rows = notes.reduce((R, q) => {
        if (
          !R.length ||
          (q.by === first && R.at(-1).length > 0 && R.at(-1).at(-1).by === q.by) ||
          (q.by !== first && R.at(-1).some(x => x.by === q.by))
        )
          R.push([]);
        R.at(-1).push(q);
        return R;
      }, []),
      over = rows
        .map(
          (R, i) => `<span class="round${i < rows.length - 1 ? ' past' : ''}">${R.map(q => q.html).join(' ')}</span>`,
        )
        .reverse()
        .join('');
    return `<span class="figure${can ? ' open' : ''}"${rows.length ? ` style="--deep:${rows.length}"` : ''}${can ? ` role="slider" tabindex="0" data-fig="${id}" data-lo="${Math.min(M.lo, last.v)}" data-hi="${Math.max(M.hi, last.v)}" data-step="${M.step}" data-v="${last.v}"${p.asked?.[id] != null ? ` data-his="${p.asked[id]}"` : ''} aria-label="${esc(part.k === 'months' ? 'Months' : label(part, f))}" aria-valuemin="${M.lo}" aria-valuemax="${M.hi}" aria-valuenow="${last.v}" aria-valuetext="${txt(last.v)}"` : ''}><span class="w first ${hand(L[0].by)}"${struck(0)}>${txt(L[0].v)}</span>${over ? `<span class="over">${over}</span>` : ''}</span>`;
  };
  const at = t => (p.draft ? p.draft[t.side].findIndex(q => like(q, t.part)) : -1),
    fill = (L, get) => `<span class="run">${L.map(x => (typeof x === 'string' ? esc(x) : get(x.f))).join('')}</span>`;
  // Whoever writes a clause in writes it as his own form has it
  const body = t => {
    const i = at(t),
      id = i >= 0 ? `${t.side}-${i}` : null;
    return fill(
      W.clause(w, o, t.side, i >= 0 ? p.draft[t.side][i] : t.part, t.added === 'us' ? { ours: true } : O),
      f =>
        figure(
          t.part,
          f,
          t.f[f],
          !t.out && id ? `${id}-${f}` : null,
          p.fields?.[id]?.find(q => q.key === f),
        ),
    );
  };
  // The clauses as they are numbered: those the sheet came with, when it ends, and below that what has been written in
  // since
  const base = X.terms.filter(t => !t.added),
    later = X.terms.filter(t => t.added),
    live = X.terms.filter(t => !t.out),
    goes = live.some(t => W.goesOn(t.part)),
    printed = goes && base.some(t => W.goesOn(t.part)),
    rows = [...base, ...(printed ? ['term'] : []), ...later, ...(goes && !printed ? ['term'] : [])],
    num = t => rows.indexOf(t) + 1;
  const clause = t => {
    const i = at(t),
      id = `${t.side}-${i}`,
      back = `data-unstrike="${t.side}|${key(t.part)}"`,
      act = !p.edit ? '' : t.out ? back : `data-strikeout="${id}"`,
      N = p.edit && !t.out && i >= 0 ? W.note(w, p.draft, t.side, p.draft[t.side][i]) : null;
    return `<li class="clause${t.added ? ` added ${hand(t.added)}` : ''}${t.out ? ' out' : ''}"${t.out ? ` data-strike="${t.out.by}"` : ''}>${act ? `<button type="button" class="nth" ${act} aria-label="${t.out ? 'Put back' : 'Strike out'} clause ${num(t)}">${num(t)}.</button>` : `<span class="nth">${num(t)}.</span>`}<span class="says">${body(t)}</span>${t.out?.ok ? ini(t.out.ok) : t.ok ? ini(t.ok) : ''}${N ? `<span class="note${N.bad ? ' bad' : ''}">${esc(N.text)}</span>` : ''}${t.out && p.edit ? `<button type="button" class="back" ${back}>Put back</button>` : ''}${act && !t.out ? '<span class="act" aria-hidden="true">Strike out</span>' : ''}</li>`;
  };
  const term = () => {
    const L = live.filter(t => W.goesOn(t.part)),
      loan = L.filter(t => t.part.k === 'lend').map(num),
      running = L.filter(t => t.part.k !== 'lend').map(num),
      months = printed ? X.months : [{ ...X.months.at(-1), by: 'us' }];
    return `<li class="clause term${printed ? '' : ' added our'}"><span class="nth">${num('term')}.</span><span class="says">${fill(W.term(w, o, { ...(printed ? O : { ours: true }), running, loan, all: L.length === live.length }), () => figure({ k: 'months' }, 'months', months, 'months', p.months))}</span></li>`;
  };
  // The next clause, still to be written: a number and an empty line, and under it what could stand there
  const blank = p.edit
    ? `<li class="clause next${p.adding ? ' open' : ''}"><span class="nth">${rows.length + 1}.</span><button type="button" class="adds" data-more="1" aria-expanded="${!!p.adding}"><span>Add a clause</span></button>${p.adding || ''}</li>`
    : '';
  const { title, opening } = W.heading(w, p.base, O),
    { theirs, us } = W.closing(w, p.base, O),
    sig = `<b class="him ${H.sign || H.hand} signs">${esc(theirs[0] || p.by.split(', ')[0])}</b>`;
  const both = !!p.signed;
  return `<section class="contract ${kind} ${p.edit ? 'edit' : ''}${p.adding ? ' adding' : ''}" data-paper="contract:${kind}.${esc(p.id)}" data-who="${esc(p.ours ? '' : p.name[0])}" style="--dye0:${H.ink};--manner0:${H.manner || 'clerk'}" aria-label="The contract">${p.close ? `<button type="button" class="corner undraft" ${/undraft/.test(p.close) ? 'hidden' : ''} ${p.close} title="Put it away (Esc)">Close</button>` : ''}
    <h2>${esc(title)}</h2><p class="between">${esc(opening)}</p><ol>${rows.map(t => (t === 'term' ? term() : clause(t))).join('')}${blank}</ol>
    <div class="signing"><p>${both || !p.ours ? sig : '&nbsp;'}<span>${esc(theirs[1] || p.name)}</span></p><p>${both || p.ours ? `<b class="our signs admin"><svg viewBox="0 0 150 34" aria-hidden="true"><path d="M5 25C12 5 24 2 21 17 19 28 10 31 14 22 18 12 30 16 30 22 32 15 38 15 37 22 40 15 46 16 46 22 52 14 60 17 56 23 65 20 67 5 72 4 77 5 65 24 70 25 76 25 79 16 85 18 88 20 80 26 86 26 94 25 95 15 102 17 107 20 99 27 107 26 117 25 124 19 146 16"/></svg></b>` : '&nbsp;'}<span>${esc(us[1] || 'For the Administration')}</span></p></div>${(p.marks || []).length ? marks({ id: p.id + 'c', desk: { marks: p.marks } }) : ''}</section>`;
}
export const key = q => ['k', 'good', 'place', 'road', 'works'].map(k => q[k] ?? '').join('~');
const label = (p, f) =>
  ({
    amount: 'Sum',
    rate: 'Interest',
    tonnes: 'Tons',
    price: 'Price',
    share: 'Share',
    hands: 'Hands',
    by: 'Within',
    n: 'Plots',
  })[f] || f;

// ---- The pencil: press a figure and draw it along, or press and type. The scale is pencilled under it only while it
// is being altered ----
let tool = null,
  dress = null,
  world = () => null;
export function listenContract(o) {
  ({ dress, world } = o);
  addEventListener('pointerdown', down, true);
  addEventListener('pointermove', move, true);
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', () => tool && close(false), true);
  addEventListener(
    'keydown',
    e => {
      const el = e.target.closest?.('.figure.open');
      if (!el || e.target.matches('input')) return;
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
      if (d) {
        e.preventDefault();
        e.stopPropagation();
        const v = snap(el, +el.dataset.v + d * +el.dataset.step);
        if (v !== +el.dataset.v) tell(el, v, true);
      } else if (e.key === 'Enter' || /^[\d£]$/.test(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        open(el);
        type(e.key === 'Enter' ? '' : e.key);
      }
    },
    true,
  );
  addEventListener(
    'click',
    e => {
      const c = e.target.closest?.('.contract.edit .clause');
      if (!c || near(e) || e.target.closest('button, .figure, input, .tool')) return;
      const b = c.querySelector('.nth[data-strikeout], .nth[data-unstrike]');
      if (b && !tool) {
        e.stopPropagation();
        b.click();
      }
    },
    true,
  );
}
const snap = (el, v) => {
    const lo = +el.dataset.lo,
      hi = +el.dataset.hi,
      st = +el.dataset.step;
    return Math.max(lo, Math.min(hi, +(lo + Math.round((v - lo) / st) * st).toFixed(6)));
  },
  tell = (el, v, done) =>
    el.dispatchEvent(new CustomEvent('altered', { bubbles: true, detail: { id: el.dataset.fig, v, done } }));
const sayFig = (el, v) => says.get(el.dataset.fig)?.(v) ?? String(v);
function open(el, x) {
  if (tool) close(true);
  const sheet = el.closest('.contract'),
    S = sheet.getBoundingClientRect(),
    E = el.getBoundingClientRect(),
    wide = Math.min(240, S.width - 158),
    lo = +el.dataset.lo,
    hi = +el.dataset.hi,
    v = +el.dataset.v,
    t = hi > lo ? (v - lo) / (hi - lo) : 0,
    X = x ?? E.left + E.width / 2,
    left = Math.max(S.left + 92, Math.min(S.right - 66 - wide, X - t * wide)),
    box = document.createElement('div');
  let over = el.querySelector('.over'),
    line = over?.querySelector('.round');
  if (!over) {
    over = document.createElement('span');
    over.className = 'over';
    el.append(over);
  }
  if (!line || line.querySelector('.our')) {
    line?.classList.add('past');
    line = document.createElement('span');
    line.className = 'round new';
    over.prepend(line);
  }
  el.style.setProperty('--deep', over.children.length);
  const last = [...el.querySelectorAll('.w')].reduce(
      (a, b) =>
        b.closest('.over') && !a.closest?.('.round:not(.past)') ? (b.closest('.round:not(.past)') ? b : a) : a,
      el.querySelector('.w.first'),
    ),
    now = document.createElement('span');
  now.className = 'w our pencilled';
  now.dataset.paper = 'strip:pencilled';
  now.innerHTML = '<span></span>';
  line.append(now);
  tool = { last };
  const F = el.getBoundingClientRect();
  box.className = 'tool';
  box.dataset.paper = 'strip:pencilscale';
  box.style.cssText = `left:${left - S.left - 78}px;top:${F.bottom - S.top + 1}px;width:${wide + 130}px`;
  box.innerHTML = axis({
    id: 'pencil',
    lo,
    hi,
    step: +el.dataset.step,
    v,
    show: q => sayFig(el, q),
    theirs: el.dataset.his != null ? { v: +el.dataset.his, who: sheet.dataset.who || '' } : null,
    bare: true,
  });
  sheet.append(box);
  tool = { ...tool, el, box, now, left, wide, v, from: v, x0: X, slip: X - (left + t * wide), moved: false };
  el.classList.add('altering');
  now.hidden = true;
  dress(sheet, world());
  box.addEventListener('pointerdown', e => {
    e.stopPropagation();
    e.preventDefault();
    tool.drag = true;
    tool.slip = 0;
    set(e.clientX);
  });
}
function set(x) {
  const T = tool,
    lo = +T.el.dataset.lo,
    hi = +T.el.dataset.hi,
    v = snap(T.el, lo + (hi - lo) * Math.max(0, Math.min(1, (x - T.slip - T.left) / T.wide)));
  if (v === T.v) return;
  T.v = v;
  T.told = true;
  write(v);
  tell(T.el, v, false);
}
function write(v) {
  const T = tool;
  T.now.hidden = false;
  T.last?.classList.add('going');
  T.now.firstElementChild.matches('canvas')
    ? (T.now.querySelector('span').textContent = sayFig(T.el, v))
    : (T.now.firstElementChild.textContent = sayFig(T.el, v));
  const lo = +T.el.dataset.lo,
    hi = +T.el.dataset.hi;
  T.box.querySelector('.axis').style.setProperty('--v', hi > lo ? (v - lo) / (hi - lo) : 0);
  if (T.input) T.input.value = sayFig(T.el, v);
  dress(T.el, world());
}
function type(first) {
  const T = tool,
    i = document.createElement('input');
  i.type = 'text';
  i.className = 'typed';
  i.autocomplete = 'off';
  i.value = first || sayFig(T.el, T.v).replace(/ per cent$/, '');
  i.setAttribute('aria-label', T.el.getAttribute('aria-label'));
  T.now.hidden = false;
  T.now.classList.add('typing');
  (T.el.querySelector('.over .round') || T.el.querySelector('.over')).append(i);
  T.input = i;
  i.focus({ preventScroll: true });
  first ? i.setSelectionRange(9, 9) : i.select();
  i.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      take();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      close(false);
    }
  };
  i.onblur = () => {
    if (tool?.input === i && !tool.drag) take();
  };
}
function take() {
  const T = tool;
  if (!T) return;
  const r = { min: T.el.dataset.lo, max: T.el.dataset.hi, step: T.el.dataset.step },
    v = read(T.input.value, { show: q => sayFig(T.el, q) }, r);
  if (v != null) T.v = snap(T.el, v);
  close(true);
}
function close(keep) {
  const T = tool;
  if (!T) return;
  tool = null;
  if (T.input) T.input.onblur = null;
  T.box.remove();
  T.el.classList.remove('altering');
  T.input?.remove();
  if (keep && T.v !== T.from) return tell(T.el, T.v, true);
  if (T.told) return tell(T.el, T.from, true);
  T.now.remove();
  const R = T.el.querySelector('.round.new');
  if (R && !R.children.length) {
    R.remove();
    T.el.querySelector('.round')?.classList.remove('past');
  }
  const O = T.el.querySelector('.over');
  if (O && !O.children.length) O.remove();
  T.el.style.setProperty('--deep', O?.children.length || 0);
  T.last?.classList.remove('going');
  T.el.focus({ preventScroll: true });
}
// A press on or close to a figure always means the figure
function near(e) {
  const t = e.target;
  if (!t.closest) return null;
  const own = t.closest('.figure.open');
  if (own) return own;
  const c = t.closest('.contract.edit .clause');
  if (!c || t.closest('button, input, .tool')) return null;
  let best = null,
    far = 15;
  for (const g of c.querySelectorAll('.figure.open .w, .figure.open')) {
    const b = g.getBoundingClientRect(),
      dx = Math.max(b.left - e.clientX, 0, e.clientX - b.right),
      dy = Math.max(b.top - e.clientY, 0, e.clientY - b.bottom),
      d = Math.hypot(dx, dy * 1.2);
    if (d < far) {
      far = d;
      best = g.closest('.figure.open');
    }
  }
  return best;
}
let over = null;
const would = c => {
  if (c === over) return;
  over?.classList.remove('would');
  over = c;
  c?.classList.add('would');
}; // the line shows where a press would strike, and nowhere else
addEventListener(
  'pointermove',
  e => {
    if (e.buttons || tool) return would(null);
    const c = e.target.closest?.('.contract.edit .clause');
    would(c && !near(e) && c.querySelector('.nth[data-strikeout], .nth[data-unstrike]') ? c : null);
  },
  { passive: true },
);
function down(e) {
  if (e.button) return;
  if (tool && !e.target.closest?.('.tool, .typed')) {
    e.preventDefault();
    return tool.input ? take() : close(true);
  }
  const el = near(e);
  if (!el || tool || e.target.matches?.('input')) return;
  e.preventDefault();
  open(el, e.clientX);
  tool.drag = true;
  tool.fresh = true;
}
function move(e) {
  const T = tool;
  if (!T?.drag) return;
  if (T.fresh && Math.abs(e.clientX - T.x0) < 4) return;
  T.fresh = false;
  T.moved = true;
  set(e.clientX);
}
function up() {
  const T = tool;
  if (!T?.drag) return;
  T.drag = false;
  if (T.fresh) {
    T.fresh = false;
    type();
  } else if (!T.input) close(true);
  else T.input.focus({ preventScroll: true });
}
