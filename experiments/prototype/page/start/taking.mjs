// What one is taking over, before a new game begins: the map on the left, and under it the choice of starts and the
// sheet that is signed; on the right two folders, the region and the Administration. In a large window they lie side by
// side, in a smaller one behind one another, each with its tab.
// Only html: what it says comes from facts.mjs, the charts are drawn by charts.mjs, the papers by stocks.mjs, and where
// everything lies is in layout.mjs.
//   taking(o)       the page. o: { w, f: facts(w), regions, at: the region shown, tab, both, making: { region, says },
//                   back: is there something to go back to, mods: html, signed, k: how large the cards of the starts
//                   are
//                   written }
//   whole(w, id)    the personnel file of the head of a department, over everything else
import { portrait } from '../portraits/index.mjs';
import { colour } from '../cabinet/colours.mjs';
import { crew } from '../cabinet/crew.mjs';
import { dossier } from '../cabinet/person.mjs';
import { abilitiesOf, ageOf, departments, does, office, traitsOf } from '../cabinet/read.mjs';
import { mark } from '../cabinet/words.mjs';
import { count, esc, num, owner, pounds, when } from '../words.mjs';

const sum = L => L.reduce((a, b) => a + b, 0),
  // A long list keeps its first rows, and the rest go together in one
  fold = (L, most, rest) => (L.length > most ? [...L.slice(0, most - 1), rest(L.slice(most - 1))] : L),
  money = v => (v < 0.5 ? '£0' : pounds(v));

// ---- The region: who lives there, who employs them, and what goes in and out
const place = (p, most, cls = '') =>
  `<tr class="${cls}"${p.id ? ` data-at="${esc(p.id)}"` : ''}><th scope="row">${esc(p.name)}</th><td>${num(p.people)}</td><td class="bar"><canvas data-rate="${(p.rate / most).toFixed(3)}" aria-hidden="true"></canvas></td><td class="st-n">${esc(p.says)}</td></tr>`;
function returns(f) {
  const P = fold(f.places, 9, L => ({
      ...{ id: null, name: `${L.length} smaller places`, people: sum(L.map(p => p.people)), rate: 0, says: '' },
    })),
    // One scale for all of them, and never so fine that one in fifty looks like a calamity
    most = Math.max(0.12, ...P.map(p => p.rate), f.idle.rate),
    // Every works by its name as long as there is room for it: one that a mod has brought, or that has shut, is looked
    // for. Of the rest it is said how many of them are shut
    E = fold(f.employers, 13, L => {
      const shut = L.filter(e => e.shut).length;
      return {
        ...{ name: `${L.length} others${shut ? `, ${shut} of them shut` : ''}`, at: '' },
        hands: sum(L.map(e => e.hands)),
      };
    }),
    top = Math.max(1, ...E.map(e => e.hands));
  return `<section class="st-return" data-paper="return:region" aria-label="Places and employers">
    <div><h3>Places</h3><table class="st-places"><thead><tr><td></td><th scope="col">People</th><th scope="col">Out of work</th><td></td></tr></thead><tbody>${P.map(p => place(p, most)).join('')}</tbody><tfoot>${place({ name: 'The whole region', people: f.people, rate: f.idle.rate, says: f.idle.says }, most)}</tfoot></table></div>
    <div><h3>Employers</h3><table class="st-employers"><thead><tr><td></td><td></td><td></td><th scope="col">Hands</th></tr></thead><tbody>${E.map(
      e =>
        `<tr${e.place ? ` data-at="${esc(e.place)}"` : ''}><th scope="row">${esc(e.name)}</th><td class="where">${esc(e.at)}</td><td class="bar"><canvas data-hands="${(e.hands / top).toFixed(3)}" aria-hidden="true"></canvas></td><td class="st-n${e.shut ? ' down' : ''}">${e.shut ? 'Shut' : num(e.hands)}</td></tr>`,
    ).join('')}</tbody></table></div></section>`;
}
export const MOST = 16;
export const inOut = f =>
  fold(f.goods.rows, MOST, L => ({
    ...{ id: 'rest', name: `${L.length} others`, much: '' },
    ...{ in: sum(L.map(q => q.in)), out: sum(L.map(q => q.out)) },
  }));
