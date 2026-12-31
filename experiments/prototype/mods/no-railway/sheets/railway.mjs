import { notes, people } from '../railway.mjs';

/** @type {import('../../../contracts').Sheet} */
export default {
  of: 'place',
  name: 'Railway',
  layer: 'homes',
  read(world, place, game) {
    const n = notes(world),
      at = world.econ.at[place],
      rows = n?.rows[place] || [],
      gone = n?.since && Math.max(0, world.t - n.since.t);
    return {
      figures: [
        { id: 'people', name: 'People', value: people(game, place), big: true },
        ...(n?.since
          ? [
              { id: 'before', name: 'When it closed', value: n.since.people[place] || 0 },
              { id: 'since', name: 'Closed for', value: game.write(gone < 12 ? 'months' : 'years', gone) },
            ]
          : [{ id: 'since', name: 'Railway', value: 'Open' }]),
        { id: 'idle', name: 'Out of work', value: Math.round(at.idle), of: Math.round(at.want) },
      ],
      chart: {
        rows: rows.map(([t, people, idle]) => ({ t, v: [people, idle] })),
        lines: [
          { name: 'People', end: 'people', dye: 'blue' },
          { name: 'Out of work', end: 'out of work', dye: 'red' },
        ],
        says: v => game.write('number', v),
      },
    };
  },
};
