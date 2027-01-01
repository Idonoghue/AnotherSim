// The papers of the cabinet, for the painters of page/paper/ (draw.mjs there). Nothing here may touch the page.
//   minute:<dept>.<id>~<n>   what a department proposes: its head, n pixels high, is printed in the department's colour
//   minute:<id>          foolscap with a margin
//   minute:slip<n>.<id>  the same, folded small for the pile: n of them, one on another
//   objection:<dept>.<id>    half a sheet in the colour of the department it comes from, pinned on
//   directive:<id>       what we want of them: a heavy white sheet with a wide margin, and a printed rule round it
//   dossier:<id>         a personnel file: a cool grey form, punched for its file, with a red line down the side
//   record:<id>          what a department did: a yellow leaf out of a ruled book
//   account:<dept>       a department's own matters: a large cream sheet, with a bar of its colour along the top
//   standing:<id>        a paper that waits to be signed, standing out of a folder in the drawer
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
export const directiveStock = (id, w, h) => ({
  w,
  h,
  seed: 'directive' + id,
  base: '#f8f4ea',
  core: '#fffdf6',
  laid: 0.35,
  edges: { all: 'cut' },
  tan: 0.22,
  crumple: 0.12,
  worn: 0.08,
  folds: { h: [0.5] },
  shadow: 1.25,
  turn: 0.7,
  dog: { at: 'tr', size: 50 },
  print: (x, a, b) => {
    x.strokeStyle = 'rgba(38,34,30,.72)';
    for (const [g, l] of [
      [9, 1.9],
      [13.4, 0.7],
    ]) {
      x.lineWidth = l;
      x.strokeRect(g, g, a - 2 * g, b - 2 * g);
    }
  },
});
export const dossierStock = (id, w, h) => {
  const r = dice('dossier' + id);
  return {
    w,
    h,
    seed: 'dossier' + id,
    base: '#e7e9e4',
    core: '#f4f5f0',
    ...(id.startsWith('ear.') ? { dog: { at: 'tr', size: 50 } } : {}),
    laid: 0.2,
    edges: { all: 'cut' },
    tan: 0.3,
    crumple: 0.14,
    fox: 0.06,
    turn: (r() - 0.5) * 0.9,
    shadow: 0.9,
    print: (x, a, b) => {
      x.strokeStyle = 'rgba(168,54,46,.42)';
      x.lineWidth = 0.9;
      x.beginPath();
      x.moveTo(10.4, -4);
      x.lineTo(10.4, b + 4);
      x.stroke();
    },
  };
};
export const recordStock = (id, w, h) => ({
  w,
  h,
  seed: 'record' + id,
  base: '#efdca6',
  core: '#f7ebc6',
  laid: 0.6,
  edges: { all: 'cut', l: 'torn' },
  tan: 0.55,
  crumple: 0.24,
  fox: 0.15,
  turn: -0.5,
  shadow: 0.85,
});
export const accountStock = (id, w, h) => {
  const dept = id.split('.')[0];
  return {
    w,
    h,
    seed: 'account' + dept,
    base: '#f6efdc',
    core: '#fdf8ea',
    laid: 0.5,
    edges: { all: 'cut' },
    tan: 0.34,
    crumple: 0.16,
    fox: 0.08,
    shadow: 1,
    turn: 0.12,
    leaves: 3,
    under: ['#e9dfc4', '#dfe4dc', '#efe4c8'],
    dog: { at: 'tr', size: 50 },
    print: (x, a) => {
      x.fillStyle = colour(dept).paper;
      x.fillRect(-4, -4, a + 8, 13);
      x.fillStyle = colour(dept).dark;
      x.fillRect(-4, 9, a + 8, 1.6);
    },
  };
};
export const standingStock = (id, w, h) => ({
  w,
  h,
  seed: 'standing' + id,
  base: '#fbf5e4',
  core: '#fffaf0',
  edges: { all: 'cut' },
  tan: 0.25,
  crumple: 0.15,
  shadow: 0.55,
  turn: (dice('standing' + id)() - 0.5) * 3,
});
// The day book's ruling, in place of the cash book's: a margin for the month, and a column for pounds on both pages
export const dayRules = (v, { g, mid, w, left }) => {
  const a = left ? g : mid,
    e = left ? mid : w - g;
  v(a + (left ? 66 : 74));
  v(e - (left ? 92 : 84));
  v(e - (left ? 89.4 : 81.4));
};
