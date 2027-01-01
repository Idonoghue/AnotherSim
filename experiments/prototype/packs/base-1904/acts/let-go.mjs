// What the player has frozen moves on from where it stands. It doesn't jump.
/** @type {import('../../../contracts').Act<{}>} */
export default {
  plan: (world, args, game) => ({
    cost: 0,
    say: { say: 'let-go.done' },
    do() {
      game.unbend('player');
      return {};
    },
  }),
};
