// Shared paper and controls. Each panel owns one scrolling surface.
import { when } from './terms.mjs';
export const esc = s =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const num = n =>
  n && Math.abs(n) < 0.01 ? '<0.01' : Number(n.toFixed(Math.abs(n) < 10 ? 2 : 1)).toLocaleString('en-GB');
export const pounds = n => '£' + Math.round(Math.abs(n)).toLocaleString('en-GB');
export const signed = n => (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '') + pounds(n);
export const option = (id, label, value) =>
  `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(label)}</option>`;
export const button = (act, id, label, cls = 'link') =>
  `<button type="button" data-${act}="${esc(id)}" class="${cls}">${esc(label)}</button>`;
export function panel(el, opts, title, css) {
  el.hidden = true;
  el.innerHTML = `<section class="tr" aria-label="${title}">
  <style>
  .tr { --paper:var(--tr-paper,#f6efdf);--ink:var(--tr-ink,#29251d);--accent:var(--tr-accent,#225953);--rule:var(--tr-rule,#c9bb9f);--dim:var(--tr-soft,#685d49);--bad:var(--tr-red,#913d29);
    height:100%;display:flex;flex-direction:column;background:var(--paper);color:var(--ink);font:16px/1.38 var(--serif,Georgia,serif);font-variant-numeric:tabular-nums lining-nums;container-type:inline-size }
  .tr * {box-sizing:border-box}
  .tr :is(button,select,input) {font:inherit;color:inherit;cursor:pointer;max-width:100%;accent-color:var(--accent)}
  .tr :is(button,select) {padding:5px 10px;background:#fff4;border:1px solid var(--rule);border-radius:2px}
  .tr button:hover,.tr select:hover {border-color:var(--accent);color:var(--accent)}
  .tr button:is(.primary,[aria-pressed=true]) {background:var(--accent);color:#fff;border-color:var(--accent)}
  .tr button.link {padding:0;border:0;border-bottom:1px dotted currentColor;background:none;color:var(--accent);line-height:1.12}
  .tr button.link:hover {border-bottom-style:solid;color:var(--bad)}
  .tr button:disabled {opacity:.55;cursor:default}
  .tr :focus-visible {outline:2px solid var(--bad);outline-offset:2px}
  .tr h2,.tr h3,.tr p {margin:0}
  .tr h2 {font-size:22px;line-height:1.2}
  .tr h3 {font-size:17px;margin:12px 0 5px}
  .tr p+p {margin-top:5px}
  .tr .row {display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px}
  .tr .spread {justify-content:space-between}
  .tr .head {padding:8px 16px;border-bottom:3px double var(--ink);gap:8px;flex-wrap:nowrap}
  .tr .head time {margin-left:auto}
  .tr .head button {font-size:24px;line-height:1;border:none;background:transparent;padding:4px 6px}
  .tr .body {overflow:auto;overscroll-behavior:contain;flex:1;scrollbar-gutter:stable;min-height:0}
  .tr .inner {margin:auto;max-width:1300px;padding:14px 18px 30px}
  .tr .muted,.tr small,.tr time {color:var(--dim);font-size:14px}
  .tr .bad {color:var(--bad)}
  .tr table {width:100%;border-collapse:collapse;font-size:15px}
  .tr td,.tr th {padding:5px 3px;text-align:right;border-bottom:1px solid var(--rule)}
  .tr td:first-child,.tr th:first-child {padding-left:0;text-align:left}
  .tr th {font:13px system-ui;color:var(--dim)}
  .tr summary {cursor:pointer;color:var(--accent)}
  .tr details {margin-top:12px}
  .tr [hidden] {display:none!important}
  @container (width < 500px){.tr .inner {padding:12px}.tr .head {padding:7px 12px}.tr h2 {font-size:20px}.tr table {font-size:14px}}
  ${css}
  </style>
  <div class="head row"><h2>${title}</h2><time></time><button type="button" aria-label="Close ${title}">×</button></div>
  <div class="body"><div class="inner"></div></div></section>`;
  const root = el.querySelector('.tr'),
    box = root.querySelector('.inner'),
    scroll = box.parentElement;
  const close = () => {
    if (!el.hidden) {
      el.hidden = true;
      opts.onClose?.();
    }
  };
  root.querySelector('.head button').onclick = close;
  const date = w => {
    root.querySelector('time').textContent = when(w);
  };
  return { root, box, scroll, close, date };
}
// Replace a changing passage without closing disclosure rows or losing the
// reader's position. The surrounding controls stay mounted.
export function passage(box, html) {
  const scroll = box.closest('.body'),
    y = scroll.scrollTop;
  const active = box.contains(document.activeElement) ? document.activeElement : null;
  const open = [...box.querySelectorAll('details[open]')].map(d => d.dataset.key);
  const matching =
    active &&
    [...box.querySelectorAll(active.tagName)].filter(e => JSON.stringify(e.dataset) === JSON.stringify(active.dataset));
  box.innerHTML = html;
  for (const d of box.querySelectorAll('details')) if (open.includes(d.dataset.key)) d.open = true;
  if (active) {
    const candidates = [...box.querySelectorAll(active.tagName)].filter(
      e => JSON.stringify(e.dataset) === JSON.stringify(active.dataset),
    );
    (candidates[matching.indexOf(active)] ?? candidates[0])?.focus({ preventScroll: true });
  }
  scroll.scrollTop = y;
}
