// Has everything that a department may propose its place on the map, or is it known to have none? Every act there is,
// by an example, and then all that the departments did and proposed by themselves in six years.
//   node page/cabinet/spots-check.mjs
import '../../packs/base-1904/index.mjs';
import '../../fake.mjs';
import { act, begin } from '../../core/door.mjs';
import { load } from '../../world/make.mjs';
import { month, ready, start } from '../../sim/index.mjs';
import '../../sim/departments/all.mjs';
import { post } from '../../trade/offers.mjs';
import { office } from './read.mjs';
import { kinds } from './test-kinds.mjs';
import { intends, mid, points } from './plans.mjs';
import { label, NOWHERE, noted, spot, way } from './spots.mjs';
import { rows } from './steps.mjs';
import { placeOf } from './words.mjs';

let bad = 0;
const ok = (what, right, more = '') => {
    if (!right) bad++;
    console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
  },
  there = (w, M) =>
    M.length > 0 && M.every(m => points(w, m).length && [...points(w, m), mid(w, m)].flat().every(Number.isFinite));
const w = await load(1);
w.seed = 2;
start(w);
ready(w);
begin(w);
// With bold heads, who propose much, and everything laid before us
for (const dept of ['staff', 'finance', 'works', 'planning']) {
  act(w, 'leaveTo', { dept, set: 'ask' });
  office(w).of[dept].head.leans.daring = 0.9;
}
for (const a of ['station', 'mend', 'demolish', 'putFirst']) act(w, 'leaveTo', { dept: 'works', act: a, set: 'ask' });
// What they proposed, and what they had in mind
const seen = new Map();
let asked = 0,
  streets = 0,
  lost = [];
for (let t = 0; t < 72; t++) {
  month(w, { due: post });
  for (const p of w.departments.proposals) {
    if (seen.has(p.id)) continue;
    seen.set(p.id, p.act);
    asked++;
    const steps = p.args.steps ?? [p],
      R = rows(w, p).filter(r => r.n);
    if (
      !there(
        w,
        R.flatMap(r => r.marks),
      ) &&
      !steps.every(s => NOWHERE.has(s.act))
    )
      lost.push(`${p.act} ${JSON.stringify(p.args).slice(0, 90)}`);
  }
  for (const i of intends(w)) if (i.marks.some(m => m.street)) streets++;
  if (w.t % 4) for (const p of [...w.departments.proposals]) act(w, 'sign', { id: p.id });
}
ok(`all that was proposed in six years has its place, ${new Set(seen.values()).size} kinds`, !lost.length, lost[0]);
ok('and enough was proposed to say so', asked > 40, asked);
ok('new streets are among what they intend', streets > 0, streets);

const L = kinds(w);
for (const k of L) {
  if (!k.args) {
    ok(`somebody has said what '${k.act}' is about: an example in test-kinds.mjs, and its place in spots.mjs`, false);
    continue;
  }
  if (k.act === 'project') continue;
  const M = spot(w, k.act, k.args);
  if (k.nowhere) ok(`${k.name}: nowhere, and the map is left alone`, !M.length);
  else
    ok(
      `${k.name}: ${label(w, k.act, k.args)}${noted(w, k.act, k.args) ? ` (${noted(w, k.act, k.args)})` : ''}`,
      there(w, M) && label(w, k.act, k.args).length > 2,
      Object.keys(M[0] ?? {}).join(' '),
    );
}
const firm = w.firms.ockenden,
  at = a => placeOf(w, a);
ok('a letter belongs to the town of the works', at({ letter: 'kind' }) === firm.place);
ok('a works is shown as it stands, and not hatched over', spot(w, 'lend', { firm: 'ockenden' })[0].stands === true);
ok(
  'a house to be pulled down is',
  !spot(w, 'demolish', { building: Object.values(w.buildings).find(b => b.use === 'home').id })[0].stands,
);

// How one comes to new ground
const S = Object.values(w.streets).filter(s => s.place === 'holm'),
  lane = S.find(s => s.cls !== 'road' && way(w, 'holm', [{ street: [s.pts.at(-1), [0, 0]] }]).length),
  W = lane && way(w, 'holm', [{ street: [lane.pts.at(-1), [0, 0]] }])[0].way,
  on = (p, main) =>
    S.some(s => (!main || s.cls === 'road' || s.road) && s.pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.2));
ok(
  'from a new street one comes to a main road, along the streets there are',
  W && W.every(p => on(p)) && on(W.at(-1), true),
);
ok('on a main road there is no way to go', !way(w, 'holm', [{ street: S.find(s => s.cls === 'road').pts }]).length);
console.log(bad ? `${bad} WRONG` : 'all good');
process.exitCode = bad ? 1 : 0;
