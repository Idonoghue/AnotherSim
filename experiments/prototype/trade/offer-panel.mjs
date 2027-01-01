// Offers are drafts until Send. Only the signed bargain lives on the books.
import * as O from './offers.mjs';
import { act } from '../core/door.mjs';
import { US, nameOf, party, ownerOf, firmsOf, cash, record, outside, ahead, lastRow } from './books.mjs';
import { like, lasts, runs, about, live, figure } from './terms.mjs';
import { roadBill, roughly, short } from './clauses.mjs';
import { opinion } from './garside.mjs';
import { unit } from '../page/units.mjs';
import { subject } from './letters.mjs';
import { filed, leads } from './gazette.mjs';
import { books, weigh } from './mind.mjs';
import { name, low, many } from './goods.mjs';
import { lasting } from '../page/units.mjs';
import { panel, passage, esc, option, button, num, pounds, signed } from './panel.mjs';

const css = `
.tr .talks {max-width:1040px}
.tr .talks select {min-width:0;flex:1}
.tr .talks .nav {margin-bottom:14px}
.tr .talks .nav select {flex:1 1 164px}
.tr .talks .sides {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px 34px}
.tr .talks .terms {border-top:1px solid var(--rule);padding:9px 0}
.tr .talks input {width:100%;margin:6px 0;display:block}
.tr .talks .add {width:100%;margin:2px 0 6px}
.tr .talks .letter {border-top:1px solid var(--rule);padding:11px 0}
.tr .talks .reply {margin:10px 0;padding:12px 14px;background:#fff5;border-left:3px solid var(--accent)}
.tr .talks .reply .row,.tr .talks .letter .row {margin-top:7px}
.tr .talks .sentence {margin:14px 0 4px;font-size:19px;line-height:1.3}
.tr .talks .actions {margin:14px 0 6px}
.tr .talks .primary {font-weight:600;padding:7px 16px}
.tr .talks .quote {font-style:italic;font-size:17px}
.tr .talks table {margin-bottom:6px}
.tr .talks .sum {font-weight:bold}
.tr .talks .chart {width:100%;display:block;margin:3px 0;max-height:166px;color:var(--accent)}
.tr .talks .chart text {font:13px system-ui;fill:var(--dim)}
.tr .talks .total {padding:8px 0;border-block:1px solid var(--rule);margin:12px 0}
.tr .talks .mail {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px}
.tr .talks .letter h3 {margin-top:0}
.tr .talks .reply + .reply {margin-top:6px}
.tr .talks .hint {color:var(--bad);margin-top:8px}
.tr .talks .field {font-size:15px;margin-top:3px}
@container (width < 760px) {
  .tr .talks .sides,.tr .talks .mail {display:block}
  .tr .talks .sentence {font-size:17px}
}
`;

// How far the price has gone and may go. Drawn at the size it is seen, so that its lettering is as large as any other
// on the slip
function chart(w, B, months) {
  const n = B.n,
    g = n.good,
    quote = outside(w, g),
    past = record(w, g).line.slice(-30),
    W = 300,
    R = 226,
    H = 88;
  if (!past.length) past.push(quote);
  const paths = [-1.4, 0, 1.4].map(z => ahead(w, g, z, months).map(x => x * quote));
  const even = (quote * (n.goods + n.wages + n.keep / Math.max(0.01, n.out))) / Math.max(0.01, n.p);
  const values = [...past, ...paths.flat()],
    lo = Math.min(...values),
    hi = Math.max(...values),
    range = hi - lo || 1;
  const x = i => 3 + (i * (R - 3)) / (past.length - 1 + months),
    y = p => H - 6 - ((H - 14) * (p - lo)) / range;
  const line = (arr, start) => arr.map((p, i) => x(start + i) + ',' + y(p)).join(' ');
  const at = past.length - 1,
    through = arr => line([quote, ...arr], at),
    red = even >= lo && even <= hi;
  const ends = [paths[2], paths[1], paths[0]].map(p => ({ v: p.at(-1), y: y(p.at(-1)) + 5 }));
  ends[1].y = Math.min(Math.max(ends[1].y, ends[0].y + 17), H);
  ends[2].y = Math.max(ends[2].y, ends[1].y + 17);
  {
    const over = ends[2].y - (H + 4);
    if (over > 0) for (const e of ends) e.y -= over;
  } // no figure over another
  return {
    red,
    svg: `<svg class="chart" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="${name(g)}: the price so far, and how low or high it may go">
    <polygon points="${through(paths[0])} ${through(paths[2]).split(' ').reverse().join(' ')}" fill="currentColor" opacity=".15"/>
    <path d="M${x(at)} 4V${H}" fill="none" stroke="currentColor" opacity=".4"/>
    ${red ? `<path d="M3 ${y(even)}H${R}" stroke="var(--bad)" stroke-dasharray="4 4"/>` : ''}
    <polyline points="${through(paths[1])}" stroke="currentColor" stroke-dasharray="3 3" fill="none"/>
    <polyline points="${line(past, 0)}" stroke="currentColor" stroke-width="2" fill="none"/>
    <circle cx="${x(at)}" cy="${y(quote)}" r="3" fill="currentColor"/>
    ${ends.map(e => `<text x="${R + 6}" y="${e.y}">${price(g, e.v)}</text>`).join('')}
    <text x="3" y="${H + 16}">${brief(O.when(w, w.t ? -past.length : 0))}</text><text text-anchor="end" x="${R}" y="${H + 16}">${brief(O.when(w, months))}</text>
  </svg>`,
  };
}
const brief = s => s.replace(/^([A-Z][a-z]{2})[a-z]*/, '$1'),
  price = (g, x) =>
    x >= 20 ? '£' + Math.round(x).toLocaleString('en-GB') : figure(null, null, { good: g }, 'price', x);
