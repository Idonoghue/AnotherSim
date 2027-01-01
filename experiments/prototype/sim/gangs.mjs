// The gangs of Works: a foreman and his men, who keep up the roads and do whatever is dug. They are the men who are
// paid out of what is spent on the roads, and there are no others: so many gangs are so many pounds a month.
// A gang is at one thing at a time, in one place: a road, the streets of a town, a job of ours that is dug (a road or
// streets being laid, a house pulled down), or relief work, which it leads. Few gangs, and roads wear and jobs wait.
//   econ.gangs            [{ id, foreman, men, at, doing, since, sent }]: contracts/departments.d.ts, Gang
//   econ.budget.gangs     how many there are to be. setGangs(w, n) says so, and with it econ.budget.roads in pounds and
//                         the size of the department. Nobody writes any of the three by themselves
//   each(w)               what a gang costs a month, with the stone it uses. wages(w): the men alone
//   needed(w)             how many hold the roads and streets of this region as they were on the first day
//   muster(w)             the first day, and older games: as many as the money pays for
//   stations(w)           where each of them will be this month: [{ g, at }]. Changes nothing. sendOut(w) sends them
//   come(w)               once a month: men are taken on, or given notice
//   upkeep(w, craft)      what the gangs put right this month: { road(id), streets(place) }, as a part of what is wrong
//   digs(s), atJob(w)     is that a job for gangs; how many gangs are at each job
//   hired(s, n, crew)     what of a month's work at a job is done by hands taken on for it
// A JOB is led by a gang. It brings its own men, whom the roads pay for, and the job takes on hands besides, up to LEAD
// in all. So a job costs its stone and the hired hands, and the roads have a gang less meanwhile.
// WHO GOES WHERE. The head of Works decides, by what each road costs the carters and what a gang would put right there,
// as they see it. Left to themselves (setting 'hand', or nobody there) the foremen go to the job that is next, and else
// to what is worst. A gang that was sent somewhere (the act `station`) stays there for a year, or until the job is
// done.
import { G } from '../core/game.mjs';
import { pow } from '../core/sums.mjs';
import { clamp, sum, unit } from './money.mjs';
import { departments, handed, settingOf } from './departments/index.mjs';
import { harm, rutsOf, townHarm } from './departments/works-terms.mjs';
import { nameFor } from './departments/staff-lives.mjs';
import { PART, isOurs, long, slowly } from './renewal.mjs';

const US = 'administration',
  STONE = 0.25, // pounds of stone to each pound of wages
  LAID = 9.8, // km of road that a gang holds in fair order, with the streets of the towns on it
  POWER = 0.46, // km of road that it would put right in a month if all of it were mud
  STAY = 2, // months before it is sent somewhere else, or it would be for ever on the way
  YEAR = 12,
  DUG = ['road', 'streets', 'down'];
export const MEN = 5, // the foreman and four more
  LEAD = 25; // men at a job that one gang can lead, its own among them

export const wages = w => MEN * w.econ.wage;
export const each = w => wages(w) * (1 + STONE);
export const needed = w =>
  Math.max(1, Math.round(sum(Object.values(w.roads).map(l => (l.mode === 'rail' ? 0 : l.km))) / LAID));
export const digs = s => s.payer === US && DUG.includes(s.kind);
const live = (w, s) => !s.held && !(s.ready > w.t) && s.work > 0;

