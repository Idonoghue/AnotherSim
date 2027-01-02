// A project: several acts as one thing, with one quote, one signature and one line of what was done. Anybody may give
// it: a department, the player, a mod.
//   project { steps: [{ act, args }, ...], say? }
//     The steps are done in their order, by the acts there are, each with its own cost and refusals. If one of them
//     can't be done, none is: the quote says which, and why. A loan goes first, and the others reckon with its money.
//     '$1.0' for a plot is the first plot that step 1 lays out (counted from 0). What is to stand on it can't be begun
//     before its street is finished. It waits in w.departments.promised until then, and counts as spent.
//     say: what the whole is called: 'A boot works at Marrable, for forty hands'
//     change: { out, set }, what is to be otherwise than in `steps`: change.mjs. The quote has, besides, args: the
//     project as it is then, list: every step with what became of it, and same: only the loan is another
//   its quote: { cost, now, months, begins, raises (borrowed), rate, steps: [{ act, why, cost }], needs }
//   carryOn(w)     once a month: what has waited for its street is begun
import { acts, carry, quote } from '../../core/door.mjs';
import { drawnAs } from '../acts.mjs';
import { news, r2 } from '../money.mjs';
import { RAISES, REF, changed } from './change.mjs';
import { US, pounds } from './planning-look.mjs';
import { doubt } from './works-terms.mjs';

const no = why => ({ ok: false, why }),
  MOST = 40;

// Every step is asked about as if those before it were done: their money gone or come, their plots there, and the
// builders busy with them. Afterwards all is as it was
function reckon(w, steps) {
  const P = w.parties[US],
    E = w.econ,
    had = P.cash,
    sites = E.sites.length,
    lent = [],
    laid = [],
    out = [];
  const t = { cost: 0, now: 0, months: 0, begins: Infinity, raises: 0, rate: 0, needs: {}, doubt: 0, by: undefined };
  try {
    for (const [i, s] of steps.entries()) {
      const { plot } = s.args ?? {},
        ref = typeof plot === 'string' && REF.exec(plot);
      let wait = 0;
      if (ref) {
        const from = laid[ref[1]],
          p = from?.plots[ref[2]];
        if (!p) return no('There is no such plot in the plan');
        w.plots[plot] = { ...p, id: plot };
        delete w.plots[plot].rough;
        lent.push(plot);
        wait = from.months;
      }
      const q = quote(w, s.act, s.args);
      if (!q.ok) return no(q.why);
      if (s.act === 'layOut') laid[i] = { plots: drawnAs(w, s.args)?.plots ?? [], months: q.months };
      const pays = q.now ?? (q.months ? 0 : q.cost || 0);
      if (RAISES.has(s.act)) {
        t.raises += s.args.amount;
        t.rate = q.rate;
        P.cash += s.args.amount - (q['printing and brokers'] || 0);
      } else {
        t.doubt += (q.reckoned?.more ?? 0) * q.cost;
        t.by ??= q.reckoned?.by;
        t.cost += q.cost || 0;
        t.now += pays;
        P.cash -= pays;
      }
      const work = q.needs?.find(x => x.what === 'months of work')?.n;
      if (work)
        E.sites.push({
          ...{ id: '$' + i, kind: s.act === 'layOut' ? 'streets' : 'building', payer: US, plot, work, pace: work / 12 },
          ...{ place: w.plots[plot]?.place ?? s.args.place ?? w.roads[s.args.road]?.a, brick: 0, other: 0 },
        });
      // The months of a loan are its years
      if (q.months && !RAISES.has(s.act)) {
        t.months = Math.max(t.months, q.months + wait);
        t.begins = Math.min(t.begins, q.begins ?? 0);
      }
      for (const x of q.needs ?? []) t.needs[x.what] = (t.needs[x.what] || 0) + x.n;
      out.push({ act: s.act, why: q.why, cost: q.cost || 0 });
    }
  } finally {
    P.cash = had;
    E.sites.length = sites;
    for (const id of lent) delete w.plots[id];
  }
  return { ok: true, ...t, out };
}

