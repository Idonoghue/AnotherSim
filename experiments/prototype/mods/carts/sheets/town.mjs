import { pulls } from '../pulls.mjs';
const POUNDS = 2240; // in a ton

/** @type {import('../../../contracts').Sheet} */
export default {
  of: 'place',
  name: 'Carts',
  layer: 'streets',
  read(world, place, game) {
    const all = pulls(world, game).filter(x => x.street.place === place),
      shown = all.filter(x => x.plots.length),
      bare = all.filter(x => !x.plots.length && x.tone === 'worst').length,
      /** @type {(tone: string) => any} */
      lit = tone => ({ value: shown.filter(x => x.tone === tone).length, show: ['streets', { tone, place }] });
    return {
      figures: [
        { id: 'worst', name: 'Worst streets', of: shown.length, big: true, ...lit('worst') },
        { id: 'heavy', name: 'Heavy streets', ...lit('heavy') },
        // The land can't show these, so they have to be told here
        ...(bare ? [{ id: 'bare', name: 'Worst, without houses', value: bare }] : []),
      ],
      bars: {
        name: 'Hardest streets, pounds of pull a ton',
        rows: all
          .slice(0, 6)
          .map(x => ({
            name: [x.name, x.says].filter(Boolean).join(': '),
            value: Math.round(x.pull * POUNDS),
            ...(x.plots.length ? { show: ['streets', { street: x.street.id }], n: 1 } : {}),
          })),
      },
    };
  },
};
