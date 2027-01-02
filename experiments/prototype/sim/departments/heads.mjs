// The people at the head of the departments: who they are, who could be had in their place, and what becomes of them.
// Who decides about them is in staff.mjs.
//   plain(w, id)          who sits there on the first day: able as the game was balanced with, everybody's own
//   department
//                         within .18 of .5, and most of them nearer. But they are people, and lean this way or that
//                         like anybody: a region that
//                         is
//                         left to them shows from the first year whose it is. By hand nothing depends on leanings
//   candidates(w, dept)   who could be had for a chair at present: the longest-serving clerk, and some from elsewhere.
//                         An able Chief of Staff knows whom to write to, and has five to choose from. A dull one has
//                         the
//                         one or two who wrote themselves, a middling one three. Asking changes nothing, and the answer
//                         is the same for half a year
//   find(w, who)          one of them by id, or somebody who sits in another chair. null if they can't be had any more
//   drawn(w, dept)        anybody at all who lives in the region: after a catastrophe
//   regard(w, a, b)       how two people get on, -1 to 1. The same both ways
//   seat(w, dept, person, text)   puts them in the chair.   gone(w, dept, how)   empties it: how(head) is what the news
//                         says. Whoever invents a catastrophe calls this for each head it takes
//   live(w)               a month goes by for all of them: they learn, grow old, fall ill, leave
//   age(w, head)          in years.   title(w, id)   'head of Works'
// A life comes first and ability after it: so many years in such a trade, by somebody of such gifts. The player reads
// the life (staff-lives.mjs has the words), and what it comes to in five steps (traits.mjs).
// A head has besides what is in contracts/departments.d.ts:
//   born     month of the game, long before 0      room   how much they can still learn of each department
//   kin      0 to 1: finds places for those they know                 pay    in wages of an ordinary hand
//   mood     -1 to 1, what they think of the Administration           unpaid  months without their salary
//   stays    for a trial: they don't learn, grow old or go, so that it is the same person all the time
// Whoever changes a head from outside (a tool, a mod) needs to set none of these.
import { exp } from '../../core/sums.mjs';
import { date } from '../../core/time.mjs';
import { bell, clamp, news, sum, unit } from '../money.mjs';
import { departments, handed, office } from './index.mjs';
import { CAME, DAILY, FOLK, HERE, LEANS, POSTS, few, nameFor, years } from './staff-lives.mjs';

const FOUR = ['staff', 'finance', 'works', 'planning'],
  ROUND = 6, // months for which the same people can be had
  HEAD = 1.6, // what a head gets, in wages of an ordinary hand, where some 4,300 people live. 96 pounds a year
  SMALL = 4300;
export const title = (w, id) => (id === 'staff' ? 'Chief of Staff' : `head of ${departments(w)[id]?.name ?? id}`);
// Which of the four the people of a department are like: what trades they come from, and what they have learnt there. A
// mod's says so (people), and may name another mod's that says it in its turn
const kind = (id, n = 0) =>
  FOUR.includes(id) ? id : n < 9 && departments()[id]?.people ? kind(departments()[id].people, n + 1) : 'staff';
export const age = (w, h) => Math.floor((w.t - h.born) / 12);
const people = w => w.econ.history.at(-1)?.people ?? SMALL,
  // What only the Chief of Staff's office keeps (staff.mjs). Made by whoever needs it first
  book = w => office(w).of.staff?.notes ?? {};

