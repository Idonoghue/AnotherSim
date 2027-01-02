// A project that the player changes before signing it, and what its department hopes that it will bring (change.mjs,
// planning-weigh.mjs, `sign` in index.mjs).   node sim/departments/change-check.mjs
import '../../packs/base-1904/index.mjs';
import '../../fake.mjs';
import '../../kits/index.mjs';
import { act, begin, list, quote } from '../../core/door.mjs';
import { load } from '../../world/make.mjs';
import { drawnAs } from '../acts.mjs';
import { month, ready, start } from '../index.mjs';
import './all.mjs';
import { apart, changed, joined } from './change.mjs';
import { handed, office } from './index.mjs';

let bad = 0;
const ok = (what, right, more = '') => {
    if (!right) bad++;
    console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
  },
  raw = JSON.stringify(await load(1)),
  on = (w, n = 1) => {
    for (let i = 0; i < n; i++) month(w, {});
    return w;
  },
  fresh = (seed = 1, daring = 0.4) => {
    const w = JSON.parse(raw);
    w.seed = seed;
    start(w);
    ready(w);
    begin(w);
    const h = office(w).of.planning.head;
    Object.assign(h.leans, { daring, public: 0.5 });
    h.able.planning = 0.6;
    for (const dept of ['staff', 'finance', 'works', 'planning']) act(w, 'leaveTo', { dept, set: 'ask' });
    return w;
  },
  ask = (w, p, change) => quote(w, 'sign', { id: p.id, ...(change ? { change } : {}) }),
  money = s => ['borrow', 'bond'].includes(s.act);

// ---- The steps alone
{
  const w = on(fresh(), 3),
    lay = { place: 'holm', homes: 12, near: [1640, 6800], since: w.t },
    D = drawnAs(w, lay),
    field = Object.values(w.fields).find(f => f.gone == null).id,
    steps = [
      { act: 'borrow', args: { amount: 4000, months: 240 } },
      { act: 'layOut', args: lay },
      ...D.plots.map((p, j) => ({ act: 'build', args: { plot: `$1.${j}`, kit: D.each[j].kit } })),
      { act: 'buyLand', args: { field } },
      { act: 'mod:drain', args: { field } },
      { act: 'mod:sign', args: {}, needs: [1] },
    ],
    n = D.plots.length,
    c = changed(w, steps, { out: [0] });
  ok('without the loan the others count from one less', c.steps[1].args.plot === '$0.0' && c.same);
  const s = changed(w, steps, { out: [1] }),
    went = s.list.filter(q => q.with === 1).length;
  ok('without the streets nothing stands in them', went === n + 1 && s.steps.length === 3 && !s.same, `${went} went`);
  const f = changed(w, steps, { out: [2 + n] });
  ok('what is done on ground that is bought goes with it', f.list[3 + n].with === 2 + n);
  ok('a mod may say what its step needs', s.list[4 + n].with === 1);
  const more = changed(w, steps, { set: { 1: { homes: 24 } } }),
    drawn = drawnAs(w, { ...lay, homes: 24 }),
    houses = more.steps.filter(q => q.act === 'build');
  ok(
    'more homes: the houses that the surveyor has drawn for them',
    houses.length === drawn.each.filter(e => e.homes).length && houses.every(q => q.args.plot.startsWith('$1.')),
    `${n} and ${houses.length}`,
  );
  const kit = D.each[0].kit,
    of = D.plots.map((_, j) => j + 2).filter(i => steps[i].args.kit === kit),
    less = changed(w, steps, { out: of, set: { 1: { homes: 24 } } });
  ok('a kind that was left out stays out', !less.steps.some(q => q.args.kit === kit) && less.list.some(q => q.out));
  ok('only the loan left', /but the loan/.test(changed(w, steps, { out: steps.map((_, i) => i).slice(1) }).no));
  ok('nothing left', /Nothing is left/.test(changed(w, steps, { out: steps.map((_, i) => i) }).no));
  ok(
    'what makes no sense is refused',
    [{ out: [99] }, { set: { 0: { amount: -5 } } }, { set: { 0: { amount: 'all' } } }].every(
      q => changed(w, steps, q).no,
    ),
  );
  const offer = { to: 'x', give: [{ k: 'road', road: 'cray-gant', mode: 'road' }], ask: [] },
    road = [
      { act: 'send', args: { offer } },
      { act: 'road', args: { road: 'cray-gant', mode: 'road' } },
    ];
  ok(
    'a road that is promised in a letter: no letter without it, but the road without the letter',
    changed(w, road, { out: [1] }).no && changed(w, road, { out: [0] }).steps.length === 1,
  );
  const names = { finance: 'Finance' },
    said = 'We need it. Finance is against it. It is dear.',
    q = apart(said, names);
  ok(
    'an objection is taken out of the reason, and put back',
    q.why === 'We need it.' && joined(q.why, q.said, names) === said,
  );
}

