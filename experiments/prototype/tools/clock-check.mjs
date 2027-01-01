// Time in the running game: the real month with freezes, timelines and trade cut off, played through the door, saved
// and
// opened in the middle of it, and played again from the list.   node tools/clock-check.mjs
import './packs/present.mjs';
import * as R from '../record.mjs';
import { G as OURS } from '../core/game.mjs';
import { act, begin, list, quote } from '../core/door.mjs';
import { load } from '../core/packs.mjs';
import { open, reopen, write } from '../core/save.mjs';
import * as T from '../core/time.mjs';
import { play as dress } from '../kits/index.mjs';
import { month, ready, start } from '../sim/index.mjs';
import { isOurs } from '../sim/renewal.mjs';
import '../sim/clock.mjs';
import { allMoney, pay } from '../sim/money.mjs';
import { post } from '../trade/offers.mjs';
import { deeds } from './golden/deeds.mjs';
import { parted, replay } from './replay.mjs';
import { play as trial, raw } from './packs/economy.mjs';
import { pour } from './packs/pour.mjs';
import { tools } from './packs/check-with.mjs';

const copy = x => JSON.parse(JSON.stringify(x));
const on = (w, n, each) => {
  for (let i = 0; i < n; i++) {
    each?.(w, i);
    month(w, { due: post });
  }
  return w;
};
const faults = w => [
  ...R.check(w),
  ...(Math.abs(allMoney(w)) > 0.01 ? [`£${allMoney(w).toFixed(2)} from nowhere`] : []),
  ...(Object.values(w.firms).some(f => !Number.isFinite(f.cash)) ? ['a number is lost'] : []),
];
const people = w => Math.round(Object.keys(w.places).reduce((s, p) => s + R.totals(w, p).people, 0));
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

