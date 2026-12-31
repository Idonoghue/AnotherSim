// The state of the art, the timelines, what can be had, and the one way in which anything is chosen. The contract is
// contracts/time.d.ts, the reasons are in docs/design/35-time.md. A trial for step 3, like the rest of core/.
//   art(w, strand)  on(w, strand)          how far a strand has got, and on which timeline
//   at(curve, year)                        a number that may go with the years
//   choose(G, w, job, thing, how)          what a job is done with
//   bend(G, w, by, deed)  unbend(w, by)    a freeze, a slowing, trade cut off, another timeline; and taking it back
//   tick(G, w)                             once a month
// G is a loaded game (core/packs.mjs). An ordinary world has no table for any of this and needs none.
export const SELDOM = 0.04;
const SOFT = { rise: 12, fall: 15 }; // years, where a window gives only one of its ends
const HISTORY = 'history';

// ---- The calendar
export const starts = w => w.starts ?? [1904, 3];
const months = w => starts(w)[0] * 12 + starts(w)[1] - 1 + w.t; // since the year 0
export const calendar = w => months(w) / 12;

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
  return P.at(-1)[1];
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

// ---- Strands and timelines
const here = (w, s) => w.time?.strands[s]?.path.at(-1);
export const on = (w, s) => here(w, s)?.on ?? HISTORY;
const reached = (w, q) => q.year + (months(w) - q.began - q.lost) / 12;
export const art = (w, s) => {
  const q = here(w, s);
  return q ? reached(w, q) : calendar(w);
};
// In which of its own years a timeline is, for this strand, or was when it was left. null if it never was on it, or
// if what was known on it is lost
export function yearOn(G, w, s, timeline = HISTORY) {
  if (timeline === 'any') return calendar(w);
  const path = w.time?.strands[s]?.path;
  if (!path) return timeline === HISTORY ? calendar(w) : null;
  const last = path.length - 1;
  for (let i = last; i >= 0; i--) {
    if (path[i].on === timeline) return i === last ? reached(w, path[i]) : path[i].left;
    const T = G.timelines[path[i].on];
    if (T?.branches === 'nothing' || (T?.carries && !T.carries.includes(s))) return null;
  }
  return null;
}
// How a chosen thing stands today: { w } { early } { late }, or null if it isn't on this course at all
export function stands(G, w, s, e) {
  const y = yearOn(G, w, s, e.timeline);
  if (y === null) return null;
  for (const [t, least] of Object.entries(e.known || {})) if ((yearOn(G, w, s, t) ?? -Infinity) < least) return null;
  return weight(e.years, y);
}
export const strandsOf = G => [
  ...new Set(['events', 'goods', 'works', 'transport', 'speech', ...Object.values(G.jobs).map(j => j.strand)]),
];

const strand = (w, s) => {
  w.time ??= { strands: {}, short: [], coming: [] };
  return (w.time.strands[s] ??= { path: [{ on: HISTORY, began: months(w), year: calendar(w), lost: 0 }], holds: [] });
};
export function divert(G, w, by, to, { strands, year } = {}) {
  const T = G.timelines[to];
  if (!T) throw Error(`there is no timeline ${to}`);
  for (const s of strands ?? strandsOf(G)) {
    const later = T.strands?.[s];
    if (later === null || on(w, s) === to) continue;
    if (later && !strands) {
      strand(w, s); // it goes on as it is until then
      w.time.coming.push({ t: w.t + Math.round(later * 12), by, deed: { divert: to, strands: [s], year: later } });
      continue;
    }
    const q = strand(w, s),
      now = q.path.at(-1),
      event = G.events?.[by];
    // Two events want the same strand: the first holds until it is over. But a timeline may lead on by an event of its
    // own, and whoever turned it may turn it back
    if (now.by && now.by !== by && (event?.timeline ?? HISTORY) !== now.on) continue;
    now.left = reached(w, now);
    const was = q.path.findLast(p => p.on === to);
    q.path.push({ on: to, by: was ? undefined : by, began: months(w), year: year ?? was?.left ?? 0, lost: 0 });
    // A freeze goes on, at the year with which the new course begins
    for (const h of q.holds) if (h.at != null) h.at = now.left >= h.at ? q.path.at(-1).year : Infinity;
  }
}

