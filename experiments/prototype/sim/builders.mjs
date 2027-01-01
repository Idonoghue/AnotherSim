// The builders. Who came first is served first, and whoever can't pay for the month is passed over until they can: the
// same for us and for everybody else.
//
// Every place has so many people who can build, and every building job in the region (econ.sites) is done by them. They
// work in their own place first. Whoever is not wanted there goes to a job within a walk of home (KM), and nobody is in
// two places in one month. A road belongs to the places at both its ends, and nobody leaves a road or a street dug up:
// the few builders who have begun one see it through (s.from), though there be work at home.
// econ.sites is the queue: a job stands in it in the order it was agreed on. When there is more work than builders, the
// later jobs take longer or wait.
// Making a road or a street is mostly digging and carting: PART says how much of a job needs a builder. The rest is
// done by labourers from among those who want work, but not without the builders to direct them.
//   econ.builders[place] = { men, busy }: how many there are, with the fraction of one who is still learning, and how
//   much of the last months they had work. An older game has none, and then it is worked out from the record, as on the
//   first day.
//   muster(w): that first number. heads(w): whole men in each place now. allot(w, ...): who is at which job this month.
//   ahead(w, more): when each job will begin and be done. train(w, G, C): once a month, how many there will be.
//   inHand(w), tally(w): the same for the page: every job, and what there is to build with.
// Of our own jobs only as many go on at once as Works can look after (hold in departments/works-terms.mjs). The rest
// wait, first come first.
// Nothing here looks at how the player is doing.
import * as R from '../record.mjs';
import { sum, clamp, account } from './money.mjs';
import { costOf, KM, sizeOf, ways } from './index.mjs';
import { load, terms } from './departments/works-terms.mjs';

export const OVER = 1.05; // a builder's month is paid a twentieth more than the going rate
const PART = { engine: 0.4, refit: 0.6, bore: 0.25, streets: 0.2, road: 0.15, drain: 0.1 },
  // the men on a house, hodmen too, all belong to the trade. On a works half of them are labourers and the fitters who
  // come with the machines
  part = s => PART[s.kind] ?? (s.kind === 'building' && s.firm ? 0.5 : 1);
// the years that made the trade what it is; how much of their time its men had work, for nobody has it every month;
// people to each builder a place can always keep; and no more than this part of the people
const YEARS = 10,
  BUSY = 0.75,
  KEEP = 300,
  MOST = 0.08;
const GROW = 0.015,
  FADE = 0.015; // a month, with work for all of them and with work for none

// ---- How many there are ----
// As many as it took to put up what was built there in the last ten years, and never fewer than a place of that size
// keeps for its small jobs
const folk = w => {
    const o = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
    for (const id in w.buildings) {
      const b = w.buildings[id];
      if (b.gone == null) o[b.place] += b.people;
    }
    return o;
  },
  least = n => (n > 0 ? Math.max(1, n / KEEP) : 0);
export function muster(w) {
  const year = R.date(w).year,
    n = folk(w),
    work = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
  for (const id in w.buildings) {
    const b = w.buildings[id];
    if (b.built > year - YEARS - 1)
      work[b.place] += costOf(b.kit)
        ? sizeOf(b.kit, b.homes || undefined).work
        : ((w.firms[b.firm]?.plant || 0) * 0.35) / w.econ.wage;
  }
  return Object.fromEntries(
    Object.keys(w.places).map(p => [
      p,
      { men: clamp(work[p] / 12 / YEARS / BUSY, least(n[p]), Math.max(least(n[p]), n[p] * MOST)), busy: BUSY },
    ]),
  );
}
export const heads = w => {
  const T = w.econ.builders || muster(w);
  return Object.fromEntries(Object.keys(w.places).map(p => [p, Math.round(T[p]?.men || 0)]));
};
// Steady work for all of them, and lads learn the trade and men come from elsewhere. Too little, and some take other
// work or go
export function train(w, G, C) {
  const T = w.econ.builders,
    H = heads(w),
    at = {};
  for (const g of G.values()) for (const p in g.from) at[p] = (at[p] || 0) + g.from[p];
  for (const p in w.places) {
    const t = (T[p] ??= { men: 0, busy: 0 }),
      low = least(C[p].people);
    t.busy += ((H[p] ? (at[p] || 0) / H[p] : 0) - t.busy) * 0.2;
    t.men = clamp(
      t.men * (1 + GROW * clamp((t.busy - 0.85) / 0.15) - FADE * clamp((0.6 - t.busy) / 0.6)),
      low,
      Math.max(low, C[p].people * MOST),
    );
  }
}

