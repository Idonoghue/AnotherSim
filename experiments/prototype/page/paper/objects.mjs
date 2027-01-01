// Things that stand on the desk: the oak rail and its drawers, the telegraph that sets the pace, the calendar, the bank
// book, the almanac wheel, the sundial, the compass.
// Each is drawn once by a worker for its size and state, like a sheet of paper; what is written on them goes through
// the inkwell too. Light comes over the left shoulder, as on the papers and in the picture.
import { dice, canvas, tiles, pen, M } from './stock.mjs';
import { stamp, setDown } from './print.mjs';
import { rack } from './furniture.mjs';
const TAU = Math.PI * 2,
  begin = (w, h, d) => {
    const c = canvas((w + 2 * M) * d, (h + 2 * M) * d),
      x = pen(c);
    x.scale(d, d);
    x.translate(M, M);
    return [c, x];
  };
const pat = (x, tile, sx, sy, r) => {
  const p = x.createPattern(tile, 'repeat');
  p.setTransform(new DOMMatrix().translateSelf(r() * 500, r() * 500).scaleSelf(sx, sy));
  return p;
};
const lay = (x, f, d, L) => {
  x.save();
  for (const [b, ox, oy, a] of L) {
    x.shadowColor = `rgba(12,7,2,${a})`;
    x.shadowBlur = b * d;
    x.shadowOffsetX = ox * d;
    x.shadowOffsetY = oy * d;
    f();
    x.fill();
  }
  x.restore();
};

// ---- Oak: long grain, darker bands, pores, and varnish ----
export function oak(x, X, Y, W, H, r, d, { tone = 0, along = true } = {}) {
  const t = tiles();
  x.save();
  x.beginPath();
  x.rect(X, Y, W, H);
  x.clip();
  const g = x.createLinearGradient(X, Y, X, Y + H),
    c = [
      ['#7a5230', '#5e3c21'],
      ['#6b4627', '#4f311a'],
      ['#8a6038', '#6d4727'],
    ][tone];
  g.addColorStop(0, c[0]);
  g.addColorStop(1, c[1]);
  x.fillStyle = g;
  x.fillRect(X, Y, W, H);
  x.globalCompositeOperation = 'multiply';
  for (const [sx, sy, a] of [
    [7, 0.34, 1],
    [3.2, 0.16, 0.9],
    [1.4, 0.1, 0.6],
  ]) {
    x.globalAlpha = a;
    x.fillStyle = pat(x, t.tone, along ? sx : sy, along ? sy : sx, r);
    x.fillRect(X, Y, W, H);
    x.fillRect(X, Y, W, H);
  }
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-over';
  const n = (along ? W * H : W * H) / 130;
  for (let i = 0; i < n; i++) {
    const a = X + r() * W,
      b = Y + r() * H,
      l = 5 + r() * r() * 60,
      k = (r() - 0.5) * 1.4;
    x.strokeStyle = r() < 0.72 ? `rgba(38,20,6,${0.08 + r() * 0.22})` : `rgba(214,166,104,${0.05 + r() * 0.13})`;
    x.lineWidth = 0.4 + r() * 0.6;
    x.beginPath();
    if (along) {
      x.moveTo(a, b);
      x.quadraticCurveTo(a + l / 2, b + k, a + l, b + k * 0.4);
    } else {
      x.moveTo(a, b);
      x.quadraticCurveTo(a + k, b + l / 2, a + k * 0.4, b + l);
    }
    x.stroke();
  }
  x.restore();
}
// ---- Brass: rubbed bright where hands go, dark in the corners ----
function brass(x, a, b, A, B, k = 1) {
  const g = x.createLinearGradient(a, b, A, B);
  for (const [s, c] of [
    [0, '#cbb076'],
    [0.18, '#a07c3e'],
    [0.38, '#c6a868'],
    [0.55, '#86652f'],
    [0.78, '#a27e42'],
    [1, '#4d3714'],
  ])
    g.addColorStop(s, c);
  return g;
}
const screw = (x, X, Y, R, a) => {
  const g = x.createRadialGradient(X - R * 0.4, Y - R * 0.4, 0, X, Y, R);
  g.addColorStop(0, '#fbeab8');
  g.addColorStop(0.7, '#b88b3c');
  g.addColorStop(1, '#5c3f14');
  x.fillStyle = g;
  x.beginPath();
  x.arc(X, Y, R, 0, TAU);
  x.fill();
  x.strokeStyle = 'rgba(50,30,6,.85)';
  x.lineWidth = Math.max(0.6, R * 0.3);
  x.beginPath();
  x.moveTo(X - Math.cos(a) * R * 0.8, Y - Math.sin(a) * R * 0.8);
  x.lineTo(X + Math.cos(a) * R * 0.8, Y + Math.sin(a) * R * 0.8);
  x.stroke();
};
const scuff = (x, W, H, r, n, c = '255,244,206') => {
  for (let i = 0; i < n; i++) {
    const a = r() * W,
      b = r() * H,
      l = 1 + r() * 8,
      t = r() * TAU;
    x.strokeStyle = `rgba(${r() < 0.5 ? c : '60,36,8'},${0.06 + r() * 0.16})`;
    x.lineWidth = 0.3 + r() * 0.4;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l);
    x.stroke();
  }
};
// A card: small stock for labels and dials
function card(x, path, r, base = '#f1e6ca', dark = 1) {
  const t = tiles();
  x.save();
  path();
  x.clip();
  x.fillStyle = base;
  x.fillRect(-400, -200, 3000, 600);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = pat(x, t.tone, 0.7, 0.7, r);
  x.fillRect(-400, -200, 3000, 600);
  x.fillStyle = pat(x, t.tooth, 0.7, 0.7, r);
  x.fillRect(-400, -200, 3000, 600);
  x.fillRect(-400, -200, 3000, 600);
  x.lineWidth = 7;
  x.strokeStyle = `rgba(120,78,30,${0.12 * dark})`;
  path();
  x.stroke();
  x.lineWidth = 2.4;
  x.strokeStyle = `rgba(110,70,26,${0.2 * dark})`;
  path();
  x.stroke();
  x.restore();
}

