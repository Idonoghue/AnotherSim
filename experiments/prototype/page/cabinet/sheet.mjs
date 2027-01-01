// The cabinet on one sheet: a row for each department, and above them what they are to aim at. And one department with
// its file open: who heads it, its clerks, what is left to it, and what it has done lately.
// Only html. index.mjs hears the presses, draw.mjs draws the clerks and the charts into the canvases named here.
import { departments, office } from './read.mjs';
import { esc, count, num, pounds, when } from '../words.mjs';
import { called, groups, mark, short, sums, told, goes } from './words.mjs';
import { limit, setting, together } from './who.mjs';
import { asks } from './proposal.mjs';

const corner = '<button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>';

// ---- What they are to aim at: one line for all of them
const AIMS = [
  ['grow', 'Grow'],
  ['steady', 'Hold steady'],
  ['debt', 'Pay off debts'],
  ['keep', 'Keep a town alive'],
  ['', 'What they think right'],
];
function aim(w, choosing) {
  const b = office(w).brief,
    now = choosing ? 'keep' : (b?.aim ?? ''),
    name = k => (k === 'keep' && b?.aim === 'keep' ? `Keep ${w.places[b.place].name} alive` : null),
    button = (on, attrs, t) =>
      `<button type="button" role="radio" aria-checked="${on}" class="choice${on ? ' on' : ''}" data-cab="aim" ${attrs}>${esc(t)}</button>`;
  return `<div class="aim" role="radiogroup" aria-label="What they are to aim at"><b>Aim</b>${AIMS.map(([k, t]) => button(now === k, `data-aim="${k}"`, name(k) ?? t)).join('')}</div>${
    choosing
      ? `<div class="aim towns" role="radiogroup" aria-label="Which town"><b>Which</b>${Object.values(w.places)
          .map(p => button(b?.place === p.id, `data-aim="keep" data-place="${esc(p.id)}"`, p.name))
          .join('')}</div>`
      : ''
  }`;
}

// A row of the printed form: three boxes, and a tick in one of them. In ink if it was set by itself, in pencil if it
// goes by its department. In part, when acts that stand together are left in different ways: a stroke in each
const TICK = 'M2.5 10.5L7.5 16.5 19.5 2.5',
  PART = 'M6.5 11.5L15.5 9',
  BOXES = [
    ['hand', 'By hand'],
    ['ask', 'Ask me'],
    ['run', 'Run it'],
  ];
export const boxes = (S, attrs, label) =>
  `<span class="boxes" role="radiogroup" aria-label="${esc(label)}">${BOXES.map(([k, t]) => {
    const on = S.set === k,
      part = !S.set && S.sets?.includes(k);
    return `<button type="button" role="radio" aria-checked="${on}" tabindex="${on || (!S.set && k === 'hand') ? 0 : -1}" class="box" data-cab="set" data-set="${k}" title="${t}" aria-label="${t}" ${attrs}>${on || part ? `<svg class="${S.own ? 'own' : 'rule'}" viewBox="0 0 22 20" aria-hidden="true"><path d="${on ? TICK : PART}"/></svg>` : ''}</button>`;
  }).join('')}</span>`;
const heads = `<span class="boxes heads" aria-hidden="true">${BOXES.map(([, t]) => `<i>${t}</i>`).join('')}</span>`;

// A paper that waits, one for each
const PAPER =
  '<svg class="crest paper" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 3H15L19.5 7.5V21.5H4.5ZM15 3V7.5H19.5M7.5 12H16.5M7.5 16H14"/></svg>';
const deed = (w, d, { month = true } = {}) => {
  const go = goes(w, d),
    s = told(w, d.act, d.args);
  return `<button type="button" class="deed" ${go ? `data-go="${esc(go)}"` : 'data-cab="done"'} title="${esc(d.why)}">${month ? `<time>${when(d.t, true).replace(/ \d+$/, '')}</time>` : ''}${esc(s.did)}${s.at ? `, ${esc(s.at)}` : ''}</button>`;
};

