// The Marrable Advertiser. When a month is over and everybody has decided, the telegrams of that day are written into
// econ.wires, and the editor's opinion of the Administration moves. In the months in which the paper comes out
// (core/press.mjs, one number in the pack) an issue is made from what all the months since the last one have left in
// the record, and laid by in econ.issues. The page shows them (page/news/); nothing it does can change a word.
// notes/news.md says how it is put together.
//   press(w, look)   does all this, as the last thing in the month (post.paper in offers.mjs). -> the issue, or null.
//                    look: for a test, told of every piece with the facts it was written from
//   issues(w)        every issue there is, the oldest first. What is in one:
//        t, n, day   the month, its number, and [year, month, day] of the first Monday.  size  'great' to 'modest'
//        lead, pieces   { kind, size, head, bank?, line?, text: [...], person?: { id, name }, and what it is about }
//                       dated: where and in which month, if the issue covers several
//        small       [{ place?, items: [{ text, dated?, and what it is about }] }]
//        works       { rows: [{ what, part, by? | why?, late? }], more }
//        offices, market, letters?, adverts?, read?     notes?  what only we should know.  (Until 2027 one letter?)
//   wires(w)         the telegrams: { t, kind, text, from, clock, read? }
//   title(w)         its name.  leads(e, w)   where a piece leads, as 'building:b63', or ''
//   unread(w)        the issues nobody has opened.  seen(w, e)   an issue, a telegram or an old cutting has been read
//   filed(w)         for the file in the drawer of letters: every issue, and the cuttings of a game from before there
//                    were issues
//   paper(w)         every piece of every issue as a line of its own, for the plain page
// What it may say, and how, is in .claude/skills/period-letters, "Local news". The words are in tables that a mod can
// add to (packs/base-1904/paper/index.mjs), the matters in press/rules.mjs and press/standing.mjs, the telegrams in
// press/wires.mjs. Only this file looks things up in the world.
import { nameOf } from './books.mjs';
import { lasting } from './facts.mjs';
import { act } from '../core/door.mjs';
import { called } from '../core/game.mjs';
import { every, out } from '../core/press.mjs';
import { pow } from '../core/sums.mjs';
import { date, throwOf } from '../core/time.mjs';
import { inHand } from '../sim/builders.mjs';
import { isLand, recipe, rough } from '../sim/index.mjs';
import { low, name as goodName, many } from './goods.mjs';
import { sterling, shillings, told, MONTHS } from '../page/words.mjs';
import { ACRES, miles, percent } from '../page/units.mjs';
import { fortune, moved, tempers, weighed } from './press/mood.mjs';
import { read } from './press/rules.mjs';
import { teller } from './press/say.mjs';
import { ADVERTS, FEATURES, LETTERS, RUMOURS } from './press/standing.mjs';
import { urgent } from './press/wires.mjs';

const US = 'administration',
  FIRST = 393, // The paper is older than the game
  ROOM = 400, // words on the page, without the boxes, in an issue of one month. One of several has more: room()
  sum = L => L.reduce((a, b) => a + b, 0);
// How much more there is to print after so many months: not as much as all of them would have filled one by one
const room = months => Math.min(2, Math.sqrt(months));
// What its readers wrote. Older issues have room for one
export const letters = q => q.letters ?? (q.letter ? [q.letter] : []);
export const title = w => `The ${w.places[w.econ.main]?.name ?? 'Marrable'} Advertiser`;
export const issues = w => w.econ.issues ?? [];
export const wires = w => w.econ.wires ?? [];

// ---- Numbers and names, as they are printed
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'],
  TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '),
  ONES = 'none one two three four five six seven eight nine'.split(' ');
export const spell = n =>
  n < 10
    ? ONES[n]
    : n < 20
      ? TEENS[n - 10]
      : n < 100
        ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
        : n.toLocaleString('en-GB');
// The first letter of a sentence, or a number of few figures in words. Not '7s', which is money
const cap = s => ((q = s.replace(/^\d\d?(?= )/, n => spell(+n))) => q[0].toUpperCase() + q.slice(1))();
const unspell = s => {
  const t = String(s).toLowerCase().replace(/,/g, '');
  if (/^\d/.test(t)) return parseInt(t);
  const word = t.match(/[a-z]+(-[a-z]+)?/)?.[0] ?? '';
  if (/^an?$/.test(word)) return unspell(t.match(/ of ([a-z-]+|\d+) /)?.[1] ?? '1');
  for (let n = 1; n < 100; n++) if (spell(n) === word) return n;
  return 0;
};
const NOUN = {
  'linen mill': 'mill',
  coal: 'colliery',
  ore: 'ore pit',
  clay: 'clay pit',
  stone: 'quarry',
  sand: 'sand pit',
  salt: 'salt works',
  cartwright: 'cart works',
};
const noun = f => NOUN[f.way] || called(f.way),
  isFarm = f => /farms$/.test(f.name) || (f.owner?.endsWith?.('-farms') && f.id === f.owner),
  a_ = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
function works(w, f) {
  // Messrs Tolley's brewery, Broome Colliery, the Tolley printworks, Mr Rudge's foundry, the Cray farms
  if (f.id === 'broome' && f.way === 'coal') return 'Broome Colliery';
  if (isFarm(f)) return 'the ' + f.name;
  const p = w.parties[f.owner];
  if (p?.kind === 'person' && f.name.startsWith(p.name + "'s ")) return 'Mr ' + f.name;
  if (f.name.endsWith(' ' + called(f.way))) return 'the ' + f.name;
  if (f.owner === US) return `the ${f.name} ${noun(f)}`;
  return `Messrs ${f.name}'${f.name.endsWith('s') ? '' : 's'} ${noun(f)}`;
}
// 'nearly four years'
const span = n => {
  const y = Math.floor(n / 12),
    r = n % 12,
    years = k => `${spell(k)} years`;
  if (n < 25 || !r) return lasting(n);
  return r < 4 ? `more than ${years(y)}` : r > 8 ? `nearly ${years(y + 1)}` : `${years(y)} and a half`;
};
const person = (w, id) => {
    const p = w.parties[id];
    return id === 'landlords'
      ? 'the private landlords'
      : id === 'broome'
        ? 'the owners of Broome Colliery'
        : p?.kind === 'farm'
          ? `the farmers of ${w.places[w.firms[id]?.place]?.name || p.name.replace(/ farms$/, '')}`
          : id === US
            ? 'the Administration'
            : id === 'outside'
              ? 'a buyer from Outside'
              : p?.kind === 'company'
                ? `Messrs ${p.name}`
                : `Mr ${p?.name || nameOf(w, id)}`;
  },
  plural = (w, id) => id === 'landlords' || id === 'broome' || ['farm', 'company'].includes(w.parties[id]?.kind);
