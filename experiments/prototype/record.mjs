// The one record of what stands where, and who owns it. The simulation, planner, map, page and renderer all read this
// and nothing else.
// Plain data, so JSON.stringify(world) is a save. Browser-safe. Change it only through the functions below: each change
// is logged, and the picture follows the log.
// Coordinates: region metres, x east, y NORTH, z up. A place's own frame is the region frame moved by place.at (never
// turned), so local = region - at.
import { dist } from '../buildings/parcels.mjs';
import { date } from './core/time.mjs';
export { date };
export const USES = ['home', 'shop', 'inn', 'works', 'farm', 'civic', 'open'];

export const empty = seed => ({
  seed,
  t: 0,
  next: 1,
  places: {},
  plots: {},
  buildings: {},
  parties: {
    administration: { id: 'administration', name: 'The Administration', kind: 'administration', cash: 0, debt: 0 },
  },
  firms: {},
  roads: {},
  streets: {},
  fields: {},
  things: {},
  log: [],
  econ: {},
});
const mint = (w, k) => `${k}${w.next++}`,
  note = (w, type, id, why) => {
    w.log.push({ n: w.log.length, t: w.t, type, id, ...(why ? { why } : {}) });
  },
  need = (o, id, what) => {
    if (!o[id]) throw Error(`no ${what} called ${id}`);
    return o[id];
  };

