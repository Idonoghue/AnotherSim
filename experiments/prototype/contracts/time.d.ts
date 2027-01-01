// TIME. Everything changes with the years by default, and nothing pops: a thing changes when it is renewed, and only
// the part that is. What is made anew is chosen from what is usual by then. docs/design/35-time.md says why.
//
// Four things are kept apart:
//   the calendar              world.t. It never stops. Ages, seasons, wear and contracts go by it
//   the state of the art      how far the world has got, as a year, for each strand by itself
//   what can be had           what the Outside sends and what is made here
//   a thing's own date        the state of the art on the day it was made. It keeps it for as long as it stands
import type { Goods, Id } from './world';

/** What moves on together. `events` is what happens in the world. A mod may name another in the job it adds. */
export type Strand =
  'building' | 'streets' | 'transport' | 'works' | 'goods' | 'paper' | 'speech' | 'events' | (string & {});

/** When something is made new. All of it may be left out: then it always was and always will be.
 *
 *      "years": { "from": 1908, "usual": 1925, "fading": 1955, "until": 1970 }
 *
 *  From 1908 it can be chosen, seldom at first. From 1925 it is as likely as it gets, from 1955 less so, and after 1970
 *  nobody makes it new, unless nothing that came later can be had: then the last that was given up comes back.
 *  One number is enough. Then the ends are soft by themselves: usual twelve years after from, fading from fifteen
 *  years before until.
 *  They are years of the state of the art and not of the calendar, and of the entry's own timeline: 1908 of history, or
 *  year 5 of salvage. */
export interface Years {
  from?: number;
  usual?: number;
  fading?: number;
  until?: number;
  /** How likely it is at both ends, beside once it is usual. Left out: 0.04, one in twenty-five. */
  seldom?: number;
}
/** A number, or how it goes with the years, in a straight line from one to the next: { "1904": 11, "1925": 6 }. */
export type Curve = number | { [year: string]: number };

/** Fields that anything has that can be chosen: goods, trades, kits, styles, surfaces, materials, signs, forms. */
export interface Chosen {
  years?: Years;
  /** The timeline it belongs to. Left out: history. 'any' fits every course, and its years are the calendar's. */
  timeline?: Id;
  /** For an entry of another timeline: only if the one it branched from had got so far by then.
   *  { "history": 1925 }: houses of old motor bodies, where there were motors. */
  known?: { [timeline: Id]: number };
  /** Goods that have to be to hand, for it to be made and to go on working. What it uses it needs anyway. */
  needs?: Id[];
  /** How often it is chosen beside the others that are there for the same job, once it is usual. Left out: 1, as often
   *  as any one of them, so beside one other in half of all cases. 9 beside one other: in nine cases of ten, the rule
   *  with exceptions. While it isn't usual yet it is seldom all the same. */
  often?: number;
}

/** Registry `jobs`: something that gets done again and again, and each time with whatever is right by then. An entry
 *  says with `for` which job it is there for. */
export interface Task {
  strand: Strand;
  /** Where to look for what can do it: 'kits', 'surfaces', 'materials', 'signs', 'lamps', 'forms'. */
  from: string;
  /** Years until it is done again, the shortest and the longest. Each thing has its own, by the seed. A surface that
   *  wears half as fast lasts twice as long. */
  lasts: [number, number];
  /** A part of a building that is renewed by itself. If nothing is there for the job, the kit draws it as it likes. */
  part?: boolean;
  /** Neighbours go on matching: a row of houses, the two sides of a street. */
  match?: boolean;
}

/** What a thing remembers of the day it was made, whole or by part. It is written down when it is made and never worked
 *  out again. If it were, a new entry or a year gone by would change houses that have stood for years. */
export interface Made {
  /** The state of the art on that day, and its timeline if that isn't history. */
  at: number;
  on?: Id;
  /** What was chosen: a style, a surface, a material, a form. */
  look?: Id;
}
/** 'whole', and the parts that were chosen by themselves or renewed since: the front of a shop, its sign, a roof. */
export type Parts = { whole: Made; [part: string]: Made };

/** A course that a world may take, with years of its own: "timelines": { "salvage": { "strands": { "speech": 10 } } }.
 *  History is one like any other; the base pack brings it. What belongs to a timeline are the entries, events and
 *  wordings that say "timeline": "salvage", with windows in its years. A game is on exactly one at a time. An event
 *  turns it to another with the deed `divert`, and has to name its `parents`, the timelines from which it may. */
export interface Timeline {
  name?: string;
  /** Where nothing is known but what is its own. Left out: what was known where it branched goes on being known. */
  alone?: boolean;
  /** Of which strands it goes on being known, if not of all. */
  carries?: Strand[];
  /** Years a year. Left out: 1. */
  pace?: Curve;
  /** Strands that show it only from this year of it. Until then they stay as they were on the day it branched. null:
   *  they never do. */
  strands?: { [strand: string]: number | null };
  /** How likely events are on it, beside elsewhere: by name or by their `kind`. 0 rules one out. */
  chances?: { [event: string]: Curve };
}

/** world.time. Left out: the game is in history, goes with the calendar, and everything can be had. An ordinary game
 *  has none. */
