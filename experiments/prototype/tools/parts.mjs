// Which file belongs to which part of the game, and which part may import from which (docs/design/33-rearchitecture.md,
// "The parts").
//   node tools/parts.mjs            check it. Exit 1 if an import breaks a rule and isn't in the list of exceptions, or
//   if an exception isn't needed any more
//   node tools/parts.mjs list       every part with its files
//   node tools/parts.mjs knots      the exceptions, counted by what they join
//   --in <folder>                   another copy of the repository (its top folder) in place of this one
// Nothing has been moved: the parts are told apart here, by the files as they lie. When a file moves to its part's own
// folder, its line here goes.
import fs from 'node:fs';
import path from 'node:path';
import { filesOf } from './format.mjs';
import { EXCEPTIONS } from './parts-exceptions.mjs';

// ---- Who may import whom. Every part may import from itself; tests and tools from everybody, and nobody from them.
const MAY = {
  shared: [],
  core: ['shared'],
  // The third part of a kit, between card and drawing: how the ground is divided that both need. It draws nothing
  plans: ['core', 'shared'],
  rules: ['plans', 'core', 'shared'],
  land: ['plans', 'core', 'shared'],
  models: ['core', 'shared'],
  picture: ['models', 'land', 'plans', 'core', 'shared'],
  ui: ['picture', 'core', 'shared'],
  // the public door, as far as there is one: what a kit is built with, and the record
  pack: ['models', 'plans', 'core', 'shared'],
  // A mod imports its own files and nothing else: what it needs of the game is handed to it (contracts/game.d.ts)
  mod: [],
  // packs/base-1904, while it is a trial wrapped round the code of today. Nobody but the tools may import it, so the
  // game doesn't use it yet. In step 5 the contents move in, and it becomes a mod like any other
  trial: ['ui', 'picture', 'land', 'models', 'plans', 'rules', 'pack', 'core', 'shared'],
  // here the game is put together
  hosts: ['ui', 'picture', 'land', 'models', 'plans', 'rules', 'pack', 'core', 'shared'],
  tools: ['hosts', 'ui', 'picture', 'land', 'models', 'plans', 'rules', 'pack', 'mod', 'trial', 'core', 'shared'],
};

// ---- Which file is where. Paths from experiments/prototype. A folder ends in /. The longest match counts, so a file
// goes before its folder.
const PARTS = {
  // core/sums.mjs: + - * / and the root, and everybody measures with it
  shared: [
    'core/sums.mjs',
    '../planning/geo.mjs',
    '../buildings/core.mjs',
    '../buildings/parcels.mjs',
    '../buildings/noise.mjs',
    '../buildings/sizes.mjs', // how large the plants are
    'world/shape.mjs',
  ],
  core: ['record.mjs', 'core/'],
  plans: ['kits/farm-plan.mjs', 'kits/market-plan.mjs', 'kits/market-ways.mjs'],
  rules: ['sim/', 'trade/'],
  land: ['world/', '../planning/'],
  models: ['raise.mjs', '../buildings/'],
  picture: [
    'view/',
    'life/',
    'world/scape.mjs',
    'world/paving.mjs',
    'world/things.mjs',
    'world/bake.mjs',
    'world/far.mjs', // the drawings of the places
    ...[
      'gpu',
      'fx-gl',
      'orbit-shaders',
      'cluster',
      'ground-gl',
      'relief',
      'camera',
      'light',
      'gpu-worker',
      'glsl',
      'town-data',
      'debris',
    ].map(f => `../buildings/${f}.mjs`),
  ],
  ui: ['page/', 'trade/panel.mjs', 'trade/offer-panel.mjs', 'trade/web-panel.mjs'],
  pack: [
    'kits/',
    // what the game plays with already
    ...[
      'index',
      'goods',
      'land',
      'trades',
      'kits',
      'signs',
      'surfaces',
      'jobs',
      'timelines',
      'scenarios',
      'gazettes',
    ].map(f => `packs/base-1904/${f}.mjs`),
    'packs/base-1904/paper/',
    'packs/base-1904/regions/',
    'world/region.mjs',
    'world/roads.mjs', // the region
    'trade/letters.mjs',
    'trade/replies.mjs',
    'trade/clauses.mjs',
    'trade/garside.mjs',
    'trade/gazette.mjs',
    'trade/press/',
    'trade/voices.mjs', // what people write
  ],
  mod: ['mods/'],
  trial: ['packs/'],
  hosts: [
    'page/serve.mjs',
    'page/prepare.mjs',
    'page/start/stay.mjs',
    'page/start/rounds.mjs',
    'page/start/link.mjs',
    'page/start/keep.mjs',
    'page/start/away.mjs',
    'page/start/shelf.mjs',
    'page/start/packs.mjs',
    'world/stamp.mjs',
  ],
  tools: [
    'tools/',
    'fake.mjs',
    'gpu.mjs',
    'page/drive.mjs',
    'page/measure.mjs',
    'life/rig.mjs',
    'view/dry.mjs',
    'view/film.mjs',
    'view/try.mjs',
    'view/try-page.mjs',
    'kits/look-page.mjs',
    'sim/players.mjs',
    'sim/probes/',
    'trade/stand-in.mjs',
    'trade/sweep.mjs',
    'world/route.mjs',
    'world/people.mjs',
    '../buildings/trace.mjs',
    '../buildings/image.mjs',
  ],
};
const TOOL = /(^|\/)(test(-[\w-]+)?|look(-[\w-]+)?|check(-[\w-]+)?|[\w-]+-check)\.mjs$/; // wherever they lie
const PLACE = new Map(Object.entries(PARTS).flatMap(([part, L]) => L.map(p => [p, part])));
export const partOf = name => {
  if (PLACE.has(name)) return PLACE.get(name);
  if (TOOL.test(name)) return 'tools';
  for (let d = name; d.includes('/');) {
    d = d.slice(0, d.lastIndexOf('/', d.length - 2) + 1);
    if (PLACE.has(d)) return PLACE.get(d);
  }
  return null;
};

