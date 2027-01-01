// LAYERS: a question laid over the map or over the town, and answered on the ground. Who owns this? Where are the empty
// homes?
//
// THE CONTRACT. A layer is one file in this folder and nothing else: no list to add it to, no drawing, no page. It
// exports by default
//
//   { id: 'homes', name: 'Homes', unit: 'homes',                      name is on its button; unit is what the figures
//   in the legend count (may be left out)
//     legend: [{ tone: 'empty', name: 'Empty', wash: 'blue lines', find: true }, ...],
//     paint: world => [{ building: 'b12', tone: 'empty', n: 4 }, ...] }
//
//  - paint(world) reads the record (../../record.mjs says what is in it) and answers with a plain list. It changes
//  nothing, keeps nothing and knows nothing about drawing.
//    It is asked again when the month turns or the record changes, but only while the layer is on. A second or two
//    hundred things are all one to it.
//  - Each answer names ONE thing: plot, building, field, road (a road's id or a street's) or place. tone is one of the
//  legend's; a place needs none.
//      n      how many it counts for in the legend. 1 if left out; 0 for what is painted but not counted
//      says   a few words beside it: '12 of 20'. A place's stand under the town's name
//      Anything else you put in (free: true) is for whoever shows a part of the layer: see show() below.
//    A thing may come twice, first with a wash and then with a 'bare' hatching over it: empty, and in bad repair.
//  - legend is in the order it is read. find: true for what one is looking for: it is kept from vanishing when the
//  whole region is in view.
//  - wash is a colour, a hatching, or both: 'ochre', 'blue lines', 'bare cross'. The paintbox is WASH and HATCH in
//  draw/washes.mjs. Never tell two tones apart by colour alone: give one a hatching.
//
// A layer that throws, or paints what isn't there, is told of once in game.problems and left out. The game goes on.
//
// FOR OTHERS ON THE PAGE. game.layers.show('homes', { tone: 'empty', place: 'holm' }) lights up a part of a layer for a
// moment, and game.layers.clear() brings back whatever the player had on.
// The filter is a function of an answer, or what an answer must have; every answer knows its place.
// game.layers.set('homes') is the player's own button, set(null) takes it off.
export const BUILT_IN = ['ownership', 'homes', 'work', 'roads'],
  KINDS = ['plot', 'building', 'field', 'road', 'place'];

// names: the files in this folder, from whoever can list them. This file doesn't look for itself, so that a page
// without a server can bring a list of its own.
export async function load(names, tell = () => {}) {
  const L = await Promise.all(
    names.map(async n => {
      n = String(n).replace(/\.mjs$/, '');
      try {
        if (!/^[\w-]+$/.test(n) || n === 'index') throw Error('not the name of a layer');
        const q = (await import(`./${n}.mjs`)).default,
          bad = faults(q);
        if (bad) throw Error(bad);
        return q;
      } catch (e) {
        tell(`Layer ${n}: ${e.message}`);
        return null;
      }
    }),
  );
  const seen = new Set(),
    first = q => {
      const i = BUILT_IN.indexOf(q.id);
      return i < 0 ? 99 : i;
    };
  return L.filter(q => q && !seen.has(q.id) && seen.add(q.id)).sort(
    (a, b) => first(a) - first(b) || a.name.localeCompare(b.name),
  );
}
const faults = q =>
  !q || typeof q !== 'object'
    ? 'it exports no layer by default'
    : !q.id || !q.name
      ? 'it has no id or no name'
      : typeof q.paint !== 'function'
        ? 'it has no paint(world)'
        : !Array.isArray(q.legend) || q.legend.some(t => !t.tone || !t.name || !t.wash)
          ? 'its legend needs tone, name and wash in every line'
          : '';

// A street is painted as a road is. Beside another thing it only says where that stands
const asRoad = a =>
  a.street != null && !['building', 'plot', 'field', 'road'].some(k => a[k] != null) ? { ...a, road: a.street } : a;
// What a layer answers for this world, checked, each with its place. bad: what was left out, in words
export function answer(q, w) {
  const tones = new Set(q.legend.map(t => t.tone)),
    items = [],
    bad = [],
    at = { plot: w.plots, building: w.buildings, field: w.fields, place: w.places };
  for (const a of q.paint(w).map(asRoad)) {
    const kind = KINDS.find(k => a[k] != null && (k !== 'place' || !KINDS.slice(0, 4).some(o => a[o] != null))),
      it = kind === 'road' ? w.roads[a.road] || w.streets?.[a.road] : at[kind]?.[a[kind]];
    if (!it) {
      bad.push(`${kind || 'thing'} ${kind ? a[kind] : JSON.stringify(a)} isn't in the record`);
      continue;
    }
    if (a.tone == null ? kind !== 'place' : !tones.has(a.tone)) {
      bad.push(`${kind} ${a[kind]} has the tone ${a.tone}, which isn't in the legend`);
      continue;
    }
    if (it.gone != null) continue;
    items.push({
      ...a,
      kind,
      id: a[kind],
      place: kind === 'place' ? a.place : (it.place ?? null),
      ...(kind === 'road' && !it.place ? { ends: [it.a, it.b] } : {}),
      n: a.n ?? 1,
    });
  }
  return { items, bad };
}
// How many of each tone, in one place or in all. A road between two places counts in both
const at = (a, place) => a.place === place || !!a.ends?.includes(place);
export const tally = (q, items, place) => {
  const o = Object.fromEntries(q.legend.map(t => [t.tone, 0]));
  for (const a of items) if (a.tone != null && (!place || at(a, place))) o[a.tone] += a.n;
  return o;
};
export const passes = filter =>
  typeof filter === 'function'
    ? filter
    : filter
      ? a => Object.entries(filter).every(([k, v]) => (k === 'place' ? at(a, v) : a[k] === v))
      : () => true;
