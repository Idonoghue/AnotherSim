// A KIT: a kind of building. It is a card and a drawing, and they never meet.
//
// The card is data. Rules, planning and prices read it and nothing else, so an economy can run without a single
// drawing. The drawing is a file, drawings/<name>.mjs, and only the picture loads it. A kit that has no drawing yet is
// played with all the same: it stands in the picture as a plain one of ours, for the same use and nearest in size, and
// the list of mods says so.
//
// A market and a farmyard have a third part, a plan: how their ground is divided, which the rules, the land and the
// drawing all ask for (kits/market-plan.mjs, kits/farm-plan.mjs). It draws nothing. Mods can't bring one yet.
//
// Nothing ties a drawing to its card but that somebody looks: tools/cards-check.mjs for ours, tools/mod.mjs for a
// mod's.
import type { Entry } from './goods';
import type { Chosen, Parts } from './time';
import type { Id, Use, State } from './world';

export interface Card extends Entry {
  /** Metres along the street, and back from it. */
  size: [width: number, depth: number];
  /** How far it may shrink and grow to fit a plot. Left out: a quarter either way. */
  stretch?: [least: number, most: number];
  /** It takes the whole of its plot, whatever its shape, instead of a rectangle: a market, a farmyard. */
  whole?: boolean;
  /** What it is for. Left out: a works. */
  for?: Use;
  /** What it counts as, for those who look for one: 'school', 'church', 'pump'. Ask with game.is(building, 'school'),
   *  never by the name of a kit, or a school from another mod won't count. */
  is?: string[];
  /** Homes in it. Or one for so many metres of front, and no fewer than two. */
  homes?: number | { each: number };
  /** Months of work, tonnes of brick, pounds of everything else. For a building of `size`, or for a row of so many
   *  `homes`; a longer row costs more of each. Works leave it out: theirs follows from what the trade needs. What has a
   *  cost and homes is what people put up to let, if it is for homes. */
  cost?: { work: number; brick: number; other: number; homes?: number };
  /** What may be sold in it, and how often beside each other: a shop is one of these, by its seed. Its sign goes by
   *  it. */
  kinds?: { [kind: string]: number };
  /** A station: metres from the back of its plot to the middle of the running line, and of the siding. The land lays
   *  the railway by it. */
  rails?: [line: number, siding: number];
  /** Styles by name, each with its years. One is chosen when the building goes up and is written down with it; the
   *  drawing is told which. Left out: those of the kit it is `like`, or it always looks the same. If you give any, they
   *  take the place of all of them: name the borrowed ones that you want to keep ("bottle": {}). */
  styles?: { [name: string]: Style };
  /** After so many years nothing more gathers on the plot: no new shed, no taller tree. */
  settles?: number;
}

/** One look of a kit. A drawing is a family: it reads the walls, the colours, the height of the rooms from the numbers
 *  of the style, so another decade is first of all another set of numbers, and seldom a new drawing.
 *      "styles": { "council": { "like": "plain", "years": { "from": 1919 }, "numbers": { "wall": "brick" } } }
 *  `node tools/mod.mjs list family terrace` shows the numbers a drawing reads. */
export interface Style extends Chosen {
  /** Another style of the same drawing, and the shape comes from it, for some shapes go by the style's name: only a
   *  kiln that is like 'bottle' has bottles. Numbers that are left out are its too. Left out: the drawing's style of
   *  the same name, or its first. */
  like?: string;
  numbers?: { [name: string]: any };
  /** It needs so many metres of front, and of depth. */
  front?: number;
  deep?: number;
}

/** Draws the building and says how high it is. Street along y = 0, everything inside 0..W by 0..D, z up, metres.
 *
 *  Called once for each building when it changes, in a worker, never in a frame. The same seed has to give the same
 *  building: take chance from `r` and nowhere else. It sees one building and its state, not the world.
 *
 *  Limits, near: 20,000 triangles and 30 ms. The game names a drawing that is over them. */
export type Drawing = (s: Scene, r: Chance, W: number, D: number, st: Looks, kit: Tools) => number;

/** What a drawing is told of its building. Not today's year: a kit that asked for it would change overnight when the
 *  year does. It is told how long the building has stood, which only ages it, and when each part was made. */
