// Does the frame of the departments keep its word?   node sim/departments/check.mjs
// Settings, limits, proposals signed, refused and lapsed, what the player has decided themselves, and a game played
// again. What each department decides is checked beside it.
import '../../fake.mjs';
import { act, acts, begin, list, quote } from '../../core/door.mjs';
import '../../kits/index.mjs';
import { load } from '../../world/make.mjs';
import { month, start } from '../index.mjs';
import '../acts.mjs';
import { pay } from '../money.mjs';
import finance from './finance.mjs';
import { department, handed, keyOf, office, settingOf } from './index.mjs';
import works from './works.mjs';

let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
};
department('finance', finance);
department('works', works);
acts({ gift: { does: (w, { much }) => void pay(w, 'outside', 'administration', much, 'a gift for a trial') } });
// Wants to borrow a little every month, by Finance's setting
let wants = () => null;
department('trial', {
  ...{ name: 'Trial', clerks: 0.1, set: 'hand', sets: {} },
  decide(w, me) {
    const a = wants(w);
    if (a) me.put(a.act, a.args, { why: 'for a trial', key: a.key, months: 2 });
  },
});
const first = JSON.stringify(await load(1)),
  fresh = () => {
    const w = start(JSON.parse(first));
    // Works has papers of its own, and here they are counted
    Object.assign(office(w).of.works, { set: 'hand', sets: {} });
    // Nothing is paid back early while loans are counted here
    office(w).of.finance.sets.repay = 'hand';
    begin(w);
    return w;
  },
  on = (w, n = 1) => {
    for (let i = 0; i < n; i++) month(w, {});
  },
  loans = w => w.econ.loans.filter(l => l.to === 'administration').length,
  // Finance may have something of its own to lay before us in the same months
  papers = w => w.departments.proposals.filter(p => p.dept === 'trial'),
  lately = w => w.departments.done.filter(d => d.dept === 'trial').at(-1),
  borrow = (amount = 300) => ({ act: 'borrow', args: { amount, months: 60 } });

let w = fresh(),
  had = loans(w);
wants = () => borrow();
act(w, 'leaveTo', { dept: 'finance', set: 'hand' });
on(w);
ok('by hand nothing is done and nothing proposed', loans(w) === had && !papers(w).length);
act(w, 'leaveTo', { dept: 'finance', set: 'ask' });
on(w, 2);
ok('on asking it is proposed, and once', loans(w) === had && papers(w).length === 1);
let p = papers(w)[0];
ok('a proposal has its quote', quote(w, 'sign', { id: p.id }).rate > 0, quote(w, 'sign', { id: p.id }).why);
const before = list(w).commands.length;
act(w, 'sign', { id: p.id });
ok(
  'signed, it is done, and is one line in the list',
  loans(w) === had + 1 && list(w).commands.length === before + 1 && lately(w).signed,
);
on(w);
p = papers(w)[0];
act(w, 'refuse', { id: p.id });
on(w, 11);
ok('refused, it stays away for a year', loans(w) === had + 1 && !papers(w).length);
on(w, 2);
ok('and may come again after it', papers(w).length === 1);
wants = () => null;
on(w, 3);
ok('unsigned, it lapses', !papers(w).length);

wants = () => borrow(700);
act(w, 'leaveTo', { dept: 'finance', act: 'borrow', set: { set: 'run', upTo: 500 } });
ok('a limit', settingOf(w, 'borrow', 400).set === 'run' && settingOf(w, 'borrow', 600).set === 'ask');
on(w);
ok('above it, it asks', papers(w).length === 1);
had = loans(w);
act(w, 'borrow', { amount: 250, months: 60 });
ok('the player does it themselves: the proposal is answered', !papers(w).length && loans(w) === had + 1);
act(w, 'leaveTo', { dept: 'finance', act: 'borrow', set: 'run' });
on(w, 5);
ok('and for a year it is theirs', loans(w) <= had + 1);
act(w, 'handBack', { key: 'borrow' });
on(w);
ok('handed back, it runs', lately(w).act === 'borrow' && !lately(w).signed);
ok('a key says what it is about', keyOf('road', { road: 'cray-gant', mode: 'metalled' }) === 'road:cray-gant');
act(w, 'size', { dept: 'finance', want: 3 });
ok('a size stays fixed', w.departments.of.finance.fixed && w.departments.of.finance.want === 3);
ok('a wrong setting is refused', act(w, 'leaveTo', { dept: 'finance', set: 'perhaps' }).ok === false);

// What lapsed is known for it when it comes again. In a game of its own, and only the papers of this trial count
{
  const v = fresh(),
    mine = () => v.departments.proposals.find(p => p.dept === 'trial');
  wants = () => borrow();
  on(v);
  const first = mine();
  on(v, 3);
  const second = mine();
  ok(
    'what comes again says when it lapsed',
    first.again == null && second.id !== first.id && second.again >= first.until,
    `until ${first.until}, again in ${second.t}`,
  );
  act(v, 'refuse', { id: second.id });
  ok('and that is forgotten once it is answered', !Object.keys(v.departments.lapsed).includes('borrow borrow'));
  wants = () => null;
}

// How a head sees things
const me = handed(w, 'finance'),
  see = able => {
    me.able = able;
    let s = 0;
    for (let i = 0; i < 400; i++) s += Math.abs(Math.log(me.guess('x' + i, 100) / 100));
    return s / 400;
  };
ok(
  'an able head is nearer the truth',
  see(1) < 0.001 && see(0.8) < see(0.3),
  `${see(0.8).toFixed(2)}, ${see(0.3).toFixed(2)}`,
);
ok('and says the same twice', me.guess('x', 100) === me.guess('x', 100));
const judge = (daring, o) => {
  me.able = 1;
  me.leans.daring = daring;
  return me.sound({ key: 'a', cost: 9000, brings: 70, after: 8, loan: { amount: 9000, months: 360, rate: 5 }, ...o });
};
ok(
  'a bold head takes a loan that a thrifty one will not',
  judge(1).ok && !judge(-1).ok,
  `${judge(1).why}, ${judge(-1).why}`,
);
ok('nobody of sense buys what brings nothing', !judge(1, { brings: 0 }).ok);

// Played again
const play = cmds => {
  const g = fresh();
  for (const c of cmds.filter(c => !c.inside)) {
    while (g.t < c.t) on(g);
    act(g, c.act, c.args, c.by);
  }
  while (g.t < 20) on(g);
  return g;
};
wants = w => (w.t % 4 === 0 ? borrow(200 + w.t) : null);
const g = play([
    { t: 0, act: 'leaveTo', args: { dept: 'finance', set: 'run' } },
    { t: 9, act: 'rates', args: { rate: 0.45 } },
  ]),
  again = play(list(g).commands);
ok(
  'played again it is the same game',
  JSON.stringify(g) === JSON.stringify(again) && JSON.stringify(list(g)) === JSON.stringify(list(again)),
  `${list(g).commands.filter(c => c.inside).length} done inside the month`,
);
console.log(bad ? `${bad} wrong` : 'all good');
process.exit(bad ? 1 : 0);
