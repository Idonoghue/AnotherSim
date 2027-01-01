// The uses of land: what a hectare gives in a year, and the months of work it takes.
/** @type {import('../../contracts').Table<import('../../contracts').LandUse>} */
export default {
  grain: { gives: 'grain', tonnes: 1.97, work: 1.7 },
  hay: { gives: 'hay', tonnes: 3.5, work: 0.6 },
  milk: { gives: 'milk', tonnes: 2.2, work: 1.3 },
  animals: { gives: 'animals', tonnes: 0.25, work: 0.4 },
  wool: { gives: 'wool', tonnes: 0.025, work: 0.15 },
  flax: { gives: 'flax', tonnes: 0.47, work: 2.4 },
  beet: { gives: 'beet', tonnes: 25, work: 3 },
  logs: { gives: 'logs', tonnes: 2.5, work: 0.3 },
  firewood: { gives: 'firewood', tonnes: 4, work: 0.7 },
};
