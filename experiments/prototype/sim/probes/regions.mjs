// Regions to try things on: the real one, the fake one, and the real one built with fewer homes (share, or 'fit': so
// many in each place), which is what the work here can carry. Reads world/, changes nothing there.
import fs from 'node:fs';
import path from 'node:path';
import { fake } from '../../fake.mjs';
import { make, PLACES } from '../../world/make.mjs';
const OUT = path.join(import.meta.dirname, '..', '..', 'out');
export const FIT = { marrable: 330, holm: 230, stennet: 66, gant: 46, cray: 33, lowmere: 44 };
export function region(seed, kind = 'real', share = 1) {
  if (kind === 'fake') return fake(seed);
  const to = kind === 'fit' ? FIT : null;
  if (to) share = Object.values(to).join('-');
  const file = path.join(OUT, `sim-world-${seed}-${share}.json`);
  const newest = Math.max(
    ...['world', '.'].flatMap(d =>
      fs
        .readdirSync(path.join(OUT, '..', d))
        .filter(f => /^(make|lay|region|roads|fake|record|raise)\.mjs$/.test(f))
        .map(f => fs.statSync(path.join(OUT, '..', d, f)).mtimeMs),
    ),
  );
  if (fs.existsSync(file) && fs.statSync(file).mtimeMs > newest) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const was = structuredClone(
    Object.fromEntries(Object.entries(PLACES).map(([k, d]) => [k, d.parts.map(p => p.homes)])),
  );
  for (const d of Object.values(PLACES)) {
    const all = d.parts.reduce((a, p) => a + p.homes, 0),
      k = to ? to[Object.keys(PLACES).find(k => PLACES[k] === d)] / all : share;
    for (const p of d.parts) p.homes = Math.round(p.homes * k);
  }
  const w = make(seed);
  for (const [k, d] of Object.entries(PLACES)) d.parts.forEach((p, i) => (p.homes = was[k][i]));
  fs.writeFileSync(file, JSON.stringify(w));
  return w;
}
