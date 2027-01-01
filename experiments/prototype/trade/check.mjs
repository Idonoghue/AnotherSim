// Run with node experiments/prototype/trade/check.mjs
import assert from 'node:assert/strict';
import { load } from '../world/make.mjs';
import { start, month, allMoney, flows as money, shut } from '../sim/index.mjs';
import { pay, draw } from '../sim/money.mjs';
import { check as checkRecord } from '../record.mjs';
import { flows, without, edges } from './web.mjs';
import { nameOf, ownerOf, cash, US, loan, lastRow } from './books.mjs';
import * as O from './offers.mjs';
import { allGoods } from '../sim/goods.mjs';
import './web-panel.mjs';
import './offer-panel.mjs';

const raw = await load(1),
  region = start(structuredClone(raw));
const clone = w => JSON.parse(JSON.stringify(w));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} should equal ${b}`);
let months = 0,
  letters = 0,
  counters = 0;
function tick(w, hook = false) {
  let events;
  if (hook)
    month(w, {
      due: x => {
        events = O.due(x);
      },
    });
  else {
    month(w);
    events = O.due(w);
  }
  assert.deepEqual(O.due(w), []);
  assert.equal(w.trade.done, w.t);
  near(allMoney(w), 0);
  months++;
  for (const e of events)
    if (e.kind === 'letter') {
      const l = O.letters(w).find(x => x.id === e.letter);
      assert.ok(l && l.text && l.offer.to === l.to);
      letters++;
    }
  return events;
}
function make(w, o) {
  const a = O.make(w, o);
  assert.ok(a.ok, a.why);
  near(allMoney(w), 0);
  return a.bargain;
}
const gift = amount => ({ k: 'now', amount }),
  monthly = amount => ({ k: 'month', amount });
const offer = (to, give, ask, months = 6) => ({ to, give, ask, months });
const w = clone(region);
tick(w, true);
for (const where of [undefined, ...Object.keys(w.places)]) {
  const f = flows(w, where);
  assert.equal(Object.keys(f.goods).length, allGoods().length);
  for (const d of Object.values(f.goods)) {
    for (const key of ['price', 'made', 'used', 'stock', 'in', 'out', 'bill', 'earns'])
      assert.ok(Number.isFinite(d[key]) && d[key] >= 0, d.id + ' ' + key);
    assert.ok(d.idea.why && !/undefined|NaN/.test(d.idea.why), d.id);
    if (!where) {
      near(d.in, w.econ.brought[d.id] || 0);
      near(d.out, w.econ.sent[d.id] || 0);
    }
    assert.ok(Number.isFinite(without(f, d.id).hands));
  }
}
assert.ok(edges().some(([a, b]) => a === 'flax' && b === 'cloth'));
assert.ok(without(flows(w), 'flax').stops.includes('cloth'));
assert.ok(!without(flows(w), 'clay').stops.includes('brick')); // dug on site
const firstLetter = O.letters(w)[0];
assert.ok(firstLetter);
const mail = clone(w);
assert.ok(O.send(mail, firstLetter.offer).ok);
assert.ok(!O.letters(mail).some(l => l.id === firstLetter.id));
assert.equal(O.decline(w, firstLetter.id).state, 'declined');
const kinds = new Set(),
  answers = new Set();
for (const t of [1, 18, 42, 72, 105]) {
  while (w.t < t) tick(w);
  const other = clone(w);
  pay(other, US, 'outside', cash(other, US), 'test expense');
  for (const id of O.owners(w)) {
    const f = Object.values(w.firms).find(f => ownerOf(f) === id && f.open);
    kinds.add(f?.way || (id.startsWith('shops:') ? 'shops' : 'person'));
    const giftOffer = offer(id, [gift(100)], []),
      demand = offer(id, [], [gift(100)]);
    assert.equal(O.reckon(w, giftOffer).answer, 'yes', id);
    assert.notEqual(O.reckon(w, demand).answer, 'yes', id);
    for (const o of [giftOffer, demand, offer(id, [monthly(5)], [gift(25)])]) {
      const a = O.reckon(w, o),
        b = O.reckon(other, o);
      assert.equal(a.answer, b.answer);
      near(a.worth, b.worth);
      assert.deepEqual(a.terms, b.terms);
      answers.add(a.answer);
      assert.ok(a.says && !/NaN|undefined/.test(a.says), id);
      if (a.terms) {
        assert.equal(O.reckon(w, a.terms).answer, 'yes', nameOf(w, id));
        counters++;
      }
    }
  }
}
for (const k of ['linen mill', 'coal', 'foundry', 'brickworks', 'brewery', 'grain', 'person', 'shops'])
  assert.ok(kinds.has(k), k);
assert.equal(answers.size, 3);
assert.deepEqual(checkRecord(w), []);
// A direct payment and a promise from the owner must both be in sim's flows.
const payments = clone(region);
tick(payments);
const monthlyBack = make(payments, offer('averill', [gift(60)], [monthly(5)]));
for (let i = 1; i <= 6; i++) {
  tick(payments);
  near(monthlyBack.paid.them, 5 * i);
  assert.ok(money(payments, US).some(x => x.from === 'averill' && x.what === 'a bargain' && x.amount === 5));
}
// Changing what we ask for a plot cannot inflate the owner's valuation.
const priced = clone(region);
tick(priced);
const landOffer = offer('averill', [{ k: 'plots', place: 'holm', n: 1 }], []);
const before = O.reckon(priced, landOffer).worth;
for (const p of Object.values(priced.plots)) if (!p.building && p.place === 'holm') p.price = 1e8;
near(O.reckon(priced, landOffer).worth, before);
const a = clone(region);
tick(a);
const b = make(a, offer('averill', [monthly(20)], [gift(50)]));
near(b.paid.them, 50);
assert.ok(O.toBreak(a, b) >= 50);
const u = clone(a);
assert.ok(O.leave(u, b.id).ok);
assert.equal(u.trade.bargains[0].state, 'we broke');
near(allMoney(u), 0);
for (let i = 1; i <= 6; i++) {
  tick(a, i % 2 === 1);
  near(b.paid.us, 20 * i);
  assert.ok(money(a, US).some(x => x.what === 'a bargain' && x.amount === 20));
}
assert.equal(b.state, 'kept');
const c = clone(region);
tick(c);
const hands = lastRow(c.firms.pallister).hands;
const job = make(c, offer('pallister', [monthly(500)], [{ k: 'keep', hands }]));
assert.equal(c.firms.pallister.keep, hands);
const lease = make(c, offer('averill', [{ k: 'let', n: 1, place: 'holm' }], []));
const plot = c.plots[lease.give[0].ids[0]];
assert.equal(plot.lease.to, 'averill');
for (let i = 0; i < 6; i++) tick(c);
assert.ok(!plot.lease && !c.firms.pallister.keep);
assert.equal(job.state, 'kept');
const d = clone(region);
tick(d);
const lend = (amount, rate) => ({ k: 'lend', amount, rate });
const out = make(d, offer('averill', [gift(30), lend(120, 3)], []));
const into = make(d, offer('landlords', [gift(50)], [lend(240, 6)]));
for (let i = 0; i < 6; i++) tick(d);
near(out.paid.them, 120 + ((120 * 0.03) / 12) * 3.5);
near(into.paid.us, 50 + 240 + ((240 * 0.06) / 12) * 3.5);
assert.ok(!loan(d, out.give[1].loan));
const e = clone(region);
tick(e);
const contract = make(e, offer('pallister', [gift(5000), { k: 'bear', share: 0.5 }], [{ k: 'share', share: 0.25 }]));
let net = 5000;
for (let i = 0; i < 6; i++) {
  tick(e);
  const profit = lastRow(e.firms.pallister).profit;
  net -= profit * (profit < 0 ? 0.5 : 0.25);
  near(contract.paid.us - contract.paid.them, net);
}
assert.ok(!O.make(e, offer('pallister', [gift(-10)], [])).ok);
assert.ok(
  !O.make(
    e,
    offer(
      'pallister',
      [gift(50)],
      [
        { k: 'share', share: 0.4 },
        { k: 'share', share: 0.4 },
      ],
    ),
  ).ok,
);
// A liquidated loan must not turn up as repaid in the bargain.
const fail = clone(region);
tick(fail);
const doomed = make(fail, offer('broome', [gift(100), lend(100, 2)], []));
month(fail);
const pit = fail.firms.broome;
pay(fail, 'firm:broome', 'outside', pit.cash, 'final expenses');
shut(fail, pit, 'Closed for the test');
O.due(fail);
assert.equal(doomed.state, 'ended');
assert.ok(doomed.paid.them < 20 && doomed.log.some(e => e.kind === 'loss'));
near(allMoney(fail), 0);
// Withhold three instalments. Arrears plus the refund must never
// exceed the cash advanced on this otherwise losing bargain.
const late = clone(region);
tick(late);
const advance = make(late, offer('averill', [gift(30)], [monthly(1)], 24));
for (let i = 0; i < 3; i++) {
  month(late);
  draw(late, 'averill', cash(late, 'averill'));
  pay(late, 'averill', 'outside', late.parties.averill.cash, 'other creditors');
  O.due(late);
}
assert.equal(advance.state, 'they broke');
near(advance.owed.them + advance.paid.them, 30);
near(allMoney(late), 0);
console.log(
  `Trade passed. ${months} months, ${letters} letters, ${counters} signable counters. ${[...kinds].join(', ')}.`,
);
