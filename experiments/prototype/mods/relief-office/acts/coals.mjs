// Coal for a month to every home where nobody has work, paid to the home. So many as the office can visit: with half
// its clerks it is half of them.
const EACH = 0.2; // tonnes: a hundredweight a week

/** @type {import('../../../contracts').Act<{ place: string }>} */
export default {
  dept: 'office',
  plan(world, { place }, game) {
    const at = world.econ.at[place];
    if (!at) return { no: { say: 'coals.nowhere' } };
    const homes = Math.round(at.idle * Math.min(1, game.office('relief-office:office')?.strength ?? 1)),
      cost = homes * EACH * world.econ.prices[place].coal;
    if (!homes) return { no: { say: 'coals.nobody', place } };
    if (game.cash('administration') < cost) return { no: { say: 'coals.short', cost } };
    return {
      cost,
      say: { say: 'coals.plan', place, homes, cost },
      do() {
        game.pay('administration', `home:${place}`, cost, 'coal for the poor');
        game.tell('coals.news', { place, homes }, { place });
        return {};
      },
    };
  },
};
