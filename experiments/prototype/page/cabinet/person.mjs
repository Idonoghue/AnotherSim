// A personnel file: who somebody is, what they are good at, what their traits do, and, apart from that, their history.
// The first two are what counts in play, and say so in figures and in green and red; the history is only a life. The
// same form serves a head (on their department's folder, in short; and by itself), and whoever could be had for a
// chair.
//   dossier(w, who, dept, o)   the form. o: { short: only the chair's own ability, and no history; foot: html at the
//   end;
//                              pay: pounds a year, if they don't sit here yet; corner: to close it;
//                              note: say whose estimate it is }
//   opinion(w, who)            whose estimate the steps are, of somebody who doesn't sit here yet. Or nothing
//   abilities(w, who, L)       the steps as a table. traits(w, who, dept, most)   the traits as another
// What is read of them is in sim/departments/traits.mjs. Nothing here decides anything.
import { portrait } from '../portraits/index.mjs';
import { esc, pounds, when } from '../words.mjs';
import { abilitiesOf, ageOf, departments, does, judged, office, payOf, traitsOf } from './read.mjs';

export const SHORT = { staff: 'Staff', planning: 'Planning' }; // where there is little room
export const inShort = id => SHORT[id] ?? departments()[id]?.name ?? id;
export const post = id => (id === 'staff' ? departments().staff.name : `Head of ${departments()[id]?.name ?? id}`);

const effects = L =>
    L.map(d => `<span class="${d.good == null ? 'even' : d.good ? 'up' : 'down'}">${esc(d.text)}</span>`).join(' '),
  steps = (n, rough) =>
    `<span class="steps5${rough ? ' rough' : ''}" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i${i <= n ? ' class="full"' : ''}></i>`).join('')}</span>`;
export function abilities(w, who, dept, short) {
  const rough = !!judged(w, who),
    all = abilitiesOf(w, who),
    // their own work first
    L = [...all.filter(a => a.dept === dept), ...(short ? [] : all.filter(a => a.dept !== dept))],
    more = effects(does(w, who, dept));
  return `<table class="abilities">${L.map(
    a =>
      `<tr${a.dept === dept ? ' class="own"' : ''}><th scope="row">${esc(inShort(a.dept))}</th><td>${steps(a.step, rough)}</td><td class="word">${esc(a.word)}</td></tr>${a.dept === dept && more ? `<tr class="does"><td colspan="3">${more}</td></tr>` : ''}`,
  ).join('')}</table>`;
}
export function traits(w, who, dept, most = Infinity) {
  const L = traitsOf(w, who, dept),
    more = L.length - most;
  return L.length
    ? `<table class="traits">${L.slice(0, most)
        .map(t => `<tr><th scope="row">${esc(t.name)}</th><td>${effects(t.does)}</td></tr>`)
        .join('')}</table>${more > 0 ? `<p class="rest">${more} more in the personnel file.</p>` : ''}`
    : '<p class="rest">None to speak of.</p>';
}
export function opinion(w, who) {
  const q = judged(w, who);
  if (!q) return '';
  const chief = departments().staff?.name ?? 'Chief of Staff';
  return `<p class="guess"><b>All abilities here are estimates</b> by ${q.by ? `the ${esc(chief)}` : 'the clerk in charge'}, a ${q.word.toLowerCase()} judge of people.${q.step < 3 ? ' Many are wrong.' : q.step < 5 ? ' Some are wrong.' : ''}</p>`;
}

export function dossier(
  w,
  who,
  dept,
  { short = false, card = false, foot = '', pay, cls = '', corner = '', most, level = 2, note } = {},
) {
  // the chair they have, which needn't be the one this is about
  const now = Object.entries(office(w).of).find(([, d]) => d.head?.id === who.id)?.[0],
    a = pay ?? payOf(w, who),
    h = `h${level}`,
    h3 = `h${level + 1}`;
  return `<section class="dossier ${short ? 'short' : ''} ${cls}" data-paper="dossier:${short ? 'short.' : corner ? 'ear.' : ''}${esc(who.id ?? dept)}" aria-label="${esc(who.name)}">${corner}
    <div class="top">${portrait(who, 'photo')}<div><${h}>${esc(who.name)}</${h}><p class="typed">${
      short ? `Aged ${ageOf(w, who)}` : `<i>Age</i> ${ageOf(w, who)}`
    }${
      now
        ? `<br>${short ? '' : '<i>Post</i> '}${esc(post(now))}${short ? ' since ' : '<br><i>Since</i> '}${when(who.since)}`
        : card
          ? ''
          : `<br><i>Post</i> ${esc(post(dept))}, if appointed`
    }${short ? '' : `<br><i>Pay</i> ${pounds(a)} a year`}</p>${card ? `<p class="links"><button type="button" class="link" data-cab="person" data-dept="${esc(now ?? dept)}" ${now ? '' : `data-who="${esc(who.id)}"`} aria-label="${esc(who.name)}: the whole file">Whole file</button></p>` : ''}</div></div>${card && who.life?.[0] ? `<p class="worked">${esc(who.life[0])}</p>` : ''}
    <${h3}>Abilities${now ? '' : ', estimated'}</${h3}>${abilities(w, who, dept, short)}${note ? opinion(w, who) : ''}
    <${h3}>Traits</${h3}>${traits(w, who, dept, most)}${
      short || card
        ? ''
        : `<div class="life"><${h3}>History</${h3}>${(who.life ?? []).map(t => `<p>${esc(t)}</p>`).join('')}</div>`
    }${foot}</section>`;
}