function goods(f) {
  const R = inOut(f);
  return `<section class="st-goods" data-paper="exchange:goods" aria-label="Goods in and out of the region in a month"><h3>Goods in and out of the region, a month</h3>${
    R.length
      ? `<div class="st-chart"><canvas aria-hidden="true"></canvas>
      <div class="st-sides"><span></span><span class="st-field"><b class="in">Comes in ${money(f.goods.in)}</b><b class="out">Goes out ${money(f.goods.out)}</b></span><span></span></div>
      ${R.map(
        q =>
          `<div class="st-row" data-good="${esc(q.id)}"><span class="name"><b>${esc(q.name)}</b></span><span class="st-field">${q.in >= 1 ? `<i class="in">${pounds(q.in)}</i>` : ''}${q.out >= 1 ? `<i class="out">${pounds(q.out)}</i>` : ''}</span><span class="much"><b>${esc(q.much)}</b></span></div>`,
      ).join('')}</div><p class="st-foot">At the prices Outside, before carriage.</p>`
      : '<p class="st-foot">None.</p>'
  }</section>`;
}

// ---- The Administration: who heads its departments, its money, its gangs and roads, and what it owns
function head(w, id, e) {
  const h = office(w).of[id].head,
    c = crew(w, id),
    a = h && abilitiesOf(w, h).find(q => q.dept === id),
    T = h ? traitsOf(w, h, id) : [],
    said = L => L.map(d => d.text).join(' '),
    effects = L =>
      `<span class="st-does">${L.map(d => `<span class="${d.good == null ? 'even' : d.good ? 'up' : 'down'}">${esc(d.text)}</span>`).join(' ')}</span>`;
  return `<section class="st-head" data-paper="dossier:start.${esc(id)}" aria-label="${esc(e.name)}" style="--band:${colour(id).paper}">
    <h3>${mark(id)}${esc(e.name)}</h3>${portrait(h, 'photo')}<dl>${h ? `<dt>Age</dt><dd>${ageOf(w, h)}</dd>` : ''}<dt>${esc(c.label)}</dt><dd>${num(c.n)}</dd></dl><h4>${h ? esc(h.name) : 'No head'}</h4>${
      a
        ? `<p class="able" title="${esc(said(does(w, h, id)))}"><span class="steps5" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i${i <= a.step ? ' class="full"' : ''}></i>`).join('')}</span> <em>${esc(a.word)}</em> ${effects(does(w, h, id))}</p>`
        : ''
    }<ul>${T.map(t => `<li title="${esc(said(t.does))}"><b>${esc(t.name)}</b> ${effects(t.does)}</li>`).join('')}</ul>${h ? `<button type="button" class="st-open" data-who="${esc(id)}" aria-label="${esc(h.name)}: the personnel file"><span>Personnel file</span></button>` : ''}</section>`;
}
const lender = (w, l) =>
  l.due
    ? `Bonds, due ${when(l.due, true)}`
    : l.from === 'pool'
      ? 'Savings bank'
      : l.from === 'outside'
        ? 'Lenders Outside'
        : owner(w, l.from);
function purse(w, f) {
  const M = f.money,
    side = (t, L) =>
      `<table class="st-sums" aria-label="${t}">${L.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${money(v)}</td></tr>`).join('')}</table>`,
    line = (t, k) =>
      `<tr><th scope="row">${t}</th><td class="bar"><canvas data-flow="${k}" aria-hidden="true"></canvas></td><td>${money(M[k])}</td></tr>`,
    L = fold(M.loans, 3, R => ({ rest: R.length, left: sum(R.map(l => l.left)), pay: sum(R.map(each)) }));
  return `<section class="st-money" data-paper="sums:finance" aria-label="Money"><dl class="st-stand"><div><dt>Money in hand</dt><dd>${pounds(M.cash)}</dd></div><div><dt>Owed</dt><dd>${pounds(M.owed)}</dd></div><div class="${M.left < -0.5 ? 'down' : 'up'}"><dt>${M.left < -0.5 ? 'Short each month' : 'Left each month'}</dt><dd>${money(Math.abs(M.left))}</dd></div></dl>
    <h3>Each month</h3><table class="st-flow">${line('Comes in', 'got')}${line('Goes out', 'gave')}</table><div class="st-both">${side('What comes in', M.in)}${side('What goes out', M.out)}</div><p class="st-foot">Rates are ${esc(M.rates)} in the pound.${M.closed ? '' : '<br>An estimate: no month has been closed yet.'}</p>
    <h3>Loans</h3>${
      L.length
        ? `<table class="st-loans"><thead><tr><th scope="col">Lent by</th><th scope="col">Rate</th><th scope="col">A month</th><th scope="col">Owed</th></tr></thead>${L.map(
            l =>
              `<tr><th scope="row">${l.rest ? `${l.rest} others` : esc(lender(w, l))}</th><td>${l.rest ? '' : `${+l.rate.toFixed(1)}%`}</td><td>${pounds(l.pay ?? each(l))}</td><td>${pounds(l.left)}</td></tr>`,
          ).join('')}</table>`
        : '<p class="st-foot">None.</p>'
    }</section>`;
}
const each = l => l.each + (l.left * l.rate) / 1200,
  TONE = { Good: 'good', Fair: 'fair', Rutted: 'poor', 'Very bad': 'bad' };
