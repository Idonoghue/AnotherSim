// Does Finance keep its word?   node sim/departments/finance-check.mjs
// The terms of today for a middling head, and what a better one and more clerks are worth; bonds, and loans settled
// anew; the forecast beside what came; projects that want a loan; and ten years of a daring head and a thrifty one.
import '../../fake.mjs';
import { act, acts, begin, quote } from '../../core/door.mjs';
import '../../kits/index.mjs';
import { load } from '../../world/make.mjs';
import { flows, month, start } from '../index.mjs';
import { owed, pay, sum } from '../money.mjs';
import './all.mjs';
import { foresee } from './finance-sight.mjs';
import { wouldRaise } from './finance.mjs';
import { handed, office, usual } from './index.mjs';

const US = 'administration';
let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
};
acts({ gift: { does: (w, { much }) => void pay(w, 'outside', US, much, 'a gift for a trial') } });
const copy = x => JSON.parse(JSON.stringify(x)),
  first = JSON.stringify(start(await load(1))),
  fresh = (able = 0.5, leans = {}) => {
    const w = JSON.parse(first);
    for (const d of Object.values(office(w).of)) Object.assign(d, { set: 'hand', sets: {} });
    begin(w);
    return sit(w, able, leans);
  },
  sit = (w, able, leans = {}) => {
    const h = w.departments.of.finance.head;
    h.able.finance = able;
    Object.assign(h.leans, leans);
    return w;
  },
  clerks = (w, k) => {
    w.departments.of.finance.staff = Math.round(usual(w, 'finance') * k);
    return w;
  },
  on = (w, n = 1, f) => {
    for (let i = 0; i < n; i++) month(w, { due: f });
    return w;
  },
  cash = w => w.parties[US].cash,
  missed = w => w.econ.marks.length,
  got = (w, what) =>
    sum(
      flows(w, US)
        .filter(f => f.to === US && f.what === what)
        .map(f => f.amount),
    );

console.log('Terms');
{
  // Heads learn a little every month, and here it has to be .5 to the last decimal
  const w = sit(on(fresh(), 3), 0.5),
    bare = copy(w);
  delete bare.departments;
  const asks = [300, 2000, 5000, 9000, 40000].flatMap(amount => [60, 240, 480].map(months => ({ amount, months })));
  // `quote` of a world without departments is that of the game before there were any (tools/golden.mjs, packs-check)
  ok(
    'a middling head and the usual clerks: the terms of a game without departments',
    asks.every(a => {
      const [x, y] = [quote(w, 'borrow', a), quote(bare, 'borrow', a)];
      return x.ok === y.ok && x.rate === y.rate && x.why.startsWith(y.why);
    }),
  );
  const at = able => quote(sit(copy(w), able), 'borrow', { amount: 2000 });
  ok(
    'an able head pays less, a poor one more',
    at(0.9).rate < at(0.5).rate - 0.5 && at(0.15).rate > at(0.5).rate + 0.5,
  );
  ok('and the quote says so', /think well of/.test(at(0.9).why) && /not being sure/.test(at(0.15).why), at(0.15).why);
  ok(
    'what the rate is made of adds up to it',
    [0.2, 0.5, 0.9].every(a => Math.abs(sum(at(a).dear.map(p => p.adds)) - at(a).rate) < 0.1),
    at(0.2)
      .dear.map(p => `${p.says} ${p.adds}`)
      .join('; '),
  );
  const big = { amount: 40000 },
    no = quote(w, 'borrow', big),
    L = no.limits,
    more = copy(w);
  more.departments.of.finance.staff += L.clerks;
  ok('the ceiling says what would move it', !no.ok && /more clerks? could look after £/.test(no.why), no.why);
  ok('and that is so', Math.abs(quote(more, 'borrow', big).limits.room - L.room - L.more) < 60);
  ok(
    'half the clerks, a lower ceiling; twice as many, a higher one',
    quote(clerks(copy(w), 0.5), 'borrow', big).limits.room < L.room &&
      quote(clerks(copy(w), 2), 'borrow', big).limits.room > L.room,
  );
  const rates = k => got(on(clerks(copy(w), k)), 'rates');
  ok(
    'fewer clerks get in less of the rates, more a little more',
    rates(0.5) < rates(1) * 0.95 && rates(2) > rates(1) && rates(2) < rates(1) * 1.1,
    [0.5, 1, 2].map(k => Math.round(rates(k))).join(', '),
  );
}

