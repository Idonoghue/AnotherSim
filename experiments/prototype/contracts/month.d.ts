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
// One file is one step (steps/<name>.mjs) or one event (events/<name>.mjs).
import type { Ask, Game } from './game';
import type { Facts } from './words';
import type { Id, World } from './world';

/** Say one of after, before and instead. If two mods want to stand instead of the same step, the later one does, and
 *  the game says so. */
export interface Step {
  after?: Id;
  before?: Id;
  instead?: Id;
  /** Tables it writes to: 'firms', 'econ.at', 'mods.mine'. A test fails if it writes to any other. */
  writes: string[];
  run(world: World, month: Month, game: Game): void;
}

/** What one step leaves for the next. It is gone when the month is over, and never saved. */
export interface Month {
  /** People and homes in each place, counted from the record. */
  places: { [place: Id]: { people: number; homes: number; lived: number } };
  /** Between any two places: kilometres, and pounds to cart a tonne. */
  ways: { [from: Id]: { [to: Id]: { km: number; c: number; via: Id[] } } };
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

/** Something to be told when it happens, in the news or in a letter. It only tells. What does something as well is a
 *  step.
 *
 *  It is told once, and again only after it has stopped being so in between. If it can be so for several things at
 *  once, `when` gives a list; they are told apart by building, firm, plot, field, road, place or who, the first of
 *  these that is in the facts. */
export interface Event {
  /** 1 to 12, if it can only happen in one month of the year. */
  month?: number;
  /** How many months it has to have been so already. 12: "for a year now". Left out: it is told at once. */
  after?: number;
  /** The facts if it is so, or nothing. Asked every month. place, building, firm, road among the facts take the reader
   *  there. */
  when(world: World, game: Ask): Facts | Facts[] | null | false | undefined;
  /** The key of its words, or one of several, if the facts decide it. */
  tells: string | ((facts: Facts) => string);
  /** The owner who writes it to us, as a letter that asks for no signature. Left out: it stands in the news.
   *  Nobody writes more than one letter a month; what falls due in the same month is told by that one. */
  from?: Id;
}
