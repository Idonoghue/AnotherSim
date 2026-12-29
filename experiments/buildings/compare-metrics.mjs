// How two pictures of the same view differ. Pictures are { w, h, data } with
// four bytes a pixel. No DOM or graphics card, so node --test can check it.
import { TYPES } from './glsl.mjs';

export const CLASSES = ['outlines', 'ground', 'plants', 'glass', 'walls and roofs'];
// kinds: from the live renderer. Red is the material, green marks outlines.
// Outlines win, and reach one pixel further, because both renderers blend there.
export function classify({ w, h, data }) {
  const out = new Uint8Array(w * h);
  const id = Object.fromEntries(TYPES.map((t, i) => [t, i]));
  const edge = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, t = data[i * 4];
    out[i] = t === id.leaf ? 2 : edge(x, y) || edge(x - 1, y) || edge(x + 1, y) || edge(x, y - 1) || edge(x, y + 1) ? 0
      : t === id.ground ? 1 : t === id.glass ? 3 : 4;
  }
  return out;
}

const luma = ({ w, h, data }) => {
  const L = new Float32Array(w * h);
  for (let i = 0; i < L.length; i++) L[i] = .299 * data[i * 4] + .587 * data[i * 4 + 1] + .114 * data[i * 4 + 2];
  return L;
};

// Mean absolute difference on a 0 to 255 scale, how much a is brighter than b
// in red, green and blue, and the share of pixels that are visibly off.
export function difference(a, b, classes, only) {
  let sum = 0, n = 0, off = 0;
  const bias = [0, 0, 0];
  for (let i = 0; i < a.w * a.h; i++) {
    if (classes && classes[i] !== only) continue;
    let most = 0;
    for (let k = 0; k < 3; k++) {
      const d = a.data[i * 4 + k] - b.data[i * 4 + k];
      bias[k] += d;
      sum += Math.abs(d);
      most = Math.max(most, Math.abs(d));
    }
    if (most > 24) off++;
    n++;
  }
  return { share: n / (a.w * a.h), mean: sum / n / 3, bias: bias.map(v => v / n), off: off / n };
}

// Structural similarity of brightness, 1 when identical: 8 x 8 windows, every 4 pixels.
export function ssim(a, b) {
  const A = luma(a), B = luma(b), { w, h } = a, C1 = 6.5025, C2 = 58.5225;
  let sum = 0, count = 0;
  for (let y = 0; y + 8 <= h; y += 4) for (let x = 0; x + 8 <= w; x += 4) {
    let p = 0, q = 0, pp = 0, qq = 0, pq = 0;
    for (let v = y; v < y + 8; v++) for (let u = x; u < x + 8; u++) {
      const s = A[v * w + u], t = B[v * w + u];
      p += s; q += t; pp += s * s; qq += t * t; pq += s * t;
    }
    p /= 64; q /= 64;
    const vp = pp / 64 - p * p, vq = qq / 64 - q * q, c = pq / 64 - p * q;
    sum += (2 * p * q + C1) * (2 * c + C2) / ((p * p + q * q + C1) * (vp + vq + C2));
    count++;
  }
  return sum / count;
}

// Fine contrast: average size of a pixel's step away from its neighbours.
// Compare two pictures: below 1 means a is softer than b, above 1 harsher.
export function detail(a) {
  const L = luma(a), { w, h } = a;
  let sum = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    sum += Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]);
  }
  return sum / (w - 2) / (h - 2);
}

// Offset of a against b in pixels, by one least-squares step. If the two views
// don't line up every other number is meaningless, so check this first.
export function offset(a, b) {
  const A = luma(a), B = luma(b), { w, h } = a;
  let xx = 0, xy = 0, yy = 0, xt = 0, yt = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = (A[i + 1] - A[i - 1] + B[i + 1] - B[i - 1]) / 4, gy = (A[i + w] - A[i - w] + B[i + w] - B[i - w]) / 4, t = B[i] - A[i];
    xx += gx * gx; xy += gx * gy; yy += gy * gy; xt += gx * t; yt += gy * t;
  }
  const d = xx * yy - xy * xy;
  return [(yy * xt - xy * yt) / d, (xx * yt - xy * xt) / d];
}

const round = (v, n = 3) => +v.toFixed(n);
export function measure(a, b, classes) {
  const all = difference(a, b);
  return {
    mean: round(all.mean), off: round(all.off, 4), bias: all.bias.map(v => round(v, 2)),
    ssim: round(ssim(a, b), 4), detail: round(detail(a) / detail(b)), offset: offset(a, b).map(v => round(v)),
    parts: classes && Object.fromEntries(CLASSES.map((name, i) => {
      const d = difference(a, b, classes, i);
      return [name, { share: round(d.share), mean: round(d.mean, 2), off: round(d.off, 4), bias: d.bias.map(v => round(v, 1)) }];
    })),
  };
}

// Difference made visible: four times as strong, on black.
export function heat(a, b) {
  const data = new Uint8Array(a.data.length);
  for (let i = 0; i < data.length; i += 4) {
    for (let k = 0; k < 3; k++) data[i + k] = Math.min(255, Math.abs(a.data[i + k] - b.data[i + k]) * 4);
    data[i + 3] = 255;
  }
  return { w: a.w, h: a.h, data };
}
