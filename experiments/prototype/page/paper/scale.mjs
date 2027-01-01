// A figure on a printed form: its name, a dotted blank with the figure written in, and under it a fine printed scale.
// Ours is a pencil mark across the line; what they asked for is a small ink tick with their initial.
// Drag the mark, press anywhere on the line, use the arrow keys, or press the figure and type. While it moves the
// figure is in pencil; let go, and it is written properly, and the old place stays as a rubbed-out trace.
// The control itself is an ordinary range input, unseen, so the panels go on hearing 'input' and 'change' as before.
import { esc } from '../words.mjs';
const traces = new Map(),
  shows = new Map();
let dress = null,
  world = () => null;
export const forget = (from = '') => {
  for (const k of [...traces.keys()]) if (k.startsWith(from)) traces.delete(k);
};
const part = (v, lo, hi) => (hi > lo ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 0),
  at = t => (t * 100).toFixed(2) + '%',
  full = s => String(s).replace(/(\d)%/, '$1 per cent'),
  brief = s =>
    String(s)
      .replace(/^by /, '')
      .replace(/ per cent$/, '%')
      .replace(/ a ton$/, '')
      .replace(/ of \d+$/, '')
      .replace(/, (?!\d{3}\b).*$/, '')
      .replace(/([A-Z][a-z]{2})[a-z]+ (\d{4})$/, '$1 $2')
      .replace(/ 19(\d\d)$/, ' ’$1');
// id: a name for this figure that lasts as long as the sheet. attrs: what the panel needs on the input; out: and on the
// figure. theirs: { v, who }
export function quantity({
  id,
  label,
  aria = label,
  sub = false,
  lo,
  hi,
  step,
  v,
  show,
  attrs = '',
  out = '',
  tag = 'span',
  theirs,
}) {
  lo = Math.min(lo, v);
  hi = Math.max(hi, v);
  shows.set(id, { show, step, lo, hi });
  return `<div class="qty" data-qty="${esc(id)}"><div class="line"><b class="what${sub ? ' sub' : ''}">${esc(label)}</b><i class="dots"></i><button type="button" class="blank" data-paper="strip:fig.${esc(id)}" title="Type a figure" aria-label="${esc(aria)}. Type a figure"><${tag} ${out}>${esc(full(show(v)))}</${tag}></button></div>${axis({ id, lo, hi, step, v, show, theirs, attrs, aria })}</div>`;
}
// The printed line by itself. bare: without a control of its own
export function axis({ id, lo, hi, step, v, show, theirs, attrs = '', aria = '', bare = false }) {
  const n = Math.max(1, Math.round((hi - lo) / step)),
    N = n <= 24 ? n : 20,
    big = N % 5 === 0 ? 5 : N % 4 === 0 ? 4 : N % 3 === 0 ? 3 : N,
    ticks = Array.from(
      { length: N + 1 },
      (_, i) => `<i class="t${i === 0 || i === N ? ' end' : i % big ? '' : ' big'}" style="left:${at(i / N)}"></i>`,
    ).join('');
  return `<div class="axis" style="--v:${part(v, lo, hi)}"><span class="lo">${esc(brief(show(lo)))}</span><div class="rule"><i class="base"></i><i class="room"></i>${ticks}${theirs ? `<i class="theirs" style="left:${at(part(theirs.v, lo, hi))}"><em>${esc(theirs.who)}.</em></i>` : ''}${ghosts(id)}<i class="tick halo" data-paper="tick:ring.${esc(id)}"></i><i class="tick mark" data-paper="tick:pencil.${esc(id)}"></i>${bare ? '' : `<input type="range" aria-label="${esc(aria)}" aria-valuetext="${esc(full(show(v)))}" min="${lo}" max="${hi}" step="${step}" value="${v}" ${attrs}>`}</div><span class="hi">${esc(brief(show(hi)))}</span></div>`;
}
const ghosts = id =>
  (traces.get(id) || [])
    .map(
      (t, i, L) =>
        `<i class="tick ghost" data-paper="tick:rubbed.${esc(id)}.${i}" style="left:${at(t)};opacity:${i === L.length - 1 ? 1 : 0.55}"></i>`,
    )
    .join('');

