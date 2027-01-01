// Does everything that decides what the world is do its sums with core/sums.mjs, which come out the same on every
// machine? JavaScript leaves the last digit of exp, log, sin, powers and their like to whoever built the browser or
// Node, and a month later two machines play two different games.
//   node tools/sums.mjs           say where that isn't so. Exit 1 if there is anything
//   --in <folder>                 another copy of the repository (its top folder) in place of this one
// Looked at: every file of the parts in ALL (tools/parts.mjs), the makers of the drawings that the golden record holds,
// and whatever any of them imports. The rest of the picture, the page and the tools may use Math as they like: nothing
// goes back from them into the game.
import { POWER } from '../core/read.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { imports, partOf } from './parts.mjs';

const ALL = ['shared', 'core', 'rules', 'land', 'models', 'pack'];
const MAKERS = [
  'world/bake.mjs',
  'world/far.mjs',
  'world/scape.mjs',
  'world/things.mjs',
  'view/distant.mjs',
  'life/building.mjs',
  'life/models.mjs',
  '../buildings/gpu-worker.mjs',
];
const ITSELF = ['core/sums.mjs', 'core/read.mjs']; // and who looks for them in a mod
const NAMES = 'exp|expm1|log|log1p|log2|log10|a?sinh?|a?cosh?|a?tanh?|atan2|hypot|cbrt|pow';
// [what to look for, what it is, what it should be]. core/read.mjs looks for the first in the rules of a mod as well
const WRONG = [
  [new RegExp(`\\bMath\\.(${NAMES})\\b`), m => m[0], m => `${m[1]} from core/sums.mjs`],
  [POWER, () => 'x ** y', () => 'pow(x, y) from core/sums.mjs. Only x ** 2 is the same everywhere'],
  [/\bMath\s*\[|=\s*Math\b(?!\s*\.)/, () => 'Math taken apart', () => 'each sum by its name, so that it can be found'],
];
// The code without its comments, line for line
export const bare = text =>
  text.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

if (path.resolve(process.argv[1] || '') === import.meta.filename) {
  const at = process.argv.indexOf('--in'),
    repo = path.resolve(at < 0 ? path.join(import.meta.dirname, '..', '..', '..') : process.argv[at + 1]),
    { files, pairs } = imports(repo),
    next = new Map();
  for (const [a, b] of pairs) next.set(a, [...(next.get(a) ?? []), b]);
  const seen = new Set(),
    queue = [...files.filter(f => ALL.includes(partOf(f))), ...MAKERS];
  while (queue.length) {
    const f = queue.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    queue.push(...(next.get(f) ?? []));
  }
  let n = 0;
  for (const f of [...seen].sort()) {
    if (ITSELF.includes(f)) continue;
    for (const [i, l] of bare(fs.readFileSync(path.join(repo, 'experiments', 'prototype', f), 'utf8'))
      .split('\n')
      .entries())
      for (const [re, what, by] of WRONG) {
        const m = l.match(re);
        if (!m) continue;
        n++;
        console.log(`${f}:${i + 1}: ${what(m)} differs from machine to machine. Take ${by(m)}`);
      }
  }
  console.log(`${seen.size} files that decide what the world is: ${n ? `${n} wrong` : 'the same sums everywhere'}`);
  process.exit(n ? 1 : 0);
}
