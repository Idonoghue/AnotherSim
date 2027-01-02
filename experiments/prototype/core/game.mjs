// The game that is loaded: its registries, by the names that contracts/pack.d.ts gives them. Rules, land and drawings
// ask here what there is, and nobody asks a file for it. One object for the whole page, worker or process.
//   G                     { goods, land, trades, kits, ... }. What core/time.mjs calls a loaded game. Ask it when you
//                         need to know and keep nothing of it: other packs may be loaded
//   enter(kind, entries)  puts entries in a registry: packs/base-1904/index.mjs, for the game itself
//   use(game) -> undo()   plays with another set of packs, as load() in core/packs.mjs gives it
//   begins()              the scenario that is played: how this game began. One whose mod isn't here counts as the
//   first
//   called(id)            what an entry is called where nobody has given it words: cider:press is a press
//   hire(url)             a worker. It loads the base game by itself, and is told here what else is played with: a
//                         message { more }, which raise.mjs knows what to do with
/** @type {Record<string, any>} */
export const G = {
  ...{ goods: {}, land: {}, trades: {} },
  ...{ kits: {}, signs: {}, surfaces: {}, jobs: {}, timelines: {}, owners: {}, portraits: {}, gazettes: {} },
  ...{ regions: {}, scenarios: {} },
  // Which packs these are and how the game began; whose entry each is; what one pack has changed about another's; whose
  // drawing a kit has, and which of them have it only because their own isn't here; and entries that had another name
  ...{ packs: [], scenario: '1904', from: {}, changed: {}, drawn: {}, plain: {}, renamed: {} },
  // What is code, and what is said. Of the base game the page has these here as well, and plays with its own
  ...{ drawings: {}, layers: {}, sheets: {}, acts: {}, steps: {}, events: {}, departments: {}, words: {} },
  // Where a worker finds a mod's drawings: { 'cider:press': [url, which of several in that file] }
  files: {},
  /** @type {(kind: string, id: string) => string} */
  name: (kind, id) => G.words.names?.[`${kind}/${id}`] ?? called(id).replace(/^./, c => c.toUpperCase()),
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
  for (const kind in G) if (kind !== 'name') G[kind] = game[kind] ?? {};
  tell();
  return () => {
    Object.assign(G, was);
    tell();
  };
};

export const begins = () => G.scenarios[G.scenario] ?? Object.values(G.scenarios)[0];
export const called = id => (id.includes(':') ? id.slice(id.indexOf(':') + 1) : id);

// ---- Workers
const staff = new Set();
const tell = () => {
  for (const w of staff) w.postMessage({ more: more() });
};
// What the base game doesn't bring, or not like this. Data only: a worker fetches the code it needs (files)
const DATA = ['goods', 'land', 'trades', 'kits', 'signs', 'surfaces', 'jobs', 'timelines', 'owners'];
const more = () => {
  const changed = Object.fromEntries(Object.entries(G.changed).filter(([k]) => DATA.includes(k.split('/')[0]))),
    touched = new Set(Object.keys(changed).map(k => k.split('/')[1].split('.')[0])),
    other = T => Object.fromEntries(Object.entries(T).filter(([id]) => id.includes(':') || touched.has(id))),
    { packs, scenario, from, drawn, plain, renamed, files } = G;
  return {
    ...Object.fromEntries(DATA.map(k => [k, other(G[k])])),
    ...{ packs, scenario, from, changed, drawn, plain, renamed, files },
  };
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
