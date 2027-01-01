// Paper, made in code: fibre, tone, folds, worn edges, dog ears, stains. A sheet is drawn once on a canvas of its own
// and kept, so nothing here runs while the picture does.
// The same seed always gives the same sheet. No images are loaded and nothing is copied from anywhere.
const TAU = Math.PI * 2,
  clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const hash = (...k) => {
  let h = 2166136261;
  for (const c of k.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
};
export const dice = s => {
  let a = typeof s === 'number' ? s : hash(s);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const page = typeof document !== 'undefined';
export const canvas = (w, h) => {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  if (!page) return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
// in the worker, without the graphics card: it belongs to the picture
export const pen = c => c.getContext('2d', { willReadFrequently: !page });
// for canvases whose pixels we read or write: kept off the graphics card, which is busy with the picture
export const soft = c => c.getContext('2d', { willReadFrequently: true });
export const M = 46; // room round a sheet for its shadow and rough edges

// Smooth noise that repeats every n pixels, `cells` bumps across
function cloud(n, cells, r) {
  const g = Float32Array.from({ length: cells * cells }, r),
    o = new Float32Array(n * n),
    k = cells / n,
    X = new Int32Array(n),
    F = new Float32Array(n);
  for (let x = 0; x < n; x++) {
    X[x] = Math.floor(x * k);
    const f = x * k - X[x];
    F[x] = f * f * (3 - 2 * f);
  }
  for (let y = 0; y < n; y++) {
    const a = (X[y] % cells) * cells,
      b = ((X[y] + 1) % cells) * cells,
      v = F[y];
    for (let x = 0; x < n; x++) {
      const p = X[x] % cells,
        q = (X[x] + 1) % cells,
        u = F[x],
        t = g[a + p] + (g[a + q] - g[a + p]) * u,
        s = g[b + p] + (g[b + q] - g[b + p]) * u;
      o[y * n + x] = t + (s - t) * v;
    }
  }
  return o;
}
const paint = (n, f) => {
  const c = canvas(n, n),
    x = soft(c),
    d = x.createImageData(n, n),
    p = new Uint32Array(d.data.buffer);
  for (let i = 0; i < n * n; i++) p[i] = f(i % n, (i / n) | 0, i);
  x.putImageData(d, 0, 0);
  return c;
};
const rgba = (r, g, b, a = 255) =>
  ((a << 24) | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255)) >>> 0;
// A line round a circle that wanders and comes back to where it began
const wander = (r, n = 7, lo = 1) => {
  const W = Array.from({ length: n }, (_, i) => [i + lo, r() * TAU, (0.4 + r()) / (i + lo) ** 0.8]);
  return a => {
    let s = 0;
    for (const [f, p, k] of W) s += k * Math.cos(a * f + p);
    return s;
  };
};

let T = null;
export function tiles() {
  // about 60 ms, once
  if (T) return T;
  const r = dice('tiles'),
    n = 512,
    a = cloud(n, 256, r),
    b = cloud(n, 96, r),
    c = cloud(n, 5, r),
    d = cloud(n, 13, r),
    e = cloud(n, 31, r),
    grain = Float32Array.from({ length: n * n }, r);
  const tooth = paint(n, (x, y, i) => {
      const v = 255 - 15 * (0.5 * a[i] + 0.25 * b[i] + 0.25 * grain[i]) ** 1.6;
      return rgba(v, v - 1, v - 3);
    }),
    tx = soft(tooth);
  tx.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const x = r() * n,
      y = r() * n,
      l = 4 + r() * r() * 26,
      t = r() * TAU,
      k = (r() - 0.5) * 1.6,
      dark = r() < 0.55;
    tx.strokeStyle = dark ? `rgba(110,82,46,${0.03 + r() * 0.09})` : `rgba(255,255,252,${0.15 + r() * 0.3})`;
    tx.lineWidth = 0.5 + r() * 0.5;
    for (const ox of [0, -n, n])
      for (const oy of [0, -n, n]) {
        if (x + ox < -30 || x + ox > n + 30 || y + oy < -30 || y + oy > n + 30) continue;
        tx.beginPath();
        tx.moveTo(x + ox, y + oy);
        tx.quadraticCurveTo(
          x + ox + (Math.cos(t) * l) / 2 - (Math.sin(t) * k * l) / 3,
          y + oy + (Math.sin(t) * l) / 2 + (Math.cos(t) * k * l) / 3,
          x + ox + Math.cos(t) * l,
          y + oy + Math.sin(t) * l,
        );
        tx.stroke();
      }
  }
  const tone = paint(n, (x, y, i) => {
    const v = 0.5 * c[i] + 0.32 * d[i] + 0.18 * e[i],
      k = 1 - 0.085 * v ** 1.4;
    return rgba(255 * k, 254 * k ** 1.15, 252 * k ** 1.6);
  });
  const rag = canvas(n, n),
    rx = soft(rag);
  for (let i = 0; i < 260; i++) {
    const x = r() * n,
      y = r() * n,
      l = 1 + r() * 7,
      t = r() * TAU;
    rx.strokeStyle = ['rgba(70,48,24,.5)', 'rgba(120,84,40,.45)', 'rgba(60,70,100,.35)', 'rgba(130,60,40,.35)'][
      (r() * 4) | 0
    ];
    rx.lineWidth = 0.6 + r() * 0.8;
    rx.beginPath();
    rx.moveTo(x, y);
    rx.quadraticCurveTo(x + l * 0.6, y + (r() - 0.5) * 4, x + Math.cos(t) * l, y + Math.sin(t) * l);
    rx.stroke();
  }
  // How a sheet that has lain in a drawer catches the light: slopes of a gently cockled surface
  const m = 256,
    h1 = cloud(m, 4, r),
    h2 = cloud(m, 9, r),
    h3 = cloud(m, 23, r),
    H = i => h1[i] * 26 + h2[i] * 9 + h3[i] * 2.2,
    bump = new Float32Array(m * m);
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++)
      bump[y * m + x] =
        (H(y * m + ((x + 1) % m)) - H(y * m + x)) * 0.6 + (H(((y + 1) % m) * m + x) - H(y * m + x)) * 0.8;
  return (T = { n, tooth, tone, rag, grain: { a, g: grain }, patch: { c, d, e }, bump, m });
}
const tiled = (x, tile, scale, r) => {
  const p = x.createPattern(tile, 'repeat'),
    t = new DOMMatrix();
  t.translateSelf(r() * 500, r() * 500);
  t.scaleSelf(scale, scale);
  p.setTransform(t);
  return p;
};

