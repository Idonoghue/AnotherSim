// A firm from Outside that we have written to and that has answered: its letter, and beside it the agreement it has
// sent, on which the four things that can be settled are altered in pencil as on any contract: what it pays for the
// ground, how long it is let off the rates, what we pay towards its building, and what we lend it. It is stamped like
// any other letter.
//   callers(w)              whoever waits to hear from us (w.econ.callers, sim/departments/planning-firms.mjs)
//   sheet(desk, c, o)       o: { terms: as we have altered them, or null, said: what they answered last, marks }
//   alive(cabinet, box)     hears the pencil and the stamps, once the sheet is in the page
//   want(w, c)              the slip for the pile;   envelope(w, c)   for the drawer of letters
// What they would really come for (`least`) is in the record, and nothing here may look at it.
import { quote } from '../../core/door.mjs';
import { count, dateAt, esc, MONTHS, pounds, told, when } from '../words.mjs';
import { bar, purse } from './proposal.mjs';
import { line } from './who.mjs';

const TRIES = 3, // as in planning-firms.mjs
  few = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '),
  cap = s => s[0].toUpperCase() + s.slice(1);
export const callers = w => (w.econ.callers ?? []).filter(c => c.until > w.t);
export const callerOf = (w, id) => callers(w).find(c => c.id === id);
const by = c => `Answer by ${MONTHS[dateAt(c.until).month]}`,
  seen = new Set();
export const look = c => void seen.add(c.id);
export const seenCaller = id => seen.has(id);
export const want = (w, c) =>
  `<li class="want" data-paper="memo:want.${esc(c.id)}"><button data-go="caller:${esc(c.id)}"><time>${when(c.t, true)}${seen.has(c.id) ? '' : ' <em class="fresh">New</em>'}</time>${esc(c.name)} ask for ground at ${esc(w.places[c.place].name)}<span class="by">${by(c)}</span></button></li>`;
export const envelope = (w, c, H) =>
  `<li class="envelope ${H.hand}" data-paper="envelope:${esc(c.id)}" style="--dye:${H.ink}"><button type="button" data-go="caller:${esc(c.id)}"><b>The Administration</b><span>Marrable</span><small>From ${esc(c.name)}. <b class="by">${by(c)}</b></small>${seen.has(c.id) ? '' : '<em class="fresh">New</em>'}</button></li>`;

// ---- The agreement
const SAYS = {
  ground: v => (v ? pounds(v) : 'nothing'),
  years: v => (v ? `${few[v] ?? v} year${v > 1 ? 's' : ''}` : 'no time'),
  bonus: v => (v ? pounds(v) : 'nothing'),
  loan: v => (v ? pounds(v) : 'nothing'),
  rate: v => `${Math.floor(v) || ''}${{ 0.25: '¼', 0.5: '½', 0.75: '¾' }[v % 1] ?? ''} per cent`,
};
export const same = (a, b) =>
  ['ground', 'years', 'bonus', 'loan'].every(k => (a[k] ?? 0) === (b[k] ?? 0)) && (!a.loan || a.rate === b.rate);
const range = (w, c) => {
  const price = Math.round(c.asks.ground || w.plots[c.plot]?.price || 300);
  return {
    ground: [0, Math.max(500, Math.ceil((price * 1.5) / 50) * 50), 10, 'Pounds for the ground'],
    years: [0, 12, 1, 'Years without rates'],
    bonus: [0, Math.max(500, Math.ceil((c.plant * 0.3) / 500) * 500), 50, 'Towards the building'],
    loan: [0, Math.max(1000, Math.ceil((c.plant * 0.5) / 500) * 500), 100, 'Lent when they open'],
    rate: [0.5, 8, 0.25, 'Interest'],
  };
};

