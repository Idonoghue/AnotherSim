// The game that is loaded: its registries, by the names that contracts/pack.d.ts gives them. Rules, land and drawings
// ask here what there is, and nobody asks a file for it. One object for the whole page, worker or process.
//   G                     { kits, signs, surfaces, jobs, timelines }. What core/time.mjs calls a loaded game
//   enter(kind, entries)  puts entries in a registry. In time a pack's own; today kits/ brings the game's
/** @type {Record<string, Record<string, any>>} */
export const G = { kits: {}, signs: {}, surfaces: {}, jobs: {}, timelines: { history: {} } };
export const enter = (kind, entries) => {
  if (!G[kind]) throw Error(`there is no registry ${kind}`);
  for (const [id, e] of Object.entries(entries)) {
    if (G[kind][id] && G[kind][id] !== e) throw Error(`there are two entries ${kind}/${id}`);
    G[kind][id] = e;
  }
};
