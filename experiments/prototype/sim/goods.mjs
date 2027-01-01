// What there is to make, buy and sell, and what it takes: asked of the registries (core/game.mjs), which the packs
// fill.
// The rules know no other list.
//   listed(w, good)      pounds a tonne on the list Outside. What it fetches today is w.econ.world[good]
//   bought(w, good)      tonnes a person buys in a year
//   recipe(w, way)       what a trade, a digging or a use of land takes: { kind: works | dig | farm, out, use, also,
//                        work: months of work a tonne, plant: pounds of buildings and machines for each tonne a month,
//                        usual: hands, ... }
//   acre(w, use)         what a hectare gives in a year: { tonnes, work }
//   travels(good)  isWorks(way)  isLand(way)  lies(way)   and lists of them: allGoods() allWorks() basket() ...
import { G } from '../core/game.mjs';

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

// ---- The numbers. Worked out once, and again only when other packs are loaded
let kept = { of: [] };
function numbers() {
  const of = [G.goods, G.trades, G.land];
  if (of.some((T, i) => T !== kept.of[i])) {
    const sold = allGoods().filter(g => G.goods[g].bought && g !== 'bread');
    kept = {
      of,
      ways: {},
      basket: sold.filter(g => travels(g) !== 'local'),
      nearby: sold.filter(g => travels(g) === 'local'),
    };
  }
  return kept;
}
export const listed = (w, good) => G.goods[good].price;
export const bought = (w, good) => G.goods[good].bought ?? 0;
// How far its price follows the times Outside
export const swings = good => G.goods[good].swings ?? 0.5;
export const acre = (w, use) => G.land[use];
export function recipe(w, way) {
  const N = numbers();
  return (N.ways[way] ??= reckon(w, way));
}
function reckon(w, way) {
  const t = G.trades[way],
    l = G.land[way];
  if (l)
    return {
      kind: 'farm',
      out: l.gives,
      use: {},
      also: {},
      work: l.work / l.tonnes,
      plant: (12 / l.tonnes) * 6, // stock and tackle only, 6 a hectare
      hectares: 12 / l.tonnes,
    };
  if (!t) throw Error(`nobody knows how to run a ${way}`);
  const also = t.also ?? {},
    value = listed(w, t.makes) + sum(Object.entries(also).map(([g, q]) => q * listed(w, g)));
  return {
    kind: t.digs ? 'dig' : 'works',
    out: t.makes,
    use: t.uses ?? {},
    also,
    work: t.work,
    plant: t.plant ?? 12 * 0.8 * value, // about ten months' sales, from memory of the 1900 census
    usual: t.hands,
    value,
    ...(t.digs ? { needs: t.digs } : {}),
  };
}

// ---- What people buy in shops. Bread is for itself: a shop bakes what nobody else does
// Anywhere, and what can't be sent only where somebody makes it
export const basket = () => numbers().basket;
export const nearby = () => numbers().nearby;
