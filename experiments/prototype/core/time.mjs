// The state of the art, the timelines, what can be had, and the one way in which anything is chosen. The contract is
// contracts/time.d.ts, the reasons are in docs/design/35-time.md. The running game chooses with pick() and choose();
// bending, timelines and the rest are still a trial for step 3.
//   on(w)                                  the timeline the game is on. There is exactly one
//   art(G, w, strand)                      how far a strand has got, in the years of the timeline it shows
//   at(curve, year)                        a number that may go with the years
//   choose(G, w, job, thing, how)          what a job is done with
//   bend(G, w, by, deed)  unbend(w, by)    a freeze, a slowing, trade cut off, another timeline; and taking it back
//   tick(G, w)                             once a month
// G is a loaded game (core/packs.mjs). An ordinary world has no table for any of this and needs none.
export const SELDOM = 0.04;
const SOFT = { rise: 12, fall: 15 }; // years, where a window gives only one of its ends
const HISTORY = 'history';

// ---- The calendar. Nobody else reckons a date: a game may begin in another year, and in another month
export const starts = w => w.starts ?? [1904, 3];
const months = (w, t = w.t) => starts(w)[0] * 12 + starts(w)[1] - 1 + t; // since the year 0
export const calendar = w => months(w) / 12;
// The date of any month of this game: { year, month }, and month is 0 for January
export const date = (w, t = w.t) => {
  const n = months(w, t),
    year = Math.floor(n / 12);
  return { year, month: n - 12 * year };
};

// A world that is nothing but a date, for what was built before anybody wrote down what had been chosen
export const dated = year => ({ seed: 0, t: 0, firms: {}, starts: [year, 1] });

// ---- Windows and curves
export const at = (x, year) => {
  if (typeof x !== 'object' || x === null) return x;
  const P = Object.entries(x)
    .map(([y, v]) => [+y, v])
    .sort((a, b) => a[0] - b[0]);
  if (year <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++)
    if (year <= P[i][0]) {
      const [[a, u], [b, v]] = [P[i - 1], P[i]];
      return u + ((v - u) * (year - a)) / (b - a);
    }
  return P[P.length - 1][1];
};
// All four corners of a window, with the soft ends that weren't given
export function corners(y = {}) {
  const from = y.from ?? -Infinity,
    until = y.until ?? Infinity,
    usual = y.usual ?? (y.from == null ? -Infinity : Math.min(from + SOFT.rise, y.fading ?? until)),
    fading = y.fading ?? (y.until == null ? Infinity : Math.max(until - SOFT.fall, usual));
  return { from, usual, fading, until, seldom: y.seldom ?? SELDOM };
}
// { w: how likely, 0 to 1 } in its years; { early } or { late: years since } outside them
export function weight(years, y) {
  if (!years) return { w: 1 };
  const { from, usual, fading, until, seldom } = corners(years);
  if (y < from) return { w: 0, early: from - y };
  if (y > until) return { w: 0, late: y - until };
  const up = y < usual ? seldom + ((y - from) / (usual - from)) * (1 - seldom) : 1,
    // without an end it goes down to seldom in fifteen years and stays there
    end = until === Infinity ? fading + SOFT.fall : until,
    down = y > fading ? Math.max(seldom, seldom + ((end - y) / (end - fading)) * (1 - seldom)) : 1;
  return { w: Math.min(up, down) };
}

// What there is of a table in a year of history, for whoever has no world to ask
export const inYear = (table, year) =>
  Object.fromEntries(
    Object.entries(table).filter(
      ([, e]) => [undefined, HISTORY, 'any'].includes(e.timeline) && weight(e.years, year).w > 0,
    ),
  );

