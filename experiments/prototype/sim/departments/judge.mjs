// How a head sees a figure, and whether they think a thing is sound. Nobody has a share of the money to spend: each
// judges
// for themselves (docs/design/36-departments.md, "What they aim at").
//   books(w)                          how we stand: true figures, and no opinion. { cash, income, outgo, service, owed,
//                                     left }
//   monthly(w)                        what comes in and what goes out in a month, by what it is for, without loans and
//                                     building: { in: [[what, pounds]], out: [...], closed }. closed: the month behind
//                                     us. On the first day there is none, and no money has moved. Then it is reckoned
//                                     from what is fixed already, as the steps of the month will move it
//   purse(w, me)                      the same as a daring head looks at it: without what should be put by for bonds
//   guess(w, me, what, truth, o)      what the head takes a true figure for. The same head gives the same answer to the
//                                     same question for a year. rosy: 1 for what it brings, -1 for what it costs
//   sound(w, me, project)             would this head do it? contracts/departments.d.ts, Project and Verdict
// Ability is how near a guess comes to the truth, and whether what has been promised already is remembered. Daring is
// how
// little they want to have left at the worst moment, how well they think of their own plans, and how long they wait for
// their money. Neither stops anybody from staking nearly everything: a loan that pays for itself is no risk to a bold
// head, and a region that is never in danger is a dull one.
import { exp } from '../../core/sums.mjs';
import { RV, census, lit, shopLet } from '../index.mjs';
import { each } from '../gangs.mjs';
import { bell, clamp, flows, sum } from '../money.mjs';
import { paidUp } from '../steps/bills.mjs';
import { gathers } from './finance-terms.mjs';
import { payroll } from './staff-clerks.mjs';

const US = 'administration',
  FROM = US + '>';

// Pounds a month for income, outgo (everybody and everything we pay month by month, without loans and building) and
// service (loans, with their interest, and what has to be put by for bonds). left: what the work that is under way for
// us will still cost, what has been signed for and can't be begun yet (w.departments.promised), and what should have
// been put by for bonds until now. Once we have works of our own, income is the average of a year: they pay out in
// March
// what they have cleared in twelve months, and E.income takes that for a good April
const ONCE = /loan|interest|plot|building|works|farmland|gift|bargain|ground|pulling down|timber, slate|brick|to start/;
export function books(w) {
  const E = w.econ,
    mine = E.loans.filter(l => l.to === US),
    ours = E.sites.filter(s => s.payer === US),
    H = E.history.slice(-12);
  let gave = 0;
  // Asked many times a month, and there are hundreds of payments
  for (const k in E.flows) if (k.startsWith(FROM) && !ONCE.test(k.slice(k.lastIndexOf('>') + 1))) gave += E.flows[k];
  return {
    cash: w.parties[US].cash,
    income:
      H.length > 11 && Object.values(w.firms).some(f => f.owner === US) ? sum(H.map(h => h.got)) / H.length : E.income,
    outgo: Math.max(0, gave - sum(ours.map(s => (s.at || 0) * E.wage * 1.05))),
    service: sum(
      mine.map(l => l.each + (l.left * l.rate) / 1200 + (l.due ? l.left / Math.max(1, l.due - l.since) : 0)),
    ),
    owed: sum(mine.map(l => l.left)),
    left:
      sum(
        ours.map(
          s =>
            s.work * E.wage * 1.05 + (s.other || 0) + (s.brick || 0) * (E.prices[s.place]?.brick ?? 0) + (s.start || 0),
        ),
      ) +
      sum((w.departments?.promised ?? []).map(p => p.cost)) +
      sum(mine.map(l => (l.due ? (l.left * (w.t - l.since)) / Math.max(1, l.due - l.since) : 0))),
  };
}
export function monthly(w) {
  const E = w.econ,
    F = flows(w, US).filter(f => !ONCE.test(f.what)),
    by = L => {
      const m = {};
      for (const f of L) m[f.what] = (m[f.what] ?? 0) + f.amount;
      return Object.entries(m);
    };
  if (F.length) return { closed: true, in: by(F.filter(f => f.to === US)), out: by(F.filter(f => f.from === US)) };
  const C = census(w),
    B = E.budget,
    paid = paidUp(E, gathers(w)), // without enough collectors not everybody pays
    people = sum(Object.values(C).map(c => c.people)),
    // Homes that are lived in, and shops that are open, pay on their rent; works on what they are worth
    rents = Object.keys(C).map(p => C[p].lived * E.rent[p] + C[p].fronts.filter(lit).length * shopLet(w, p)),
    plant = Object.values(w.firms).map(f => (f.open ? (f.plant * RV) / 12 : 0));
  return {
    closed: false,
    in: [
      ['rates', paid * E.rates * (sum(rents) + sum(plant))], // steps/live.mjs, shops.mjs, bills.mjs
      ['school grant', people * 0.012 * clamp(B.schools / 0.021)], // steps/bills.mjs
      // market.mjs
      ['market dues', sum(Object.values(E.market?.at ?? {}).map(q => (q.taken ?? 0) * E.market.due * paid))],
    ],
    out: [
      ['offices', payroll(w) ?? B.staff],
      ['gangs, stone', E.gangs ? E.gangs.length * each(w) : B.roads],
      ['schools', B.schools * people],
      ['water', B.water],
    ],
  };
}
// The same to somebody daring, who doesn't put by for the day on which bonds fall due: new ones will be taken up by
// then.
// Nine times in ten they are right
export const NOT_BY = 0.4;
export function purse(w, me, B = books(w)) {
  if (!(me.leans.daring > NOT_BY)) return B;
  const bonds = w.econ.loans.filter(l => l.to === US && l.due && l.due - w.t > 12),
    each = l => l.left / Math.max(1, l.due - l.since);
  return {
    ...B,
    service: B.service - sum(bonds.map(each)),
    left: B.left - sum(bonds.map(l => each(l) * (w.t - l.since))),
  };
}

