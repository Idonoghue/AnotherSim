// The tabs of a town's sheet: the page's own four (read.mjs), and those that mods bring (contracts/sheets.d.ts, Sheet),
// written out as the page wants them.
//   tabs(game) -> { work: { name, read(world, place) }, ... }
import { TABS } from './read.mjs';
import { num } from '../words.mjs';
const OURS = {
  work: { name: 'Work', read: TABS.work },
  homes: { name: 'Homes', read: TABS.homes },
  trade: { name: 'Trade', read: TABS.trade },
  services: { name: 'Services', read: TABS.services },
};
// A number is written out, and what it is out of stands beside it. show: a part of a layer, by its name
const figure = (q, i, layerOf) => ({
  ...q,
  id: q.id ?? `f${i}`,
  value: typeof q.value === 'number' ? num(q.value) : q.value,
  note: q.note ?? (q.of != null ? `of ${num(q.of)}` : undefined),
  ...(q.show ? { show: [layerOf(q.show[0]), q.show[1]], n: q.n ?? (typeof q.value === 'number' ? q.value : 1) } : {}),
});
const page = ({ id, name, layer, layerOf, read }) => ({
  name,
  read(w, place) {
    const T = read(w, place);
    return {
      id,
      name,
      layer: layer && layerOf(layer),
      figures: T.figures.map((q, i) => figure(q, i, layerOf)),
      chart: T.chart,
      bars: T.bars && {
        name: T.bars.name,
        rows: T.bars.rows.map((q, i) => ({ v: +q.value || 0, ...figure(q, `b${i}`, layerOf) })),
      },
      does: [],
    };
  },
});
// game.mods: what page/start/keep.mjs has for the page of the mods that are switched on
export const tabs = game => ({ ...OURS, ...Object.fromEntries((game?.mods?.tabs ?? []).map(q => [q.id, page(q)])) });
