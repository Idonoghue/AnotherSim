// The advance stands still from now on, or as soon as it has come to `year`: all of it, or some strands. The calendar
// goes on.
/** @type {import('../../../contracts').Act<{ year?: number, strands?: string[] }>} */
export default {
  plan(world, { year, strands } = {}, game) {
    if (year != null && !(year > 0)) return { no: { say: 'freeze.no-year' } };
    return {
      cost: 0,
      say: { say: 'freeze.done', year: year && Math.floor(year) },
      do() {
        game.unbend('player');
        for (const s of strands ?? game.strands) game.bend('player', { strands: [s], at: year ?? game.art(s) });
        return {};
      },
    };
  },
};
