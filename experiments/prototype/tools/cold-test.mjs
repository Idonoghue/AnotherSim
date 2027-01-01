// The full run on an unpacked copy, as somebody would find it. Mac, Linux and Windows. It is tools/test.mjs: the same
// tests, the same lines, the same exit code, and at the end what each spent on what.
//   node cold-test.mjs <unpacked prototype folder> <log folder> [all|quick|browser] [only these names ...]
// quick: what needs no browser. browser: the page tests.
// The layout, the parts and the types are looked at with the tools of this folder, for Prettier isn't in an unpacked
// copy; all else is the copy's own. GPU, PLAYED and JOBS: see test.mjs. The lock of the graphics card is shared with
// this folder's, so that everybody waits for the same one.
import fs from 'node:fs';
import path from 'node:path';
import { run, named, usual } from './test.mjs';
import { TESTS } from './test/list.mjs';

const [from, to, kind = 'all', ...only] = process.argv.slice(2);
if (
  !from ||
  !to ||
  !['all', 'quick', 'browser'].includes(kind) ||
  !fs.existsSync(path.join(from, 'page', 'serve.mjs'))
) {
  console.error('node cold-test.mjs <unpacked prototype folder> <log folder> [all|quick|browser] [names]');
  process.exit(2);
}
const sums = new Set(TESTS.filter(t => t[1] === 'sums').map(t => t[0]));
const names = [...(only.length ? named(only) : usual())].filter(
  n => kind === 'all' || sums.has(n) === (kind === 'quick'),
);
process.exit(await run(new Set(names), { repo: path.resolve(from, '..', '..'), log: path.resolve(to), table: true }));
