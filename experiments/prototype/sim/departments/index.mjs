// The departments of the Administration: who sits where, what is left to them, what they lay before the player, and
// what
// they have done. What one of them thinks is in its own file beside this one (finance, planning, works, staff). The
// shapes are in contracts/departments.d.ts, the reasons in docs/design/36-departments.md.
//   department(id, entry)       enters one of ours. sim/departments/all.mjs does
//   departments(w)              all there are in this world: { id: entry }, in the order in which they decide, those of
//                               mods among them. Without w: all that the packs know of, by their first names
//   deptOf(w, act)              whose matter an act is.   deeds(w)   all acts: [{ name, dept? }]
//   decideAll(w, look)          at the end of a month, each of them once (sim/steps/departments.mjs). look(id, decide):
//                               for tools that look on
//   opened(w)                   a game is begun or opened: ready() in sim/index.mjs
//   office(w)                   w.departments, made if it isn't there: the first day, and older games
//   handed(w, id)               what a department is handed (Me). For rules and the page too: me.able and me.strength
//                               are the terms on which anything is done, whoever decides it
//   settingOf(w, act, cost)     { dept, set, own }: who looks after this action, and how
//   keyOf(act, args)            what a command is about: 'road:cray-gant'
// Through the door, for the player:
//   sign { id, change? }   refuse { id }             a proposal. change: a project with a step left out, or with other
//                                                    amounts (change.mjs). The quote of `sign` is the one of the act,
//                                                    and with it what the department hopes that it will bring: brings
//                                                    (pounds a month, as its head sees it), after (months) and
//                                                    expects, the same in words. Of a changed project also args, list,
//                                                    reason: why, and against: who is against it now
//   leaveTo { dept, act?, set }                      a setting: 'hand', 'ask', 'run' or { set: 'run', upTo }. null for
//                                                    an act: it goes by its department again
//   brief { dept?, brief }                           what they should aim at. null: what they think right
//   size { dept, want }                              how many clerks, or gangs at Works. null: whoever decides that
//                                                    decides again
//   handBack { key }                                 what we had decided ourselves is theirs again
// What the player decides, a department leaves alone for a year (OURS), and what they refuse as well.
// Mods bring departments as entries of a pack (Entry in the contract): new ones, and others that stand for one that is
// there. all() puts them together, and everybody else asks departments() and never the registry.
import { act, acts, after, can, carry, knows, quote } from '../../core/door.mjs';
import { G } from '../../core/game.mjs';
import { beside } from '../../core/press.mjs';
import { art, at, stands } from '../../core/time.mjs';
import { needed, setGangs } from '../gangs.mjs';
import { doorOf, mine, sorry } from '../mods.mjs';
import { clamp, news, r2, sum } from '../money.mjs';
import { apart, joined } from './change.mjs';
import { plain } from './heads.mjs';
import { books, guess, sound } from './judge.mjs';

const ALL = {},
  ORDER = ['staff', 'finance', 'works', 'planning'],
  OURS = 12, // months
  KEEP = 60, // of the list of what was done
  LAPSE = 3, // or as long as it takes for it to lie beside a newspaper once: whoever plays looks at it then
  LATELY = 24; // months for which it is known that a thing was laid before us and lapsed
export const AIMS = ['grow', 'steady', 'debt', 'keep'];
let entered = 0;
export function department(id, entry) {
  if (ALL[id] && ALL[id] !== entry) throw Error(`there are two departments called ${id}`);
  ALL[id] = entry;
  entered++;
}

// ---- Which there are
const ofMod = id => id.includes(':'),
  // What it is called from which year on
  names = (e, id) =>
    typeof e.name === 'string'
      ? [[-Infinity, e.name]]
      : e.name
        ? Object.entries(e.name)
            .map(([y, s]) => [+y, s])
            .sort((a, b) => a[0] - b[0])
        : [[-Infinity, G.name('departments', id)]];
