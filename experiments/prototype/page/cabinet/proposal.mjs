// What a department lays before us: a minute on one sheet, like a letter. Who proposes it stands at its head, in the
// colour of the department; then what, why, what it costs and what is hoped for. Another department's objection is
// pinned on in a colour of its own. It is signed on the line.
//   minute(desk, p, o)        the sheet, and what lies beside it
//   head(w, dept, o)          its head: portrait, department, who leads it. o: { t, until, again }
//   slips(w, L)               the small papers at the foot: where to go, and what else waits
//   change(desk, p)           the ordinary sheet with everything filled in as they have it
// Which papers there are, and in what order, is in papers.mjs; the steps, and where each lies, in steps.mjs; the bars
// in
// purse.mjs; the map beside it in beside.mjs.
// A project's quote has steps: [{ cost }] and, with a loan, raises and rate. Who in the cabinet is against it, and why:
// against: { dept, why } or a list of them, in the quote or among the arguments of the act. Whoever speaks for it
// stands
// under `for`, in the same way. A quote with a life in it is about somebody (appoint), whose card lies beside the
// sheet.
import { act as through } from '../../core/door.mjs';
import { portrait } from '../portraits/index.mjs';
import { departments, office, sentence } from './read.mjs';
import { dateAt, esc, MONTHS, pounds, told as oldMoney, when } from '../words.mjs';
import { colour } from './colours.mjs';
import { sums, told } from './words.mjs';
import { minds } from './chair.mjs';
import { bar, bars } from './purse.mjs';
import { headOf, quoted, rows } from './steps.mjs';
import { first, limit } from './who.mjs';

export const by = p => `Answer by ${MONTHS[dateAt(p.until).month]}`;

const HANDS = ['plain', 'fine', 'dawning'],
  hand = id => HANDS[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HANDS.length];
export const dot = s => (/[.?!]$/.test(s || '') ? s : (s || '') + '.');
// The quote's own words. What it costs stands on the bar, so that a quote that has it apart (say) goes without
// An offer to an owner says what is in it.
const terms = (w, q, p) =>
  p.args.offer
    ? dot(oldMoney(sentence(w, p.args.offer)))
    : `${dot(oldMoney(q.say ?? q.why ?? ''))}${q.say && q.months ? ` Done ${when(w.t + q.months)}.` : ''}`;
// Who is against it, and who for: as the quote or the act has it, or as the reason itself says, 'Finance is against it:
// ...'
function others(p, q) {
  const L = [
    ...[q.against ?? p.args.against ?? []].flat().map(a => ({ ...a, stand: 'Against' })),
    ...[q.for ?? p.args.for ?? []].flat().map(a => ({ ...a, stand: 'For' })),
  ];
  let { why } = p;
  for (const [dept, e] of Object.entries(departments()))
    why = why.replace(new RegExp(` ?${e.name} is (against|for) it[:.] (.*?)(?:\\.(?=\\s|$)|$)`), (_, stand, s) => {
      L.push({ dept, why: s[0].toUpperCase() + s.slice(1), stand: stand === 'for' ? 'For' : 'Against' });
      return '';
    });
  return { why, others: L };
}

// Without a head the longest-serving clerk acts
const who = (w, dept) =>
  `<span class="mount">${portrait(headOf(w, dept))}</span><div class="sender"><p class="unit">${esc(departments()[dept]?.name ?? dept)}</p><p class="lead">${esc(headOf(w, dept)?.name ?? 'The senior clerk')}</p></div>`;
export const head = (w, dept, { t, until, again }) =>
  `<header class="band" style="--band:${colour(dept).paper};--edge:${colour(dept).dark}">${who(w, dept)}<p class="dates"><span>${when(t)}</span><b>${by({ until })}</b>${again != null ? `<i>Not answered in ${when(again)}</i>` : ''}</p></header>`;
const slip = (text, attrs) =>
  `<button type="button" class="slip" data-paper="btn:coupon.${esc(text)}" ${attrs}>${esc(text)}</button>`;
// L: [[text, attributes], ...]
export const slips = L => (L.length ? `<p class="slips">${L.map(q => slip(...q)).join('')}</p>` : '');
// A number on the sheet is the number on the map
export const number = n => (n ? `<b class="no">${n}</b>` : '');

