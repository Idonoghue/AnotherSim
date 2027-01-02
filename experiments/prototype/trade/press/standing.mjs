// How things stand, for the paper: what it writes about when the month has brought nothing, what its readers write to
// it about, what is advertised, and what is only rumoured. Every one is asked each month whether it is so, and gives
// its
// facts if it is.
//   FEATURES[kind](c)   -> a matter as in rules.mjs, or nothing.  of: what it is about, so that the same place or road
//                       isn't told of again within a year and a half
//   LETTERS[about](c)   -> { facts, go }
//   ADVERTS(c)          -> [{ kind, facts, go }]
//   RUMOURS(c)          -> matters, every one of them so in the record, though nobody here has been told
// always: true, for a matter that is taken whenever it is there, news or no news: the leading articles. rest, same:
// months
// before the same sort, or the same thing, is written about again
// c: as in rules.mjs. h: the month just past in econ.history, and then(n) as it was n months before that
const US = 'administration',
  by = (o, f) => Object.entries(o).sort((a, b) => f(b[1], b[0]) - f(a[1], a[0]));

export const FEATURES = {
  // In January, for the whole year before. This one isn't for a dull month only
  year(c) {
    const a = c.h,
      b = c.then(12);
    if (!c.has(0) || !b) return;
    const since = c.t - 12,
      F = Object.values(c.w.firms).filter(f => !c.land(f)),
      names = L => c.list(L.map(f => c.works(f).works)),
      opened = F.filter(
        f => f.open && c.w.econ.news.some(e => e.firm === f.id && e.t >= since && / opened/.test(e.text)),
      ),
      shut = F.filter(f => !f.open && f.closed >= since),
      d = a.people - b.people,
      bad = Object.values(c.w.roads).filter(l => l.mode !== 'rail' && l.wear > 0.5);
    return {
      ...{
        w: 38,
        year: String(c.year - 1),
        people: c.figure(a.people),
        homes: a.homes > b.homes + 1 && c.n(a.homes - b.homes),
      },
      ...{
        up: d > 4,
        down: d < -4,
        same: Math.abs(d) < 5,
        crowded: Object.values(a.places).reduce((n, q) => n + q.empty, 0) < 0.03 * a.homes,
        moved: d > 4 && c.figure(d),
        was: c.figure(b.people),
        lost: d < -4 && c.figure(-d),
      },
      ...{
        opened: opened.length < 4 && names(opened),
        shut: shut.length < 4 && names(shut),
        s: shut.length > 1 ? '' : 's',
      },
      ...{ dearer: Math.abs(a.rates - b.rates) > 0.004, ratewas: c.rate(b.rates), rate: c.rate(a.rates) },
      ...{
        owed: a.debt > 50 && c.round(a.debt),
        roads: bad.length ? c.n(bad.length) : '',
        is: bad.length > 1 ? 'are' : 'is',
      },
    };
  },
  harvest(c) {
    // A harvest that was neither good nor bad isn't told of in the record
    if (!c.has(9) || Math.abs(c.w.econ.harvest - 1) >= 0.12) return;
    return { w: 24, usual: true, corn: c.price('grain'), market: c.main };
  },
  'worst-road'(c) {
    const [[id, l] = []] = by(
      Object.fromEntries(Object.entries(c.w.roads).filter(([, l]) => l.mode !== 'rail' && !l.shut)),
      l => l.wear || 0,
    );
    if (!l || l.wear < 0.5) return;
    return { w: 18 + 8 * l.wear, of: id, ...c.road(id), times: c.times(c.rough(l)), go: { road: id }, mood: -0.03 };
  },
  'empty-houses'(c) {
    const P = c.h.places,
      [[p, q]] = by(P, q => q.empty / Math.max(20, q.homes)),
      full = Object.keys(P).find(c.full);
    if (q.empty < 12 || q.empty / q.homes < 0.1) return;
    return {
      ...{
        w: 15 + 20 * (q.empty / q.homes),
        of: p,
        at: p,
        place: c.name(p),
        n: c.n(q.empty),
        homes: c.figure(q.homes),
      },
      ...{
        ...(c.then(12)?.places[p].people > q.people * 1.02 ? c.folk(p) : {}),
        idle: c.idle(p),
        elsewhere: full && c.name(full),
      },
    };
  },
  'full-houses'(c) {
    const [[p, q] = []] = by(
      Object.fromEntries(
        Object.keys(c.h.places)
          .filter(c.full)
          .map(p => [p, c.h.places[p]]),
      ),
      q => q.people / q.homes,
    );
    return p && { w: 20, of: p, at: p, ...c.stand(p), place: c.name(p), homes: c.figure(q.homes) };
  },
  'idle-still'(c) {
    const was = c.then(c.months)?.places,
      [[p, q]] = by(c.h.places, q => q.idle);
    if (q.idle < 20 || !(was?.[p].idle > 14)) return;
    return { w: 18 + q.idle / 20, of: p, at: p, ...c.stand(p), place: c.name(p), n: c.n(c.fives(q.idle)), mood: -0.03 };
  },
  'shut-year'(c) {
    const f = Object.values(c.w.firms)
      .filter(f => !f.open && f.closed != null && c.t - f.closed >= 12 && (c.t - f.closed) % 12 < Math.max(3, c.every))
      .filter(f => c.w.buildings[f.building]?.gone == null)
      .sort((a, b) => (b.size ?? 0) - (a.size ?? 0))[0];
    if (!f) return;
    const years = Math.floor((c.t - f.closed) / 12),
      gave = Math.max(0, ...[6, 12, 18, 24].map(n => c.then(c.t - f.closed + n)?.firms[f.id] ?? 0));
    return {
      ...{
        w: 21,
        of: f.id + years,
        old: c.old(f.name, f),
        noun: c.noun(f),
        years: c.lasting(years * 12),
        gave: gave > 7 && c.n(gave),
      },
      ...{ idle: c.idle(f.place), at: f.place, place: c.name(f.place), go: { firm: f.id } },
    };
  },
  'folk-up': c => grown(c, 1),
  'folk-down': c => grown(c, -1),
  dear: c => price(c, 1),
  cheap: c => price(c, -1),
  busy(c) {
    const was = c.then(12)?.firms ?? {},
      F = Object.values(c.w.firms).filter(f => f.open && !c.land(f) && was[f.id] > 9),
      n = f => c.h.firms[f.id] / was[f.id],
      [f] = F.sort((a, b) => n(b) - n(a));
    if (!f || n(f) < 1.25 || c.h.firms[f.id] < 30) return;
    return {
      w: 19,
      of: f.id,
      ...c.works(f),
      goods: c.good(c.makes(f)),
      at: f.place,
      hands: c.n(c.h.firms[f.id]),
      before: c.n(was[f.id]),
      go: { firm: f.id },
    };
  },
  // A public work at which nothing is done
  stuck(c) {
    const j = c.jobs.find(j => j.ours && j.why && j.why !== 'held' && j.why !== 'papers' && c.t - j.site.since > 2);
    if (!j) return;
    return {
      ...{
        w: 23,
        of: j.site.id,
        the: c.the(j.site),
        is: 'is',
        why: c.want(j),
        ago: c.n(c.t - j.site.since),
        mood: -0.05,
      },
      others: ((n = c.jobs.filter(q => q.men > 0).length) => n > 2 && c.n(n))(),
      ...{ go: c.lies(j.site), at: j.site.place },
    };
  },
  // What the district lives by
  sent(c) {
    const E = c.w.econ,
      L = c.sent(),
      back = by(E.brought ?? {}, q => q).filter(([g]) => !['power', 'gas'].includes(g))[0];
    if (L.length < 2 || !back) return;
    const [[g, q], [second]] = L,
      many = c.many(g);
    return {
      ...{
        w: 15,
        of: g,
        goods: c.good(g),
        tons: c.n(Math.round(q)),
        worth: c.round(q * E.world[g]),
        second: c.good(second),
      },
      ...{
        come: many ? 'come' : 'comes',
        come2: c.many(second) ? 'come' : 'comes',
        it: many ? 'they' : 'it',
        is: many ? 'are' : 'is',
        brought: c.good(back[0]),
        rest: 24,
      },
    };
  },
  wages(c) {
    const { wage, elsewhere } = c.w.econ,
      was = c.then(12)?.wage;
    if (Math.abs(wage / elsewhere - 1) < 0.03) return;
    return {
      ...{
        w: 14,
        of: wage > elsewhere,
        better: wage > elsewhere,
        here: c.sum(wage),
        there: c.sum(elsewhere),
        rest: 24,
      },
      before: was && Math.abs(wage / was - 1) > 0.02 && c.sum(was),
    };
  },
  debt(c) {
    const debt = c.owed(),
      { people } = c.h,
      was = c.then(12)?.debt;
    if (debt < 5000) return;
    return {
      ...{
        w: 15,
        of: '',
        owed: c.round(debt),
        each: c.sum(debt / people),
        service: c.service(),
        rest: 20,
        go: { money: 'x' },
      },
      ...{ before: was && Math.abs(was - debt) > 200 && c.round(was), less: was - debt > 200 },
    };
  },
  worn(c) {
    const [[p, q]] = by(c.h.places, q => q.worn ?? 0);
    return q.worn > 11 && { w: 16, of: p, at: p, place: c.name(p), n: c.n(q.worn) };
  },
  // Whether a road that was made a year ago has been worth it
  'road-year'(c) {
    const e = c.w.econ.news.find(e => e.road && e.t >= c.t - 14 && e.t < c.t - 11 && / is finished$/.test(e.text)),
      now = e && c.h.links[e.road],
      was = e && c.then(13)?.links[e.road];
    if (!(now > 10) || !(was > 0)) return;
    const tens = x => c.n(Math.round(x / 5) * 5);
    return {
      w: 20,
      of: e.road,
      ...c.road(e.road),
      before: tens(Math.max(5, was)),
      loads: tens(now),
      up: now > was * 1.15,
      go: { road: e.road },
    };
  },
  folk(c) {
    const [finance, works, planning, staff] = ['finance', 'works', 'planning', 'staff'].map(c.head);
    return (
      finance &&
      works &&
      planning && {
        w: 14.5,
        of: [finance, works, planning],
        finance,
        works,
        planning,
        staff,
        rest: 30,
        go: { dept: 'staff' },
      }
    );
  },
};
// ---- The leading articles: what the editor holds against the Administration, and what he puts down to its credit. He
// adds up what is in the books, and if it isn't three things he has no case
const all = (c, k) => Object.values(c.h.places).reduce((n, p) => n + (p[k] ?? 0), 0),
  article = (c, F, more) =>
    Object.values(F).filter(Boolean).length > 2 && {
      ...{ w: 23 + 12 * Math.abs(c.mood), of: '', always: true, rest: 8, same: 8, go: {} },
      ...more,
      ...F,
    };