export interface Looks extends State {
  /** Years it has stood. */
  years: number;
  made: Parts;
  /** Which of its styles: made.whole.look. And the numbers of it. */
  style?: string;
  numbers?: { [name: string]: any };
  age: number;
  /** From its card: homes in a building of this width, what this one sells, and where the rails lie. */
  homes?: number;
  kind?: string;
  rails?: [line: number, siding: number];
  /** Walls that touch a neighbour. */
  mid?: boolean;
  first?: boolean;
  [more: string]: any;
}
export interface Chance {
  (): number;
  range(a: number, b: number): number;
  int(a: number, b: number): number;
  pick<T>(list: T[]): T;
  chance(part: number): boolean;
  fork(): Chance;
}
/** The model being made. `material` says what things are made of: the list of types is in README.md, 'Materials'. */
export interface Scene {
  material(of: { type: string; c: number[]; [more: string]: any }): number;
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat: number, seed?: number): void;
  quad(a: number[], b: number[], c: number[], d: number[], mat: number, seed?: number): void;
  tri(a: number[], b: number[], c: number[], mat: number, seed?: number): void;
  cyl(
    x: number,
    y: number,
    z0: number,
    r0: number,
    z1: number,
    r1: number,
    sides: number,
    mat: number,
    ...more: any[]
  ): void;
  smooth(from: number, angle?: number): void;
  readonly n: number;
  [more: string]: any;
}

/** What a kit is built with. Handed to the drawing, so that a mod imports nothing from the game. Only what the first
 *  mod needed is promised here. More are ready, and join when a second kit asks for them. */
export interface Tools {
  srgb(hex: number): number[];
  start(
    s: Scene,
    r: Chance,
    W: number,
    D: number,
    st: Looks,
    looks: { [style: string]: Walls },
    tough?: number,
  ): Making;
  /** Walls with windows on four sides. F: its four faces, street first, then counter-clockwise. */
  block(c: Making, x0: number, y0: number, x1: number, y1: number, high: number, floors?: number, o?: any): Block;
  pitch(c: Making, on: Block, o?: any): any;
  arched(face: any, m: any, at: number, wide: number, high: number, o?: any): void;
  hoist(c: Making, face: any, at: number, high: number, floors: number, each: number, o?: any): void;
  pots(c: Making, x: number, y: number, z0: number, z1: number, ...o: any[]): void;
  yard(c: Making, type?: string, hex?: number): void;
  worn(c: Making, n?: number, hexes?: number[]): void;
  ruts(c: Making, pts: number[][], hex?: number, wide?: number): void;
  heap(c: Making, x: number, y: number, rx: number, ry: number, high: number, mat: number, top?: number): void;
  barrel(c: Making, x: number, y: number, z?: number, r?: number, mat?: number): void;
  lying(c: Making, x: number, y: number, z: number, r?: number, axis?: 'x' | 'y', mat?: number): void;
  cart(c: Making, x: number, y: number, turn?: number, load?: number | string, o?: any): void;
  hands(c: Making, n: number, x0: number, y0: number, x1: number, y1: number): void;
  wall(c: Making, x0: number, y0: number, x1: number, y1: number, high: number, ...o: any[]): void;
  tree(c: Making, x: number, y: number, high: number, form?: string): void;
  /** Weeds, brambles and fallen slates, by the years it has stood empty. Last of all. */
  neglect(c: Making, o?: { blocks?: Block[]; keep?: number[][] }): void;
}
/** What the walls and the roof of a style are made of. When it is built stands on the card. */
export interface Walls {
  wall: string;
  hex: number[];
  slate: number[];
  trim: number[];
  w?: number;
}
/** What start() gives you, and every other tool wants first. */
export interface Making {
  /** The materials of this building: wall, trim, shingle, plank, iron... and M(type, hex, settings) for another. */
  m: { M(type: string, hex: number, settings?: any): number; [name: string]: any };
  /** Every second building is the other way round: mx(x) and R2(a, b) turn a place and a stretch with it. */
  mx(x: number): number;
  R2(a: number, b: number): [number, number];
  /** Is anybody at work, and how much of the place, 0 to 1? some(a, b) goes from a to b with it. */
  busy: boolean;
  work: number;
  kept: boolean;
  some(least: number, most: number): number;
  /** Chance for what lies about, which may change from month to month. `r` is for the building itself. */
  q: Chance;
  /** Lets things gather with the years. Call it straight after start(). */
  grow(): Making;
  puff(x: number, y: number, z: number, amount?: number): void;
  [more: string]: any;
}
export interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  h: number;
  F: any[];
  [more: string]: any;
}

/** A model that is done, with where it stands. What the picture makes of a building and a drawing. */
export interface Model {
  s: Scene;
  kit: Id;
  height: number;
  at: number[];
  a: number;
  W: number;
  D: number;
}
