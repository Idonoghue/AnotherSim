// The cabinet's top page: an open drawer with a folder for each department, and beside it the Directive, what we want
// of all of them. On a folder stands who heads it, what they are doing, who works there, how decisions are made there,
// and, sticking out of it, what waits to be signed. Pressing a folder opens it (folder.mjs).
// Only html. Where things are comes from scene.mjs, what they look like from furnish.mjs and drawer.css.
//   drawer(desk, o)               the page. o: { choosing: which town is being asked for }
//   directive(w, o)               the options, for all of them or for one: { dept, choosing }
//   aimOf(w, b)                   'Grow', 'Save Gant’s End', 'No directive'
//   choice(S, attrs, label)       By hand, Ask me, Run it: one of them is filled in. S: { set, sets }
//   standing(w, id, text)         the paper that waits, and how many
import { esc, count, pounds, when } from '../words.mjs';
import { SIGNATURE } from '../paper/cards.mjs';
import { portrait } from '../portraits/index.mjs';
import { filled } from './chair.mjs';
import { colour } from './colours.mjs';
import { crew } from './crew.mjs';
import { papers } from './papers.mjs';
import { books, costs, departments, office } from './read.mjs';
import { scene } from './scene.mjs';
import { mark, told } from './words.mjs';
import { state } from '../figures/read.mjs';

export const corner = '<button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>';
const px = v => `${Math.round(v * 10) / 10}px`;

// ---- The Directive. What is said under each is what it does: handed() in sim/departments/index.mjs, rates() and
// forUse() in finance.mjs, look() in planning-ideas.mjs, better() in works.mjs
const AIMS = [
  ['grow', 'Grow', 'More homes and work, more risks.'],
  ['steady', 'Hold steady', 'Keep what we have. No new works.'],
  ['debt', 'Pay off debt', 'Repay loans first. Higher rates.'],
  ['keep', 'Save a town', 'Put one town before the others.'],
  ['', 'No directive', 'Each head follows their own judgement.'],
];
export const aimOf = (w, b) =>
  !b
    ? 'No directive'
    : b.aim === 'keep'
      ? `Save ${w.places[b.place]?.name ?? 'a town'}`
      : (AIMS.find(([k]) => k === b.aim)?.[1] ?? b.aim);
const TICK = 'M3 10.5L8 17 20 2';
export const box = on =>
  `<span class="tickbox" aria-hidden="true">${on ? `<svg viewBox="0 0 22 20"><path d="${TICK}"/></svg>` : ''}</span>`;
export function directive(w, { dept, choosing } = {}) {
  const o = dept ? office(w).of[dept] : office(w),
    b = o.brief,
    now = choosing ? 'keep' : (b?.aim ?? ''),
    to = dept ? `data-dept="${esc(dept)}"` : '',
    opt = ([k, name, what]) => {
      const on = now === k,
        last = !k && dept;
      return `<button type="button" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" class="opt${on ? ' on' : ''}" data-cab="aim" data-aim="${k}" ${to}>${box(on)}<b>${esc(last ? 'As for all departments' : k === 'keep' && b?.aim === 'keep' && !choosing ? aimOf(w, b) : name)}</b>${k === 'keep' && on ? '' : `<small>${esc(last ? `${aimOf(w, office(w).brief)}.` : what)}</small>`}</button>${
        k === 'keep' && on
          ? `<span class="towns" role="radiogroup" aria-label="Which town">${Object.values(w.places)
              .map(
                p =>
                  `<button type="button" role="radio" aria-checked="${b?.place === p.id}" class="town${b?.place === p.id ? ' on' : ''}" data-cab="aim" data-aim="keep" data-place="${esc(p.id)}" ${to}>${esc(p.name)}</button>`,
              )
              .join('')}</span>`
          : ''
      }`;
    };
  return `<div class="opts" role="radiogroup" aria-label="Directive">${AIMS.map(opt).join('')}</div>`;
}
function sheet(desk, S, { choosing }) {
  const w = desk.w,
    D = office(w),
    given = D.brief || D.briefed != null;
  return `<section class="directive" data-paper="directive:all" aria-label="Directive" style="left:${px(S.dir.x)};top:${px(S.dir.y)};width:${px(S.dir.w)};font-size:${px(S.f)}" data-room="${Math.round(S.dir.h)}" data-f="${S.f.toFixed(2)}">${corner}
    <p class="office">The Administration</p><h2>Directive</h2><p class="to">To all departments</p>${directive(w, { choosing })}
    <div class="given">${given ? `<i class="sig" aria-hidden="true">${SIGNATURE}</i><p>${D.briefed != null ? `In force since ${when(D.briefed)}` : 'In force'}</p>` : '<p>Tick one to sign it.</p>'}</div></section>`;
}

