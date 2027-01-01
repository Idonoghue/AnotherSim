// Who works in a department, and what they are called there. Clerks, as a rule; in Works gangs, each a foreman and his
// men (sim/gangs.mjs). Nobody who works for Works is ever called a clerk.
//   crew(w, id)      { label, n, want, says: '9 of 11', one, many, gangs }   gangs: null, or the list of
//                    them (contracts/departments.d.ts, Gang)
//   many(id, n)      '9 clerks', '3 gangs'
//   COLUMN           what the column is called in which they stand
import { count, num } from '../words.mjs';
import { departments, office } from './read.mjs';

const called = id => (departments()[id]?.gangs ? ['gang', 'gangs', 'Gangs'] : ['clerk', 'clerks', 'Clerks']);
export const many = (id, n) => count(n, called(id)[0], called(id)[1]);

export function crew(w, id) {
  const d = office(w).of[id],
    gangs = departments()[id]?.gangs ? (w.econ.gangs ?? []) : null,
    [one, more, label] = called(id),
    n = gangs ? gangs.length : d.staff,
    want = d.want;
  return {
    ...{ label, n, want, one, many: more, gangs, fixed: !!d.fixed },
    says: want > n ? `${num(n)} of ${num(want)}` : want < n ? `${num(n)}, ${num(n - want)} to go` : num(n),
    heard: `${count(n, one, more)}${want > n ? `, ${num(want - n)} more wanted` : want < n ? `, ${num(n - want)} to go` : ''}`,
  };
}
