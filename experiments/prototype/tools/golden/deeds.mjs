// What the scripted player does: every act the game has, each tried every month until it is done. For
// tools/golden/player.mjs, which writes down all that is read on the way, and for tools/replay-check.mjs.
import * as R from '../../record.mjs';
import { quote } from '../../core/door.mjs';
import * as O from '../../trade/offers.mjs';

const US = 'administration';
const copy = x => JSON.parse(JSON.stringify(x));
// Half of what they ask, and something off every other figure
export const less = o => {
  const x = copy(o);
  for (const p of x.give)
    for (const k of ['amount', 'share', 'tonnes'])
      if (p[k]) p[k] = k === 'share' ? Math.max(0.05, Math.round(p[k] * 10) / 20) : Math.max(1, Math.round(p[k] * 0.6));
  for (const p of x.ask) if (p.amount) p.amount = Math.round(p.amount * 1.3);
  if (x.months > 12) x.months -= 6;
  return x;
};
// The nth time we write first: somebody else every time, with one thing given and one asked
export function first(w, n) {
  const all = O.owners(w);
  const id = all[(n * 5) % all.length];
  const firm = Object.values(w.firms).find(f => f.open && (f.owner === id || 'firm:' + f.id === id))?.id;
  const give = O.options(w, id, 'give', firm);
  const ask = O.options(w, id, 'ask', firm);
  const offer = give.length &&
    ask.length && {
      to: id,
      ...(firm ? { firm } : {}),
      months: 12 + (n % 3) * 6,
      give: [give[n % give.length].part],
      ask: [ask[(n * 3) % ask.length].part],
    };
  return { id, give, ask, offer };
}
export function deeds(w) {
  const cash = () => w.parties[US].cash;
  const ours = () => w.econ.sites.filter(s => s.payer === US);
  const free = (kit, more = {}) =>
    Object.values(w.plots).find(
      p => p.gone == null && !p.building && p.owner === US && quote(w, 'build', { plot: p.id, kit, ...more }).ok,
    );
  const standing = f => R.buildingsIn(w).find(f);
  const centre = p =>
    w.places[p].centre || [w.places[p].at[0] + w.places[p].W / 2, w.places[p].at[1] + w.places[p].D / 2];
  const HOUSES = new Set(['cottage', 'terrace', 'villa', 'shop', 'inn']);
  let shopId = null;
  // [from which month, act, its arguments or nothing if it can't be yet]. Tried every month until it is done, nine
  // times
  // at the most
  const todo = [
    [0, 'rates', () => ({ rate: 0.45 })],
    [0, 'spend', () => ({ roads: 90 })],
    [0, 'dues', () => ({ due: 0.5 })],
    [1, 'borrow', () => ({ amount: 2000, months: 240 })],
    [1, 'borrow', () => ({ amount: 300, months: 60, from: 'pool' })],
    [2, 'build', () => ({ plot: free('terrace')?.id, kit: 'terrace' })],
    [2, 'build', () => ({ plot: free('cottage')?.id, kit: 'cottage', seed: 4711 })],
    [3, 'build', () => ({ plot: free('shop')?.id, kit: 'shop' })],
    [3, 'putFirst', () => ours().length > 1 && { site: ours().at(-1).id, before: ours()[0].id }],
    [4, 'stopWork', () => ours().length && { site: ours()[0].id }],
    [6, 'goOn', () => ({ site: ours().find(s => s.held)?.id })],
    [5, 'relief', () => ({ place: 'marrable', hands: 20, months: 4 })],
    [6, 'road', () => ({ road: 'lowmere-gant', mode: 'road' })],
    [7, 'give', () => ({ place: 'stennet', amount: 120 })],
    [8, 'give', () => ({ firm: 'pallister', amount: 250 })],
    [
      8,
      'lend',
      () => {
        const f = Object.values(w.firms)
          .filter(f => quote(w, 'lend', { firm: f.id, amount: 400, rate: 1, months: 36 }).ok)
          .sort((a, b) => a.cash - b.cash)[0];
        return f && { firm: f.id, amount: 400, rate: 1, months: 36 };
      },
    ],
    [
      9,
      'buyLand',
      () => {
        const f = Object.values(w.fields).find(f => f.gone == null && f.owner !== US);
        return f && { field: f.id };
      },
    ],
    [
      9,
      'buyLand',
      () => {
        const b = standing(
          b => b.owner !== US && HOUSES.has(b.kit) && !b.firm && !b.people && (b.state.ruin > 0 || b.state.vac),
        );
        return b && { plot: b.plot };
      },
    ],
    [
      10,
      'mend',
      () => {
        const b = standing(b => b.owner === US && HOUSES.has(b.kit) && (b.state.ruin > 0 || b.state.vac));
        return b && { building: b.id };
      },
    ],
    [
      10,
      'buyLand',
      () => {
        const b = standing(b => b.owner !== US && b.kit === 'cottage' && !b.people);
        return b && { plot: b.plot };
      },
    ],
    [
      11,
      'demolish',
      () => {
        const b = standing(b => b.owner === US && b.kit === 'cottage' && !b.people);
        return b && { building: b.id };
      },
    ],
    [12, 'layOut', () => ({ place: 'holm', homes: 10 })],
    [
      14,
      'layOut',
      () => {
        const place = Object.keys(w.places).find(place => quote(w, 'layOut', { place, use: 'works' }).ok);
        return place && { place, use: 'works' };
      },
    ],
    [
      15,
      'layOut',
      () => {
        // one plot for one building, beside a street where there is still room
        for (const p of Object.values(w.plots)
          .filter(p => p.place === 'holm' && p.gone == null)
          .slice(0, 240)
          .filter((_, i) => i % 12 === 0)) {
          const a = { place: 'holm', kit: 'cottage', near: p.poly[0].slice(0, 2).map(Math.round) };
          if (quote(w, 'layOut', a).ok) return a;
        }
      },
    ],
    [15, 'layOut', () => ({ place: 'cray', homes: 6, near: centre('cray').map(Math.round) })],
    [
      16,
      'offerLand',
      () => {
        const p = Object.values(w.plots).find(p => p.gone == null && p.owner === US && !p.building);
        return p && { plot: p.id, price: 30 };
      },
    ],
    [
      17,
      'offerLand',
      () => {
        const p = Object.values(w.plots).findLast(p => p.gone == null && p.owner === US && !p.building);
        return p && { plot: p.id, held: true };
      },
    ],
    [
      18,
      'build',
      () => {
        for (const way of ['bakery', 'printworks', 'joinery']) {
          const p = free(undefined, { way, size: 4 });
          if (p) return { plot: p.id, way, size: 4, name: 'Our own' };
        }
      },
    ],
    [
      20,
      'buyWorks',
      () => {
        const f = Object.values(w.firms)
          .filter(f => f.open && f.owner !== US)
          .map(f => [f, quote(w, 'buyWorks', { firm: f.id })])
          .filter(([, q]) => q.ok)
          .sort((a, b) => a[1].cost - b[1].cost)[0]?.[0];
        shopId = f?.id || null;
        return f && { firm: f.id };
      },
    ],
    [20, 'closeWorks', () => shopId && { firm: shopId }],
    [21, 'reopen', () => shopId && { firm: shopId }],
    [30, 'repay', () => ({ amount: 500 })],
    [32, 'road', () => ({ road: 'marrable-gant' })],
    [34, 'build', () => ({ plot: free('villa')?.id, kit: 'villa' })],
    [36, 'rates', () => ({ rate: 0.3 })],
    [38, 'layOut', () => ({ place: 'stennet', homes: 14, few: true })],
    [40, 'dues', () => ({ due: 1.25 })],
    [44, 'build', () => ({ plot: free('school')?.id || free('inn')?.id, kit: free('school') ? 'school' : 'inn' })],
    [48, 'spend', () => ({ roads: 0 })],
    [50, 'repay', () => ({})],
  ];
  return { todo, ours };
}