// ---- The three settings
const SETS = [
  ['hand', 'By hand', 'Does nothing by itself'],
  ['ask', 'Ask me', 'Brings you each decision to sign'],
  ['run', 'Run it', 'Decides, and tells you afterwards'],
];
export const choice = (S, attrs, label) =>
  `<span class="choose" role="radiogroup" aria-label="${esc(label)}">${SETS.map(([k, t, what]) => {
    const on = S.set === k,
      part = !S.set && S.sets?.includes(k);
    return `<button type="button" role="radio" aria-checked="${on}" tabindex="${on || (!S.set && k === 'hand') ? 0 : -1}" class="set${on ? ' on' : part ? ' part' : ''}" data-cab="set" data-set="${k}" title="${part ? 'Some of them. ' : ''}${what}" ${attrs}>${t}</button>`;
  }).join('')}</span>`;

// ---- What a department is doing, in two lines: the first is the news
const roads = w => Object.values(w.roads).filter(r => r.mode !== 'rail' && !r.shut && r.gone == null),
  dot = s => (s ? s.replace(/[.\s]*$/, '.') : '');
function doing(w, id) {
  const D = office(w),
    d = D.of[id],
    was = D.done.findLast(q => q.dept === id),
    last = was ? `Last done: ${told(w, was.act, was.args).did}` : '',
    now = d.doing || last;
  if (id === 'finance') {
    const B = books(w);
    return [`${pounds(B.cash)} in hand, ${pounds(B.owed)} owed.`, dot(now)];
  }
  if (id === 'staff') {
    const empty = Object.keys(D.of)
        .map(k => [k, crew(w, k)])
        .filter(([, c]) => c.want > c.n),
      n = empty.reduce((s, [, c]) => s + c.want - c.n, 0),
      heads = Object.keys(D.of).filter(k => !D.of[k].head);
    return [
      heads.length
        ? `${heads.map(k => departments()[k]?.name ?? k).join(' and ')} has no head.`
        : n
          ? `${count(n, 'post')} empty${empty.length === 1 ? ` in ${departments()[empty[0][0]]?.name}` : ''}.`
          : 'All posts filled.',
      `All offices cost ${pounds(costs(w))} a month.`,
    ];
  }
  if (id === 'works') {
    const r = roads(w).reduce((a, b) => (!a || (b.wear || 0) > (a.wear || 0) ? b : a), null);
    return [
      dot(now) || 'No work in hand.',
      r ? `Worst road: ${w.places[r.a].name} to ${w.places[r.b].name}, ${state(r.wear).toLowerCase()}.` : '',
    ];
  }
  if (id === 'planning') {
    const P = d.notes.plans ?? [],
      n = P.filter(p => p.state === 'saving').length,
      idle = Object.values(w.econ.at ?? {}).reduce((s, a) => s + (a.idle || 0), 0);
    return [
      dot(d.doing) || 'No plans at present.',
      n
        ? `${count(n, 'plan')} ${n > 1 ? 'wait' : 'waits'} for money.`
        : idle < 1
          ? 'Nobody is out of work.'
          : `${count(idle, 'person', 'people')} out of work.`,
    ];
  }
  return [dot(now) || 'Nothing in hand.', ''];
}