// What is left to whom is for the player alone: whatever a mod's code has made of it is put back, and told of once
const SETS = ['set', 'sets', 'brief'];
const untouched = (w, id, f) => {
  const { of } = w.departments,
    was = Object.keys(of).map(k => [k, ...SETS.map(s => JSON.stringify(of[k][s]))]),
    brief = w.departments.brief;
  try {
    f();
  } finally {
    let off = w.departments.brief !== brief;
    for (const [k, ...L] of was)
      for (const [i, s] of SETS.entries())
        if (JSON.stringify(of[k][s]) !== L[i]) {
          off = true;
          if (L[i] === undefined) delete of[k][s];
          else of[k][s] = JSON.parse(L[i]);
        }
    if (brief) w.departments.brief = brief;
    else delete w.departments.brief;
    if (off) sorry(id, Error('only the player may say what is left to a department, and what it should aim at'));
  }
};
// The mind of a mod's department. theirs: the one it stands for. One that fails is left out for that month and told of
// once, and whoever it stands for decides in its place, as with the steps of a month (sim/month.mjs)
const minded = (id, e, theirs) => (w, me) => {
  let asked = !theirs,
    broke;
  const ask = () => {
    if (asked) return;
    asked = true;
    try {
      theirs(w, me);
    } catch (x) {
      broke = x;
      throw x;
    }
  };
  // One that stands for ours does so in its years, and in all others ours decides
  if (!e.decide || (theirs && !inTime(w, e))) return ask();
  try {
    untouched(w, id, () => e.decide(w, me, mine(w, id), ask));
  } catch (x) {
    if (x === broke) throw x; // not the mod's fault
    sorry(id, x);
    ask();
  }
};
// With everything that the packs say of them. Made once for each set of packs
const made = new WeakMap();
function all() {
  const T = G.departments;
  let q = made.get(T);
  if (q?.entered === entered) return q;
  /** @type {Record<string, any>} */
  const of = {},
    claims = [], // [act, department], the later pack last
    whole = (id, e) => ({ sets: {}, set: 'ask', clerks: 1, terms: {}, ...e, names: names(e, id) }),
    claim = (id, e) => claims.push(...(e.acts ?? []).map(a => [a, id]));
  for (const id in ALL) of[id] = whole(id, T[id] ?? ALL[id]);
  if (entered)
    for (const id in T)
      if (ofMod(id) && !T[id].instead) {
        of[id] = { ...whole(id, T[id]), decide: minded(id, T[id]) };
        claim(id, T[id]);
      }
  // Same chair, same people, same papers, and another way of thinking
  for (const id in T) {
    const { instead, name, years, timeline, known, ...e } = T[id],
      was = ofMod(id) && of[instead];
    if (!was) continue;
    of[instead] = {
      ...{ ...was, ...e, sets: { ...was.sets, ...e.sets }, terms: { ...was.terms, ...e.terms } },
      ...{ names: name ? names(T[id], id) : was.names, decide: minded(id, T[id], was.decide) },
    };
    claim(instead, e);
  }
  // Ours first, and the others as their packs come, each behind the one it names
  const place = id => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length),
    L = Object.keys(of).sort((a, b) => place(a) - place(b));
  for (const id of Object.keys(of).filter(id => of[id].after in of && of[id].after !== id)) {
    L.splice(L.indexOf(id), 1);
    let i = L.indexOf(of[id].after) + 1;
    while (i < L.length && of[L[i]].after === of[id].after) i++;
    L.splice(i, 0, id);
  }
  q = { entered, claims, of: Object.fromEntries(L.map(id => [id, { ...of[id], name: of[id].names[0][1] }])) };
  made.set(T, q);
  return q;
}
// Offices go with what happens in the world, as it is told: where the years stand still no new one is thought of
const year = w => Math.floor(art(G, w, 'events') + 1e-6),
  inTime = (w, e) => (!e.years && !e.timeline && !e.known) || !!stands(G, w, 'events', e)?.w,
  here = new WeakMap(); // for each world, once a month
export function departments(w) {
  const q = all();
  if (!w) return q.of;
  const h = here.get(w);
  if (h?.q === q && h.t === w.t && h.among === w.departments) return h.of;
  const now = year(w),
    of = {};
  for (const [id, e] of Object.entries(q.of)) {
    // One that has been set up stays, whatever its years say
    if (!w.departments?.of[id] && !w.departments?.away?.[id] && !inTime(w, e)) continue;
    of[id] = e.names.length > 1 ? { ...e, name: (e.names.findLast(([y]) => y <= now) ?? e.names[0])[1] } : e;
  }
  here.set(w, { q, t: w.t, among: w.departments, of });
  return of;
}
// Whose matter an act is: whoever has claimed it last, or else as the act says
const claimed = (w, name) => {
  const of = departments(w);
  return all().claims.findLast(([act, id]) => act === name && of[id])?.[1];
};
let said = { n: -1, acts: null, of: new Map() };
const says = name => {
  const L = can();
  if (said.n !== L.length || said.acts !== G.acts)
    said = { n: L.length, acts: G.acts, of: new Map(L.map(a => [a.name, a.dept])) };
  return said.of.get(name);
};
export const deptOf = (w, name) => claimed(w, name) ?? says(name);
export const deeds = w =>
  can().map(({ name }) => {
    const dept = deptOf(w, name);
    return { name, ...(dept ? { dept } : {}) };
  });

