// The papers on the right: a rate collector's card for a building, a works' return, a surveyor's sheet for land and
// roads, a return for a place, the builder's price list and estimate, dockets of saved games. And cuttings from the
// paper.
// frame() puts the inspector's or the desk's own html on one of them; the stocks and the small plans are drawn by the
// workers.
import { dice, sheet, canvas, pen, M } from './stock.mjs';
import { cut } from './print.mjs';
import { esc, sterling } from '../words.mjs';
const TAU = Math.PI * 2;

// type: home works plot field road place build games. Everything inside keeps its data-* names, so main.mjs and
// desk.mjs go on as before
export function frame(type, id, html, plan) {
  const body = html.replace(/<svg viewBox="0 0 300 60"[^]*?<\/svg>(<div class="key">[^]*?<\/div>)?/, () => {
    const k = type === 'place' ? 'people' : 'works';
    return `<figure class="plate small" data-paper="plate:${k}.${esc(id)}" data-chart="${k}" tabindex="0" aria-label="Month by month. Left and right arrows read each month."></figure><p class="read" role="status" data-read data-paper="strip:${k}"></p>`;
  });
  return `<div class="card k-${type}" data-paper="card:${type}.${esc(id)}"><button type="button" class="corner" data-do="shut" title="Close (Esc)">Close</button><p class="form" aria-hidden="true">${HEAD[type] || ''}</p>${signed(old(body))}${plan ? `<figure class="plan" data-paper="plan:${esc(plan)}" aria-hidden="true"></figure>` : ''}</div>`;
}
// Our own name, as we write it
export const SIGNATURE =
  '<svg viewBox="0 0 170 44"><path d="M6 31C14 6 27 3 24 21 22 34 12 38 16 27 21 15 34 20 34 27 36 18 43 19 42 27 45 18 52 20 51 27 58 17 66 21 62 28 72 25 74 6 80 5 85 6 72 30 78 31 84 31 88 20 94 22 98 24 89 32 95 32 104 31 106 18 114 21 119 24 110 33 119 32 131 30 139 24 164 20"/><path d="M34 38C70 32 118 35 158 31"/></svg>';
// What binds us is signed for on a line: the name shows faintly as the pen comes near, and is written when it is
// pressed
export const signed = html =>
  html.replace(
    /<button class="go first"([^>]*)>([^<]*)<\/button>/g,
    (_, a, t) =>
      `<button class="signline"${a}><i class="sig" data-paper="strip:sig" aria-hidden="true">${SIGNATURE}</i><span>${t}</span></button>`,
  );
export function signing(e) {
  const b = e.target.closest?.('.signline');
  if (!b || b.dataset.done || b.disabled) return false;
  e.stopImmediatePropagation();
  e.preventDefault();
  if (b.classList.contains('signed')) return true;
  b.classList.add('signed');
  setTimeout(
    () => {
      if (!b.isConnected) return;
      b.dataset.done = 1;
      b.click();
    },
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 60 : 430,
  );
  return true;
}
// Decimal pounds in what the plain sheets say, as they were written then; only in the words, never inside a tag
const old = html =>
  html.replace(
    />([^<]+)</g,
    (_, t) => `>${t.replace(/£(\d[\d,]*\.\d\d)/g, (_, n) => sterling(+n.replace(/,/g, '')))}<`,
  );
export const cuttings = (L, line) => L.map(e => line(e)).join('');
const HEAD = {
  home: 'Rate Book',
  works: 'Return of Works',
  plot: 'Survey of Land',
  field: 'Survey of Land',
  road: 'Survey of Roads',
  place: 'Return of the District',
  build: 'Works Department',
  games: 'Records',
};

