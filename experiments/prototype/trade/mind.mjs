// What an offer is worth to the other side, and what they say to it. They answer from their own books: three sets of
// years they might have (bad, middling, good), with the offer and without it.
// No dice. The same world and the same offer always get the same answer, and the worth is the sum of the reasons given
// for it.
// A promise is weighed by their experience of past bargains. Only the signing check reads our purse.
import { name, low, many } from './goods.mjs';
import { travels } from '../sim/goods.mjs';
import { worksWorth } from '../sim/owners.mjs';
import {
  US,
  clamp,
  sum,
  now,
  plan,
  record,
  ahead,
  outside,
  route,
  price as costs,
  cash,
  debt,
  loansOf,
  bank,
  ground,
  rents,
  freePlots,
  nameOf,
} from './books.mjs';
import { percent } from '../page/units.mjs';
import { sterling } from '../page/words.mjs';
import {
  say,
  exact,
  plural,
  share,
  when,
  Cap,
  about,
  live,
  kept,
  plain,
  habits,
  sure,
  options,
  optionFor,
  like,
  sentence,
  lasts,
  able,
  blocks,
  first,
  interest,
  nextRoad,
} from './terms.mjs';
import { pow } from '../core/sums.mjs';
const Z = [-1.4, 0, 1.4],
  YEAR = 12;

export function books(w, id, firm) {
  // everything about them that doesn't depend on the offer
  const f = about(w, { to: id, firm }),
    open = f && f.open !== false,
    n = open ? now(w, f) : null,
    h = habits(w, id),
    rent = rents(w, id),
    land = sum(freePlots(w, id).map(p => ground(w, p))),
    sales = n ? n.sales : Math.max(rent, 20),
    cost = n ? n.goods + n.wages : 1,
    sure_ = sure(w, id),
    save = Math.max(0.01, bank(w) - 0.012),
    loans = loansOf(w, id),
    owing = debt(w, id);
  const usual = n ? (n.p * record(w, n.good).usual) / outside(w, n.good) : 0,
    mid = n ? Math.max(0, n.size * (usual - cost) - n.keep) : rent,
    mine = new Set(loans.map(l => l.id));
  return {
    w,
    id,
    f,
    n,
    h,
    cash: cash(w, id),
    rent,
    sales,
    cost,
    sure: sure_.s,
    doubts: sure_.why,
    save,
    dear: owing > 0 ? Math.max(save, sum(loans.map(l => l.left * l.rate)) / owing / 100) : save,
    owing,
    loans,
    own: f ? sum(loans.filter(l => l.to === 'firm:' + f.id).map(l => (l.left * l.rate) / 1200)) : 0,
    credit:
      0.8 * land + (n ? clamp(0.25 * (f.plant || 8 * sales) - owing, 0.3 * sales, 2.5 * n.size * cost) : 6 * sales),
    stand: Math.max(24 * mid, 3 * sales),
    quote: n ? outside(w, n.good) : 0,
    mine,
    paths: {},
  };
}
const path = (B, g, z, H) => {
  const k = `${g}|${z}`;
  return B.paths[k]?.length >= H ? B.paths[k] : (B.paths[k] = ahead(B.w, g, z, Math.max(H, 60)));
};
export function roadGain(w, f, n, p) {
  const tonne = Math.max(
      0,
      route(w, f.place).cost - route(w, f.place, undefined, { [p.road]: { mode: p.mode, wear: 0.1 } }).cost,
    ),
    q = n.out * ({ local: 0, heavy: 0.5, light: 1 }[travels(n.good)] + sum(Object.values(n.use)));
  return { tonne, month: tonne * q };
} // on heavy goods the buyer keeps half of what a better road saves

