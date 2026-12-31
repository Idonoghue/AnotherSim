import { pulls } from '../pulls.mjs';

/** @type {import('../../../contracts').Layer} */
export default {
  name: 'Carts',
  unit: 'streets',
  legend: [
    { tone: 'easy', name: 'Easy', wash: 'ochre' },
    { tone: 'heavy', name: 'Heavy', wash: 'blue lines' },
    { tone: 'worst', name: 'Worst', wash: 'rose cross', find: true },
  ],
  paint: (world, game) => pulls(world, game).map(({ street, tone, says }) => ({ street: street.id, tone, says })),
};
