// Works decide how much to make, whether to borrow, build on or shut. Whoever owns something lives by it.
import { isLand, recipe, travels } from '../goods.mjs';
import { above, localOwner, pounds, season, shut, site } from '../index.mjs';
import { clamp, draw, free, lend, news, owed, pay, put, r2, sum } from '../money.mjs';
import { pinched, promised, temper } from '../owners.mjs';
import { spendAt } from './spend.mjs';

// ---- What a works does about its books. Read top to bottom: this is the order an owner tries things in
const edgeOf = f => f.got * f.yields - f.goods1 * (isLand(f.way) ? f.yields : 1) - f.wage1;
function plan(w, f) {
  // what is made one month is sold the next, so a month's worth in the yard is usual
  const r = recipe(w, f.way),
    last = f.books.at(-1),
    rows = f.books.slice(-3),
    sells = sum(rows.map(b => b.sold)) / rows.length,
    heap = (f.stock[r.out] || 0) / (sells + 0.02 * f.size),
    edge = edgeOf(f),
    where = { firm: f.id, place: f.place },
    costs = last.cost + 1,
    full = r.kind !== 'farm' && heap > 1.9;
  const E = w.econ,
    say = why => {
      if (!f.cutting && f.plan < 0.85) {
        f.cutting = w.t || 1;
        news(w, `${f.name} is making less. ${why}`, where);
      }
    };
  if (r.kind !== 'farm' && travels(r.out) !== 'light' && f.away < f.cost) {
    // it lives on orders from round here, and sees them come in. It makes enough to fill them and to have a month's
    // worth in the yard
    const all = sum(
        Object.values(w.firms)
          .filter(o => o.open && recipe(w, o.way).out === r.out && (travels(r.out) !== 'local' || o.place === f.place))
          .map(o => o.size),
      ),
      mine = ((travels(r.out) === 'local' ? E.used[f.place][r.out] || 0 : E.need[r.out] || 0) * f.size) / all;
    f.asked = f.asked == null ? mine : f.asked + (mine - f.asked) * 0.15;
    const aim = clamp((f.asked * (1.5 - (0.5 * (f.stock[r.out] || 0)) / (f.asked + 0.01))) / f.size, 0.03, 1),
      was = f.plan;
    if (edge > 0 || f.plan > aim) f.plan += clamp(aim - f.plan, -0.1, 0.06);
    else if (f.lean > 3) f.plan = Math.max(0.03, f.plan - 0.05);
    if (f.plan < was - 0.02) say(full ? 'It cannot sell what it has' : 'Fewer orders are coming in');
  } else if (edge > 0.04 * f.got && heap < 1.35) f.plan = Math.min(1, f.plan + 0.06);
  else if (full || edge < 0) {
    const slow = full
      ? 0.07
      : E.still || !(localOwner(f) && f.cash > costs * 3 && f.lean < 9)
        ? localOwner(f) || f.owner === 'administration'
          ? 0.05
          : 0.1
        : 0;
    f.plan = Math.max(0.1, f.plan - slow);
    if (slow) say(full ? 'It cannot sell what it has' : 'Each tonne costs more than it fetches');
  }
  if (f.plan > 0.97) f.cutting = 0;
}
function decide(w, f, X) {
  const E = w.econ,
    t = w.t,
    me = 'firm:' + f.id,
    r = recipe(w, f.way),
    where = { firm: f.id, place: f.place };
  if (!f.open) return;
  const last = f.books.at(-1),
    year = f.books.slice(-12),
    gain = sum(year.map(b => b.profit)),
    costs = last.cost + 1,
    edge = edgeOf(f);
  const short = f.hands * (f.hours || 1) < f.can * f.work * 0.93,
    tight = f.cash < costs * 1.3;
  f.lean = last.profit < 0 ? f.lean + 1 : Math.max(0, f.lean - 2);
  f.idle = f.hands < 1 ? (f.idle || 0) + 1 : 0;
  plan(w, f);
  if (!localOwner(f) && f.owner !== 'administration' && !f.keep && f.lean >= 8 && gain < 0 && !f.asking) {
    f.asking = t;
    news(
      w,
      `The owners of ${f.name}, Outside, are asking whether to close it. It has lost ${pounds(-sum(f.books.slice(-8).map(b => b.profit)))} in eight months`,
      where,
    );
  } else if (f.lean === 0) f.asking = 0;
  if (short && f.pay < 1.25 && edge > 0.08 * f.got) {
    f.pay = Math.min(1.25, f.pay + 0.02);
  } else if (!short && f.pay > (f.fair || 1.02)) f.pay -= 0.005;
  else if (f.pay < 1 && last.profit > 0 && f.lean === 0 && f.cash > costs * 2.5) {
    f.pay = Math.min(1, f.pay + 0.02);
    if (f.pay === 1) news(w, `${f.name} is paying full wages again`, where);
  }
  if (last.profit < 0 && f.cash < costs * 2.2 && pinched(w, f, costs)) {
    /* something short of cutting wages */
  } else if (last.profit < 0 && tight) {
    const ok = (k, n) => (f[k] ?? -99) < t - n;
    if (f.pay > 0.86 && ok('cutPay', 5)) {
      f.cutPay = t;
      f.pay = Math.max(0.85, f.pay - 0.07);
      news(
        w,
        `${f.name} has cut wages to ${Math.round(f.pay * 100)} per cent of the usual rate. It lost ${pounds(-last.profit)} last month`,
        where,
      );
    } else if (ok('borrowed', 10) && f.lean < 30) {
      const want = Math.min(costs * 3, f.plant * 0.4 - owed(w, me));
      f.borrowed = t;
      if (want > costs && gain > -0.12 * f.plant && free(w) > want) {
        lend(w, 'pool', me, want, r2(E.bank + 1.5), 60, 'a loan');
        news(w, `${f.name} has borrowed ${pounds(want)} from the savings bank`, where);
      } else if ((f.refused = t))
        news(
          w,
          `The savings bank will not lend to ${f.name}. ${gain <= -0.12 * f.plant ? 'It has lost too much this year' : free(w) <= want ? 'It has too little to lend' : 'It owes enough already'}`,
          where,
        );
    } else if (localOwner(f) && ok('ownMoney', 3) && w.parties[f.owner].cash > costs) {
      f.ownMoney = t;
      const x = pay(w, f.owner, me, Math.min(costs * 2, w.parties[f.owner].cash * 0.6), 'own money put in');
      news(w, `The owner of ${f.name} has put in ${pounds(x)} of their own`, where);
    } else if (f.plan > 0.3 && ok('laidOff', 2)) {
      f.laidOff = t;
      const n = f.hands;
      f.plan *= 0.75;
      news(
        w,
        `${f.name} is putting ${Math.max(1, Math.round(n * 0.25))} people off. It lost ${pounds(-last.profit)} last month and has ${pounds(f.cash)} left`,
        where,
      );
    }
  }
  const loans = E.loans.filter(l => l.to === me && l.late > 8);
  if (
    (f.cash < costs * 0.25 && last.profit < 0 && f.idle > 1) ||
    (f.cash < f.plant * 0.002 && f.lean > 3) ||
    loans.length ||
    (!f.keep &&
      f.owner !== 'administration' &&
      ((!localOwner(f) && f.lean > 14 && gain < -0.05 * f.plant) ||
        (f.plan <= 0.12 && f.lean > 12 && gain < -0.02 * f.plant)))
  )
    return shut(
      w,
      f,
      loans.length
        ? 'It could not pay its loans'
        : f.cash < costs * 0.5
          ? 'It had no money left'
          : `It had lost money for ${f.lean} months`,
    );
  if (season(w) === 2 && t > 2) {
    dearer(w, f);
    const keep = costs * 5 + promised(w, me);
    let spare = f.cash - keep;
    for (const [who, part] of Object.entries(f.partners || {}))
      if (spare > 0 && gain > 0) spare -= pay(w, me, who, Math.min(spare, gain * 0.55) * part, 'a share of the profit');
    if (spare > 0 && gain > 0) {
      const x = pay(
        w,
        me,
        localOwner(f) ? f.owner : f.owner === 'administration' ? 'administration' : 'outside',
        localOwner(f) || f.owner === 'administration'
          ? Math.min(spare, gain * (localOwner(f) ? 0.55 : 0.8))
          : spare * 0.9,
        'profit paid out',
      );
      f.paid = x;
    }
  }
  f.full =
    f.plan > 0.98 && f.hands > f.size * f.work * 0.95 && gain > 0.14 * f.plant && year.length > 11
      ? (f.full || 0) + 1
      : 0;
  if (
    (f.owner === 'administration' || f.owner === 'outside') &&
    r.kind !== 'farm' &&
    f.full > 10 &&
    f.cash > costs * 3 + f.plant * 0.1 &&
    !E.sites.some(s => s.firm === f.id)
  ) {
    const add = 0.15,
      cost = f.plant * add;
    pay(w, me, 'outside', cost * 0.5, 'machines');
    f.full = 0;
    site(w, {
      kind: 'grow',
      firm: f.id,
      payer: me,
      place: f.place,
      work: (cost * 0.35) / E.wage,
      brick: (cost * 0.15) / E.prices[f.place].brick,
      pace: 12,
      add,
      what: 'an extension',
    });
    news(w, `${f.name} is building on`, where);
  }
}
function owners(w, go, X, C, still) {
  // people who own things live here and spend here, or live Outside and don't
  const E = w.econ,
    live = {};
  for (const f of Object.values(w.firms))
    if (localOwner(f)) {
      live[f.owner] = f.place;
      if (f.open && isLand(f.way)) {
        const spare = still ? f.m.profit * 5 : f.cash - (f.m.wages + f.m.upkeep) * 3;
        if (spare > 0) {
          E.at[f.place].keepers += pay(w, 'firm:' + f.id, 'home:' + f.place, spare * 0.16, "the farmers' living");
          pay(w, 'firm:' + f.id, f.owner, spare * 0.04, 'put by from the farm');
        }
      }
    }
  const gotBy = {};
  for (const k in E.flows) {
    const id = k.split('>')[1];
    if (w.parties[id] && !/lent|loan|savings/.test(k)) gotBy[id] = (gotBy[id] || 0) + E.flows[k];
  }
  for (const p of Object.values(w.parties)) {
    if (p.kind === 'outside' || p.kind === 'administration' || p.kind === 'town') continue;
    const mine = Object.values(w.firms).filter(f => f.owner === p.id || f.id === p.id);
    if (mine.length && !mine.some(localOwner)) {
      pay(
        w,
        p.id,
        mine[0].open && mine[0].owner === p.id ? 'firm:' + mine[0].id : 'outside',
        p.cash,
        'rents from its houses',
      );
      continue;
    }
    const got = gotBy[p.id] || 0;
    const at = live[p.id] || E.main;
    p.inc = (p.inc ?? got) + (got - (p.inc ?? got)) * 0.15;
    const owes = E.pool.owes[p.id] || 0,
      T = temper(w, p.id),
      free1 = Math.max(0, p.cash - promised(w, p.id)),
      more = still ? 0 : Math.min(free1, owes * 0.0025 * (0.4 + 1.2 * T.restless) * (T.age > 65 ? 1.4 : 1));
    /* they live on the interest, some of them on more */ const x =
      Math.min(free1 * 0.5, p.inc * 0.6 + free1 * 0.004) + more;
    if (x > 0.5) spendAt(w, go, X, at, p.id, x);
    if (!still && owes > more) draw(w, p.id, more);
    if (p.id === 'landlords' && !still && season(w) === 11 && free1 + owes > 14000) {
      const y = (free1 + owes - 14000) * 0.3;
      draw(w, p.id, Math.max(0, y - p.cash));
      pay(w, p.id, 'outside', y, 'drawn by landlords who live elsewhere');
    }
    const float = (p.float ?? 3000) + promised(w, p.id);
    if (p.cash > float) put(w, p.id, (p.cash - float) * 0.15);
  }
  const P = E.pool,
    all = sum(Object.values(P.owes)),
    idle = P.cash - 0.2 * all;
  if (idle > 200) P.abroad += pay(w, 'pool', 'outside', idle * 0.3, 'savings lent Outside');
}
const dearer = (w, f) => {
  const x = above(w) - 0.04; // a few pence are grumbled at and paid
  if (x <= 0 || f.owner === 'administration' || isLand(f.way) || recipe(w, f.way).kind === 'dig' || f.keep) return;
  const part = Math.min(0.15, (localOwner(f) ? 0.14 : 0.3) * x),
    gone = f.plant * part;
  f.size = r2(f.size * (1 - part));
  f.plant -= gone;
  pay(w, 'outside', localOwner(f) ? f.owner : 'firm:' + f.id, gone * 0.4, 'machines sold');
  if (w.t - (f.toldRates ?? -99) > 30) {
    f.toldRates = w.t;
    news(
      w,
      `${f.name} is moving some of its machines to where the rates are lower. They are ${Math.round(w.econ.rates * 100)}p in the pound here, and about ${Math.round(w.econ.ratesThere * 100)}p in other towns`,
      { firm: f.id, place: f.place },
    );
  }
};

export default {
  writes: [
    'econ.at',
    'econ.flows',
    'econ.forSale',
    'econ.news',
    'econ.nextSite',
    'econ.owners',
    'econ.pool',
    'econ.sites',
    'firms',
    'parties',
  ],
  run(w, M) {
    const { still, firms, places: C, go } = M;
    for (const f of firms)
      if (!still) decide(w, f, M);
      else if (f.open) plan(w, f);
    owners(w, go, M, C, still);
  },
};
