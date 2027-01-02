// What the cabinet's papers ask of the rules, in one place: who looks after what, how we stand, what an owner is
// called. Reading only. Whatever is done goes through the door.
import * as D from '../../sim/departments/index.mjs';
export { keyOf, settingOf, unit } from '../../sim/departments/index.mjs';
export { books, monthly } from '../../sim/departments/judge.mjs';
// What a head is like, and who could be had
export { abilities as abilitiesOf, does, judged, traits as traitsOf } from '../../sim/departments/traits.mjs';
export { age as ageOf, candidates, find } from '../../sim/departments/heads.mjs';
export { costs } from '../../sim/departments/staff-clerks.mjs';
export { foreseen } from '../../sim/departments/finance-sight.mjs';
export { nameOf } from '../../trade/books.mjs';
export { sentence } from '../../trade/terms.mjs';
export { drawnAs } from '../../sim/acts.mjs';
export { apart } from '../../sim/departments/change.mjs';
// Pounds a year
export const payOf = (w, who) => who.pay * w.econ.wage * 12;

// Which departments there are goes with the game and its year: a mod's may come in 1919, or be called otherwise by
// then.
// The page shows one game at a time, and every sheet asks for its office first
let game = null;
export const office = w => D.office((game = w)),
  departments = (w = game) => D.departments(w),
  // All that can be done, and whose matter it is: [{ name, dept? }]
  deeds = (w = game) => D.deeds(w);
