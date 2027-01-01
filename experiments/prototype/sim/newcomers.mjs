// Owners whom a mod brings into a game that is under way (contracts/save.d.ts, "With a mod added in the middle").
//   arrive(w, pack) -> [{ id, place?, why? }]    everybody of that pack who isn't here yet. Between two months
// They bring their money from Outside, buy ground and have a works built like anybody else: it opens when it is
// finished. Whoever finds no place for it, or has a trade that nobody knows yet, doesn't come.
import * as R from '../record.mjs';
import { acts } from '../core/door.mjs';
import { G, called } from '../core/game.mjs';
import { fits } from '../core/room.mjs';
import { fieldPrice, surveyor } from './acts.mjs';
import { acre, kitOf, known, recipe } from './goods.mjs';
import { plotPrice, scale, site, suited } from './index.mjs';
import { news, pay, sum } from './money.mjs';
import { startMoney } from './owners.mjs';

// Hectares of each place that have been put to this use already
export const fields = (w, use) => {
  const ha = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
  if (use?.field)
    for (const f of Object.values(w.fields)) if (f.gone == null && f.kind === use.field) ha[f.place] += f.ha;
  return ha;
};
const best = o => Object.keys(o).sort((a, b) => o[b] - o[a])[0];
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
// Where a trade is best placed: by the heaviest thing it uses that is made, dug or grown here; else in the largest town
function placeFor(w, t) {
  for (const [good] of Object.entries(t.uses || {}).sort((a, b) => b[1] - a[1])) {
    const at = Object.fromEntries(Object.keys(w.places).map(p => [p, 0]));
    for (const f of Object.values(w.firms)) {
      const made = G.trades[f.way]?.makes ?? G.land[f.way]?.gives;
      if (made === good) at[f.place] += f.size;
      // Works stand where their clay, stone or sand is, so where one is there is some
      if (G.trades[good]?.digs && G.trades[f.way]?.uses?.[good]) at[f.place] += f.size * G.trades[f.way].uses[good];
    }
    const [id, use] = Object.entries(G.land).find(([, l]) => l.gives === good && l.field) ?? [];
    for (const [p, ha] of Object.entries(fields(w, use))) at[p] += use ? (ha * acre(w, id).tonnes) / 12 : 0;
    if (total(at) > 0) return { place: best(at), why: `for the ${good}`, tonnes: total(at) / t.uses[good] };
  }
  const people = Object.fromEntries(Object.keys(w.places).map(p => [p, R.totals(w, p).people]));
  return { place: best(people), why: 'for the people, since nothing it uses is made here', tonnes: Infinity };
}
// Where an owner's works goes, and how much it makes: { place, size, why }
export function seat(w, { works: { trade, place, size } }) {
  const found = place ? { place, why: 'as it says', tonnes: Infinity } : placeFor(w, G.trades[trade]),
    // Whole tonnes, but for somebody who makes a few hundredweight
    { usual, work } = recipe(w, trade),
    most = Math.min(usual / work, found.tonnes);
  return { ...found, size: size ?? (most >= 3 ? Math.round(most) : +most.toPrecision(2)) };
}

function settle(w, id) {
  const o = G.owners[id],
    come = () => {
      R.addParty(w, { id, name: o.name, kind: o.kind ?? 'person' });
      if (o.cash) pay(w, 'outside', id, o.cash, 'brought with them');
    };
  if (!o.works) {
    come();
    return { id };
  }
  const way = o.works.trade;
  if (!G.trades[way] || !known(w, way)) return { id, why: `nobody knows yet how to run a ${called(way)}` };
  const { place, size } = seat(w, o);
  if (!w.places[place]) return { id, why: `there is no place ${place} here` };
  const as = suited(w, way, place),
    big = scale(w, way, size),
    s = { ...as, work: as.work * big.work },
    plant = recipe(w, way).plant * big.plant * size,
    kit = kitOf(way, size * s.work),
    busy = new Set(w.econ.sites.map(s => s.plot)),
    free = p => !p.building && !p.lease && !p.rough && !p.held && !busy.has(p.id) && p.use === 'works';
  let p = R.plotsIn(w, place).find(p => free(p) && fits(kit, p.poly, p.street)),
    price = p && (p.price ?? plotPrice(w, p)),
    owes = p ? [[p.owner, price]] : [];
  if (!p) {
    const x = surveyor(w, { place, use: 'works', size: G.kits[kit].size.map(v => v * 1.15), owner: id });
    if (!x?.ok) return { id, place, why: `there is no ground for it at ${w.places[place].name}` };
    p = w.plots[x.plots[0]];
    owes = x.fields.map(f => w.fields[f]).map(f => [f.owner, fieldPrice(w, f)]);
    price = sum(owes.map(q => q[1]));
  }
  come();
  const f = {
      ...{ id, name: o.name, owner: id, way, place, building: null, cash: 0, size, hands: 0, out: 0, books: [] },
      ...{ open: false, local: true, use: s.use, other: s.other, work: s.work, work0: s.work, plan: 0.5, pay: 1 },
      ...{ stock: {}, got: 0, cost: 0, debt: 0, plant, lean: 0, dug: 0, since: 0, built: null },
      m: { sales: 0, sold: 0, goods: 0, wages: 0, upkeep: 0, rates: 0, interest: 0, hands: 0 },
    },
    start = startMoney(w, f);
  w.firms[id] = f;
  pay(w, 'outside', id, price + plant * 1.05 + start, 'brought with them');
  for (const [who, much] of owes) if (who && who !== id) pay(w, id, who, much, 'ground for a works');
  if (p.owner !== id) R.sell(w, p.id, id, 'bought to build on');
  site(w, {
    ...{ kind: 'building', payer: id, place, plot: p.id, kit, use: 'works', firm: id, start, homes: 0, pace: 8 },
    work: (plant * 0.35) / w.econ.wage,
    brick: (plant * 0.15) / w.econ.prices[place].brick,
    other: plant * 0.5,
    what: `a ${called(way)}`,
  });
  news(w, `${o.name} has come from Outside and is building a ${called(way)} at ${w.places[place].name}`, { place });
  return { id, place };
}
export const arrive = (w, pack) =>
  Object.keys(G.owners)
    .filter(id => id.startsWith(pack + ':') && !w.parties[id])
    .map(id => settle(w, id));
// Other packs are played with from here on. new: those that this game has never had
acts({ packs: { does: (w, { new: L = [] }) => ({ ok: true, came: L.flatMap(pack => arrive(w, pack)) }) } });
