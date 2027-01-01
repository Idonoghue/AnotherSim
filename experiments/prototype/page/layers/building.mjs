// What is being built, by whom, and when will it be done? Every job in econ.sites, in the words of page/build/hand.mjs.
// The month beside a job is the one it will be finished by.
import { jobs, lies, still, doneIn } from '../build/hand.mjs';
import { farms } from '../../sim/farms.mjs';

export default {
  id: 'building',
  name: 'Building',
  unit: 'jobs',
  legend: [
    { tone: 'ours', name: 'Ours', wash: 'blue lines', find: true },
    { tone: 'others', name: 'Others’', wash: 'ochre', find: true },
    { tone: 'still', name: 'Waiting', wash: 'rose cross', find: true },
  ],
  paint(w) {
    const L = [],
      at = {};
    for (const j of jobs(w)) {
      const s = j.site,
        tone = still(w, j) ? 'still' : j.ours ? 'ours' : 'others',
        it = lies(w, s) || (s.farm ? { building: farms(w, s.place).find(h => h.id === s.farm)?.building } : null);
      at[s.place] = (at[s.place] || 0) + j.men;
      if (!it || !Object.values(it)[0]) continue;
      L.push({ ...it, tone, says: doneIn(w, j, true) || still(w, j), job: s.id });
      for (const id of (s.plots || []).slice(1)) L.push({ plot: id, tone, n: 0, job: s.id });
    }
    return [
      ...L,
      ...Object.keys(w.places).map(place => ({ place, says: at[place] ? `${at[place]} building` : 'No building' })),
    ];
  },
};