// One run of the years ahead for them. deals: [{ give, ask, left, fresh }]. Loans already made are in the loan book, so
// only a fresh offer's are read here.
export function years(B, zi, H, deals) {
  const { w, n } = B,
    z = Z[zi],
    out = n && path(B, n.good, z, H),
    mats = n ? Object.entries(n.use).map(([g, u]) => [g, u, path(B, g, -z * 0.5, H), costs(w, g, B.f.place)]) : [],
    midOut = n && path(B, n.good, 0, H),
    got = new Map(),
    add = (p, x) => {
      got.set(p, (got.get(p) || 0) + x);
      return x;
    };
  const book = B.loans.map(l => ({ left: l.left, each: l.each, rate: l.rate, out: 1 }));
  let A = B.cash,
    least = A,
    extra = 0,
    own = 0,
    lose = 0,
    credit = B.credit,
    dry = 0,
    us = 0,
    low_ = 0,
    firstDry = 0,
    theirs = 0,
    pl = n ? n.plan : 0,
    plMin = pl;
  const short = a => clamp(-a / (1.5 * Math.max(credit, B.sales * 0.1)));
  for (const d of deals)
    if (d.fresh) {
      for (const p of d.give) {
        if (p.k === 'now') {
          A += add(p, p.amount);
          us -= p.amount;
        }
        if (p.k === 'lend') {
          A += add(p, p.amount);
          us -= p.amount;
          book.push({ left: p.amount, each: p.amount / d.left, rate: p.rate, out: 1, p });
        }
        if (p.k === 'plots' || p.k === 'works') {
          extra += add(p, p.worth * 0.9);
          credit += p.worth * (p.k === 'plots' ? 0.7 : 0.4);
        }
      }
      for (const p of d.ask) {
        if (p.k === 'now') {
          A += add(p, -p.amount);
          us += p.amount;
        }
        if (p.k === 'lend') {
          A += add(p, -p.amount);
          us += p.amount;
          book.push({ left: p.amount, each: p.amount / d.left, rate: p.rate, out: 0, p, cut: p.doubt });
        }
        if (p.k === 'plots') {
          extra += add(p, -p.worth * 1.15);
          credit -= p.worth * 0.8;
        }
      }
    }
  for (const d of deals)
    for (const p of d.give)
      if (p.k === 'road' && n && !p.done && (d.fresh || d.left > 0)) {
        const g = roadGain(w, B.f, n, p),
          by = d.fresh ? p.by : Math.max(0, p.due - w.t);
        extra += add(p, g.month * 60 * 0.85 * clamp(1 - by / 90) * B.sure);
        theirs += g.month * Math.max(0, d.left - by);
      }
  low_ = Math.min(0, us);
  least = Math.min(least, A);
  for (let t = 0; t < H; t++) {
    let profit = B.rent * (1 + 0.06 * z),
      pay = 0,
      promise = 0,
      u = 0,
      q = 0,
      price = 0,
      loss = 0,
      said = 0;
    if (n) {
      // Only the materials move with commodity prices. Insurance, office
      // expenses and duties in the same book column stay at their current cost.
      const change = sum(mats.map(([, u, m, p]) => u * p * (m[t] - 1)));
      price = n.p * out[t];
      const cost = n.goods + change + n.wages,
        c = price - cost,
        was = pl;
      pl = plan(pl, price, cost);
      plMin = Math.min(plMin, pl);
      const q0 = n.size * was;
      let hands = 0;
      q = q0;
      for (const d of deals)
        if (t < d.left) for (const p of d.ask) if (p.k === 'keep') hands = Math.max(hands, p.hands);
      if (hands) {
        const need = Math.max(0, hands - n.office - 0.5) / n.per;
        q = Math.max(q0, Math.min(n.size, need));
        loss = Math.min(0, (q - q0) * c) - Math.max(0, need - Math.max(q, n.size)) * n.wages;
      }
      said = q0 * c - n.keep + loss;
      profit += said + B.own;
      own += said - loss;
    } else own += profit;
    let room = q,
      bears = 0;
    for (const l of book) {
      if (l.left < 0.01) continue;
      const i = (l.left * l.rate) / 1200,
        k = Math.min(l.each, l.left);
      l.left -= k;
      if (l.out) {
        pay -= i + k;
        if (l.p) {
          add(l.p, -i - k);
          u += i + k;
        }
      } else {
        const x = (i + k) * (1 - (l.cut || 0));
        pay += x;
        add(l.p, x);
        u -= i + k;
      }
    }
    for (const d of deals)
      if (t < d.left) {
        for (const p of d.give) {
          let x = 0;
          if (p.k === 'month') x = p.amount;
          else if (p.k === 'buy' && n) {
            const T = Math.min(p.tonnes, room);
            room -= T;
            const felt = (p.price - Math.max(price, n.p * midOut[t] * 0.94)) * T;
            u -= (p.price - price) * T;
            add(p, felt);
            if (felt < 0) pay += felt;
            else promise += felt;
            continue;
          } // a merchant Outside would always agree a price six parts in a hundred under what is expected
          else if (p.k === 'supply' && n) {
            const m = mats.find(m => m[0] === p.good);
            if (!m) continue;
            const real = (m[3] * m[2][t] - p.price) * Math.min(p.tonnes, m[1] * q);
            u -= real;
            add(p, real);
            if (real < 0) pay += real;
            else promise += real;
            continue;
          } else if (p.k === 'bear' && said < 0) {
            x = Math.min(p.share, Math.max(0, 1 - bears)) * -said;
            bears += p.share;
          } else if (p.k === 'rates' && n) x = p.share * n.rates;
          else if (p.k === 'let') {
            extra += add(p, ((p.worth * 0.05) / YEAR) * 0.9);
            continue;
          }
          if (x) {
            promise += x;
            u -= x;
            add(p, x);
          }
        }
        for (const p of d.ask) {
          let x = 0;
          if (p.k === 'month') x = p.amount;
          else if (p.k === 'share' && said > 0) x = p.share * said;
          else if (p.k === 'let') {
            extra += add(p, ((-p.worth * 0.05) / YEAR) * 1.15);
            continue;
          }
          if (x) {
            pay -= x;
            u += x;
            add(p, -x);
          }
        }
      }
    if (loss)
      for (const d of deals)
        if (t < d.left) {
          const p = d.ask.find(p => p.k === 'keep');
          if (p) {
            add(p, loss);
            theirs += loss;
            break;
          }
        }
    const real = promise * B.sure;
    lose += promise - real;
    A += profit + pay + real;
    A +=
      A < 0
        ? (A * (bank(w) + 0.04)) / YEAR
        : (Math.min(A, B.owing) * B.dear) / YEAR + (Math.max(0, A - B.owing) * B.save) / YEAR;
    if (A < 0) {
      firstDry ||= t + 1;
      dry += short(A) ** 2;
    }
    least = Math.min(least, A);
    us += u;
    low_ = Math.min(low_, us);
  }
  const pain = -B.stand * (0.5 * short(least) ** 2 + (0.5 * dry) / H); // running dry, by how much and for how long
  return {
    v: A * pow(1 + B.save / YEAR, -H) + extra + pain,
    pain,
    least,
    firstDry,
    own,
    got,
    lose,
    us,
    usLow: low_,
    theirs: theirs - us,
    price: n ? (B.quote * sum(out.slice(0, H))) / H : 0,
    cut: n ? Math.max(0, n.plan - plMin) * n.size * n.per : 0,
  };
}
export const running = (w, id, firm) =>
    live(w, id)
      .filter(b => !b.firm || !firm || b.firm === firm)
      .map(b => ({ b, give: b.give, ask: b.ask, left: Math.max(0, b.until - w.t) })),
  three = (B, H, deals) => Z.map((_, i) => years(B, i, H, deals)),
  mix = (B, f) => sum(B.h.weights.map((x, i) => x * f(i)));
