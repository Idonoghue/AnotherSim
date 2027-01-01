// THE PICTURE'S FEED: all that whoever draws the region is told. It imports no rules, and nobody outside it knows how
// it draws. So it can be replaced whole.
//
// Nothing here is a hook for mods. They change what is seen by changing what is there, and by drawings.
//
// Nothing may be missing without a word: what `stands` says has to be on the ground, and the picture counts it.
import type { Building, Change, Field, Id, Place, Plot, Road, Street, Table, Thing } from './world';
import type { Ground } from './place';
import type { Parts } from './time';

export interface Feed {
  ground: Ground;
  places: Table<Place>;
  roads: Table<Road>;
  streets: Table<Street>;
  fields: Table<Field>;
  things: Table<Thing>;
  /** Every plot, and every building with the plot it is on. */
  plots: Table<Pick<Plot, 'id' | 'place' | 'poly' | 'street' | 'floor' | 'on' | 'join' | 'gone' | 'far'>>;
  stands: Table<Pick<Building, 'id' | 'plot' | 'place' | 'kit' | 'seed' | 'built' | 'made' | 'state' | 'use' | 'gone'>>;
  /** What is being built: which kit on which plot, and how far it is, 0 to 1. */
  rising: {
    id: Id;
    kind: string;
    plot?: Id;
    kit?: Id;
    road?: Id;
    seed: number;
    made?: Parts;
    part: number;
    hands: number;
  }[];
  /** Tonnes last month from one place to another, 'outside' being one of them, and the roads they went by. The carts
   *  follow it. */
  carts: { from: Id; to: Id; good: Id; tonnes: number; by: Id[] }[];
  when: { year: number; month: number };
  /** What has changed since entry n. Work is done by change and never by month. */
  since(n: number): Change[];
}
/** Hour and season are the picture's own. They change what is seen and never what happens. */
export interface Sky {
  hour: number;
  season: number | null;
}
