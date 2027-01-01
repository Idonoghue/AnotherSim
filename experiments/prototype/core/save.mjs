// A saved game: contracts/save.d.ts. One line of JSON, with the seed and the month at its head, so that whoever only
// wants to know how far a game has got reads no further (page/serve.mjs):
//   { seed, t, format, scenario, packs, lent, since, commands, world }
//   write(world) -> text                  with the packs it is being played with (core/game.mjs)
//   open(text) -> save                    an Error says in words for the player why it can't be opened
//   reopen(save, game) -> { game, told }  the game to go on with: what the player has switched on, and what the save
//                                         lends of a mod that isn't there. told: { kind, pack, text } for the player
// format is a number that goes up whenever the world changes its shape. What an older world lacks is made good step by
// step in sim/older.mjs. Before the 1st of January 2027 a save was the bare world, without a number.
//
// What a save lends. Every entry of a mod that the world names anywhere, and what those name in turn: a trade its goods
// and its kit. Nobody keeps a list of the places where a world names things: the name of a mod's entry has a colon
// (cider:press), and whatever looks like one and is one is taken along. Only data: what the mod did with code is
// missing until it is back. A kit that has one of our drawings keeps it (lent.drawings); another looks like the
// plainest
// of its size.
import { list } from './door.mjs';
import { G } from './game.mjs';
import { DATA } from './shapes.mjs';
import { check } from '../record.mjs';

export const FORMAT = 8;
export const write = (w, game = G) =>
  JSON.stringify({
    ...{ seed: w.seed, t: w.t, format: FORMAT, scenario: game.scenario },
    ...{ packs: game.packs.map(({ id, name, version }) => ({ id, name, version })), lent: lend(w, game) },
    ...list(w),
    world: w,
  });
export function open(text) {
  const x = JSON.parse(text),
    world = x?.world ?? x;
  if (!world?.places || !world.econ?.at) throw Error('it is not a game');
  if (x.format > FORMAT) throw Error('a newer version of the game saved it');
  const [bad] = check(world);
  if (bad) throw Error(bad);
  // A game from before the list of commands was kept has one from here on
  return { packs: [], lent: {}, since: world.t, commands: [], ...(x.world ? x : {}), world };
}

// What only opens a region, or happens by itself, is no part of a world that is under way
const LENDS = DATA.filter(k => !['events', 'regions', 'scenarios'].includes(k));
const packOf = id => id.split(':')[0];
// Every name in x that stands for an entry of a mod: as a word of its own, or as what something is kept by
function named(x, seen) {
  if (typeof x === 'string') seen(x);
  else if (x && typeof x === 'object')
    for (const k in x) {
      if (!Array.isArray(x)) seen(k);
      named(x[k], seen);
    }
}
export function lend(w, game = G) {
  const lent = {};
  if (game.packs.length < 2) return lent;
  const used = new Set(),
    look = x =>
      named(x, id => {
        if (!id.includes(':') || used.has(id)) return;
        const at = LENDS.filter(k => game[k]?.[id]);
        if (!at.length) return;
        used.add(id);
        for (const k of at) look(game[k][id]);
      });
  look(w);
  // In the order of the registries, for whoever chooses goes through them in order
  for (const k of LENDS)
    for (const id in game[k] ?? {}) if (id.includes(':') && used.has(id)) (lent[k] ??= {})[id] = game[k][id];
  for (const id in lent.kits ?? {})
    if (game.drawn[id] && !game.drawn[id].includes(':') && !game.plain?.[id])
      (lent.drawings ??= {})[id] = game.drawn[id];
  // A style that a mod has put on somebody else's kit, if a house here has it
  for (const b of [...Object.values(w.buildings), ...w.econ.sites]) {
    const look = b.made?.whole.look;
    if (!look || !game.changed[`kits/${b.kit}.styles.${look}`]) continue;
    const e = ((lent.kits ??= {})[b.kit] ??= { styles: {} });
    e.styles[look] ??= game.kits[b.kit].styles[look];
  }
  return lent;
}

