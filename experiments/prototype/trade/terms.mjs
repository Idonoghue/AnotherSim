// What an offer can be made of, who it can be made to, and how it reads. offers.mjs is the front door; import from
// there.
// offer: { to, firm?, give: [part], ask: [part], months, from?: 'letter id' }. "give" is what we do, "ask" is what they
// do. firm: which of their works it is about, their biggest if left out. A part is { k, ... } from options().
import { name, low } from './goods.mjs';
import { travels } from '../sim/goods.mjs';
import { amount as weight, percent, tons as tons_, unit, each, part, lasting, count } from '../page/units.mjs';
import { sterling } from '../page/words.mjs';
import { date } from '../core/time.mjs';
import { roadBy } from './clauses.mjs';
import {
  US,
  clamp,
  sum,
  last,
  hash,
  party,
  firmOf,
  ownerOf,
  rows,
  now,
  outside,
  route,
  cash,
  bank,
  rents,
  freePlots,
  price as costs,
} from './books.mjs';
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const when = (w, months = 0) => {
  const { year, month } = date(w, w.t + months);
  return `${MONTHS[month]} ${year}`;
};
export const say = n => {
    const a = Math.abs(n),
      s = a >= 1000 ? 50 : a >= 200 ? 10 : a >= 60 ? 5 : 1;
    return '£' + (Math.round(a / s) * s).toLocaleString('en-GB');
  },
  exact = n => (Math.round(n * 100) / 100).toLocaleString('en-GB', { maximumFractionDigits: 2 }),
  plural = (n, a, b = a + 's') => `${Math.round(n)} ${Math.round(n) === 1 ? a : b}`,
  list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + last(a)),
  tidy = x => {
    const s = x >= 500 ? 50 : x >= 100 ? 10 : x >= 20 ? 5 : 1;
    return Math.round(x / s) * s;
  },
  Cap = s => s && s[0].toUpperCase() + s.slice(1);
export const cash_ = x =>
  Math.abs(x - Math.round(x)) < 0.004 ? '£' + Math.round(x).toLocaleString('en-GB') : sterling(x); // a sum in a bargain
// What a figure of a bargain looks like wherever it is written: in a clause, in the docket, in a sentence, on the
// estimates. f: the field of the part, or 'months' for the whole
export function figure(w, o, p, f, v) {
  return f === 'amount'
    ? cash_(v)
    : f === 'rate'
      ? percent(v)
      : f === 'share'
        ? part(v)
        : f === 'price'
          ? sterling(each(p.good, v))
          : f === 'tonnes'
            ? ['power', 'gas'].includes(p.good)
              ? weight(p.good, v)
              : tons_(v, true)
            : f === 'months' || f === 'by'
              ? lasting(v)
              : count(Math.round(v)); // hands and plots
}
const lot = p => figure(null, null, p, 'tonnes', p.tonnes),
  rateOf = p => `${figure(null, null, p, 'price', p.price)} a ${unit(p.good)}`;
export const share = part;
export const trade = w => {
    const T = (w.trade ??= {});
    T.bargains ??= [];
    T.letters ??= [];
    T.talks ??= {};
    T.seen ??= [];
    T.next ??= 1;
    T.done ??= null;
    return T;
  },
  kept = w => w.trade?.bargains || [],
  live = (w, id) => kept(w).filter(b => b.state === 'running' && (!id || b.to === id));
export const about = (w, o) => (o.firm ? w.firms[o.firm] : firmOf(w, o.to));
// a loan is paid back in equal parts, with interest on what is left
export const first = (amount, rate, n) => amount / n + (amount * rate) / 1200,
  interest = (amount, rate, n) => (((amount * rate) / 1200) * (n + 1)) / 2;

// ---- Who they are ----
export const several = (w, id) => {
  const p = party(w, id);
  return p.kind === 'farm' || p.kind === 'shops' || /\s\S+s$/.test(p.name);
};
export const plain = (w, id) =>
  several(w, id)
    ? { I: 'We', i: 'we', me: 'us', my: 'our', My: 'Our', mine: 'ours' }
    : { I: 'I', i: 'I', me: 'me', my: 'my', My: 'My', mine: 'mine' };
