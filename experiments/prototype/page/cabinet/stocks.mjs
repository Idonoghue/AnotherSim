// The papers of the cabinet, for the painters of page/paper/ (draw.mjs there). Nothing here may touch the page.
//   minute:<id>          foolscap with a margin and a printed rule under the heading: what a department proposes
//   minute:slip<n>.<id>  the same, folded small for the pile: n of them, one on another
//   objection:<id>       half a sheet in another colour, pinned on
import { dice } from '../paper/stock.mjs';

const pin = (x, X, Y) => {
  x.save();
  x.strokeStyle = 'rgba(40,30,16,.45)';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(X + 2, Y + 3);
  x.lineTo(X + 15, Y + 8);
  x.stroke();
  const g = x.createRadialGradient(X - 1.4, Y - 1.6, 0, X, Y, 5);
  g.addColorStop(0, '#f3e7c2');
  g.addColorStop(0.5, '#a98a4a');
  g.addColorStop(1, '#4c3714');
  x.fillStyle = g;
  x.beginPath();
  x.arc(X, Y, 4.4, 0, 7);
  x.fill();
  x.restore();
};
export const minuteStock = (id, w, h) => {
  const small = id.match(/^slip(\d)/),
    n = small ? +small[1] : 1,
    seed = 'minute' + id.replace(/^slip\d\./, ''),
    r = dice(seed);
  return {
    w,
    h,
    seed,
    base: '#f0e4c4',
    core: '#f8f0da',
    laid: 0.9,
    edges: { all: 'cut' },
    tan: 0.5,
    crumple: small ? 0.3 : 0.24,
    fox: 0.2,
    worn: 0.12,
    shadow: small ? 0.8 : 1,
    turn: small ? (r() - 0.5) * 2.2 : 0.35 + r() * 0.3,
    ...(n > 1 || !small ? { leaves: small ? n - 1 : 2, under: ['#e6d8b4', '#dfe3da', '#eee2c2'] } : {}),
    ...(small ? {} : { dog: { at: 'tr', size: 50 } }),
    print: (x, a, b) => {
      x.strokeStyle = 'rgba(168,54,46,.5)';
      x.lineWidth = 0.9;
      if (small) {
        x.beginPath();
        x.moveTo(8, -4);
        x.lineTo(8.4, b + 4);
        x.stroke();
        return;
      }
      for (const u of [34, 36.6]) {
        x.beginPath();
        x.moveTo(u, -4);
        x.lineTo(u + 0.4, b + 4);
        x.stroke();
      }
    },
  };
};
export const objectionStock = (id, w, h) => {
  const r = dice('objection' + id);
  return {
    w,
    h,
    seed: 'objection' + id,
    base: '#d8e0dc',
    core: '#eef1ea',
    laid: 1,
    edges: { all: 'cut', b: 'torn' },
    tan: 0.35,
    crumple: 0.3,
    turn: 1.1 + r() * 0.8,
    shadow: 1,
    print: (x, a) => pin(x, a * 0.5, 9),
  };
};
// The day book's ruling, in place of the cash book's: a margin for the month, and a column for pounds on both pages
export const dayRules = (v, { g, mid, w, left }) => {
  const a = left ? g : mid,
    e = left ? mid : w - g;
  v(a + (left ? 66 : 74));
  v(e - (left ? 92 : 84));
  v(e - (left ? 89.4 : 81.4));
};
