// The record: everything the departments did, the newest first, each with its reason, and each line leads to the place
// it is about. Of one department or of all. The same book as the cash book, ruled for the purpose.
import { departments, office } from './read.mjs';
import { dateAt, esc, MONTHS, pounds, told as oldMoney } from '../words.mjs';
import { goes, mark, short, told } from './words.mjs';

const ROOM = 19, // lines on a page
  WIDE = 50, // letters of a reason on a line
  LONG = 3, // lines of a reason, at the most
  HEAD = 42; // letters of what was done
export function done(desk, { of = '', leaf = 0 }) {
  const w = desk.w,
    D = office(w),
    all = [...D.done].reverse().filter(d => !of || d.dept === of),
    pages = [[]];
  let room = ROOM,
    year = null;
  for (const d of all) {
    const at = dateAt(d.t),
      fresh = at.year !== year,
      why = short(oldMoney(d.why), WIDE * LONG - 20),
      lines =
        1 + Math.min(LONG, Math.ceil((why.length + (d.changed ? 26 : d.signed ? 14 : 0)) / WIDE)) + (fresh ? 1 : 0);
    if (lines > room) {
      pages.push([]);
      room = ROOM;
      year = null;
    }
    pages.at(-1).push({ d, at, why, year: at.year !== year });
    room -= lines + (at.year !== year && !fresh ? 1 : 0);
    year = at.year;
  }
  const last = Math.ceil(pages.length / 2) - 1,
    n = Math.min(leaf, last),
    entry = ({ d, at, why, year: y }) => {
      const s = told(w, d.act, d.args),
        did = s.did.replace(/, with .*$/, ''), // who pays a part of it stands in the reason
        go = goes(w, d);
      return `${y ? `<h3>${at.year}</h3>` : ''}<button type="button" class="entry" ${go ? `data-go="${esc(go)}"` : 'disabled'}><time>${MONTHS[at.month].slice(0, 3)}</time>${mark(d.dept)}<b>${esc(short(`${did}${s.at ? `, ${s.at}` : ''}`, HEAD))}</b><span class="sum">${d.cost > 0.5 ? pounds(d.cost) : ''}</span><small>${esc(why)}${d.signed ? ` <em>${d.changed ? 'Changed by us, and signed.' : 'Signed by us.'}</em>` : ''}</small></button>`;
    },
    page = L => (L?.length ? L.map(entry).join('') : ''),
    turn = (to, t) =>
      to >= 0 && to <= last ? `<button type="button" class="do" data-cab="leaf" data-leaf="${to}">${t}</button>` : '';
  return `<div class="book daybook" data-paper="book:day.${esc(w.seed ?? 1)}">
    <section class="page l" aria-label="Record"><h2>${of && departments()[of] ? `Record: ${esc(departments()[of].name)}` : 'Record of all Departments'}</h2><p class="sub sift" role="group" aria-label="Whose">${[
      ['', 'All'],
      ...Object.entries(departments()).map(([id, e]) => [id, e.name]),
    ]
      .map(
        ([id, t]) =>
          `<button type="button" class="choice${of === id ? ' on' : ''}" aria-pressed="${of === id}" data-cab="sift" data-dept="${esc(id)}" title="${esc(t)}" aria-label="${esc(t)}">${id ? mark(id) : 'All'}</button>`,
      )
      .join('')}</p>${page(pages[n * 2]) || '<p class="line">Nothing yet.</p>'}</section>
    <section class="page r"><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button><p class="turns">${of && departments()[of] ? `<button type="button" class="do" data-cab="dept" data-dept="${esc(of)}">Back to ${esc(departments()[of].name)}</button>` : ''}${turn(n - 1, 'Later')}${turn(n + 1, 'Earlier')}</p>${page(pages[n * 2 + 1])}</section></div>`;
}
