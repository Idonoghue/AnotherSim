// The game's own sums (core/sums.mjs) and its words, on this machine: the first place to look if two machines differ.
import { SUMS } from '../../core/sums.mjs';
import { hash, say, done } from './common.mjs';

const X = Array.from({ length: 4000 }, (_, i) => ((i * 7919) % 4001) / 4001 + i / 997);
const { exp, log, atan2, asin, acos, hypot, pow, ...rest } = SUMS;
const F = {
  exp: x => exp(x - 2),
  'exp of little': x => exp((x - 2) * 0.01),
  log: x => log(x + 0.001),
  atan2: x => atan2(x - 2, 3 - x),
  asin: x => asin(x / 3 - 1),
  acos: x => acos(x / 3 - 1),
  hypot: x => hypot(x, 3.1 - x),
  'hypot of three': x => hypot(x, 3.1 - x, x / 7),
  'to the 1.2': x => pow(x + 5, 1.2),
  'to whole numbers': (x, i) => pow(0.99 + x / 1000, i % 120),
  ...Object.fromEntries(Object.entries(rest).map(([k, f]) => [k, x => f(x * 3 + 0.001)])),
  'JavaScript: to the 2': x => (x / 3) ** 2,
  'JavaScript: square root': x => Math.sqrt(x),
};
say(`# node ${process.version}, v8 ${process.versions.v8}`);
for (const [k, f] of Object.entries(F)) say(k, hash(Float64Array.from(X, f)));
say(
  'words',
  hash(
    [1234.5, 0.25, 1e6, 999999.4].map(x => x.toLocaleString('en-GB')),
    ['ä', 'z', 'A', 'b'].sort((a, b) => a.localeCompare(b)),
  ),
);
done();
