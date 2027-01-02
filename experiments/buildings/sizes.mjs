// How large every plant of the country is: for whoever sets them out (world/green.mjs) and for whoever draws them
// (greenery.mjs). r: how far it reaches from its stem; h: how tall, both in metres; n: how many different ones there
// are.
export const KINDS = {
  oak: { n: 5, r: 7.1, h: 12.6, tree: true },
  elm: { n: 5, r: 5.6, h: 18.5, tree: true },
  beech: { n: 4, r: 6.2, h: 15.5, tree: true },
  ash: { n: 4, r: 5.3, h: 15.5, tree: true },
  willow: { n: 4, r: 4.7, h: 9.4, tree: true },
  alder: { n: 3, r: 3.1, h: 9.6, tree: true },
  thorn: { n: 4, r: 2.7, h: 4.7, tree: true },
  fruit: { n: 4, r: 2.5, h: 4.4, tree: true },
  yew: { n: 1, r: 3.7, h: 7.6, tree: true },
  pine: { n: 2, r: 4, h: 15, tree: true },
  spruce: { n: 2, r: 3.1, h: 15.5, tree: true },
  bramble: { n: 4, r: 1.75, h: 1.25, tree: false },
  hawthorn: { n: 3, r: 1.35, h: 2.3, tree: false },
  gorse: { n: 3, r: 1.2, h: 1.4, tree: false },
  elder: { n: 2, r: 1.5, h: 2.7, tree: false },
  bracken: { n: 2, r: 1.9, h: 0.9, tree: false },
  chestnut: { n: 1, r: 6.8, h: 15.5, tree: true },
  lime: { n: 3, r: 5.4, h: 17, tree: true },
  pollard: { n: 3, r: 1.75, h: 5.3, tree: true },
  poplar: { n: 3, r: 1.9, h: 20, tree: true },
  hedge: { n: 6, r: 2.9, h: 2, tree: false },
};
export const HEDGE = 4.8;
