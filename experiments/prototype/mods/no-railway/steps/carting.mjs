// Counts the people, and once the railway is closed has everything that crosses the edge of the region carted on to
// the next line by Outside's carters. Whoever sells it or uses it pays; for what people buy the shops do.
import { closed, people, CARTING } from '../railway.mjs';

/** @type {import('../../../contracts').Step} */
export default {
  after: 'make',
  writes: ['mods', 'parties', 'firms', 'econ.at', 'econ.flows'],
  run(world, month, game) {
    world.mods ||= {};
    const n = (world.mods['no-railway'] ||= { since: null, rows: {} });
    if (world.t % 3 === 0)
      for (const id in world.places)
        (n.rows[id] ||= []).push([world.t, people(game, id), Math.round(world.econ.at[id].idle)]);
    if (!closed(world)) return;
    n.since ||= { t: world.t, people: Object.fromEntries(Object.keys(world.places).map(id => [id, people(game, id)])) };

    const firms = Object.values(world.firms).filter(f => f.open);
    for (const way in world.econ.moved) {
      const [from, to, good] = way.split('>');
      if (from !== 'outside' && to !== 'outside') continue;
      const place = from === 'outside' ? to : from,
        there = firms.filter(f => f.place === place && (to === 'outside' ? f.stock[good] != null : f.use[good] > 0)),
        size = there.reduce((sum, f) => sum + f.size, 0),
        cost = world.econ.moved[way] * CARTING;
      if (size > 0) for (const f of there) game.pay(`firm:${f.id}`, 'outside', (cost * f.size) / size, 'carting');
      else game.pay(`shops:${place}`, 'outside', cost, 'carting');
    }
  },
};
