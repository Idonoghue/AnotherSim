// The Chief of Staff and the people: does it hold?   node sim/departments/staff-check.mjs
// Who sits there on the first day, what a life tells of somebody, the acts, and games of thirty years in which all the
// heads are lost at once, nobody signs anything, or there is no money for a year.
import '../../fake.mjs';
import { act, begin, list, quote } from '../../core/door.mjs';
import '../../kits/index.mjs';
import { load } from '../../world/make.mjs';
import { month, start } from '../index.mjs';
import { pay, sum } from '../money.mjs';
import { post } from '../../trade/offers.mjs';
import { handed, office, usual } from './index.mjs';
import './all.mjs';
import { age, candidates, find, gone, plain } from './heads.mjs';
import { payroll } from './staff-clerks.mjs';
import { choose } from './staff.mjs';

let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
};
const US = 'administration',
  IDS = ['staff', 'finance', 'works', 'planning'],
  raw = {},
  mean = L => sum(L) / L.length;
for (const s of [1, 2, 3]) raw[s] = JSON.stringify(await load(s));
const fresh = (seed = 1, set = 'run') => {
  const w = start(JSON.parse(raw[seed]));
  begin(w);
  act(w, 'leaveTo', { dept: 'staff', set });
  return w;
};
const on = (w, n, each) => {
  for (let i = 0; i < n; i++) {
    month(w, { due: post });
    each?.(w);
  }
  return w;
};
// The few clerks of Works among them, and its gangs not
const clerks = w => sum(Object.values(w.departments.of).map(d => d.office ?? d.staff));

// ---- The first day
{
  const w = fresh(),
    was = w.seed,
    H = [];
  for (let s = 1; s <= 200; s++) {
    w.seed = s;
    for (const id of IDS) H.push([id, plain(w, id)]);
  }
  w.seed = was;
  const far = Math.max(...H.map(([id, h]) => Math.abs(h.able[id] - 0.5))),
    leans = Math.max(...H.flatMap(([, h]) => Object.values(h.leans).map(Math.abs)));
  ok(
    'the first four are near .5, and lean this way or that',
    far <= 0.181 && leans <= 0.9,
    `${far.toFixed(2)}, ${leans.toFixed(2)}`,
  );
  ok('and differ by seed', new Set(H.map(([, h]) => h.name)).size > 90);
  ok(
    'nobody has worked for longer than they have lived',
    H.every(([, h]) => age(w, h) >= 39 && age(w, h) <= 56),
  );
  for (const s of [1, 2, 3]) {
    const g = fresh(s);
    ok(
      `region ${s}: the offices cost what they did`,
      Math.abs(payroll(g) / g.econ.budget.staff - 1) < 0.04,
      `£${payroll(g).toFixed(0)}, £${g.econ.budget.staff}`,
    );
  }
}

// ---- Who could be had
{
  const w = fresh(),
    before = JSON.stringify(w),
    all = [];
  for (let t = 0; t < 600; t += 6) {
    w.t = t;
    for (const id of IDS) all.push(...candidates(w, id).map(p => [id, p]));
  }
  w.t = 0;
  ok('asking who could be had changes nothing', JSON.stringify(w) === before);
  ok(
    'a life has two to four lines',
    all.every(([, p]) => p.life.length >= 2 && p.life.length <= 4),
    `${all.length} people`,
  );
  const wide = all.map(([id, p]) => p.able[id]).sort((a, b) => a - b),
    at = x => wide[Math.floor(x * wide.length)];
  ok(
    'some are good at it and some are not',
    at(0.1) < 0.3 && at(0.9) > 0.6,
    `${at(0.1).toFixed(2)}, ${at(0.5).toFixed(2)}, ${at(0.9).toFixed(2)}`,
  );
  const good = all.filter(([, p]) => Math.max(...Object.values(p.able)) - Math.min(...Object.values(p.able)) > 0.2);
  ok(
    'a good treasurer may be a poor builder',
    good.length > all.length / 3,
    `${Math.round((100 * good.length) / all.length)}%`,
  );
  // Can somebody who only reads the lives tell who is the better one?
  const WELL =
      /two audits|no auditor|half per cent|within the estimate|by the winter|dug up|forty farms|before the price|boot factory|by Christmas|offices of their own|forty teachers|bring their sums|without looking|put more than one|foremen come|every field|talked to|to be taught|in all but name/i,
    ILL =
      /made up again|accounted for|never had to find|fell in the spring|another firm\.|not yet made|clay ran|been given for it|have shut|five head clerks|who had engaged|one boy|closed late|rate books to|never right|wrong road|written twice|mislaid|fallen out|neither has stayed/i,
    own = p => Math.max(...Object.values(p.able)),
    read = re => all.filter(([, p]) => re.test(p.life[1])).map(([, p]) => own(p)),
    [well, ill] = [read(WELL), read(ILL)];
  ok(
    'a life tells who is able',
    mean(well) > mean(ill) + 0.25 && well.length > 40 && ill.length > 40,
    `${mean(well).toFixed(2)} of ${well.length}, ${mean(ill).toFixed(2)} of ${ill.length}`,
  );
  ok('and is now and then wrong', Math.min(...well) < Math.max(...ill));
  // An able Chief sees better who is good
  const picks = able => {
    const L = [];
    for (let t = 0; t < 600; t += 6)
      for (const id of IDS.slice(1)) {
        w.t = t;
        w.departments.of.staff.head.able.staff = able;
        const me = handed(w, 'staff');
        L.push(choose(w, me, id, candidates(w, id)).p.able[id]);
      }
    w.t = 0;
    return mean(L);
  };
  const [sharp, dull] = [picks(0.9), picks(0.1)];
  ok(
    'an able Chief chooses better people',
    sharp > dull + 0.1,
    `${sharp.toFixed(2)}, ${dull.toFixed(2)}, of whom the middling is ${mean(wide).toFixed(2)}`,
  );
}

