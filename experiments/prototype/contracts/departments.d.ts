// DEPARTMENTS: whatever the player can do, a department can do for them (docs/design/36-departments.md).
//
// PROVISIONAL, like play.d.ts: it has been played by nobody yet.
//
// A department decides at the end of each month, after everybody else, from the world and its seed and nothing else. It
// has no other way to do a thing than the player has: core/door.mjs, with the same quotes, costs and refusals. What
// becomes of what it decides is settled by the player's setting for that action: nothing, a proposal, or the deed.
//
// THE HEAD DECIDES HOW WELL, THE STAFF HOW MUCH OR HOW FAST. They are never mixed into one number. Both count as well
// when the player acts by hand: whoever asks lenders for money asks through Finance.
//
// NOBODY HAS A SHARE OF THE MONEY. Each head judges for themselves whether a thing is sound: `sound` in
// sim/departments/judge.mjs. Ability is how near they come to the truth, leanings are how much they would risk.
import type { Id, World } from './world';

export type Setting = 'hand' | 'ask' | 'run';
/** With a limit: above so many pounds it asks. */
export type ActSetting = Setting | { set: 'run'; upTo: number };

/** world.departments */
export interface Departments {
  of: { [dept: Id]: Dept };
  /** What the player wants of all of them: a word from BRIEFS in sim/departments/index.mjs. Left out: they go by their
   *  own leanings. */
  brief?: Brief;
  /** When the player last gave one, or took it back. Left out: never. */
  briefed?: number;
  /** What waits for a signature, oldest first. */
  proposals: Proposal[];
  /** What was done in our name, oldest first, the last five years. */
  done: Done[];
  /** Signed for, and can't be begun yet: a works whose street isn't finished. Counted as spent by everybody who reckons
   *  what we have (books(w).left). Left out: nothing. */
  promised?: Promised[];
  /** What the player decided, and when: 'road:cray-gant': 41. A department leaves it alone for a year. */
  ours: { [key: string]: number };
  /** What was laid before the player and lapsed unanswered, and when: 'build homes:cray': 41. Forgotten after two
   *  years, or once it is signed or refused. Left out: nothing. */
  lapsed?: { [actAndKey: string]: number };
  next: number;
}
export interface Promised {
  t: number;
  /** What is done when it can be, and what it will cost in pounds. */
  act: Id;
  args: { [name: string]: any };
  cost: number;
  /** The plot it waits for. */
  plot?: Id;
  [more: string]: any;
}
export type Brief = { aim: 'grow' | 'steady' | 'debt' } | { aim: 'keep'; place: Id };

export interface Dept {
  /** Nobody: then the longest-serving clerk acts, who is not much good at it. */
  head: Head | null;
  /** Clerks at work, and how many it is to have. Of a department that is made of gangs (Works): its gangs. Then
   *  `want` and the money for the roads are the same thing, and nobody sets one without the other (sim/gangs.mjs,
   *  setGangs). */
  staff: number;
  want: number;
  /** The clerks of a department that is made of gangs. Overhead: in the bill, and shown nowhere. */
  office?: number;
  /** The player has said how many. */
  fixed?: boolean;
  set: Setting;
  /** Actions that don't go by the department's setting. */
  sets: { [act: Id]: ActSetting };
  brief?: Brief;
  briefed?: number;
  /** What it is busy with, in a few words, for the page. */
  doing?: string;
  /** Its own memory between months. Plain data, and nobody else writes here. */
  notes: { [more: string]: any };
}

/** A gang of Works: world.econ.gangs, in the order in which they were taken on. They are all the men who are paid
 *  out of what is spent on the roads (econ.budget.roads), so many gangs are so many pounds a month:
 *  econ.budget.gangs is how many there are to be. The act `station { gang, road | place | site }` sends one
 *  somewhere.
 *
 *  The page can show one as it stands here: `${foreman}, ${men} men. ${doing} since ${when(since)}` */
export interface Gang {
  /** 'g1'. Never used again for another. */
  id: Id;
  /** Who leads it, by name. */
  foreman: string;
  /** With the foreman. Fewer than usual when they weren't paid. */
  men: number;
  /** The one thing it is at this month. null: taken on this month, or there is nothing to do. */
  at:
    | { kind: 'road'; road: Id } // upkeep
    | { kind: 'streets'; place: Id } // those of a town
    | { kind: 'job'; site: Id; road?: Id; place?: Id } // a road or streets being laid, a house pulled down: econ.sites
    | { kind: 'relief'; place: Id } // it leads the relief work there
    | null;
  /** The same in a few words: 'Mending the road from Marrable to Cray'. */
  doing: string;
  /** The month in which it began there. */
  since: number;
  /** The month in which somebody sent it there. For a year it is left alone, or until the job is done. Left out: it
   *  goes where the head of Works wants it. */
  sent?: number;
}

