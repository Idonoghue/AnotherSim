// Who sits in a chair. An empty one: whoever could be had, up to four of them side by side, each with their personnel
// file (person.mjs), and one of them is signed for. Or somebody who sits in another chair here. And putting a head out,
// on their own file.
// What somebody who could be had is good at is the Chief of Staff's opinion, and says so. Who sits here is known.
//   filled()               can a chair be filled by hand at all? Without the Chief of Staff's acts nobody knows how
//   chair(desk, dept, o)   the candidates. o: { own: those who sit in another chair, in place of those who could be
//   had,
//                          from: the first of them that lies here }
//   parting(desk, dept)    at the foot of a head's file: what comes of dismissing them, and the signature for it
//   minds(w, q)            who would be glad of it, and who would take it ill: { glad, sorry }, by name
import { can, quote } from '../../core/door.mjs';
import { laid } from './folder.mjs';
import { dossier, opinion } from './person.mjs';
import { departments, find, office } from './read.mjs';
import { esc, pounds } from '../words.mjs';
import { mark } from './words.mjs';
import { line } from './who.mjs';

const px = v => `${Math.round(v * 10) / 10}px`;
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

const ROOM = 4;
export function chair(desk, dept, { own, from: first = 0 }) {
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
        ? [wish.args.who, ...from]
        : from,
    all = (own ? here.map(([, who]) => who) : could).map(who => quote(w, 'appoint', { dept, who })).filter(q => q.ok),
    at = first < all.length ? first : 0,
    L = all.slice(at, at + ROOM),
    others = all.length - L.length,
    Q = laid(),
    wide = Math.min(21 * Q.f, (Q.W - 2.4 * Q.f - 0.7 * Q.f * (ROOM - 1)) / Math.max(3, L.length)),
    tab = (on, k, t) =>
      `<button type="button" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" class="set${on ? ' on' : ''}" data-cab="from" data-from="${k}">${t}</button>`;
  const card = (q, i) => {
    const was = here.find(([, who]) => who === q.who)?.[0],
      foot = `${was ? `<p class="rest">${esc(departments()[was].name)} would be left without a head.</p>` : ''}${minds(w, q)}${wish?.args.who === q.who ? `<p class="wish">The ${esc(chief)}’s choice</p>` : ''}
      ${sign(desk, 'Appoint', `data-cab="appoint" data-dept="${esc(dept)}" data-who="${esc(q.who)}" aria-label="Appoint ${esc(q.name)}"`, i)}`;
    return dossier(w, find(w, q.who), dept, { pay: q['a year'], foot, level: 3, card: true });
  };
  return `<div class="cab openfile chairs5" style="height:${Q.H}px;font-size:${px(Q.f)}"><section class="minute sill" data-paper="minute:chair.${esc(dept)}"><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button>
    <h2>${mark(dept)}${dept === 'staff' ? esc(name) : `Head of ${esc(name)}`}: choose one</h2>${here.length ? `<span class="choose" role="radiogroup" aria-label="From where">${tab(!own, 'out', 'New people')}${tab(own, 'own', 'Our other heads')}</span>` : ''}${others ? `<button type="button" class="link" data-cab="others" data-at="${at + ROOM < all.length ? at + ROOM : 0}">${at + ROOM < all.length ? `${others} more` : 'The first four'}</button>` : ''}${own || !L.length ? '' : opinion(w, find(w, L[0].who))}${line(desk, 'appoint')}</section>
    <div class="files5" data-room="${Math.round(Q.H - 7.3 * Q.f)}" style="--wide:${px(wide)};top:${px(5.5 * Q.f)}">${L.map(card).join('') || '<section class="tray" data-paper="memo:nobody"><p>Nobody at present.</p></section>'}</div></div>`;
}

export function parting(desk, dept) {
  const w = desk.w,
    h = office(w).of[dept]?.head;
  if (!h || !filled()) return '';
  const q = quote(w, 'dismiss', { dept });
  return `<div class="parting"><p>${q.ok ? `Dismiss ${esc(h.name)} with three months’ pay?` : `${esc(q.why)}.`} Until there is a new head, whoever has served there longest acts.</p>${minds(w, q)}<div class="two"><button type="button" class="link" data-cab="dismiss" data-dept="${esc(dept)}" aria-expanded="true">Keep</button>${q.ok ? sign(desk, `Dismiss for ${pounds(q.cost)}`, `data-cab="turnout" data-dept="${esc(dept)}"`, 'out') : ''}</div></div>`;
}