const STOCK = {
  home: {
    base: '#f0dfb8',
    edges: { all: 'worn' },
    tan: 0.7,
    crumple: 0.14,
    rag: 0.3,
    fox: 0.2,
    turn: 0.5,
    print: (x, w, h) => {
      x.strokeStyle = 'rgba(176,52,42,.5)';
      x.lineWidth = 0.9;
      for (const y of [34, 36.4]) {
        x.beginPath();
        x.moveTo(-4, y);
        x.lineTo(w + 4, y + 0.6);
        x.stroke();
      }
      hole(x, w / 2, h - 13, 5);
    },
  },
  works: {
    base: '#e6e9df',
    core: '#f0f2ea',
    laid: 1,
    edges: { all: 'cut' },
    tan: 0.4,
    crumple: 0.26,
    fox: 0.2,
    turn: -0.45,
    folds: { h: [0.5] },
    worn: 0.15,
  },
  plot: {
    base: '#eef0e2',
    edges: { all: 'cut' },
    tan: 0.45,
    crumple: 0.2,
    fox: 0.15,
    turn: 0.6,
    print: (x, w, h) => {
      x.lineWidth = 0.5;
      for (let i = 0, y = 6; y < h; y += 7, i++) {
        x.strokeStyle = `rgba(84,130,150,${i % 5 ? 0.17 : 0.36})`;
        x.beginPath();
        x.moveTo(-4, y);
        x.lineTo(w + 4, y);
        x.stroke();
      }
      for (let i = 0, y = 5; y < w; y += 7, i++) {
        x.strokeStyle = `rgba(84,130,150,${i % 5 ? 0.17 : 0.36})`;
        x.beginPath();
        x.moveTo(y, -4);
        x.lineTo(y, h + 4);
        x.stroke();
      }
    },
  },
  place: {
    base: '#f4ebd4',
    laid: 0.7,
    edges: { all: 'cut' },
    tan: 0.5,
    crumple: 0.25,
    fox: 0.3,
    turn: -0.4,
    folds: { h: [0.34, 0.67] },
    worn: 0.2,
  },
  build: {
    base: '#f3e6c8',
    edges: { all: 'cut', t: 'torn' },
    tan: 0.5,
    crumple: 0.3,
    rag: 0.5,
    fox: 0.15,
    turn: 0.45,
    print: (x, w) => {
      for (const a of [0.3, 0.7]) hole(x, w * a, 11, 3.2);
    },
  },
  games: {
    base: '#d9cdb0',
    edges: { all: 'worn' },
    tan: 0.9,
    crumple: 0.35,
    rag: 1,
    fox: 0.4,
    turn: -0.35,
    folds: { v: [0.5] },
    worn: 0.3,
  },
};
STOCK.field = STOCK.road = STOCK.plot;
const hole = (x, X, Y, R) => {
  const g = x.createRadialGradient(X, Y, 0, X, Y, R);
  g.addColorStop(0, '#2c2212');
  g.addColorStop(0.8, '#40331d');
  g.addColorStop(1, 'rgba(70,54,30,0)');
  x.fillStyle = g;
  x.beginPath();
  x.arc(X, Y, R, 0, TAU);
  x.fill();
  x.strokeStyle = 'rgba(255,250,232,.6)';
  x.lineWidth = 0.8;
  x.beginPath();
  x.arc(X + 0.4, Y + 0.5, R, 0.2, 1.7);
  x.stroke();
};
export const cardStock = (id, w, h) => {
  const type = id.split('.')[0],
    r = dice('card' + id),
    o = STOCK[type] || STOCK.home;
  return {
    w,
    h,
    seed: id,
    ...o,
    turn: (o.turn || 0) * (0.6 + r() * 0.7) * (r() < 0.3 ? -1 : 1),
    dog: { at: 'tr', size: 50 },
  };
};
// A cutting from the paper: thin grey stock, cut with office scissors, brown sooner than it ought to be
const BACK =
  "WANTED a strong lad for the yard apply before noon to the foreman SALE by auction of live and dead stock at the Bell inn on Thursday next two useful cart horses seven milch cows a quantity of hay The tea meeting was well attended and thanks were given COALS best house delivered cartage extra TO LET a cottage with garden rent moderate LOST between the bridge and the church a lady's glove".split(
    ' ',
  );
