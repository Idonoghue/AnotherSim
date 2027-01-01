// Ten years with nobody playing.   node tools/golden/economy.mjs <seed>
import { load } from '../../world/make.mjs';
import { start, month } from '../../sim/index.mjs';
import { copy, hash, say, done, pieces, figures } from './common.mjs';

const seed = +(process.argv[2] || 1);
const raw = await load(seed);
say('region', hash(raw), pieces(raw));
const w = start(copy(raw));
say('opened', hash(w), pieces(w));
for (let t = 1; t <= 120; t++) {
  month(w);
  say(`month ${t}`, hash(w));
  if (t % 12 === 0) say(`year ${t / 12}`, figures(w), pieces(w));
}
say('end', hash(w));
done();
