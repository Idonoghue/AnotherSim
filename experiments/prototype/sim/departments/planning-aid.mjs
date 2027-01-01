// Works in trouble, works of our own, works that stand shut, and people with no work, as Economic Planning sees to
// them.
//   aid(x)      somebody else's works that loses money and is running short: a bargain that keeps the hands on, a loan,
//   a
//               gift, or buying it. Whether it will come round is what an able head knows and a poor one hopes
//   ours(x)     our own: money put in, or closed
//   shut(x)     opened again as our own
//   relief(x)   paid work on the roads
import { isLand, recipe } from '../goods.mjs';
import { clamp, sum } from '../money.mjs';
import { live } from '../../trade/terms.mjs';
import { ownerOf } from '../../trade/books.mjs';
import { low } from '../../trade/goods.mjs';
import { gain, offer } from './planning-post.mjs';
import { Cap, US, about, feel, few, jobs, pays, roughly } from './planning-look.mjs';

// How it stands with a works: what it loses a month, and for how many months its money lasts
const state = f => {
  const L = f.books.slice(-3),
    loses = -sum(L.map(b => b.profit)) / Math.max(1, L.length);
  return { loses, always: L.length > 2 && L.every(b => b.profit < 0), cost: f.books.at(-1)?.cost ?? 1 };
};
// What it would clear in a good ordinary year for each pound in it, as this head sees it
const outlook = (x, f) => 
  feel(x, 'firm:' + f.id, pays(x, f.way, f.place, f.size, f.work, f.open ? 0 : f.size), 0.13);
const makes = (x, f) => low(recipe(x.w, f.way).out);

export function aid(x) {
  const { w, me, N } = x,
    seen = (N.aid ??= {});
  const F = Object.values(w.firms)
    .filter(f => f.open && f.owner !== US && !isLand(f.way) && f.books.length > 3 && w.t - (seen[f.id] ?? -99) >= 6)
    .map(f => ({ f, ...state(f) }))
    .filter(q => q.always && (q.f.cash < 2.5 * q.cost || q.f.asking))
    .sort((a, b) => b.f.hands - a.f.hands)[0];
  if (!F || F.f.hands < 2) return;
  const { f, loses, cost } = F,
    key = 'firm:' + f.id,
    y = outlook(x, f),
    hopes = clamp(0.5 + 3 * y, 0.05, 0.95), // that it comes round and we see our money again
    n = f.hands,
    at = x.at[f.place].name,
    cash = x.B.cash;
  if (me.ours(key)) return;
  const trouble = `${f.name} has lost about ${roughly(loses * 3)} in three months and has ${roughly(f.cash)} left. ${Cap(about(n))} people work there.`;
  // Somebody who would have it ours, if it is to live at all
  if (me.leans.public > 0.45 && y > 0.02 && me.setting('buyWorks') !== 'hand') {
    const q = me.quote('buyWorks', { firm: f.id });
    if (q.ok) {
      const v = me.sound({
        ...{ key: key + ':buy', cost: q.cost, brings: (0.8 * y * f.plant) / 12, after: 2 },
        worth: jobs(x, f.place, n) + 0.25 * f.plant + 0.5 * f.cash,
      });
      if (v.ok && (seen[f.id] = w.t))
        return x.put(
          'buyWorks',
          { firm: f.id },
          {
            why: `${trouble} Its owners may not go on. We could.`,
            expects: `That it pays again when the trade in ${makes(x, f)} mends.`,
            ...{ cost: v.cost, key, urgent: n >= 30 },
          },
        );
    }
  }
  // Their hands kept on for a part of the loss. They may also write to us for it themselves
  if (n >= 15 && f.cash > cost && me.setting('send') !== 'hand' && !live(w, ownerOf(f)).length) {
    const o = {
        ...{ to: ownerOf(f), firm: f.id, months: 24 },
        give: [{ k: 'bear', share: me.leans.care > 0.3 ? 0.6 : 0.4 }],
        ask: [
          { k: 'keep', hands: Math.round(n * (me.leans.care > 0 ? 0.95 : 0.8)) },
          { k: 'share', share: 0.25 },
        ],
      },
      g = gain(x, o);
    if (g.ok && (seen[f.id] = w.t))
      return offer(x, o, `${trouble} If we bear a part of the loss the hands can be kept on.`, g, n >= 30);
  }
  if (f.cash > 2 * cost) return;
  // Money. Given only by somebody who cares more for the people than for the sum
  const much = Math.round(Math.min(3 * cost, cash * 0.3, 0.35 * f.plant + 200) / 10) * 10;
  if (much < 20) return;
  const gift = me.leans.care > 0.45 && loses * 4 < cash * 0.08,
    sum_ = gift ? Math.round((loses * 4) / 10) * 10 : much,
    act = gift ? 'give' : 'lend';
  if (me.setting(act, sum_) === 'hand' || sum_ < 10) return;
  const v = me.sound({
    ...{ key: key + ':' + act, cost: sum_, after: 1 },
    worth: jobs(x, f.place, n) * (0.35 + 0.65 * hopes) * (gift ? 0.8 : 1) + (gift ? 0 : sum_ * hopes),
  });
  if (!v.ok || hopes < (gift ? 0.15 : 0.35)) return;
  seen[f.id] = w.t;
  x.put(
    act,
    { firm: f.id, amount: sum_, ...(gift ? {} : { rate: Math.round(w.econ.bank * 4) / 4, months: 60 }) },
    {
      why: `${trouble} There is ${x.at[f.place].idle > 8 ? 'no other work' : 'little else'} for them in ${at}.`,
      expects: gift
        ? 'Four months more, and the works may come round in that time.'
        : hopes > 0.7
          ? `The trade is not bad in itself, and we should see the money again.`
          : `That the trade in ${makes(x, f)} mends. If it does not, the money is lost.`,
      cost: sum_,
      key,
    },
  );
}

