// The painted signs on gables, from kits/signs.mjs. An owner's only while they have an open works.
import { SIGNS } from '../../kits/signs.mjs';
const name = lines =>
  lines
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z]+/g, '-');

/** @type {import('../../contracts').Table<import('../../contracts').Sign>} */
export default Object.fromEntries(
  SIGNS.map(({ kind, lines, owner }) => [
    `${kind}-${name(lines)}`,
    { for: [kind], lines, ...(owner ? { owner } : {}) },
  ]),
);
