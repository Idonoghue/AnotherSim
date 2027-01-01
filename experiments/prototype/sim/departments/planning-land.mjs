// Homes, streets and ground, as Economic Planning sees to them month by month. What is larger than a row or two of
// houses is a project (planning-projects.mjs).
//   homes(x)     a row of houses where people share or are turned away. Somebody who would leave it to owners asks less
//                for the ground instead, if that is what keeps them from building
//   streets(x)   plots and streets where there is no ground left. The surveyor takes up to a second over it, so they
//   are
//                asked once the head has made up their mind, for one place, and not again for a year
//   fields(x)    farmland, for somebody careful with more money lying idle than they will ever stake
import { back, houseCost, plotPrice } from '../index.mjs';
import { fieldPrice } from '../acts.mjs';
import { clamp, nameOf, unit } from '../money.mjs';
import { about, few, homeBrings, pounds, roughly, rowsOf } from './planning-look.mjs';

// What a home is worth to us besides its rent: that somebody can live there who works here, and that it can be sold
const HOME = 55,
  KEEPS = 0.45;
export const worthOfHomes = (x, place, homes, cost) =>
  homes * HOME * x.at[place].heed * clamp(x.at[place].short / homes, 0.3, 1) + cost * KEEPS;

// Why more homes, in a sentence, from what anybody can see there
export function crowded(x, place) {
  const a = x.at[place],
    each = a.people / Math.max(1, a.homes - a.empty);
  if (a.turned >= 4)
    return `About ${about(a.turned)} people came to ${a.name} for work last month and found nowhere to live.`;
  if (a.empty < 2 && each > 5.2)
    return `There is ${a.empty ? 'one house' : 'not a house'} empty in ${a.name}, and families are sharing.`;
  return a.empty < 1
    ? `There is not a house empty in ${a.name}.`
    : `Only ${few(a.empty)} ${a.empty > 1 ? 'houses stand' : 'house stands'} empty in ${a.name}.`;
}
const neediest = (x, least) =>
  Object.values(x.at)
    .filter(a => a.short >= least)
    .sort((a, b) => b.short * b.heed - a.short * a.heed || (a.id < b.id ? -1 : 1))[0];

export function homes(x) {
  const { me, E } = x,
    a = neediest(x, 3 - 1.5 * me.leans.care);
  if (!a || (x.saving && a.short < 8)) return;
  const own = me.leans.public + 0.5 * me.leans.care > -0.3,
    R = rowsOf(x, a.id, Math.max(1, Math.ceil(a.short * 1.4)));
  if (!own) return cheaper(x, a, R);
  if (me.setting('build') !== 'run') return; // on asking it comes as one paper for the place: planning-ideas.mjs
  const r = R[0];
  if (!r || me.ours('homes:' + a.id)) return;
  const brings = r.homes * homeBrings(x, a.id),
    v = me.sound({
      ...{ key: 'homes:' + a.id, cost: r.cost, brings, after: 12 },
      worth: worthOfHomes(x, a.id, r.homes, r.cost),
    });
  if (!v.ok) return;
  x.put(
    'build',
    { plot: r.plot, kit: r.kit },
    {
      why:
        crowded(x, a.id) + (a.short > 2 * r.homes && E.at[a.id].work > 0.93 ? ' Nobody else is building enough.' : ''),
      expects: `Rent and rates of about ${roughly(v.brings * 12)} a year.`,
      cost: v.cost,
      key: 'homes:' + a.id,
    },
  );
}
// At what price for the ground would a private builder begin? They want a little more than the bank gives
function cheaper(x, a, R) {
  const { w, me, E } = x,
    over = (E.bank + 0.6) / 100,
    last = (x.N.cheaper ??= {});
  if (me.setting('offerLand') === 'hand' || w.t - (last[a.id] ?? -9) < 4) return;
  for (const r of R.slice(0, 4)) {
    const p = w.plots[r.plot],
      asks = p.price ?? plotPrice(w, p);
    if (back(w, a.id, r.kit, r.homes, asks) > E.bank + 0.35) continue; // it would pay them as it is
    const rent = back(w, a.id, r.kit, r.homes, 0) / 100,
      most = (rent / over - 1) * houseCost(w, a.id, r.kit, r.homes);
    if (most < 0 || most > asks * 0.95) continue;
    last[a.id] = w.t;
    return x.put(
      'offerLand',
      { plot: r.plot, price: Math.max(0, Math.floor(most / 5) * 5) },
      {
        why: `${crowded(x, a.id)} At ${pounds(asks)} for the ground it does not pay anybody to build there.`,
        expects: 'That a private builder takes it.',
        key: 'ground:' + a.id,
      },
    );
  }
}

