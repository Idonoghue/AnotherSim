// Where a thing lies, and what it is called there. Whatever a department may do has its place here, for the sheet to go
// to and for the map to draw; or it stands in NOWHERE. A new act that does neither is found by test-spots.mjs.
//   spot(w, act, args)   the marks of one act. They are as at the head of sim/departments/planning.mjs, with the ground
//                        itself:
//                          { poly, plot?, field?, stands? }   stands: there is a building, and it stays
//                          { road } { street, w } { way, w }  a road, a new street, and how one comes to it
//                          { near, homes } { town, around }   streets not measured yet, and a whole town
//                          { area, streets, plots, loose }    streets as the surveyor has drawn them
//   NOWHERE              what has no place by its nature: money of ours, rates, who sits in the office
//   area(drawn)          the surveyor's drawing as one mark
//   way(w, place, marks) the streets that lead from new ground to the nearest main road, as marks. None if it lies
//   there
//   label(w, act, a, n)  in a word or two: 'Brewery', 'Streets', 'Hard stone'. Of what stands there, its name
//   noted(w, act, a)     and what is to be done with it: 'To be bought'
import { nameOf } from './read.mjs';
import { buildingName, count, firmName, num, sterling } from '../words.mjs';
import { title } from '../build/hand.mjs';
import { offered, told } from './words.mjs';

export const NOWHERE = new Set([
  ...['borrow', 'repay', 'bond', 'renegotiate', 'rates'],
  'spend', // on all the roads there are
  ...['posts', 'size', 'appoint', 'dismiss'],
]);
const cap = s => s && s[0].toUpperCase() + s.slice(1),
  xy = p => [p[0], p[1]],
  // The edge round some points
  hull = P => {
    const S = P.map(xy).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
      side = L => {
        const H = [];
        for (const p of L) {
          while (H.length > 1) {
            const [a, b] = H.slice(-2);
            if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
            H.pop();
          }
          H.push(p);
        }
        return H.slice(0, -1);
      };
    return [...side(S), ...side(S.reverse())];
  };
export const centreOf = (w, id) => {
  const p = w.places[id];
  return p && xy(p.centre ?? [p.at[0] + p.W / 2, p.at[1] + p.D / 2]);
};

// ---- One thing
const plot = (w, id, stands) => {
    const q = w.plots[id];
    return q?.poly ? [{ poly: q.poly, plot: id, ...(stands && q.building ? { stands: true } : {}) }] : [];
  },
  // A works, or the ground where it is being built
  works = (w, id) =>
    w.firms[id]
      ? plot(w, w.buildings[w.firms[id].building]?.plot ?? w.econ.sites.find(s => s.firm === id)?.plot, true)
      : [];
// The town as it is built, without the farms and the pits outside: as far out as twice what half of it is
let towns = { w: null };
function town(w, id) {
  const c = centreOf(w, id);
  if (!c) return [];
  if (towns.w !== w || towns.n !== Object.keys(w.buildings).length)
    towns = { w, n: Object.keys(w.buildings).length, of: {} };
  let around = towns.of[id];
  if (!around) {
    const P = Object.values(w.plots)
      .filter(q => q.place === id && q.building && q.poly)
      .map(q => [q.poly, Math.hypot(q.poly[0][0] - c[0], q.poly[0][1] - c[1])])
      .sort((a, b) => a[1] - b[1]);
    around = towns.of[id] = hull(P.filter(q => q[1] <= 2 * P[P.length >> 1][1]).flatMap(q => q[0]));
  }
  return [{ town: id, ...(around.length > 2 ? { around } : {}) }];
}
// Work that is going on
function site(w, s) {
  if (!s) return [];
  if (s.road) return w.roads[s.road] ? [{ road: s.road }] : [];
  const P = (s.plots ?? []).map(id => w.plots[id]).filter(Boolean),
    // Some of the plots may lie along a street that was there before
    S = [...new Set(P.map(q => q.on))].map(id => w.streets[id]).filter(q => q?.laid >= s.since);
  if (P.length) return [area({ streets: S, plots: P })];
  const at = plot(w, s.plot ?? w.buildings[s.building]?.plot).map(m => ({ ...m, stands: true }));
  return at.length ? at : town(w, s.place);
}
// What an owner writes about, or we to them
const parts = o => [...(o?.give ?? []), ...(o?.ask ?? [])];
function owner(w, o) {
  if (!o) return [];
  const P = parts(o),
    sold = P.find(p => w.firms[p.works])?.works, // one of our works, that they would like to have
    at = works(w, sold ?? o.firm ?? o.to),
    roads = P.filter(p => w.roads[p.road]).map(p => ({ road: p.road })),
    [x, y] = at[0]?.poly[0] ?? [];
  // A road is where they want it, and that may be at the other end of the country from their works
  if (roads.length)
    return [...at.filter(() => w.roads[roads[0].road].pts.some(p => Math.hypot(p[0] - x, p[1] - y) < 600)), ...roads];
  if (at.length) return at;
  // Somebody without a works: their land, or the town it is about
  const land = Object.entries(w.fields).filter(([, f]) => f.owner === o.to);
  if (land.length) return land.map(([field, f]) => ({ poly: f.poly, field }));
  return town(w, P.find(p => w.places[p.place])?.place);
}

