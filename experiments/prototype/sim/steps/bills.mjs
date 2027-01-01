// Repairs, rates, interest, our own people, and the wear of the roads.
import * as R from '../../record.mjs';
import { manned } from '../departments/staff-clerks.mjs';
import { isLand } from '../goods.mjs';
import { RV, landRent, pounds, rough } from '../index.mjs';
import { come, rut, upkeep } from '../gangs.mjs';
import { marketDay } from '../market.mjs';
import { clamp, nameOf, news, pay, r2, sum, tell } from '../money.mjs';
import { mended, mends, streets, wears } from '../renewal.mjs';

// Tells when a road gets bad or good again, with what it does to a load, and hands its wear to the stretches of it
// inside the towns, which the picture is drawn from
function rutted(w, l, D) {
  const was = l.told || 0,
    now = l.wear > 0.8 ? 2 : l.wear > 0.55 ? 1 : l.wear < 0.45 ? 0 : was,
    name = `The road from ${w.places[l.a].name} to ${w.places[l.b].name}`;
  if (now !== was) {
    l.told = now;
    news(
      w,
      now > was
        ? `${name} is ${now === 2 ? 'mud' : 'badly rutted'}. A load costs ${rough(l).toFixed(1)} times what it would on a sound one`
        : now
          ? `${name} is no longer mud, but it is still rutted`
          : `${name} has been put right`,
      { road: l.id, place: l.a },
    );
  }
  const street = Math.round(10 * clamp(l.wear + 0.2)) / 10;
  for (const id in w.streets) {
    const s = w.streets[id];
    if (s.road === l.id && s.surface === l.surface && Math.abs((s.wear ?? 0.5) - street) >= 0.1) s.wear = street;
  }
}
// A lender's monthly bill. What isn't paid is still owed: missed interest is added to the debt, and missed repayments
// fall due next time. Of bonds only the interest is paid, until the month in which the whole of them is due.
export function collect(w, l) {
  const E = w.econ,
    bill = (l.left * l.rate) / 1200,
    ripe = l.due != null && w.t >= l.due,
    due = ripe ? l.left : Math.min((l.back || 0) + l.each, l.left),
    x = pay(w, l.to, l.from, bill, 'interest'),
    k = pay(w, l.to, l.from, due, 'loan repaid'),
    about = { who: l.to, ...(l.to.startsWith('firm:') ? { firm: l.to.slice(5) } : {}) };
  l.left += bill - x - k;
  l.back = due - k;
  if (l.to.startsWith('firm:')) w.firms[l.to.slice(5)].m.interest += x;
  if (ripe && (l.left < 0.01 || w.t === l.due)) {
    const rest = sum(E.loans.filter(o => o.bond === l.bond && o.due <= w.t).map(o => o.left));
    if (l.left >= 0.01 || rest < 0.01)
      tell(
        w,
        'bonds ' + l.bond,
        () =>
          l.left >= 0.01
            ? `The bonds of ${R.date(w, l.since).year} fell due, and the Administration could not repay them`
            : `The Administration has repaid its bonds of ${R.date(w, l.since).year}, ${pounds(l.whole)} in all`,
        about,
      );
  }
  if (x + k < (bill + due) * 0.98) {
    if (l.to === 'administration' && E.marks.at(-1) !== w.t) E.marks.push(w.t);
    if (!l.late++)
      tell(w, `missed ${l.to} ${l.from}`, () => `${nameOf(w, l.to)} missed a payment to ${nameOf(w, l.from)}`, about);
    if (l.to === 'administration' && l.late >= 6 && !l.court) {
      l.court = true;
      news(
        w,
        `${l.from === 'outside' ? 'Lenders Outside have' : 'The savings bank has'} gone to court over ${l.late} missed payments. They are now paid out of the rates before anybody else`,
        about,
      );
    }
  } else {
    l.late = 0;
    if (l.court) {
      l.court = false;
      news(w, 'The Administration has caught up with its lenders, and the court has let go of the rates', about);
    }
  }
}
// Three in ten come to the office and pay without being called on. The others are called on by whoever is paid and at
// work, and the more clerks Finance has the better: calls is 1 with as many as usual (departments/finance-terms.mjs)
export const paidUp = (E, calls) => 0.3 + 0.7 * E.crew.staff * calls;
// Clerks, water men, teachers and road men. Half of those who aren't paid are gone the next month, and half stay on in
// hope; what the others did stops. New ones come slowly, slower to somebody known not to pay. E.crew is the part of
// each at work, E.marks the months somebody went unpaid, us or a lender, and people remember those for five years.
// Where there are departments the clerks are counted one by one (departments/staff-clerks.mjs). Then E.crew.staff is 1,
// and how few there are is in `calls` alone
function crewed(w, X, all) {
  const E = w.econ,
    t = w.t,
    WHAT = {
      staff: ['Hardly anybody is left to collect the rates or the market dues', 'There are collectors enough again'],
      water: ['Nobody is looking after the pumps', 'The pumps are looked after again'],
      schools: ['The schools have shut, because the teachers were not paid', 'The schools are open again'],
      roads: ['Nobody is mending the roads', 'The road men are back at work'],
    };
  let missed = false;
  for (const k in E.crew) {
    const [bill, unpaid] = X.crew?.[k] || [0, 0],
      got = bill > 0.01 ? 1 - unpaid / bill : 1,
      short = got < 0.97;
    if (short) missed = true;
    let here; // of the men wanted, how many there are
    if (k === 'staff' && w.departments) {
      here = manned(w, { got, all });
      E.crew.staff = 1;
    } else
      here = E.crew[k] = short
        ? E.crew[k] * (0.5 + 0.5 * got)
        : Math.min(1, E.crew[k] + 0.1 / (1 + 0.12 * E.marks.length));
    const told = (E.crewTold ??= {})[k];
    if (here < 0.4 && !told) {
      E.crewTold[k] = t || 1;
      news(w, WHAT[k][0], { who: 'administration' });
      schoolhouse(w, k, true);
    } else if (here > 0.8 && told) {
      E.crewTold[k] = 0;
      news(w, WHAT[k][1], { who: 'administration' });
      schoolhouse(w, k, false);
    }
  }
  E.marks = E.marks.filter(m => m > t - 60);
  if (missed && !E.still && E.marks.at(-1) !== t) E.marks.push(t);
}
const schoolhouse = (w, k, shut) => {
  if (k === 'schools')
    for (const b of R.buildingsIn(w))
      if (b.kit === 'school') R.alter(w, b.id, { shut }, shut ? 'the teachers were not paid' : 'the teachers are back');
};

