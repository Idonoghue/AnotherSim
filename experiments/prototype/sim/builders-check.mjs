// Do the builders keep to their rule (builders.mjs)?   node experiments/prototype/sim/builders-check.mjs [seeds, as
// 1,2,3] [years]
// Nobody is at two jobs, the numbers add up, more work than builders takes longer, who came first is served first
// whoever it is, quotes come true, nothing is lost when a job stands still, an older game opens, and a road promised by
// contract can be kept.
//   years: only the table, ten years with nobody playing. sim/builders-check.mjs 1,2,3 years
import { load } from '../world/make.mjs';
import { start, month, allMoney, account } from './index.mjs';
import * as A from './acts.mjs';
import * as B from './builders.mjs';
import * as O from '../trade/offers.mjs';
import { roadBill } from '../trade/clauses.mjs';
import { sum, pay } from './money.mjs';
const US = 'administration',
  args = process.argv.slice(2),
  seeds = (args.find(a => /^[\d,]+$/.test(a)) || '1').split(',').map(Number),
  raw = JSON.stringify(await load(1));
let bad = 0;
const ok = (what, pass, more = '') => {
    console.log(pass ? 'ok   ' : 'FAIL ', what, more);
    if (!pass) bad++;
  },
  copy = w => JSON.parse(JSON.stringify(w)),
  purse = (w, x) => pay(w, 'outside', US, x, 'for the test');

if (args.includes('years')) {
  const T = {};
  for (const seed of seeds) {
    const w = start(Object.assign(JSON.parse(raw), { seed })),
      n = w.log.length,
      waits = new Map();
    let most = 0;
    for (let t = 0; t < 120; t++) {
      for (const [s, g] of B.allot(w))
        if (g.why === 'builders' && s.work === s.workAll) {
          waits.set(s.id, (waits.get(s.id) || 0) + 1);
          most = Math.max(most, waits.get(s.id));
        }
      month(w);
    }
    const h = w.econ.history.at(-1);
    T['seed ' + seed] = {
      people: h.people,
      homes: h.homes,
      'put up': w.log.slice(n).filter(e => e.type === 'built').length,
      wage: h.wage,
      shut: Object.values(w.firms).filter(f => !f.open && f.closed != null).length,
      'longest wait': most,
      builders: B.tally(w).all,
    };
  }
  console.table(T);
  process.exit();
}

