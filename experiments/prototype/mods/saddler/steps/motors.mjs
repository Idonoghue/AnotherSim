// People buy motors from Outside, one at a time, and pay for them. The more there are, the less harness fetches. What
// becomes of the saddler then is the game's business: he loses money, puts off his men, and shuts.
const HARNESS = 'saddler:harness',
  MOTOR = 'saddler:motors',
  TONNES = 0.8, // what a motor weighs
  FEWER = 50, // so many motors, and harness fetches half
  // Motors bought in a year for each thousand people, by the state of the art
  BOUGHT = [[1904, 0.1], [1908, 0.6], [1914, 2.4], [1920, 5], [1930, 12]]; // prettier-ignore

/** @param {number} year */
function bought(year) {
  if (year < BOUGHT[0][0]) return 0;
  for (let i = 1; i < BOUGHT.length; i++) {
    const [y0, v0] = BOUGHT[i - 1],
      [y1, v1] = BOUGHT[i];
    if (year <= y1) return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0);
  }
  return BOUGHT[BOUGHT.length - 1][1];
}

/** @type {import('../../../contracts').Step} */
export default {
  after: 'outside',
  writes: ['econ.world', 'econ.at', 'econ.flows', 'parties', 'mods'],
  run(world, month, game) {
    world.mods ??= {};
    const { econ } = world,
      mine = (world.mods.saddler ??= { motors: {}, people: {} }),
      price = econ.world[MOTOR] * TONNES,
      rate = bought(game.art('transport')) / 12000,
      // In a game begun later the households buy motors by themselves, and then they are only counted
      ordinary = (econ.brought[MOTOR] ?? 0) > 0;
    for (const place of Object.keys(world.places)) {
      let more = 0;
      // Counting heads takes time, so it is done once a year
      if (world.t % 12 === 0 || !(place in mine.people))
        mine.people[place] = game.buildings(place).reduce((sum, b) => sum + b.people, 0);
      if (ordinary) more = (econ.used[place]?.[MOTOR] ?? 0) / TONNES;
      else if (game.has(MOTOR) && price > 0 && game.cash('home:' + place) > price * 4) {
        const wanted = rate * mine.people[place];
        more = Math.floor(wanted) + (game.chance('motor', place) < wanted % 1 ? 1 : 0);
        if (more) more = game.pay('home:' + place, 'outside', price * more, 'motors') / price;
      }
      if (more) mine.motors[place] = (mine.motors[place] ?? 0) + more;
    }
    let all = 0;
    for (const place of Object.keys(mine.motors)) all += mine.motors[place];
    econ.world[HARNESS] = 270 / (1 + all / FEWER);
  },
};
