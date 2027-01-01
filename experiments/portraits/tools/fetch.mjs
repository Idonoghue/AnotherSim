// Fetches pictures found by harvest.mjs in full size, and writes down for each where it is from and why it is free.
//   node fetch.mjs <source dir> <height or max> <id or its end> ...
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
const [dir, size, ...ends] = process.argv.slice(2);
const found = JSON.parse(await readFile(join(dir, 'found.json'), 'utf8')),
  sub = size === 'max' ? 'full' : 'mid';
await mkdir(join(dir, sub), { recursive: true });
const list = join(dir, 'sources.json'),
  sources = existsSync(list) ? JSON.parse(await readFile(list, 'utf8')) : {};
for (const e of ends) {
  const [id, f] = Object.entries(found).find(([k, v]) => k.endsWith(e) && v.pic) ?? [];
  if (!id) {
    console.log('not found', e);
    continue;
  }
  const to = join(dir, sub, `${id}.jpg`);
  if (!existsSync(to)) {
    const r = await fetch(`https://iiif.micr.io/${f.pic}/full/${size === 'max' ? 'max' : ',' + size}/0/default.jpg`, {
      headers: { 'user-agent': 'image-research/1.0' },
    });
    if (!r.ok) {
      console.log(e, r.status);
      continue;
    }
    await writeFile(to, Buffer.from(await r.arrayBuffer()));
  }
  sources[id] = {
    title: f.title,
    dates: f.dates,
    number: f.number,
    rights: f.rights,
    page: `https://id.rijksmuseum.nl/${id}`,
    picture: `https://iiif.micr.io/${f.pic}`,
  };
  console.log(id, f.title, f.dates[0], f.number);
}
await writeFile(list, JSON.stringify(sources, null, 1));
