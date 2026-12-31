// A SAVED GAME: the world, and what it was played with.
//
// Opened without a mod it needs: it opens. The save carries the data of every mod entry it uses (`lent`), so a cider
//   press goes on pressing, at the prices it had. What was code is missing: the press is drawn as the plainest building
//   of its size, the mod's layers, sheets, steps and events are gone, and its owner writes like anybody. The game says
//   which mod it was. world.mods.<id> is kept untouched, and with the mod back everything is as before.
// With a newer version of it: the mod's entries hold, not the save's. Entries that were renamed are found under
//   `renamed` in the pack. One that is gone is lent by the save.
// With a mod added in the middle of a game: its goods, trades, uses of land and kits are there from the next month. Its
//   owner comes in that month if there is a place for the works. Its scenario and region wait for a new game.
//
// The list of commands says when packs came and went, so a game with mods added on the way can still be played again.
import type { Command } from './acts';
import type { Entry } from './goods';
import type { Id, World } from './world';

export interface Save {
  format: 2;
  scenario: Id;
  packs: { id: Id; name: string; version: string }[];
  world: World;
  commands: Command[];
  /** Data of the entries from mods that are used in this world: { trades: { 'cider:press': {...} } } */
  lent: { [registry: string]: { [id: Id]: Entry } };
}
