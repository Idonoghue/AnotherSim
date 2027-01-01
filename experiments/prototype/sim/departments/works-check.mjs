// Does Works keep to its rules?   node sim/departments/works-check.mjs
// Its terms (at .5 those from before, whoever gives the order), what bad work comes to, what its gangs do and what few
// of
// them come to, the acts of its own, and what heads of different kinds do with the same roads and the same purse.
import '../../fake.mjs';
import * as R from '../../record.mjs';
import { act, acts, begin, can, carry, list, quote } from '../../core/door.mjs';
import '../../kits/index.mjs';
import { load } from '../../world/make.mjs';
import { allMoney, month, start, ways } from '../index.mjs';
import { making } from '../acts.mjs';
import { inHand, OVER } from '../builders.mjs';
import { MEN, each, muster, toPay } from '../gangs.mjs';
import { owed, pay, sum } from '../money.mjs';
import { handed, office } from './index.mjs';
import './all.mjs';
import { terms } from './works-terms.mjs';

const US = 'administration';
let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
};
// The act that Planning writes, as plainly as it goes, where it isn't there yet
if (!can().some(a => a.name === 'project'))
  acts({
    project: {
      dept: 'planning',
      quote: (w, { steps }) => ({ ok: quote(w, steps[0].act, steps[0].args).ok, why: 'all of it', cost: 1 }),
      does: (w, { steps }) => void steps.forEach(s => carry(w, s.act, s.args)),
    },
  });
const first = JSON.stringify(start(await load(1))),
  // how: 'hand' for everything but what stands in sets, head: { able, daring, care, public }
  fresh = ({ able = 0.5, gangs, set = 'hand', sets = {}, cash, ...leans } = {}) => {
    const w = JSON.parse(first),
      D = office(w);
    begin(w);
    for (const d of Object.values(D.of)) Object.assign(d, { set: 'hand', sets: {} });
    Object.assign(D.of.works, { set, sets: { ...sets } });
    if (gangs != null) {
      muster(w, gangs);
      D.of.works.fixed = true;
    }
    D.of.works.head.able.works = able;
    D.of.works.head.stays = true;
    D.of.works.head.leans = { daring: 0, public: 0, care: 0, ...leans };
    if (cash != null) pay(w, US, 'outside', w.parties[US].cash - cash, 'for a trial');
    return w;
  },
  on = (w, n = 1, each) => {
    for (let i = 0; i < n; i++) {
      month(w, {});
      each?.(w);
    }
    return w;
  },
  rich = (w, x = 50000) => (pay(w, 'outside', US, x, 'for a trial'), w),
  ours = w => w.econ.sites.filter(s => s.payer === US),
  plots = (w, kit, n) =>
    Object.values(w.plots)
      .filter(p => p.gone == null && !p.building && p.owner === US && quote(w, 'build', { plot: p.id, kit }).ok)
      .slice(0, n)
      .map(p => p.id),
  works = w => w.departments.done.filter(d => d.dept === 'works'),
  roads = w => Object.values(w.roads).filter(l => l.mode !== 'rail'),
  ROAD = { road: 'marrable-gant', mode: 'metalled' };

