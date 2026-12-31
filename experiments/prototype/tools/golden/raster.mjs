// Pictures as plain rows of red, green and blue: written as PNG, read back (only our own, which use no filters), cut
// into tiles, compared.
import fs from 'node:fs';
import zlib from 'node:zlib';

const crcs = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = b => {
  let c = 0xffffffff;
  for (const x of b) c = crcs[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (kind, data) => {
  const b = Buffer.alloc(data.length + 12);
  b.writeUInt32BE(data.length, 0);
  b.write(kind, 4, 'latin1');
  data.copy(b, 8);
  b.writeUInt32BE(crc(b.subarray(4, data.length + 8)), data.length + 8);
  return b;
};
export const write = (file, { w, h, rgb }) => {
  const rows = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(rows, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head),
      chunk('IDAT', zlib.deflateSync(rows, { level: 3 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
};
// Any PNG with 8 bits a colour, as Chrome writes them too
export const read = b => {
  let w,
    h,
    n,
    at = 8;
  const data = [];
  while (at < b.length) {
    const size = b.readUInt32BE(at),
      kind = b.toString('latin1', at + 4, at + 8),
      d = b.subarray(at + 8, at + 8 + size);
    if (kind === 'IHDR') [w, h, n] = [d.readUInt32BE(0), d.readUInt32BE(4), { 2: 3, 6: 4 }[d[9]]];
    if (kind === 'IDAT') data.push(d);
    at += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(data)),
    row = w * n,
    all = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) {
    const how = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x >= n ? all[y * row + x - n] : 0,
        up = y ? all[(y - 1) * row + x] : 0,
        both = x >= n && y ? all[(y - 1) * row + x - n] : 0;
      const p = left + up - both,
        a = Math.abs(p - left),
        c = Math.abs(p - up),
        d = Math.abs(p - both);
      const guess = [0, left, up, (left + up) >> 1, a <= c && a <= d ? left : c <= d ? up : both][how];
      all[y * row + x] = raw[y * (row + 1) + 1 + x] + guess;
    }
  }
  if (n === 3) return { w, h, rgb: all };
  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) all.copy(rgb, i * 3, i * 4, i * 4 + 3);
  return { w, h, rgb };
};
// How two pictures differ: so many pixels, the largest step of 255 in one colour, the average step
export const differ = (a, b) => {
  if (a.w !== b.w || a.h !== b.h) return { pixels: a.w * a.h, most: 255, mean: 255 };
  let pixels = 0,
    most = 0,
    sum = 0;
  for (let i = 0; i < a.rgb.length; i += 3) {
    let d = 0;
    for (let k = 0; k < 3; k++) {
      const q = Math.abs(a.rgb[i + k] - b.rgb[i + k]);
      sum += q;
      if (q > d) d = q;
    }
    if (d) pixels++;
    if (d > most) most = d;
  }
  return { pixels, most, mean: sum / a.rgb.length };
};
// The average colour of 8 x 5 tiles, six hexadecimal digits each: where a picture has changed, and how much, when only
// the list is there
export const tiles = ({ w, h, rgb }) => {
  const out = [];
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 8; i++) {
      const sum = [0, 0, 0],
        x0 = Math.floor((w * i) / 8),
        x1 = Math.floor((w * (i + 1)) / 8),
        y0 = Math.floor((h * j) / 5),
        y1 = Math.floor((h * (j + 1)) / 5);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) sum[k] += rgb[(y * w + x) * 3 + k];
      out.push(
        sum
          .map(s =>
            Math.round(s / ((x1 - x0) * (y1 - y0)))
              .toString(16)
              .padStart(2, '0'),
          )
          .join(''),
      );
    }
  return out;
};
