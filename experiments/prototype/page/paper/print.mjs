// What is printed, stamped or stuck on a sheet: engraved vignettes, rubber stamps, pins, penny stamps. All line work,
// drawn here.
import { dice, canvas, tiles, soft } from './stock.mjs';
const TAU = Math.PI * 2;

// An engraver's line: it swells and thins, and is never quite straight
export function cut(x, a, b, r, wide = 0.6) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.round(L / 9));
  let p = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      q = [
        a[0] + (b[0] - a[0]) * t + (i < n ? (r() - 0.5) * 0.45 : 0),
        a[1] + (b[1] - a[1]) * t + (i < n ? (r() - 0.5) * 0.45 : 0),
      ];
    x.lineWidth = wide * (0.7 + r() * 0.6);
    x.beginPath();
    x.moveTo(...p);
    x.lineTo(...q);
    x.stroke();
    p = q;
  }
}
// Shade a shape with parallel lines. at 0..1 across gives how close they lie
function hatch(x, poly, ang, gap, r, wide = 0.5) {
  x.save();
  x.beginPath();
  poly.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.closePath();
  x.clip();
  const X = poly.map(p => p[0]),
    Y = poly.map(p => p[1]),
    cx = (Math.min(...X) + Math.max(...X)) / 2,
    cy = (Math.min(...Y) + Math.max(...Y)) / 2,
    R = Math.hypot(Math.max(...X) - cx, Math.max(...Y) - cy) + 2,
    c = Math.cos(ang),
    s = Math.sin(ang);
  for (let d = -R; d < R; d += gap * (0.85 + r() * 0.3))
    cut(x, [cx - s * d - c * R, cy + c * d - s * R], [cx - s * d + c * R, cy + c * d + s * R], r, wide);
  x.restore();
}
const shape = (x, poly, fill) => {
  x.beginPath();
  poly.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.closePath();
  if (fill) {
    x.fillStyle = fill;
    x.fill();
  }
};
function smoke(x, X, Y, r, k = 1) {
  for (let i = 0; i < 26; i++) {
    const t = i / 26,
      cx = X + (t * 74 + r() * 5) * k,
      cy = Y - (9 + 15 * Math.sin(t * 1.7) + r() * 7) * k,
      R = (2 + t * 7) * k * (0.6 + r() * 0.6),
      a = r() * TAU;
    x.lineWidth = 0.4 + r() * 0.35;
    x.globalAlpha = 0.75 * (1 - t * 0.75);
    x.beginPath();
    x.arc(cx, cy, R, a, a + 1.6 + r() * 2.2);
    x.stroke();
  }
  x.globalAlpha = 1;
}
function tree(x, X, Y, R, r) {
  for (let i = 0; i < R * 5; i++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * R,
      px = X + Math.cos(a) * d,
      py = Y - R * 0.9 + Math.sin(a) * d * 0.85,
      dark = (Math.cos(a - 0.7) * d) / R;
    x.lineWidth = 0.35 + Math.max(0, dark) * 0.6;
    const l = 1.1 + r() * 1.6;
    x.beginPath();
    x.arc(px, py, l, a, a + 2.4);
    x.stroke();
  }
  cut(x, [X, Y], [X + 0.4, Y - R * 0.5], r, 1.2);
}
// A mill of many windows by its weir; the same plate serves the billheads of any works with storeys and a stack
export function millPlate(x, w, seed, ink, paper) {
  const r = dice('plate' + seed),
    k = w / 210;
  x.save();
  x.scale(k, k);
  x.strokeStyle = ink;
  x.lineCap = 'round';
  const L = 34,
    R = 156,
    T = 24,
    B = 70,
    sx = 22,
    sy = -9; // face, and the end wall going back
  smoke(x, 182, 7, r, 0.62);
  for (let i = 0; i < 9; i++)
    cut(x, [2 + r() * 26, 14 + i * 3.4], [22 + r() * 40, 14 + i * 3.4 + (r() - 0.5)], r, 0.28);
  tree(x, 17, 71, 11, r);
  tree(x, 27, 74, 7, r);
  tree(x, 203, 72, 9, r);
  shape(
    x,
    [
      [176, 72],
      [178.6, 6],
      [184.4, 6],
      [187, 72],
    ],
    paper,
  );
  hatch(
    x,
    [
      [181.5, 72],
      [181.5, 6],
      [184.4, 6],
      [187, 72],
    ],
    0,
    1.5,
    r,
    0.6,
  );
  hatch(
    x,
    [
      [176, 72],
      [178.6, 6],
      [181.5, 6],
      [181.5, 72],
    ],
    0,
    3.2,
    r,
    0.3,
  );
  cut(x, [176, 72], [178.6, 6], r, 0.6);
  cut(x, [187, 72], [184.4, 6], r, 1);
  cut(x, [177.6, 6], [185.4, 6], r, 1.6);
  cut(x, [178, 10], [185, 10], r, 0.8);
  const face = [
      [L, T],
      [R, T],
      [R, B],
      [L, B],
    ],
    end = [
      [R, T],
      [R + sx, T + sy],
      [R + sx, B + sy * 0.3],
      [R, B],
    ],
    roof = [
      [L - 1, T],
      [L + 9, T - 11],
      [R + 9, T - 16],
      [R + 1, T],
    ];
  shape(x, end, paper);
  hatch(x, end, Math.PI / 2 + 0.02, 1.25, r, 0.6);
  hatch(x, end, -0.3, 2.6, r, 0.4);
  shape(x, face, paper);
  hatch(x, face, 0, 2.3, r, 0.22);
  shape(
    x,
    [
      [R + 1, T],
      [R + 9, T - 16],
      [R + sx, T + sy],
    ],
    paper,
  );
  hatch(
    x,
    [
      [R + 1, T],
      [R + 9, T - 16],
      [R + sx, T + sy],
    ],
    Math.PI / 2,
    1.3,
    r,
    0.55,
  );
  shape(x, roof, paper);
  hatch(x, roof, 1.95, 1.7, r, 0.42);
  for (const [a, b] of [
    [roof[0], roof[1]],
    [roof[1], roof[2]],
    [roof[2], roof[3]],
    [roof[3], roof[0]],
    [face[1], face[2]],
    [face[2], face[3]],
    [face[3], face[0]],
    [end[1], end[2]],
    [end[2], end[3]],
  ])
    cut(x, a, b, r, 0.8);
  x.fillStyle = ink;
  for (let f = 0; f < 4; f++)
    for (let i = 0; i < 13; i++) {
      const wx = L + 5.2 + i * 9,
        wy = T + 4 + f * 11.4;
      if (f === 3 && i === 6) {
        x.fillRect(wx - 1.2, wy, 6.6, 8.6);
        continue;
      }
      x.globalAlpha = 0.82;
      x.fillRect(wx, wy, 3.9, 6);
      x.globalAlpha = 1;
      x.strokeStyle = paper;
      x.lineWidth = 0.5;
      x.beginPath();
      x.moveTo(wx + 1.95, wy);
      x.lineTo(wx + 1.95, wy + 6);
      x.moveTo(wx, wy + 2.8);
      x.lineTo(wx + 3.9, wy + 2.8);
      x.stroke();
      x.strokeStyle = ink;
      cut(x, [wx - 0.5, wy + 6.7], [wx + 4.6, wy + 6.7], r, 0.5);
    }
  shape(
    x,
    [
      [88, T],
      [88, T - 21],
      [95, T - 26],
      [102, T - 21],
      [102, T],
    ],
    paper,
  );
  hatch(
    x,
    [
      [95, T],
      [95, T - 25],
      [102, T - 21],
      [102, T],
    ],
    Math.PI / 2,
    1.4,
    r,
    0.5,
  );
  for (const [a, b] of [
    [
      [88, T],
      [88, T - 21],
    ],
    [
      [88, T - 21],
      [95, T - 26],
    ],
    [
      [95, T - 26],
      [102, T - 21],
    ],
    [
      [102, T - 21],
      [102, T],
    ],
  ])
    cut(x, a, b, r, 0.7);
  x.beginPath();
  x.arc(94.6, T - 14, 3, 0, TAU);
  x.lineWidth = 0.6;
  x.stroke();
  // Low sheds, the bank, a cart, the water
  shape(
    x,
    [
      [L - 1, 71],
      [L - 1, 60],
      [L + 9, 55],
      [L + 26, 60],
      [L + 26, 71],
    ],
    paper,
  );
  hatch(
    x,
    [
      [L - 1, 60],
      [L + 9, 55],
      [L + 26, 60],
    ],
    1.2,
    1.5,
    r,
    0.45,
  );
  cut(x, [L - 1, 71], [L - 1, 60], r, 0.7);
  cut(x, [L - 1, 60], [L + 9, 55], r, 0.7);
  cut(x, [L + 9, 55], [L + 26, 60], r, 0.7);
  cut(x, [L + 26, 60], [L + 26, 71], r, 0.7);
  for (let i = 0; i < 46; i++) {
    const u = r() * 208,
      v = 71 + r() * 4;
    cut(x, [u, v], [u + 4 + r() * 16, v + (r() - 0.5) * 0.6], r, 0.35);
  }
  for (let i = 0; i < 74; i++) {
    const v = 78 + (i / 74) ** 1.25 * 15,
      u = 8 + r() * 178 + (v - 78) * 0.5;
    cut(x, [u, v], [u + 5 + r() * (34 - (v - 78)), v + (r() - 0.5) * 0.4], r, 0.3 + (v < 81 ? 0.35 : 0));
  }
  for (let i = 0; i < 20; i++) cut(x, [118 + i * 2.4, 75.5], [117 + i * 2.6, 81 + r() * 2], r, 0.4);
  x.beginPath();
  x.arc(121, 70.5, 2.4, 0, TAU);
  x.arc(129, 70.5, 2.4, 0, TAU);
  x.lineWidth = 0.7;
  x.stroke();
  x.fillStyle = ink;
  x.fillRect(118.5, 65, 13, 3.4);
  x.fillRect(135, 66, 7, 3);
  x.fillRect(141, 63.4, 2.4, 3);
  for (const q of [135.6, 137, 140, 141]) cut(x, [q, 69], [q + 0.3, 73], r, 0.7);
  x.restore();
}
// Rubber stamp: ink thick at the rim and starved in the middle, a letter or two missing
export function stamp(
  lines,
  seed,
  { ink = '#5b3f86', w = 150, h = 58, dpr = 2, round = true, wet = 1, font = '"Old Standard"' } = {},
) {
  const c = canvas((w + 8) * dpr, (h + 8) * dpr),
    x = soft(c),
    r = dice('stamp' + seed),
    t = tiles();
  x.scale(dpr, dpr);
  x.translate(4, 4);
  x.strokeStyle = x.fillStyle = ink;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (const [i, l] of [
    [0, 2.1],
    [4.2, 0.8],
  ]) {
    x.lineWidth = l;
    x.beginPath();
    round ? x.ellipse(w / 2, h / 2, w / 2 - i, h / 2 - i, 0, 0, TAU) : x.roundRect(i, i, w - 2 * i, h - 2 * i, 3);
    x.stroke();
  }
  lines.forEach(([s, size, y, gap = 1]) => {
    x.font = `700 ${size}px ${font}`;
    x.letterSpacing = gap + 'px';
    x.fillText(s, w / 2 + gap / 2, h * y);
  });
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-out';
  const d = x.getImageData(0, 0, c.width, c.height),
    p = d.data,
    m = t.n,
    ox = (r() * m) | 0,
    bare = r() * TAU;
  for (let j = 0; j < c.height; j++)
    for (let i = 0; i < c.width; i++) {
      const q = (j * c.width + i) * 4 + 3;
      if (!p[q]) continue;
      const u = Math.floor(i / dpr),
        v = Math.floor(j / dpr),
        a = t.patch.c[((v * 3) % m) * m + ((u * 3 + ox) % m)],
        b = t.patch.e[((v * 7) % m) * m + ((u * 7 + ox) % m)],
        side = 0.5 + 0.5 * Math.cos(bare) * (i / c.width - 0.5) * 2 + 0.3 * Math.sin(bare) * (j / c.height - 0.5) * 2;
      p[q] *=
        Math.max(
          0.12 * wet,
          Math.min(Math.min(1, 0.86 * wet), wet * (0.35 + a * 0.5 + side * 0.35 - (b > 0.62 ? (b - 0.62) * 2.2 : 0))),
        ) * (r() < 0.05 ? 0.5 : 1);
    }
  x.globalCompositeOperation = 'source-over';
  x.putImageData(d, 0, 0);
  return { img: c, w: w + 8, h: h + 8 };
}
export const setDown = (x, s, X, Y, turn, a = 1) => {
  x.save();
  x.translate(X, Y);
  x.rotate(turn);
  x.globalAlpha = a;
  x.globalCompositeOperation = 'multiply';
  x.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
  x.restore();
};
// A brass pin through the paper: in, under, and out again
export function pin(x, X, Y, turn = 0, l = 30) {
  x.save();
  x.translate(X, Y);
  x.rotate(turn);
  x.lineCap = 'round';
  x.shadowColor = 'rgba(30,18,4,.55)';
  x.shadowBlur = 3;
  x.shadowOffsetX = 2;
  x.shadowOffsetY = 3;
  x.strokeStyle = '#8d8a80';
  x.lineWidth = 1.5;
  x.beginPath();
  x.moveTo(-l / 2, 0);
  x.lineTo(-l * 0.14, 0);
  x.moveTo(l * 0.2, 0);
  x.lineTo(l / 2, 0);
  x.stroke();
  x.shadowColor = 'transparent';
  x.strokeStyle = '#f3f1e8';
  x.lineWidth = 0.5;
  x.beginPath();
  x.moveTo(-l / 2, -0.4);
  x.lineTo(-l * 0.14, -0.4);
  x.moveTo(l * 0.2, -0.4);
  x.lineTo(l / 2, -0.4);
  x.stroke();
  x.fillStyle = 'rgba(50,32,10,.5)';
  for (const q of [-l * 0.13, l * 0.19]) {
    x.beginPath();
    x.ellipse(q, 0.2, 1.5, 0.9, 0, 0, TAU);
    x.fill();
  }
  const g = x.createRadialGradient(-l / 2 - 1, -1.2, 0.3, -l / 2, 0, 3.2);
  g.addColorStop(0, '#fffdf0');
  g.addColorStop(0.4, '#c9c6ba');
  g.addColorStop(1, '#6d6a60');
  x.shadowColor = 'rgba(30,18,4,.6)';
  x.shadowBlur = 3;
  x.fillStyle = g;
  x.beginPath();
  x.arc(-l / 2, 0, 2.9, 0, TAU);
  x.fill();
  x.restore();
}
// Green office string through a punched corner
export function lace(x, X, Y, r) {
  x.save();
  for (const [a, b] of [
    [0, 0],
    [13, 9],
  ]) {
    const g = x.createRadialGradient(X + a, Y + b, 0, X + a, Y + b, 3.4);
    g.addColorStop(0, '#1d150a');
    g.addColorStop(0.75, '#4a3a20');
    g.addColorStop(1, 'rgba(90,70,40,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(X + a, Y + b, 3.4, 0, TAU);
    x.fill();
  }
  x.lineCap = 'round';
  const go = () => {
    x.beginPath();
    x.moveTo(X, Y);
    x.bezierCurveTo(X + 3, Y - 4, X + 11, Y + 2, X + 13, Y + 9);
    x.moveTo(X, Y);
    x.bezierCurveTo(X - 9, Y - 5, X - 16, Y - 2, X - 24, Y - 13);
    x.moveTo(X, Y);
    x.bezierCurveTo(X - 6, Y + 6, X - 14, Y + 6, X - 27, Y + 9);
  };
  x.shadowColor = 'rgba(20,14,4,.5)';
  x.shadowBlur = 3;
  x.shadowOffsetX = 1.5;
  x.shadowOffsetY = 2.5;
  x.strokeStyle = '#2f4a33';
  x.lineWidth = 2.6;
  go();
  x.stroke();
  x.shadowColor = 'transparent';
  x.strokeStyle = '#6f8f6a';
  x.lineWidth = 0.9;
  x.setLineDash([1.4, 2.2]);
  go();
  x.stroke();
  x.setLineDash([]);
  x.strokeStyle = '#c9b06a';
  x.lineWidth = 3;
  for (const [a, b, c, d] of [
    [-24, -13, -27, -16.5],
    [-27, 9, -31.5, 9.8],
  ]) {
    x.beginPath();
    x.moveTo(X + a, Y + b);
    x.lineTo(X + c, Y + d);
    x.stroke();
  }
  x.restore();
}