export interface Head {
  id: Id;
  name: string;
  since: number;
  /** 0 to 1, for each department, because a good treasurer may be a poor builder. .5 is what the game was balanced with
   *  before there were departments. The player sees them in five steps, and of somebody who
   *  isn't here yet only what the Chief of Staff takes them for (sim/departments/traits.mjs). */
  able: { [dept: Id]: number };
  /** -1 to 1. */
  leans: {
    /** Thrift, or daring. How much they would stake. */
    daring: number;
    /** Leave it to owners, or do it ourselves. */
    public: number;
    /** What pays, or what people need. */
    care: number;
  };
  /** Working life, for the page. */
  life?: string[];
  [more: string]: any;
}

/** A face that somebody may be given: portraits/list.json, by name. Whoever is first heard of first chooses, by sex and
 *  by age, and keeps it. Nothing of it stands in the record (page/portraits/faces.mjs). */
export interface Portrait {
  sex: 'man' | 'woman';
  /** How old they look. */
  age: number;
  /** The picture, four wide and five high, the eyes two fifths from the top. A file beside the list, as the next. */
  file: string;
  /** The same in dots on a clear ground, for the newspaper. */
  halftone?: string;
  /** In which years somebody could look like this. */
  years?: { from?: number; until?: number };
  /** Where it is from, and why it may be used. */
  source?: any;
}

interface Deed {
  id: Id;
  t: number;
  dept: Id;
  act: Id;
  args: { [name: string]: any };
  /** Why, in a sentence or two that the player reads. What it is for, and not the sums. */
  why: string;
  /** What the head thinks it costs and what will come of it. Their own guess: it may be wrong. */
  cost?: number;
  expects?: string;
  /** What it is about, as 'road:cray-gant': for the map, and so that it isn't proposed twice. */
  key: string;
}
export interface Proposal extends Deed {
  /** It lapses then. Nothing waits for it. */
  until: number;
  /** The month in which the same thing lapsed the last time. Left out: it is new. */
  again?: number;
}
export interface Done extends Deed {
  /** The player signed it. Left out: it was done without asking. */
  signed?: true;
  /** What it made: { loan: 'l3' }. */
  made?: { [what: string]: any };
}

/** One department, as sim/departments/<id>.mjs enters it. */
export interface Department {
  name: string;
  /** Clerks for each thousand people in the region, as a rule. */
  clerks: number;
  /** It is made of gangs, and its clerks are overhead. */
  gangs?: true;
  /** Settings when a game begins. */
  set: Setting;
  sets?: { [act: Id]: ActSetting };
  /** Who heads it on the first day. */
  first?(w: World): Head;
  /** Once a month. Looks at a handful of possibilities and no more: 0.3 ms. */
  decide(w: World, me: Me): void;
}

/** What a department is handed. */
export interface Me {
  id: Id;
  dept: Dept;
  head: Head | null;
  /** 0 to 1. Of the head, or of the clerk who acts. */
  able: number;
  /** Clerks against what is usual for a region of this size, or gangs against those that hold its roads: 1 as usual.
   *  Never below .25. */
  strength: number;
  /** -1 to 1, with the brief taken into account. */
  leans: Head['leans'];
  brief?: Brief;
  notes: { [more: string]: any };
  quote(act: Id, args?: object): { ok: boolean; why: string; cost?: number; [figure: string]: any };
  /** Is this left to the department at all? 'hand' means no: don't trouble to work it out. */
  setting(act: Id, cost?: number): Setting;
  /** Has the player decided this within the year, or refused it? Then it is left alone. */
  ours(key: string): boolean;
  /** Does it, proposes it, or nothing, by the setting. */
  put(
    act: Id,
    args: object,
    about: { why: string; expects?: string; cost?: number; key?: string; months?: number },
  ): { ok: boolean; done?: boolean; asked?: boolean; why?: string; [made: string]: any };
  /** How a true figure looks to this head. judge.mjs. */
  guess(what: string, truth: number, o?: { spread?: number; rosy?: 1 | -1 }): number;
  sound(project: Project): Verdict;
}

/** Something that is to be judged. True figures: each head sees them in their own way. */
export interface Project {
  /** What it is about, so that the same head sees it the same way next month. */
  key: string;
  cost: number;
  /** Pounds a month that come back, once it is running, and after how many months that is. */
  brings?: number;
  after?: number;
  /** What it is worth besides money, in pounds: a town that doesn't empty. Each head weighs it by `care`. */
  worth?: number;
  /** A loan that goes with it. */
  loan?: {
    amount: number;
    months: number;
    rate: number;
    /** Nothing is paid back until the last month. */ bond?: boolean;
  };
}
export interface Verdict {
  ok: boolean;
  why: 'sound' | 'dear' | 'poor' | 'bare' | 'pinched';
  /** What they think. */
  cost: number;
  brings: number;
  /** Months of everything we pay that would be left in hand at the worst moment. */
  left: number;
}

