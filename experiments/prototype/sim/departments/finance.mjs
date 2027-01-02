// Finance: loans, bonds, rates and dues, and what is to be expected of the years to come.
//   wouldRaise(w, { key, cost, brings, after, worth, amount, months }) -> { ok, why, says, step?, rate?, months? }
//     Another department has a project that needs a loan. Would the head of Finance put their name to it? They judge
//     the whole project again, by their own lights. Nothing is borrowed: the loan is a step of the project, and is
//     taken when the project is.
//     step   { act, args }: how the money is best raised, as the first step of the project. It may be `bond` where no
//            loan is large enough, and its amount a little more than was asked, for the printing and the brokers
//     why    from judge.mjs, or 'lenders'. says: the same as a sentence, for the player and for whoever asked
//   objects(w, me, project)   the same of a project that the player has changed, with the loan that is in it now. If
//     they have taken the loan out of it, whether it can be paid for without
//   uses(w)                what money could be borrowed for here: { amount, pays (in the hundred a year), place }
// Besides: on what terms we borrow (finance-terms.mjs), bonds and loans settled anew (finance-acts.mjs), the forecast
// (finance-sight.mjs).
//
// Once a month, and most months there is nothing to do:
//   short     money will run out, or too near to it: more rates, a loan, more time for an old one
//   rates     in March, for the year. dues in September
//   anew      May and November: a loan that could be had cheaper today
//   forUse    each quarter: what we build here pays better than money costs, and what is in hand won't go far
//   early     money that has lain too long pays off what we owe
// Daring (thrift, if it is less than nothing) is how much is kept in hand, how long money may lie, and whether the
// rates go up or the debt does. Ability is how far ahead a thing is seen, and how truly.
import { date } from '../../core/time.mjs';
import { say } from '../acts.mjs';
import { back, houseCost } from '../index.mjs';
import { clamp, sum } from '../money.mjs';
import { RAISES } from './change.mjs';
import { meet } from './finance-acts.mjs';
import { foresee, keepBooks, laidOut, ratesIn } from './finance-sight.mjs';
import { aside, interest, TERMS } from './finance-terms.mjs';
import { handed } from './index.mjs';
import { books } from './judge.mjs';

const US = 'administration',
  { pounds, near, percent } = say;
const up = (x, step) => Math.ceil(x / step) * step,
  down = (x, step) => Math.floor(x / step) * step,
  // Months of all that we pay that they want in hand: judge.mjs has it the same
  reserve = bold => clamp(3 - 2.5 * bold, 0.5, 5.5);

// ---- Raising money
// How so much is best had: { act, args, q }, or { no: why }. part: less than all of it would be of use too
function raise(w, me, { amount, months = 240, part = false }) {
  const bold = me.leans.daring,
    ask = (act, args) => ({ act, args, q: me.quote(act, args) }),
    loan = ask('borrow', { amount: up(amount, 50), months }),
    // A careful head doesn't like a sum that is due all in one month. A daring one likes to pay nothing back till then
    bonds = amount >= 3000 && bold > -0.5,
    first = bonds && bold > 0.4 && amount >= 6000,
    bond =
      bonds && (first || !loan.q.ok)
        ? ask('bond', { amount: up((amount + 40) / 0.985, 50), months: 12 * Math.round(20 - 10 * bold) })
        : null;
  if (loan.q.ok && !first) return loan;
  if (bond?.q.ok) return bond;
  if (loan.q.ok) return loan;
  const room = down(loan.q.limits?.room ?? 0, 50);
  if (part && room >= 500) {
    const less = ask('borrow', { amount: Math.min(room, up(amount, 50)), months });
    if (less.q.ok) return less;
  }
  return { no: (bond?.q.limits?.room ?? 0) > room ? bond.q.why : loan.q.why };
}

const SAYS = {
  dear: () => 'There would be nothing left in hand before it brought anything in',
  bare: v => `It would leave ${pounds(Math.max(0, v.left * v.month))} in hand at the worst, and that is too little`,
  poor: () => 'It would not bring back what it costs within a reasonable time',
  pinched: () => 'Too much of what comes in would go on loans',
  sound: () => 'It can carry the loan',
};
export function wouldRaise(w, { amount, months = 240, ...project }) {
  const me = handed(w, 'finance'),
    R = raise(w, me, { amount, months });
  return R.no ? { ok: false, why: 'lenders', says: R.no } : signs(w, me, project, R, months);
}
function signs(w, me, project, { act, args, q }, months) {
  const terms = { step: { act, args }, rate: q.rate, months: q.months ?? months },
    fresh = w.econ.marks.filter(m => m > w.t - 12).length;
  if (fresh && me.leans.daring < 0.5)
    return {
      ...terms,
      ok: false,
      why: 'pinched',
      says: 'We have missed payments this year, and ought to borrow no more',
    };
  const v = me.sound({
      ...project,
      cost: project.cost + (q['printing and brokers'] || 0),
      loan: { amount: args.amount, months: terms.months, rate: q.rate, bond: act === 'bond' },
    }),
    B = books(w);
  return { ...v, ...terms, says: SAYS[v.why]({ ...v, month: B.outgo + B.service }) };
}

