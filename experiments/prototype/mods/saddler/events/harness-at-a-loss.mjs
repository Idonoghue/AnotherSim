// Birkett has lost money over half a year, for three months now, and there are motors where he works.
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  after: 3,
  once: true,
  from: 'birkett',
  when(world) {
    const firm = Object.values(world.firms).find(f => f.owner === 'saddler:birkett' && f.way === 'saddler:saddlery'),
      motors = Math.floor(world.mods?.saddler?.motors[firm?.place ?? ''] ?? 0);
    if (!firm?.open || motors < 3 || firm.books.length < 12) return null;
    const lost = firm.books.slice(-6).reduce((sum, b) => sum + b.profit, 0) < 0;
    return lost && { firm: firm.id, place: firm.place, motors };
  },
  tells: 'harness-at-a-loss',
};
