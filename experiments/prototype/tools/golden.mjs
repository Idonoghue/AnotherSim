// The fixed playthrough: is this still the same game, to the last bit?
//   node tools/golden.mjs record [parts]     write down what the game does now, for this kind of machine
//   node tools/golden.mjs check [parts]      do it again and compare. Exit 1 if anything differs, with the first lines
//   that do
//   node tools/golden.mjs parts              what there is
// Parts: maths economy player shapes things drawings shaders pictures. Left out: all but the pictures, which take the
// graphics card and have to be asked for by name.
//
// What is written down lies in golden/<system>-<processor>/ as plain lines: a name, then hashes, and beside them enough
// to find where two runs part.
// Each kind of machine keeps its own, because powers, logarithms and sines differ between them in the last digit, and
// after a month so does everything.
// Where there is nothing for this machine yet, check compares with another's and says so; it then fails only if `maths`
// agrees and something else does not.
// The words of the first player stand there as text (words.txt), so a changed letter can be read. Those of the others
// are hashes.
// The pictures themselves stay on this machine (out/golden/pictures); in the list are their hashes and the average
// colours of their tiles. See golden/pictures.mjs.
// The jobs run side by side in processes of their own, JOBS=<n> at a time. The pictures go through gpu.mjs. PLAYED=<a
// folder of saved games>: see cold-test.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PROTO, OUT, whilePlaying } from './golden/common.mjs';

const PLACES = ['marrable', 'holm', 'stennet', 'gant', 'cray', 'lowmere'];
// [name of the file, the script, its arguments]. The slow ones first, so that none of them is left for the end
const JOBS = {
  drawings: [...PLACES.map(p => [`drawing-${p}`, 'drawings', p]), ['drawing-far', 'drawings', 'far']],
  shapes: ['0', '1', '2', '3', '4', '5'].map(n => [`shapes-${n}`, 'shapes', n]),
  player: ['1', '2', '3'].map(s => [`player-${s}`, 'player', s]),
  economy: ['1', '2', '3'].map(s => [`economy-${s}`, 'economy', s]),
  things: [['things', 'things']],
  shaders: [['shaders', 'shaders']],
  maths: [['maths', 'maths']],
  pictures: [['pictures', 'pictures']],
};
const [what, ...asked] = process.argv.slice(2);
const parts = asked.length ? asked : Object.keys(JOBS).filter(k => k !== 'pictures');
if (!['record', 'check'].includes(what) || parts.some(p => !JOBS[p])) {
  console.log(`node tools/golden.mjs record|check [${Object.keys(JOBS).join(' ')}]`);
  process.exit(what === 'parts' ? 0 : 2);
}

const MACHINE = `${process.platform}-${process.arch}`;
const ALL = path.join(PROTO, 'golden');
const HOME = path.join(ALL, MACHINE);
const NOW = path.join(OUT, 'golden', 'now');
fs.mkdirSync(NOW, { recursive: true });
const others = fs.existsSync(ALL) ? fs.readdirSync(ALL).filter(d => d !== MACHINE) : [];
const lines = f =>
  fs
    .readFileSync(f, 'utf8')
    .split(/\r?\n/)
    .filter(l => l && !l.startsWith('# '));

