// What a department lays before us: a minute on one sheet, like a letter. What, why, what it costs and what is hoped
// for, who says so; the steps of a project, and another department's objection pinned to it. It is signed on the line.
//   minute(desk, p, o)   the sheet
//   change(desk, p)      the ordinary sheet with everything filled in as they have it
//   bars(w, p, q)        what it takes, as bars: this, what is promised already, and what would be left
// Which papers there are, and in what order, is in papers.mjs.
// A project's quote has steps: [{ cost }] and, with a loan, raises and rate. Who in the cabinet is against it, and why:
// against: { dept, why } or a list of them, in the quote or among the arguments of the act. A quote with a life in it
// is
// about somebody (appoint), whose card lies beside the sheet.
import { act as through, quote as ask } from '../../core/door.mjs';
import { books, departments, office, sentence } from './read.mjs';
import { dateAt, esc, MONTHS, pounds, told as oldMoney, when } from '../words.mjs';
import { mark, sums, told } from './words.mjs';
import { minds } from './chair.mjs';
import { first, limit } from './who.mjs';

export const by = p => `Answer by ${MONTHS[dateAt(p.until).month]}`;

// ---- What it costs, as bars. draw.mjs draws them
// What a loan among the steps takes each month at first
const eachMonth = (steps, rate) => {
  const a = steps.find(s => s.act === 'borrow')?.args;
  return a && rate ? a.amount / (a.months ?? 240) + (a.amount * rate) / 1200 : 0;
};
// more: how much more it may come to, as a part of the cost: whoever reckoned it isn't sure
export const purse = (w, { cost = 0, month = 0, lent = 0, more = 0 }) => {
  const B = books(w),
    L = [];
  if (cost > 0.5)
    L.push({
      name: lent ? 'With the loan' : 'In hand',
      whole: B.cash + lent,
      parts: [
        { name: 'This', v: cost, tone: 'this' },
        { name: 'Perhaps', v: more < 0.05 ? 0 : cost * more, tone: 'perhaps' },
        { name: 'Promised', v: B.left, tone: 'promised' },
      ],
    });
  if (month > 0.5 && B.income > 0)
    L.push({
      name: 'Income a month',
      whole: B.income,
      parts: [
        { name: 'This', v: month, tone: 'this' },
        { name: 'Loans', v: B.service, tone: 'promised' },
      ],
    });
  return L;
};
export function bars(w, p, q) {
  const steps = p.act === 'project' ? (p.args.steps ?? []) : [{ act: p.act, args: p.args }],
    // A salary costs nothing today, and something every month
    wages = !q.cost && q['a month'] != null;
  return purse(w, {
    lent: steps.filter(s => s.act === 'borrow').reduce((s, x) => s + (x.args.amount || 0), 0),
    month: wages ? q['a month'] : (q['a month at first'] ?? q['interest a month'] ?? eachMonth(steps, q.rate)),
    cost: wages || ['borrow', 'bond'].includes(p.act) ? 0 : q.cost || p.cost || 0,
    more: q.reckoned?.more ?? 0,
  });
}
export const bar = (b, i) => {
  const left = b.whole - b.parts.reduce((s, x) => s + x.v, 0);
  return `<div class="purse"><p><b>${esc(b.name)} ${pounds(b.whole)}</b><span class="rest${left < 0 ? ' bad' : ''}">${left < 0 ? 'Short' : 'Left'} <b>${pounds(Math.abs(left))}</b></span>${[
    ...b.parts,
  ]
    .reverse()
    .filter(x => x.v > 0.5)
    .map(x => `<span class="${x.tone}">${esc(x.name)} <b>${pounds(x.v)}</b></span>`)
    .join('')}</p><canvas data-purse="${i}" aria-hidden="true"></canvas></div>`;
};

const HANDS = ['plain', 'fine', 'dawning'],
  hand = id => HANDS[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HANDS.length];
export const dot = s => (/[.?!]$/.test(s || '') ? s : (s || '') + '.');
// The quote's own words. What it costs stands on the bar, so that a quote that has it apart (say) goes without
// An offer to an owner says what is in it.
const terms = (w, q, p) =>
  p.args.offer
    ? dot(oldMoney(sentence(w, p.args.offer)))
    : `${dot(oldMoney(q.say ?? q.why ?? ''))}${q.say && q.months ? ` Done ${when(w.t + q.months)}.` : ''}`;
// Who is against it: as the quote or the act has it, or as the reason itself says, 'Finance is against it: ...'
function objections(p, q) {
  const against = [q.against ?? p.args.against ?? []].flat();
  let { why } = p;
  for (const [dept, e] of Object.entries(departments()))
    why = why.replace(new RegExp(` ?${e.name} is against it: ([^.]*)\\.?`), (_, s) => {
      against.push({ dept, why: s[0].toUpperCase() + s.slice(1) });
      return '';
    });
  return { why, against };
}

