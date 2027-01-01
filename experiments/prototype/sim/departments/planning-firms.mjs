// Firms from Outside that are asked to come, and what they want for it.
// Through the door, for a department or for the player:
//   invite { way, place, plot? }      firms in that trade are written to, and ground of ours is kept for them. In a few
//                                     months one of them answers, or nobody does
//   admit { caller, ground, years, bonus, loan, rate }   our terms: pounds for the ground, years without rates, pounds
//                                     towards their building, paid when they come, and a loan when they open. They come,
//                                     or they want more. Three tries, as with any owner
//   turnAway { caller }               no
// w.econ.callers, for the page: whoever has answered and waits to hear from us.
//   { id, t, until, name, way, place, plot, hands, size, plant, tries,
//     asks: { ground, years, bonus, loan, rate },   what they have asked for, pounds and years
//     text, docket,                             their letter, and the clerk's note under it
//     least }                                   what they would really come for, in pounds. NEVER SHOWN: it is for
//                                               admit to answer by, and for an able head to guess at
// Some of them would have come anyway (least is nothing), ask all the same, and come if they are sent away. Most have
// letters like ours from other towns, and go where they get most.
// NOBODY NEED ASK THEM. Where a trade pays far more than it does elsewhere, it is talked of (econ.talk: so much for each
// trade, by what it has cleared here above the usual). In some years a firm in that trade writes of itself, or somebody
// here sets up in it (owners.mjs). It does not matter whose the works is that does so well.
// The department's side:
//   come(w)            once a month, whoever decides: who answers, who comes after all, who gives up, who opens
//   invite(x, sound)   true if this head would sooner have a firm do what they have just thought of
//   callers(x)         what to offer whoever has written
import * as R from '../../record.mjs';
import { acts } from '../../core/door.mjs';
import { G, called } from '../../core/game.mjs';
import { holds } from '../../core/room.mjs';
import { papers, setUp } from '../acts.mjs';
import { heads } from '../builders.mjs';
import { above, known, localPoly, plotPrice, promise, reached, recipe, RV, site } from '../index.mjs';
import { suited, travels, ways } from '../index.mjs';
import { clamp, lend, news, pay, unit } from '../money.mjs';
import { A, Cap, ENOUGH, US, about, brought, feel, few, freeGround, jobs, liking } from './planning-look.mjs';
import { pounds, roughly, worldLater } from './planning-look.mjs';

const NAMES = [
    ...['Hallam and Sons', 'Birtwell Brothers', 'Cheyney and Sons', 'Prentis and Sons', 'Orme Brothers'],
    ...['Stott Brothers', 'Wragg and Sons', 'Dunnett and Sons', 'Ferrand Brothers', 'Kitching Brothers'],
    ...['Loxley and Sons', 'Garrod and Sons', 'Thurlow Brothers', 'Ashdown Brothers', 'Maddern and Sons'],
  ],
  TRIES = 3,
  PRINTING = 30, // pounds
  LASTS = 5; // months they wait for an answer

const no = why => ({ ok: false, why }),
  cash = w => w.parties[US].cash,
  at = (w, p) => w.places[p].name,
  kitFor = (way, hands) => G.trades[way][hands < 16 && G.trades[way].small ? 'small' : 'kit'],
  rateOf = (w, c) => c.plant * RV * w.econ.rates, // pounds a year
  priceOf = (w, c) => w.plots[c.plot]?.price ?? plotPrice(w, w.plots[c.plot]);

// What terms are worth to them, in pounds today. Money to begin with is hard to come by, so a loan is worth something
// even at the usual rate
const worth = (w, c, { ground, years = 0, bonus = 0, loan = 0, rate = 0 }) =>
  Math.max(0, priceOf(w, c) - ground) +
  bonus +
  rateOf(w, c) * years * (1 - 0.03 * years) +
  loan * (0.07 + 0.03 * Math.max(0, w.econ.bank + 1.5 - rate));

