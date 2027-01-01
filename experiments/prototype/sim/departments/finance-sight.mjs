// What the head of Finance expects of the years to come.
//   keepBooks(w, me)        once a month: writes down what this month was, in notes.past
//   ahead(w, notes, n)      the next n months as they are agreed today, without an opinion: the true figures
//   foresee(w, me)          the same as this head sees it -> Forecast, kept in notes.forecast and, once a year, in
//                           notes.foreseen
//   foreseen(w)             what was foreseen a year or two or three before, beside what came. For the page
//
// Forecast, as it stands in the save and as the page may draw it:
//   { t, by, months, now, rows, dates, low }
//   now     { cash, got, pays }: today, and true
//   rows    every third month: { t, cash, got, pays }, each [least, likely, most]. pounds, and pounds a month
//   dates   { t, what, amount, id? }: 'bonds' to be repaid, a 'loan' paid off, 'work' of ours paid for, an 'agreement'
//           that ends. Only what the head has noticed
//   low     { t, cash }: where the likely line is lowest
// It knows of what is agreed and of nothing else: nobody here can say what Works will want next spring.
//
// ABILITY: how far they look (12 to 36 months), how near the line is to the truth, how wide they have to make the
// range,
// and whether they remember that bonds fall due and what is still to be paid on a building. Today's figures are always
// true, and so is what stands in an agreement of a loan.
import { pow } from '../../core/sums.mjs';
import { clamp, sum } from '../money.mjs';
import { interest } from './finance-terms.mjs';
import { books } from './judge.mjs';

const US = 'administration',
  PAST = 37, // months of our own books
  YEARS = 8; // of forecasts that are kept
const mean = L => (L.length ? sum(L) / L.length : 0),
  middle = L => [...L].sort((a, b) => a - b)[Math.floor(L.length / 2)] ?? 0,
  whole = Math.round;

// got and gave in an ordinary way, without loans and building. laid: what was laid out beyond that, on building, land
// and
// aid, with the plots that were sold taken off it: what is left over when all else has been counted. lent: what was
// borrowed, less what was paid back before its time
export function keepBooks(w, { notes }, B = books(w)) {
  const E = w.econ,
    P = (notes.past ??= []),
    was = P.at(-1),
    now = {
      ...{ t: w.t, got: whole(E.lately?.got ?? B.income), gave: whole(B.outgo), cash: whole(B.cash) },
      ...{ owed: whole(B.owed), each: whole(sum(ours(w).map(l => (l.due ? 0 : l.each)))) },
      ...{ rate: E.rates, rates: whole(ratesIn(w)) },
    };
  if (was) {
    now.laid = whole(now.got - now.gave - sum(ours(w).map(interest)) + now.owed - was.owed - now.cash + was.cash);
    now.lent = now.owed - was.owed + was.each;
  }
  P.push(now);
  while (P.length > PAST) P.shift();
}
export const ratesIn = w =>
  sum(
    Object.entries(w.econ.flows)
      .filter(([k]) => k.endsWith('>' + US + '>rates'))
      .map(([, x]) => x),
  );
// A month of the last year
export const laidOut = (w, notes) =>
  Math.max(0, mean((notes.past || []).filter(p => p.laid != null && p.t > w.t - 12).map(p => p.laid)));
const ours = w => w.econ.loans.filter(l => l.to === US);

export function ahead(w, notes, n = 36, B = books(w)) {
  const E = w.econ,
    P = notes.past?.length ? notes.past : [{ t: w.t, got: E.lately?.got ?? B.income, gave: B.outgo }],
    late = P.slice(-3),
    old = P.filter(p => p.t <= w.t - 12).slice(-3),
    got0 = mean(late.map(p => p.got)),
    gave0 = middle(P.slice(-5).map(p => p.gave)),
    // It goes on as in the last year, and less and less so
    drift = old.length ? clamp((got0 - mean(old.map(p => p.got))) / 12, -0.004 * got0, 0.004 * got0) : 0,
    relief = k => sum(E.relief.filter(r => r.until <= w.t + k).map(r => (r.at || 0) * E.wage * 0.85)),
    L = ours(w).map(l => ({ id: l.id, left: l.left, rate: l.rate, each: l.each, back: l.back || 0, due: l.due })),
    lent = E.loans.filter(l => l.from === US && !l.late).map(l => ({ left: l.left, each: l.each })),
    sites = E.sites
      .filter(s => s.payer === US && !s.held)
      .map(s => {
        const c = s.work * E.wage * 1.05 + (s.other || 0) + (s.brick || 0) * (E.prices[s.place]?.brick ?? 0),
          months = clamp(Math.ceil(s.work / Math.max(1, s.at || s.pace || 8)), 1, 30);
        return { id: s.id, months, each: c / months, start: s.start || 0 };
      }),
    bargains = (w.trade?.bargains || [])
      .filter(b => b.state === 'running')
      .map(b => {
        const month = L => sum(L.filter(p => p.k === 'month').map(p => p.amount));
        return { id: b.id, until: b.until, net: month(b.ask) - month(b.give) };
      })
      .filter(b => b.net),
    rows = [],
    dates = [];
  for (let k = 1; k <= n; k++) {
    const t = w.t + k - 1; // the month that is then being played
    let loans = 0,
      once = 0,
      bonds = 0;
    for (const l of L) {
      if (l.left < 0.01) continue;
      const due = l.due != null && t >= l.due ? l.left : Math.min(l.back + l.each, l.left);
      if (l.due != null && t >= l.due) {
        bonds += due;
        dates.push({ t, what: 'bonds', amount: due, id: l.id });
        loans += interest(l);
      } else loans += interest(l) + due;
      l.back = 0;
      l.left -= due;
      if (l.left < 0.01 && l.due == null) dates.push({ t, what: 'loan', amount: due + interest(l), id: l.id });
    }
    for (const s of sites)
      if (k <= s.months) {
        once += s.each + (k === s.months ? s.start : 0);
        if (k === s.months) dates.push({ t, what: 'work', amount: s.each * s.months + s.start, id: s.id });
      }
    let side = 0;
    for (const b of bargains) {
      if (t < b.until) side += b.net;
      if (t === b.until) dates.push({ t, what: 'agreement', amount: Math.abs(b.net), id: b.id });
    }
    for (const l of lent) {
      const x = Math.min(l.each, l.left);
      l.left -= x;
      side += x;
    }
    rows.push({
      ...{ t: w.t + k, got: got0 + drift * 12 * (1 - pow(0.92, k)) + side, gave: gave0 - relief(k) },
      ...{ loans, once, bonds },
    });
  }
  return { cash: B.cash, got: got0, pays: gave0 + sum(ours(w).map(l => l.each + interest(l))), rows, dates };
}

