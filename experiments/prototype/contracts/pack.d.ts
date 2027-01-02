// A PACK: a folder. The base game is one, a mod is one, and none has a door that others don't have.
//
//   pack.json              who it is, what it needs, and all entries that are only data
//   drawings/<name>.mjs    what the kit of that name looks like
//   layers/ sheets/ acts/ steps/ events/ departments/ regions/     one file, one entry; its name is the file's
//   (events that are only data, and everything below in `Pack`, stand in pack.json)
//   words/en.json          sentences, names, voices
//   portraits/list.json    faces for the people who sit in an office, with the pictures beside it
//   anything else          yours, for your own files to import
//
// There is no list of files to keep and nothing to register. A pack without .mjs files has no code and needs no
// warning.
//
// ORDER. A pack comes after those it needs; otherwise the player's list decides.
//
// CHANGES. To change somebody else's entry, name it and give what is different:
//     "changes": { "trades/brewery": { "uses": { "coal": 0.05 } }, "kits/villa": { "years": { "until": 1914 } } }
//   Only what is named changes. null takes a thing out. If two mods change different things about a brewery, both hold.
//   If they change the same thing, the later one in the list holds, and the list of mods says so by name: who, what,
//   from what to what, and that moving one of them up or down turns it round.
//   A change to a pack that isn't there is passed over. A change to an entry that isn't there is told.
//
// FAULTS. A pack with a fault is left out whole, with every fault at once: which file, line and field, what was found,
// what was expected, and what would be right. So are the packs that need it. Nobody plays half a mod.
//   node tools/mod.mjs check mods/cider     finds them all, and more
import type { Good, LandUse, Owner, Trade } from './goods';
import type { Card } from './kit';
import type { Event, Newspaper } from './month';
import type { Region, Scenario } from './place';
import type { Portrait } from './departments';
import type { Form, Lamp, Material, Sign, Surface, Task, Timeline } from './time';
import type { Id } from './world';

export interface Pack {
  /** Letters, digits and dashes. It goes before the names of your entries: cider:apples. */
  id: Id;
  name: string;
  /** Three numbers. The first goes up when a saved game may notice: an entry gone or meaning something else. */
  version: string;
  /** Packs it can't do without, each with the first number of its version. 'game' is these contracts. */
  needs?: { [pack: Id]: string };
  /** An entry that has another name now, so that old games find it: { "press": "cider press" }. */
  renamed?: { [was: string]: string };

  goods?: { [name: string]: Good | Like };
  land?: { [name: string]: LandUse | Like };
  trades?: { [name: string]: Trade | Like };
  kits?: { [name: string]: Card | Like };
  owners?: { [name: string]: Owner };
  surfaces?: { [name: string]: Surface | Like };
  materials?: { [name: string]: Material | Like };
  signs?: { [name: string]: Sign };
  /** They stand in portraits/list.json, and not in here. */
  portraits?: { [name: string]: Portrait };
  lamps?: { [name: string]: Lamp };
  forms?: { [name: string]: Form };
  jobs?: { [name: string]: Task };
  timelines?: { [name: string]: Timeline };
  /** How often the newspaper comes out: changes, "gazettes/advertiser": { "every": 1 }. */
  gazettes?: { [name: string]: Newspaper };
  /** Events whose years and chance decide alone. Those with a `when` are files. */
  events?: { [name: string]: Event };
  regions?: { [name: string]: Region };
  scenarios?: { [name: string]: Scenario };
  changes?: Changes;
}
/** An entry that is like another needs to give only what is different. */
export type Like = { like: Id; [field: string]: any };
/** By registry and name: "goods/coal", "kits/other-mod:shed". */
export type Changes = { [entry: string]: { [field: string]: any } };
