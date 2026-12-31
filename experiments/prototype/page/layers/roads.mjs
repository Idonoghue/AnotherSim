// How good are the roads? The words and where they change are those of the inspector (road, in inspect.mjs). A street
// that is part of a road goes with the road.
const km = L => L.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0), 0) / 1000,
  state = x => (x < 0.2 ? 'good' : x < 0.5 ? 'fair' : x < 0.75 ? 'rutted' : 'bad'),
  MILES = 0.62137;

export default {
  id: 'roads',
  name: 'Roads',
  unit: 'miles',
  legend: [
    { tone: 'good', name: 'Good', wash: 'blue' },
    { tone: 'fair', name: 'Fair', wash: 'ochre' },
    { tone: 'rutted', name: 'Rutted', wash: 'rose lines', find: true },
    { tone: 'bad', name: 'Very bad', wash: 'rose cross', find: true },
    { tone: 'work', name: 'Under way', wash: 'bare dots', find: true },
  ],
  paint(w) {
    const L = [];
    for (const r of Object.values(w.roads))
      if (r.mode !== 'rail') L.push({ road: r.id, tone: state(r.wear), n: r.km * MILES });
    for (const s of Object.values(w.streets || {}))
      if (s.gone == null && !s.road) L.push({ road: s.id, tone: state(s.wear), n: km(s.pts) * MILES });
    for (const s of w.econ.sites || [])
      if (s.road && w.roads[s.road])
        L.push({
          road: s.road,
          tone: 'work',
          n: w.roads[s.road].km * MILES,
          says: `${Math.round(100 * Math.max(0, 1 - s.work / (s.workAll || s.work || 1)))}% done`,
        });
    return L;
  },
};