export function cabinet(desk, { choosing }) {
  const w = desk.w,
    D = office(w),
    all = Object.entries(departments()),
    last = D.done.slice(-3).reverse();
  return `<div class="cab"><section class="office cabinet" data-paper="office:cabinet.fold" aria-label="The departments">${corner}
    <h2>Departments</h2>${aim(w, choosing)}
    <div class="depts"><div class="dept top"><span></span><span></span><i>Clerks</i><i>In hand</i><i>To sign</i>${heads}</div>${all
      .map(([id, e]) => {
        const d = D.of[id],
          n = D.proposals.filter(p => p.dept === id).length,
          was = D.done.findLast(q => q.dept === id),
          doing = d.doing || (was ? told(w, was.act, was.args).did : '');
        return `<div class="dept" data-dept="${esc(id)}"><button type="button" class="into" data-cab="dept" data-dept="${esc(id)}" aria-label="${esc(e.name)}"></button>${mark(id)}<span class="name"><b>${esc(e.name)}</b><small>${d.head ? esc(d.head.name) : '<em>No head</em>'}</small></span><span class="clerks"><canvas data-clerks="${esc(id)}" role="img" aria-label="${count(d.staff, 'clerk')}${d.want !== d.staff ? `, ${num(d.want)} wanted` : ''}"></canvas><small>${num(d.staff)}${d.want > d.staff ? ` of ${num(d.want)}` : d.want < d.staff ? `, ${num(d.staff - d.want)} to go` : ''}</small></span><em class="doing">${esc(doing)}</em><span class="tosign">${n ? `<button type="button" data-go="proposal:${esc(asks(w, id)[0].id)}" aria-label="${n} to sign" title="${n} to sign">${PAPER.repeat(Math.min(n, 4))}</button>` : ''}</span>${boxes({ set: d.set, own: true }, `data-dept="${esc(id)}"`, e.name)}</div>`;
      })
      .join('')}</div>
    <div class="lately"><h3>Done in our name</h3>${last.length ? `<ul>${last.map(d => `<li>${mark(d.dept)}${deed(w, d)}<small>${esc(short(d.why, 64))}</small></li>`).join('')}</ul><button type="button" class="do" data-cab="done">All of it</button>` : '<p>Nothing yet.</p>'}</div></section></div>`;
}

