// The first motor anybody here has bought. In a game that begins later it is no news.
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  once: true,
  when(world, game) {
    const place = Object.keys(world.mods?.saddler?.motors ?? {})[0];
    return place && game.art('transport') < 1915 ? { place } : null;
  },
  tells: 'first-motors',
};
