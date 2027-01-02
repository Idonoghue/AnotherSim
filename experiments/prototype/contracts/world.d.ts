// THE WORLD: everything there is, as plain tables. JSON.stringify(world) is a saved game.
//
// Every table has one owner, the only part that writes to it. Everybody may read all of it.
//   land    places roads streets plots fields farms things
//   build   buildings
//   money   every `cash`, econ.flows, econ.loans            only pay() and lend() move money
//   month   firms, the rest of econ
//   mods    world.mods.<id of the mod>                      yours alone, and the only table you may shape yourself
//
// Units: metres, x east, y north. Tonnes, hectares, kilometres, pounds with decimals. Words turn them into acres and
// shillings. t counts months from the first day of the game.
//
// Ids of goods, trades and kits in these tables: 'grain' is the base game's, 'cider:apples' is a mod's.

export type Id = string;
export type Point = [x: number, y: number];
export type Table<T> = { [id: Id]: T };
/** Tonnes or pounds for each good. A good that isn't there counts as nothing. */
export type Goods = { [good: Id]: number };

export interface World {
  seed: number;
  /** Months since the first day. */
  t: number;
  /** Year and month (1 to 12) of the first day. Left out in games from before mods: March 1904. */
  starts?: [year: number, month: number];
  /** Which region it is, if it isn't the first of them, the Marrable Country of 1904. */
  region?: Id;
  /** What it began as, if that wasn't the first scenario there is. */
  scenario?: Id;
  next: number;
  places: Table<Place>;
  roads: Table<Road>;
  streets: Table<Street>;
  plots: Table<Plot>;
  buildings: Table<Building>;
  fields: Table<Field>;
  farms?: Table<Farm>;
  things: Table<Thing>;
  parties: Table<Party>;
  firms: Table<Firm>;
  /** What changed, in order. The picture follows it. Ids are never used twice, and nothing is taken out. */
  log: Change[];
  econ: Econ;
  /** Where the state of the art has parted from the calendar, which timeline it is on, and what can't be had. Left
   *  out: nowhere, history, nothing. */
  time?: import('./time').Time;
  /** The Administration's own things and habits, each with the day it was made: the paper, the clerk's hand, a form. */
  office?: Table<import('./time').Made>;
  /** Who does what in our name: departments.d.ts. */
  departments?: import('./departments').Departments;
  /** Letters and bargains: see play.d.ts. */
  trade?: import('./play').Post;
  /** Since when something has been so, and whether it has been told: the game's own notes about events. */
  events?: { [event: string]: [months: number, told: number] };
  /** One table for each mod, for it to use as it likes. Plain data only. */
  mods?: { [mod: Id]: any };
}

export interface Change {
  n: number;
  t: number;
  type:
    | 'place'
    | 'road'
    | 'street'
    | 'field'
    | 'field-gone'
    | 'plot'
    | 'plot-gone'
    | 'thing'
    | 'owner'
    | 'built'
    | 'altered'
    | 'cleared';
  id: Id;
  why?: string;
}

/** `gone`: the month it went. What is gone stays in its table, so that old news still means something. */
interface MayGo {
  gone?: number;
}

