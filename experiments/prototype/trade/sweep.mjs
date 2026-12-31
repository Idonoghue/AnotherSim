// Is there free money in it? A greedy player who knows exactly how far every owner can be pushed signs that offer, and
// the real simulation plays it out.
//   node experiments/prototype/trade/sweep.mjs [seeds] [months] [only this kind]
import { load } from '../world/make.mjs';
import { start, month, allMoney } from '../sim/index.mjs';
import * as O from './offers.mjs';
import { loan, sum, firmsOf, party } from './books.mjs';
import { books, three, weigh, least } from './mind.mjs';
import { blocks } from './terms.mjs';
const seeds = +(process.argv[2] || 4),
  M = +(process.argv[3] || 24),
  only = process.argv[4],
  raw = JSON.stringify(await load(1)),
  opt = (w, id, side, k, more) => {
    const o = O.options(w, id, side).find(o => o.part.k === k && (!more || more(o.part)));
    return o && { ...o.part };
  };
// Each kind: build(w, id) -> [offer, side, part index, key, from (surely yes), to (surely no), step]: the slider the
// greedy player pushes
const F = (w, id, side, k, key, more) =>
  O.options(w, id, side)
    .find(o => o.part.k === k && (!more || more(o.part)))
    ?.fields.find(f => f.key === key);
const KINDS = {
  'buy all they make, cheap': (w, id) => {
    const p = opt(w, id, 'give', 'buy'),
      f = F(w, id, 'give', 'buy', 'price'),
      t = F(w, id, 'give', 'buy', 'tonnes');
    return p && [{ give: [{ ...p, tonnes: t.hi }], ask: [] }, 'give', 0, 'price', f.hi, f.lo, f.step];
  },
  'supply them, dear': (w, id) => {
    const p = opt(w, id, 'give', 'supply'),
      f = F(w, id, 'give', 'supply', 'price');
    return p && [{ give: [p], ask: [] }, 'give', 0, 'price', f.lo, f.hi, f.step];
  },
  'bear half for a share': (w, id) => {
    const p = opt(w, id, 'give', 'bear'),
      q = opt(w, id, 'ask', 'share');
    return p && q && [{ give: [{ ...p, share: 0.5 }], ask: [q] }, 'ask', 0, 'share', 0.05, 0.5, 0.05];
  },
  'bear all for money': (w, id) => {
    const p = opt(w, id, 'give', 'bear'),
      q = opt(w, id, 'ask', 'month'),
      f = F(w, id, 'ask', 'month', 'amount');
    return p && [{ give: [{ ...p, share: 1 }], ask: [q] }, 'ask', 0, 'amount', f.lo, f.hi, f.step];
  },
  'lend, dear': (w, id) => {
    const p = opt(w, id, 'give', 'lend');
    return p && [{ give: [p], ask: [] }, 'give', 0, 'rate', 0, 12, 0.25];
  },
  'borrow, cheap': (w, id) => {
    const p = opt(w, id, 'ask', 'lend');
    return p && [{ give: [], ask: [p] }, 'ask', 0, 'rate', 12, 0, 0.25];
  },
  'cash now, more later': (w, id) => {
    const p = opt(w, id, 'give', 'now'),
      q = opt(w, id, 'ask', 'month'),
      f = F(w, id, 'ask', 'month', 'amount');
    return p && [{ give: [p], ask: [q] }, 'ask', 0, 'amount', f.lo, f.hi, f.step];
  },
  'cash for later': (w, id) => {
    const p = opt(w, id, 'give', 'month'),
      q = opt(w, id, 'ask', 'now'),
      f = F(w, id, 'ask', 'now', 'amount');
    return p && q && [{ give: [p], ask: [q] }, 'ask', 0, 'amount', f.lo, f.hi, f.step];
  },
  'rates off for money now': (w, id) => {
    const p = opt(w, id, 'give', 'rates'),
      q = opt(w, id, 'ask', 'now'),
      f = F(w, id, 'ask', 'now', 'amount');
    return p && q && [{ give: [p], ask: [q] }, 'ask', 0, 'amount', f.lo, f.hi, f.step];
  },
  'hands for money': (w, id) => {
    const p = opt(w, id, 'give', 'month'),
      q = opt(w, id, 'ask', 'keep'),
      f = F(w, id, 'give', 'month', 'amount');
    return p && q && [{ give: [p], ask: [q] }, 'give', 0, 'amount', f.hi, f.lo, f.step];
  },
};
// Run one policy per copy of the region. Owners decide in the same month,
// then we actually settle their bargains together, including any defaults.
// No need to compose letters or search for counteroffers during the sweep.
const put = (B, x) => {
  const [o, side, i, key] = B,
    c = structuredClone(o);
  c[side][i][key] = x;
  return c;
};
const tally = {},
  all = {},
  push = (o, k, x) => (o[k] ??= []).push(x);