export const picks = (w, id, side, p) =>
  p.ids ? p.ids.map(i => w.plots[i]) : freePlots(w, side === 'give' ? US : id, p.place).slice(0, p.n);
// The lender remembers previous defaults, including those on other bargains.
const doubt = B => (1 - B.sure) * 0.08;

export function weigh(w, o, B, base) {
  // the sum, and the terms it is made of. The terms add up to the worth.
  const land = (p, side) =>
      p.k === 'works'
        ? { ...p, worth: worksWorth(w.firms[p.works]) }
        : p.k === 'plots' || p.k === 'let'
          ? { ...p, worth: sum(picks(w, o.to, side, p).map(x => ground(w, x))) }
          : { ...p },
    O = {
      ...o,
      give: o.give.map(p => land(p, 'give')),
      ask: o.ask.map(p => (p.k === 'lend' ? { ...p, doubt: doubt(B) } : land(p, 'ask'))),
    };
  const H = Math.max(6, o.months),
    old = running(w, o.to, B.f?.id);
  base ??= three(B, H, old);
  const got = three(B, H, [...old, { give: O.give, ask: O.ask, left: o.months, fresh: true }]),
    n = B.n,
    at = (p, i) => got[i].got.get(p) || 0,
    terms = [];
  for (const side of ['give', 'ask'])
    for (const p of O[side]) terms.push({ side, p, k: p.k, worth: mix(B, i => at(p, i)) });
  const pain = mix(B, i => got[i].pain - base[i].pain),
    lost = -mix(B, i => got[i].lose - base[i].lose);
  if (Math.abs(pain) > 0.5) terms.push({ k: 'pain', worth: pain });
  if (lost < -0.5) terms.push({ k: 'doubt', worth: lost });
  const whole = mix(B, i => got[i].v - base[i].v),
    rest = whole - sum(terms.map(t => t.worth)),
    into =
      terms.find(t => t.k === 'lend') ||
      terms.find(t => t.k === 'now') ||
      terms.slice().sort((a, b) => Math.abs(b.worth) - Math.abs(a.worth))[0];
  if (into) into.worth += rest; // the rest is what money is worth to them over time
  const lent = sum(O.give.filter(p => p.k === 'lend').map(p => p.amount));
  if (lent && B.h.owing) terms.push({ k: 'owing', worth: (-lent * 0.012 * o.months) / YEAR - lent * 0.01 });
  for (const p of O.ask)
    if (p.k === 'lend') {
      const all = clamp(p.amount / Math.max(1, B.cash) - 0.35);
      if (all > 0) terms.push({ k: 'most', p, worth: -p.amount * all * 0.08 });
    }
  const shows = P => P.some(p => p.k === 'bear' || p.k === 'share');
  if (n && shows([...O.give, ...O.ask]) && !old.some(d => shows([...d.give, ...d.ask])))
    terms.push({ k: 'books', worth: -(B.h.close ? 0.035 : 0.008) * B.sales });
  const keep = O.ask.find(p => p.k === 'keep');
  if (keep && n)
    terms.push({
      k: 'tied',
      worth: -0.004 * Math.min(1, keep.hands / Math.max(1, n.hands)) * n.wages * n.size * Math.sqrt(o.months),
    });
  return { B, O, base, got, terms, worth: sum(terms.map(t => t.worth)), at, H };
}
// The least they'd bother for. Somebody who has been let down wants more, and so does somebody who has just been
// offered less than before.
export const least = (w, o, B, best) =>
  o.ask.length ? Math.max(3, 0.003 * B.sales) + (B.doubts.some(d => d.mine) ? 0.02 * B.sales : 0) + (best || 0) : 0;

