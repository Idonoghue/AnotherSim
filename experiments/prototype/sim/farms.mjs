// The farms of a place, one by one, and what their land is good for. The record keeps one firm for all the farms of a
// place, so the money is the place's; but the land isn't the same everywhere, and what is done with a farm follows from
// its land.
//   farms(w, place): [{ id, name, place, building, ha, wet, high, field, km }], from the record's fields. wet and high
//   are hectares, field the usual size of one, km to the town.
//   econ.farms[id] = { drained, parts: { wet | high | fair: { use, ha, since } } }: what has been changed. Without an
//   entry it all grows corn, as it always did. It is the wet bottom or the thin hill that goes to grass, seldom a whole
//   farm.
//   tillage(w, f): once a month, how much corn a place's farms grow, how much work that is, and what the rest of the
//   land brings in.
import * as R from '../record.mjs';
import * as G from '../world/region.mjs';
import { clamp, sum, r2, unit, pay } from './money.mjs';
import { acre, recipe } from './goods.mjs';
import { hypot } from '../core/sums.mjs';

// ---- The ground
// -------------------------------------------------------------------------------------------------------------------
// Low ground by the river, the brook or the marsh lies wet. High and steep ground is thin and dry. Neither grows as
// much corn, and the figures are from memory
const POOR = { wet: 0.8, high: 0.72 },
  mid = P => [sum(P.map(p => p[0])) / P.length, sum(P.map(p => p[1])) / P.length],
  kinds = new WeakMap();
function ground(x) {
  let k = kinds.get(x);
  if (k) return k;
  const [u, v] = x.mid || mid(x.poly) /* mid: of the field as it was before some of it was built on */,
    z = G.height(u, v),
    s = hypot(G.height(u + 20, v) - G.height(u - 20, v), G.height(u, v + 20) - G.height(u, v - 20)) / 40,
    wet = G.marsh(u, v) > 0.08 || (z - G.water(u) < 5 && G.RIVER.d(u, v) < 1000) || G.BROOK.d(u, v) < 110;
  kinds.set(x, (k = wet ? 'wet' : s > 0.1 || z > 62 ? 'high' : 'fair'));
  return k;
}

