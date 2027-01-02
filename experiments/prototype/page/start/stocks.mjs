// The papers of the start page, for the painters of page/paper/ (draw.mjs there). Nothing here may touch the page.
//   return:<id>      a printed return: cream, laid, folded once, with a printer's rule along its head
//   exchange:<id>    the chart of goods: a plate on heavy paper, in the engraver's double frame
//   sums:<dept>      an account of a department, as on its own page in the cabinet (account in cabinet/stocks.mjs),
//   only
//                    without the corner that closes it there
import { accountStock } from '../cabinet/stocks.mjs';
import { cut } from '../paper/print.mjs';
const INK = '#2d2419';

export const returnStock = (id, w, h) => ({
  ...{ w, h, seed: 'return' + id, base: '#f4ebd4', laid: 0.7, edges: { all: 'cut' } },
  ...{ tan: 0.45, crumple: 0.22, fox: 0.22, turn: -0.12 },
  print(x, a, b, r) {
    x.strokeStyle = INK;
    x.globalAlpha = 0.85;
    cut(x, [12, 8], [a - 12, 8], r, 2.2);
    cut(x, [12, 11.4], [a - 12, 11.4], r, 0.6);
    x.globalAlpha = 1;
  },
});
export const exchangeStock = (id, w, h) => ({
  ...{ w, h, seed: 'exchange' + id, base: '#f0e6cd', core: '#f8f1de', laid: 0.4, edges: { all: 'cut' } },
  ...{ tan: 0.65, crumple: 0.18, fox: 0.4, worn: 0.1, turn: 0.14, shadow: 1.1 },
  print(x, a, b, r) {
    x.strokeStyle = INK;
    for (const [o, l, k] of [
      [8, 1.6, 0.85],
      [11.6, 0.5, 0.8],
    ]) {
      x.globalAlpha = k;
      const P = [
        [o, o],
        [a - o, o],
        [a - o, b - o],
        [o, b - o],
      ];
      P.forEach((p, i) => cut(x, p, P[(i + 1) % 4], r, l));
    }
    x.globalAlpha = 1;
  },
});
export const sumsStock = (id, w, h) => {
  const o = accountStock(id + '.', w, h);
  return { ...o, seed: 'sums' + id, leaves: 1, dog: undefined, turn: id === 'works' ? 0.16 : -0.1 };
};