// ---- Who somebody is
// Years in a trade bring a person as far as their gifts go, most of it in the first ten
const grown = y => 0.45 + 0.55 * (1 - exp(-y / 7));
// Those of the first day are middling, and yet not all alike: in about one chair of four they are a step better or
// worse
// at their own work than 'Fair' (WORDS in traits.mjs), and never more than one
const FIRST = 0.09;
function person(w, id, { field, n, t, from = 26, to = 62, here = false, middling = false }) {
  const u = (...k) => unit(w, 'person', id, ...k),
    b = (...k) => clamp(bell(w, 'person', id, ...k), -2, 2),
    pick = (L, ...k) => L[Math.floor(u(...k) * L.length)],
    year = m => date(w, t - Math.round(m)).year,
    old = Math.floor(from + (to - from) * u('age')),
    work = old - 17,
    // What they did before, if there was time for it
    two = !middling && work > 6 && u('two') < 0.6,
    long = two ? Math.max(2, Math.round(work * (0.45 + 0.35 * u('long')))) : work,
    before = two ? Math.max(1, Math.round((work - long) * (0.5 + 0.5 * u('gap')))) : 0,
    other = pick(
      FOUR.filter(k => k !== field),
      'other',
    ),
    gift = clamp(0.5 + 0.18 * b('gift'), 0.1, 0.97),
    able = {},
    room = {};
  for (const k of new Set([...FOUR, ...Object.keys(departments())])) {
    const g = middling ? 0.5 : clamp(gift + 0.15 * b('gift', k), 0.08, 0.97),
      trade = kind(k),
      y = trade === field ? long : trade === other ? before : 0;
    able[k] = middling
      ? 0.5 + (trade === field ? FIRST : 0.11) * b('able', k) - (trade === field ? 0 : 0.06)
      : g * grown(y);
    room[k] = middling ? 0.02 + 0.1 * u('room', k) : Math.max(0, g - able[k]) * clamp((68 - old) / 35, 0.1, 1);
  }
  // Those of the first day have sat together for years, and think alike in most things: one Administration is careful
  // and
  // the next is not
  const like = k => 0.4 * clamp(bell(w, 'office', 'lean', k), -2, 2) + 0.26 * b('lean', k),
    lean = k => (middling ? clamp(like(k), -0.9, 0.9) : clamp(b('lean', k) * 0.45, -1, 1)),
    leans = { daring: lean('daring'), public: lean('public'), care: lean('care') },
    kin = Math.max(0, lean('kin')),
    // ---- And how that reads
    fits = L => L.filter(([, , [since, until = Infinity] = [0]]) => year(before * 12) >= since && year(0) <= until),
    post = here ? HERE : pick(fits(POSTS[field]), 'post'),
    well = able[field] + 0.05 * b('told'),
    came = (here ? DAILY : CAME)[field][well < 0.36 ? 0 : well < 0.58 ? 1 : 2],
    when = s => s.replace('{year}', String(year(12 + u('when') * (long * 12 - 12)))),
    rose = well > 0.42 && long > 7 ? Math.max(2, Math.round(long * (0.2 + 0.3 * u('rose')))) : 0,
    life = [cap(`${years(long)} ${post[0]}${rose ? `, the last ${few(rose)} ${post[1]}` : ''}.`)];
  life.push(when(pick(came, 'came')));
  if (before > 2) life.push(cap(`before that ${years(before)} ${pick(fits(POSTS[other]), 'first')[0]}.`));
  const strong = Object.entries({ ...leans, kin })
    .filter(([, x]) => Math.abs(x) > 0.33)
    .sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]));
  for (const [k, x] of strong.slice(0, 4 - life.length)) life.push(when(pick(LEANS[k][x > 0 ? 1 : 0], 'says', k)));
  if (life.length < 3) life.push(home(pick, u));
  return {
    ...{ id, name: nameFor(n + Math.floor(97 * unit(w, 'names')), u('woman') < 0.12 + 0.004 * (year(0) - 1904)) },
    ...{ since: t, born: t - old * 12 - Math.floor(12 * u('month')), able, leans, kin, room, life },
    // Whoever is known to be good asks more, and a clerk who moves up is glad of less
    pay: middling ? HEAD : HEAD * clamp(0.75 + 0.55 * able[field] + 0.08 * b('asks') - (here ? 0.15 : 0), 0.7, 1.5),
  };
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const home = (pick, u) => {
  const n = Math.floor(u('children') * 7);
  return u('married') < 0.3
    ? 'Not married.'
    : `Married, with ${n ? (n === 1 ? 'one child' : `${few(n)} children`) : 'no children'}.`;
};

// Which names they get: each department its own, and no other ones because there is one department more
const at = (w, id) => (FOUR.includes(id) ? FOUR.indexOf(id) : 100 + Math.floor(900 * unit(w, 'chair', id)));
export function plain(w, id) {
  const field = kind(id),
    h = person(w, 'h:' + id, { field, n: at(w, id), t: w.t, from: 40, to: 55, here: true, middling: true }),
    sat = 2 + Math.floor(6 * unit(w, 'sat', id));
  h.since = w.t - 12 * sat - Math.floor(12 * unit(w, 'sat', id, 'month'));
  h.life[0] = cap(`${years(age(w, h) - 17)} in this office, the last ${few(sat)} at the head of it.`);
  return h;
}

// ---- Who could be had
const round = w => Math.floor(w.t / ROUND),
  MOST = 5;