// ---- The farms
// --------------------------------------------------------------------------------------------------------------------
// Names nobody has given them yet, by what they are like. Two in a region are never the same
const NAMES = {
  wet: [
    'Marsh Farm',
    'Rushey Farm',
    'Lower Farm',
    'Withy Farm',
    'Brook Farm',
    'Fen End',
    'Sedge Farm',
    'Moor Farm',
    'Reedham',
    'Ditch End',
    'Water Farm',
    'Plashet Farm',
  ],
  high: [
    'High Farm',
    'Hill Top',
    'Upper Farm',
    'Windy Bank',
    'Beacon Farm',
    'Ridge Farm',
    'Down Farm',
    'Stony Bank',
    'Skyreholme',
    'Far Farm',
    'Thorn Hill',
    'Bleak House Farm',
  ],
  fair: [
    'Home Farm',
    'Manor Farm',
    'Church Farm',
    'Grange Farm',
    'Elm Farm',
    'Middle Farm',
    'Nook Farm',
    'Barley Farm',
    'New Farm',
    'Old Farm',
    'Ash Farm',
    'Cross Farm',
    'Field Farm',
    'Long Barn',
    'Poplar Farm',
    'Orchard End',
    'Ivy Farm',
    'Lane End',
    'Pear Tree Farm',
    'White House Farm',
    'Red House Farm',
    'Hall Farm',
    'Glebe Farm',
    'Coldharbour',
    'Rook Farm',
    'Oak Farm',
    'Gate Farm',
    'Town End',
    'Hollow Farm',
    'Warren Farm',
    'Dove Farm',
    'Chapel Farm',
    'Pond Farm',
    'Quarry Farm',
    'Walnut Farm',
    'Park Farm',
    'Green Farm',
    'Whitegates',
  ],
};
const lists = new WeakMap(); // only a memory
export function farms(w, place) {
  let n = 0,
    all = 0;
  for (const id in w.fields)
    if (w.fields[id].gone == null) {
      n++;
      all += w.fields[id].ha || 0;
    }
  const yards = w.farms ? Object.keys(w.farms).length : -1;
  let m = lists.get(w);
  if (m && m.n === n && m.all === all && m.yards === yards) return m.at[place] || [];
  const F = {},
    home = {};
  if (w.farms)
    for (const h of Object.values(w.farms)) {
      const p = w.plots[h.yard];
      F[h.id] = {
        id: h.id,
        place: h.place,
        building: h.building,
        at: h.at || (p ? mid(p.poly) : w.places[h.place].at),
        given: h.name,
      };
    }
  else
    for (const b of Object.values(w.buildings))
      if (b.kit === 'farmyard' && b.gone == null)
        F[b.id] = { id: b.id, place: b.place, building: b.id, at: mid(w.plots[b.plot].poly) };
  for (const h of Object.values(F)) {
    Object.assign(h, { ha: 0, wet: 0, high: 0, n: 0, fields: [] });
    (home[h.place] ??= []).push(h);
  }
  for (const id in w.fields) {
    const x = w.fields[id];
    if (x.gone != null || !x.ha) continue;
    const c = mid(x.poly),
      h =
        (x.farm && F[x.farm]) ||
        (home[x.place] || []).reduce(
          (b, q) => (!b || hypot(q.at[0] - c[0], q.at[1] - c[1]) < hypot(b.at[0] - c[0], b.at[1] - c[1]) ? q : b),
          null,
        );
    if (!h) continue;
    const k = ground(x);
    h.ha += x.ha;
    if (k !== 'fair') h[k] += x.ha;
    h.n++;
    h.fields.push(id);
  }
  const town = w.places.marrable || Object.values(w.places)[0],
    tc = town.centre || town.at,
    taken = new Set(),
    at = {};
  for (const h of Object.values(F)
    .filter(h => h.ha > 0.5)
    .sort((a, b) => (a.id < b.id ? -1 : 1))) {
    h.field = h.ha / h.n;
    h.km = hypot(h.at[0] - tc[0], h.at[1] - tc[1]) / 1000;
    const L = NAMES[h.wet > 0.3 * h.ha ? 'wet' : h.high > 0.3 * h.ha ? 'high' : 'fair'],
      from = Math.floor(unit(w, 'farm name', h.id) * L.length);
    h.name = h.given || '';
    for (let i = 0; i < L.length && !h.name; i++) {
      const s = L[(from + i) % L.length];
      if (!taken.has(s)) h.name = s;
    }
    for (const a of ['Little ', 'Great ', 'Nether ', 'Old '])
      for (let i = 0; i < L.length && !h.name; i++) {
        const s = a + L[(from + i) % L.length].replace(/^(Old|New|Upper|Lower|Little) /, '');
        if (!taken.has(s)) h.name = s;
      }
    h.name ||= `${w.places[h.place].name} ${taken.size}`;
    taken.add(h.name);
    (at[h.place] ??= []).push(h);
  }
  lists.set(w, { n, all, yards, at });
  return at[place] || [];
}
export const farmName = (w, id) => {
  for (const p in w.places) for (const h of farms(w, p)) if (h.id === id || h.building === id) return h.name;
  return null;
};
export const kept = (w, h) => w.econ.farms?.[h.id] || {};
const change = (w, h, x) => Object.assign(((w.econ.farms ??= {})[h.id] ??= {}), x);

// ---- What a hectare leaves, a year, after wages
// -------------------------------------------------------------------------------------
// How much of a farm's cows, sheep or fruit there is still ground for, once some of it has been built on
const room = (h, k, s) => {
  const has = k === 'fair' ? h.ha - h.wet - h.high : h[k];
  return s.ha > has + 0.02 ? Math.max(0, has) : s.ha;
};
const part = (w, h, k) => kept(w, h).parts?.[k],
  corn = (w, h) => {
    const s = kept(w, h),
      left = k => Math.max(0, (k === 'fair' ? h.ha - h.wet - h.high : h[k]) - (part(w, h, k)?.ha || 0)),
      wet = left('wet'),
      dried = Math.min(wet, s.drained || 0),
      high = left('high'),
      fair = left('fair');
    return {
      ha: wet + high + fair,
      bears: fair + dried + (wet - dried) * POOR.wet + high * POOR.high,
      wet: wet - dried,
      high,
      fair,
    };
  };
