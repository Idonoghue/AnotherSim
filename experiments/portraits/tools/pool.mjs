// Makes the pool of the game out of photographs: a card and a halftone of each, and the list with their sources.
//   node pool.mjs <source dir> <measured dir>      writes prototype/packs/base-1904/portraits/
// Both folders lie in out/portraits (README.md says how they come about). No photograph is used whose maker isn't known
// to have died by 1956. The ages are guesses by eye.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { open, OUT, ROOT } from './page.mjs';

// The end of the museum's number, how old they look, and the cut if it needs mending: right, down, larger
const MEN = [
    ['0654683', 28], ['0654854', 30, [0, 0, 1.1]], ['0329712', 32], ['0329778', 33], ['0330820', 35, [-12, 0, 1.13]], ['0326618', 36],
    ['0326430', 38], ['0778384', 40], ['0333864', 42], ['0333739', 43, [45, -5, 1.2]], ['0654692', 45], ['0654847', 46, [0, -20, 1.06]],
    ['0334261', 47], ['0683683', 48], ['0326712', 50], ['0326469', 52, [-10, 0, 1.17]], ['0683519', 54], ['0326396', 55],
    ['0326793', 57], ['0683709', 59], ['0329881', 62], ['0326464', 65],
  ],
  WOMEN = [
    ['0654662', 28, [0, 10, 1]], ['0326141', 31], ['0329851', 34], ['0326330', 37, [0, 10, 1]], ['0655383', 41], ['0691070', 44],
    ['0326068', 47], ['0683517', 50], ['0326468', 54], ['0329893', 59, [0, 25, 0.97]], ['0697103', 62],
  ];
const [src, work] = process.argv.slice(2),
  TO = path.join(ROOT, 'experiments/prototype/packs/base-1904/portraits'),
  found = JSON.parse(readFileSync(path.join(OUT, src, 'found.json'), 'utf8')),
  makers = JSON.parse(readFileSync(path.join(OUT, src, 'makers.json'), 'utf8')),
  year = (s) => +(/\d{4}/.exec(s ?? '')?.[0] ?? NaN),
  plain = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
const list = {},
  cut = [];
for (const [sex, L] of [['man', MEN], ['woman', WOMEN]])
  L.forEach(([end, age, tune], i) => {
    const [at] = Object.entries(found).find(([k, v]) => v.pic && k.endsWith(end)) ?? [],
      f = found[at],
      by = (makers[at] ?? []).map((m) => ({ name: plain(m.name), born: year(m.born), died: year(m.died) })),
      id = `${sex}-${String(i + 1).padStart(2, '0')}`;
    if (!by.length || by.some((m) => !(m.died <= 1956))) throw Error(`${end}: nobody knows when its maker died`);
    cut.push(`${id}=${at}${tune ? ':' + tune.join(',') : ''}`);
    list[id] = {
      sex, age, file: `${id}.webp`, halftone: `${id}-dots.webp`, years: { from: 1880, until: 1914 },
      source: {
        from: 'Rijksmuseum, Amsterdam', number: f.number, page: `https://id.rijksmuseum.nl/${at}`, title: f.title,
        date: f.dates.find((d) => !/ca\.|voor|na\b/.test(d)) ?? f.dates[0], makers: by, licence: 'Public Domain Mark 1.0', terms: f.rights,
      },
    };
  });
execFileSync(process.execPath, [path.join(import.meta.dirname, 'prepare.mjs'), src, work, 'cast', ...cut], { stdio: ['ignore', 'ignore', 'inherit'] });
mkdirSync(TO, { recursive: true });
for (const f of readdirSync(TO)) if (/\.webp$/.test(f)) rmSync(path.join(TO, f));
const p = await open();
let sum = 0;
for (const id of Object.keys(list)) {
  const [card, dots] = await p.run(async (id) => {
    const { rough } = await import('/experiments/portraits/sitter.mjs'),
      { print, dots } = await import('/experiments/portraits/styles/photo.mjs'),
      { paint } = await import('/experiments/portraits/image.mjs'),
      s = await rough(id),
      text = async (c, q) => {
        const b = new Uint8Array(await (await new Promise((f) => c.toBlob(f, 'image/webp', q))).arrayBuffer());
        let t = '';
        for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
        return btoa(t);
      };
    const g = dots(s, 240, 300, 1.5, { pitch: 4.2 });
    return [await text(print(s, 240, 300, 2, { fade: 0.7 }), 0.9), await text(paint(g.w, g.h, (x, y, i) => [0.11, 0.1, 0.09, g.d[i] * 0.93]), 0.6)];
  }, id);
  for (const [f, t] of [[list[id].file, card], [list[id].halftone, dots]]) {
    const b = Buffer.from(t, 'base64');
    sum += b.length;
    writeFileSync(path.join(TO, f), b);
  }
}
await p.close();
writeFileSync(path.join(TO, 'list.json'), JSON.stringify(list, null, 2) + '\n');
console.log(Object.keys(list).length, 'people,', (sum / 1e6).toFixed(2), 'MB');
