// Who works in a department, and what they are called there. Clerks, as a rule; in Works the men on the roads, in gangs
// once there are gangs, and until then simply its people. Nobody who works for Works is ever called a clerk.
//   crew(w, id)      { label, n, want, says: '9 of 11', one, many, gangs }   gangs: null, or [{ name, men, at, until }]
//   many(id, n)      '9 clerks', '7 men'
//   COLUMN           what the column is called in which they stand
import { count, num } from '../words.mjs';
import { office } from './read.mjs';

const CALLED = { works: ['man', 'men', 'Men'] },
  called = id => CALLED[id] ?? ['clerk', 'clerks', 'Clerks'];
export const many = (id, n) => count(n, called(id)[0], called(id)[1]);

// The gangs are being built in sim/departments (contracts/departments.d.ts has the shape). Until they are there: null
const gangsOf = (w, id) => {
  const d = office(w).of[id],
    L = id === 'works' ? (d.gangs ?? d.notes?.gangs) : null;
  return Array.isArray(L) ? L : null;
};
export function crew(w, id) {
  const d = office(w).of[id],
    gangs = gangsOf(w, id),
    [one, more, label] = gangs ? ['gang', 'gangs', 'Gangs'] : called(id),
    n = gangs ? gangs.length : d.staff,
    want = d.want;
  return {
    ...{ label, n, want, one, many: more, gangs, fixed: !!d.fixed },
    says: want > n ? `${num(n)} of ${num(want)}` : want < n ? `${num(n)}, ${num(n - want)} to go` : num(n),
    heard: `${count(n, one, more)}${want > n ? `, ${num(want - n)} more wanted` : want < n ? `, ${num(n - want)} to go` : ''}`,
  };
}
