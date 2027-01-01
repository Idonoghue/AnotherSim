// The draughtsman's paintbox: what the words in a layer's `wash` look like. One place for paper, land and legend alike,
// so that a tone is the same everywhere.
export const WASH = {
  ochre: [214, 158, 58],
  blue: [52, 102, 158],
  rose: [186, 66, 58],
  sepia: [104, 78, 54],
  green: [110, 146, 92],
  violet: [112, 88, 146],
  bare: null,
};
export const HATCH = { none: 0, lines: 1, cross: 2, dots: 3 },
  INK = [38, 28, 18];
export const read = s => {
  const o = { colour: null, hatch: 0 };
  for (const k of String(s).split(' '))
    if (k in WASH) o.colour = WASH[k];
    else if (k in HATCH) o.hatch = HATCH[k];
  return o;
};
export const css = (c, a = 1) => `rgba(${c.join(',')},${a})`,
  deep = c => (c ? c.map((v, i) => Math.round(v * 0.42 + INK[i] * 0.3)) : INK);

// Hatching for a canvas: a small tile ruled by hand, so not two lines alike. d: canvas points to a pixel
const tiles = new Map();
export function hatching({ colour, hatch }, d = 1, strong = 1) {
  const key = `${colour}|${hatch}|${d}|${strong}`;
  if (tiles.has(key)) return tiles.get(key);
  const n = 48,
    step = 6,
    c = document.createElement('canvas');
  c.width = c.height = Math.round(n * d);
  const x = c.getContext('2d');
  x.scale(c.width / n, c.height / n);
  x.strokeStyle = x.fillStyle = css(deep(colour), 0.72 * strong);
  x.lineCap = 'round';
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (hatch === 3) {
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        x.beginPath();
        x.arc((i + (j % 2) / 2 + 0.25) * step, (j + 0.5) * step, 1.05 + r() * 0.35, 0, 7);
        x.fill();
      }
  } else
    for (const m of hatch === 2 ? [1, -1] : [1])
      for (let k = 0; k < n; k += step) {
        const w = 0.75 + r() * 0.4,
          o = r() * 0.8;
        x.lineWidth = w;
        for (const t of [-n, 0, n]) {
          x.beginPath();
          x.moveTo(k + t + o, m > 0 ? n : 0);
          x.lineTo(k + t + n + o, m > 0 ? 0 : n);
          x.stroke();
        }
      }
  tiles.set(key, c);
  return c;
}
