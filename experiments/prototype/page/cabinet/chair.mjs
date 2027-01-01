// Who sits in a chair. An empty one: whoever could be had, two to four of them side by side, each on a card with their
// working life, and one of them is signed for. Or somebody who sits in another chair here. And putting a head out, on
// their own card.
// What is known of a person is what the quote of `appoint` says: their life, in words, what they ask, and which of the
// other heads would be glad or take it ill. Nothing here knows how able anybody is.
//   filled()               can a chair be filled by hand at all? Without the Chief of Staff's acts nobody knows how
//   chair(desk, dept, o)   the candidates. o.own: those who sit in another chair, in place of those who could be had
//   parting(desk, dept)    at the foot of a head's card: to dismiss them, and once it is pressed what comes of it
//   minds(w, q)            who would be glad of it, and who would take it ill: { glad, sorry }, by name
import { can, quote } from '../../core/door.mjs';
import { departments, office } from './read.mjs';
import { esc, pounds } from '../words.mjs';
import { mark } from './words.mjs';
import { line } from './who.mjs';

export const filled = () => can().some(a => a.name === 'appoint');

export function minds(w, { glad = [], sorry = [] }) {
  const at = name => Object.entries(office(w).of).find(([, d]) => d.head?.name === name)?.[0],
    L = [...glad.map(n => [n, 'glad of it', 'glad']), ...sorry.map(n => [n, 'takes it ill', 'ill'])];
  return L.length
    ? `<ul class="minds">${L.map(([n, t, c]) => `<li class="${c}">${mark(at(n))}<span>${esc(n)}</span><em>${t}</em></li>`).join('')}</ul>`
    : '';
}

// One signature to a card. Every strip of paper has a name of its own, or only the last would get its ink
const sign = (desk, text, attrs, n) => {
  const b = `<button class="go first" type="button" ${attrs}>${esc(text)}</button>`;
  return desk.sheets ? desk.sheets.signed(b).replaceAll('strip:sig', `strip:sig.${n}`) : b;
};

export function chair(desk, dept, { own }) {
  const w = desk.w,
    D = office(w),
    name = departments()[dept].name,
    chief = departments().staff?.name,
    here = Object.entries(D.of).flatMap(([id, d]) => (id !== dept && d.head ? [[id, d.head.id]] : [])),
    wish = D.proposals.find(p => p.act === 'appoint' && p.args.dept === dept),
    from = (quote(w, 'appoint', { dept }).from ?? []).map(c => c.who),
    // Whoever the Chief of Staff has asked half a year ago may still be had, and is no longer among the others
    could =
      wish && !from.includes(wish.args.who) && !here.some(([, who]) => who === wish.args.who)
        ? [wish.args.who, ...from].slice(0, 4)
        : from,
    L = (own ? here.map(([, who]) => who) : could).map(who => quote(w, 'appoint', { dept, who })).filter(q => q.ok),
    tab = (on, k, t) =>
      `<button type="button" role="radio" aria-checked="${on}" class="choice${on ? ' on' : ''}" data-cab="from" data-from="${k}">${t}</button>`;
  const card = (q, i) => {
    const was = here.find(([, who]) => who === q.who)?.[0],
      wished = wish?.args.who === q.who;
    return `<section class="indexcard head" data-paper="index:who.${esc(q.who)}" aria-label="${esc(q.name)}"><h2>${esc(q.name)}</h2><p class="facts">Aged ${q.age}. ${pounds(q['a year'])} a year</p>${q.life.map(t => `<p>${esc(t)}</p>`).join('')}
      ${was ? `<p class="vacates">${mark(was)}<span>${esc(departments()[was].name)} left empty</span></p>` : ''}${minds(w, q)}${wished ? `<p class="wish">The ${esc(chief)}’s choice</p>` : ''}
      ${sign(desk, 'Appoint', `data-cab="appoint" data-dept="${esc(dept)}" data-who="${esc(q.who)}" aria-label="Appoint ${esc(q.name)}"`, i)}</section>`;
  };
  return `<div class="cab chairs" style="--n:${Math.max(2, L.length)}"><section class="minute sill" data-paper="minute:chair.${esc(dept)}"><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>
    <h2>${mark(dept)}${dept === 'staff' ? esc(name) : `Head of ${esc(name)}`}</h2><p class="trio" role="radiogroup" aria-label="From where">${tab(!own, 'out', 'Who could be had')}${here.length ? tab(own, 'own', 'From another chair') : ''}</p>${line(desk, 'appoint')}</section>
    ${L.map(card).join('') || '<section class="tray" data-paper="memo:nobody"><p>Nobody at present.</p></section>'}</div>`;
}

export function parting(desk, dept, open) {
  const w = desk.w,
    h = office(w).of[dept]?.head;
  if (!h || !filled()) return '';
  if (!open)
    return `<button type="button" class="do" data-cab="dismiss" data-dept="${esc(dept)}" aria-expanded="false">Dismiss</button>`;
  const q = quote(w, 'dismiss', { dept });
  return `<div class="parting">${q.ok ? '' : `<p>${esc(q.why)}.</p>`}<p class="facts">Three months’ pay. Until there is another head the longest-serving ${departments()[dept]?.gangs ? 'foreman' : 'clerk'} acts.</p>${minds(w, q)}<div class="two"><button type="button" class="do" data-cab="dismiss" data-dept="${esc(dept)}" aria-expanded="true">Keep</button>${q.ok ? sign(desk, `Dismiss for ${pounds(q.cost)}`, `data-cab="turnout" data-dept="${esc(dept)}"`, 'out') : ''}</div>${line(desk, 'dismiss')}</div>`;
}