export function standing(w, id, { style = '', cls = 'upright' } = {}) {
  const P = papers(w, id);
  return P.length
    ? `<button type="button" class="${cls}" ${cls === 'upright' ? `data-paper="standing:${esc(id)}"` : ''} data-go="proposal:${esc(P[0].id)}" ${style && `style="${style}"`} title="What waits for your signature">${P.length} to sign</button>`
    : '';
}

export function drawer(desk, { choosing }) {
  const w = desk.w,
    D = office(w),
    L = Object.entries(departments()),
    W = innerWidth,
    H = Math.round(
      innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk') || 90),
    ),
    S = scene(L.length, W, H),
    as = `${L.length}.${W}.${H}`;
  const folder = ([id, e], i) => {
    const d = D.of[id],
      q = S.folders[i],
      c = crew(w, id),
      [news, more] = doing(w, id),
      F = q.tab.h + q.papers;
    return `<section class="folder${S.tight ? ' tight' : ''}" data-dept="${esc(id)}" data-paper="folder:${esc(id)}.${i}.${as}" aria-label="${esc(e.name)}" style="left:${px(q.x)};top:${px(q.y)};width:${px(q.w)};height:${px(q.h)};font-size:${px(q.f)};--card:${colour(id).paper};--lift:${px(Math.max(q.lift, 0.24 * q.f))}">
      <button type="button" class="pull" data-cab="dept" data-dept="${esc(id)}" tabindex="-1" aria-hidden="true" title="Open ${esc(e.name)}" style="top:${px(q.tab.h)}"></button>
      <h3><button type="button" class="tab" data-cab="dept" data-dept="${esc(id)}" title="Open ${esc(e.name)}" style="left:${px(q.tab.x)};width:${px(q.tab.w)};height:${px(F)};line-height:${px(q.tab.h)}">${mark(id)}${esc(e.name)}</button></h3>
      ${standing(w, id, { style: `right:${px(1.1 * q.f)};top:${px(F - 2.05 * q.f)};height:${px(2.05 * q.f + 1)}` })}
      <div class="in" data-deep="${Math.round(q.room + q.lift - 0.1 * q.f)}" style="top:${px(F)}">${portrait(d.head, 'photo')}
        <div class="says"><p class="name">${d.head ? esc(d.head.name) : filled() ? `<button type="button" class="link empty" data-cab="chair" data-dept="${esc(id)}">Choose a head</button>` : 'No head'}</p> <p class="news">${esc(news)}</p> ${more ? `<p class="more">${esc(more)}</p>` : ''}</div>
        <div class="crew"><i class="lab">${c.label}</i><canvas data-clerks="${esc(id)}" role="img" aria-label="${esc(c.heard)}"></canvas><small>${esc(S.tight ? c.heard.replace(/,.*/, '') : c.says)}</small></div>
        <div class="how"><i class="lab">Decisions</i>${choice({ set: d.set }, `data-dept="${esc(id)}"`, `${e.name}: decisions`)}</div>
      </div></section>`;
  };
  return `<div class="cab chest" style="height:${H}px"><section class="wood" data-paper="chest:${as}" style="left:${px(S.box.x)};top:0;width:${px(S.box.w)};height:${px(S.front.y + S.front.h)}"></section>
    <h2 class="heard">Departments</h2>${L.map(folder).join('')}
    <section class="front" data-paper="chestfront:${as}" style="left:${px(S.box.x - 0.25 * S.f)};top:${px(S.front.y)};width:${px(S.box.w + 0.5 * S.f)};height:${px(S.front.h)};font-size:${px(S.f)}"><p aria-hidden="true">Departments</p></section>
    ${sheet(desk, S, { choosing })}</div>`;
}
