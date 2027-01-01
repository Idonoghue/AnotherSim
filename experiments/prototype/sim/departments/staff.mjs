// The Chief of Staff: who heads each department, and how many clerks it has, or gangs at Works.
// The people are in heads.mjs, what clerks cost and how they come and go in staff-clerks.mjs.
// Through the door, for the player and for the department alike:
//   posts { want: { finance: 9, works: 4 } }   how many clerks some of the departments are to have, and gangs Works.
//   Unlike `size`, which is the
//                                    player's word and holds until they take it back, this is changed again next year
//   appoint { dept, who }            into an empty chair. who: from candidates(), or the head of another department.
//                                    Without `who` the quote says who could be had: from: [{ who, name, age, life }]
//   dismiss { dept }                 with three months' pay
// The quotes say who of the other heads would be glad and who sorry. They remember it, and somebody who has had enough
// goes.
//
// SIZES are gone into every March, when the estimates are made, three months after a new Chief has come, when a size is
// released and when the money runs out. Ability is how near they come to what there is to do. Leanings are what they
// make of it: a daring one who would have us do everything builds an empire, a thrifty one starves everybody, and one
// who finds places for people finds them in the offices of their friends. Nobody forbids it. They see that it can be
// paid for some time, and how long that is depends on them too.
// CHAIRS: the Chief chooses, as well as they can judge people. The Chief of Staff is chosen by the other heads. If
// there is nobody left at all, it is whoever is found. After a year an empty chair belongs to the clerk who has done
// the work in it, whatever the settings are, and nothing waits for the player.
import { acts } from '../../core/door.mjs';
import { exp } from '../../core/sums.mjs';
import { date } from '../../core/time.mjs';
import { clamp, news, pay, sum, unit } from '../money.mjs';
import {
  age,
  candidates,
  dismissed,
  drawn,
  find,
  friendly,
  live,
  opinion,
  regard,
  seat,
  sour,
  title,
} from './heads.mjs';
import { needed, setGangs } from '../gangs.mjs';
import { departments, office, unit as unitOf, usual } from './index.mjs';
import { books, guess } from './judge.mjs';
import { costs, payroll } from './staff-clerks.mjs';
import { few } from './staff-lives.mjs';

const US = 'administration',
  LONG = 12, // months after which an empty chair is the clerk's
  NOTICE = 3; // months of pay for whoever is dismissed