// ---- The timeline, and how far each strand has got on it
const START = { on: HISTORY, began: 0, year: 0, lost: {} }; // history began with the year 0 and has lost nothing
const pathOf = w => w.time?.path ?? [START];
export const on = w => pathOf(w).at(-1).on;
const reached = (w, q, s) => q.year + (months(w) - q.began - (q.lost[s] ?? 0)) / 12;
// Which stretch a strand shows today. A timeline may say that it shows one later; until then that strand is where it
// was on the day the timeline branched
function shown(G, w, s) {
  const path = pathOf(w);
  let i = path.length - 1;
  while (i > 0) {
    const from = G.timelines[path[i].on]?.strands?.[s];
    if (from === undefined || (from !== null && (path[i].left?.[s] ?? reached(w, path[i], s)) >= from)) break;
    i--;
  }
  return i;
}
// The state of the art of a strand, in the years of the timeline that it shows
export const art = (G, w, s) => yearAt(w, shown(G, w, s), s);
export const shows = (G, w, s) => pathOf(w)[shown(G, w, s)].on;
const yearAt = (w, i, s) => pathOf(w)[i].left?.[s] ?? reached(w, pathOf(w)[i], s);
// In which of its own years a timeline is for this strand, or was when it was left. null if it never was on it, or if
// what was known on it is lost
export const yearOn = (G, w, s, timeline = HISTORY) => {
  if (timeline === 'any') return calendar(w);
  const i = legOf(G, w, s, timeline);
  return i < 0 ? null : yearAt(w, i, s);
};
function legOf(G, w, s, timeline) {
  const path = pathOf(w);
  for (let i = shown(G, w, s); i >= 0; i--) {
    if (path[i].on === timeline) return i;
    const T = G.timelines[path[i].on];
    if (T?.alone || (T?.carries && !T.carries.includes(s))) break;
  }
  return -1;
}
// Somebody is on the leg `now` in the year y of it. If that is a timeline the world had been on before, what was learnt
// on the way round (leg i) goes out in fifteen years, as anything does that has no future
const detour = (path, i, now, y) =>
  i < now && path.slice(0, i).some(q => q.on === path[now].on)
    ? Math.max(SELDOM, 1 - (y - path[now].year) / SOFT.fall)
    : 1;
// How a chosen thing stands today: { w } { early } { late }, or null if it isn't on this course at all
export function stands(G, w, s, e) {
  const y = yearOn(G, w, s, e.timeline);
  if (y === null) return null;
  for (const [t, least] of Object.entries(e.known || {})) if ((yearOn(G, w, s, t) ?? -Infinity) < least) return null;
  // By the whole year: what there is until 1907 there is until its last day
  const q = weight(e.years, Math.floor(y + 1e-6));
  if (q.w && w.time?.path.length > 2 && e.timeline !== 'any') {
    const now = shown(G, w, s);
    q.w *= detour(pathOf(w), legOf(G, w, s, e.timeline ?? HISTORY), now, yearAt(w, now, s));
  }
  return q;
}
export const strandsOf = G => [
  ...new Set(['events', 'goods', 'works', 'transport', 'speech', ...Object.values(G.jobs).map(j => j.strand)]),
];
const table = w => (w.time ??= { path: [{ ...START, lost: {} }], holds: {}, short: [], coming: [] });

// Only from one of the event's parents. false if the game is on none of them, and then nothing happens
/** @param {any} G @param {any} w @param {string} to @param {{ year?: number, from?: string[] }} [how] */
export function divert(G, w, to, { year, from } = {}) {
  if (!G.timelines[to]) throw Error(`there is no timeline ${to}`);
  if (from && !from.includes(on(w))) return false;
  if (on(w) === to) return true;
  const T = table(w),
    now = T.path.at(-1),
    all = strandsOf(G);
  // What a strand had reached: of the timeline it showed, which may be the one before
  const was = Object.fromEntries(all.map(s => [s, reached(w, now, s)])),
    before = T.path.findLast(q => q.on === to);
  now.left = was;
  const back = before?.left ? Math.max(...Object.values(before.left)) : 0,
    next = { on: to, began: months(w), year: year ?? back, lost: {} };
  // A strand that had fallen behind on it is as far behind when it is taken up again
  if (before?.left && year == null)
    for (const s of all) if (before.left[s] < back) next.lost[s] = Math.round((back - before.left[s]) * 12);
  T.path.push(next);
  // A freeze goes on, at the year with which the new course begins
  for (const s in T.holds)
    for (const h of T.holds[s]) {
      if (h.at == null) continue;
      if (was[s] >= h.at) h.at = reached(w, next, s);
      else delete h.at; // it hadn't come to that yet, and these are other years
    }
  return true;
}

