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
  /** A market, rows for working people and villas, each a quarter of its own. */
  town?: true | { market: number; rows: number; villas: number };
  station?: boolean;
  /** Shares of rows and villas; the rest is cottages. Left out: a village's. */
  mix?: { terrace: number; villa: number };
  /** Metres from the middle in which shops line the main streets. Left out: by its size. */
  shops?: number;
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

export interface Scenario {
  name: string;
  /** One or two sentences for the start page. */
  about?: string;
  region: Id;
  starts: [year: number, month: number];
  /** The last year. Left out: it goes on. */
  ends?: number;
  /** An ordinary month's pay, and interest Outside, per cent. */
  wage: number;
  bank: number;
  /** A world that stands still at a year, or is behind: time.d.ts. */
  time?: TimeAtStart;
  /** What the player begins with. */
  us: { cash: number; debt: number };
  /** Who is here on the first day, besides whoever a mod brings. */
  owners?: { [id: Id]: Owner };
  /** Changes that hold in this scenario only: other prices, a trade that is over. As in pack.d.ts. */
  changes?: Changes;
}