// ---- The acts
function inviting(w, { way, place, plot } = {}) {
  const E = w.econ,
    P = w.places[place];
  if (!P) return no('There is no such place');
  if (!G.trades[way] || !known(w, way)) return no('Nobody knows of such a trade');
  if (Object.keys(recipe(w, way).use).some(g => travels(g) === 'local'))
    return no('It would want things that cannot be brought in');
  if (E.asked?.some(q => q.way === way) || E.callers?.some(c => c.way === way))
    return no('They have been written to already');
  const hands = recipe(w, way).usual,
    busy = new Set(E.sites.map(s => s.plot)),
    fit = p =>
      p?.owner === US &&
      p.gone == null &&
      !p.building &&
      !p.rough &&
      !busy.has(p.id) &&
      holds(kitFor(way, hands), localPoly(w, p), p.street),
    L = plot ? [w.plots[plot]] : Object.values(w.plots).filter(p => p.place === place && p.use === 'works' && !p.held),
    p = L.find(fit);
  if (!p) return no(`We have no ground at ${P.name} that would do for ${A(way)}`);
  if (cash(w) < PRINTING) return no(`We have ${pounds(cash(w))}`);
  return {
    ...{ ok: true, cost: PRINTING, months: 2 + papers(w, 2) },
    why: `Firms Outside that have ${A(way)} to be written to, and ground at ${P.name} kept for them. ${pounds(PRINTING)} for printing and travelling`,
    do() {
      pay(w, US, 'outside', PRINTING, 'printing and travelling');
      p.held = true;
      const due = w.t + 2 + papers(w, 2) + Math.floor(3 * unit(w, 'answers', way, w.t));
      (E.asked ??= []).push({ way, place, plot: p.id, t: w.t, due });
    },
  };
}
const callerOf = (w, id) => w.econ.callers?.find(c => c.id === id);
function admitting(
  w,
  { caller, ground, years = 0, bonus = 0, loan = 0, rate = Math.round(w.econ.bank * 4) / 4 } = {},
) {
  const c = callerOf(w, caller);
  if (!c) return no('They are no longer waiting to hear from us');
  const price = priceOf(w, c);
  ground ??= price;
  if (!(ground >= 0 && years >= 0 && years <= 20 && bonus >= 0 && loan >= 0 && rate >= 0 && rate <= 12))
    return no('Say what they are to pay for the ground, for how long no rates, and what is to be given and lent');
  if (cash(w) < loan + bonus) return no(`We have ${pounds(cash(w))}`);
  const terms = [
    ground < 1 ? 'the ground for nothing' : `the ground for ${pounds(ground)}`,
    ...(years ? [`no rates for ${few(years)} year${years > 1 ? 's' : ''}`] : []),
    ...(bonus ? [`${pounds(bonus)} towards the building`] : []),
    ...(loan ? [`${pounds(loan)} at ${rate} per cent when they open`] : []),
  ];
  return {
    ...{ ok: true, cost: Math.round(Math.max(0, price - ground) + bonus + loan), lends: loan },
    'rates let off a year': years ? Math.round(rateOf(w, c)) : 0,
    why: `${c.name} to have ${terms.length > 1 ? `${terms.slice(0, -1).join(', ')} and ${terms.at(-1)}` : terms[0]}. What they say to it only they know`,
    do() {
      const terms = { ground, years, bonus, loan, rate };
      if (worth(w, c, terms) + 1 < c.least) {
        if (++c.tries >= TRIES) leaves(w, c, 'We could not agree on terms');
        return { ok: false, why: `${c.name} would want more than that` };
      }
      return { firm: settle(w, c, terms) };
    },
  };
}
const act = plan => ({
  dept: 'planning',
  quote(w, args) {
    const { do: go, ...q } = plan(w, args);
    return q;
  },
  does(w, args) {
    const { do: go, ...q } = plan(w, args);
    return q.ok ? { ...q, ...go() } : q;
  },
});
acts({
  invite: act(inviting),
  admit: act(admitting),
  turnAway: act((w, { caller }) => {
    const c = callerOf(w, caller);
    return c
      ? { ok: true, cost: 0, why: `${c.name} to be told that we will not`, do: () => void (c.until = w.t) }
      : no('They are no longer waiting to hear from us');
  }),
});

