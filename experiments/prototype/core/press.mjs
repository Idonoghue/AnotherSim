// When the newspaper comes out. The number of months stands in the pack (packs/base-1904/gazettes.mjs), and everybody
// who
// has to reckon with it asks here.
//   every()          months from one issue to the next
//   out(w, t)        does one come out in month t (the present one)? They are counted from January, so that one a
//                    quarter comes in January, April, July and October
//   next(w)          the month of the next one after this month
//   beside(months)   so many months, or as many more as it takes for what waits that long to lie beside an issue once
import { G } from './game.mjs';
import { date } from './time.mjs';

export const every = () => Math.max(1, Math.round(G.gazettes.advertiser?.every ?? 1));
export const out = (w, t = w.t) => (({ year, month }) => (year * 12 + month) % every() === 0)(date(w, t));
export function next(w) {
  let t = w.t + 1;
  while (!out(w, t)) t++;
  return t;
}
export const beside = months => Math.max(months, every());
