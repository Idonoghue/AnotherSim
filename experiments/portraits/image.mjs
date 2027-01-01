// Grey pictures as arrays of numbers from 0 (black) to 1 (white), and what every style needs to do with them.
//   G(w, h, d?)  { w, h, d: Float32Array }
export const G = (w, h, d) => ({ w, h, d: d ?? new Float32Array(w * h) });
export const like = (g) => G(g.w, g.h);
export const map = (g, f) => {
  const o = like(g);
  for (let i = 0; i < g.d.length; i++) o.d[i] = f(g.d[i], i);
  return o;
};
// From a function of the place, x and y in pixels
export const make = (w, h, f) => {
  const o = G(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) o.d[i] = f(x, y, i);
  return o;
};
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
export const pen = (c) => c.getContext('2d', { willReadFrequently: true });

export function grey(src, w = src.width, h = src.height) {
  const c = canvas(w, h),
    x = pen(c);
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data,
    o = G(w, h);
  for (let i = 0; i < o.d.length; i++) o.d[i] = (p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114) / 255;
  return o;
}
export const alpha = (src, w, h) => {
  const c = canvas(w, h),
    x = pen(c);
  x.drawImage(src, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data,
    o = G(w, h);
  for (let i = 0; i < o.d.length; i++) o.d[i] = p[i * 4 + 3] / 255;
  return o;
};
// A canvas from a function that gives [r, g, b, a?] (0..1) for each pixel
export function paint(w, h, f) {
  const c = canvas(w, h),
    x = pen(c),
    im = x.createImageData(w, h),
    p = im.data;
  for (let y = 0, i = 0; y < h; y++)
    for (let X = 0; X < w; X++, i++) {
      const v = f(X, y, i);
      p[i * 4] = v[0] * 255;
      p[i * 4 + 1] = v[1] * 255;
      p[i * 4 + 2] = v[2] * 255;
      p[i * 4 + 3] = (v[3] ?? 1) * 255;
    }
  x.putImageData(im, 0, 0);
  return c;
}
export const show = (g) => paint(g.w, g.h, (x, y, i) => [g.d[i], g.d[i], g.d[i]]);
export const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// Colours along a line of tones: ramp('#000000', 0, '#ffffff', 1)(0.5)
export const ramp = (...s) => {
  const at = [];
  for (let i = 0; i < s.length; i += 2) at.push([hex(s[i]), s[i + 1]]);
  return (v) => {
    for (let i = 1; i < at.length; i++)
      if (v <= at[i][1] || i === at.length - 1)
        return mix3(at[i - 1][0], at[i][0], clamp((v - at[i - 1][1]) / (at[i][1] - at[i - 1][1])));
  };
};

// Blur: three running means, close to a Gaussian of that sigma
export function blur(g, sigma) {
  if (sigma <= 0) return G(g.w, g.h, g.d.slice());
  const { w, h } = g;
  let a = g.d.slice(),
    b = new Float32Array(w * h);
  const ideal = Math.sqrt((12 * sigma * sigma) / 3 + 1);
  let lo = Math.floor(ideal);
  if (lo % 2 === 0) lo--;
  const m = Math.round((12 * sigma * sigma - 3 * lo * lo - 12 * lo - 9) / (-4 * lo - 4));
  for (let k = 0; k < 3; k++) {
    const r = ((k < m ? lo : lo + 2) - 1) / 2;
    if (r < 1) continue;
    const n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      let s = 0;
      const o = y * w;
      for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) {
        b[o + x] = s / n;
        s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += b[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = s / n;
        s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
      }
    }
  }
  return G(w, h, a);
}
export const at = (g, x, y) => {
  x = clamp(x, 0, g.w - 1.001);
  y = clamp(y, 0, g.h - 1.001);
  const i = x | 0,
    j = y | 0,
    u = x - i,
    v = y - j,
    o = j * g.w + i,
    d = g.d;
  return (d[o] * (1 - u) + d[o + 1] * u) * (1 - v) + (d[o + g.w] * (1 - u) + d[o + g.w + 1] * u) * v;
};
export const resize = (g, w, h) => {
  const k = g.w / w > 1.5 ? blur(g, (g.w / w) * 0.4) : g;
  return make(w, h, (x, y) => at(k, ((x + 0.5) * g.w) / w - 0.5, ((y + 0.5) * g.h) / h - 0.5));
};
export function slope(g) {
  const { w, h, d } = g,
    gx = G(w, h),
    gy = G(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - 1),
        r = Math.min(w - 1, x + 1),
        t = Math.max(0, y - 1) * w,
        b = Math.min(h - 1, y + 1) * w,
        m = y * w;
      gx.d[m + x] = (d[t + r] + 2 * d[m + r] + d[b + r] - d[t + l] - 2 * d[m + l] - d[b + l]) / 8;
      gy.d[m + x] = (d[b + l] + 2 * d[b + x] + d[b + r] - d[t + l] - 2 * d[t + x] - d[t + r]) / 8;
    }
  return [gx, gy];
}
// The direction things run in: along a fold, a strand, the edge of a cheek. Angle of the line, and how sure (0..1)
export function flow(g, sigma = 4, fine = 1) {
  const [gx, gy] = slope(blur(g, fine)),
    E = blur(map(gx, (v) => v * v), sigma),
    F = blur(map(gx, (v, i) => v * gy.d[i]), sigma),
    H = blur(map(gy, (v) => v * v), sigma),
    a = like(g),
    sure = like(g);
  for (let i = 0; i < a.d.length; i++) {
    const e = E.d[i],
      f = F.d[i],
      k = H.d[i],
      root = Math.sqrt((e - k) * (e - k) + 4 * f * f);
    a.d[i] = 0.5 * Math.atan2(2 * f, e - k) + Math.PI / 2;
    sure.d[i] = e + k > 1e-7 ? root / (e + k) : 0;
  }
  return { a, sure };
}
// Mixes line directions, which are the same after half a turn. parts: [angle picture or number, weight picture], ...
export function blendAngles(w, h, parts, soft = 6) {
  const c = G(w, h),
    s = G(w, h);
  for (const [a, k] of parts)
    for (let i = 0; i < c.d.length; i++) {
      const v = typeof a === 'number' ? a : a.d[i],
        q = typeof k === 'number' ? k : k.d[i];
      c.d[i] += Math.cos(2 * v) * q;
      s.d[i] += Math.sin(2 * v) * q;
    }
  const C = blur(c, soft),
    S = blur(s, soft);
  return map(C, (v, i) => 0.5 * Math.atan2(S.d[i], v));
}