// off: mods that are here but not switched on, by their ids
/** @param {any} save @param {any} game @param {string[]} [off] */
export function reopen(save, game, off = []) {
  const told = [],
    here = new Map(game.packs.map(p => [p.id, p])),
    tell = (kind, pack, text) => told.push({ kind, pack, text }),
    missing = save.packs.filter(p => !here.has(p.id));
  for (const p of save.packs) {
    const is = here.get(p.id)?.version ?? p.version;
    if (is !== p.version) tell('note', p.id, `${p.name} was ${p.version} when this game was saved and is ${is} now`);
  }
  // A game from before packs were written down was played with the base game alone
  const was = new Set(save.packs.map(p => p.id));
  for (const p of game.packs) if (p.id !== 'base' && !was.has(p.id)) tell('new', p.id, `${p.name} is new to this game`);

  rename(save, game.renamed);
  const out = { ...game, packs: [...game.packs, ...missing], from: { ...game.from }, drawn: { ...game.drawn } },
    changed = { ...game.changed },
    plain = { ...game.plain };
  const { drawings = {}, ...lent } = save.lent;
  for (const [kind, T] of Object.entries(lent)) {
    out[kind] = { ...out[kind] };
    for (const [id, e] of Object.entries(T)) {
      const has = game[kind]?.[id];
      if (!has) {
        out[kind][id] = e;
        out.from[`${kind}/${id}`] = packOf(id);
        if (!missing.some(p => p.id === packOf(id)) && here.has(packOf(id)))
          tell('note', packOf(id), `${here.get(packOf(id)).name} has no ${id.split(':').at(-1)} any more`);
        if (kind === 'kits') out.drawn[id] = drawings[id] ?? (plain[id] = plainest(game, e));
      } else if (kind === 'kits')
        // Somebody else's kit with a style that isn't there any more
        for (const [name, q] of Object.entries(e.styles ?? {}))
          if (!has.styles?.[name]) {
            out.kits[id] = { ...out.kits[id], styles: { ...out.kits[id].styles, [name]: q } };
            changed[`kits/${id}.styles.${name}`] = [{ by: null, is: q }];
          }
    }
  }
  for (const p of missing) {
    const bare = Object.keys(plain).some(id => packOf(id) === p.id),
      // sim/departments/index.mjs, opened()
      office = Object.keys(save.world.departments?.of ?? {}).some(id => id.includes(':') && packOf(id) === p.id);
    tell(
      'missing',
      p.id,
      `The mod ${p.name} ${off.includes(p.id) ? 'is switched off' : "isn't here"}. What it has brought stays and goes on${bare ? ', but its buildings look plain' : ''}${office ? '. Its department does nothing until it is back' : ''}`,
    );
  }
  return { game: { ...out, changed, plain }, told };
}
// For the kit of a mod that isn't here: the kit of our own for the same use that comes nearest in size
function plainest(game, card) {
  const area = e => e.size[0] * e.size[1],
    use = e => e.for ?? 'works',
    off = k => Math.abs(area(game.kits[k]) - area(card)),
    ours = Object.keys(game.kits).filter(k => !k.includes(':') && !game.kits[k].whole),
    same = ours.filter(k => String(use(game.kits[k])) === String(use(card)));
  return (same.length ? same : ours).sort((a, b) => off(a) - off(b))[0];
}
// Entries that go by another name now: { 'cider:press': 'cider:cider mill' }
function rename(save, now) {
  if (!now || !Object.keys(now).length) return;
  const go = x => {
    for (const k in x) {
      const v = x[k];
      if (typeof v === 'string') {
        if (now[v]) x[k] = now[v];
      } else if (v && typeof v === 'object') go(v);
      if (now[k] && !Array.isArray(x)) {
        x[now[k]] = x[k];
        delete x[k];
      }
    }
  };
  go(save.world);
  for (const T of Object.values(save.lent)) for (const id in T) if (now[id]) delete T[id];
  go(save.lent);
}
