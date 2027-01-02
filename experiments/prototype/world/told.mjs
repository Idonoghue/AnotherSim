// What a region is made from. Its land is the Marrable Country's for all of them so far (region.mjs); its places and
// roads stand in its entry (contracts/place.d.ts), and who has works there in the first scenario that is played in it.
//   told(region) -> { places, roads, owners, people, us }     owners: [id, name, trade, place, kit, tonnes a month];
//                                      people: those without works. Nothing else makes a difference to how it is laid
//                                      out, so a mark of this is in the mark of the code (stamp.mjs)
//   given(told)  -> its places with the kits of their works and all that was left out, as sites.mjs wants them
//   nameOf(seed, region), nameOf.world(w)     what its files in out/ are called after: world-1.json, bake-1-holm.bin.
//                                      The Marrable Country of 1904 has the bare seed, as it always had
import { G } from '../core/game.mjs';

export const FIRST = 'marrable';
export function told(region = FIRST) {
  const R = G.regions[region];
  if (!R) throw Error(`there is no region ${region}`);
  const { owners, us } = Object.values(G.scenarios).find(s => s.region === region) ?? {},
    // Somebody has to own what nobody else does
    all = Object.entries({ landlords: { name: 'Private landlords', cash: 20000 }, ...owners });
  return {
    places: R.places,
    roads: R.roads,
    owners: all
      .filter(([, o]) => o.works?.place)
      .map(
        ([
          id,
          {
            name,
            works: { trade, place, size },
          },
        ]) => {
          const kit = G.trades[trade]?.kit ?? 'farmyard';
          return [id, name, trade, place, kit, size];
        },
      ),
    people: all.filter(([, o]) => !o.works).map(([id, { name, cash = 0 }]) => [id, name, cash]),
    us,
  };
}
// What a region leaves out about a place follows from its size and its works
export const given = ({ places, owners }) =>
  Object.fromEntries(
    Object.entries(places).map(([id, p]) => {
      const works = owners.filter(o => o[3] === id && o[4] !== 'farmyard').map(o => [o[0], o[4]]),
        n = p.homes,
        part = f => Math.round(n * f);
      return [
        id,
        {
          ...{ shops: Math.round(45 + 0.3 * n), mix: { terrace: 0.4, villa: 0.05 }, hand: 'amsel' },
          ...{ spare: [works.some(([, kit]) => kit === 'mill') ? 'kiln' : 'foundry'], ...p, works },
          ...(p.town === true ? { town: { market: part(0.42), rows: part(0.41), villas: part(0.17) } } : {}),
        },
      ];
    }),
  );
export const nameOf = (seed, region = FIRST) =>
  region === FIRST ? String(seed) : `${seed}-${region.replace(':', '_')}`;
nameOf.world = w => nameOf(w.seed, w.region);