console.log('Terms');
{
  const truth = w => {
      const h = making(w.roads[ROAD.road], ROAD.mode);
      return toPay(h.work, Math.max(12, h.work / 14)) * w.econ.wage * OVER + h.other;
    },
    bill = able => {
      const w = rich(fresh({ able })),
        q = quote(w, 'road', ROAD),
        r = act(w, 'road', ROAD),
        s = w.econ.sites.find(s => s.id === r.site);
      on(w, 60, w => (s.ended ??= w.econ.sites.includes(s) ? undefined : w.t));
      return { q, s, w, off: s.paid / q.cost - 1, late: s.ended - q.months };
    },
    mid = bill(0.5),
    good = bill(0.9),
    poor = bill(0.1);
  ok(
    'at .5 what we are told is what it comes to',
    Math.abs(mid.q.cost - truth(fresh())) < 0.01 &&
      mid.q.reckoned.more === 0 &&
      !mid.s.said &&
      Math.abs(mid.off) < 0.03,
    mid.q.why,
  );
  ok('and the head above .5 is as true', good.q.cost === mid.q.cost && good.q.months === mid.q.months);
  ok(
    'a poor head says whose reckoning it is, and how far it may be out',
    poor.q.reckoned.more > 0.3 && poor.q.why.includes(poor.q.reckoned.by),
    poor.q.why,
  );
  const off = Array.from({ length: 40 }, (_, i) => {
    const w = rich(fresh({ able: 0.1 }));
    w.departments.of.works.head.id = 'h' + i;
    return truth(w) / quote(w, 'road', ROAD).cost - 1;
  });
  ok(
    'and mostly it comes to more than they say, but never more than they say it may',
    off.filter(x => x > 0).length > 30 && off.every(x => x <= poor.q.reckoned.more + 0.01 && x > -0.15),
    `${off.map(x => Math.round(100 * x)).join(' ')} in the hundred`,
  );
  ok(
    'the men are paid what they are paid: the bill is the same under anybody',
    Math.abs(poor.s.paid / mid.s.paid - 1) < 0.03,
    `£${Math.round(poor.s.paid)}, told £${Math.round(poor.q.cost)}`,
  );
  const told = poor.w.econ.news.find(n => /had reckoned/.test(n.text));
  ok('and we hear of it when it is done', Math.abs(poor.off) < 0.1 || told, told?.text);
  const wear = b => b.w.roads[ROAD.road];
  (on(mid.w, 36), on(good.w, 36), on(poor.w, 36));
  ok(
    'a road by a poor head wears sooner',
    wear(poor).wear > wear(mid).wear + 0.08 && wear(good).wear < wear(mid).wear - 0.03 && wear(mid).sound === undefined,
    [good, mid, poor].map(b => wear(b).wear.toFixed(2)).join(', '),
  );
}
{
  const faults = able => {
      const w = rich(fresh({ able }));
      for (const plot of plots(w, 'cottage', 8)) act(w, 'build', { plot, kit: 'cottage' });
      const n = w.log.length;
      on(w, 120);
      return new Set(
        w.log
          .slice(n)
          .filter(e => e.why === 'it was badly built')
          .map(e => e.id),
      ).size;
    },
    [mid, poor] = [faults(0.5), faults(0.1)];
  ok(
    'a house by a poor head needs mending sooner',
    mid === 0 && poor >= 3,
    `${poor} of eight in ten years, and ${mid}`,
  );
}

