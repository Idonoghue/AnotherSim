// A table of heads that prepare.mjs made.   node gallery.mjs <out name> <key> ...
import { open } from './page.mjs';
const [name, ...keys] = process.argv.slice(2);
const p = await open();
await p.run(async (name, keys) => {
  const c = document.createElement('canvas'), N = 9;
  c.width = N * 216; c.height = Math.ceil(keys.length / N) * 288;
  const x = c.getContext('2d');
  await Promise.all(keys.map(async (k, i) => {
    const g = await load(`cast/${k}/photo.png`);
    x.drawImage(g, (i % N) * 216, ((i / N) | 0) * 288, 212, 265);
    x.fillText(k, (i % N) * 216 + 4, ((i / N) | 0) * 288 + 280);
  }));
  await save(name, c);
}, name, keys);
await p.close();
