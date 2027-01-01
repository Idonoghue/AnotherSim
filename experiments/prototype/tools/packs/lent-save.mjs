// A game played with mods, as a file for page/test-lent.mjs:   node tools/packs/lent-save.mjs <file>
// Marrable has a cider press, houses of the great break and a street of concrete, each built as if the time had come.
import './present.mjs';
import fs from 'node:fs';
import path from 'node:path';
const { load } = await import('../../core/packs.mjs');
const { write } = await import('../../core/save.mjs');
const { fits } = await import('../../core/room.mjs');
const { play } = await import('./economy.mjs');
const { pour } = await import('./pour.mjs');
const { read } = await import('./read.mjs');
const PROTO = path.join(import.meta.dirname, '..', '..'),
  IDS = ['cider', 'concrete', 'great-break'],
  base = await read(path.join(PROTO, 'packs', 'base-1904'), { trusted: true }),
  G = load([base, ...(await Promise.all(IDS.map(m => read(path.join(PROTO, 'mods', m)))))], { scenario: '1904' }),
  { w } = play(G, IDS, { months: 6 }),
  undo = pour(G, IDS);
const at = (x, y) => [x - w.places.marrable.at[0], y - w.places.marrable.at[1]],
  become = (kit, look, many, more) => {
    for (const b of Object.values(w.buildings)) {
      const p = w.plots[b.plot];
      if (!many || b.gone != null || b.place !== 'marrable' || b.kit !== 'cottage') continue;
      if (
        !fits(
          kit,
          p.poly.map(q => at(...q)),
          p.street,
        )
      )
        continue;
      Object.assign(b, { kit, made: { whole: { at: 2, look, ...more } } });
      many--;
    }
  };
become('great-break:patched house', 'patched', 3, { on: 'great-break:salvage' });
become('cider:press', undefined, 1);
for (const s of Object.values(w.streets)
  .filter(s => s.place === 'marrable' && s.cls === 'street')
  .slice(0, 3))
  Object.assign(s, { surface: 'concrete:concrete', made: { at: 1927, look: 'concrete:concrete' } });
fs.mkdirSync(path.dirname(process.argv[2]), { recursive: true });
fs.writeFileSync(process.argv[2], write(w, G));
undo();