// ---- The acts
{
  const w = fresh(1, 'hand'),
    D = office(w),
    was = D.of.works.head,
    q = quote(w, 'dismiss', { dept: 'works' }),
    from = quote(w, 'appoint', { dept: 'works' }).from;
  ok('who could be had is in the quote', from.length === 4 && from.every(p => p.life && p.age && p['a year'] > 20));
  ok('a chair that is taken has to be emptied first', !quote(w, 'appoint', { dept: 'works', who: from[1].who }).ok);
  const had = w.parties[US].cash;
  act(w, 'dismiss', { dept: 'works' });
  ok(
    "dismissed, with three months' pay",
    !D.of.works.head && Math.abs(had - w.parties[US].cash - q.cost) < 0.01,
    q.why,
  );
  const a = quote(w, 'appoint', { dept: 'works', who: from[1].who });
  act(w, 'appoint', { dept: 'works', who: from[1].who });
  ok('appointed', D.of.works.head?.name === from[1].name && D.of.works.head.since === w.t, a.why);
  act(w, 'dismiss', { dept: 'staff' });
  act(w, 'appoint', { dept: 'staff', who: D.of.works.head.id });
  ok('whoever moves leaves a chair behind', D.of.staff.head?.name === from[1].name && !D.of.works.head);
  ok(
    'and their life says where they were',
    /here as head of Works/.test(D.of.staff.head.life[0]),
    D.of.staff.head.life[0],
  );
  ok(
    "somebody who was never here can't be appointed",
    !quote(w, 'appoint', { dept: 'works', who: was.id }).ok &&
      !quote(w, 'appoint', { dept: 'works', who: 'c:works:-9:0' }).ok,
  );
  ok('nobody is told a number of ability', !/\b0?\.\d|able \d|\d%/.test(JSON.stringify([q.why, a.why, from])));
  act(w, 'posts', { want: { planning: 9 } });
  on(w, 12);
  ok(
    'posts are filled, in some months',
    D.of.planning.staff >= 8 && !D.of.planning.fixed,
    `${D.of.planning.staff} of 9`,
  );
}
{
  const w = fresh();
  Object.assign(w.departments.of.staff.head, { leans: { daring: 0.9, public: 0.8, care: 0 } });
  act(w, 'size', { dept: 'works', want: 3 });
  on(w, 26);
  const d = w.departments.of.works;
  ok(
    'what the player has fixed stays',
    d.want === 3 && d.staff === 3 && clerks(w) > 32,
    `Works 3, and ${clerks(w)} clerks in all`,
  );
  ok('and nobody proposes otherwise', !quote(w, 'posts', { want: { works: 8 } }).ok);
  act(w, 'size', { dept: 'works', want: null });
  on(w, 1);
  ok('released, the Chief decides again', d.want > 5, d.want);
}
// What they are like shows
{
  const size = (able, leans, kin = 0) => {
    const L = [1, 3].map(s => {
      const w = fresh(s),
        h = w.departments.of.staff.head;
      for (const k in h.able) h.able[k] = able;
      Object.assign(h, { leans, kin });
      let n = 0;
      on(w, 48, w => void (n += w.t > 36 ? clerks(w) / 12 : 0));
      return n;
    });
    return mean(L);
  };
  const empire = size(0.5, { daring: 0.9, public: 0.8, care: 0 }),
    plainly = size(0.9, { daring: 0, public: 0, care: 0 }),
    starves = size(0.5, { daring: -0.9, public: -0.3, care: 0 }),
    friends = size(0.5, { daring: 0, public: 0, care: 0 }, 0.9);
  ok(
    'one builds an empire, one starves everybody, one hires friends, and an able one fits',
    empire > 1.5 * plainly && starves < 0.75 * plainly && friends > 1.1 * plainly && Math.abs(plainly - 27) < 5,
    [empire, starves, friends, plainly].map(Math.round).join(', '),
  );
}

