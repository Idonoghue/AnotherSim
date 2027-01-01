// Saved games: bundles of papers tied with red tape, each with a docket on its outer leaf; a slip to lay the present
// one by; and the keys on a printed notice. What index.html had keeps its data-* names, so desk.mjs goes on as before
import { esc, when } from '../words.mjs';
import { signed } from './cards.mjs';
import { dice, tiles, M } from './stock.mjs';
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const laid = at => {
  const d = new Date(at),
    now = new Date(),
    days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
  return days <= 0 ? 'saved today' : days === 1 ? 'saved yesterday' : `saved ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const KEYS = [
  ['Move', 'Drag, or W A S D'],
  ['Nearer, further', 'Wheel, or + and −'],
  ['Turn and tilt', 'Right drag, or Q E and R F'],
  ['North to the top', 'N'],
  ['Map', 'M'],
  ['Pause', 'Space'],
  ['Play, faster', '1, 2'],
  ['Build, goods, letters', 'B, G, O'],
  ['Cabinet, next to sign', 'C, P'],
  ['Newspaper, older and newer', 'J, arrows'],
  ['Close', 'Esc'],
];
export function records(desk) {
  const L = desk.saves,
    sure = desk.sure;
  return `<div class="records"><section class="bundles" aria-label="Saved games">${!L ? '' : L.length ? L.map((s, i) => `<button type="button" class="bundle${sure === s.name ? ' sure' : ''}" data-load="${esc(s.name)}" data-paper="bundle:${i}.${esc(s.name).replace(/[^\w]/g, '')}" style="--i:${i}"><b>${esc(s.name)}</b>${sure === s.name ? '<span>Press again to open. Anything not saved is lost.</span>' : `<span>${s.t != null ? when(s.t) : ''}</span><small>${laid(s.at)}</small>`}</button>`).join('') : '<p class="none" data-paper="memo:nogames">None.</p>'}</section>
    <section class="layby" data-paper="index:layby" aria-label="Save"><button type="button" class="corner" data-do="shut" title="Close (Esc)" hidden>Close</button><h2>Save</h2><form data-form="save"><label>As <input type="text" name="name" data-keep="name" maxlength="60" autocomplete="off" aria-label="Name" value="${esc(desk.game.saveName || `Marrable, ${when(desk.w.t)}`)}"></label>${signed('<button class="go first">Save</button>')}</form>${desk.note ? `<p class="note" role="status">${esc(desk.note)}</p>` : ''}</section>
    <section class="office keys" data-paper="office:keys.fold" aria-label="Keys"><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button><h2>Keys</h2><dl>${KEYS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><h2>Begin again</h2><p>${sure === ' fresh' ? 'Anything not saved is lost.' : 'From March 1904.'}</p><button type="button" class="do" data-press="fresh">${sure === ' fresh' ? 'Yes, begin again' : 'New game'}</button></section></div>`;
}
// A bundle: some leaves folded long, not quite square to one another, and tape both ways with a bow
export const bundleStock = (id, w, h) => {
  const seed = 'bundle' + id.replace(/^\d+\./, ''),
    r = dice(seed),
    base = ['#e9dcbd', '#e2d6ba', '#dfe1d6', '#ecdcb2', '#efe5cb'][(r() * 5) | 0];
  return {
    w,
    h,
    seed,
    base,
    leaves: 5 + ((r() * 3) | 0),
    under: ['#efe6cf', '#d9ceb0', '#e4e4d8', '#e8d9b4'],
    edges: { all: 'worn' },
    tan: 1,
    crumple: 0.45,
    rag: 0.5,
    fox: 0.4,
    turn: (r() - 0.5) * 2.4,
    shadow: 1,
    folds: { h: [0.5] },
    worn: 0.35,
    print: (x, a, b) => {
      const tape = (p, q, wide) => {
        const n = Math.hypot(q[0] - p[0], q[1] - p[1]),
          t = Math.atan2(q[1] - p[1], q[0] - p[0]);
        x.save();
        x.translate(...p);
        x.rotate(t);
        x.fillStyle = 'rgba(40,14,8,.4)';
        x.fillRect(0, -wide / 2 + 1.6, n, wide);
        const g = x.createLinearGradient(0, -wide / 2, 0, wide / 2);
        g.addColorStop(0, '#8d3a33');
        g.addColorStop(0.3, '#b2564c');
        g.addColorStop(1, '#762b26');
        x.fillStyle = g;
        x.fillRect(0, -wide / 2, n, wide);
        x.strokeStyle = 'rgba(50,10,8,.4)';
        x.lineWidth = 0.5;
        for (let u = 0; u < n; u += 2.1) {
          x.beginPath();
          x.moveTo(u, -wide / 2);
          x.lineTo(u + 0.8, wide / 2);
          x.stroke();
        }
        x.restore();
      };
      const u = a * (0.86 + r() * 0.04),
        v = b * (0.53 + (r() - 0.5) * 0.04);
      tape([-3, v + (r() - 0.5) * 3], [a + 3, v + (r() - 0.5) * 3], 5.4);
      tape([u, -3], [u + (r() - 0.5) * 4, b + 3], 5.4);
      for (const s of [-1, 1]) {
        x.save();
        x.translate(u, v);
        x.rotate(s * 0.35 + (r() - 0.5) * 0.3);
        x.scale(s, 1);
        for (const [c, l, o] of [
          ['rgba(40,14,8,.45)', 5, 1.6],
          ['#8d3a33', 4.6, 0],
          ['#b2564c', 2, -0.6],
        ]) {
          x.strokeStyle = c;
          x.lineWidth = l;
          x.beginPath();
          x.moveTo(0, o);
          x.bezierCurveTo(9, -13 + o, 24, -9 + o, 20, 1 + o);
          x.bezierCurveTo(17, 8 + o, 8, 5 + o, 0, o);
          x.stroke();
          x.beginPath();
          x.moveTo(0, o);
          x.quadraticCurveTo(8, 9 + o, 15, 15 + o);
          x.stroke();
        }
        x.restore();
      }
      x.fillStyle = '#7d302a';
      x.beginPath();
      x.ellipse(u, v, 4.4, 3.8, 0.2, 0, 7);
      x.fill();
    },
  };
};