const mean = (w, place) =>
  ((w.econ.soil ??= {})[place] ??= (L => sum(L.map(h => corn(w, h).bears)) / Math.max(1, sum(L.map(h => h.ha))))(
    farms(w, place),
  )); // the place's usual, set on the first day: the yield everybody quotes is the yield of ordinary land
// tonnes against the list's. Grass likes wet land and cows don't mind it; sheep do well on a dry hill and get foot rot
// in a bottom
const FRUIT = 19,
  MILK = { wet: 1.15, high: 0.6, fair: 1 },
  BEASTS = { wet: 0.77, high: 1.12, fair: 1.05 };
export function leaves(w, h, use, k) {
  const E = w.econ,
    P = E.world,
    a = E.wage,
    haul = 0.35 + (E.haulNow?.[h.place] ?? 0.5),
    y = (k === 'fair' ? 1 : POOR[k]) / mean(w, h.place);
  return use === 'corn'
    ? y * acre(w, 'grain').tonnes * (P.grain - haul) - acre(w, 'grain').work * a
    : use === 'cows'
      ? acre(w, 'milk').tonnes * MILK[k] * (h.km < 3 ? 4.4 : P.butter / 24) - acre(w, 'milk').work * a
      : use === 'stock'
        ? acre(w, 'animals').tonnes * BEASTS[k] * (P.animals - haul) - acre(w, 'animals').work * a
        : use === 'let'
          ? 0.17 * acre(w, 'grain').tonnes * P.grain * (k === 'high' ? 0.85 : 1)
          : use === 'fruit'
            ? FRUIT * (k === 'fair' ? 1 : 0.55) - 2 * a
            : 0;
}

// ---- The month
// -----------------------------------------------------------------------------------------------------------------------
export function tillage(w, f) {
  const L = farms(w, f.place);
  if (!L.length) return;
  const m = mean(w, f.place),
    side = { milk: 0, animals: 0, work: 0, rent: 0, fruit: 0 };
  let ha = 0,
    bears = 0;
  for (const h of L) {
    const c = corn(w, h);
    ha += c.ha;
    bears += c.bears / m;
    for (const [k, s] of Object.entries(kept(w, h).parts || {})) {
      const n = room(h, k, s) / 12;
      if (s.use === 'cows') {
        side.milk += n * acre(w, 'milk').tonnes * MILK[k];
        side.work += n * acre(w, 'milk').work;
      }
      if (s.use === 'stock') {
        side.animals += n * acre(w, 'animals').tonnes * BEASTS[k];
        side.work += n * acre(w, 'animals').work;
      }
      if (s.use === 'let') side.rent += n * leaves(w, h, 'let', k);
      if (s.use === 'fruit') {
        const y = clamp(((w.t - s.since) / 12 - 4) / 5);
        side.work += n * (0.8 + 1.2 * y);
        side.fruit += n * FRUIT * (k === 'fair' ? 1 : 0.55) * y;
      }
    }
  }
  f.tool ??= f.work;
  f.corn = r2(ha);
  f.size = Math.max(0.1, r2((bears * acre(w, 'grain').tonnes) / 12));
  f.work = f.tool * (bears > 0.1 ? ha / bears : 1);
  f.plant = recipe(w, f.way).plant * f.size;
  f.side = side;
}
// What the other land brings in, once the month's corn is in the yard
export function sideline(w, f) {
  const s = f.side,
    me = 'firm:' + f.id,
    done = s.work > 0.01 ? clamp((f.sideHands || 0) / s.work) : 1,
    E = w.econ;
  for (const g of ['milk', 'animals'])
    if (s[g]) {
      f.stock[g] = (f.stock[g] || 0) + s[g] * done;
      E.made[f.place][g] = (E.made[f.place][g] || 0) + s[g] * done;
    }
  if (s.rent) f.m.sales += pay(w, 'outside', me, s.rent, 'grass let to graziers');
  if (s.fruit) f.m.sales += pay(w, 'outside', me, s.fruit * done * E.harvest, 'fruit');
}

