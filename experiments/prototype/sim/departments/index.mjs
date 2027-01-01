// The departments of the Administration: who sits where, what is left to them, what they lay before the player, and
// what
// they have done. What one of them thinks is in its own file beside this one (finance, planning, works, staff). The
// shapes are in contracts/departments.d.ts, the reasons in docs/design/36-departments.md.
//   department(id, entry)       enters one. sim/departments/all.mjs loads them
//   departments()               all there are: { id: entry }, in the order in which they decide
//   decideAll(w)                at the end of a month, each of them once. Called by month() in sim/index.mjs
//   opened(w)                   a game is begun or opened: ready() in sim/index.mjs
//   office(w)                   w.departments, made if it isn't there: the first day, and older games
//   handed(w, id)               what a department is handed (Me). For rules and the page too: me.able and me.strength
//                               are the terms on which anything is done, whoever decides it
//   settingOf(w, act, cost)     { dept, set, own }: who looks after this action, and how
//   keyOf(act, args)            what a command is about: 'road:cray-gant'
// Through the door, for the player:
//   sign { id }   refuse { id }                      a proposal
//   leaveTo { dept, act?, set }                      a setting: 'hand', 'ask', 'run' or { set: 'run', upTo }. null for
//                                                    an act: it goes by its department again
//   brief { dept?, brief }                           what they should aim at. null: what they think right
//   size { dept, want }                              how many clerks, or gangs at Works. null: whoever decides that
//                                                    decides again
//   handBack { key }                                 what we had decided ourselves is theirs again
// What the player decides, a department leaves alone for a year (OURS), and what they refuse as well.
import { act, acts, after, can, carry, quote } from '../../core/door.mjs';
import { needed, setGangs } from '../gangs.mjs';
import { clamp, sum } from '../money.mjs';
import { guess, sound } from './judge.mjs';

const ALL = {},
  ORDER = ['staff', 'finance', 'works', 'planning'],
  OURS = 12, // months
  KEEP = 60, // of the list of what was done
  LAPSE = 3,
  LATELY = 24; // months for which it is known that a thing was laid before us and lapsed
export const AIMS = ['grow', 'steady', 'debt', 'keep'];
export function department(id, entry) {
  if (ALL[id] && ALL[id] !== entry) throw Error(`there are two departments called ${id}`);
  ALL[id] = entry;
}
export const departments = () => {
  const at = id => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);
  return Object.fromEntries(Object.entries(ALL).sort(([a], [b]) => at(a) - at(b) || (a < b ? -1 : 1)));
};

// As many as there were last month. It is asked dozens of times a month, and there are a thousand houses
const people = w =>
  w.econ?.history?.at(-1)?.people ?? sum(Object.values(w.buildings).map(b => (b.gone == null ? b.people : 0)));
// Clerks, or gangs where a department is made of them (`gangs` in its entry). Its clerks are overhead then: as many as
// usual, paid with the others, and nobody counts them (staff-clerks.mjs)
export const clerksFor = (w, id, all = people(w)) => Math.max(1, Math.round((ALL[id].clerks * all) / 1000));
export const usual = (w, id, all) => (ALL[id].gangs ? needed(w) : clerksFor(w, id, all));
// What its people are called: 'a clerk', 'three gangs'
export const unit = (id, n) => (ALL[id]?.gangs ? (n === 1 ? 'gang' : 'gangs') : n === 1 ? 'clerk' : 'clerks');

export function office(w) {
  const D = (w.departments ??= { of: {}, proposals: [], done: [], ours: {}, next: 1 });
  let all;
  for (const [id, e] of Object.entries(departments()))
    if (!D.of[id]) {
      const n = usual(w, id, (all ??= people(w)));
      D.of[id] = { head: null, staff: n, want: n, set: e.set, sets: { ...e.sets }, notes: {} };
      if (e.gangs) {
        D.of[id].office = clerksFor(w, id, all);
        if (w.econ?.gangs) setGangs(w, w.econ.budget.gangs);
      }
      // Whoever sits there on the first day does things as they have always been done here: .5, and no leanings
      D.of[id].head = e.first?.(w) ?? null;
    }
  return D;
}

// A game is begun or opened: everybody is in their place before anybody looks. Without departments nothing is written
export const opened = w => void (Object.keys(ALL).length && office(w));