export const cuttingStock = (id, w, h) => {
  const r = dice('cutting' + id);
  return {
    w,
    h,
    seed: 'cutting' + id,
    base: '#ded6c0',
    core: '#e8e0cb',
    edges: { all: 'snipped' },
    tan: 0.8 + r() * 0.5,
    crumple: 0.22 + r() * 0.25,
    rag: 0.9,
    tooth: 2.4,
    fox: 0.1,
    turn: (r() - 0.5) * 2.6,
    shadow: 0.7,
    folds: r() < 0.4 && h > 60 ? { h: [0.4 + r() * 0.2] } : {},
    worn: 0.2,
    print: (x, a, b) => {
      // The other side of the leaf shows through, the wrong way round; and the rules between the columns, one of them
      // half cut away
      x.save();
      x.translate(a, 0);
      x.scale(-1, 1);
      x.font = '10.5px "Old Standard"';
      x.fillStyle = 'rgba(58,48,34,.105)';
      let k = (r() * BACK.length) | 0;
      for (let y = 6 + r() * 6; y < b + 6; y += 12.2) {
        let u = 11;
        while (u < a - 12) {
          const q = BACK[k++ % BACK.length];
          x.fillText(q, u, y);
          u += x.measureText(q).width + 3.4;
        }
      }
      x.restore();
      const lean = (r() - 0.5) * 5,
        side = r() < 0.5 ? 5 : a - 5;
      x.strokeStyle = 'rgba(44,34,22,.62)';
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(side, -4);
      x.lineTo(side + lean * 0.5, b + 4);
      x.stroke();
      x.beginPath();
      x.moveTo(a - side + lean, -4);
      x.lineTo(a - side - lean, b + 4);
      x.stroke();
      if (r() < 0.6) {
        const y = b - 5 + r() * 2;
        x.beginPath();
        x.moveTo(a * 0.36, y);
        x.lineTo(a * 0.64, y + 0.4);
        x.stroke();
      }
    },
  };
};
// What only concerns the office comes on a slip in the clerk's hand, torn off a pad
// ~1.24 at the end of its name: it is written on larger by so much, and ruled for that
const ruled = id => +(id.match(/~([\d.]+)$/)?.[1] ?? 1);
export const memoStock = (id, w, h) => {
  const r = dice('memo' + id),
    k = ruled(id);
  return {
    w,
    h,
    seed: 'memo' + id,
    base: ['#d9e0dc', '#efdcae'][r() < 0.6 ? 0 : 1],
    core: '#f3efe2',
    laid: 0.8,
    edges: { all: 'cut', t: 'torn' },
    tan: 0.3 + r() * 0.2,
    crumple: 0.2 + r() * 0.2,
    turn: (r() - 0.5) * 3,
    shadow: 0.8,
    print: (x, a, b) => {
      x.strokeStyle = 'rgba(74,104,150,.3)';
      x.lineWidth = 0.7;
      for (let y = 27 * k; y < b - 4; y += 19 * k) {
        x.beginPath();
        x.moveTo(-4, y);
        x.lineTo(a + 4, y + 0.5);
        x.stroke();
      }
    },
  };
};
export const telegramStock = (id, w, h) => ({
  w,
  h,
  seed: 'wire' + id,
  base: '#ecd9a4',
  edges: { all: 'cut', r: 'torn' },
  tan: 0.5,
  crumple: 0.3,
  rag: 0.3,
  turn: -0.6,
  shadow: 0.9,
});
// An envelope, from behind the letter it brought
export const envelopeStock = (id, w, h) => {
  const r = dice('env' + id),
    base = ['#efe3c6', '#e6dcc2', '#dfe3dc', '#ead8b4', '#f3ead6'][(r() * 5) | 0];
  return {
    w,
    h,
    seed: 'env' + id,
    base,
    edges: { all: 'worn' },
    tan: 0.7,
    crumple: 0.3,
    fox: 0.2,
    turn: (r() - 0.5) * 1.6,
    shadow: 0.8,
    print: (x, a, b) => {
      x.strokeStyle = 'rgba(110,80,40,.25)';
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(2, 1);
      x.lineTo(a * 0.5, b * 0.56);
      x.lineTo(a - 2, 1);
      x.stroke();
      penny(x, a - 40, 10, r);
    },
  };
};
// A penny stamp, with the postmark over its corner
function penny(x, X, Y, r) {
  x.save();
  x.translate(X, Y);
  x.rotate((r() - 0.5) * 0.08);
  const w = 26,
    h = 31;
  x.fillStyle = '#f2e6cf';
  x.beginPath();
  x.rect(-1.6, -1.6, w + 3.2, h + 3.2);
  x.fill();
  for (let i = 0; i < 9; i++)
    for (const [a, b] of [
      [i * 3.4, -1.8],
      [i * 3.4, h + 1.8],
    ]) {
      x.fillStyle = 'rgba(120,96,58,.55)';
      x.beginPath();
      x.arc(a, b, 0.9, 0, TAU);
      x.fill();
    }
  x.fillStyle = '#a83a2c';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(255,232,206,.8)';
  x.lineWidth = 0.7;
  x.strokeRect(1.6, 1.6, w - 3.2, h - 3.2);
  x.beginPath();
  x.ellipse(w / 2, h * 0.43, 8, 9.4, 0, 0, TAU);
  x.stroke();
  for (let i = 0; i < 9; i++) {
    x.beginPath();
    x.moveTo(w / 2 - 6, h * 0.2 + i * 1.7);
    x.lineTo(w / 2 + 6, h * 0.2 + i * 1.7);
    x.globalAlpha = 0.5;
    x.stroke();
  }
  x.globalAlpha = 1;
  x.fillStyle = '#f6dfc6';
  x.font = '700 6px "Old Standard"';
  x.textAlign = 'center';
  x.fillText('1d', w / 2, h - 3.4);
  x.strokeStyle = 'rgba(30,24,24,.7)';
  x.lineWidth = 1.1;
  x.beginPath();
  x.arc(-4, h * 0.6, 13, 0, TAU);
  x.stroke();
  x.beginPath();
  x.arc(-4, h * 0.6, 8.6, 0, TAU);
  x.lineWidth = 0.6;
  x.stroke();
  for (let i = 0; i < 4; i++) {
    x.beginPath();
    x.moveTo(-19 - r() * 4, h * 0.36 + i * 5);
    x.lineTo(-52, h * 0.3 + i * 5 + r() * 2);
    x.stroke();
  }
  x.restore();
}