// Chance, always the same for the same seed
export const dice = (seed) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const cell = (x, y, s) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export const noise = (x, y, s = 0) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return mix(
    mix(cell(i, j, s), cell(i + 1, j, s), a),
    mix(cell(i, j + 1, s), cell(i + 1, j + 1, s), a),
    b,
  );
};
export const clouds = (x, y, s = 0, n = 4) => {
  let v = 0,
    k = 0.5,
    t = 0;
  for (let i = 0; i < n; i++) {
    v += noise(x, y, s + i * 17) * k;
    t += k;
    x = x * 2.03 + 11.3;
    y = y * 2.01 + 4.7;
    k *= 0.5;
  }
  return v / t;
};

// A smoothed polygon through points, as a soft mask
export function area(w, h, pts, soft = 1.5, curved = true) {
  const c = canvas(w, h),
    x = pen(c);
  for (const poly of Array.isArray(pts[0][0]) ? pts : [pts]) {
    x.beginPath();
    trace(x, poly, curved, true);
    x.fill();
  }
  const a = alpha(c, w, h);
  return soft ? blur(a, soft) : a;
}
export function trace(x, p, curved = true, closed = false) {
  if (!curved) {
    p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    if (closed) x.closePath();
    return;
  }
  const n = p.length,
    q = (i) => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]);
  x.moveTo(p[0][0], p[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    x.bezierCurveTo(
      b[0] + (c[0] - a[0]) / 6,
      b[1] + (c[1] - a[1]) / 6,
      c[0] - (d[0] - b[0]) / 6,
      c[1] - (d[1] - b[1]) / 6,
      c[0],
      c[1],
    );
  }
  if (closed) x.closePath();
}
// Takes the edge of a mask to where the picture has its edge (guided filter): hair gets its strands back
export function fit(mask, guide, r = 10, eps = 0.0008) {
  const mi = blur(guide, r),
    mp = blur(mask, r),
    ip = blur(map(mask, (v, i) => v * guide.d[i]), r),
    ii = blur(map(guide, (v) => v * v), r),
    a = like(mask),
    b = like(mask);
  for (let i = 0; i < a.d.length; i++) {
    a.d[i] = (ip.d[i] - mi.d[i] * mp.d[i]) / (ii.d[i] - mi.d[i] * mi.d[i] + eps);
    b.d[i] = mp.d[i] - a.d[i] * mi.d[i];
  }
  const A = blur(a, r),
    B = blur(b, r);
  return map(guide, (v, i) => clamp(A.d[i] * v + B.d[i]));
}
// Evens out the light: brings each neighbourhood nearer the same mean and the same spread
export function level(g, r = 90, much = 0.5, want = 0.5) {
  const m = blur(g, r),
    s = blur(map(g, (v, i) => (v - m.d[i]) ** 2), r);
  return map(g, (v, i) => {
    const k = clamp(0.2 / Math.sqrt(s.d[i] + 0.0015), 0.6, 2.4);
    return clamp(mix(v, (v - m.d[i]) * k + mix(m.d[i], want, 0.5), much));
  });
}
// Where tones lie: the value below which that share of the pixels is
export function share(g, q, mask) {
  const n = new Uint32Array(512);
  let t = 0;
  for (let i = 0; i < g.d.length; i++) {
    if (mask && mask.d[i] < 0.5) continue;
    n[clamp(g.d[i] * 511, 0, 511) | 0]++;
    t++;
  }
  let c = 0;
  for (let i = 0; i < 512; i++) if ((c += n[i]) >= t * q) return i / 511;
  return 1;
}
