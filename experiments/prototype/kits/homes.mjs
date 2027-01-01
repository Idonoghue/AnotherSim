// Homes and town buildings around 1850 to 1904. Parts: homes-parts.mjs, homes-more.mjs. Plots: homes-yard.mjs. Look at
// them with look-homes.mjs.
// name: { make(s, r, W, D, st) -> height, W, D, styles: { name: { built: [from, to] } }, tough?, stretch?: [least,
// most], uses: [...], homes?(W, D, st) }
import { within } from './homes-more.mjs';
import { cottage, COTTAGES } from './homes-cottage.mjs';
import { terrace, TERRACES, inRow } from './homes-terrace.mjs';
import { shop, SHOPS } from './homes-shop.mjs';
import { villa, VILLAS } from './homes-villa.mjs';
import { inn, INNS } from './homes-inn.mjs';
import { church, CHURCHES } from './homes-church.mjs';
import { school, SCHOOLS } from './homes-school.mjs';
import { station, STATIONS } from './homes-station.mjs';
export const ADD = {
  cottage: {
    make: within(cottage),
    W: 12,
    D: 26,
    styles: COTTAGES,
    stretch: [0.6, 1.4],
    uses: ['home'],
    homes: () => 1,
  },
  villa: {
    make: within(villa),
    W: 18,
    D: 30,
    styles: VILLAS,
    stretch: [0.75, 1.25],
    uses: ['home', 'civic'],
    homes: () => 1,
  },
  terrace: {
    make: within(terrace),
    W: 24,
    D: 25,
    styles: TERRACES,
    stretch: [0.75, 1.25],
    uses: ['home'],
    homes: inRow,
  },
  shop: { make: within(shop), W: 10, D: 24, styles: SHOPS, stretch: [0.75, 1.25], uses: ['shop'], homes: () => 1 },
  // the landlord's
  inn: { make: within(inn), W: 18, D: 28, styles: INNS, stretch: [0.75, 1.25], uses: ['inn'], homes: () => 1 },
  church: { make: within(church), W: 32, D: 46, styles: CHURCHES, stretch: [0.75, 1.25], uses: ['civic'] },
  school: { make: within(school), W: 36, D: 40, styles: SCHOOLS, stretch: [0.75, 1.25], uses: ['civic'] },
  station: { make: within(station), W: 60, D: 24, styles: STATIONS, stretch: [0.75, 1.25], uses: ['civic'] },
};
