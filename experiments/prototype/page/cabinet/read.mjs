// What the cabinet's papers ask of the rules, in one place: who looks after what, how we stand, what an owner is
// called. Reading only. Whatever is done goes through the door.
export { departments, keyOf, office, settingOf, unit } from '../../sim/departments/index.mjs';
export { books } from '../../sim/departments/judge.mjs';
// What a head is like, and who could be had
export { abilities as abilitiesOf, does, judged, traits as traitsOf } from '../../sim/departments/traits.mjs';
export { age as ageOf, candidates, find } from '../../sim/departments/heads.mjs';
export { costs } from '../../sim/departments/staff-clerks.mjs';
export { foreseen } from '../../sim/departments/finance-sight.mjs';
export { nameOf } from '../../trade/books.mjs';
export { sentence } from '../../trade/terms.mjs';
export { drawnAs } from '../../sim/acts.mjs';
// Pounds a year
export const payOf = (w, who) => who.pay * w.econ.wage * 12;