let asked = 0,
  worst = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const w = JSON.parse(raw);
  w.seed = seed;
  start(w);
  for (const t of [3, 24, 45, 66]) {
    while (w.t < t) month(w);
    const snapshot = JSON.stringify(w);
    for (const [kind, build] of Object.entries(KINDS)) {
      if (only && !kind.includes(only)) continue;
      const W = JSON.parse(snapshot),
        signed = [];
      for (const id of O.owners(W)) {
        const B = build(W, id);
        if (!B) continue;
        const [, , , , yes, no, step] = B,
          n = Math.round(Math.abs(no - yes) / step);
        const at = i => +(yes + Math.sign(no - yes) * i * step).toFixed(2);
        const offer = i => ({ to: id, months: M, ...put(B, at(i)) });
        const ledger = books(W, id),
          base = three(ledger, Math.max(6, M), []);
        const ok = i => {
          asked++;
          const o = offer(i);
          return O.able(W, o).ok && !blocks(W, o).length && weigh(W, o, ledger, base).worth >= least(W, o, ledger);
        };
        if (!ok(0)) {
          push(all, kind, 'never');
          continue;
        }
        let a = 0,
          b = n;
        if (ok(n)) {
          push(all, kind, 'always');
          a = n;
        } else {
          push(all, kind, 'some');
          while (b - a > 1) {
            const m = (a + b) >> 1;
            if (ok(m)) a = m;
            else b = m;
          }
        }
        const s = O.make(W, offer(a));
        if (!s.ok) throw Error(id + ' ' + s.why);
        signed.push(s.bargain);
      }
      if (!signed.length) continue;
      for (let k = 0; k < M; k++) {
        month(W);
        O.due(W, { mail: false });
        worst = Math.max(worst, Math.abs(allMoney(W)));
      }
      for (const b of signed) {
        const id = b.to,
          kindOf = firmsOf(w, id)[0]?.way || party(w, id).kind;
        const left = side => sum(b[side].filter(p => p.loan).map(p => loan(W, p.loan)?.left || 0));
        const net = b.paid.them - b.paid.us + left('give') - left('ask') + b.owed.them - b.owed.us;
        push(tally, kind, { net, kindOf, seed, t, state: b.state, said: b.said });
      }
    }
    console.error('Seed', seed, 'month', t, asked, 'offers tried');
  }
}
if (worst > 1e-5) throw Error('Money out by ' + worst);
console.log(`${asked} questions. Money never out by more than ${worst.toExponential(1)}.`);
for (const k in all) {
  const n = x => all[k].filter(y => y === x).length,
    T = (tally[k] || []).filter(x => !x.bad),
    N = T.map(x => x.net).sort((a, b) => a - b),
    q = p => Math.round(N[Math.floor(p * (N.length - 1))] ?? 0);
  console.log(
    `\n${k}: pushed to a limit ${n('some')}, yes to anything ${n('always')}, no to anything ${n('never')}. We come out: mean ${Math.round(sum(N) / (N.length || 1))}, worst ${q(0)}, tenth ${q(0.1)}, middle ${q(0.5)}, ninth ${q(0.9)}, best ${q(1)}. Ended: ${['kept', 'they broke', 'we broke', 'ended', 'running'].map(s => s + ' ' + T.filter(x => x.state === s).length).join(', ')}`,
  );
  const by = {};
  for (const x of T) push(by, x.kindOf, x.net);
  console.log(
    '   ' +
      Object.entries(by)
        .map(([k, v]) => `${k} ${Math.round(sum(v) / v.length)} (${v.length})`)
        .join(', '),
  );
  for (const x of [...T].sort((a, b) => b.net - a.net).slice(0, 2))
    console.log('   best:', Math.round(x.net), x.said, `[seed ${x.seed} t ${x.t} ${x.state}]`);
}