const acres = ha => {
  const a = Math.max(1, ha * ACRES);
  return a < 20 ? spell(Math.round(a)) : spell(Math.round(a / 5) * 5);
};
const SEASON = 'winter winter spring spring spring summer summer summer autumn autumn autumn winter'.split(' ');
const quarter = x => percent(Math.round(x * 4) / 4);
const list = L => (L.length < 2 ? (L[0] ?? '') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
const ABOUT = ['place', 'building', 'field', 'plot', 'firm', 'road', 'who', 'dept'];
// What is only about the public purse is looked up in the cash book
const PURSE = /^(rates|money|loan|bonds|court|caughtup|unpaid)/;
const about = e => ({
  ...Object.fromEntries(ABOUT.filter(k => e[k] != null).map(k => [k, e[k]])),
  ...Object.fromEntries(['buildings', 'plots'].filter(k => e[k]?.length > 1).map(k => [k, e[k]])),
});

// ---- What the paper knows of the world: whatever rules.mjs and standing.mjs ask, and nothing that they don't
// prev: the month of the last issue. ago: how many months before the last one that is over the event lies that is being
// read just now. What is said of it is said as it was then
function known(w, P, L, prev) {
  const E = w.econ,
    H = E.history,
    at = date(w),
    D = w.departments,
    c = { ago: 0 },
    then_ = () => H.at(-1 - c.ago),
    book = f => f.books?.findLast(b => b.t < w.t - c.ago) ?? f.books?.at(-1);
  const name = p => w.places[p]?.name,
    when = t => `${MONTHS[date(w, t).month]}${date(w, t).year === at.year ? '' : ` ${date(w, t).year}`}`,
    // What was printed before: the month of the last piece of one of these kinds
    last = (kinds, fits, months = 60) => {
      for (const q of [...issues(w)].reverse()) {
        if (w.t - q.t > months) return null;
        const s = [q.lead, ...q.pieces].find(s => kinds.includes(s.kind) && fits(s));
        if (s) return { s, t: q.t };
      }
      return null;
    };
  // Asked for only when there is something to say of it: in two months of three there is no issue
  let hand, fares;
  Object.defineProperties(c, {
    jobs: { get: () => (hand ??= inHand(w)) },
    fares: { get: () => (fares ??= fortune(w, P).parts) },
  });
  return Object.assign(c, {
    // A month that lies between the last issue and this one, this one's own among them
    has: m => Array.from({ length: Math.max(1, w.t - prev) }, (_, i) => date(w, w.t - i).month).includes(m),
    ...{ every: every(), prev, months: Math.max(1, w.t - prev) },
    // How the editor looks at it all, and how people fare
    ...{ mood: P.mood, ...tempers(P), late: () => owned(P, 'late') },
    ...{ w, t: w.t, L, main: name(E.main), year: at.year, month: at.month, plural: id => plural(w, id) },
    ...{ n: spell, number: unspell, figure: n => n.toLocaleString('en-GB'), percent: quarter, rate: shillings, a: a_ },
    ...{ list, lasting, acres, rough, called, name, when },
    h: H.at(-1),
    then: n => H.at(-1 - n),
    pounds: s => +String(s).replace(/[£,]/g, ''),
    round: x => '£' + (Math.round(x / 50) * 50).toLocaleString('en-GB'),
    fives: x => Math.round(x / 5) * 5,
    lower: s => (/^(A|An|The|Old|New) /.test(s) ? s[0].toLowerCase() + s.slice(1) : s),
    // of: a part of it, for what it was
    price: (g, p, of = 1) => ((x = E.prices[p ?? E.main]?.[g]) => (x > 0 ? sterling(+(x * of).toPrecision(3)) : ''))(),
    sum: x => sterling(Math.round(x * 20) / 20),
    times: x => String(+(+x).toFixed(1)),
    is: s => (unspell(s) > 1 && !/^a /.test(s) ? 'are' : 'is'),
    many: g =>
      many(g) ||
      Object.keys(E.prices[E.main]).some(k => goodName(k).toLowerCase() === String(g).toLowerCase() && many(k)),
    good: low,
    newspapers: s =>
      ({ print: 'newspapers', joinery: 'doors and windows', cycles: 'bicycles', electrical: 'wire and lamps' })[s] ?? s,
    deals: g => Math.abs(E.deal?.[g] ?? 0) > 1 || Object.values(E.made).some(m => m[g] > 1),
    makes: f => recipe(w, f.way).out,
    land: f => isLand(f.way),
    // A works that is gone, or belongs to somebody else now. s: its name then
    old: (s, f) =>
      / (works|colliery|mill|foundry|brewery|tannery|shed|factory|pit|quarry|press)$|works$/i.test(s)
        ? `the ${s}`
        : `Messrs ${s}'${/s$/.test(s) ? '' : 's'} ${f ? noun(f) : 'works'}`,
    recent: (kind, id, months) => w.t - (P.talk?.[`${kind}.${id}`] ?? -99) < months,
    // What goes Outside, the dearest first
    sent: () =>
      Object.entries(E.sent ?? {})
        .filter(([, q]) => q > 1)
        .sort((a, b) => b[1] * (E.world[b[0]] ?? 0) - a[1] * (E.world[a[0]] ?? 0)),
    sends: () => ((L = c.sent()) => (L.length > 1 ? { goods: low(L[0][0]), second: low(L[1][0]) } : {}))(),
    fewer: s => (/^no$/i.test(s) ? '' : s.toLowerCase()),
    due: E.market?.due ? sterling(E.market.due) : '',
    market: Object.entries(E.market?.at ?? {}).map(([p, q]) => ({ ...q, place: name(p) })),
    // A works, and how it is called
    noun,
    works: f => ({
      ...{ works: works(w, f), noun: noun(f), anoun: a_(noun(f)), place: name(f.place), ours: f.owner === US },
      alone: f.owner === US || (w.parties[f.owner]?.kind === 'person' && f.owner !== 'landlords'),
      firm:
        f.owner === US
          ? 'the Administration'
          : /^Mr |^Broome/.test(works(w, f))
            ? person(w, f.owner)
            : f.name.endsWith(' ' + called(f.way))
              ? person(w, f.owner === 'outside' ? f.id : f.owner)
              : `Messrs ${f.name}`,
    }),
    count: f => book(f)?.hands ?? 0,
    hands(f) {
      const n = typeof f === 'number' ? f : (book(f)?.hands ?? 0);
      return n ? { hands: spell(n), one: n === 1, small: n < 8, many: n > 19 } : {};
    },
    only: f => !Object.values(w.firms).some(q => q.open && q.place === f.place && !isLand(q.way)),
    // As the month was worked. found: for how many something has been found since
    idle: (p, found = 0) =>
      ((n = Math.round((c.ago ? then_().places[p]?.idle : E.at[p]?.idle) || 0) - found) =>
        n > 14 ? spell(c.fives(n)) : '')(),
    shutFor: f => (f.closed != null && w.t - f.closed > 1 ? span(w.t - c.ago - f.closed) : ''),
    lost(f) {
      const X = L.filter(x => x.firm === f.id)
        .map(x => x.text.match(/^(.*) lost (£[\d,]+) lent/))
        .filter(Boolean);
      return X.length === 1 && X[0][2];
    },
    // Whoever did it. {who} {have} ...
    who: id => ({ who: person(w, id), have: plural(w, id) ? 'have' : 'has', are: plural(w, id) ? 'are' : 'is' }),
    named(s) {
      const id = Object.keys(w.parties).find(id => w.parties[id].name === s);
      return id ? person(w, id) : s;
    },
    // The houses or the field somebody has put up for sale. The month's record names only the works that needs the
    // money
    sale(e) {
      const s = (E.forSale || []).findLast(s => s.from === e.who && s.t === e.t);
      if (!s) return {};
      const p = s.building ? w.buildings[s.building]?.place : w.fields[s.field]?.place;
      return { place: name(p), go: s.building ? { building: s.building } : { field: s.field, place: p } };
    },
    // Roads
    road(id) {
      const l = w.roads[id];
      if (!l) return {};
      const [a, b] = [l.a, l.b].map(name),
        tons = (c.ago ? then_().links?.[id] : E.links[id]?.tonnes) ?? 0;
      return {
        ...{ a, b, road: `the road from ${a} to ${b}`, end: l.b === E.main ? a : b, hard: l.mode === 'metalled' },
        ...{ km: miles(l.km), loads: tons > 15 && spell(Math.round(tons / 10) * 10) },
      };
    },
    beforeRoad: (id, kinds) => ((q = last(kinds, s => s.road === id)) => q && when(q.t))(),
    before: (f, kinds, months) => ((q = last(kinds, s => !f || s.firm === f.id, months)) => q && when(q.t))(),
    // In the last issue at least
    told: (kind, months) =>
      ((q = last([kind], () => true, Math.max(months, w.t - prev))) => q && { ...q.s.facts, go: about(q.s) })(),
    // Buildings
    homes: e => w.buildings[e.building]?.homes ?? 0,
    ours: plot => w.plots[plot]?.owner === US,
    giver: plot => ((o = w.plots[plot]?.owner) => (o && o !== US ? c.who(o) : {}))(),
    opens: p => L.some(x => / has opened$/.test(x.text) && x.place === p),
    oursAt: e => E.sites.some(s => s.payer === US && s.place === e.place && (e.plot ? s.plot === e.plot : true)),
    reading: p =>
      Object.values(w.buildings).some(b => b.gone == null && b.place === p && /reading room/i.test(b.name ?? '')),
    plots() {
      const n = {};
      for (const p of Object.values(w.plots))
        if (p.owner === US && !p.building && p.gone == null && p.price > 0) n[p.place] = (n[p.place] || 0) + 1;
      return Object.keys(n).find(p => n[p] > 3);
    },
    // The first place of which something is so, and not always the same one
    where(f) {
      const X = Object.entries(H.at(-1).places).filter(([p, q]) => f(q, p)),
        [p, q] = X[Math.floor(throwOf(w.seed, 'where', w.t) * X.length)] ?? [];
      return p && { place: name(p), people: q.people.toLocaleString('en-GB'), go: { place: p } };
    },
    // Public works. the: as one speaks of it. want: what it waits for
    the: s => ((q = what(w, s)) => (s.kind === 'road' ? q : q.replace(/^an? /, 'the ')))(),
    lies: s => lies(w, s),
    want: j =>
      ({ money: 'money', bricks: 'bricks', builders: 'builders', gang: 'a gang to do it', papers: 'its papers' })[
        j.why
      ],
    // Is it still not done?
    undone: go =>
      c.jobs.some(j => j.ours && ['road', 'plot', 'building'].some(k => go[k] && lies(w, j.site)[k] === go[k])),
    // What we printed of when it would be done, and how that has come out. By the line that says it is finished
    kept(e) {
      const q = Object.values(P.promised ?? {}).find(q => (e.road ? q.road === e.road : q.plot === e.plot));
      if (!q) return {};
      const late = e.t + 1 - q.by;
      return late > 1 ? { lateby: spell(late), promised: when(q.by) } : { kept: true, promised: when(q.by) };
    },
    head: d => D?.of[d]?.head?.name,
    // Not a house to be had. One that was finished this month stands empty until the next, and the books don't say so
    // yet
    full: p =>
      c.h.places[p].empty < 1 &&
      !Object.values(w.buildings).some(b => b.gone == null && b.place === p && b.homes && !b.people),
    // How it stands with a place: what is empty, who wants hands, and whether anybody is building there
    folk: p => ({
      place: name(p),
      people: c.h.places[p].people.toLocaleString('en-GB'),
      before: c.then(12)?.places[p].people.toLocaleString('en-GB'),
    }),
    stand(p) {
      const q = c.h.places[p],
        homes = c.jobs.filter(
          j => j.site.place === p && j.site.kind === 'building' && j.men > 0 && w.plots[j.site.plot]?.use === 'home',
        ),
        vacant = Object.keys(c.h.places).find(k => k !== p && c.h.places[k].open > 9);
      return {
        ...{ empty: q.empty > 9 && spell(q.empty), full: c.full(p), vacant: vacant && name(vacant) },
        ...{
          building: !homes.length
            ? ''
            : `${person(w, homes[0].site.payer === 'landlords' ? 'landlords' : homes[0].site.payer.replace(/^firm:/, ''))} ${plural(w, homes[0].site.payer) ? 'are' : 'is'} building ${homes[0].site.what}`,
        },
        nobuild: !c.jobs.some(
          j => j.site.place === p && (j.site.kind === 'streets' || w.plots[j.site.plot]?.use === 'home'),
        ),
      };
    },
    relief: p =>
      ((q = E.relief?.findLast(r => r.place === p), t = w.t - c.ago) => q && q.until > t && lasting(q.until - t))(),
    // and whether they are at it still
    paid: p => !!E.relief?.some(r => r.place === p && r.until > w.t),
    // What they ask in the pound in other towns, as the news has it: to a penny of the hundred
    elsewhere: () => shillings(Math.round(E.ratesThere * 100) / 100),
    // What the rate was before it was what it is
    rateWas: () => H.findLast(h => Math.abs(h.rates - E.rates) > 0.001)?.rates,
    // Up and down between two issues comes to one of them
    rateOver: () => (E.rates > (H.find(h => h.t >= prev - 1)?.rates ?? E.rates) ? 'rates-up' : 'rates-down'),
    // What lies in the chest, when it is far more than the year will ask for
    hoard: () => ((h = H.at(-1)) => h.cash > Math.max(9000, 9 * h.gave) && c.round(h.cash))(),
    owed: () => sum(E.loans.filter(l => l.to === US).map(l => l.left)),
    service: () => round(sum(E.loans.filter(l => l.to === US).map(l => l.each + (l.left * l.rate) / 1200))),
    // Who makes it here, or cannot do without it
    trades(g) {
      const F = Object.values(w.firms).filter(f => f.open && plural(w, f.owner === 'outside' ? f.id : f.owner)),
        makes = F.find(f => recipe(w, f.way).out === g),
        uses = F.find(f => !isLand(f.way) && recipe(w, f.way).use?.[g]);
      return makes ? { ours: true, user: c.works(makes).firm } : uses ? { ours: false, user: c.works(uses).firm } : {};
    },
  });
}
// A building job in words, and where it lies
function what(w, s) {
  const r = s.kind === 'road' && w.roads[s.road];
  if (r) return `the road from ${w.places[r.a].name} to ${w.places[r.b].name}`;
  return `${s.what || 'the work'} at ${w.places[s.place].name}`;
}
function lies(w, s) {
  if (s.kind === 'road') return { road: s.road };
  const b = s.building || (s.kind !== 'building' && w.firms[s.firm]?.building);
  return { place: s.place, ...(b ? { building: b } : s.plot || s.plots?.[0] ? { plot: s.plot || s.plots[0] } : {}) };
}

// ---- The matters of the month
function matters(w, c) {
  const got = [],
    notes = [],
    sums = {};
  const put = (m, e) => {
    const p = m.at ?? e?.place ?? w.firms[e?.firm]?.place;
    got.push({
      place: w.places[p]?.name,
      ...m,
      at: p,
      go: m.go ?? (PURSE.test(m.kind) ? { money: 'x' } : about(e ?? {})),
      ...(e.t == null ? {} : { ago: old_(e), ...(c.months > 1 ? { month_: monthOf(w, e.t) } : {}) }),
    });
  };
  // An office decides when the month is over, and what it did counts with that month
  const old_ = e => Math.max(0, Math.min(w.t - 1 - e.t, w.econ.history.length - 1));
  for (const e of c.L) {
    c.ago = old_(e);
    const m = read(c, e);
    c.ago = 0;
    if (m === null) continue;
    // What somebody else's pack has told, and what this paper doesn't know: as it is written
    if (m === undefined) put({ kind: 'said', w: 12, said: `${told(e.text).replace(/\.$/, '')}.`, event: e.event }, e);
    else if (m.kind === 'note')
      notes.push({
        ...(c.months > 1 ? { month: monthOf(w, e.t) } : {}),
        text: `${old(e.text)}.`,
        ...about(e),
        ...(e.letter || e.bargain ? { letter: e.letter ?? e.bargain } : {}),
      });
    else if (m.sum && w.places[e.place]) (sums[m.kind] ??= []).push([m, e]);
    // In a line that doesn't say where there is nothing to gather
    else if (!m.sum) put(m, e);
  }
  for (const [kind, X] of Object.entries(sums)) {
    const one = X.every(x => x[1].t === X[0][1].t);
    put(together(w, kind, X), {
      ...X[0][1],
      ...(X.length > 1 ? gather(X.map(x => x[1])) : {}),
      ...(one ? {} : { t: undefined }),
    });
  }
  return { got: inTurn(c, got), notes: lastOf(notes) };
}
const monthOf = (w, t) => MONTHS[date(w, Math.min(t, w.t - 1)).month];
// The same note month after month is one note, the last
const lastOf = L => {
  const by = new Map();
  for (const e of L) {
    const k = e.text.replace(/[\d£,.]+/g, '#');
    by.delete(k);
    by.set(k, e);
  }
  return [...by.values()];
};
// What follows on one another. Of each such row only the last is told, for it is how things stand; the month in which
// it
// began, if that was after the last issue, is known to it as {was}. Without this a paper of three months would say that
// a mill is on short time, and two columns on that it isn't
const ROWS = [
    ['asking', 'off', 'shut', 'foreman-failed', 'turned', 'reopened'],
    ['short', 'sixdays'],
    ['cut', 'fullpay', 'ordinary'],
    ['shift-on', 'shift-off'],
    ['starts-growing', 'growing', 'grown'],
    ['machines-ordered', 'machines'],
    ['boring', 'rock', 'coal-found'],
    ['road-ruts', 'road-mud', 'road-right', 'road-done'],
    ['leaving'],
    ['slack'],
    ['idle'],
    ['sharing'],
    ['flitting'],
    ['neglect'],
    ['drained', 'drained-done'],
    ['market-full', 'market-thin'],
    ['dues'],
    ['rates-up', 'rates-down'],
    ['money-dear', 'money-cheap'],
    ['slump', 'pickup'],
    ['schools-shut', 'schools-open'],
    ['unpaid'],
    ['court', 'caughtup'],
  ],
  // Whom it is about: a works, a road, a town. Two works that shut are two stories
  whom = m => m.go?.firm ?? m.go?.road ?? `${m.at ?? ''}${m.farm ?? ''}`;
function inTurn(c, got) {
  if (c.months < 2) return got;
  const row = m => {
      // Of the offices' own people each sort goes and comes back for itself
      const crew = { collectors: 'collectors', pumps: 'pumps', 'roadmen-gone': 'roads' }[m.kind];
      if (crew || m.kind === 'crew-back') return `crew ${crew ?? ['collectors', 'pumps', 'roads'].find(k => m[k])}`;
      const i = ROWS.findIndex(L => L.includes(m.kind));
      return i < 0 ? '' : `${i} ${whom(m)}`;
    },
    at = new Map(),
    gone = new Set();
  for (const m of got) {
    const k = row(m);
    if (!k) continue;
    const was = at.get(k);
    at.set(k, m);
    if (!was) continue;
    // A finished road is finished, whatever else was said of it
    if (was.kind === 'road-done' || (was.kind === 'shut' && m.kind === 'foreman-failed')) {
      at.set(k, was);
      gone.add(m);
      continue;
    }
    gone.add(was);
    // Of a works that is shut it says that we have told of it before, and this we haven't
    if (was.kind !== m.kind && m.kind !== 'shut' && !m.was) m.was = was.month_;
    // So much since the last issue, and not since the last time
    if (/^(rates|money)-/.test(m.kind) && was.was0) {
      m.was0 = was.was0;
      if (m.was0 === (m.now ?? '')) gone.add(m);
      else if (/^rates/.test(m.kind)) m.kind = c.rateOver();
    }
    if (m.kind === 'off' && was.kind === 'off') {
      const n = c.number(m.hands) + c.number(was.hands);
      Object.assign(m, c.hands(n), { w: 16 + 0.8 * n });
    }
  }
  return got.filter(m => !gone.has(m));
}
const old = s =>
  told(s)
    .replace(/\.$/, '')
    .replace(/\b(\d+)p(?= )/g, (_, n) => shillings(n / 100));
// The same thing in several places at once is told once
function together(w, kind, X) {
  const at = {};
  for (const [m, e] of X) (at[e.place] ??= []).push(m);
  const places = Object.keys(at),
    single = places.length === 1,
    w0 = sum(X.map(x => x[0].w));
  const many_ = (n, one) => `${n === 1 ? 'a' : spell(n)} ${one}${n === 1 ? '' : 's'}`;
  if (kind === 'homes-done') {
    const part = p =>
        ((L = at[p], n = sum(L.map(m => m.homes))) => `${L.length === 1 ? L[0].what : many_(n, 'house')}`)(),
      n = sum(X.map(x => x[0].homes)),
      one = single && at[places[0]].length === 1;
    return {
      ...{
        kind,
        w: w0,
        single,
        homes: spell(n),
        is: one && /^a /.test(part(places[0])) ? 'is' : 'are',
        what: single && part(places[0]),
      },
      list: list(places.map(p => `${part(p)} at ${w.places[p].name}`)),
      ...{
        short: single ? part(places[0]) : '',
        ours: X.every(x => x[0].ours),
        sum: true,
        at: single ? places[0] : null,
      },
      full: single && w.econ.history.at(-1).places[places[0]].empty < 1,
      mood: X.some(x => x[0].ours) ? 0.05 : 0,
    };
  }
  const n = p => sum(at[p].map(m => m.count)),
    all = sum(places.map(n));
  return {
    ...{ kind, w: w0, single, n: spell(all), shops: many_(all, 'shop'), newshops: many_(all, 'new shop') },
    ...{ one: all === 1, many: all > 1, have: all > 1 ? 'have' : 'has', are: all > 1 ? 'are' : 'is' },
    where: single
      ? `at ${w.places[places[0]].name}`
      : `(${places.map(p => `${spell(n(p))} at ${w.places[p].name}`).join(', ')})`,
    ...{ month: single && at[places[0]][0].month, sum: true, at: single ? places[0] : null },
  };
}
const gather = L => {
  const all = (one, many) => [...new Set(L.flatMap(e => e[many] ?? (e[one] ? [e[one]] : [])))];
  return {
    place: undefined,
    building: undefined,
    plot: undefined,
    buildings: all('building', 'buildings'),
    plots: all('plot', 'plots'),
  };
};

// ---- Public works: what is new, how far each is, and whether it will be done when it was said
const num = s => +String(s.id).replace(/\D/g, '');
function publicWorks(w, c, P, got) {
  const ours = c.jobs.filter(j => j.ours),
    since = P.site ?? 0,
    promised = (P.promised ??= {}),
    D = (w.departments?.done ?? []).filter(d => d.t >= c.prev);
  for (const id in promised)
    if (!ours.some(j => j.site.id === id) && w.t - (promised[id].seen ?? w.t) > 1 + c.months) delete promised[id];
  for (const { site: s, done, why } of ours) {
    const by = done && done < 120 ? w.t + done : null,
      was = promised[s.id],
      base = {
        at: s.place,
        go: lies(w, s),
        place: w.places[s.place].name,
        what: s.kind === 'road' ? c.the(s) : s.what,
      };
    if (num(s) >= since && s.kind !== 'mend') {
      const r = s.kind === 'road' && c.road(s.road),
        act_ = s.kind === 'road' ? 'road' : s.kind === 'streets' ? 'layOut' : 'build',
        its = a =>
          a.road
            ? a.road === s.road
            : a.plot && a.plot[0] !== '$'
              ? a.plot === s.plot
              : !a.place || a.place === s.place,
        d = D.find(
          d =>
            (d.act === act_ && its(d.args)) ||
            (d.act === 'project' &&
              d.args.steps?.some(q => q.act === act_ && its(q.args)) &&
              d.args.say?.includes(w.places[s.place].name)),
        );
      got.push({
        ...(c.months > 1 && s.since != null ? { month_: monthOf(w, s.since) } : {}),
        ...{
          kind: 'begun',
          ...base,
          ...(r || {}),
          road: !!r,
          by: by && c.when(by),
          cost: s.said > 20 && round(s.said),
          clerk: s.said > 20 && s.by,
          why: reason(d, P),
          mood: 0.02,
        },
        ...c.stand(s.place),
        ...{ w: (r ? 30 : 9) + (s.workAll ?? s.work ?? 0) / (r ? 60 : 25), is: c.is(base.what ?? '') },
      });
    }
    if (by && !was)
      promised[s.id] = { by, t: w.t, ...(s.road ? { road: s.road } : {}), ...(s.plot ? { plot: s.plot } : {}) };
    else if (
      was &&
      by &&
      by > w.t &&
      by - was.by > 1 &&
      (was.by <= w.t ? was.owned !== 'late' : by - was.by > 3 && !was.owned)
    ) {
      // The month has come and the thing isn't there; or it is put back long before that
      const late = was.by <= w.t;
      was.owned = late ? 'late' : 'put back';
      got.push({
        ...{
          kind: late ? 'late' : 'putback',
          w: late ? Math.min(36, 11 + (s.workAll ?? 0) / 14) : 12,
          ...base,
          the: c.the(s),
        },
        ...{
          promised: c.when(was.by),
          by: c.when(by),
          told: c.when(was.t),
          why: why && c.want({ why }),
          mood: late ? -0.12 : -0.05,
        },
      });
    }
    if (promised[s.id]) promised[s.id].seen = w.t;
  }
  P.site = w.econ.nextSite ?? 0;
  const SHORT = {
      money: 'no money',
      bricks: 'no bricks',
      builders: 'no builders',
      held: 'stopped',
      papers: 'papers not ready',
      gang: 'no gang free',
    },
    label = s =>
      s.kind === 'road'
        ? `${[w.roads[s.road].a, w.roads[s.road].b].includes(w.econ.main) ? c.road(s.road).end : `${c.road(s.road).a} to ${c.road(s.road).b}`} road`
        : s.kind === 'streets'
          ? 'New streets'
          : cap((s.what || 'Work').replace(/^an? (row of )?/, '')),
    weight = j => j.site.workAll ?? j.site.work ?? 0,
    sets = [];
  // Houses at one place are one work, however many orders they were
  for (const j of ours.filter(j => j.site.kind !== 'mend').sort((a, b) => weight(b) - weight(a))) {
    const s = j.site,
      homes = s.kind === 'building' && /house/.test(s.what ?? '') ? Math.max(1, unspell(s.what)) : 0,
      same = homes && sets.find(q => q.homes && q.L[0].site.place === s.place);
    if (same) {
      same.L.push(j);
      same.homes += homes;
    } else sets.push({ L: [j], homes });
  }
  const rows = sets
    .sort((a, b) => sum(b.L.map(weight)) - sum(a.L.map(weight)))
    .map(({ L, homes }) => {
      const s = L[0].site,
        going = L.filter(j => j.done && !j.why),
        by = going.length ? w.t + Math.max(...going.map(j => j.done)) : null,
        part = L.length > 1 ? sum(L.map(j => weight(j) * j.part)) / Math.max(1, sum(L.map(weight))) : L[0].part,
        late = going.some(j => promised[j.site.id] && w.t + j.done > promised[j.site.id].by + 1);
      return {
        what: L.length > 1 ? `${cap(spell(homes))} houses` : label(s),
        ...(s.kind === 'road' ? { from: w.places[s.place]?.name } : { at: w.places[s.place].name }),
        ...{ part: Math.round(100 * part), ...(by ? { by } : { why: SHORT[L[0].why] ?? 'waiting' }) },
        ...(L.length > 1 ? { n: L.length } : {}),
        ...(late ? { late } : {}),
        ...lies(w, s),
      };
    });
  return rows.length ? { rows: rows.slice(0, 5), more: Math.max(0, rows.length - 5) } : null;
}
// Why an office did a thing, in its own words, if they are short and haven't been heard lately
function reason(d, P, w) {
  const s = d?.why?.match(/^.+?[.?!](?= |$)|^.+$/)?.[0] ?? '';
  if (!s || s.length > 120 || /£\d.*£\d/.test(s)) return '';
  const key = s.replace(/[\d£,.]+|[A-Z][\w']+/g, '#');
  return (P.whys ??= {})[key] != null && d.t - P.whys[key] < 24 ? '' : ((P.why = key), `${old(s)}.`);
}
const heard = (P, t) => {
  if (P.why) P.whys[P.why] = t;
  delete P.why;
};

// ---- What the offices have done. Whatever the paper tells elsewhere isn't told again
function offices(w, c, P, say, printed) {
  const loans = w.econ.loans.filter(l => l.to === US && num(l) >= (P.loan ?? 0) && !l.bond),
    // What the player signed came after the last issue was made, and what an office did by itself before it
    done = (w.departments?.done ?? []).filter(d => (d.signed ? d.t >= c.prev && d.t < w.t : d.t > c.prev)),
    X = [];
  P.loan = w.econ.nextLoan ?? 0;
  const place = p => w.places[p]?.name,
    put = (kind, w_, facts, go, d) => X.push({ kind, w: w_, facts, go, d });
  for (const l of loans)
    put(
      'borrow',
      20 + l.left / 200,
      { sum: round(l.left), rate: quarter(l.rate) },
      { money: 'x' },
      done.find(d => d.act === 'borrow'),
    );
  for (const d of done) {
    const a = d.args ?? {},
      s = w.econ.sites.find(s => (a.plot ? s.plot === a.plot : false));
    if (d.act === 'repay') put('repay', 16, { sum: round(d.cost || a.amount) }, { money: 'x' }, d);
    if (d.act === 'layOut') put('layOut', 10, { place: place(a.place) }, { place: a.place }, d);
    if (d.act === 'build' && s) put('build', 8 + d.cost / 200, { what: s.what, place: place(s.place) }, lies(w, s), d);
    if (d.act === 'road') put('road', 14, c.road(a.road), { road: a.road }, d);
    if (d.act === 'buyLand' && w.fields[a.field])
      put(
        'buyLand',
        12,
        { acres: acres(w.fields[a.field].ha), place: place(w.fields[a.field].place), sum: round(d.cost) },
        { field: a.field, place: w.fields[a.field].place },
        d,
      );
    if (d.act === 'mend' && d.cost > 40)
      put('mend', 9, { sum: round(d.cost) }, a.buildings ? { building: a.buildings[0] } : {}, d);
    if (d.act === 'spend' && a.roads)
      put('spend', 13, { sum: round(a.roads), up: a.roads > (P.roads ?? 0) }, { dept: 'works' }, d);
    if (d.act === 'demolish' && w.buildings[a.building])
      put('demolish', 9, { place: place(w.buildings[a.building].place) }, { building: a.building }, d);
    if (d.act === 'invite')
      put('invite', 15, { atrade: a_(called(a.way)), place: place(a.place) }, { place: a.place }, d);
    if (d.act === 'posts' && a.want)
      put(
        'posts',
        7,
        { up: sum(Object.values(a.want)) > sum(Object.keys(a.want).map(k => w.departments.of[k]?.staff ?? 0)) },
        { dept: 'staff' },
        d,
      );
    if (d.act === 'project' && a.say)
      put(
        'project',
        40,
        { what: c.lower(a.say.split(' at ')[0].split(',')[0]), place: a.say.split(' at ')[1]?.split(',')[0] },
        { place: Object.keys(w.places).find(p => a.say.includes(w.places[p].name)) },
        d,
      );
  }
  P.roads = w.econ.budget?.roads;
  const told = k =>
    printed.some(
      s =>
        s.kind === 'begun' &&
        (k.go.road ? s.road === k.go.road : k.go.plot ? s.plot === k.go.plot : k.kind === 'project'),
    );
  let why = false;
  const out = [];
  for (const q of X.filter(q => !told(q)).sort((a, b) => b.w - a.w)) {
    if (out.length >= 3 * room(c.months) || out.some(o => o.kind === q.kind)) continue;
    const text = say('paper.did.' + q.kind, q.facts, { least: 7 });
    if (!text) continue;
    const r = !why && reason(q.d, P),
      more = r ? say('paper.did.why', { why: r }, { least: 4 }) : '';
    if (more) {
      why = true;
      heard(P, w.t);
    }
    out.push({ kind: q.kind, text: tidy(`${text} ${more}`), ...q.go, facts: { ...q.facts, why: r } });
  }
  return out;
}
const round = x => '£' + Math.round(x).toLocaleString('en-GB');

// ---- The prices: corn, coal and bricks, and whatever has moved most
function market(w, c, P, say) {
  const now = w.econ.prices[w.econ.main],
    was = P.prices,
    move = g => (was?.[g] ? now[g] / was[g] - 1 : 0),
    G = Object.keys(now).filter(g => now[g] > 0 && c.deals(g) && !['power', 'gas', 'hay', 'milk'].includes(g)),
    base = ['grain', 'coal', 'brick'].filter(g => now[g] > 0),
    more = G.filter(g => !base.includes(g)).sort((a, b) => Math.abs(move(b)) - Math.abs(move(a)) || (a < b ? -1 : 1)),
    rows = [...base, ...more.slice(0, 2)],
    word = g =>
      ((x = move(g)) =>
        !was?.[g]
          ? ''
          : x > 0.12
            ? 'much dearer'
            : x > 0.02
              ? 'dearer'
              : x < -0.12
                ? 'much lower'
                : x < -0.02
                  ? 'easier'
                  : 'firm')();
  P.prices = Object.fromEntries(
    Object.keys(now)
      .filter(g => now[g] > 0)
      .map(g => [g, +now[g].toPrecision(4)]),
  );
  const first = (way, k) => {
    const [g] = rows.filter(g => way * move(g) > 0.02).sort((a, b) => way * (move(b) - move(a)));
    return g ? say('paper.market.' + k, { goods: low(g) }, { least: 9 }) : '';
  };
  const text = was ? tidy(`${first(1, 'up')} ${first(-1, 'down')}`) || say('paper.market.same', {}, { least: 9 }) : '';
  return {
    text,
    rows: rows.map(g => [goodName(g).replace(', ', ' and '), sterling(+now[g].toPrecision(3)), word(g)]),
    building: w.econ.market?.at[w.econ.main]?.building,
    place: w.econ.main,
  };
}

// ---- Writing it
const tidy = text => {
  const s = text
    .replace(/ +/g, ' ')
    .replace(/ ([.,;:])/g, '$1')
    .replace(/([.?!]) ([“]?)([a-z])/g, (_, a, q, b) => `${a} ${q}${b.toUpperCase()}`)
    .trim();
  return s && cap(s);
};
const long = s => [s.head, s.bank, s.line, ...(s.text ?? [])].join(' ').split(/\s+/).length;
// How the Administration is called, once in a piece. An editor in a temper has a way of saying it, and so has one who
// is
// pleased. What somebody in the Offices says of it himself, in quotation marks, is left as he said it
function called_(w, say, s, key) {
  const i = s.search(/\b[Tt]he Administration\b/);
  if (i < 0 || /“/.test(s.slice(0, i)) || throwOf(w.seed, 'called', key, w.t) > 0.75) return s;
  const name = say('paper.called', {}, { least: 0, must: true });
  return name ? s.slice(0, i) + (s[i] === 'T' ? cap(name) : name) + s.slice(i + 18) : s;
}
// What is so of every matter: with capitals, and whether the paper has told of it before
const dressed = m => ({ ...m, What: m.what && cap(m.what), Post: m.post && cap(m.post), who0: m.who });
function story(w, say, m, size) {
  const F = dressed(m),
    // What comes once a year isn't said in the same words the next year
    rest = ['year', 'harvest'].includes(m.kind) ? { least: 26 } : {},
    T = (k, how) => say(`paper.${m.kind}.${k}`, F, { ...rest, ...how }),
    must = m.w >= 28,
    head = T('head', { must }),
    tell = m.kind === 'said' ? m.said : T('tell', { must });
  if (!head && m.kind !== 'said') return null;
  if (!tell) return null;
  const s = { kind: m.kind, size, head: tidy(head || m.place || 'News') };
  const bank = size !== 'small' && size !== 'modest' && T('bank'),
    line = (size === 'great' || (size === 'large' && !bank) || (size === 'large' && m.w > 44)) && T('line');
  if (bank) s.bank = tidy(bank);
  if (line) s.line = tidy(line);
  const more = (size !== 'small' || m.w > 19) && T('more'),
    // An editor who has an opinion on everything is soon not listened to. One who is beside himself doesn't think of it
    hot = Math.abs(w.econ.press.mood) > 0.5,
    view =
      (size === 'great' || (m.w > (hot ? 14 : 21) && throwOf(w.seed, 'view', m.kind, w.t) < (hot ? 0.85 : 0.62))) &&
      T('view');
  s.text =
    size === 'great' || size === 'large'
      ? [tell, `${more || ''} ${view || ''}`]
      : [
          `${tell} ${(size === 'small' && !m.why && throwOf(w.seed, 'end', m.kind, w.t) < 0.4 && view) || more || view || ''}`,
        ];
  s.text = s.text.map(tidy).filter(Boolean);
  const at = s.text.findIndex(x => /\b[Tt]he Administration\b/.test(x));
  if (at >= 0) s.text[at] = called_(w, say, s.text[at], m.kind);
  // What is of no place is of the town where the paper and the Offices are
  if (m.month_) s.dated = `${m.place ?? w.places[w.econ.main]?.name}, ${m.month_}`;
  // A piece about somebody has their picture
  if (/^head-/.test(m.kind)) s.person = { id: w.econ.press.people[m.name] ?? m.name, name: m.name };
  return Object.assign(s, m.go);
}

export function press(w, look) {
  const E = w.econ,
    I = (E.issues ??= []),
    P = (E.press ??= { mood: 0, site: E.nextSite ?? 0, loan: E.nextLoan ?? 0, roads: E.budget?.roads });
  // A game from before there were issues: nothing that lies further back than last month is news
  E.printed ??= (i => (i < 0 ? E.news.length : i))(E.news.findIndex(e => e.t >= w.t - 1));
  const fresh = E.news.slice(E.wired ?? E.printed);
  E.wired = E.news.length;
  if (E.history.length < 1) return null;

  // Every month: what it does to the editor's temper, and who has sent word. In the order in which it matters
  {
    const c = known(w, P, fresh, w.t - 1),
      { got } = matters(w, c);
    moved(w, P, got);
    got.sort((a, b) => b.w - a.w);
    const sent = urgent(w, c, got, P, teller(w, P, tempers(P)));
    if (sent.length) (E.wires ??= []).push(...sent);
  }
  if (!out(w)) return null;

  // And when the paper comes out, the issue
  const prev = I.at(-1)?.t ?? Math.max(w.t - every(), 0),
    L = E.news.slice(E.printed),
    c = known(w, P, L, prev),
    say = teller(w, P, tempers(P)),
    more = room(c.months);
  E.printed = E.news.length;
  // Whoever sits in the offices, by name: their picture goes by their id, also once they are gone
  P.people ??= {};
  for (const d of Object.values(w.departments?.of ?? {})) if (d.head) P.people[d.head.name] = d.head.id;
  const { got, notes } = matters(w, c),
    table = publicWorks(w, c, P, got),
    told = (P.told ??= {});
  got.push(...RUMOURS(c).map(m => ({ go: m.at ? { place: m.at } : {}, ...m, rumour: true })));
  // What happened long ago is a little less so, and what was told of lately is not such news again
  for (const m of got) {
    m.w = weighed(m, P.mood);
    if (m.ago && m.w < 60) m.w *= pow(0.95, m.ago);
  }
  for (const m of got) if (m.w < 60 && m.w > 14 && c.before(null, [m.kind], 8)) m.w *= 0.78;

  // The weightiest first. If it is nothing much, something that is so all the time is written about in its place
  const order = () =>
    got.sort((a, b) => b.w - a.w || throwOf(w.seed, a.kind, a.place, w.t) - throwOf(w.seed, b.kind, b.place, w.t));
  order();
  const feature = (kind, m) => ({ kind, place: w.places[m.at]?.name, ...m, go: m.go ?? (m.at ? { place: m.at } : {}) });
  for (const kind of ['year', 'harvest']) {
    const m = FEATURES[kind](c);
    if (m) got.push(feature(kind, m));
  }
  order();
  const dull = (got[0]?.w ?? 0) < 26,
    pieces = () => new Set(got.filter(m => m.w >= 14).map(m => m.kind)).size,
    X = Object.entries(FEATURES)
      .filter(([k]) => !['year', 'harvest'].includes(k))
      .map(([k, f]) => [k, f(c)])
      .filter(
        ([k, m]) => m && w.t - (told[`${k}.${m.of}`] ?? -99) > (m.same ?? 18) && w.t - (told[k] ?? -99) > (m.rest ?? 6),
      )
      .map(([k, m]) => [k, { ...m, w: weighed({ ...m, kind: k }, P.mood) }])
      .map(([k, m]) => [k, m, m.w + 7 * throwOf(w.seed, 'feature', k, w.t) + Math.min(6, (w.t - (told[k] ?? -36)) / 9)])
      .sort((a, b) => b[2] - a[2]),
    take = (x, w_) => {
      const [k, m] = x;
      got.push({ ...feature(k, m), w: w_ });
      told[`${k}.${m.of}`] = told[k] = w.t;
      X.splice(X.indexOf(x), 1);
    };
  // The leading article comes when it is due, whatever the months have brought
  for (const x of X.filter(x => x[1].always)) take(x, x[1].w);
  order();
  if (dull && X.length) take(X[0], Math.max(X[0][1].w, (got[0]?.w ?? 0) + 0.1));
  // A quarter may bring little too, and then there is room for more than one of them
  while (c.months > 2 && pieces() < 3 && X.length) take(X[0], Math.max(14, X[0][1].w));
  order();

  const day = monday(w),
    issue = { t: w.t, n: (I.at(-1)?.n ?? FIRST) + 1, day, size: '', lead: null, pieces: [], small: [] },
    size = m => (m.w >= 60 ? 'great' : m.w >= 26 ? 'large' : 'modest'),
    kinds = new Set(),
    rest = [];
  let words = 0;
  for (const m of got) {
    const n = issue.pieces.length,
      most = issue.lead ? Math.round((issue.lead.size === 'great' ? 3 : 4) * more) : 1,
      fits = !kinds.has(m.kind) && (!issue.lead || (m.w >= 14 && n < most && words < ROOM * more * 0.62));
    const s =
      fits &&
      story(
        w,
        say,
        m,
        issue.lead ? (m.w >= 26 && n < 1 && issue.lead.size !== 'great' ? 'middling' : 'small') : size(m),
      );
    if (!s) {
      say.drop();
      rest.push(m);
      continue;
    }
    say.keep();
    heard(P, w.t);
    look?.(s, m, c);
    kinds.add(m.kind);
    if (m.kind === 'buy-talk') (P.talk ??= {})[`buy-talk.${m.go.firm}`] = w.t;
    words += long(s);
    // Facts that a letter about it may want later on
    if (TOLD.has(m.kind)) s.facts = plain(m);
    if (issue.lead) issue.pieces.push(s);
    else issue.lead = s;
  }
  if (!issue.lead) {
    issue.lead = story(w, say, { kind: 'quiet', w: 30, go: {}, [SEASON[c.month]]: true }, 'modest');
    say.keep();
    look?.(issue.lead, { kind: 'quiet' }, c);
  }
  issue.size = issue.lead.size;

  issue.small = small(w, say, rest, words, look, c);
  if (table) issue.works = table;
  const done = offices(w, c, P, say, [issue.lead, ...issue.pieces, ...issue.small.flatMap(s => s.items)]);
  say.keep();
  if (done.length) {
    for (const q of done) look?.({ ...q, text: [q.text] }, { kind: 'did', ...q.facts }, c);
    issue.offices = done.map(({ facts, kind, ...q }) => q);
  }
  issue.market = market(w, c, P, say);
  say.keep();
  Object.assign(issue, post(w, c, P, say, look), adverts(w, c, P, say, got, look));
  if (notes.length) issue.notes = notes;
  I.push(issue);
  return issue;
}
const TOLD = new Set('road-done rates-up rates-down late reading-open schools-shut opened homes-done'.split(' '));
const owned = (P, how) => Object.values(P.promised ?? {}).filter(q => q.owned === how).length;
const plain = m =>
  Object.fromEntries(
    Object.entries(m).filter(([k, v]) => typeof v === 'string' && !['kind', 'works', 'noun'].includes(k)),
  );
// It comes out on the first Monday, with the post
function monday(w) {
  const { year, month } = date(w),
    first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return [year, month, 1 + ((8 - first) % 7)];
}

// The small news, place by place. What lasts longest in the mind comes first, and what can't be said afresh is left out
// Months between two lines about the same sort of thing, where it would be in every issue
const OFTEN = {
  'money-talk': 11,
  'clerks-talk': 11,
  neglect: 5,
  'drained-done': 4,
  barn: 4,
  grown: 2,
  'starts-growing': 3,
};
function small(w, say, L, words, look, c) {
  const at = new Map(),
    often = (w.econ.press.often ??= {});
  let n = 0;
  for (const m of L) {
    // What weighs something is never left out, though it be said in words that were used not long ago
    const must = c.months > 1 && m.w >= 10;
    if (!must && (n > 6 * room(c.months) || (m.w < 4 && n > 2 * c.months) || words > ROOM * room(c.months))) continue;
    // Under the name of its place a line needn't name it
    const F = {
        ...dressed(m),
        ...(m.sum ? { where: m.single ? ' ' : m.where, list: m.single ? m.short : m.list } : { where: m.where ?? ' ' }),
      },
      text = m.kind === 'said' ? m.said : say(`paper.${m.kind}.note`, F, { least: m.w > 12 ? 8 : 12, must });
    if (!text || (OFTEN[m.kind] && w.t - (often[m.kind] ?? -99) < OFTEN[m.kind])) {
      say.drop();
      continue;
    }
    say.keep();
    if (OFTEN[m.kind]) often[m.kind] = w.t;
    n++;
    words += text.split(/\s+/).length;
    look?.({ kind: m.kind, text: [tidy(text)], ...m.go }, m, c);
    const p = m.at && w.places[m.at] ? w.places[m.at].name : '';
    (at.get(p) ?? at.set(p, []).get(p)).push({
      ...{ text: tidy(text), kind: m.kind, ...m.go },
      ...(m.month_ ? { dated: m.month_, ago: m.ago } : {}),
    });
  }
  // In each place as it came. What is not of one month stands at the end
  for (const L of at.values()) {
    L.sort((a, b) => (b.ago ?? -1) - (a.ago ?? -1));
    for (const e of L) delete e.ago;
  }
  return [...at].sort((a, b) => !a[0] - !b[0]).map(([place, items]) => ({ ...(place ? { place } : {}), items }));
}

const THANKS = /^(road-good|rates-down|reading|market|new-homes|new-works)$/,
  suits = (c, k) => (c.cross ? !THANKS.test(k) : c.pleased ? THANKS.test(k) : false);
// ---- To the editor: in about every other month, so that two come together in an issue of a quarter
function post(w, c, P, say, look) {
  if (throwOf(w.seed, 'letter', w.t) < pow(0.42, c.months)) return {};
  const out = [],
    most = c.months > 2 ? (c.angry ? 3 : 2) : 1;
  const told = (P.letters ??= {}),
    X = Object.entries(LETTERS)
      .filter(([k]) => w.t - (told[k] ?? -99) > (k === 'any' ? 2 : 9))
      .map(([k, f]) => [k, f(c)])
      .filter(x => x[1])
      .sort(
        (a, b) =>
          (a[0] === 'any') - (b[0] === 'any') ||
          // The postbag is full of what people are full of
          suits(c, b[0]) - suits(c, a[0]) ||
          (told[a[0]] ?? -99) - (told[b[0]] ?? -99) ||
          throwOf(w.seed, a[0], w.t) - throwOf(w.seed, b[0], w.t),
      );
  for (const [k, { go, ...F }] of X) {
    if (out.length >= most) break;
    // Some are signed already
    const [text, own] = say('paper.letter.' + k, F, { least: 40 }).split('|'),
      by = text && (own || say('paper.signed.' + k, F, { least: 12, must: true }));
    if (!by) {
      say.drop();
      continue;
    }
    say.keep();
    told[k] = w.t;
    const letter = { text: tidy(text), by, ...go };
    look?.({ kind: 'letter', text: [letter.text], ...go }, F, c);
    out.push(letter);
  }
  return out.length ? { letters: out } : {};
}

// ---- Advertisements. Those that are news always, and one or two besides
function adverts(w, c, P, say, got, look) {
  const out = [];
  const set = (kind, F, go, how) => {
    const up = Object.fromEntries(['place', 'NAME'].filter(k => F[k]).map(k => [k.toUpperCase(), F[k].toUpperCase()])),
      firm = /^Messrs|^Mr /.test(F.works ?? '') ? F.firm : F.works,
      text = say('paper.advert.' + kind, { ...dressed(F), ...up, ...(firm ? { firm } : {}) }, how);
    if (!text) return say.drop();
    say.keep();
    const [head, body, price] = text.split('|');
    look?.({ kind: 'advert', text: [head, body, price ?? ''], ...go }, { ...F, ...up }, c);
    out.push({ kind, head, text: tidy(body), ...(price ? { price: tidy(price) } : {}), ...go });
  };
  // Nobody pays twice for what is sold
  for (const m of got.filter(m => m.advert && (!m.ago || (m.kind.endsWith('-sale') && m.place))).slice(0, 2))
    set(m.kind, m, m.go, { least: 3 });
  // now: what is offered because times are as they are. One of those goes before the brick and the beer
  const L = ADVERTS(c)
      .filter(q => w.t - ((P.ads ??= {})[q.kind] ?? -99) > (q.now ? 5 : 6))
      .sort(
        (a, b) => throwOf(w.seed, 'ad', a.kind, a.facts.firm, w.t) - throwOf(w.seed, 'ad', b.kind, b.facts.firm, w.t),
      ),
    now = L.findIndex(q => q.now),
    most = (out.length && throwOf(w.seed, 'second', w.t) >= 0.3 ? 0 : 1) + (c.months > 2 ? 1 : 0);
  if (now > 0) L.unshift(...L.splice(now, 1));
  for (let n = out.length + most, i = 0; out.length < n && i < L.length; i++) {
    const q = L[i],
      had = out.length;
    if (out.some(o => o.kind === q.kind)) continue;
    set(q.kind, q.facts, q.go);
    if (out.length > had) P.ads[q.kind] = w.t;
  }
  if (out.length < most + 1 && throwOf(w.seed, 'cure', w.t) < 0.4)
    set(throwOf(w.seed, 'own', w.t) < 0.2 ? 'subscribe' : 'cures', {}, {});
  return out.length ? { adverts: out } : {};
}

// ---- Reading it
export function leads(e, w) {
  if (e.n && e.lead) return `issue:${e.t}`;
  const k = ['building', 'field', 'plot', 'firm', 'road', 'letter', 'bargain', 'goods', 'dept', 'money', 'place'].find(
    k => e[k] && (!w || there(w, k, e[k])),
  );
  return k ? (k === 'bargain' ? 'letter' : k) + ':' + e[k] : '';
}
// What has gone since can't be gone to. Its place can
const there = (w, k, id) =>
  ({
    building: w.buildings[id] && w.buildings[id].gone == null,
    plot: w.plots[id] && w.plots[id].gone == null,
    field: w.fields[id] && w.fields[id].gone == null,
  })[k] ?? true;
export const unread = w => issues(w).filter(q => q.read == null);
export function seen(w, e) {
  if (e.read != null) return;
  const E = w.econ,
    k = ['issues', 'wires', 'cuttings', 'news'].find(k => E[k]?.includes(e));
  if (k)
    act(w, 'read', { [{ issues: 'issue', wires: 'wire', cuttings: 'cutting', news: 'news' }[k]]: E[k].indexOf(e) });
}
// Of a game from before there were issues
const before = w =>
  [
    ...(w.econ.news ?? []).filter(
      e =>
        e.t < (w.econ.issues?.[0]?.t ?? w.t) - 1 &&
        (e.slip || e.t < (w.econ.paperSince ?? 0) || (!w.econ.cuttings && !e.letter && !e.bargain)),
    ),
    ...(w.econ.cuttings ?? []),
  ].sort((a, b) => a.t - b.t);
export const filed = w => [
  ...before(w),
  ...issues(w).map(q => ({
    t: q.t,
    n: q.n,
    lead: q.lead,
    head: q.lead.head,
    text: q.lead.bank || q.lead.line || q.pieces[0]?.head || '',
    read: q.read,
  })),
];
export const paper = w => [
  ...before(w).map(e => ({ ...e, text: old(e.text) })),
  ...issues(w).flatMap(q => [
    ...[...(q.notes ?? [])].map(e => ({ t: q.t, slip: true, ...e })),
    ...q.small.flatMap(s => s.items.map(e => ({ t: q.t, head: s.place, ...e }))),
    ...(q.adverts ?? []).map(({ head, text, price, ...e }) => ({
      t: q.t,
      ...e,
      kind: 'advert',
      head,
      text: [text, price].filter(Boolean).join('. '),
    })),
    ...[...q.pieces, q.lead].map(({ size, text, ...e }) => ({ t: q.t, ...e, kind: undefined, text: text.join(' ') })),
  ]),
];