Object.assign(FEATURES, {
  grievances(c) {
    if (!c.cross) return;
    const { fares, h } = c,
      was = c.then(12),
      shut = Object.values(c.w.firms).filter(f => !f.open && !c.land(f) && f.closed >= c.t - 30).length,
      road = by(c.w.roads, l => (l.mode === 'rail' || l.shut ? 0 : l.wear || 0))[0],
      late = c.late(),
      fewer = was ? was.people - h.people : 0;
    return article(
      c,
      {
        idle: fares.work < -0.15 && c.n(c.fives(all(c, 'idle'))),
        shut: shut > 1 && c.n(shut),
        rate: fares.rates < -0.35 && c.rate(c.w.econ.rates),
        roads: fares.roads < -0.3 && road?.[1].wear > 0.5 && `from ${c.road(road[0]).a} to ${c.road(road[0]).b}`,
        late: late > 1 && c.n(late),
        empty: fares.homes < -0.3 && all(c, 'empty') > 50 && c.n(all(c, 'empty')),
        fewer: fewer > 24 && c.n(fewer),
      },
      { hoard: c.hoard(), owed: c.owed() > 9000 && c.round(c.owed()) },
    );
  },
  blessings(c) {
    if (!c.pleased) return;
    const { fares, h } = c,
      was = c.then(12),
      two = c.then(24) ?? was,
      F = Object.values(c.w.firms).filter(f => f.open && !c.land(f) && two && !two.firms[f.id] && h.firms[f.id] > 4),
      homes = two ? h.homes - two.homes : 0,
      more = was ? h.people - was.people : 0;
    return article(c, {
      work: fares.work > 0.3 && 'work',
      came: F.length > 0 && F.length < 4 && c.list(F.map(f => c.works(f).works)),
      homes: homes > 11 && c.n(homes),
      more: more > 24 && c.n(more),
      low: c.w.econ.rates < c.w.econ.ratesThere - 0.004 && c.rate(c.w.econ.rates),
      roads: fares.roads > 0.12 && 'roads',
    });
  },
});
// A place that has gained or lost many in a year
function grown(c, way) {
  const was = c.then(12)?.places;
  if (!was) return;
  const part = (q, p) => (way * (q.people - was[p].people)) / was[p].people,
    [[p, q]] = by(c.h.places, part);
  if (part(q, p) < 0.06 || Math.abs(q.people - was[p].people) < 15) return;
  return { w: 17 + 30 * part(q, p), of: p, at: p, ...c.stand(p), idle: c.idle(p), ...c.folk(p) };
}
// A price that hasn't been so high, or so low, for years
const WARES = [
  'grain',
  'coal',
  'brick',
  'flour',
  'meat',
  'cloth',
  'leather',
  'iron',
  'planks',
  'flax',
  'wool',
  'hides',
];
function price(c, way) {
  let best;
  for (const g of WARES) {
    const now = c.h.world[g];
    if (!now || !c.deals(g)) continue;
    let n = 0;
    while (c.then(n + 1) && way * (now - c.then(n + 1).world[g]) > 0) n++;
    // Not since the books were opened: then nobody can say how long
    if (n < 24 || !c.then(n + 1)) continue;
    if (!best || n > best.n) best = { g, n };
  }
  if (!best) return;
  const { g, n } = best,
    many = c.many(g);
  return {
    ...{
      w: 17,
      of: g,
      good: c.good(g),
      goods: c.good(g),
      price: c.price(g),
      long: c.lasting(Math.floor((n + 1) / 12) * 12),
    },
    ...{
      is: many ? 'are' : 'is',
      it: many ? 'they' : 'it',
      has: many ? 'have' : 'has',
      costs: many ? 'cost' : 'costs',
    },
    ...c.trades(g),
    go: { goods: g },
    before: ((p = c.then(12)?.world[g], now = c.h.world[g]) =>
      p && way * (now - p) > 0.04 * p && c.price(g, null, p / now))(),
  };
}