// ---- Whose matter it is, and how it is left to them
const keys = [
  'gang',
  'road',
  'field',
  'firm',
  'building',
  'site',
  'loan',
  'letter',
  'bargain',
  'caller',
  'plot',
  'dept',
  'place',
];
export const keyOf = (name, args = {}) => {
  // An offer is about the letter that it answers, or about whoever it is made to
  if (args.offer?.to) return args.offer.from ? `letter:${args.offer.from}` : `owner:${args.offer.to}`;
  const k = keys.find(k => typeof args[k] === 'string');
  return k ? `${k}:${args[k]}` : name;
};
const deptOf = name => can().find(a => a.name === name)?.dept;
export function settingOf(w, name, cost = 0) {
  const dept = deptOf(name) ?? 'staff', // what nobody has claimed, from a mod for instance
    d = office(w).of[dept],
    own = d?.sets[name],
    s = own ?? d?.set ?? 'hand';
  return { dept, own: own != null, set: typeof s === 'string' ? s : cost > s.upTo ? 'ask' : s.set };
}
// Several acts at one signature (project): it is left to a department only as far as each of its steps is
const FREE = ['hand', 'ask', 'run'];
const settingFor = (w, name, args, much) =>
  [[name, much], ...(args.steps ?? []).map(s => [s.act, s.args?.amount ?? much])]
    .map(([name, much]) => settingOf(w, name, much).set)
    .sort((a, b) => FREE.indexOf(a) - FREE.indexOf(b))[0];
const ours = (w, key) => w.t - (w.departments.ours[key] ?? -99) < OURS;

// ---- What a department is handed
const NOBODY = { daring: 0, public: 0, care: 0 };
export function handed(w, id) {
  const D = office(w),
    d = D.of[id],
    brief = d.brief ?? D.brief,
    L = { ...NOBODY, ...d.head?.leans },
    push = { grow: 0.5, debt: -0.5 }[brief?.aim] ?? 0,
    me = {
      ...{ id, dept: d, head: d.head, notes: d.notes, brief },
      able: d.head ? (d.head.able[id] ?? 0.3) : 0.25,
      strength: Math.max(0.25, d.staff / usual(w, id)),
      leans: { ...L, daring: clamp(L.daring + push, -1, 1) },
      quote: (name, args) => quote(w, name, args),
      setting: (name, cost) => settingOf(w, name, cost).set,
      ours: key => ours(w, key),
      guess: (what, truth, o) => guess(w, me, what, truth, o),
      sound: project => sound(w, me, project),
      put: (name, args, about) => put(w, id, name, args, about),
    };
  return me;
}

const keyed = p => `${p.act} ${p.key}`;
// Does it, lays it before the player, or neither. A thing is proposed once: while it waits, and for a year after it was
// refused, it isn't brought again
function put(w, id, name, args, { why, expects, cost, key = keyOf(name, args), months = LAPSE }) {
  const D = w.departments;
  if (!why) throw Error(`${id} gives no reason for ${name}`);
  if (ours(w, key)) return { ok: false, why: 'the player has decided this' };
  const q = quote(w, name, args);
  if (!q.ok) return { ok: false, why: q.why };
  const much = q.cost || args.amount || 0, // a loan costs nothing today, and it is a large matter all the same
    set = settingFor(w, name, args, much);
  if (set === 'hand') return { ok: false, why: 'it is not left to us' };
  const about = { dept: id, act: name, args, why, key, cost: cost ?? much, ...(expects ? { expects } : {}) };
  if (set === 'ask') {
    if (D.proposals.some(p => p.act === name && p.key === key)) return { ok: false, why: 'it waits for a signature' };
    const again = D.lapsed?.[keyed(about)];
    D.proposals.push({
      id: 'p' + D.next++,
      t: w.t,
      until: w.t + months,
      ...about,
      ...(again != null ? { again } : {}),
    });
    return { ok: true, asked: true };
  }
  const r = act(w, name, args, 'dept:' + id);
  if (r?.ok === false) return { ok: false, why: r.why };
  note(w, about, r);
  return { ...r, ok: true, done: true };
}
function note(w, about, r, signed) {
  const D = w.departments,
    made = Object.fromEntries(Object.entries(r ?? {}).filter(([k, v]) => typeof v === 'string' && k !== 'why'));
  D.done.push({
    ...{ id: 'd' + D.next++, t: w.t, ...about },
    ...(signed ? { signed } : {}),
    ...(Object.keys(made).length ? { made } : {}),
  });
  while (D.done[0].t < w.t - KEEP) D.done.shift();
}

