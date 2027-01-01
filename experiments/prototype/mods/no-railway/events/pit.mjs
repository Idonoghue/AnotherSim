import { closed } from '../railway.mjs';
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  after: 2,
  once: true,
  from: 'broome',
  when(world) {
    const f = world.firms.broome;
    return closed(world) && f?.open && { firm: f.id, hands: Math.round(f.hands) };
  },
  tells: 'pit',
};