function reason(w, o, X, t) {
  // one term of the sum in the owner's own words. Every number in it comes from the sum.
  const { B, got, base, at } = X,
    v = plain(w, o.to),
    n = B.n,
    g = n && low(n.good),
    by = when(w, o.months),
    p = t.p,
    a = t.worth,
    bad = n && sterling(got[0].price < 20 ? got[0].price : Math.round(got[0].price)),
    falls = n && got[0].price < B.quote,
    risk = n
      ? `if ${g} ${falls ? (many(n.good) ? 'fall' : 'falls') : many(n.good) ? 'only reach' : 'only reaches'} ${falls ? 'to ' : ''}${bad}`
      : 'in a bad year';
  switch (t.k) {
    case 'now':
      return t.side === 'give'
        ? `${say(p.amount)} in hand is worth having.`
        : `You want ${say(p.amount)} of ${v.me} at once.`;
    case 'month':
      return t.side === 'give'
        ? `${say(p.amount)} a month comes to ${say(p.amount * o.months)} by ${by}.`
        : `${say(p.amount)} a month would cost ${v.me} ${say(p.amount * o.months)} by ${by}.`;
    case 'lend': {
      const r = percent(p.rate),
        D = t.side === 'ask' && doubt(B);
      if (D)
        return D > 0.025 && a <= 0
          ? `After last time, ${r} does not pay for the risk.`
          : a > 0
            ? `${r[0] === '0' ? 'That' : Cap(r)} is more than ${v.my} money earns where it is.`
            : `${v.My} money does as well where it is, and it is safe there.`;
      return a > 0
        ? B.owing > 0 && p.rate / 100 < B.dear
          ? `${Cap(r)} is less than ${v.i} pay now.`
          : `${v.I} could do with the money, and ${r} is fair.`
        : B.cash > p.amount * 1.5
          ? `${v.I} have ${say(B.cash)} by ${v.me} already, so ${v.i} do not need to pay ${r} for more.`
          : `At ${r}, borrowing would cost ${v.me} ${say(interest(p.amount, p.rate, o.months))} in interest.`;
    }
    case 'buy': {
      const P = X.O.give.find(x => x === p),
        m = (n.p * sum(path(B, n.good, 0, X.H).slice(0, X.H))) / X.H,
        d = P.price - m;
      return Math.abs(d) < 0.01 * m
        ? `${sterling(p.price)} a ton is about what ${v.i} expect anyway, but ${v.i} would be sure of it.`
        : `${sterling(p.price)} a ton is ${sterling(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than ${v.i} expect to get elsewhere.`;
    }
    case 'supply': {
      const d = costs(w, p.good, B.f.place) - p.price;
      return Math.abs(d) < 0.02 * p.price
        ? `${name(p.good)} at ${sterling(p.price)} is what ${v.i} pay already.`
        : d > 0
          ? `${name(p.good)} at ${sterling(p.price)} would save ${v.me} ${sterling(d)} a ton.`
          : `${v.I} can get ${low(p.good)} for ${sterling(-d)} a ton less than that.`;
    }
    case 'bear':
      return at(p, 0) > 1
        ? `You would carry ${say(at(p, 0))} of what ${v.i} would lose ${risk}.`
        : `Even ${risk} ${v.i} do not expect to lose money, so that is worth little to ${v.me}.`;
    case 'share':
      return at(p, 1) < -1
        ? `${Cap(share(p.share))} of what ${v.i} clear is about ${say(at(p, 1))} by ${by}.`
        : at(p, 2) < -1
          ? `If things go well you would take ${say(at(p, 2))} of it.`
          : 'There would be little to share.';
    case 'keep':
      return at(p, 0) < -1
        ? `Keeping ${p.hands >= n.hands ? `all ${p.hands}` : p.hands} hands on would lose ${v.me} ${say(at(p, 0))} ${risk}.`
        : `${v.I} expect to keep them on anyway.`;
    case 'rates':
      return `Lower rates would leave ${v.me} ${say(p.share * n.rates)} a month better off.`;
    case 'road': {
      const r = roadGain(w, B.f, n, p);
      return r.month < 1
        ? `Hardly anything of ${v.mine} goes that way.`
        : `A better road would save ${v.me} ${sterling(r.tonne)} a ton, about ${say(r.month)} a month.`;
    }
    case 'plots':
      return t.side === 'give'
        ? `The land is worth about ${say(p.worth * 0.9)} to ${v.me}.`
        : `${v.I} would not part with that land for less than ${say(p.worth * 1.15)}.`;
    case 'works':
      return `${w.firms[p.works].name} is worth about ${say(p.worth * 0.9)} to ${v.me} as it stands.`;
    case 'let':
      return t.side === 'give' ? `${v.I} could use the land.` : `${v.I} would want a rent for that land.`;
    case 'pain':
      return a > 0
        ? base[0].least < 0
          ? `${base[1].least < 0 ? 'As things are' : Cap(risk)}, ${v.i} run out of money ${base[0].firstDry < 2 ? 'at once' : `by ${when(w, base[0].firstDry)}`}. This would help ${v.me} through.`
          : `It would keep ${v.me} further from trouble.`
        : `${Cap(risk)}, it would leave ${v.me} with nothing in hand.`;
    case 'doubt': {
      const d = B.doubts.find(d => d.mine) || B.doubts[0];
      return d
        ? `You broke your word to ${d.mine ? v.me : nameOf(w, d.b.to)} in ${when(w, d.b.ended - w.t)}, so ${v.i} count on only ${share(Math.round(B.sure * 20) / 20)} of it.`
        : `It is a promise and not money, so ${v.i} count a little less on it.`;
    }
    case 'owing':
      return `${v.I} do not like owing money.`;
    case 'most':
      return `That is ${p.amount > B.cash * 0.85 ? 'nearly all' : p.amount > B.cash * 0.6 ? 'most of what' : 'a great part of what'} ${v.i} have.`;
    case 'books':
      return B.h.close ? `${v.I} do not show ${v.my} books to anybody.` : `You would want to see ${v.my} books.`;
    case 'tied':
      return `${v.My} hands would be tied until ${by}.`;
  }
  return '';
}

