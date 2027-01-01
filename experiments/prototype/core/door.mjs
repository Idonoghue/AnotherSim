// The one door through which anybody changes the world: a player, a department, a mod, a test. Everything else that
// changes it is the month itself, which has no dice but the seed's. So a game is its seed, its packs and the list of
// what came through here. Played again it is the same game: a replay, a bug report and a test are that list
// (tools/replay.mjs).
//   act(w, name, args, by) -> { ok, why?, ... }   does it, and writes it down: { t, act, args, by?, inside?, no? }
//   quote(w, name, args) -> { ok, why, ... }      what would come of it, or why not. Changes nothing
//   quote(w, name, args, true)    only whether it can still be done, without the figures: for an act that takes long to
//                    reckon out (layOut draws the streets), and is asked about every month while it waits
//   acts(entries)    what can be done: { name: { does(w, args), quote?(w, args, glance), dept? } }
//   lent(f)          what can be done only while some pack is played with: f() gives { name: entry }, as acts() takes
//   them
//   can()            all there is: [{ name, dept? }].   knows(name)   is it there?
//   list(w)          all that was done: { since, commands }
//   after(f)         f(w, command, result) once a command has been done. Not when it was refused
//   carry(w, name, args)     one act carries out another: a proposal that is signed. The list has only the first
//   begin(w, { since, commands })                 a saved game goes on with its list
//   within(w, f)     the month turns while f runs
// by: who gave it, 'dept:finance' or the id of a mod. Left out: the player.
// dept: whose matter it is, 'finance', 'works' or a department that came with a mod.
// since: the month from which on the list was kept, for a game from before there was one.
// inside: it was given while the month turned. Then it was decided from the world, and when the game is played again it
// is decided again: a replay doesn't give it a second time, but holds it against what is written down.
// The rules say what there is when they are loaded: building, money and land in sim/acts.mjs, letters and bargains and
// the papers on the desk in trade/offers.mjs. The door doesn't know what is in
// the arguments, only that they are plain data. They are written down as they would stand in a save, and it is that
// copy that is done.
const ACTS = {};
export const acts = entries => {
  for (const [name, e] of Object.entries(entries)) {
    if (ACTS[name] && ACTS[name] !== e) throw Error(`there are two acts called ${name}`);
    ACTS[name] = e;
  }
};
let theirs = () => ({});
export const lent = f => void (theirs = f);
export const can = () =>
  Object.entries({ ...theirs(), ...ACTS }).map(([name, { dept }]) => ({ name, ...(dept ? { dept } : {}) }));
const find = name => ACTS[name] ?? theirs()[name];
export const knows = name => !!find(name);
// Beside the world and not in it: a copy that somebody tries something on is not the game
const lists = new WeakMap();
const fresh = w => ({ since: w.t, commands: [] });
export const begin = (w, of) => {
  lists.set(w, of ? { since: of.since, commands: of.commands } : fresh(w));
};
export const list = w => lists.get(w) ?? fresh(w);

const plain = x => JSON.parse(JSON.stringify(x ?? {}));
const known = name => {
  const e = find(name);
  if (!e) throw Error(`nobody here knows how to ${name}`);
  return e;
};
export const quote = (w, name, args, glance = false) => known(name).quote(w, args ?? {}, glance);
export const carry = (w, name, args) => known(name).does(w, plain(args));
const HEAR = [];
export const after = f => void HEAR.push(f);
const turning = new WeakSet();
export function within(w, f) {
  turning.add(w);
  try {
    return f();
  } finally {
    turning.delete(w);
  }
}
export function act(w, name, args, by) {
  const e = known(name),
    inside = turning.has(w),
    /** @type {any} */
    c = { t: w.t, act: name, args: plain(args), ...(by ? { by } : {}), ...(inside ? { inside } : {}) };
  if (inside && !by) throw Error(`${name}: who gives this command? While the month turns it isn't the player`);
  // Written down before it is done. One that was refused stands there as well, and so does one that broke off half way:
  // played again it has to be refused, or break off, at the same spot
  if (!lists.has(w)) begin(w);
  lists.get(w).commands.push(c);
  let ok = false;
  try {
    const r = e.does(w, plain(c.args));
    ok = r?.ok !== false;
    if (ok) for (const f of HEAR) f(w, c, r);
    return r;
  } finally {
    if (!ok) c.no = true;
  }
}
