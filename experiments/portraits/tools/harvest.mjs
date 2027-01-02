// Looks for photographs of unnamed people in the open collection of the Rijksmuseum.
//   node harvest.mjs <out dir> [most]      writes <out>/found.json and small pictures in <out>/small/
// Kept: only what the museum itself marks as public domain or CC0, made between 1880 and 1909, of somebody whose name
// isn't known ("onbekende"), and no children. What comes back is untrusted: it is only parsed as text and never run.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const [out, most = '6000'] = process.argv.slice(2);
if (!out) throw new Error('node harvest.mjs <out dir> [most]');
const HEAD = { 'user-agent': 'image-research/1.0', accept: 'application/ld+json' };
const FREE = /creativecommons\.org\/publicdomain\/(mark|zero)\/1\.0/;
const CHILD = /kind|jongen|meisje|baby|peuter|kleuter|zoon|dochter|groep|echtpaar|paar\b|twee|drie|vier|gezin|familie/i;
const QUERIES = [
  'onbekende man met baard',
  'man met bril',
  'onbekende man met snor',
  'man met pet',
  'man met hoed',
  'vrouw met bril',
  'onbekende vrouw met',
  'onbekende man',
  'onbekende vrouw',
];
await mkdir(join(out, 'small'), { recursive: true });
const get = async (url, how = 'text') => {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: HEAD, signal: AbortSignal.timeout(30000) });
      if (r.ok) return how === 'text' ? await r.text() : Buffer.from(await r.arrayBuffer());
      if (r.status === 404) return null;
    } catch {}
    await new Promise((f) => setTimeout(f, 800 * (i + 1)));
  }
  return null;
};
const ids = new Map();
for (const q of QUERIES) {
  let url = `https://data.rijksmuseum.nl/search/collection?title=${encodeURIComponent(q)}&type=photograph&imageAvailable=true`;
  while (url && ids.size < +most) {
    const t = await get(url);
    if (!t) break;
    const j = JSON.parse(t);
    for (const o of j.orderedItems ?? []) {
      const id = /(\d+)$/.exec(o.id)?.[1];
      if (id && !ids.has(id)) ids.set(id, q);
    }
    url = j.next?.id;
    if (url && !url.startsWith('https://data.rijksmuseum.nl/')) break;
  }
  console.log(q, ids.size);
}
const file = join(out, 'found.json');
const found = existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : {};
const todo = [...ids.keys()].filter((id) => !(id in found));
const one = (t, re) => re.exec(t)?.[1]?.trim();
let done = 0;
const work = async () => {
  for (let id; (id = todo.pop()); ) {
    const t = await get(`https://data.rijksmuseum.nl/${id}?_profile=edm`);
    done++;
    if (done % 200 === 0) {
      console.log(done, 'read,', Object.values(found).filter((f) => f.pic).length, 'kept');
      await writeFile(file, JSON.stringify(found));
    }
    if (!t) continue;
    const rights = one(t, /<edm:rights rdf:resource="([^"]+)"/) ?? '',
      title = one(t, /<dc:title xml:lang="nl">([^<]+)/) ?? '',
      dates = [...t.matchAll(/<dcterms:created[^>]*>([^<]+)/g)].map((m) => m[1]),
      years = dates.flatMap((d) => [...d.matchAll(/\b(1[5-9]\d\d|20\d\d)\b/g)].map((m) => +m[1])),
      iiif = one(t, /https:\/\/iiif\.micr\.io\/([A-Za-z0-9]+)\/full/),
      number = one(t, /<dc:identifier>([^<]+)/);
    const ok =
      FREE.test(rights) && iiif && years.length && Math.min(...years) >= 1880 && Math.max(...years) <= 1909 && !CHILD.test(title);
    found[id] = ok ? { pic: iiif, title, dates: [...new Set(dates)], rights, number } : 0;
    if (ok && !existsSync(join(out, 'small', `${id}.jpg`))) {
      const b = await get(`https://iiif.micr.io/${iiif}/full/260,/0/default.jpg`, 'bytes');
      if (b) await writeFile(join(out, 'small', `${id}.jpg`), b);
    }
  }
};
await Promise.all(Array.from({ length: 5 }, work));
await writeFile(file, JSON.stringify(found));
console.log('kept', Object.values(found).filter((f) => f.pic).length, 'of', Object.keys(found).length);
