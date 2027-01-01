// What the page plays with: the base game, read from its folder as any mod is (core/read.mjs), and put together by the
// same loader as in the tools (core/packs.mjs). A fault in it is a fault here as well, and then the game doesn't start.
//   await packs.open()      asks the server what there is, and loads it
//   packs.game              what is switched on, loaded: for core/save.mjs and kits/index.mjs
import { load } from '../../core/packs.mjs';
import { read } from '../../core/read.mjs';

const folder = ({ name, dir, files }) => ({
  name,
  dir: dir.replace(/^\/(experiments\/prototype\/)?|\/$/g, ''),
  files,
  text: async f => {
    const r = await fetch(dir + f);
    if (!r.ok) throw Error(`${dir + f}: ${await r.text()}`);
    return r.text();
  },
  module: f => import(dir + f),
});
const SCENARIO = '1904';

export const packs = {
  /** @type {any} */
  game: null,
  async open() {
    const r = await fetch('/packs');
    if (!r.ok) throw Error(await r.text());
    const { base } = await r.json(),
      game = load([await read(folder(base), { trusted: true })], { scenario: SCENARIO }),
      wrong = game.told.filter(q => q.kind === 'fault');
    if (wrong.length) throw Error(wrong.map(q => q.text).join('. '));
    packs.game = game;
  },
};