// Three settled habits, always shown. The numbers beside them are the only thing they change.
export function habits(w, id) {
  const p = party(w, id),
    f = firmOf(w, id),
    h = k => p.habits?.[k] ?? hash(w.seed, id, k),
    past = rows(f || {}).slice(-24),
    bad = past.filter(r => r.profit < 0).length,
    nerve = h('nerve') < 0.4 ? 'careful' : h('nerve') < 0.78 ? 'even' : 'bold',
    owing = h('owing') < 0.35,
    close = h('books') < 0.4,
    W = { careful: [0.5, 0.35, 0.15], even: [0.33, 0.42, 0.25], bold: [0.22, 0.48, 0.3] }[nerve].slice(),
    warier = bad >= 6;
  if (warier) {
    W[0] += 0.1;
    W[2] -= 0.1;
  }
  return {
    nerve,
    owing,
    close,
    weights: W,
    says: [
      {
        careful: 'Careful. A bad year weighs more with them than a good one.',
        even: 'Level-headed. They weigh a bad year and a good one much alike.',
        bold: 'Bold. They expect things to go well.',
      }[nerve],
      ...(warier ? [`They lost money in ${bad} of the last ${past.length} months, and it has made them warier.`] : []),
      ...(owing ? ['They hate owing money.'] : []),
      ...(f && close ? ['They let nobody see their books if they can help it.'] : []),
    ],
  };
}
// How far they trust us to do what we promise. Read off the bargains themselves, so it can always be explained. A
// broken word fades over ten years.
export function sure(w, id) {
  let s = 0.85;
  const why = [];
  for (const b of kept(w)) {
    const fade = clamp(1 - (w.t - (b.ended ?? w.t)) / 120),
      mine = b.to === id;
    if (b.state === 'kept' && mine && b.ended > b.t) s += 0.03 * fade;
    if (b.state === 'we broke') {
      s -= (mine ? 0.35 : 0.12) * fade;
      if (fade) why.push({ mine, b });
    }
  }
  return { s: clamp(s, 0.1, 0.97), why };
}

// ---- What the parts are ----
const amount = (hi, at, o) => {
  const top = Math.max(Math.floor(hi), 10),
    step = top > 6000 ? 100 : top > 2000 ? 50 : top > 200 ? 10 : 5,
    H = Math.max(step, Math.floor(top / step) * step);
  return {
    key: 'amount',
    lo: step,
    hi: H,
    step,
    at: clamp(Math.round(at / step) * step, step, H),
    show: v => v.toLocaleString('en-GB'),
    ...o,
  };
};
const pc = (hi, at, o) => ({ key: 'share', lo: 0.05, hi, step: 0.05, at, show: v => Math.round(v * 100) + '%', ...o });
export const nextRoad = { track: 'road', marsh: 'road', road: 'metalled' };
const ROADWORD = { road: 'a made road of gravel', metalled: 'a hard stone road' },
  WAS = { track: 'dirt track', marsh: 'marsh track', road: 'made road' };
