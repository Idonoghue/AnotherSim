// The market: who takes a pitch this month, and what they pay for it. index.mjs calls marketDay() once a month; nothing
// else in sim/ knows about stalls.
// Browser-safe and repeatable. Money moves only through pay(), and nothing here looks at how the player is doing.
//
// Everybody who might stand here weighs what a pitch would bring them against what a month of market days costs: the
// due, a cart and its horse over the roads as they are, and their own time.
// The more stalls there are, the less each takes, so traders come until the next one would not think it worth the
// trouble. There are three kinds:
//   farms    a farm's family with butter, eggs, fowls, roots and greens to sell. More land and a good year send more of
//   them, summer and autumn more than winter
//   makers   people who live by a trade and have no shop to do it in: tailors, cobblers, tinsmiths, bakers, dealers.
//   When shops shut, there are more of them
//   hawkers  people without work, with a barrow or a basket. They have little to lose by coming
// Their takings are not new money: they are a part of what the shops account of each place already takes, and farms
// sell here a part of what the land already grows. Only the due is paid here.
import * as R from '../record.mjs';
import { planOf } from '../kits/market-plan.mjs';
import { clamp, sum, r2, pay, news } from './money.mjs';
import { ways, soil, census, lit } from './index.mjs';

export const DUE = 0.5; // pounds a month for a pitch, ten shillings: half a crown each market day
// of what is spent in the shops of a market town, the part spent at its stalls; and of a stall's takings, what is left
// when the goods are paid for
const PART = 0.16,
  KEEP = 0.35;
// land for each farm family that could come; hands who find their place behind a shop's counter; km a carter goes to
// market and back in a day
const HECTARES = 22,
  COUNTER = 3.6,
  REACH = 14;
// what a month of market days is worth to them in pounds, and the tonnes they cart, there and part of it back
const TIME = { farm: 0.95, maker: 1.1, hawker: 0.6 },
  LOAD = { farm: 1.5, maker: 1.1, hawker: 0 };
// January first: what a farm has to sell, and how many people come to buy
const FIELD = [0.5, 0.5, 0.55, 0.65, 0.85, 1.05, 1.2, 1.2, 1.2, 1.1, 0.8, 0.75],
  CUSTOM = [0.92, 0.92, 0.96, 1, 1, 1.02, 1.02, 1, 1.03, 1.02, 0.98, 1.15];
const month = w => R.date(w).month,
  whole = n => Math.max(0, Math.round(n));

// How many would take a pitch in this place at this due, and who they are. `pitches`: how many there are. The same sum
// answers the player's question before a due is changed, and whether a place without a market could carry one.
export function stalls(
  w,
  place,
  { due = w.econ.market?.due ?? DUE, pitches = 1e9, D = ways(w), land = soil(w), C = census(w) } = {},
) {
  const E = w.econ,
    m = month(w),
    spent = E.at[place].shops.takings * PART * CUSTOM[m],
    pool = [];
  for (const p in w.places) {
    const way = D[p][place];
    if (way.km > REACH) continue;
    const a = E.at[p],
      cost = k => due + TIME[k] + way.c * LOAD[k];
    if (land[p]) {
      const f = Object.values(w.firms).find(f => f.place === p && f.open && f.way === 'grain');
      if (f)
        pool.push({
          what: 'farms',
          place: p,
          who: 'firm:' + f.id,
          n: (land[p].ha / HECTARES) * FIELD[m] * (E.harvest || 1),
          cost: cost('farm'),
        });
    }
    const shops = C[p].fronts.filter(lit).length;
    pool.push({
      what: 'makers',
      place: p,
      who: 'shops:' + p,
      n: Math.max(0, a.shops.hands - shops * COUNTER),
      cost: cost('maker'),
    });
    if (way.km < 6)
      pool.push({ what: 'hawkers', place: p, who: 'shops:' + p, n: (a.idle || 0) * 0.1, cost: cost('hawker') });
  }
  // Nobody's time is worth quite the same: some would come for seven tenths of that cost, some only for three tenths
  // more
  const keen = x => clamp((x - 0.7) / 0.6);
  const come = clears => sum(pool.map(q => q.n * keen(clears / q.cost)));
  let lo = 0,
    hi = sum(pool.map(q => q.n)) + 1;
  for (let i = 0; i < 40; i++) {
    const n = (lo + hi) / 2;
    if (come((KEEP * spent) / n) > n) lo = n;
    else hi = n;
  }
  const want = (lo + hi) / 2,
    clears = (KEEP * spent) / Math.max(1, want),
    n = Math.min(want, pitches);
  return {
    want: whole(want),
    taken: whole(n),
    each: r2(spent / Math.max(1, n)),
    pool: pool.map(q => ({ ...q, come: q.n * keen(clears / q.cost) })),
  };
}
// Whole traders, by where they come from, adding up to n
function share(pool, n) {
  const all = sum(pool.map(q => q.come)) || 1,
    L = pool.map(q => {
      const x = (q.come / all) * n;
      return { q, n: Math.floor(x), rest: x % 1 };
    });
  let left = n - sum(L.map(l => l.n));
  for (const l of [...L].sort((a, b) => b.rest - a.rest))
    if (left > 0) {
      l.n++;
      left--;
    }
  return L.filter(l => l.n).map(({ q, n }) => ({ what: q.what, place: q.place, who: q.who, n }));
}

