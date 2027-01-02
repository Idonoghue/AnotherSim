// The light models of everything that is only seen from afar, in one file, so that the page needn't raise them all at
// every start: ten seconds of a worker's time.
//   node world/far.mjs [seed] [fresh]        farModels(world) -> the file. The page gets it as /far, and raises for
//   itself whatever has changed since, or everything if there is no file.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { code } from './bake.mjs';
import { nameOf } from './told.mjs';
import { distantBuildings, packKept, headOf } from '../view/distant.mjs';
const OUT = path.join(import.meta.dirname, '..', 'out'),
  FROM = [
    '../view/distant.mjs',
    '../view/lighter.mjs',
    '../raise.mjs',
    'level.mjs',
    '../../buildings/land.mjs',
    '../../buildings/gpu-worker.mjs',
  ].map(f => path.join(import.meta.dirname, f));
export const farFile = name => path.join(OUT, `far-${name}.bin`),
  farKey = w =>
    crypto
      .createHash('sha1')
      .update(JSON.stringify([code(FROM), w.t, Object.values(w.places).map(p => p.at), w.plots, w.buildings]))
      .digest('hex');
export const farKeyIn = file => {
  try {
    const f = fs.openSync(file, 'r'),
      n = Buffer.alloc(80);
    fs.readSync(f, n, 0, 80, 4);
    fs.closeSync(f);
    return n.toString('utf8').match(/"key":"(\w+)"/)?.[1] || null;
  } catch {
    return null;
  }
};
export async function farModels(w, { fresh = false } = {}) {
  const file = farFile(nameOf.world(w)),
    key = farKey(w);
  if (!fresh && farKeyIn(file) === key) return file;
  const { t, starts, places, plots, buildings } = w,
    models = [],
    live = Object.values(buildings)
      .filter(b => b.gone == null)
      .map(b => b.id); // the same five things the page hands its worker
  await distantBuildings({ t, starts, places, plots, buildings }, live, L => models.push(...L));
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = `${file}.${process.pid}.new`;
  fs.writeFileSync(tmp, packKept(models, key));
  fs.renameSync(tmp, file);
  return file;
}
if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const more = process.argv.slice(2),
    { load } = await import('./make.mjs'),
    w = await load(+(more.find(a => /^\d+$/.test(a)) || 1)),
    t = performance.now(),
    f = await farModels(w, { fresh: more.includes('fresh') }),
    [{ list }] = headOf(new Uint8Array(fs.readFileSync(f)).buffer);
  console.log(
    path.relative(process.cwd(), f),
    list.length,
    'models',
    Math.round(fs.statSync(f).size / 1e6),
    'MB',
    Math.round(performance.now() - t),
    'ms',
  );
}