// ---- PROPOSED: a department as an entry of a pack. Nothing reads this yet
//
// One file is one entry, departments/<name>.mjs, and its name is the file's: harbour:harbour. The four of the base game
// become such files as they are (`Department` above is the same but for what is marked new), and get nothing that a
// mod's doesn't.
//
//     /** @type {import('../../../contracts').Departments.Entry} */
//     export default {
//       name: { 1904: 'Harbour Board', 1948: 'Ports' },
//       clerks: 0.5, people: 'works', set: 'ask',
//       acts: ['harbour:dredge'],
//       decide(world, me, game) {
//         const silt = world.mods.harbour.silt;
//         if (silt > me.guess('silt', 2)) me.put('harbour:dredge', {}, { why: 'The boats touch the ground.' });
//       },
//     };
//
// WHOSE ACTS. An act says whose it is (`dept` in acts.d.ts). A department may also name acts that belonged to somebody
// else: so Housing takes `build homes` from Economic Planning, which then no longer does it, for to whoever isn't
// asked me.setting() says 'hand'. Of two that name the same act the later pack has it, and the list of mods says so.
//
// ANOTHER WAY OF THINKING. `instead: 'finance'` takes the place of one that is there: same chair, same clerks, same
// papers. What the entry leaves out stays as it was, decide() too, and decide() gets `theirs`, which lets the one it
// stands for decide. So it may think before or after them, only in some months, or not ask them at all:
//
//     export default {
//       instead: 'finance',
//       decide(world, me, game, theirs) { if (world.econ.bank < 6) theirs(); },   // in dear years it does nothing
//     };
//
//   If two mods stand for the same one, both hold: the later one's `theirs` is the earlier one.
//
// ONLY NUMBERS. What ability and clerks are worth are numbers of the entry (`terms`), so a mod without code can change
// them: "changes": { "departments/finance": { "clerks": 3, "terms": { "interest": 1 } } }.
//
// THE PLAYER'S SETTINGS hold for a mod's department as for ours, for each act. `set` and `sets` of an entry are only
// what a game begins with, and a mod's may not begin on 'run': it is for the player to leave something to a department.
// So an entry with 'run' in it is a fault, but in the base game, whose few are the user's own choice.
//
// WITHOUT ITS MOD a department is an empty room: its head and clerks stay in the world and are paid, its papers lapse,
// its acts can't be had, and the page says whose mod is missing. Code isn't lent (save.d.ts).
import type { Ask, Game } from './game';
import type { Chosen, Curve } from './time';

export interface Entry extends Pick<Chosen, 'years' | 'timeline' | 'known'> {
  /** New. What stands on the door, by the year if it changes. */
  name?: string | { [from: number]: string };
  /** New: by the years too, since offices grow. */
  clerks?: Curve;
  /** New. Which of the four its heads and clerks are like: what trades they come from, and how their lives are told.
   *  Left out: 'staff'. */
  people?: Id;
  /** 'hand' or 'ask'. Never 'run' in a mod: see THE PLAYER'S SETTINGS. */
  set?: Setting;
  sets?: { [act: Id]: ActSetting };
  /** New. Acts that are its own, whoever had them. Those that name it in their `dept` needn't stand here. */
  acts?: Id[];
  /** New. Decides after this one. Left out: after the four, which go staff, finance, works, planning. */
  after?: Id;
  /** New. It stands for one that is there. */
  instead?: Id;
  /** New. What ability and clerks do, by names that the acts and rules ask for. Of the four, today constants in
   *  finance-terms.mjs and works-terms.mjs: interest 2, share .4; craft .8, out 1. */
  terms?: { [name: string]: number };
  /** Who heads it on the first day. Left out: somebody middling from the office, as with the four. */
  first?(world: World, game: Ask): Head;
  /** New: `game`, the public door, in the hands of its mod, and `theirs`. */
  decide?(world: World, me: Me & Seen, game: Game, theirs: () => void): void;
}

/** What a department's own code needs besides Me. All four import it from the rules today. */
export interface Seen {
  /** What we have, get, pay and owe, and what is promised already. Facts that every head knows (books() in
   *  judge.mjs). */
  readonly books: {
    cash: number;
    income: number;
    outgo: number;
    service: number;
    owed: number;
    left: number;
  };
  /** Its own numbers, with every change. */
  readonly terms: { [name: string]: number };
}

/** On what terms things are done while this head and these clerks are there, whoever gives the order. New in `Ask`, as
 *  game.office('finance'): for an act's plan, a step and a sheet. Null if there is no such department. */
export type Office = (dept: Id) => {
  /** 0 to 1, and clerks against what is usual: as in Me. */
  able: number;
  strength: number;
  head: string | null;
  terms: { [name: string]: number };
} | null;
