// The game that is loaded: its registries, by the names that contracts/pack.d.ts gives them. Rules, land and drawings
// ask here what there is, and nobody asks a file for it. One object for the whole page, worker or process.
//   G                     { goods, land, trades, kits, ... }. What core/time.mjs calls a loaded game. Ask it when you
//                         need to know and keep nothing of it: other packs may be loaded
//   enter(kind, entries)  puts entries in a registry: packs/base-1904/index.mjs, for the game itself
//   use(game) -> undo()   plays with another set of packs, as load() in core/packs.mjs gives it
/** @type {Record<string, Record<string, any>>} */
export const G = {
  ...{ goods: {}, land: {}, trades: {} },
  ...{ kits: {}, signs: {}, surfaces: {}, jobs: {}, timelines: { history: {} } },
};
export const enter = (kind, entries) => {
  if (!G[kind]) throw Error(`there is no registry ${kind}`);
  for (const [id, e] of Object.entries(entries)) {
    if (G[kind][id] && G[kind][id] !== e) throw Error(`there are two entries ${kind}/${id}`);
    G[kind][id] = e;
  }
};
export const use = game => {
  const was = { ...G };
  for (const kind in G) G[kind] = game[kind];
  return () => void Object.assign(G, was);
};