const pounds = x => '£' + Math.round(x).toLocaleString('en-GB'),
  names = L => (L.length < 2 ? (L[0] ?? '') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`),
  cap = s => s[0].toUpperCase() + s.slice(1),
  nameOf = (w, id) => departments(w)[id]?.name ?? id,
  theirs = (w, id) => (id === 'staff' ? 'This office' : nameOf(w, id)),
  clerks = (id, n) => `${few(n)} ${unitOf(id, n)}`,
  yearly = (w, p) => p.pay * w.econ.wage * 12;

// Pounds a month that go out beyond what comes in
const loses = w => {
  const B = books(w);
  return B.outgo + B.service - B.income;
};

// ---- What can be done
const no = why => ({ ok: false, why }),
  plan = f => ({
    dept: 'staff',
    quote: (w, args) => ({ ...f(w, args), do: undefined }),
    does(w, args) {
      const { do: go, ...q } = f(w, args);
      return { ...q, ...go?.() };
    },
  }),
  mind = ({ glad, sorry }) =>
    [glad.length && `${names(glad)} would be glad of it`, sorry.length && `${names(sorry)} would take it ill`].filter(
      Boolean,
    );
acts({
  posts: plan((w, { want } = {}) => {
    const D = office(w),
      L = Object.entries(want ?? {});
    if (!L.length) return no('Say how many, and where');
    for (const [id, n] of L) {
      if (!D.of[id]) return no('There is no such department');
      if (!(n >= 1 && n <= 500)) return no('Say how many');
      if (D.of[id].fixed) return no(`It has been settled how many ${unitOf(id)} ${nameOf(w, id)} is to have`);
    }
    const now = Object.fromEntries(Object.entries(D.of).map(([id, d]) => [id, d.want])),
      pays = costs(w, { ...now, ...want }),
      more = pays - costs(w, now),
      over = loses(w) + more;
    return {
      ...{ ok: true, cost: 0, 'a month': Math.round(more), pays: Math.round(pays) },
      // Finance can say so, and can't forbid it
      ...(more > 1 && over > 0
        ? { against: { dept: 'finance', why: `We should pay out ${pounds(over)} a month more than comes in` } }
        : {}),
      why: `${L.map(([id, n]) => `${nameOf(w, id)} ${n}${departments()[id]?.gangs ? ` ${unitOf(id, n)}` : ''} in place of ${D.of[id].want}`).join(', ')}. ${
        Math.abs(more) < 1
          ? 'The pay comes to the same'
          : `${pounds(Math.abs(more))} a month ${more > 0 ? 'more' : 'less'} in pay`
      }. Everybody together would then cost ${pounds(pays)} of the ${pounds(w.econ.income)} a month that comes in`,
      do() {
        for (const [id, n] of L)
          if (departments()[id]?.gangs) setGangs(w, n);
          else D.of[id].want = Math.round(n);
      },
    };
  }),
  appoint: plan((w, { dept, who } = {}) => {
    const d = office(w).of[dept];
    if (!d) return no('There is no such department');
    const card = p => ({ who: p.id, name: p.name, age: age(w, p), life: p.life, 'a year': Math.round(yearly(w, p)) });
    if (!who) return { ...no('Say whom'), from: candidates(w, dept).map(card) };
    if (d.head) return no(d.head.id === who ? `${d.head.name} sits there already` : `${d.head.name} sits there`);
    const p = find(w, who);
    if (!p) return no('They can no longer be had');
    const was = Object.keys(office(w).of).find(id => office(w).of[id].head?.id === who),
      o = opinion(w, dept, p),
      c = card(p);
    return {
      ...{ ok: true, cost: 0, 'a month': Math.round(p.pay * w.econ.wage), ...c, ...o },
      why: [
        `${p.name}, aged ${c.age}, as ${title(w, dept)}, at ${pounds(c['a year'])} a year`,
        ...(was ? [`${nameOf(w, was)} would then be without a head`] : []),
        ...mind(o),
      ].join('. '),
      do() {
        seat(w, dept, p);
      },
    };
  }),
  dismiss: plan((w, { dept } = {}) => {
    const d = office(w).of[dept],
      h = d?.head;
    if (!d) return no('There is no such department');
    if (!h) return no('Nobody sits there');
    const cost = Math.round(h.pay * w.econ.wage * NOTICE),
      { glad, sorry } = opinion(w, dept, h);
    return {
      // Whoever thinks well of them is sorry, and the other way about
      ...{ ok: true, cost, name: h.name, glad: sorry, sorry: glad },
      why: [
        `${h.name} would go with three months' pay, ${pounds(cost)}`,
        ...mind({ glad: sorry, sorry: glad }),
        `Until there is somebody else the longest-serving ${departments()[dept]?.gangs ? 'foreman' : 'clerk'} does the work`,
      ].join('. '),
      do() {
        pay(w, US, 'home:' + w.econ.main, cost, 'pay on leaving');
        dismissed(w, dept);
      },
    };
  }),
});

