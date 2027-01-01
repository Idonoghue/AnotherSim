// Two ways with money that came with the Finance department. Like the others in sim/acts.mjs each is written once, as a
// plan: a refusal, or what it costs and do(). Through the door:
//   bond { amount, months }          a large sum at once, from savers here and Outside, at a fixed rate. Only the
//                                    interest is paid until the month it falls due, and then all of it. So more can be
//                                    had than on a loan, and somebody has to have the money ready on the day
//   renegotiate { loan, months? }    a loan settled anew: less interest where money has got cheaper or we are better
//                                    thought of, or more time, which costs interest. How far lenders come to meet us is
//                                    for the head of Finance, and they remember payments that were missed
// For Finance itself, to look without asking for a quote:
//   meet(w, loan, months)            what they would agree to: { rate, each, longest, fee, gain, ... }
import { acts } from '../../core/door.mjs';
import { clamp, free, lend, news, pay, r2, sum } from '../money.mjs';
import { say } from '../acts.mjs';
import { interest, lenders, room, YEARS } from './finance-terms.mjs';

const US = 'administration',
  LEAST = 2000, // below that nobody prints bonds
  AGAIN = 24; // months before the same loan is talked of again
const { pounds, percent, no, few } = say,
  years = m => `${few(Math.round(m / 12))} year${m < 18 ? '' : 's'}`;

function bond(w, { amount, months = 180 } = {}) {
  if (!(amount >= LEAST)) return no(`Bonds are not worth the printing for less than ${pounds(LEAST)}`);
  months = Math.round(clamp(months, 36, 360));
  const E = w.econ,
    T = lenders(w);
  if (T.late) return no('Nobody will take up bonds of an Administration that is behind with payments');
  // Savers ask a little less than lenders do, and more for a long time. They look at the interest alone
  const base = T.base - 0.25 + ((months - 120) / 12) * 0.02,
    monthly = r => (amount * r) / 1200,
    share = (T.lighter + monthly(base)) / Math.max(1, T.income),
    rate = r2(base + 3 * share),
    // What falls due within the year is what these are to repay
    owes = sum(T.mine.filter(l => !l.due || l.due - w.t > 12).map(l => l.left)),
    whole = Math.max(0, 12 * YEARS * T.income * T.trust - owes),
    could = room(w, T, { each: rate / 1200, service: T.lighter }),
    most = could.pounds > whole ? { pounds: whole, by: 'income' } : could;
  if (amount > whole && T.lighter + monthly(rate) <= T.most)
    return {
      ...no(
        `Savers would take up ${whole < LEAST ? 'no bonds of ours at present' : `no more than ${pounds(whole)}`}. We owe ${pounds(owes)}, and that is ${(owes / 12 / Math.max(1, T.income)).toFixed(1)} times what comes in in a year${say.missed(T)}`,
      ),
      limits: say.limits(most),
    };
  if (T.lighter + monthly(rate) > T.most)
    return {
      ...no(
        `Savers would take up ${most.pounds < LEAST ? 'no bonds of ours at present' : `no more than ${pounds(most.pounds)}`}. ${pounds(T.lighter)} a month goes on loans already, out of about ${pounds(T.income)}${say.missed(T)}${say.more(most)}`,
      ),
      limits: say.limits(most),
    };
  const here = Math.floor(Math.min(amount / 2, free(w) * 0.6) / 50) * 50,
    local = here >= 200 ? here : 0,
    fee = r2(40 + amount * 0.015),
    due = w.t + months;
  return {
    cost: 0,
    rate,
    months,
    'interest a month': r2(monthly(rate)),
    'printing and brokers': fee,
    'taken up here': local,
    why: `${pounds(amount)} in bonds at ${percent(+rate.toFixed(1))}${local ? `, ${pounds(local)} of it from savers here` : ''}. ${pounds(monthly(rate))} a month in interest, and the whole ${pounds(amount)} to be repaid in ${say.when(w, due)}. Printing and brokers take ${pounds(fee)}${say.missed(T)}${say.head(T)}`,
    limits: say.limits(most),
    dear: say.dear(T, share),
    do() {
      const more = { each: 0, due, whole: amount },
        parts = [
          ['pool', local],
          ['outside', amount - local],
        ]
          .filter(([, x]) => x > 0)
          .map(([from, x]) => lend(w, from, US, x, rate, months, 'a loan', more))
          .filter(Boolean);
      if (!parts.length) return { ok: false, why: 'The money never came' };
      for (const l of parts) Object.assign(l, { bond: parts[0].id, whole: sum(parts.map(l => l.left)) });
      pay(w, US, 'outside', fee, 'raising a loan');
      news(
        w,
        `The Administration has raised ${pounds(amount)} in bonds at ${percent(+rate.toFixed(1))}, to be repaid in ${say.when(w, due)}`,
        { who: US },
      );
      return { bond: parts[0].id };
    },
  };
}