// ---- One department, opened
export function file(desk, id, { shown, limiting }) {
  const w = desk.w,
    D = office(w),
    d = D.of[id],
    e = departments()[id],
    h = d.head,
    was = D.done
      .filter(q => q.dept === id)
      .slice(-3)
      .reverse(),
    P = asks(w, id),
    chief = departments().staff?.name ?? 'Chief of Staff';
  const act = a => {
    const S = setting(w, a),
      more = sums(a) && S.set === 'run';
    return { S, more };
  };
  const row = (name, acts, cls = '', open = '') => {
      const one = acts.length === 1 ? act(acts[0]) : null,
        S = one?.S ?? together(w, acts),
        label = `${e.name}: ${name}`;
      return `<div class="left ${cls}">${open || `<span class="what">${esc(name)}</span>`}${boxes(S, `data-acts="${esc(acts.join())}"`, label)}<span class="end">${one?.more ? `<button type="button" class="link upto" data-cab="limit" data-act="${esc(acts[0])}" aria-expanded="${limiting === acts[0]}">${one.S.upTo == null ? 'any sum' : 'to ' + pounds(one.S.upTo)}</button>` : ''}${S.own ? `<button type="button" class="link rubout" data-cab="rule" data-acts="${esc(acts.join())}" title="As the rest of ${esc(e.name)}">Rub out</button>` : ''}</span></div>${one?.more && limiting === acts[0] ? `<div class="left scale">${limit(desk, acts[0])}</div>` : ''}`;
    },
    G = groups(id),
    life = (h?.life ?? []).slice(0, 4);
  return `<div class="cab filed"><div class="col">
    <section class="indexcard head" data-paper="index:head.${esc(h?.id ?? id)}"><h2>${h ? esc(h.name) : 'No head'}</h2><p class="facts">${h ? `${esc(e.name)} since ${when(h.since)}` : 'The longest-serving clerk acts.'}</p>${life.map(t => `<p>${esc(t)}</p>`).join('')}</section>
    <section class="working staffing" data-paper="slip:clerks.${esc(id)}"><h3>Clerks</h3><canvas data-clerks="${esc(id)}" class="large" aria-hidden="true"></canvas><p>${num(d.staff)} at work${d.want > d.staff ? `, ${num(d.want - d.staff)} more wanted` : d.want < d.staff ? `, ${num(d.staff - d.want)} to go` : ''}</p><p class="trio" role="radiogroup" aria-label="Who says how many"><button type="button" role="radio" aria-checked="${!d.fixed}" class="choice${d.fixed ? '' : ' on'}" data-cab="size" data-dept="${esc(id)}" data-want="">${esc(chief)} decides</button><button type="button" role="radio" aria-checked="${!!d.fixed}" class="choice${d.fixed ? ' on' : ''}" data-cab="size" data-dept="${esc(id)}" data-want="${d.want}">We do</button></p>${d.fixed ? sizes(desk, id, d) : ''}</section>
    <section class="recent" data-paper="memo:recent.${esc(id)}"><h3>Lately</h3>${was.length ? was.map(q => `<p>${deed(w, q)}<small>${esc(short(q.why, 88))}</small></p>`).join('') : '<p>Nothing yet.</p>'}</section></div>
    <section class="office sheet" data-paper="office:dept.${esc(id)}.fold" aria-label="${esc(e.name)}">${corner}
    <p class="tabs">${Object.entries(departments())
      .map(
        ([k, q]) =>
          `<button type="button" class="${k === id ? 'on' : ''}" data-cab="dept" data-dept="${esc(k)}" aria-current="${k === id}">${esc(q.name)}</button>`,
      )
      .join('')}<button type="button" data-cab="all">All</button></p>
    <h2>${mark(id)}${esc(e.name)}${P.length ? `<button type="button" class="link waits" data-go="proposal:${esc(P[0].id)}">${PAPER}${P.length} to sign</button>` : ''}</h2>
    <figure class="course" data-course="${esc(id)}"><canvas></canvas></figure>
    <div class="leaves"><div class="left top"><span></span>${heads}<span></span></div>
    <div class="left rule"><span class="what">As a rule</span>${boxes({ set: d.set, own: true }, `data-dept="${esc(id)}"`, `${e.name}, as a rule`)}<span class="end"></span></div>
    ${G.map(g =>
      g.acts.length === 1
        ? row(g.name, g.acts)
        : row(
            g.name,
            g.acts,
            'group',
            `<button type="button" class="what link" data-cab="group" data-group="${esc(g.name)}" aria-expanded="${shown.has(g.name)}">${esc(g.name)}</button>`,
          ) + (shown.has(g.name) ? g.acts.map(a => row(called(a), [a], 'one')).join('') : ''),
    ).join('')}</div></section></div>`;
}
const sizes = (desk, id, d) => {
  const o = {
    ...{ key: 'want', label: 'To have', lo: 1, hi: Math.max(12, d.want * 2), step: 1, v: d.want },
    show: v => count(v, 'clerk'),
  };
  return desk.sheets
    ? desk.sheets.quantity({ ...o, id: `size.${id}`, attrs: `data-size="${esc(id)}" data-keep="size"` })
    : `<label class="slide"><span>Clerks</span><output>${num(d.want)}</output><input type="range" data-size="${esc(id)}" min="1" max="${o.hi}" step="1" value="${d.want}"></label>`;
};
