// Puts pictures from out/portraits side by side.   node board.mjs <out name> <height> <picture> ...
import { open } from './page.mjs';
const [name, H, ...pics] = process.argv.slice(2);
const p = await open();
await p.run(
  async (name, H, pics) => {
    const g = await Promise.all(pics.map(load)),
      w = g.map((i) => Math.round((i.width * H) / i.height)),
      c = document.createElement('canvas');
    c.width = w.reduce((a, b) => a + b + 8, 0);
    c.height = H;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    let X = 0;
    g.forEach((i, k) => {
      x.drawImage(i, X, 0, w[k], H);
      X += w[k] + 8;
    });
    await save(name, c);
  },
  name,
  +H,
  pics,
);
await p.close();