export function minute(desk, p, { never, upTo, marks = '', ways = [] }) {
  const w = desk.w,
    name = departments()[p.dept]?.name ?? p.dept,
    q = quoted(w, p),
    s = told(w, p.act, p.args),
    L = p.act === 'project' ? rows(w, p) : [],
    { why, others: O } = others(p, q);
  const line = r => {
    const text = `${esc(r.do)}${r.at && r.at !== s.at ? `, ${esc(r.at)}` : ''}`;
    return `<li${r.n ? ` data-n="${r.n}"` : ''}>${number(r.n)}${r.n ? `<button type="button" class="step" data-cab="place" data-n="${r.n}" title="Show on the map">${text}</button>` : `<span class="step">${text}</span>`}<b>${r.cost > 0.5 ? pounds(r.cost) : r.terms ? `${pounds(r.terms)} a month` : ''}</b>${r.offer ? `<small>${esc(oldMoney(dot(sentence(w, r.offer))))}</small>` : ''}</li>`;
  };
  return `<div class="cab proposal"><section class="minute" data-band data-paper="minute:${esc(p.dept)}.${esc(p.id)}" aria-label="${esc(name)} proposes">
    <button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>
    ${head(w, p.dept, { t: p.t, until: p.until, again: p.again })}
    <h2>${esc(s.do)}${s.at ? `, ${esc(s.at)}` : ''}</h2>
    ${L.length ? `<ol class="steps">${L.map(line).join('')}</ol>` : `<p class="terms">${esc(q.ok && !q.life ? terms(w, q, p) : '')}</p>${minds(w, q)}`}
    <div class="says ${hand(headOf(w, p.dept)?.id ?? 'clerk')}"><p>${esc(oldMoney(dot(why)))}</p>${p.expects ? `<p><i>Hoped for</i> ${esc(oldMoney(dot(p.expects)))}</p>` : ''}</div>
    ${bars(w, p, q).map(bar).join('')}
    ${q.ok ? '' : `<p class="bad" role="status">${esc(dot(q.why))}</p>`}
    <div class="foot"><div class="dos"><button type="button" class="do" data-cab="refuse" data-id="${esc(p.id)}">Refuse</button>${changes(p) ? `<button type="button" class="do" data-cab="change" data-id="${esc(p.id)}">${p.act === 'appoint' ? 'Others' : 'Change'}</button>` : ''}</div>${sign(desk, q.cost > 0.5 ? `Sign for ${pounds(q.cost)}` : p.act === 'borrow' ? `Sign for ${pounds(p.args.amount)}` : 'Sign', q.ok)}</div>
    <div class="never"><button type="button" role="checkbox" aria-checked="${never}" class="tickline" data-cab="never"><i class="tickbox">${never ? '<svg viewBox="0 0 22 20"><path d="M2.5 10.5L7.5 16.5 19.5 2.5"/></svg>' : ''}</i>Don’t ask me about this again</button>${never ? heed(desk, [p], name, upTo) : ''}</div>
    ${marks}</section>
    <aside class="beside">${O.map(a => `<section class="objection" data-paper="objection:${esc(a.dept)}.${esc(p.id)}" aria-label="${esc(departments()[a.dept]?.name ?? a.dept)}, ${a.stand.toLowerCase()}"><header>${who(w, a.dept)}<b class="stand ${a.stand.toLowerCase()}">${a.stand}</b></header><p class="says ${hand(headOf(w, a.dept)?.id ?? 'clerk')}">${esc(oldMoney(dot(a.why)))}</p></section>`).join('')}${
      q.life
        ? `<section class="indexcard head" data-paper="index:head.${esc(p.args.who ?? p.id)}"><span class="mount">${portrait({ id: p.args.who ?? p.id, name: q.name ?? '' })}</span><h2>${esc(q.name ?? '')}</h2>${q.age ? `<p class="facts">Aged ${q.age}</p>` : ''}${[
            q.life,
          ]
            .flat()
            .slice(0, 5)
            .map(t => `<p>${esc(t)}</p>`)
            .join('')}</section>`
        : ''
    }${slips(ways)}</aside></div>`;
}
export const sign = (desk, text, can, attrs = 'data-cab="sign"') => {
  const b = `<button class="go first" type="button" ${attrs} ${can ? '' : 'disabled'}>${esc(text)}</button>`;
  return desk.sheets ? desk.sheets.signed(b) : b;
};
// What the tick comes to, signed or refused. L: the proposals it is about
export function heed(desk, L, name, upTo) {
  const much = most(desk.w, L),
    them = L.length > 1 ? ['these', 'they are'] : ['it', 'it is'];
  return `${much ? limit(desk, L[0].act, { near: much, v: upTo ?? first(much), attrs: 'data-upto' }) : ''}<p>Signed, ${esc(name)} will see to ${them[0]} from now on. Refused, ${them[1]} left to us.</p>`;
}
// The dearest of them, if a limit in pounds means something for any
export const most = (w, L) =>
  L.flatMap(handed).some(sums) ? Math.max(0, ...L.map(p => quoted(w, p).cost || p.args.amount || 0)) : 0;
// A project is left to a department only if all its steps are
export const handed = p => [...new Set([p.act, ...(p.act === 'project' ? (p.args.steps ?? []).map(s => s.act) : [])])];

