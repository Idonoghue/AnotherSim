// FOR THE PAGE TEST ONLY (page/test-cabinet.mjs). Departments that make things up, so that their papers can be looked
// at
// before the real ones think of anything. The game never loads this.
//   trial(w)     gives each head a working life, and each department something to do by the month from now on
//   others(w, n) n departments more, as mods might bring them
//   lay(w)       lays proposals before us now: a loan, a road, a house, and a project that Finance is against. What it
//   is
//                hoped to bring, and what Finance says, are what the rules say of it, with somebody at Finance who
//                minds the size of the loan, and no more than that
//   small(w)     small matters of one department, one of which has lapsed before
//   intend(w)    what Economic Planning has in mind and hasn't proposed yet
import { acts, can, carry, quote } from '../../core/door.mjs';
import { department, departments, handed, office } from '../../sim/departments/index.mjs';
import * as R from '../../record.mjs';
import { US } from '../words.mjs';

const LIFE = {
  staff: ['Eleven years chief clerk to the Holm Weir guardians.', 'Keeps a small office.'],
  finance: [
    'Cashier at the savings bank, Marrable.',
    'Treasurer to the burial club since 1889.',
    'Would sooner pay a debt than make one.',
  ],
  works: ['Served his time with a bridge builder at Lowmere.', 'Foreman on the railway to Gant’s End.'],
  planning: ['Land agent for two estates.', 'Put up forty houses at Cray and sold them all.', 'Thinks large.'],
};
const plot = (w, place, n = 0) =>
  R.plotsIn(w, place).filter(
    p => !p.building && !p.rough && !p.held && p.owner === US && quote(w, 'build', { plot: p.id, kit: 'cottage' }).ok,
  )[n]?.id;

const MONTHS = {
  planning: {
    1: w => [
      'build',
      { plot: plot(w, 'holm'), kit: 'cottage' },
      'Two families at Holm Weir share one house, and the mill is taking on hands.',
    ],
    4: w => ['build', { plot: plot(w, 'holm', 2), kit: 'cottage' }, 'The first house was let before the roof was on.'],
    8: () => [
      'relief',
      { place: 'gant', hands: 12, months: 5 },
      'There is nothing doing at Gant’s End until the spring, and the roads round it want mending.',
    ],
    13: w => [
      'build',
      { plot: plot(w, 'marrable'), kit: 'shop' },
      'People at the east end of Marrable walk a mile for bread.',
    ],
    17: w => ['build', { plot: plot(w, 'cray'), kit: 'cottage' }, 'A cottage for the roadman, who lodges at the inn.'],
  },
  works: {
    2: () => [
      'road',
      { road: 'marrable-lowmere', mode: 'metalled' },
      'The carts from Lowmere sink to the axle in a wet month. Hard stone ends it.',
    ],
    10: () => ['spend', { roads: 130 }, 'What we spend now does not hold the roads as they are.'],
  },
  finance: {
    5: () => ['repay', { amount: 400 }, 'The dearest loan first. It saves about £20 a year in interest.', 'repay:5'],
    11: () => ['repay', { amount: 600 }, 'There is more in hand than we have a use for before the spring.', 'repay:11'],
    16: () => ['dues', { due: 0.55 }, 'The market is full every week, and nobody has gone away for want of a pitch.'],
  },
  staff: { 7: () => ['posts', { want: { works: 4 } }, 'Two jobs wait for a gang, and the roads cannot spare one.'] },
};
const DOING = {
  staff: 'Looking for a gang for Works',
  finance: 'Making up the half-year',
  works: 'The Lowmere road, two thirds done',
  planning: 'Measuring for a brickworks at Gant’s End',
};

export function trial(w) {
  const E = departments(),
    D = office(w);
  if (!can().some(a => a.name === 'project'))
    acts({
      project: {
        dept: 'planning',
        // As sim/departments/planning-project.mjs has it
        quote(w, { steps }) {
          const Q = steps.map(s => (s.act === 'layOut' ? { ok: true, cost: 1400 } : quote(w, s.act, s.args))),
            bad = Q.find(q => !q.ok),
            loan = steps.find(s => s.act === 'borrow');
          return {
            ok: !bad,
            why: bad?.why ?? 'All of it together',
            cost: Q.reduce((s, q) => s + (q.cost || 0), 0),
            months: 16,
            steps: Q.map((q, i) => ({ act: steps[i].act, why: q.why, cost: q.cost || 0 })),
            ...(loan ? { raises: loan.args.amount, rate: Q[steps.indexOf(loan)].rate } : {}),
          };
        },
        does: (w, { steps }) => steps.map(s => carry(w, s.act, s.args)).at(-1),
      },
    });
  for (const [id, e] of Object.entries(E)) {
    if (!MONTHS[id]) continue;
    D.of[id].head.life = LIFE[id];
    D.of[id].doing = DOING[id];
    e.decide = (w, me) => {
      const f = MONTHS[id][w.t];
      if (!f) return;
      const [act, args, why, key] = f(w);
      me.put(act, args, { why, ...(key ? { key } : {}) });
    };
  }
}

