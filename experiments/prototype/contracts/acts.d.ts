// ACTS: everything that a player, a mod or a test does to the world. One file is one act: acts/<name>.mjs.
//
// An act is written once, as a plan. The plan works out what it would cost and what would come of it, changes nothing,
// and has a do() that does it. The page shows the plan and calls it a quote. So a quote is never different from the
// bill.
//
// A game is its packs, its seed and the list of its commands. Played again they give the same game, and that is what a
// replay, a bug report and a test are.
import type { Game } from './game';
import type { Id, World } from './world';
import type { Said } from './words';

export interface Command {
  /** Months since the first day, and which act with what. */
  t: number;
  act: Id;
  args: { [name: string]: any };
}

export interface Act<Args = any> {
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
