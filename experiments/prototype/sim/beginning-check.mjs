// How each scenario of the pack begins, and how it goes on.   node sim/beginning-check.mjs        node
//   sim/beginning-check.mjs large     the crowded one, whose region takes a minute to make the first time
// The same again for the same seed; what the start page says of it is so; what is hard can be turned round, and isn't
// by itself. And a scenario of a mod, on the same land.
import path from 'node:path';
import '../packs/base-1904/index.mjs';
import { act } from '../core/door.mjs';
import { load } from '../core/packs.mjs';
import { open, write } from '../core/save.mjs';
import { owed, sum } from './money.mjs';
import { census, lit, month } from './index.mjs';
import { first } from './newcomers.mjs';
import './clock.mjs';
import './departments/all.mjs';
import * as R from '../record.mjs';
import { load as region } from '../world/make.mjs';
import { told } from '../world/told.mjs';
import { read } from '../tools/packs/read.mjs';
import { pour } from '../tools/packs/pour.mjs';
import { parted, replay } from '../tools/replay.mjs';
import { post } from '../trade/offers.mjs';

let bad = 0;
const ok = (what, yes, more = '') => {
    bad += !yes;
    console.log(yes ? 'ok   ' : 'WRONG', what, typeof more === 'string' ? more : JSON.stringify(more));
  },
  base = await read(path.join(import.meta.dirname, '..', 'packs', 'base-1904'), { trusted: true, bare: true }),
  // A game of this scenario on its first day
  begin = async (scenario, mods = []) => {
    const G = load([base, ...mods], { scenario }),
      faults = G.told.filter(q => q.kind === 'fault').map(q => q.text);
    if (faults.length) throw Error(faults.join('\n'));
    pour(G);
    const id = G.scenarios[scenario].region;
    return first(await region(1, false, false, id));
  },
  // Like the facts that the start page is written from
  sight = w => {
    const C = Object.values(census(w)),
      at = Object.values(w.econ.at),
      L = Object.values(w.roads).filter(l => l.mode !== 'rail'),
      homes = sum(C.map(c => c.homes)),
      want = sum(at.map(a => a.want)),
      fronts = C.flatMap(c => c.fronts);
    return {
      people: R.totals(w).people,
      homes,
      empty: +((homes - sum(C.map(c => c.lived))) / homes).toFixed(3),
      idle: +(sum(at.map(a => a.idle)) / want).toFixed(3),
      cash: Math.round(w.parties.administration.cash),
      debt: Math.round(owed(w, 'administration')),
      wear: +(sum(L.map(l => l.wear * l.km)) / sum(L.map(l => l.km))).toFixed(2),
      works: Object.values(w.firms).filter(f => f.open).length,
      dark: fronts.filter(b => !lit(b)).length,
    };
  },
  years = (w, n) => {
    for (let i = 0; i < 12 * n; i++) month(w);
    return sight(w);
  };

