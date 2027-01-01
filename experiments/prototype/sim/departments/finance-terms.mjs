// On what terms the Administration borrows, and how much of its rates it gets in. Whoever gives the command, a player
// or a department, has the terms of whoever sits in Finance. Facts only: sim/acts.mjs and finance-acts.mjs make the
// sentences.
//   lenders(w)            what lenders make of us: { base, most, service, interest, income, marks, parts, ... }
//   room(w, L, o)         how much more they would lend, and what would move it
//   whyDear(L, share)     [{ what, adds }]: what the rate of interest is made of
//   gathers(w)            1 as usual: how well the rates and the dues are called for, by the number of clerks
//   burden(l)             what a loan takes each month, with what has to be put by for bonds (`aside`)
// The HEAD's ability is in the interest. The number of CLERKS is in how much is lent in all, and in what is collected.
// Able .5 and as many clerks as usual: exactly what it was before there were departments. In a game without them too.
import { clamp, sum } from '../money.mjs';
import { departments, handed, usual } from './index.mjs';

const US = 'administration';
// `terms` of the department, which a mod may have otherwise
export const TERMS = {
  interest: 2, // the best head there is has it 1 per cent a year cheaper than a middling one, the worst 1 dearer
  share: 0.5, // of our income may go on loans. Enough to build a mill with, and enough to be ruined by it
};
const SHORT = 0.85; // one or two clerks short of the usual are made up for by the others
// Savers look at the whole of what we owe besides, since with bonds all of it falls due one day: so many years' income
export const YEARS = 8;
const full = s => (s < 1 ? Math.min(1, s / SHORT) : s),
  reach = s => clamp(Math.sqrt(full(s)), 0.5, 1.75);

// Who sits there. Without departments: as it always was
const PLAIN = { able: 0.5, strength: 1, staff: 0, usual: 0, head: null, known: false, terms: TERMS };
function seat(w) {
  const d = w.departments?.of.finance;
  if (!d || !departments().finance) return PLAIN;
  const { able, strength, terms } = handed(w, 'finance');
  return { able, strength, terms, staff: d.staff, usual: usual(w, 'finance'), head: d.head?.name ?? null, known: true };
}

export const interest = l => (l.left * l.rate) / 1200;
// What has to be put by each month for bonds, so that they can be repaid on their day
export const aside = l => (l.due ? l.left / Math.max(1, l.due - l.since) : 0);
export const burden = l => l.each + interest(l) + aside(l);

// most: how much a month may go on loans. base: the rate before they look at what we have borrowed already, which adds
// three times the part of our income that goes on loans. `but`: a loan that is to be settled anew and doesn't count
export function lenders(w, but) {
  const E = w.econ,
    S = seat(w),
    mine = E.loans.filter(l => l.to === US && l !== but),
    // New bonds are mostly there to repay the old: those of this year no longer stand in the way
    stay = mine.filter(l => !l.due || l.due - w.t > 12),
    marks = E.marks.length,
    trust = Math.max(0.2, 1 - 0.05 * marks),
    missed = Math.min(3, 0.15 * marks),
    head = S.terms.interest * (0.5 - S.able);
  return {
    ...{ ...S, mine, marks, missed, trust, headAdds: head, money: E.bank + 0.5, income: E.income },
    late: mine.some(l => l.late || l.court),
    base: E.bank + 0.5 + missed + head,
    share: S.terms.share * trust * reach(S.strength),
    most: S.terms.share * trust * reach(S.strength) * E.income,
    service: sum(stay.map(burden)),
    // What savers look at who take up bonds: only the interest of those there are
    lighter: sum(stay.map(l => l.each + interest(l))),
  };
}

// each: what a pound of it would take a month. -> { pounds, clerks, more, by }
//   pounds   what could still be had
//   clerks   so many more clerks could look after `more` pounds more. Left out where more of them would not help
//   by       what stands in the way: 'marks', payments that were missed; 'clerks', fewer than usual; 'income'
export function room(w, L, { each, service = L.service }) {
  const pounds = share => (Math.max(0, share * L.income - service) / each) * 0.97,
    now = pounds(L.share),
    out = { pounds: now, by: L.trust < 0.8 ? 'marks' : L.strength < 0.9 ? 'clerks' : 'income' };
  if (!L.known) return out;
  for (const clerks of [1, 2, 3, 5]) {
    const more = pounds(L.terms.share * L.trust * reach(Math.max(0.25, (L.staff + clerks) / L.usual))) - now;
    if (more >= 1000 || (clerks === 5 && more >= 250)) return { ...out, clerks, more };
  }
  return out;
}

export const whyDear = (L, share) =>
  [
    { what: 'money', adds: L.money }, // what anybody like us pays
    { what: 'loans', adds: 3 * share }, // what we owe already, and this
    { what: 'missed', adds: L.missed },
    { what: 'head', adds: L.headAdds },
  ].filter(p => Math.abs(p.adds) > 0.04);

// Fewer clerks than usual leave some of it uncalled for. More find what was never put on the roll, which isn't much
export function gathers(w) {
  const s = full(seat(w).strength);
  return s >= 1 ? 1 + 0.12 * (1 - 1 / s) : Math.sqrt(s);
}
