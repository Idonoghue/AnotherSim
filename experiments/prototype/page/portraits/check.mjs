// Do the faces hold?   node page/portraits/check.mjs [years]
// Plays games in which heads come and go far oftener than they would, and looks every month at everybody who sits here
// or could be had: nobody may change their face, no two may share one while there are enough, and the record may not
// notice. Twice all heads are lost at once, and others are drawn out of the houses. Then the pool itself: every picture
// is there, is small, and says where it is from. And a mod with one of its
// own.
import '../../fake.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { act, begin } from '../../core/door.mjs';
import { load as join } from '../../core/packs.mjs';
import { read } from '../../core/read.mjs';
import '../../kits/index.mjs';
import { load } from '../../world/make.mjs';
import { month, start } from '../../sim/index.mjs';
import { unit } from '../../sim/money.mjs';
import { post } from '../../trade/offers.mjs';
import '../../sim/departments/all.mjs';
import { age, candidates, gone } from '../../sim/departments/heads.mjs';
import { sexOf, settle } from './faces.mjs';

let bad = 0;
const ok = (what, right, more = '') => {
    if (!right) bad++;
    console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more !== '' ? `: ${more}` : ''}`);
  },
  DIR = path.join(import.meta.dirname, '..', '..', 'packs', 'base-1904', 'portraits'),
  LIST = JSON.parse(fs.readFileSync(path.join(DIR, 'list.json'), 'utf8')),
  pool = Object.entries(LIST).map(([id, f]) => ({ id, ...f })),
  YEARS = +(process.argv[2] ?? 25),
  many = sex => pool.filter(f => f.sex === sex).length;

for (const seed of [1, 2]) {
  const w = start(JSON.parse(JSON.stringify(await load(seed))));
  begin(w);
  // One is left to itself, and in the other we appoint by hand, whomever we like
  act(w, 'leaveTo', { dept: 'staff', set: seed === 1 ? 'run' : 'ask' });
  const had = new Map(),
    changed = [],
    shared = [],
    gaps = [];
  let most = 0,
    touched = 0,
    looks = 0,
    folks = 0;
  const look = () => {
    looks++;
    const D = w.departments,
      was = JSON.stringify(D),
      face = settle(w, pool);
    if (JSON.stringify(D) !== was) touched++;
    const here = new Map();
    for (const id in D.of) {
      const d = D.of[id];
      for (const p of d.head ? [d.head] : candidates(w, id)) here.set(p.name, p);
    }
    const folk = Object.values(D.of.staff.notes.drawn ?? {});
    for (const p of folk) here.set(p.name, p);
    folks += [...here.values()].filter(p => p.id.startsWith('d:')).length;
    const by = {};
    for (const [name, p] of here) {
      const f = face.get(name);
      if (!had.has(name)) {
        had.set(name, f);
        gaps.push(Math.abs(LIST[f]?.age - age(w, p)));
      }
      if (had.get(name) !== f) changed.push(`${name} in month ${w.t}`);
      if (LIST[f]?.sex !== sexOf(p)) changed.push(`${name} has the picture of a ${LIST[f]?.sex}`);
      (by[f] ??= []).push(p);
    }
    const sits = p => Object.values(D.of).some(d => d.head?.id === p.id),
      n = sex => [...here.values()].filter(p => sexOf(p) === sex).length;
    most = Math.max(most, here.size);
    for (const [f, L] of Object.entries(by))
      // Who was only drawn, and sits nowhere, makes way for nobody and nobody for them
      if (L.filter(p => !p.id.startsWith('d:') || sits(p)).length > 1 && n(sexOf(L[0])) <= many(sexOf(L[0])))
        shared.push(`${L.map(p => `${p.name} (${p.id})`).join(' and ')}, ${f}, month ${w.t}`);
  };
  look();
  for (let m = 0; m < YEARS * 12; m++) {
    month(w, { due: post });
    look();
    const ids = Object.keys(w.departments.of),
      id = ids[Math.floor(unit(w, w.t, 'whose') * ids.length)];
    if (unit(w, w.t, 'out') < 0.07) act(w, 'dismiss', { dept: id });
    if (m === 40 || m === 95) for (const k of ids) gone(w, k, h => `${h.name} was lost`);
    look();
    if (seed === 2)
      for (const dept of ids)
        if (!w.departments.of[dept].head && unit(w, w.t, 'in', dept) < 0.3) {
          const others = ids.flatMap(k => (w.departments.of[k].head ? [w.departments.of[k].head] : [])),
            folk = Object.values(w.departments.of.staff.notes.drawn ?? {}).filter(p => p.id.startsWith(`d:${dept}:`)),
            L = unit(w, w.t, 'own') < 0.25 ? others : folk.length ? folk : candidates(w, dept);
          if (L.length) act(w, 'appoint', { dept, who: L[Math.floor(unit(w, w.t, 'who', dept) * L.length)].id });
          look();
        }
  }
  ok(
    `region ${seed}: nobody's face changes in ${YEARS} years`,
    !changed.length,
    changed.slice(0, 3).join('; ') || `${had.size} people`,
  );
  // With a fifth of all heads put out each year, and by hand, every man of the pool may be spoken for
  ok(
    'no two who are about share one, as long as there are enough',
    shared.length <= (seed === 1 ? 0 : looks * 0.03),
    shared.length ? `${shared.length} of ${looks} times, such as ${shared[0]}` : `${most} at once at the most`,
  );
  ok('the record is as it was', !touched);
  ok('some were drawn out of the houses', folks > 0);
  gaps.sort((a, b) => a - b);
  ok(
    'most are near their age',
    gaps[Math.floor(gaps.length / 2)] <= 5,
    `half within ${gaps[Math.floor(gaps.length / 2)].toFixed(0)} years, nine of ten within ${gaps[Math.floor(gaps.length * 0.9)].toFixed(0)}`,
  );
  // Opened again from a file, by somebody who has never seen it
  const again = settle(JSON.parse(JSON.stringify(w)), pool);
  ok('a saved game has the same faces', JSON.stringify([...again]) === JSON.stringify([...settle(w, pool)]));
  // By the processor's clock: other programs may be busy
  const t0 = process.cpuUsage();
  for (let i = 0; i < 20; i++) settle(w, pool);
  const { user, system } = process.cpuUsage(t0),
    ms = (user + system) / 20000;
  ok('and it is quick', ms < 60, `${ms.toFixed(1)} ms`);
}

