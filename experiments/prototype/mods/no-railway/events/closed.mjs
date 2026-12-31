// The railway is closed in 1915, by the calendar and on any course of the world. What costs less than £5 a tonne isn't
// worth carting to another line, so it can't come or go any more. Everything else goes by cart: steps/carting.mjs.
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  by: 'calendar',
  years: { from: 1915, usual: 1915 },
  once: true,
  when: world => ({ place: world.econ.gate }),
  tells: 'closed',
  does: [
    {
      short: [
        'hay',
        'beet',
        'logs',
        'firewood',
        'coal',
        'ore',
        'clay',
        'stone',
        'sand',
        'salt',
        'brick',
        'lime',
        'cement',
        'coke',
        'fertiliser',
      ],
    },
  ],
};
