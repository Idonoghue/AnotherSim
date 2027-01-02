// ACTS: everything that a player, a mod or a test does to the world. One file is one act: acts/<name>.mjs.
//
// An act is written once, as a plan. The plan works out what it would cost and what would come of it, changes nothing,
// and has a do() that does it. The page shows the plan and calls it a quote. So a quote is never different from the
// bill.
//
// A game is its packs, its seed and the list of its commands. Played again they give the same game, and that is what a
// replay, a bug report and a test are. So nothing else may change the world but the month itself: the page has no other
// way in than core/door.mjs, which does a command and writes it down.
//
// WHO GIVES THEM. The player; the Administration's departments, which may do all that the player can, by the same acts,
// quotes and refusals; and a mod, in an act or a step of its own (Game.act). `by` says who.
//
// PLAYED AGAIN. Only what came from outside the month is given again: the player's commands, before the month in which
// they stand. Whatever was given while the month turned was decided from the world and its seed, so it is decided again
// when the game is played again. A replay doesn't give it a second time, or it would be done twice. It holds it against
// what is written down, and the first that is otherwise is a fault: somebody decides by something that isn't in the
// world. The door writes down which is which (`inside`); nobody else has to say so.
//
// What the list holds beside the acts: letters sent, declined and bargains broken off (send, decline, leave); how the
// papers lie on the desk, which no rule asks for (read, desk, draft); holding the years back (freeze, letGo); and packs
// that have come or gone (packs). Those of the post are PROVISIONAL, like everything in play.d.ts: the door doesn't
// know what is in them, and a list with other ones in it is still a list.
import type { Game } from './game';
import type { Id, World } from './world';
import type { Said } from './words';

export interface Command {
  /** Months since the first day, and which act with what. */
  t: number;
  act: Id;
  /** Plain data: what JSON keeps of it is what is done. */
  args: { [name: string]: any };
  /** Who gave it: 'dept:finance', or the id of a mod. Left out: the player. In the month somebody has to be named. */
  by?: Id;
  /** Given while the month turned. Written by the door. */
  inside?: true;
  /** It was refused, or broke off. It stands in the list all the same, and has to be refused again in a replay. */
  no?: true;
}

export interface Act<Args = any> {
  /** Whose matter it is: 'finance', 'works', or a department of your own. It is left to them or not by the player's
   *  setting. A department may also claim acts that were another's: `acts` in departments.d.ts. */
  dept?: Id;
  /** Amounts among its arguments that the player may change where it is a step of a project that is laid before them:
   *  { boats: { lo: 1, hi: 12, step: 1, what: 'boats' } } */
  vary?: { [arg: string]: { lo: number; hi: number; step?: number; what?: string } };
  plan(world: World, args: Args, game: Game): Plan | Refusal;
}
export interface Refusal {
  no: Said;
}
export interface Plan {
  /** Pounds, all told. */
  cost: number;
  say: Said;
  /** Paid at once, and paid each month after that. Left out: all of it at once. */
  now?: number;
  monthly?: number;
  /** Months until it is finished, and until anybody can begin. */
  months?: number;
  begins?: number;
  needs?: { what: string; n: number }[];
  /** Other figures for the page to show. */
  figures?: { [name: string]: number };
  /** Does it. Says what it made: { loan: 'l3' }, { site: 's12' }. */
  do(): { [made: string]: any };
}

/** What the page gets: the plan without do(), and its words. */
export type Quote = { ok: boolean; why: string } & Partial<Omit<Plan, 'do' | 'say'>>;