console.log('Gangs');
const all = w => w.econ.gangs,
  size = w => [w.departments.of.works.want, w.econ.budget.gangs, Math.round(w.econ.budget.roads / each(w))].join(),
  mean = w => sum(roads(w).map(l => l.wear)) / roads(w).length,
  where = w => all(w).map(g => JSON.stringify(g.at));
{
  const w = rich(fresh()),
    d = w.departments.of.works;
  ok(
    'on the first day there are as many as the roads have paid for all along',
    all(w).length === 3 && d.staff === 3 && Math.abs(w.econ.budget.roads - w.econ.roadsNeed) < 0.01,
    `${all(w).length} of ${MEN} men, £${w.econ.budget.roads} a month`,
  );
  const says = [];
  act(w, 'spend', { roads: 160 });
  says.push(size(w));
  act(w, 'size', { dept: 'works', want: 2 });
  says.push(size(w));
  act(w, 'size', { dept: 'works', want: null });
  act(w, 'posts', { want: { works: 4 } });
  says.push(size(w));
  ok('the pounds, the size and the gangs are one thing', says.join(' ') === '5,5,5 2,2,2 4,4,4', says.join(' '));
  on(w, 3);
  ok('they are taken on one after another', all(w).length === 4 && d.staff === 4);
  act(w, 'spend', { roads: 0 });
  on(w, 5);
  ok('and without money there are none', !all(w).length && w.econ.budget.roads === 0);
}
{
  const years = gangs => on(rich(fresh({ gangs })), 60),
    [one, three, six] = [1, 3, 6].map(years),
    hard = Math.max(...Object.values(one.econ.at).map(a => a.ruts));
  ok(
    'few of them, and roads wear; more, and they are better',
    mean(one) > mean(three) + 0.15 && mean(six) < mean(three) - 0.05 && mean(three) > 0.2 && mean(three) < 0.4,
    [one, three, six].map(w => mean(w).toFixed(2)).join(', '),
  );
  const cost = w => sum(Object.values(ways(w)).flatMap(o => Object.values(o).map(q => q.c))),
    was = cost(one);
  for (const a of Object.values(one.econ.at)) a.ruts = 0;
  ok(
    'worn streets make carting dearer, and not much',
    hard > 0.02 &&
      was > cost(one) * 1.002 &&
      was < cost(one) * 1.25 &&
      Object.values(three.econ.at).every(a => a.ruts < 0.06),
    `${(100 * (was / cost(one) - 1)).toFixed(1)} in the hundred with one gang`,
  );
}
{
  let twice = 0,
    odd = 0;
  const w = rich(fresh({ set: 'run', able: 0.8 }));
  on(w, 60, w => {
    for (const g of all(w)) {
      const a = g.at;
      if (!a) continue;
      if (a.kind === 'road' ? !w.roads[a.road] : a.kind === 'job' ? !a.site : !w.places[a.place]) odd++;
      if (!g.doing || !g.foreman || g.since > w.t) odd++;
    }
    if (w.departments.of.works.staff !== all(w).length) twice++;
  });
  ok(
    'each is somewhere, with a word for it',
    !odd && !twice && new Set(all(w).map(g => g.id)).size === all(w).length,
    all(w)
      .map(g => `${g.foreman}: ${g.doing}`)
      .join('; '),
  );
}
{
  // Three roads ordered at once: with three gangs two are begun, and the third waits
  const order = gangs => {
      const w = rich(fresh({ gangs }));
      for (const road of ['marrable-stennet', 'marrable-cray', 'marrable-lowmere'])
        act(w, 'road', { road, mode: 'metalled' });
      on(w, 2);
      const J = inHand(w).filter(j => j.ours);
      return { w, J, led: J.filter(j => j.gangs).length, done: Math.max(...J.map(j => j.done)) };
    },
    [two, three, six] = [2, 3, 6].map(order);
  ok(
    'a job waits until a gang is free, and there is always one for the roads',
    two.led === 1 && three.led === 2 && six.led === 3 && three.J.find(j => !j.gangs).why === 'gang',
    `${two.led}, ${three.led} and ${six.led} of three begun, all done in ${[two, three, six].map(o => o.done).join(', ')} months`,
  );
  ok('so more gangs are done sooner', six.done < three.done && three.done < two.done);
  const q = quote(three.w, 'relay', { road: 'marrable-holm' });
  three.w.roads['marrable-holm'].wear = 0.7;
  const later = quote(three.w, 'relay', { road: 'marrable-holm' });
  ok('and the quote says so', /No gang is free before/.test(later.why) && later.begins > 3, later.why || q.why);
  // One of them is sent to help
  const s = two.J.find(j => j.gangs).site,
    idle = all(two.w).find(g => g.at.site !== s.id),
    help = quote(two.w, 'station', { gang: idle.id, site: s.id }),
    before = s.work;
  on(two.w);
  const alone = before - s.work;
  act(two.w, 'station', { gang: idle.id, site: s.id });
  on(two.w);
  ok(
    'two gangs at a job do twice as much',
    before - alone - s.work > 1.8 * alone,
    `${help.why}. ${alone.toFixed(1)} months of work, then ${(before - alone - s.work).toFixed(1)}`,
  );
}
{
  const w = rich(fresh({ set: 'run' })),
    g = all(w)[0],
    q = quote(w, 'station', { gang: g.id, place: 'cray' });
  act(w, 'station', { gang: g.id, place: 'cray' });
  let away = 0;
  on(w, 11, () => (away += g.at.kind !== 'streets' || g.at.place !== 'cray' ? 1 : 0));
  ok('a gang that we send somewhere stays there for a year', q.ok && !away, q.why);
  on(w, 2);
  ok('and then goes by the head of Works again', g.sent === undefined);
  act(w, 'station', { gang: g.id, road: 'lowmere-gant' });
  act(w, 'handBack', { key: 'gang:' + g.id });
  ok('or as soon as it is handed back', g.sent === undefined);
  ok(
    'nobody is sent where there is nothing',
    [{ road: 'x' }, { place: 'x' }, { site: 'x' }].every(a => !quote(w, 'station', { gang: g.id, ...a }).ok) &&
      !quote(w, 'station', { gang: 'x', place: 'cray' }).ok,
  );
}
{
  const w = rich(fresh()),
    [plot] = plots(w, 'cottage', 1);
  act(w, 'build', { plot, kit: 'cottage' });
  on(w, 12);
  const b = w.buildings[w.plots[plot].building];
  b.people = 0;
  const q = quote(w, 'demolish', { building: b.id });
  act(w, 'demolish', { building: b.id });
  const stood = b.gone == null;
  b.people = 0;
  on(w, 1, () => (b.people = b.gone == null ? 0 : b.people));
  on(w, 2);
  ok(
    'a gang pulls a house down, and until then it stands',
    q.ok && stood && b.gone != null && !w.plots[plot].building,
    q.why,
  );
}
{
  const relief = gangs => {
      const w = rich(fresh({ gangs }));
      for (const l of roads(w)) l.wear = 0.6;
      act(w, 'relief', { place: 'gant', hands: 60, months: 6 });
      const was = w.roads['marrable-gant'].wear;
      on(w, 1);
      return { w, less: was - w.roads['marrable-gant'].wear };
    },
    [none, some] = [relief(0), relief(3)];
  ok(
    'relief work gets on better with a gang to lead it',
    some.less > 1.3 * none.less,
    `${none.less.toFixed(3)} and ${some.less.toFixed(3)}; ${all(some.w)
      .map(g => g.doing)
      .join(', ')}`,
  );
}

