// What there is to make, buy and sell, and what it takes: asked of the registries (core/game.mjs), which the packs
// fill.
// The rules know no other list.
//   listed(w, good)      pounds a tonne on the list Outside. What it fetches today is w.econ.world[good]
//   bought(w, good)      tonnes a person buys in a year
//   recipe(w, way)       what a trade, a digging or a use of land takes: { kind: works | dig | farm, out, use, also,
//                        work: months of work a tonne, plant: pounds of buildings and machines for each tonne a month,
//                        usual: hands, ... }
//   acre(w, use)         what a hectare gives in a year: { tonnes, work }
//   known(w, way)        could somebody begin with it today
//   kitOf(way, hands)    the building it stands in
//   travels(good)  isWorks(way)  isLand(way)  lies(way)   and lists of them: allGoods() allWorks() basket() ...
import { G } from '../core/game.mjs';
import { at, can, needs, stands, throwOf, yearOn } from '../core/time.mjs';

export const PAY = 5.4; // a month's pay in 1904, in which the works Outside reckon
const sum = L => L.reduce((a, b) => a + b, 0);

export const travels = good => G.goods[good].travels;
export const isLand = way => !!G.land[way];
export const isWorks = way => !!G.trades[way] && !G.trades[way].digs;
// What has to lie in the ground for it. undefined: it isn't dug
export const lies = way => G.trades[way]?.digs;
export const allGoods = () => Object.keys(G.goods);
export const allWorks = () => Object.keys(G.trades).filter(isWorks);
export const allDiggings = () => Object.keys(G.trades).filter(lies);

// ---- The numbers of today. Any of them may be a curve that goes with the years (Curve in contracts/time.d.ts): goods
// by
// the state of the art of `goods`, trades by that of `works`. Where nothing moves they are worked out once for all
// worlds
// and months, which is the case in the base game; else once a month for what moves, and only when somebody asks
const FIELDS = { goods: ['price', 'bought'], trades: ['work', 'hands', 'plant'], land: ['tonnes', 'work'] },
  STRAND = { goods: 'goods', trades: 'works', land: 'goods' };
const curved = (kind, e) => FIELDS[kind].some(k => typeof e[k] === 'object');
const blank = () => ({ goods: {}, trades: {}, land: {}, ways: {}, sold: {} });
let kept = {};
function registry() {
  const { goods, trades, land } = G;
  if (kept.goods === goods && kept.trades === trades && kept.land === land) return kept;
  if (!allGoods().length) throw Error('There is nothing to play with yet: import packs/base-1904/index.mjs first');
  const sold = allGoods().filter(g => G.goods[g].bought && g !== 'bread'),
    rises = g => curved('goods', G.goods[g]),
    // a trade moves with what it makes as well, for its buildings and machines are reckoned by that
    moves = Object.keys({ ...G.trades, ...G.land }).filter(way => {
      const t = G.trades[way];
      return t
        ? curved('trades', t) || [t.makes, ...Object.keys(t.also ?? {})].some(rises)
        : curved('land', G.land[way]);
    });
  return (kept = {
    ...{ goods, trades, land },
    moves: new Set(moves),
    basket: sold.filter(g => travels(g) !== 'local'),
    nearby: sold.filter(g => travels(g) === 'local'),
    still: blank(),
  });
}
const months = new WeakMap(); // only a memory: what has been asked of a world this month
function today(w) {
  const K = registry();
  let m = months.get(w);
  if (m?.K !== K || m.t !== w.t || m.path !== w.time?.path.length)
    months.set(w, (m = { K, t: w.t, path: w.time?.path.length, years: {}, ...blank() }));
  return m;
}
function value(w, kind, id, field) {
  const e = G[kind][id],
    x = e[field];
  if (typeof x !== 'object') return x;
  const m = today(w),
    line = e.timeline ?? '',
    key = `${id}|${field}`;
  return (m[kind][key] ??= at(x, (m.years[kind + line] ??= yearOn(G, w, STRAND[kind], e.timeline) ?? -Infinity)));
}
export const listed = (w, good) => value(w, 'goods', good, 'price');
// People take to a thing slowly and leave it slowly: as much of it as its window says by now
export function bought(w, good) {
  const e = G.goods[good],
    q = value(w, 'goods', good, 'bought') ?? 0;
  if (!q || (!e.years && !e.timeline)) return q;
  const m = today(w);
  return q * (m.sold[good] ??= stands(G, w, 'goods', e)?.w ?? 0);
}
// How far its price follows the times Outside
export const swings = good => G.goods[good].swings ?? 0.5;
export const acre = (w, use) =>
  registry().moves.has(use)
    ? { tonnes: value(w, 'land', use, 'tonnes'), work: value(w, 'land', use, 'work') }
    : G.land[use];
export function recipe(w, way) {
  const K = registry(),
    { ways } = K.moves.has(way) ? today(w) : K.still;
  return (ways[way] ??= reckon(w, way));
}
function reckon(w, way) {
  const t = G.trades[way],
    l = G.land[way];
  if (l) {
    const { tonnes, work } = acre(w, way);
    return {
      kind: 'farm',
      out: l.gives,
      use: {},
      // What grows on fields of its own, an orchard's fruit, is sold by the same farms
      also: Object.fromEntries(
        Object.values(G.land)
          .filter(x => x.field && x.gives !== l.gives)
          .map(x => [x.gives, 0]),
      ),
      work: work / tonnes,
      plant: (12 / tonnes) * 6, // stock and tackle only, 6 a hectare
      hectares: 12 / tonnes,
    };
  }
  if (!t) throw Error(`nobody knows how to run a ${way}`);
  const also = t.also ?? {},
    fetches = listed(w, t.makes) + sum(Object.entries(also).map(([g, q]) => q * listed(w, g)));
  return {
    kind: t.digs ? 'dig' : 'works',
    out: t.makes,
    use: t.uses ?? {},
    also,
    work: value(w, 'trades', way, 'work'),
    plant: value(w, 'trades', way, 'plant') ?? 12 * 0.8 * fetches, // about ten months' sales, from memory of the census
    usual: value(w, 'trades', way, 'hands'),
    value: fetches,
  };
}

// The building it stands in. Few hands do with something smaller
export const kitOf = (way, hands = 99) => {
  const { kit, small = kit } = G.trades[way];
  return hands < 16 ? small : kit;
};

// ---- Who can begin what. A trade has its years like anything else, and what it needs has to be to hand
export function known(w, way) {
  const t = G.trades[way];
  if (!t.years && !t.timeline && !t.needs) return true;
  return stands(G, w, 'works', t)?.w > 0 && needs(t).every(g => can(G, w, g));
}
// Is it on offer to somebody who looks for what pays? What is new or going out only now and then
export function offered(w, way, who) {
  const t = G.trades[way];
  if (!t.years && !t.timeline && !t.needs) return true;
  return known(w, way) && throwOf(w.seed, 'which', way, who, Math.floor(w.t / 12)) < stands(G, w, 'works', t).w;
}

// ---- What people buy in shops. Bread is for itself: a shop bakes what nobody else does
// Anywhere, and what can't be sent only where somebody makes it
export const basket = () => registry().basket;
export const nearby = () => registry().nearby;
