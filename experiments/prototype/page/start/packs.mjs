// What the page plays with: the base game, read from its folder as any mod is (core/read.mjs), and the mods that are
// switched on, put together by the same loader as in the tools (core/packs.mjs). A fault in the base game is told here
// as well, and then the game doesn't start. A mod with a fault is left out, and says why in the list on the start page.
//   await packs.open()        asks the server what there is, and loads what is switched on
//   await packs.choose(L)     switches on these mods, by their folders and in this order, and loads again
//   packs.begin(scenario)     plays this beginning from here on, by its name: what only holds in it is in packs.game.
//                             One that nobody knows is kept by its name, and plays as the first there is
//   packs.game                what is switched on, loaded: for core/save.mjs and kits/index.mjs
//   packs.all                 every mod there is, those that are on first and in their order:
//                             { folder, id, name, brings, code, example, on, played, wrong }. code: it has files that
//                             are run. example: one of ours, to look at. played: on, and without a fault. wrong:
//                             what is the matter with it
//   packs.nameOf('cider:press')      whose that is, by name
// A mod that is off is not run, and nothing of it is read but pack.json and the names of its files.
import { load } from '../../core/packs.mjs';
import { read } from '../../core/read.mjs';
import { list } from './regions.mjs';

let scenario = '1904';
const folder = ({ name, dir, files }, url) => ({
  name,
  dir: dir.replace(/^\/(experiments\/prototype\/)?|\/$/g, ''),
  ...(url ? { url: dir } : {}), // the base game's drawings every worker has already
  files,
  text: async f => {
    const r = await fetch(dir + f);
    if (!r.ok) throw Error(`${dir + f}: ${await r.text()}`);
    return r.text();
  },
  module: f => import(dir + f),
});

// What a mod brings, counted, from its list and its files: '2 goods, 1 trade, 1 building'
// A region and a beginning are left out: nobody can choose them on the page yet
const WORDS = [
  ['owners', 'owner', 'owners'],
  ['trades', 'trade', 'trades'],
  ['goods', 'good', 'goods'],
  ['land', 'use of land', 'uses of land'],
  ['kits', 'building', 'buildings'],
  ['surfaces', 'street surface', 'street surfaces'],
  ['signs', 'sign', 'signs'],
  ['timelines', 'timeline', 'timelines'],
  ['events', 'event', 'events'],
  ['steps', 'monthly rule', 'monthly rules'],
  ['departments', 'department', 'departments'],
  ['acts', 'action', 'actions'],
  ['layers', 'layer', 'layers'],
  ['sheets', 'sheet', 'sheets'],
  ['changes', 'change', 'changes'],
];
function glance({ name, files, text, example }) {
  let m = {};
  try {
    m = JSON.parse(text);
  } catch {
    /* said in words as soon as it is switched on */
  }
  const n = kind =>
    Object.keys(m[kind] ?? {}).length + files.filter(f => f.startsWith(kind + '/') && f.endsWith('.mjs')).length;
  return {
    folder: name,
    id: m.id ?? name,
    name: m.name ?? name,
    brings: WORDS.map(([kind, one, many]) => [n(kind), one, many])
      .filter(q => q[0])
      .map(([k, one, many]) => `${k} ${k > 1 ? many : one}`)
      .concat(files.includes('portraits/list.json') ? 'portraits' : [])
      .join(', '),
    code: files.some(f => f.endsWith('.mjs')),
    example: !!example,
  };
}

let there = null, // as the server lists it
  base = null,
  L = []; // what is switched on, read
const ask = async (path, how) => {
  const r = await fetch(path, how);
  if (!r.ok) throw Error(await r.text());
  return r.json();
};
function together() {
  const game = load([base, ...L], { scenario }),
    ours = game.told.filter(q => q.kind === 'fault' && q.pack === 'base');
  if (ours.length) throw Error(ours.map(q => q.text).join('. '));
  list(game.scenarios);
  return (packs.game = game);
}
async function make(on) {
  base ??= await read(folder(there.base), { trusted: true });
  const mine = on.map(n => there.mods.find(q => q.name === n)).filter(Boolean);
  L = await Promise.all(mine.map(q => read(folder(q, true))));
  const game = together();
  const row = q => {
    const g = glance(q),
      i = on.indexOf(q.name);
    // A fault in full, and what else the loader has to say of it
    return {
      ...g,
      on: i >= 0,
      played: game.packs.some(p => p.id === g.id),
      wrong: game.told.filter(t => t.pack === g.id && t.kind !== 'note').map(t => t.text),
    };
  };
  packs.all = [...mine, ...there.mods.filter(q => !mine.includes(q))].map(row);
}

export const packs = {
  /** @type {any} */
  game: null,
  /** @type {any[]} */
  all: [],
  async open() {
    there = await ask('/packs');
    await make(there.on);
  },
  async choose(L) {
    const on = await ask('/packs', {
      method: 'PUT',
      headers: { 'x-anothersim': '1' },
      body: JSON.stringify({ on: L }),
    });
    await make(on);
  },
  begin(name) {
    if (name === scenario) return;
    scenario = name;
    together();
  },
  nameOf: id => packs.all.find(q => q.id === id.split(':')[0])?.name ?? id,
};