export default {
  writes: [
    'buildings',
    'departments',
    'econ.at',
    'econ.broke',
    'econ.budget',
    'econ.crew',
    'econ.crewTold',
    'econ.done',
    'econ.flows',
    'econ.gangs',
    'econ.loans',
    'econ.market',
    'econ.marks',
    'econ.news',
    'econ.nextGang',
    'econ.pool',
    'econ.relief',
    'econ.roadsNeed',
    'econ.surfacing',
    'econ.toldBroke',
    'firms',
    'log',
    'parties',
    'roads',
    'streets',
  ],
  run(w, M) {
    const E = w.econ,
      t = w.t,
      { still, firms, all, places: C, ways: D, land, calls, craft } = M,
      B = E.budget,
      adm = 'administration';
    for (const f of firms) {
      const me = 'firm:' + f.id;
      if (f.open) {
        f.m.upkeep += pay(w, me, 'outside', (f.plant * 0.012) / 12, 'parts and repairs');
        const off = f.free && t - f.since < f.free ? 0 : 1; // promised to whoever was asked to come
        f.m.rates = pay(w, me, adm, ((f.plant * RV) / 12) * E.rates * paidUp(E, calls) * off, 'rates');
        if (isLand(f.way) && land[f.place])
          for (const [o, ha] of Object.entries(land[f.place].of))
            if (o !== f.owner) f.m.upkeep += pay(w, me, o, (ha * landRent(w, f.way)) / 12, 'rent for land');
      }
    }
    crewed(w, M, all);
    if (!still) come(w);
    E.done = r2(
      sum(Object.entries(E.crew).map(([k, c]) => c * (k === 'schools' ? B.schools * all : B[k]))) /
        Math.max(1, B.staff + B.water + B.roads + B.schools * all),
    );
    pay(w, 'outside', adm, all * 0.012 * E.crew.schools * clamp(B.schools / 0.021, 0, 1), 'school grant');
    /* paid for children who were taught */ pay(
      w,
      adm,
      'outside',
      (M.stone ?? B.roads * 0.2 * E.crew.roads) + B.schools * 0.15 * all * E.crew.schools,
      'stone and books',
    );
    marketDay(w, { D, land, C, paid: paidUp(E, calls) });
    for (const l of [...E.loans]) if (!l.court) collect(w, l);
    E.loans = E.loans.filter(l => l.left > 0.01);
    {
      const P = E.pool;
      if (P.abroad > 0) pay(w, 'outside', 'pool', (P.abroad * (E.bank - 0.5)) / 1200, 'interest');
      for (const k in P.owes) P.owes[k] *= 1 + Math.max(0, E.bank - 1.2) / 1200;
    }
    if (E.unpaid) {
      if (!E.broke) {
        E.broke = t || 1;
        if (t - (E.toldBroke ?? -99) > 11) {
          E.toldBroke = t;
          news(w, 'The Administration cannot pay everybody it employs. Those who got nothing are leaving', {
            who: adm,
          });
        }
      }
    } else E.broke = 0;
    const care = still ? null : upkeep(w, craft);
    for (const l of Object.values(w.roads))
      if (l.mode !== 'rail') {
        const back = care ? (l.wear || 0) * care.road(l.id) : mends(w, l, { craft });
        l.wear = clamp((l.wear || 0) + wears(w, l) - back);
        mended(w, l, back, still);
        if (!still) rutted(w, l, D);
      }
    if (care) {
      streets(w, care.streets);
      rut(w);
    }
    for (const r of E.relief)
      if (r.at > 0) {
        const near = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === r.place || l.b === r.place));
        // Without a gang to lead them they get half as much done
        const led = !care || care.relief(r.place) ? 1 : 0.5;
        for (const l of near) l.wear = clamp(l.wear - (0.012 * r.at * led) / near.length / l.km);
      }
    E.relief = E.relief.filter(r => r.until > t + 1);
  },
};
