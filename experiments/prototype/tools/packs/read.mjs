// Reads packs from their folders, as a host with Node will. In a browser without a server the same is done from a list
// of files that is made when the demo is put together.
//   read(folder) -> what load() in core/packs.mjs takes. What can't be read is in `faults` and doesn't stop the rest
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { KINDS, DATA, meant } from '../../core/shapes.mjs';
import { POWER } from '../sums.mjs';

const slash = f => f.replaceAll('\\', '/');
// What gives another result from one machine to the next, or from one day to the next, and can't be put right by
// core/sums.mjs. Looked for in the files of a pack that rules run: acts, steps, events, and what they import
const RULES = ['acts', 'steps', 'events'];
const NEVER = [
  [POWER, 'x ** y', 'Math.pow(x, y), for ** differs from machine to machine'],
  [/\bMath\.random\b/, 'Math.random', 'game.chance(...), so that a game can be played again'],
  [/\b(new Date|Date\.now|performance\.now)\b/, 'the clock on the wall', 'world.t, game.year or game.month'],
  [
    /\.(toLocaleString|localeCompare)\b|\bIntl\./,
    'what depends on the language of the machine',
    'a format in words/, or a < b',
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
    .flatMap((l, i) =>
      NEVER.filter(([re]) => re.test(l)).map(([, found, want]) => ({ path: file, line: i + 1, found, want })),
    );
  for (const m of text.matchAll(/from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const to = path.resolve(path.dirname(file), m[1]);
    if (fs.existsSync(to)) bad.push(...unsafe(to, seen));
  }
  return bad;
}

export async function read(dir, { trusted = false } = {}) {
  const full = path.resolve(dir),
    name = path.basename(full),
    scripts = {},
    words = {},
    faults = [],
    notes = [];
  const wrong = (file, found, want, help = '', at = '') => faults.push({ file, at, found, want, help });
  // pack.json
  let text = '',
    manifest = { id: name, name, version: '0.0.0' };
  const json = (file, whole) => {
    try {
      return JSON.parse(whole);
    } catch (e) {
      const at = +(e.message.match(/position (\d+)/)?.[1] ?? 0),
        lines = whole.slice(0, at).split('\n');
      wrong(
        file,
        `at line ${lines.length}: ${e.message}`,
        'JSON',
        'Look for a comma too many or too few just before it, and for quotes',
      );
      return null;
    }
  };
  if (!fs.existsSync(path.join(full, 'pack.json')))
    wrong(
      'pack.json',
      'no such file',
      'a file with "id", "name", "version" and "needs"',
      `Is ${slash(dir)} the folder of a mod?`,
    );
  else {
    text = fs.readFileSync(path.join(full, 'pack.json'), 'utf8');
    manifest = json('pack.json', text) || manifest;
    if (manifest.id !== name && !trusted)
      wrong('pack.json', `"${manifest.id}"`, `the name of the folder, "${name}"`, '', 'id');
  }
  // Everything else, by its folder
  const load = async f => {
    const file = slash(path.relative(full, f));
    try {
      const m = await import(pathToFileURL(f).href);
      if (m.default !== undefined) return m.default;
      wrong(
        file,
        `no default export${Object.keys(m).length ? `, but ${Object.keys(m).join(', ')}` : ''}`,
        'export default { ... }',
      );
    } catch (e) {
      const line = String(e.stack).match(new RegExp(`${path.basename(f)}:(\\d+)`))?.[1];
      wrong(
        file,
        `${line ? `at line ${line}: ` : ''}${e.message}`,
        'a file that loads',
        /Cannot find/.test(e.message)
          ? 'A mod imports only its own files. What it needs of the game is handed to it'
          : '',
      );
    }
  };
  if (!fs.existsSync(full))
    return { manifest, scripts, words, faults, notes, text, files: [], dir: slash(dir), code: false };
  // How heavy it is, and what of it isn't rules: pictures, models, sounds
  const files = fs
    .readdirSync(full, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile() && !/\.md$/.test(e.name))
    .map(e => {
      const f = path.join(e.parentPath, e.name),
        whole = fs.readFileSync(f);
      return {
        name: slash(path.relative(full, f)),
        bytes: whole.length,
        packed: gzipSync(whole).length,
        rules: /\.(json|mjs)$/.test(e.name),
      };
    });
  for (const e of fs.readdirSync(full, { withFileTypes: true })) {
    const [kind, end] = e.name.split('.'),
      at = path.join(full, e.name);
    if (kind === 'words' && e.isDirectory())
      for (const f of fs.readdirSync(at)) {
        const file = path.join(at, f);
        const got = f.endsWith('.json') ? json(`words/${f}`, fs.readFileSync(file, 'utf8')) : await load(file);
        if (got) words[f.split('.')[0]] = got;
        for (const k in got || {})
          if (!['say', 'names', 'voices', 'formats', 'facts'].includes(k))
            wrong(`words/${f}`, `a part "${k}"`, 'one of say, names, voices', meant(k, ['say', 'names', 'voices']), k);
      }
    else if (e.isDirectory() && KINDS.includes(kind))
      for (const f of fs.readdirSync(at)) {
        if (!f.endsWith('.mjs')) {
          wrong(
            `${kind}/${f}`,
            'a file that is not .mjs',
            DATA.includes(kind) ? `"${kind}" in pack.json` : `${f.split('.')[0]}.mjs`,
          );
          continue;
        }
        if (RULES.includes(kind) && !trusted)
          for (const q of unsafe(path.join(at, f)))
            wrong(slash(path.relative(full, q.path)), `${q.found} in line ${q.line}`, q.want);
        const got = await load(path.join(at, f));
        if (got !== undefined) scripts[`${kind}/${f.slice(0, -4)}`] = got;
      }
    else if (KINDS.includes(kind) && end === 'mjs') scripts[kind] = (await load(at)) ?? {};
    else if (e.isDirectory() || end === 'json') {
      const near = e.name !== 'pack.json' && meant(kind, [...KINDS, 'words']);
      if (/^Did/.test(near || ''))
        wrong(
          e.name + (e.isDirectory() ? '/' : ''),
          'a name the game does not know',
          `one of ${KINDS.join('/, ')}/, words/`,
          near,
        );
      else if (e.name !== 'pack.json') notes.push(`${e.name} is not read by the game, only by your own files`);
    }
  }
  return {
    manifest,
    scripts,
    words,
    faults,
    notes,
    text,
    files,
    dir: slash(path.relative(process.cwd(), full)) || '.',
    code: Object.keys(scripts).length > 0,
  };
}