function ground(f) {
  const R = f.roads,
    most = 8;
  return `<section class="st-works" data-paper="sums:works" aria-label="Gangs, roads and property"><h3>Labour gangs</h3>${
    f.gangs
      ? `<p class="st-gangs"><canvas data-men="${f.men}" aria-hidden="true"></canvas><span>${count(f.gangs, 'gang')}, ${count(f.men, 'man', 'men')}</span></p>`
      : '<p class="st-foot">None.</p>'
  }<h3>Roads</h3><table class="st-roads">${R.slice(0, most)
    .map(
      r =>
        `<tr><th scope="row">${esc(r.name)}</th><td class="bar"><canvas data-road="${(1 - r.wear).toFixed(3)}" data-tone="${TONE[r.state]}" aria-hidden="true"></canvas></td><td class="word">${r.state}</td></tr>`,
    )
    .join(
      '',
    )}</table>${R.length > most ? `<p class="st-foot">${R.length - most} more, no worse.</p>` : ''}<h3>Property</h3><p class="st-owns">${f.owns.length ? f.owns.map(([n, what], i) => `<span><b>${num(n)}</b> ${esc(what)}${i < f.owns.length - 1 ? ',' : ''}</span>`).join(' ') : 'None.'}</p></section>`;
}
const regionOf = f => returns(f) + goods(f),
  staffOf = (w, f) => {
    const L = Object.entries(departments(w));
    return `<div class="st-heads${L.length === 5 ? ' five' : ''}" style="--n:${L.length > 5 ? Math.ceil(L.length / 2) : L.length}">${L.map(([id, e]) => head(w, id, e)).join('')}</div><div class="st-state">${purse(w, f)}${ground(f)}</div>`;
  };