// ---- Thirty years
const long = (w, { lose, ruin } = {}) => {
  const D = w.departments,
    was = {},
    o = { empty: 0, least: 99, sat: new Set(), after: null, back: null };
  on(w, 360, w => {
    for (const id of IDS) {
      const d = D.of[id];
      was[id] = d.head ? 0 : (was[id] ?? 0) + 1;
      o.empty = Math.max(o.empty, was[id]);
      o.least = Math.min(o.least, d.staff);
      if (d.head) o.sat.add(d.head.id);
    }
    if (w.t === lose + 1) o.after = IDS.map(id => D.of[id].head);
    if (w.t === lose) for (const id of IDS) gone(w, id, h => `${h.name} was lost`);
    // For a year whatever there is goes Outside
    if (w.t >= ruin && w.t < ruin + 12) pay(w, US, 'outside', w.parties[US].cash, 'a trial');
    if (ruin && !o.back && w.t > ruin + 12 && D.of.finance.staff >= 0.65 * usual(w, 'finance'))
      o.back = w.t - ruin - 12;
  });
  return o;
};
{
  const w = fresh(),
    o = long(w, { lose: 96 });
  ok(
    'all heads lost at once: the next month there are others',
    o.after.every(h => h?.home && w.buildings[h.home]),
    o.after.map(h => h?.life[0]).join(' '),
  );
  ok('no chair stays empty', o.empty <= 6, `${o.empty} months at the most, and ${o.sat.size} people in thirty years`);
  ok('no department falls to nothing', o.least >= 1, o.least);
  const D = w.departments;
  ok(
    'everything that was done has its reason',
    D.done.length > 0 && D.done.every(d => d.why.length > 20 && !/undefined|NaN/.test(d.why + (d.expects ?? ''))),
    `${D.done.length} in the last five years`,
  );
}
{
  const w = fresh(1, 'ask'),
    o = long(w, { lose: 96 });
  ok('on asking, and nobody signs: the clerk has the chair after a year', o.empty === 12, `${o.empty} months`);
  ok('the sizes stay as they were', clerks(w) >= 23 && !w.departments.done.some(d => d.dept === 'staff'), clerks(w));
  gone(w, 'works', () => 'for a trial');
  on(w, 4);
  const p = w.departments.proposals.find(p => p.act === 'appoint');
  act(w, 'refuse', { id: p.id });
  on(w, 1);
  const q = w.departments.proposals.find(p => p.act === 'appoint');
  ok(
    "whom we refuse isn't brought again, but somebody else is",
    q && q.args.who !== p.args.who,
    `${find(w, p.args.who)?.name}, then ${find(w, q?.args.who)?.name}`,
  );
  act(w, 'sign', { id: q.id });
  ok('signed, they have the chair', w.departments.of.works.head?.id === q.args.who);
}
for (const s of [1, 3]) {
  const w = fresh(s),
    o = long(w, { ruin: 72 });
  ok(
    `region ${s}, without a penny for a year: the collectors come back`,
    o.back && o.back <= 60 && w.departments.of.finance.staff >= 0.6 * usual(w, 'finance'),
    `in ${o.back} months, and after thirty years ${IDS.map(id => w.departments.of[id].staff).join(', ')}`,
  );
}

// ---- Played again
{
  const play = (cmds, w = fresh()) => {
      for (const c of cmds.filter(c => !c.inside)) {
        on(w, c.t - w.t);
        act(w, c.act, c.args, c.by);
      }
      return on(w, 72 - w.t);
    },
    w = play([
      { t: 14, act: 'dismiss', args: { dept: 'finance' } },
      { t: 30, act: 'size', args: { dept: 'planning', want: 4 } },
    ]),
    again = play(list(w).commands.slice(1));
  ok(
    'played again it is the same game',
    JSON.stringify(w) === JSON.stringify(again),
    `${list(w).commands.filter(c => c.inside).length} done by the department`,
  );
}
console.log(bad ? `${bad} wrong` : 'all good');
process.exit(bad ? 1 : 0);
