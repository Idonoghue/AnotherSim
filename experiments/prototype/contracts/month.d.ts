// THE MONTH: named steps, one after the other, and then the events are told.
//
// The base game's steps, in their order (sim/steps/, one file each):
//   outside      prices, trade and money Outside, and the harvest
//   prices       what everything costs in each place
//   offer        whoever has money says how many hands they will pay for
//   hire         people take the work
//   buy          works and builders buy what they need
//   live         rent, rates, and what people spend
//   shops        shops stock up; what nobody here wants is sent out
//   make         this month's goods go into the yard, to be sold next month
//   bills        repairs, interest, our own people, wear of the roads
//   books        every works closes its month
//   decide       works and owners decide
//   build        building goes on
//   move         people come and go
//   settle       builders learn, landlords build, wages, rents and fortunes follow
//   letters      the post
//   events       what has happened is told
//   renew        what is worn out is made anew
//   accounts     the month goes into the books, and the next one begins: world.t is one more from here on
//   departments  the Administration's departments decide, and stand where the player does
//   paper        the newspaper of the month is made, and the telegrams
// Say where yours belongs.
//
// One file is one step (steps/<name>.mjs) or one event (events/<name>.mjs). An event without `when` is only data and
// may stand in pack.json.
import type { Ask, Game } from './game';
import type { Curve, Deed, Strand, Years } from './time';
import type { Facts } from './words';
import type { Id, World } from './world';

/** Say one of after, before and instead, with the name of one of ours or of a mod's ("cider:press").
 *
 *  instead: yours has the place of that step, and is handed it as `theirs`. Call theirs() and it is done as ever; so
 *  you may do something before it or after it, only in some months, or leave it out. If two mods stand for the same
 *  step both hold: the later one in the list is asked first, and its `theirs` is the earlier one. offer, buy, live,
 *  shops, make, bills, books and accounts leave something that later steps can't do without. Whoever stands for one
 *  of them has to call theirs(), or the game does and says so.
 *
 *  A step that fails is left out for that month, and the player is told once. If it stood for another, that one is
 *  done. The years before the first day have only ours. */
export interface Step {
  after?: Id;
  before?: Id;
  instead?: Id;
  /** Tables it writes to: 'firms', 'econ.at', and for your own 'mods.<id of your mod>' or only 'mods'. Whatever
   *  game.pay() moves counts too, and what theirs() writes doesn't. A test fails if it writes to any other. After a
   *  step that writes to 'buildings' or 'roads' the month counts people and distances anew. */
  writes: string[];
  run(world: World, month: Month, game: Game, theirs: () => void): void;
}

/** What one step leaves for the next. It is gone when the month is over, and never saved. Our own steps leave each
 *  other more than this (sim/month.mjs says what). You may look at it, but it isn't promised: any version may have
 *  it otherwise. */
export interface Month {
  /** People and homes in each place, counted from the record when you ask. */
  places: { [place: Id]: { people: number; homes: number; lived: number } };
  /** Between any two places: kilometres, and pounds to cart a tonne. */
  ways: { [from: Id]: { [to: Id]: { km: number; c: number; via: Id[] } } };
  /** Empty until `offer`. Between `offer` and `hire` you may add to it: somebody else who pays for work. After
   *  `hire` it says who came. */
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
  /** Written by `hire`, or by whoever stands for it: who came, for how many there was no money, and how many could
   *  not be found. */
  got?: number;
  dry?: number;
  short?: number;
}

/** The newspaper: packs/base-1904/gazettes.mjs. Its words are in words/en.json, under `say`. */
export interface Newspaper {
  /** Months from one issue to the next, counted from January: 1 is every month, 3 a quarter. It tells of all of them,
   *  and what waits for an answer waits at least until the next. Telegrams come in any month. */
  every: number;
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
  /** It can't wait for the newspaper: a telegram as well, which stops the clock. Its words are those of
   *  'wire.<the key it tells>', in capitals and without stops, or else what it tells. Only for what a player would be
   *  angry to hear of three weeks late: a great fire, a flood, a works gone. */
  urgent?: boolean;
  /** The owner who writes it to us, as a letter that asks for no signature. Left out: it stands in the news.
   *  Nobody writes more than one letter a month; what falls due in the same month is told by that one. */
  from?: Id;
  /** What it does to time: time.d.ts. */
  does?: Deed[];
  /** For an event that diverts, and then it must: the timelines from which it may. It can't happen on any other. So of
   *  two mods that don't know of each other the second has no turn, unless it names the first one's timeline here. */
  parents?: Id[];
}