// ---- Coming, and going away again
function settle(w, c, { ground, years = 0, bonus = 0, loan = 0, rate = 0 }) {
  const E = w.econ,
    { way, place, plot, size } = c,
    S = setUp(w, way, place, size);
  let id = c.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  while (w.firms[id]) id += '-2';
  w.firms[id] = {
    ...{ id, name: c.name, owner: 'outside', way, place, building: null, cash: 0, size, hands: 0, out: 0, books: [] },
    ...{ open: false, local: false, use: S.s.use, other: S.s.other, work: S.s.work, work0: S.s.work, plan: 0.5 },
    ...{ pay: 1, stock: {}, got: 0, cost: 0, debt: 0, plant: S.plant, lean: 0, dug: 0, since: 0, built: null },
    m: { sales: 0, sold: 0, goods: 0, wages: 0, upkeep: 0, rates: 0, interest: 0, hands: 0 },
    ...(years ? { free: 12 * years } : {}),
  };
  pay(w, 'outside', US, ground, 'a plot');
  pay(w, US, 'outside', bonus, 'a gift towards a works');
  R.sell(w, plot, 'outside', 'bought to build on');
  delete w.plots[plot].held;
  site(w, {
    ...{
      kind: 'building',
      payer: 'outside',
      place,
      plot,
      kit: S.kit,
      use: 'works',
      firm: id,
      start: S.start,
      homes: 0,
    },
    ...{ work: S.work, brick: (S.plant * 0.15) / E.prices[place].brick, other: S.plant * 0.5 },
    ...{ pace: Math.max(8, S.work / 14), what: A(way) },
  });
  gone(E, c);
  if (loan)
    (w.departments.promised ??= []).push({
      ...{ t: w.t, act: 'lend', args: { firm: id, amount: loan, rate, months: 120 }, cost: loan, firm: id },
      say: `The loan to ${c.name}`,
    });
  news(
    w,
    `${c.name} have come to ${at(w, place)} from Outside, and are to build ${A(way)}${bonus ? `. The Administration gives ${pounds(bonus)} towards it` : ''}`,
    { firm: id, place },
  );
  return id;
}
const gone = (E, c) => {
  E.callers = E.callers.filter(o => o !== c);
  if (!E.callers.length) delete E.callers;
};
function leaves(w, c, why) {
  gone(w.econ, c);
  const p = w.plots[c.plot];
  if (p) delete p.held;
  news(w, `${c.name} will not come to ${at(w, c.place)}. ${why}`, { place: c.place });
}

