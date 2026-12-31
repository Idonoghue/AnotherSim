// A school that has been shut for a year, one at a time. All of them shut together, when we can't pay the teachers.
/** @type {import('../../../contracts').Event} */
export default {
  timeline: 'any',
  after: 12,
  from: 'vicar',
  when(world, game) {
    if (world.econ.crew.schools >= 1) return null; // every teacher is paid, so none is shut
    const schools = game.buildings().filter(b => game.is(b, 'school'));
    return schools
      .filter(b => !game.trading(b))
      .map(b => ({ building: b.id, place: b.place, others: schools.some(o => o.id !== b.id && o.place === b.place) }));
  },
  tells: facts => (facts.others ? 'one-school-shut' : 'school-shut'),
};
