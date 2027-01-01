// Economic Planning: does it keep its word?   node sim/departments/planning-check.mjs
// A project is one thing with one bill; fewer clerks take longer, and a better head pays less; firms answer, bargain
// and go; by hand nothing is done, on asking it is asked; and heads who differ leave regions that differ.
import '../../fake.mjs';
import { act, begin, list, quote } from '../../core/door.mjs';
import '../../kits/index.mjs';
import { load } from '../../world/make.mjs';
import { post } from '../../trade/offers.mjs';
import { allMoney, bare, month, start } from '../index.mjs';
import { drawnAs } from '../acts.mjs';
import finance from './finance.mjs';
import { department, departments, office } from './index.mjs';
import planning from './planning.mjs';
import { books } from './judge.mjs';

department('finance', finance);
department('planning', planning);
let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
};
const US = 'administration',
  first = JSON.stringify(start(await load(1))),
  // set: how everything is left to them. head: { able, daring, public, care } for all of them
  fresh = (set = 'hand', { able, ...leans } = {}) => {
    const w = JSON.parse(first),
      D = office(w);
    begin(w);
    for (const id of Object.keys(departments())) {
      for (const name of Object.keys(D.of[id].sets)) act(w, 'leaveTo', { dept: id, act: name, set: null });
      act(w, 'leaveTo', { dept: id, set: id === 'planning' ? set : 'hand' });
      const h = D.of[id].head;
      if (able) for (const k in h.able) h.able[k] = able;
      h.leans = { daring: 0, public: 0, care: 0, ...leans };
    }
    // What is judged here is this department. It may borrow and make a road for a project, and the others do nothing
    for (const [dept, name] of [
      ['finance', 'borrow'],
      ['works', 'road'],
    ])
      if (w.departments.of[dept]) act(w, 'leaveTo', { dept, act: name, set });
    return w;
  },
  on = (w, n = 1) => {
    for (let i = 0; i < n; i++) month(w, { due: post });
    return w;
  },
  text = w => JSON.stringify({ ...w, departments: undefined }),
  plan = w => w.departments.of.planning,
  works = (w, place) =>
    bare(w).find(p => p.owner === US && p.use === 'works' && !p.held && !p.rough && p.place === place);

// ---- A project
{
  const w = on(fresh()),
    plot = works(w, 'marrable').id,
    home = bare(w).find(p => p.owner === US && p.use === 'home' && p.place === 'marrable').id,
    steps = [
      { act: 'borrow', args: { amount: 4000, months: 240 } },
      { act: 'build', args: { plot, way: 'boot works', size: 3 } },
      { act: 'build', args: { plot: home, kit: 'cottage' } },
    ],
    was = JSON.stringify(w),
    q = quote(w, 'project', { steps });
  ok('a quote changes nothing', JSON.stringify(w) === was);
  ok('a project has one bill, without the loan', q.ok && q.raises === 4000 && q.steps.length === 3, q.why);
  const each = quote(w, 'build', steps[1].args).cost + quote(w, 'build', steps[2].args).cost;
  ok('and it is that of its steps', Math.abs(q.cost - each) < 0.02, `${q.cost}, ${each}`);
  ok('the years of the loan are not building time', q.months < 60, `${q.months} months`);
  const no = quote(w, 'project', { steps: [...steps, { act: 'build', args: { plot, kit: 'cottage' } }] });
  ok('one step that cannot be done, and none is', !no.ok, no.why);
  const before = list(w).commands.length,
    r = act(w, 'project', { steps });
  ok(
    'done, it is one line in the list',
    r.ok && r.loan && r.firm && list(w).commands.length === before + 1 && w.econ.sites.length >= 2,
  );
}
{
  // On ground that is not laid out yet
  const w = on(fresh()),
    lay = { place: 'stennet', use: 'works', since: 1 },
    steps = [
      { act: 'layOut', args: lay },
      { act: 'build', args: { plot: '$0.0', way: 'boot works', size: 2 } },
    ],
    was = JSON.stringify(w),
    q = quote(w, 'project', { steps });
  ok('a works on ground still to be laid out', q.ok && JSON.stringify(w) === was, q.why);
  ok('its outline can be had for the map', drawnAs(w, lay).plots[0].poly.length >= 4);
  const r = act(w, 'project', { steps }),
    left = books(w).left;
  ok(
    'it waits for its street, and counts as spent',
    r.ok && w.departments.promised.length === 1 && left > q.cost * 0.8,
  );
  let n = 0;
  while (w.departments.promised && n++ < 30) on(w);
  ok(
    'and is begun when that is done',
    Object.values(w.firms).some(f => f.way === 'boot works'),
    `after ${n} months`,
  );
}