// ---- Bending it
export function bend(G, w, by, deed) {
  if (deed.in) {
    w.time ??= { strands: {}, short: [], coming: [] };
    const { in: wait, ...rest } = deed;
    w.time.coming.push({ t: w.t + wait, by, deed: rest });
    return;
  }
  const until = deed.months == null ? undefined : w.t + deed.months;
  if (deed.divert) divert(G, w, by, deed.divert, deed);
  if (deed.pace != null || deed.at != null)
    for (const s of deed.strands ?? strandsOf(G)) {
      const h = { by };
      if (deed.pace != null) h.pace = deed.pace;
      if (deed.at != null) h.at = Math.max(deed.at, art(w, s)); // no clock is turned back
      if (until != null) h.until = until;
      strand(w, s).holds.push(h);
    }
  if (deed.short) {
    w.time ??= { strands: {}, short: [], coming: [] };
    w.time.short.push({ by, goods: deed.short, ...(until != null ? { until } : {}) });
  }
}
export function unbend(w, by) {
  if (!w.time) return;
  const others = L => L.filter(h => h.by !== by);
  for (const q of Object.values(w.time.strands)) q.holds = others(q.holds);
  w.time.short = others(w.time.short);
  w.time.coming = others(w.time.coming);
  tidy(w);
}
// A strand that is in history, on the calendar's day and held by nothing has no need of a row
const tidy = w => {
  const T = w.time;
  for (const [s, { path, holds }] of Object.entries(T.strands))
    if (
      path.length === 1 &&
      path[0].on === HISTORY &&
      !path[0].lost &&
      !holds.length &&
      Math.abs(art(w, s) - calendar(w)) < 1e-6
    )
      delete T.strands[s];
  if (!Object.keys(T.strands).length && !T.short.length && !T.coming.length) delete w.time;
};
// Before the month moves on
export function tick(G, w) {
  if (!w.time) return;
  const T = w.time;
  for (const { by, deed } of T.coming.filter(c => c.t <= w.t)) bend(G, w, by, deed);
  T.coming = T.coming.filter(c => c.t > w.t);
  const over = h => h.until != null && h.until <= w.t;
  T.short = T.short.filter(h => !over(h));
  for (const q of Object.values(T.strands)) {
    q.holds = q.holds.filter(h => !over(h));
    const now = q.path.at(-1),
      y = reached(w, now),
      pace = at(G.timelines[now.on]?.pace ?? 1, y) * Math.min(1, ...q.holds.map(h => h.pace ?? 1)),
      room = Math.min(Infinity, ...q.holds.map(h => (h.at ?? Infinity) - y)) * 12;
    now.lost += 1 - Math.max(0, Math.min(pace, room));
  }
  tidy(w);
}
export function begin(G, w, how) {
  if (!how) return;
  const all = x => (typeof x === 'number' ? Object.fromEntries(strandsOf(G).map(s => [s, x])) : (x ?? {}));
  if (how.on && how.on !== HISTORY)
    for (const s of strandsOf(G)) strand(w, s).path = [{ on: how.on, began: months(w), year: how.year ?? 0, lost: 0 }];
  for (const [s, y] of Object.entries(all(how.behind))) strand(w, s).path.at(-1).year -= y;
  for (const [s, y] of Object.entries(all(how.frozen))) bend(G, w, 'scenario', { at: y, strands: [s] });
}

// ---- What can be had
// From Outside, unless trade is cut off or nobody makes it yet. Here, if somebody makes it and can have what it takes
export function can(G, w, good, way = []) {
  const g = G.goods[good];
  if (!g || way.includes(good)) return false;
  const short = (w.time?.short ?? []).some(h => h.goods === 'all' || h.goods.includes(good)),
    known = stands(G, w, 'goods', g);
  if (!short && g.travels !== 'local' && known?.w > 0) return true;
  return Object.values(w.firms).some(f => {
    const t = f.open && (G.trades[f.way] ?? G.land[f.way]);
    if (!t || ((t.makes ?? t.gives) !== good && !t.also?.[good])) return false;
    return needs(t).every(q => can(G, w, q, [...way, good]));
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
//   like        what the neighbour has. If it can still be made it is taken, in fashion or not
//   not         taken already: the next in the list
//   worth(id)   what it is worth to somebody who goes by the money. What is on offer that day is chosen by lot, new
//               things seldom, and of that the best is taken
//   throw       the throw of the dice for the first pack's entries. Left out: from the seed and the thing
// Answers { id, why: 'usual' | 'like' | 'given up' }, or null if there is nothing.
//
// The first pack's entries share one throw, as the game has always thrown. Every other entry throws for itself whether
// it takes the place of what has been chosen so far. So a mod that is added changes only what turns to the mod's own,
// and a road that has once gone over to tar doesn't go back while tar grows more usual.
export function pick(G, w, table, thing, how = {}) {
  const s = how.strand;
  const open = [],
    gone = [];
  for (const id in table) {
    const e = table[id],
      q = stands(G, w, s, e);
    if (!q || q.early != null || (how.fits && !how.fits(id))) continue;
    if (!needs(e).every(g => can(G, w, g))) continue;
    if (id === how.like) return { id, why: 'like' };
    if (q.late != null) gone.push([id, q.late]);
    else open.push([id, q.w * (e.often ?? 1), q.w]);
  }
  // Nothing of these days can be had: what was given up last comes back
  if (!open.length) {
    if (!gone.length) return null;
    const last = Math.min(...gone.map(q => q[1]));
    return { id: gone.find(q => q[1] === last)[0], why: 'given up' };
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
  for (const [other, w] of later) {
    sum += w;
    if (id === undefined || throws(other) < w / sum) id = other;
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
  return pick(G, w, forJob(G, job), thing, { strand: G.jobs[job].strand, ...how });
}
// How long a thing lasts until it is made anew, in years
export const life = (G, w, job, thing, n = 0) => {
  const [a, b] = G.jobs[job].lasts;
  return a + (b - a) * throwOf(w.seed, 'life', job, thing, n);
};
// What is written down with a thing on the day it is made
export const made = (w, s, look) => {
  const t = on(w, s);
  return { at: Math.round(art(w, s) * 100) / 100, ...(t === HISTORY ? {} : { on: t }), ...(look ? { look } : {}) };
};
