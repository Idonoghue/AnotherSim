// THE GAME, as it is handed to your code. This is the public door: a mod imports nothing from the game, only its own
// files, and everything it may ask or do is here. The base game gets the same and no more.
//
// SUMS. The same game has to come out the same on every machine, or a replay, a bug report and a shared save are worth
// nothing. JavaScript leaves the last digit of some sums to the machine: exp, log, sin, cos, tan, atan2, tanh and **.
// So the game puts its own in their place before anything else is loaded. You write Math.exp(x) as always and get the
// same everywhere. Two things can't be put right that way, and a pack that has them in its rules is refused with the
// line where they stand:
//   x ** 1.2                    write Math.pow(x, 1.2). Squares (x ** 2) are safe
//   Math.random, Date, performance, localeCompare, toLocaleString      write game.chance(...), world.t, a < b
// Drawings, layers and sheets may do as they like: nothing goes back from them into the game.
//
// SPEED. Nothing of yours runs in every frame. The game times each call and names the slow ones, with their mod:
//   a step or event   0.3 ms a month        a layer    30 ms when it is switched on or the month turns
//   an act's plan     10 ms                 a sheet    30 ms when it is opened or the month turns
//   a drawing         30 ms in a worker     a voice    nothing, it is only words
import type { Office } from './departments';
import type { Good, LandUse, Owner, Trade } from './goods';
import type { Card } from './kit';
import type { Building, Id, Loan, Plot } from './world';
import type { Deed, Strand, Surface } from './time';
import type { Facts, Format } from './words';

/** What everybody may ask. It is about the world as it is now, and nothing in it changes anything. */
export interface Ask {
  readonly year: number;
  /** 1 for January. */
  readonly month: number;
  /** What stands now, in one place or everywhere. It costs nothing to ask again. Everybody gets the same list, so copy
   *  it before you sort it. */
  buildings(place?: Id): readonly Building[];
  plots(place?: Id): readonly Plot[];
  /** Is anybody working or selling there? */
  trading(b: Building): boolean;
  /** Does it count as a school, a church...? Says the card, so it holds for the kits of other mods. */
  is(b: Building, what: string): boolean;
  /** Kilometres from a building to the nearest of the others, on foot. Infinity if there is none. */
  nearest(from: Building, to: readonly Building[]): number;
  /** What a person, works, place, good, trade or kit is called. */
  name(id: Id): string;
  /** An entry of a registry, with every change that mods have made to it. */
  get(kind: 'goods', id: Id): Good;
  get(kind: 'land', id: Id): LandUse;
  get(kind: 'trades', id: Id): Trade;
  get(kind: 'kits', id: Id): Card;
  get(kind: 'owners', id: Id): Owner;
  get(kind: 'surfaces', id: Id): Surface;
  /** The state of the art, as a year: art('streets') may be 1912.4 in 1930, or 5 on the timeline salvage. */
  art(strand: Strand): number;
  /** The timeline the game is on: 'history', if nothing has turned it. */
  readonly timeline: Id;
  /** All strands there are. */
  readonly strands: Strand[];
  /** The month (world.t) in which an event was last told, or null if it never was. By its full name, in your own mod
   *  too: told('no-railway:closed'). */
  told(event: Id): number | null;
  /** Can this good be had today, from Outside or from somebody here? */
  has(good: Id): boolean;
  /** What a job is done with today: choose('road', road.id). By the years, the line and what can be had, and by the
   *  seed. `like`: a neighbour's, to go on matching. Null if there is nothing for it. */
  choose(job: string, thing: Id, o?: { like?: Id; fits?: (id: Id) => boolean }): Id | null;
  /** 0 to 1. The same question in the same month of the same game has the same answer, so ask with words of your own:
   *  chance('storm', place). */
  chance(...about: (string | number)[]): number;
  /** Who sits in a department, how able they are and with how many clerks: for whatever depends on that. */
  office: Office;
  /** A number as people here would write it: write('miles', 0.8) is '½ mile'. */
  write(as: Format, x: number): string;
}

/** What rules may do besides: acts and steps. */
export interface Game extends Ask {
  /** Accounts: a party's id, 'firm:<id>', 'home:<place>', 'shops:<place>', 'carters:<place>', 'pool' (the savings
   *  bank), 'outside'. */
  cash(account: Id): number;
  /** Moves money and says how much. Nobody but Outside can pay more than they have, so look at what comes back.
   *  A step that pays writes to 'parties', 'firms', 'econ.at', 'econ.pool' and 'econ.flows', by whose money it is. Name
   *  them all in `writes`. */
  pay(from: Id, to: Id, amount: number, what: string): number;
  /** What the savings bank could lend today. */
  readonly savings: number;
  lend(from: Id, to: Id, amount: number, rate: number, months: number): Loan | null;
  /** What the player could do, by the same act: what it would cost or why not, and doing it. It is written down with
   *  the id of your mod. In a step it is decided again when the game is played again, so go by the world and
   *  game.chance alone. What an act writes to needn't stand in the `writes` of your step. */
  quote(act: Id, args?: { [name: string]: any }): { ok: boolean; why: string; [figure: string]: any };
  act(act: Id, args?: { [name: string]: any }): { ok: boolean; why?: string; [made: string]: any };
  /** Does something to time, under a name by which it can be taken back: a player's freeze, a catastrophe. */
  bend(by: Id, deed: Deed): void;
  unbend(by: Id): void;
  /** A line of news. The words are in words/, under this key. */
  tell(key: string, facts?: Facts, about?: { [kind: string]: Id }): void;
}