// ---- The head and the clerks, when the player does it
{
  const at = (able, part) => {
      const w = on(fresh('hand', { able }));
      plan(w).staff = Math.round(plan(w).staff * part);
      return w;
    },
    plot = w => works(w, 'marrable').id,
    build = w => quote(w, 'build', { plot: plot(w), way: 'boot works', size: 2 }),
    buy = w => quote(w, 'buyWorks', { firm: 'ockenden' }).cost;
  const full = build(at(0.5, 1)),
    w = at(0.5, 0.3),
    few = build(w);
  ok(
    'fewer clerks, and it begins later',
    few.begins > full.begins && few.cost === full.cost,
    `${full.begins}, ${few.begins}`,
  );
  ok('the quote says why', /papers/.test(few.why), few.why);
  act(w, 'build', { plot: plot(w), way: 'boot works', size: 2 });
  on(w, 2);
  ok('and nobody comes before', w.econ.sites.at(-1).paid === 0 || w.econ.sites.find(s => s.ready)?.paid === 0);
  ok(
    'an able head pays less for a works',
    buy(at(0.9, 1)) < buy(at(0.15, 1)),
    `${buy(at(0.9, 1))}, ${buy(at(0.15, 1))}`,
  );
}

// ---- Firms from Outside
{
  const w = on(fresh());
  ok('ground has to be there for them', !quote(w, 'invite', { way: 'boot works', place: 'cray' }).ok);
  const r = act(w, 'invite', { way: 'boot works', place: 'marrable' });
  let n = 0;
  while (w.econ.asked && n++ < 12) on(w);
  const c = w.econ.callers?.[0];
  ok('one answers, with something to ask', r.ok && !!c?.text && !!c.docket, c?.docket);
  const copy = () => {
      const g = JSON.parse(JSON.stringify(w));
      begin(g);
      return g;
    },
    try_ = (least, terms) => {
      const g = copy();
      g.econ.callers[0].least = least;
      return [act(g, 'admit', { caller: c.id, ...terms }), g];
    },
    [yes, g] = try_(c.least, c.asks);
  ok('on the terms they asked for they come', yes.ok && g.firms[yes.firm]?.owner === 'outside' && !g.econ.callers);
  const [not, h] = try_(c.plant, { ground: 1e4 });
  ok('for less than they need they do not', not.ok === false && h.econ.callers[0].tries === 1, not.why);
  for (let i = 0; i < 2; i++) act(h, 'admit', { caller: c.id, ground: 1e4 });
  ok('and after three tries they are gone', !h.econ.callers && !h.plots[c.plot].held);
  const away = least => {
    const g = copy();
    g.econ.callers[0].least = least;
    act(g, 'turnAway', { caller: c.id });
    on(g, 2);
    return Object.values(g.firms).some(f => f.name === c.name);
  };
  ok('sent away, somebody who only tried it on comes all the same', away(0) && !away(500));
  ok('no pound is made or lost', Math.abs(allMoney(on(g, 30))) < 0.01);
  const f = g.firms[yes.firm];
  ok(
    'let off the rates while it was promised',
    !f.open || !f.free || f.books.every(b => !b.rates),
    `${f.free ?? 0} months`,
  );
}