// ---- What can be begun
function starts({ regions, at, making, k }) {
  if (regions.length < 2) return '';
  const now = making?.region ?? at,
    few = regions.filter(r => !r.test).length < 7,
    one = r => {
      const i = regions.indexOf(r),
        on = r.id === now.id;
      return r.test
        ? `<button type="button" class="st-trial" data-region="${i}" aria-pressed="${on}" title="${esc(r.say ?? '')}"><span class="choice${on ? ' on' : ''}">${esc(r.name)}</span></button>`
        : `<button type="button" class="st-start" data-region="${i}" aria-pressed="${on}" data-paper="index:start.${esc(r.id)}~${k}"${few ? '' : ` title="${esc(r.say ?? '')}"`}><b><span class="choice${on ? ' on' : ''}">${esc(r.name)}</span></b>${few && r.say ? `<small>${esc(r.say)}</small>` : ''}</button>`;
    },
    ours = regions.filter(r => !r.test),
    trial = regions.filter(r => r.test);
  return `<nav class="st-starts${ours.length < 2 ? ' one' : ''}" style="--k:${k}" aria-label="Where to begin">${ours.map(one).join('')}${trial.length ? `<div class="st-trials" data-paper="memo:trials"><i>For testing</i> ${trial.map(one).join(' ')}</div>` : ''}</nav>`;
}
function begin(o) {
  const { f, at, making, back, mods, signed, regions } = o,
    r = making?.region ?? at,
    M = f.money,
    figure = (k, v, cls = '') => `<div class="${cls}"><dt>${k}</dt><dd>${v}</dd></div>`,
    // The choice says it already, if there is one
    say = r.say && (regions.length < 2 || r.test || regions.filter(q => !q.test).length > 6) ? r.say : '';
  return `<section class="st-begin" data-paper="office:begin" aria-label="Begin"><div><h2>${esc(r.name)}</h2>${
    making
      ? `<p class="sub" role="status">${esc(making.says || 'It is being made')}. This is only needed the first time.</p>`
      : `<p class="sub">${f.date}${say ? `. ${esc(say)}` : ''}</p>`
  }</div>${signed(`<button class="go first" type="button" data-begin=""${making ? ' disabled' : ''}>Begin</button>`)}${
    making
      ? '<p class="st-wait" aria-hidden="true"><i></i></p>'
      : `<dl>${figure('People', num(f.people))}${figure('Out of work', f.idle.says)}${figure('In hand', pounds(M.cash))}${figure('Owed', pounds(M.owed))}</dl>`
  }<p class="links">${back ? '<button type="button" class="do" data-back="">Saved games</button>' : ''}${mods}</p></section>`;
}

const TABS = [
  ['region', 'The region'],
  ['staff', 'The Administration'],
];
export function taking(o) {
  const { w, f, tab, both, making } = o,
    label = ([id, t], i) =>
      both
        ? `<h2 class="st-tab on" data-paper="tab:staff.on.${i}">${t}</h2>`
        : `<button type="button" role="tab" class="st-tab${id === tab ? ' on' : ''}" aria-selected="${id === tab}" data-tab="${id}" data-paper="tab:staff.${id === tab ? 'on' : 'off'}.${i}">${t}</button>`,
    folder = (id, i, tabs) =>
      `<section class="st-folder of-${id}${making ? ' waits' : ''}"><div class="st-tabs"${both ? '' : ' role="tablist" aria-label="What you take over"'}>${tabs}</div><div class="st-board" data-paper="opened:staff.-${8 + i}"></div><div class="st-sheets">${id === 'region' ? regionOf(f) : staffOf(w, f)}</div></section>`;
  return `<div class="st-take">${o.note ?? ''}${starts(o)}${begin(o)}</div><div class="st-folders">${
    both
      ? TABS.map((t, i) => folder(t[0], i, label(t, i))).join('')
      : folder(
          tab,
          TABS.findIndex(t => t[0] === tab),
          TABS.map(label).join(''),
        )
  }</div>`;
}

export const whole = (w, id) =>
  `<div class="st-over"><div class="openfile personal">${dossier(w, office(w).of[id].head, id, {
    cls: 'head',
    corner: '<button type="button" class="corner" data-put="" title="Close (Esc)">Close</button>',
  })}</div></div>`;
