// A stand-in region on a plain grid, in the right shape, until world/make.mjs is ready. Good for testing sim, trade,
// page and view without waiting.
import * as R from './record.mjs';
import './packs/base-1904/index.mjs'; // whoever makes a region has the goods, trades and kits it is made of
export const PLACES = [
  ['marrable', 'Marrable', [5220, 4050], 640],
  ['holm', 'Holm Weir', [1520, 6700], 215],
  ['stennet', 'Stennet', [5720, 7650], 90],
  ['gant', "Gant's End", [9120, 2450], 80],
  ['cray', 'Cray', [1320, 1800], 75],
  ['lowmere', 'Lowmere', [6320, 850], 65],
]; // id, name, at, homes in 1904 (about half the old books, which had far more people than paid work)
export const FIRMS = [
  ['pallister', 'Pallister', 'linen mill', 'holm', 'mill', 24],
  ['broome', 'Broome', 'coal', 'stennet', 'pit', 750],
  ['ockenden', 'Ockenden', 'foundry', 'marrable', 'foundry', 18],
  ['lorrimer', 'Lorrimer', 'brickworks', 'lowmere', 'kiln', 150],
  ['tolley', 'Tolley', 'brewery', 'marrable', 'brewery', 70],
  ['cray-farms', 'Cray farms', 'grain', 'cray', 'farmyard', 80],
  ['lowmere-farms', 'Lowmere farms', 'grain', 'lowmere', 'farmyard', 50],
  ['marrable-farms', 'Marrable farms', 'grain', 'marrable', 'farmyard', 115],
  ['holm-farms', 'Holm farms', 'grain', 'holm', 'farmyard', 35],
]; // id, name, way, place, kit, size: tonnes a month
export function fake(seed = 1) {
  const w = R.empty(seed);
  Object.assign(w.parties.administration, { cash: 14500, debt: 30000 });
  R.addParty(w, { id: 'landlords', name: 'Private landlords', kind: 'person', cash: 20000 });
  R.addParty(w, { id: 'averill', name: 'Averill', kind: 'person', cash: 3000 });
  for (const [id, name, at, homes] of PLACES) {
    R.addPlace(w, { id, name, at, W: 760, D: 640 });
    const spare = Math.ceil(homes * 0.15),
      n = homes + Math.ceil(homes / 14) + spare;
    for (let i = 0; i < n; i++) {
      const x = at[0] + 40 + (i % 48) * 14,
        y = at[1] + 40 + Math.floor(i / 48) * 34,
        k = i < homes ? 'home' : i < n - spare ? (i % 4 ? 'shop' : 'inn') : 'home',
        p = R.addPlot(w, {
          place: id,
          poly: [
            [x, y],
            [x + 12, y],
            [x + 12, y + 26],
            [x, y + 26],
          ],
          street: [1, 0, 0, 0],
          use: k,
          owner: i < n - spare ? 'landlords' : 'administration',
        });
      if (i < n - spare)
        R.build(w, p.id, {
          kit: { home: 'cottage', shop: 'shop', inn: 'inn' }[k],
          homes: k === 'home' ? 1 : 0,
          people: k === 'home' ? 5 : 0,
          built: 1850 + ((i * 37) % 54),
        });
    }
  }
  for (const [id, name, way, place, kit, size] of FIRMS) {
    const farm = kit === 'farmyard',
      n = FIRMS.findIndex(f => f[0] === id),
      a = w.places[place].at,
      x = a[0] + 40 + (n % 4) * 170,
      y = a[1] + 700;
    R.addParty(w, { id, name, kind: farm ? 'farm' : 'company', cash: 0 });
    const p = R.addPlot(w, {
      place,
      poly: [
        [x, y],
        [x + 110, y],
        [x + 110, y + 80],
        [x, y + 80],
      ],
      street: [1, 0, 0, 0],
      use: farm ? 'farm' : 'works',
      owner: id,
    });
    w.firms[id] = {
      id,
      name,
      owner: id,
      way,
      place,
      building: null,
      cash: 0,
      size,
      hands: 0,
      out: 0,
      books: [],
      open: true,
    };
    w.firms[id].building = R.build(w, p.id, { kit, firm: id, built: 1880 }).id;
  }
  for (const [a, b, km, mode] of [
    ['marrable', 'holm', 5.2, 'road'],
    ['marrable', 'stennet', 4.4, 'road'],
    ['marrable', 'gant', 4.6, 'marsh'],
    ['marrable', 'cray', 5, 'road'],
    ['marrable', 'lowmere', 3.8, 'road'],
    ['lowmere', 'gant', 3.5, 'track'],
    ['holm', 'stennet', 4.8, 'track'],
  ])
    w.roads[`${a}-${b}`] = {
      id: `${a}-${b}`,
      a,
      b,
      km,
      mode,
      wear: 0.3,
      surface: mode === 'track' ? 'dirt' : 'gravel',
      pts: [w.places[a], w.places[b]].map(p => [p.at[0] + 380, p.at[1] + 320]),
    };
  return w;
}
