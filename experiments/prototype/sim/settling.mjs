// How long people have been at each building, and when that starts to show. One call a month, from month(); nothing
// else writes state.settled or state.again.
// A garden, a shed, a hedge are work people do with their own hands, from seed, cuttings and second-hand boards, so no
// money moves here. Bricks for a wall come out of what landlords and works already pay each month for repairs (MEND in
// index.mjs), which goes through pay() to a brickworks.
//   b.lived        years somebody has lived or worked there, moved on each month while they do. Kept only while the
//   plot still has something to gain.
//   state.settled  the same, but moved on in steps, because each change rebuilds one model on screen. The steps
//   are below: often at first, seldom later.
//   state.again    the settled years at which people came back after it had stood empty long enough for the garden to
//   go. Beds, washing and flowers count from there; trees, walls and sheds don't.
import * as R from '../record.mjs';
import { clamp, odds } from '../../buildings/core.mjs';
import { G } from '../core/game.mjs';
// The steps by which state.settled moves on: often at first, seldom later, and at different times for every
// building.
const LADDER = [0.12, 0.3, 0.55, 0.9, 1.35, 1.9, 2.6, 3.4, 4.4, 5.6, 7, 9, 12, 16, 21, 28, 37, 48, 62, 80];
// less goes on there, so every other step will do
const SELDOM = { shop: 1, inn: 1, church: 1, school: 1, station: 1, mill: 1, foundry: 1, brewery: 1, barn: 1 };
export function step(kit, seed, y) {
  const last = G.kits[kit]?.settles ?? 0;
  for (let i = SELDOM[kit] ? 1 : 0; i < LADDER.length; i += SELDOM[kit] ? 2 : 1) {
    const at = Math.round(LADDER[i] * (0.88 + 0.24 * odds(seed, 'step', i)) * 100) / 100;
    if (at > y + 1e-6) return LADDER[i] > last * 1.15 ? Infinity : at;
  }
  return Infinity;
} // the next one after y
// changes in one place in one month. The rest wait their turn, so a street never changes all at once
export const MOST = 3;
const BACK = [0.25, 0.8, 1.7, 3.2, 5.5, 8.5],
  GONE = 2,
  /* years empty before the garden is lost, and when what comes back shows */ FIRST = R.date({ t: 0 }).year,
  r2 = x => Math.round(x * 100) / 100;
const ahead = new WeakMap(); // the next step of each building: only a memory, never saved
const drawn = b => b.state.settled ?? Math.max(0, FIRST - b.built); // what the picture shows now
const nextOf = b => {
  let m = ahead.get(b);
  const at = drawn(b),
    again = b.state.again;
  if (!m || m.at !== at || m.again !== again) {
    const soft =
      again == null
        ? Infinity
        : again +
          (BACK.map((x, i) => x * (0.85 + 0.3 * odds(b.seed, 'back', i))).find(x => x > at - again + 0.01) ?? Infinity);
    ahead.set(b, (m = { at, again, next: Math.min(step(b.kit, b.seed, at), soft) }));
  }
  return m.next;
};
// How fast a year's worth gets done. Families: work, what rent leaves them, what they have put by, and whether the
// place is filling up, which is when landlords fence. Works: by what they turn out, so a pit's tip grows with its coal.
function pace(w, b, town) {
  const f = b.firm && w.firms[b.firm];
  if (f) return f.open && f.hands >= 0.5 ? clamp(f.out / (f.size + 0.001), 0, 1.2) : 0;
  if (b.state.empty > 0 || b.state.shut) return 0;
  if (b.homes && !b.people) return 0;
  return b.homes ? town[b.place] * (b.state.vac ? 0.4 : 1) : 1;
}
function howGoes(w, p, C) {
  const a = w.econ.at[p],
    c = C[p],
    rent = a.share ?? 1 / 6,
    purse = a.cash / Math.max(1, a.inc);
  return clamp(
    (0.45 + 0.6 * clamp((a.work - 0.6) / 0.35)) *
      clamp(1 + 3 * (1 / 6 - rent), 0.75, 1.2) *
      clamp(0.75 + 0.1 * purse, 0.75, 1.1) *
      (0.9 + 0.2 * clamp((c.lived / Math.max(1, c.homes) - 0.85) / 0.15)),
    0.3,
    1.4,
  );
}
export function settling(w, C) {
  const town = {},
    due = {};
  for (const p in w.places) {
    town[p] = howGoes(w, p, C);
    due[p] = [];
  }
  for (const id in w.buildings) {
    const b = w.buildings[id],
      last = G.kits[b.kit]?.settles;
    if (b.gone != null || !last) continue;
    const st = b.state;
    if (st.empty > 0) {
      if (st.empty >= GONE) b.left = 1;
      if (b.lived != null && b.vacated === w.t && r2(b.lived) !== st.settled) R.alter(w, id, { settled: r2(b.lived) });
      continue;
    } // the picture stands where they left it
    const old = drawn(b);
    if (b.left) {
      delete b.left;
      const y = r2(b.lived ?? Math.max(old, st.settled == null ? R.date(w).year - b.built : 0));
      b.lived = y;
      R.alter(w, id, { settled: y, again: y });
      continue;
    }
    const next = nextOf(b);
    if (next === Infinity) {
      if (b.lived != null) delete b.lived;
      continue;
    }
    b.lived = Math.round(((b.lived ?? old) + pace(w, b, town) / 12) * 1e4) / 1e4;
    if (b.lived >= next) due[b.place].push([(b.lived - next) / (next - old + 0.05), b]);
  }
  for (const p in due)
    for (const [, b] of due[p].sort((x, y) => y[0] - x[0] || (x[1].id < y[1].id ? -1 : 1)).slice(0, MOST))
      R.alter(w, b.id, { settled: r2(b.lived) });
}
