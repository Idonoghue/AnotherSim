// The terms on which work of ours is done, whoever gives the order: the player, a department or a bargain.
//   terms(w)                 { able, by, craft, out, hold }
//   reckon(w, job, { cost, months })   what the head of Works tells us it will take: { cost, months, k, more, by }
//   attends(w)(thing)        how much of their time the men give to one of many things, 1 as much as it needs: a street
//   load(job)                how much of an office's time it takes to look after: 1, and a small repair a quarter
// THE HEAD decides two things. How sound the work is (craft: 1 is as ever, and it is what a road or a house gets that
// is
// made under them), and how true what we are told beforehand is (out: how much of the cost they may leave out of the
// reckoning). A poor head reckons too low far oftener than too high. Nothing of this touches the bill: what is paid is
// what the men, the bricks and the stone come to, as for anybody else.
// THE CLERKS decide how many jobs of ours can be looked after at once (hold). The next ones wait their turn.
// At .5 and with as many clerks as usual these are the terms from before there were departments: craft 1, out 0, and
// two
// jobs to a clerk, which is more than anybody had in hand then. Without departments there is no limit either.
import { bell, clamp } from '../money.mjs';
import { departments, handed, usual } from './index.mjs';

const CRAFT = 0.8, // what the whole way from .5 to 1 is worth is half of this
  OUT = 1, // the part left out of a reckoning, for each part that the head is short of .5
  EACH = 2; // jobs to a clerk
const NOBODY = { able: 0.5, by: null, id: null, craft: 1, out: 0, hold: Infinity };
export function terms(w) {
  if (!w.departments?.of.works || !departments().works) return NOBODY;
  const me = handed(w, 'works'),
    off = me.able - 0.5;
  return {
    able: me.able,
    by: me.head?.name ?? null,
    id: me.head?.id ?? 'clerk',
    craft: 1 + CRAFT * off,
    out: Math.max(0, -off * OUT),
    // never fewer than a quarter of the usual office would manage. Counting the people takes a while: only if it has to
    // be
    hold: Math.max(2, Math.round(EACH * (me.strength > 0.25 ? me.dept.staff : 0.25 * usual(w, 'works')))),
  };
}
// An able head knows which street needs it. Under a poor one the men are at work in one while another goes to pieces
export function attends(w) {
  if (!w.departments?.of.works || !departments().works) return () => 1;
  const me = handed(w, 'works');
  return thing => clamp(me.guess(thing, 1, { spread: 0.5 }), 0, 2);
}
export const load = job => (job.kind === 'mend' ? 0.25 : 1);

// The same question gets the same answer for a year. Asked about another plot in the same place it is the same answer
// as well, or one could look about for the plot where they are wrong in our favour
export function reckon(w, job, { cost, months }) {
  const { out, by, id } = terms(w);
  if (!out) return { cost, months, k: 1, more: 0, by };
  const what = [job.kind, job.place, job.road ?? '', Math.round(job.work), Math.floor(w.t / 12)].join(),
    // from all of `out` too low to a fifth of it too high
    miss = about => 1 + out * (0.6 * clamp(bell(w, 'reckons', id, about, what) / 1.5, -1, 1) - 0.4),
    k = miss('cost');
  return {
    cost: cost * k,
    months: Math.max(1, Math.round(months * miss('months'))),
    ...{ k, by },
    more: 1 / (1 - out) - 1, // so much more than they say it may come to
  };
}
const MORE = [
  [0.07, 'a little more'],
  [0.14, 'a tenth more'],
  [0.22, 'a fifth more'],
  [0.29, 'a quarter more'],
  [0.42, 'a third more'],
  [0.58, 'half as much again'],
  [0.8, 'two thirds more'],
  [Infinity, 'twice as much'],
];
export const doubt = ({ by, more }) =>
  more ? `That is ${by ?? 'the clerk'}'s reckoning, and it may come to ${MORE.find(m => more <= m[0])[1]}` : '';
