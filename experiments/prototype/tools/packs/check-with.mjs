// For the checks that play with mods: the base pack and the mods by name, and a way to say what came of it. Import
// present.mjs before this and before anything of the game.
//   const { base, MODS, head, ok, end } = await tools('cider', 'pottery')
import path from 'node:path';
import { read } from './read.mjs';
const PROTO = path.join(import.meta.dirname, '..', '..');
export async function tools(...names) {
  const base = await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true }),
    /** @type {any} */
    MODS = {};
  for (const m of names) MODS[m] = await read(path.join(PROTO, 'mods', m));
  let bad = 0;
  return {
    base,
    MODS,
    head: s => console.log(`\n${s}`),
    ok(what, right, more = '') {
      if (!right) bad++;
      console.log(`  ${right ? 'ok   ' : 'WRONG'} ${what}${more ? `: ${more}` : ''}`);
    },
    end() {
      console.log(bad ? `\n${bad} WRONG` : '\nAll good');
      process.exit(bad ? 1 : 0);
    },
  };
}
