// The goods web, worked out from the region as it stands. flows(world, where?) reads world.econ, world.firms and the
// goods list, and keeps nothing.
import { G } from '../core/game.mjs';
import { acre, allGoods, allWorks, isLand, known, lies, travels } from '../sim/goods.mjs';
import { buyer, wayOf, worthAt, name, low, cap, many, hands, unit, units } from './goods.mjs';
import { amount, perAcre, quantity } from '../page/units.mjs';
import { sterling } from '../page/words.mjs';
import {
  clamp,
  sum,
  last,
  price,
  sent,
  outside,
  made,
  used,
  stock,
  tracked,
  people,
  record,
  brought,
  sentOut,
  lastRow,
  freight,
  inputs,
} from './books.mjs';

// Who makes what, and out of what: { of: { good: [{ way, use, by }] }, edges: [[what goes in, what it becomes]] }. Once
// for all, until other trades are loaded
let charted = {};
function chart() {
  if (charted.from === G.trades) return charted;
  const of = {},
    edges = [];
  for (const way of allWorks()) {
    const { makes, uses = {}, also = {} } = G.trades[way];
    for (const g of [makes, ...Object.keys(also).filter(x => !uses[x])])
      (of[g] ??= []).push({ way, use: uses, by: g !== makes ? makes : null });
  }
  for (const g in of)
    for (const m of of[g]) {
      if (m.by && of[g].some(x => !x.by)) continue;
      for (const u of Object.keys(m.use)) if (!edges.some(e => e[0] === u && e[1] === g)) edges.push([u, g]);
    }
  return (charted = { from: G.trades, of, edges });
}
export const makersOf = g => chart().of[g] ?? [];
export const edges = () => chart().edges;
// Nobody here makes it, digs it or grows it, and it isn't left over from anything
const foreign = g => !makersOf(g).length && !lies(g) && !Object.values(G.land).some(l => l.gives === g);
const num = v => (v >= 100 ? Math.round(v).toLocaleString('en-GB') : String(+v.toPrecision(2))),
  pct = x => Math.round(Math.abs(x) * 100) + '%';

// What a tonne more would fetch at a place: what buyers pay there while the region is short of it, else the price
// Outside less the haul
const fetch = (w, g, place, short, haul) =>
    travels(g) === 'local' || (short && travels(g) === 'heavy') ? price(w, g, place) : sent(w, g, place, haul),
  lack = (w, g, where) => Math.max(0, used(w, g, where) - made(w, g, where));