export interface Place {
  id: Id;
  name: string;
  /** South-west corner and size of the box it is drawn in. */
  at: Point;
  W: number;
  D: number;
  centre?: Point;
}
export interface Road {
  id: Id;
  a: Id;
  b: Id;
  km: number;
  mode: 'track' | 'marsh' | 'road' | 'metalled' | 'rail';
  /** 0 sound, 1 mud. */
  wear: number;
  /** What it is laid with, since when, and how much of it has been mended since: at 1 all of it has been laid anew. */
  surface: string;
  made?: import('./time').Made;
  mended?: number;
  /** How well it was last laid: 1.3 wears by so much more slowly than usual, .7 sooner. Left out: 1, as ever. */
  sound?: number;
  pts: Point[];
  shut?: boolean;
}
export interface Street extends MayGo {
  id: Id;
  place: Id;
  cls: string;
  w: number;
  walk: number;
  surface: string;
  /** 0 sound, 1 mud. If it is part of a road (`road`) and laid with the same, the road's own wear is the true one. */
  wear: number;
  /** How much of it has been mended since it was laid: at 1 it is laid anew, with what is right by then. */
  mended?: number;
  made?: import('./time').Made;
  pts: number[][];
  name?: string;
  /** The road between two towns that it is a part of. */
  road?: Id;
  /** Out in the fields and no part of the town. */
  far?: boolean;
  bridge?: object;
}
export type Use = 'home' | 'shop' | 'inn' | 'works' | 'farm' | 'civic' | 'open';
export interface Plot extends MayGo {
  id: Id;
  place: Id;
  /** Corners, counter-clockwise, and for each edge whether a street runs along it. */
  poly: Point[];
  street: (0 | 1)[];
  use: Use;
  owner: Id;
  building: Id | null;
  /** Height of its floor. */
  floor?: number;
  on?: Id;
  /** Do walls touch the neighbours', left and right as seen from the street? */
  join?: [boolean, boolean];
  held?: boolean;
  rough?: boolean;
  price?: number;
  lease?: { to: Id; until: number; bargain?: Id };
  /** Out in the fields and no part of the town: a farmyard. */
  far?: boolean;
  farm?: Id;
}
export interface Building extends MayGo {
  id: Id;
  plot: Id;
  place: Id;
  kit: Id;
  /** With the plot, these four say all there is to say about how it looks. */
  seed: number;
  /** The year of the calendar. It ages by this. */
  built: number;
  /** What it was made with and when, whole and by part: made.whole.look is its style. It is chosen once, when it is
   *  begun, and only what is made anew is written anew. Games from before this get theirs when they are opened, as they
   *  were drawn until then. */
  made: import('./time').Parts;
  state: State;
  owner: Id;
  use: Use;
  homes: number;
  people: number;
  firm?: Id;
  name?: string;
  vacated?: number;
  /** Below 1: a building of ours that was badly built or mended, and will need mending before its time. */
  sound?: number;
}
export interface State {
  /** Years it has stood empty. 0 while in use. */
  empty: number;
  /** 0 whole, 1 in bad repair, 2 falling down. */
  ruin?: number;
  /** A neglected yard. */
  vac?: boolean;
  /** A shop or school that is shut while the building is lived in. */
  shut?: boolean;
  /** Part of a works that is at work, or of a market's pitches taken: 0 to 1. */
  work?: number;
  filled?: number;
  /** Years somebody has lived or worked here. Gardens, sheds and trees come with them. */
  settled?: number;
  again?: number;
  window?: number;
}
export interface Field extends MayGo {
  id: Id;
  place: Id;
  farm?: Id;
  owner: Id;
  poly: Point[];
  ha: number;
  crop: string;
  /** What else it is: 'orchard', 'copse'. A use of land finds its fields by this. */
  kind?: string;
  surface?: string;
  gate?: number[];
}
export interface Farm {
  id: Id;
  place: Id;
  yard: Id;
  building: Id;
  ha: number;
  name?: string;
}
/** What stands on nobody's plot: a weir, the railway. */
export interface Thing extends MayGo {
  id: Id;
  place: Id;
  kind: string;
  x: number;
  y: number;
  [more: string]: any;
}

/** Anybody who can own something. The player is 'administration'; 'outside' is the rest of the world. */
export interface Party {
  id: Id;
  name: string;
  kind: 'administration' | 'outside' | 'person' | 'company' | 'farm' | 'town';
  cash: number;
  debt: number;
}
/** A works, or the farms of a place taken together. */
export interface Firm {
  id: Id;
  name: string;
  owner: Id;
  /** Its trade, or its use of land. */
  way: Id;
  place: Id;
  building: Id | null;
  cash: number;
  /** Tonnes a month it could make, and made last month. */
  size: number;
  out: number;
  hands: number;
  open: boolean;
  /** Pounds of buildings and machines, and when the machines were made. */
  plant?: number;
  made?: import('./time').Made;
  stock: Goods;
  /** What a tonne takes of each good, and how many months of work. */
  use: Goods;
  work: number;
  /** A row a month, the last eleven years. price, goods and wages for each tonne; keep and profit for the month. */
  books: Book[];
  closed?: number;
  /** Months after it opened in which it pays no rates: promised to whoever was asked to come. */
  free?: number;
  [more: string]: any;
}
export interface Book {
  t: number;
  out: number;
  hands: number;
  price: number;
  goods: number;
  wages: number;
  keep: number;
  profit: number;
  sold: number;
  sales: number;
  cost: number;
  rates: number;
  interest: number;
  cash: number;
}

