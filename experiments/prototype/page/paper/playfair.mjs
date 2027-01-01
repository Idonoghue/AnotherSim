// A chart after William Playfair's Commercial and Political Atlas: two lines, and the space between them washed by
// hand, one colour for the balance in favour and one for the balance against.
// The figures are exact. The curve goes through every month's figure and never past it; only the wash and the
// engraver's lines are uneven.
//   plate({ w, h, rows: [{ t, a, b }], when, ...words }, dpr) -> { canvas, svg, at(px) -> row number, x(i), y(v) }
import { dice, canvas, tiles, soft, pen } from './stock.mjs';
import { cut } from './print.mjs';
import { inking } from './inkwell.mjs';
export const BLUE = '#256a96',
  RED = '#b03a2e',
  INK = '#2d2419';
const nice = x => {
  const p = 10 ** Math.floor(Math.log10(x)),
    m = x / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};
// Through every point, level where the figures turn (Fritsch and Carlson), so nothing is drawn that wasn't so
function smooth(Y) {
  const n = Y.length,
    d = Y.slice(1).map((y, i) => y - Y[i]),
    m = Y.map((_, i) =>
      i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]),
    );
  return u => {
    const i = Math.max(0, Math.min(n - 2, Math.floor(u))),
      t = u - i,
      a = t * t,
      b = a * t;
    return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * m[i + 1];
  };
}