// What it would save to make a thing at a place, against buying it from a works Outside with the same skill and wages.
// So it leans on no guess about profits.
function edge(w, way, place, where, haul) {
  const k = wayOf(w, way),
    v = k.value,
    P = g => price(w, g, place),
    O = g => outside(w, g),
    extra = Object.entries(k.use)
      .map(([g, q]) => [g, q * (P(g) - O(g))])
      .sort((a, b) => b[1] - a[1]),
    more = sum(extra.map(e => e[1])),
    local = travels(k.out) === 'local';
  const year = (12 * k.hands) / k.work,
    spare = 12 * lack(w, k.out, local ? place : where),
    share = clamp(spare / year),
    brings = local ? P(k.out) : share * P(k.out) + (1 - share) * sent(w, k.out, place, haul),
    month =
      (year / 12) *
      (local ? share : 1) *
      (brings + worthAt(k.also, g => fetch(w, g, place, false, haul)) - worthAt(k.use, P) - k.work * w.econ.wage);
  return {
    way,
    place,
    out: k.out,
    hands: k.hands,
    local,
    home: local ? null : (P(k.out) - O(k.out) - more) / v,
    away: local ? null : (sent(w, k.out, place, haul) - O(k.out) - more) / v,
    share,
    spare,
    month,
    worst: extra[0],
  };
}
function idea(w, g, where, d, haul) {
  // the best way and place to make g, and in plain words why or why not
  const places = where ? [where] : Object.keys(w.places),
    plain = (why, o) => ({ tag: '', good: g, why, ...o });
  const own = makersOf(g).filter(m => !m.by && known(w, m.way));
  if (foreign(g) || (!own.length && makersOf(g).some(m => !m.by)))
    return plain(
      `${name(g)} never ${many(g) ? 'come' : 'comes'} from here. ${many(g) ? 'They all come' : 'It all comes'} from Outside.`,
    );
  if (isLand(g)) {
    const { tonnes: t, work: m } = acre(w, g),
      p0 = d.makers[0]?.place ?? places[0],
      left = x => acre(w, x).tonnes * fetch(w, x, p0, lack(w, x, where) > 0, haul) - acre(w, x).work * w.econ.wage,
      l = left(g),
      top = left('grain'),
      best = Object.keys(G.land)
        .filter(x => travels(x) !== 'local')
        .sort((a, b) => left(b) - left(a))[0],
      pays = g !== 'grain' && l > top * 1.15 && l > 0;
    if (travels(g) === 'local' && d.used < 0.01)
      return plain(
        `An acre gives ${amount(g, perAcre(t))} a year. It cannot be sent away, and nobody here uses it yet.`,
        { land: 1 },
      );
    return plain(
      `An acre gives ${amount(g, perAcre(t))} a year and leaves ${l > 0.5 ? sterling(perAcre(l)) : 'nothing'} after wages.${g !== 'grain' ? ` Corn leaves ${top > 0.5 ? sterling(perAcre(top)) : 'nothing'}.` : best !== 'grain' && left(best) > l * 1.15 ? ` ${name(best)} would leave ${sterling(perAcre(left(best)))}.` : ''}${pays && m > acre(w, 'grain').work * 1.3 ? ' It takes more hands than corn.' : ''}`,
      { land: 1, left: l, grain: top, tag: pays ? 'pays' : '' },
    );
  }
  if (lies(g)) return plain(`It is dug, and only where there is ${lies(g)}.`);
  if (!own.length)
    return plain(`It is left over from making ${low(makersOf(g)[0].by)}, so it is only worth making if that is.`);
  const all = own.flatMap(m => places.map(p => edge(w, m.way, p, where, haul))),
    rank = e => (e.local ? e.month : e.home * Math.min(1, e.share + 0.05)),
    e = all.sort((a, b) => rank(b) - rank(a))[0],
    fit = e.share * e.hands,
    at = w.places[e.place].name,
    why = [],
    buys = d.in > 0.01,
    big = e.share < 0.4 && (e.away == null || e.away < 0.01);
  if (d.small) return plain('Small shops here make it already, and it cannot be brought in.', { ...e, at, fit });
  if (d.here && !buys) return plain('What is made here already covers it.', { ...e, at, fit });
  if (!buys && (e.away == null || e.away < 0.01))
    return plain(
      `Nobody here buys it${e.away == null ? ' yet, and it cannot be sent away.' : ', and it would lose by being sent Outside.'}`,
      { ...e, at, fit },
    );
  const tag = e.local
      ? e.month <= 0
        ? 'loses'
        : big
          ? 'too big'
          : 'pays'
      : e.home < -0.005
        ? 'dearer'
        : big
          ? 'too big'
          : e.home < 0.01
            ? 'no gain'
            : `saves ${Math.round(e.home * 100)}%`,
    busy = fit < 2 ? 'barely keep one or two busy' : `keep about ${Math.round(fit)} busy`;
  if (e.local) why.push('It cannot be brought in, so a town has it only if somebody makes it there.');
  if (tag === 'dearer')
    why.push(
      e.worst?.[1] > 0
        ? `${cap(low(e.worst[0]))} ${many(e.worst[0]) ? 'are' : 'is'} dear here, and ${g === 'power' || g === 'gas' ? unit(g) : 'a ton'} takes ${amount(e.worst[0], G.trades[e.way].uses[e.worst[0]] / quantity(g, 1))}. It is cheaper to bring in the ${low(g)}.`
        : `It is cheaper to bring in.`,
    );
  if (tag === 'no gain')
    why.push(`Bringing in what goes into ${many(g) ? 'them' : 'it'} costs about as much as bringing in the ${low(g)}.`);
  if (tag === 'too big')
    why.push(
      `The usual works has ${hands(e.hands)}. What is bought here would ${busy}.${e.away < 0 ? ' The rest would go Outside and lose to works there.' : ''}${fit >= 2 && e.home > 0.03 ? ' A small one might do.' : ''}`,
    );
  if (tag.startsWith('saves'))
    why.push(
      `Bringing it in costs more than bringing in what goes into it. ${e.share < 0.95 ? `The usual works has ${hands(e.hands)}, and buyers here would ${busy}.` : `Buyers here would take all that ${hands(e.hands)} can make.`}`,
    );
  if (tag === 'pays')
    why.push(
      e.share < 0.95
        ? `The usual works has ${hands(e.hands)}, and buyers here would ${busy}.`
        : `Buyers here would take all that ${hands(e.hands)} can make.`,
    );
  if (tag === 'loses') why.push('At present prices it would not cover its costs.');
  const m = d.makers.find(m => m.open && !m.by);
  if (m)
    why.push(
      `${m.name} makes ${amount(g, m.out)} a month${m.size > m.out * 1.1 ? ` and has room for ${num(quantity(g, m.size - m.out))} more` : ', and that is all the works can do'}.`,
    );
  return { ...e, tag, good: g, at, fit, why: why.join(' ') };
}

