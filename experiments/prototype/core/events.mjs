// Tells what happens (contracts/month.d.ts, Event). A trial for step 3. Once a month, when everything else is done.
//   events(world, game, table) -> [{ event, from, tells, facts }]      table: the registry of events
// world.events remembers since when something has held, and what has been told: { 'mod:name|b12': [months, told] }
const THING = ['building', 'firm', 'plot', 'field', 'road', 'place', 'who']; // tells two of a kind apart
export function events(world, game, table) {
  const was = world.events || {},
    now = {},
    out = [],
    wrote = new Set();
  for (const [id, e] of Object.entries(table)) {
    if (e.month && e.month !== game.month) continue;
    for (const facts of [e.when(world, game)].flat()) {
      if (!facts) continue;
      const key = [id, facts[THING.find(k => facts[k] != null) ?? '']].filter(x => x != null).join('|'),
        [n, told] = was[key] || [0, 0];
      now[key] = [n + 1, told];
      if (told || n < (e.after ?? 0)) continue;
      now[key][1] = 1;
      // Nobody writes twice in a month. What falls due with it is told by the one letter
      if (e.from && wrote.has(e.from)) continue;
      if (e.from) wrote.add(e.from);
      out.push({ event: id, from: e.from, tells: typeof e.tells === 'function' ? e.tells(facts) : e.tells, facts });
    }
  }
  if (Object.keys(now).length || world.events) world.events = now;
  return out;
}