const setPart = (o, side, p, key, x) => ({ ...o, [side]: o[side].map(q => (q === p ? { ...q, [key]: x } : q)) });
// Which way a figure moves when it gets worse for us: 1 up, -1 down
const DEARER = {
  give: {
    now: { amount: 1 },
    month: { amount: 1 },
    lend: { rate: -1 },
    buy: { price: 1 },
    supply: { price: -1 },
    bear: { share: 1 },
    rates: { share: 1 },
  },
  ask: {
    now: { amount: -1 },
    month: { amount: -1 },
    lend: { rate: 1, amount: -1 },
    share: { share: -1 },
    keep: { hands: -1 },
  },
};
// What they'd ask for instead: one change to the offer, the one that answers what troubles them most. With nothing said
// before, they ask for more than they would settle for, a third more to begin with and less with each letter, and they
// never say so.
// said: what they have put on paper in this dealing, their own letter first and then each answer. They never ask for
// more than that. A figure goes no further than they had it themselves, a clause they never had isn't thought of now,
// and the whole is worth no more to them than what they would have signed. What they can do besides is to undo a thing
// that we have changed. If none of it is enough they stand by what they last wrote
function counter(w, o, X, want, letters, said = [], own = false) {
  const { B, base } = X,
    O = { give: options(w, o.to, 'give', o.firm, true), ask: options(w, o.to, 'ask', o.firm) },
    tries = [],
    gap = Math.max(0, want - X.worth),
    H = said.map(h => whole(h)),
    most = Math.min(Infinity, ...H.map(h => weigh(w, h, B).worth)) + 0.5,
    had = (side, p) => H.map(h => h[side].find(q => like(q, p))).filter(Boolean);
  const inTime = x => x.give.every(p => p.k !== 'road' || p.by <= x.months),
    ok = (x, bar) => {
      if (!inTime(x) || blocks(w, x, B.f).length) return false;
      const v = weigh(w, x, B, x.months === o.months ? base : undefined).worth;
      return v >= bar && v <= most;
    },
    passes = (x, bar) => inTime(x) && !blocks(w, x, B.f).length && weigh(w, x, B, base).worth >= bar;
  const slide = (side, p, key, from, to, step, make, how) => {
    const d = DEARER[side][p.k][key],
      L = had(side, p);
    for (const q of L) to = d > 0 ? Math.min(to, q[key]) : Math.max(to, q[key]);
    if ((to - from) * d <= 1e-6) return;
    const n = Math.max(1, Math.round(Math.abs(to - from) / step)),
      at = i => (i === n ? to : +(from + d * i * step).toFixed(2));
    for (const bar of [want + 0.5 + gap * [0.35, 0.2, 0.1][Math.min(2, letters)], want + 0.5]) {
      if (!passes(make(at(n)), bar)) continue;
      let a = 0,
        b = n;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (passes(make(at(m)), bar)) b = m;
        else a = m;
      }
      if (!ok(make(at(b)), want)) continue;
      tries.push({ offer: make(at(b)), how, k: p.k, far: b / n });
      return;
    }
  };
  const money = o.ask.some(p => ['now', 'month', 'lend'].includes(p.k)),
    set = (side, p, key) => x => setPart(o, side, p, key, x);
  for (const p of o.give) {
    const f = optionFor(w, o.to, 'give', p, O.give)?.fields;
    if (!f) continue;
    const F = k => f.find(x => x.key === k);
    if (p.k === 'lend') slide('give', p, 'rate', p.rate, 0, 0.25, set('give', p, 'rate'), 'mend');
    else if (p.k === 'buy')
      slide('give', p, 'price', p.price, F('price').hi, F('price').step, set('give', p, 'price'), 'mend');
    else if (p.k === 'supply')
      slide('give', p, 'price', p.price, F('price').lo, F('price').step, set('give', p, 'price'), 'mend');
    else if (['bear', 'rates'].includes(p.k) || ((p.k === 'now' || p.k === 'month') && !money))
      slide('give', p, f[0].key, p[f[0].key], f[0].hi, f[0].step, set('give', p, f[0].key), 'mend');
  }
  for (const p of o.ask) {
    const f = optionFor(w, o.to, 'ask', p, O.ask)?.fields;
    if (p.k === 'lend') slide('ask', p, 'rate', p.rate, 12, 0.25, set('ask', p, 'rate'), 'mend');
    if (f && ['now', 'month', 'share', 'keep', 'lend'].includes(p.k))
      slide('ask', p, f[0].key, p[f[0].key], f[0].lo, f[0].step, set('ask', p, f[0].key), 'less');
    if (o.ask.length > 1 && !had('ask', p).length) {
      const x = { ...o, ask: o.ask.filter(q => q !== p) };
      if (ok(x, want + 0.5)) tries.push({ offer: x, how: 'drop', k: p.k, far: 1 });
    }
  }
  if (!H.length)
    for (const k of ['bear', 'now', 'month'])
      if (!o.give.some(p => p.k === k) && !(money && k !== 'bear')) {
        const x = O.give.find(q => q.part.k === k);
        if (x) {
          const f = x.fields[0];
          slide(
            'give',
            x.part,
            f.key,
            +(f.lo - f.step).toFixed(2),
            f.hi,
            f.step,
            y => ({ ...o, give: y > 0 ? [...o.give, { ...x.part, [f.key]: y }] : o.give }),
            'add',
          );
        }
      }
  for (const h of H) {
    const undo = (offer, k) => {
      if (ok(offer, want)) tries.push({ offer, how: 'undo', k, far: 0.5 });
    };
    if (h === H.at(-1) && h.months !== o.months) undo({ ...o, months: h.months }, 'months');
    for (const q of h.give) {
      const p = o.give.find(p => like(p, q));
      if (!p) {
        if (had('give', q).length === H.length) undo({ ...o, give: [...o.give, { ...q }] }, q.k);
      } else if (
        ['tonnes', 'n', 'by', 'amount'].some(f => p[f] !== q[f]) &&
        H.every(x =>
          x.give.some(
            y => like(y, q) && ['tonnes', 'n', 'by', 'amount', 'share', 'price', 'rate'].every(f => y[f] === q[f]),
          ),
        )
      )
        undo({ ...o, give: o.give.map(x => (x === p ? { ...q } : x)) }, q.k);
    }
  }
  const worst = X.terms.filter(t => t.worth < 0).sort((a, b) => a.worth - b.worth)[0]?.k,
    risky = ['pain', 'keep', 'share'].includes(worst),
    rank = t =>
      (t.k === worst
        ? 0
        : risky && t.k === 'bear'
          ? 0.5
          : t.how === 'mend'
            ? 1
            : t.how === 'less'
              ? 1.5
              : t.how === 'add' || t.how === 'undo'
                ? 2
                : 3) +
      t.far * 0.9;
  const best = tries.sort((a, b) => rank(a) - rank(b))[0]?.offer;
  return best
    ? { terms: best }
    : H.length
      ? { terms: structuredClone(H.at(-1)), stands: own && H.length === 1 ? 'letter' : 'last' }
      : { terms: null };
}
// What they have put on paper in this dealing and still hold to. Their own letter holds until it is closed, whatever
// has happened since, because it can be signed as it stands. An answer since then holds while they would still sign it.
// Neither does if they can no longer do it
export function onPaper(w, o, B, talk = {}) {
  const l = o.from && w.trade?.letters.find(l => l.id === o.from && l.to === o.to && l.state === 'open'),
    said = [],
    back = [];
  const can = h => !blocks(w, h, B.f).length;
  if (l) (can(whole(l.offer)) ? said : back).push(whole(l.offer));
  if ((talk.from ?? null) === (o.from ?? null))
    for (const h of talk.gave || []) (can(h) && weigh(w, h, B).worth >= least(w, h, B) ? said : back).push(h);
  return { said, back, own: !!l && !!said.length && can(whole(l.offer)) };
}