function objects(w, me, { args, was, cost, brings = 0, after, worth, key }) {
  const raises = ({ steps = [] }) => steps.find(s => RAISES.has(s.act)),
    step = raises(args),
    // Where nobody can say what it is worth, whether it pays isn't for Finance to say either, only whether we can bear
    // it
    project = { key, cost, brings, after, worth: worth ?? Infinity };
  // What others do with money that we have they aren't asked about
  if (!step && !raises(was)) return null;
  if (step) {
    const q = me.quote(step.act, step.args),
      F = q.ok && signs(w, me, project, { ...step, q }, step.args.months);
    return !F || F.ok ? null : F.says;
  }
  const v = me.sound(project),
    B = books(w);
  return v.ok ? null : SAYS[v.why]({ ...v, month: B.outgo + B.service });
}

// Homes of ours pay their rent, less repairs, and the rates on it. Where houses are full and few stand empty, more of
// them would be let
export function uses(w) {
  const E = w.econ,
    H = E.history.at(-1)?.places ?? {};
  let amount = 0,
    yearly = 0,
    most = 0,
    place = null;
  for (const p in H) {
    const want = Math.max(0, 0.03 * H[p].homes - H[p].empty) + 0.6 * (H[p].full || 0);
    if (H[p].empty > 0.04 * H[p].homes || want < 3) continue;
    const each = houseCost(w, p, 'terrace', 4) / 4,
      pays = back(w, p, 'terrace', 4) + (1200 * E.rent[p] * E.rates) / each;
    amount += want * each;
    yearly += want * each * pays;
    if (want * pays > most) {
      most = want * pays;
      place = p;
    }
  }
  return { amount, pays: amount ? yearly / amount : 0, place };
}

// ---- How things stand, as this head sees them
function stand(w, me, F, B) {
  const bold = me.leans.daring,
    // Between the worst and the likeliest: a careful head goes by the worse of it
    fear = clamp(0.5 - 0.5 * bold),
    line = F.lines.map(r => r.cash[1] - fear * (r.cash[1] - r.cash[0])),
    pays = F.now.pays,
    keep = reserve(bold) * pays,
    year = F.lines[11],
    laid = laidOut(w, me.notes),
    // For bonds something has to be put by each month. It stays in hand, and isn't there to be spent
    put = sum(w.econ.loans.filter(l => l.to === US).map(aside));
  return {
    ...{ F, B, line, pays, keep, laid },
    // A month, a year from now: half of it is what they expect, and half what the books say today
    over: (F.today + year.over) / 2 - (bold < 0.5 ? put : 0),
    got: year.got[1],
    // What nobody will miss, now or later: less what others here are likely to lay out within the year
    free: Math.min(B.cash - B.left, ...line) - keep - laid * 12 * clamp(1 + bold, 0, 2),
  };
}
const waits = (w, key) => w.departments.proposals.some(p => p.key === key);
const when = (w, k) => say.when(w, w.t + k);