// ---- Marks left on paper ----
export function ring(seed, R, { col = [104, 62, 24], dark = 1, k = 1 } = {}) {
  // the foot of a cup: a rim where the liquid dried, broken where the cup was lifted
  const r = dice('ring' + seed),
    S = Math.ceil(R + 16) * 2,
    wob = wander(r, 6, 2),
    gap = wander(r, 4),
    fine = wander(r, 26, 9),
    run = r() * TAU,
    c = paint(Math.round(S * k), (x, y) => {
      const X = x / k - S / 2,
        Y = y / k - S / 2,
        d = Math.hypot(X, Y),
        a = Math.atan2(Y, X),
        t = d - R - wob(a) * 1.1 - fine(a) * 0.35,
        m = clamp(0.5 + gap(a) * 0.42, 0.04, 1);
      if (t > 5 || (t < -26 && d > 1e3)) return 0;
      let v =
        m *
        (0.5 * Math.exp(-((t / 0.95) ** 2)) +
          (t < 0 ? 0.2 * Math.exp(t / 3.2) + 0.1 * Math.exp(-(((t + 6.5) / 1.1) ** 2)) : 0));
      v += t < 0 ? 0.028 * (1 + 0.5 * wob(a + d * 0.02)) : 0;
      const drip = Math.exp(-((Math.atan2(Math.sin(a - run), Math.cos(a - run)) / 0.07) ** 2));
      if (drip > 0.1 && t > 0) v += 0.16 * drip * clamp(1 - t / 5);
      return rgba(...col, clamp(v * dark) * 255);
    });
  c.k = k;
  return c;
}
export function spill(seed, R, { col = [120, 78, 34], dark = 1 } = {}) {
  // a splash that soaked in: pale in the middle, dark at the rim
  const r = dice('spill' + seed),
    S = Math.ceil(R * 1.5 + 8) * 2,
    w = wander(r, 6, 1),
    f = wander(r, 30, 8),
    w2 = wander(r, 5, 2);
  return paint(S, (x, y) => {
    const X = x - S / 2,
      Y = (y - S / 2) * 1.15,
      d = Math.hypot(X, Y),
      a = Math.atan2(Y, X),
      e = R * (1 + 0.13 * w(a)) + f(a) * 0.8 - d,
      e2 = R * 0.72 * (1 + 0.12 * w2(a)) + f(a + 1) * 0.7 - d;
    let v = e > 0 ? 0.06 + 0.24 * Math.exp(-e / 1.4) + 0.07 * Math.exp(-e / 9) : 0.12 * Math.exp(e / 0.8);
    if (e2 > 0) v += 0.02 + 0.07 * Math.exp(-e2 / 1.5);
    return v < 0.006 ? 0 : rgba(...col, clamp(v * dark) * 255);
  });
}
export function thumb(seed, R = 26, col = [58, 40, 24], dark = 1) {
  // a dirty thumb
  tiles();
  const r = dice('thumb' + seed),
    S = (R * 3) | 0,
    w = wander(r, 5),
    cx = S / 2 + (r() - 0.5) * 6,
    cy = S / 2 + R * 0.4;
  return paint(S, (x, y) => {
    const X = (x - S / 2) / R,
      Y = (y - S / 2) / (R * 1.32),
      d = X * X + Y * Y,
      a = Math.atan2(y - cy, x - cx);
    if (d > 1.1) return 0;
    const t = T.patch,
      q = ((y * 5) % T.n) * T.n + ((x * 5) % T.n),
      z = t.e[q],
      l = Math.hypot((x - cx) * 1.25, (y - cy) * 0.8) + 3.2 * w(a) + 5 * t.d[q],
      k = 0.5 + 0.5 * Math.sin(l * 1.9),
      press = clamp((1 - d) * 1.5) * clamp(1.5 * z - 0.15 + 0.25 * w(a));
    return rgba(...col, clamp(press * (0.1 + 0.09 * k) * dark) * 255);
  });
}

