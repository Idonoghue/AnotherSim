// Who lives and works where on the first day, once the sim has opened its books.   node world/people.mjs [seed ...]
import { load } from './make.mjs';
import { start, census } from '../sim/index.mjs';
export function firstDay(w0) {
  const before = census(JSON.parse(JSON.stringify(w0))),
    w = start(JSON.parse(JSON.stringify(w0))),
    C = census(w),
    T = {},
    all = { people: 0, homes: 0, empty: 0, jobs: 0, ha: 0 };
  for (const p in w.places) {
    const c = C[p],
      a = w.econ.at[p],
      row = (T[p] = {
        'people drawn': before[p].people,
        people: c.people,
        homes: c.homes,
        empty: c.homes - c.lived,
        'empty %': Math.round(100 * (1 - c.lived / c.homes)),
        jobs: Math.round(a.jobs),
        wanted: Math.round(a.want),
        ha: Math.round(
          Object.values(w.fields)
            .filter(f => f.place === p && f.gone == null)
            .reduce((s, f) => s + f.ha, 0),
        ),
        farmyards: Object.values(w.buildings).filter(b => b.place === p && b.kit === 'farmyard').length,
        'free plots': Object.values(w.plots).filter(q => q.place === p && !q.building).length,
      });
    for (const k in all) all[k] += row[k];
  }
  T.all = { ...all, 'empty %': Math.round((100 * all.empty) / all.homes) };
  return T;
}
if (process.argv[1] && import.meta.filename === process.argv[1])
  for (const s of process.argv.slice(2).length ? process.argv.slice(2) : [1]) {
    console.log('seed', s);
    console.table(firstDay(await load(+s)));
  }