export function spot(w, act, a = {}) {
  if (NOWHERE.has(act)) return [];
  if (a.outline) return [{ poly: a.outline }];
  if (a.street) return [{ street: a.street, w: a.w ?? 5 }];
  if (a.road) return w.roads[a.road] ? [{ road: a.road }] : [];
  if (act === 'layOut' && a.near) return [{ near: a.near, homes: a.homes ?? 12 }];
  if (act === 'layOut') return w.places[a.place] ? [{ town: a.place }] : [];
  if (a.site) {
    const s = w.econ.sites.find(s => s.id === a.site);
    if (s) return site(w, s);
  }
  if (a.offer || a.letter || a.bargain) return owner(w, offered(w, a));
  // Dues are taken where the stalls are
  if (act === 'dues')
    return Object.values(w.buildings)
      .filter(b => b.kit === 'market')
      .flatMap(b => plot(w, b.plot, true));
  const field = w.fields[a.field];
  if (field?.poly) return [{ poly: field.poly, field: a.field }];
  const stays = !['build', 'demolish'].includes(act),
    caller = a.caller && w.econ.callers?.find(c => c.id === a.caller),
    at = [a.plot ?? caller?.plot, ...[a.building, ...(a.buildings ?? [])].map(id => w.buildings[id]?.plot)].flatMap(
      id => plot(w, id, stays),
    );
  if (at.length) return at;
  const firm = works(w, a.firm);
  return firm.length ? firm : town(w, a.place ?? caller?.place);
}

// The ground that new streets take, as one shape round all of it. loose: its plots lie here and there between what is
// built already, and the shape is good for nothing but to find them
const acres = P => Math.abs(P.reduce((s, p, i) => s + p[0] * P.at(i - 1)[1] - p[1] * P.at(i - 1)[0], 0)) / 2;
export const area = ({ streets, plots }) => {
  const all = hull([...plots.flatMap(q => q.poly), ...streets.flatMap(s => s.pts)]),
    P = plots.map(q => q.poly);
  return { area: all, streets, plots: P, loose: acres(all) > 2.2 * P.reduce((s, p) => s + acres(p), 0) };
};

// ---- How one comes there
const key = p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
export function way(w, place, marks) {
  const S = Object.values(w.streets).filter(s => s.place === place),
    nodes = new Map(), // every bend of every street: { p, main, to: [[key, metres]] }
    node = p => nodes.get(key(p)) ?? nodes.set(key(p), { p: xy(p), main: false, to: [] }).get(key(p));
  for (const s of S)
    s.pts.forEach((p, i) => {
      const n = node(p);
      n.main ||= s.cls === 'road' || !!s.road;
      if (!i) return;
      const q = s.pts[i - 1],
        d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      n.to.push([key(q), d]);
      node(q).to.push([key(p), d]);
    });
  const streets = marks.flatMap(m => (m.street ? [m.street] : (m.streets ?? []).map(s => s.pts))),
    // A new street begins where it meets an old one. Without one, the ground lies beside a street there is
    begin = streets.length
      ? streets.flatMap(P => [P[0], P.at(-1)]).filter(p => nodes.has(key(p)))
      : marks
          .filter(m => m.poly || m.area)
          .slice(0, 1)
          .map(m => {
            const P = m.poly ?? m.area,
              c = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length),
              far = n => Math.hypot(n.p[0] - c[0], n.p[1] - c[1]);
            return [...nodes.values()].reduce((a, b) => (far(b) < far(a) ? b : a), { p: [1e9, 1e9] }).p;
          })
          .filter(p => nodes.has(key(p)));
  if (!begin.length || begin.some(p => nodes.get(key(p)).main)) return [];
  const from = new Map(begin.map(p => [key(p), { d: 0, by: null }])),
    open = new Set(from.keys());
  while (open.size) {
    let k = null;
    for (const q of open) if (k === null || from.get(q).d < from.get(k).d) k = q;
    open.delete(k);
    if (nodes.get(k).main) {
      const P = [];
      for (let q = k; q; q = from.get(q).by) P.push(nodes.get(q).p);
      return [{ way: P.reverse(), w: 5 }];
    }
    for (const [q, d] of nodes.get(k).to) {
      const all = from.get(k).d + d;
      if (all >= (from.get(q)?.d ?? Infinity)) continue;
      from.set(q, { d: all, by: k });
      open.add(q);
    }
  }
  return [];
}

