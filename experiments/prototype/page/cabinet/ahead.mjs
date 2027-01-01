// What is in hand and what Finance expects of it, for the chart of money: page/paper/playfair.mjs draws it (outlook),
// page/paper/ledger.mjs reads it out. The forecast is the one the head of Finance keeps (Forecast, at the head of
// sim/departments/finance-sight.mjs), with their own mistakes in it, and what they said a year before beside what came.
//   sees(w)       is there a forecast at all? Not without a Finance department
//   outlook(w)    { past: [{ t, v }], ahead: [{ t, lo, mid, hi }], said: [{ t, lo, mid, hi, v, since }], dates, when }
//                 since: how much of what came is owing to what was decided afterwards, which nobody could foresee
import { dateAt } from '../words.mjs';
import { foreseen } from './read.mjs';

const BACK = 72, // months of our own books
  STALE = 3; // months after which a forecast is no longer looked at
const forecast = w => {
  const F = w.departments?.of.finance?.notes.forecast;
  return F?.rows.length && w.t - F.t < STALE ? F : null;
};
export const sees = w => !!forecast(w);
export function outlook(w) {
  const F = forecast(w),
    past = w.econ.history
      .filter(h => h.cash != null)
      .slice(-BACK)
      .map(h => ({ t: h.t, v: h.cash })),
    t0 = past[0].t,
    now = past.at(-1).t,
    // Finance speaks of what is in hand when a month begins, and the books of what was there when it had ended
    range = (t, [lo, mid, hi]) => ({ t: t - 1, lo, mid, hi }),
    ahead = (F?.rows ?? []).map(r => range(r.t, r.cash)).filter(r => r.t > now),
    end = ahead.at(-1)?.t ?? now;
  return {
    ...{ past, ahead, dates: F?.dates ?? [] },
    // Of two and three years before there is too much between that nobody could foresee
    said: foreseen(w)
      .filter(q => q.t - q.of === 12 && q.t - 1 >= t0)
      .map(q => ({ ...range(q.t, q.said), v: q.came, since: q.since ?? 0 })),
    when: Object.fromEntries(Array.from({ length: end - t0 + 1 }, (_, i) => [t0 + i, dateAt(t0 + i)])),
  };
}
