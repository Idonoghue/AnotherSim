// Has every works the hands it wants, and has everybody work? What a works wants is what it asked for last month
// (sim/index.mjs, hireAll), not all it has room for.
import { buildingsIn } from '../../record.mjs';
const hands = f => ({
  has: Math.round(f.hands + (f.office || 0)),
  wants: Math.round(Math.max(f.hands, ((f.wanted || 0) * (f.work || 0)) / (f.hours || 1)) + (f.office || 0)),
});

export default {
  id: 'work',
  name: 'Work',
  unit: 'works',
  legend: [
    { tone: 'full', name: 'Has its hands', wash: 'ochre' },
    { tone: 'short', name: 'Short of hands', wash: 'blue lines', find: true },
    { tone: 'shut', name: 'Shut', wash: 'sepia cross', find: true },
  ],
  paint(w) {
    const L = [];
    for (const b of buildingsIn(w)) {
      const f = b.firm && w.firms[b.firm];
      if (!f) continue;
      const { has, wants } = hands(f),
        main = f.building === b.id;
      L.push({
        building: b.id,
        firm: f.id,
        tone: !f.open ? 'shut' : has < wants * 0.97 - 0.5 ? 'short' : 'full',
        n: main ? 1 : 0,
        ...(main ? { says: f.open ? (has < wants ? `${has} of ${wants} hands` : `${has} hands`) : 'Shut' } : {}),
      });
    }
    return [
      ...L,
      ...Object.keys(w.places).map(place => {
        const a = w.econ.at?.[place] || {},
          idle = Math.round(a.idle || 0),
          open = Math.round(a.open || 0);
        return {
          place,
          idle,
          open,
          says: idle ? `${idle} out of work` : open ? `${open} hands wanted` : 'All in work',
        };
      }),
    ];
  },
};
