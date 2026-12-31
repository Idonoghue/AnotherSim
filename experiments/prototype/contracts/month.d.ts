// THE MONTH: named steps, one after the other, and then the events are told.
//
// The base game's steps, in the order in which the present code does them:
//   outside   prices, trade and money Outside, and the harvest
//   prices    what everything costs in each place
//   offer     whoever has money says how many hands they will pay for
//   hire      people take the work
//   buy       works and builders buy what they need
//   live      rent, rates, and what people spend
//   shops     shops stock up; what nobody here wants is sent out
//   make      this month's goods go into the yard, to be sold next month
//   bills     repairs, interest, our own people, wear of the roads
//   books     every works closes its month
//   decide    works, owners and landlords decide
//   build     building goes on
//   move      people come and go
//   letters   the post
// Only `hire` has been written as a step so far. The others stand here so that you can say where yours belongs.
//
// One file is one step (steps/<name>.mjs) or one event (events/<name>.mjs). An event without `when` is only data and
// may stand in pack.json.
import type { Ask, Game } from './game';
import type { Curve, Deed, Strand, Years } from './time';
import type { Facts } from './words';
import type { Id, World } from './world';

/** Say one of after, before and instead. If two mods want to stand instead of the same step, the later one does, and
 *  the game says so. Until step 4 only `hire` can be replaced, and every other step of a mod runs after `letters`, one
 *  after the other. */
export interface Step {
  after?: Id;
  before?: Id;
  instead?: Id;
  /** Tables it writes to: 'firms', 'econ.at', and for your own 'mods.<id of your mod>' or only 'mods'. Whatever
   *  game.pay() moves counts too. A test fails if it writes to any other. */
  writes: string[];
  run(world: World, month: Month, game: Game): void;
}

/** What one step leaves for the next. It is gone when the month is over, and never saved. */
export interface Month {
  /** People and homes in each place, counted from the record at the beginning of the step. */
  places: { [place: Id]: { people: number; homes: number; lived: number } };
  /** Between any two places: kilometres, and pounds to cart a tonne. */
  ways: { [from: Id]: { [to: Id]: { km: number; c: number; via: Id[] } } };
  /** Only `hire` has any. For every other step the list is empty. */
  offers: Job[];
}
/** Work that somebody would pay for this month. */
export interface Job {
  payer: Id;
  place: Id;
  /** Months of work wanted, and what one is paid. */
  n: number;
  wage: number;
  /** Builders told off to the job already, from each place. */
  crew?: { [place: Id]: number };
  /** Written by `hire`: who came, for how many there was no money, and how many could not be found. */
  got?: number;
  dry?: number;
  short?: number;
}

/** Something to be told when it happens, in the news or in a letter. It may also do something to time: slow it, cut
 *  off trade, turn to another timeline. Whatever does more is a step.
 *
 *  It is told once, and again only after it has stopped being so in between. If it can be so for several things at
 *  once, `when` gives a list; they are told apart by building, firm, plot, field, road, place or who, the first of
 *  these that is in the facts. */
export interface Event {
  /** When it can happen. `chance` is for the years in which it is usual, and falls off with them at both ends. */
  years?: Years;
  /** Left out: history. 'any' for what can happen on every course, as a school shut or a road worn out. */
  timeline?: Id;
  /** Only if another timeline had got so far: time.d.ts, Chosen. */
  known?: { [timeline: Id]: number };
  /** A word for its sort, so that a timeline can make all of them likelier or rule them out: 'sickness'. */
  kind?: string;
  /** Goods without which it can't happen. */
  needs?: Id[];
  /** 'calendar' if it belongs to a date in history. Left out: it goes by the state of the art of what happens in the
   *  world (`events`), or of the strand it names. So where the world stands still at 1904 no motor kills anybody. */
  by?: 'calendar';
  strand?: Strand;
  /** How likely it is in any one month, 0 to 1. Left out: certain, as soon as it is so. */
  chance?: Curve;
  /** It happens once in a game and never again. */
  once?: boolean;
  /** 1 to 12, if it can only happen in one month of the year. */
  month?: number;
  /** How many months it has to have been so already. 12: "for a year now". Left out: it is told at once. */
  after?: number;
  /** The facts if it is so, or nothing. Asked every month. place, building, firm, road among the facts take the reader
   *  there. Left out: its years and its chance decide alone, and then it can stand in pack.json. */
  when?(world: World, game: Ask): Facts | Facts[] | null | false | undefined;
  /** The key of its words, or one of several, if the facts decide it. */
  tells: string | ((facts: Facts) => string);
  /** The owner who writes it to us, as a letter that asks for no signature. Left out: it stands in the news.
   *  Nobody writes more than one letter a month; what falls due in the same month is told by that one. */
  from?: Id;
  /** What it does to time: time.d.ts. */
  does?: Deed[];
  /** For an event that diverts, and then it must: the timelines from which it may. It can't happen on any other. So of
   *  two mods that don't know of each other the second has no turn, unless it names the first one's timeline here. */
  parents?: Id[];
}
