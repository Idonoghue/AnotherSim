import { pulls } from '../pulls.mjs';
const POUNDS = 2240; // in a ton

/** @type {import('../../../contracts').Sheet} */
export default {
  of: 'place',
  name: 'Carts',
  layer: 'streets',
  read(world, place, game) {
    const all = pulls(world, game).filter(x => x.street.place === place),
      /** @type {(tone: string) => any} */
      lit = tone => ({ value: all.filter(x => x.tone === tone).length, show: ['streets', { tone, place }] });
    return {
      figures: [
        { id: 'worst', name: 'Worst streets', of: all.length, big: true, ...lit('worst') },
        { id: 'heavy', name: 'Heavy streets', ...lit('heavy') },
      ],
      bars: {
        name: 'Hardest streets, pounds of pull a ton',
        rows: all
          .slice(0, 6)
          .map(x => ({
            name: [x.name, x.says].filter(Boolean).join(': '),
            value: Math.round(x.pull * POUNDS),
            show: ['streets', { street: x.street.id }],
            n: 1,
          })),
      },
    };
  },
};