// place: { id, name, at: [x, y], W, D }. (x, y) is the local origin, so the place covers at .. at + [W, D].
export const addPlace = (w, p) => {
  w.places[p.id] = p;
  note(w, 'place', p.id);
  return p;
};
// party: { id, name, kind: 'person' | 'company' | 'farm' | 'town' | 'outside', cash, debt }
export const addParty = (w, p) => {
  w.parties[p.id] = { cash: 0, debt: 0, ...p };
  return w.parties[p.id];
};
// road: { id: 'marrable-holm', a, b, km, mode, wear, surface, pts } joins two places. street: { place, cls: 'road' |
// 'main' | 'street' | 'lane', w, walk, surface, wear, pts: [[x, y, z], ...], road?: the road it is part of, bridge?: {
// span, width, depth, deck, over } } lies inside one. Both in region metres.
// field: { id, place, poly, crop, ha, owner, surface }. thing: { place, kind: 'weir', x, y, a, ... }: what stands on
// nobody's plot. Streets, fields and things may be gone: t, like plots.
export const addRoad = (w, r) => {
  w.roads[r.id] = r;
  note(w, 'road', r.id);
  return r;
};
export const addStreet = (w, s, why) => {
  w.streets ||= {};
  const id = mint(w, 's');
  w.streets[id] = { id, wear: 0.3, surface: 'gravel', ...s };
  note(w, 'street', id, why);
  return w.streets[id];
};
export const addField = (w, f) => {
  w.fields[f.id] = f;
  note(w, 'field', f.id);
  return f;
};
export const retireField = (w, id, why) => {
  const f = need(w.fields, id, 'field');
  if (f.gone != null) return;
  f.gone = w.t;
  note(w, 'field-gone', id, why);
};
// A field divided. parts: [{ poly, gate?, taken? }], polygons counter-clockwise. The first part that isn't taken goes
// on under the old id, with everything the field had; the others get ids of their own. What is taken is a field for the
// record's sake only, gone from the start, with `of` for the field it was cut from. The hectares are shared out in
// hundredths, so they add up to what there was, and the farm has so many fewer. A field taken whole is retired, as by
// retireField.
export const divideField = (w, id, parts, why) => {
  const f = need(w.fields, id, 'field');
  if (f.gone != null) throw Error(`${id} is gone`);
  const keep = parts.filter(p => !p.taken),
    farm = w.farms?.[f.farm],
    less = ha => {
      if (farm?.ha) farm.ha = Math.max(0, Math.round((farm.ha - ha) * 100) / 100);
    };
  if (!keep.length) {
    less(f.ha);
    retireField(w, id, why);
    return { left: [], taken: [f] };
  }
  if (keep.length === parts.length) throw Error(`nothing is taken from ${id}`);
  const size = P =>
      Math.abs(
        P.reduce((s, a, i) => {
          const b = P[(i + 1) % P.length];
          return s + a[0] * b[1] - a[1] * b[0];
        }, 0),
      ) / 2,
    L = [...keep, ...parts.filter(p => p.taken)],
    whole = Math.round(f.ha * 100),
    A = L.map(p => size(p.poly)),
    sum = A.reduce((a, b) => a + b, 0),
    n = A.map(a => Math.floor((whole * a) / sum));
  A.map((a, i) => [(whole * a) / sum - n[i], i])
    .sort((p, q) => q[0] - p[0] || p[1] - q[1])
    .slice(0, whole - n.reduce((a, b) => a + b, 0))
    .forEach(([, i]) => n[i]++);
  const mid = f.mid || f.poly.reduce((a, p) => [a[0] + p[0] / f.poly.length, a[1] + p[1] / f.poly.length], [0, 0]),
    out = { left: [], taken: [] };
  let k = 1;
  L.forEach((p, i) => {
    let to = id;
    if (i) while (w.fields[(to = `${id}-${++k}`)]);
    const { gone, gate, name, ...had } = f,
      x = {
        ...had,
        id: to,
        poly: p.poly,
        ha: n[i] / 100,
        ...(i ? { of: id } : { mid, ...(name ? { name } : {}) }),
        ...(p.taken || !(p.gate || gate) ? {} : { gate: p.gate || gate }),
      };
    w.fields[to] = x;
    note(w, 'field', to, why);
    if (p.taken) {
      less(x.ha);
      x.gone = w.t;
      note(w, 'field-gone', to, why);
      out.taken.push(x);
    } else out.left.push(x);
  });
  return out;
};
export const addThing = (w, q) => {
  w.things ||= {};
  const id = mint(w, 'q');
  w.things[id] = { id, ...q };
  note(w, 'thing', id);
  return w.things[id];
};
// plot: { place, poly: [[x, y], ...] in region metres counter-clockwise, street: [1, 0, ...] per edge, use: one of
// USES, owner: party id, floor?: z of its floor, on?: the street it faces, join?: [left, right] }. join: does a wall
// touch the neighbour's, as seen from the street.
// Ids are minted once and never reused. Planning again adds plots or retires empty ones; it never renumbers.
export const addPlot = (w, p) => {
  const id = mint(w, 'p');
  w.plots[id] = { id, building: null, owner: 'administration', ...p };
  note(w, 'plot', id);
  return w.plots[id];
};
export const retirePlot = (w, id, why) => {
  const p = need(w.plots, id, 'plot');
  if (p.building) throw Error(`${id} still has a building`);
  p.gone = w.t;
  note(w, 'plot-gone', id, why);
};
export const sell = (w, id, owner, why) => {
  const p = need(w.plots, id, 'plot');
  need(w.parties, owner, 'party');
  p.owner = owner;
  if (p.building) w.buildings[p.building].owner = owner;
  note(w, 'owner', id, why);
};
// building: { kit, seed, built: year, made, use, homes, firm?, state: { empty: years it has stood empty, 0 if in use,
// vac: true for a neglected yard, ruin: 0..2, age?: 0..1, worked out from built if left out } }. kit + seed + made +
// state + plot is everything the picture needs; raise.mjs turns it into a model.
// made: what it looks like and when that was made, whole and by part: { whole: { at, look }, sign?: { at, look } }
// (Parts in contracts/time.d.ts). It is chosen once, when the thing is made, and never worked out again. If it were, a
// year gone by or a new style would change houses that have stood for years. remember() in raise.mjs writes it: for a
// new building, and for those of an older save, which have none. `style` beside it is only what is asked for.
export const build = (w, plot, b, why) => {
  const p = need(w.plots, plot, 'plot');
  if (p.gone != null) throw Error(`${plot} has been retired`);
  if (p.building) throw Error(`${plot} already has ${p.building}`);
  const id = mint(w, 'b');
  w.buildings[id] = {
    id,
    plot,
    place: p.place,
    owner: p.owner,
    use: p.use,
    homes: 0,
    people: 0,
    built: date(w).year,
    seed: (w.next * 7919) % 99991,
    ...b,
    state: { empty: 0, ...b.state },
  };
  p.building = id;
  note(w, 'built', id, why);
  return w.buildings[id];
};
export const alter = (w, id, state, why) => {
  const b = need(w.buildings, id, 'building');
  Object.assign(b.state, state);
  note(w, 'altered', id, why);
};
export const clear = (w, id, why) => {
  const b = need(w.buildings, id, 'building');
  if (b.gone != null) return;
  b.gone = w.t;
  w.plots[b.plot].building = null;
  note(w, 'cleared', id, why);
};