// As many as there were last month. It is asked dozens of times a month, and there are a thousand houses
const people = w =>
  w.econ?.history?.at(-1)?.people ?? sum(Object.values(w.buildings).map(b => (b.gone == null ? b.people : 0)));
// Clerks, or gangs where a department is made of them (`gangs` in its entry). Its clerks are overhead then: as many as
// usual, paid with the others, and nobody counts them (staff-clerks.mjs)
// Of a department that isn't here any more nobody knows
export const perThousand = (w, id) => {
  const c = all().of[id]?.clerks ?? 1;
  return typeof c === 'number' ? c : at(c, year(w));
};
export const clerksFor = (w, id, folk = people(w)) => Math.max(1, Math.round((perThousand(w, id) * folk) / 1000));
export const usual = (w, id, folk) => (all().of[id].gangs ? needed(w) : clerksFor(w, id, folk));
// What its people are called: 'a clerk', 'three gangs'
export const unit = (id, n) => (all().of[id]?.gangs ? (n === 1 ? 'gang' : 'gangs') : n === 1 ? 'clerk' : 'clerks');

const own = (w, id, e) => {
  try {
    return e.first(w, mine(w, id));
  } catch (x) {
    sorry(id, x);
  }
};
export function office(w) {
  const D = (w.departments ??= { of: {}, proposals: [], done: [], ours: {}, next: 1 });
  let folk;
  for (const [id, e] of Object.entries(departments(w)))
    if (!D.of[id]) {
      if (D.away?.[id]) {
        // Its mod is back, and they have kept everything as it was
        D.of[id] = D.away[id];
        delete D.away[id];
        if (!Object.keys(D.away).length) delete D.away;
        continue;
      }
      const n = usual(w, id, (folk ??= people(w)));
      D.of[id] = { head: null, staff: n, want: n, set: e.set, sets: { ...e.sets }, notes: {} };
      if (e.gangs) {
        D.of[id].office = clerksFor(w, id, folk);
        if (w.econ?.gangs) setGangs(w, w.econ.budget.gangs);
      }
      // Whoever sits there on the first day does things as they have always been done here: about .5, and like the
      // others there
      D.of[id].head = { ...plain(w, id), ...(e.first && own(w, id, e)) };
      if (ofMod(id) && w.t && w.econ?.news)
        news(w, `The Administration has set up a new department: ${e.name}`, { who: 'administration', dept: id });
    }
  return D;
}

// A game is begun or opened: everybody is in their place before anybody looks. Without departments nothing is written.
// A department whose mod isn't here is an empty room: its people stay and are paid, and it waits in `away`
export function opened(w) {
  if (!entered) return;
  const D = office(w),
    known = all().of;
  for (const id of Object.keys(D.of))
    if (ofMod(id) && !known[id]) {
      (D.away ??= {})[id] = D.of[id];
      delete D.of[id];
    }
  D.proposals = D.proposals.filter(p => D.of[p.dept] && knows(p.act));
}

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
export function settingOf(w, name, cost = 0) {
  const dept = deptOf(w, name) ?? 'staff', // what nobody has claimed, from a mod for instance
    d = office(w).of[dept],
    own = d?.sets[name],
    s = own ?? d?.set ?? 'hand';
  return { dept, own: own != null, set: typeof s === 'string' ? s : cost > s.upTo ? 'ask' : s.set };
}
// What another department has taken over nobody else does any more
const settingIn = (w, id, name, cost) =>
  (claimed(w, name) ?? id) === id ? settingOf(w, name, cost).set : /** @type {const} */ ('hand');
// Several acts at one signature (project): it is left to a department only as far as each of its steps is
const FREE = ['hand', 'ask', 'run'];
const settingFor = (w, id, name, args, much) =>
  [[name, much], ...(args.steps ?? []).map(s => [s.act, s.args?.amount ?? much])]
    .map(([name, much]) => settingIn(w, id, name, much))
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
      ...{ id, dept: d, head: d.head, notes: d.notes, brief, terms: all().of[id].terms },
      able: d.head ? (d.head.able[id] ?? 0.3) : 0.25,
      strength: Math.max(0.25, d.staff / usual(w, id)),
      leans: { ...L, daring: clamp(L.daring + push, -1, 1) },
      quote: (name, args) => quote(w, name, args),
      setting: (name, cost) => settingIn(w, id, name, cost),
      ours: key => ours(w, key),
      guess: (what, truth, o) => guess(w, me, what, truth, o),
      sound: project => sound(w, me, project),
      put: (name, args, about) => put(w, id, name, args, about),
      // Reckoned when somebody asks, for most only want to know who sits there
      get books() {
        return books(w);
      },
    };
  return me;
}