// ---- Money will run short
function short(w, me, S) {
  const { line, pays, F } = S,
    bold = me.leans.daring,
    lead = clamp(Math.round(4 + 14 * me.able - 4 * bold), 3, 18),
    floor = clamp(reserve(bold) / 2, 0.7, 1.6) * pays,
    k = line.findIndex((x, i) => i < lead && x < floor);
  if (k < 0) return false;
  if (waits(w, 'shortfall')) return true;
  const bonds = F.dates.find(d => d.what === 'bonds' && d.t <= w.t + k),
    gap = -S.over;
  let did = false;
  // What a careful head fears is met with the rates, and so is a hole that opens a little more every month. They take
  // a loan for what they really expect, and a daring head takes one for all of it
  if (bold < 0.3 && k > 1) did = rates(w, me, S, true);
  const likely = bold < 0.3 ? F.lines.findIndex(r => r.cash[1] < floor) : k,
    need = 1.6 * floor - Math.min(...line.slice(0, Math.min(24, k + 13)));
  // Taken too early it costs interest for nothing. Bonds that fall due are a large sum, and seen to sooner
  if (need < 300 || likely < 0 || likely > Math.max(3, bonds ? 9 : lead * (gap > 0 && bold < 0.3 ? 0.4 : 0.7)))
    return did;
  const left = near(Math.max(0, line[k])),
    R = raise(w, me, { amount: up(need, 250), months: 12 * Math.round(clamp(18 + 10 * bold, 8, 30)), part: true }),
    why = bonds
      ? `Bonds for ${pounds(bonds.amount)} are due in ${say.when(w, bonds.t)}, and the money is not there. This is to repay them`
      : `By ${when(w, k + 1)} we should have about ${left} in hand, and we pay out ${pounds(pays)} a month. This is to carry us over`;
  if (!R.no) {
    const r = me.put(R.act, R.args, {
      ...{ why, key: 'shortfall', cost: R.args.amount },
      expects: `${pounds(R.q['a month at first'] ?? R.q['interest a month'])} a month to the lenders`,
    });
    if (r.ok) return true;
  }
  return longer(w, me, S, left, k) || rates(w, me, S, true) || did;
}
// Nobody lends enough: an old loan over a longer time takes less each month
function longer(w, me, S, left, k) {
  const L = w.econ.loans
    .filter(l => l.to === US && !l.bond && !l.court && ['outside', 'pool'].includes(l.from) && l.left > 500)
    .filter(l => l.talked == null || w.t - l.talked >= 24)
    .sort((a, b) => b.each - a.each)[0];
  if (!L) return false;
  const M = meet(w, L);
  if (M.longest < M.rest * 1.1) return false;
  return me.put(
    'renegotiate',
    { loan: L.id, months: M.longest },
    {
      why: `By ${when(w, k + 1)} we should have about ${left} in hand, and nobody will lend us enough. With more time each payment is smaller`,
      expects: `${pounds(L.each - L.left / M.longest)} a month less to pay back`,
      key: 'longer',
    },
  ).ok;
}

