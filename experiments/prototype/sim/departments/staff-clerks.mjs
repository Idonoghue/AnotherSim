// The clerks: real people, who are paid each month with everybody else and could work elsewhere. sim/index.mjs asks
// here what they cost, and says what became of the pay.
//   payroll(w)                 pounds this month for all clerks and heads. null in a game without departments: there
//                              the bill is what it always was (E.budget.staff)
//   manned(w, { got, all })    the month is paid. got: how much of the bill, 0 to 1. all: people in the region. Some
//                              clerks go and others come. Returns the part of the usual collectors there are,
//                              for the news. What they get in is Finance's business (finance-terms.mjs, gathers)
//   costs(w, want)             what the offices and the gangs would cost a month with so many: { finance: 9, works: 4
//   }.
//                              The rest as they are
// WORKS has gangs in place of clerks (gangs.mjs), and they are paid by the roads. The few clerks it has keep the time
// sheets and the stores. They are as many as is usual for the region, they are in the bill, and nowhere else.
// A clerk gets less than a hand at the mill, for half of them are boys and young women, and a head gets twice as much
// as a clerk. Together that is what the bill came to before there were departments: 142 pounds for 4,300 people.
// NOBODY WHO ISN'T PAID STAYS FOR LONG: half of them are gone the next month, as with teachers and road men. If there
// is not enough for all, the collectors are paid first, and while there is little in hand nobody else is taken on. Each
// of them brings in several times what they cost, and so an Administration without a penny can get up again. When
// everybody got the same part of what there was, all of them went, and it never did.
// New ones come as they can be found: quickly where people are out of work, slowly where everybody has a place, and
// slower to somebody known not to pay. A large office of the Chief of Staff finds them sooner.
import { clamp, sum, unit } from '../money.mjs';
import { each } from '../gangs.mjs';
import { clerksFor, departments, office, perThousand, usual } from './index.mjs';

const CLERK = 0.85; // in wages of an ordinary hand
const salary = d => (d.head ? (d.head.pay ?? 1.6) : 0);
// With those whose mod isn't here at present (away): they are paid and wait
const rooms = D => ({ ...D.of, ...D.away });
const offices = (w, want = {}) =>
  w.econ.wage *
  sum(Object.entries(rooms(office(w))).map(([id, d]) => CLERK * (d.office ?? want[id] ?? d.staff) + salary(d)));
export const costs = (w, want = {}) =>
  offices(w, want) +
  each(w) * sum(Object.entries(office(w).of).map(([id, d]) => (d.office == null ? 0 : (want[id] ?? d.staff))));
export const payroll = w => (w.departments ? offices(w) : null);

// How many go this month: a part of them, and whether the odd one does is chance
const part = (w, id, why, n) => Math.floor(n + unit(w, w.t, 'clerks', id, why));
export function manned(w, { got, all }) {
  const D = office(w),
    E = w.econ,
    known = departments(),
    N = (D.of.staff ?? { notes: {} }).notes,
    posts = (N.posts ??= {}),
    bill = d => E.wage * (CLERK * (d.office ?? d.staff) + salary(d)),
    whole = sum(Object.values(rooms(D)).map(bill)),
    first = D.of.finance ? Math.min(1, (got * whole) / (bill(D.of.finance) || 1)) : 1,
    // Of what is over, everybody else gets the same part
    rest = D.of.finance ? whole - bill(D.of.finance) : whole,
    then = rest > 0.01 ? clamp((got * whole - first * (whole - rest)) / rest) : 1,
    little = w.parties.administration.cash < 2 * whole,
    idle = E.at[E.main].idle + 0.25 * sum(Object.keys(E.at).map(p => (p === E.main ? 0 : E.at[p].idle))),
    found = idle > 2 ? 1 : 0.4,
    sooner = D.of.staff && known.staff ? clamp(D.of.staff.staff / usual(w, 'staff', all), 0.5, 1.6) : 1,
    // A tenth of all that are usual here in a month, as it was before. Word gets about that we don't pay, and the
    // collectors, who are paid first, hear less of it
    come = (0.1 * sum(Object.keys(D.of).map(id => perThousand(w, id))) * all * found * sooner) / 1000,
    trust = id => 1 / (1 + (id === 'finance' ? 0.03 : 0.12) * E.marks.length),
    taken = id => id === 'finance' || !little,
    open = sum(
      Object.entries(D.of).map(([id, d]) => (taken(id) && d.office == null ? Math.max(0, d.want - d.staff) : 0)),
    );
  for (const [id, d] of Object.entries(D.of)) {
    const paid = id === 'finance' ? first : then;
    if (paid < 0.97) {
      if (d.office == null) d.staff = Math.max(0, d.staff - part(w, id, 'unpaid', d.staff * 0.5 * (1 - paid)));
      if (d.head) d.head.unpaid = (d.head.unpaid ?? 0) + 1;
      continue;
    }
    if (d.head?.unpaid) delete d.head.unpaid;
    if (d.office != null) {
      // Gangs come and go by gangs.mjs. Its clerks grow with the region
      if (w.t % 12 === 0 && known[id]) d.office = clerksFor(w, id, all);
      continue;
    }
    if (d.staff > d.want) {
      // A month's notice, and not everybody at once
      d.staff = Math.max(d.want, d.staff - Math.max(1, Math.ceil((d.staff - d.want) / 2)));
      continue;
    }
    // One in twenty finds something better in a year, and more of them where hands are wanted everywhere
    d.staff = Math.max(0, d.staff - part(w, id, 'better', d.staff * (found < 1 ? 0.008 : 0.004)));
    const left = d.want - d.staff;
    if (left <= 0) {
      delete posts[id];
      continue;
    }
    if (!taken(id)) continue;
    const n = (posts[id] ?? 0) + come * trust(id) * (left / Math.max(left, open)),
      now = Math.min(left, Math.floor(n + 1e-9));
    d.staff += now;
    if (now < left) posts[id] = Math.round((n - now) * 1000) / 1000;
    else delete posts[id];
  }
  // Without the departments' own rules (a tool that hasn't loaded them) nobody knows how many are usual
  return known.finance ? clamp(D.of.finance.staff / usual(w, 'finance', all)) : 1;
}