export function foresee(w, me, B) {
  const months = 3 * Math.round(clamp(8 + 32 * me.able, 12, 36) / 3),
    A = ahead(w, me.notes, months, B),
    // Off by so much a year from now. The same for a year, until they go through the figures again
    off = (what, rosy, spread = 0.15) => me.guess('years:' + what, 1, { spread, rosy }) - 1,
    g = off('got', 1),
    p = off('gave', -1),
    c = off('building', -1, 0.4),
    // What a poor head forgets: judge.mjs has it the same
    left = me.able >= 0.6 ? 1 : 0.4 + me.able,
    sees = k => me.able >= 0.35 || k <= 9,
    lines = [];
  let cash = A.cash,
    wide = 0;
  A.rows.forEach((r, i) => {
    const k = i + 1,
      far = Math.min(1.6, k / 12),
      got = r.got * (1 + g * far),
      gave = r.gave * (1 + p * far) + r.loans,
      once = r.once * left * (1 + c) + (sees(k) ? r.bonds : 0),
      range = (0.02 + 0.2 * (1 - me.able)) * far;
    cash += got - gave - once;
    wide += 0.7 * range * (r.got + r.gave);
    lines.push({
      t: r.t,
      cash: [cash - wide, cash, cash + wide].map(whole),
      got: [got * (1 - range), got, got * (1 + range)].map(whole),
      pays: [gave * (1 - range) + once, gave + once, gave * (1 + range) + once].map(whole),
      over: got - gave, // a month, when nothing is built and no bonds are due
    });
  });
  const low = lines.reduce((a, b) => (b.cash[1] < a.cash[1] ? b : a)),
    F = {
      ...{ t: w.t, by: me.head?.id ?? null, months },
      now: { cash: whole(A.cash), got: whole(A.got), pays: whole(A.pays) },
      rows: lines.filter((_, i) => i % 3 === 2).map(({ over: _, ...r }) => r),
      dates: A.dates
        .filter(d => d.t - w.t < (sees(99) ? months : 9))
        .slice(0, 12)
        .map(d => ({ ...d, amount: whole(d.amount) })),
      low: { t: low.t, cash: low.cash[1] },
    };
  me.notes.forecast = F;
  const Y = (me.notes.foreseen ??= []);
  // What has come of the earlier ones. since: how much of it is owing to what was decided after they were made, which
  // nobody had foreseen: borrowing and paying back, building, other rates
  for (const f of Y)
    for (const r of f.rows)
      if (r.t === w.t) {
        r.came = whole(A.cash);
        r.since = whole(
          sum(
            me.notes.past
              .filter(p => p.t > f.t && p.lent != null)
              .map(p => p.lent - p.laid + (p.rate ? p.rates * (1 - f.rate / p.rate) : 0)),
          ),
        );
      }
  if (w.t % 12 === 0) {
    Y.push({ t: F.t, by: F.by, rate: w.econ.rates, rows: F.rows.map(r => ({ t: r.t, cash: r.cash })) });
    while (Y.length > YEARS) Y.shift();
  }
  return { ...F, lines, today: A.got - A.pays };
}

// [{ of, t, said: [least, likely, most], came, since }], oldest first: one, two and three years after it was said
export const foreseen = w =>
  (w.departments?.of.finance?.notes.foreseen || []).flatMap(f =>
    f.rows
      .filter(r => r.came != null && (r.t - f.t) % 12 === 0)
      .map(r => ({ of: f.t, t: r.t, said: r.cash, came: r.came, since: r.since })),
  );
