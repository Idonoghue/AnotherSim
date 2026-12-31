import { closed, CARTING } from '../railway.mjs';
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  after: 4,
  once: true,
  from: 'gant-farms',
  when: world => closed(world) && world.econ.moved['gant>outside>grain'] > 0 && { place: 'gant', more: CARTING },
  tells: 'corn',
};
