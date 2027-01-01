// Does a game saved by older code open, and go on?   node sim/older-check.mjs
// One save of every kind, made by the code of its time (tools/older-saves.mjs). Every step by itself on the kind it is
// for, then all in a row, and two years more.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import '../fake.mjs';
import * as R from '../record.mjs';
import { FORMAT, open, write } from '../core/save.mjs';
import { due } from '../trade/offers.mjs';
import { month, ready } from './index.mjs';
import { allMoney } from './money.mjs';
import { STEPS, kindOf } from './older.mjs';

let bad = 0;
const ok = (what, right, more = '') => {
  if (!right) bad++;
  console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more && !right ? `: ${more}` : ''}`);
};
const SAVES = JSON.parse(zlib.brotliDecompressSync(fs.readFileSync(path.join(import.meta.dirname, 'older.json.br'))));
// What is otherwise, by table, and in the books by what stands under them
const tables = w => {
  const o = {};
  for (const k in w) if (k !== 'econ') o[k] = JSON.stringify(w[k]);
  for (const k in w.econ) o['econ.' + k] = JSON.stringify(w.econ[k]);
  return o;
};
const parted = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]);
const lost = (x, at = '') => {
  if (typeof x === 'number') return Number.isFinite(x) ? '' : at;
  for (const k in x && typeof x === 'object' ? x : {}) {
    const s = lost(x[k], `${at}.${k}`);
    if (s) return s;
  }
  return '';
};

console.log('Every step by itself');
ok(
  'the last step brings a game to the number that saves have',
  STEPS.at(-1).to === FORMAT && STEPS.every((s, i) => s.to === i + 2),
);
const CHANGES = {
  ...{ 2: ['trade', 'econ.readSince'], 5: ['econ.builders'], 6: ['buildings', 'econ.sites'], 7: ['roads'] },
  8: ['departments', 'econ.budget', 'econ.sites', 'econ.roadsNeed', 'econ.gangs', 'econ.nextGang'],
};
for (const s of STEPS.filter(s => s.up)) {
  // The kind before, or the last before that which has nothing to do with it
  const save = SAVES.findLast(q => q.kind < s.to && !q.on),
    w = JSON.parse(save.text),
    before = tables(w);
  const lacked = s.lacks(w);
  s.up(w);
  const after = tables(w),
    other = parted(before, after);
  ok(
    `to ${s.to}, on a save of kind ${save.kind}: ${s.what}`,
    lacked && !s.lacks(w) && [...other].sort().join() === [...CHANGES[s.to]].sort().join(),
    `lacked it before: ${lacked}, after: ${s.lacks(w)}; changed ${other}`,
  );
  s.up(w);
  ok('    and a second time it changes nothing', !parted(after, tables(w)).length);
}

for (const { kind, by, on, text } of SAVES) {
  console.log(`\nKind ${kind}, made by ${by}${on ? ` and played on by ${on}` : ''}`);
  const { world: w, format } = open(text);
  // Of a field in the history, or one that wasn't cut, nobody can tell which code it was
  const told = kindOf(w),
    alike = STEPS.filter(s => s.to > told && s.to <= kind).every(s => s.nothing);
  ok('it is known for what it is', format === undefined && (told === kind || alike), `taken for ${told}`);
  ready(w, format);
  ok('nothing is missing once it is open', kindOf(w) === FORMAT);
  const again = open(write(w));
  ok('saved again it has the number of today', again.format === FORMAT);
  ok('and is the same game', JSON.stringify(again.world) === JSON.stringify(w));
  const from = w.t;
  while (w.t < from + 24) month(w, { due });
  const faults = [
    ...R.check(w),
    ...(lost(w) ? [`${lost(w)} is no number`] : []),
    ...(Math.abs(allMoney(w)) > 0.01 ? [`£${allMoney(w).toFixed(2)} from nowhere`] : []),
  ];
  ok('two years more, and the record and the money agree', !faults.length, faults[0]);
}

console.log('\nWorks, which had clerks');
{
  const { world: w, format } = open(SAVES.find(q => q.by === '80066d7').text),
    was = { ...w.departments.of.works },
    paid = w.econ.budget.roads,
    road = w.econ.sites.find(s => s.kind === 'road');
  ready(w, format);
  const d = w.departments.of.works,
    n = w.econ.gangs.length;
  ok(
    'its gangs are those that the road money has paid, and not its clerks',
    was.staff === 9 && n > 1 && d.staff === n && d.want === n && Math.abs(w.econ.budget.roads - paid) < 16,
    `${was.staff} clerks, £${paid}; ${n} gangs, £${w.econ.budget.roads}`,
  );
  ok('its clerks are overhead, and nobody has settled how many gangs there are', d.office === 9 && !d.fixed);
  const left = road.work;
  month(w, { due });
  ok(
    'a road that was being laid has a gang, and gets on',
    road.work < left && w.econ.gangs.some(g => g.at.site === road.id),
    w.econ.gangs.map(g => g.doing).join('; '),
  );
}

console.log('\nWhat is no saved game');
const why = text => {
  try {
    open(text);
    return 'it opened';
  } catch (e) {
    return e.message;
  }
};
const last = JSON.parse(SAVES.findLast(q => !q.on).text),
  broken = structuredClone(last);
delete Object.values(broken.buildings).find(b => b.gone == null).plot;
ok('something else', why('{"a":1}') === 'it is not a game' && why('null') === 'it is not a game');
ok('one from a newer game', /newer/.test(why(JSON.stringify({ format: FORMAT + 1, world: last }))));
ok('one with a broken record', /disagrees/.test(why(JSON.stringify(broken))), why(JSON.stringify(broken)));
ok('the month stands at the head, for whoever only makes a list', /^\{"seed":1,"t":\d+,/.test(write(last)));

console.log(bad ? `\n${bad} WRONG` : '\nAll good');
process.exit(bad ? 1 : 0);