// ---- Bending it
// from: the parents of the event that does it
export function bend(G, w, by, deed, from) {
  if (deed.in) {
    const { in: wait, ...rest } = deed;
    table(w).coming.push({ t: w.t + wait, by, deed: rest, ...(from ? { from } : {}) });
    return;
  }
  const until = deed.months == null ? {} : { until: w.t + deed.months };
  if (deed.divert) divert(G, w, deed.divert, { year: deed.year, from });
  if (deed.pace != null || deed.at != null)
    for (const s of deed.strands ?? strandsOf(G)) {
      /** @type {any} */
      const h = { by, ...until };
      if (deed.pace != null) h.pace = deed.pace;
      if (deed.at != null) h.at = Math.max(deed.at, reached(w, pathOf(w).at(-1), s)); // no clock is turned back
      (table(w).holds[s] ??= []).push(h);
    }
  if (deed.short) table(w).short.push({ by, goods: deed.short, ...until });
}
export function unbend(w, by) {
  if (!w.time) return;
  const others = L => L.filter(h => h.by !== by);
  for (const s in w.time.holds) w.time.holds[s] = others(w.time.holds[s]);
  w.time.short = others(w.time.short);
  w.time.coming = others(w.time.coming);
  tidy(w);
}
// A world in history, on the calendar's day, held by nothing, has no need of a table
const tidy = w => {
  const T = w.time;
  for (const s in T.holds) if (!T.holds[s].length) delete T.holds[s];
  const [q] = T.path;
  if (T.path.length > 1 || q.on !== HISTORY || q.began !== q.year * 12 || Object.values(q.lost).some(x => x)) return;
  if (!Object.keys(T.holds).length && !T.short.length && !T.coming.length) delete w.time;
};
// Before the month moves on
export function tick(G, w) {
  if (!w.time) return;
  const T = w.time;
  const due = T.coming.filter(c => c.t <= w.t);
  T.coming = T.coming.filter(c => c.t > w.t);
  for (const { by, deed, from } of due) bend(G, w, by, deed, from);
  const over = h => h.until != null && h.until <= w.t;
  T.short = T.short.filter(h => !over(h));
  for (const s in T.holds) T.holds[s] = T.holds[s].filter(h => !over(h));
  const now = T.path.at(-1),
    own = G.timelines[now.on]?.pace;
  for (const s of own == null ? Object.keys(T.holds) : strandsOf(G)) {
    const y = reached(w, now, s),
      H = T.holds[s] ?? [],
      pace = at(own ?? 1, y) * Math.min(1, ...H.map(h => h.pace ?? 1)),
      room = Math.min(Infinity, ...H.map(h => (h.at ?? Infinity) - y)) * 12,
      lost = 1 - Math.max(0, Math.min(pace, room));
    if (lost) now.lost[s] = (now.lost[s] ?? 0) + lost;
  }
  tidy(w);
}
export function begin(G, w, how) {
  if (!how) return;
  const all = x => (typeof x === 'number' ? Object.fromEntries(strandsOf(G).map(s => [s, x])) : (x ?? {}));
  if (how.on && how.on !== HISTORY) table(w).path = [{ on: how.on, began: months(w), year: how.year ?? 0, lost: {} }];
  for (const [s, y] of Object.entries(all(how.behind))) table(w).path.at(-1).lost[s] = y * 12;
  for (const [s, y] of Object.entries(all(how.frozen))) {
    const now = table(w).path.at(-1);
    // it stopped before today
    now.lost[s] = (now.lost[s] ?? 0) + Math.max(0, Math.round((reached(w, now, s) - y) * 12));
    bend(G, w, 'scenario', { at: y, strands: [s] });
  }
}

// ---- What can be had
// From Outside, unless trade is cut off or nobody makes it yet. Here, if somebody makes it and can have what it takes
const known = new WeakMap(); // only a memory, for this month and this shortage
export function can(G, w, good) {
  const now = `${w.t}|${w.time?.short.length ?? 0}|${w.time?.path.length ?? 0}`;
  let m = known.get(w);
  if (m?.now !== now || m.G !== G) known.set(w, (m = { now, G, at: {} }));
  return (m.at[good] ??= had(G, w, good, []));
}
// Cut off: the Outside neither sends it nor takes it
export const short = (w, good) => (w.time?.short ?? []).some(h => h.goods === 'all' || h.goods.includes(good));
function had(G, w, good, way) {
  const g = G.goods[good];
  if (!g || way.includes(good)) return false;
  const q = stands(G, w, 'goods', g);
  if (!short(w, good) && g.travels !== 'local' && q && q.w > 0) return true;
  return Object.values(w.firms).some(f => {
    const t = f.open && (G.trades[f.way] ?? G.land[f.way]);
    if (!t || ((t.makes ?? t.gives) !== good && !t.also?.[good])) return false;
    return needs(t).every(q => had(G, w, q, [...way, good]));
  });
}
export const needs = e => [...(e.needs || []), ...Object.keys(e.uses || {})];

