// Whose is it? Every plot and field, by its owner in the record. The contract is at the head of index.mjs.
import { plotsIn } from '../../record.mjs';
const whose = (w, id) => ({ administration: 'ours', outside: 'outside' })[w.parties[id]?.kind] || 'private';

export default {
  id: 'ownership',
  name: 'Ownership',
  unit: 'plots',
  legend: [
    { tone: 'ours', name: 'Ours', wash: 'blue lines', find: true },
    { tone: 'private', name: 'Private', wash: 'ochre' },
    { tone: 'outside', name: 'Outside', wash: 'rose cross', find: true },
  ],
  paint(w) {
    const L = plotsIn(w).map(p => ({ plot: p.id, tone: whose(w, p.owner), free: !p.building })),
      free = {};
    for (const a of L)
      if (a.free && a.tone === 'ours') {
        const p = w.plots[a.plot].place;
        free[p] = (free[p] || 0) + 1;
      }
    for (const f of Object.values(w.fields)) if (f.gone == null) L.push({ field: f.id, tone: whose(w, f.owner), n: 0 });
    return [
      ...L,
      ...Object.keys(w.places).map(place => ({
        place,
        says: free[place] ? `${free[place]} free plots of ours` : 'No free plot of ours',
      })),
    ];
  },
};