// ---- What it is called
const many = s => (/(s|x|ch|sh)$/.test(s) ? s + 'es' : /[^aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : s + 's');
// 'Build a cottage' five times is 'Build 5 cottages'
export const several = (s, n) =>
  n < 2
    ? s
    : /^(\w+ )?an? \S+$/i.test(s)
      ? s.replace(/\ban? (\S+)$/i, (_, x) => `${num(n)} ${many(x)}`)
      : `${s}, ${num(n)} times`;
const firmOf = (w, a) => {
  const o = offered(w, a);
  return w.firms[a.firm ?? parts(o).find(p => w.firms[p.works])?.works ?? o?.firm ?? o?.to];
};
export function label(w, act, a, n = 1) {
  const f = firmOf(w, a),
    s = a.site && w.econ.sites.find(s => s.id === a.site);
  if (f) return firmName(f);
  if (a.offer || a.letter || a.bargain) return nameOf(w, offered(w, a)?.to);
  if (s && act !== 'station') return s.kind === 'road' ? cap(s.what.replace(/^the /, '')) : title(s);
  const q =
    {
      layOut: a.use === 'works' ? 'Ground' : 'Streets',
      road: a.mode === 'road' ? 'Gravel' : 'Hard stone',
      relay: 'Laid afresh',
      relief: 'Relief work',
      dues: 'Market',
      offerLand: 'Plot',
      buyLand: a.field ? 'Field' : w.plots[a.plot]?.building ? 'Building' : 'Plot',
      demolish: w.buildings[a.building] && buildingName(w, w.buildings[a.building]),
      station: told(w, act, a).do.replace(/^Send (.*?)( to .*)?$/, '$1'),
    }[act] ?? told(w, act, a).do.replace(/^(Build|Mend|Invite|Terms to|Turn away) /, '');
  return cap(several(q, n).replace(/^(an?|the) /i, ''));
}
const DONE = {
    lend: 'Loan from us',
    give: 'Money from us',
    buyWorks: 'To be bought',
    reopen: 'To be opened again',
    closeWorks: 'To be closed',
    decline: 'Letter to be declined',
    leave: 'Bargain to be ended',
    mend: 'To be mended',
    demolish: 'To be pulled down',
    putFirst: 'To be finished first',
    stopWork: 'To be stopped',
    goOn: 'To go on',
    giveUp: 'To be given up',
    offerLand: 'To be offered for sale',
    invite: 'For a firm from Outside',
    admit: 'Terms to be made',
    turnAway: 'To be turned away',
  },
  // The first thing that we would do for an owner, or else what they would
  GIVES = {
    bear: 'We bear part of its losses',
    rates: 'Lower rates',
    plots: 'Land of ours',
    let: 'Use of our land',
    buy: 'We buy what it makes',
    supply: 'We supply it',
    road: 'A better road',
    lend: 'Loan from us',
    now: 'Money from us',
    month: 'Money from us each month',
    works: 'To be sold',
  };
export function noted(w, act, a) {
  if (act === 'send')
    return (
      parts(a.offer)
        .map(p => GIVES[p.k])
        .find(Boolean) ?? 'A letter from us'
    );
  if (act === 'station') return a.site ? title(w.econ.sites.find(s => s.id === a.site) ?? {}) : '';
  if (act === 'dues') return `Dues at ${sterling(a.due)}`;
  if (act === 'relief') return count(a.hands ?? 1, 'person', 'people');
  if (act === 'offerLand' && a.held) return 'To be kept';
  return DONE[act] ?? '';
}
