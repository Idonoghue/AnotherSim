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
  /** Those whose mod isn't here at present. They are paid, and wait for it. */
  away?: { [dept: Id]: Dept };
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
  /** What it was called last month, if it came with a mod or its name goes with the years. */
  name?: string;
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
  /** What it brings in, pounds a month, after how many months, and what it is worth besides: as in Project. The sheet
   *  shows it as the head sees it. Given with the proposal, or said by `weigh` when the sheet asks. */
  brings?: number;
  after?: number;
  worth?: number;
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
  /** And had changed it before: args are those of what was done. */
  changed?: true;
  /** What it made: { loan: 'l3' }. */
  made?: { [what: string]: any };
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
  /** Only in weigh() and objects(): the month in which it was laid before the player. What the head takes things for is
   *  as it was then. */
  at?: number;
  quote(act: Id, args?: object): { ok: boolean; why: string; cost?: number; [figure: string]: any };
  /** Is this left to the department at all? 'hand' means no: don't trouble to work it out. */
  setting(act: Id, cost?: number): Setting;
  /** Has the player decided this within the year, or refused it? Then it is left alone. */
  ours(key: string): boolean;
  /** Does it, proposes it, or nothing, by the setting. */
  put(
    act: Id,
    args: object,
    about: {
      why: string;
      expects?: string;
      cost?: number;
      brings?: number;
      after?: number;
      worth?: number;
      key?: string;
      months?: number;
    },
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

// ---- A department as an entry of a pack
//
// One file is one entry, departments/<name>.mjs, and its name is the file's: harbour:harbour. The four of the base game
// are such entries (packs/base-1904/departments.mjs) and get nothing that a mod's doesn't.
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
// else: so a Relief Office takes `relief` from Economic Planning, which then no longer does it, for to whoever isn't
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
// So an entry with 'run' in it is a fault, but in the base game, whose few are the user's own choice. Nor can code
// sign, refuse, leave something to a department or give a directive: such an act is refused, and what code has written
// to the settings by itself is put back.
//
// CHANGED BEFORE IT IS SIGNED. Of a project (the act `project`) the player may leave out steps, change the amounts in
// them, and do without the loan, whoever proposed it. What needs a step goes with it: what stands on ground that the
// step lays out or buys. If that can't be seen from the arguments, the step says so: { act, args, needs: [0] }. Which
// amounts of an act of yours can be changed is said by the act: `vary` in acts.d.ts.
//   What is left has other costs, brings in something else, and others may think otherwise of it. So two more functions
//   may stand in an entry. They only answer, as often as the sheet asks: nothing can be put, and notes are a copy.
//
//     export default {
//       weigh(world, me, paper) {                          // of a project of yours: what is it worth now?
//         const boats = paper.args.steps.filter(s => s.act === 'harbour:boat').length;
//         return { brings: 12 * boats, worth: 300 };
//       },
//       objects(world, me, paper) {                        // of somebody else's: are you against it?
//         return paper.cost > 5000 ? 'We have no money for that' : null;
//       },
//     };
//
//   Without weigh(), what was given with the proposal (`brings`, `worth`) goes by the part of the cost that is left.
//
// WITHOUT ITS MOD a department is an empty room (`away`): its head and clerks stay in the world and are paid, its
// papers lapse, its acts can't be had, and the page says whose mod is missing. Code isn't lent (save.d.ts). With the
// mod back they go on where they were.
//
// WHEN IT COMES. With years it is set up in the first of them, as a Housing Department in 1919, and the news says so.
// Once there it stays. One that stands for ours does so only in its years, but its numbers hold all the time. Years are
// those of what happens in the world (`events`), so where time stands still at 1904 nobody thinks of one. Switched on
// in the middle of a game it is there from then on.
//
// WHAT FAILS. A decide() that breaks off is left out for that month and told of once; if it stood for another, that one
// decides. It changes the world by me.put() alone, or by game.act(), and keeps in me.notes what it has to remember.
// me.dept.doing is what its sheet says it is at.
import type { Ask, Game } from './game';
import type { Chosen, Curve } from './time';

export interface Entry extends Pick<Chosen, 'years' | 'timeline' | 'known'> {
  /** What stands on the door, by the year if it changes. */
  name?: string | { [from: number]: string };
  /** Clerks that are usual for each thousand people, by the years too, since offices grow. Left out: 1. */
  clerks?: Curve;
  /** It is made of gangs, and its clerks are overhead. Only Works is. */
  gangs?: boolean;
  /** Which of the four its heads and clerks are like: what trades they come from, and how their lives are told.
   *  Left out: 'staff'. */

  people?: Id;
  /** 'hand' or 'ask'. Never 'run' in a mod: see THE PLAYER'S SETTINGS. */
  set?: Setting;
  sets?: { [act: Id]: ActSetting };
  /** Acts that are its own, whoever had them. Those that name it in their `dept` needn't stand here. */
  acts?: Id[];
  /** Decides after this one. Left out: after the four, which go staff, finance, works, planning. */
  after?: Id;
  /** It stands for one that is there. */
  instead?: Id;
  /** What ability and clerks do, by names that the acts and rules ask for. Finance has interest 2 and share .5, Works
   *  has craft .8 and out 1: what they mean stands in finance-terms.mjs and works-terms.mjs. */
  terms?: { [name: string]: number };
  /** Who heads it on the first day. Left out: somebody middling from the office, as with the four. */
  first?(world: World, game: Ask): Head;
  /** What comes of something it has proposed, true figures as in Project: for the sheet, and again when the player has
   *  changed it. Null: no money. */
  weigh?(world: World, me: Me & Seen, paper: Paper, game: Ask): Weighed | null;
  /** Is it against a project of another department, as the player has changed it? Why, in a sentence. Null: no. */
  objects?(world: World, me: Me & Seen, paper: Paper, game: Ask): string | null;
  /** Once a month. `game` is the public door in the hands of its mod. */
  decide?(world: World, me: Me & Seen, game: Game, theirs: () => void): void;
}

/** What lies before the player, as it would be signed now. */
export interface Paper {
  act: Id;
  args: { [name: string]: any };
  /** As it was proposed. */
  was: { [name: string]: any };
  key: string;
  /** What the quote says it costs, and in how many months it is done. */
  cost: number;
  months?: number;
  /** For objects(): what whoever proposes it says of it. */
  brings?: number;
  after?: number;
  worth?: number;
  [more: string]: any;
}
export interface Weighed {
  /** Pounds a month, after how many months (left out: once it is done), and what it is worth besides. */
  brings: number;
  after?: number;
  worth?: number;
  /** What it is called now, why it is wanted, and what they expect. Left out: as it was proposed, without `expects` if
   *  a step is another. */
  say?: string;
  why?: string;
  expects?: string;
}

/** What a department's own code needs besides Me. */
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

/** On what terms things are done while this head and these clerks are there, whoever gives the order. In `Ask`, as
 *  game.office('finance'): for an act's plan, a step and a sheet. Null if there is no such department. */
export type Office = (dept: Id) => {
  /** 0 to 1, and clerks against what is usual: as in Me. */
  able: number;
  strength: number;
  head: string | null;
  terms: { [name: string]: number };
} | null;
