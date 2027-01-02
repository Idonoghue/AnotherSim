// Reads a pack from its folder (contracts/pack.d.ts says how one is laid out), for whoever can get at the files:
// the page by way of its server, the tools from the disk. Both read by this, so what is wrong with a pack is wrong in
// both.
//   read(folder, { trusted, bare }) -> what load() in core/packs.mjs takes. What can't be read is in `faults`, and
//   doesn't
//                                stop the rest
//   folder: { name, dir, url?, files: ['pack.json', 'drawings/press.mjs', ...], text(file), module(file) }
//           name: what the folder is called. dir: how it is spoken of in a fault. url: where workers find it. text and
//           module may take their time
//   unsafe(file, text)        what in a file of rules, and in what it imports, would come out otherwise elsewhere
// trusted: the base game itself, which imports the code of the game and is looked over by tools/sums.mjs.
// bare: for a game without a picture. No drawing is loaded, and load() is told only that they are there.
import { KINDS, DATA, meant } from './shapes.mjs';

// Whatever gives another result from one machine to the next, or from one day to the next, and can't be put right by
// core/sums.mjs. Looked for in the files of a pack that rules run: acts, steps, events, departments, and what
// they import
const RULES = ['acts', 'steps', 'events', 'departments'];
export const POWER = /\*\*(?!\s*2(?![\w.]))(?![/*])/;
/** @type {[RegExp, string, string][]} */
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
// 'events/a.mjs' and '../lib/b.mjs' -> 'lib/b.mjs'
const beside = (file, to) => {
  const at = file.split('/').slice(0, -1);
  for (const k of to.split('/'))
    if (k === '..') at.pop();
    else if (k !== '.') at.push(k);
  return at.join('/');
};
/* * @param {string} file @param {(file: string) => any} text null for a file that isn't there @returns
 * {Promise<any[]>} */
export async function unsafe(file, text, seen = new Set()) {
  if (seen.has(file)) return [];
  seen.add(file);
  const whole = await text(file);
  if (whole == null) return [];
  const bare = whole.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const bad = bare
    .split('\n')
    .flatMap((l, i) =>
      NEVER.filter(([re]) => re.test(l)).map(([, found, want]) => ({ path: file, line: i + 1, found, want })),
    );
  for (const m of bare.matchAll(/from\s*['"](\.{1,2}\/[^'"]+)['"]/g))
    bad.push(...(await unsafe(beside(file, m[1]), text, seen)));
  return bad;
}

const UNDRAWN = () => {
  throw Error('this pack was read without its drawings');
};
export async function read(folder, { trusted = false, bare = false } = {}) {
  const { name, files } = folder,
    scripts = {},
    words = {},
    faults = [],
    notes = [],
    wrong = (file, found, want, help = '', at = '') => faults.push({ file, at, found, want, help }),
    text = async f => (files.includes(f) ? folder.text(f) : null);
  let whole = '',
    manifest = { id: name, name, version: '0.0.0' };
  const json = (file, s) => {
    try {
      return JSON.parse(s);
    } catch (e) {
      const at = +(e.message.match(/position (\d+)/)?.[1] ?? 0),
        lines = s.slice(0, at).split('\n');
      wrong(
        file,
        `at line ${lines.length}: ${e.message}`,
        'JSON',
        'Look for a comma too many or too few just before it, and for quotes',
      );
      return null;
    }
  };
  if (!files.includes('pack.json'))
    wrong(
      'pack.json',
      'no such file',
      'a file with "id", "name", "version" and "needs"',
      `Is ${folder.dir} the folder of a mod?`,
    );
  else {
    whole = await folder.text('pack.json');
    manifest = json('pack.json', whole) || manifest;
    if (manifest.id !== name && !trusted)
      wrong('pack.json', `"${manifest.id}"`, `the name of the folder, "${name}"`, '', 'id');
  }
  // Everything else, by its folder
  const load = async file => {
    try {
      const m = await folder.module(file);
      if (m.default !== undefined) return m.default;
      wrong(
        file,
        `no default export${Object.keys(m).length ? `, but ${Object.keys(m).join(', ')}` : ''}`,
        'export default { ... }',
      );
    } catch (e) {
      const line = String(e.stack).match(new RegExp(`${file.split('/').at(-1)}:(\\d+)`))?.[1];
      wrong(
        file,
        `${line ? `at line ${line}: ` : ''}${e.message}`,
        'a file that loads',
        /Cannot find|Failed to fetch/.test(e.message)
          ? 'A mod imports only its own files. What it needs of the game is handed to it'
          : '',
      );
    }
  };
  /** @type {Map<string, string[] | null>} */
  const top = new Map(); // what lies in the folder itself: a file, or a folder with its files
  for (const f of [...files].sort()) {
    const i = f.indexOf('/');
    if (i < 0) top.set(f, null);
    else top.set(f.slice(0, i), [...(top.get(f.slice(0, i)) ?? []), f.slice(i + 1)]);
  }
  for (const [entry, inside] of top) {
    const [kind, end] = entry.split('.'),
      own = (inside ?? []).filter(f => !f.includes('/'));
    if (kind === 'words' && inside)
      for (const f of own) {
        const file = `words/${f}`,
          got = f.endsWith('.json') ? json(file, await folder.text(file)) : await load(file);
        if (got) words[f.split('.')[0]] = got;
        for (const k in got || {})
          if (!['say', 'names', 'voices', 'formats', 'facts'].includes(k))
            wrong(file, `a part "${k}"`, 'one of say, names, voices', meant(k, ['say', 'names', 'voices']), k);
      }
    else if (kind === 'portraits' && inside) {
      // Pictures of people, and one list of them
      const file = 'portraits/list.json',
        list = own.includes('list.json') && json(file, await folder.text(file));
      if (list) manifest = { ...manifest, portraits: { ...manifest.portraits, ...list } };
      else
        wrong(
          file,
          'no list that can be read',
          'who is in which picture: { "a1": { "sex": "woman", "age": 40, "file": "a1.webp" } }',
        );
      for (const [id, f] of Object.entries(list || {}))
        for (const k of ['file', 'halftone'])
          if (typeof f?.[k] === 'string' && !own.includes(f[k]))
            wrong(file, `"${f[k]}"`, 'a file beside it', '', `${id}.${k}`);
    } else if (inside && KINDS.includes(kind))
      for (const f of own) {
        const file = `${kind}/${f}`;
        if (!f.endsWith('.mjs')) {
          wrong(
            file,
            'a file that is not .mjs',
            DATA.includes(kind) ? `"${kind}" in pack.json` : `${f.split('.')[0]}.mjs`,
          );
          continue;
        }
        if (RULES.includes(kind) && !trusted)
          for (const q of await unsafe(file, text)) wrong(q.path, `${q.found} in line ${q.line}`, q.want);
        const got = bare && kind === 'drawings' ? UNDRAWN : await load(file);
        if (got !== undefined) scripts[file.slice(0, -4)] = got;
      }
    // Of the base game's one file it is known that it has one for every kit (tools/cards-check.mjs)
    else if (bare && trusted && entry === 'drawings.mjs') scripts.drawings = null;
    else if (KINDS.includes(kind) && end === 'mjs') scripts[kind] = (await load(entry)) ?? {};
    else if (inside || end === 'json') {
      const near = entry !== 'pack.json' && meant(kind, [...KINDS, 'words']);
      if (near && /^Did/.test(near))
        wrong(
          entry + (inside ? '/' : ''),
          'a name the game does not know',
          `one of ${KINDS.join('/, ')}/, words/`,
          near,
        );
      else if (entry !== 'pack.json') notes.push(`${entry} is not read by the game, only by your own files`);
    }
  }
  if (scripts.drawings === null)
    scripts.drawings = Object.fromEntries(Object.keys(scripts.kits ?? {}).map(k => [k, UNDRAWN]));
  return {
    manifest,
    scripts,
    words,
    faults,
    notes,
    text: whole,
    dir: folder.dir,
    ...(folder.url ? { url: folder.url } : {}),
    code: Object.keys(scripts).length > 0,
  };
}