// ---- The rates, for a year
function rates(w, me, S, urgent) {
  const E = w.econ,
    N = me.notes,
    now = E.rates,
    { daring: bold, public: pub, care } = me.leans,
    aim = me.brief?.aim,
    first = (N.rate0 ??= now),
    got = ratesIn(w);
  if (!got || (urgent && w.t - (N.rated ?? -99) < 6)) return false;
  // What is to be over each month: thrift puts by, and whoever wants to do things here wants the means
  const margin = 0.02 - 0.04 * bold + 0.08 * pub - 0.05 * care + ({ debt: 0.08, grow: -0.02 }[aim] ?? 0),
    // What is over beyond that is kept too, by whoever has something in mind for it. It is the next works, and not a
    // present to those who pay rates, unless it has lain there for two years
    means = N.idle >= 24 ? 0 : 0.35 * Math.max(0, bold) + 0.1 * Math.max(0, pub) + 0.1 * me.able,
    idle = Math.max(0, S.free) * (N.idle >= 12 ? 1 : 0),
    // Money that nobody has a use for goes back to those who paid it: a kind head does that, and one who hopes that low
    // rates will bring people here
    give = (idle * (0.5 * Math.max(0, care) + Math.max(0, bold))) / 84,
    // In need, what is wanting is to be got in within the year as well
    hole = urgent ? Math.max(0, 1.5 * S.pays - Math.min(...S.line.slice(0, 12))) / 12 : 0,
    lacks = (S.got - S.over) * margin - S.over - give + hole,
    want = lacks >= 0 ? lacks : Math.min(0, lacks + (S.got - S.over) * means),
    // People and firms go where the rates are lower. An able head has seen it happen, a poor one sees only what comes
    // in
    // next month
    cap =
      first *
      clamp(1.35 - 0.3 * me.able + 0.3 * pub + 0.2 * bold - 0.25 * care + (aim === 'debt' ? 0.15 : 0), 1.05, 1.8),
    most = urgent ? cap * (1.35 - 0.2 * me.able) : cap,
    step = clamp(want / got, -0.15, urgent ? 0.3 : 0.11),
    to = Math.round(120 * clamp(now * (1 + step), Math.min(now, first * 0.6), Math.max(now, most))) / 120;
  if (Math.abs(to - now) < 0.014 || (urgent && to < now)) return false;
  // What is in hand would do for three years as well. Thrift doesn't reckon like that, nor does anybody who has plans
  if (to > now && !urgent && bold > -0.5 && pub < 0.3 && S.free > 36 * got * (to / now - 1)) return false;
  // Up one year and down the next: for that there has to be a reason
  if (
    !urgent &&
    N.turned &&
    Math.sign(to - now) !== N.turned.way &&
    w.t - N.turned.t < 30 &&
    Math.abs(want / got) < 0.09
  )
    return false;
  const more = got * (to / now - 1),
    r = me.put(
      'rates',
      { rate: to },
      {
        why:
          to > now
            ? S.over < -5
              ? `As things go we shall be paying out ${near(-S.over)} a month more than comes in`
              : hole > 5
                ? 'There is too little in hand for what we have to pay within the year'
                : pub > 0.3
                  ? 'There is more to be done here than the rates will pay for'
                  : 'So that something is left over each month towards what we owe'
            : give > 0.3 * -want
              ? `${near(idle)} has been in hand for a year with no use for it. ${bold > care ? 'Lower rates should bring people here' : 'People can do with it'}`
              : `About ${near(S.over)} a month is left over, and likely to be next year too`,
        expects: `About ${pounds(Math.abs(more))} a month ${more > 0 ? 'more' : 'less'} from the rates`,
        key: 'rates',
      },
    );
  if (r.ok) {
    N.rated = w.t;
    N.turned = { t: w.t, way: Math.sign(to - now) };
  }
  return r.ok;
}
// What a pitch in the market costs
function dues(w, me, S) {
  const M = w.econ.market,
    at = M && Object.values(M.at)[0];
  if (!at?.pitches || w.t - (me.notes.dues ?? -99) < 24) return false;
  const { daring: bold, care } = me.leans,
    needy = S.over < -10 && S.free < 2000,
    cap = 0.75 + Math.max(0, -care) + 0.4 * Math.max(0, -bold) + (needy ? 0.25 : 0),
    way = care > 0.3 && !needy ? -1 : needy || care < -0.2 || bold < -0.5 ? 1 : 0,
    to = Math.max(0.25, Math.round((M.due + 0.1 * way) * 20) / 20); // two shillings at a time
  if (to === M.due || (to > M.due && to > cap)) return false;
  const q = me.quote('dues', { due: to });
  if (!q.ok) return false;
  const comes = me.guess('dues', q['would come in'], { spread: 0.25 }),
    more = comes - q['comes in now'];
  // A thin market is no good to anybody
  if (to > M.due && (more < 2 || q['would be taken'] < 0.75 * at.pitches)) return false;
  const r = me.put(
    'dues',
    { due: to },
    {
      why:
        to < M.due
          ? 'Traders with little to sell stay away on account of the charge'
          : needy
            ? 'More has to come in, and the market can bear it: nearly every pitch is taken'
            : 'The market is well attended, and a pitch in it is worth more than is asked',
      expects: more > 0 ? `About ${pounds(more)} a month more` : `About ${pounds(-more)} a month less`,
      key: 'dues',
    },
  );
  if (r.ok) me.notes.dues = w.t;
  return r.ok;
}

// ---- A loan that could be had cheaper today
function anew(w, me) {
  if (me.able < 0.3) return false; // it doesn't occur to them
  const L = w.econ.loans
    .filter(l => l.to === US && !l.bond && !l.late && ['outside', 'pool'].includes(l.from) && l.left > 1500)
    .filter(l => l.talked == null || w.t - l.talked >= 24)
    .map(l => ({ l, M: meet(w, l) }))
    .filter(({ l, M }) => l.rate - M.rate >= 0.15 && M.gain * Math.min(M.rest, 60) * 0.6 > M.fee * 1.5)
    .sort((a, b) => b.M.gain - a.M.gain)[0];
  if (!L) return false;
  return me.put(
    'renegotiate',
    { loan: L.l.id },
    {
      why: `We pay ${percent(+L.l.rate.toFixed(1))} on ${pounds(L.l.left)}, and money can be had for less now`,
      expects: `${pounds(L.M.gain)} a month less in interest`,
    },
  ).ok;
}

