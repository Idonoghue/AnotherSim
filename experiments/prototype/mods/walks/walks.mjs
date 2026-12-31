// Every home with the kilometres to the nearest of three things. Open schools only, and works, farms and shops that
// are trading.
export const FAR = 0.8; // half a mile
export const THINGS = { school: 'A school', work: 'Paid work', shop: 'A shop' };

/** @type {(world: import('../../contracts').World, game: import('../../contracts').Ask) => any[]} */
export function walks(world, game) {
  const all = game.buildings(),
    open = all.filter(b => game.trading(b)),
    to = {
      school: open.filter(b => game.is(b, 'school')),
      work: open.filter(b => b.use === 'farm' || b.use === 'works'),
      shop: open.filter(b => b.use === 'shop'),
    };
  return all
    .filter(b => b.homes)
    .map(b => {
      const km = Object.fromEntries(Object.keys(to).map(k => [k, game.nearest(b, to[k])]));
      return { home: b, km, far: Object.keys(km).filter(k => km[k] > FAR) };
    });
}