export function streets(x) {
  const { w, me, N } = x;
  if (me.setting('layOut') !== 'run') return;
  const a = Object.values(x.at)
    .filter(a => a.short >= 2 && !rowsOf(x, a.id).some(r => r.homes >= Math.min(4, a.short)))
    .sort((a, b) => b.short * b.heed - a.short * a.heed || (a.id < b.id ? -1 : 1))[0];
  if (!a || w.econ.sites.some(s => s.kind === 'streets' && s.place === a.id)) return;
  const no = (N.noGround ??= {})[a.id];
  if ((no && w.t - no.t < 12 * no.n) || w.t - (N.surveyed ?? -9) < 4) return;
  const homes = Math.round(clamp(a.short * 1.8, 14, 36) * (me.leans.daring > 0.4 ? 1.4 : 1)),
    key = 'streets:' + a.id;
  // From memory, what it comes to, before the surveyor is sent for
  if (me.ours(key) || !me.sound({ key, cost: 22 * homes, after: 8, worth: homes * HOME }).ok) return;
  const args = { place: a.id, homes, since: w.t, ...(no ? { near: elsewhere(x, a.id, no.n) } : {}) },
    q = me.quote('layOut', args);
  N.surveyed = w.t;
  if (!q.ok || !me.sound({ key, cost: q.cost, after: 8, worth: homes * HOME }).ok) {
    N.noGround[a.id] = { t: w.t, n: (no?.n ?? 0) + 1 };
    return;
  }
  delete N.noGround[a.id];
  x.put('layOut', args, {
    why: `${crowded(x, a.id)} There is hardly a plot left there to build on.`,
    expects: 'Ground for us and for private builders. What they buy of it pays for a part.',
    cost: q.cost,
    key,
  });
  // Nobody is sent out twice in a year for the same town
  N.noGround[a.id] = { t: w.t, n: 1 };
}
// Where the surveyor looks next, if there was nothing round the middle: beside somebody's plot, another one each time
export function elsewhere(x, place, n) {
  const P = Object.values(x.w.plots).filter(p => p.place === place && p.gone == null),
    p = P[Math.floor(unit(x.w, 'near', place, n) * P.length)];
  return [0, 1].map(k => Math.round(p.poly.reduce((s, q) => s + q[k], 0) / p.poly.length));
}

export function fields(x) {
  const { w, me, E } = x;
  if (w.t % 6 !== 3 || x.saving || me.leans.daring > 0.3 || me.setting('buyLand') === 'hand') return;
  const idle = x.B.cash - x.B.left - (x.want + 13) * x.month;
  if (idle < 300) return;
  const short = (E.forSale ?? []).filter(s => s.field).map(s => w.fields[s.field]),
    all = Object.values(w.fields).filter(f => f.gone == null && f.owner !== 'administration' && f.ha > 1),
    // whoever has to sell comes first, and then a few that they happen to know of
    some = [0, 1, 2, 3].map(i => all[Math.floor(unit(w, w.t, 'field', i) * all.length)]),
    f = [...short, ...some].filter(f => f && f.gone == null && fieldPrice(w, f) * 1.2 < idle * 0.5)[0];
  if (!f) return;
  const q = me.quote('buyLand', { field: f.id });
  // Nobody is asked to read a paper about three acres
  if (!q.ok || (q.cost < 250 && me.setting('buyLand', q.cost) === 'ask')) return;
  const key = 'field:' + f.id,
    // Land keeps its price
    v = me.sound({ key, cost: q.cost, brings: q['rent a year'] / 12, after: 1, worth: q.cost * 0.8 });
  if (!v.ok) return;
  x.put(
    'buyLand',
    { field: f.id },
    {
      why: `We have about ${roughly(idle)} lying idle. ${q.why.split(' from ')[0]} at ${w.places[f.place].name}${short.includes(f) ? `, which ${nameOf(w, f.owner)} must sell,` : ''} can be let, and land keeps its price.`,
      expects: `A rent of ${roughly(q['rent a year'])} a year.`,
      cost: q.cost,
      key,
    },
  );
}