// ---- How many
function fresh(w) {
  const E = w.econ,
    n = (E.nextGang = (E.nextGang ?? 0) + 1);
  return {
    ...{ id: 'g' + n, foreman: nameFor(300 + 13 * n + Math.floor(97 * unit(w, 'names'))), men: MEN },
    ...{ at: null, doing: 'Just taken on', since: w.t },
  };
}
const worksOf = w => (w.departments?.of.works && departments().works ? w.departments.of.works : null);
// The pounds, the number that is wanted and the size of the department are the same thing said three ways
function books(w) {
  const E = w.econ,
    d = w.departments?.of.works;
  E.budget.roads = Math.round(E.budget.gangs * each(w) * 100) / 100;
  E.roadsNeed = Math.round(needed(w) * each(w) * 100) / 100;
  if (d) Object.assign(d, { staff: E.gangs.length, want: E.budget.gangs });
}
export function setGangs(w, n) {
  w.econ.budget.gangs = Math.max(0, Math.round(n));
  books(w);
}
export function muster(w, n = Math.round(w.econ.budget.roads / each(w))) {
  const E = w.econ;
  E.gangs = [];
  while (E.gangs.length < n) E.gangs.push(fresh(w));
  setGangs(w, n);
}
// One is taken on in a month if there are men who want work, and now and then if there are hardly any. Whoever goes has
// a month's notice, and it is the gang that is at least use where it is
export function come(w) {
  const E = w.econ,
    n = E.budget.gangs;
  for (const g of E.gangs) g.men = Math.max(0, Math.round(MEN * E.crew.roads));
  if (E.gangs.length > n) {
    const idle = E.gangs.filter(g => g.at?.kind !== 'job' && g.sent == null);
    E.gangs = E.gangs.filter(g => g !== (idle.at(-1) ?? E.gangs.at(-1)));
  } else if (E.gangs.length < n && E.crew.roads > 0.9) {
    const idle = sum(Object.values(E.at).map(a => a.idle || 0));
    if (idle > MEN || unit(w, w.t, 'a gang') < 0.4) E.gangs.push(fresh(w));
  }
  books(w);
}

// ---- What there is to do
// The streets of each town that are its own: their length, as the gangs feel it (a street goes slower than a road), and
// how worn they are, by what is carted on them
export function towns(w) {
  const T = Object.fromEntries(Object.keys(w.places).map(p => [p, { km: 0, wear: 0, all: 0 }]));
  for (const id in w.streets) {
    const s = w.streets[id];
    if (!isOurs(w, s)) continue;
    const q = T[s.place],
      km = long(s),
      k = km * (PART[s.cls] ?? PART.lane);
    q.km += km * slowly(w, s);
    q.wear += k * (s.wear ?? 0.3);
    q.all += k;
  }
  for (const q of Object.values(T)) q.wear = q.all ? q.wear / q.all : 0;
  return T;
}
const month1 = (w, l, tonnes) => (0.009 + tonnes * 1e-5) * (G.surfaces[l.surface]?.wears ?? 1) * 1.02;
// Of what is wrong with so many km one gang puts so much right in a month
const does = (w, km, craft = 1) => clamp((POWER * craft * w.econ.crew.roads) / Math.max(0.3, km), 0, 0.5);

// What a gang would be worth at each thing in a month: { key, at, worth(n) }, n of them there already
function tasks(w, head) {
  const E = w.econ,
    H = E.history.slice(-12),
    folk = H.at(-1)?.places ?? {},
    of = (k, id) => (H.length ? sum(H.map(h => h[k]?.[id] ?? 0)) / H.length : 100),
    eye = key => (head ? clamp(head.guess('gang:' + key, 1, { spread: 0.7 }), 0.1, 4) : 1),
    care = head ? 1 + 0.5 * head.leans.care : 1,
    out = [],
    // Three months of it, from what it will have come to by then. A foreman sees only how bad it is
    put = (key, at, wear, grows, part, costs) => {
      const then = clamp(wear + 3 * grows),
        k = eye(key);
      out.push({
        ...{ key, at },
        worth(n) {
          const left = then * pow(1 - part, 3 * n),
            less = left * pow(1 - part, 3);
          return head ? (k * (costs(left) - costs(less))) / 3 : left * left;
        },
      });
    };
  for (const l of Object.values(w.roads)) {
    if (l.mode === 'rail' || l.shut || E.sites.some(s => s.road === l.id && live(w, s) && s.work < s.workAll)) continue;
    const r = { l, tonnes: of('links', l.id), folk: Math.min(...[l.a, l.b].map(p => folk[p]?.people ?? 300)) * care };
    put('road:' + l.id, { kind: 'road', road: l.id }, l.wear, month1(w, l, r.tonnes), does(w, l.km), x =>
      harm(r, l.mode, x),
    );
  }
  for (const [p, q] of Object.entries(towns(w)))
    if (q.km > 0) {
      const r = { tonnes: E.at[p].carted ?? 0, folk: (folk[p]?.people ?? 300) * care, usual: E.at[p].streets0 };
      put('streets:' + p, { kind: 'streets', place: p }, q.wear, 0.006, does(w, q.km), x => townHarm(r, x));
    }
  for (const r of E.relief) {
    if (!(r.until > w.t) || out.some(q => q.key === 'relief:' + r.place)) continue;
    const near = Object.values(w.roads).filter(l => l.mode !== 'rail' && (l.a === r.place || l.b === r.place)),
      // With nobody to lead them they do half as much
      more = (0.006 * r.hands) / Math.max(1, near.length),
      worth = sum(
        near.map(l => {
          const q = { l, tonnes: of('links', l.id), folk: 100 };
          return harm(q, l.mode, l.wear) - harm(q, l.mode, Math.max(0, l.wear - more / l.km));
        }),
      );
    out.push({
      ...{ key: 'relief:' + r.place, at: { kind: 'relief', place: r.place } },
      worth: n => (n ? 0 : head ? worth : 1),
    });
  }
  return out;
}
const keyOf = at =>
  !at ? '' : at.kind === 'road' ? 'road:' + at.road : at.kind === 'job' ? 'job:' + at.site : `${at.kind}:${at.place}`;