// ---- Edges ----
// How far each edge strays from straight, by how the sheet was made or treated
const EDGE = {
  cut: [0.3, 0.25, 0],
  worn: [0.8, 0.55, 0],
  deckle: [2.1, 1.1, 2.4],
  torn: [3.2, 1.6, 3.4],
  snipped: [0.25, 0.2, 0],
};
function bites(r, len) {
  const P = [[0, r() * 3]];
  for (let t = 0; t < len;) {
    t += 34 + r() * 70;
    const v = r() * 4.2;
    P.push([t, v]);
    if (r() < 0.45) P.push([t + 0.6, Math.max(0, v + (r() < 0.5 ? -1 : 1) * (0.8 + r() * 1.5))]);
  }
  return t => {
    let i = 1;
    while (i < P.length - 1 && P[i][0] < t) i++;
    const [a, u] = P[i - 1],
      [b, v] = P[i];
    return u + (v - u) * Math.max(0, Math.min(1, (t - a) / (b - a || 1)));
  };
}
function line1(r, len) {
  const k = [58, 17, 5.5].map(p => {
    const n = Math.ceil(len / p) + 3,
      g = Array.from({ length: n }, () => r() * 2 - 1);
    return t => {
      const u = t / p,
        i = Math.floor(u),
        f = u - i,
        s = f * f * (3 - 2 * f);
      return g[i] + (g[i + 1] - g[i]) * s;
    };
  });
  return t => k[0](t) * 0.5 + k[1](t) * 0.3 + k[2](t) * 0.35;
}
// Two outlines: the whole sheet, and its face, which stops short of a torn edge and leaves pale fibre showing
function outline(w, h, r, edges, dog, nicks) {
  const P = [],
    Q = [],
    S = [
      ['t', 0, 0, 1, 0, w],
      ['r', w, 0, 0, 1, h],
      ['b', w, h, -1, 0, w],
      ['l', 0, h, 0, -1, h],
    ],
    round = 1.2 + r() * 1.8;
  for (const [k, x0, y0, dx, dy, len] of S) {
    const [a, b, pale] = EDGE[edges[k] || edges.all || 'cut'],
      n1 = line1(r, len),
      n2 = line1(r, len),
      n3 = line1(r, len),
      cuts = Array.from({ length: nicks }, () => (r() < 0.5 ? [r() * len, 1.5 + r() * 3, 1 + r() * 2.6] : null)).filter(
        Boolean,
      );
    const bite = (edges[k] || edges.all) === 'snipped' ? bites(r, len) : null;
    for (let t = round; t <= len - round; t += 2.2) {
      let o = a * n1(t) + b * n2((t * 1.7) % len) + (bite ? bite(t) : 0);
      for (const [at, wide, deep] of cuts) o += deep * clamp(1 - Math.abs(t - at) / wide);
      const c = Math.min(t, len - t),
        soft = c < 7 ? ((7 - c) ** 2 / 49) * round : 0;
      o = Math.max(o, -1.5) + soft;
      const f = o + (pale ? pale * (0.35 + 0.65 * Math.abs(n3(t))) : 0),
        x = x0 + dx * t,
        y = y0 + dy * t;
      P.push([x - dy * o, y + dx * o]);
      Q.push([x - dy * f, y + dx * f]);
    }
  }
  return [P, Q].map(L => (dog.length ? stitch(L.filter(([x, y]) => dog.every(g => side(g, x, y) > 0))) : L));
}
// A dog ear: the corner, and the points where the crease meets the two edges
export const corner = (w, h, at, sx, sy) => {
  const l = at[1] === 'l',
    t = at[0] === 't',
    c = [l ? 0 : w, t ? 0 : h],
    a = [l ? sx : w - sx, c[1]],
    b = [c[0], t ? sy : h - sy],
    n = [-(b[1] - a[1]), b[0] - a[0]],
    L = Math.hypot(...n),
    s = Math.sign((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1]) || 1;
  return { c, a, b, n: [(-n[0] / L) * s, (-n[1] / L) * s] };
};
// Every corner of a sheet that is turned down. r: the sheet's own dice, fresh
export const turned = (o, r = dice(o.seed)) =>
  [o.dog]
    .flat()
    .filter(Boolean)
    .map(g => {
      const z = () => g.size * (g.size > 45 ? 0.97 + r() * 0.1 : 0.85 + r() * 0.5);
      return corner(o.w, o.h, g.at, z(), z());
    });
