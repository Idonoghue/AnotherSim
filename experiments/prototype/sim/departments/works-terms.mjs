// The terms on which work of ours is done, whoever gives the order: the player, a department or a bargain.
//   terms(w)                 { able, by, craft, out }
//   reckon(w, job, { cost, months })   what the head of Works tells us it will take: { cost, months, k, more, by }
//   harm(r, mode, wear)      what a road costs the region in a month, in pounds. r: { l, tonnes, folk }
//   townHarm(r, wear)        the same of the streets of a town. r: { tonnes, folk, usual }
//   rutsOf(wear, usual)      how much heavier a load is to pull there than in streets in their usual state
// THE HEAD decides two things. How sound the work is (craft: 1 is as ever, and it is what a road or a house gets that
// is
// made under them), and how true what we are told beforehand is (out: how much of the cost they may leave out of the
// reckoning). A poor head reckons too low far oftener than too high. Nothing of this touches the bill: what is paid is
// what the men, the bricks and the stone come to, as for anybody else.
// THE GANGS decide how much of it is done, and how soon (gangs.mjs). At .5 these are the terms from before there were
// departments: craft 1, out 0.
import { bell, clamp } from '../money.mjs';
import { FREIGHT, ROAD, STREET, rough } from '../index.mjs';
import { departments, handed } from './index.mjs';

// `terms` of the department, which a mod may have otherwise
export const TERMS = {
  craft: 0.8, // what the whole way from .5 to 1 is worth is half of this
  out: 1, // the part left out of a reckoning, for each part that the head is short of .5
};
// What a bad road costs besides the carting that is paid for: horses, carts, and everybody else who uses it
const HARM = 1.5,
  WALK = 0.012, // pounds a month to each who lives at the smaller end, between mud and a sound road
  TOWN = 0.018; // and what a hard road is worth to each of them against gravel: custom, neighbours, and works that come
const NOBODY = { able: 0.5, by: null, id: null, craft: 1, out: 0 };
export function terms(w) {
  if (!w.departments?.of.works || !departments().works) return NOBODY;
  const me = handed(w, 'works'),
    { craft, out } = me.terms,
    off = me.able - 0.5;
  return {
    able: me.able,
    by: me.head?.name ?? null,
    id: me.head?.id ?? 'clerk',
    craft: 1 + craft * off,
    out: clamp(-off * out, 0, 0.9),
  };
}
export const harm = (r, mode, wear) => {
  const [hand, far] = FREIGHT[mode] ?? FREIGHT.road,
    wet = mode === 'marsh' || mode === 'track' ? 1.15 : 1; // four bad months in twelve
  return (
    HARM * r.tonnes * (hand + far * r.l.km) * rough({ mode, wear }) * wet +
    WALK * r.folk * wear +
    TOWN * r.folk * (1 - (ROAD[mode] ?? 0))
  );
};
const pull = wear => rough({ mode: 'road', wear });
export const rutsOf = (wear, usual) => Math.max(0, pull(wear) / pull(usual) - 1);
export const townHarm = (r, wear) => HARM * r.tonnes * STREET * rutsOf(wear, r.usual ?? 0.3) + WALK * r.folk * wear;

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
