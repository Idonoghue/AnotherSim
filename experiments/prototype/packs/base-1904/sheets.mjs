// A town's sheet, a tab each. page/figures/read.mjs says already what stands on it and leaves the laying out to others.
import { TABS } from '../../page/figures/read.mjs';
const NAMES = { work: 'Work', homes: 'Homes', trade: 'Trade', services: 'Services' };

/** @type {import('../../contracts').Table<import('../../contracts').Sheet>} */
export default Object.fromEntries(
  Object.entries(TABS).map(([id, tab]) => [
    'town-' + id,
    {
      of: 'place',
      name: NAMES[id],
      layer: { services: 'roads' }[id] ?? id,
      read: (world, place) => {
        const { id, name, layer, ...page } = tab(world, place);
        return page;
      },
    },
  ]),
);