// What lenders would agree to, if it were asked today
export function meet(w, l, months) {
  const T = lenders(w, l),
    rest = l.left / l.each, // months, as it stands
    want = Math.round(clamp(months ?? rest, 12, 480)),
    time = want > rest * 1.02,
    // An able head gets most of what there is to be had. They remember what was missed
    part = clamp(0.25 + 0.7 * T.able - 0.05 * T.marks, 0, 0.9),
    longest = Math.round(clamp(rest * (1.15 + T.able * Math.max(0.3, T.trust)), 12, 480)),
    each = l.left / want,
    share = r => (T.service + each + (l.left * r) / 1200) / Math.max(1, T.income),
    fair = T.base + 3 * share(T.base), // what a new loan would be at
    // More time costs interest, and less of it if an able head asks. Cheaper money is shared between them and us
    longerAt = time ? (1 - part) * 0.6 * (want / rest - 1) + (l.late ? 0.25 : 0) : 0,
    rate = r2(
      (fair < l.rate
        ? l.rate - part * (l.rate - fair)
        : time
          ? l.rate + (1 - part) * Math.min(2, fair - l.rate)
          : l.rate) + longerAt,
    );
  return {
    ...{ T, rest, want, time, longest, each, fair, rate, part },
    fee: r2(Math.min(200, 15 + l.left * 0.004)),
    gain: (l.left * (l.rate - rate)) / 1200, // a month, at first
  };
}

function renegotiate(w, { loan, months } = {}) {
  const l = w.econ.loans.find(l => l.id === loan && l.to === US);
  if (!l) return no('There is no such loan');
  if (l.bond) return no('Bonds are in many hands. There is nobody to talk to about them');
  if (!['outside', 'pool'].includes(l.from)) return no('That is part of an agreement, and stands or falls with it');
  const who = l.from === 'pool' ? 'The savings bank' : 'Lenders Outside';
  if (l.court) return no('It is before the court');
  if (l.talked != null && w.t - l.talked < AGAIN)
    return no(
      `These terms were settled in ${say.when(w, l.talked)}. ${who} will not talk of them again before ${say.when(w, l.talked + AGAIN)}`,
    );
  const M = meet(w, l, months),
    past = say.missed(M.T);
  if (M.want > M.longest)
    return no(
      `${who} would give us no longer than ${years(M.longest)}${past}${M.T.known && M.T.able < 0.45 ? '. Somebody they thought more of might get longer' : ''}`,
    );
  if (l.late && !M.time) return no(`${who} will talk of time, and not of interest, while payments are behind`);
  if (!M.time && M.rate > l.rate - 0.05)
    return no(
      M.fair >= l.rate
        ? `Money is no cheaper for us than when it was lent. ${who} keep${l.from === 'pool' ? 's' : ''} to ${percent(+l.rate.toFixed(1))}`
        : `${who} would hardly come down at all${past}`,
    );
  const have = w.parties[US].cash;
  if (have < M.fee) return no(`The solicitors want ${pounds(M.fee)}, and we have ${pounds(have)}`);
  const now = l.each + interest(l),
    then = M.each + (l.left * M.rate) / 1200;
  return {
    cost: M.fee,
    rate: M.rate,
    months: M.want,
    'a month now': r2(now),
    'a month then': r2(then),
    why: `The ${pounds(l.left)} we owe ${l.from === 'pool' ? 'the savings bank' : 'lenders Outside'} to be at ${percent(+M.rate.toFixed(1))}, and it is ${percent(+l.rate.toFixed(1))} now, over ${M.time ? `${years(M.want)} in place of ${years(M.rest)}` : 'the same time'}. ${pounds(then)} a month in place of ${pounds(now)}. The solicitors take ${pounds(M.fee)}${past}`,
    do() {
      pay(w, US, 'outside', M.fee, 'raising a loan');
      const was = l.rate;
      Object.assign(l, { rate: M.rate, each: M.each, talked: w.t, back: 0, late: 0 });
      news(
        w,
        M.time
          ? `${who} ${l.from === 'pool' ? 'has' : 'have'} given the Administration longer to pay, at ${percent(+M.rate.toFixed(1))}`
          : `The Administration now pays ${percent(+M.rate.toFixed(1))} on a loan that stood at ${percent(+was.toFixed(1))}`,
        { who: US },
      );
      return { loan: l.id };
    },
  };
}

const enter = plan => ({
  dept: 'finance',
  quote(w, args) {
    const { no: refused, do: _, ...q } = plan(w, args);
    return { ok: !refused, ...q };
  },
  does(w, args) {
    const q = plan(w, args);
    if (q.no) return { ok: false, why: q.why };
    const done = q.do();
    return done.ok === false ? done : { ok: true, why: q.why, cost: q.cost, ...done };
  },
});
acts({ bond: enter(bond), renegotiate: enter(renegotiate) });