// Their letter. It names one figure, and the clerk's note under it has the rest
function letter(w, c) {
  const { asks } = c,
    n = k => Math.floor(3 * unit(w, 'caller', c.id, k)),
    p = at(w, c.place),
    hands = about(c.hands),
    begin = (
      c.talk
        ? [
            `We hear good accounts of the trade at ${p}, and would put up ${A(c.way)} there for about ${hands} hands.`,
            `Our traveller tells us that ${A(c.way)} does well with you. We are in the same trade and in want of ground.`,
            `We have been over the ground at ${p} and could begin there with ${hands} hands.`,
          ]
        : [
            `Your letter about ground at ${p} has been handed to us. We could begin there with ${hands} hands.`,
            `We are in want of ground for ${A(c.way)} and have been over the plot at ${p}. It would do.`,
            `In reply to yours, we have had it in mind for some time to put up ${A(c.way)} for about ${hands} hands.`,
          ]
    )[n('begin')],
    ask = asks.years
      ? [
          `We should have to be let off the rates for ${few(asks.years)} years.`,
          `Elsewhere we have been promised ${few(asks.years)} years without rates.`,
          `We could not pay rates for the first ${few(asks.years)} years.`,
        ][n('ask')]
      : asks.loan
        ? `We should want ${pounds(asks.loan)} lent to us when we open.`
        : 'We should expect to have the ground for nothing.',
    gift = asks.bonus
      ? ` ${
          [
            `Another town has offered us ${pounds(asks.bonus)} towards the building, and we should look for as much from you.`,
            `We should need ${pounds(asks.bonus)} towards the building. We have been offered it elsewhere.`,
            `We could not build there for less than ${pounds(asks.bonus)} towards the cost of it.`,
          ][n('gift')]
        }`
      : '',
    list = [
      asks.ground < 1 ? 'the ground for nothing' : `the ground for ${pounds(asks.ground)}`,
      ...(asks.years ? [`no rates for ${few(asks.years)} years`] : []),
      ...(asks.bonus ? [`${pounds(asks.bonus)} towards the building`] : []),
      ...(asks.loan ? [`${pounds(asks.loan)} lent at ${asks.rate} per cent`] : []),
    ];
  c.text = `${begin} ${ask}${gift}`;
  c.docket = `${c.name}. ${Cap(called(c.way))} at ${p}, about ${hands} hands. They ask ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}.`;
}
const nobodys = (w, u) => {
  const L = NAMES.filter(n => !Object.values(w.firms).some(f => f.name === n));
  return (L.length ? L : NAMES)[Math.floor(u * (L.length || NAMES.length))];
};
function answered(w, q) {
  const E = w.econ,
    id = 'c' + (E.nextCaller = (E.nextCaller ?? 0) + 1),
    u = k => unit(w, 'caller', id, k),
    { way, place, plot } = q,
    r = recipe(w, way),
    // No larger than can be built in three or four years with the men there are
    men = Object.values(heads(w)).reduce((a, n) => a + n, 0) * 0.15 + heads(w)[place] * 0.6,
    most = (men * 42 * E.wage) / 0.35 / (r.plant / suited(w, way, place).work),
    hands = Math.max(5, Math.round(Math.min(r.usual * (0.5 + 0.7 * u('hands')), most))),
    fits =
      kitFor(way, hands) === kitFor(way, r.usual) ||
      holds(kitFor(way, hands), localPoly(w, w.plots[plot]), w.plots[plot].street),
    n = fits ? hands : Math.round(r.usual),
    size = Math.round((n / suited(w, way, place).work) * 100) / 100,
    { plant } = setUp(w, way, place, size),
    // They know their trade. What they would have to clear to come is less for some than for others
    y = promise(worldLater(w), ways(w), way, place, undefined, size),
    // What the rates here are above those elsewhere they reckon for twenty years, and a good road is worth something
    here = (0.45 * above(w) - 0.05 * reached(w, place)) * plant,
    // Every town wants a works. One in four has no better offer, and who comes by themselves has made up their mind
    other = q.talk || u('offers') < 0.25 ? 0 : (0.07 + 0.15 * u('other')) * plant,
    short = (0.12 + 0.14 * u('wants') - y) * plant * 2.5 + here,
    least = Math.max(0, short) + other;
  if (short > 0.2 * plant) return null;
  const c = {
      ...{ id, t: w.t, until: w.t + LASTS, way, place, plot, hands: n, size, plant: Math.round(plant), tries: 0 },
      name: nobodys(w, u('name')),
      least: Math.round(least),
      ...(q.talk ? { talk: true } : {}),
    },
    wish = c.least + plant * (0.03 + 0.1 * u('asks')),
    price = priceOf(w, c),
    off = years => rateOf(w, c) * years * (1 - 0.03 * years),
    years = clamp(Math.round((wish * 0.35) / Math.max(1, rateOf(w, c))), 0, 7),
    free = wish - off(years) > price * 0.5,
    left = wish - off(years) - (free ? price : 0),
    rate = Math.max(1, Math.round((w.econ.bank - 1) * 2) / 2),
    // Money in hand rather than money lent: a loan has to be paid back
    bonus = left > 150 ? Math.round((left * (0.75 + 0.25 * u('gift'))) / 50) * 50 : 0,
    rest = left - bonus;
  c.asks = {
    ground: free ? 0 : Math.round(price),
    years,
    bonus,
    loan:
      rest > 60
        ? Math.round(clamp(rest / (0.07 + 0.03 * (w.econ.bank + 1.5 - rate)), 200, plant * 0.4) / 100) * 100
        : 0,
    rate,
  };
  letter(w, c);
  return c;
}
// What a trade clears here gets about: a commercial traveller needs no books to see who is building on. It takes a year
// or two of very good years until somebody comes of it, and five or six of fairly good ones
const USUAL = 0.14,
  ENOUGH_TALK = 4;
