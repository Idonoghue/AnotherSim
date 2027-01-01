// The papers of the cabinet, for the painters of page/paper/ (draw.mjs there). Nothing here may touch the page.
//   minute:<dept>.<id>~<n>   what a department proposes: its head, n pixels high, is printed in the department's colour
//   minute:<id>          foolscap with a margin
//   minute:slip<n>.<id>  the same, folded small for the pile: n of them, one on another
//   objection:<dept>.<id>    half a sheet in the colour of the department it comes from, pinned on
import { dice } from '../paper/stock.mjs';
import { colour } from './colours.mjs';

const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)),
  // The ink that gives this colour on that paper, so that the grain still shows through it
  over = (want, paper) => `rgb(${rgb(want).map((v, i) => Math.min(255, Math.round((255 * v) / rgb(paper)[i])))})`;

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
const bandStock = (dept, id, high, w, h) => {
  const r = dice('minute' + id),
    c = colour(dept),
    base = '#f0e4c4';
  return {
    ...{ w, h, base, seed: 'minute' + id, core: '#f8f0da', laid: 0.9, edges: { all: 'cut' } },
    ...{ tan: 0.45, crumple: 0.24, fox: 0.16, worn: 0.12, shadow: 1, turn: -(0.25 + r() * 0.2) },
    ...{ leaves: 2, under: ['#e6d8b4', '#dfe3da', '#eee2c2'], dog: { at: 'tr', size: 50 } },
    print(x, a) {
      x.save();
      x.globalCompositeOperation = 'multiply';
      x.fillStyle = over(c.paper, base);
      x.fillRect(-12, -12, a + 24, +high + 12);
      x.restore();
      x.strokeStyle = c.dark;
      x.lineWidth = 2.6;
      x.beginPath();
      x.moveTo(-6, +high);
      x.lineTo(a + 6, +high + 0.5);
      x.stroke();
    },
  };
};
export const minuteStock = (id, w, h) => {
  const band = id.match(/^(.+?)\.(.+)~(\d+)$/);
  if (band) return bandStock(...band.slice(1), w, h);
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
  const r = dice('objection' + id),
    base = colour(id.split('.')[0]).paper;
  return {
    w,
    h,
    seed: 'objection' + id,
    ...{ base, core: '#eef1ea', laid: 1, edges: { all: 'cut' }, tan: 0.3, crumple: 0.3 },
    turn: 0.5 + r() * 0.5,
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
