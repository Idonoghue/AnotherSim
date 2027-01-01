import { closed } from '../railway.mjs';
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  after: 3,
  once: true,
  from: 'lorrimer',
  when(world) {
    const f = world.firms.lorrimer;
    return closed(world) && f?.open && world.econ.need.brick > f.size && { firm: f.id };
  },
  tells: 'bricks',
};