function clerk(w, dept) {
  const { k = 0, t = 0 } = book(w).clerks?.[dept] ?? {};
  return person(w, `in:${dept}:${k}`, {
    ...{ field: kind(dept), n: 50 + 4 * k + at(w, dept), t, from: 34, to: 56, here: true },
  });
}
function outsider(w, dept, r, i) {
  const own = kind(dept),
    id = `c:${dept}:${r}:${i}`,
    // The third comes from some other trade, and may be the best of them or quite wrong for it
    field = i !== 2 ? own : FOUR[Math.floor(4 * unit(w, 'field', id))];
  return person(w, id, { field, n: 4 + (r * 4 + at(w, dept)) * MOST + i, t: r * ROUND });
}
const sitting = w => Object.values(office(w).of).flatMap(d => (d.head ? [d.head] : []));
const has = (w, id) => sitting(w).some(h => h.id === id);
export function candidates(w, dept) {
  // Nobody gives up a place elsewhere for one where the pay is behind
  const behind = w.econ.marks.filter(m => m > w.t - 4).length > 1,
    heard = clamp(Math.round(1 + 4 * handed(w, 'staff').able), 1, MOST);
  return [
    ...(office(w).of[dept]?.staff > 0 ? [clerk(w, dept)] : []),
    ...(behind ? [] : Array.from({ length: heard }, (_, i) => outsider(w, dept, round(w), i))),
  ].filter(p => !has(w, p.id));
}
export function find(w, who) {
  const there = sitting(w).find(h => h.id === who);
  if (there) return there;
  // A department that came with a mod has a colon in its own id: 'c:relief-office:office:12:0'
  const [, kind, dept, r, i] = String(who).match(/^(in|c|d):(.+?):(\d+)(?::(\d+))?$/) ?? [];
  if (kind === 'd') return book(w).drawn?.[who] ?? null;
  if (!departments()[dept]) return null;
  if (kind === 'in') return clerk(w, dept).id === who ? clerk(w, dept) : null;
  // Somebody who was asked half a year ago may still come. After that they have found something else
  if (kind === 'c' && +i >= 0 && +i < MOST && round(w) - +r >= 0 && round(w) - +r < 2) return outsider(w, dept, +r, +i);
  return null;
}
// Somebody out of the houses there are, each as likely as the next. What they can do nobody knows, and they don't
// either: their life says only what they did for a living
export function drawn(w, dept) {
  const id = `d:${dept}:${w.t}`,
    u = (...k) => unit(w, 'person', id, ...k),
    homes = Object.values(w.buildings).filter(b => b.gone == null && b.people > 0);
  let x = u('who') * sum(homes.map(b => b.people));
  const b = homes.find(b => (x -= b.people) < 0) ?? homes.at(-1);
  if (!b) return null;
  const p = person(w, id, { field: 'staff', n: 300 + w.t * 4 + at(w, dept), t: w.t, from: 20, to: 66 }),
    place = w.places[b.place].name,
    old = age(w, p);
  for (const k in p.able) {
    p.able[k] = 0.1 + 0.8 * u('luck', k);
    p.room[k] = 0.15 * u('room', k);
  }
  p.life = [
    cap(`${years(old - 15)} ${FOLK[Math.floor(u('folk') * FOLK.length)].replace('{place}', place)}.`),
    `${home((L, ...k) => L[Math.floor(u(...k) * L.length)], u).slice(0, -1)}. Lives at ${place}.`,
    'Has not had charge of an office before.',
  ];
  p.pay = HEAD * 0.8;
  p.home = b.id;
  const L = (book(w).drawn ??= {});
  for (const k in L) if (L[k].since < w.t - 12) delete L[k];
  return (L[id] = p);
}

// Likeness of mind counts, and so does what nobody can give a reason for
export function regard(w, a, b) {
  const far = sum(['daring', 'public', 'care'].map(k => Math.abs((a.leans[k] ?? 0) - (b.leans[k] ?? 0))));
  return clamp(0.4 - 0.45 * far + 0.4 * bell(w, 'regard', ...[a.id, b.id].sort()), -1, 1);
}
export const friendly = 0.35,
  sour = -0.35;
// What the other heads would think of somebody: { glad, sorry }, names
export function opinion(w, dept, p) {
  const L = Object.entries(office(w).of).flatMap(([id, d]) =>
    id !== dept && d.head && d.head.id !== p.id ? [d.head] : [],
  );
  return {
    glad: L.filter(h => regard(w, h, p) > friendly).map(h => h.name),
    sorry: L.filter(h => regard(w, h, p) < sour).map(h => h.name),
  };
}
// Something was done that they have an opinion about
const think = (w, dept, p, how) => {
  for (const [id, d] of Object.entries(office(w).of))
    if (id !== dept && d.head && d.head.id !== p.id) {
      const r = regard(w, d.head, p);
      if (Math.abs(r) > friendly) d.head.mood = clamp((d.head.mood || 0) + how * r, -1, 1);
    }
};