function talk(w) {
  const E = w.econ,
    T = (E.talk ??= {}),
    of = {},
    // They hear sooner of a place that carriers and travellers like to come to
    road = 0.03 * Math.max(0, ...Object.keys(w.places).map(p => reached(w, p)));
  for (const f of Object.values(w.firms))
    if (f.open && G.trades[f.way] && recipe(w, f.way).kind === 'works' && f.books.length > 11)
      (of[f.way] ??= []).push(f);
  for (const way of new Set([...Object.keys(T), ...Object.keys(of)])) {
    const F = of[way] ?? [],
      plant = F.reduce((a, f) => a + f.plant, 0),
      y = plant ? F.reduce((a, f) => a + f.books.slice(-12).reduce((s, b) => s + b.profit, 0), 0) / plant : 0;
    T[way] = Math.round(100 * clamp((T[way] ?? 0) + Math.min(y, 0.8) + road - USUAL, 0, 9)) / 100;
    if (!T[way]) delete T[way];
  }
  if (w.t % 3 || E.asked || E.callers) return;
  const way = Object.keys(T)
    .filter(way => T[way] >= ENOUGH_TALK && known(w, way))
    .sort((a, b) => T[b] - T[a] || (a < b ? -1 : 1))[0];
  if (!way) return;
  const busy = new Set(E.sites.map(s => s.plot)),
    hands = recipe(w, way).usual,
    first = of[way][0].place,
    p = Object.values(w.plots)
      .filter(
        p =>
          p.owner === US &&
          p.gone == null &&
          !p.building &&
          !p.rough &&
          !p.held &&
          !(p.lease?.until > w.t) &&
          !busy.has(p.id) &&
          (p.use === 'works' || kitFor(way, hands) === 'barn') &&
          holds(kitFor(way, hands), localPoly(w, p), p.street),
      )
      .sort((a, b) => (b.place === first) - (a.place === first) || reached(w, b.place) - reached(w, a.place))[0];
  if (!p) return;
  T[way] = 1;
  p.held = true;
  (E.asked ??= []).push({ way, place: p.place, plot: p.id, t: w.t, due: w.t + 1, talk: true });
}
export function come(w) {
  const E = w.econ;
  talk(w);
  for (const q of [...(E.asked ?? [])]) {
    if (q.due > w.t) continue;
    E.asked = E.asked.filter(o => o !== q);
    const p = w.plots[q.plot],
      c = p && p.gone == null && !p.building && p.owner === US && answered(w, q);
    if (c) {
      (E.callers ??= []).push(c);
      news(w, `${c.name} have written about ground for ${A(c.way)} at ${at(w, c.place)}`, {
        place: c.place,
        caller: c.id,
      });
    } else {
      if (p) delete p.held;
      if (!q.talk)
        news(w, `No firm Outside has any wish to put ${A(q.way)} at ${at(w, q.place)}`, { place: q.place });
    }
  }
  for (const c of [...(E.callers ?? [])])
    if (w.t >= c.until) {
      // It was worth their while without us all along
      if (!c.least) settle(w, c, { ground: priceOf(w, c) });
      else leaves(w, c, 'They have heard nothing from us that would bring them');
    }
  const D = w.departments;
  for (const q of D?.promised ?? [])
    if (q.firm && w.firms[q.firm].open) {
      const { firm, amount, rate, months } = q.args;
      D.promised = D.promised.filter(o => o !== q);
      lend(w, US, 'firm:' + firm, amount, rate, months);
      news(w, `The Administration has lent ${pounds(amount)} to ${w.firms[firm].name}, as agreed`, { firm });
    }
  if (D?.promised && !D.promised.length) delete D.promised;
  if (E.asked && !E.asked.length) delete E.asked;
}