// ---- What imports what
export function imports(repo) {
  const proto = path.join(repo, 'experiments', 'prototype');
  const name = f => path.relative(proto, f).replaceAll('\\', '/');
  const files = filesOf(repo).filter(f => !f.endsWith('.css'));
  const L = [];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const to = [
      ...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\(\s*)['"](\.{1,2}\/[^'"`$]+?\.m?js)['"]/g),
    ].map(m => name(path.resolve(path.dirname(f), m[1])));
    for (const t of new Set(to)) L.push([name(f), t]);
  }
  return { files: files.map(name), pairs: L };
}

if (path.resolve(process.argv[1] || '') === import.meta.filename) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--in');
  const { files, pairs } = imports(
    path.resolve(at < 0 ? path.join(import.meta.dirname, '..', '..', '..') : args[at + 1]),
  );
  const what = args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
  const breaks = pairs.filter(
    ([a, b]) => partOf(a) && partOf(b) && partOf(a) !== partOf(b) && !MAY[partOf(a)].includes(partOf(b)),
  );
  const listed = new Map(EXCEPTIONS.flatMap(({ why, of }) => of.map(p => [p, why])));
  const bad = [];
  for (const f of files) if (!partOf(f)) bad.push(`${f} belongs to no part: give it one in tools/parts.mjs`);
  for (const [a, b] of breaks)
    if (!listed.has(`${a} > ${b}`)) bad.push(`${a} (${partOf(a)}) may not import ${b} (${partOf(b)})`);
  // contracts/ holds types and nothing that runs, and one mod doesn't reach into another
  for (const f of files) if (f.startsWith('contracts/')) bad.push(`${f} runs: contracts/ is for .d.ts files alone`);
  const folder = f => f.split('/').slice(0, 2).join('/');
  for (const [a, b] of pairs)
    if (partOf(a) === 'mod' && partOf(b) === 'mod' && folder(a) !== folder(b))
      bad.push(`${a} imports another mod: ${b}`);
  // Whoever starts the rules or asks for the room of a kit has to have a pack loaded, or there is nothing to play with.
  // The page's own entrance is page/index.html, and its workers that draw paper ask for nothing
  {
    const next = Map.groupBy ? Map.groupBy(pairs, p => p[0]) : new Map(),
      asked = new Set(pairs.map(p => p[1])),
      PAPER = ['page/paper/worker.mjs', 'page/paper/survey-work.mjs'];
    for (const f of files) {
      if (asked.has(f) || partOf(f) === 'trial' || PAPER.includes(f)) continue;
      const seen = new Set(),
        queue = [f];
      while (queue.length) {
        const x = queue.pop();
        if (seen.has(x)) continue;
        seen.add(x);
        queue.push(...(next.get(x) ?? []).map(p => p[1]));
      }
      if (seen.has('core/game.mjs') && !seen.has('packs/base-1904/index.mjs') && f !== 'page/main.mjs')
        bad.push(`${f} plays without a pack: it has to import packs/base-1904/index.mjs, or something that does`);
    }
  }
  const now = new Set(breaks.map(p => p.join(' > ')));
  for (const p of listed.keys())
    if (!now.has(p)) bad.push(`${p}: this exception isn't needed any more. Take it out of tools/parts-exceptions.mjs`);
  if (what === 'list')
    for (const part in PARTS) console.log(`${part}: ${files.filter(f => partOf(f) === part).join(' ')}\n`);
  if (what === 'knots') {
    const K = {};
    for (const [a, b] of breaks) (K[`${partOf(a)} > ${partOf(b)}`] ||= []).push(`${a} > ${b}`);
    for (const [k, L] of Object.entries(K).sort((a, b) => b[1].length - a[1].length))
      console.log(`${k}: ${L.length}\n  ${L.join('\n  ')}`);
    const past = pairs.filter(([a, b]) => partOf(a) === 'trial' && partOf(b) !== 'trial').map(p => p.join(' > '));
    console.log(`what the base pack still takes past the public door: ${past.length}\n  ${past.join('\n  ')}`);
  }
  for (const b of bad) console.log(b);
  console.log(
    `${files.length} files in ${Object.keys(PARTS).length} parts, ${pairs.length} imports, ${breaks.length} that break a rule, ${listed.size} exceptions: ${bad.length ? bad.length + ' wrong' : 'all good'}`,
  );
  process.exit(bad.length ? 1 : 0);
}