// ---- The chair
const say = (w, dept, text) => news(w, text, { who: 'administration', dept });
export function gone(w, dept, how) {
  const d = office(w).of[dept],
    h = d?.head;
  if (!h) return null;
  d.head = null;
  (book(w).empty ??= {})[dept] = w.t;
  if (how) say(w, dept, how(h));
  return h;
}
export function seat(w, dept, p, text = `${p.name} is now ${title(w, dept)}`) {
  const D = office(w),
    N = book(w),
    was = Object.keys(D.of).find(id => D.of[id].head?.id === p.id),
    sat = Math.round((w.t - p.since) / 12);
  if (was) {
    gone(w, was);
    // What they did here stands in their life from now on, in place of what came before
    p.life = [cap(`${sat ? years(sat) : 'some months'} here as ${title(w, was)}.`), ...(p.life ?? []).slice(0, 3)];
  }
  if (p.id.startsWith('in:')) (N.clerks ??= {})[dept] = { k: +p.id.split(':').at(-1) + 1, t: w.t };
  const { unpaid, ...q } = p;
  // A larger region pays its heads more. Who moves from one chair to another keeps what they had
  D.of[dept].head = { ...q, since: w.t, pay: was ? p.pay : p.pay * clamp(people(w) / SMALL, 0.7, 5) };
  delete N.empty?.[dept];
  if (Object.keys(D.of).every(id => D.of[id].head)) delete N.drawn;
  think(w, dept, p, 0.2);
  say(w, dept, text);
}
// Put out of the chair by us. Those who thought well of them will remember it
export function dismissed(w, dept) {
  const h = gone(w, dept, h => `${h.name}, who was ${title(w, dept)}, has been dismissed`);
  think(w, dept, h, -0.45);
  return h;
}

// ---- A month of their lives
// Of a thousand people of their age, how many die in a year: 8 at forty, 32 at sixty, 65 at seventy
const dies = old => (0.008 * exp(0.07 * (old - 40))) / 12,
  retires = old => (old < 60 ? 0 : (old - 59) * 0.0035);
export function live(w) {
  const D = office(w),
    N = book(w);
  for (const id of Object.keys(D.of)) {
    const d = D.of[id];
    // Made by older code, or by a tool: they have a life as well
    if (d.head && d.head.born == null) d.head = { ...plain(w, id), ...d.head };
    const c = N.clerks?.[id];
    // The clerk who has been there longest doesn't wait for ever either
    if (date(w).month === 0 && age(w, clerk(w, id)) > 64) (N.clerks ??= {})[id] = { k: (c?.k ?? 0) + 1, t: w.t };
    const h = d.head;
    if (!h || h.stays) continue;
    const old = age(w, h),
      u = k => unit(w, w.t, 'fate', h.id, k),
      sat = w.t - h.since,
      learnt = (h.room?.[id] ?? 0) * 0.014;
    if (learnt) {
      h.able[id] = clamp((h.able[id] ?? 0.3) + learnt);
      h.room[id] -= learnt;
    }
    if (old > 64) for (const k in h.able) h.able[k] *= 0.9985;
    h.mood = (h.mood || 0) * 0.97 - (h.unpaid ? 0.06 : 0);
    if (Math.abs(h.mood) < 0.01) h.mood = 0;
    const was = `${h.name}, who was ${title(w, id)},`;
    if (u('dies') < dies(old)) gone(w, id, () => `${h.name}, ${title(w, id)}, has died at the age of ${old}`);
    else if (u('retires') < retires(old)) gone(w, id, () => `${was} has retired at the age of ${old}`);
    else if (h.unpaid > 2 && u('unpaid') < 0.05) gone(w, id, () => `${was} has gone, not having been paid`);
    else if (sat > 11 && u('leaves') < 0.0012 + Math.max(0, -h.mood - 0.2) * 0.03)
      gone(
        w,
        id,
        () => `${was} has resigned${h.mood < -0.2 ? ', and gives the way things are done here as the reason' : ''}`,
      );
    else if (sat > 23 && old < 58 && u('called') < Math.max(0, h.able[id] - 0.6) * 0.01)
      gone(w, id, () => `${was} has taken a better post Outside`);
  }
}