// ---- Chairs
// Whoever is near sixty won't be there for long
const old = (w, p) => 0.015 * Math.max(0, age(w, p) - 52);
export function choose(w, me, dept, L) {
  const kin = me.head?.kin ?? 0,
    thrift = Math.max(0, -me.leans.daring),
    able = p => me.guess('person:' + p.id, p.able[dept] ?? 0.3, { spread: 0.9 }),
    likes = p => (me.head ? regard(w, me.head, p) : 0),
    by = f => L.reduce((a, p) => (f(p) > f(a) ? p : a)),
    best = by(p => able(p) + (0.12 + 0.7 * kin) * likes(p) - 0.4 * thrift * (p.pay / 1.6 - 1) - old(w, p)),
    first = by(p => able(p) - old(w, p)),
    who = `${best.name}, aged ${age(w, best)}. ${best.life[0]}`;
  const why =
    best === first
      ? `${who} ${L.length > 1 ? `Of the ${few(L.length)} who were thought of, the best for the work.` : 'Nobody else was to be had.'}`
      : kin > 0.3 && likes(best) > 0
        ? `${who} Known to this office for a long time, and can be relied upon.`
        : best.pay < first.pay && thrift > 0.3
          ? `${who} Asks ${pounds(yearly(w, first) - yearly(w, best))} a year less than ${first.name}, and will do.`
          : `${who} Will get on with the rest of us.`;
  return { p: best, why };
}
// The heads of the others choose the Chief of Staff, each by their own lights: whom they think able, whom they get on
// with, and whether they want it themselves
function elect(w, L) {
  const heads = Object.values(office(w).of).flatMap(d => (d.head ? [d.head] : [])),
    score = (v, p) =>
      guess(
        w,
        { id: 'staff', head: v, able: v.able.staff ?? 0.3, leans: v.leans },
        'person:' + p.id,
        p.able.staff ?? 0.3,
        { spread: 0.9 },
      ) + (v.id === p.id ? 0.1 + 0.3 * v.leans.daring : 0.45 * regard(w, v, p)),
    top = f => L.reduce((a, p) => (f(p) > f(a) ? p : a)),
    best = top(p => sum(heads.map(v => score(v, p) - old(w, p)))),
    own = heads.map(v => [v, top(p => score(v, p))]),
    were = own.filter(([v, p]) => p === best && v.id !== best.id).map(([v]) => v.name),
    others = own.filter(([v, p]) => p !== best && v.id !== best.id);
  return {
    p: best,
    why: [
      were.length
        ? `${names(were)} ${were.length > 1 ? 'were' : 'was'} for ${best.name}`
        : `${best.name} was nobody's first choice, and nobody had much against it`,
      ...others.map(
        ([v, p]) => `${v.name} ${p.id === v.id ? 'would have taken it' : `would sooner have had ${p.name}`}`,
      ),
    ]
      .map(s => s + '.')
      .join(' '),
  };
}
function fill(w, me) {
  const D = office(w),
    N = me.notes,
    ids = Object.keys(D.of).filter(id => !D.of[id].head);
  if (!ids.length) return;
  const since = (N.empty ??= {}),
    nobody = ids.length === Object.keys(D.of).length,
    // The Chief first, who may then choose the others
    order = [...ids].sort((a, b) => (b === 'staff') - (a === 'staff'));
  for (const id of order) since[id] ??= w.t;
  const put = (id, { p, why }) =>
    me.put('appoint', { dept: id, who: p.id }, { why, cost: Math.round(yearly(w, p)), key: `head:${id}:${p.id}` });
  if (me.setting('appoint') !== 'hand')
    for (const id of order) {
      const waited = w.t - since[id];
      // One name at a time is laid before the player. Whom they refuse isn't brought again, but somebody else is
      if (D.proposals.some(p => p.act === 'appoint' && p.args.dept === id)) continue;
      if (nobody) {
        const p = Object.values(N.drawn ?? {}).find(p => p.id.startsWith(`d:${id}:`)) ?? drawn(w, id);
        if (p)
          put(id, {
            p,
            why: `There is nobody left who has done it. ${p.name} lives here and is willing. What will come of it nobody can say.`,
          });
        continue;
      }
      if (waited < (id === 'staff' ? 1 : clamp(Math.round(2 / me.strength), 1, 5))) continue;
      if (id !== 'staff' && !me.head && waited < 8) continue; // that is for the new Chief to settle
      const heads = id === 'staff' ? Object.values(D.of).flatMap(d => (d.head ? [d.head] : [])) : [],
        L = [...heads, ...candidates(w, id)].filter(p => !me.ours(`head:${id}:${p.id}`));
      const p = !L.length && drawn(w, id);
      if (L.length) put(id, id === 'staff' ? elect(w, L) : choose(w, me, id, L));
      else if (p) put(id, { p, why: `Nobody else would come. ${p.name} lives here and is willing.` });
    }
  for (const id of order)
    if (!D.of[id].head && w.t - since[id] >= LONG) {
      const clerk = candidates(w, id).find(p => p.id.startsWith('in:')),
        p = clerk || drawn(w, id);
      if (p)
        seat(
          w,
          id,
          p,
          clerk && `${p.name} has done the work of ${title(w, id)} for a year, and is now appointed to it`,
        );
    }
}
// A Chief who can judge people sees after a few years who isn't up to the work. A bad one doesn't, and either of them
// may fall out with somebody. One in a year at the most
function turnOut(w, me) {
  if (!me.head || date(w).month !== 8 || me.setting('dismiss') === 'hand') return;
  const D = office(w),
    kin = me.head.kin ?? 0;
  for (const [id, d] of Object.entries(D.of)) {
    const h = d.head;
    if (id === 'staff' || !h || w.t - h.since < 24) continue;
    const r = regard(w, me.head, h),
      // Somebody whose work they have had before them for years they know better than a stranger
      see = (p, spread = 0.9) => me.guess('person:' + p.id, p.able[id] ?? 0.3, { spread }),
      seen = see(h, 0.35),
      bad = me.able > 0.4 && seen < 0.3 && !(kin > 0.3 && r > friendly),
      better = bad && Math.max(...candidates(w, id).map(p => see(p))) > 1.5 * seen,
      quarrel = r < sour - 0.15 && unit(w, w.t, 'quarrel', h.id) < 0.3 * (1.2 - me.able) + 0.5 * kin;
    if (!better && !quarrel) continue;
    me.put(
      'dismiss',
      { dept: id },
      {
        why: better
          ? `The work of ${nameOf(w, id)} has been badly done for some years, and there are better people to be had.`
          : `${h.name} and this office cannot work together, and one of us has to go.`,
        expects: 'Somebody else within a few months.',
      },
    );
    return;
  }
}