export function marketDay(w, { D, land, C, paid = 1 }) {
  const E = w.econ,
    M = (E.market ??= { due: DUE, at: {} });
  for (const b of R.buildingsIn(w))
    if (b.kit === 'market' && !(b.state.empty > 0) && !(b.state.ruin > 0)) {
      let q = M.at[b.place];
      if (q?.building !== b.id)
        q = M.at[b.place] = {
          building: b.id,
          pitches: planOf(w, b.id).pitches.length,
          taken: null,
          shown: null,
          told: 0,
        };
      if (!q.pitches) continue;
      const s = stalls(w, b.place, { pitches: q.pitches, D, land, C });
      q.want = s.want;
      q.each = s.each;
      const gap = s.taken - (q.taken ?? s.taken);
      q.taken = q.taken == null ? s.taken : q.taken + Math.sign(gap) * Math.ceil(Math.abs(gap) / 2);
      /* word gets round in a month or two */ q.from = share(s.pool, q.taken);
      q.dues = 0;
      for (const p in w.places) E.at[p].shops.dues = 0;
      for (const f of q.from) {
        const x = pay(w, f.who, 'administration', f.n * M.due * paid, 'market dues');
        q.dues += x;
        if (f.who.startsWith('shops:')) {
          const S = E.at[f.place].shops;
          S.fund -= x;
          S.dues += x;
        }
      }
      // it comes out of what they live on, as rates do, so a dear pitch means fewer who can live by trade
      q.dues = r2(q.dues);
      // The picture follows in steps of two stalls or more, because each change draws the market again
      if (q.shown == null || Math.abs(q.taken - q.shown) >= 2) {
        const was = q.shown;
        q.shown = q.taken;
        R.alter(
          w,
          b.id,
          { filled: Math.round((q.taken / q.pitches) * 1000) / 1000 },
          was == null
            ? `${q.taken} of ${q.pitches} pitches are taken`
            : `${q.taken} of ${q.pitches} pitches are taken, and it was ${was}`,
        );
      }
      if (E.still) continue;
      const at = w.places[b.place].name,
        about = { place: b.place, building: b.id },
        f = q.taken / q.pitches,
        say = f < 0.4 ? -1 : s.want > q.pitches * 1.03 ? 1 : f > 0.5 && f < 0.95 ? 0 : q.told;
      if (say !== q.told) {
        if (say && w.t - (q.toldAt ?? -99) >= 6) {
          q.toldAt = w.t;
          news(
            w,
            say > 0
              ? `Every pitch in ${at} market is taken, and ${s.want - q.pitches} more traders would come if there were room`
              : `${at} market is thin: ${q.taken} of its ${q.pitches} pitches are taken`,
            about,
          );
          q.told = say;
        } else if (!say) q.told = 0;
      }
    }
}
