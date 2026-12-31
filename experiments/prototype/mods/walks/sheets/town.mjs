import { walks, THINGS } from '../walks.mjs';
const STEPS = [0.4, 0.8, 1.6, 3.2]; // a quarter of a mile, a half, one, two

/** @type {import('../../../contracts').Sheet} */
export default {
  of: 'place',
  name: 'Walks',
  layer: 'near',
  read(world, place, game) {
    const L = walks(world, game).filter(x => x.home.place === place),
      count = L => L.reduce((n, x) => n + x.home.homes, 0),
      far = k => count(L.filter(x => x.far.includes(k)));
    return {
      figures: [
        {
          id: 'near',
          name: 'All within half a mile',
          value: count(L.filter(x => !x.far.length)),
          of: count(L),
          big: true,
        },
        ...Object.keys(THINGS).map(k => ({
          id: k,
          name: `${THINGS[k]} farther off`,
          value: far(k),
          show: ['near', { [k]: 'far', place }],
        })),
      ],
      bars: {
        name: 'Homes by the walk to school',
        rows: STEPS.map((km, i) => ({
          name: `Under ${game.write('miles', km)}`,
          value: count(L.filter(x => x.km.school <= km && x.km.school > (STEPS[i - 1] || -1))),
        })),
      },
    };
  },
};