export const LETTERS = {
  road(c) {
    const l = Object.values(c.w.roads)
      .filter(l => l.mode !== 'rail' && !l.shut && l.wear > 0.42)
      .sort((a, b) => b.wear - a.wear)[0];
    return l && { ...c.road(l.id), go: { road: l.id } };
  },
  'road-good': c => c.told('road-done', 3),
  rates: c =>
    (c.w.econ.rates > c.w.econ.ratesThere + 0.03 || c.told('rates-up', 3)) && { rate: c.rate(c.w.econ.rates) },
  'rates-down': c => c.told('rates-down', 2),
  full: c => c.where((q, p) => c.full(p)),
  empty: c => c.where(q => q.empty > 15 && q.empty / q.homes > 0.14),
  idle: c => c.where(q => q.idle > 25),
  shut(c) {
    const f = Object.values(c.w.firms).find(
      f => !f.open && f.closed != null && c.t - f.closed > 5 && c.w.buildings[f.building]?.gone == null,
    );
    return f && { old: c.old(f.name, f), place: c.name(f.place), go: { firm: f.id } };
  },
  'few-shops': c => c.where(q => q.people > 300 && q.shops < q.people / 90),
  'no-reading': c => c.where((q, p) => q.people > 350 && !c.reading(p)),
  market: c => c.market.some(q => q.taken >= q.pitches) && { place: c.main },
  late: c => ((q = c.told('late', 4)) => q && c.undone(q.go) && q)(),
  reading: c => c.told('reading-open', 4),
  schools: c => c.told('schools-shut', 9) && c.w.econ.crewTold?.schools && {},
  leaving: c =>
    c.fares.folk < -0.2 && c.where((q, p) => q.people < 0.965 * (c.then(12)?.places[p].people ?? 0) && q.empty > 3),
  hoard: c => c.cross && c.hoard() && { cash: c.hoard(), go: { money: 'x' } },
  'new-works': c => c.pleased && c.told('opened', 4),
  'new-homes': c => c.pleased && c.told('homes-done', 4),
  any: () => ({}),
};