export function plate(o, dpr = 1) {
  const { w, h, rows } = o,
    n = rows.length,
    small = o.small,
    r = dice('plate' + rows[0].t + ':' + n),
    all = rows.flatMap(q => [q.a, q.b]),
    low = Math.min(...all),
    high = Math.max(...all),
    L = 13,
    R = w - 55,
    T = 13,
    B = h - (o.small && !o.apart ? 27 : 45);
  let lo = low < high * 0.45 ? Math.min(0, low) : null,
    step = nice((high - (lo ?? low * 0.9)) / (o.small ? 2.4 : 4.2));
  if (lo === null) lo = Math.max(0, Math.floor((low - (high - low) * 0.5) / step) * step);
  const top = high + (high - lo) * (o.small ? 0.7 : 0.62),
    hi = Math.ceil(top / step) * step;
  const five = step / (String(step)[0] === '2' ? 4 : 5);
  const X = i => L + ((R - L) * i) / (n - 1),
    Y = v => B - ((B - T) * (v - lo)) / (hi - lo),
    fa = smooth(rows.map(q => q.a)),
    fb = smooth(rows.map(q => q.b)),
    N = Math.round(R - L),
    S = Array.from({ length: N + 1 }, (_, i) => {
      const u = (i / N) * (n - 1),
        a = fa(u),
        b = fb(u);
      return { x: L + i, a: Y(a), b: Y(b), d: a - b };
    });
  const c = canvas(w * dpr, h * dpr),
    x = pen(c);
  x.scale(dpr, dpr);
  x.lineCap = 'round';
  // ---- The wash first, as the colourist's went under the reader's eye but over the engraving: transparent, pooling at
  // its edges, not quite meeting the line
  const t = tiles(),
    runs = [];
  for (let i = 0; i <= N; i++) {
    const s = S[i].d >= 0,
      q = runs.at(-1);
    if (q && q.s === s) q.to = i;
    else runs.push({ s, from: Math.max(0, i - 1), to: i });
  }
  for (const q of runs) {
    let up = 1e9,
      dn = 0;
    for (let i = q.from; i <= q.to; i++) {
      up = Math.min(up, S[i].a, S[i].b);
      dn = Math.max(dn, S[i].a, S[i].b);
    }
    const bx = Math.floor(S[q.from].x - 5),
      by = Math.floor(up - 6),
      bw = S[q.to].x - bx + 6,
      bh = dn - by + 7,
      k = canvas(bw * dpr, bh * dpr),
      y = soft(k),
      jig = Array.from({ length: 40 }, () => (r() - 0.5) * 2.4),
      J = i => {
        const u = (i / N) * 34,
          f = Math.floor(u);
        return jig[f] + (jig[f + 1] - jig[f]) * (u - f);
      },
      col = q.s ? '58,120,142' : '196,84,62';
    y.scale(dpr, dpr);
    y.translate(1.1 - bx, -0.7 - by);
    y.beginPath();
    for (let i = q.from; i <= q.to; i += 3) y.lineTo(S[i].x, S[i].a + J(i));
    y.lineTo(S[q.to].x, S[q.to].a);
    y.lineTo(S[q.to].x, S[q.to].b);
    for (let i = q.to; i >= q.from; i -= 3) y.lineTo(S[i].x, S[i].b + J(N - i) * 0.8);
    y.closePath();
    y.fillStyle = `rgba(${col},.42)`;
    y.fill();
    y.save();
    y.clip();
    for (const [l, a] of [
      [13, 0.07],
      [6, 0.12],
      [2.2, 0.3],
    ]) {
      y.lineWidth = l;
      y.strokeStyle = `rgba(${col},${a})`;
      y.stroke();
    }
    y.restore();
    const e = y.getImageData(0, 0, k.width, k.height),
      p = e.data,
      m = t.n,
      ox = (r() * m) | 0;
    for (let j = 0; j < k.height; j++)
      for (let i = 0; i < k.width; i++) {
        const z = (j * k.width + i) * 4 + 3;
        if (p[z]) {
          const u = Math.floor(i / dpr),
            v = Math.floor(j / dpr);
          p[z] *=
            0.5 +
            0.62 * t.patch.d[((v * 2) % m) * m + ((u * 2 + ox) % m)] +
            0.3 * t.patch.c[((v * 3) % m) * m + ((u + ox) % m)];
        }
      }
    y.setTransform(1, 0, 0, 1, 0, 0);
    y.putImageData(e, 0, 0);
    x.globalCompositeOperation = 'multiply';
    x.drawImage(k, bx, by, k.width / dpr, k.height / dpr);
    x.globalCompositeOperation = 'source-over';
  }
  // ---- Engraving: fine lines for the small steps, heavy ones for the large
  x.strokeStyle = INK;
  const month = i => rows[i].month,
    wide = (R - L) / (n - 1);
  x.globalAlpha = 0.3;
  for (let v = lo; v <= hi + 0.01; v += five)
    if (Math.abs(v / step - Math.round(v / step)) > 0.01) cut(x, [L, Y(v)], [R, Y(v)], r, 0.4);
  for (let i = 1; i < n - 1; i++)
    if (month(i) && (wide > 6 || month(i) % 3 === 0)) cut(x, [X(i), T], [X(i), B], r, 0.4);
  x.globalAlpha = 0.62;
  for (let v = lo + step; v < hi - 0.01; v += step) cut(x, [L, Y(v)], [R, Y(v)], r, 0.85);
  for (let i = 1; i < n - 1; i++) if (!month(i)) cut(x, [X(i), T], [X(i), B], r, 1.05);
  x.globalAlpha = 1;
  // Fine dots over the balance against, so it can be told without its colour
  x.fillStyle = INK;
  for (const q of runs)
    if (!q.s)
      for (let i = q.from + 2; i < q.to; i += 4) {
        const s = S[i],
          a = Math.min(s.a, s.b) + 2.5;
        for (let v = Math.ceil(a / 4) * 4 + ((i / 4) % 2) * 2; v < Math.max(s.a, s.b) - 2; v += 4) {
          x.globalAlpha = 0.5;
          x.fillRect(s.x, v, 0.9, 0.9);
        }
      }
  x.globalAlpha = 1;
  // The two lines: a stroke of colour, then the engraver's own line at its middle
  for (const [k, col] of [
    ['b', RED],
    ['a', BLUE],
  ]) {
    x.lineJoin = 'round';
    for (const [l, a, dy] of [
      [4.6, 0.3, 0.8],
      [2.6, 0.85, 0],
    ]) {
      x.strokeStyle = col;
      x.globalAlpha = a;
      x.lineWidth = l;
      x.beginPath();
      S.forEach((s, i) => (i ? x.lineTo(s.x, s[k] + dy) : x.moveTo(s.x, s[k] + dy)));
      x.stroke();
    }
    x.globalAlpha = 0.85;
    x.strokeStyle = INK;
    x.lineWidth = 0.7;
    x.beginPath();
    S.forEach((s, i) => (i ? x.lineTo(s.x, s[k]) : x.moveTo(s.x, s[k])));
    x.stroke();
    x.globalAlpha = 1;
  }
  for (const [d, l] of [
    [0, 1.3],
    [3.4, 0.5],
  ])
    for (const [a, b] of [
      [
        [L - d, T - d],
        [R + d, T - d],
      ],
      [
        [R + d, T - d],
        [R + d, B + d],
      ],
      [
        [R + d, B + d],
        [L - d, B + d],
      ],
      [
        [L - d, B + d],
        [L - d, T - d],
      ],
    ])
      cut(x, a, b, r, l);
  // ---- Where the cartouche and the lettering can go without covering anything
  const cw = Math.min(258, (R - L) * (o.small ? 0.62 : 0.58)),
    ch = o.small ? 66 : 94,
    room = X0 => {
      let m = 1e9;
      for (const s of S) if (s.x > X0 - 6 && s.x < X0 + cw + 6) m = Math.min(m, Math.min(s.a, s.b) - T);
      return m;
    };
  let cx = L + 14,
    best = -1e9;
  for (let q = L + 12; q < R - cw - 10; q += 6) {
    const k = Math.min(room(q), ch + 24) - Math.abs(q + cw / 2 - (L + R) / 2) * 0.04;
    if (k > best) {
      best = k;
      cx = q;
    }
  }
  const cy = T + Math.max(7, Math.min(16, (room(cx) - ch) / 2));
  cartouche(x, cx, cy, cw, ch, r, o.paper || '#f0e6cd');
  // Lettering goes through the same inkwell as everything else on the sheet
  const FACE = {
      line: 'italic 400 $px "Old Standard"',
      area: '400 $px "Old Standard"',
      t1: '700 $px "Old Standard"',
      t2: '400 $px "Petit Formal"',
      t3: 'italic 400 $px "Old Standard"',
      n: '400 $px "Old Standard"',
      foot: 'italic 400 $px "Old Standard"',
    },
    lettering = [];
  const set = (text, cls, size, { x: u, y: v, mid, fit, pts }) => {
    const s = text.replace(/&amp;/g, '&'),
      font = FACE[cls].replace('$', size),
      ls = cls === 'area' ? size * 0.07 : 0,
      ink = { font, size, ls, how: 'print', dye: 'soot', wear: 0.8 };
    x.save();
    x.font = font;
    x.letterSpacing = ls + 'px';
    const b = x.measureText(s),
      up = b.fontBoundingBoxAscent;
    if (!pts) {
      const w1 = fit || b.width;
      lettering.push({ ...ink, s, x: mid ? u - w1 / 2 : u, y: v - up, w: w1, h: size * 1.3 });
    } else {
      let k = 0,
        gone = 0;
      const at = [];
      for (const ch of s) {
        const a = x.measureText(ch).width;
        while (
          k < pts.length - 2 &&
          gone + Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]) < 1e-6 + (at.sum || 0)
        ) {
          gone += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
          k++;
        }
        const [p, q] = [pts[k], pts[k + 1]],
          l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
          t = ((at.sum || 0) - gone) / l;
        at.push([ch, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.atan2(q[1] - p[1], q[0] - p[0])]);
        at.sum = (at.sum || 0) + a;
      }
      lettering.push({ ...ink, at: at.map(a => a) });
    }
    x.restore();
  };
  const taken = [],
    put = [],
    id = 'pf' + (o.id || 'a'),
    path = (name, pts) => {
      let d = '';
      pts.forEach(([u, v], i) => {
        d += (i ? 'L' : 'M') + u.toFixed(1) + ' ' + v.toFixed(1);
      });
      put.push(`<path id="${id + name}" d="${d}" fill="none"/>`);
      return `#${id + name}`;
    },
    hold = (from, to, y0) => from < cx + cw + 6 && to > cx - 6 && y0 < cy + ch + 8;
  const along = (name, k, text, size) => {
    const len = text.length * size * 0.5 + 10;
    let win = null;
    for (let i = 6; i + len < N - 4; i += 5)
      for (const up of [1, 0]) {
        let rough = 0,
          near = 1e9,
          sign = 0,
          a = S[i][k],
          z = S[Math.round(i + len)][k];
        for (let j = -4; j <= len + 4; j += 2) {
          const s = S[Math.round(i + j)],
            other = k === 'a' ? s.b : s.a,
            y = s[k],
            way = Math.sign(other - y) || sign;
          if (sign && way !== sign) near = -1;
          sign = way;
          rough = Math.max(rough, Math.abs(y - (a + ((z - a) * j) / len)));
          near = Math.min(
            near < 0 ? near : 1e9,
            near,
            up ? (other < y ? y - other : 1e9) : other > y ? other - y : 1e9,
            up ? y - T - 8 : B - y - 4,
          );
          if (up && hold(s.x, s.x, y - size)) near = -1;
          const m0 = up ? y - size - 5 : y + 2,
            m1 = m0 + size + 4;
          if (taken.some(([a, b, c, d]) => s.x > a - 5 && s.x < b + 5 && m1 > c && m0 < d)) near = -1;
        }
        const cost =
          (rough > 3 ? 300 : 0) +
          rough * 9 +
          Math.abs(z - a) * 0.5 +
          (near < size + 7 ? 200 + size * 3 - near : 0) +
          Math.abs(i / N - (k === 'a' ? 0.25 : 0.7)) * 8;
        if (!win || cost < win.cost) win = { cost, i, up, len };
      }
    if (!win || win.cost > 200) return false;
    const pts = [];
    for (let j = 0; j <= win.len + 14; j += 4) {
      const s = S[Math.min(N, Math.round(win.i + j))];
      let y = 0,
        c_ = 0;
      for (let q = -10; q <= 10; q += 5) {
        const z = S[Math.max(0, Math.min(N, Math.round(win.i + j + q)))];
        y += z[k];
        c_++;
      }
      pts.push([s.x, y / c_ + (win.up ? -5.5 : size + 2.5)]);
    }
    taken.push([
      L + win.i,
      L + win.i + win.len,
      Math.min(...pts.map(p => p[1])) - size,
      Math.max(...pts.map(p => p[1])) + 3,
    ]);
    set(text, 'line', size, { pts });
    return true;
  };
  const named = { true: false, false: false };
  for (const q of runs.slice().sort((a, b) => b.to - b.from - a.to + a.from)) {
    if (named[q.s]) continue;
    const words = q.s ? o.favour : o.against,
      mid = i => (S[i].a + S[i].b) / 2;
    for (const [size, two] of [
      [20, 0],
      [17, 0],
      [17, 1],
      [15, 1],
      [14, 0],
      [13, 1],
      [12, 1],
      [11.5, 1],
    ]) {
      const L2 = two ? words : [words.join(' ')],
        len = Math.max(...L2.map(t => t.length)) * size * 0.7,
        tall = size * (two ? 2.15 : 1.15) + 4;
      let win = null;
      for (let i = q.from + 3; i + len < q.to - 3; i += 3) {
        let up = -1e9,
          dn = 1e9;
        for (let j = 0; j <= len; j += 4) {
          const z = S[Math.round(i + j)];
          up = Math.max(up, Math.min(z.a, z.b));
          dn = Math.min(dn, Math.max(z.a, z.b));
        }
        if (dn - up > tall && (!win || dn - up > win.v)) win = { v: dn - up, i, y: (dn + up) / 2 };
      }
      if (!win) continue;
      const cx2 = S[Math.round(win.i + len / 2)].x;
      L2.forEach((t, n) =>
        set(t, 'area', size, { x: cx2, y: win.y + size * 0.34 + (two ? (n - 0.5) * size * 1.12 : 0), mid: 1 }),
      );
      taken.push([cx2 - len / 2, cx2 + len / 2, win.y - tall / 2, win.y + tall / 2]);
      named[q.s] = true;
      break;
    }
  }
  // A name that won't lie along its line stands near it, with a thin stroke to show which it means
  const beside = (k, text, size) => {
    const len = text.length * size * 0.47,
      z = k === 'a' ? 'b' : 'a';
    let win = null;
    for (let i = 5; i + len < N - 5; i += 6)
      for (let y = T + size + 4; y < B - 4; y += 5) {
        const u0 = L + i,
          y0 = y - size,
          y1 = y + 4;
        if (
          hold(u0, u0 + len, y0) ||
          taken.some(([a, b, c, d]) => u0 < b + 6 && u0 + len > a - 6 && y1 > c - 3 && y0 < d + 3)
        )
          continue;
        let clear = 1e9,
          best = null;
        for (let j = -6; j <= len + 6; j += 4) {
          const q = S[Math.max(0, Math.min(N, Math.round(i + j)))];
          for (const e of [q.a, q.b]) clear = Math.min(clear, Math.max(y0 - e, e - y1));
          const far = Math.max(y0 - q[k], q[k] - y1);
          if (
            j > 8 &&
            j < len - 8 &&
            (!best || far < best.far) &&
            !(Math.min(y, q[k]) < q[z] && Math.max(y, q[k]) > q[z])
          )
            best = { far, x: q.x, y: q[k], up: q[k] < y0 };
        }
        if (clear < 7 || !best || best.far > 46) continue;
        const cost = Math.abs(best.far - 13);
        if (!win || cost < win.cost) win = { ...best, cost, u0, y0, y1, ty: y };
      }
    if (!win) return false;
    set(text, 'line', size, { x: win.u0, y: win.ty });
    x.strokeStyle = INK;
    cut(x, [win.x, win.up ? win.y0 : win.y1], [win.x + 2, win.y + (win.up ? 2 : -2)], r, 0.7);
    taken.push([win.u0, win.u0 + len, win.y0, win.y1]);
    return true;
  };
  const lined = [
    ['a', o.inText],
    ['b', o.outText],
  ].map(([k, text]) => along(k, k, text, 14) || along(k, k, text, 12.5) || beside(k, text, 13.5));
  const [t1, t2, t3] = o.title;
  {
    const u = cx + cw / 2;
    if (o.small) {
      set(t1, 't1', 14.5, { x: u, y: cy + 33, mid: 1 });
      set(t3, 't3', 12, { x: u, y: cy + 48, mid: 1 });
    } else {
      set(t1, 't1', 20, { x: u, y: cy + 41, mid: 1, fit: cw * 0.68 });
      set(t2, 't2', 13.5, { x: u, y: cy + 59, mid: 1 });
      set(t3, 't3', 13, { x: u, y: cy + 75, mid: 1 });
    }
  }
  for (let v = lo; v <= hi + 0.01; v += step) set(o.money(v), 'n', 14.5, { x: R + 8, y: Math.max(T + 9, Y(v) + 4.5) });
  const years = [];
  for (let i = 0; i < n; i++) if (!month(i)) years.push(i);
  const names =
    years.length > 1 || (years.length && n > 14)
      ? years.map(i => [i, String(rows[i].year)])
      : rows.map((q, i) => [i, o.when(q).slice(0, 3)]).filter((_, i) => i % Math.ceil(n / 8) === 0);
  if (names[0]?.[0] > 26 / wide && names[0][1].length === 4) {
    const free = X(names[0][0]) - L;
    if (free > 96) names.unshift([0, o.when(rows[0])]);
    else if (free > 56) names.unshift([0, String(rows[0].year)]);
  }
  let end = -99;
  for (const [i, s] of names) {
    const u = X(i);
    if (u - end < 34 || u > R - 8) continue;
    set(s, 'n', 14.5, { x: u, y: B + 17, mid: i ? 1 : 0 });
    end = u + (i ? 0 : s.length * 5);
  }
  if (!small || o.apart)
    set(`Divided into ${wide > 6 ? 'months' : 'quarters'}, and into ${o.money(five)} each. ${o.apart}`, 'foot', 11.5, {
      x: (L + R) / 2 + 10,
      y: h - 9,
      mid: 1,
    });
  return {
    canvas: c,
    ink: inking({ w, h, d: dpr, seed: 'plate' + n, runs: lettering, m: 12 }),
    svg: `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><g class="pf-at"><line y1="${T}" y2="${B}"/><circle class="a" r="3.6"/><circle class="b" r="3.6"/></g></svg>`,
    box: { L, R, T, B, lo, hi, n },
  };
}
// Where a month and a sum lie on the plate, from the box it was drawn in (which can be sent from the worker)
export const scale = ({ L, R, T, B, lo, hi, n }) => ({
  x: i => L + ((R - L) * i) / (n - 1),
  y: v => B - ((B - T) * (v - lo)) / (hi - lo),
  at: px => Math.max(0, Math.min(n - 1, Math.round(((px - L) / (R - L)) * (n - 1)))),
});
// An oval shield with leaves about it, as the engravers of the time framed a title
function cartouche(x, X, Y, w, h, r, paper) {
  const cx = X + w / 2,
    cy = Y + h / 2,
    a = w / 2 - 7,
    b = h / 2 - 5,
    on = (t, k = 0) => [cx + Math.cos(t) * (a + k), cy + Math.sin(t) * (b + k)];
  x.save();
  x.beginPath();
  x.ellipse(cx, cy, a + 5, b + 4.5, 0, 0, Math.PI * 2);
  x.fillStyle = paper;
  x.fill();
  x.strokeStyle = INK;
  for (let t = -0.55; t < 2.1; t += 0.034) {
    const p = on(t, 1.2),
      q = on(t + 0.02, 3 + 2.6 * Math.sin(((t + 0.55) / 2.65) * Math.PI));
    cut(x, p, q, r, 0.55);
  }
  for (const [k, l] of [
    [0, 1.2],
    [-3.4, 0.5],
  ]) {
    x.lineWidth = l;
    x.beginPath();
    x.ellipse(cx, cy, a + k, b + k, 0, 0, Math.PI * 2);
    x.stroke();
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const t = Math.PI / 2 + s * (0.2 + i * 0.115),
        [u, v] = on(t, 3),
        l = 9 - i * 0.45,
        g = t + s * 1.1;
      x.lineWidth = 0.7;
      for (const d of [-0.42, 0.42]) {
        const e = [u + Math.cos(g + d) * l, v + Math.sin(g + d) * l * 0.8];
        x.beginPath();
        x.moveTo(u, v);
        x.quadraticCurveTo(u + Math.cos(g + d * 2.3) * l * 0.55, v + Math.sin(g + d * 2.3) * l * 0.5, ...e);
        x.quadraticCurveTo(u + Math.cos(g + d * 0.1) * l * 0.6, v + Math.sin(g + d * 0.1) * l * 0.5, u, v);
        x.fillStyle = d > 0 ? 'rgba(45,36,25,.62)' : paper;
        x.fill();
        x.stroke();
      }
    }
    x.lineWidth = 0.8;
    x.beginPath();
    x.moveTo(cx, Y + 5);
    x.bezierCurveTo(cx + s * 9, Y - 6, cx + s * 23, Y - 3, cx + s * 18, Y + 3.5);
    x.bezierCurveTo(cx + s * 15, Y + 6, cx + s * 13, Y + 1, cx + s * 17, Y + 0.5);
    x.stroke();
  }
  const [bx, by] = [cx, Y + h - 5];
  x.beginPath();
  x.ellipse(bx, by, 5, 3.4, 0, 0, Math.PI * 2);
  x.fillStyle = paper;
  x.fill();
  x.lineWidth = 0.9;
  x.stroke();
  x.restore();
}

