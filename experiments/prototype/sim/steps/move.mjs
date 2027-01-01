// People come and go, shops open and shut, and empty houses fall down.
import * as R from '../../record.mjs';
import { KM, MONTHS, WANT, above, letIn, lit, livingAt, money, reached, season } from '../index.mjs';
import { clamp, count, news, pay, r2, sum, tell, unit } from '../money.mjs';
import { NEW_KEEPER } from '../renewal.mjs';

const shutShop = (w, b, why) => {
  if (b.homes && b.people) R.alter(w, b.id, { shut: true }, why);
  else {
    R.alter(w, b.id, { shut: true, empty: 0.1 }, why);
    b.vacated = w.t;
  }
};
// Rent and rates against what comes into a home. Over a sixth, and some families share a house, or go to a cheaper
// place from which they can still walk to work. Well under, and lodgers take a home of their own
function crowd(w, C, D, p, pick) {
  const E = w.econ,
    a = E.at[p],
    c = C[p],
    cost = (E.rent[p] * (1 + E.rates)) / Math.max(1, a.inc / Math.max(1, c.lived)),
    homes = c.list.filter(b => b.people > 0),
    sound = b => (b.state.ruin || 0) < 2,
    one = b => Math.max(1, Math.round(b.people / Math.max(1, letIn(b))));
  const leave = (b, k, why) => {
      b.people -= k;
      if (!b.people) {
        R.alter(w, b.id, { empty: 0.1 }, why);
        b.vacated = w.t;
      }
    },
    enter = (b, k) => {
      const was = b.people;
      b.people += k;
      if (!was) {
        R.alter(w, b.id, { empty: 0, vac: false }, 'a family moved in');
        delete b.vacated;
      }
    };
  a.share = r2(cost);
  a.press =
    (a.press || 0) +
    c.lived * 0.012 * clamp((cost - 1 / 6) / 0.05, 0, 3) -
    c.lived * 0.006 * clamp((1 / 7 - cost) / 0.04, 0, 1);
  a.press = clamp(a.press, -6, 12);
  let n = 0;
  for (let g = 0; a.press >= 1 && g < 12; g++) {
    a.press--;
    const from = pick(
      homes.filter(b => b.people && !(b.use !== 'home' && lit(b))),
      p,
      'share',
      g,
    );
    if (!from) break;
    const k = one(from),
      near = Object.keys(w.places)
        .filter(q => q !== p && D[p][q].km <= KM && E.rent[q] < E.rent[p] * 0.85)
        .sort((x, y) => E.rent[x] - E.rent[y])[0],
      away =
        near &&
        pick(
          C[near].list.filter(b => !b.people && sound(b)),
          p,
          'cheaper',
          g,
        ),
      to =
        away ||
        pick(
          homes.filter(b => b !== from && b.people && b.people + k <= b.homes * 10 && b.people < b.homes * 7),
          p,
          'with',
          g,
        );
    if (!to) break;
    leave(from, k, away ? 'the family has gone somewhere cheaper' : 'the family has moved in with another');
    enter(to, k);
    if (away) {
      c.people -= k;
      C[near].people += k;
    }
    n++;
  }
  for (let g = 0; a.press <= -1 && g < 6; g++) {
    a.press++;
    const from = homes.filter(b => b.people >= b.homes * 7)[0],
      to = pick(
        c.list.filter(b => !b.people && sound(b)),
        p,
        'own',
        g,
      );
    if (!from || !to) break;
    const k = Math.min(5, Math.floor(from.people / 2));
    leave(from, k, '');
    enter(to, k);
  }
  if (n) {
    a.doubled = (a.doubled || 0) + n;
    if (a.doubled >= 6 && w.t - (a.toldDouble ?? -99) >= 6) {
      news(
        w,
        `${count(a.doubled)} families in ${w.places[p].name} have given up their homes to share or to live somewhere cheaper. Rent and rates take ${Math.round(cost * 100)} per cent of what comes in`,
        { place: p },
      );
      a.toldDouble = w.t;
      a.doubled = 0;
    }
  }
}
function moving(w, C, D) {
  // people without work leave; people come when there is work and somewhere to live
  const E = w.econ,
    t = w.t,
    pick = (list, ...k) => list[Math.floor(unit(w, t, ...k) * list.length)];
  for (const p in w.places) {
    const a = E.at[p],
      c = C[p],
      idle = Math.max(0, a.idle - 0.05 * a.want),
      poor = a.cash < a.inc * 0.6 ? 1.8 : 1;
    const here = livingAt(w, p),
      gap = E.elsewhere / here - 1,
      noSchool = 1 - E.crew.schools,
      steep = clamp(above(w) / 0.25, -0.6, 2),
      road = reached(w, p),
      off =
        c.people *
        (0.004 * clamp((gap - 0.02) / 0.1, 0, 2.5) +
          0.0025 * Math.max(0, steep) +
          0.003 * noSchool +
          0.002 * (1 - E.crew.water) +
          0.0012 * Math.max(0, -road)) *
        (a.room ? 0.85 : 1) *
        (1 - 0.3 * Math.max(0, road));
    /* somebody is always on the edge of going. Families with children go where there is a school, and anybody goes
     * where there is water */
    let n = (idle / WANT) * 0.055 * poor + off;
    a.gap = r2(gap);
    if (gap > 0.12 && !a.toldGap) {
      a.toldGap = t || 1;
      news(
        w,
        `People with work are leaving ${w.places[p].name}. After rent, rates and the price of goods, a month's pay is worth ${money(here)} there and ${money(E.elsewhere)} elsewhere`,
        { place: p },
      );
    } else if (gap < 0.07) a.toldGap = 0;
    a.gone = 0;
    a.came = 0;
    a.drift += c.people * 0.0008 - n;
    let guard = 0;
    while (a.drift < -4 && c.people > 0 && guard++ < 400) {
      const b =
        pick(
          c.list.filter(b => b.people > 0 && !(b.use !== 'home' && lit(b))),
          p,
          'go',
          guard,
        ) ||
        pick(
          c.list.filter(b => b.people > 0),
          p,
          'go',
          guard,
        );
      if (!b) break;
      /* a family with a shop that pays stays */ const k = Math.min(
        b.people,
        Math.max(1, Math.round(b.people / Math.max(1, letIn(b)))),
      );
      b.people -= k;
      c.people -= k;
      a.drift += k;
      a.gone += k;
      if (!b.people) {
        R.alter(w, b.id, { empty: 0.1 }, 'the family left to look for work');
        b.vacated = t;
      }
    }
    let room = sum(c.list.map(b => ((b.state.ruin || 0) > 1 ? 0 : Math.max(0, b.homes * 6 - b.people)))),
      near = a.open;
    for (const q in w.places) if (q !== p && D[p][q].km <= KM) near += E.at[q].open * 0.25;
    near = Math.max(0, near - Math.max(0, a.idle));
    // Who looks for work asks what is left of a month's pay there, what the rates are, and how one gets there
    const look = (near / WANT) * 0.3 * clamp(1 - 2 * gap, 0.5, 2) * clamp(1 - 0.5 * steep + 0.35 * road, 0.2, 1.8);
    let come = Math.min(room, look);
    a.turned = Math.max(0, Math.round(look - room));
    if (come > 0) a.drift += come;
    guard = 0;
    while (a.drift >= 4 && guard++ < 400) {
      const free = c.list.filter(b => !b.people && (b.state.ruin || 0) < 2),
        b = free.length
          ? pick(free, p, 'come', guard)
          : pick(
              c.list.filter(b => b.people < b.homes * 6),
              p,
              'lodge',
              guard,
            );
      if (!b) {
        a.drift = 0;
        break;
      }
      const k = Math.min(Math.round(a.drift), b.people ? Math.max(1, b.homes * 6 - b.people) : 5 * b.homes, 5);
      const was = b.people;
      b.people += k;
      c.people += k;
      a.drift -= k;
      a.came += k;
      if (!was) {
        R.alter(w, b.id, { empty: 0, vac: false }, 'a family moved in');
        delete b.vacated;
      }
    }
    if (!E.still) crowd(w, C, D, p, pick);
    // empty homes go to ruin and then come down
    for (const b of [...c.list, ...c.fronts.filter(b => !b.homes)])
      if (!b.people && b.vacated != null) {
        const y = (t - b.vacated) / 12;
        if (Math.abs(y - b.state.empty) >= 0.5)
          R.alter(
            w,
            b.id,
            { empty: Math.round(y * 2) / 2, vac: y >= 1, ruin: y >= 6 ? 2 : y >= 3 ? 1 : b.state.ruin || 0 },
            'standing empty',
          );
        if (
          y > 7 &&
          !E.still &&
          season(w) === 4 &&
          b.owner !== 'administration' &&
          unit(w, t, b.id, 'down') < 0.5 &&
          pay(w, b.owner, 'home:' + p, 8, 'pulling down') > 7
        ) {
          R.clear(w, b.id, 'nobody had lived there for years');
          tell(
            w,
            'down ' + p,
            n =>
              `${n > 1 ? count(n) + ' houses' : 'A house'} in ${w.places[p].name} ${n > 1 ? 'have' : 'has'} been pulled down. ${n > 1 ? 'They' : 'It'} had stood empty for seven years`,
            { place: p, plot: b.plot, building: b.id },
          );
        }
      }
    // shop fronts: as many lit as there are hands to stand behind the counters
    a.front ??= Math.max(1, a.shops.hands / Math.max(1, c.fronts.length));
    const open = c.fronts.filter(lit),
      dark = c.fronts.filter(b => !lit(b) && (b.state.ruin || 0) < 2),
      should = a.shops.hands / a.front,
      kind = b => (b.use === 'inn' ? 'An inn' : 'A shop'),
      where = b => ({ place: p, building: b.id, plot: b.plot });
    if (open.length > should + 1 && open.length > 1) {
      const b = pick(open, p, 'shut');
      shutShop(w, b, 'too little custom');
      (a.shutNow ||= []).push(b.id);
    } else if (should > open.length + 0.5 && dark.length) {
      const some = dark.filter(b => !b.homes || b.people),
        b = some.length ? pick(some, p, 'open') : pick(dark, p, 'open'),
        from =
          b.homes && !b.people
            ? pick(
                c.list.filter(x => x.use === 'home' && x.people > 0),
                p,
                'keeper',
              )
            : null;
      if (from) {
        const k = Math.min(5, from.people);
        from.people -= k;
        b.people += k;
        if (!from.people) {
          R.alter(w, from.id, { empty: 0.1 }, 'the family has taken a shop');
          from.vacated = t;
        }
      }
      if (!b.homes || b.people) {
        R.alter(w, b.id, { shut: false, empty: 0, vac: false }, NEW_KEEPER);
        delete b.vacated;
        (a.openNow ||= []).push(b.id);
      }
    }
    if (t % 6 === 5)
      for (const [k, say] of [
        ['shutNow', 'closed for want of custom'],
        ['openNow', 'opened'],
      ]) {
        const L = (a[k] || []).filter(id => lit(w.buildings[id]) === (k === 'openNow'));
        if (L.length) {
          const b = w.buildings[L[0]];
          news(
            w,
            L.length > 1
              ? `${count(L.length)} shops in ${w.places[p].name} have ${say} since ${MONTHS[season(w, t - 5)]}`
              : `${kind(b)} in ${w.places[p].name} has ${say}`,
            { ...where(b), buildings: L },
          );
        }
        a[k] = [];
      }
    a.shopShort = should - open.length - dark.length > 0.8 ? (a.shopShort || 0) + 1 : 0;
    if (a.work < 0.75 && !a.told) {
      a.told = t;
      news(
        w,
        `One in ${Math.max(2, Math.round(1 / (1 - a.work)))} people who want work in ${w.places[p].name} has none`,
        { place: p },
      );
    } else if (a.work > 0.88) a.told = 0;
  }
}

export default {
  writes: ['buildings', 'econ.at', 'econ.flows', 'econ.news', 'log', 'next', 'parties', 'plots'],
  run(w, { places: C, ways: D }) {
    moving(w, C, D);
  },
};