// Which style it has
export const lookOf = b => b.made?.whole.look ?? b.style;
// All of a building that the picture shows, as one word: another mark, another model
export const mark = b =>
  JSON.stringify([
    ...[b.kit, lookOf(b), b.seed, b.built, b.state, b.made?.sign?.look],
    ...(b.made?.front ? [b.made.front.look] : []),
  ]);
// Do two plots stand side by side on one street? street: flags per edge.
export const beside = (a, b) => {
  const ends = q => q.poly.flatMap((p, i) => (q.street[i] ? [p, q.poly[(i + 1) % q.poly.length]] : [])),
    E = ends(b);
  return a.on === b.on && ends(a).some(p => E.some(q => dist(p, q) < 0.9));
};
// The look of what stands beside this plot in the same kind of building, for a row that has to match. undefined: there
// is nothing beside it
export const neighbour = (w, plot, kit) => {
  const p = w.plots[plot];
  for (const q of Object.values(w.plots)) {
    const b = w.buildings[q.building];
    if (q.id !== plot && q.gone == null && b?.kit === kit && lookOf(b) && q.on === p.on && beside(p, q))
      return lookOf(b);
  }
};

// Reading. Totals are always counted from the record, never kept beside it.
export const plotsIn = (w, place) =>
  Object.values(w.plots).filter(p => p.gone == null && (!place || p.place === place));
export const buildingsIn = (w, place) =>
  Object.values(w.buildings).filter(b => b.gone == null && (!place || b.place === place));
export const totals = (w, place) => {
  const o = { plots: 0, free: 0, buildings: 0, homes: 0, people: 0, empty: 0 };
  for (const p of plotsIn(w, place)) {
    o.plots++;
    if (!p.building) o.free++;
  }
  for (const b of buildingsIn(w, place)) {
    o.buildings++;
    o.homes += b.homes;
    o.people += b.people;
    if (b.homes && !b.people) o.empty += b.homes;
  }
  return o;
};
export const since = (w, n) => w.log.slice(n); // keep n = w.log.length after reading
export function check(w) {
  const bad = [];
  for (const p of Object.values(w.plots)) {
    if (!w.places[p.place]) bad.push(`${p.id}: no place ${p.place}`);
    if (!w.parties[p.owner]) bad.push(`${p.id}: no owner ${p.owner}`);
    if (p.poly.length < 3 || p.poly.length !== p.street?.length) bad.push(`${p.id}: edges and street flags differ`);
    if (p.building && w.buildings[p.building]?.plot !== p.id) bad.push(`${p.id}: its building disagrees`);
  }
  for (const s of Object.values(w.streets || {})) if (!w.places[s.place]) bad.push(`${s.id}: no place ${s.place}`);
  for (const f of Object.values(w.fields)) if (f.owner && !w.parties[f.owner]) bad.push(`${f.id}: no owner ${f.owner}`);
  for (const b of Object.values(w.buildings))
    if (b.gone == null) {
      if (w.plots[b.plot]?.building !== b.id) bad.push(`${b.id}: its plot disagrees`);
      if (b.firm && !w.firms[b.firm]) bad.push(`${b.id}: no firm ${b.firm}`);
    }
  return bad;
}
