// GOODS, LAND, TRADES, OWNERS: what an economy is made of. All of it is data, so it fits into pack.json.
//
// Three things hold for every entry in every registry:
//   years, timeline, needs   when it is made new, and what has to be to hand for it. Left out: always (time.d.ts)
//   like                     'everything I leave out is as in that one'. A kit's drawing comes with it too. What you do
//                            give takes the place of the other's whole: styles, uses, owners aren't mixed with its
//   its name                 worked out from its id: 'motor works' is shown as 'Motor works'. Another goes into words/
//
// Names of other entries are looked for in your own pack first and then in the packs it needs. So 'coal' is the base
// game's coal, unless you have a coal of your own.
//
// Prices are pounds a tonne, work is one person's months. A Curve is a number or how it goes with the years:
// { "1904": 11, "1925": 6 }. A works keeps the numbers of the year its machines were made.
import type { Chosen, Curve } from './time';
import type { Goods, Id } from './world';

export interface Entry extends Chosen {
  like?: Id;
}

export interface Good extends Entry {
  /** What a tonne fetches Outside. */
  price: Curve;
  /** heavy: every town has its own price, because carting it costs so much. light: one price. local: it can't leave
   *  the town it is made in. */
  travels: 'heavy' | 'light' | 'local';
  /** Tonnes that a person buys in a year. Left out: people don't buy it, only works and builders do. */
  bought?: Curve;
  /** How far its price follows good and bad times Outside. 0 not at all, 1 as cloth does. Left out: 0.5. */
  swings?: number;
}

/** What a hectare can be used for. Farmers choose what leaves them most, after wages. */
export interface LandUse extends Entry {
  gives: Id;
  /** A hectare in a year: tonnes, and months of work. */
  tonnes: Curve;
  work: Curve;
  /** Pounds a hectare to begin with. */
  begin?: number;
  /** Years from planting to the first crop, and to a full one. Left out: the first year. */
  bears?: [first: number, full: number];
  /** What such a field is called in the record (`kind`). Fields of that kind which are there already count. */
  field?: string;
}

export interface Trade extends Entry {
  makes: Id;
  /** For each tonne made. */
  uses?: Goods;
  also?: Goods;
  /** Months of work a tonne. A works of the usual size makes hands / work tonnes a month. */
  work: Curve;
  hands: Curve;
  /** Pounds of buildings and machines for each tonne a month. Left out: ten months' sales. Repairs, rates and interest
   *  go by it, and what the works is worth. */
  plant?: number;
  /** What has to lie in the ground: 'a seam', 'clay'. */
  digs?: string;
  kit: Id;
  /** The kit for fewer than 16 hands. */
  small?: Id;
  /** If it stands in a shop: whose front and sign that has, one of the `kinds` on the card of its kit: 'baker'. Left
   *  out: any of them, by chance. */
  front?: string;
}

/** Somebody with money, or a works, or only something to say: a vicar who writes to us is an owner of nothing. How
 *  they write is a voice in words/. What they do with their money is
 *  their temper's business, which the game draws from the seed. */
export interface Owner {
  name: string;
  /** person, company or farm. Left out: a person. */
  kind?: string;
  age?: number;
  /** Pounds of their own to begin with. Left out: none, but for the little that people with such a works have. The
   *  works itself begins with a few months' costs in any case. */
  cash?: number;
  works?: {
    trade: Id;
    /** Left out: where most of what it uses is made, dug or grown, or in the largest town if all of it comes from
     *  Outside. */
    place?: Id;
    /** Tonnes a month. Left out: the usual size, or what there is to work with if that is less. */
    size?: number;
    /** Months of work a tonne, for an old works that needs more hands than the trade does today. */
    work?: number;
    /** The year in which it went up, for one that is settled on the first day. Left out: 1874. */
    built?: number;
  };
}
