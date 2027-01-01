// What the drawing of a mod is handed (contracts/kit.d.ts): TOOLS to build with, and looks(st), what it is told of its
// building. The base game's own drawings bring their tools themselves.
import { meant } from '../core/shapes.mjs';
import { stood } from './years.mjs';
import * as parts from './works-parts.mjs';

// What a drawing is built with: what the contract promises (Tools in contracts/kit.d.ts) and no more
export const PROMISED = [
  'srgb',
  'start',
  'block',
  'pitch',
  'arched',
  'hoist',
  'pots',
  'yard',
  'worn',
  'ruts',
  'heap',
  'barrel',
  'lying',
  'cart',
  'hands',
  'wall',
  'tree',
  'neglect',
];
// What a drawing is told of its building (Looks). Not today's year, nor the calendar's year in which it was built:
// asked for one of them it says why not. The kits of today are told both and use them only for how long it has stood
const real = new WeakMap();
export const looks = (st, numbers) => {
  const more = {
    numbers,
    years: stood(st),
    made: st.made ?? { whole: { at: st.built, ...(st.style ? { look: st.style } : {}) } },
  };
  const p = new Proxy(st, {
    get(o, k) {
      if (k === 'year' || k === 'built')
        throw Error(
          `a drawing isn't told st.${String(k)}, or it would change overnight when the year does. st.years is how long it has stood, st.made.whole.at the state of the art when it was made`,
        );
      return k in more ? more[k] : o[k];
    },
  });
  real.set(p, st);
  return p;
};
const start = (s, r, W, D, st, table, tough) =>
  parts.start(
    s,
    r,
    W,
    D,
    real.get(st) ?? st,
    Object.fromEntries(
      Object.entries(table).map(([k, x]) => [
        k,
        { w: 1, built: [1, 9999], ...x, ...(k === st.style ? st.numbers : {}) },
      ]),
    ),
    tough,
  );
export const TOOLS = new Proxy(Object.fromEntries(PROMISED.map(k => [k, k === 'start' ? start : parts[k]])), {
  get(o, k) {
    if (k in o) return o[k];
    throw Error(`there is no tool "${String(k)}". ${meant(String(k), PROMISED)}`);
  },
});
