// Homes and town buildings around 1850 to 1904. Parts: homes-parts.mjs, homes-more.mjs. Plots: homes-yard.mjs. Look at
// them with look-homes.mjs.
// name: { make(s, r, W, D, st) -> height, styles: { name: numbers that the drawing goes by } }
// How large it is, what it is for, its homes, its cost and the years of its styles are on its card
// (packs/base-1904/kits.mjs).
import { within } from './homes-more.mjs';
import { cottage, COTTAGES } from './homes-cottage.mjs';
import { terrace, TERRACES } from './homes-terrace.mjs';
import { shop, SHOPS } from './homes-shop.mjs';
import { villa, VILLAS } from './homes-villa.mjs';
import { inn, INNS } from './homes-inn.mjs';
import { church, CHURCHES } from './homes-church.mjs';
import { school, SCHOOLS } from './homes-school.mjs';
import { station, STATIONS } from './homes-station.mjs';
export const ADD = {
  cottage: { make: within(cottage), styles: COTTAGES },
  villa: { make: within(villa), styles: VILLAS },
  terrace: { make: within(terrace), styles: TERRACES },
  shop: { make: within(shop), styles: SHOPS },
  // the landlord's
  inn: { make: within(inn), styles: INNS },
  church: { make: within(church), styles: CHURCHES },
  school: { make: within(school), styles: SCHOOLS },
  station: { make: within(station), styles: STATIONS },
};