// ---- Changing it: the sheet on which we would do it ourselves. Whatever is done there answers the proposal
const ON = {
  appoint: (desk, a) => desk.open('cabinet', 'chair:' + a.dept),
  // The firm's own letter, with what they would offer pencilled on the agreement
  admit(desk, { caller, ...terms }) {
    desk.open('cabinet', 'caller:' + caller);
    const c = desk.cabinet.caller;
    if (c) desk.cabinet.terms = { ...c.asks, ...terms };
  },
  turnAway: (desk, a) => desk.open('cabinet', 'caller:' + a.caller),
  invite(desk, a) {
    desk.open('build');
    desk.tab = 'works';
    desk.way = a.way;
    desk.invite(a.place);
  },
  bond: money('bond'),
  renegotiate(desk, a) {
    desk.open('money');
    desk.press({ dataset: { anew: a.loan } });
  },
  relay(desk, a) {
    desk.turnTo({ road: a.road });
    desk.ask(desk.better(desk.w.roads[a.road]).find(q => q.act === 'relay'));
  },
  borrow(desk, a) {
    desk.open('money');
    desk.borrow(a.from ?? 'outside');
  },
  repay(desk, a) {
    desk.open('money');
    desk.repay(
      a.loan ?? desk.w.econ.loans.filter(l => l.to === 'administration').sort((a, b) => b.rate - a.rate)[0]?.id,
    );
  },
  rates: money('rates'),
  dues: money('dues'),
  spend: money('roads'),
  build(desk, a) {
    desk.open('build');
    desk.tab = a.way ? 'works' : 'homes';
    desk.kit = a.way ? null : a.kit;
    desk.way = a.way ?? null;
    desk.choose(a.plot);
    desk.visit({ plot: a.plot });
  },
  layOut(desk, a) {
    desk.open('build');
    desk.tab = 'streets';
    desk.visit({ place: a.place }, a.near);
    desk.near = a.near;
    desk.ask({
      ...{ act: 'layOut', args: { ...a }, title: `New streets in ${desk.w.places[a.place].name}`, go: 'Lay out' },
      fields: [{ key: 'homes', label: 'Room for', lo: 6, hi: 60, step: 2, show: v => `${v} homes` }],
      then: () => (desk.near = null),
    });
  },
  road(desk, a) {
    desk.turnTo({ road: a.road });
    desk.ask(desk.better(desk.w.roads[a.road]).find(q => q.args.mode === (a.mode ?? 'metalled')));
  },
  relief: about('place'),
  lend: about('firm'),
  give: about('firm'),
  buyWorks: about('firm'),
  reopen: about('firm'),
  closeWorks: about('firm'),
  mend: about('building'),
  demolish: about('building'),
  offerLand: about('plot'),
  buyLand(desk, a) {
    about(a.field ? 'field' : 'plot')(desk, a, 'buyLand');
  },
};
function money(press) {
  return desk => {
    desk.open('money');
    desk.press({ dataset: { press } });
  };
}
// What can be done with a thing stands on its own sheet, and there is the question with its slider
function about(kind) {
  return (desk, a, act) => {
    const sel = { [kind]: a[kind] };
    desk.turnTo(sel);
    const q = desk.choices(sel).find(([, q]) => q.act === act)?.[1];
    if (q) desk.ask(q);
  };
}
export const changes = p => !!ON[p.act] || p.act === 'send' || letterOf(p) != null;
const letterOf = p => p.args?.letter ?? p.args?.offer?.from ?? null;
export function change(desk, p) {
  const id = letterOf(p),
    { offer } = p.args;
  // An offer lies drafted on the contract, as if we had written it there ourselves
  if (offer) {
    const draft = structuredClone(offer);
    if (id) through(desk.w, 'desk', { letter: id, change: { draft } });
    else
      through(desk.w, 'draft', {
        to: `${offer.to}|${offer.firm || ''}`,
        paper: { t: desk.w.t, draft, own: { base: structuredClone(offer), rounds: [], blank: '' } },
      });
    return desk.open('offers', id ?? offer.firm ?? offer.to);
  }
  if (id) return desk.open('offers', id);
  ON[p.act](desk, p.args, p.act);
  desk.changing = p;
  // As they have it, wherever the sheet has a place for it
  const q = desk.q;
  if (q) {
    for (const [k, v] of Object.entries(p.args)) if (k in q.args || q.fields?.some(f => f.key === k)) q.args[k] = v;
    for (const f of q.fields ?? []) {
      f.lo = Math.min(f.lo, q.args[f.key]);
      f.hi = Math.max(f.hi, q.args[f.key]);
    }
  }
  desk.paperwork(true);
}
