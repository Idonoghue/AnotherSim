// What somebody writing to us could truthfully mention today: their own books, their place, the year, and how it has
// gone between us. Reads only.
// Everything comes back ready to be written down, so that a letter can't get a figure wrong: numbers for deciding with
// are in F.n, words for writing are everywhere else.
import { US, sum, last, lastRow, cash, outside, price as costs, debt, loansOf, nameOf } from './books.mjs';
import { low as GOODNAME, many as MANY } from './goods.mjs';
import { shillings, sterling, MONTHS } from '../page/words.mjs';
import { date, starts } from '../core/time.mjs';
import { tons, part, lasting } from '../page/units.mjs';
export { part, lasting };
import { letIn, lit, census, owed } from '../sim/index.mjs';

const WORDS = [
  'none',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];
const TEENS = ['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
  TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'],
  spell = n => (n < 13 ? WORDS[n] : n < 20 ? TEENS[n - 13] : TENS[(n / 10) | 0] + (n % 10 ? '-' + WORDS[n % 10] : ''));
export const cap = s => {
    s = s.replace(/^\d\d?(?![\d¼½¾,.])/, n => spell(+n));
    return s[0].toUpperCase() + s.slice(1);
  },
  few = n => WORDS[n] || n.toLocaleString('en-GB');
const rough = x =>
  x > 0.97
    ? 'the whole of'
    : x > 0.85
      ? 'nearly all of'
      : x > 0.7
        ? 'three quarters of'
        : x > 0.6
          ? 'two thirds of'
          : x > 0.43
            ? 'half'
            : x > 0.29
              ? 'a third of'
              : x > 0.2
                ? 'a quarter of'
                : 'part of'; // about how much of a works
export const rate = x => {
  const n = Math.floor(x + 1e-9),
    q = Math.round((x - n) * 4);
  return `${n || (q ? '' : 0)}${['', '¼', '½', '¾'][q] || ''} per cent`;
};
// some(): what is in hand, never more than there is
export const whole = x => '£' + Math.round(x).toLocaleString('en-GB'),
  some = x => whole(x >= 1000 ? Math.floor(x / 50) * 50 : x >= 200 ? Math.floor(x / 10) * 10 : x);
const price = x => sterling(x < 10 ? Math.round(x * 100) / 100 : Math.round(x)),
  paid = x => sterling(Math.round(x * 100) / 100),
  tonnes = x => tons(Math.round(x), true);
// How long, never until when: a bargain runs from the month it is signed, and a letter may lie for three

export function facts(w, l) {
  const o = l.offer,
    id = l.to,
    f = o.firm ? w.firms[o.firm] : null,
    t = l.t,
    E = w.econ,
    H = E.history,
    m = t => date(w, t).month,
    when = t => `${MONTHS[m(t)]} ${date(w, t).year}`,
    at = f?.place || (id === 'averill' ? 'marrable' : null),
    then = H.find(h => h.t === t - 13); // the last month in the books is t - 1, and this is a year before it
  // The districts as they stand, counted afresh: the page asks for the post before the month has gone into the history,
  // and in the first month there is no history at all
  const now = {
    debt: owed(w, US),
    places: Object.fromEntries(
      Object.entries(census(w)).map(([p, c]) => [
        p,
        { people: c.people, empty: c.homes - c.lived, coal: E.prices[p].coal, shops: c.fronts.filter(lit).length },
      ]),
    ),
  };
  const N = {},
    F = {
      n: N,
      kind: l.kind,
      id,
      month: MONTHS[m(t)],
      last: MONTHS[m(t - 1)],
      year: date(w, t).year,
      reply: MONTHS[m(l.until)],
      term: lasting(o.months),
      at: at && w.places[at].name,
    };
  N.t = t;
  N.m = m(t);
  N.wet = [10, 11, 0, 1].includes(N.m);

  // The offer
  for (const [side, P] of [
    ['give', o.give],
    ['ask', o.ask],
  ])
    for (const p of P) {
      if (p.k === 'bear') F.bear = part(p.share);
      if (p.k === 'share') F.share = part(p.share);
      if (p.k === 'keep') {
        N.keep = p.hands;
        F.hands = few(p.hands);
      }
      if (p.k === 'lend') {
        F.amount = whole(p.amount);
        F.rate = rate(p.rate);
        N.amount = p.amount;
      }
      if (p.k === 'now') F.amount = whole(p.amount);
      if (p.k === 'rates') F.off = part(p.share);
      if (p.k === 'plots') {
        N.plots = p.n;
        F.plots = p.n > 1 ? `${few(p.n)} plots` : 'a plot';
      }
      if (p.k === 'works') F.works = w.firms[p.works].name;
      if (p.k === 'buy') {
        F.tonnes = tons(p.tonnes, true);
        F.fixed = price(p.price);
        F.good = GOODNAME(p.good);
      }
      if (p.k === 'road') {
        const r = w.roads[p.road],
          a = w.places[r.a].name,
          b = w.places[r.b].name;
        F.within = lasting(p.by);
        F.ends = `from ${a} to ${b}`;
        F.old = r.mode === 'marsh' ? 'the marsh road' : r.mode === 'track' ? 'the track' : 'the road';
        F.made = p.mode === 'road' ? 'a made road' : 'a hard stone road';
        F.proper = p.mode === 'road' ? 'a proper road' : F.made;
        F.far = b;
        N.wear = r.wear;
        N.marsh = r.mode === 'marsh';
        N.track = r.mode === 'track';
      }
    }
  const S = l.say || {};
  if (S.good) F.sells = GOODNAME(S.good); // what their price is the price of: not every farm lives by corn
  if (S.was != null) {
    F.rateWas = shillings(S.was);
    F.rateNow = shillings(S.now);
  }
  if (S.cut) {
    N.cut = Math.min(S.cut, N.keep || S.cut);
    F.cut = few(N.cut);
  }
  if (S.at) {
    F.low = price(S.at);
    N.low = S.at;
  }
  if (S.save) F.save = whole(S.save);
  N.cash = cash(w, id);
  F.cash = N.cash < 5 ? 'next to nothing' : some(N.cash);

  // Their works or farms, from the books. One that has only just begun again has no month behind it
  if (f?.books.length) {
    const b = f.books,
      r = lastRow(f),
      y = b.length > 12 ? b[b.length - 13] : null,
      year = b.slice(-12),
      top = year.slice(0, -1).reduce((a, x) => (!a || x.price > a.price ? x : a), null);
    N.hands = r.hands;
    F.hands ??= few(r.hands);
    N.profit = r.profit;
    F.profit = whole(Math.abs(r.profit));
    N.losses = year.filter(x => x.profit < 0).length;
    F.losses = few(N.losses);
    N.year = sum(year.map(x => x.profit));
    F.yearly = whole(Math.abs(N.year));
    N.months = year.length;
    N.price = f.got || r.price;
    F.price = price(N.price);
    F.sold = tonnes(r.sold ?? r.out);
    F.rates = r.rates > 0.3 ? paid(r.rates) : '';
    N.owes = debt(w, id);
    F.owes = whole(N.owes);
    N.heap = (f.stock?.[S.good] || 0) / Math.max(0.01, r.sold ?? r.out);
    F.heap = tonnes(f.stock?.[S.good] || 0);
    N.thin = f.thin;
    N.cleared = r.interest < 0.005 && (b[b.length - 2]?.interest || 0) > 0.005; // the last of a loan went this month
    if (top && top.price > r.price * 1.02) {
      F.top = price(top.price);
      F.topMonth = MONTHS[m(top.t)];
      N.fell = 1 - r.price / top.price;
      N.topProfit = top.profit;
      F.topProfit = whole(top.profit);
    }
    if (y) {
      N.hands0 = y.hands;
      F.hands0 = few(y.hands);
      F.price0 = price(y.price);
      N.up = r.price / y.price - 1;
    }
    if (N.cut) F.piece = rough(N.cut / N.keep);
    if (N.low >= N.price) {
      F.low += ' Outside';
      F.lowNow = price(outside(w, S.good));
    } // they get less at the gate than the price they watch
    const P = now.places[f.place],
      P0 = then?.places[f.place];
    N.empty = P.empty;
    F.empty = few(P.empty);
    N.empty0 = P0?.empty;
    F.coal = price(costs(w, 'coal', f.place));
    if (P0) {
      F.coal0 = price(P0.coal);
      N.coal = P.coal / P0.coal - 1;
      N.folk = P.people - P0.people;
      F.lostFolk = few(Math.abs(N.folk));
    }
    F.folk = P.people.toLocaleString('en-GB');
    N.dearCoal = now.places.marrable && P.coal < now.places.marrable.coal - 0.1;
    N.shops = P.shops;
    const M = E.market?.at?.marrable;
    N.stalls = sum((M?.from || []).filter(x => x.what === 'farms' && x.place === f.place).map(x => x.n));
    if (N.stalls) {
      F.stalls = few(N.stalls);
      F.dues = paid(N.stalls * E.market.due);
    }
    const way = Object.values(w.roads).find(
      r => (r.a === 'marrable' && r.b === f.place) || (r.b === 'marrable' && r.a === f.place),
    );
    N.rut = way?.wear || 0;
    N.field = sum(
      Object.values(w.fields)
        .filter(x => x.place === f.place && x.gone != null && x.gone > t - 12 && x.gone > 0)
        .map(x => x.ha),
    );
    F.field = N.field.toFixed(1).replace(/\.0$/, '');
  }
  // The year and the district
  N.harvest = E.harvest;
  F.short = few(Math.round(Math.abs(1 - E.harvest) * 100));
  N.newCorn = N.m >= 8;
  N.slump = E.slump.left > 0 && E.slump.now > 0.04;
  N.bank = E.bank;
  F.bank = rate(Math.round(E.bank * 4) / 4);
  if (then) {
    N.bankUp = E.bank - then.bank;
    F.bank0 = rate(Math.round(then.bank * 4) / 4);
    N.rates = E.rates - then.rates;
    F.rate0 = shillings(then.rates);
  }
  F.poundage = shillings(E.rates);
  N.debt = now.debt;
  F.debt = some(now.debt);
  N.unpaid = E.marks.filter(x => x > t - 12).length;
  N.sites = E.sites.filter(s => s.kind === 'building').length;
  F.sites = few(N.sites);
  N.roads = E.budget.roads / (E.roadsNeed || 1);
  const all = p => sum(Object.values(p.places).map(x => x.empty));
  N.allEmpty = all(now);
  F.allEmpty = few(N.allEmpty);
  if (then) {
    N.allEmpty0 = all(then);
    F.allEmpty0 = few(N.allEmpty0);
  }
  const town = now.places.marrable;
  if (town) {
    N.townEmpty = town.empty;
    F.townEmpty = few(town.empty);
  }
  const mine = w.firms;
  for (const [k, i] of [
    ['mill', 'pallister'],
    ['foundry', 'ockenden'],
    ['brewery', 'tolley'],
  ]) {
    const b = mine[i]?.open && mine[i].books;
    if (b?.length) {
      N[k] = last(b).hands;
      F[k] = few(N[k]);
      if (b.length > 12) {
        N[k + 0] = b[b.length - 13].hands;
        F[k + 0] = few(N[k + 0]);
      }
    }
  }
  const shut = Object.values(w.firms).filter(x => !x.open && x.closed > t - 12 && x.id !== o.firm)[0];
  if (shut) F.shut = shut.name;
  if (id === 'landlords') {
    const B = Object.values(w.buildings).filter(b => b.gone == null && b.owner === id && b.homes);
    N.houses = sum(B.map(b => b.homes));
    F.houses = N.houses.toLocaleString('en-GB');
    N.vacant = sum(B.map(b => b.homes - letIn(b)));
    F.vacant = few(N.vacant);
    N.shabby = sum(B.filter(b => b.people && (b.state.vac || b.state.ruin)).map(b => b.homes));
    F.shabby = few(N.shabby);
  }
  if (id === 'averill') N.longfield = w.fields.longfield?.owner === id && w.fields.longfield.gone == null;
  F.age = n => n + F.year - starts(w)[0];

  // Between us. Letters first, then bargains
  const L = (w.trade?.letters || []).filter(x => x.to === id && x.id !== l.id && x.t < t),
    p = last(L),
    B = (w.trade?.bargains || []).filter(b => b.to === id && b.state !== 'running').sort((a, b) => a.ended - b.ended),
    g = last(B);
  N.count = L.length;
  F.count = few(L.length);
  F.times = [
    '',
    'first',
    'second',
    'third',
    'fourth',
    'fifth',
    'sixth',
    'seventh',
    'eighth',
    'ninth',
    'tenth',
    'eleventh',
    'twelfth',
  ][L.length + 1];
  N.silent = 0;
  for (let i = L.length - 1; i >= 0 && L[i].state === 'lapsed'; i--) N.silent++;
  if (p) {
    F.wrote = when(p.t);
    N.ago = t - p.t;
    const recent = N.ago <= 30;
    F.lapsed = recent && p.state === 'lapsed';
    F.declined = recent && p.state === 'declined';
    N.same = p.kind === l.kind;
    const good = S.good,
      was = good && H.find(h => h.t === p.t - 1)?.world[good];
    if (was) {
      F.was = price(was);
      F.is = price(outside(w, good));
      N.moved = outside(w, good) / was - 1;
    }
  }
  if (g && (!p || g.ended >= p.t)) {
    F.ended = when(g.ended);
    F.broke = g.state === 'we broke';
    F.kept = g.state === 'kept' && !g.missed.us;
    F.late = g.state === 'kept' && g.missed.us > 0;
    F.theirs = g.state === 'they broke';
    F.loan = g.ask.some(x => x.k === 'lend');
  } else
    for (const b of B)
      if (b.state === 'we broke') {
        F.once = when(b.ended);
      } // an old break is never quite forgotten
  const own = Object.values(w.firms).filter(x => x.owner === id),
    gone = !own.some(x => x.open) && own.sort((a, b) => b.closed - a.closed)[0];
  if (gone?.closed != null) {
    F.closed = when(gone.closed);
    N.asked = L.filter(x => x.kind === 'fall' || x.kind === 'short').length;
  }
  // What they have really done with their money in the last two years, from sim/owners.mjs: F.did.<k> is when
  F.did = {};
  for (const d of w.econ.owners?.[id]?.did || [])
    if (d.t > t - 24 && d.t < t) {
      F.did[d.k] = when(d.t);
      if (d.k === 'found') F.son = /\ba son\b/.test(d.text);
    }
  // What stands round the asking: who is out of work there, what the bank said, what has been done already, where our
  // own men are
  if (f) {
    N.idle = Math.round(E.at[f.place]?.idle || 0);
    F.idle = few(N.idle);
    F.refused =
      f.borrowed != null && f.borrowed > t - 9 && !E.loans.some(x => x.to === 'firm:' + f.id && x.since === f.borrowed);
    N.pay = f.pay || 1;
    F.cutPay = f.cutPay > t - 12 ? when(f.cutPay) : '';
    F.shortWeek = (f.hours || 1) < 0.95;
    F.piece2 = N.pay < 0.97 ? `${few(Math.round((1 - N.pay) * 100))} per cent` : '';
  }
  {
    const r = E.sites.find(x => x.kind === 'road' && !o.give.some(p => p.road === x.road)),
      a = r && w.roads[r.road];
    if (a) F.otherRoad = `the road from ${w.places[a.a].name} to ${w.places[a.b].name}`;
  }
  F.shutAt = shut && shut.place === f?.place ? shut.name : '';
  if (p)
    F.matter = {
      road: 'the road',
      idle: 'a loan',
      short: 'a loan',
      fall: 'keeping the hands on',
      ahead: 'selling ahead',
      plots: 'the plots',
      rates: 'the rates',
      works: 'the works',
    }[p.kind];
  {
    const x = L.filter(x => x.kind === 'road' && l.kind === 'road').at(-1);
    if (x) {
      F.road1 = when(x.t);
      F.worse = l.wear > (x.wear ?? 0.3) + 0.1;
    }
    F.cutOff = !!l.shut;
  }
  F.open = S.open;
  N.lostRoad = L.some(x => x.kind === 'road' && x.state !== 'taken');
  N.trackYet = w.roads['lowmere-gant']?.mode === 'track';
  // For a letter that stands in the middle of something
  {
    const k = w.trade?.talks?.[o.firm ? `${id}|${o.firm}` : id];
    // terms of ours they would not take
    if (k?.tries && k.t < t && k.t > t - 18 && !(g?.t >= k.t)) F.offered = when(k.t);
    const h = (w.trade?.bargains || [])
      .filter(b => b.to !== id && b.t < t && b.t > t - 24 && b.state !== 'we broke' && b.give.some(p => p.k === 'bear'))
      .at(-1);
    // somebody whose losses we share
    if (h) F.helped = `${/farms$/.test(nameOf(w, h.to)) ? 'the ' : ''}${nameOf(w, h.to)}`;
    F.shared = g?.give.some(p => p.k === 'bear');
    F.soldAhead = g?.give.some(p => p.k === 'buy');
    F.borrowedSince = p && E.loans.some(x => x.to === US && x.from === 'outside' && x.since > p.t);
    N.more = p && N.amount > (p.offer.ask.find(x => x.k === 'lend')?.amount || Infinity);
    N.sameSum =
      p &&
      N.amount == null &&
      (o.ask.find(x => x.k === 'now')?.amount || 0) === (p.offer.ask.find(x => x.k === 'now')?.amount || 0);
    N.save = S.save || 0;
    N.wage = E.wage;
    const D = w.econ.owners?.[id]?.did || [],
      done = D.filter(d => d.k === 'drain' && d.t > t - 20 && d.t < t - 5).at(-1);
    if (done && !E.sites.some(x => x.kind === 'drain' && x.payer === id)) F.drained = done.text.match(/ at (.+)$/)?.[1];
    F.printer = Object.values(w.firms).some(x => x.owner === id && x.open && x.way === 'printworks');
    F.readingRoom = Object.values(w.buildings).some(b => b.gone == null && b.owner === id && b.name === 'Reading room');
    F.machinesIn = !E.sites.some(x => x.kind === 'engine' && x.payer === 'firm:' + o.firm);
    F.pitDry = (w.econ.owners?.broome?.did || []).some(d => d.k === 'dry' && d.t > t - 18 && d.t < t);
    F.averillMakes = Object.values(w.firms).some(x => x.owner === 'averill' && x.open && x.way === 'machine works');
    N.lots = f && w.firms.lorrimer && (lastRow(f)?.sold || 0) > (lastRow(w.firms.lorrimer)?.sold || 0) * 1.5;
  }
  N.asks = L.filter(x => x.kind === l.kind).length;
  F.road2 = (w.trade?.letters || []).some(x => x.kind === 'road' && x.to !== id && x.t > t - 12);
  F.lorrimer = mine.lorrimer?.open;
  F.farms = (w.trade?.letters || []).some(x => x.kind === 'road' && x.to === 'lowmere-farms' && x.t > t - 14);
  if (S.good) {
    N.good = S.good;
    F.goods = GOODNAME(S.good);
    F.goodsGo = MANY(S.good) ? 'fall' : 'falls';
  }
  const plural_ = w.parties[id]?.kind === 'farm' || id === 'landlords';
  F.verb = L => L[plural_ ? 1 : 0];
  return F;
}
