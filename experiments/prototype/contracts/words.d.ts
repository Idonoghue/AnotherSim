// WORDS: everything that is read, in tables. words/en.json, words/de.json: one file for each language.
//
// Rules never make sentences. They say a key and the facts, { say: 'borrow.done', amount: 2000, rate: 4.5 }, and the
// table has the sentence:
//
//   "borrow.done": "{amount:pounds} at {rate:percent}[. We have missed {missed:payments} in five years]"
//
//   {amount:pounds}   the fact, written as the format says. Without a format it stands as it is
//   [ ... ]           left out if a fact in it isn't there. A letter's whole line is left out in the same way
//   The first letter of a sentence becomes a capital by itself
//
// Names and labels stand in English where they are used: a layer's name in the layer, a sheet's figures in the sheet.
// Another language gives them by their path, "layers/near.name": "Wege". What it doesn't give stays English.
import type { Voice } from './play';
import type { Id } from './world';

/** Values that aren't there (undefined, null, false, '') make the line or the brackets that name them fall away. */
export type Facts = { [name: string]: string | number | boolean | null | undefined };
export type Said = { say: string } & Facts;

/** How the base game writes numbers. A language brings its own set. */
export type Format =
  | 'number' // 1,250
  | 'few' // seven, 38
  | 'pounds' // £1,250
  | 'money' // £7 11s 5d
  | 'percent' // 4½ per cent
  | 'hundred' // 87 per cent, from 0.87
  | 'tons'
  | 'acres'
  | 'miles' // from kilometres
  | 'years' // two years, from months
  | 'months' // nine months
  | 'payments' // two payments
  | 'when' // March 1904, from t
  | 'lender' // the savings bank, lenders Outside
  | 'name'; // of a person, works, place, good, trade or kit, from its id

export interface Wording {
  say: string;
  years?: import('./time').Years;
  timeline?: Id;
  known?: { [timeline: Id]: number };
  /** In the newspaper: only when these facts are there, or aren't: 'many !ours'. What there is to go by stands at the
   *  head of packs/base-1904/paper/index.mjs. */
  if?: string;
}

export interface Words {
  /** Sentences by key. Several wordings, each with its years: [{ "say": "...", "years": { "from": 1925 } }]. A list is
   *  added to the wordings there are, a plain sentence takes the place of them all. Which one somebody uses goes by
   *  when they learnt to write, so the paper changes with its editor and not on New Year's Day. */
  say?: { [key: string]: string | Wording[] };
  /** Names by path, where the one worked out from the id won't do: "goods/print": "Newspapers". */
  names?: { [path: string]: string };
  /** How each correspondent writes, by owner. */
  voices?: { [owner: Id]: Voice };
  /** The facts a letter may name. The base game lists them, and a voice that names another is told so. */
  facts?: string[];
  /** A language of its own only: how numbers are written in it. */
  formats?: { [name: string]: (x: any, name: (id: Id) => string) => string };
}