export interface Econ {
  /** The gangs of Works, and how many there are to be (budget.gangs, and in pounds budget.roads). */
  gangs: import('./departments').Gang[];
  /** Pounds a month for an ordinary hand. */
  wage: number;
  /** What money costs Outside, per cent a year. */
  bank: number;
  /** Shillings in the pound, as a share: 0.5 means that a home let for 20 pays 10. */
  rates: number;
  harvest: number;
  /** The place where goods come in and go out. */
  gate: Id;
  /** Price of a tonne Outside, and what a buyer pays in each place. */
  world: Goods;
  prices: Table<Goods>;
  /** Tonnes last month, by place. */
  made: Table<Goods>;
  used: Table<Goods>;
  stock: Table<Goods>;
  /** Tonnes last month over the edge of the region, and between places as 'from>to>good'. */
  brought: Goods;
  sent: Goods;
  moved: { [way: string]: number };
  /** Pounds to cart a tonne from each place to the gate this month, by the roads there are, how worn they are and the
   *  season. Loading at the station and what the railway asks come on top, some 7 shillings. */
  haulNow: { [place: Id]: number };
  /** Every payment of this month as 'from>to>what': pounds. */
  flows: { [way: string]: number };
  loans: Loan[];
  sites: Site[];
  rent: { [place: Id]: number };
  /** The households, shops and carters of each place. */
  at: Table<Folk>;
  /** Part of our own people who are paid and at work, 0 to 1. There is one number for all schools. When we can't pay
   *  the teachers and it falls below 0.4, every school in the region shuts in the same month (`state.shut`), and all
   *  open again together once it is above 0.8. */
  crew: { staff: number; water: number; schools: number; roads: number };
  /** Months in the last five years when we left somebody unpaid. */
  marks: number[];
  /** Ours in an ordinary month. */
  income: number;
  /** What the region sends Outside less what it fetches, in tonnes a month over about a year, and what buyers there are
   *  used to. What goes beyond it presses the price: deals() in sim/index.mjs. */
  deal?: Goods;
  custom?: Goods;
  /** How well each trade is understood here, 0 to 1. .5: as those of 1904. knack() in sim/index.mjs. */
  known?: { [way: Id]: number };
  /** How much is said Outside of what a trade clears here. From 4 on a firm comes of itself. */
  talk?: { [way: Id]: number };
  /** The rates in the towns by the railway, as `rates`. */
  ratesThere?: number;
  news: News[];
  history: any[];
  [more: string]: any;
}
export interface Folk {
  cash: number;
  /** Who wants work, who has it, who has none, and places nobody could be found for. */
  want: number;
  jobs: number;
  idle: number;
  open: number;
  offered: number;
  earned: number;
  /** Part of those who want work that have it. */
  work: number;
  shops: { cash: number; takings: number; hands: number; [more: string]: any };
  carters: { cash: number; hands: number; [more: string]: any };
  [more: string]: any;
}
export interface Loan {
  id: Id;
  from: Id;
  to: Id;
  left: number;
  rate: number;
  /** Paid back each month, besides the interest. */
  each: number;
  since: number;
  late: number;
  court?: boolean;
  /** Repayments that were missed, and fall due next time. */
  back?: number;
  /** A part of an issue of bonds, which several lenders may have taken up together: nothing is paid back (`each` is 0)
   *  until the month `due`, and then all of it. `whole`: what the issue came to. */
  bond?: Id;
  due?: number;
  whole?: number;
  /** When its terms were last settled anew. */
  talked?: number;
}
/** Building work under way. They stand in the order in which they were agreed on, and builders take them in turn. */
export interface Site {
  id: Id;
  kind: string;
  payer: Id;
  place: Id;
  plot?: Id;
  kit?: Id;
  seed: number;
  work: number;
  brick: number;
  other: number;
  paid: number;
  held?: boolean;
  /** Nobody comes before this month: the office isn't ready with the papers. */
  ready?: number;
  /** What the head of Works said that it would cost, and who that was: only if they were not to be relied on. */
  said?: number;
  by?: string;
  /** Months of its work that were badly done, and below 0 those that were done better than usual. */
  faults?: number;
  /** A road that is laid again as what it is: the surface it gets. */
  afresh?: Id;
  [more: string]: any;
}
/** One line of news. Today `text` is the finished sentence. From step 4 on it is the key and the facts: words.d.ts. */
export interface News {
  t: number;
  text: string;
  place?: Id;
  building?: Id;
  firm?: Id;
  who?: Id;
  plot?: Id;
  road?: Id;
}