// ---- The pool
{
  const off = [];
  let bytes = 0;
  for (const f of pool)
    for (const k of ['file', 'halftone']) {
      const at = path.join(DIR, f[k] ?? '?');
      if (!fs.existsSync(at)) off.push(`${f.id}: no ${f[k]}`);
      else bytes += fs.statSync(at).size;
    }
  const named = new Set(pool.flatMap(f => [f.file, f.halftone])),
    stray = fs.readdirSync(DIR).filter(f => f !== 'list.json' && !/\.md$/.test(f) && !named.has(f));
  ok('every picture on the list is there, and no other', !off.length && !stray.length, [...off, ...stray].join('; '));
  ok('and they are small', bytes < 6e6, `${pool.length} people, ${(bytes / 1e6).toFixed(1)} MB`);
  // Free where the maker died more than seventy years ago
  const open = pool.filter(f => {
    const s = f.source ?? {};
    return !(s.page && s.date && s.licence && s.makers?.length && s.makers.every(m => m.died && m.died <= 1956));
  });
  ok('each says who took it and when they died', !open.length, open.map(f => f.id).join());
}
// ---- A mod brings its own
{
  const disk = dir => ({
      name: path.basename(dir),
      dir,
      files: fs
        .readdirSync(dir, { recursive: true, withFileTypes: true })
        .flatMap(e => (e.isFile() ? [path.relative(dir, path.join(e.parentPath, e.name)).replaceAll('\\', '/')] : [])),
      text: f => fs.readFileSync(path.join(dir, f), 'utf8'),
      module: f => import(pathToFileURL(path.join(dir, f)).href),
    }),
    base = await read(disk(path.join(DIR, '..')), { trusted: true }),
    mod = list =>
      read({
        ...{ name: 'aunts', dir: 'mods/aunts', files: ['pack.json', 'portraits/list.json', 'portraits/ada.webp'] },
        text: f =>
          JSON.stringify(
            f === 'pack.json' ? { id: 'aunts', name: 'Aunts', version: '1.0.0', needs: { base: '1' } } : list,
          ),
        module: () => ({}),
      }),
    good = join([base, await mod({ ada: { sex: 'woman', age: 71, file: 'ada.webp' } })], { scenario: '1904' }),
    wrong = join([base, await mod({ ada: { sex: 'aunt', age: 71, file: 'eda.webp' } })], { scenario: '1904' });
  ok(
    'the faces of a mod come beside ours',
    Object.keys(good.portraits).length === pool.length + 1 && good.portraits['aunts:ada']?.age === 71,
  );
  const said = wrong.told.filter(q => q.kind === 'fault').map(q => q.text);
  ok(
    'and what is wrong with its list is told',
    (said.length === 1 && /list\.json.*eda\.webp/.test(said[0])) || said.length === 2,
    said.join(' | '),
  );
}
console.log(bad ? `\n${bad} wrong` : '\nall well');
process.exit(bad ? 1 : 0);
