// Counts the motors there are. Who buys one, and how much less harness, is in pack.json and goes with the years.
const MOTOR = 'saddler:motors',
  TONNES = 0.8; // what a motor weighs

/** @type {import('../../../contracts').Step} */
export default {
  after: 'shops',
  writes: ['mods'],
  run(world) {
    world.mods ??= {};
    const { motors } = (world.mods.saddler ??= { motors: {} });
    for (const place of Object.keys(world.places)) {
      const more = (world.econ.used[place]?.[MOTOR] ?? 0) / TONNES;
      if (more) motors[place] = (motors[place] ?? 0) + more;
    }
  },
};