// ---- What might be done with one of them
// ------------------------------------------------------------------------------------------------
// For owners.mjs: each with what it costs, what it would add in a year, and why. The picture follows the field's crop
const LIES = { wet: 'low wet ground', high: 'thin hill land', fair: 'ploughland' },
  H = n => `${Math.round(n)} hectares`,
  COST = { cows: 12, stock: 8, let: 0.4 };
export function changes(w, place) {
  const L = farms(w, place),
    out = [],
    cows = sum(
      L.flatMap(h =>
        Object.entries(kept(w, h).parts || {})
          .filter(([, s]) => s.use === 'cows')
          .map(([k, s]) => room(h, k, s)),
      ),
    );
  for (const h of L) {
    const s = kept(w, h),
      c = corn(w, h);
    for (const k of ['wet', 'high']) {
      const ha = c[k];
      if (ha < 5 || s.parts?.[k]) continue;
      const now = leaves(w, h, 'corn', k),
        at = `${H(ha)} of ${LIES[k]} at ${h.name}`;
      for (const use of ['cows', 'stock', 'let']) {
        const more = leaves(w, h, use, k) - now;
        if (more < 0.15 || (use === 'cows' && h.km < 3 && cows > 60)) continue;
        out.push({
          k: use === 'stock' ? 'graze' : use,
          h,
          cost: Math.max(15, COST[use] * ha),
          gain: more * ha,
          text: {
            cows: `turned ${at} to dairying`,
            stock: `put ${at} down to grass for sheep and cattle`,
            let: `let ${at} to a grazier`,
          }[use],
          why: {
            cows: h.km < 3 ? 'the town wants milk and has none' : 'it grew better grass than corn',
            stock: k === 'high' ? 'it never paid for the plough' : 'corn fetches too little on such land',
            let: 'it was not worth the work',
          }[use],
          do: () => turn(w, h, k, use, ha),
        });
      }
    }
    if (c.fair > 14 && !s.parts?.fair) {
      const ha = Math.round(clamp(c.fair * 0.12, 2, 8));
      out.push({
        k: 'orchard',
        h,
        cost: 34 * ha,
        gain: Math.max(0, leaves(w, h, 'fruit', 'fair') - leaves(w, h, 'corn', 'fair')) * ha * 0.6,
        text: `planted ${H(ha)} of apples and plums at ${h.name}`,
        why: 'fruit goes to the towns by the morning train now',
        do: () => turn(w, h, 'fair', 'fruit', ha),
      });
    }
    if (c.wet >= 5) {
      const ha = Math.min(c.wet, 40);
      out.push({
        k: 'drain',
        h,
        cost: 12 * ha,
        ha,
        gain: ((1 - POOR.wet) / mean(w, h.place)) * acre(w, 'grain').tonnes * w.econ.world.grain * ha * 0.85,
        text: `drained ${H(ha)} of wet ground at ${h.name}`,
        why: 'a fifth of the corn was lost to the water',
      });
    }
  }
  return out;
}
export function turn(w, h, k, use, ha) {
  const o = ((w.econ.farms ??= {})[h.id] ??= {});
  (o.parts ??= {})[k] = { use, ha: r2(ha), since: w.t };
  let left = ha;
  for (const id of h.fields) {
    const x = w.fields[id];
    if (left < x.ha * 0.4 || x.gone != null || ground(x) !== k) continue;
    left -= x.ha;
    if (x.crop === 'pasture' && use !== 'fruit') continue;
    R.addField(w, { ...x, crop: 'pasture', surface: 'grass', ...(use === 'fruit' ? { kind: 'orchard' } : {}) });
  }
}
export const dry = (w, id, ha) => {
  for (const p in w.places)
    for (const h of farms(w, p))
      if (h.id === id) change(w, h, { drained: Math.min(h.wet, (kept(w, h).drained || 0) + ha) });
};
// The land a tenant would first give up: the poorest still under corn
export function poorest(w, place) {
  let b = null;
  for (const h of farms(w, place)) {
    const c = corn(w, h);
    for (const k of ['wet', 'high'])
      if (c[k] > 8 && !part(w, h, k)) {
        const y = leaves(w, h, 'corn', k),
          share = c[k] / h.ha;
        if (!b || y - share < b.y - b.share) b = { h, k, y, share, ha: c[k] };
      }
  }
  return b;
}