export function minute(desk, p, { never, upTo, marks = '', tray = '' }) {
  const w = desk.w,
    d = office(w).of[p.dept],
    name = departments()[p.dept]?.name ?? p.dept,
    q = quoted(w, p),
    s = told(w, p.act, p.args),
    steps = p.act === 'project' ? (p.args.steps ?? []) : [],
    month = eachMonth(steps, q.rate),
    who = d.head?.name ?? (departments()[p.dept]?.gangs ? 'The senior foreman' : 'The senior clerk'),
    { why, against } = objections(p, q);
  const line = (x, i) => {
    const t = told(w, x.act, x.args),
      c = q.steps?.[i]?.cost ?? x.cost ?? stepCost(w, x);
    return `<li><span>${esc(t.do)}${t.at && t.at !== s.at ? `, ${esc(t.at)}` : ''}</span><b>${c > 0.5 ? pounds(c) : x.act === 'borrow' && month ? `${pounds(month)} a month` : ''}</b>${x.args.offer ? `<small>${esc(oldMoney(dot(sentence(w, x.args.offer))))}</small>` : ''}</li>`;
  };
  return `<div class="cab proposal${against.length ? ' opposed' : ''}${steps.length ? ' long' : ''}"><section class="minute" data-paper="minute:${esc(p.id)}" aria-label="${esc(name)} proposes">
    <button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>
    <p class="from">${mark(p.dept)}<b>${esc(name)}</b><span>${when(p.t)}</span></p>
    <h2>${esc(s.do)}${s.at ? `<span>, ${esc(s.at)}</span>` : ''}</h2>
    ${steps.length ? `<ol class="steps">${steps.map(line).join('')}</ol>` : `<p class="terms">${esc(q.ok && !q.life ? terms(w, q, p) : '')}</p>${minds(w, q)}`}
    <div class="says ${hand(d.head?.id ?? 'clerk')}"><p>${esc(oldMoney(dot(why)))}</p>${p.expects ? `<p><i>Hoped for</i> ${esc(oldMoney(dot(p.expects)))}</p>` : ''}<p class="sign">${esc(who)}</p></div>
    ${bars(w, p, q).map(bar).join('')}
    ${q.ok ? '' : `<p class="bad" role="status">${esc(dot(q.why))}</p>`}
    <div class="foot"><div class="dos"><button type="button" class="do" data-cab="refuse" data-id="${esc(p.id)}">Refuse</button>${changes(p) ? `<button type="button" class="do" data-cab="change" data-id="${esc(p.id)}">${p.act === 'appoint' ? 'Others' : 'Change'}</button>` : ''}</div>${sign(desk, q.cost > 0.5 ? `Sign for ${pounds(q.cost)}` : p.act === 'borrow' ? `Sign for ${pounds(p.args.amount)}` : 'Sign', q.ok)}</div>
    <div class="never"><button type="button" role="checkbox" aria-checked="${never}" class="tickline" data-cab="never"><i class="tickbox">${never ? '<svg viewBox="0 0 22 20"><path d="M2.5 10.5L7.5 16.5 19.5 2.5"/></svg>' : ''}</i>Don’t ask me about this again</button>${never ? heed(desk, [p], name, upTo) : ''}</div>
    ${marks}</section>
    <aside class="beside">${against.map(a => `<section class="objection" data-paper="objection:${esc(p.id)}.${esc(a.dept)}"><p class="from">${mark(a.dept)}<b>${esc(departments()[a.dept]?.name ?? a.dept)}</b><span>Against</span></p><p class="says">${esc(oldMoney(dot(a.why)))}</p><p class="sign">${esc(office(w).of[a.dept]?.head?.name ?? 'The senior clerk')}</p></section>`).join('')}${
      q.life
        ? `<section class="indexcard head" data-paper="index:head.${esc(p.args.who ?? p.id)}"><h2>${esc(q.name ?? '')}</h2>${q.age ? `<p class="facts">Aged ${q.age}</p>` : ''}${[
            q.life,
          ]
            .flat()
            .slice(0, 5)
            .map(t => `<p>${esc(t)}</p>`)
            .join('')}</section>`
        : ''
    }${tray}</aside></div>`;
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

// A quote for streets sends for the surveyor, which takes a while: asked once for each state of the world
let asked = { at: '', of: new Map() };
export function quoted(w, p) {
  const at = [w.seed, w.t, w.log.length, w.parties.administration.cash, w.econ.loans.length].join();
  if (asked.at !== at) asked = { at, of: new Map() };
  if (!asked.of.has(p.id)) asked.of.set(p.id, ask(w, 'sign', { id: p.id }));
  return asked.of.get(p.id);
}
// What a step would cost by itself, where it can be done by itself
const stepCost = (w, s) => {
  if (s.act === 'layOut') return null;
  try {
    const q = ask(w, s.act, s.args);
    return q.ok ? q.cost : null;
  } catch {
    return null;
  }
};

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
