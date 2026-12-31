import { pulls } from '../pulls.mjs';

// A layer can't paint a street, so the plots along it are painted. The first counts for the street, the others for 0.
/** @type {import('../../../contracts').Layer} */
export default {
  name: 'Carts',
  unit: 'streets',
  legend: [
    { tone: 'easy', name: 'Easy', wash: 'ochre' },
    { tone: 'heavy', name: 'Heavy', wash: 'blue lines' },
    { tone: 'worst', name: 'Worst', wash: 'rose cross', find: true },
  ],
  paint: (world, game) =>
    pulls(world, game).flatMap(({ street, plots, tone, says }) =>
      plots.map((p, i) => ({ plot: p.id, n: i ? 0 : 1, tone, says, street: street.id, place: street.place })),
    ),
};