// ---- What real heads lay before us
const seen = { projects: 0, loans: 0, off: [], falls: null, comes: null, agrees: 0, otherwise: [] };
for (const seed of [1, 3, 4])
  for (const daring of [0.2, 0.9]) {
    const w = fresh(seed, daring),
      met = new Set();
    for (let t = 0; t < 44; t++) {
      on(w);
      for (const p of w.departments.proposals) {
        if (p.act !== 'project' || met.has(p.id)) continue;
        met.add(p.id);
        seen.projects++;
        const was = JSON.stringify(w),
          q = ask(w, p),
          // About £1,850 a year, as they write it themselves
          year = +(p.expects?.match(/£([\d,]+) a year/)?.[1].replace(/,/g, '') ?? 0);
        if (Math.abs((q.brings ?? 0) * 12 - year) > Math.max(60, 0.06 * year)) seen.off.push(`${p.args.say}: ${year}`);
        const i = p.args.steps.findIndex(money),
          before = / is against it/.test(p.why);
        if (i >= 0) {
          seen.loans++;
          const { amount } = p.args.steps[i].args,
            same = ask(w, p, { set: { [i]: { amount } } }),
            half = ask(w, p, { set: { [i]: { amount: amount / 2 } } });
          if (!!same.against.length === before && same.brings === q.brings) seen.agrees++;
          else seen.otherwise.push(`${seed} ${daring} ${t}: ${p.args.say}`);
          if (before && half.ok && !half.against.length) seen.falls ??= `${p.args.say}, £${amount / 2} for £${amount}`;
          if (!before && half.against?.length) seen.comes ??= `${p.args.say}: ${half.against[0].why}`;
        }
        if (JSON.stringify(w) !== was) ok('asking changes nothing', false, p.args.say);
      }
    }
  }
ok(
  'the figure is what the head writes in words',
  seen.projects > 20 && seen.off.length <= 0.1 * seen.projects,
  `${seen.projects} projects. Otherwise: ${seen.off.join('; ') || 'none'}`,
);
ok(
  'with nothing changed Finance says what it said before',
  seen.loans > 8 && !seen.otherwise.length,
  `${seen.agrees} of ${seen.loans}. ${seen.otherwise.join('; ')}`,
);
ok('with a smaller loan an objection may fall away', !!seen.falls, seen.falls);
ok('or come up', !!seen.comes, seen.comes);