// ---- Doing it
const run = (name, script, args) =>
  new Promise(done => {
    const job = [path.join(import.meta.dirname, 'golden', script + '.mjs'), ...args];
    const gpu = script === 'pictures';
    if (gpu) {
      job.push(what);
      whilePlaying();
    }
    const t = Date.now();
    const p = spawn(process.execPath, gpu ? [path.join(PROTO, 'gpu.mjs'), process.execPath, ...job] : job, {
      cwd: PROTO,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const text = [];
    let err = '';
    p.stdout.on('data', d => text.push(d));
    p.stderr.on('data', d => {
      err = (err + d).slice(-3000);
    });
    p.on('close', code => {
      fs.writeFileSync(path.join(NOW, name + '.txt'), Buffer.concat(text));
      done({ name, code, err, s: Math.round((Date.now() - t) / 1000) });
    });
  });
const MANY =
  +process.env.JOBS || Math.max(1, Math.min(4, os.availableParallelism() >> 1, Math.floor(os.freemem() / 1e9)));
const queue = Object.keys(JOBS)
  .filter(k => parts.includes(k) && k !== 'pictures')
  .flatMap(k => JOBS[k]);
const results = [];
// The region has to be there before several ask for it
if (queue.length) {
  const { load } = await import('../world/make.mjs');
  for (const seed of [1, 2, 3]) await load(seed);
}
await Promise.all(
  Array.from({ length: MANY }, async () => {
    while (queue.length) {
      const [name, script, ...args] = queue.shift();
      results.push(await run(name, script, args));
    }
  }),
);
if (parts.includes('pictures')) await (await import('./golden/drawn.mjs')).drawn();
if (parts.includes('pictures'))
  for (const [name, script, ...args] of JOBS.pictures) results.push(await run(name, script, args));

// ---- Writing it down, or comparing
let bad = 0;
let mathsAgree = true;
results.sort((a, b) => (b.name === 'maths') - (a.name === 'maths') || a.name.localeCompare(b.name));
const compare = (old, now) => {
  // the first lines that differ, by name where there is one
  const out = [];
  let n = 0;
  for (let i = 0; i < Math.max(old.length, now.length); i++) {
    if (old[i] === now[i]) continue;
    n++;
    if (out.length < 6)
      out.push(
        `    line ${i + 1}\n      was ${(old[i] ?? '(nothing)').slice(0, 300)}\n      now ${(now[i] ?? '(nothing)').slice(0, 300)}`,
      );
  }
  return { n, out };
};
// Of a view: equal if every pixel is. One that differs between two runs of the same code (`unsteady`) may, as long as
// no tile of it has another colour.
// So may the views from afar: they come out in more than one way, a few pixels in a hundred apart, by the order in
// which the country arrives (SPEED-REPORT.md)
const NEAR = 3;
const AFAR = /-1\.4px-/;
const comparePictures = (old, now) => {
  const cut = l => {
    const m = l.match(/^view (\S+) (\S+) \| (.*?) \| (.*)$/);
    return m ? { name: m[1], hash: m[2], how: m[3], tiles: m[4].split(' ') } : null;
  };
  const rest = L => L.filter(l => !cut(l));
  const d = compare(rest(old), rest(now));
  const was = new Map(
    old
      .map(cut)
      .filter(Boolean)
      .map(v => [v.name, v]),
  );
  const is = new Map(
    now
      .map(cut)
      .filter(Boolean)
      .map(v => [v.name, v]),
  );
  const steps = (a, b) =>
    Math.max(...[0, 2, 4].map(i => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))));
  d.said = [];
  for (const name of new Set([...was.keys(), ...is.keys()])) {
    const [a, b] = [was.get(name), is.get(name)];
    if (a && b && a.hash === b.hash) continue;
    const far = a && b ? Math.max(...a.tiles.map((t, i) => steps(t, b.tiles[i]))) : 255;
    if ((a?.how.startsWith('unsteady') || (a && AFAR.test(name))) && far <= NEAR) {
      d.said.push(
        `    ${name} is one that doesn't always come out the same${a.how === 'steady' ? '' : ` (${a.how.slice(9)})`}; now it ${b.how}`,
      );
      continue;
    }
    d.n++;
    d.out.push(`    ${name}: ${!a ? 'new' : !b ? 'gone' : `${b.how}; the tile that changed most, by ${far} of 255`}`);
  }
  return d;
};
for (const { name, code, err, s } of results) {
  const now = path.join(NOW, name + '.txt');
  if (code !== 0) {
    bad++;
    console.log(`${name}: did not run (exit ${code})\n${err.trim()}`);
    continue;
  }
  const words = path.join(OUT, 'golden', 'now', 'words.txt');
  const files =
    name === 'player-1'
      ? [
          [name, now],
          ['words', words],
        ]
      : [[name, now]];
  for (const [n, f] of files) {
    if (what === 'record') {
      fs.mkdirSync(HOME, { recursive: true });
      fs.copyFileSync(f, path.join(HOME, n + '.txt'));
      console.log(`${n}: written down, ${lines(f).length} lines, ${s} s`);
      continue;
    }
    const own = path.join(HOME, n + '.txt');
    const other = fs.existsSync(own) ? null : others.find(d => fs.existsSync(path.join(ALL, d, n + '.txt')));
    if (!fs.existsSync(own) && !other) {
      bad++;
      console.log(`${n}: nothing was ever written down. Record it first`);
      continue;
    }
    const old = other ? path.join(ALL, other, n + '.txt') : own;
    const d = (n === 'pictures' ? comparePictures : compare)(lines(old), lines(f));
    const card = [old, f].map(x =>
      fs
        .readFileSync(x, 'utf8')
        .match(/^# taken with (.*)/m)?.[1]
        .trim(),
    );
    if (card[0] !== card[1]) console.log(`${n}: written down with ${card[0]}, now with ${card[1]}`);
    if (d.said?.length) console.log(d.said.join('\n'));
    if (!d.n) {
      console.log(`${n}: the same${other ? `, as on ${other}` : ''} (${lines(f).length} lines, ${s} s)`);
      continue;
    }
    if (n === 'maths' && other) mathsAgree = false;
    const excused = other && !mathsAgree;
    if (!excused) bad++;
    console.log(
      `${n}: ${excused ? `not as on ${other}, which does its sums differently` : 'DIFFERENT'}, ${d.n} of ${lines(f).length} lines (${s} s)\n${d.out.join('\n')}`,
    );
  }
}
console.log(
  bad ? `${bad} of it differs or did not run` : what === 'record' ? `written down for ${MACHINE}` : 'the same game',
);
process.exit(bad ? 1 : 0);