// What somebody would pay to have printed this month
const MADE = [
  'brick',
  'beer',
  'coal',
  'boots',
  'clothes',
  'cloth',
  'cycles',
  'furniture',
  'castings',
  'print',
  'leather',
  'electrical',
  'machines',
  'implements',
  'joinery',
  'carts',
  'butter',
  'flour',
];
export function ADVERTS(c) {
  const D = c.w.departments,
    L = [];
  for (const f of Object.values(c.w.firms)) {
    const g = f.open && !c.land(f) && c.makes(f);
    if (MADE.includes(g))
      L.push({
        kind: g,
        facts: {
          ...c.works(f),
          place: c.name(f.place),
          price: c.price(g, f.place),
          NAME: c.w.parties[f.owner]?.name ?? f.name,
        },
        go: { firm: f.id },
      });
  }
  if (D && Object.values(D.of).some(d => d.want > d.staff)) L.push({ kind: 'clerks', facts: {} });
  for (const q of c.market)
    if (q.taken < q.pitches - 2)
      L.push({ kind: 'pitches', facts: { place: q.place, due: c.due }, go: { building: q.building } });
  const P = c.h.places,
    hands = Object.keys(P).find(p => P[p].open > 8),
    empty = Object.keys(P).find(p => P[p].empty > 14),
    plots = c.plots();
  if (hands) L.push({ kind: 'hands', facts: { place: c.name(hands) }, go: { place: hands } });
  if (empty) L.push({ kind: 'houses', facts: { place: c.name(empty) }, go: { place: empty } });
  if (plots) L.push({ kind: 'plots', facts: { place: c.name(plots) }, go: { place: plots } });
  // What goes with the times, whoever sells it. Nobody is named, and nothing is said that the books would have to know
  const poor = Object.keys(P).find(p => P[p].idle > 14),
    now = kind => L.push({ kind, facts: {}, go: {}, now: true });
  if (c.fares.folk < -0.15 || c.fares.work < -0.3) now('passage');
  if (c.lean) ['ready-money', 'removals', 'cheap'].forEach(now);
  if (c.lean && poor) L.push({ kind: 'situation', facts: { place: c.name(poor) }, go: { place: poor }, now: true });
  if (c.fat) ['piano', 'season', 'outing'].forEach(now);
  if (c.fat && hands) L.push({ kind: 'apprentice', facts: { place: c.name(hands) }, go: { place: hands }, now: true });
  L.push({ kind: 'bank', facts: { rate: c.percent(c.w.econ.bank) } });
  return L;
}

