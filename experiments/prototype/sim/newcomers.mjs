// Owners whom a mod brings.
//   first(w)               a game begins as its scenario has it (beginning.mjs): everybody is settled, the books are
//                          opened, and the list of commands
//   settle(w, id, owner) -> { firm?, place?, size?, why? }     before the first day: their works has stood for thirty
//                                                       years. null for somebody without one
//   arrive(w, pack) -> [{ id, place?, why? }]    everybody of that pack who isn't here yet, into a game that is under
//                                                way (contracts/save.d.ts), between two months
// Who arrives brings their money from Outside, buys ground and has a works built like anybody else: it opens when it is
// finished. Without ground in the best place they try the next. Whoever finds none at all, or has a trade that nobody
// knows yet, doesn't come, and the news says so.
import * as R from '../record.mjs';
import { act, acts, begin } from '../core/door.mjs';
import { G, begins, called } from '../core/game.mjs';
import { fits } from '../core/room.mjs';
import { pick } from '../core/time.mjs';
import { fieldPrice, surveyor } from './acts.mjs';
import { laid, opened } from './beginning.mjs';
import { acre, kitOf, known, recipe } from './goods.mjs';
import { plotPrice, scale, site, start, suited } from './index.mjs';
import { crops, fields } from './mods.mjs';
import { news, pay, sum } from './money.mjs';
import { startMoney } from './owners.mjs';

const ranked = o =>
  Object.keys(o)
    .filter(k => o[k] > 0)
    .sort((a, b) => o[b] - o[a]);
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
// Where a trade is best placed: by the heaviest thing it uses that is made, dug or grown here; else in the largest
// town. others: the next best, in their order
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
    const [place, ...others] = ranked(at);
    if (place) return { place, others, why: `for the ${good}`, tonnes: total(at) / t.uses[good] };
  }
  const people = Object.fromEntries(Object.keys(w.places).map(p => [p, R.totals(w, p).people]));
  const [place, ...others] = ranked(people);
  return { place, others, why: 'for the people, since nothing it uses is made here', tonnes: Infinity };
}
// Where an owner's works goes, and how much it makes: { place, others, size, why }
export function seat(w, { works: { trade, place, size } }) {
  const found = place ? { place, others: [], why: 'as it says', tonnes: Infinity } : placeFor(w, G.trades[trade]),
    // Whole tonnes, but for somebody who makes a few hundredweight
    { usual, work } = recipe(w, trade),
    most = Math.min(usual / work, found.tonnes);
  return { ...found, size: size ?? (most >= 3 ? Math.round(most) : +most.toPrecision(2)) };
}

// A plot in the first of these places that has one. free(p): may it be had. Else why not
function ground(w, id, kitAt, { place, others }, free) {
  let why;
  for (const at of [place, ...others]) {
    if (!w.places[at]) return { why: `there is no place ${at} here` };
    const kit = kitAt(at),
      p = R.plotsIn(w, at).find(p => free(p) && p.use === 'works' && fits(kit, p.poly, p.street));
    if (p) return { p, place: at, kit };
    const x = surveyor(w, { place: at, use: 'works', size: G.kits[kit].size.map(v => v * 1.15), owner: id });
    if (x?.ok) return { p: w.plots[x.plots[0]], place: at, kit, fields: x.fields };
    why ??= `there is no ground for it in ${w.places[at].name}`;
  }
  return { why };
}

export function settle(w, id, o = G.owners[id]) {
  const here = () => R.addParty(w, { id, name: o.name, kind: o.kind ?? 'person', cash: o.cash ?? 0 });
  if (!o.works) {
    here();
    return null;
  }
  const way = o.works.trade,
    t = G.trades[way];
  if (!t) return { why: 'a use of land for a works: not tried' };
  const seated = seat(w, o),
    { size, why } = seated,
    kitAt = () => t.kit,
    got = ground(w, id, kitAt, seated, p => !p.building);
  if (got.why) return { why: got.why };
  const { p, place } = got;
  here();
  R.sell(w, p.id, id);
  w.firms[id] = {
    ...{ id, name: o.name, owner: id, way, place, building: null, cash: 0, size, hands: 0, out: 0, books: [] },
    open: true,
  };
  const built = o.works.built ?? 1874,
    b = R.build(w, p.id, { kit: t.kit, firm: id, built });
  // Which of its looks it has is chosen now, for the year in which it went up, and written down
  const look = pick(G, { seed: w.seed, starts: [built, 1], t: 0, firms: w.firms }, G.kits[t.kit].styles || {}, b.id, {
    strand: 'works',
  });
  if (look) b.style = look.id;
  w.firms[id].building = b.id;
  return { firm: w.firms[id], place, size, why };
}
function come(w, id) {
  const o = G.owners[id],
    enter = () => {
      R.addParty(w, { id, name: o.name, kind: o.kind ?? 'person' });
      if (o.cash) pay(w, 'outside', id, o.cash, 'brought with them');
    };
  if (!o.works) {
    enter();
    return { id };
  }
  const way = o.works.trade;
  if (!G.trades[way] || !known(w, way)) return { id, why: `nobody knows yet how to run a ${called(way)}` };
  const seated = seat(w, o),
    { size } = seated,
    big = scale(w, way, size),
    kitAt = at => kitOf(way, size * suited(w, way, at).work * big.work),
    busy = new Set(w.econ.sites.map(s => s.plot)),
    free = p => !p.building && !p.lease && !p.rough && !p.held && !busy.has(p.id),
    { p, place, kit, fields: sold, why } = ground(w, id, kitAt, seated, free);
  if (why) return { id, place: seated.place, why };
  const as = suited(w, way, place),
    s = { ...as, work: as.work * big.work },
    plant = recipe(w, way).plant * big.plant * size,
    owes = sold
      ? sold.map(f => w.fields[f]).map(f => [f.owner, fieldPrice(w, f)])
      : [[p.owner, p.price ?? plotPrice(w, p)]],
    price = sum(owes.map(q => q[1]));
  enter();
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
// A slip on the desk
export const stays = (w, id, why) =>
  news(w, `${(G.owners[id] ?? begins().owners[id]).name} is not coming: ${why}`, { slip: true });
export const arrive = (w, pack) =>
  Object.keys(G.owners)
    .filter(id => id.startsWith(pack + ':') && !w.parties[id])
    .map(id => come(w, id))
    .map(q => (q.why && stays(w, q.id, q.why), q));
export function first(w) {
  const S = begins(),
    all = [
      ...laid(w, S).map(id => [id, S.owners[id]]),
      ...Object.entries(G.owners).filter(([id]) => id.includes(':') && !w.parties[id]),
    ],
    not = all.flatMap(([id, o]) => {
      const why = settle(w, id, o)?.why;
      return why && !w.parties[id] ? [[id, why]] : [];
    });
  start(w, S);
  opened(w, S);
  begin(w);
  for (const [id, why] of not) stays(w, id, why);
  // With which mods it began stands at the head of the list
  if (G.packs.length > 1) act(w, 'packs', { packs: G.packs.map(({ id, version }) => ({ id, version })) });
  crops(w);
  return w;
}

// Other packs are played with from here on. new: those that this game has never had
acts({ packs: { does: (w, { new: L = [] }) => ({ ok: true, came: L.flatMap(pack => arrive(w, pack)) }) } });
