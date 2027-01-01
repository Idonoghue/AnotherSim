// Looks after those out of work: work on the roads, which was a matter of Economic Planning, and coal in winter, which
// nobody gave. Who has the office decides how near it comes to the truth about who is in want.
const FEW = 8, // out of work in a place, and they are found something by their neighbours
  MANY = 0.06, // of all who want work there: then it is more than a few weeks between two places
  MONTHS = 6,
  WINTER = [11, 12, 1, 2],
  count = (n, game) => game.write('few', Math.round(n));

/** @type {import('../../../contracts').Departments.Entry} */
export default {
  // The Guardians gave way to the councils' Public Assistance Committees in 1930
  name: { 1904: 'Relief Office', 1930: 'Public Assistance' },
  clerks: { 1904: 0.3, 1920: 0.5, 1935: 0.8 },
  people: 'staff',
  set: 'ask',
  acts: ['relief', 'coals'],
  decide(world, me, game) {
    const { econ } = world,
      wait = [];
    for (const place of Object.keys(world.places)) {
      const { idle, want: all } = econ.at[place],
        // A poor head goes by hearsay, and comes too late or to the wrong place
        want = me.guess('idle:' + place, idle),
        name = game.name(place);
      if (want < FEW) continue;
      wait.push(name);
      const hands = Math.max(4, Math.round(want * (0.5 + 0.3 * me.leans.care))),
        cost = hands * econ.wage * 0.85 * MONTHS;
      if (
        want > MANY * all &&
        !econ.relief.some(r => r.place === place && r.until > world.t) &&
        cost < me.books.cash / 4
      )
        me.put(
          'relief',
          { place, hands, months: MONTHS },
          { why: `About ${count(want, game)} people at ${name} are without work.`, cost },
        );
      if (WINTER.includes(game.month))
        me.put(
          'relief-office:coals',
          { place },
          { why: `Applications for coal have come in from ${name}.`, key: `coals:${place}`, months: 1 },
        );
    }
    me.dept.doing = wait.length ? `Hearing applications from ${wait.slice(0, 2).join(' and ')}` : 'No applications';
  },
};
