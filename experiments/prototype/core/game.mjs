// The game that is loaded: its registries, by the names that contracts/pack.d.ts gives them. Rules, land and drawings
// ask here what there is, and nobody asks a file for it. One object for the whole page, worker or process.
//   G                     { goods, land, trades, kits, ... }. What core/time.mjs calls a loaded game. Ask it when you
//                         need to know and keep nothing of it: other packs may be loaded
//   enter(kind, entries)  puts entries in a registry: packs/base-1904/index.mjs, for the game itself
//   use(game) -> undo()   plays with another set of packs, as load() in core/packs.mjs gives it
//   called(id)            what an entry is called where nobody has given it words: cider:press is a press
//   hire(url)             a worker. It loads the base game by itself, and is told here what else is played with: a
//                         message { more }, which raise.mjs knows what to do with
/** @type {Record<string, any>} */
export const G = {
  ...{ goods: {}, land: {}, trades: {} },
  ...{ kits: {}, signs: {}, surfaces: {}, jobs: {}, timelines: {}, owners: {} },
  // Which packs these are and how the game began; whose entry each is; what one pack has changed about another's; whose
  // drawing a kit has, and which of them have it only because their own isn't here; and entries that had another name
  ...{ packs: [], scenario: '1904', from: {}, changed: {}, drawn: {}, plain: {}, renamed: {} },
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
  for (const kind in G) G[kind] = game[kind] ?? {};
  tell();
  return () => {
    Object.assign(G, was);
    tell();
  };
};

export const called = id => (id.includes(':') ? id.slice(id.indexOf(':') + 1) : id);

// ---- Workers
const staff = new Set();
const tell = () => {
  for (const w of staff) w.postMessage({ more: more() });
};
// What the base game doesn't bring, or not like this. Only data: what draws a mod's own kit stays where it is
const more = () => {
  const own = id => !id.includes(':') && !touched.has(id),
    touched = new Set(Object.keys(G.changed).map(k => k.split('/')[1].split('.')[0]));
  return Object.fromEntries(
    Object.entries(G).map(([kind, T]) => [
      kind,
      Array.isArray(T) || ['from', 'drawn', 'changed'].includes(kind)
        ? T
        : Object.fromEntries(Object.entries(T).filter(([id]) => !own(id))),
    ]),
  );
};
export const hire = url => {
  const w = new Worker(url, { type: 'module' }),
    end = w.terminate.bind(w);
  w.terminate = () => {
    staff.delete(w);
    end();
  };
  staff.add(w);
  if (G.packs.length > 1) w.postMessage({ more: more() });
  return w;
};