export function flows(world, where) {
  const w = world,
    haul = freight(w),
    places = where ? [where] : Object.keys(w.places),
    n = people(w, where),
    goods = {},
    firms = Object.values(w.firms).filter(f => !where || f.place === where),
    H = w.econ.history || [];
  for (const g of allGoods()) {
    const how = travels(g),
      ps = places.map(p => [p, price(w, g, p)]).sort((a, b) => a[1] - b[1]),
      guess = !tracked(w, g),
      M = made(w, g, where),
      U = used(w, g, where);
    const makers = firms
      .filter(f => {
        const k = wayOf(w, f.way);
        return k && (k.out === g || k.also[g]);
      })
      .map(f => {
        const k = wayOf(w, f.way),
          r = lastRow(f);
        return {
          firm: f.id,
          name: f.name,
          way: f.way,
          building: f.building,
          place: f.place,
          at: w.places[f.place].name,
          hands: r?.hands ?? Math.round(f.hands + (f.office || 0)),
          out: f.out * (k.out === g ? 1 : k.also[g]),
          size: f.size * (k.out === g ? 1 : k.also[g]),
          by: k.out === g ? null : k.out,
          open: f.open !== false,
          clears: r?.profit ?? r?.[4] ?? 0,
        };
      })
      .sort((a, b) => b.out - a.out);
    const takers = firms
        .filter(f => f.open !== false && inputs(w, f)[g])
        .map(f => ({
          firm: f.id,
          name: f.name,
          building: f.building,
          place: f.place,
          at: w.places[f.place].name,
          q: f.out * inputs(w, f)[g],
        })),
      works = sum(takers.map(t => t.q)),
      net = U - M,
      on = makers.some(m => m.open && m.out > 0),
      small = !on && M > 0.001;
    // The region records crossings. A place records production and use, so its
    // balance is an estimate and may include a change in stock.
    const incoming = how === 'local' ? 0 : where ? Math.max(0, net) : brought(w, g);
    const outgoing = how === 'local' ? 0 : where ? Math.max(0, -net) : sentOut(w, g);
    const then = H.length > 12 ? H[H.length - 13].world?.[g] : null;
    goods[g] = {
      id: g,
      name: name(g),
      how,
      buyer: buyer(g),
      unit: unit(g),
      units: units(g),
      price: sum(ps.map(p => p[1])) / ps.length,
      low: ps[0],
      high: last(ps),
      outside: outside(w, g),
      moved: then ? outside(w, g) / then - 1 : null,
      usual: record(w, g).usual,
      made: M,
      used: U,
      stock: stock(w, g, where),
      in: incoming,
      out: outgoing,
      bill: incoming * (sum(ps.map(p => p[1])) / ps.length) * 12,
      earns: outgoing * Math.max(0, sent(w, g, makers[0]?.place ?? places[0], haul)) * 12,
      guess,
      here: on || small,
      small,
      makers,
      takers,
      folk: Math.max(0, U - works),
      hands: sum(makers.filter(m => m.open && !m.by).map(m => m.hands || 0)),
      idea: null,
    };
  }
  for (const g in goods) goods[g].idea = idea(w, g, where, goods[g], haul);
  // What runs on what, here and now
  const runs = [];
  for (const f of firms)
    if (f.open !== false && f.out > 0) {
      const k = wayOf(w, f.way);
      for (const u of Object.keys(inputs(w, f)))
        for (const o of [k.out, ...Object.keys(k.also)])
          if (o !== u && !runs.some(r => r[0] === u && r[1] === o)) runs.push([u, o]);
    }
  for (const g in goods)
    if (goods[g].small) for (const m of makersOf(g)) for (const u of Object.keys(m.use)) runs.push([u, g]);
  const list = Object.values(goods),
    worth = list
      .map(d => ({ ...d.idea, bill: d.bill }))
      .filter(i => /^(saves|pays)/.test(i.tag) && (i.land || i.bill > 0 || i.local))
      .sort((a, b) => (b.home ?? 0.1) * b.bill - (a.home ?? 0.1) * a.bill);
  return {
    where: where || null,
    t: w.t,
    people: n,
    goods,
    runs,
    worth,
    buys: list.filter(d => d.bill > 0).sort((a, b) => b.bill - a.bill),
    sells: list.filter(d => d.earns > 0).sort((a, b) => b.earns - a.earns),
  };
}
// What stops here if a good stops coming: works, hands and wages
export function without(f, g) {
  const off = new Set(),
    go = x =>
      f.runs.forEach(([a, b]) => {
        if (a === x && !off.has(b)) {
          off.add(b);
          go(b);
        }
      });
  go(g);
  const L = [...off].filter(k => f.goods[k].here);
  return { off, stops: L, hands: sum(L.map(k => f.goods[k].hands)) };
}
