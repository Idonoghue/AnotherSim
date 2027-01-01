// Building grammars. Each takes (scene, rng, W, D, state) on a lot with the street along y = 0, and returns its height.
import { rng, faces } from './core.mjs';
import * as P from './parts.mjs';
import { walkup, STYLES } from './walkup.mjs';
import { wreck, crumble } from './ruin.mjs';
import { roofLines, graffiti, litter } from './walls.mjs';
import { emptied } from './ruin.mjs';
import { house, rowhouses, HOUSES, ROWS } from './houses.mjs';
import { shops, SHOPS } from './shops.mjs';
import { office, deco, modern, OFFICE, DECO, MODERN } from './towers.mjs';
import { factory, FACTORY } from './industry.mjs';
const { mats, punched, blank, band, cornice, parapet, gable, hip, chimney, clutter, shopfront, awning, ground } = P;
const core = (s, m, x0, y0, z0, x1, y1, z1) => {
  s.box(x0 + 0.34, y0 + 0.34, z0, x1 - 0.34, y1 - 0.34, z1 - 0.35, m.dark);
  s.mass(x0, y0, z0, x1, y1, z1);
};
const lawn = (s, st, W, D, hex = 0x46603a) =>
  ground(s, 0, 0, W, D, 'grass', st.vac ? 0x5a5c38 : hex, 0.02, {
    dry: st.vac ? 0.8 : (st.age ?? 0.3) > 0.6 ? 0.35 : 0,
  });

export function park(s, r, W, D, st) {
  lawn(s, st, W, D);
  ground(s, W / 2 - 1, 0, W / 2 + 1, D, 'walk', 0xb0a08c, 0.04);
  ground(s, 0, D / 2 - 1, W, D / 2 + 1, 'walk', 0xb0a08c, 0.045);
  s.cyl(W / 2, D / 2, 0, 3.2, 0.1, 3.2, 20, s.material({ type: 'walk', c: [0.42, 0.35, 0.28], age: 0.4 }));
  const b = s.material({ type: 'stone', c: [0.45, 0.4, 0.33], age: 0.5 });
  s.cyl(W / 2, D / 2, 0.1, 1.6, 0.7, 1.5, 12, b);
  s.cyl(W / 2, D / 2, 0.7, 0.5, 2.6, 0.3, 10, b);
  s.cyl(W / 2, D / 2, 2.6, 0.9, 2.8, 0.9, 12, b);
  for (let i = 0; i < (W * D) / 42; i++) {
    const x = r.range(1.5, W - 1.5),
      y = r.range(1.5, D - 1.5);
    if (Math.abs(x - W / 2) > 2.2 && Math.abs(y - D / 2) > 2.2) P.tree(s, r, x, y, r.range(0.75, 1.1), st);
  }
  for (let i = 0; i < 10; i++) P.shrub(s, r, r() * W, r.chance(0.5) ? 0.8 : D - 0.8, 0.8);
  return 9;
}
export function parking(s, r, W, D, st) {
  ground(s, 0, 0, W, D, st.wild ? 'dirt' : 'road', st.wild ? 0x7c7460 : 0x6c6660);
  const w = s.material({ type: 'plain', c: [0.45, 0.43, 0.4], age: 0.6 });
  for (const y0 of [2, D - 7])
    for (let x = 1.5; x < W - 1.5; x += 2.8) {
      s.quad([x, y0, 0.035], [x + 0.14, y0, 0.035], [x + 0.14, y0 + 5, 0.035], [x, y0 + 5, 0.035], w);
      if (x + 2.8 < W - 1 && st.roll.chance(st.cars ?? 0.6)) P.car(s, st.roll, x + 1.45, y0 + 2.5, 1);
    }
  P.lampPost(s, W / 2, D / 2, 1, 0);
  if (st.wild) for (let i = 0; i < 16; i++) P.shrub(s, st.roll, st.roll() * W, st.roll() * D, st.roll.range(0.4, 1.2));
  return 7;
}

export const KITS = {
  house: [house, 14, 26],
  rowhouses: [rowhouses, 25, 24],
  walkup: [walkup, 16, 22],
  office: [office, 24, 26],
  deco: [deco, 28, 28],
  modern: [modern, 30, 28],
  factory: [factory, 40, 34],
  shops: [shops, 17, 22],
  park: [park, 24, 24],
  parking: [parking, 22, 24],
};
// Lot like the ones city() hands out: width near the kit's own, one in four on a corner.
export const lotFor = (kit, i) => {
  const q = rng(i * 7 + 3);
  return { W: KITS[kit][1] * q.range(0.93, 1.2), D: 25.8, mid: q() > 0.25 };
};
// How slowly each kit falls apart once empty: timber fast, steel slow. Set state.empty (years) and the rest follows.
const TOUGH = {
  house: 0.65,
  rowhouses: 0.95,
  walkup: 1,
  shops: 0.85,
  office: 1.5,
  deco: 1.7,
  modern: 1.5,
  factory: 1.2,
};
export const TABLES = {
  house: HOUSES,
  rowhouses: ROWS,
  walkup: STYLES,
  shops: SHOPS,
  office: OFFICE,
  deco: DECO,
  modern: MODERN,
  factory: FACTORY,
};
// Would anyone have built this kind of building that year? A few years' grace either side of its styles.
export const inDate = (kit, y) =>
  !y || !TABLES[kit] || Object.values(TABLES[kit]).some(({ built: [a, b] }) => y >= a - 6 && y <= b + 12);
// A lot nobody has built on yet.
const field = (s, st, W, D) => {
  ground(s, 0, 0, W, D, 'grass', 0x5c6638, 0.02, { dry: 0.5 });
  for (let i = 0; i < (W * D) / 70; i++)
    P.shrub(s, st.roll, st.roll.range(1, W - 1), st.roll.range(1, D - 1), st.roll.range(0.5, 1.6));
  return 0;
};
// After the kit has built itself: tell each wall where its roof edge is, then graffiti, damage and, very late, the slow
// fade to nothing.
export const make = (s, kit, seed, state = {}, W, D) => {
  const lamps = s.lamps.length,
    st = {
      ...state,
      ...(state.empty > 0 ? emptied(state.empty, TOUGH[kit]) : {}),
      roll: rng(seed * 977 + 5),
      hist: rng(seed * 1553 + 11),
    };
  const [f, w, d] = KITS[kit];
  if (st.year < 1912) st.cars = 0;
  s.now = st.year;
  if (st.built > st.year) return field(s, st, W || w, D || d);
  const n = s.n,
    k = s.masses.length,
    h = f(s, rng(seed * 101 + kit.length * 7), W || w, D || d, st);
  roofLines(s, n, k);
  graffiti(s, n, k, st, seed);
  litter(s, n, k, st, seed, W || w, D || d);
  if (st.ruin > 0) {
    wreck(s, n, k, Math.min(1, st.ruin), seed);
    s.lamps.length = lamps;
  }
  if (st.ruin > 1) crumble(s, n, k, st.ruin - 1, seed, W || w, D || d, st.fresh);
  if (st.chart) st.bend(s, n, k, st.chart);
  return h;
};