console.log('A road laid afresh, and a job given up');
{
  const w = rich(fresh()),
    l = w.roads['marrable-stennet'];
  ok(
    'a road in fair order is not laid again',
    !quote(w, 'relay', { road: l.id }).ok,
    quote(w, 'relay', { road: l.id }).why,
  );
  l.wear = 0.7;
  const q = quote(w, 'relay', { road: l.id });
  act(w, 'relay', { road: l.id });
  on(w, 20);
  ok('a worn one is, and is a sound one of the same kind after it', q.ok && l.wear < 0.3 && l.mode === 'road', q.why);
}
{
  const w = rich(fresh()),
    money = () => Math.abs(allMoney(w)) < 1e-3,
    give = s => {
      if (!s.held) act(w, 'stopWork', { site: s.id });
      const q = quote(w, 'giveUp', { site: s.id });
      return { q, r: act(w, 'giveUp', { site: s.id }) };
    },
    site = r => w.econ.sites.find(s => s.id === r.site),
    till = (s, part) => {
      for (let i = 0; i < 90 && 1 - s.work / s.workAll < part; i++) month(w, {});
      return s;
    };
  const [a, b, c] = plots(w, 'cottage', 3);
  const begun = site(act(w, 'build', { plot: a, kit: 'cottage' }));
  const early = give(site(act(w, 'build', { plot: b, kit: 'cottage' })));
  ok(
    'not begun: the plot is free, and it costs nothing',
    early.r.ok && !early.q.cost && quote(w, 'build', { plot: b, kit: 'cottage' }).ok,
    early.q.why,
  );
  till(begun, 0.1);
  ok(
    'nobody gives it up while the men are at it',
    !quote(w, 'giveUp', { site: begun.id }).ok,
    quote(w, 'giveUp', { site: begun.id }).why,
  );
  const half = give(till(begun, 0.1));
  ok('begun: cleared away for a little money', half.r.ok && half.q.cost > 0 && !w.plots[a].building, half.q.why);
  const up = give(till(site(act(w, 'build', { plot: c, kit: 'cottage' })), 0.65)),
    shell = w.buildings[w.plots[c].building];
  ok(
    'walls up: they stay, and can be put in repair',
    up.r.ok &&
      shell?.state.ruin === 2 &&
      quote(w, 'mend', { building: shell.id }).ok &&
      quote(w, 'demolish', { building: shell.id }).ok,
    up.q.why,
  );
  const l = w.roads[ROAD.road],
    was = l.wear,
    dug = give(till(site(act(w, 'road', ROAD)), 0.5));
  ok('a road stays what it was, a little better', dug.r.ok && l.mode === 'marsh' && l.wear < was, dug.q.why);
  const way = act(w, 'layOut', { place: 'holm', homes: 10 }),
    lane = give(till(site(way), 0.5)),
    made = way.plots.filter(id => w.plots[id].gone == null);
  ok(
    'a street: the plots it has reached can be built on, the others go',
    lane.r.ok && made.length > 0 && made.length < way.plots.length && made.every(id => !w.plots[id].rough),
    lane.q.why,
  );
  on(w, 12);
  ok(
    'the record holds, and no pound is made or lost',
    !R.check(w).length && money(),
    R.check(w).slice(0, 3).join('; '),
  );
}

