// One browser and one server that play the page tests they are given, one after another. tools/test.mjs starts as many
// of these as go side by side, and tells each what to play next:
//   { name, file, log }   ->   { name, faults, unjudged, ms }
// --card: with the 3D picture. Then each test takes the graphics card's lock before it opens its page, and gives it
// back
// when the page is empty again. --gpu <gpu.mjs>: whose lock.
import fs from 'node:fs';
import path from 'node:path';
import { format } from 'node:util';
import { pathToFileURL } from 'node:url';
import { Stage } from './kit.mjs';
import { take, give } from '../../gpu.mjs';
const PROTO = path.join(import.meta.dirname, '..', '..'),
  card = process.argv.includes('--card'),
  gpu = process.argv[process.argv.indexOf('--gpu') + 1],
  LIMIT = 300; // seconds. What takes longer hangs, or the machine is not fit for testing
let stage = null,
  held = false;
process.on('exit', () => {
  if (held) give(gpu);
});
process.on('disconnect', () => process.exit(1)); // whoever gave us work is gone
process.on('uncaughtException', e => {
  console.error(e.stack);
  process.exit(1);
});
process.on('message', async ({ name, file, log }) => {
  const out = fs.openSync(log, 'w');
  for (const k of ['log', 'warn', 'error', 'table'])
    console[k] = (...a) => fs.writeSync(out, (k === 'table' ? JSON.stringify(a[0]) : format(...a)) + '\n');
  const from = Date.now();
  let queued = 0;
  if (card) {
    await take(gpu, p => process.send({ name, waits: p }));
    held = true;
    queued = Date.now() - from;
  }
  const slow = setTimeout(() => {
    process.send({ name, faults: [`stopped: it took more than ${LIMIT} s`], unjudged: [], ms: {} }, () =>
      process.exit(1),
    );
  }, LIMIT * 1000);
  const begun = Date.now();
  if (!stage) {
    stage = new Stage({ flat: !card, shelf: `lane-${process.pid}` });
    await stage.begin();
  }
  const start = Date.now() - begun,
    mod = await import(pathToFileURL(path.join(PROTO, file))),
    r = await stage.play(name, mod.tests?.[name] || mod.test);
  if (held) give(gpu);
  held = false;
  clearTimeout(slow);
  r.ms = { ...r.ms, start, queued, all: r.ms.all + start };
  for (const f of r.faults) fs.writeSync(out, 'FAULT ' + f + '\n');
  fs.closeSync(out);
  process.send({ name, ...r });
});
process.send({ ready: true });
