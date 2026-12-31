// Draws sheets away from the page, so the picture never waits for them. One job in, one pair of bitmaps out.
import { draw } from './draw.mjs';
import { tiles } from './stock.mjs';
const FACES = [
  ['Old Standard', 'OldStandard-Regular'],
  ['Old Standard', 'OldStandard-Bold', { weight: '700' }],
  ['Old Standard', 'OldStandard-Italic', { style: 'italic' }],
  ['Meddon', 'Meddon'],
  ['Belle Aurore', 'LaBelleAurore'],
  ['Cedarville', 'Cedarville-Cursive'],
  ['Petit Formal', 'PetitFormalScript-Regular'],
  ['Cutive Mono', 'CutiveMono-Regular'],
  ['Dawning', 'DawningofaNewDay'],
  ['Rouge', 'RougeScript-Regular'],
  ['Pinyon', 'PinyonScript-Regular'],
  ['Square Peg', 'SquarePeg-Regular'],
  ['Loved King', 'LovedbytheKing'],
];
const ready = Promise.all(
  FACES.map(([name, file, o]) =>
    new FontFace(name, `url(${new URL(`../fonts/${file}.ttf`, import.meta.url)})`, o).load().then(f => {
      self.fonts.add(f);
    }),
  ),
).then(tiles);
onmessage = async ({ data: { n, kind, id, w, h, d, facts } }) => {
  try {
    await ready;
    const t = performance.now(),
      s = draw(kind, id, w, h, d, facts),
      under = s.under.transferToImageBitmap(),
      over = s.over?.transferToImageBitmap();
    postMessage(
      { n, under, over, chart: s.chart, rows: s.rows, ms: performance.now() - t },
      over ? [under, over] : [under],
    );
  } catch (e) {
    postMessage({ n, error: e.stack || String(e) });
  }
};
