// Reads packs from their folders, as a host with Node will. In a browser without a server the same is done from a list
// of files that is made when the demo is put together.
//   read(folder) -> what load() in core/packs.mjs takes
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SHAPES } from '../../core/shapes.mjs';

// What gives another result from one machine to the next, or from one day to the next, and can't be put right by
// core/sums.mjs. Looked for in the files of a pack that rules run: acts, steps, events, and what they import
const RULES = ['acts', 'steps', 'events'];
const NEVER = [
  [/\*\*(?!\s*2\b)(?![/*])/, 'x ** y comes out differently on another machine. Write Math.pow(x, y)'],
  [/\bMath\.random\b/, 'Math.random gives another game each time. Ask game.chance(...)'],
  [/\b(new Date|Date\.now|performance\.now)\b/, 'the clock on the wall is not part of the game. Use world.t'],
  [
    /\.(toLocaleString|localeCompare)\b|\bIntl\./,
    'this depends on the language of the machine. Leave writing to words/',
  ],
];
export function unsafe(file, seen = new Set()) {
  if (seen.has(file)) return [];
  seen.add(file);
  const text = fs
    .readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const bad = text
    .split('\n')
    .flatMap((l, i) => NEVER.filter(([re]) => re.test(l)).map(([, why]) => [file, i + 1, why]));
  for (const m of text.matchAll(/from\s*['"](\.{1,2}\/[^'"]+)['"]/g))
    bad.push(...unsafe(path.resolve(path.dirname(file), m[1]), seen));
  return bad;
}

export async function read(dir, { trusted = false } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8')),
    scripts = {},
    words = {},
    bad = [];
  const load = async f => (await import(pathToFileURL(f).href)).default;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const [kind, end] = e.name.split('.'),
      at = path.join(dir, e.name);
    if (kind === 'words')
      for (const f of fs.readdirSync(at)) {
        const file = path.join(at, f);
        words[f.split('.')[0]] = f.endsWith('.json') ? JSON.parse(fs.readFileSync(file, 'utf8')) : await load(file);
      }
    else if (!(kind in SHAPES)) continue;
    else if (e.isDirectory())
      for (const f of fs.readdirSync(at)) {
        if (!f.endsWith('.mjs')) continue;
        if (RULES.includes(kind) && !trusted) bad.push(...unsafe(path.join(at, f)));
        scripts[`${kind}/${f.slice(0, -4)}`] = await load(path.join(at, f));
      }
    else if (end === 'mjs') scripts[kind] = await load(at);
  }
  return {
    manifest,
    scripts,
    words,
    code: Object.keys(scripts).length > 0,
    unsafe: bad.map(([f, line, why]) => `${path.relative(dir, f)}:${line}: ${why}`),
  };
}