// A road in a bargain: what it is now, and what it is to be. `was` stands in the part itself, because once the work is
// done the record has forgotten
export const roadWork = (w, p) => {
  const r = w.roads[p.road],
    now = p.was || (p.mode === 'metalled' ? 'road' : nextRoad[r.mode] === p.mode ? r.mode : 'track');
  return { from: `the ${WAS[now]} from ${w.places[r.a].name} to ${w.places[r.b].name}`, into: ROADWORD[p.mode] };
};
export const roadName = (w, id) => {
  const r = w.roads[id];
  return `the road from ${w.places[r.a].name} to ${w.places[r.b].name}`;
};
// these are about a works, and end with it
export const OWN = new Set(['buy', 'supply', 'bear', 'share', 'keep', 'rates', 'road']);
// group, what it is called on each side, how it reads after "We" / "They", and anything worth saying under the slider
export const parts = {
  now: { group: 'Money', give: 'Money now', ask: 'Money now', say: (p, v) => `pay ${v.them} ${cash_(p.amount)} now` },
  month: {
    group: 'Money',
    give: 'Money each month',
    ask: 'Money each month',
    say: (p, v) => `pay ${v.them} ${cash_(p.amount)} a month`,
  },
  lend: {
    group: 'Money',
    give: 'A loan',
    ask: 'A loan',
    say: (p, v) => `lend ${v.them} ${cash_(p.amount)} at ${percent(p.rate)}`,
    note: (p, o) =>
      `Paid back a little each month: ${say(first(p.amount, p.rate, o.months))} the first, ${say(p.amount / o.months)} by the end.`,
  },
  buy: {
    group: 'A price',
    give: 'Buy what they make',
    say: (p, v) => `buy ${lot(p)} of ${v.their} ${low(p.good)} a month at ${rateOf(p)}`,
    note: () => 'We sell it at the price of the day. The gain or the loss is ours.',
  },
  supply: {
    group: 'A price',
    give: 'Supply',
    say: (p, v) => `supply ${v.them} with ${lot(p)} of ${low(p.good)} a month at ${rateOf(p)}`,
    note: () => 'We buy it at the price of the day. The gain or the loss is ours.',
  },
  bear: {
    group: 'A share',
    give: 'Bear their losses',
    say: (p, v) => `bear ${share(p.share)} of ${v.their} loss in any bad month`,
    note: () => 'They have to show us their books.',
  },
  share: {
    group: 'A share',
    ask: 'A share of the profit',
    say: (p, v) => `give ${v.them} ${share(p.share)} of the profit`,
    note: () => 'In any month when there is one. They have to show us their books.',
  },
  rates: {
    group: 'Money',
    give: 'Lower rates',
    say: (p, v) => (p.share >= 1 ? `let ${v.them} off the rates` : `take ${share(p.share)} off ${v.their} rates`),
  },
  keep: {
    group: 'Work',
    ask: 'Hands kept on',
    say: (p, v, o, w) => {
      const f = about(w, o),
        n = f ? now(w, f).hands : 0;
      return p.hands >= n && n
        ? p.hands > n
          ? `have ${p.hands} hands at work, ${p.hands - n} more than now`
          : `keep all ${p.hands} hands on`
        : `keep ${p.hands} of ${v.my} ${n} hands on`;
    },
  },
  road: {
    group: 'Something built',
    give: 'A better road',
    say: (p, v, o, w) => {
      const r = roadWork(w, p);
      return `turn ${r.from} into ${r.into} by ${when(w, p.by)}`;
    },
    note: () =>
      'We have still to make it, and to pay for it, by then. If it is late we owe them what it was worth to them.',
  },
  plots: {
    group: 'Land',
    give: 'Land of ours',
    ask: 'Land of theirs',
    say: (p, v, o, w) => `make over ${plural(p.n, 'plot')} at ${w.places[p.place].name} to ${v.them}`,
    note: () => 'Any price for it goes in as money.',
  },
  works: {
    group: 'Land',
    give: 'A works of ours',
    say: (p, v, o, w) => `make over ${w.firms[p.works]?.name || 'a works'} to ${v.them}`,
    note: () => 'The building, the machines and the cash in hand. Any price for it goes in as money.',
  },
  let: {
    group: 'Land',
    give: 'Use of our land',
    ask: 'Use of their land',
    say: (p, v, o, w) => `let ${v.them} have the use of ${plural(p.n, 'plot')} at ${w.places[p.place].name}`,
    note: () => 'It goes back at the end. Any rent goes in as money.',
  },
};
export const taken = (w, id, k, side, f, firm) =>
  sum(
    live(w, id)
      .filter(b => !firm || b.firm === firm)
      .flatMap(b => b[side])
      .filter(p => p.k === k)
      .map(f),
  ); // already promised in bargains still running
