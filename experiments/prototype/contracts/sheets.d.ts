// LAYERS AND SHEETS: questions put to the world, and their answers on the land and on paper.
//
// Neither draws anything. A layer says what tone each thing has, a sheet says which figures stand on it. How a wash,
// a chart or a piece of paper looks is the page's business, so all mods look alike and a new page needs no new mods.
// Both only read. They are asked while they are open, and again when the month turns.
import type { Ask } from './game';
import type { Id, World } from './world';

/** layers/<name>.mjs */
export interface Layer {
  name: string;
  /** What the figures in the legend count. */
  unit?: string;
  /** In the order it is read. find: what one is looking for, kept in sight when the whole region is in view.
   *  wash: a colour (ochre blue rose sepia), a hatching (lines cross dots), or both. Never tell two apart by colour
   *  alone. */
  legend: { tone: string; name: string; wash: string; find?: boolean }[];
  paint(world: World, game: Ask): Patch[];
}
/** One thing on the land: name exactly one of building, plot, field, road, street, place. place may stand beside any of
 *  them, and street beside a building or a plot, for a sheet to pick them out by. */
export interface Patch {
  building?: Id;
  plot?: Id;
  field?: Id;
  /** A road between two towns. */
  road?: Id;
  /** A street of a town, or a lane. It is painted as the layer Roads paints them. */
  street?: Id;
  place?: Id;
  /** One of the legend's. A place needs none. */
  tone?: string;
  /** How many it counts for. Left out: 1. 0: painted but not counted. */
  n?: number;
  /** A few words beside it. */
  says?: string;
  /** Anything else is for a sheet that lights up a part of the layer. */
  [more: string]: any;
}

/** sheets/<name>.mjs: a page about one thing. Sheets about the same kind of thing lie together, as tabs. */
export interface Sheet {
  of: 'place';
  name: string;
  /** The layer that goes on with it. */
  layer?: Id;
  read(world: World, id: Id, game: Ask): Page;
}
export interface Page {
  figures: Figure[];
  /** The years behind the figures: up to two lines, in red or blue, a row a month. bands: [from, to, name]. */
  chart?: {
    rows: { t: number; v: number[] }[];
    lines: { name: string; end: string; dye: string }[];
    says(v: number): string;
    least?: number;
    bands?: any[][];
  };
  /** A small chart of bars, the longest as long as there is room for. */
  bars?: { name: string; rows: (Figure & { v?: number; go?: string })[] };
  /** Buttons. what: one line under it. Which act or sheet they open is settled with building and offers. */
  does?: { id: string; name: string; what: string }[];
}
export interface Figure {
  id?: string;
  name: string;
  /** A number is written out by the page. */
  value: string | number;
  /** 'of 380' beside it, or any other note. */
  of?: number;
  note?: string;
  /** The first and largest on the sheet. wide: it takes a line to itself. */
  big?: boolean;
  wide?: boolean;
  /** Lights up a part of a layer: [its name, what a patch must have]. n: how many that is. */
  show?: (Id | { [key: string]: any })[];
  n?: number;
}
