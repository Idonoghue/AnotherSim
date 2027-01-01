// Where are the schools, and are they teaching? A school shuts when its teachers aren't paid (schoolhouse, in
// sim/index.mjs).
import { buildingsIn } from '../../record.mjs';

export default {
  id: 'schools',
  name: 'Schools',
  unit: 'schools',
  legend: [
    { tone: 'open', name: 'Open', wash: 'blue lines', find: true },
    { tone: 'shut', name: 'Shut', wash: 'rose cross', find: true },
  ],
  paint: w =>
    buildingsIn(w)
      .filter(b => b.kit === 'school')
      .map(b => ({ building: b.id, tone: b.state.shut ? 'shut' : 'open' })),
};