// What one of them says when it is asked about a project, for a sheet: `weigh` or `objects` of its entry. They look at
// it
// as on the day on which it was laid before us (at), and nothing may come of it, for the page asks as often as it likes
function asked(w, id, what, paper, at) {
  const e = departments(w)[id];
  if (!e?.[what]) return null;
  const me = handed(w, id),
    notes = structuredClone(me.notes),
    not = () => ({ ok: false, why: 'nothing is done while it is only asked about' });
  Object.assign(me, { at, notes, dept: { ...me.dept, notes }, put: not });
  try {
    return e[what](w, me, paper, doorOf(w)) ?? null;
  } catch (x) {
    sorry(id, x);
    return null;
  }
}
// What the head hopes for. args: the project as it is to be, q: its quote. same: only the loan is another than
// proposed.
// Who proposes a thing may say what it brings with the proposal. Then a part of it brings a part of that
function hoped(w, p, args, q, same = true) {
  const said = asked(w, p.dept, 'weigh', { ...p, args, was: p.args, cost: q.cost || 0, months: q.months || 0 }, p.t),
    part = same || !p.cost ? 1 : (q.cost || 0) / p.cost,
    brings = said?.brings ?? (p.brings ?? 0) * part,
    worth = said?.worth ?? (p.worth != null ? p.worth * part : undefined),
    me = handed(w, p.dept);
  me.at = p.t;
  return {
    ...{ said, brings, worth, after: said?.after ?? ((same && p.after) || q.months || 1) },
    sees: brings > 0 ? me.guess(p.key + ':brings', brings, { rosy: 1 }) : 0,
  };
}
const hope = ({ sees, after, said }, expects = said?.expects) => ({
  ...(sees > 0 ? { brings: r2(sees), after } : {}),
  ...(expects ? { expects } : {}),
});

