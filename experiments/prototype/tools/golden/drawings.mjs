// The drawings of the six places as they are packed for the graphics card, and the light models.   node
// tools/golden/drawings.mjs <place>|far
import fs from 'node:fs';
import { load } from '../../world/make.mjs';
import { hash, say, done } from './common.mjs';

const what = process.argv[2];
const w = await load(1);
if (what === 'far') {
  const { distantBuildings, packKept } = await import('../../view/distant.mjs');
  const { t, places, plots, buildings } = w;
  const models = [];
  await distantBuildings(
    { t, places, plots, buildings },
    Object.values(buildings)
      .filter(b => b.gone == null)
      .map(b => b.id),
    L => models.push(...L),
  );
  say('light models', models.length, hash(new Uint8Array(packKept(models, 'golden'))));
} else {
  const { bake } = await import('../../world/bake.mjs');
  const stats = {};
  const file = await bake(w, what, { fresh: true, name: `golden-${what}.bin`, stats });
  const b = fs.readFileSync(file);
  const n = b.readUInt32LE(0);
  const head = JSON.parse(b.subarray(4, 4 + n));
  const from = Math.ceil((4 + n) / 4) * 4;
  const blob = r => (r ? hash(b.subarray(from + r[0], from + r[0] + r[1])) : '-');
  const mesh = m => `${m.n} ${blob(m.buf)} ${blob(m.mats)}`;
  say('whole', b.length, 'bytes', hash(b));
  for (const q of head.buildings) say('building', q.id || q.kind, q.F, mesh(q));
  for (const [i, q] of head.plants.entries()) say('plant', i, q.kind || '', mesh(q), 'at', blob(q.at));
  const { F, U, M, ...rest } = head.ground;
  say('ground', hash(rest), blob(F), blob(U), blob(M));
  fs.rmSync(file);
  fs.rmSync(file + '.json', { force: true });
}
done();