// ---- Choosing
// The same words give the same number, everywhere and always
export function throwOf(seed, ...about) {
  let h = 2166136261 ^ Math.imul(seed | 0, 2654435761);
  const s = about.join('|');
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// table: { id: entry }. how:
//   strand      whose state of the art counts
//   fits(id)    does it fit the plot, the front, the class of street?
//   like        what the neighbour has. If it can still be made it is taken, in fashion or not, and whatever it is
//               there for otherwise
//   not         taken already: the next in the list
//   worth(id)   what it is worth to somebody who goes by the money. What is on offer that day is chosen by lot, new
//               things seldom, and of that the best is taken
//   throw       the throw of the dice for the first pack's entries. Left out: from the seed and the thing
// Answers { id, why: 'usual' | 'like' | 'given up' }, or null if there is nothing.
//
// The first pack's entries share one throw, as the game has always thrown. Every other entry throws for itself whether
// it takes the place of what has been chosen so far. So a mod that is added changes only what turns to the mod's own,
// and a road that has once gone over to tar doesn't go back while tar grows more usual.
/** @param {any} G @param {any} w @param {any} table @param {string} thing @param {any} [how] */
export function pick(G, w, table, thing, how = {}) {
  const s = how.strand;
  /** @type {any[]} */
  const open = [];
  /** @type {any[]} */
  const gone = [];
  for (const id in table) {
    const e = table[id],
      q = stands(G, w, s, e);
    if (!q || q.early != null || (how.fits && !how.fits(id))) continue;
    if (!needs(e).every(g => can(G, w, g))) continue;
    if (id === how.like) return { id, why: 'like' };
    if (q.late != null) gone.push([id, q.late, e.often ?? 1]);
    else open.push([id, q.w * (e.often ?? 1), q.w, e.often ?? 1]);
  }
  // Nothing of these days can be had: what was given up last comes back
  if (!open.length) {
    if (!gone.length) return null;
    const last = Math.min(...gone.map(q => q[1])),
      L = gone.filter(q => q[1] === last);
    let left = (how.throw ?? throwOf(w.seed, 'which', thing)) * L.reduce((a, q) => a + q[2], 0);
    return { id: (L.find(q => (left -= q[2]) <= 0) ?? L[0])[0], why: 'given up' };
  }
  const throws = id => throwOf(w.seed, 'which', thing, id);
  if (how.worth) {
    const offered = open.filter(([id, , w]) => w >= 1 || throws(id) < w),
      L = offered.length ? offered : open;
    return { id: L.reduce((a, b) => (how.worth(b[0]) > how.worth(a[0]) ? b : a))[0], why: 'usual' };
  }
  const first = open.filter(([id]) => !id.includes(':')),
    later = open.filter(([id]) => id.includes(':'));
  let sum = first.reduce((a, q) => a + q[1], 0),
    left = (how.throw ?? throwOf(w.seed, 'which', thing)) * sum,
    now = first.findIndex(q => (left -= q[1]) <= 0);
  if (now < 0) now = first.length - 1;
  if (how.not) {
    let n = 0;
    while (n++ < first.length && how.not.has(first[now][0])) now = (now + 1) % first.length;
    if (first.length && how.not.has(first[now][0])) return null;
  }
  let id = first[now]?.[0];
  // Once it is usual its share is often beside all others. Until then, and when it goes out, it has so much of that
  // share
  for (const [other, weighs, w, often] of later) {
    if (id === undefined || throws(other) < (w * often) / (sum + often)) id = other;
    sum += weighs;
  }
  return { id, why: 'usual' };
}
// Which entries are there for a job
export const forJob = (G, job) => {
  const J = G.jobs[job],
    does = e => [e.for ?? 'works'].flat().includes(job);
  return Object.fromEntries(Object.entries(G[J.from]).filter(([, e]) => does(e)));
};
export function choose(G, w, job, thing, how = {}) {
  if (!G.jobs[job]) throw Error(`there is no job ${job}`);
  const table = forJob(G, job),
    next = G[G.jobs[job].from][how.like];
  if (next) table[how.like] = next;
  return pick(G, w, table, thing, { strand: G.jobs[job].strand, ...how });
}
// Which wording somebody uses. m: when they learnt to write (Made). The last in the list whose time had come by then,
// and while it wasn't usual yet only some of them
export function wording(G, w, who, m) {
  const path = pathOf(w),
    mine = Math.max(
      0,
      path.findLastIndex(q => q.on === (m.on ?? HISTORY)),
    );
  // How likely somebody is to have learnt it so
  const learnt = ({ timeline: t = HISTORY, years }) => {
    if (t === 'any') return weight(years, calendar(w)).w;
    if (t === (m.on ?? HISTORY)) return weight(years, m.at).w;
    const i = path.slice(0, mine).findLastIndex(q => q.on === t);
    return i < 0 ? 0 : weight(years, path[i].left.speech).w * detour(path, i, mine, m.at);
  };
  return (key, L) => {
    for (let i = L.length - 1; i > 0; i--) if (learnt(L[i]) > throwOf(w.seed, 'says', who, key, i)) return L[i].say;
    return L[0].say;
  };
}
// How long a thing lasts until it is made anew, in years
export const life = (G, w, job, thing, n = 0) => {
  const [a, b] = G.jobs[job].lasts;
  return a + (b - a) * throwOf(w.seed, 'life', job, thing, n);
};
// What is written down with a thing on the day it is made
export const made = (G, w, s, look) => {
  const t = shows(G, w, s);
  return { at: Math.round(art(G, w, s) * 100) / 100, ...(t === HISTORY ? {} : { on: t }), ...(look ? { look } : {}) };
};
