// The agreement that comes with a letter: numbered clauses, one for each part of the offer, made from the offer itself.
// page/paper/contract.mjs draws it.
//   heading(w, o, { ours }) -> { title, opening }     clause(w, o, side, part) -> [text, { f }, text ...]     figure(w,
//   o, part, f, v) -> the figure in its place
//   note(w, o, side, part) -> { text, bad } what it comes to, pencilled under the clause by our clerk while it can
//   still be altered, or null
//   term(w, o, { all, running, loan }) -> [text, { f: 'months' }, text]: what ends, by the numbers of the clauses
//   closing(w, o, { ours }) -> { theirs: [name, for whom], us: [name, for whom] }
//   manner(w, o, { ours }) -> 'firm' a works' printed form, 'law' a solicitor's sheet, 'plain' a farmer's or a
//   tradesman's own, 'ours' the Administration's form
// Every clause answers three questions: what is done, how much, and by when. What it doesn't know (what a road costs
// us, what half of a loss would have been) is in the note. No figure stands in the text, and every sentence reads with
// any figure in its place.
// The manner changes who speaks and how he binds himself, not what is said: shall, will, or our own form's "to".
import { nameOf, party, lastRow, price as costs, now as today, ground, US as OURS } from './books.mjs';
import { low, many } from './goods.mjs';
import { person } from './letters.mjs';
import { about, roadWork, first, figure } from './terms.mjs';
import { picks } from './mind.mjs';
import { quote } from '../sim/acts.mjs';
import { worksWorth } from '../sim/owners.mjs';
import { unit } from '../page/units.mjs';
import { firmName, sterling } from '../page/words.mjs';
const LAW = new Set(['landlords', 'averill']),
  WORKS = { 'linen mill': 'Mill', coal: 'Colliery', foundry: 'Foundry', brewery: 'Brewery', brickworks: 'Kiln' },
  cap = s => s[0].toUpperCase() + s.slice(1);

export const manner = (w, o, { ours } = {}) =>
  ours ? 'ours' : LAW.has(o.to) ? 'law' : party(w, o.to)?.kind === 'company' ? 'firm' : 'plain';
export { figure, goesOn, runs } from './terms.mjs';

// ---- Who is meant ----
const works = (w, o) => o.firm && w.firms[o.firm],
  place = (w, id) => w.places[id].name,
  isFarm = (w, o) => party(w, o.to)?.kind === 'farm',
  shops = o => o.to.startsWith('shops:'),
  several = (w, o) => isFarm(w, o) || shops(o);
const full = (w, o) => {
  const n = nameOf(w, o.to);
  return o.to === 'broome'
    ? 'the Owners of Broome Colliery'
    : o.to === 'landlords'
      ? 'the Private Landlords'
      : several(w, o)
        ? 'the ' + n
        : `${party(w, o.to)?.kind === 'company' ? 'Messrs' : 'Mr'} ${n}`;
};
export const short = (w, o) =>
  o.to === 'landlords'
    ? 'the Landlords'
    : isFarm(w, o)
      ? 'the Farms'
      : shops(o)
        ? 'the Shopkeepers'
        : works(w, o) && party(w, o.to)?.kind === 'company'
          ? 'the ' + (WORKS[works(w, o).way] || 'Works')
          : `Mr ${nameOf(w, o.to)}`;

// ---- The clauses. A binds the Administration, B the other side ----
const a = { f: 'amount' },
  r = { f: 'rate' },
  s = { f: 'share' },
  t = { f: 'tonnes' },
  c = { f: 'price' },
  h = { f: 'hands' },
  n = { f: 'n' },
  by = { f: 'by' };