console.log('Bonds');
{
  const w = on(fresh(), 2),
    loan = quote(w, 'borrow', { amount: 40000, months: 240 }),
    most = quote(w, 'bond', { amount: 90000, months: 240 }),
    had = cash(w);
  ok('far more can be had than on a loan', most.limits.room > 1.7 * loan.limits.room, most.why);
  const q = quote(w, 'bond', { amount: 8000, months: 36 }),
    r = act(w, 'bond', { amount: 8000, months: 36 }),
    parts = () => w.econ.loans.filter(l => l.bond === r.bond);
  ok(
    'taken up here and Outside, less the printing',
    Math.abs(cash(w) - had - 8000 + q['printing and brokers']) < 0.01,
    q.why,
  );
  ok(
    'which is two lenders and one issue',
    parts().length === 2 && parts().every(l => l.whole === 8000 && l.due === w.t + 36),
  );
  on(w, 12);
  ok('nothing is paid back for years', Math.abs(sum(parts().map(l => l.left)) - 8000) < 0.01);
  ok('and nobody takes it earlier', !quote(w, 'repay', { loan: r.bond }).ok, quote(w, 'repay', { loan: r.bond }).why);
  const poor = copy(w);
  on(w, 24);
  ok('until its month', parts().length === 2);
  on(w);
  ok('and then all of it', !parts().length && !missed(w) && w.econ.news.some(n => /repaid its bonds/.test(n.text)));
  begin(poor);
  poor.parties.outside.cash += cash(poor) - 2500;
  poor.parties[US].cash = 2500;
  on(poor, 25);
  ok(
    'if the money is not there it is a payment missed, and is still owed',
    missed(poor) === 1 &&
      poor.econ.loans.some(l => l.bond && l.late) &&
      poor.econ.news.some(n => /could not repay/.test(n.text)),
  );
  ok(
    'and nobody takes up new ones',
    !quote(poor, 'bond', { amount: 3000 }).ok,
    quote(poor, 'bond', { amount: 3000 }).why,
  );
}

console.log('Loans settled anew');
{
  const w = on(fresh(), 2);
  w.econ.bank = 2.6;
  const ask = (able, marks = 0, args = {}) => {
    const v = sit(copy(w), able);
    v.econ.marks = Array.from({ length: marks }, (_, i) => i);
    return quote(v, 'renegotiate', { loan: 'l1', ...args });
  };
  ok('an able head gets more', ask(0.9).rate < ask(0.6).rate - 0.1, ask(0.9).why);
  ok('payments that were missed are remembered', (ask(0.7, 5).rate ?? 9) > ask(0.7).rate, ask(0.7, 5).why);
  w.econ.bank = 5;
  ok('not while money is dear', !ask(0.9).ok, ask(0.9).why);
  act(w, 'borrow', { amount: 2500, months: 60 });
  const l = w.econ.loans.at(-1).id,
    time = { loan: l, months: 90 },
    q = quote(w, 'renegotiate', time);
  ok(
    'more time takes less a month and costs interest',
    q['a month then'] < q['a month now'] && q.rate > w.econ.loans.at(-1).rate,
    q.why,
  );
  ok('but not without end', !quote(w, 'renegotiate', { loan: l, months: 400 }).ok);
  act(w, 'renegotiate', time);
  ok('and not twice in two years', !quote(w, 'renegotiate', time).ok, quote(w, 'renegotiate', time).why);
}

