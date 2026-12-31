// Birkett has shut. He puts it down to motors only if there are some where he works.
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  once: true,
  from: 'birkett',
  when(world) {
    const firm = Object.values(world.firms).find(f => f.owner === 'saddler:birkett' && f.way === 'saddler:saddlery');
    if (!firm || firm.open) return null;
    return { firm: firm.id, motors: (world.mods?.saddler?.motors[firm.place] ?? 0) >= 3 };
  },
  tells: facts => (facts.motors ? 'shop-shut-motors' : 'shop-shut'),
};
