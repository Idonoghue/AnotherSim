// A SAVED GAME: the world, what it was played with, and what the player did. One line of JSON, as core/save.mjs writes
// it. The seed and the month stand at its head, so that a list of games needs only the first few letters of each.
//
// The number (`format`) goes up whenever the world changes its shape. A save with a lower one is brought up to today
// step by step (sim/older.mjs), and there is a save of every kind to prove it. One with a higher number isn't opened:
// it is from a newer version of the game. Until the 1st of January 2027 a save was the bare world; such a one goes by
// what it lacks.
//
// Opened without a mod it needs: it opens. The save carries the data of every mod entry it uses (`lent`), so a cider
//   press goes on pressing, at the prices it had. What was code is missing: the press is drawn as our building of its
//   size and use (a kit that had borrowed one of our drawings keeps it), the mod's layers, sheets, steps and events are
//   gone, and its owner writes like anybody. The game says which mod it was. world.mods.<id> is kept untouched, the
//   save goes on naming the mod, and with the mod back everything is as before.
//   Nobody has to say where a world names things: an entry of a mod has a colon in its name, and what looks like one
//   and is one is lent. So write such names whole wherever you keep them.
// With a newer version of it: the mod's entries hold, not the save's. Entries that were renamed are found under
//   `renamed` in the pack. One that is gone is lent by the save.
// With a mod added in the middle of a game: its goods, trades, uses of land and kits are there from the next month. Its
//   owner comes at once, if there is ground for the works and somebody knows the trade by then, with money from
//   Outside, and has the works built; it opens when it is finished. Its scenario and region wait for a new game.
//
// The list of commands says when packs came and went, so a game with mods added on the way can still be played again.
import type { Command } from './acts';
import type { Entry } from './goods';
import type { Id, World } from './world';

export interface Save {
  seed: number;
  /** Months since the first day. */
  t: number;
  format: number;
  scenario: Id;
  packs: { id: Id; name: string; version: string }[];
  /** Data of the entries from mods that are used in this world: { trades: { 'cider:press': {...} } }. Under the name of
   *  one of our own kits only the styles that a mod has given it. Under `drawings`, whose drawing a mod's kit had, if
   *  that was one of ours: { 'pottery:pottery': 'kiln' }. */
  lent: { [registry: string]: { [id: Id]: Entry | Id } };
  /** Everything that was done, from the month `since` on: 0, or later for a game from before there was a list. */
  since: number;
  commands: Command[];
  world: World;
}
