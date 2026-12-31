// Where do people live on top of each other? More than six to a home is when sim/ sends no more lodgers (moving, in
// sim/index.mjs).
import { buildingsIn } from '../../record.mjs';

export default {
  id: 'crowding',
  name: 'Crowding',
  unit: 'homes',
  legend: [
    { tone: 'room', name: 'Up to 6 to a home', wash: 'ochre' },
    { tone: 'crowded', name: 'More than 6', wash: 'rose cross', find: true },
  ],
  paint(w) {
    const L = [],
      n = {};
    for (const b of buildingsIn(w))
      if (b.homes && b.people) {
        const full = b.people > b.homes * 6;
        L.push({ building: b.id, tone: full ? 'crowded' : 'room', n: b.homes });
        if (full) n[b.place] = (n[b.place] || 0) + b.homes;
      }
    return [
      ...L,
      ...Object.keys(w.places).map(place => ({ place, says: n[place] ? `${n[place]} crowded` : 'None crowded' })),
    ];
  },
};