// ---- Sizes
// What there is to do in a department, against what is usual for so many people: 1 as on the first day
const open = w => w.trade?.letters?.filter(l => l.state === 'open').length ?? 0,
  ours = w => w.econ.sites.filter(s => s.payer === US).length,
  WORK = {
    finance: w => 0.9 + 0.1 * w.econ.loans.filter(l => l.to === US).length,
    // So many as its head asks for, who has reckoned it (works.mjs, asks)
    works: w => (office(w).of.works?.notes.asks?.n ?? needed(w)) / needed(w),
    planning: w =>
      0.9 + 0.04 * open(w) + 0.06 * ours(w) + 0.1 * Object.values(w.firms).filter(f => f.owner === US && f.open).length,
    staff: w => 0.95 + 0.1 * Object.values(office(w).of).filter(d => !d.head).length,
  };
const SOONER = {
  staff: 'Empty posts filled sooner.',
  finance: 'More of the rates got in.',
  works: 'Better roads and streets, and jobs begun sooner.',
  planning: 'Each matter settled sooner.',
};
export const work = (w, id) => clamp(WORK[id]?.(w) ?? 1, 0.4, id === 'works' ? 2.5 : 1.8);

function sizes(w, me) {
  if (me.setting('posts') === 'hand') return;
  const D = office(w),
    N = me.notes,
    bold = me.leans.daring,
    kin = me.head?.kin ?? 0,
    // What the player spends on the roads is how many gangs there are, and that is left alone for a year as well
    free = Object.keys(D.of).filter(id => !D.of[id].fixed && !(departments()[id]?.gangs && me.ours('spend'))),
    let_go = (N.held ?? []).some(id => free.includes(id)),
    B = books(w),
    { budget, crew } = w.econ,
    // Teachers, road men and water men who have gone are to come back, and are no money to spare
    gone = sum(
      ['water', 'roads', 'schools'].map(
        k => (1 - crew[k]) * budget[k] * (k === 'schools' ? (w.econ.history.at(-1)?.people ?? 0) : 1),
      ),
    ),
    month = Math.max(1, B.outgo + B.service + gone),
    // It is running out, and anybody can see that there is a year left. A bold one waits for some months more. The
    // last cut has to show in the books before there is another
    runs = month - B.income,
    pinched = runs > 0 && B.cash < month + runs * (12 - 4 * bold) && w.t - (N.cut ?? -99) > 5,
    usually = date(w).month === 2 || (me.head && w.t - me.head.since === 3) || let_go;
  N.held = Object.keys(D.of).filter(id => D.of[id].fixed);
  if (!free.length || !(usually || pinched)) return;
  const now = Object.fromEntries(free.map(id => [id, D.of[id].want])),
    want = { ...now },
    base = Object.fromEntries(free.map(id => [id, usual(w, id)])),
    taste = exp(0.5 * bold + 0.3 * me.leans.public + 0.15 * me.leans.care),
    friend = id => id !== 'staff' && D.of[id].head && me.head && regard(w, me.head, D.of[id].head) > friendly;
  if (usually) {
    // What they make of each department is a view they have, and each year moves it a little. So a poor one is wrong in
    // the same way for some time, and doesn't take on people one year and give them notice the next
    const who = me.head?.id ?? 'clerk';
    if (N.view?.of !== who) N.view = { of: who, work: {} };
    for (const id of free) {
      const own = id === 'staff' ? exp(0.6 * Math.max(0, bold)) : 1,
        looks = me.guess('work:' + id, work(w, id), { spread: 0.3 }),
        // What Works asks for is there to be seen, and is believed sooner
        view = (N.view.work[id] =
          (N.view.work[id] ?? looks) + (id === 'works' ? 0.7 : 0.3) * (looks - (N.view.work[id] ?? looks))),
        n = base[id] * view * taste * own * (1 + kin * (friend(id) || id === 'staff' ? 0.9 : 0.2));
      want[id] = Math.round(clamp(n, Math.max(1, 0.4 * base[id]), 2.5 * base[id]));
      // One more or less is not worth a paper, nor is one in seven
      if (Math.abs(want[id] - now[id]) < Math.max(departments()[id]?.gangs ? 1 : 2, 0.15 * now[id])) want[id] = now[id];
      // Who has had to give people notice takes on nobody for two years after
      if (w.t - (N.cut ?? -99) < 24) want[id] = Math.min(want[id], now[id]);
    }
  }
  // For how long could it be paid, with something left in hand at the end? By the figures as they see them
  const keep = clamp(3 - 2.5 * bold, 0.5, 5.5) * month,
    months = clamp(24 - 14 * bold, 8, 40),
    spare = me.guess('comes in', B.income, { spread: 0.15, rosy: 1 }) - month - B.left / months,
    most = pinched ? -runs : spare + (B.cash - keep) / months,
    more = costs(w, want) - costs(w, now);
  let saving = false;
  if (more > most && more > 0) {
    const k = clamp(most / more);
    for (const id of free) if (want[id] > now[id]) want[id] = now[id] + Math.floor(k * (want[id] - now[id]));
  }
  if (most < 0) {
    // Somebody has to go. Whoever knows the work spares the collectors there is work for, since they bring in more than
    // they are paid. Nobody is so poor at it that the rates are left lying: with fewer than this, every month there
    // would be less to pay with
    saving = true;
    const least = id => Math.max(1, Math.round((id === 'finance' ? 0.8 : 0.4) * base[id])),
      spared = id => id === 'finance' && me.able > 0.4,
      from = free.filter(id => !spared(id));
    for (const id of free) want[id] = Math.min(want[id], now[id]);
    if (free.some(spared))
      want.finance = clamp(now.finance, least('finance'), Math.max(least('finance'), base.finance));
    const still = -most - (costs(w, now) - costs(w, { ...now, finance: want.finance })),
      part = clamp(still / Math.max(1, costs(w, now) - costs(w, Object.fromEntries(from.map(id => [id, 0])))), 0, 0.5);
    for (const id of from)
      want[id] =
        id === 'finance' || now[id] > least(id)
          ? Math.max(least(id), Math.min(want[id], Math.round(now[id] * (1 - part))))
          : now[id];
  }
  const changed = free.filter(id => want[id] !== now[id]);
  if (!changed.length) return;
  // What was laid before the player and not signed isn't brought every year
  const asks = me.setting('posts', 1) === 'ask';
  if (asks && !saving && !let_go && w.t - (N.laid ?? -99) < 36) return;
  const by = id => want[id] - now[id],
    top = changed.reduce((a, id) => (Math.abs(by(id)) > Math.abs(by(a)) ? id : a)),
    up = by(top) > 0,
    all = costs(w, want) - costs(w, now),
    why = saving
      ? up
        ? 'The rates are not got in, for want of collectors.'
        : 'What comes in will not pay everybody through the year.'
      : up && kin > 0.3 && (friend(top) || top === 'staff')
        ? 'There are steady people known to this office who are in want of a place.'
        : up && taste > 1.15
          ? 'There is a great deal to be done here, and it cannot be done by so few.'
          : !up && taste < 0.87
            ? 'The work can be done by fewer, and the rest is money saved.'
            : up
              ? top === 'works' && D.of.works.notes.asks?.why
                ? D.of.works.notes.asks.why
                : `${theirs(w, top)} has more in hand than ${clerks(top, now[top])} can see to.`
              : `${theirs(w, top)} has not work enough for ${clerks(top, now[top])}.`,
    r = me.put(
      'posts',
      { want: Object.fromEntries(changed.map(id => [id, want[id]])) },
      {
        ...{ why, cost: Math.max(0, Math.round(12 * all)), key: 'posts' },
        expects: all < -1 ? `${pounds(-all)} a month less to pay.` : up ? SOONER[top] : undefined,
      },
    );
  if (r.ok && saving) N.cut = w.t;
  if (r.asked) N.laid = w.t;
}