const jobAt = s => ({ ...{ kind: 'job', site: s.id }, ...(s.road ? { road: s.road } : { place: s.place }) });

// Who decides: the head, if it is left to them. null: the foremen do
function headOf(w) {
  if (!worksOf(w) || settingOf(w, 'station').set !== 'run') return null;
  const me = handed(w, 'works');
  return me.head ? me : null;
}
// So many may be at jobs, and the others keep up what there is. With one or two there is always somebody for a job
export function forJobs(w, head = headOf(w)) {
  const n = w.econ.gangs?.length ?? 0;
  if (n < 2) return n;
  const L = head?.leans ?? { daring: 0, care: 0 };
  return n - clamp(Math.round(n * (1 / 3 + 0.1 * L.care - 0.15 * L.daring)), 1, n - 1);
}
// A road that is promised to somebody, and wouldn't be done in time by one gang
const late = (w, s) =>
  s.road &&
  (w.trade?.bargains ?? []).some(
    b =>
      b.state === 'running' &&
      b.give.some(p => p.k === 'road' && p.road === s.road && !p.done && p.due - w.t < s.work / Math.min(s.pace, LEAD)),
  );

export function stations(w, head = headOf(w)) {
  const E = w.econ,
    L = E.gangs ?? [];
  if (!L.length) return [];
  const out = new Map(),
    jobs = E.sites.filter(s => digs(s) && live(w, s)),
    at = id => [...out.values()].filter(a => a.kind === 'job' && a.site === id).length,
    T = tasks(w, head),
    of = k => T.find(q => q.key === k),
    there = {},
    take = (g, a) => {
      out.set(g, a);
      const k = keyOf(a);
      there[k] = (there[k] ?? 0) + 1;
    };
  // Whoever was sent somewhere is there, as long as there is anything to do
  for (const g of L)
    if (g.sent != null && w.t - g.sent < YEAR) {
      const a = g.at;
      if (a?.kind === 'job' ? jobs.some(s => s.id === a.site) : of(keyOf(a))) take(g, a);
    }
  // Then the jobs, one gang to each. Whoever is at one stays till it is done; what has been begun goes before what
  // hasn't, and otherwise who came first. Those that were sent aren't counted in what may be at jobs
  const sent = new Set(out.keys()),
    most = forJobs(w, head),
    busy = () => [...out].filter(([g, a]) => a.kind === 'job' && !sent.has(g)).length,
    begun = s => s.work < (s.workAll ?? s.work),
    order = [...jobs].sort((a, b) => +begun(b) - +begun(a)),
    // The one that is missed least where it is
    next = () =>
      L.filter(g => !out.has(g)).sort((a, b) => (of(keyOf(a.at))?.worth(0) ?? 0) - (of(keyOf(b.at))?.worth(0) ?? 0))[0];
  for (const s of order)
    for (const g of L) if (busy() < most && !out.has(g) && g.at?.kind === 'job' && g.at.site === s.id) take(g, g.at);
  for (const s of order) {
    if (busy() >= most) break;
    const g = !at(s.id) && next();
    if (g) take(g, jobAt(s));
  }
  // A second one where somebody able sees that it will be late
  if (head?.able >= 0.45)
    for (const s of order) {
      if (busy() >= most) break;
      const g = at(s.id) === 1 && late(w, s) && next();
      if (g) take(g, jobAt(s));
    }
  // The others go where they are worth most. Nobody is sent on after a month, nor for a trifle
  const free = L.filter(g => !out.has(g));
  for (const g of free) {
    const q = of(keyOf(g.at));
    if (q && w.t - g.since < STAY && !(there[q.key] > 0)) take(g, g.at);
  }
  for (const g of L.filter(g => !out.has(g))) {
    let best = null,
      most = -1;
    for (const q of T) {
      const x = q.worth(there[q.key] ?? 0) * (q.key === keyOf(g.at) ? 1.2 : 1);
      if (x > most) [best, most] = [q, x];
    }
    if (best) take(g, best.at);
  }
  return L.map(g => ({ g, at: out.get(g) ?? null }));
}

