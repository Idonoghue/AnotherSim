// Layers -> graded RGBA, plus a minimal PNG writer.
import zlib from 'node:zlib';
import fs from 'node:fs';
import { LAYERS } from './trace.mjs';
const crc = (() => {
  const t = new Uint32Array(256).map((_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  return b => {
    let c = ~0;
    for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  };
})();
export function png(file, img) {
  const { w, h, data } = img,
    raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++)
    Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const chunk = (t, d) => {
    const b = Buffer.concat([Buffer.from(t), d]),
      l = Buffer.alloc(4),
      c = Buffer.alloc(4);
    l.writeUInt32BE(d.length);
    c.writeUInt32BE(crc(b));
    return Buffer.concat([l, b, c]);
  };
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(w, 0);
  ih.writeUInt32BE(h, 4);
  ih[8] = 8;
  ih[9] = 6;
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ih),
      chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
  return fs.statSync(file).size;
}
const enc = x => {
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
};
export { LIGHT } from './light.mjs';
export function resolve(r, L, bg) {
  const { w, h, buf } = r,
    f = new Float32Array(w * h * 4),
    WIN = [1.0, 0.58, 0.2];
  for (let i = 0; i < w * h; i++) {
    const o = i * LAYERS,
      a = buf[o + 13];
    f[i * 4 + 3] = a;
    let win = 0;
    if (L.win) for (let b = 0; b < 4; b++) win += buf[o + 9 + b] * Math.max(0, Math.min(1, L.occ * 4 - b));
    const c = [0, 0, 0];
    for (let k = 0; k < 3 && a > 0; k++) {
      let v =
        buf[o + k] * L.sun[k] +
        buf[o + 3 + k] * L.sky[k] +
        buf[o + 6 + k] * (L.lamp || 0) +
        buf[o + 22 + k] * L.refl +
        win * WIN[k] * L.win;
      c[k] = v / a;
    }
    const y = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    for (let k = 0; k < 3; k++) {
      let v = Math.max(0, y + (c[k] - y) * L.sat);
      v = (v * (1 + v * 0.12)) / (1 + v * 0.55);
      f[i * 4 + k] = a > 0 ? enc(v) : 0;
    }
  }
  const g = f.slice();
  if (L.sharp)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (!f[i + 3]) continue;
        for (let k = 0; k < 3; k++) {
          let s = 0,
            n = 0;
          for (const [dx, dy, q] of [
            [-1, 0, 2],
            [1, 0, 2],
            [0, -1, 2],
            [0, 1, 2],
            [-1, -1, 1],
            [1, -1, 1],
            [-1, 1, 1],
            [1, 1, 1],
          ]) {
            const X = x + dx,
              Y = y + dy;
            if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
            const j = (Y * w + X) * 4;
            if (f[j + 3] < 0.5) continue;
            s += f[j + k] * q;
            n += q;
          }
          if (n) g[i + k] = f[i + k] + L.sharp * (f[i + k] - s / n);
        }
      }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = g[i * 4 + 3];
    for (let k = 0; k < 3; k++) {
      const v = Math.max(0, Math.min(1, g[i * 4 + k]));
      data[i * 4 + k] = Math.round(255 * (bg ? v * a + (bg[k] / 255) * (1 - a) : v));
    }
    data[i * 4 + 3] = bg ? 255 : Math.round(a * 255);
  }
  return { w, h, data };
}
export function sheet(cells, cols, bg = [58, 62, 54], gap = 10, align = 'bottom') {
  const rows = [];
  for (let i = 0; i < cells.length; i += cols) rows.push(cells.slice(i, i + cols));
  const cw = Array.from({ length: cols }, (_, c) => Math.max(0, ...rows.map(r => r[c]?.w || 0))),
    rh = rows.map(r => Math.max(...r.map(c => c.h)));
  const w = cw.reduce((a, b) => a + b + gap, gap),
    h = rh.reduce((a, b) => a + b + gap, gap),
    data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = bg[0];
    data[i * 4 + 1] = bg[1];
    data[i * 4 + 2] = bg[2];
    data[i * 4 + 3] = 255;
  }
  let Y = gap;
  rows.forEach((r, ri) => {
    let X = gap;
    r.forEach((c, ci) => {
      blit(data, w, h, c, X + ((cw[ci] - c.w) >> 1), align === 'bottom' ? Y + rh[ri] - c.h : Y);
      X += cw[ci] + gap;
    });
    Y += rh[ri] + gap;
  });
  return { w, h, data };
}
export function blit(D, W, H, c, X, Y) {
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const px = X + x,
        py = Y + y;
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const i = (y * c.w + x) * 4,
        j = (py * W + px) * 4,
        a = c.data[i + 3] / 255;
      for (let k = 0; k < 3; k++) D[j + k] = Math.round(c.data[i + k] * a + D[j + k] * (1 - a));
    }
}