const FORM = {
  give: {
    now: x => [`${x.A} pay ${x.b} `, a, ' on signing.'],
    month: x => [`${x.A} pay ${x.b} `, a, ' a month.'],
    lend: x => [`${x.A} lend ${x.b} `, a, ' at ', r, ', to be paid back monthly.'],
    buy: x => [`${x.A} buy `, t, ` of ${x.bs} ${x.good} a month at a fixed `, c, ` a ${x.unit}.`],
    supply: x => [`${x.A} supply ${x.b} with `, t, ` of ${x.good} a month at a fixed `, c, ` a ${x.unit}.`],
    bear: x => [`${x.A} pay ${x.b} `, s, ` of ${x.its} loss in any month, and ${x.see} ${x.its} books.`],
    rates: x => [`${x.A} take `, s, ` off ${x.bs} rates.`],
    road: x => [`${x.A} turn ${x.road.from} into ${x.road.into}, finished within `, by, ' of signing.'],
    plots: x => [`${x.A} hand over to ${x.b}, for good, `, n, ` building ${x.plots} at ${x.at}.`],
    let: x => [`${x.A} let ${x.b} use `, n, ` building ${x.plots} at ${x.at}, free of rent.`],
    works: x => [`${x.A} hand over ${x.works} to ${x.b} on signing, with its machines and money.`],
  },
  ask: {
    now: x => [`${x.B} pay the Administration `, a, ' on signing.'],
    month: x => [`${x.B} pay the Administration `, a, ' a month.'],
    lend: x => [`${x.B} lend the Administration `, a, ' at ', r, ', to be paid back monthly.'],
    share: x => [
      `${x.B} pay the Administration `,
      s,
      ` of ${x.its} profit in any month${x.open ? '' : `, and show ${x.its} books`}.`,
    ],
    keep: x => [`${x.B} employ at least `, h, ` ${x.hands}.`],
    plots: x => [`${x.B} hand over to the Administration, for good, `, n, ` building ${x.plots} at ${x.at}.`],
    let: x => [`${x.B} let the Administration use `, n, ` building ${x.plots} at ${x.at}, free of rent.`],
  },
};
const VERB = { firm: 'shall', law: 'shall', plain: 'will', ours: 'to' },
  of = s => (/s$/.test(s) ? s + "'" : s + "'s"),
  join = L =>
    L.reduce(
      (o, x) => (typeof x === 'string' && typeof o.at(-1) === 'string' ? (o[o.length - 1] += x) : o.push(x), o),
      [],
    );
function terms(w, o, p, m) {
  const we = several(w, o),
    I = m === 'plain',
    b = I ? (we ? 'us' : 'me') : short(w, o),
    its = I ? (we ? 'our' : 'my') : we || o.to === 'landlords' ? 'their' : /^the /.test(b) ? 'its' : 'his',
    v = VERB[m];
  return {
    b,
    its,
    bs: I ? its : of(b),
    A: `The Administration ${v}`,
    B: `${I ? (we ? 'We' : 'I') : cap(b)} ${v}`,
    see: m === 'ours' ? 'to see' : 'may see',
    good: p.good && low(p.good),
    unit: p.good && unit(p.good),
    at: p.place && place(w, p.place),
    plots: p.n === 1 ? 'plot' : 'plots',
    hands: p.hands === 1 ? 'hand' : 'hands',
    road: p.k === 'road' && roadWork(w, p),
    works: p.works && firmName(w.firms[p.works]),
    open: o.give?.some(q => q.k === 'bear'),
  };
}
export const clause = (w, o, side, p, opts) => {
  const m = manner(w, o, opts || { ours: o.ours });
  return join(FORM[side][p.k](terms(w, o, p, m)));
};

// ---- What a clause comes to ----
export const roughly = x =>
  '£' +
  (x >= 1000
    ? Math.round(x / 50) * 50
    : x >= 200
      ? Math.round(x / 10) * 10
      : Math.max(1, Math.round(x))
  ).toLocaleString('en-GB'); // as Garside rounds it, so that they never disagree
