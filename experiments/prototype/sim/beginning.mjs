// How a game begins that doesn't begin as usual: what a scenario says of its first day (contracts/place.d.ts), put into
// the world. newcomers.mjs calls it, and start() in index.mjs for what came before.
//   laid(w, S)            before the books are opened: our money, what others have and make, and what the roads are.
//                         Gives back the owners who have no place in the region yet
//   lately(w, S, still)   in start(), when shops, prices and people have found their level: what has happened since,
//                         month by month up to the first day. still(): one of those months
//   opened(w, S)          when the books are open: how worn the roads are, the rates, whom we have let down, and what
//                         some people think of us
// Nothing is made up for an effect: a works that shut a year ago has had a year in which its people looked for work,
// went, and left their shops without custom. Everybody finds that as the same rules leave it.
import * as R from '../record.mjs';
import { G } from '../core/game.mjs';
import { choose } from '../core/time.mjs';
import { office } from './departments/index.mjs';
import { allGoods, swings } from './goods.mjs';
import { shut } from './index.mjs';
import { clamp, sum } from './money.mjs';

const roadsIn = (w, S) =>
  Object.values(w.roads)
    .filter(l => l.mode !== 'rail')
    .map(l => [l, { ...S.roads?.all, ...S.roads?.[l.id] }, Object.values(w.streets).filter(s => s.road === l.id)]);

export function laid(w, S) {
  // What it began as stays with it, and in its saved games. Left out for the first there is, as it always was
  const id = Object.keys(G.scenarios).find(k => G.scenarios[k] === S);
  if (id !== Object.keys(G.scenarios)[0]) w.scenario = id;
  Object.assign(w.parties.administration, { cash: S.us.cash, debt: S.us.debt });
  const missing = [];
  for (const [id, o] of Object.entries(S.owners ?? {})) {
    const p = w.parties[id],
      f = w.firms[id];
    if (!p) {
      missing.push(id);
      continue;
    }
    if (o.cash != null) p.cash = o.cash;
    if (f && o.works?.size) f.size = o.works.size;
  }
  for (const [l, { mode }, streets] of roadsIn(w, S))
    if (mode && mode !== l.mode) {
      l.mode = mode;
      for (const s of [l, ...streets]) s.surface = choose(G, w, mode === 'metalled' ? 'hard road' : 'road', l.id).id;
    }
  return missing;
}

export function lately(w, S, still) {
  const L = S.lately ?? [],
    E = w.econ,
    from = w.t,
    months = Math.max(0, ...L.map(q => q.ago));
  for (let ago = months; ago > 0; ago--) {
    for (const q of L)
      if (q.ago === ago) {
        for (const id of q.shut ?? []) shut(w, w.firms[id], 'It was before our time');
        if (q.slump) {
          const { deep, left } = q.slump;
          for (const g of allGoods()) E.world[g] *= 1 - deep * swings(g);
          E.slump = { left: left + ago, deep, now: deep };
        }
      }
    still();
    if (E.slump.left) E.slump.left--;
  }
  // In months of the game, whose first is 0
  for (const f of Object.values(w.firms)) if (!f.open) f.closed -= w.t;
  return { from, months };
}

export function opened(w, S) {
  const E = w.econ,
    { here, there } = S.rates ?? {};
  for (const [l, { wear }, streets] of roadsIn(w, S))
    if (wear != null) {
      l.wear = wear;
      // As steps/bills.mjs has it: who lives there knows, and it is news only when it changes
      l.told = wear > 0.8 ? 2 : wear > 0.55 ? 1 : 0;
      for (const s of streets) s.wear = Math.round(10 * clamp(wear + 0.2)) / 10;
    }
  if (S.streets)
    for (const s of Object.values(w.streets)) if (!s.road && !s.far && s.gone == null) s.wear = S.streets.wear;
  if (here != null) E.rates = here;
  E.ratesThere = there ?? E.ratesThere;
  // One in the month before, the next two months earlier, and so on back
  for (let i = S.us.missed ?? 0; i > 0; i--) E.marks.push(1 - 2 * i);
  if (S.press) E.press = { mood: S.press, site: E.nextSite, loan: E.nextLoan, roads: E.budget.roads };
  for (const [id, x] of Object.entries(S.heads ?? {})) {
    const h = office(w)?.of[id]?.head;
    if (h) Object.assign(h, x, { able: { ...h.able, ...x.able }, leans: { ...h.leans, ...x.leans } });
  }
}