console.log('What it decides');
// Every road is going, there is a gang less than it takes, and only laying afresh is left to Works
const tired = (able, gangs = 2) => {
  const w = rich(fresh({ able, sets: { relay: 'run' } }), 20000);
  for (const l of roads(w)) l.wear = 0.42;
  muster(w, gangs);
  let most = 0,
    worn = 0;
  on(w, 72, w => {
    most = Math.max(most, ours(w).filter(s => s.kind === 'road').length);
    worn += roads(w).filter(l => l.wear > 0.56).length;
  });
  return { w, most, worn, laid: works(w).filter(d => d.act === 'relay') };
};
{
  const good = tired(0.9),
    poor = tired(0.1),
    alone = tired(0.9, 1).laid;
  ok(
    'an able head spreads the work, a poor one is surprised',
    good.most <= 1 && poor.most > 1 && good.worn < poor.worn / 2,
    `${good.laid.length} laid, ${good.most} at once, ${good.worn} months of worn roads; ${poor.laid.length}, ${poor.most}, ${poor.worn}`,
  );
  ok('and says why', alone.length > 0 && alone.every(d => d.why), alone[0]?.why);
}
{
  const own = (able, more) => {
    const w = rich(fresh({ able, set: 'run', ...more }));
    for (const plot of plots(w, 'cottage', 6)) act(w, 'build', { plot, kit: 'cottage' });
    w.departments.ours = {};
    on(w, 24);
    for (const b of Object.values(w.buildings))
      if (b.owner === US && b.kit === 'cottage') (Object.assign(b.state, { vac: true, ruin: 1 }), (b.people ||= 4));
    on(w, 24);
    return w;
  };
  const w = own(0.5),
    mend = works(w).filter(d => d.act === 'mend');
  ok(
    'a year of mending is one line',
    mend.length >= 1 && mend.length <= 3 && mend[0].args.buildings.length > 1,
    mend.map(d => d.why).join(' '),
  );
}
// More under way than there is money for
const pinched = able => {
  const w = fresh({ able, sets: { stopWork: 'run', goOn: 'run', giveUp: 'run' } });
  for (const plot of plots(w, 'terrace', 5)) act(w, 'build', { plot, kit: 'terrace' });
  w.departments.ours = {};
  pay(w, US, 'outside', w.parties[US].cash - 2500, 'for a trial');
  let broke = 0;
  on(w, 120, w => (broke += w.econ.broke || w.econ.marks.at(-1) === w.t - 1 ? 1 : 0));
  return { w, broke, did: works(w).map(d => d.act), left: ours(w).length };
};
{
  const good = pinched(0.9),
    poor = pinched(0.1);
  ok(
    'an able head stops a job before nobody can be paid, and takes it up again',
    good.broke === 0 && good.did.includes('stopWork') && good.did.includes('goOn'),
    `${good.did.join(' ')}; ${good.left} left after ten years`,
  );
  ok('a poor one when it has happened', poor.broke > 0, `${poor.broke} months unpaid, ${poor.did.join(' ')}`);
}
{
  const w = fresh({ able: 0.9, sets: { stopWork: 'run' } });
  for (const plot of plots(w, 'terrace', 5)) act(w, 'build', { plot, kit: 'terrace' });
  pay(w, US, 'outside', w.parties[US].cash - 2500, 'for a trial');
  on(w, 10);
  const soon = works(w).length;
  on(w, 6);
  ok(
    'what the player has ordered is left alone for a year',
    soon === 0 && works(w).length > 0,
    `${works(w).length} after it`,
  );
}
{
  const w = rich(fresh({ able: 0.9, sets: { road: 'run' } }));
  w.trade = {
    ...w.trade,
    bargains: [
      ...(w.trade?.bargains ?? []),
      {
        id: 'x',
        to: Object.keys(w.parties).find(p => p !== US && p !== 'outside'),
        state: 'running',
        t: 0,
        months: 60,
        give: [{ k: 'road', road: 'marrable-cray', mode: 'metalled', by: 24, due: 24 }],
        ask: [],
      },
    ],
  };
  on(w, 2);
  const d = works(w).find(d => d.args.road === 'marrable-cray');
  ok('what we have promised is ordered first', d, d?.why);
}
{
  const made = h => {
      const w = fresh({ set: 'run', ...h });
      for (const d of ['finance', 'planning']) w.departments.of[d].set = 'run';
      return { w: on(w, 54) }; // the list of what was done goes back five years
    },
    thrifty = made({ able: 0.6, daring: -0.9 }),
    bold = made({ able: 0.6, daring: 0.9 }),
    kinds = x => roads(x.w).filter(l => l.mode === 'metalled' || l.mode === 'road').length,
    project = works(bold.w).find(d => d.act === 'project'),
    // Finance pays off what it can: what is in hand, less what is owed
    stands = x => Math.round(x.w.parties[US].cash - owed(x.w, US));
  ok(
    'a bold head has several roads made up at once on a loan, or on bonds',
    ['borrow', 'bond'].includes(project?.args.steps[0].act),
    project?.why,
  );
  ok(
    'and leaves another region than a thrifty one',
    kinds(bold) > kinds(thrifty) && stands(bold) < stands(thrifty) - 3000,
    `£${stands(bold)} and £${stands(thrifty)}, with what is owed`,
  );
  ok(
    'every deed has its reason, and there are few of them',
    [...works(bold.w), ...works(thrifty.w)].every(d => d.why.length > 20) && works(bold.w).length < 18,
    `${works(bold.w).length} and ${works(thrifty.w).length} in four and a half years`,
  );
  const w = fresh({ set: 'ask' });
  let most = 0;
  on(w, 60, w => (most = Math.max(most, w.departments.proposals.length)));
  ok(
    'unsigned papers do not pile up',
    most <= 2 && w.departments.next < 20,
    `${most} at a time, ${w.departments.next - 1} in five years`,
  );
}
{
  // Counted, and not timed
  const w = fresh({ set: 'run' }),
    me = handed(w, 'works');
  ok('the terms are read from the department', terms(w).craft === 1 && terms(w).by === me.head.name);
  const again = () => {
    const g = fresh({ set: 'run', able: 0.2 });
    on(g, 40);
    return JSON.stringify(g) + JSON.stringify(list(g));
  };
  ok('played again it is the same game', again() === again());
}
void sum;
console.log(bad ? `${bad} wrong` : 'all good');
process.exit(bad ? 1 : 0);