// ---- Who is where ----
const near = (w, D = ways(w)) =>
  Object.fromEntries(
    Object.keys(w.places).map(p => [
      p,
      Object.keys(w.places)
        .filter(q => q !== p && D[p][q].km <= KM)
        .sort((a, b) => D[p][a].km - D[p][b].km || (a < b ? -1 : 1)),
    ]),
  );
const asks = s => Math.min(s.work, s.pace); // months of work it can use this month
// Map of job -> { t: months of work done this month, men: whole builders at it, from: { place: men }, why: what it
// lacks, if nobody comes: 'held' 'papers' 'money' 'builders' 'clerks' }. 'papers': Economic Planning isn't ready with
// it
// before s.ready, and until then Works has nothing to look after
export function allot(
  w,
  {
    jobs = w.econ.sites,
    have = heads(w),
    reach = near(w),
    purse = who => (who === 'outside' ? Infinity : account(w, who).cash),
    hold = terms(w).hold,
    t: now = w.t,
  } = {},
) {
  const left = { ...have },
    rate = w.econ.wage * OVER,
    money = {},
    G = new Map(),
    cash = who => (money[who] ??= Math.max(0, purse(who))),
    can = (s, g) => Math.min(asks(s), g.t + cash(s.payer) / rate),
    poor = (s, g) => can(s, g) < Math.min(0.5, asks(s)) - 1e-9;
  const send = (s, g, p, most = Infinity) => {
    if (!left[p] || poor(s, g)) return;
    const t = can(s, g),
      need = Math.max(1, Math.ceil(t * part(s) - 1e-9)),
      n = Math.min(left[p], need - g.men, most);
    if (n <= 0) return;
    left[p] -= n;
    g.men += n;
    g.from[p] = (g.from[p] || 0) + n;
    const does = (t * g.men) / need;
    money[s.payer] -= (does - g.t) * rate;
    g.t = does;
  };
  const home = s => (s.kind === 'road' && w.roads[s.road] ? [w.roads[s.road].a, w.roads[s.road].b] : [s.place]),
    late = waiting(
      jobs.filter(s => !(s.ready > now)),
      hold,
    ),
    live = jobs.filter(s => {
      G.set(s, { t: 0, men: 0, from: {} });
      return !s.held && !(s.ready > now) && s.work > 0 && !late.has(s);
    });
  for (const s of live)
    if (s.from && ['road', 'streets'].includes(s.kind)) for (const p in s.from) send(s, G.get(s), p, s.from[p]);
  for (const s of live) for (const p of home(s)) send(s, G.get(s), p);
  for (const s of live) for (const p of reach[s.place]) send(s, G.get(s), p);
  for (const [s, g] of G)
    if (s.held) g.why = 'held';
    else if (s.ready > now) g.why = 'papers';
    else if (late.has(s)) g.why = 'clerks';
    else if (!g.men && s.work > 0) g.why = poor(s, g) ? 'money' : 'builders';
  return G;
}
// Those of ours that Works has nobody to look after. A road that is dug up comes before all others
const NONE = new Set();
function waiting(jobs, hold) {
  if (hold === Infinity) return NONE;
  const ours = jobs.filter(s => s.payer === 'administration' && !s.held && s.work > 0);
  if (ours.length <= hold) return NONE;
  const late = new Set(),
    dug = s => ['road', 'streets'].includes(s.kind) && Object.keys(s.from ?? {}).length > 0;
  let n = 0;
  for (const s of [...ours.filter(dug), ...ours.filter(s => !dug(s))])
    if (n + load(s) > hold) late.add(s);
    else n += load(s);
  return late;
}
export const skilled = (s, g) => g.t * part(s); // of its months of work, those done by builders