// ---- Signed
{
  const w = fresh(4, 0.9);
  let p = null;
  for (let t = 0; t < 30 && !p; t++) {
    on(w);
    p = w.departments.proposals.find(
      p => p.act === 'project' && money(p.args.steps[0]) && p.args.steps.some(s => s.args.kit),
    );
  }
  const S = p.args.steps,
    row = S.findIndex(s => s.args.kit),
    works = S.findIndex(s => s.args.way),
    change = { out: [row], set: { 0: { amount: 5000 }, [works]: { size: S[works].args.size / 2 } } },
    q = ask(w, p, change),
    whole = ask(w, p),
    had = new Set(w.econ.loans.map(l => l.id)),
    firms = Object.keys(w.firms).length,
    n = list(w).commands.length;
  ok('a smaller works brings less, and costs less', q.brings < whole.brings && q.cost < whole.cost, q.args.say);
  ok('it is called what it is now', q.args.say !== p.args.say && q.expects !== whole.expects, q.expects);
  const r = act(w, 'sign', { id: p.id, change }),
    d = w.departments.done.at(-1);
  ok('signed, the changed one is done', r.ok && Object.keys(w.firms).length === firms + 1);
  // Bonds are taken up in two parts, here and Outside
  const lent = w.econ.loans.filter(l => !had.has(l.id)).reduce((s, l) => s + l.left, 0);
  ok('with the loan that we wanted', lent === 5000, lent);
  ok('one line in the list of what was done through the door', list(w).commands.length === n + 1);
  ok(
    'the record says that it was changed, and holds what was done',
    d.changed && d.signed && d.args.steps.length === S.length - 1 && d.args.say === q.args.say && d.cost === q.cost,
  );
  ok('what we did not want of it is not brought again at once', w.departments.ours[p.key] === w.t);
  on(w, 14);
  // Played again from the list it is the same game
  const v = JSON.parse(raw);
  v.seed = 4;
  start(v);
  ready(v);
  begin(v);
  const h = office(v).of.planning.head;
  Object.assign(h.leans, { daring: 0.9, public: 0.5 });
  h.able.planning = 0.6;
  const given = list(w).commands.filter(c => !c.inside);
  for (let t = 0; t < w.t; t++) {
    for (const c of given) if (c.t === v.t) act(v, c.act, c.args, c.by);
    on(v);
  }
  ok('played again it is the same game', JSON.stringify(v) === JSON.stringify(w));
}
{
  // Only the loan is another: it is theirs as before, and its houses wait for their street under the name it has now
  const w = fresh(1, 0.9);
  let p = null;
  for (let t = 0; t < 60 && !p; t++) {
    on(w);
    p = w.departments.proposals.find(p => p.act === 'project' && p.args.steps.some(s => s.act === 'layOut'));
  }
  const i = p.args.steps.findIndex(s => s.act === 'layOut');
  act(w, 'sign', { id: p.id, change: { set: { [i]: { homes: 18 } } } });
  const say = w.departments.done.at(-1).args.say;
  on(w);
  const plan = w.departments.of.planning.notes.plans.find(q => q.say === say);
  const marks = (plan?.marks ?? []).filter(m => m.plot),
    laid = (plan?.marks ?? []).filter(m => m.street);
  ok(
    'what waits for its street is known under its new name, and marked on the map',
    plan?.state === 'waiting' && marks.length === w.departments.promised.filter(q => q.say === say).length,
    say,
  );
  const begun = Object.values(w.streets).filter(s => s.laid >= w.t - 1 && s.place === plan.place);
  ok(
    'and so are the streets that were laid out for it',
    laid.length === begun.length && laid.every(m => m.street.length > 1 && m.w > 3),
    `${laid.length} of ${begun.length}`,
  );
}

// ---- Others' departments: what they give with a proposal is enough
{
  const w = on(fresh(), 2),
    plot = Object.values(w.plots).filter(
      p => !p.building && p.gone == null && quote(w, 'build', { plot: p.id, kit: 'cottage' }).ok,
    ),
    steps = plot.slice(0, 2).map(p => ({ act: 'build', args: { plot: p.id, kit: 'cottage' } }));
  handed(w, 'staff').put('project', { steps }, { why: 'For a trial.', key: 'trial', brings: 10, after: 7, worth: 500 });
  const p = w.departments.proposals.find(p => p.key === 'trial'),
    q = ask(w, p),
    half = ask(w, p, { out: [1] });
  ok(
    'the sheet shows what it was given, as that head sees it',
    q.brings > 5 && q.brings < 20 && q.after === 7,
    q.brings,
  );
  ok(
    'and of a part of it a part',
    Math.abs(half.brings / q.brings - half.cost / q.cost) < 0.02 && !half.expects,
    half.brings,
  );
  const single = { ...p, id: 'x1', act: 'build', args: steps[0].args };
  w.departments.proposals.push(single);
  ok('only a project can be changed', ask(w, single, { out: [0] }).ok === false && ask(w, single).ok);
}
console.log(bad ? `${bad} wrong` : 'all good');
process.exit(bad ? 1 : 0);