export interface Time {
  /** The timelines the game has been on. The last is the one it is on. */
  path: Stretch[];
  /** What holds a strand back. The slowest counts. Whoever put one there takes it away again, so a player's freeze and
   *  a catastrophe don't undo each other. */
  holds: { [strand: string]: Hold[] };
  /** What the Outside doesn't send, and doesn't take. */
  short: Short[];
  /** Deeds that are still to come. `from`: the event's parents, if it diverts. */
  coming: { t: number; by: Id; deed: Deed; from?: Id[] }[];
}
export interface Stretch {
  on: Id;
  /** The month it began, and the year of its own that it began with. */
  began: number;
  year: number;
  /** Months that a strand has lost since. The state of the art is year + (months since - lost) / 12, so nothing has to
   *  be written down while a strand goes with the calendar. */
  lost: { [strand: string]: number };
  /** How far each strand had got when it was left. What was known then stays known, as likely as it was. */
  left?: { [strand: string]: number };
}
export interface Hold {
  by: Id;
  /** Years a year. 0: it stands still. */
  pace?: number;
  /** It goes no further than this year. A freeze is one of these. */
  at?: number;
  /** The month it ends. Left out: when it is taken away. */
  until?: number;
}
export interface Short {
  by: Id;
  goods: 'all' | Id[];
  until?: number;
}

/** What an event may do to time. Several in a list; `in`: so many months later; `months`: for so long, else for good.
 *
 *      "does": [{ "short": "all", "months": 96 }, { "pace": 0, "months": 24 }, { "divert": "salvage", "in": 24 }] */
export interface Deed {
  in?: number;
  months?: number;
  /** Strands, if not all of them. */
  strands?: Strand[];
  /** The state of the art goes at this pace. */
  pace?: number;
  /** It goes no further than this year. */
  at?: number;
  /** These can't be had from Outside, nor sold there. */
  short?: 'all' | Id[];
  /** The world takes another course, from wherever it has got to. No house looks different on that day. If it was on
   *  that timeline before, it takes it up where it left it, or at `year`. */
  divert?: Id;
  year?: number;
}

/** How a scenario begins: { "frozen": 1912 }, a year that may lie before its first day or after it;
 *  { "frozen": { "building": 1912 } }; a world that is behind; or another timeline, in a year of its own:
 *  { "on": "salvage", "year": 30 }. */
export interface TimeAtStart {
  on?: Id;
  year?: number;
  frozen?: number | { [strand: string]: number };
  /** Years behind the calendar. */
  behind?: { [strand: string]: number };
}

// ---- Entries that are made of nothing but looks
//
// The shaders that draw them read numbers from a table, and a new entry is another row. What they can't do from a table
// stands in README.md: a sixteenth surface, a fourth kerb, a pattern that isn't one of theirs.

/** What a road, a street or a yard is laid with. */
export interface Surface extends Chosen {
  like?: Id;
  /** Jobs: road, hard road, main, street, lane, steps, path. `list jobs` says which streets each of them means. */
  for: string[];
  /** Tonnes a kilometre. If one of them can't be had, it isn't chosen. Its price doesn't weigh in the choice: that goes
   *  by the years and by `often`. Whoever has it laid pays for it: the Administration for roads and streets, next
   *  month and where the work is. Without the money it isn't laid. */
  uses?: Goods;
  /** How fast it wears beside gravel. Hard stone 0.4. */
  wears?: number;
  /** What the footway beside it is of, and the kerb: none, stone, timber. */
  footway?: Id;
  kerb?: 'none' | 'stone' | 'timber';
  look: {
    /** One the shader has: mud macadam setts cobbles paviour flags planks cinder earth grass road conc tar walk. */
    pattern: string;
    colour: string;
    /** How deep wheels cut into it: 0 not at all, 1 mud. */
    ruts?: number;
    /** Where two cross, the higher runs through. 0 to 9. */
    rank?: number;
  };
}
/** What a wall, a roof or a thing is made of: one of the shader's patterns, with colours and sizes. */
export interface Material extends Chosen {
  like?: Id;
  /** Jobs: roof, windows, paint. Left out: only for drawings that ask for it by name. */
  for?: string[];
  pattern: string;
  colour?: string;
  second?: string;
  /** Sizes and shares, by the names in `list materials`. */
  settings?: { [name: string]: number };
}
/** Words painted on a wall: up to three lines of sixteen letters. Capitals, & and '. */
export interface Sign extends Chosen {
  /** Jobs: the kinds of shop, inn, and the kits of works. */
  for: string[];
  lines: string[];
  /** Only while this owner has an open works. 'administration': on a works of ours. */
  owner?: Id;
}
/** What lights a street. Today's picture has one kind at a time for the whole region. */
export interface Lamp extends Chosen {
  for: string[];
  colour: number[];
  reach: number;
}
/** PROVISIONAL: a printed form or a sort of letter paper. The page decides what it can draw of it. */
export interface Form extends Chosen {
  for: string[];
  /** printed, copperplate, plain or typed. */
  hand: string;
  paper?: string;
  head?: string;
}
