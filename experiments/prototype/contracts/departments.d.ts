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
  /** Clerks at work, and how many it is to have. */
  staff: number;
  want: number;
  /** The player has said how many. */
  fixed?: boolean;
  set: Setting;
  /** Actions that don't go by the department's setting. */
  sets: { [act: Id]: ActSetting };
  brief?: Brief;
  /** What it is busy with, in a few words, for the page. */
  doing?: string;
  /** Its own memory between months. Plain data, and nobody else writes here. */
  notes: { [more: string]: any };
}

export interface Head {
  id: Id;
  name: string;
  since: number;
  /** 0 to 1, for each department, because a good treasurer may be a poor builder. .5 is what the game was balanced with
   *  before there were departments. The player never sees these numbers, only a working life and what comes of it. */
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
  /** Clerks against what is usual for a region of this size: 1 as usual. Never below .25. */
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