// The ways a button is made, each with its own cut and stock. m: the room round it
const perforated = (x, w, h, r, R = 1.5, step = 5) => {
  const nx = Math.round(w / step),
    ny = Math.round(h / step),
    bite = (X, Y, a) => x.arc(X, Y, R * (0.85 + r() * 0.3), a, a + Math.PI, true);
  x.beginPath();
  x.moveTo(0, 0);
  for (let i = 0; i < nx; i++) bite(((i + 0.5) * w) / nx, 0, Math.PI);
  x.lineTo(w, 0);
  for (let i = 0; i < ny; i++) bite(w, ((i + 0.5) * h) / ny, -Math.PI / 2);
  x.lineTo(w, h);
  for (let i = nx - 1; i >= 0; i--) bite(((i + 0.5) * w) / nx, h, 0);
  x.lineTo(0, h);
  for (let i = ny - 1; i >= 0; i--) bite(0, ((i + 0.5) * h) / ny, Math.PI / 2);
  x.closePath();
};
export const small = (w, h, d, m) => {
  const c = canvas((w + 2 * m) * d, (h + 2 * m) * d),
    x = pen(c);
  x.scale(d, d);
  x.translate(m, m);
  return [c, x];
};
const wob = (r, a) => (r() - 0.5) * a;
export function button(id, w, h, d, m) {
  const [how, seed] = id.split('.'),
    [c, x] = small(w, h, d, m),
    r = dice('button' + id),
    t = tiles();
  x.translate(w / 2, h / 2);
  x.rotate(wob(r, 0.026));
  x.translate(-w / 2, -h / 2);
  let path;
  if (how === 'coupon') {
    const a = Array.from({ length: 9 }, () => wob(r, 0.9));
    const R = dice(id + 'p');
    path = () => {
      const q = dice(id + 'p');
      perforated(x, w, h, q, 1.35, 4.6);
    };
  } else if (how === 'label')
    path = () => {
      const q = dice(id + 'p');
      perforated(x, w, h, q, 1.9, 5.6);
    };
  else {
    const e = [wob(r, 1.2), wob(r, 1.2), wob(r, 1.2), wob(r, 1.2)],
      k = Math.min(9, h * 0.3);
    path = () => {
      x.beginPath();
      x.moveTo(k, e[0] * 0.4);
      x.lineTo(w * 0.5, e[1] * 0.5);
      x.lineTo(w - 1, e[1] * 0.4);
      x.lineTo(w + e[2] * 0.3, h * 0.5);
      x.lineTo(w - 1.4, h + e[2] * 0.4);
      x.lineTo(k, h + e[3] * 0.4);
      x.lineTo(0, h - k);
      x.lineTo(0, k);
      x.closePath();
    };
  }
  lay(
    x,
    () => {
      path();
      x.fillStyle = '#6d5a38';
    },
    d,
    [
      [2.2, 0.6, 1.1, 0.5],
      [6, 2, 2.6, 0.3],
    ],
  );
  card(x, path, r, how === 'label' ? '#8f3128' : how === 'tag' ? '#ddbf86' : '#f3e8cb', how === 'label' ? 0.5 : 1.1);
  if (how === 'label') {
    // gummed paper printed in red: thin and speckled where the block was starved of ink
    x.save();
    path();
    x.clip();
    x.globalCompositeOperation = 'screen';
    for (let i = 0; i < (w * h) / 26; i++) {
      x.fillStyle = `rgba(255,214,186,${0.05 + r() * 0.2})`;
      x.fillRect(r() * w, r() * h, 0.5 + r() * 1.1, 0.5 + r() * 0.7);
    }
    x.globalCompositeOperation = 'source-over';
    x.lineWidth = 2.6;
    x.strokeStyle = '#eadbb8';
    path();
    x.stroke();
    x.restore();
  }
  if (how === 'tag') {
    const y = h / 2,
      X = 10;
    if (h > 26) {
      const g = x.createRadialGradient(X, y, 1, X, y, 5.4);
      g.addColorStop(0, '#3a2a14');
      g.addColorStop(0.44, '#4a3518');
      g.addColorStop(0.5, '#a8552f');
      g.addColorStop(0.9, '#8d4425');
      g.addColorStop(1, 'rgba(90,40,16,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(X, y, 5.4, 0, TAU);
      x.fill();
      x.strokeStyle = '#d9cba6';
      x.lineWidth = 1.5;
      x.lineCap = 'round';
      x.shadowColor = 'rgba(30,16,2,.5)';
      x.shadowBlur = 2 * d;
      x.shadowOffsetY = 1.2 * d;
      x.beginPath();
      x.moveTo(X, y);
      x.bezierCurveTo(X - 6, y - 5, X - 9, y - 1 + wob(r, 5), X - m - 4, y + wob(r, 9));
      x.moveTo(X, y);
      x.bezierCurveTo(X - 5, y + 5, X - 10, y + 5, X - m - 4, y + 6 + wob(r, 6));
      x.stroke();
      x.shadowColor = 'transparent';
    }
  }
  // Handled: a thumb's grey at one corner, a soft crease
  const g = x.createRadialGradient(w * 0.85, h, 0, w * 0.85, h, 18);
  g.addColorStop(0, 'rgba(70,46,20,.14)');
  g.addColorStop(1, 'rgba(70,46,20,0)');
  x.save();
  path();
  x.clip();
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  const X = w * (0.2 + r() * 0.6);
  x.strokeStyle = 'rgba(255,252,236,.35)';
  x.lineWidth = 0.8;
  x.beginPath();
  x.moveTo(X, 0);
  x.lineTo(X + wob(r, 8), h);
  x.stroke();
  x.strokeStyle = 'rgba(80,52,20,.12)';
  x.beginPath();
  x.moveTo(X + 1, 0);
  x.lineTo(X + 1 + wob(r, 8), h);
  x.stroke();
  x.restore();
  return { under: c };
}

export const OBJECTS = {
  rack,
  // The edge of the desk, right across the window
  rail(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('rail');
    x.save();
    x.shadowColor = 'rgba(10,6,2,.55)';
    x.shadowBlur = 16 * d;
    x.shadowOffsetY = -3 * d;
    x.fillStyle = '#3b2413';
    x.fillRect(-M, 3, w + 2 * M, h + M);
    x.restore();
    oak(x, -M, 0, w + 2 * M, 9, r, d, { tone: 2 });
    oak(x, -M, 9, w + 2 * M, h, r, d, { tone: 1 });
    // A rounded lip that takes the light, the hollow under it, and a bead
    const g = x.createLinearGradient(0, 0, 0, 16);
    for (const [s, a] of [
      [0, 'rgba(255,226,170,.55)'],
      [0.14, 'rgba(255,226,170,.2)'],
      [0.42, 'rgba(30,14,4,.1)'],
      [0.58, 'rgba(20,10,2,.62)'],
      [0.72, 'rgba(20,10,2,.4)'],
      [0.86, 'rgba(255,214,150,.16)'],
      [1, 'rgba(20,10,2,0)'],
    ])
      g.addColorStop(s, a);
    x.fillStyle = g;
    x.fillRect(-M, 0, w + 2 * M, 16);
    const b = x.createLinearGradient(0, h - 20, 0, h);
    b.addColorStop(0, 'rgba(16,8,2,0)');
    b.addColorStop(1, 'rgba(16,8,2,.55)');
    x.fillStyle = b;
    x.fillRect(-M, h - 20, w + 2 * M, 20);
    scuff(x, w, h, r, w / 14, '255,220,164');
    return { under: c };
  },
  // A drawer with its card in a brass holder; open, it stands out from the rail and shows what is in it
  drawer(id, w, h, d) {
    const [name, open] = id.split('.'),
      [c, x] = begin(w, h, d),
      r = dice('drawer' + name),
      o = open ? 6 : 0,
      t = 4 + o,
      H = h - 7;
    x.fillStyle = 'rgba(14,7,2,.86)';
    x.fillRect(1, 2, w - 2, H + 3);
    if (open) {
      for (let i = 0; i < 4; i++) {
        x.fillStyle = ['#e9dcbc', '#cfd6cc', '#f0e4c6', '#dccaa0'][i];
        x.fillRect(8 + r() * 4, 3.4 + i * 1.25, w - 20 - r() * 8, 1.6);
      }
    }
    x.save();
    lay(
      x,
      () => {
        x.beginPath();
        x.rect(3, t, w - 6, H - 4);
        x.fillStyle = '#4a2d17';
      },
      d,
      open ? [[9, 2, 6, 0.7]] : [[2.5, 0.6, 1.2, 0.6]],
    );
    oak(x, 3, t, w - 6, H - 4, r, d, { tone: open ? 2 : 0 });
    x.strokeStyle = 'rgba(255,222,164,.42)';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(3.5, t + H - 5);
    x.lineTo(3.5, t + 0.5);
    x.lineTo(w - 4, t + 0.5);
    x.stroke();
    x.strokeStyle = 'rgba(18,8,2,.6)';
    x.beginPath();
    x.moveTo(w - 3.5, t + 1);
    x.lineTo(w - 3.5, t + H - 4.5);
    x.lineTo(4, t + H - 4.5);
    x.stroke();
    const X = 9,
      Y = t + 5,
      W = w - 18,
      Q = 22;
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(X, Y, W, Q, 2.5);
        x.fillStyle = '#8a642a';
      },
      d,
      [[2.5, 0.7, 1.4, 0.65]],
    );
    x.fillStyle = brass(x, X, Y, X + W, Y + Q);
    x.beginPath();
    x.roundRect(X, Y, W, Q, 2.5);
    x.fill();
    x.fillStyle = 'rgba(40,22,4,.7)';
    x.fillRect(X + 3.4, Y + 2.6, W - 6.8, Q - 5.2);
    card(
      x,
      () => {
        x.beginPath();
        x.rect(X + 4, Y + 3.4, W - 8, Q - 6.6);
      },
      r,
      '#f4ead0',
    );
    // The pull: a small brass cup under the holder
    const px = w / 2,
      py = Y + Q + 5;
    lay(
      x,
      () => {
        x.beginPath();
        x.ellipse(px, py + 2, 11, 5, 0, 0, Math.PI);
        x.fillStyle = '#7c5820';
      },
      d,
      [[2.5, 0.6, 2, 0.7]],
    );
    x.fillStyle = brass(x, px - 11, py, px + 11, py + 7);
    x.beginPath();
    x.moveTo(px - 12, py + 1);
    x.lineTo(px + 12, py + 1);
    x.quadraticCurveTo(px + 11, py + 7.6, px, py + 8);
    x.quadraticCurveTo(px - 11, py + 7.6, px - 12, py + 1);
    x.fill();
    x.fillStyle = 'rgba(30,16,2,.55)';
    x.beginPath();
    x.ellipse(px, py + 6.6, 7.5, 1.3, 0, 0, TAU);
    x.fill();
    x.restore();
    return { under: c };
  },
  // A letter standing out of the drawer
  tab(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('tab'),
      p = () => {
        x.beginPath();
        x.moveTo(1, h + 6);
        x.lineTo(0, 1.4);
        x.lineTo(w - 1, 0);
        x.lineTo(w, h + 6);
        x.closePath();
      };
    lay(
      x,
      () => {
        p();
        x.fillStyle = '#e8dcbc';
      },
      d,
      [[3, 1, 1, 0.55]],
    );
    card(x, p, r, '#f6eed8');
    x.strokeStyle = 'rgba(120,84,40,.4)';
    x.lineWidth = 0.7;
    x.beginPath();
    x.moveTo(1, 2);
    x.lineTo(w / 2, h * 0.62);
    x.lineTo(w - 1, 1);
    x.stroke();
    return { under: c };
  },
  // An engine-room telegraph: a white enamel face in brass, four orders on it, and a handle (drawn apart, so it can
  // swing)
  telegraph(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('telegraph'),
      cx = w / 2,
      cy = h - 8,
      R = w / 2 - 1,
      ring = (a, b) => {
        x.beginPath();
        x.arc(cx, cy, a, Math.PI, 0);
        x.lineTo(cx + a, cy + 6);
        x.lineTo(cx - a, cy + 6);
        x.closePath();
      };
    lay(
      x,
      () => {
        ring(R);
        x.fillStyle = '#6d4c1c';
      },
      d,
      [
        [3, 1, 1.5, 0.6],
        [12, 4, 4, 0.5],
      ],
    );
    x.fillStyle = brass(x, 0, 0, w, h);
    ring(R);
    x.fill();
    x.strokeStyle = 'rgba(255,246,210,.7)';
    x.lineWidth = 1;
    x.beginPath();
    x.arc(cx, cy, R - 0.8, Math.PI * 1.02, Math.PI * 1.7);
    x.stroke();
    x.strokeStyle = 'rgba(60,36,6,.6)';
    x.beginPath();
    x.arc(cx, cy, R - 6, Math.PI, 0);
    x.stroke();
    card(x, () => ring(R - 7), r, '#f3eee0', 0.7);
    const e = x.createRadialGradient(cx - 20, cy - R * 0.7, 4, cx, cy, R);
    e.addColorStop(0, 'rgba(255,255,255,.5)');
    e.addColorStop(1, 'rgba(120,96,60,.16)');
    x.save();
    ring(R - 7);
    x.clip();
    x.fillStyle = e;
    x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(34,26,18,.8)';
    for (let i = 1; i < 4; i++) {
      const a = Math.PI + (i * Math.PI) / 4;
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19);
      x.lineTo(cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7));
      x.stroke();
    }
    x.lineWidth = 0.7;
    for (const q of [R - 10, 20]) {
      x.beginPath();
      x.arc(cx, cy, q, Math.PI, 0);
      x.stroke();
    }
    // A chip in the enamel, a hair crack
    x.fillStyle = 'rgba(52,40,30,.75)';
    x.beginPath();
    x.ellipse(cx + R * 0.69, cy - R * 0.5, 2, 1.2, 0.6, 0, TAU);
    x.fill();
    x.strokeStyle = 'rgba(70,54,36,.4)';
    x.lineWidth = 0.5;
    x.beginPath();
    x.moveTo(cx + R * 0.67, cy - R * 0.48);
    x.lineTo(cx + R * 0.5, cy - R * 0.4);
    x.lineTo(cx + R * 0.46, cy - R * 0.28);
    x.stroke();
    x.restore();
    for (const a of [Math.PI * 1.03, Math.PI * 1.5, Math.PI * 1.97])
      screw(x, cx + Math.cos(a) * (R - 3.4), cy + Math.sin(a) * (R - 3.4), 1.7, r() * 3);
    oak(x, 2, h - 3, w - 4, 6, r, d, { tone: 1 });
    return { under: c };
  },
  lever(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      cx = w / 2,
      cy = h - 8,
      f = () => {
        x.beginPath();
        x.moveTo(cx - 3.4, cy);
        x.lineTo(cx - 1.8, 15);
        x.lineTo(cx + 1.8, 15);
        x.lineTo(cx + 3.4, cy);
        x.closePath();
      };
    lay(
      x,
      () => {
        f();
        x.fillStyle = '#6a4a18';
      },
      d,
      [[4, 2, 3, 0.55]],
    );
    x.fillStyle = brass(x, cx - 4, 0, cx + 4, 0);
    f();
    x.fill();
    x.fillStyle = '#2d2016';
    x.beginPath();
    x.roundRect(cx - 4.6, 1, 9.2, 17, 4);
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(cx - 4.6, 1, 9.2, 17, 4);
        x.fillStyle = '#2d2016';
      },
      d,
      [[4, 1.6, 2.6, 0.6]],
    );
    x.fill();
    const g = x.createLinearGradient(cx - 5, 0, cx + 5, 0);
    g.addColorStop(0, 'rgba(255,220,170,.1)');
    g.addColorStop(0.3, 'rgba(255,230,190,.5)');
    g.addColorStop(0.6, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fill();
    const q = x.createRadialGradient(cx - 3, cy - 3, 0, cx, cy, 9);
    q.addColorStop(0, '#d8c08a');
    q.addColorStop(0.6, '#8c6a33');
    q.addColorStop(1, '#33220c');
    x.fillStyle = q;
    x.beginPath();
    x.arc(cx, cy, 8.5, 0, TAU);
    x.fill();
    screw(x, cx, cy, 3, 0.7);
    return { under: c };
  },
  // A tear-off calendar on a small easel
  calendar(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('calendar');
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(0, 6, w, h - 6, 3);
        x.fillStyle = '#4a2d17';
      },
      d,
      [
        [3, 1, 2, 0.6],
        [14, 5, 5, 0.5],
      ],
    );
    x.save();
    x.beginPath();
    x.roundRect(0, 6, w, h - 6, 3);
    x.clip();
    oak(x, 0, 6, w, h - 6, r, d, { tone: 0, along: false });
    x.restore();
    x.strokeStyle = 'rgba(255,220,160,.4)';
    x.lineWidth = 1;
    x.strokeRect(1, 7, w - 2, h - 8);
    for (let i = 7; i >= 0; i--) {
      const o = i * 0.55,
        p = () => {
          x.beginPath();
          x.moveTo(6 + o * 0.4, 10);
          for (let k = 0; k <= 10; k++) x.lineTo(6 + ((w - 12) * k) / 10, 10 + (i ? 0 : (r() - 0.5) * 1.4));
          x.lineTo(w - 6 + o * 0.3, h - 7 + o);
          x.lineTo(6 + o * 0.4, h - 7 + o);
          x.closePath();
        };
      if (i) {
        p();
        x.fillStyle = i % 2 ? '#d8c9a4' : '#efe4c8';
        x.fill();
        x.strokeStyle = 'rgba(90,62,26,.35)';
        x.lineWidth = 0.4;
        x.stroke();
      } else {
        card(
          x,
          () => {
            x.beginPath();
            x.rect(6, 10, w - 12, h - 17);
          },
          r,
          '#f8f1de',
        );
      }
    }
    // Stubs of the days gone, under a brass bar
    x.fillStyle = '#efe5cb';
    x.beginPath();
    x.moveTo(6, 8);
    for (let k = 0; k <= 26; k++) x.lineTo(6 + ((w - 12) * k) / 26, 12.4 + r() * 2.2);
    x.lineTo(w - 6, 8);
    x.closePath();
    x.fill();
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(3, 3, w - 6, 8, 2);
        x.fillStyle = '#8a642a';
      },
      d,
      [[2.5, 0.6, 1.6, 0.6]],
    );
    x.fillStyle = brass(x, 0, 3, w, 11);
    x.beginPath();
    x.roundRect(3, 3, w - 6, 8, 2);
    x.fill();
    screw(x, 9, 7, 2.1, 0.5);
    screw(x, w - 9, 7, 2.1, 1.9);
    return { under: c };
  },
  // The bank's book: cloth, rubbed at the corners, with a pasted label
  passbook(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('passbook'),
      t = tiles();
    x.translate(w / 2, h / 2);
    x.rotate(-0.016);
    x.translate(-w / 2, -h / 2);
    for (let i = 3; i > 0; i--) {
      x.fillStyle = i % 2 ? '#e8dcbd' : '#cdbb92';
      x.fillRect(4, 3 + i * 1.3, w - 5 + i * 0.5, h - 5);
    }
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(0, 0, w, h - 1, 3);
        x.fillStyle = '#5a1d1a';
      },
      d,
      [
        [3, 1, 2, 0.6],
        [12, 4, 5, 0.5],
      ],
    );
    x.save();
    x.beginPath();
    x.roundRect(0, 0, w, h - 1, 3);
    x.clip();
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#7d2c26');
    g.addColorStop(1, '#561a18');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.globalAlpha = 0.5;
    for (let i = 0; i < w; i += 1.9) {
      x.fillStyle = 'rgba(30,6,4,.28)';
      x.fillRect(i, 0, 0.8, h);
      if (i < h) x.fillRect(0, i, w, 0.8);
    }
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = pat(x, t.tooth, 1.5, 1.5, r);
    x.fillRect(0, 0, w, h);
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#3f1412';
    x.fillRect(0, 0, 8, h);
    x.fillStyle = 'rgba(255,200,170,.14)';
    x.fillRect(8, 0, 1, h);
    for (const [a, b] of [
      [w, 0],
      [w, h],
    ]) {
      const q = x.createRadialGradient(a, b, 0, a, b, 13);
      q.addColorStop(0, 'rgba(214,170,140,.75)');
      q.addColorStop(1, 'rgba(214,170,140,0)');
      x.fillStyle = q;
      x.fillRect(a - 14, b - 14, 28, 28);
    }
    x.strokeStyle = 'rgba(226,178,98,.55)';
    x.lineWidth = 0.8;
    x.strokeRect(12.5, 4.5, w - 17, h - 10);
    x.restore();
    card(
      x,
      () => {
        x.beginPath();
        x.rect(17, 8.5, w - 26, h - 18);
      },
      r,
      '#f3e8cc',
    );
    x.strokeStyle = 'rgba(60,40,18,.6)';
    x.lineWidth = 0.7;
    x.strokeRect(19.5, 11, w - 31, h - 23);
    return { under: c };
  },
  // The place's name on a card in a brass frame
  label(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('label');
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(0, 0, w, h, 4);
        x.fillStyle = '#7c5820';
      },
      d,
      [
        [3, 1, 2, 0.6],
        [16, 5, 7, 0.5],
      ],
    );
    x.fillStyle = brass(x, 0, 0, w, h * 2);
    x.beginPath();
    x.roundRect(0, 0, w, h, 4);
    x.fill();
    x.strokeStyle = 'rgba(255,246,210,.75)';
    x.lineWidth = 1;
    x.beginPath();
    x.roundRect(1, 1, w - 2, h - 2, 3.4);
    x.stroke();
    scuff(x, w, h, r, 40);
    x.fillStyle = 'rgba(36,20,4,.75)';
    x.fillRect(9, 4.6, w - 18, h - 9.2);
    card(
      x,
      () => {
        x.beginPath();
        x.rect(9.8, 5.8, w - 19.6, h - 11);
      },
      r,
      '#f5ecd4',
    );
    for (const a of [4.6, w - 4.6]) screw(x, a, h / 2, 2.2, r() * 3);
    return { under: c };
  },
  // The almanac: twelve months on a card wheel, tinted by season, turning under a brass frame
  almanac(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('almanac'),
      cx = w / 2,
      cy = h / 2,
      R = w / 2 - 1,
      disc = q => {
        x.beginPath();
        x.arc(cx, cy, q, 0, TAU);
      };
    lay(
      x,
      () => {
        disc(R);
        x.fillStyle = '#6d4c1c';
      },
      d,
      [
        [3, 1, 2, 0.6],
        [12, 4, 5, 0.5],
      ],
    );
    x.fillStyle = brass(x, 0, 0, w, h);
    disc(R);
    x.fill();
    x.strokeStyle = 'rgba(255,246,210,.7)';
    x.lineWidth = 1;
    x.beginPath();
    x.arc(cx, cy, R - 0.8, Math.PI * 0.9, Math.PI * 1.75);
    x.stroke();
    card(x, () => disc(R - 4.5), r, '#f3e8cc');
    x.save();
    disc(R - 4.5);
    x.clip();
    x.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 12,
        s = [
          [150, 178, 200],
          [150, 178, 200],
          [166, 196, 132],
          [150, 192, 118],
          [140, 188, 110],
          [222, 196, 96],
          [228, 190, 84],
          [226, 178, 80],
          [214, 150, 86],
          [204, 130, 74],
          [190, 128, 84],
          [150, 178, 200],
        ][i];
      x.fillStyle = `rgba(${s},.5)`;
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, R, a + 0.012, a + TAU / 12 - 0.012);
      x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    x.strokeStyle = 'rgba(40,28,14,.7)';
    x.lineWidth = 0.7;
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 12;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15);
      x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      x.stroke();
    }
    for (let i = 0; i < 48; i++) {
      const a = (i * TAU) / 48;
      x.lineWidth = 0.5;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8));
      x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      x.stroke();
    }
    disc(R - 8);
    x.stroke();
    x.restore();
    return { under: c };
  },
  // A dial of the whole day: noon at the top, midnight at the foot, a silvered plate with the night half blued
  sundial(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('sundial'),
      cx = w / 2,
      cy = h / 2,
      R = w / 2 - 1,
      disc = q => {
        x.beginPath();
        x.arc(cx, cy, q, 0, TAU);
      };
    lay(
      x,
      () => {
        disc(R);
        x.fillStyle = '#6d4c1c';
      },
      d,
      [
        [3, 1, 2, 0.6],
        [12, 4, 5, 0.5],
      ],
    );
    x.fillStyle = brass(x, w, 0, 0, h);
    disc(R);
    x.fill();
    x.strokeStyle = 'rgba(255,246,210,.7)';
    x.lineWidth = 1;
    x.beginPath();
    x.arc(cx, cy, R - 0.8, Math.PI * 0.9, Math.PI * 1.75);
    x.stroke();
    const g = x.createLinearGradient(0, 4, 0, h - 4);
    g.addColorStop(0, '#f4ecd2');
    g.addColorStop(0.44, '#dccfae');
    g.addColorStop(0.56, '#8e93a4');
    g.addColorStop(1, '#46506c');
    disc(R - 4.5);
    x.fillStyle = g;
    x.fill();
    x.save();
    disc(R - 4.5);
    x.clip();
    scuff(x, w, h, r, 60);
    x.translate(cx, cy);
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        big = i % 6 === 0,
        night = Math.cos(a) > 0.1;
      x.strokeStyle = night ? 'rgba(236,230,206,.85)' : 'rgba(38,26,12,.85)';
      x.lineWidth = big ? 1.3 : 0.7;
      x.beginPath();
      x.moveTo(Math.sin(a) * (R - 5), Math.cos(a) * (R - 5));
      x.lineTo(Math.sin(a) * (R - (big ? 11 : 8.5)), Math.cos(a) * (R - (big ? 11 : 8.5)));
      x.stroke();
    }
    // A sun above, engraved, and a moon and stars below
    x.strokeStyle = 'rgba(60,36,8,.75)';
    x.lineWidth = 0.7;
    x.beginPath();
    x.arc(0, -R * 0.4, 3.6, 0, TAU);
    x.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      x.beginPath();
      x.moveTo(Math.cos(a) * 4.8, -R * 0.4 + Math.sin(a) * 4.8);
      x.lineTo(Math.cos(a) * (i % 2 ? 6.6 : 8), -R * 0.4 + Math.sin(a) * (i % 2 ? 6.6 : 8));
      x.stroke();
    }
    x.fillStyle = 'rgba(240,234,208,.9)';
    x.beginPath();
    x.arc(0, R * 0.42, 4.4, 0.9, 5.2);
    x.arc(2, R * 0.42 - 0.6, 3.5, 4.7, 1.3, true);
    x.fill();
    for (const [a, b] of [
      [-11, 0.3],
      [10, 0.5],
      [-8, 0.62],
      [13, 0.28],
    ])
      x.fillRect(a, R * b, 1.1, 1.1);
    x.restore();
    return { under: c };
  },
  // Hands for the two dials: a brass pointer, or a gnomon that throws its shadow
  hand(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      cx = w / 2,
      cy = h / 2,
      L = h / 2 - 5,
      f = () => {
        x.beginPath();
        x.moveTo(cx - 2.4, cy + 4);
        x.lineTo(cx - 1, cy - L + 5);
        x.lineTo(cx, cy - L);
        x.lineTo(cx + 1, cy - L + 5);
        x.lineTo(cx + 2.4, cy + 4);
        x.closePath();
      };
    if (id === 'sun') {
      lay(
        x,
        () => {
          f();
          x.fillStyle = '#2a1c0a';
        },
        d,
        [[2, 1.4, 2, 0.5]],
      );
      x.fillStyle = '#33230f';
      f();
      x.fill();
      const s = -L + 9,
        g = x.createRadialGradient(cx - 1.5, cy + s - 1.5, 0, cx, cy + s, 5);
      g.addColorStop(0, '#fff3c4');
      g.addColorStop(0.6, '#e2b04a');
      g.addColorStop(1, '#8a5e1c');
      x.fillStyle = g;
      x.beginPath();
      x.arc(cx, cy + s, 4.6, 0, TAU);
      x.fill();
      x.strokeStyle = 'rgba(60,36,8,.9)';
      x.lineWidth = 0.7;
      x.stroke();
    } else {
      lay(
        x,
        () => {
          f();
          x.fillStyle = '#6a4a18';
        },
        d,
        [[3, 1.4, 2.2, 0.55]],
      );
      x.fillStyle = brass(x, cx - 3, 0, cx + 3, 0);
      f();
      x.fill();
      x.strokeStyle = 'rgba(56,34,6,.8)';
      x.lineWidth = 0.5;
      x.stroke();
    }
    return { under: c };
  },
  // The catch in the middle of the almanac: down, it holds the wheel to the calendar
  stud(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      on = id === 'on',
      cx = w / 2,
      cy = h / 2,
      R = w / 2 - 1;
    lay(
      x,
      () => {
        x.beginPath();
        x.arc(cx, cy, R, 0, TAU);
        x.fillStyle = '#5e4116';
      },
      d,
      on ? [[1.2, 0.3, 0.5, 0.6]] : [[4, 1.4, 2.6, 0.65]],
    );
    const g = x.createRadialGradient(cx - (on ? -2 : 3), cy - (on ? -2 : 3), 0, cx, cy, R);
    g.addColorStop(0, on ? '#c39a4c' : '#fdf0c2');
    g.addColorStop(0.7, on ? '#9a7430' : '#cda04a');
    g.addColorStop(1, '#5c3f14');
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, R, 0, TAU);
    x.fill();
    if (on) {
      x.strokeStyle = 'rgba(30,16,2,.7)';
      x.lineWidth = 1.2;
      x.beginPath();
      x.arc(cx, cy, R - 0.8, Math.PI * 0.95, Math.PI * 1.8);
      x.stroke();
    }
    x.strokeStyle = 'rgba(50,30,6,.75)';
    x.lineWidth = 0.9;
    x.strokeRect(cx - 4, cy - 3.4, 8, 7.4);
    x.beginPath();
    x.moveTo(cx - 4, cy - 1.2);
    x.lineTo(cx + 4, cy - 1.2);
    x.moveTo(cx - 2, cy - 5);
    x.lineTo(cx - 2, cy - 2.6);
    x.moveTo(cx + 2, cy - 5);
    x.lineTo(cx + 2, cy - 2.6);
    x.stroke();
    return { under: c };
  },
  compass(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('compass'),
      cx = w / 2,
      cy = h / 2,
      R = w / 2 - 1,
      disc = q => {
        x.beginPath();
        x.arc(cx, cy, q, 0, TAU);
      };
    lay(
      x,
      () => {
        disc(R);
        x.fillStyle = '#6d4c1c';
      },
      d,
      [
        [3, 1, 2, 0.6],
        [12, 4, 5, 0.5],
      ],
    );
    x.fillStyle = brass(x, 0, h, w, 0);
    disc(R);
    x.fill();
    x.strokeStyle = 'rgba(255,246,210,.7)';
    x.lineWidth = 1;
    x.beginPath();
    x.arc(cx, cy, R - 0.8, Math.PI * 0.9, Math.PI * 1.75);
    x.stroke();
    card(x, () => disc(R - 4), r, '#f4ead0');
    const g = x.createRadialGradient(cx - 8, cy - 10, 2, cx, cy, R);
    g.addColorStop(0, 'rgba(255,255,255,.35)');
    g.addColorStop(1, 'rgba(60,40,10,.2)');
    disc(R - 4);
    x.fillStyle = g;
    x.fill();
    return { under: c };
  },
  // A rubber stamp: a turned handle, a brass collar, a block with a proof of its word pasted on, and the rubber. Held
  // up, the face shows, its word the wrong way round
  block(id, w, h, d) {
    const [word, how] = id.split('.'),
      [c, x] = begin(w, h, d),
      r = dice('block' + word),
      up = how === 'held' || how === 'over',
      cx = w / 2,
      by = h - (up ? 27 : 20),
      tone = { DECLINED: ['#7c3a26', '#4f1f12'], AGREED: ['#4a5a3a', '#2a3722'] }[word] || ['#7a5330', '#46290f'];
    const wood = () => {
        x.beginPath();
        x.moveTo(cx - 9, by - 22);
        x.bezierCurveTo(cx - 8, by - 36, cx - 5, by - 38, cx - 6, by - 48);
        x.bezierCurveTo(cx - 17, by - 56, cx - 15, by - 76, cx, by - 77);
        x.bezierCurveTo(cx + 15, by - 76, cx + 17, by - 56, cx + 6, by - 48);
        x.bezierCurveTo(cx + 5, by - 38, cx + 8, by - 36, cx + 9, by - 22);
        x.closePath();
      },
      base = () => {
        x.beginPath();
        x.moveTo(4, by - 14);
        x.lineTo(9, by - 18);
        x.lineTo(w - 9, by - 18);
        x.lineTo(w - 4, by - 14);
        x.lineTo(w - 3, by + 8);
        x.lineTo(3, by + 8);
        x.closePath();
      };
    if (!up) {
      const all = () => {
        wood();
      };
      lay(
        x,
        () => {
          all();
          x.fillStyle = '#1a1008';
        },
        d,
        [
          [2.5, 2, 1.6, 0.75],
          [8, 5, 4, 0.55],
        ],
      );
      lay(
        x,
        () => {
          x.beginPath();
          x.rect(4, by - 16, w - 8, 28);
          x.fillStyle = '#1a1008';
        },
        d,
        [
          [2.5, 2, 1.8, 0.75],
          [9, 5, 5, 0.55],
        ],
      );
    } // lying on its side: it touches all along
    // The rubber, wet from the pad; then the block
    const ink = { DECLINED: '#8a2a1e', AGREED: '#254f3e' }[word] || '#4b3478';
    x.fillStyle = '#2a1712';
    x.fillRect(5, by + 7, w - 10, 5);
    x.fillStyle = ink;
    x.globalAlpha = 0.75;
    x.fillRect(5, by + 10, w - 10, 2);
    x.globalAlpha = 1;
    if (up) {
      x.save();
      x.beginPath();
      x.moveTo(5, by + 11);
      x.lineTo(w - 5, by + 11);
      x.lineTo(w - 11, by + 25);
      x.lineTo(11, by + 25);
      x.closePath();
      x.fillStyle = '#4a2a22';
      x.fill();
      x.clip();
      x.translate(cx, by + 18.5);
      x.scale(-0.9, 0.62);
      x.font = '700 15px "Old Standard"';
      x.letterSpacing = '1px';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = ink;
      x.globalAlpha = 0.95;
      x.fillText(word, 0, 1);
      x.fillStyle = 'rgba(255,220,200,.35)';
      x.fillText(word, -0.6, 0.2);
      x.restore();
    }
    lay(
      x,
      () => {
        base();
        x.fillStyle = tone[1];
      },
      d,
      up ? [] : [[2, 0.6, 1, 0.5]],
    );
    x.save();
    base();
    x.clip();
    oak(x, 0, by - 18, w, 28, r, d, { tone: 0 });
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = tone[0];
    x.globalAlpha = 0.55;
    x.fillRect(0, by - 18, w, 28);
    x.restore();
    x.strokeStyle = 'rgba(255,226,178,.4)';
    x.lineWidth = 0.9;
    x.beginPath();
    x.moveTo(5, by - 13.4);
    x.lineTo(w - 5, by - 13.4);
    x.stroke();
    x.fillStyle = 'rgba(14,5,1,.42)';
    x.fillRect(7, by - 10.6, w - 14, 15.6);
    x.strokeStyle = 'rgba(214,176,126,.3)';
    x.lineWidth = 0.7;
    x.strokeRect(7, by - 10.6, w - 14, 15.6);
    // Handle: lathe-turned, lit from the left, with a ring or two cut in it, dark with hands at the top
    lay(
      x,
      () => {
        wood();
        x.fillStyle = tone[1];
      },
      d,
      [[4, 2, 2, 0.45]],
    );
    const g = x.createLinearGradient(cx - 16, 0, cx + 16, 0);
    g.addColorStop(0, tone[1]);
    g.addColorStop(0.3, tone[0]);
    g.addColorStop(0.4, '#d8b283');
    g.addColorStop(0.5, tone[0]);
    g.addColorStop(1, '#241206');
    x.save();
    wood();
    x.clip();
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      x.strokeStyle = `rgba(30,14,4,${0.05 + r() * 0.16})`;
      x.lineWidth = 0.5;
      const u = cx - 16 + r() * 32;
      x.beginPath();
      x.moveTo(u, by - 80);
      x.quadraticCurveTo(cx + (u - cx) * 0.3, by - 46, cx + (u - cx) * 0.55, by - 20);
      x.stroke();
    }
    x.strokeStyle = 'rgba(24,10,2,.6)';
    for (const y of [by - 47, by - 60]) {
      x.lineWidth = 0.9;
      x.beginPath();
      x.ellipse(cx, y, 16, 2.2, 0, 0, Math.PI);
      x.stroke();
    }
    const s = x.createRadialGradient(cx - 6, by - 69, 0, cx - 6, by - 69, 9);
    s.addColorStop(0, 'rgba(255,244,220,.75)');
    s.addColorStop(1, 'rgba(255,244,220,0)');
    x.fillStyle = s;
    x.fillRect(cx - 18, by - 80, 30, 24);
    x.restore();
    x.fillStyle = brass(x, cx - 11, 0, cx + 11, 0);
    x.beginPath();
    x.roundRect(cx - 11, by - 25, 22, 7.6, 1.6);
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(cx - 11, by - 25, 22, 7.6, 1.6);
        x.fillStyle = '#8a642a';
      },
      d,
      [[2, 0.8, 1.4, 0.5]],
    );
    x.fillStyle = brass(x, cx - 11, 0, cx + 11, 0);
    x.fill();
    x.strokeStyle = 'rgba(60,36,6,.6)';
    x.lineWidth = 0.6;
    x.beginPath();
    x.moveTo(cx - 11, by - 21.6);
    x.lineTo(cx + 11, by - 21.6);
    x.stroke();
    return { under: c };
  },
  // A strip of the desk's leather, tooled in gold, for what lies beside a letter
  leather(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('leather'),
      t = tiles();
    lay(
      x,
      () => {
        x.beginPath();
        x.rect(0, 0, w, h);
        x.fillStyle = '#1d2b22';
      },
      d,
      [
        [3, 1, 1.5, 0.55],
        [14, 4, 5, 0.42],
      ],
    );
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#3f5a48');
    g.addColorStop(0.5, '#33493b');
    g.addColorStop(1, '#2a3d31');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.save();
    x.beginPath();
    x.rect(0, 0, w, h);
    x.clip();
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = pat(x, t.tone, 0.5, 0.5, r);
    for (let i = 0; i < 3; i++) x.fillRect(0, 0, w, h);
    x.fillStyle = pat(x, t.tooth, 1.7, 1.7, r);
    for (let i = 0; i < 4; i++) x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < (w * h) / 16; i++) {
      const a = r() * w,
        b = r() * h,
        k = 0.7 + r() * 1.5;
      x.fillStyle = r() < 0.5 ? 'rgba(12,22,16,.2)' : 'rgba(170,200,176,.09)';
      x.beginPath();
      x.ellipse(a, b, k, k * 0.7, r() * 3, 0, TAU);
      x.fill();
    }
    for (let i = 0; i < 5; i++) {
      const a = r() * w,
        b = r() * h,
        R = 14 + r() * 40,
        q = x.createRadialGradient(a, b, 0, a, b, R);
      q.addColorStop(0, 'rgba(196,214,186,.13)');
      q.addColorStop(1, 'rgba(196,214,186,0)');
      x.fillStyle = q;
      x.fillRect(a - R, b - R, R * 2, R * 2);
    }
    x.restore();
    for (const u of [9, w - 9]) {
      x.strokeStyle = 'rgba(214,176,96,.62)';
      for (const [o, l] of [
        [0, 1.3],
        [3.2, 0.5],
      ]) {
        x.lineWidth = l;
        x.beginPath();
        for (let y = 8; y < h - 8; y += 9) {
          if (r() < 0.06) {
            x.moveTo(u + o, y + 9);
            continue;
          }
          x.lineTo(u + o + (r() - 0.5) * 0.3, y);
        }
        x.stroke();
      }
      x.fillStyle = 'rgba(214,176,96,.5)';
      for (let y = 14; y < h - 8; y += 13) {
        if (r() < 0.1) continue;
        x.beginPath();
        x.arc(u + 1.6, y, 1, 0, TAU);
        x.fill();
      }
    }
    return { under: c };
  },
  // The tin the stamps are wetted on, its lid back
  pad(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('pad');
    lay(
      x,
      () => {
        x.beginPath();
        x.roundRect(0, 0, w, h, 4);
        x.fillStyle = '#26221e';
      },
      d,
      [
        [3, 1, 1.6, 0.6],
        [10, 3, 4, 0.45],
      ],
    );
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#4d463c');
    g.addColorStop(1, '#1f1b17');
    x.fillStyle = g;
    x.beginPath();
    x.roundRect(0, 0, w, h, 4);
    x.fill();
    x.strokeStyle = 'rgba(255,240,214,.35)';
    x.lineWidth = 1;
    x.beginPath();
    x.roundRect(0.8, 0.8, w - 1.6, h - 1.6, 3.4);
    x.stroke();
    x.fillStyle = '#3a2a58';
    x.beginPath();
    x.roundRect(5, 5, w - 10, h - 10, 2);
    x.fill();
    x.save();
    x.clip();
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = pat(x, tiles().tooth, 1.2, 1.2, r);
    for (let i = 0; i < 4; i++) x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 90; i++) {
      x.fillStyle = `rgba(${r() < 0.5 ? '20,12,40' : '150,130,200'},${0.1 + r() * 0.16})`;
      x.fillRect(r() * w, r() * h, 2 + r() * 9, 0.7);
    }
    x.restore();
    for (let i = 0; i < 7; i++) {
      x.fillStyle = 'rgba(190,96,46,.4)';
      x.beginPath();
      x.arc(r() < 0.5 ? r() * 4 : w - r() * 4, r() * h, 0.6 + r() * 1.4, 0, TAU);
      x.fill();
    }
    return { under: c };
  },
  // A blue office pencil, sharpened with a knife
  pencil(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('pencil'),
      W = 9,
      cx = w / 2;
    x.translate(cx, h / 2);
    x.rotate(0.1);
    x.translate(-cx, -h / 2);
    const body = () => {
      x.beginPath();
      x.moveTo(cx - W / 2, 8);
      x.lineTo(cx + W / 2, 8);
      x.lineTo(cx + W / 2, h - 22);
      x.lineTo(cx, h - 1);
      x.lineTo(cx - W / 2, h - 22);
      x.closePath();
    };
    lay(
      x,
      () => {
        body();
        x.fillStyle = '#23385c';
      },
      d,
      [
        [2.4, 1, 1.2, 0.55],
        [7, 3, 4, 0.35],
      ],
    );
    const g = x.createLinearGradient(cx - W / 2, 0, cx + W / 2, 0);
    for (const [q, k] of [
      [0, '#22406e'],
      [0.24, '#3f69a4'],
      [0.32, '#7fa4d2'],
      [0.4, '#3a639c'],
      [0.68, '#2b4d80'],
      [0.7, '#1d3558'],
      [1, '#16284a'],
    ])
      g.addColorStop(q, k);
    x.fillStyle = g;
    x.fillRect(cx - W / 2, 4, W, h - 26);
    x.fillStyle = '#2a1c10';
    x.fillRect(cx - W / 2, 3, W, 2);
    x.fillStyle = '#dcb98a';
    x.beginPath();
    x.moveTo(cx - W / 2, h - 23);
    for (let i = 0; i <= 5; i++) x.lineTo(cx - W / 2 + (W * i) / 5, h - 24 - r() * 4);
    x.lineTo(cx + 1.4, h - 6);
    x.lineTo(cx - 1.4, h - 6);
    x.closePath();
    x.fill();
    x.strokeStyle = 'rgba(110,70,30,.5)';
    x.lineWidth = 0.5;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(cx - 3 + i * 2, h - 24);
      x.lineTo(cx - 0.8 + i * 0.5, h - 7);
      x.stroke();
    }
    x.fillStyle = '#274a86';
    x.beginPath();
    x.moveTo(cx - 1.5, h - 6.4);
    x.lineTo(cx + 1.5, h - 6.4);
    x.lineTo(cx, h - 0.4);
    x.fill();
    x.fillStyle = 'rgba(240,214,140,.85)';
    x.font = '700 5.4px "Old Standard"';
    x.save();
    x.translate(cx + 1.8, 44);
    x.rotate(Math.PI / 2);
    x.fillText('OFFICE BLUE', -26, 0);
    x.restore();
    for (let i = 0; i < 5; i++) {
      x.fillStyle = 'rgba(222,190,146,.7)';
      x.fillRect(cx - W / 2 + r() * W, 12 + r() * 40, 1.4, 0.8 + r());
    }
    return { under: c };
  },
  // The word a stamp has left, with the month: uneven, starved at one side, a little of the block's edge
  mark(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      [word, date] = id.split('.'),
      ink = { DECLINED: '#98291b', AGREED: '#1c5a40', LAPSED: '#2f2a28' }[word] || '#4c2f8a',
      size = Math.min(31, (178 / word.length) * 1.34),
      k = Math.max(2, d),
      s = stamp(
        [
          [word, size, 0.42, 2],
          [date, 12.5, 0.8, 2.4],
        ],
        'mark' + id,
        { w: w - 8, h: h - 8, ink, round: false, wet: 1.42, dpr: k },
      );
    setDown(x, s, w / 2, h / 2, 0, 1);
    return { under: c };
  },
  // The office's stamp on what comes in, never twice quite the same
  stamp(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      at = id.indexOf('.'),
      r = dice('stamped' + id),
      s = stamp(
        [
          ['ADMINISTRATION', 7.6, 0.24, 0.8],
          [id.slice(0, at), 13, 0.5, 1.3],
          ['RECEIVED', 7.6, 0.77, 1.6],
        ],
        id,
        { w: 110, h: 46, ink: '#6a3f8c', dpr: 2 },
      );
    setDown(x, s, w / 2 + r() * 8, h / 2 + (r() - 0.5) * 6, -0.04 - r() * 0.16, 0.95);
    return { under: c };
  },
  // A pad of drafting paper: a cloth-bound head, a printed title (the page's own words), blue rules, and the leaves
  // under the top one
  draft(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('draft'),
      t = tiles(),
      p = (o = 0) => {
        x.beginPath();
        x.rect(o * 0.8, o, w - o * 0.3, h);
      };
    x.translate(w / 2, h / 2);
    x.rotate(0.03);
    x.translate(-w / 2, -h / 2);
    lay(
      x,
      () => {
        p(4);
        x.fillStyle = '#5d4a2c';
      },
      d,
      [
        [3, 1, 2, 0.6],
        [15, 5, 7, 0.5],
      ],
    );
    for (let i = 5; i > 0; i--) {
      p(i);
      x.fillStyle = i % 2 ? '#e0d2ac' : '#f3e9cd';
      x.fill();
      x.strokeStyle = 'rgba(96,70,34,.4)';
      x.lineWidth = 0.5;
      x.stroke();
    }
    card(x, () => p(0), r, '#f3ebd4');
    x.save();
    p(0);
    x.clip();
    x.lineWidth = 0.7;
    for (let y = 118; y < h; y += 23) {
      x.strokeStyle = 'rgba(74,108,154,.36)';
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(w, y + 0.6);
      x.stroke();
    }
    x.restore();
    const g = x.createLinearGradient(0, 0, 0, 20);
    g.addColorStop(0, '#5d1c1b');
    g.addColorStop(0.3, '#93352e');
    g.addColorStop(1, '#5a1a18');
    x.fillStyle = g;
    x.fillRect(-1, -2, w + 2, 20);
    for (let i = 0; i < w; i += 2) {
      x.fillStyle = 'rgba(30,4,4,.24)';
      x.fillRect(i, -2, 0.9, 20);
    }
    for (let i = 0; i < 6; i++) {
      const X = (w * (i + 0.5)) / 6;
      x.fillStyle = '#d9c9a0';
      x.fillRect(X - 5, 7, 10, 1.2);
    }
    return { under: c };
  },
  // A bent wire clip, holding a few cuttings together
  clip(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      k = w / 14,
      path = () => {
        x.beginPath();
        x.moveTo(4.6 * k, 10 * k);
        x.lineTo(4.6 * k, 25 * k);
        x.arc(7 * k, 25 * k, 2.4 * k, Math.PI, 0, true);
        x.lineTo(9.4 * k, 6 * k);
        x.arc(6.1 * k, 6 * k, 3.3 * k, 0, Math.PI, true);
        x.lineTo(2.8 * k, 28 * k);
        x.arc(7.2 * k, 28 * k, 4.4 * k, Math.PI, 0, true);
        x.lineTo(11.6 * k, 10 * k);
      };
    x.lineCap = x.lineJoin = 'round';
    x.save();
    x.shadowColor = 'rgba(20,12,4,.6)';
    x.shadowBlur = 2.4 * d;
    x.shadowOffsetX = 1.2 * d;
    x.shadowOffsetY = 1.8 * d;
    for (const [col, wide, o] of [
      ['#4a443a', 1.9, 0],
      ['#8d8676', 1.2, -0.2],
      ['#ddd6c4', 0.45, -0.45],
    ]) {
      x.save();
      x.translate(o, o);
      x.strokeStyle = col;
      x.lineWidth = wide;
      path();
      x.stroke();
      x.restore();
      x.shadowColor = 'transparent';
    }
    x.restore();
    return { under: c };
  },
  // A short pencil stroke across a printed line, gone over once; or what is left of one when it has been rubbed out
  tick(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('tick' + id),
      gone = id.startsWith('rubbed'),
      cx = w / 2;
    x.lineCap = 'round';
    if (id.startsWith('ring')) {
      x.strokeStyle = 'rgba(38,38,44,.8)';
      for (const [k, o] of [
        [1.5, 0],
        [0.8, 0.8],
      ]) {
        x.lineWidth = k;
        x.beginPath();
        for (let a = -1.2; a < 5.5; a += 0.2)
          x.lineTo(
            cx + Math.cos(a) * (w / 2 - 2 + Math.sin(a * 2 + o) * 0.8),
            h / 2 + Math.sin(a) * (h / 2 - 2) + (a > 4.9 ? -(a - 4.9) * 2.4 : 0) + o * 0.5,
          );
        x.stroke();
      }
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 70; i++) {
        x.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.5})`;
        x.fillRect(r() * w, r() * h, 0.8, 0.8);
      }
      return { under: c };
    }
    const line = (o, k) => {
      x.beginPath();
      x.moveTo(cx + 1.5 + o + (r() - 0.5), 1 + r());
      x.quadraticCurveTo(cx + o + (r() - 0.3) * 1.4, h * 0.5, cx - 1.5 + o + (r() - 0.5), h - 1 - r());
      x.lineWidth = k;
      x.stroke();
    };
    x.lineCap = 'round';
    if (gone) {
      const g = x.createRadialGradient(cx, h / 2, 0, cx, h / 2, h * 0.5);
      g.addColorStop(0, 'rgba(246,248,244,.5)');
      g.addColorStop(1, 'rgba(246,248,244,0)');
      x.fillStyle = g;
      x.fillRect(cx - h / 2, 0, h, h);
      for (let i = 0; i < 5; i++) {
        x.strokeStyle = 'rgba(70,70,76,.07)';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(cx - 6 + r() * 3, h * (0.25 + r() * 0.5));
        x.lineTo(cx + 4 + r() * 4, h * (0.2 + r() * 0.5));
        x.stroke();
      }
    }
    x.strokeStyle = gone ? 'rgba(60,60,68,.3)' : 'rgba(38,38,44,.94)';
    line(0, gone ? 1.5 : 2.1);
    if (!gone) line(0.7, 1.1);
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < h * (gone ? 5 : 3); i++) {
      x.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.5})`;
      x.fillRect(cx - 4 + r() * 8, r() * h, 0.5 + r() * 0.7, 0.5 + r() * 0.7);
    }
    return { under: c };
  },
  // A page's corner turned down, for what isn't a single sheet
  ear(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      r = dice('ear' + id),
      t = tiles();
    x.save();
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(w, 0);
    x.lineTo(w, h);
    x.closePath();
    x.clip();
    x.fillStyle = '#d9cba8';
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = pat(x, t.tooth, 1, 1, r);
    x.fillRect(0, 0, w, h);
    const s = x.createLinearGradient(w / 2, h / 2, w, 0);
    s.addColorStop(0, 'rgba(60,38,14,.6)');
    s.addColorStop(0.4, 'rgba(60,38,14,0)');
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = s;
    x.fillRect(0, 0, w, h);
    x.restore();
    const f = () => {
      x.beginPath();
      x.moveTo(0, 0);
      x.quadraticCurveTo(w * 0.52, h * 0.48, w, h);
      x.quadraticCurveTo(w * 0.5, h * 0.96, 1.5, h - 1.5);
      x.quadraticCurveTo(h * 0.03, h * 0.5, 0, 0);
      x.closePath();
    };
    lay(
      x,
      () => {
        f();
        x.fillStyle = '#e9ddbf';
      },
      d,
      [[7, -2, 3, 0.5]],
    );
    card(x, f, r, '#f3e9d0', 0.8);
    const g = x.createLinearGradient(w * 0.52, h * 0.48, w * 0.16, h * 0.84);
    g.addColorStop(0, 'rgba(70,46,18,.3)');
    g.addColorStop(0.12, 'rgba(255,252,238,.55)');
    g.addColorStop(0.4, 'rgba(255,250,234,0)');
    g.addColorStop(1, 'rgba(90,62,26,.2)');
    f();
    x.fillStyle = g;
    x.fill();
    return { under: c };
  },
  // The card of the compass turns: a rose of eight points
  rose(id, w, h, d) {
    const [c, x] = begin(w, h, d),
      R = w / 2 - 6;
    x.translate(w / 2, h / 2);
    for (let i = 0; i < 72; i++) {
      const a = (i * TAU) / 72;
      x.strokeStyle = 'rgba(40,26,12,.7)';
      x.lineWidth = 0.5;
      x.beginPath();
      x.moveTo(Math.cos(a) * R, Math.sin(a) * R);
      x.lineTo(Math.cos(a) * (R - (i % 9 ? 2 : 4)), Math.sin(a) * (R - (i % 9 ? 2 : 4)));
      x.stroke();
    }
    for (const [L, W, o] of [
      [R * 0.56, 4, Math.PI / 4],
      [R * 0.92, 5.4, 0],
    ])
      for (let i = 0; i < 4; i++) {
        x.save();
        x.rotate(o + (i * Math.PI) / 2);
        const red = !o && i === 0;
        for (const s of [-1, 1]) {
          x.beginPath();
          x.moveTo(0, 0);
          x.lineTo(s * W, -W);
          x.lineTo(0, -L);
          x.closePath();
          x.fillStyle = s < 0 ? (red ? '#a8372a' : '#3a2b1a') : red ? '#d98a74' : '#e9dcbc';
          x.fill();
          x.strokeStyle = 'rgba(40,26,12,.85)';
          x.lineWidth = 0.6;
          x.stroke();
        }
        x.restore();
      }
    x.fillStyle = '#b88b3c';
    x.beginPath();
    x.arc(0, 0, 2.6, 0, TAU);
    x.fill();
    x.strokeStyle = 'rgba(50,30,6,.9)';
    x.stroke();
    return { under: c };
  },
};