for (const seed of seeds) {
  console.log('seed ' + seed);
  const base = JSON.stringify(start(Object.assign(JSON.parse(raw), { seed }))),
    fresh = () => JSON.parse(base),
    plots = (w, kit, place) =>
      Object.values(w.plots)
        .filter(
          p =>
            p.gone == null &&
            !p.building &&
            p.owner === US &&
            (!place || p.place === place) &&
            A.quote(w, 'build', { plot: p.id, kit }).ok,
        )
        .map(p => p.id);
  // 1. A busy player and a busy region, every month looked at
  const busy = (w, n, each) => {
    for (let t = 0; t < n; t++) {
      if (t === 1) purse(w, 20000);
      if (t % 7 === 1) for (const id of plots(w, 'cottage').slice(0, 2)) A.build(w, { plot: id, kit: 'cottage' });
      if (t === 9) A.road(w, { road: 'lowmere-gant', mode: 'road' });
      const M = w.econ.sites.filter(s => s.payer === US);
      if (t % 11 === 5 && M.length > 1) A.putFirst(w, { site: M.at(-1).id, before: M[0].id });
      if (t % 13 === 6 && M[0]) A.stopWork(w, { site: M[0].id });
      if (t % 13 === 9) for (const s of M) if (s.held) A.goOn(w, { site: s.id });
      each?.(w, t);
    }
    return w;
  };
  {
    let two = 0,
      over = 0,
      odd = 0,
      gone = 0,
      paid = 0;
    const w = busy(fresh(), 120, w => {
      const G = B.allot(w),
        H = B.heads(w),
        T = B.tally(w),
        at = {},
        was = new Map(w.econ.sites.map(s => [s, s.work]));
      for (const [s, g] of G) {
        for (const p in g.from) at[p] = (at[p] || 0) + g.from[p];
        if (g.men !== sum(Object.values(g.from)) || g.t > Math.min(s.work, s.pace) + 1e-9) odd++;
      }
      for (const p in at) if (at[p] > H[p]) two++;
      if (T.ours + T.others + T.free !== T.all || T.free < 0) odd++;
      month(w);
      for (const [s, n] of was) {
        if (Math.abs(n - s.work - s.at) > 1e-6 && s.work !== 0.02) gone++;
        if (s.at > G.get(s).t + 1e-6) over++;
      }
      if (Math.abs(allMoney(w)) > 1e-3) paid++;
    });
    ok('nobody is at two jobs in one month', !two);
    ok("ours, others' and free come to all there are", !odd);
    ok(
      'a job gets on by the work done at it, and no more is done than was allotted',
      !gone && !over,
      `${gone} ${over}`,
    );
    ok('no pound made or lost', !paid);
    const m = B.muster(fresh()),
      n = sum(Object.values(B.heads(w)));
    ok(
      'there are builders after ten years, and not a crowd of them',
      n > 10 && n < 120,
      `${Math.round(sum(Object.values(m).map(x => x.men)))} at first, then ${n}`,
    );
  }
  {
    const a = JSON.stringify(busy(fresh(), 60, month));
    ok('the same acts, the same region', a === JSON.stringify(busy(fresh(), 60, month)));
  }
  // 2. More jobs than builders take longer, and what was quoted comes true
  {
    const w = fresh();
    purse(w, 30000);
    for (let i = 0; i < 3; i++) month(w);
    const L = plots(w, 'cottage', 'marrable'),
      q0 = A.quote(w, 'build', { plot: L[0], kit: 'cottage' }),
      told = [];
    for (const id of L.slice(0, 14)) {
      const q = A.quote(w, 'build', { plot: id, kit: 'cottage' }),
        r = A.build(w, { plot: id, kit: 'cottage' });
      told.push({ id, site: r.site, months: q.months });
    }
    const t0 = w.t,
      last = told.at(-1);
    ok(
      'the fourteenth cottage takes longer than the first',
      last.months > q0.months + 3,
      `${q0.months} and ${last.months} months`,
    );
    ok(
      'and costs the same',
      Math.abs(A.quote(w, 'build', { plot: L[14] ?? L[0], kit: 'cottage' }).cost - q0.cost) < 1 || !L[14],
      '',
    );
    while (w.econ.sites.some(s => told.some(q => q.site === s.id)) && w.t < t0 + 90) {
      month(w);
      for (const q of told) if (!q.took && w.plots[q.id].building) q.took = w.t - t0;
    }
    ok(
      'each is done when the quote said, or a little sooner or later',
      told.every(q => Math.abs(q.took - q.months) <= 2 + q.months * 0.15),
      told.map(q => `${q.months}:${q.took}`).join(' '),
    );
  }
  // 3. First come, first served, whoever it is
  {
    const w = fresh();
    purse(w, 50000);
    for (let i = 0; i < 12 && !w.econ.sites.some(s => s.payer !== US && s.work > 5); i++) month(w);
    const when = w => {
        const o = B.ahead(w);
        return Object.fromEntries(w.econ.sites.filter(s => s.payer !== US).map(s => [s.id, o.get(s)?.done]));
      },
      a = when(w);
    const homes = new Set(w.econ.sites.map(s => s.place));
    for (const p of homes)
      for (const id of plots(w, 'terrace', p).slice(0, 2)) A.build(w, { plot: id, kit: 'terrace' });
    const b = when(w);
    ok(
      'work of ours agreed later keeps nobody waiting who was there first in the place',
      Object.entries(a).every(
        ([id, n]) => b[id] === n || w.econ.sites.find(s => s.id === id && B.heads(w)[s.place] < s.pace),
      ),
      `${Object.keys(a).length} jobs of others`,
    );
    const mine = w.econ.sites.filter(s => s.payer === US),
      later = { ...mine[0], id: 'x', payer: 'landlords' },
      twin = { ...mine[0], id: 'y' };
    ok(
      "a landlord's job in our place in the queue would be done on the same day",
      B.takes(w, later).months === B.takes(w, twin).months,
    );
  }
  {
    const w = fresh();
    purse(w, 5000);
    month(w);
    const id = plots(w, 'cottage', 'marrable')[0],
      r = A.build(w, { plot: id, kit: 'cottage' }),
      s = w.econ.sites.find(s => s.id === r.site),
      c = account(w, US).cash;
    pay(w, US, 'outside', c, 'for the test');
    ok('who cannot pay is passed over', B.allot(w).get(s).why === 'money' && !B.allot(w).get(s).men);
    purse(w, c);
    ok('until they can', B.allot(w).get(s).why !== 'money');
  }
  // 4. Standing still, and one before another
  {
    const w = fresh();
    purse(w, 9000);
    month(w);
    const L = plots(w, 'cottage', 'marrable'),
      r = A.build(w, { plot: L[0], kit: 'cottage' }),
      s = w.econ.sites.find(s => s.id === r.site);
    for (let i = 0; i < 12 && !(s.at > 0); i++) month(w);
    const was = JSON.stringify([s.work, s.brick, s.other, s.paid, s.workAll]);
    ok('it had begun', s.work < s.workAll && s.work > 0, `${Math.round(100 * (1 - s.work / s.workAll))}% done`);
    A.stopWork(w, { site: s.id });
    const G = B.allot(w).get(s);
    ok('stopped, it has no builders', !G.men && G.why === 'held');
    for (let i = 0; i < 5; i++) month(w);
    ok(
      'and nothing of it is lost or paid for',
      was === JSON.stringify([s.work, s.brick, s.other, s.paid, s.workAll]) && w.econ.sites.includes(s),
    );
    A.goOn(w, { site: s.id });
    ok('taken up again it goes to the end', w.econ.sites.at(-1) === s);
    let n = 0;
    while (w.econ.sites.includes(s) && n++ < 60) month(w);
    const b = w.buildings[w.plots[L[0]].building];
    ok(
      'and is finished for what a house costs',
      b && Math.abs(b.cost - r.cost) < r.cost * 0.06,
      `£${b?.cost}, quoted £${Math.round(r.cost)}`,
    );
    ok(
      "nobody can stop what isn't theirs",
      w.econ.sites.filter(s => s.payer !== US).every(s => !A.stopWork(w, { site: s.id }).ok) &&
        !A.stopWork(w, { site: 'none' }).ok,
    );
  }
  {
    const w = fresh();
    purse(w, 9000);
    month(w);
    const L = plots(w, 'cottage', 'marrable').slice(0, 5),
      ids = L.map(id => A.build(w, { plot: id, kit: 'cottage' }).site),
      others = w.econ.sites
        .map((s, i) => (s.payer === US ? null : s.id + i))
        .filter(Boolean)
        .join(),
      turns = w.econ.sites.map((s, i) => (s.payer === US ? i : -1)).filter(i => i >= 0);
    ok(
      'the last of ours can be put first',
      A.putFirst(w, { site: ids[4], before: ids[0] }).ok &&
        turns.map(i => w.econ.sites[i].id).join() === [ids[4], ids[0], ids[1], ids[2], ids[3]].join(),
    );
    ok(
      'and nobody else has lost his turn',
      others ===
        w.econ.sites
          .map((s, i) => (s.payer === US ? null : s.id + i))
          .filter(Boolean)
          .join(),
    );
  }
  // 5. A game from before there were builders
  {
    const w = fresh();
    purse(w, 5000);
    for (let i = 0; i < 9; i++) month(w);
    A.build(w, { plot: plots(w, 'cottage')[0], kit: 'cottage' });
    delete w.econ.builders;
    for (const s of w.econ.sites) if (s.kind === 'grow') delete s.workAll;
    const old = copy(w),
      seen = JSON.stringify(old);
    B.inHand(old);
    B.tally(old);
    const q = A.quote(old, 'road', { road: 'marrable-gant' });
    ok(
      'an older game can be read and quoted for without being changed',
      q.months > 0 && seen === JSON.stringify(old),
      `${B.tally(old).all} builders`,
    );
    for (let i = 0; i < 24; i++) month(old);
    ok(
      'and goes on',
      B.tally(old).all > 10 &&
        Object.values(old.econ.builders).every(t => Number.isFinite(t.men) && Number.isFinite(t.busy)),
    );
  }
  // 6. Roads promised. Every letter that asks for one is signed on its last day and the road ordered two months later:
  // with everybody else's work going on; with a row of houses of ours begun when the letter was signed, and another in
  // the month after, when we must at least have been told if it couldn't be done; and with five rows, more than a
  // year's work for the whole trade, but the road put before them
  {
    const w = fresh(),
      R = { "with other people's work": [], 'and two rows of houses of ours': [], 'and five, the road put first': [] };
    for (let t = 0; t < 120; t++) {
      month(w);
      O.due(w);
      for (const l of O.letters(w))
        if (l.kind === 'road' && w.t === l.until - 1)
          Object.values(R).forEach((L, k) => {
            const p = l.offer.give[0],
              W = copy(w);
            purse(W, 40000);
            const rows = n => {
              for (const id of plots(W, 'terrace').slice(0, n)) A.build(W, { plot: id, kit: 'terrace' });
            };
            rows([0, 1, 3][k]);
            const got = O.make(W, copy(l.offer));
            if (!got.ok) return;
            const due = got.bargain.give[0].due;
            for (let i = 0; i < 2; i++) {
              month(W);
              O.due(W);
              if (k === 2 || (k === 1 && !i)) rows(1);
            }
            const say = roadBill(W, p),
              r = A.road(W, { road: p.road, mode: p.mode }),
              first = W.econ.sites.find(s => s.payer === US);
            if (k === 2 && first.id !== r.site) A.putFirst(W, { site: r.site, before: first.id });
            let n = 0;
            while (r.ok && W.econ.sites.some(s => s.id === r.site) && n++ < 90) {
              month(W);
              O.due(W);
            }
            L.push({
              by: p.by,
              quoted: say?.months,
              took: n,
              spare: due - W.t,
              kept: W.trade.bargains.find(b => b.id === got.bargain.id).state !== 'we broke',
            });
          });
    }
    for (const [k, L] of Object.entries(R))
      ok(
        'a road promised can be kept, ordered two months after signing, ' +
          k +
          (k.startsWith('and') ? ', or we were told' : ''),
        L.length > 0 && L.every(r => r.kept || (k.startsWith('and') && r.quoted > r.spare + r.took)),
        L.map(r => `by ${r.by}: quoted ${r.quoted}, took ${r.took}, ${r.spare} over${r.kept ? '' : ' BROKEN'}`).join(
          '; ',
        ),
      );
  }
}
console.log(bad ? bad + ' FAILED' : 'all good');
process.exitCode = bad ? 1 : 0;
