// How this machine does its sums. JavaScript leaves the last digit of these to whoever built the browser or Node, and
// `**` to the system's own library.
import { hash, say, done } from './common.mjs';

const X = Array.from({ length: 4000 }, (_, i) => ((i * 7919) % 4001) / 4001 + i / 997);
const F = {
  exp: x => Math.exp(x - 2),
  'exp of little': x => Math.exp((x - 2) * 0.01),
  log: x => Math.log(x + 0.001),
  log2: x => Math.log2(x + 0.001),
  sin: x => Math.sin(x * 3),
  cos: x => Math.cos(x * 3),
  tan: x => Math.tan(x),
  atan2: x => Math.atan2(x - 2, 3 - x),
  tanh: x => Math.tanh(x - 2),
  sqrt: x => Math.sqrt(x),
  cbrt: x => Math.cbrt(x),
  hypot: x => Math.hypot(x, 3.1 - x),
  'to the 1.2': x => (x + 5) ** 1.2,
  'to the 2': x => (x / 3) ** 2,
  'to whole numbers': (x, i) => (0.99 + x / 1000) ** (i % 120),
  'to the .5': x => (x + 0.1) ** 0.5,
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
