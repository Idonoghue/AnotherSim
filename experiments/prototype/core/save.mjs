// A saved game: contracts/save.d.ts. One line of JSON, with the seed and the month at its head, so that whoever only
// wants to know how far a game has got reads no further (page/serve.mjs):
//   { seed, t, format, world }
//   write(world) -> text
//   open(text) -> { format, world }        an Error says in words for the player why it can't be opened
// format is a number that goes up whenever the world changes its shape. What an older world lacks is made good step by
// step in sim/older.mjs. Before the 1st of January 2027 a save was the bare world, without a number.
//
// Further down a trial, which the running game doesn't use yet:
//   keep(world, game, { scenario, commands }) -> a save
//   reopen(save, packs) -> { world, game, told }       packs: what this player has switched on, base game first
import { check } from '../record.mjs';
import { load, full } from './packs.mjs';

export const FORMAT = 7;
export const write = w => JSON.stringify({ seed: w.seed, t: w.t, format: FORMAT, world: w });
export function open(text) {
  const x = JSON.parse(text),
    world = x?.world ?? x;
  if (!world?.places || !world.econ?.at) throw Error('it is not a game');
  if (x.format > FORMAT) throw Error('a newer version of the game saved it');
  const [bad] = check(world);
  if (bad) throw Error(bad);
  return { format: x.world ? x.format : undefined, world };
}

// Where the world names goods, trades and kits: [registry, every place it stands]. As [table, field] or as a table of
// amounts by good
const USED = {
  trades: w => Object.values(w.firms).map(f => [f, 'way']),
  land: w => Object.values(w.firms).map(f => [f, 'way']),
  kits: w => [...Object.values(w.buildings), ...(w.econ.sites || []).filter(s => s.kit)].map(b => [b, 'kit']),
};
const AMOUNTS = w => [
  w.econ.world,
  ...['prices', 'made', 'used', 'stock'].flatMap(k => Object.values(w.econ[k] || {})),
  ...Object.values(w.firms).flatMap(f => [f.stock, f.use]),
];
const strange = id => typeof id === 'string' && id.includes(':');

/** @param {any} world @param {any} game @param {{ scenario?: string, commands?: any[] }} [of] */
export function keep(world, game, { scenario, commands = [] } = {}) {
  const lent = {},
    lend = (kind, id) => {
      const e = game[kind][id];
      if (!e || !strange(id) || lent[kind]?.[id]) return;
      (lent[kind] ??= {})[id] = e;
      if (kind === 'trades' || kind === 'land') {
        for (const g of [e.makes, e.gives, ...Object.keys(e.uses || {}), ...Object.keys(e.also || {})])
          lend('goods', g);
        lend('kits', e.kit);
      }
    };
  for (const [kind, at] of Object.entries(USED)) for (const [o, k] of at(world)) lend(kind, o[k]);
  for (const T of AMOUNTS(world)) for (const g in T || {}) lend('goods', g);
  return { format: 2, scenario, packs: game.packs, world, commands, lent };
}

export function reopen(save, packs) {
  const told = [],
    here = new Map(packs.map(p => [p.manifest.id, p])),
    world = structuredClone(save.world),
    list = [...packs];
  for (const p of save.packs)
    if (!here.has(p.id)) {
      // What the save lends of it stands in as a pack without code
      const of = kind =>
        Object.fromEntries(
          Object.entries(save.lent[kind] || {})
            .filter(([id]) => id.startsWith(p.id + ':'))
            .map(([id, e]) => [id.slice(p.id.length + 1), e]),
        );
      list.push({
        lent: true,
        manifest: {
          ...p,
          needs: { base: save.packs[0].version.split('.')[0] },
          ...Object.fromEntries(['goods', 'land', 'trades', 'kits'].map(k => [k, of(k)])),
        },
      });
      told.push({
        kind: 'missing',
        pack: p.id,
        text: `${p.name} isn't here. What stands of it stays and works on, but looks plain`,
      });
    } else if (here.get(p.id).manifest.version !== p.version)
      told.push({
        kind: 'note',
        pack: p.id,
        text: `${p.name} was ${p.version} when this game was saved and is ${here.get(p.id).manifest.version} now`,
      });
  for (const p of packs)
    if (!save.packs.some(q => q.id === p.manifest.id))
      told.push({ kind: 'note', pack: p.manifest.id, text: `${p.manifest.name} is new to this game` });
  // Entries that go by another name now
  const now = {};
  for (const p of packs)
    for (const [a, b] of Object.entries(p.manifest.renamed || {})) now[full(p.manifest.id, a)] = full(p.manifest.id, b);
  if (Object.keys(now).length) {
    for (const at of Object.values(USED)) for (const [o, k] of at(world)) o[k] = now[o[k]] ?? o[k];
    for (const T of AMOUNTS(world))
      for (const g in T || {})
        if (now[g]) {
          T[now[g]] = T[g];
          delete T[g];
        }
  }
  const game = load(list, { scenario: save.scenario });
  return { world, game, told: [...told, ...game.told] };
}
