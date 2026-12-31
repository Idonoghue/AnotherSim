// Tests an unpacked copy as somebody would find it: one line each here, the rest in the log folder. Mac, Linux and
// Windows.
//   node cold-test.mjs <unpacked prototype folder> <log folder> quick|browser [only these names ...]
// The quick ones go side by side, JOBS=<n> at a time (else half the processors, and no more than memory allows). Some
// of them also
// time what they do, so one that fails in company is run again by itself, and that run counts.
// Those that take the graphics card go one after another.
// GPU=<path to another checkout's gpu.mjs> shares that one's lock, when several checkouts are at work.
// PLAYED=<a folder of saved games> waits, before each test that takes the graphics card, while a file in it is younger
// than ten minutes:
// somebody is playing on this machine. Only the time of the files is looked at.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const [from, to, kind, ...only] = process.argv.slice(2);
if (!from || !to || !['quick', 'browser'].includes(kind)) {
  console.error('node cold-test.mjs <unpacked prototype folder> <log folder> quick|browser [names]');
  process.exit(2);
}
const TOOLS = import.meta.dirname;
// the lock is the one of the folder these tools are in, so that everybody shares it
const GPU = path.resolve(process.env.GPU || path.join(TOOLS, '..', 'gpu.mjs'));
const COLD = path.resolve(from);
const LOG = path.resolve(to);
fs.mkdirSync(LOG, { recursive: true });

const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const youngest = dir => {
  let t = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true, recursive: true }))
      if (e.isFile()) t = Math.max(t, fs.statSync(path.join(e.parentPath, e.name)).mtimeMs);
  } catch {} // no such folder: nobody has played yet
  return t;
};
const whilePlaying = () => {
  if (!process.env.PLAYED) return;
  for (let told = 0; Date.now() - youngest(process.env.PLAYED) < 600000; nap(20000))
    if (!told++) console.log('somebody is playing: waiting');
};

let bad = 0;
const wanted = name => !only.length || only.includes(name);
const one = async (name, args, crowd) => {
  if (!wanted(name)) return;
  if (args[0] === GPU) whilePlaying();
  const file = path.join(LOG, name + '.log');
  const out = fs.openSync(file, 'w');
  const t = Date.now();
  const code = await new Promise(done => {
    const p = spawn(process.execPath, args, { cwd: COLD, stdio: ['ignore', out, out], windowsHide: true });
    p.on('error', e => done(e.message));
    p.on('exit', (c, signal) => done(c ?? signal));
  });
  fs.closeSync(out);
  const last =
    fs
      .readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter(l => l.trim())
      .at(-1) || '';
  const again = code !== 0 && crowd;
  if (again) crowd.push([name, args]);
  else if (code !== 0) bad++;
  console.log(
    `${name}: exit ${code} | ${Math.round((Date.now() - t) / 1000)} s | ${last.slice(0, 200)}${again ? ' (once more, alone, at the end)' : ''}`,
  );
};
const MANY =
  +process.env.JOBS || Math.max(1, Math.min(4, os.availableParallelism() >> 1, Math.floor(os.freemem() / 1e9)));
const together = async list => {
  const left = [...list];
  const crowd = [];
  await Promise.all(
    Array.from({ length: MANY }, async () => {
      while (left.length) {
        const [name, ...args] = left.shift();
        await one(name, args, crowd);
      }
    }),
  );
  for (const [name, args] of crowd) await one(name, args);
};

if (kind === 'quick') {
  await one('ready', [path.join(TOOLS, 'ready-check.mjs'), COLD]);
  // The layout, the parts and the types. The tools are this folder's, for Prettier isn't in an unpacked copy
  const REPO = path.join(COLD, '..', '..');
  await one('format', [path.join(TOOLS, 'format.mjs'), '--check', '--in', REPO]);
  await one('parts', [path.join(TOOLS, 'parts.mjs'), '--in', REPO]);
  await one('types', [path.join(TOOLS, 'types.mjs'), '--in', REPO]);
  // By itself: it leaves the region the others read in out/
  await one('region', [
    '--input-type=module',
    '-e',
    "const { load } = await import('./world/make.mjs'); console.log(Object.keys((await load(1)).plots).length, 'plots')",
  ]);
  await together([
    ['keep', 'view/test-keep.mjs'], // the longest, so first. It is about the picture, but it is all sums
    ['world', 'world/test.mjs', '1'],
    ...['1', '2', '3'].map(s => [`sim-${s}`, 'sim/check.mjs', s]),
    ...['1', '2', '3'].map(s => [`builders-${s}`, 'sim/builders-check.mjs', s]),
    ['extend', 'world/test-extend.mjs'],
    ['trade', 'trade/check.mjs'],
    ['join', 'life/check-join.mjs'],
    ['flat', 'kits/flat-check.mjs'],
    ['packs', 'tools/packs-check.mjs'],
    ...[
      'cider',
      'walks',
      'skelder-1930',
      'tar-roads',
      'great-break',
      'pottery',
      'vicar',
      'concrete',
      'carts',
      'saddler',
      'no-railway',
    ].map(m => [`mod-${m}`, 'tools/mod.mjs', 'check', `mods/${m}`]),
  ]);
} else {
  const page = (name, ...args) => one(name, [GPU, process.execPath, ...args]);
  for (const t of [
    'start',
    'play',
    'act',
    'days',
    'letters',
    'build',
    'layers',
    'figures',
    'paper',
    'ways',
    'panels',
    'hard',
    'works',
    'travel',
    'years',
  ])
    await page(t, `page/test-${t}.mjs`);
  // needs no browser, but the drawings the tests above have made
  await one('absent', ['view/test-absent.mjs', 'runs=4']);
  await page('standing', 'view/test-standing.mjs');
  await page('jumps', 'view/test-jumps.mjs', 'most=9');
  for (const t of ['build', 'life', 'works']) await page(`life-${t}`, `life/test-${t}.mjs`);
}
console.log(bad ? `${bad} did not pass` : 'all passed');
process.exit(bad ? 1 : 0);
