// A mark of the code that makes the region. A saved region with another mark is out of date. Node only.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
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
    'fake.mjs',
  ];
// Line ends are left out, so Windows and Mac agree.
export const stamp = () => {
  const h = crypto.createHash('sha1');
  for (const f of FROM) h.update(fs.readFileSync(path.join(PROTO, f), 'utf8').replaceAll('\r\n', '\n'));
  return h.digest('hex');
};