// The work on a road, by the reckoning that will send the bill. Asked as if our purse were full: a quote we can't begin
// upon has no figures in it
export function roadBill(w, p) {
  const q = quote({ ...w, parties: { ...w.parties, [OURS]: { ...w.parties[OURS], cash: 1e9 } } }, 'road', {
    road: p.road,
    mode: p.mode,
  });
  return q.cost ? { cost: q.cost, months: q.months, begins: q.begins } : null;
} // months counts the time until builders are free, begins
// By when a road could be promised, in months: the work itself, the builders' other work and half as long again for it,
// half a year to sign and begin in, and a round date
const dates = new WeakMap();
export function roadBy(w, p) {
  const at = w.econ.flows,
    k = [p.road, p.mode, w.log.length, w.econ.sites.length].join();
  let m = dates.get(at);
  if (!m) dates.set(at, (m = {}));
  return (m[k] ??= (q => Math.max(12, Math.ceil(((q?.months || 12) + (q?.begins || 0) / 2 + 6) / 6) * 6))(
    roadBill(w, p),
  ));
} // only a memory: what is paid is a new list each month
export function note(w, o, side, p) {
  const f = about(w, o),
    row = f && f.open !== false && lastRow(f),
    us = side === 'give',
    say = (text, bad) => ({ text, ...(bad ? { bad } : {}) }),
    sum = x => (x < 5 ? sterling(Math.max(1, Math.round(x * 20)) / 20) : roughly(x)),
    land = () => picks(w, o.to, side, p).reduce((s, x) => s + ground(w, x), 0);
  switch (p.k) {
    case 'month':
      return say(`${figure(w, o, p, 'amount', p.amount * o.months)} in all.`);
    case 'lend':
      return say(`${us ? 'Back to us' : 'From us'}, about ${sum(first(p.amount, p.rate, o.months))} a month at first.`);
    case 'buy':
      return row
        ? say(
            `${many(p.good) ? 'They sell' : 'It sells'} at ${figure(w, o, p, 'price', today(w, f).p)} now. The gain or loss is ours.`,
          )
        : null; // what we take we sell again at the price of the day
    case 'supply':
      return row
        ? say(`We pay ${figure(w, o, p, 'price', costs(w, p.good, f.place))} for it now. The gain or loss is ours.`)
        : null;
    case 'bear':
      return row
        ? say(row.profit < -0.5 ? `Last month: ${sum(-row.profit * p.share)}.` : 'Last month: nothing.')
        : null;
    case 'share':
      return row ? say(row.profit > 0.5 ? `Last month: ${sum(row.profit * p.share)}.` : 'Last month: nothing.') : null;
    case 'rates':
      return row?.rates ? say(`About ${sum(row.rates * p.share)} a month to us.`) : null;
    case 'keep':
      return row ? say(`${Math.round(row.hands)} now.`) : null;
    case 'road': {
      const q = roadBill(w, p);
      return q && say(`About ${roughly(q.cost)} and ${q.months} months' work.`, q.months > p.by);
    }
    case 'plots':
      return say(`Worth about ${sum(land())}.`);
    case 'works':
      return say(`Worth about ${sum(worksWorth(w.firms[p.works]))}.`);
  }
  return null;
}

// What ends, and when. running, loan: the numbers of the clauses that go on until then; all: there are no others. An
// agreement of which nothing goes on has no such clause
const listed = L =>
  L.length > 2 && L.at(-1) - L[0] === L.length - 1
    ? `${L[0]} to ${L.at(-1)}`
    : L.length < 2
      ? L.join('')
      : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`;
export function term(w, o, { all = true, running = [1], loan = [], ...opts } = {}) {
  const v = VERB[manner(w, o, 'ours' in opts ? opts : { ours: o.ours })],
    M = { f: 'months' };
  if (!running.length) return [`The loan ${v} be paid off within `, M, ' of signing.'];
  return [
    `${all && !loan.length ? 'This agreement' : `Clause${running.length > 1 ? 's' : ''} ${listed(running)}`} ${v} end${loan.length ? `, and the loan ${v === 'to' ? 'to ' : ''}be paid off,` : ''} `,
    M,
    ' from signing.',
  ];
}
export function heading(w, o, { ours } = {}) {
  const who = manner(w, o, { ours }) === 'plain' ? (several(w, o) ? 'us' : 'me') : full(w, o),
    A = 'the Administration';
  return { title: 'Agreement', opening: ours ? `between ${A} and ${who}` : `between ${who} and ${A}` };
}
export function closing(w, o, { ours } = {}) {
  const m = manner(w, o, { ours }),
    [name, ...rest] = person(w, o.to).split(', ');
  return {
    theirs: [
      name,
      rest.length ? cap(rest.at(-1)) : m === 'plain' || m === 'law' ? '' : `For ${full(w, o).replace(/, .*/, '')}`,
    ],
    us: ['', 'For the Administration'],
  };
}