// What the agreement would change, and nothing else: for us and for them, in pounds. Never the weights, the acceptance
// threshold or a counter.
function forecast(w, o, B) {
  if (!o.give.length && !o.ask.length) return '';
  const X = weigh(w, o, B),
    road = o.give.filter(p => p.k === 'road').reduce((s, p) => s + (roadBill(w, p)?.cost || 0), 0),
    whole = +roughly(road).replace(/\D/g, ''),
    us = X.got.map((r, i) => r.us - X.base[i].us),
    them = X.got.map((r, i) => r.theirs - X.base[i].theirs),
    g = B.n?.good;
  const varies = [us, them].some(L => Math.max(...L) - Math.min(...L) >= 1),
    all = us.map(x => x - (road && whole)),
    who = short(w, o),
    full = x => '£' + Math.round(Math.abs(x)).toLocaleString('en-GB'),
    hint = X.got.some(r => road - r.usLow > cash(w, US))
      ? '<p class="hint">This could cost more than we have.</p>'
      : '';
  const row = (s, L, cls = '') => `<tr class="${cls}"><td>${s}</td>${L.map(x => `<td>${x}</td>`).join('')}</tr>`;
  if (!varies) {
    // the same whatever prices do
    const net = us[1];
    if (Math.abs(net) < 0.5 && !road) return '';
    return `<h3>What it comes to</h3><table class="plain"><tbody>${road ? `${Math.abs(net) < 0.5 ? '' : row(net > 0 ? 'They pay us' : 'We pay them', [full(net)])}${row('The road costs us about', [roughly(road)])}` : ''}${row(all[1] < 0 ? 'It costs us' : 'We gain', [full(all[1])], 'sum')}</tbody></table>${hint}`;
  }
  const sign = x => (Math.abs(x) < 0.5 ? '£0' : signed(x)),
    end = O.when(w, o.months),
    C = g && chart(w, B, o.months),
    [bad, , good] = [-1.4, 0, 1.4].map(z => g && ahead(w, g, z, o.months).at(-1) * outside(w, g));
  return `<h3>What it changes in ${lasting(o.months)}</h3><table><thead><tr><th></th><th>Bad</th><th>Usual</th><th>Good</th></tr></thead><tbody>${row('To us', all.map(sign), 'sum')}${row('To ' + who, them.map(sign))}</tbody></table>
    ${g ? `<p class="muted">Bad is ${low(g)} at ${price(g, bad)} by ${end}, good is ${price(g, good)}. ${many(g) ? 'They are' : 'It is'} ${price(g, outside(w, g))} now.${road ? ` The road is counted at ${roughly(road)}.` : ''}</p>` : ''}${hint}
    ${C ? `<h3>${name(g)} Outside, a ${unit(g)}</h3>${C.svg}${C.red && [...o.give, ...o.ask].some(p => ['bear', 'share', 'keep'].includes(p.k)) ? `<p class="muted">Below the red line ${who} ${/s$/.test(who) ? 'lose' : 'loses'} money.</p>` : ''}` : ''}`;
}
export function mount(el, opts) {
  const {
    box,
    scroll,
    date,
    close: hide,
  } = panel(
    el,
    {
      ...opts,
      onClose() {
        lies();
        opts.onClose?.();
      },
    },
    'Letters',
    css,
  );
  box.classList.add('talks');
  const FIELD = {
      hands: 'Hands',
      amount: 'Pounds',
      price: 'Price',
      rate: 'Interest',
      share: 'Share',
      tonnes: 'Quantity',
      by: 'Due',
      n: 'Plots',
    },
    partKey = p => ['k', 'good', 'place', 'road', 'works'].map(q => p[q] ?? '').join('~');
  let adding = false,
    showBefore = false,
    struck = { give: [], ask: [] },
    own = null;
  const last = q => {
      // it stands last on the sheet
      const l = lying(),
        L = ((l ? l.desk : own)?.order ?? []).filter(x => x !== q).concat(q);
      if (l) lay(l, { order: L });
      else own.order = L;
    },
    wrote = (k, p) => k + '|' + partKey(p); // on paper, terms struck out stay to be read
  let w = opts.world,
    draft,
    bargain,
    reply,
    earlier = [],
    advice,
    confirm,
    menus,
    ledger,
    dragging = false,
    pending = false;
  // opts.onSheet hears whether a letter or a contract lies open, however it was opened or put away
  let lain = false,
    filing = 'letters',
    leaf = 0;
  const lies = () => {
    const out = !el.hidden && !!(draft || bargain);
    if (out !== lain) {
      lain = out;
      opts.onSheet?.(out);
    }
  };
  const get = s => box.querySelector(s),
    who = id => esc(nameOf(w, id)),
    when = t => O.when(w, t - w.t);
  const tell = (kind, text, b) => opts.onChange?.({ kind, text, ...(b ? { bargain: b.id } : {}) });
  function compose(id, firm) {
    const f = firm ? w.firms[firm] : about(w, { to: id });
    draft = { to: id, firm: f?.id, months: 24, give: [], ask: [] };
    if (f?.open) {
      for (const [side, k] of [
        ['give', 'bear'],
        ['ask', 'keep'],
      ]) {
        const part = O.options(w, id, side, f.id).find(x => x.part.k === k)?.part;
        if (part) draft[side].push(part);
      }
    }
    if (opts.paper) {
      own = { base: structuredClone(draft), rounds: [], blank: terms(draft) };
      const k = w.trade?.drafts?.[ourKey()];
      if (k && w.t - k.t < 3) {
        draft = structuredClone(k.draft);
        own = structuredClone(k.own);
        reply = k.reply;
      }
    }
  }
  // What is written and not yet sent stays with its letter, or, where we write first, with whom it is for
  const ourKey = () => draft.to + '|' + (draft.firm || '');
  function keep() {
    if (opts.quiet || !opts.paper || !draft || bargain) return;
    const l = lying();
    if (l) {
      if (l.state !== 'open' || !drafting) return;
      const is = altered() ? draft : null;
      if (JSON.stringify(is) !== JSON.stringify(l.desk?.draft ?? null)) lay(l, { draft: is });
      return;
    }
    const was = w.trade?.drafts?.[ourKey()],
      is = own.sent || terms(draft) !== own.blank ? { t: w.t, draft, own, reply } : null;
    if (JSON.stringify(is) !== JSON.stringify(was ?? null)) act(w, 'draft', { to: ourKey(), paper: is });
  }
  let d0;
  // What the contract says as it lies before us: their last figures, or the letter's
  const stands = l => ({ ...structuredClone(reply?.terms || l?.offer || own.base), ...(l ? { from: l.id } : {}) });
  function open(id) {
    if (landing && !opts.quiet) {
      after = [id];
      return;
    } // a stamp is coming down: what it decides belongs to the letter it lands on
    turn++;
    el.hidden = false;
    dragging = pending = false;
    draft = bargain = reply = advice = confirm = null;
    earlier = [];
    adding = showBefore = false;
    struck = { give: [], ask: [] };
    own = null;
    if (!opts.quiet) opts.paper?.forget();
    if (d0 !== id) drafting = false;
    d0 = id;
    const l = w.trade?.letters?.find(x => x.id === id);
    bargain = O.bargains(w).find(x => x.id === id);
    if (l && l.state === 'taken') bargain = O.bargains(w).find(b => b.id === l.bargain);
    if (l && !opts.quiet && l.read == null) act(w, 'read', { letter: l.id });
    if (l && !bargain) {
      draft = structuredClone(l.offer);
      if (opts.paper) {
        reply = l.desk?.reply || null;
        advice = l.desk?.garside?.text;
        draft = stands(l);
        if (reply) drafting = true;
        if (l.state === 'open' && l.desk?.draft) {
          draft = structuredClone(l.desk.draft);
          drafting = true;
        }
      }
    } else if (!bargain && id) {
      const f = w.firms[id],
        to = f ? ownerOf(f) : id;
      if (party(w, to) && ![US, 'outside'].includes(to)) compose(to, f?.id);
    }
    paint();
    scroll.scrollTop = 0;
  }
  function inbox() {
    const letters = O.letters(w).slice().reverse(),
      all = O.bargains(w).slice().reverse();
    if (opts.paper)
      return opts.paper.inbox(w, {
        letters: letters.map(l => ({ l, name: nameOf(w, l.to), until: when(l.until) })),
        bargains: all.map(b => ({
          id: b.id,
          name: nameOf(w, b.to),
          said: b.said,
          when: when(b.t),
          state: b.state,
          net: signed(b.paid.them - b.paid.us),
        })),
        file: file(all),
        owners: O.owners(w)
          .map(id => option(id, nameOf(w, id)))
          .join(''),
      });
    const list = a =>
      a
        .map(
          b =>
            `<div class="letter"><h3>${button('open', b.id, nameOf(w, b.to))}</h3><p>${esc(b.said)}</p><small>${when(b.t)} · ${esc(b.state)} · ${signed(b.paid.them - b.paid.us)}</small></div>`,
        )
        .join('');
    return `<div class="mail"><div><h2>Letters</h2>
      ${
        letters
          .map(
            l => `<article class="letter"><h3>${who(l.to)}</h3><p class="quote">“${esc(l.text)}”</p>${l.docket ? `<p><small>${esc(l.docket)}</small></p>` : ''}
        <div class="row">${button('open', l.id, 'Read', 'primary')}${button('decline', l.id, 'Decline')}<small>By ${when(l.until)}</small></div></article>`,
          )
          .join('') || '<p class="muted">None.</p>'
      }
      </div><div><h2>Bargains</h2>${list(all.filter(b => b.state === 'running')) || '<p class="muted">None.</p>'}
      ${all.some(b => b.state !== 'running') ? `<details data-key="past"><summary>Past</summary>${list(all.filter(b => b.state !== 'running'))}</details>` : ''}</div></div>`;
  }
  // What is done with: letters declined, lapsed or agreed and run out, and the notices that have been read. The latest
  // first, a leaf at a time
  function file(all) {
    const L = [
        ...(w.trade?.letters || [])
          .filter(l => ['declined', 'lapsed'].includes(l.state))
          .map(l => ({
            t: l.ended ?? l.until,
            id: l.id,
            name: nameOf(w, l.to),
            about: subject(w, l).slice(nameOf(w, l.to).length).trim(),
            state: l.state === 'lapsed' ? 'Lapsed' : 'Declined',
            how: l.state,
          })),
        ...all
          .filter(b => b.state !== 'running')
          .map(b => ({
            t: b.ended ?? b.until,
            id: b.id,
            name: nameOf(w, b.to),
            about: b.said,
            state:
              { kept: 'Kept', 'we broke': 'We broke it', 'they broke': 'They broke it', ended: 'Ended' }[b.state] ||
              b.state,
            how: /broke/.test(b.state) ? 'broken' : 'kept',
          })),
      ].sort((a, b) => b.t - a.t),
      N = filed(w).reverse(),
      EACH = 8,
      all_ = filing === 'letters' ? L : N,
      pages = Math.max(1, Math.ceil(all_.length / EACH));
    leaf = Math.min(leaf, pages - 1);
    const part = X => X.slice(leaf * EACH, (leaf + 1) * EACH).map(q => ({ ...q, when: when(q.t) }));
    return {
      of: filing,
      page: leaf,
      pages,
      letters: { n: L.length, L: filing === 'letters' ? part(L) : [] },
      notices: { n: N.length, L: filing === 'notices' ? part(N).map(e => ({ ...e, go: leads(e, w) })) : [] },
    };
  }
  // opts.paper lays a letter, our answer and the estimates out as sheets of paper (page/paper/). Without it, or without
  // a letter, everything is one panel.
  const lying = () =>
    opts.paper && (w.trade?.letters || []).find(l => (bargain ? l.bargain === bargain.id : draft?.from === l.id));
  // On paper, prices are in pounds, shillings and pence
  const told = s => (opts.paper ? opts.paper.told(s) : s),
    shown = (f, x) => (opts.paper && f.key === 'price' ? opts.paper.price(x) : f.show(x));
  function agreement(b) {
    const cost = b.state === 'running' ? O.toBreak(w, b) : 0;
    const loans = [...b.give, ...b.ask].filter(p => p.k === 'lend' && p.left > 0.01);
    return `<h2>${who(b.to)}</h2><p class="muted">Signed ${when(b.t)} · ${esc(b.state)}</p>
      ${reply ? `<div class="reply" role="status">${esc(told(reply.says))}</div>` : ''}
      ${opts.paper ? '' : `<p class="sentence">${esc(told(b.said))}</p>`}
      <div class="row spread total"><span>We paid ${pounds(b.paid.us)}</span><span>They paid ${pounds(b.paid.them)}</span><b>${signed(b.paid.them - b.paid.us)}</b></div>
      ${loans.map(p => `<p>${b.give.includes(p) ? 'They owe us' : 'We owe them'} ${pounds(p.left)} on the loan.</p>`).join('')}
      ${b.owed.us || b.owed.them ? `<p>Still owed by us ${pounds(b.owed.us)}, by them ${pounds(b.owed.them)}.</p>` : ''}
      ${b.log
        .slice(1)
        .reverse()
        .map(e => `<p><small>${when(e.t)}</small> ${esc(told(e.text))}</p>`)
        .join('')}
      <div class="row actions">${button('write', b.to, 'Write', '')}
      ${b.state === 'running' ? (confirm ? `${button('break', b.id, 'Break, ' + pounds(cost), 'bad')}${button('cancel', b.id, 'Keep')}` : button('leave', b.id, 'Break')) : ''}</div>`;
  }
  function side(k) {
    const selected = draft[k],
      menu = menus[k],
      title = k === 'give' ? 'We give' : 'They give';
    const rows = selected
      .map((p, i) => {
        const item = menu.find(m => like(m.part, p)),
          label = item?.name || O.parts[p.k][k];
        const fields =
          item?.fields
            .map(f => {
              const x = p[f.key],
                id = [k, i, f.key].join('-');
              return `<label class="field"><span class="row spread"><span>${FIELD[f.key]}</span><b data-value="${id}">${esc(shown(f, x))}</b></span>
          <input type="range" aria-label="${title}, ${esc(label)}, ${f.key}" data-slider="${id}" min="${Math.min(f.lo, x)}" max="${Math.max(f.hi, x)}" step="${f.step}" value="${x}"></label>`;
            })
            .join('') ?? '<p class="bad">No longer available.</p>';
        return `<div class="terms"><div class="row spread"><b>${esc(label)}</b>${button('remove', k + '-' + i, 'Remove')}</div>${fields}<small data-note="${k}-${i}"></small></div>`;
      })
      .join('');
    const choices = menu
      .map((m, i) =>
        selected.some(p => like(p, m.part) || (['let', 'plots'].includes(p.k) && p.place === m.part.place))
          ? ''
          : option(i, m.name),
      )
      .join('');
    return `<h3>${title}</h3>${rows}<select data-add="${k}" class="add" aria-label="Add to what ${title.toLowerCase()}"><option value="">${'Add'}</option>${choices}</select>`;
  }
  // For the contract: what can be altered in the draft, what they asked for, and what could be put in
  const limits = k =>
    Object.fromEntries(draft[k].map((p, i) => [k + '-' + i, menus[k].find(m => like(m.part, p))?.fields || []]));
  const asked = () => {
    const l = lying(),
      o = reply?.terms || l?.offer,
      out = {};
    if (!o) return out;
    for (const k of ['give', 'ask'])
      draft[k].forEach((p, i) => {
        const q = o[k].find(x => like(x, p));
        if (q) for (const [f, v] of Object.entries(q)) if (typeof v === 'number') out[[k, i, f].join('-')] = v;
      });
    out.months = o.months;
    return out;
  };
  const could = k => {
    const kind = p => O.parts[p.k][k],
      kinds = new Map(),
      used = m =>
        draft[k].some(
          p =>
            like(p, m.part) ||
            (['let', 'plots'].includes(p.k) && ['let', 'plots'].includes(m.part.k) && p.place === m.part.place),
        );
    menus[k].forEach((m, i) => {
      if (used(m)) return;
      const s = m.name.slice(kind(m.part).length).replace(/^[, ]+/, '');
      if (!kinds.has(m.part.k)) kinds.set(m.part.k, { k: m.part.k, name: kind(m.part), which: [] });
      kinds.get(m.part.k).which.push({ i, name: s && s[0].toUpperCase() + s.slice(1) });
    });
    return [...kinds.values()];
  };
  // The answers in this haggle but the last, which lies on the letter; then the letters they sent before, the latest
  // first
  const before = (id, l) =>
    [
      ...(l?.desk?.rounds || own?.rounds || [])
        .slice(0, -1)
        .filter(r => r.says)
        .reverse()
        .map(r => ({ when: when(r.t) + ':', says: r.says })),
      ...(w.trade?.letters || [])
        .filter(x => x.to === id && x !== l && x.state !== 'open')
        .reverse()
        .map(x => ({
          id: x.id,
          when: when(x.t),
          state: { taken: 'agreed', declined: 'declined', lapsed: 'not answered' }[x.state] || x.state,
        })),
    ].slice(0, 7);
  const contract = (l, b) => {
    const base = l?.offer || b?.desk?.base || (!b && own && (own.sent ? own.base : draft)) || b,
      to = (l || b || draft).to,
      name = nameOf(w, to);
    return {
      id: l?.id || b?.id || 'own-' + to,
      to,
      firm: base.firm,
      name,
      by: l?.by || name,
      ours: !l,
      base,
      rounds: l?.desk?.rounds || b?.desk?.rounds || own?.rounds || [],
      draft: b ? null : draft,
      edit: !b && (!l || l.state === 'open'),
      fields: b ? {} : { ...limits('give'), ...limits('ask') },
      months: { key: 'months', lo: 6, hi: 60, step: 6 },
      asked: b ? {} : asked(),
      signed: b ? { t: b.t } : null,
      order: (l?.desk || b?.desk || own)?.order,
      adding: adding && !b && menus ? opts.paper.choices({ give: could('give'), ask: could('ask') }, adding) : '',
      marks: [
        ...(l?.desk?.marks || b?.desk?.marks || []).filter(m => m.on),
        ...(b || !l ? [] : opts.paper.closing(l, 'contract')),
      ],
      close: !b && l?.state === 'open' ? 'data-undraft=""' : b ? '' : 'data-shut=""',
    };
  };
  function editor() {
    const o = draft,
      id = o.to,
      fs = firmsOf(w, id),
      f = about(w, o),
      l = O.letters(w).find(x => x.id === o.from),
      t = O.talk(w, id, o.firm);
    ledger = books(w, id, o.firm);
    menus = { give: O.options(w, id, 'give', o.firm), ask: O.options(w, id, 'ask', o.firm) };
    const r = f && lastRow(f);
    const duration = `<label class="row"><b>For</b><select data-duration aria-label="How long">${[6, 12, 18, 24, 36, 48, 60].map(m => option(m, m + ' months · ' + O.when(w, m), o.months)).join('')}</select></label>`;
    const meta = `${f ? `${esc((f.way === 'grain' ? 'corn' : f.way).replace(/^./, c => c.toUpperCase()))}, ${opts.onJump ? button('jump', f.id, w.places[f.place].name) : esc(w.places[f.place].name)}. ${f.open ? `${ledger.n.hands} hands.${r && Math.round(r.profit) ? ` ${r.profit < 0 ? 'Lost' : 'Cleared'} ${pounds(Math.abs(r.profit))} last month.` : ''}` : 'Shut.'}` : ledger.rent ? `About ${pounds(ledger.rent)} a month in income.` : 'Private owner.'} ${pounds(ledger.cash)} in hand.`;
    const left = `${t.left ? `${t.left} ${t.left === 1 ? 'try' : 'tries'} left.` : `Only their terms until ${when(t.until)}.`} We have ${pounds(cash(w, US))}.`;
    const paper = lying();
    if (opts.paper)
      return opts.paper.talks(w, {
        letter: paper,
        name: nameOf(w, id),
        open: !!l,
        reply,
        meta,
        left,
        talk: t,
        purse: pounds(cash(w, US)),
        contract: contract(paper),
        until: paper ? when(paper.until) : '',
        docket: paper ? O.sentence(w, paper.offer) : '',
        to: id,
        works:
          fs.length > 1
            ? `<select aria-label="Works" data-works>${fs.map(x => option(x.id, x.name, o.firm)).join('')}</select>`
            : '',
        trace: ledger.n && opts.onGood ? button('good', ledger.n.good, name(ledger.n.good) + ' trade') : '',
        before: before(id, paper),
        showBefore,
        advice,
        live: live(w, id).map(b => button('open', b.id, 'Bargain of ' + when(b.t))),
        inbox: O.letters(w).length,
      });
    return `<div class="row spread"><h2>${who(id)}</h2>
      ${fs.length > 1 ? `<select aria-label="Works" data-works>${fs.map(x => option(x.id, x.name, o.firm)).join('')}</select>` : ''}</div>
      <p class="muted">${meta}</p>
      ${ledger.n && opts.onGood ? button('good', ledger.n.good, 'Trace ' + low(ledger.n.good)) : ''}
      ${l ? `<div class="reply"><p class="quote">“${esc(l.text)}”</p>${l.docket ? `<p><small>${esc(l.docket)}</small></p>` : ''}<div class="row">${button('original', l.id, 'Their terms')}${button('decline', l.id, 'Decline')}<small>By ${when(l.until)}</small></div></div>` : o.from ? '<p class="bad">This letter is closed.</p>' : ''}
      ${earlier.length ? `<details data-key="earlier"><summary>Earlier letters</summary>${earlier.map(s => `<p>${esc(s)}</p>`).join('')}</details>` : ''}
      ${reply ? `<div role="status" class="reply"><b>${reply.answer === 'terms' ? 'Counteroffer' : 'Reply'}</b><p>${esc(reply.says)}</p>${reply.would ? `<p>${esc(reply.would)}</p>` : ''}${reply.docket ? `<p><small>${esc(reply.docket)}</small></p>` : ''}${reply.terms ? `<div class="row">${button('take', id, 'Take these', '')}</div>` : ''}</div>` : ''}
      <p class="sentence"></p><div class="sides"><div>
      ${side('give')}${side('ask')}
      ${duration}
      </div><div class="estimates"></div></div>
      <div class="row actions">${button('send', id, 'Sign and send', 'primary')}${button('advice', id, 'Ask Garside', '')}</div>
      <p class="muted">${left}</p>
      <p class="hint" role="status"></p><div class="advice">${advice ? esc(advice) : ''}</div>
      ${live(w, id)
        .map(b => `<p>${button('open', b.id, 'Bargain of ' + when(b.t))}</p>`)
        .join('')}`;
  }
  // Have the terms been altered since the letter, or since their last answer, which may offer terms of its own?
  const terms = o => JSON.stringify([o.give, o.ask, o.months]),
    counter = () => !!reply?.terms,
    altered = () => {
      const l = lying();
      return l
        ? terms(draft) !== terms(l.offer) && !(reply?.terms && terms(draft) === terms(reply.terms))
        : !!reply?.terms && terms(draft) !== terms(reply.terms);
    };
  // What is done to a letter on the desk stays with it: the stamps on it, Garside's minute, their last answer. null
  // takes a thing away
  const lay = (l, change) => act(w, 'desk', { letter: l.id, change });
  function sums() {
    const o = draft;
    // until it is sent, it is simply being written
    if (opts.paper && !lying() && own && !own.sent) own.base = structuredClone(draft);
    if (!opts.paper)
      get('.sentence').textContent = o.give.length || o.ask.length ? told(O.sentence(w, o)) : 'Nothing offered yet.';
    if (!opts.paper) {
      const said = new Set(); // a remark that holds for two terms is made once
      for (const k of ['give', 'ask'])
        o[k].forEach((p, i) => {
          get(`[data-note="${k}-${i}"]`).textContent = (O.parts[p.k].note?.(p, o) || '')
            .split(/(?<=\.) /)
            .filter(x => x && !said.has(x) && said.add(x))
            .join(' ');
        });
    }
    const valid = O.able(w, o),
      stale = ['give', 'ask'].some(k => o[k].some(p => !menus[k].some(x => like(x.part, p))));
    const press = get('[data-send]');
    if (press) press.disabled = !valid.ok || stale;
    if (opts.paper)
      opts.paper.state(box, {
        open: !!lying() && lying().state === 'open',
        fresh: !lying(),
        altered: altered(),
        counter: counter(),
        valid: valid.ok && !stale && o.give.length + o.ask.length > 0,
        left: O.talk(w, o.to, o.firm).left,
      });
    get('.hint').textContent =
      (lying() && lying().state !== 'open') || (opts.paper && !o.give.length && !o.ask.length)
        ? ''
        : stale
          ? 'Some terms are no longer available.'
          : valid.why || '';
    if (!opts.paper) get('[data-duration]').disabled = !lasts(o);
    if (get('.estimates')) {
      const E = get('.estimates');
      E.innerHTML = stale ? '' : forecast(w, o, ledger);
      if (opts.paper) E.parentNode.hidden = !E.innerHTML;
    }
    keep();
    const ask = get('[data-advice]');
    if (ask) ask.disabled = !!advice;
  }
  function paint() {
    const y = scroll.scrollTop;
    date(w);
    const nav = `<div class="row nav">${button('inbox', '', 'Letters (' + O.letters(w).length + ')', '')}
      <select data-owner aria-label="Choose an owner"><option value="">Write to…</option>${O.owners(w)
        .map(id => option(id, nameOf(w, id), draft?.to))
        .join('')}</select></div>`;
    const paper = lying(),
      loose = opts.paper && !paper;
    el.classList.toggle('lying', !!opts.paper);
    passage(
      box,
      paper
        ? bargain
          ? opts.paper.bargain(w, {
              letter: paper,
              name: nameOf(w, bargain.to),
              html: agreement(bargain),
              contract: contract(paper, bargain),
            })
          : editor()
        : loose
          ? bargain
            ? opts.paper.bargain(w, {
                name: nameOf(w, bargain.to),
                html: agreement(bargain),
                contract: contract(null, bargain),
              })
            : draft
              ? editor()
              : inbox()
          : nav + (bargain ? agreement(bargain) : draft ? editor() : inbox()),
    );
    if (draft) sums();
    if (opts.paper) {
      opts.paper.dress(box, w);
      opts.paper.drafting(box, lying()?.state === 'open' && !bargain ? drafting : true, w);
    }
    scroll.scrollTop = y;
    lies();
  }
  function update(world) {
    if (w !== world) {
      if (bargain) bargain = O.bargains(world).find(x => x.id === bargain.id);
      if (draft && !party(world, draft.to)) {
        draft = reply = advice = null;
        earlier = [];
      }
    }
    w = world;
    if (el.hidden) return;
    if (dragging) {
      pending = true;
      return;
    }
    paint();
  }
  // While a finger is down nothing is written anew, or the press would lose what it is on
  box.onpointerdown = e => {
    dragging = true;
    if (e.target.dataset.slider) {
      e.target.addEventListener('lostpointercapture', release, { once: true });
    }
  };
  const release = () => {
    dragging = false;
    if (pending) {
      pending = false;
      update(w);
    }
  };
  for (const k of ['pointerup', 'pointercancel'])
    addEventListener(k, () => {
      if (dragging) setTimeout(release);
    });
  // The contract tells what has been written on it
  box.addEventListener('altered', e => {
    const { id, v, done } = e.detail;
    if (!draft) return;
    if (id === 'months') draft.months = v;
    else {
      const [k, i, f] = id.split('-');
      if (!draft[k]?.[i]) return;
      draft[k][i] = { ...draft[k][i], [f]: v };
    }
    reach();
    dragging = !done;
    done ? paint() : sums();
  });
  // An agreement about a road alone has no term to be read or altered: it runs at least until the road is due
  const reach = () => {
    const by = Math.max(0, ...draft.give.filter(p => p.k === 'road').map(p => p.by));
    if (opts.paper && by && !runs(draft)) draft.months = Math.max(stands(lying()).months, Math.ceil(by / 6) * 6);
  };
  box.oninput = e => {
    if (!e.target.dataset.slider) return;
    const id = e.target.dataset.slider,
      [k, i, key] = id.split('-'),
      p = draft[k][i];
    p[key] = +e.target.value;
    const field = menus[k].find(m => like(m.part, p)).fields.find(x => x.key === key);
    get(`[data-value="${id}"]`).textContent = shown(field, p[key]);
    sums();
  };
  box.onchange = e => {
    const d = e.target.dataset,
      v = e.target.value;
    if (d.owner != null) {
      open();
      if (v) {
        compose(v);
        paint();
      }
      return;
    }
    if (d.works != null) {
      reply = advice = null;
      earlier = [];
      compose(draft.to, v);
      paint();
    }
    if (d.add && v !== '') {
      draft[d.add].push({ ...menus[d.add][+v].part });
      paint();
    }
    if (d.duration != null) {
      draft.months = +v;
      sums();
    }
  };
  // trade/garside.mjs
  const thought = () =>
    opinion(w, (w.trade?.letters || []).find(l => l.id === draft.from) || { to: draft.to, offer: draft });
  // The papers go back to their drawer, and are closed unless another has been taken out meanwhile
  let turn = 0,
    landing = false,
    after = null;
  const goAway = async () => {
    const n = turn;
    await opts.paper.away(box);
    if (turn === n) close();
  };
  box.addEventListener('inked', e => {
    landing = true;
    const l = lying(),
      m = { ...e.detail.mark, t: w.t };
    if (!l) {
      (own.marks ??= []).push(m);
      opts.paper.imprint(box, { id: 'own-' + draft.to, desk: own }, w, true);
      return;
    }
    lay(l, { marks: [...(l.desk?.marks ?? []), m] });
    opts.paper.imprint(box, l, w, m.on);
  });
  box.addEventListener('stamped', e => {
    landing = false;
    decide(e).finally(() => {
      if (after) {
        const [id] = after;
        after = null;
        open(id);
      }
    });
  });
  async function decide(e) {
    const stamp = e.detail.act,
      l = lying();
    if (!l) {
      // our own letter, written first
      if (stamp === 'agree' && reply?.terms) draft = structuredClone(reply.terms);
      if (!own.sent) {
        own.sent = true;
        own.base = structuredClone(draft);
      }
      const ours = structuredClone(draft),
        result = act(w, 'send', { offer: draft });
      if (reply?.says) earlier.push(reply.says + ' ' + (reply.would || ''));
      reply = result.answer || { says: result.why };
      reply.n = earlier.length + 1;
      if (terms(ours) !== terms(own.base) || reply.terms || own.rounds.length)
        own.rounds.push({
          ours,
          theirs: reply.terms || null,
          says: [reply.says, reply.would].filter(Boolean).join(' '),
          t: w.t,
        });
      if (result.ok) {
        const b = result.bargain;
        act(w, 'desk', {
          bargain: b.id,
          change: { base: own.base, rounds: own.rounds, marks: own.marks || [], order: own.order },
        });
        if (w.trade.drafts?.[ourKey()]) act(w, 'draft', { to: ourKey(), paper: null });
        await goAway();
        tell('signed', 'Signed with ' + nameOf(w, b.to) + '.', b);
        return;
      }
      if (reply.terms) draft = structuredClone(reply.terms);
      paint();
      scroll.scrollTop = 0;
      tell('refused', reply.brief || reply.says);
      return;
    }
    if (stamp === 'decline') {
      act(w, 'decline', { letter: l.id });
      if (l.desk?.draft) lay(l, { draft: null });
      await goAway();
      tell('declined', 'We declined the offer from ' + nameOf(w, l.to) + '.');
      return;
    }
    if (stamp === 'agree') draft = stands(l);
    const ours = structuredClone(draft),
      sent = O.sentence(w, draft),
      result = act(w, 'send', { offer: draft });
    if (reply?.says) earlier.push(reply.says + ' ' + (reply.would || ''));
    earlier.push(sent);
    reply = result.answer || { says: result.why };
    const round = {
        ours,
        theirs: result.ok ? ours : reply.terms || null,
        says: [reply.says, reply.would].filter(Boolean).join(' '),
        t: w.t,
      },
      change = stamp === 'agree' ? {} : { rounds: [...(l.desk?.rounds ?? []), round] };
    if (result.ok) {
      lay(l, { ...change, reply: null, draft: null });
      const b = result.bargain;
      await goAway();
      tell('signed', 'Signed with ' + nameOf(w, b.to) + '.', b);
      return;
    }
    const { says, would, docket, terms: back } = reply;
    lay(l, { ...change, reply: { says, would, docket, terms: back, n: (l.desk?.reply?.n || 0) + 1, t: w.t } });
    reply = l.desk.reply;
    if (reply.terms) draft = stands(l);
    paint();
    scroll.scrollTop = 0;
    tell('refused', reply.brief || reply.says);
  }
  // Drafting: the terms come out beside the letter, and go away again leaving everything as it was
  let drafting = false;
  const draw = on => {
      drafting = on;
      opts.paper?.drafting?.(box, on, w);
    },
    undraft = () => {
      if (!drafting) return false;
      draw(false);
      const l = lying();
      setTimeout(() => {
        if (!drafting && !bargain && l && lying() === l && !el.hidden) {
          draft = stands(l);
          struck = { give: [], ask: [] };
          adding = false;
          opts.paper.forget();
          paint();
        }
      }, 440);
      return true;
    };
  if (opts.paper && !opts.quiet)
    addEventListener(
      'keydown',
      e => {
        if (e.key === 'Escape' && !el.hidden && adding && !document.querySelector('.held')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          adding = false;
          paint();
          get('.adds')?.focus({ preventScroll: true });
          return;
        }
        if (
          e.key === 'Escape' &&
          !el.hidden &&
          drafting &&
          !document.querySelector('.held') &&
          !document.activeElement?.matches('.typed')
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          undraft();
        }
      },
      true,
    );
  // His ticket lies on the desk beside the stamps, outside this panel
  const ask = () => {
    const l = lying();
    if (!l || l.desk?.garside || el.hidden) return;
    advice = thought();
    lay(l, { garside: { t: w.t, text: advice } });
    paint();
  };
  if (opts.paper && !opts.quiet)
    document.addEventListener('click', e => {
      if (e.target.closest?.('#garside.ready')) ask();
    });
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.shut != null) return close();
    if (d.draft != null) {
      const mine = lying()?.desk?.draft;
      if (mine) {
        draft = structuredClone(mine);
        paint();
        void box.offsetWidth;
      }
      draw(true);
      get('.figure.open')?.focus({ preventScroll: true });
      return;
    }
    if (d.undraft != null) return undraft();
    if (d.inbox != null) return open();
    if (d.file) {
      filing = d.file;
      leaf = 0;
      paint();
      return;
    }
    if (d.leaf) {
      leaf = +d.leaf;
      paint();
      return;
    }
    if (d.lead) return opts.onLead?.(d.lead);
    if (d.open || d.original) return open(d.open || d.original);
    if (d.write) {
      open();
      compose(d.write);
      paint();
      return;
    }
    if (d.jump) {
      const f = w.firms[d.jump];
      return opts.onJump?.({ place: f.place, firm: f.id, building: f.building });
    }
    if (d.good) return opts.onGood?.(d.good);
    if (d.decline) {
      const l = act(w, 'decline', { letter: d.decline });
      open();
      tell('declined', 'We declined the offer from ' + nameOf(w, l.to) + '.');
      return;
    }
    if (d.remove) {
      const [k, i] = d.remove.split('-');
      draft[k].splice(+i, 1);
      paint();
    }
    if (d.strikeout) {
      const [k, i] = d.strikeout.split('-'),
        [part] = draft[k].splice(+i, 1);
      struck[k] = struck[k].filter(p => !like(p, part)).concat(part);
      reach();
      paint();
      return;
    }
    if (d.unstrike) {
      const [k, id] = d.unstrike.split('|'),
        l = lying(),
        past = [...(l?.desk?.rounds || own?.rounds || []).flatMap(r => [r.ours, r.theirs]), stands(l)]
          .filter(Boolean)
          .reverse()
          .concat(l?.offer || own.base),
        src = past.find(o => o[k].some(p => partKey(p) === id));
      if (src) {
        const at = src[k].findIndex(p => partKey(p) === id),
          ours = struck[k].find(p => partKey(p) === id);
        draft[k].splice(Math.min(at, draft[k].length), 0, structuredClone(ours || src[k][at]));
        reach();
        paint();
      }
      return;
    } // it comes back with whatever we had written in it
    if (d.rub != null) {
      struck = { give: [], ask: [] };
      draft = stands(lying());
      adding = false;
      paint();
      return;
    }
    if (d.kind) {
      adding = adding === d.kind ? true : d.kind;
      paint();
      return;
    }
    if (d.more) {
      adding = !adding;
      paint();
      return;
    }
    if (d.before != null) {
      showBefore = !showBefore;
      paint();
      return;
    }
    if (d.tick) {
      const [k, i] = d.tick.split('-'),
        part = { ...menus[k][+i].part },
        o = draft;
      b.classList.add('on');
      setTimeout(
        () => {
          if (draft !== o || o[k].some(p => like(p, part))) return;
          o[k].push(part);
          last(wrote(k, part));
          adding = false;
          reach();
          paint();
        },
        matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220,
      );
    }
    if (d.take) {
      draft = structuredClone(reply.terms);
      paint();
    }
    if (d.advice) {
      advice = thought();
      const l = lying();
      if (l) {
        lay(l, { garside: { t: w.t, text: advice } });
        paint();
        return;
      }
      get('.advice').textContent = advice;
      b.disabled = true;
    }
    if (d.send) {
      const sent = O.sentence(w, draft),
        result = act(w, 'send', { offer: draft });
      if (reply) earlier.push(reply.says + ' ' + (reply.would || ''));
      earlier.push(sent);
      reply = result.answer || { says: result.why };
      advice = null;
      if (result.ok) {
        bargain = result.bargain;
        draft = null;
      }
      paint();
      scroll.scrollTop = 0;
      tell(
        result.ok ? 'signed' : 'refused',
        result.ok ? 'Signed with ' + nameOf(w, bargain.to) + '.' : reply.brief || reply.says,
        bargain,
      );
    }
    if (d.leave || d.cancel) {
      confirm = !!d.leave;
      paint();
    }
    if (d.break) {
      const r = act(w, 'leave', { bargain: d.break });
      confirm = reply = null;
      paint();
      tell('broken', r.event?.text || r.why, bargain);
    }
  };
  const close = () => {
    dragging = pending = false;
    hide();
    if (!opts.quiet) opts.paper?.put?.();
  };
  return {
    update,
    open,
    close,
    get isOpen() {
      return !el.hidden;
    },
  };
}
