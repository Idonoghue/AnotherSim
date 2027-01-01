// The first motor anybody here has bought. In a game that begins later it is no news.
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  once: true,
  when(world, game) {
    const motors = world.mods?.saddler?.motors ?? {},
      place = Object.keys(motors).find(p => motors[p] >= 1);
    return place && game.art('transport') < 1915 ? { place } : null;
  },
  tells: 'first-motors',
};