// ---- What is to come ----
// Works the queue through, month by month, with the builders there are today and everybody paying. more: jobs nobody
// has agreed on yet, at the end of the queue; then it stops once they are done.
// Map of job -> { begins: months until somebody comes, done: months until it is finished }, both counted from now. A
// job that stands still has neither
export function ahead(w, more = []) {
  const now = allot(w),
    o = new Map(),
    J = [...w.econ.sites, ...more].map(s => ({
      s,
      kind: s.kind,
      place: s.place,
      payer: s.payer,
      road: s.road,
      from: s.from,
      ready: s.ready,
      work: s.work,
      pace: s.pace,
    })),
    stuck = j => ['held', 'money'].includes(now.get(j.s)?.why),
    have = heads(w),
    reach = near(w),
    { hold } = terms(w);
  let live = J.filter(j => !stuck(j) && j.work > 0);
  const wait = new Set(more.length ? live.filter(j => more.includes(j.s)) : live);
  for (let m = 0; m < 600 && wait.size; m++) {
    const G = allot(w, { jobs: live, have, reach, hold, purse: () => Infinity, t: w.t + m });
    for (const [j, g] of G) {
      j.from = g.from;
      if (!(g.t > 0)) continue;
      const a = o.get(j.s) || {};
      a.begins ??= m;
      j.work -= g.t;
      o.set(j.s, a);
      if (j.work <= 0.01) {
        a.done = m + 1;
        wait.delete(j);
      }
    }
    live = live.filter(j => j.work > 0.01);
  }
  return o;
}
// How long a job would take that was agreed on today: { months, begins }. months is all of it, with the waiting
export function takes(w, job) {
  const a = ahead(w, [job]).get(job);
  return a?.done ? { months: a.done, begins: a.begins } : { months: 600, begins: 600 };
}

// ---- For the page ----
// Every job, first come first: { site, ours, part: how much is done, men: builders, hands: labourers with them, begins,
// done, each: pounds this month, why }. why: 'held' 'papers' 'money' 'builders' 'clerks' 'bricks', or nothing if it
// goes
// on
export function inHand(w) {
  const E = w.econ,
    G = allot(w),
    A = ahead(w);
  return E.sites.map(s => {
    const g = G.get(s),
      a = A.get(s) || {},
      all = s.workAll || s.work || 1,
      bricks = s.work <= 0.02 && s.brick > 0.5;
    const each =
      g.t * E.wage * OVER +
      (g.t
        ? Math.min(s.other || 0, (s.otherAll || 0) * Math.max(0.1, g.t / all)) +
          Math.min(s.brick || 0, Math.max(g.t / s.work, 0.1) * (s.brick || 0) + 1) * E.prices[s.place].brick
        : 0);
    return {
      site: s,
      ours: s.payer === 'administration',
      part: clamp(1 - s.work / all),
      men: g.men,
      hands: Math.round(g.t - skilled(s, g)),
      begins: a.begins,
      done: a.done,
      each,
      why: bricks ? 'bricks' : g.why,
    };
  });
}
// What there is to build with. The three parts come to the whole
export function tally(w) {
  const all = sum(Object.values(heads(w)));
  let ours = 0,
    others = 0;
  for (const [s, g] of allot(w))
    if (s.payer === 'administration') ours += g.men;
    else others += g.men;
  return { all, ours, others, free: all - ours - others };
}