// ---- By hand, on asking, by itself
{
  const a = on(fresh('hand'), 14),
    b = JSON.parse(first);
  begin(b);
  for (const id of Object.keys(departments())) office(b).of[id].set = 'hand';
  for (const id of Object.keys(departments())) office(b).of[id].sets = {};
  const e = departments().planning,
    was = e.decide;
  e.decide = () => {};
  on(b, 14);
  e.decide = was;
  ok('by hand it does nothing at all', text(a) === text(b));
  const w = fresh('ask', { able: 0.7 }),
    seen = new Set();
  const papers = new Map();
  for (let t = 0; t < 36; t++) {
    on(w);
    for (const p of w.departments.proposals)
      if (p.dept === 'planning') {
        seen.add(p.act);
        papers.set(p.id, p);
      }
  }
  const twice = [...papers.values()].filter((p, i, L) => L.some((q, j) => j < i && q.key === p.key && p.t - q.t < 12)),
    single = [...papers.values()].filter(p => ['build', 'layOut', 'decline'].includes(p.act));
  ok('on asking it proposes, and does nothing', seen.size > 2 && !w.departments.done.length, [...seen].join(', '));
  ok('no more than a paper in two months', papers.size <= 18, `${papers.size} in three years`);
  ok('nothing twice in a year', !twice.length, twice.map(p => p.key).join(', '));
  ok('and homes as one paper for a place', !single.length, [...papers.values()].map(p => p.key).join(', '));
  const p = plan(w).notes.plans,
    fit = p.every(q => q.id && q.say && q.why && q.place && Array.isArray(q.marks) && q.cost > 0 && q.state);
  ok(
    'what it intends can be pencilled on the map',
    fit,
    p.map(q => `${q.state}: ${q.say}`).join('; ') || 'nothing just now',
  );
  let signed = null;
  for (let t = 0; t < 40 && !signed; t++) {
    const q = w.departments.proposals.find(p => p.act === 'project');
    if (q && act(w, 'sign', { id: q.id }).ok) signed = q;
    else on(w);
  }
  ok('a project that is signed is begun', !!signed && w.departments.done.at(-1).signed, signed?.why);
}

// ---- Left to themselves for twelve years
const HEADS = {
  able: { able: 0.9 },
  bold: { able: 0.6, daring: 0.9 },
  careful: { able: 0.6, daring: -0.9 },
  owners: { able: 0.6, public: -0.9, care: -0.6 },
  ours: { able: 0.6, public: 0.9, daring: 0.3 },
  kind: { able: 0.7, care: 0.9 },
};
const did = new Set(),
  T = {};
for (const [name, head] of Object.entries(HEADS)) {
  const w = fresh('run', head);
  let most = 0;
  for (let t = 0; t < 144; t++) {
    on(w);
    for (const d of w.departments.done)
      if (d.t === w.t && d.dept === 'planning') {
        did.add(d.act);
        most = Math.max(most, d.cost ?? 0);
        if (!d.why) ok('every deed has its reason', false, d.act);
      }
  }
  const h = w.econ.history.at(-1);
  T[name] = {
    ...{ people: h.people, work: h.jobs, homes: h.homes, cash: h.cash, debt: h.debt, most: Math.round(most) },
    ours: Object.values(w.firms).filter(f => f.owner === US && f.open).length,
    came: Object.values(w.firms).filter(f => f.owner === 'outside' && f.open).length,
    missed: w.econ.marks.length,
  };
  if (name === 'bold') {
    const g = JSON.parse(first),
      cmds = list(w).commands;
    office(g);
    begin(g);
    for (const id of Object.keys(departments())) {
      const h = g.departments.of[id].head;
      for (const k in h.able) h.able[k] = head.able;
      h.leans = { daring: 0, public: 0, care: 0, daring: head.daring };
    }
    for (const c of cmds.filter(c => !c.inside)) act(g, c.act, c.args, c.by);
    on(g, 144);
    ok('played again it is the same game', JSON.stringify(g) === JSON.stringify(w), `${cmds.length} commands`);
  }
}
console.table(T);
const all = ['build', 'layOut', 'buyLand', 'offerLand', 'lend', 'give', 'buyWorks', 'reopen', 'closeWorks', 'relief'],
  rest = ['send', 'decline', 'project', 'invite', 'admit', 'turnAway'].concat(all).filter(a => !did.has(a));
ok(
  'among them they have done nearly everything there is to do. Not this time',
  rest.length <= 3,
  rest.join(', ') || 'all of it',
);
ok('with an able head more people live here than without', T.able.people > 4600, String(T.able.people));
ok(
  'somebody bold stakes more at once than somebody careful',
  T.bold.most > 2 * T.careful.most,
  `${T.bold.most}, ${T.careful.most}`,
);
ok(
  'who believes in owners has more firms come than who does not',
  T.owners.came > T.ours.came,
  `${T.owners.came}, ${T.ours.came}`,
);
console.log(bad ? `${bad} wrong` : 'all good');
process.exit(bad ? 1 : 0);