console.log('The forecast');
{
  const w = on(fresh(), 14),
    heads = able =>
      Array.from({ length: 40 }, (_, i) => {
        const me = { ...handed(w, 'finance'), able, head: { id: 'h' + i } };
        me.notes = copy(me.notes);
        me.guess = (what, truth, o = {}) => handed(sit(copied(i), able), 'finance').guess(what, truth, o);
        return foresee(w, me);
      }),
    seen = {},
    copied = i => (seen[i] ??= Object.assign(Object.create(w), { departments: named(i) })),
    named = i => {
      const D = copy(w.departments);
      D.of.finance.head.id = 'h' + i;
      return D;
    },
    F = Object.fromEntries([0.15, 0.5, 0.9].map(a => [a, heads(a)])),
    row = (f, t) => f.rows.find(r => r.t === t).cash,
    there = w.t;
  ok(
    'today is true, whoever looks',
    [...F[0.15], ...F[0.9]].every(f => f.now.cash === Math.round(cash(w))),
  );
  ok('a poor head sees a year ahead, an able one three', F[0.15][0].months <= 15 && F[0.9][0].months === 36);
  on(w, 12);
  const mean = L => sum(L) / L.length,
    off = a => mean(F[a].map(f => Math.abs(row(f, there + 12)[1] - cash(w)))),
    wide = a => mean(F[a].map(f => row(f, there + 12)[2] - row(f, there + 12)[0])),
    within = a => mean(F[a].map(f => +(row(f, there + 12)[0] <= cash(w) && cash(w) <= row(f, there + 12)[2])));
  ok(
    'an able head is nearer to what comes',
    off(0.9) < off(0.5) && off(0.5) < off(0.15),
    [0.9, 0.5, 0.15].map(a => Math.round(off(a))).join(', '),
  );
  ok(
    'and has a narrower range',
    wide(0.9) < wide(0.5) && wide(0.5) < wide(0.15),
    [0.9, 0.5, 0.15].map(a => Math.round(wide(a))).join(', '),
  );
  ok(
    'that it mostly falls into',
    [0.9, 0.5, 0.15].every(a => within(a) > 0.6),
    [0.9, 0.5, 0.15].map(within).join(', '),
  );
  act(w, 'bond', { amount: 5000, months: 36 });
  on(w, 6);
  const sees = able => handed(sit(w, able), 'finance');
  ok(
    'an able head has the day of the bonds before them',
    foresee(w, sees(0.9)).dates.some(d => d.what === 'bonds'),
  );
  ok('a poor one not yet', !foresee(w, sees(0.15)).dates.some(d => d.what === 'bonds'));
}

console.log('Projects');
{
  const w = on(fresh(0.9), 3),
    asks = { key: 'mill', cost: 14000, brings: 125, after: 10, amount: 7000 },
    by = (leans, o) => wouldRaise(sit(w, 0.9, leans), { ...asks, ...o }),
    was = JSON.stringify(w.econ);
  const bold = by({ daring: 0.9 }),
    careful = by({ daring: -0.9 });
  ok(
    'a daring head puts their name to it, a thrifty one does not',
    bold.ok && !careful.ok,
    `${bold.says}. ${careful.says}`,
  );
  ok('and says how the money is best had', quote(w, bold.step.act, bold.step.args).ok, JSON.stringify(bold.step));
  ok(
    'nobody pays for what brings nothing',
    !by({ daring: 0.9 }, { brings: 0 }).ok,
    by({ daring: 0.9 }, { brings: 0 }).says,
  );
  ok('and nobody lends without end', by({ daring: 0.9 }, { amount: 90000, cost: 90000 }).why === 'lenders');
  ok('asking changes nothing', JSON.stringify(w.econ) === was);
}

console.log('Ten years');
{
  // Somebody else who spends: they build as long as there is something in hand
  const builds = w => {
      if (w.t % 5 || cash(w) < 1500) return;
      const p = Object.values(w.plots).find(
        p => p.gone == null && !p.building && p.owner === US && quote(w, 'build', { plot: p.id, kit: 'terrace' }).ok,
      );
      if (p) act(w, 'build', { plot: p.id, kit: 'terrace' }, 'dept:planning');
    },
    years = (able, leans) => {
      const w = fresh(able, leans);
      w.departments.of.finance.set = 'run';
      let least = Infinity;
      for (let t = 0; t < 120; t++) {
        on(w, 1, builds);
        least = Math.min(least, cash(w));
      }
      // What is owed, less what is in hand to pay it with
      return { w, least, debt: Math.round(owed(w, US) - cash(w)), done: w.departments.done };
    },
    bold = years(0.6, { daring: 0.9 }),
    thrifty = years(0.6, { daring: -0.9 }),
    hand = on(fresh(0.9), 24, builds);
  if (process.argv.includes('say'))
    for (const x of [bold, thrifty]) for (const d of x.done) console.log(d.t, d.act, JSON.stringify(d.args), d.why);
  ok('by hand nothing is done', !hand.departments.done.some(d => d.dept === 'finance'));
  ok(
    'neither misses a payment',
    !missed(bold.w) && !missed(thrifty.w),
    `least in hand ${[bold, thrifty].map(x => Math.round(x.least))}`,
  );
  ok('the thrifty one owes far less at the end', thrifty.debt < 0.8 * bold.debt, `${thrifty.debt}, ${bold.debt}`);
  ok(
    'every deed has its reason',
    [...bold.done, ...thrifty.done].every(d => d.why.length > 20 && d.expects),
  );
}
console.log(bad ? `${bad} wrong` : 'all good');
process.exit(bad ? 1 : 0);