// As bars, for the slip and for whoever draws them
export const cost = (w, c, terms) => purse(w, { cost: quote(w, 'admit', { caller: c.id, ...(terms ?? c.asks) }).cost });
export function sheet(desk, c, { terms, said, marks }) {
  const w = desk.w,
    { letter, house, says } = desk.sheets.post,
    l = {
      ...{ id: 'caller-' + c.id, to: 'caller-' + c.id, t: c.t, until: c.until, state: 'open', offer: {} },
      ...{ text: c.text, docket: `${c.docket} ${by(c)}.`, head: { trade: cap(c.way), at: 'Outside' } },
    },
    H = house(w, l.to),
    now = terms ?? c.asks,
    R = range(w, c),
    place = w.places[c.place].name,
    q = quote(w, 'admit', { caller: c.id, ...now });
  const fig = k => {
    const [lo, hi, step, label] = R[k],
      was = c.asks[k] ?? 0,
      v = now[k] ?? 0;
    says.set(k, SAYS[k]);
    return `<span class="figure open"${v === was ? '' : ' style="--deep:1"'} role="slider" tabindex="0" data-fig="${k}" data-lo="${Math.min(lo, v)}" data-hi="${Math.max(hi, v)}" data-step="${step}" data-v="${v}" data-his="${was}" aria-label="${label}" aria-valuemin="${lo}" aria-valuemax="${hi}" aria-valuenow="${v}" aria-valuetext="${SAYS[k](v)}"><span class="w first him ${H.hand}"${v === was ? '' : ' data-strike="us"'}>${SAYS[k](was)}</span>${v === was ? '' : `<span class="over"><span class="round"><span class="w our">${SAYS[k](v)}</span></span></span>`}</span>`;
  };
  const clauses = [
    `The Administration shall hand over its ground at ${esc(place)} to the Works for ${fig('ground')}.`,
    `The Works shall be let off the rates for ${fig('years')} from the day it opens.`,
    `The Administration shall pay ${fig('bonus')} towards the building.`,
    `The Administration shall lend the Works ${fig('loan')} when it opens${now.loan || c.asks.loan ? `, at <span class="whole">${fig('rate')},</span> to be paid back in ten years` : ''}.`,
  ];
  return `<div class="cab caller drafting"><div class="post">${letter(w, l, c.name, 0).replace('data-shut=""', 'data-do="shut"')}</div>
    <section class="contract printed edit" data-paper="contract:printed.caller-${esc(c.id)}" data-who="${esc(c.name[0])}" style="--dye0:${H.ink};--manner0:${H.manner || 'clerk'}" aria-label="The agreement"><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>
    <h2>Agreement</h2><p class="between">between Messrs ${esc(c.name)} and the Administration</p><ol>${clauses.map((t, i) => `<li class="clause"><span class="nth">${i + 1}.</span><span class="says">${t}</span></li>`).join('')}</ol>
    <div class="signing"><p><b class="him ${H.sign || H.hand} signs">${esc(c.name)}</b><span>For Messrs ${esc(c.name)}</span></p><p>&nbsp;<span>For the Administration</span></p></div>${marks}</section>
    <aside class="beside"><section class="indexcard" data-paper="index:${esc(c.id)}"><h2>${esc(c.name)}</h2><p class="facts">${esc(cap(c.way))}, ${esc(place)}. ${count(c.hands, 'hand')}.</p><p class="standing">${by(c)}. ${cap(few[TRIES - c.tries])} offer${TRIES - c.tries === 1 ? '' : 's'} left.</p>${terms ? '<p class="links"><button type="button" class="link rub" data-cab="rub">Rub out all</button></p>' : ''}${line(desk, ['admit', 'turnAway'])}</section>
    ${said ? `<section class="answer" role="status" data-paper="memo:said.${c.tries}"><p>${esc(said)}.</p></section>` : ''}
    <section class="working giving" data-paper="slip:${esc(c.id)}"><h3>It costs us</h3>${q.ok ? cost(w, c, terms).map(bar).join('') || '<p>Nothing.</p>' : `<p class="bad">${esc(q.why)}.</p>`}${q['rates let off a year'] ? `<p>${pounds(q['rates let off a year'])} a year in rates${now.years ? `, for ${SAYS.years(now.years)}` : ''}</p>` : ''}</section></aside></div>`;
}

export function alive(cab, box, c) {
  const { desk, w } = cab,
    post = desk.sheets.offers,
    asks = c.asks,
    now = cab.terms ?? asks;
  post.state(box, {
    ...{ open: true, altered: !same(now, asks), counter: false, fresh: false, garside: false },
    ...{ valid: quote(w, 'admit', { caller: c.id, ...now }).ok, left: TRIES - c.tries },
  });
  box.addEventListener('altered', e => {
    const { id, v, done } = e.detail;
    if (!done) return;
    const next = { ...now, [id]: v };
    cab.terms = same(next, asks) ? null : next;
    cab.again();
  });
  box.addEventListener('inked', e =>
    post.imprint(box, { id: 'caller-' + c.id, desk: { marks: [{ ...e.detail.mark, t: w.t }] } }, w, true),
  );
  box.addEventListener('stamped', async e => {
    const { act } = e.detail,
      r =
        act === 'decline'
          ? cab.act('turnAway', { caller: c.id })
          : cab.act('admit', { caller: c.id, ...(act === 'agree' ? asks : now) }, true);
    if (r?.ok === false && callerOf(w, c.id)) {
      // They want more. What we had offered stays on the sheet
      cab.said = r.why;
      return cab.again();
    }
    await cab.away(true);
    desk.close();
    desk.changed(true);
    desk.notice(
      act === 'decline'
        ? `${c.name} are told that we will not.`
        : r?.ok === false
          ? `${told(r.why)}. They will not come.`
          : `Signed with ${c.name}.`,
      6000,
    );
  });
}