export function lay(w) {
  const put = (dept, act, args, about) => handed(w, dept).put(act, args, about),
    big = R.plotsIn(w, 'holm').find(p => quote(w, 'build', { plot: p.id, way: 'brewery', size: 110 }).ok)?.id;
  office(w).of.finance.head.leans.daring = -0.15;
  const laid = [
    put(
      'works',
      'road',
      { road: 'marrable-gant', mode: 'metalled' },
      {
        why: 'The track over the marsh is shut to carts for a third of the year. I have walked it, and it can be carried on faggots and stone.',
        expects: 'Coal and cloth go to the railway at Gant’s End in all weathers.',
        months: 3,
      },
    ),
    put(
      'finance',
      'borrow',
      { amount: 2000, from: 'outside', months: 240 },
      {
        why: 'The Lowmere road has taken what we had put by, and the payments fall in one month this autumn.',
        expects: 'We meet them without stopping the work.',
        months: 4,
      },
    ),
    put(
      'planning',
      'project',
      {
        steps: [
          { act: 'borrow', args: { amount: 6000, from: 'outside', months: 360 } },
          { act: 'build', args: { plot: big, way: 'brewery', size: 110 } },
          { act: 'layOut', args: { place: 'holm', homes: 24, near: near(w, 'holm') } },
        ],
      },
      {
        key: 'place:holm',
        why: 'Barley goes out of this country by the cart and comes back as beer. Sixty hands walk in to Holm Weir every day, and would live there if there were houses.',
        months: 5,
      },
    ),
    put(
      'planning',
      'build',
      { plot: plot(w, 'stennet', 5), kit: 'cottage' },
      { why: 'The schoolmaster at Stennet has given notice, because he has nowhere to live.', months: 5 },
    ),
  ];
  const p = office(w).proposals.find(p => p.act === 'project'),
    q = p && quote(w, 'sign', { id: p.id, change: { set: { 0: { amount: 6000 } } } });
  if (q?.ok) {
    p.expects = q.expects;
    for (const a of q.against) p.why += ` ${departments()[a.dept].name} is against it. ${a.why}.`;
  }
  return laid;
}
export function small(w) {
  const put = (act, args, about) => handed(w, 'planning').put(act, args, { months: 2, ...about }),
    P = Object.fromEntries(['lowmere', 'cray'].map(p => [p, plot(w, p)]));
  (w.departments.lapsed ??= {})['build homes:lowmere'] = w.t - 4;
  const field = Object.values(w.fields).find(f => f.place === 'cray' && f.gone == null && f.owner !== US);
  return [
    put(
      'build',
      { plot: P.lowmere, kit: 'cottage' },
      {
        key: 'homes:lowmere',
        why: 'There is not a house empty in Lowmere, and families are sharing. Nobody else is building enough.',
      },
    ),
    put(
      'build',
      { plot: P.cray, kit: 'cottage' },
      { key: 'homes:cray', why: 'Only two houses stand empty in Cray, and the farms are taking on hands.' },
    ),
    put('buyLand', { field: field.id }, { why: 'It can be let, and land keeps its price.' }),
  ];
}
const near = (w, place) => {
  const P = w.places[place].centre ?? [
    w.places[place].at[0] + w.places[place].W / 2,
    w.places[place].at[1] + w.places[place].D / 2,
  ];
  return [Math.round(P[0] - 260), Math.round(P[1] + 150)];
};
// The shape is described at the head of sim/departments/planning.mjs
export const intend = w =>
  void (office(w).of.planning.notes.plans = [
    {
      ...{ id: 'n1', t: w.t, what: 'works', place: 'gant', say: 'A brickworks at Gant’s End, for twenty hands' },
      ...{ why: 'There is clay, and the railway.', state: 'saving', cost: 1900 },
      marks: [{ plot: plot(w, 'gant', 0), kit: 'kiln', way: 'brickworks' }],
    },
    {
      ...{ id: 'n2', t: w.t, what: 'homes', place: 'cray', say: 'Sixteen homes at Cray' },
      ...{ why: 'The farms are short of hands who live near.', state: 'drawing', cost: 3200, marks: [] },
    },
  ]);

const MORE = ['Harbour Board', 'Schools', 'Health', 'Forests', 'Railways', 'Police'];
export function others(w, n) {
  for (const name of MORE.slice(0, n)) {
    const id = name.toLowerCase().replace(/ .*/, '');
    department(id, { name, clerks: 0.6, set: 'ask', sets: {}, decide: () => {} });
    office(w).of[id].doing = 'The quay at Holm Weir, half built';
  }
}
