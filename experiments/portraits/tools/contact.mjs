// Contact sheets of what harvest.mjs found.   node contact.mjs <source dir> <word in title or ''> <name> [per sheet]
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { open, OUT } from './page.mjs';
const [dir, word = '', name = 'contact', per = '60'] = process.argv.slice(2);
const found = JSON.parse(await readFile(path.join(OUT, dir, 'found.json'), 'utf8')),
  re = new RegExp(word, 'i');
const list = Object.entries(found)
  .filter(([, f]) => f.pic && re.test(f.title))
  .map(([id, f]) => ({ id, t: f.dates[0].replace(/\s/g, '') }));
console.log(list.length);
const p = await open();
for (let i = 0; i * per < list.length; i++)
  await p.run(
    async (dir, l, name) => {
      const c = document.createElement('canvas'),
        W = 150,
        H = 215,
        N = 12;
      c.width = W * N;
      c.height = H * Math.ceil(l.length / N);
      const x = c.getContext('2d');
      x.fillStyle = '#222';
      x.fillRect(0, 0, c.width, c.height);
      await Promise.all(
        l.map(async ({ id, t }, k) => {
          const X = (k % N) * W,
            Y = ((k / N) | 0) * H;
          try {
            const g = await load(`${dir}/small/${id}.jpg`),
              s = Math.min((W - 4) / g.width, (H - 18) / g.height);
            x.drawImage(g, X + 2, Y + 2, g.width * s, g.height * s);
          } catch {}
          x.fillStyle = '#ff0';
          x.font = '11px sans-serif';
          x.fillText(`${id.slice(-7)} ${t}`, X + 3, Y + H - 4, W - 6);
        }),
      );
      await save(name, c);
    },
    dir,
    list.slice(i * per, (i + 1) * per),
    `work/${name}-${i}.png`,
  );
await p.close();