const keyed = p => `${p.act} ${p.key}`;
// Does it, lays it before the player, or neither. A thing is proposed once: while it waits, and for a year after it was
// refused, it isn't brought again
function put(w, id, name, args, { why, expects, cost, key = keyOf(name, args), months = LAPSE, ...more }) {
  const D = w.departments;
  if (!why) throw Error(`${id} gives no reason for ${name}`);
  if (forPlayer(name, args)) return { ok: false, why: 'only the player may do that' };
  if (ours(w, key)) return { ok: false, why: 'the player has decided this' };
  const q = quote(w, name, args);
  if (!q.ok) return { ok: false, why: q.why };
  const much = q.cost || args.amount || 0, // a loan costs nothing today, and it is a large matter all the same
    set = settingFor(w, id, name, args, much);
  if (set === 'hand') return { ok: false, why: 'it is not left to us' };
  const about = { dept: id, act: name, args, why, key, cost: cost ?? much, ...(expects ? { expects } : {}) };
  for (const k of ['brings', 'after', 'worth']) if (more[k] != null) about[k] = more[k];
  if (set === 'ask') {
    if (D.proposals.some(p => p.act === name && p.key === key)) return { ok: false, why: 'it waits for a signature' };
    const again = D.lapsed?.[keyed(about)];
    D.proposals.push({
      id: 'p' + D.next++,
      t: w.t,
      until: w.t + beside(months),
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
function note(w, about, r, signed, changed) {
  const D = w.departments,
    made = Object.fromEntries(Object.entries(r ?? {}).filter(([k, v]) => typeof v === 'string' && k !== 'why'));
  D.done.push({
    ...{ id: 'd' + D.next++, t: w.t, ...about },
    ...(signed ? { signed } : {}),
    ...(changed ? { changed } : {}),
    ...(Object.keys(made).length ? { made } : {}),
  });
  while (D.done[0].t < w.t - KEEP) D.done.shift();
}

export function decideAll(w, look = (id, f) => f()) {
  if (!entered) return;
  const D = office(w);
  for (const p of D.proposals) if (p.until <= w.t) (D.lapsed ??= {})[keyed(p)] = w.t;
  for (const k in D.lapsed) if (w.t - D.lapsed[k] >= LATELY) delete D.lapsed[k];

  // What nobody signed lapses, and what can no longer be done goes. Neither is a refusal
  D.proposals = D.proposals.filter(p => p.until > w.t && quote(w, p.act, p.args, true).ok);
  for (const k in D.ours) if (w.t - D.ours[k] >= OURS) delete D.ours[k];
  for (const [id, { name, names }] of Object.entries(departments(w)))
    if (ofMod(id) || names.length > 1) {
      // Kept beside it, for a game that is opened without its mod, and because names change
      const d = D.of[id];
      if (d.name && d.name !== name) news(w, `${d.name} is now called ${name}`, { who: 'administration', dept: id });
      d.name = name;
    }
  for (const [id, e] of Object.entries(departments(w))) look(id, () => e.decide(w, handed(w, id)));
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
// A project with something else in it than was proposed. Whoever proposed it says what they think of it then, and the
// others whether they are against it: what they said before was of another project
function otherwise(w, p, change) {
  if (p.act !== 'project') return no('Only a project can be changed before it is signed');
  const { against, for: _, ...was } = p.args,
    q = quote(w, p.act, { ...was, change });
  if (!q.ok) return q;
  const H = hoped(w, p, q.args, q, q.same),
    names = Object.fromEntries(Object.entries(departments(w)).map(([id, e]) => [id, e.name])),
    say = H.said?.say ?? q.args.say,
    args = { steps: q.args.steps, ...(say ? { say } : {}) },
    about = {
      ...{ act: p.act, args, was: p.args, key: p.key, cost: q.cost },
      ...{ brings: H.brings, after: H.after, worth: H.worth },
    },
    says = Object.keys(names).flatMap(id => {
      const why = id === p.dept ? null : asked(w, id, 'objects', about, p.t);
      return why ? [{ dept: id, why }] : [];
    }),
    expects = H.said?.expects ?? (q.same ? p.expects : undefined),
    why = H.said?.why ?? apart(p.why, names).why;
  return {
    ...{ ...q, args, against: says, reason: why, ...hope(H, expects) },
    do() {
      const r = carry(w, p.act, args);
      if (r?.ok === false) return r;
      take(w, p);
      note(
        w,
        {
          ...{ dept: p.dept, act: p.act, args, why: joined(why, says, names), key: p.key, cost: q.cost },
          ...(expects ? { expects } : {}),
        },
        r,
        true,
        true,
      );
      // What we didn't want of it isn't brought again next month
      if (!q.same) w.departments.ours[p.key] = w.t;
      return r;
    },
  };
}
const signing = (w, { id, change }) => {
  const p = paper(w, id);
  if (!p) return no('That is no longer before us');
  if (change) return otherwise(w, p, change);
  const { id: _, t, until, again, ...about } = p,
    q = quote(w, p.act, p.args);
  return {
    ...q,
    hopes: () => (q.ok ? hope(hoped(w, p, p.args, q)) : {}),
    do() {
      const r = carry(w, p.act, p.args);
      if (r?.ok === false) return r;
      take(w, p);
      note(w, about, r, true);
      return r;
    },
  };
};
acts({
  sign: {
    quote(w, args) {
      const { do: _, hopes, ...q } = signing(w, args);
      return { ...q, ...hopes?.() };
    },
    does(w, args) {
      const { do: go, hopes, ...q } = signing(w, args);
      return { ...q, ...go?.() };
    },
  },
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
    const D = office(w),
      d = D.of[dept];
    // One whose mod isn't here can only be given up
    if (D.away?.[dept] && want === 0)
      return { ok: true, why: 'Its people are given notice', do: () => void delete D.away[dept] };
    if (!d) return no('There is no such department');
    if (want != null && !(want >= 0 && want <= 500)) return no('Say how many');
    return {
      ok: true,
      why: want == null ? 'The Chief of Staff will see to it' : 'It stays at that until you say otherwise',
      do() {
        if (want == null) return void delete d.fixed;
        if (departments(w)[dept]?.gangs) setGangs(w, want);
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
// Nobody signs for the player, or leaves anything to anybody in their place, as a step of a project neither
export const forPlayer = (name, args) => DESK.includes(name) || !!args?.steps?.some?.(s => DESK.includes(s?.act));
// What the player has decided by themselves. A proposal that says the same is answered by it
after((w, c, r) => {
  if (c.by || c.inside || r?.ok === false || DESK.includes(c.act) || !deptOf(w, c.act)) return;
  const key = keyOf(c.act, c.args),
    D = office(w);
  D.ours[key] = w.t;
  D.proposals = D.proposals.filter(p => p.key !== key);
});