export function ours(x) {
  const { w, me, N } = x,
    put = (N.put ??= {});
  for (const f of Object.values(w.firms)) {
    if (!f.open || f.owner !== US || f.books.length < 4) continue;
    const { loses, always, cost } = state(f),
      key = 'firm:' + f.id;
    if (!always || me.ours(key)) continue;
    const y = outlook(x, f);
    // Given up at once by somebody who looks at the money, late by somebody who looks at the people
    // No works is given up before it has shown what it can do, unless nobody can pay for it any longer
    const young = f.books.length < 30 && x.B.cash > 2 * x.month;
    if (
      y < 0.02 &&
      !young &&
      f.lean > 9 + 9 * me.leans.care + 4 * me.leans.daring &&
      me.setting('closeWorks') !== 'hand'
    ) {
      x.put(
        'closeWorks',
        { firm: f.id },
        {
          why: `${f.name} has lost money for ${few(f.lean)} months, and the trade in ${makes(x, f)} is not likely to mend. It costs us about ${roughly(loses)} a month.`,
          expects: `${Cap(about(f.hands))} people will have to look for other work.`,
          key,
        },
      );
      continue;
    }
    if (f.cash > 1.3 * cost || w.t - (put[f.id] ?? -99) < 8 || me.setting('give') === 'hand') continue;
    const much = Math.round((2 * cost) / 10) * 10,
      v = me.sound({
        ...{ key: key + ':more', cost: much, brings: Math.max(0, (0.8 * y * f.plant) / 12), after: 6 },
        worth: jobs(x, f.place, f.hands) + 0.2 * f.plant,
      });
    if (!v.ok || y < -0.02) continue;
    put[f.id] = w.t;
    x.put(
      'give',
      { firm: f.id, amount: much },
      {
        why: `${f.name} is ours, and it has ${roughly(f.cash)} left. Without more money it must shut, with ${about(f.hands)} people in it.`,
        expects: `That the trade in ${makes(x, f)} pays again within the year.`,
        ...{ cost: much, key },
      },
    );
  }
}

// One that stands shut, a different one every month
export function shut(x) {
  const { w, me } = x;
  if (me.setting('reopen') === 'hand') return;
  const L = Object.values(w.firms).filter(
    f => !f.open && f.closed != null && f.closed < w.t - 1 && f.building && w.buildings[f.building].gone == null,
  );
  const f = L[w.t % Math.max(1, L.length)];
  if (!f || me.ours('firm:' + f.id) || w.econ.sites.some(s => s.firm === f.id)) return;
  const y = outlook(x, f) + 0.03 * me.leans.public;
  if (y < 0.04) return;
  const q = me.quote('reopen', { firm: f.id });
  if (!q.ok) return;
  const n = f.size * f.work,
    v = me.sound({
      ...{ key: 'firm:' + f.id + ':open', cost: q.cost, brings: (0.6 * y * f.plant) / 12, after: 6 },
      worth: jobs(x, f.place, n * 0.6) + 0.15 * f.plant,
    });
  if (!v.ok) return;
  x.put(
    'reopen',
    { firm: f.id },
    {
      why: `${f.name} has stood shut for ${few(w.t - f.closed)} months, and the trade in ${makes(x, f)} ought to pay again. The building and the machines are there.`,
      expects: `Work for about ${about(n * 0.5)} to begin with, and about ${roughly(v.brings * 12)} a year to us.`,
      cost: v.cost,
    },
  );
}

export function relief(x) {
  const { w, me, E } = x;
  if (me.setting('relief') === 'hand') return;
  const a = Object.values(x.at)
    .filter(a => a.idle > 8 && a.idle > (0.1 - 0.05 * me.leans.care) * a.want)
    .sort((a, b) => b.idle * b.heed - a.idle * a.heed || (a.id < b.id ? -1 : 1))[0];
  if (!a || E.relief.some(r => r.place === a.id && r.until > w.t) || me.ours('place:' + a.id)) return;
  const care = me.leans.care,
    hands = Math.max(4, Math.round((a.idle * clamp(0.45 + 0.35 * care, 0.15, 0.8)) / 2) * 2),
    months = a.idle > 0.2 * a.want ? 8 : 6,
    cost = hands * E.wage * 0.85 * months,
    share = a.idle / a.want,
    // Who finds nothing leaves, with the family. The worse it is, the more go
    worth = hands * months * (1.2 + 22 * share) * a.heed * (1 + 0.5 * care);
  const v = me.sound({ key: 'relief:' + a.id, cost, after: months, worth });
  if (!v.ok) return;
  x.put(
    'relief',
    { place: a.id, hands, months },
    {
      why: `About ${about(a.idle)} people in ${a.name} want work and have none. We can set some of them to work on the roads until there is something better.`,
      expects: 'That fewer families go away.',
      ...{ cost, key: 'place:' + a.id },
    },
  );
}