// ---- And what they do there
const road = (w, id) => (l => `the road from ${w.places[l.a].name} to ${w.places[l.b].name}`)(w.roads[id]);
export function words(w, at) {
  if (!at) return 'Waiting for work';
  if (at.kind === 'road') return `Mending ${road(w, at.road)}`;
  if (at.kind === 'streets') return `Mending the streets of ${w.places[at.place].name}`;
  if (at.kind === 'relief') return `Leading the relief work round ${w.places[at.place].name}`;
  const s = w.econ.sites.find(s => s.id === at.site);
  if (!s) return 'Waiting for work';
  return s.kind === 'road'
    ? `Laying ${road(w, s.road)}`
    : s.kind === 'down'
      ? `Pulling down ${s.what} in ${w.places[s.place].name}`
      : `Laying ${s.what || 'streets'} in ${w.places[s.place].name}`;
}
export function sendOut(w) {
  for (const { g, at } of stations(w)) {
    if (g.sent != null && (w.t - g.sent >= YEAR || keyOf(at) !== keyOf(g.at))) delete g.sent;
    if (keyOf(at) !== keyOf(g.at)) Object.assign(g, { at, since: w.t });
    g.doing = words(w, at);
  }
}
// How many gangs will be at each job this month: { site: n }
export function atJob(w) {
  const n = {};
  for (const { at } of stations(w)) if (at?.kind === 'job') n[at.site] = (n[at.site] ?? 0) + 1;
  return n;
}
export const own = (t, n, crew = 1) => Math.min(t, n * MEN * crew);
export const hired = (s, t, n, crew) => t - own(t, n, crew);
// What is left to pay for a job of so much work, when one gang leads it: its own men are paid by the roads
export const toPay = (work, pace) => work * (1 - Math.min(1, MEN / Math.min(pace, LEAD)));

export function upkeep(w, craft) {
  const n = {};
  for (const g of w.econ.gangs) n[keyOf(g.at)] = (n[keyOf(g.at)] ?? 0) + 1;
  const T = towns(w),
    part = (km, k) => (k ? 1 - pow(1 - does(w, km, craft), k) : 0);
  return {
    road: id => part(w.roads[id].km, n['road:' + id]),
    streets: p => part(T[p].km, n['streets:' + p]),
    relief: p => !!n['relief:' + p],
  };
}
// What worn streets add to the carting of a town, once a month: renewal.mjs has the wear, and ways() in index.mjs asks
export function rut(w) {
  const E = w.econ;
  for (const [p, q] of Object.entries(towns(w))) {
    const a = E.at[p];
    a.streets0 ??= Math.round(Math.max(0.3, q.wear) * 1000) / 1000;
    a.ruts = Math.round(rutsOf(q.wear, a.streets0) * 1e4) / 1e4;
    a.carted = Math.round(
      sum(Object.entries(E.moved).map(([k, n]) => (([from, to]) => (from === p || to === p ? n : 0))(k.split('>')))),
    );
  }
}
