import { walks, THINGS } from '../walks.mjs';

/** @type {import('../../../contracts').Layer} */
export default {
  name: 'Walks',
  unit: 'homes',
  legend: [
    { tone: 'near', name: 'All near', wash: 'ochre' },
    { tone: 'one', name: 'One far off', wash: 'blue lines', find: true },
    { tone: 'more', name: 'Two or three', wash: 'rose cross', find: true },
  ],
  paint: (world, game) =>
    walks(world, game).map(({ home, far }) => ({
      building: home.id,
      n: home.homes,
      tone: ['near', 'one'][far.length] || 'more',
      says: far.map(k => THINGS[k]).join(', '),
      ...Object.fromEntries(far.map(k => [k, 'far'])),
    })),
};