// ---- What the head makes of it
export function invite(x, { o, j }, beyond = false) {
  const { me, w, N } = x,
    p = me.leans.public;
  if (o.what !== 'works' || me.setting('invite') === 'hand' || w.econ.asked || w.econ.callers) return false;
  // They were sent away not long ago, and ask no less today
  if (N.cold?.[o.way] > w.t) return false;
  // beyond: we can't pay for it ourselves. Else only who believes in owners, and who would otherwise have to borrow for
  // it and doesn't like to
  if (!(p < -0.25 || (p < 0.3 && beyond) || (p < 0.2 && j.loan && me.leans.daring < 0.3))) return false;
  const ref = o.lay
      ? {
          steps: [
            { act: 'layOut', args: { ...o.lay, since: w.t } },
            { act: 'invite', args: { way: o.way, place: o.place, plot: '$0.0' } },
          ],
        }
      : null,
    about_ = {
      why: `${brought(x, o.good)} ${
        [
          'Somebody who knows the trade would do it better than we should, and with their own money.',
          'It is no business for an Administration, and there are firms that might be glad of the ground.',
          'A firm that is in the trade already would be quicker about it.',
        ][Math.floor(3 * liking(x, 'firms' + o.key))]
      }`,
      expects: `That a firm asks for ground at ${x.at[o.place].name}. It will want something for it.`,
      key: 'firm:' + o.way,
    },
    plot =
      !o.lay &&
      freeGround(x, o.place, 'works').find(p =>
        holds(kitFor(o.way, recipe(w, o.way).usual), localPoly(w, p), p.street),
      ),
    r = ref
      ? x.put('project', { ...ref, say: `Ground at ${x.at[o.place].name} for ${A(o.way)}` }, about_)
      : plot
        ? x.put('invite', { way: o.way, place: o.place, plot: plot.id }, about_)
        : { ok: false };
  if (r.why === ENOUGH) return true; // and not something else instead
  if (!r.ok) return false;
  N.rest = Math.max(N.rest ?? 0, w.t + 5);
  return true;
}

export function callers(x) {
  const { w, me, E } = x;
  for (const c of E.callers ?? []) {
    const key = 'caller:' + c.id;
    if (me.ours(key) || me.setting('admit', c.asks.loan + (c.asks.bonus ?? 0)) === 'hand') continue;
    const price = priceOf(w, c),
      ask = worth(w, c, c.asks),
      // How far they can be beaten down. An able head has it nearly right, and knows who is bluffing
      least = clamp(feel(x, key, c.least, ask * 0.9), 0, ask),
      aim = Math.min(ask, least * 1.08 + 5 + c.tries * 0.45 * (ask - least)),
      year = rateOf(w, c),
      terms = { caller: c.id, ground: price, years: 0, bonus: 0, loan: 0, rate: c.asks.rate };
    let left = least < 15 && !c.tries ? 0 : aim;
    if (left >= ask * 0.97) Object.assign(terms, c.asks);
    else {
      // What costs us nothing today comes first
      while (left > 0 && terms.years < c.asks.years) left = aim - worth(w, c, { ...terms, years: ++terms.years });
      if (left > 0) terms.ground = Math.round(Math.max(c.asks.ground, price - left));
      left = aim - worth(w, c, terms);
      if (left > 20 && c.asks.bonus) terms.bonus = Math.min(c.asks.bonus, Math.ceil(left / 50) * 50);
      left = aim - worth(w, c, terms);
      if (left > 20 && c.asks.loan)
        terms.loan = Math.min(c.asks.loan, Math.ceil(left / (0.07 + 0.03 * (E.bank + 1.5 - terms.rate)) / 100) * 100);
    }
    terms.ground = Math.round(terms.ground);
    const cost = price - terms.ground + (terms.bonus ?? 0) + terms.loan,
      v = me.sound({
        ...{ key, cost, brings: ((terms.years ? 0.4 : 1) * year) / 12 + c.hands * 0.11, after: 24 },
        worth: jobs(x, c.place, c.hands) + 0.6 * terms.loan,
      });
    if (!v.ok) {
      (x.N.cold ??= {})[c.way] = w.t + 36;
      x.put(
        'turnAway',
        { caller: c.id },
        {
          why:
            v.why === 'poor'
              ? `${c.name} ask more than it is worth to have them here.`
              : `We cannot spare what ${c.name} ask for, as things are.`,
          key,
        },
      );
      continue;
    }
    x.put('admit', terms, {
      why: `${c.name} would put up ${A(c.way)} at ${x.at[c.place].name}, with work for about ${about(c.hands)}. ${
        terms.loan || terms.bonus || terms.years >= c.asks.years
          ? 'They would not come for less.'
          : cost < 1 && !terms.years
            ? 'They ask for a good deal, and would come without it.'
            : 'They ask for more, and ought to come for this.'
      }`,
      expects: `Work for about ${about(c.hands)}${terms.years ? `, and rates of ${roughly(year)} a year from them later on` : `, and rates of about ${roughly(year)} a year`}.`,
      ...{ cost, key, months: 2 },
    });
  }
}
