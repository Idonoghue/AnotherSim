// The mods there are, for the server, in Node only. A mod is a folder in mods/ (--mods <folder> for another), and the
// page reads it (packs.mjs). What lies there is only listed here, and no line of it is run.
//   list() -> { base, mods, on }     base and each of the mods: { name, dir, files }, and of a mod the text of its
//                                    pack.json. dir: where the page gets its files
//   choose([name, ...])              which are switched on, in their order. Kept beside the saved games
//   file('cider/pack.json') -> { text, type } or null
import fs from 'node:fs';
import path from 'node:path';

const slash = f => f.replaceAll('\\', '/');
const filesIn = dir =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile() && !/\.md$|^\./.test(e.name))
    .map(e => slash(path.relative(dir, path.join(e.parentPath, e.name))))
    .sort();
// A mod writes Math.exp as always, and gets the game's: core/math.mjs. In its first line, so that the others keep their
// numbers
const SAME = "import { MATH as Math } from '/experiments/prototype/core/math.mjs'; ";
const TYPE = { '.json': 'application/json', '.mjs': 'text/javascript; charset=utf-8' };

export function shelf({ base, mods, saves }) {
  const NOTE = path.join(saves, 'mods', 'on.json'),
    folders = () => {
      try {
        return fs
          .readdirSync(mods, { withFileTypes: true })
          .filter(e => (e.isDirectory() || e.isSymbolicLink()) && !e.name.startsWith('.'))
          .map(e => e.name)
          .filter(n => fs.existsSync(path.join(mods, n, 'pack.json')))
          .sort();
      } catch {
        return [];
      }
    },
    chosen = () => {
      try {
        const L = JSON.parse(fs.readFileSync(NOTE, 'utf8'));
        return Array.isArray(L) ? L.filter(n => typeof n === 'string') : [];
      } catch {
        return [];
      }
    };
  return {
    list() {
      const there = folders();
      return {
        base: { name: path.basename(base), dir: '/experiments/prototype/packs/base-1904/', files: filesIn(base) },
        mods: there.map(name => ({
          name,
          dir: `/mods/${name}/`,
          files: filesIn(path.join(mods, name)),
          text: fs.readFileSync(path.join(mods, name, 'pack.json'), 'utf8'),
        })),
        on: chosen().filter(n => there.includes(n)),
      };
    },
    choose(L) {
      const there = folders(),
        on = [...new Set(L)].filter(n => there.includes(n));
      fs.mkdirSync(path.dirname(NOTE), { recursive: true });
      fs.writeFileSync(NOTE, JSON.stringify(on));
      return on;
    },
    file(name) {
      const f = path.resolve(mods, name),
        type = TYPE[path.extname(f)];
      if (!type || !f.startsWith(path.resolve(mods) + path.sep) || !fs.existsSync(f)) return null;
      const text = fs.readFileSync(f, 'utf8');
      return { type, text: type === TYPE['.mjs'] ? SAME + text : text };
    },
  };
}