// What could go in an offer to them today, with a sensible start and the range of each slider. side: 'give' | 'ask'
export function options(w, id, side, firm, proposing = false) {
  const f = about(w, { to: id, firm }),
    open = f && f.open !== false,
    n = open && now(w, f),
    ours = proposing ? Infinity : cash(w, US),
    theirs = cash(w, id),
    O = [],
    from = side === 'give' ? ours : theirs,
    scale = n ? n.sales : Math.max(100, rents(w, id));
  const add = (k, o, fields) => {
    const P = { k, ...o };
    for (const x of fields) P[x.key] = x.at;
    O.push({
      part: P,
      fields,
      group: parts[k].group,
      name:
        parts[k][side] +
        (k === 'supply'
          ? ` ${low(o.good)}`
          : k === 'plots' || k === 'let'
            ? `, ${w.places[o.place].name}`
            : k === 'road'
              ? `, ${w.places[w.roads[o.road].a].name} to ${w.places[w.roads[o.road].b].name}`
              : ''),
    });
  };
  if (from >= 10) {
    add('now', {}, [amount(Math.min(from, Math.max(2000, scale * 6)), scale * 0.1)]);
    add('lend', {}, [
      amount(Math.min(from, Math.max(3000, scale * 8)), Math.min(from * 0.3, scale)),
      {
        key: 'rate',
        lo: 0,
        hi: 12,
        step: 0.25,
        at: Math.round((bank(w) * 100 + (side === 'give' ? 1 : 0)) * 4) / 4,
        show: percent,
      },
    ]);
  }
  // A pound a month is a material sum over two years, especially at a small works.
  add('month', {}, [
    amount(Math.max(40, Math.min(scale * 0.25, (from + scale) / 6)), scale * 0.02, { lo: 1, step: 1 }),
  ]);
  if (side === 'give' && open) {
    const room = n.size - taken(w, id, 'buy', 'give', p => p.tonnes, f.id),
      q = v => (v >= 40 ? 5 : v >= 8 ? 1 : v >= 2 ? 0.5 : 0.1),
      cent = v => (v >= 60 ? 1 : v >= 12 ? 0.5 : v >= 3 ? 0.1 : v >= 0.8 ? 0.05 : 0.01),
      fair = (v, lo, hi, g) => {
        const s = cent(v),
          r = x => Math.round(Math.round(x / s) * s * 100) / 100;
        return {
          key: 'price',
          lo: Math.max(s, r(v * lo)),
          hi: r(v * hi),
          step: s,
          at: r(v),
          show: x => `${sterling(each(g, x))} a ${unit(g)}`,
        };
      },
      tons = (v, at, g) => {
        const s = q(v),
          hi = Math.max(s, Math.floor(v / s) * s);
        return {
          key: 'tonnes',
          lo: s,
          hi: +hi.toFixed(1),
          step: s,
          at: +clamp(Math.round((v * at) / s) * s, s, hi).toFixed(1),
          show: x => `${['power', 'gas'].includes(g) ? weight(g, x) : tons_(x, true)} a month`,
        };
      };
    if (room > n.size * 0.05 && travels(n.good) !== 'local')
      add('buy', { good: n.good }, [fair(n.p, 0.7, 1.3, n.good), tons(room, 0.5, n.good)]);
    for (const [g, u] of Object.entries(n.use).sort((a, b) => b[1] * outside(w, b[0]) - a[1] * outside(w, a[0]))) {
      const v = u * n.size - taken(w, id, 'supply', 'give', p => (p.good === g ? p.tonnes : 0), f.id);
      if (v > 0.2 && u * outside(w, g) > 0.04 * n.p)
        add('supply', { good: g }, [fair(costs(w, g, f.place), 0.5, 1.2, g), tons(v, 1, g)]);
    }
    const left = 1 - taken(w, id, 'bear', 'give', p => p.share, f.id);
    if (left > 0.04) add('bear', {}, [pc(+left.toFixed(2), Math.min(0.5, left))]);
    if (n.rates > 0.5 && taken(w, id, 'rates', 'give', p => p.share, f.id) < 0.01) add('rates', {}, [pc(1, 0.5)]);
    for (const r of route(w, f.place).roads)
      if (
        nextRoad[r.mode] &&
        !w.econ.sites.some(s => s.road === r.id) &&
        !live(w).some(b => b.give.some(p => p.k === 'road' && p.road === r.id))
      )
        add('road', { road: r.id, mode: nextRoad[r.mode], was: r.mode }, [
          {
            key: 'by',
            lo: 3,
            hi: 36,
            step: 1,
            at: Math.min(36, roadBy(w, { road: r.id, mode: nextRoad[r.mode] })),
            show: v => `by ${when(w, v)}`,
          },
        ]);
  }
  if (side === 'ask' && open) {
    const most = Math.max(1, n.most, n.hands),
      low_ = most > 60 ? 5 : 1;
    add('keep', {}, [
      {
        key: 'hands',
        lo: low_,
        hi: most,
        step: 1,
        at: n.hands || most,
        show: v => (v === n.hands ? `all ${v}` : v > n.hands ? `${v}, up from ${n.hands}` : `${v} of ${n.hands}`),
      },
    ]);
    const left = 0.5 - taken(w, id, 'share', 'ask', p => p.share, f.id);
    if (left > 0.04) add('share', {}, [pc(+left.toFixed(2), Math.min(0.25, left))]);
  }
  if (!id.includes(':')) {
    if (side === 'give')
      for (const g of Object.values(w.firms))
        if (g.owner === US && g.building && (g.open || g.closed != null))
          O.push({ part: { k: 'works', works: g.id }, fields: [], group: parts.works.group, name: g.name });
    const plots = freePlots(w, side === 'give' ? US : id);
    for (const place of Object.keys(w.places)) {
      const c = plots.filter(p => p.place === place).length;
      if (c)
        for (const k of ['plots', 'let'])
          add(k, { place }, [{ key: 'n', lo: 1, hi: Math.min(c, 40), step: 1, at: 1, show: v => plural(v, 'plot') }]);
    }
  }
  return O;
}
export const like = (a, b) =>
    a.k === b.k && a.good === b.good && a.place === b.place && a.road === b.road && a.works === b.works,
  optionFor = (w, id, side, p, O = options(w, id, side)) => O.find(o => like(o.part, p));