// On the first day the offices take a quarter of what comes in. Finance says so once when it is over a third and more
// goes out than comes in, whoever wanted so many, and again if it has been put right in between
function tooDear(w, N) {
  const pays = payroll(w),
    over = loses(w),
    { income } = w.econ;
  if (over > 0 && pays > 0.35 * income) {
    if (N.dear == null)
      news(
        w,
        `Finance says that the offices take ${pounds(pays)} of the ${pounds(income)} a month that comes in, and that ${pounds(over)} a month more goes out than we get`,
        { who: US, dept: 'finance' },
      );
    N.dear = w.t;
  } else if (w.t - (N.dear ?? w.t) > 11) delete N.dear;
}

function busyWith(w) {
  const D = office(w),
    empty = Object.keys(D.of).filter(id => !D.of[id].head),
    posts = sum(Object.values(D.of).map(d => Math.max(0, d.want - d.staff)));
  return empty.length
    ? `Looking for a ${names(empty.map(id => title(w, id)))}`
    : posts
      ? `${cap(few(posts))} post${posts > 1 ? 's' : ''} to fill`
      : null;
}

/** @type {import('../../contracts').Departments.Entry} */
export default {
  name: 'Chief of Staff',
  clerks: 0.9,
  set: 'ask',
  sets: {},
  decide(w, me) {
    fill(w, me);
    sizes(w, me);
    turnOut(w, me);
    tooDear(w, me.notes);
    live(w);
    const doing = busyWith(w);
    if (doing) me.dept.doing = doing;
    else delete me.dept.doing;
  },
};