export function RUMOURS(c) {
  const L = [];
  for (const f of Object.values(c.w.firms))
    if (
      f.open &&
      !c.land(f) &&
      f.lean > 3 &&
      f.lean < 12 &&
      f.owner !== US &&
      c.h.firms[f.id] > 9 &&
      !c.before(f, ['off', 'cut', 'asking', 'short', 'loss-talk'], 12)
    )
      L.push({
        kind: 'loss-talk',
        w: 16 + c.h.firms[f.id] / 40,
        ...c.works(f),
        ...c.hands(f),
        at: f.place,
        go: { firm: f.id },
      });
  for (const q of c.w.econ.callers ?? [])
    if (q.t >= c.prev && q.until > c.t)
      L.push({
        kind: 'caller-talk',
        w: 22,
        trade: c.called(q.way),
        atrade: c.a(c.called(q.way)),
        at: q.place,
        place: c.name(q.place),
      });
  // What is said of the Offices by those who hold nothing good of them
  const { cash, got, gave } = c.h,
    last = gave - got > 1 ? cash / (gave - got) : Infinity,
    short = Object.values(c.w.departments?.of ?? {}).reduce((n, d) => n + Math.max(0, (d.want ?? 0) - d.staff), 0);
  if (c.cross && last > 1 && last < 14 && !c.before(null, ['money-talk'], 11))
    L.push({ kind: 'money-talk', w: 17, long: c.lasting(Math.floor(last)), go: { money: 'x' } });
  if (c.cross && short > 1 && !c.before(null, ['clerks-talk'], 11))
    L.push({ kind: 'clerks-talk', w: 15, n: c.n(short), go: { dept: 'staff' } });
  // Who would buy a works of ours: all of them together, and not every month
  const buyers = {};
  for (const l of c.w.trade?.letters ?? [])
    if (l.state === 'open' && l.kind === 'works' && l.t >= c.t - Math.max(3, c.every))
      (buyers[l.offer.give?.find(g => g.k === 'works')?.works] ??= []).push(l);
  for (const [id, X] of Object.entries(buyers)) {
    const f = c.w.firms[id];
    if (f?.owner !== US || !f.open || !X.some(l => l.t >= c.prev) || c.recent('buy-talk', id, 9)) continue;
    L.push({
      ...{ kind: 'buy-talk', w: 18, ...c.works(f), who: c.list([...new Set(X.map(l => c.who(l.to).who))]) },
      ...{ at: f.place, go: { firm: id } },
    });
  }
  return L;
}