// A surveyor's plan of a plot and what lies round it, inked on tracing linen. facts: { poly, near: [polys], street:
// [flags], kit: poly of what would stand there }, in metres
export function planStock(facts, w, h, d) {
  const o = {
    w,
    h,
    seed: 'plan' + JSON.stringify(facts.poly?.[0] || 0),
    base: '#d3dfe0',
    core: '#e4ecea',
    edges: { all: 'cut' },
    tan: 0.25,
    crumple: 0.35,
    tooth: 2,
    turn: -0.7,
    shadow: 0.5,
    folds: { v: [0.5] },
    worn: 0.1,
    print: (x, a, b, r) => {
      const P = facts.poly || [];
      if (!P.length) return;
      const X = P.map(p => p[0]),
        Y = P.map(p => p[1]),
        x0 = Math.min(...X),
        x1 = Math.max(...X),
        y0 = Math.min(...Y),
        y1 = Math.max(...Y),
        k = Math.min((a - 90) / (x1 - x0), (b - 58) / (y1 - y0)),
        at = ([u, v]) => [a / 2 + (u - (x0 + x1) / 2) * k, b / 2 - 4 - (v - (y0 + y1) / 2) * k],
        line = (L, col, wide, close = true) => {
          x.strokeStyle = col;
          const Q = L.map(at);
          for (let i = 0; i < Q.length - (close ? 0 : 1); i++) cut(x, Q[i], Q[(i + 1) % Q.length], r, wide);
        },
        fill = (L, c) => {
          x.fillStyle = c;
          x.beginPath();
          L.map(at).forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q)));
          x.closePath();
          x.fill();
        };
      x.save();
      x.beginPath();
      x.rect(7, 7, a - 14, b - 14);
      x.clip();
      for (const n of facts.near || []) line(n, 'rgba(48,66,84,.5)', 0.6);
      fill(P, 'rgba(206,120,104,.26)');
      line(P, 'rgba(150,40,30,.9)', 1.5);
      if (facts.kit) {
        fill(facts.kit, 'rgba(70,92,120,.4)');
        line(facts.kit, 'rgba(24,34,52,.95)', 1.1);
      }
      // The two sides on the street and beside it, measured
      x.fillStyle = 'rgba(30,34,44,.9)';
      x.font = 'italic 12px "Old Standard"';
      x.textAlign = 'center';
      const L = P.map((p, i) => [Math.hypot(P[(i + 1) % P.length][0] - p[0], P[(i + 1) % P.length][1] - p[1]), i])
        .sort((p, q) => q[0] - p[0])
        .slice(0, 2);
      for (const [m, i] of L) {
        const [p, q] = [at(P[i]), at(P[(i + 1) % P.length])],
          t = Math.atan2(q[1] - p[1], q[0] - p[0]),
          c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
          n = [-(q[1] - p[1]), q[0] - p[0]],
          l = Math.hypot(...n) || 1,
          s = (c[0] - a / 2) * n[0] + (c[1] - b / 2) * n[1] > 0 ? 1 : -1;
        x.save();
        x.translate(c[0] + (n[0] / l) * 11 * s, c[1] + (n[1] / l) * 11 * s);
        x.rotate(Math.abs(t) > Math.PI / 2 ? t + Math.PI : t);
        x.fillText(`${m.toFixed(1)} m`, 0, 4);
        x.restore();
      }
      x.restore();
      x.strokeStyle = 'rgba(30,38,52,.75)';
      x.lineWidth = 0.8;
      x.strokeRect(7, 7, a - 14, b - 14);
      const nx = a - 24,
        ny = 32;
      x.strokeStyle = x.fillStyle = 'rgba(30,38,52,.9)';
      cut(x, [nx, ny + 12], [nx, ny - 12], r, 0.8);
      x.beginPath();
      x.moveTo(nx, ny - 15);
      x.lineTo(nx - 3.4, ny - 6);
      x.lineTo(nx, ny - 8);
      x.lineTo(nx + 3.4, ny - 6);
      x.fill();
      const m = 10 * k > 26 ? 10 : 20;
      cut(x, [16, b - 16], [16 + m * k, b - 16], r, 1);
      for (const u of [0, 0.5, 1]) cut(x, [16 + m * k * u, b - 19], [16 + m * k * u, b - 13], r, 0.8);
      x.font = '10.5px "Old Standard"';
      x.textAlign = 'left';
      x.fillText(`${m} m`, 20 + m * k, b - 12.6);
    },
  };
  return sheet(o, d);
}
export const blank = (w, h, d, m) => {
  const c = canvas((w + 2 * m) * d, (h + 2 * m) * d);
  pen(c);
  return { under: c };
};
export { M };
// The contract, by who drew it up: a printed form, a solicitor's engrossing, a farmer's ruled sheet, or our own form
export const contractStock = (id, w, h, d, facts = {}) => {
  const [kind, no] = id.split('.'),
    seed = 'contract' + no,
    r = dice(seed),
    g = 30 * (facts.fit || 1),
    dog = facts.dog === false ? null : { at: 'tr', size: 50 },
    turn = (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.35),
    frame = (x, a, b, o, col, l) => {
      x.strokeStyle = col;
      x.lineWidth = l;
      x.strokeRect(o, o, a - o * 2, b - o * 2);
    };
  if (kind === 'engrossed')
    return {
      w,
      h,
      seed,
      dog,
      turn,
      leaves: 2,
      under: ['#f2ead2'],
      base: '#f3ecd8',
      core: '#faf4e4',
      edges: { all: 'cut' },
      laid: 0.4,
      tan: 0.5,
      crumple: 0.2,
      fox: 0.3,
      folds: { h: [0.5] },
      worn: 0.1,
      print: (x, a, b) => {
        x.strokeStyle = 'rgba(170,48,40,.62)';
        for (const u of [34, 36.6, a - 22]) {
          x.lineWidth = 0.9;
          x.beginPath();
          x.moveTo(u, -4);
          x.lineTo(u + 0.4, b + 4);
          x.stroke();
        }
        x.lineCap = 'butt';
        for (const [col, l] of [
          ['rgba(60,16,14,.35)', 7],
          ['#c0776c', 5.4],
          ['#dba095', 1.4],
        ]) {
          x.strokeStyle = col;
          x.lineWidth = l;
          x.beginPath();
          x.moveTo(17, -2);
          x.quadraticCurveTo(15, b * 0.3, 18, b * 0.55);
          x.lineTo(16, b + 2);
          x.stroke();
        }
      },
    };
  if (kind === 'farmer')
    return {
      w,
      h,
      seed,
      dog,
      turn,
      base: '#ece2c6',
      edges: { all: 'worn', l: 'torn' },
      tan: 1,
      crumple: 0.6,
      rag: 0.5,
      fox: 0.5,
      nicks: 3,
      folds: { h: [0.5], v: [0.5] },
      worn: 0.3,
      print: (x, a, b) => {
        x.strokeStyle = 'rgba(74,104,150,.4)';
        x.lineWidth = 0.8;
        for (let y = 22 + g; y < b - 5; y += g) {
          x.beginPath();
          x.moveTo(-4, y);
          x.lineTo(a + 4, y + 0.8);
          x.stroke();
        }
      },
    };
  if (kind === 'ours')
    return {
      w,
      h,
      seed,
      dog,
      turn,
      leaves: 2,
      under: ['#e9dfc6'],
      base: '#dbe3de',
      core: '#eef0ea',
      laid: 1.2,
      edges: { all: 'cut' },
      tan: 0.5,
      crumple: 0.24,
      fox: 0.25,
      tone: 0.25,
      worn: 0.1,
      print: (x, a, b, r) => {
        x.strokeStyle = 'rgba(168,54,46,.42)';
        x.lineWidth = 0.8;
        for (const u of [30, 32.6]) {
          x.beginPath();
          x.moveTo(u, -4);
          x.lineTo(u + 0.4, b + 4);
          x.stroke();
        }
      },
    };
  return {
    w,
    h,
    seed,
    dog,
    turn,
    leaves: 2,
    under: ['#e6dcc0'],
    base: '#f1e8d0',
    core: '#f8f1df',
    edges: { all: 'cut' },
    laid: 0.8,
    tan: 0.6,
    crumple: 0.24,
    fox: 0.3,
    folds: { h: [0.5] },
    worn: 0.1,
    print: (x, a, b) => {
      frame(x, a, b, 11, 'rgba(40,32,24,.8)', 1.8);
      frame(x, a, b, 14.6, 'rgba(40,32,24,.6)', 0.6);
      for (const [X, Y, u, v] of [
        [11, 11, 1, 1],
        [a - 11, 11, -1, 1],
        [11, b - 11, 1, -1],
        [a - 11, b - 11, -1, -1],
      ]) {
        x.save();
        x.translate(X, Y);
        x.scale(u, v);
        x.lineWidth = 0.8;
        x.strokeStyle = 'rgba(40,32,24,.75)';
        x.beginPath();
        x.moveTo(4, 20);
        x.bezierCurveTo(4, 9, 9, 4, 20, 4);
        x.moveTo(8, 16);
        x.arc(11, 12, 3.4, 2.4, 7.4);
        x.stroke();
        x.restore();
      }
    },
  };
};
// A card from the office's index of everybody we deal with
export const indexStock = (id, w, h) => {
  const r = dice('index' + id),
    k = ruled(id);
  return {
    w,
    h,
    seed: 'index' + id,
    base: '#eddcae',
    edges: { all: 'worn' },
    tan: 0.6,
    crumple: 0.12,
    rag: 0.4,
    fox: 0.2,
    turn: 0.5 + r() * 0.5,
    shadow: 0.9,
    print: (x, a, b) => {
      x.strokeStyle = 'rgba(176,52,42,.6)';
      x.lineWidth = 0.9;
      x.beginPath();
      x.moveTo(-4, 30 * k);
      x.lineTo(a + 4, 30 * k + 0.5);
      x.stroke();
      x.strokeStyle = 'rgba(70,104,150,.3)';
      x.lineWidth = 0.7;
      for (let y = 49 * k; y < b - 3; y += 19 * k) {
        x.beginPath();
        x.moveTo(-4, y);
        x.lineTo(a + 4, y + 0.4);
        x.stroke();
      }
    },
  };
};