// ---- The small plate of a town's sheet (page/figures/): one line or two over the years. Its name lies on the line,
// its last figure stands at its end, the years are along the foot, and there is nothing else to read.
//   lines({ w, h, rows: [{ t, v: [...] }], lines: [{ name, end, dye: 'red' | 'blue' }], least, says, bands?: [[from,
//   to, name]], seed }, dpr) -> { canvas, box }
const DYES = { red: [RED, '196,84,62'], blue: [BLUE, '58,120,142'] };
// A wash of colour laid by hand inside an outline: thin, uneven, darker where it pooled at the edge
export function wash(x, P, col, r, dpr, deep = 0.4) {
  const U = P.map(p => p[0]),
    V = P.map(p => p[1]),
    bx = Math.floor(Math.min(...U) - 3),
    by = Math.floor(Math.min(...V) - 3),
    bw = Math.ceil(Math.max(...U) - bx + 3),
    bh = Math.ceil(Math.max(...V) - by + 3),
    k = canvas(bw * dpr, bh * dpr),
    y = soft(k),
    t = tiles(),
    m = t.n,
    ox = (r() * m) | 0;
  y.scale(dpr, dpr);
  y.translate(-bx, -by);
  y.beginPath();
  P.forEach(p => y.lineTo(...p));
  y.closePath();
  y.fillStyle = `rgba(${col},${deep})`;
  y.fill();
  y.save();
  y.clip();
  for (const [l, a] of [
    [9, 0.08],
    [2.4, 0.26],
  ]) {
    y.lineWidth = l;
    y.strokeStyle = `rgba(${col},${a})`;
    y.stroke();
  }
  y.restore();
  const e = y.getImageData(0, 0, k.width, k.height),
    p = e.data;
  for (let j = 0; j < k.height; j++)
    for (let i = 0; i < k.width; i++) {
      const z = (j * k.width + i) * 4 + 3;
      if (p[z]) {
        const u = Math.floor(i / dpr),
          v = Math.floor(j / dpr);
        p[z] *=
          0.5 +
          0.62 * t.patch.d[((v * 2) % m) * m + ((u * 2 + ox) % m)] +
          0.3 * t.patch.c[((v * 3) % m) * m + ((u + ox) % m)];
      }
    }
  y.setTransform(1, 0, 0, 1, 0, 0);
  y.putImageData(e, 0, 0);
  x.save();
  x.globalCompositeOperation = 'multiply';
  x.drawImage(k, bx, by, k.width / dpr, k.height / dpr);
  x.restore();
}
export function lines(o, dpr = 1) {
  const { w, h, rows, bands } = o,
    n = rows.length,
    r = dice('lines' + o.seed),
    c = canvas(w * dpr, h * dpr),
    x = pen(c),
    runs = [];
  x.scale(dpr, dpr);
  x.lineCap = x.lineJoin = 'round';
  const set = (s, size, u, v, { mid, right, style = '', dye = 'soot' } = {}) => {
      const font = `${style} ${size}px "Old Standard"`.trim();
      x.font = font;
      const b = x.measureText(s);
      runs.push({
        s,
        font,
        size,
        ls: 0,
        how: 'print',
        dye,
        wear: 0.8,
        x: u - (mid ? b.width / 2 : right ? b.width : 0),
        y: v - b.fontBoundingBoxAscent,
        w: b.width,
        h: size * 1.3,
      });
      return b.width;
    },
    wide = (s, font) => {
      x.font = font;
      return x.measureText(s).width;
    };
  const top = bands ? 1 : Math.max(o.least || 0, ...rows.flatMap(q => q.v)) * 1.12,
    step = bands
      ? 1
      : [1, 2, 5, 10, 20, 50].map(k => k * 10 ** Math.floor(Math.log10(top / 4))).find(k => top / k <= 4),
    hi = bands ? 1 : Math.ceil(top / step) * step,
    ticks = bands ? [] : Array.from({ length: Math.round(hi / step) + 1 }, (_, i) => i * step);
  const L =
      8 +
      Math.ceil(
        Math.max(...(bands ? bands.map(b => b[2]) : ticks.map(o.says)).map(s => wide(s, '13.5px "Old Standard"'))),
      ),
    R = w - 10 - Math.ceil(Math.max(...o.lines.map(l => wide(l.end, '700 17px "Old Standard"')))),
    T = 7,
    B = h - 21,
    X = i => L + ((R - L) * i) / (n - 1),
    Y = v => B - ((B - T) * v) / hi;
  const N = Math.round(R - L),
    S = o.lines.map((_, k) => {
      const f = n > 2 ? smooth(rows.map(q => q.v[k])) : u => rows[0].v[k] + (rows[1].v[k] - rows[0].v[k]) * u;
      return Array.from({ length: N + 1 }, (_, i) => Y(Math.max(0, Math.min(hi, f((i / N) * (n - 1))))));
    });
  {
    const s = S[0],
      P = [];
    for (let i = 0; i <= N; i += 2) P.push([L + i, s[i]]);
    P.push([R, s[N]], [R, B], [L, B]);
    if (Math.max(...s.map(y => B - y)) > 1) wash(x, P, DYES[o.lines[0].dye][1], r, dpr, bands ? 0.28 : 0.4);
  }
  // The engraver's ground: a line for each figure of the scale, and one for each January
  const jan = rows.map((q, i) => (q.month ? -1 : i)).filter(i => i >= 0);
  x.strokeStyle = INK;
  x.globalAlpha = 0.5;
  for (const v of bands ? bands.map(b => b[0]) : ticks) if (v > 0 && v < hi) cut(x, [L, Y(v)], [R, Y(v)], r, 0.6);
  x.globalAlpha = 0.34;
  for (const i of jan) if (i > 0 && i < n - 1) cut(x, [X(i), T], [X(i), B], r, 0.6);
  x.globalAlpha = 1;
  o.lines.forEach((l, k) => {
    for (const [wd, a, dy] of [
      [4.4, 0.28, 0.8],
      [2.6, 0.9, 0],
    ]) {
      x.strokeStyle = DYES[l.dye][0];
      x.globalAlpha = a;
      x.lineWidth = wd;
      x.beginPath();
      S[k].forEach((y, i) => x.lineTo(L + i, y + dy));
      x.stroke();
    }
    x.globalAlpha = 1;
    x.fillStyle = DYES[l.dye][0];
    x.beginPath();
    x.arc(R, S[k][N], 3.6, 0, Math.PI * 2);
    x.fill();
  });
  x.strokeStyle = INK;
  for (const [d, l] of [
    [0, 1.1],
    [2.8, 0.45],
  ])
    for (const [a, b] of [
      [
        [L - d, T - d],
        [R + d, T - d],
      ],
      [
        [R + d, T - d],
        [R + d, B + d],
      ],
      [
        [R + d, B + d],
        [L - d, B + d],
      ],
      [
        [L - d, B + d],
        [L - d, T - d],
      ],
    ])
      cut(x, a, b, r, l);
  // The scale at the left, the last figures at the right, the years below
  if (bands) for (const [a, b, s] of bands) set(s, 13.5, L - 7, (Y(a) + Y(b)) / 2 + 4.5, { right: true });
  else for (const v of ticks) set(o.says(v), 13.5, L - 7, Math.max(T + 9, Y(v) + 4.5), { right: true });
  const E = o.lines.map((l, k) => ({ l, y: Math.max(T + 12, Math.min(B + 2, S[k][N] + 6)) })).sort((a, b) => a.y - b.y);
  if (E[1] && E[1].y - E[0].y < 17) {
    const m = Math.min(B - 6, (E[0].y + E[1].y) / 2);
    E[0].y = m - 8.5;
    E[1].y = m + 8.5;
  }
  for (const { l, y } of E) set(l.end, 17, R + 8, y, { style: '700', dye: l.dye });
  let free = -99;
  const foot =
    jan.length > 1 || (jan.length && n > 14)
      ? jan.map(i => [i, String(rows[i].year)])
      : rows
          .map((q, i) => [i, 'Jan Feb Mar Apr May June July Aug Sept Oct Nov Dec'.split(' ')[q.month]])
          .filter((_, i) => i % Math.ceil(n / 7) === 0);
  for (const [i, s] of foot) {
    const b = wide(s, '13.5px "Old Standard"'),
      u = Math.max(L + b / 2 - 3, X(i));
    if (u - b / 2 < free + 7 || u > R) continue;
    set(s, 13.5, u, B + 16, { mid: true });
    free = u + b / 2;
  }
  // Each name on its own line, where that runs evenest and nothing is in the way
  const put = [];
  o.lines.forEach((l, k) => {
    const size = 15,
      len = Math.ceil(wide(l.name, `italic ${size}px "Old Standard"`));
    let win = null;
    for (let i = 5; i + len < N - 5; i += 4)
      for (const up of [1, 0]) {
        let a = 1e9,
          b = -1e9;
        for (let j = -2; j <= len + 2; j += 3) {
          a = Math.min(a, S[k][i + j]);
          b = Math.max(b, S[k][i + j]);
        }
        const y0 = up ? a - size - 4 : b + 3,
          y1 = y0 + size + 2;
        if (y0 < T + 1 || y1 > B - 1) continue;
        let hit = put.some(q => i < q.b + 6 && i + len > q.a - 6 && y0 < q.y1 && y1 > q.y0);
        S.forEach((s, q) => {
          if (q !== k) for (let j = 0; j <= len; j += 3) if (s[i + j] > y0 - 3 && s[i + j] < y1 + 3) hit = true;
        });
        if (hit) continue;
        const cost = (b - a) * 2 + (up ? 0 : 8) + Math.abs(i + len / 2 - N * (k ? 0.68 : 0.36)) * 0.06;
        if (!win || cost < win.cost) win = { cost, a: i, b: i + len, y0, y1 };
      }
    if (win) {
      put.push(win);
      set(l.name, size, L + win.a, win.y1 - 4, { style: 'italic' });
    }
  });
  const ink = inking({ w, h, d: dpr, seed: 'lines' + o.seed, runs, m: 4 });
  x.drawImage(ink, -4, -4, w + 8, h + 8);
  return { canvas: c, box: { L, R, T, B, n, x: X } };
}
export const within = ({ L, R, n }, px) => Math.max(0, Math.min(n - 1, Math.round(((px - L) / (R - L)) * (n - 1))));
// A bar beside a figure: part of the room it has, washed, with an engraved edge
export function bar(c, w, h, part, dpr, seed) {
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const x = pen(c),
    r = dice('bar' + seed),
    W = Math.max(part > 0 ? 2 : 0, (w - 2) * Math.min(1, part));
  x.scale(dpr, dpr);
  x.strokeStyle = INK;
  x.lineCap = 'round';
  x.globalAlpha = 0.55;
  cut(x, [1, 1], [1, h - 1], r, 0.9);
  if (!W) return;
  const P = [
    [1, 2],
    [1 + W, 2],
    [1 + W, h - 2],
    [1, h - 2],
  ];
  wash(x, P, DYES.blue[1], r, dpr, 0.62);
  x.globalAlpha = 0.85;
  P.forEach((p, i) => cut(x, p, P[(i + 1) % 4], r, 0.7));
}