// Why they no longer hold to what they wrote: they can't do it, or the price has gone against them since, or only that
// things have altered
function since(w, o, B, back, talk) {
  const cannot = back.flatMap(h => blocks(w, h, B.f))[0];
  if (cannot) return { k: 'cannot', text: cannot };
  const n = B.n,
    was = n && talk.price;
  return was && B.quote < was * 0.985 ? { k: 'price', good: n.good } : { k: 'altered' };
}

export const whole = o => ({ months: 12, ...o, give: o.give || [], ask: o.ask || [] });
// What they'd say to it, and why. answer: 'yes' | 'terms' (not as it stands, but .terms would do) | 'no'. talk: {
// tries, best, from, gave } from letters already sent this season.
// .stands: 'letter' or 'last' if .terms are what they had written before, unaltered. .since: something they wrote
// before no longer holds, and they have to say why. .gave: what they have conceded and still hold to
// .worth and .want are for tests. A page that shows them gives the game away.
export function reckon(w, offer, talk = {}) {
  const o = whole(offer),
    B = books(w, o.to, o.firm),
    X = weigh(w, o, B),
    stop = blocks(w, o, B.f),
    v = plain(w, o.to),
    less = talk.best != null && X.worth < talk.best - Math.max(3, 0.01 * B.sales),
    want = least(w, o, B, less ? 0.3 * (talk.best - X.worth) : 0),
    any = o.give.length || o.ask.length,
    big = Math.max(1, ...X.terms.map(t => Math.abs(t.worth)));
  const why = X.terms
      .filter(t => Math.abs(t.worth) >= Math.max(1, 0.04 * big))
      .sort((a, b) => Math.abs(b.worth) - Math.abs(a.worth))
      .map(t => ({ part: t.k, worth: Math.round(t.worth), text: reason(w, o, X, t) }))
      .filter(r => r.text),
    all = [...stop.map(text => ({ part: 'cannot', worth: -Infinity, text })), ...why];
  const table = X.got.map((g, i) => ({
      price: g.price,
      alone: X.base[i].own + X.base[i].theirs,
      ours: g.theirs - X.base[i].theirs,
      us: g.us - X.base[i].us,
      low: g.usLow,
      least: g.least,
    })),
    out = {
      worth: X.worth,
      want,
      why: all,
      table,
      good: B.n?.good ?? null,
      quote: B.n ? B.quote : null,
      sure: B.sure,
      less,
    };
  if (!any) return { ...out, answer: 'no', says: 'There is nothing in it to answer.' };
  if (!stop.length && X.worth >= want)
    return {
      ...out,
      answer: 'yes',
      says: `Agreed. ${why
        .filter(r => r.worth > 0)
        .slice(0, 2)
        .map(r => r.text)
        .join(' ')}`.trim(),
    };
  const { said, back, own } = onPaper(w, o, B, talk),
    { terms, stands } = counter(w, o, X, want, talk.tries || 0, said, own),
    con = why
      .filter(r => r.worth < 0)
      .slice(0, 2)
      .map(r => r.text),
    pro = why.find(r => r.worth > 0),
    body = [
      ...(less ? ['This is less than you offered before.'] : []),
      ...stop,
      ...(stop.length ? [] : con),
      ...(!stop.length && X.worth >= 0
        ? [`There is too little in it for ${v.me}.`]
        : !stop.length && pro && con.length < 2
          ? [`${pro.text} It isn't enough.`]
          : []),
    ]
      .slice(0, 3)
      .join(' ');
  return terms
    ? {
        ...out,
        answer: 'terms',
        terms,
        gave: own ? said.slice(1) : said,
        ...(stands ? { stands } : {}),
        ...(back.length ? { since: since(w, o, B, back, talk) } : {}),
        says: `Not as it stands. ${body}`,
        would: `${v.I} would sign this: ${sentence(w, terms, 'I')}`,
      }
    : {
        ...out,
        answer: 'no',
        says: `No. ${body}`,
        would:
          !o.give.length && o.ask.length
            ? `What would you give ${v.me} in return?`
            : `${v.I} see no terms like these that would do it.`,
      };
}
