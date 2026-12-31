// PROVISIONAL. Letters, offers, clauses, what owners do, building.
//
// Whether running the region is fun hasn't been judged yet, and all of this will change when it has. What stands here
// is enough for a mod that brings a correspondent. Don't build more on it.
//
// Left closed on purpose: new reasons to write, new clauses, new habits of owners. Each would be a promise about how
// dealing with people works, and that is what play has to decide.
import type { Facts } from './words';
import type { Id } from './world';

/** What a letter is about. The game decides when somebody writes and which terms they would sign. */
export type Reason = 'fall' | 'short' | 'road' | 'idle' | 'rates' | 'plots' | 'works' | 'ahead';

/** How one person writes. All of it is words, so a new correspondent touches nothing else, and another language has
 *  voices of its own. For what a voice doesn't say, 'anybody' does.
 *
 *  A line is said only if every fact in it is there, and none is said again before the others have been used.
 *  Read .claude/skills/period-letters before you write one. */
export interface Voice {
  /** Who signs, and for whom. */
  by: string;
  for?: string;
  open: string;
  close: string;
  /** Paragraphs are numbered. */
  numbered?: boolean;
  /** How readily they come back to old letters, 0 to 1. */
  minds?: number;
  /** Paragraphs, each a list of what goes into it: [['past'], ['ask', 'end']]. Left out: short ones. */
  shapes?: string[][][];
  /** The first word on a matter: what it is about, or one question. The terms are on the sheet that comes with it. */
  first?: { [about in Reason]?: Line | Line[] };
  /** Asking, by what it is about. */
  fall?: Line[];
  short?: Line[];
  road?: Line[];
  idle?: Line[];
  rates?: Line[];
  plots?: Line[];
  works?: Line[];
  ahead?: Line[];
  /** What has happened, what lies between us, a thing beside the point, a practical matter to end with. */
  tale?: Line[];
  past?: Line[];
  aside?: Line[];
  end?: Line[];
}
/** Plain text with {facts}. In a file of code also a function of the facts, which no other language can follow. */
export type Line =
  | string
  | {
      say: string | ((F: any) => string);
      when?: (F: any) => boolean;
      /** Two lines about one topic never stand in one letter. */
      topic?: string | string[];
      once?: boolean;
      first?: boolean;
      mid?: boolean;
      sore?: boolean;
      [more: string]: any;
    };

/** The facts used most. All of them, with what they say, are in trade/facts.mjs; `facts` in the base game's words lists
 *  them. */
export interface LetterFacts extends Facts {
  amount?: string;
  rate?: string;
  term?: string;
  hands?: string;
  price?: string;
  cash?: string;
  /** 'the marsh road', 'from Cray to Marrable', and the month of our answer. */
  old?: string;
  ends?: string;
  reply?: string;
  at?: string;
}

/** world.trade */
export interface Post {
  letters: Letter[];
  bargains: Bargain[];
  [more: string]: any;
}
export interface Offer {
  to: Id;
  firm?: Id;
  months: number;
  /** What we do, and what they do. k: now month lend buy supply bear share keep rates road plots let works. */
  give: Clause[];
  ask: Clause[];
}
export interface Clause {
  k: string;
  [more: string]: any;
}
export interface Letter {
  id: Id;
  t: number;
  until: number;
  state: 'open' | 'taken' | 'declined' | 'lapsed';
  to: Id;
  /** Left out: a letter that only tells something, from an event. */
  kind?: Reason;
  offer?: Offer;
  text: string;
  [more: string]: any;
}
export interface Bargain {
  id: Id;
  to: Id;
  state: string;
  give: Clause[];
  ask: Clause[];
  t: number;
  until: number;
  [more: string]: any;
}