// ---- What is in hand, and how it is foreseen: the line of the years so far, and from today a range that opens as it
// goes, with the likeliest line dotted in it. Where an earlier forecast can be held against what came, its range stands
// as a bracket across the line. Flags along the foot: what falls due.
//   outlook({ w, h, past: [{ t, v }], ahead: [{ t, lo, mid, hi }], said: [{ t, lo, mid, hi, v, since }], dates: [{ t,
//   what,
//   amount }], at(t) -> { year, month }, money, title, paper }, dpr) -> { canvas, ink, svg, box }
// t is a month of the calendar; box.n months lie in it, beginning with box.t0
export function outlook(o, dpr = 1) {
  const { w, h, past, ahead, said, dates } = o,
    r = dice('outlook' + past[0].t + past.length),
    c = canvas(w * dpr, h * dpr),
    x = pen(c),
    runs = [];
  x.scale(dpr, dpr);
  x.lineCap = x.lineJoin = 'round';
  const t0 = past[0].t,
    now = past.at(-1),
    t1 = Math.max(now.t, ahead.at(-1)?.t ?? 0),
    all = [...past.map(q => q.v), ...ahead.flatMap(q => [q.lo, q.hi]), ...said.flatMap(q => [q.lo, q.hi])],
    low = Math.min(0, ...all),
    // Under a heading of its own it needs no title, nor the room for one (title: null)
    plain = !o.title,
    step = nice((Math.max(...all) - low) / (plain ? 2.6 : 4.2)),
    lo = Math.floor(low / step) * step,
    hi = Math.ceil((Math.max(...all) + (Math.max(...all) - lo) * (plain ? 0.08 : 0.5)) / step) * step,
    [L, R, T, B] = [13, w - 62, 13, h - 31],
    X = t => L + ((R - L) * (t - t0)) / Math.max(1, t1 - t0),
    Y = v => B - ((B - T) * (v - lo)) / (hi - lo),
    zero = Y(0);
  const set = (s, size, u, v, { mid, right, style = '', dye = 'soot', face = '"Old Standard"', fit } = {}) => {
    const font = `${style} ${size}px ${face}`.trim();
    x.font = font;
    const b = x.measureText(s),
      wide = fit || b.width;
    runs.push({
      ...{ s, font, size, ls: 0, how: 'print', dye, wear: 0.8, w: wide, h: size * 1.3 },
      x: u - (mid ? wide / 2 : right ? wide : 0),
      y: v - b.fontBoundingBoxAscent,
    });
    return b.width;
  };
  // The wash, down to nothing in hand
  const over = past.map(q => [X(q.t), Y(q.v)]);
  if (past.some(q => q.v > step * 0.05)) wash(x, [...over, [X(now.t), zero], [L, zero]], DYES.blue[1], r, dpr, 0.44);
  // The engraver's ground
  x.strokeStyle = INK;
  for (let v = lo; v <= hi + 0.01; v += step) {
    x.globalAlpha = Math.abs(v) < 0.01 && lo < 0 ? 0.95 : 0.55;
    if (v > lo && v < hi - 0.01) cut(x, [L, Y(v)], [R, Y(v)], r, Math.abs(v) < 0.01 && lo < 0 ? 1.5 : 0.8);
  }
  const years = [];
  for (let t = t0; t <= t1; t++) {
    const { month, year } = o.at(t);
    if (!month) years.push([t, year]);
    x.globalAlpha = month ? 0.24 : 0.6;
    if (t > t0 && t < t1 && (!month || (R - L) / (t1 - t0) > 6 || month % 3 === 0))
      cut(x, [X(t), T], [X(t), B], r, month ? 0.4 : 1);
  }
  x.globalAlpha = 1;
  // The range: closer strokes than a wash would be, for nothing of it is certain
  if (ahead.length) {
    const A = [{ t: now.t, lo: now.v, mid: now.v, hi: now.v }, ...ahead],
      P = [...A.map(q => [X(q.t), Y(q.hi)]), ...[...A].reverse().map(q => [X(q.t), Y(q.lo)])],
      shape = () => {
        x.beginPath();
        P.forEach(p => x.lineTo(...p));
        x.closePath();
      };
    wash(x, P, '176,140,70', r, dpr, 0.34);
    x.save();
    shape();
    x.clip();
    x.strokeStyle = INK;
    x.globalAlpha = 0.34;
    x.lineWidth = 0.7;
    for (let u = X(now.t) - h; u < R; u += 4.4) {
      x.beginPath();
      x.moveTo(u, h);
      x.lineTo(u + h, 0);
      x.stroke();
    }
    // Where there may be nothing left, it is red
    x.beginPath();
    x.rect(L, zero, R - L, B - zero);
    x.clip();
    x.globalAlpha = 0.5;
    x.fillStyle = RED;
    shape();
    x.fill();
    x.restore();
    x.strokeStyle = INK;
    x.globalAlpha = 0.6;
    x.lineWidth = 0.8;
    shape();
    x.stroke();
    x.globalAlpha = 0.95;
    x.lineWidth = 1.7;
    x.setLineDash([1.5, 4]);
    x.beginPath();
    A.forEach(q => x.lineTo(X(q.t), Y(q.mid)));
    x.stroke();
    x.setLineDash([]);
    x.globalAlpha = 0.9;
    cut(x, [X(now.t), T], [X(now.t), B], r, 1.2);
    x.globalAlpha = 1;
  }
  for (const [l, a, dy] of [
    [4.6, 0.3, 0.8],
    [2.6, 0.9, 0],
  ]) {
    x.strokeStyle = BLUE;
    x.globalAlpha = a;
    x.lineWidth = l;
    x.beginPath();
    over.forEach(([u, v]) => x.lineTo(u, v + dy));
    x.stroke();
  }
  x.globalAlpha = 1;
  // Foreseen once, and what came
  for (const q of said) {
    const u = X(q.t);
    x.strokeStyle = INK;
    cut(x, [u, Y(q.hi)], [u, Y(q.lo)], r, 1.1);
    for (const [v, k] of [
      [q.hi, 5],
      [q.lo, 5],
      [q.mid, 3],
    ])
      cut(x, [u - k, Y(v)], [u + k, Y(v)], r, 1.1);
    x.beginPath();
    x.arc(u, Y(q.v), 3.4, 0, 7);
    // Red if Finance was wrong, and not for what we have done since
    const due = q.v - (q.since ?? 0);
    x.fillStyle = due < q.lo || due > q.hi ? RED : '#f6eed9';
    x.fill();
    x.lineWidth = 1.3;
    x.stroke();
  }
  for (const [d, l] of [
    [0, 1.3],
    [3.4, 0.5],
  ])
    for (const [a, b] of [
      [
        [L - d, T - d],
        [R + d, T - d],
      ],
      [
        [R + d, T - d],
        [R + d, B + d],
      ],
      [
        [R + d, B + d],
        [L - d, B + d],
      ],
      [
        [L - d, B + d],
        [L - d, T - d],
      ],
    ])
      cut(x, a, b, r, l);
  // What falls due: bonds in red, with their sum, and the rest as small marks
  let free = -99;
  for (const d of dates) {
    const u = X(d.t),
      big = d.what === 'bonds';
    if (u > R + 1) continue;
    x.fillStyle = big ? RED : INK;
    x.beginPath();
    x.moveTo(u, B - 1);
    x.lineTo(u, B - (big ? 15 : 9));
    x.lineTo(u + (big ? 9 : 5), B - (big ? 11 : 6.6));
    x.lineTo(u, B - (big ? 7 : 4.4));
    x.fill();
    x.fillRect(u - 0.6, B - (big ? 15 : 9), 1.3, big ? 15 : 9);
    if (!big || u < free) continue;
    const s = o.money(d.amount),
      wide = s.length * 7.6,
      left = u + 14 + wide > R;
    set(s, 14, left ? u - 5 : u + 12, B - 6, { dye: 'red', style: '700', right: left });
    free = u + 14 + wide;
  }
  // The title, where the sheet is emptiest
  if (plain && ahead.length && R - X(now.t) > 90) set('Forecast', 15, X(now.t) + 9, T + 17, { style: 'italic' });
  const cw = Math.min(230, (R - L) * 0.5),
    ch = 78,
    tops = [...past.map(q => [X(q.t), Y(q.v)]), ...ahead.map(q => [X(q.t), Y(q.hi)])],
    clear = u => Math.min(...tops.filter(([v]) => v > u - 8 && v < u + cw + 8).map(([, v]) => v), B) - T;
  let cx = L + 12,
    best = -1e9;
  for (let u = L + 10; u < R - cw - 8; u += 8) {
    const k = Math.min(clear(u), ch + 22) - Math.abs(u + cw / 2 - (L + R) / 2) * 0.03;
    if (k > best) [best, cx] = [k, u];
  }
  const cy = T + Math.max(5, Math.min(14, (clear(cx) - ch) / 2));
  if (!plain) {
    cartouche(x, cx, cy, cw, ch, r, o.paper || '#f0e6cd');
    const [t1_, t2_] = o.title;
    set(t1_, 20, cx + cw / 2, cy + 39, { mid: true, style: '700' });
    x.font = '12.5px "Petit Formal"';
    set(t2_, 12.5, cx + cw / 2, cy + 57, {
      ...{ mid: true, face: '"Petit Formal"', fit: Math.min(x.measureText(t2_).width, cw * 0.76) },
    });
  }
  for (let v = lo; v <= hi + 0.01; v += step) set(o.money(v), 14.5, R + 8, Math.max(T + 9, Y(v) + 4.5));
  free = -99;
  for (const [t, y] of years) {
    const u = X(t);
    if (u - free < 36 || u > R - 8) continue;
    set(String(y), 14.5, u, B + 18, { mid: u > L + 16 });
    free = u;
  }
  return {
    canvas: c,
    ink: inking({ w, h, d: dpr, seed: 'outlook' + past.length, runs, m: 12 }),
    svg: `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><g class="pf-at"><line y1="${T}" y2="${B}"/><circle class="a" r="3.6"/><circle class="b" r="3.6"/></g></svg>`,
    box: { L, R, T, B, lo, hi, n: t1 - t0 + 1, t0 },
  };
}