function plan(w, { steps, say, change } = {}) {
  if (!Array.isArray(steps) || !steps.length) return no('Say what is to be done');
  if (steps.length > MOST) return no('That is more than one project can hold');
  if (steps.some(s => !s?.act || s.act === 'project')) return no('One project cannot hold another');
  if (change) {
    const c = changed(w, steps, change),
      args = { steps: c.steps, ...(c.same && say ? { say } : {}) };
    return { ...(c.no ? no(c.no) : { ...plan(w, args), args, same: c.same }), ...(c.list ? { list: c.list } : {}) };
  }
  const t = reckon(w, steps);
  if (!t.ok) return t;
  const more = t.cost ? t.doubt / t.cost : 0,
    what = say ?? t.out.find(s => !RAISES.has(s.act))?.why.split('. ')[0] ?? 'A loan';
  return {
    ok: true,
    ...{ cost: r2(t.cost), now: r2(t.now), months: t.months, begins: Number.isFinite(t.begins) ? t.begins : 0 },
    ...(t.raises ? { raises: t.raises, rate: t.rate } : {}),
    // Whose word the cost is, and how much more it may come to: as in the quote of each step
    ...(more > 0.01 ? { reckoned: { by: t.by, more: r2(more) } } : {}),
    ...{ say: what, steps: t.out, needs: Object.entries(t.needs).map(([what, n]) => ({ what, n })) },
    why: `${what}. About ${pounds(t.cost)} in all${t.raises ? `, ${pounds(t.raises)} of it borrowed` : ''}${t.months ? `, and ${t.months} months until all of it is done` : ''}${more > 0.01 ? `. ${doubt({ by: t.by, more })}` : ''}`,
    do: () => carryOut(w, steps, what, t.out),
  };
}

function carryOut(w, steps, say, out) {
  const made = {},
    done = [];
  for (const [i, s] of steps.entries()) {
    const args = { ...s.args },
      ref = typeof args.plot === 'string' && REF.exec(args.plot);
    if (ref) {
      args.plot = done[ref[1]]?.plots?.[ref[2]];
      const p = w.plots[args.plot];
      if (p?.rough) {
        p.held = true; // nobody else builds there meanwhile
        (w.departments.promised ??= []).push({ t: w.t, act: s.act, args, cost: out[i].cost, plot: p.id, say });
        continue;
      }
    }
    const r = carry(w, s.act, args);
    if (r?.ok === false) {
      if (!done.length) return r;
      // It was asked about a moment ago, so this is rare. What is done stays done
      made.undone = r.why;
      break;
    }
    done[i] = r;
    for (const k of ['loan', 'firm', 'site', 'plots', 'streets', 'rebake', 'bargain']) if (r?.[k]) made[k] ??= r[k];
  }
  return { ok: true, ...made };
}

acts({
  project: {
    dept: 'planning',
    quote(w, args) {
      const { do: go, ...q } = plan(w, args);
      return q;
    },
    does(w, args) {
      const { do: go, steps, ...q } = plan(w, args);
      return q.ok ? { ...q, ...go() } : q;
    },
  },
});

export function carryOn(w) {
  const D = w.departments;
  if (!D?.promised?.length) return;
  const left = [];
  for (const q of D.promised) {
    if (q.firm) {
      left.push(q); // a loan to a firm that is still building: planning-firms.mjs
      continue;
    }
    const p = w.plots[q.plot];
    if (!p || p.gone != null || p.building) continue;
    if (p.rough) {
      left.push(q);
      continue;
    }
    const r = carry(w, q.act, q.args);
    if (r?.ok === false) {
      // For want of money, as a rule. It is asked again for a year
      if (w.t - (q.since ??= w.t) < 12) left.push(q);
      else {
        delete p.held;
        news(w, `Nothing has come of what was to be built at ${w.places[p.place].name}. ${r.why}`, { place: p.place });
      }
    } else delete p.held;
  }
  if (left.length) D.promised = left;
  else delete D.promised;
}
