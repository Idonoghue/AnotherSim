// The one door through which a player, a mod or a test changes the world. Everything else that changes it is the month
// itself, which has no dice but the seed's. So a game is its seed, its packs and the list of what came through here.
// Played again it is the same game: a replay, a bug report and a test are that list (tools/replay.mjs).
//   act(w, name, args) -> { ok, why?, ... }     does it, and writes it down: { t, act, args }
//   quote(w, name, args) -> { ok, why, ... }    what would come of it. Changes nothing
//   acts(entries)                               what can be done: { name: { does(w, args), quote?(w, args) } }
//   list(w)                                     all that was done: { since, commands }. since: the month from which on
//                                               the list was kept, for a game from before there was one
//   begin(w, { since, commands })               a saved game goes on with its list
// The rules say what there is when they are loaded: building, money and land in sim/acts.mjs, letters and bargains and
// the papers on the desk in trade/offers.mjs. The door doesn't know what is in the arguments, only that they are plain
// data: they are written down as they would stand in a save, and it is that copy that is done.
const ACTS = {};
export const acts = entries => {
  for (const [name, e] of Object.entries(entries)) {
    if (ACTS[name] && ACTS[name] !== e) throw Error(`there are two acts called ${name}`);
    ACTS[name] = e;
  }
};
// Beside the world and not in it: a copy that somebody tries something on is not the game
const lists = new WeakMap();
const fresh = w => ({ since: w.t, commands: [] });
export const begin = (w, of) => {
  lists.set(w, of ? { since: of.since, commands: of.commands } : fresh(w));
};
export const list = w => lists.get(w) ?? fresh(w);

const plain = x => JSON.parse(JSON.stringify(x ?? {}));
const known = name => {
  if (!ACTS[name]) throw Error(`nobody here knows how to ${name}`);
  return ACTS[name];
};
export const quote = (w, name, args) => known(name).quote(w, args ?? {});
export function act(w, name, args) {
  const e = known(name),
    c = { t: w.t, act: name, args: plain(args) };
  // Written down before it is done. One that was refused stands there as well, and so does one that broke off half way:
  // played again it has to be refused, or break off, at the same spot
  if (!lists.has(w)) begin(w);
  lists.get(w).commands.push(c);
  let ok = false;
  try {
    const r = e.does(w, plain(c.args));
    ok = r?.ok !== false;
    return r;
  } finally {
    if (!ok) c.no = true;
  }
}
