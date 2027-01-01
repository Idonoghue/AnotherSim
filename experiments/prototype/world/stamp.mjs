// A mark of the code that makes the region. A saved region with another mark is out of date. Node only.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { G } from '../core/game.mjs';
import '../kits/index.mjs';
const PROTO = path.join(import.meta.dirname, '..'),
  FROM = [
    'world/make.mjs',
    'world/lay.mjs',
    'world/region.mjs',
    'world/roads.mjs',
    'world/shape.mjs',
    'world/land.mjs',
    'world/sites.mjs',
    'world/raster.mjs',
    'raise.mjs',
    'record.mjs',
    'core/sums.mjs',
    'core/time.mjs',
    'kits/index.mjs',
    'kits/signs.mjs',
    'fake.mjs',
  ];
// and the planner, which draws the streets
const planner = () =>
  fs
    .readdirSync(path.join(PROTO, '..', 'planning'))
    .filter(f => f.endsWith('.mjs'))
    .sort()
    .map(f => `../planning/${f}`);
// Line ends are left out, so Windows and Mac agree.
export const stamp = () => {
  const h = crypto.createHash('sha1');
  for (const f of [...FROM, ...planner()])
    h.update(fs.readFileSync(path.join(PROTO, f), 'utf8').replaceAll('\r\n', '\n'));
  // What there was to choose from: each building's look is in the region
  h.update(JSON.stringify([G.kits, G.signs]));
  return h.digest('hex');
};