export function decideAll(w) {
  if (!Object.keys(ALL).length) return;
  const D = office(w);
  for (const p of D.proposals) if (p.until <= w.t) (D.lapsed ??= {})[keyed(p)] = w.t;
  for (const k in D.lapsed) if (w.t - D.lapsed[k] >= LATELY) delete D.lapsed[k];

  // What nobody signed lapses, and what can no longer be done goes. Neither is a refusal
  D.proposals = D.proposals.filter(p => p.until > w.t && quote(w, p.act, p.args, true).ok);
  for (const k in D.ours) if (w.t - D.ours[k] >= OURS) delete D.ours[k];
  for (const [id, e] of Object.entries(departments())) e.decide(w, handed(w, id));
}

// ---- The player's side
const no = why => ({ ok: false, why }),
  act2 = (plan, dept) => ({
    ...(dept ? { dept } : {}),
    quote: (w, args) => ({ ...plan(w, args), do: undefined }),
    does(w, args) {
      const { do: go, ...q } = plan(w, args);
      return { ...q, ...go?.() };
    },
  }),
  paper = (w, id) => office(w).proposals.find(p => p.id === id),
  take = (w, p) => {
    const D = w.departments;
    D.proposals = D.proposals.filter(o => o !== p);
    delete D.lapsed?.[keyed(p)];
  };
acts({
  sign: act2((w, { id }) => {
    const p = paper(w, id);
    if (!p) return no('That is no longer before us');
    const { id: _, t, until, again, ...about } = p,
      q = quote(w, p.act, p.args);
    return {
      ...q,
      do() {
        const r = carry(w, p.act, p.args);
        if (r?.ok === false) return r;
        take(w, p);
        note(w, about, r, true);
        return r;
      },
    };
  }),
  refuse: act2((w, { id }) => {
    const p = paper(w, id);
    if (!p) return no('That is no longer before us');
    return {
      ok: true,
      why: 'They will not bring it again for a year',
      do() {
        take(w, p);
        w.departments.ours[p.key] = w.t;
      },
    };
  }),
  leaveTo: act2((w, { dept, act: name, set }) => {
    const d = office(w).of[dept];
    if (!d) return no('There is no such department');
    if (name && !can().some(a => a.name === name)) return no('Nobody knows how to do that');
    if (!(['hand', 'ask', 'run'].includes(set) || (name && (set == null || (set.set === 'run' && set.upTo >= 0)))))
      return no('By hand, on asking, or by themselves');
    return {
      ok: true,
      why: 'From now on',
      do() {
        if (!name) d.set = set;
        else if (set == null) delete d.sets[name];
        else d.sets[name] = set;
      },
    };
  }),
  brief: act2((w, { dept, brief }) => {
    const o = dept ? office(w).of[dept] : office(w);
    if (!o) return no('There is no such department');
    if (brief && !(AIMS.includes(brief.aim) && (brief.aim !== 'keep' || w.places[brief.place])))
      return no('Nobody would know what to do with that');
    return {
      ok: true,
      why: brief ? 'They will go by it' : 'They will do what they think right',
      do() {
        if (brief) o.brief = brief;
        else delete o.brief;
        o.briefed = w.t;
      },
    };
  }),
  size: act2((w, { dept, want }) => {
    const d = office(w).of[dept];
    if (!d) return no('There is no such department');
    if (want != null && !(want >= 0 && want <= 500)) return no('Say how many');
    return {
      ok: true,
      why: want == null ? 'The Chief of Staff will see to it' : 'It stays at that until you say otherwise',
      do() {
        if (want == null) return void delete d.fixed;
        if (departments()[dept]?.gangs) setGangs(w, want);
        else d.want = Math.round(want);
        d.fixed = true;
      },
    };
  }, 'staff'),
  handBack: act2((w, { key }) => ({
    ok: true,
    why: 'It is theirs again',
    do() {
      delete office(w).ours[key];
      const g = w.econ.gangs?.find(g => 'gang:' + g.id === key);
      if (g) delete g.sent;
    },
  })),
});
const DESK = ['sign', 'refuse', 'leaveTo', 'brief', 'size', 'handBack'];
// What the player has decided by themselves. A proposal that says the same is answered by it
after((w, c, r) => {
  if (c.by || c.inside || r?.ok === false || DESK.includes(c.act) || !deptOf(c.act)) return;
  const key = keyOf(c.act, c.args),
    D = office(w);
  D.ours[key] = w.t;
  D.proposals = D.proposals.filter(p => p.key !== key);
});
