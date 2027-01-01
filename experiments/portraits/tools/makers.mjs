// Who took each photograph that harvest.mjs found, and when they died.   node makers.mjs <source dir>
// Writes <source dir>/makers.json: { id: [{ name, born, died }] }. An empty list: the museum doesn't say. What comes
// back is untrusted: it is only parsed as text.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2],
  found = JSON.parse(await readFile(join(dir, 'found.json'), 'utf8')),
  file = join(dir, 'makers.json'),
  makers = existsSync(file) ? JSON.parse(await readFile(file, 'utf8')) : {},
  todo = Object.keys(found).filter((id) => found[id].pic && !(id in makers));
const get = async (url) => {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'image-research/1.0', accept: 'application/ld+json' }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.text();
    } catch {}
    await new Promise((f) => setTimeout(f, 900 * (i + 1)));
  }
  return null;
};
const plain = (s) => s?.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
let n = 0;
const work = async () => {
  for (let id; (id = todo.pop()); ) {
    const t = await get(`https://data.rijksmuseum.nl/${id}?_profile=edm`);
    if (!t) continue;
    // Whoever the record names as its maker, by reference; then what it says of each of them
    const agents = new Map(
      [...t.matchAll(/<edm:Agent rdf:about="([^"]+)">([\s\S]*?)<\/edm:Agent>/g)].map(([, at, b]) => [
        at,
        {
          name: plain(/<skos:prefLabel[^>]*>([^<]+)/.exec(b)?.[1]),
          born: /dateOfBirth[^>]*>([^<]+)/.exec(b)?.[1],
          died: /dateOfDeath[^>]*>([^<]+)/.exec(b)?.[1],
          same: [...b.matchAll(/owl:sameAs rdf:resource="([^"]+)"/g)].map((q) => q[1]),
        },
      ]),
    );
    const by = [...new Set([...t.matchAll(/<(?:dc:creator|mrel:\w+|dcterms:creator) rdf:resource="([^"]+)"/g)].map((q) => q[1]))];
    makers[id] = by.map((at) => ({ at, ...(agents.get(at) ?? {}) }));
    if (++n % 200 === 0) {
      console.log(n);
      await writeFile(file, JSON.stringify(makers));
    }
  }
};
await Promise.all(Array.from({ length: 5 }, work));
await writeFile(file, JSON.stringify(makers));
const old = (m) => m.length && m.every((q) => q.died && +/\d{4}/.exec(q.died)?.[0] <= 1956);
console.log(Object.keys(makers).length, 'looked up;', Object.values(makers).filter((m) => !m.length).length, 'without a maker;', Object.values(makers).filter(old).length, 'whose makers all died by 1956');