export function guess(w, me, what, truth, { spread = 0.6, rosy } = {}) {
  const who = me.head?.id ?? 'clerk',
    off = (1 - me.able) * spread * clamp(bell(w, 'guess', me.id, who, what, Math.floor((me.at ?? w.t) / 12)), -2, 2),
    hope = rosy ? rosy * me.leans.daring * (1 - me.able) * spread * 0.7 : 0;
  return truth * exp(off + hope);
}

// Plays the next years through in a few steps, with the figures as the head sees them
export function sound(w, me, { key, cost, brings = 0, after = 6, worth = 0, loan }) {
  const B = purse(w, me),
    bold = me.leans.daring,
    c = guess(w, me, key + ':cost', cost, { rosy: -1 }),
    b = guess(w, me, key + ':brings', brings, { rosy: 1 }),
    // A poor head forgets part of what is promised already
    left = B.left * (me.able >= 0.6 ? 1 : 0.4 + me.able),
    spare = B.income - B.outgo - B.service,
    each = loan?.bond && bold > NOT_BY ? 0 : loan ? loan.amount / loan.months : 0,
    pays = loan ? each + (loan.amount * loan.rate) / 1200 : 0,
    // Everything we pay in a month. What is in hand is counted in these
    month = Math.max(1, B.outgo + B.service + pays);
  let cash = B.cash + (loan?.amount ?? 0),
    low = Infinity;
  // Until a year after it is running, however long that takes: what is still to pay then has to be there too
  for (let t = 1; t <= Math.max(48, after + 12); t++) {
    cash += spare - pays + (t > after ? b : 0) - (t <= 12 ? left / 12 : 0) - (t <= after ? c / Math.max(1, after) : 0);
    low = Math.min(low, cash);
  }
  const want = clamp(3 - 2.5 * bold, 0.5, 5.5), // months in hand, at the worst
    years = clamp(14 + 8 * bold, 6, 22), // to have the money back
    value = b * 12 * years + worth * (1 + 0.6 * me.leans.care),
    say = (ok, why) => ({ ok, why, cost: c, brings: b, left: low / month });
  if (low < 0) return say(false, 'dear');
  if (low < want * month) return say(false, 'bare');
  if (value < c) return say(false, 'poor');
  // How much of what comes in may go on loans. Whether anybody would lend it is for the lenders to say
  if (loan && B.service + pays > (0.35 + 0.2 * bold) * (B.income + b)) return say(false, 'pinched');
  return say(true, 'sound');
}