export function listen(o) {
  ({ dress, world } = o);
  const of = e => e.target.type === 'range' && e.target.closest?.('.qty');
  document.addEventListener(
    'input',
    e => {
      const q = of(e);
      if (!q) return;
      const a = q.querySelector('.axis'),
        r = e.target;
      q.dataset.from ??= a.style.getPropertyValue('--v');
      a.style.setProperty('--v', part(+r.value, +r.min, +r.max));
      q.classList.add('trying');
      q.querySelector('.blank > :not(canvas)').className = 'trying';
    },
    true,
  );
  // After the panels: what they have written is the figure
  addEventListener('input', e => {
    const q = of(e);
    if (!q) return;
    const f = shows.get(q.dataset.qty),
      s = q.querySelector('.blank > :not(canvas)'),
      t = full(f?.show(+e.target.value) ?? s.textContent);
    if (s.textContent !== t) s.textContent = t;
    e.target.setAttribute('aria-valuetext', t);
  });
  document.addEventListener(
    'change',
    e => {
      const q = of(e);
      if (!q) return;
      const id = q.dataset.qty,
        was = +q.dataset.from,
        now = part(+e.target.value, +e.target.min, +e.target.max);
      delete q.dataset.from;
      q.classList.remove('trying');
      q.querySelector('.blank > :not(canvas)').className = '';
      if (!Number.isFinite(was) || Math.abs(was - now) < 0.02) return;
      traces.set(id, [...(traces.get(id) || []), was].slice(-2));
      for (const g of q.querySelectorAll('.ghost')) g.remove();
      q.querySelector('.base').insertAdjacentHTML('afterend', ghosts(id));
      dress(q, world());
    },
    true,
  );
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest?.('.blank');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      write(b);
    },
    true,
  );
}
// The figure typed: a number, money as £2 10s 6d, or a month as it stands on the form
function write(b) {
  const q = b.closest('.qty'),
    r = q.querySelector('input[type=range]'),
    f = shows.get(q.dataset.qty),
    i = document.createElement('input');
  i.className = 'typed';
  i.type = 'text';
  i.autocomplete = 'off';
  i.value = b.textContent
    .trim()
    .replace(/ (per cent|a ton)$/, '')
    .replace(/^by /, '');
  i.setAttribute('aria-label', r.getAttribute('aria-label'));
  b.hidden = true;
  b.after(i);
  i.focus({ preventScroll: true });
  i.select();
  let over = false;
  const done = (keep, back) => {
    if (over) return;
    over = true;
    const v = keep ? read(i.value, f, r) : null;
    i.remove();
    b.hidden = false;
    if (back) b.focus({ preventScroll: true });
    if (v == null || !b.isConnected) return;
    const was = r.value;
    r.value = v;
    if (r.value === was) return;
    for (const k of ['input', 'change']) r.dispatchEvent(new Event(k, { bubbles: true }));
  };
  i.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      done(true, true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      done(false, true);
    }
  };
  i.onblur = () => done(true);
}
export function read(text, f, r) {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  const said = v => full(f.show(v)).toLowerCase(),
    lo = +r.min,
    hi = +r.max,
    step = +r.step || 1;
  if (
    /^[a-z]/.test(t) &&
    /[a-z]{3}/.test(said(hi).replace(/per cent|a ton|tons?|homes?|years?|months?|nothing/g, ''))
  ) {
    for (let v = lo, n = 0; v <= hi + 1e-9 && n < 500; v += step, n++)
      if (said(v).replace(/^by /, '').startsWith(t.replace(/^by /, ''))) return v;
  } // a month
  const n = s => +s.replace(/,/g, ''),
    m = t.match(/^£?\s*(?:([\d,.]+)(?!\s*[sd\d½]))?\s*(?:([\d.]+)\s*s\.?)?\s*(?:([\d.]*)(½?)\s*d\.?)?/);
  if (!m || (m[1] == null && m[2] == null && !m[3] && !m[4])) return null;
  let v = n(m[1] || '0') + n(m[2] || '0') / 20 + (n(m[3] || '0') + (m[4] ? 0.5 : 0)) / 240;
  if (hi <= 1 && v > 1) v /= 100;
  else if ((/\by(ea)?rs?\b/.test(t) && hi > 5) || (/year/.test(said(hi)) && step >= 12)) v *= 12;
  return Number.isFinite(v) ? v : null;
}