const W3 = {
    us: { them: 'them', they: 'they', their: 'their', my: 'their' },
    them: { them: 'us', they: 'they', their: 'our', my: 'their' },
  },
  W1 = v => ({
    us: { them: v.me, they: v.i, their: v.my, my: v.my },
    them: { them: 'you', they: v.i, their: 'your', my: v.my },
  });
const LASTS = p => !['now', 'plots', 'works'].includes(p.k);
export const lasts = o => [...o.give, ...o.ask].some(LASTS);
// Has it anything that goes on until the term is out? A road doesn't: it has a date of its own
export const goesOn = p => LASTS(p) && p.k !== 'road',
  runs = o => [...o.give, ...o.ask].some(goesOn);
// The offer as one sentence. voice 'they' reads "We lend them ... They keep ...", voice 'I' is the owner reading it
// back: "you lend me ... I keep ..."
export function sentence(w, o, voice = 'they') {
  const v = plain(w, o.to),
    S = voice === 'I' ? W1(v) : W3,
    a = o.give.map(p => parts[p.k].say(p, S.us, o, w)),
    b = o.ask.map(p => parts[p.k].say(p, S.them, o, w)),
    end = runs(o) ? `, until ${when(w, o.months)}` : '';
  return voice === 'I'
    ? `${a.length ? `you ${list(a)}` : 'you give nothing'}, and ${b.length ? `${v.i} ${list(b)}` : `${v.i} promise nothing`}${end}.`
    : `${a.length ? `We ${list(a)}` : 'We give nothing'}. ${b.length ? `They ${list(b)}` : 'They give nothing'}${end}.`;
}

