// REGIONS AND SCENARIOS: where a game is played, and how it begins.
//
// A region is told in a few lines, and the game lays it out: streets, plots, houses, farms, fields and lanes follow
// from ground, water, roads and the seed. So you say how many homes a town has and not where they stand.
// All points are [x, y] in metres from the south-west corner, x east, y north.
import type { Changes } from './pack';
import type { Owner } from './goods';
import type { TimeAtStart } from './time';
import type { Id, Road } from './world';

export interface Region {
  name: string;
  /** Metres east and north. The river runs from the west edge to the east. */
  size: [east: number, north: number];
  river?: { line: number[][]; wide?: number; weir?: number };
  brook?: number[][];
  rail?: number[][];
  /** [x, y, height, reach east, reach north]. A long ridge is a hill that reaches far one way. */
  hills?: number[][];
  /** [x, y, reach east, reach north] */
  marsh?: number[][];
  /** Or ground of your own instead of hills and marsh, in a file of code: regions/<name>.mjs. */
  ground?: Ground;
  places: { [id: Id]: Town };
  /** Which places a road joins, and how good it is. The way it takes is found over the ground. */
  roads: [from: Id, to: Id, mode: Road['mode']][];
}
export interface Town {
  name: string;
  at: number[];
  homes: number;
  /** A market, rows for working people and villas, each a quarter of its own, by their homes. A large town has several
   *  quarters of a kind: [480, 440]. */
  town?: true | { market: number; rows: number | number[]; villas: number | number[] };
  station?: boolean;
  /** Shares of rows and villas; the rest is cottages. Left out: a village's. */
  mix?: { terrace: number; villa: number };
  /** Metres from the middle in which shops line the main streets. Left out: by its size. */
  shops?: number;
  /** Kits for which ground is kept beside a road, for a works that may come. */
  spare?: Id[];
  /** Which of the surveyors drew its streets. */
  hand?: 'falk' | 'amsel';
}
export interface Ground {
  height(x: number, y: number): number;
  /** Level of the river there, and metres of water, 0 on dry land. */
  water(x: number, y: number): number;
  wet(x: number, y: number): number;
  /** 0 to 1. */
  marsh(x: number, y: number): number;
  woods(x: number, y: number): number;
}

/** What isn't said is as it usually is: the region finds its own level before the first day, in ninety quiet months in
 *  which shops, prices and people settle. */
export interface Scenario {
  name: string;
  /** What it is like, in one plain sentence: the start page shows it under the name. */
  about?: string;
  /** For trying something out. The start page keeps it apart from those that are for playing. */
  test?: true;
  region: Id;
  starts: [year: number, month: number];
  /** The last year. Left out: it goes on. */
  ends?: number;
  /** An ordinary month's pay, and interest Outside, per cent. */
  wage: number;
  bank: number;
  /** A world that stands still at a year, or is behind: time.d.ts. */
  time?: TimeAtStart;
  /** What the player begins with. missed: how many times of late somebody who works for us, or a lender, went without
   *  what they were owed. People remember it for five years. */
  us: { cash: number; debt: number; missed?: number };
  /** Who is here on the first day, besides whoever a mod brings. Whoever has a works in the region already gets what
   *  is said of them here; others are settled there. */
  owners?: { [id: Id]: Owner };
  /** What is asked for every pound of rent, here and in the towns by the railway. Left out: here what covers last
   *  year's bills, and there the same. */
  rates?: { here?: number; there?: number };
  /** The roads between places, by their names (marrable-holm), and what holds for all the others. wear: 0 to 1, rutted
   *  from .55 and mud from .8. */
  roads?: { [road: string]: { mode?: Road['mode']; wear?: number } };
  /** How worn the towns' own streets are, 0 to 1. */
  streets?: { wear: number };
  /** What has happened in the last months before the first day. It has had its effect on work, people, shops and money
   *  by then. */
  lately?: Past[];
  /** The heads of departments, where they differ from the usual: what they think of us, how able they are. */
  heads?: { [department: Id]: { mood?: number; able?: { [department: Id]: number } } };
  /** What the editor of the newspaper thinks of the Administration, -1 to 1. */
  press?: number;
  /** Changes that hold in this scenario only: other prices, a trade that is over. As in pack.d.ts. */
  changes?: Changes;
}
export interface Past {
  /** Months before the first day. */
  ago: number;
  /** Works that closed then. */
  shut?: Id[];
  /** Buyers Outside began to order less: how much prices fell, 0 to 1, and for how many months still after the first
   *  day. */
  slump?: { deep: number; left: number };
}