if (process.argv.includes('large')) {
  const w = await begin('1904-large'),
    day = sight(w),
    made = told('marrable-large').owners;
  ok(
    'four to five times as many people, most of them in one town',
    day.people > 15000 && day.people < 22000 && R.totals(w, 'marrable').people > 0.6 * day.people,
    day,
  );
  ok(
    'every works stands where it was told to',
    made.every(([id, , , place]) => w.buildings[w.firms[id].building]?.place === place),
    `${made.length} of them`,
  );
  ok('the record agrees with itself', !R.check(w).length, R.check(w).slice(0, 3).join('; '));
  const t = performance.now(),
    later = years(w, 5);
  ok('five years later most of it is still there', later.people > 0.8 * day.people && later.works > 15, later);
  console.log(`      a month takes ${((performance.now() - t) / 60).toFixed(0)} ms here`);
} else {
  const text = w => JSON.stringify(w),
    day = {};
  for (const id of ['1904', '1904-good', '1904-hard']) {
    const a = await begin(id),
      b = await begin(id);
    day[id] = sight(a);
    ok(`${id} begins the same again`, text(a) === text(b), day[id]);
  }
  const { 1904: usual, '1904-good': good, '1904-hard': hard } = day;
  ok(
    'the good years: every house is lived in, hardly anybody is out of work, sound roads, money to spend',
    good.empty < 0.01 && good.idle < 0.04 && good.wear < 0.2 && good.cash > 2 * usual.cash && good.debt < usual.debt,
  );
  const more = years(await begin('1904-good'), 4);
  ok('and it grows', more.people > good.people * 1.02 && more.homes > good.homes + 30, more);

  ok(
    'the hard times: one in four out of work, one house in seven empty, rutted roads, less money and more debt',
    hard.idle > 0.22 && hard.empty > 0.13 && hard.wear > 0.55 && hard.cash < usual.cash && hard.debt > usual.debt,
  );
  const w = await begin('1904-hard');
  ok(
    'the mill and the foundry closed a while ago, and say when',
    w.firms.pallister.closed === -11 &&
      w.firms.ockenden.closed === -5 &&
      w.buildings[w.firms.pallister.building].state.empty,
  );
  const left = years(w, 6);
  ok('left alone it goes down', left.people < 0.85 * hard.people && left.cash < hard.cash / 2, left);
  const v = await begin('1904-hard'),
    did = [
      act(v, 'borrow', { amount: 1900, from: 'outside', months: 240 }),
      act(v, 'rates', { rate: 0.46 }),
      (month(v), month(v), act(v, 'reopen', { firm: 'pallister' })),
    ],
    saved = years(v, 6);
  ok(
    'whoever borrows, asks for more and opens the mill again has more people after six years than on the first day',
    did.every(r => r.ok) && saved.people > 1.08 * hard.people && saved.idle < 0.05,
    did.every(r => r.ok) ? saved : did.map(r => r.why).join(' | '),
  );

  // Saved, and all of it played again from the first day
  {
    const w = await begin('1904-hard');
    act(w, 'rates', { rate: 0.46 });
    for (let i = 0; i < 5; i++) month(w, { due: post });
    const save = open(write(w)),
      again = await replay(save);
    ok(
      'a saved game of the hard times says so, and comes out the same when it is played again',
      save.scenario === '1904-hard' && !again.odd.length && !parted(save.world, again.w).length,
      JSON.stringify([again.odd, parted(save.world, again.w)]).slice(0, 300),
    );
  }

  // A mod's own beginning in the same country: what it doesn't say is as usual
  const mod = {
    manifest: {
      ...{ id: 'late', name: 'A late spring', version: '1.0.0' },
      scenarios: {
        1908: {
          ...{ name: 'A late spring', about: 'Another owner, and a bad road.', region: 'marrable', starts: [1904, 3] },
          ...{ wage: 5, bank: 4, us: { cash: 9000, debt: 20000 } },
          owners: {
            pallister: {
              name: 'Pallister',
              age: 58,
              works: { trade: 'linen mill', place: 'holm', size: 30, work: 11 },
            },
            amery: {
              name: 'Amery',
              kind: 'company',
              works: { trade: 'boot works', place: 'cray', size: 3, built: 1899 },
            },
          },
          roads: { 'marrable-cray': { wear: 0.7 } },
          lately: [{ ago: 6, shut: ['tolley'] }],
        },
      },
    },
  };
  const own = await begin('late:1908', [mod]);
  ok(
    "a mod's beginning",
    own.firms.amery?.place === 'cray' &&
      own.buildings[own.firms.amery.building].built === 1899 &&
      own.firms.pallister.size === 30 &&
      !own.firms.tolley.open &&
      own.firms.broome.open &&
      own.roads['marrable-cray'].wear === 0.7 &&
      own.parties.administration.cash === 9000,
    sight(own),
  );
  const wrong = structuredClone(mod);
  Object.assign(wrong.manifest.scenarios[1908], {
    roads: { 'marrable-cry': { wear: 1 } },
    lately: [{ ago: 2, shut: ['toley'] }],
  });
  const said = load([base, wrong], { scenario: '1904' }).told.map(q => q.text);
  ok(
    'what is not there is told',
    said.some(q => /marrable-cry.*marrable-cray/.test(q)) && said.some(q => /toley.*tolley/.test(q)),
    said.join(' | ').slice(0, 300),
  );
}
console.log(bad ? `${bad} wrong` : 'all good');
process.exit(bad ? 1 : 0);
