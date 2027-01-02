// What a region is like, and what the Administration there takes over, read from its world: for the start page. Nothing
// here is written down beforehand, and nothing is drawn.
//   facts(w) -> {
//     date, people, idle: { rate, says, n },
//     places:    [{ id, name, people, rate, says, n }]      the largest first. rate: the part of those who want paid
//                                                           work and have none, as the town's own sheet has it
//     employers: [{ id, name, at, place, hands, shut }]     the largest first. at: where, in words; place: the id, if
//     it
//                                                           is one place
//     goods:     { rows: [{ id, name, in, out, much }], in, out }     pounds a month over the edge of the region, at
//     the
//                                                           price Outside. much: the same in tons
//     money:     { cash, owed, loans, rates: '7s 5d', in: [[what, pounds]], out: [[what, pounds]], got, gave, left,
//     closed }
//     gangs, men, roads: [{ id, name, wear, state }], owns: [[how many, what]]
//   }
// closed: a month has been closed, and these are its figures. On the first day no money has moved yet, and they are
// reckoned (monthly() in sim/departments/judge.mjs). test-start.mjs holds them against the first month as it is played.
import { totals } from '../../record.mjs';
import { G } from '../../core/game.mjs';
import { name as goodName } from '../../trade/goods.mjs';
import { worn } from '../cabinet/send.mjs';
import { books, monthly } from '../cabinet/read.mjs';
import { TABS, percent, state } from '../figures/read.mjs';
import { US, kitName, shillings, when } from '../words.mjs';
import { amount } from '../units.mjs';
const sum = L => L.reduce((a, b) => a + b, 0),
  big = (a, b) => b.hands - a.hands;

// ---- Places, and who employs the people there. The rows are those of the town's own sheet (page/figures/read.mjs)
function work(w) {
  const E = w.econ,
    firms = [],
    every = { shops: 0, farms: 0, carters: 0, relief: 0, rest: 0 },
    places = Object.values(w.places).map(p => {
      const T = TABS.work(w, p.id),
        a = E.at[p.id] ?? {};
      for (const r of T.bars.rows) {
        const f = w.firms[r.id];
        if (!f) every[r.id] += r.v;
        else if (G.land[f.way]) every.farms += r.v;
        else firms.push({ id: r.id, name: r.name, at: p.name, place: p.id, hands: r.v, shut: !f.open });
      }
      return {
        ...{ id: p.id, name: p.name, people: totals(w, p.id).people },
        ...{ rate: a.want ? (a.idle || 0) / a.want : 0, says: T.figures[0].value, n: Math.round(a.idle || 0) },
      };
    }),
    all = Object.entries({
      shops: 'Shops and inns',
      farms: 'Farms',
      rest: 'Public and building work',
      carters: 'Carters',
      relief: 'Relief work',
    })
      .filter(([k]) => every[k] > 0)
      .map(([id, name]) => ({ id, name, at: 'All places', place: null, hands: every[id], shut: false })),
    at = Object.keys(w.places).map(p => E.at[p] ?? {}),
    idle = sum(at.map(a => a.idle || 0)),
    rate = idle / Math.max(1, sum(at.map(a => a.want || 0)));
  return {
    places: places.sort((a, b) => b.people - a.people),
    employers: [...firms, ...all].sort(big),
    idle: { rate, says: percent(rate), n: Math.round(idle) },
  };
}

// ---- What goes over the edge of the region in a month, both ways, at one price: the one that is paid Outside. What
// carriage adds or takes away isn't in it
function goods(w) {
  const E = w.econ,
    worth = (g, q) => (q || 0) * (E.world?.[g] ?? 0),
    rows = [...new Set([...Object.keys(E.sent ?? {}), ...Object.keys(E.brought ?? {})])]
      .map(g => {
        const [o, i] = [E.sent?.[g] ?? 0, E.brought?.[g] ?? 0];
        return {
          ...{ id: g, name: goodName(g), in: worth(g, i), out: worth(g, o) },
          much:
            [o > 0.05 && amount(g, o), i > 0.05 && amount(g, i)].filter(Boolean).join(' out, ') +
            (o > 0.05 && i > 0.05 ? ' in' : ''),
        };
      })
      .filter(q => q.in + q.out >= 1)
      // What goes out first, and of both the largest first
      .sort((a, b) => (b.out > b.in) - (a.out > a.in) || b.in + b.out - a.in - a.out);
  return { rows, in: sum(rows.map(q => q.in)), out: sum(rows.map(q => q.out)) };
}

// ---- What comes in and goes out in a month
function account(w) {
  const B = books(w),
    M = monthly(w),
    some = L =>
      L.filter(q => q[1] >= 0.5)
        .map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v])
        .sort((a, b) => b[1] - a[1]),
    [I, O] = [some(M.in), some(M.out)],
    [got, gave] = [I, O].map(L => sum(L.map(q => q[1])));
  return {
    ...{ cash: B.cash, owed: B.owed, rates: shillings(w.econ.rates || 0), closed: M.closed },
    loans: w.econ.loans.filter(l => l.to === US).sort((a, b) => b.left - a.left),
    ...{ in: I, out: B.service >= 0.5 ? [...O, ['Loans', B.service]] : O },
    ...{ got, gave: gave + B.service, left: got - gave - B.service },
  };
}

// ---- What is ours
const MANY = { church: 'churches', market: 'market places' };
function owned(w) {
  const of = {},
    add = (k, n = 1) => (of[k] = (of[k] ?? 0) + n);
  let plots = 0;
  for (const p of Object.values(w.plots)) if (p.gone == null && !p.building && p.owner === US) plots++;
  for (const b of Object.values(w.buildings))
    if (b.gone == null && b.owner === US) b.homes > 0 && b.use === 'home' ? add('homes', b.homes) : add(b.kit);
  const acres = sum(
      Object.values(w.fields)
        .filter(f => f.gone == null && f.owner === US)
        .map(f => f.ha * 2.471),
    ),
    called = (k, n) => {
      const one = k === 'homes' ? 'home' : kitName(k).toLowerCase();
      return n === 1 ? one : (MANY[k] ?? (k === 'homes' ? k : one + 's'));
    };
  return [
    ...(plots ? [[plots, plots === 1 ? 'free building plot' : 'free building plots']] : []),
    ...(acres >= 1 ? [[Math.round(acres), 'acres of farmland']] : []),
    ...Object.entries(of)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => [n, called(k, n)]),
  ];
}

export function facts(w) {
  return {
    ...{ date: when(w.t), people: totals(w).people, ...work(w), goods: goods(w), money: account(w) },
    ...{ gangs: w.econ.gangs?.length ?? 0, men: sum((w.econ.gangs ?? []).map(g => g.men)), owns: owned(w) },
    roads: worn(w).roads.map(r => ({ id: r.id, name: r.name, wear: r.wear, state: state(r.wear) })),
  };
}
