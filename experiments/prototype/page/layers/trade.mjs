// Which shops and inns are open, and how full is the market? Open is what lit() in sim/index.mjs says.
import { buildingsIn } from '../../record.mjs';
import { lit } from '../../sim/index.mjs';

export default {
  id: 'trade',
  name: 'Trade',
  unit: 'shops, stalls',
  legend: [
    { tone: 'open', name: 'Shop open', wash: 'ochre' },
    { tone: 'shut', name: 'Shop shut', wash: 'blue lines', find: true },
    { tone: 'stalls', name: 'Stalls taken', wash: 'rose dots', find: true },
  ],
  paint(w) {
    const L = [],
      open = {},
      M = w.econ.market?.at || {};
    for (const b of buildingsIn(w))
      if (b.use === 'shop' || b.use === 'inn') {
        const on = lit(b);
        L.push({ building: b.id, tone: on ? 'open' : 'shut' });
        if (on) open[b.place] = (open[b.place] || 0) + 1;
      }
    for (const m of Object.values(M))
      if (w.buildings[m.building])
        L.push({ building: m.building, tone: 'stalls', n: m.taken, says: `${m.taken} of ${m.pitches} stalls` });
    return [...L, ...Object.keys(w.places).map(place => ({ place, says: `${open[place] || 0} shops open` }))];
  },
};