const { base, MODS, head, ok, end } = await tools('great-break', 'concrete', 'tar-roads');
const ours = { ...OURS };
const begun = (seed = 1) => {
  const w = copy(raw);
  w.seed = seed;
  start(w);
  begin(w);
  return w;
};
// A player who tries everything once a year, whatever may come of it, and after five years all of it again
const busy = (w, without = []) => {
  const todo = deeds(w).todo.filter(x => !without.includes(x[1]));
  return (w, i) => {
    for (const x of i % 12 === 5 ? todo : []) {
      if (x.done || i % 60 < x[0] - 11) continue;
      const args = x[2]();
      if (args && Object.values(args).every(v => v !== undefined)) {
        act(w, x[1], args);
        x.done = true;
      }
    }
    if (i % 60 === 59) for (const x of todo) x.done = false;
  };
};
head('Time in the running game');
{
  const w = on(begun(), 120);
  ok('an ordinary game has no clock of its own, ten years on', !('time' in w) && !('time' in copy(w)));
}
{
  // Frozen after a year, let go after twelve
  const w = on(begun(), 12),
    q = quote(w, 'freeze', {}),
    before = JSON.stringify(w);
  ok('asked what a freeze would come to, nothing is frozen', q.ok && !!q.why && before === JSON.stringify(w), q.why);
  act(w, 'freeze', {});
  const play = busy(w);
  on(w, 132, play);
  const built = Object.values(w.buildings).filter(b => b.built >= 1908),
    art = T.art(OURS, w, 'building');
  ok(
    'frozen in March 1905, a house of 1908 and after is built as they were then',
    built.length > 10 && built.every(b => b.made.whole.at <= 1905.2) && art < 1905.2 && R.date(w).year === 1916,
    `${built.length} houses, and the calendar says ${R.date(w).year}`,
  );
  const half = open(write(w));
  act(w, 'letGo', {});
  on(w, 60);
  const late = Object.values(w.buildings).filter(b => b.built >= 1919 && !b.firm);
  ok(
    'let go in 1916 it moves on from where it stood',
    Math.abs(T.art(OURS, w, 'building') - 1910.17) < 0.02 && late.every(b => b.made.whole.at < 1910.2),
    `in ${R.date(w).year} they build as in ${T.art(OURS, w, 'building').toFixed(1)}`,
  );
  const v = half.world;
  ready(v, half.format);
  begin(v, half);
  act(v, 'letGo', {});
  on(v, 60);
  ok('saved while it was frozen and opened, it is the same game', !parted(copy(w), copy(v)).length);
  const again = await replay(open(write(w)));
  ok(
    'and played again from the list as well',
    !parted(copy(w), again.w).length && !again.odd.length,
    `${list(w).commands.length} things done`,
  );
  ok('a strand that there is not is refused', !act(w, 'freeze', { strands: ['weather'] }).ok);
}
{
  // A mod's step does what the player could, by the same act
  const step = {
      writes: [],
      run(w, month, game) {
        if (w.t === 4 && game.quote('rates', { rate: 0.3 }).ok) game.act('rates', { rate: 0.3 });
        if (w.t === 7) game.act('borrow', { amount: 1e9, months: 12 });
      },
    },
    manifest = { id: 'clerk', name: 'A clerk', version: '1.0.0', needs: { base: '1' } },
    G = load([base, { manifest, scripts: { 'steps/office': step }, words: {} }], { scenario: '1904' }),
    q = trial(G, ['clerk'], { months: 12 }),
    given = list(q.w).commands;
  ok(
    "a mod's step gives a command, and it stands under the mod's name",
    !q.wrong.length &&
      q.w.econ.rates === 0.3 &&
      JSON.stringify(given.map(c => [c.t, c.act, c.by, c.inside, c.no])) ===
        JSON.stringify([
          [4, 'rates', 'clerk', true, undefined],
          [7, 'borrow', 'clerk', true, true],
        ]),
    q.wrong[0] ?? JSON.stringify(given),
  );
}
{
  // The world breaks in the third year, is on another course from then on, and trades again after four
  const G = load([base, MODS['great-break']], { scenario: '1904' }),
    undo = pour(G, ['great-break']),
    by = 'great-break:break',
    came = [];
  let w, text;
  try {
    w = on(begun(), 24);
    T.bend(G, w, by, { short: 'all', months: 48 }, ['history']);
    T.bend(G, w, by, { pace: 0, months: 6 }, ['history']);
    T.bend(G, w, by, { divert: 'great-break:salvage', in: 12 }, ['history']);
    on(w, 72, w => {
      const { brought, sent } = w.econ;
      came.push(sum(brought ?? {}) + sum(sent ?? {}));
      if (w.t === 48) text = write(w, G);
    });
  } finally {
    undo();
  }
  // came[i]: what had gone by rail in the month before month 24 + i
  ok(
    'nothing comes or goes for four years, and then it does again',
    came[0] > 100 && came.slice(1, 49).every(x => x === 0) && came.slice(50).every(x => x > 1),
    `${Math.round(came[0])} tonnes in the last month before, ${Math.round(came[50])} in the second after`,
  );
  const house = Object.values(w.buildings).find(b => b.made.whole.on);
  ok(
    'it is on another course, and what is built then says so',
    T.on(w) === 'great-break:salvage' && !!house && !faults(w).length,
    `${people(w)} people, and ${Object.values(w.buildings).filter(b => b.made.whole.on).length} buildings of the years since, the first by year ${house?.made.whole.at} of it`,
  );
  // In the middle of it, and without the mod
  const save = open(text),
    { game, told } = reopen(save, ours),
    back = dress(game);
  try {
    ready(save.world, save.format);
    on(save.world, 72);
    ok(
      'saved in the worst of it and opened without the mod, it stays on that course and comes out of it',
      told.length === 1 && T.on(save.world) === T.on(w) && !save.world.time.short.length && !faults(save.world).length,
      `${people(save.world)} people after ${save.world.t} months`,
    );
  } finally {
    back();
  }
}
{
  // For good, and with somebody who tries everything all the time
  const left = [];
  let bad = '';
  for (const seed of [1, 2, 3])
    try {
      const w = on(begun(seed), 6);
      T.bend(OURS, w, 'the end', { short: 'all' });
      on(w, 240, seed === 1 ? busy(w, ['layOut']) : undefined);
      left.push(people(w));
      bad ||= faults(w)[0] ?? '';
    } catch (e) {
      bad ||= `seed ${seed}: ${e.stack}`;
    }
  ok(
    'with all trade cut off for twenty years everything falls apart, but nothing breaks',
    !bad,
    bad || `${left.join(', ')} people left of 4,300. That they leave for an Outside that isn't there is step 4's`,
  );
}
{
  // The streets of the towns, in the base game and with two mods that bring something newer. Each change of a surface
  // is written down, with how much of the street had been mended by the month before, and how worn it was. A gang puts
  // right much at once, but never more than is wrong: a street that changes before both come to the whole is too soon
  const streets = (w, n, each) => {
    const went = [],
      laid = {};
    let paid = 0;
    on(w, n, (w, i) => {
      each?.(w, i);
      for (const [k, x] of Object.entries(w.econ.flows)) if (/^administration>.*(cement|tar)$/.test(k)) paid += x;
      for (const s of Object.values(w.streets)) {
        const was = laid[s.id];
        if (was && was.surface !== s.surface && isOurs(w, s)) went.push({ ...was, t: w.t, to: s.surface });
        laid[s.id] = { id: s.id, surface: s.surface, mended: s.mended, wear: s.wear };
      }
    });
    return { w, went, paid };
  };
  const plain = begun(),
    first = Object.fromEntries(Object.values(plain.streets).map(s => [s.id, s.surface])),
    { w, went } = streets(plain, 120),
    anew = Object.values(w.streets).filter(s => isOurs(w, s) && s.made);
  ok(
    'streets are laid anew one after another, in the base game with what they had',
    !went.length &&
      anew.length > 20 &&
      anew.length < 100 &&
      Object.values(w.streets).every(s => s.laid != null || first[s.id] === s.surface),
    `${anew.length} stretches in ten years`,
  );
  const G = load([base, MODS.concrete, MODS['tar-roads']], { scenario: '1904' }),
    undo = pour(G, ['concrete', 'tar-roads']);
  try {
    const q = streets(begun(), 300),
      month0 = q.went.map(s => s.t),
      setts = Object.values(q.w.streets).filter(s => isOurs(q.w, s) && s.surface === 'setts').length,
      most = Math.max(...month0.map(t => month0.filter(x => x >= t && x < t + 12).length));
    ok(
      'with newer surfaces some go over to them, each when it is worn, and most setts of 1904 still lie there after 25 years',
      q.went.length > 20 && q.went.every(s => s.mended + s.wear >= 1) && most < 20 && setts > 20 && !faults(q.w).length,
      `${q.went.length} stretches, at most ${most} in a year, the first in month ${month0[0]}; ${setts} of setts are left`,
    );
    ok('and the Administration has paid for tar and cement', q.paid > 100, `£${Math.round(q.paid)}`);
    const poor = streets(begun(), 180, w => {
      // Money that came in goes out again before anybody can buy tar with it
      const p = w.parties.administration;
      if (p.cash > 0) pay(w, 'administration', 'outside', p.cash, 'taken away for a trial');
    });
    ok('without money for it nothing newer is laid', !poor.went.length, `${poor.went.length} went over`);
  } finally {
    undo();
  }
}
end();
