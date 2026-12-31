// How many are left one, three, five, ten and twenty years after the railway was closed.
import { notes, people } from '../railway.mjs';
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  when(world, game) {
    const n = notes(world);
    if (!n?.since) return null;
    const months = world.t - n.since.t;
    if (![12, 36, 60, 120, 240].includes(months)) return null;
    const sum = of => of.reduce((a, b) => a + b, 0);
    return {
      months,
      people: sum(Object.keys(world.places).map(id => people(game, id))),
      before: sum(Object.values(n.since.people)),
    };
  },
  tells: 'count',
};