// Is this point of the sheet beyond a crease, or under the part turned over it?
export const hidden = (g, x, y, w, h) => {
  const d = side(g, x, y);
  if (d < 1) return true;
  const X = x - 2 * d * g.n[0],
    Y = y - 2 * d * g.n[1];
  return X > -1 && X < w + 1 && Y > -1 && Y < h + 1;
};
const side = (g, x, y) => (x - g.a[0]) * g.n[0] + (y - g.a[1]) * g.n[1],
  mirror = (g, x, y) => {
    const d = side(g, x, y);
    return [x - 2 * d * g.n[0], y - 2 * d * g.n[1]];
  };
const stitch = L => {
  let k = 0,
    far = 0;
  for (let i = 0; i < L.length; i++) {
    const a = L[i],
      b = L[(i + 1) % L.length],
      d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (d > far) {
      far = d;
      k = i;
    }
  }
  return [...L.slice(k + 1), ...L.slice(0, k + 1)];
};
export const trace = (x, L) => {
  x.beginPath();
  L.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  x.closePath();
};

// ---- A sheet ----
// o: { w, h, seed, base, edges: { all, t, r, b, l }, laid, rag, tan, fox, crumple, folds: { h: [parts], v: [parts] },
// dog: { at: 'tr', size }, marks: [{ img, x, y, a, turn }], turn, print(ctx, w, h), shadow }
// Returns { under, over }: over lies on the ink, so folds and stains cross the writing as they would.
export function sheet(o, dpr = 1) {
  const t = tiles(),
    { w, h } = o,
    r = dice(o.seed),
    W = w + M * 2,
    H = h + M * 2,
    under = canvas(W * dpr, H * dpr),
    over = canvas(W * dpr, H * dpr),
    x = pen(under),
    y = pen(over),
    base = o.base || '#efe4c9';
  const dog = turned(o, r),
    [P, Q] = outline(w, h, r, o.edges || { all: 'cut' }, dog, o.nicks || 0);
  for (const c of [x, y]) {
    c.scale(dpr, dpr);
    c.translate(M, M);
    if (o.turn) {
      c.translate(w / 2, h / 2);
      c.rotate((o.turn * Math.PI) / 180);
      c.translate(-w / 2, -h / 2);
    }
  }
  // Shadow: tight where it touches, wide and soft where a corner stands off the table
  const lift = o.shadow ?? 1;
  if (lift) {
    x.save();
    x.fillStyle = '#5a4a30';
    for (const [blur, oy, a] of [
      [3, 1.2, 0.5],
      [12, 5, 0.3],
      [34, 15, 0.34],
    ]) {
      x.shadowColor = `rgba(16,11,4,${a * lift})`;
      x.shadowBlur = blur * dpr;
      x.shadowOffsetX = oy * 0.45 * dpr;
      x.shadowOffsetY = oy * dpr;
      trace(x, P);
      x.fill();
    }
    x.restore();
  }
  // The leaves under it in the same file, each a little out of true, and folded with it
  const under2 = dice('leaves' + o.seed),
    leaves = (o.leaves || 1) - 1,
    out = (g, k) => ({
      ...g,
      c: g.c,
      a: [g.a[0] - g.n[0] * k, g.a[1] - g.n[1] * k],
      b: [g.b[0] - g.n[0] * k, g.b[1] - g.n[1] * k],
    });
  for (let i = leaves; i > 0; i--) {
    const L = outline(
      w,
      h,
      under2,
      o.edges || { all: 'cut' },
      dog.map(g => out(g, i * 1.7)),
      0,
    )[0];
    x.save();
    x.translate(i * 1.5 + (under2() - 0.5) * 1.6, i * 1.7 + (under2() - 0.5));
    x.translate(w / 2, h / 2);
    x.rotate((under2() - 0.5) * 0.007);
    x.translate(-w / 2, -h / 2);
    x.shadowColor = 'rgba(30,20,8,.5)';
    x.shadowBlur = 2.4 * dpr;
    x.shadowOffsetX = 0.6 * dpr;
    x.shadowOffsetY = 1.1 * dpr;
    x.fillStyle = o.under?.[(i - 1) % o.under.length] || (i % 2 ? '#e3d8bc' : '#efe6cf');
    trace(x, L);
    x.fill();
    x.shadowColor = 'transparent';
    x.globalCompositeOperation = 'multiply';
    x.fillStyle = tiled(x, t.tooth, 1 / dpr, under2);
    x.fill();
    x.globalCompositeOperation = 'source-over';
    x.strokeStyle = 'rgba(92,66,30,.45)';
    x.lineWidth = 0.6;
    x.stroke();
    x.restore();
  }
  x.fillStyle = o.core || '#f6efdf';
  trace(x, P);
  x.fill();
  x.save();
  trace(x, P);
  x.clip();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = tiled(x, t.tooth, 1 / dpr, r);
  x.fillRect(-9, -9, w + 18, h + 18);
  x.restore();
  x.save();
  trace(x, Q);
  x.clip();
  x.fillStyle = base;
  x.fillRect(-9, -9, w + 18, h + 18);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = tiled(x, t.tone, 1.25 + r() * 0.5, r);
  x.fillRect(-9, -9, w + 18, h + 18);
  if (o.tone) {
    x.fillStyle = tiled(x, t.tone, 0.6, r);
    x.globalAlpha = o.tone;
    x.fillRect(-9, -9, w + 18, h + 18);
    x.globalAlpha = 1;
  }
  if (o.laid) {
    x.strokeStyle = `rgba(110,88,50,${0.055 * o.laid})`;
    x.lineWidth = 0.7;
    x.beginPath();
    for (let v = r() * 3; v < h; v += 3) {
      x.moveTo(-4, v);
      x.lineTo(w + 4, v + 0.6);
    }
    x.stroke();
    x.strokeStyle = `rgba(110,88,50,${0.1 * o.laid})`;
    x.lineWidth = 1;
    x.beginPath();
    for (let v = 20 + r() * 60; v < w; v += 78) {
      x.moveTo(v, -4);
      x.lineTo(v + 1, h + 4);
    }
    x.stroke();
  }
  for (let i = 0; i < (o.tooth ?? 1.6); i++) {
    x.globalAlpha = Math.min(1, (o.tooth ?? 1.6) - i);
    x.fillStyle = tiled(x, t.tooth, (i ? 1.7 : 1) / dpr, r);
    x.fillRect(-9, -9, w + 18, h + 18);
  }
  x.globalAlpha = 1;
  if (o.rag) {
    x.globalAlpha = o.rag;
    x.fillStyle = tiled(x, t.rag, 0.8, r);
    x.fillRect(-9, -9, w + 18, h + 18);
    x.globalAlpha = 1;
  }
  // Browned where air and hands got at it, never evenly
  const tan = o.tan ?? 0.5;
  for (const [wide, a] of [
    [90, 0.022],
    [40, 0.035],
    [16, 0.07],
    [5, 0.12],
  ]) {
    x.strokeStyle = `rgba(134,88,34,${a * tan})`;
    x.lineWidth = wide;
    trace(x, Q);
    x.stroke();
  }
  for (let i = 0; i < 9 * tan; i++) {
    const e = (r() * 4) | 0,
      u = r(),
      R = 30 + r() * 90,
      X = e === 0 || e === 2 ? u * w : e === 1 ? w : 0,
      Y = e === 1 || e === 3 ? u * h : e === 2 ? h : 0,
      g = x.createRadialGradient(X, Y, 0, X, Y, R);
    g.addColorStop(0, `rgba(126,80,28,${0.02 + r() * 0.1 * tan})`);
    g.addColorStop(1, 'rgba(126,80,28,0)');
    x.fillStyle = g;
    x.fillRect(X - R, Y - R, R * 2, R * 2);
  }
  if (o.fox)
    for (let k = 0; k < 3 + o.fox * 5; k++) {
      const cx = r() * w,
        cy = r() * h;
      for (let i = 0; i < 3 + r() * 12 * o.fox; i++) {
        const X = cx + (r() - 0.5) * 90 * r(),
          Y = cy + (r() - 0.5) * 90 * r(),
          R = 0.7 + r() * r() * 4.2,
          g = x.createRadialGradient(X, Y, 0, X, Y, R);
        g.addColorStop(0, `rgba(150,88,32,${0.12 + r() * 0.25})`);
        g.addColorStop(0.55, `rgba(150,88,32,${0.05 + r() * 0.08})`);
        g.addColorStop(1, 'rgba(150,88,32,0)');
        x.fillStyle = g;
        x.beginPath();
        x.arc(X, Y, R, 0, TAU);
        x.fill();
      }
    }
  x.globalCompositeOperation = 'source-over';
  if (o.print) {
    x.save();
    o.print(x, w, h, r);
    x.restore();
  }
  const marks = o.marks?.() || [],
    put = (c, k) => {
      for (const m of marks) {
        c.save();
        c.globalAlpha = (m.a ?? 1) * k;
        c.translate(m.x, m.y);
        c.rotate(m.turn || 0);
        const k2 = m.img.k || 1,
          a = m.img.width / k2,
          b = m.img.height / k2;
        c.drawImage(m.img, -a / 2, -b / 2, a, b);
        c.restore();
      }
    };
  x.globalCompositeOperation = 'multiply';
  put(x, 1);
  x.globalCompositeOperation = 'source-over';
  if (o.sun) {
    const u = o.sun,
      X = w / 2 + Math.cos(u.a) * w,
      Y = h / 2 + Math.sin(u.a) * h,
      g = x.createLinearGradient(w / 2, h / 2, X, Y);
    g.addColorStop(0.1, 'rgba(255,250,232,0)');
    g.addColorStop(0.6, `rgba(255,250,232,${u.k * 0.75})`);
    x.fillStyle = g;
    x.fillRect(-9, -9, w + 18, h + 18);
  } // where a window has bleached it; the ink pales there too
  // The lie of the sheet: folds and creases tilt it a little, and light comes over the left shoulder
  const F = o.folds || {},
    turnedV = (F.v || []).map(p => p * w),
    turnedH = (F.h || []).map(p => p * h),
    map = shade(w, h, r, o, turnedV, turnedH, t);
  x.imageSmoothingQuality = 'high';
  x.drawImage(map, 0, 0, w, h);
  y.save();
  trace(y, Q);
  y.clip();
  y.globalAlpha = 0.55;
  y.drawImage(map, 0, 0, w, h);
  y.globalAlpha = 1;
  for (const [L, up] of [
    [turnedH, false],
    [turnedV, true],
  ])
    L.forEach((p, i) => {
      crease(x, r, p, up ? h : w, up, i % 2, o.worn ?? 0.5, 1);
      crease(y, r, p, up ? h : w, up, i % 2, o.worn ?? 0.5, 0.55);
    });
  for (const a of turnedV)
    for (const b of turnedH) {
      const g = y.createRadialGradient(a, b, 0, a, b, 5);
      g.addColorStop(0, `rgba(255,252,240,${0.7 * (o.worn ?? 0.5)})`);
      g.addColorStop(1, 'rgba(255,252,240,0)');
      y.fillStyle = g;
      y.fillRect(a - 6, b - 6, 12, 12);
    }
  y.restore();
  // A thin bright edge towards the light and a dark one away from it: the thickness of the paper
  x.lineWidth = 1;
  x.strokeStyle = 'rgba(255,252,240,.55)';
  x.save();
  x.translate(0.7, 0.8);
  trace(x, Q);
  x.stroke();
  x.restore();
  x.strokeStyle = 'rgba(82,56,22,.32)';
  x.save();
  x.translate(-0.5, -0.6);
  trace(x, Q);
  x.stroke();
  x.restore();
  x.restore();
  for (const g of dog)
    for (let i = 0; i <= leaves; i++)
      ear(
        x,
        i ? out(g, i * 1.7) : g,
        P,
        i ? { ...o, back: o.under?.[(i - 1) % o.under.length] || (i % 2 ? '#e3d8bc' : '#efe6cf') } : o,
        r,
        t,
        dpr,
      );
  return { under, over, w, h };
}
function shade(w, h, r, o, V, Hs, t) {
  const S = 2,
    n = Math.ceil(w / S),
    m = Math.ceil(h / S),
    k = o.crumple ?? 0.4,
    c = canvas(n, m),
    x = soft(c),
    d = x.createImageData(n, m),
    p = new Uint32Array(d.data.buffer),
    A = new Float32Array(n * m),
    ox = (r() * 256) | 0,
    oy = (r() * 256) | 0;
  for (let j = 0; j < m; j++) {
    const row = ((j + oy) & 255) << 8;
    for (let i = 0; i < n; i++) A[j * n + i] = t.bump[row | ((i + ox) & 255)] * (0.05 + 0.075 * k);
  }
  // Large folds tilt whole panels, alternately; small creases are short and die away
  let s = 1;
  const bands = (L, len, count, put, light) => {
    let from = 0,
      sign = r() < 0.5 ? 1 : -1;
    for (const at of [...L, len]) {
      const a = Math.round(from / S),
        b = Math.min(count, Math.round(at / S)),
        k = sign * light * (L.length ? 1 : 0);
      for (let i = a; i < b; i++) {
        const near = Math.min(i - a, b - i) * S;
        put(
          i,
          k * (0.5 + 0.9 * Math.exp(-near / 26)) +
            (L.length ? 0.06 * Math.exp((-(i - a) * S) / 6) * (from ? 1 : 0) : 0),
        );
      }
      from = at;
      sign = -sign;
    }
  };
  const vx = new Float32Array(n),
    hy = new Float32Array(m);
  bands(
    V,
    w,
    n,
    (i, v) => {
      vx[i] = v;
    },
    0.034,
  );
  bands(
    Hs,
    h,
    m,
    (i, v) => {
      hy[i] = v;
    },
    0.046,
  );
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) A[j * n + i] += vx[i] + hy[j];
  for (let q = 0; q < k * 26; q++) {
    const X = r() * n,
      Y = r() * m,
      a = r() * TAU,
      nx = Math.cos(a),
      ny = Math.sin(a),
      len = 14 + r() * 80 * (0.5 + k),
      amp = (0.02 + r() * 0.055) * k * (nx * 0.6 + ny * 0.8) * (r() < 0.5 ? 1 : -1),
      fall = 3 + r() * 11,
      R = len + fall * 3,
      i0 = Math.max(0, (X - R) | 0),
      i1 = Math.min(n, (X + R) | 0),
      j0 = Math.max(0, (Y - R) | 0),
      j1 = Math.min(m, (Y + R) | 0),
      bend = (r() - 0.5) * 0.012;
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const u = -(i - X) * ny + (j - Y) * nx,
          e = (i - X) * nx + (j - Y) * ny + bend * u * u,
          ae = e < 0 ? -e : e;
        if (ae > fall * 3.4 || u > len || u < -len) continue;
        A[j * n + i] += (e < 0 ? -amp : amp) * Math.exp(-ae / fall) * (1 - (u / len) ** 2);
      }
  }
  for (let i = 0; i < A.length; i++) {
    const v = A[i];
    p[i] = v > 0 ? rgba(255, 252, 240, Math.min(0.5, v * 2.1) * 255) : rgba(58, 38, 14, Math.min(0.34, -v * 1.5) * 255);
  }
  x.putImageData(d, 0, 0);
  return c;
}
// Where it was folded: dark in the valley, bright along the ridge, the surface rubbed off in flecks
function crease(x, r, at, len, up, valley, worn, k) {
  const jig = line1(r, len),
    go = (o, f = 0, t = len) => {
      x.beginPath();
      for (let u = f; u <= t; u += 4) {
        const v = at + jig(u) * 0.8 + o;
        u === f ? x.moveTo(up ? v : u, up ? u : v) : x.lineTo(up ? v : u, up ? u : v);
      }
    };
  x.lineCap = 'round';
  x.strokeStyle = `rgba(112,76,30,${0.07 * k})`;
  x.lineWidth = 6;
  go(0.5);
  x.stroke();
  x.strokeStyle = `rgba(112,76,30,${0.1 * k})`;
  x.lineWidth = 2.4;
  go(0.5);
  x.stroke();
  for (let u = 0; u < len; u += 14) {
    const a = 0.5 + 0.5 * r();
    x.strokeStyle = `rgba(74,48,18,${(valley ? 0.4 : 0.26) * k * a})`;
    x.lineWidth = 0.8;
    go(0.6, u, Math.min(len, u + 16));
    x.stroke();
    x.strokeStyle = `rgba(255,253,244,${(valley ? 0.28 : 0.5) * k * a})`;
    x.lineWidth = 0.8;
    go(-0.5, u, Math.min(len, u + 16));
    x.stroke();
  }
  for (let i = 0; i < (len / 11) * worn; i++) {
    const u = r() * len,
      l = 1 + r() * r() * 16;
    x.strokeStyle = `rgba(255,253,246,${(0.15 + r() * 0.4) * k})`;
    x.lineWidth = 0.5 + r() * 1.2;
    go((r() - 0.5) * 1.8, u, Math.min(len, u + l));
    x.stroke();
  }
}
// The turned corner: its underside, the shadow it throws on the page and the light along the bend
export function ear(x, g, P, o, r, t, dpr) {
  const { a, b, c } = g,
    tip = mirror(g, c[0], c[1]).map((v, i) => v + (i ? 1 : -1) * (r() - 0.3) * 2),
    mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    bow = (p, q, k) => [
      (p[0] + q[0]) / 2 + (mid[0] - (p[0] + q[0]) / 2) * -k,
      (p[1] + q[1]) / 2 + (mid[1] - (p[1] + q[1]) / 2) * -k,
    ],
    u = bow(a, tip, 0.06),
    v = bow(tip, b, 0.05),
    flap = () => {
      x.beginPath();
      x.moveTo(...a);
      x.quadraticCurveTo(...u, ...tip);
      x.quadraticCurveTo(...v, ...b);
      x.quadraticCurveTo(mid[0] - g.n[0] * 1.4, mid[1] - g.n[1] * 1.4, ...a);
      x.closePath();
    };
  x.save();
  trace(x, P);
  x.clip();
  x.shadowColor = 'rgba(38,24,8,.55)';
  x.shadowBlur = 9 * dpr;
  x.shadowOffsetX = (g.n[0] * 3 + 1.5) * dpr;
  x.shadowOffsetY = (g.n[1] * 3 + 3) * dpr;
  x.fillStyle = o.core || '#f3ead6';
  flap();
  x.fill();
  x.shadowBlur = 2.5 * dpr;
  x.shadowOffsetX = 0.6 * dpr;
  x.shadowOffsetY = 1 * dpr;
  flap();
  x.fill();
  x.restore();
  x.save();
  flap();
  x.clip();
  x.fillStyle = o.back || o.core || '#e9dcbd';
  x.fill();
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = tiled(x, t.tone, 0.8, r);
  x.fill();
  x.fillStyle = tiled(x, t.tooth, 1 / dpr, r);
  x.fill();
  x.globalCompositeOperation = 'source-over';
  const d = Math.hypot(tip[0] - mid[0], tip[1] - mid[1]),
    G = x.createLinearGradient(...mid, mid[0] + g.n[0] * d, mid[1] + g.n[1] * d);
  G.addColorStop(0, 'rgba(70,46,18,.34)');
  G.addColorStop(0.09, 'rgba(255,252,238,.55)');
  G.addColorStop(0.3, 'rgba(255,250,234,.12)');
  G.addColorStop(0.75, 'rgba(90,62,26,.1)');
  G.addColorStop(1, 'rgba(90,62,26,.26)');
  x.fillStyle = G;
  x.fill();
  x.strokeStyle = 'rgba(96,66,28,.4)';
  x.lineWidth = 1;
  flap();
  x.stroke();
  x.restore();
}
