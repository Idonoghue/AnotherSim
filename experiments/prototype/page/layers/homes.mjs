// Where does nobody live? Counted as totals() in record.mjs counts: homes over shops too, and a building is empty when
// nobody at all is in it.
import { buildingsIn, totals } from '../../record.mjs';

export default {
  id: 'homes',
  name: 'Homes',
  unit: 'homes',
  legend: [
    { tone: 'lived', name: 'Lived in', wash: 'ochre' },
    { tone: 'empty', name: 'Empty', wash: 'blue lines', find: true },
    { tone: 'worn', name: 'In bad repair', wash: 'bare cross', find: true },
  ],
  paint(w) {
    const L = [];
    for (const b of buildingsIn(w))
      if (b.homes) {
        L.push({ building: b.id, tone: b.people ? 'lived' : 'empty', n: b.homes });
        if (b.state.ruin >= 1) L.push({ building: b.id, tone: 'worn', n: b.homes });
      }
    return [
      ...L,
      ...Object.keys(w.places).map(place => {
        const n = totals(w, place).empty;
        return { place, says: n ? `${n} empty` : 'None empty' };
      }),
    ];
  },
};