// Can we do our side of it today?
const handed = P => sum(P.filter(p => p.k === 'now' || p.k === 'lend').map(p => p.amount));
export function able(w, o) {
  const c = cash(w, US),
    need = handed(o.give),
    no = why => ({ ok: false, why });
  if (!Number.isSafeInteger(o.months) || o.months < 1) return no('Choose a term in whole months.');
  if (!o.to || !party(w, o.to) || [US, 'outside'].includes(o.to)) return no('Choose a private owner.');
  const f = about(w, o);
  if (o.firm && (!f || ownerOf(f) !== o.to)) return no('Those works have changed hands.');
  for (const side of ['give', 'ask']) {
    const used = new Set();
    for (const p of o[side]) {
      const key = [p.k === 'let' ? 'plots' : p.k, p.place, p.good, p.road, p.works].join('|');
      if (!parts[p.k]?.[side] || used.has(key)) return no('Use one term for each promise.');
      used.add(key);
      if (['now', 'month', 'lend'].includes(p.k) && !(Number.isFinite(p.amount) && p.amount > 0))
        return no('Choose a sum above zero.');
      if (p.k === 'lend' && !(Number.isFinite(p.rate) && p.rate >= 0 && p.rate <= 12))
        return no('Choose a rate between zero and twelve per cent.');
      if (['plots', 'let'].includes(p.k) && (!w.places[p.place] || !Number.isInteger(p.n) || p.n < 1 || p.ids))
        return no('Choose empty plots by place.');
      if (p.k === 'keep' && !(Number.isInteger(p.hands) && p.hands > 0)) return no('Choose how many hands.');
      if (['bear', 'share', 'rates'].includes(p.k) && !(Number.isFinite(p.share) && p.share > 0 && p.share <= 1))
        return no('Choose a share of up to 100 per cent.');
      if (
        ['buy', 'supply'].includes(p.k) &&
        !(Number.isFinite(p.price) && p.price > 0 && Number.isFinite(p.tonnes) && p.tonnes > 0)
      )
        return no('Choose a quantity and a price.');
      if (
        p.k === 'works' &&
        (w.firms[p.works]?.owner !== US ||
          o.to.includes(':') ||
          !(w.firms[p.works].open || w.firms[p.works].closed != null))
      )
        return no('That works is not ours to sell to them.');
      if (
        p.k === 'road' &&
        (!Number.isInteger(p.by) ||
          p.by < 1 ||
          !w.roads[p.road] ||
          nextRoad[w.roads[p.road].mode] !== p.mode ||
          w.econ.sites.some(s => s.road === p.road) ||
          live(w).some(b => b.give.some(q => q.road === p.road)))
      )
        return no('That improvement is no longer available.');
    }
  }
  if (!o.give.length && !o.ask.length) return no('There is nothing in it yet.');
  if (need > c) return no(`We have only ${say(c)} in hand.`);
  for (const p of o.give) {
    if ((p.k === 'plots' || p.k === 'let') && freePlots(w, US, p.place).length < p.n)
      return no(`We have not got ${plural(p.n, 'empty plot')} at ${w.places[p.place].name}.`);
    if (p.k === 'road' && p.by > o.months) return no('The road must be finished before the agreement ends.');
  }
  return { ok: true };
}
// What makes it impossible for them, whatever it is worth
export function blocks(w, o, f = about(w, o)) {
  const v = plain(w, o.to),
    out = [],
    c = cash(w, o.to),
    open = f && f.open !== false,
    n = open && now(w, f);
  if (handed(o.ask) > c) out.push(`${v.I} have only ${say(c)} in hand.`);
  if (!open && [...o.give, ...o.ask].some(p => OWN.has(p.k)))
    out.push(f ? `${v.My} works is shut.` : `${v.I} have no works.`);
  for (const p of o.ask) {
    if ((p.k === 'plots' || p.k === 'let') && freePlots(w, o.to, p.place).length < p.n)
      out.push(`${v.I} have not got ${plural(p.n, 'empty plot')} at ${w.places[p.place].name}.`);
    if (open && p.k === 'share' && p.share + taken(w, o.to, 'share', 'ask', p => p.share, f.id) > 0.5001)
      out.push(`${v.I} should have nothing left to work for.`);
    if (open && p.k === 'keep' && p.hands > Math.max(n.hands, n.most) * 1.01 + 1)
      out.push(`${v.I} have not room for ${p.hands} hands.`);
  }
  if (open)
    for (const p of o.give) {
      if ((p.k === 'bear' || p.k === 'rates') && p.share + taken(w, o.to, p.k, 'give', q => q.share, f.id) > 1.0001)
        out.push('Part of that is covered already.');
      if (
        p.k === 'supply' &&
        (!n.use[p.good] ||
          p.tonnes + taken(w, o.to, 'supply', 'give', q => (q.good === p.good ? q.tonnes : 0), f.id) >
            n.use[p.good] * n.size + 0.01)
      )
        out.push(`${v.I} do not use so much.`);
      if (p.k === 'buy' && p.good !== n.good) out.push(`${v.I} do not make that.`);
      if (p.k === 'buy' && p.tonnes > n.size - taken(w, o.to, 'buy', 'give', p => p.tonnes, f.id) + 0.01)
        out.push(`${v.I} do not make so much.`);
    }
  return out;
}