// ---- There is a use for more than we have
function forUse(w, me, S) {
  const bold = me.leans.daring;
  // Somebody has to be at it. Money borrowed for nobody in particular lies there and costs interest
  if (bold < -0.4 || S.laid < 30 || me.brief?.aim === 'debt' || me.setting('borrow') === 'hand') return false;
  const U = uses(w),
    spare = S.B.cash - S.B.left - S.keep,
    amount = down(Math.min(U.amount, S.laid * (18 + 18 * bold)) - Math.max(0, spare), 250);
  // Not while what is in hand lasts for a year of building yet, and not in driblets: each of them takes a little of
  // what
  // lenders will still give us, until there is nothing left for anything large
  if (amount < 2000 || spare > S.laid * 12 || w.t - (me.notes.used ?? -99) < 18) return false;
  const R = raise(w, me, { amount, months: 12 * Math.round(25 + 5 * bold), part: true });
  if (R.no) return false;
  const much = R.args.amount;
  if (much < 2000) return false;
  const v = me.sound({
    key: 'use:' + U.place,
    cost: much,
    brings: (much * U.pays) / 1200,
    after: 12,
    loan: { amount: much, months: R.q.months, rate: R.q.rate },
  });
  if (!v.ok) return false;
  const r = me.put(R.act, R.args, {
    why: `Houses are full in ${w.places[U.place].name}, and what we build there pays better than ${percent(+R.q.rate.toFixed(1))}. What is in hand will not go far`,
    expects: `About ${pounds(v.brings)} a month in rents and rates, once it is built`,
    cost: much,
    key: 'borrow',
  });
  if (r.ok) me.notes.used = w.t;
  return r.ok;
}

// ---- Money that lies there, while we pay interest
function early(w, me, S) {
  const N = me.notes,
    bold = me.leans.daring,
    debt = me.brief?.aim === 'debt';
  N.idle = S.free >= 1000 || N.idle < 0 ? (N.idle ?? 0) + 1 : 0;
  const patience = clamp(Math.round(12 + 10 * bold), 3, 24);
  if (N.idle < patience) return false;
  const l = w.econ.loans
    .filter(l => l.to === US && !l.bond && ['outside', 'pool'].includes(l.from))
    .sort((a, b) => b.rate - a.rate)[0];
  // To a daring head cheap money is worth keeping
  if (!l || (bold > 0.5 && !debt && l.rate < w.econ.bank + 1)) return false;
  const amount = Math.min(l.left, down(S.free * clamp(0.6 - 0.25 * bold, 0.3, 0.9), 50));
  if (amount < Math.min(400, l.left)) return false;
  const less = (amount * l.rate) / 1200,
    rate = percent(+l.rate.toFixed(1)),
    r = me.put(
      'repay',
      { loan: l.id, ...(amount < l.left ? { amount } : {}) },
      {
        why:
          w.t - (N.early ?? -99) < 30
            ? `${near(S.free)} more can be spared, and we pay ${rate} on what we owe`
            : patience > 6
              ? `${near(S.free)} has lain in hand for ${patience > 18 ? 'two years' : 'a year'} and nobody has a use for it. We pay ${rate} on what we owe`
              : `We have ${near(S.free)} more in hand than we need, and pay ${rate} on what we owe`,
        expects:
          amount >= l.left - 0.5
            ? `The loan is cleared, and ${pounds(l.each + interest(l))} a month with it`
            : `${pounds(less)} a month less in interest`,
      },
    );
  if (r.done) N.early = w.t;
  if (r.ok) N.idle = patience - 12;
  return r.ok;
}

const doing = (w, me, S) => {
  const b = S.F.dates.find(d => d.what === 'bonds');
  return b
    ? `Putting by for the bonds due in ${say.when(w, b.t)}`
    : S.over < -5 && S.free < 500
      ? 'Looking for a way to make both ends meet'
      : w.econ.loans.some(l => l.to === US)
        ? 'Paying off what we owe'
        : 'Keeping the accounts';
};

/** @type {import('../../contracts').Departments.Entry} */
export default {
  name: 'Finance',
  clerks: 2.2,
  terms: TERMS,
  set: 'ask',
  // What falls due is paid without anybody's asking: the month sees to that. This is paying back before it is due
  sets: { repay: { set: 'run', upTo: 500 } },
  objects,
  decide(w, me) {
    const B = books(w);
    keepBooks(w, me, B);
    const S = stand(w, me, foresee(w, me, B), B),
      { month } = date(w);
    me.dept.doing = doing(w, me, S);
    if (short(w, me, S)) return;
    if (month === 2 && w.t > 2 && rates(w, me, S)) return;
    if (month === 8 && dues(w, me, S)) return;
    if ((month === 4 || month === 10) && anew(w, me)) return;
    if (month % 3 === 0 && forUse(w, me, S)) return;
    early(w, me, S);
  },
};
